import * as C from './check.js';
import { ApiError } from './util.js';
import { openapi } from './openapi.js';
import { PLANS, DEMO_KEY, VERSION } from './plans.js';
import { landing, docsPage, legalPage } from './pages.js';
import { LEGAL_PATHS } from './legal.js';
import { handleRpc } from './mcp.js';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, x-api-key, authorization, mcp-protocol-version, mcp-session-id', 'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS', 'access-control-expose-headers': 'x-plan, x-quota-remaining, x-cache' };
const SECURITY_HEADERS = {
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
};
// HTML uses inline <style>, style="", JSON-LD and form scripts; connect-src covers same-origin key/waitlist fetch.
const HTML_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body, null, 2), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS, ...extra } });
const html = (body) => new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
const err = (status, code, message, extra = {}) => json({ error: { code, message } }, status, extra);

function withSecurityHeaders(res) {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) if (!headers.has(k)) headers.set(k, v);
  if ((headers.get('content-type') || '').includes('text/html') && !headers.has('content-security-policy')) headers.set('content-security-policy', HTML_CSP);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

// Hash first so comparison is over fixed-length digests (portable: Node tests lack crypto.subtle.timingSafeEqual).
async function timingSafeEqual(a, b) {
  const enc = new TextEncoder();
  const [left, right] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(String(a ?? ''))),
    crypto.subtle.digest('SHA-256', enc.encode(String(b ?? ''))),
  ]);
  const x = new Uint8Array(left); const y = new Uint8Array(right);
  if (typeof crypto.subtle.timingSafeEqual === 'function') return crypto.subtle.timingSafeEqual(x, y);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

async function sha256(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
function newKey() { const b = crypto.getRandomValues(new Uint8Array(24)); return 'cck_' + [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); }
const month = () => new Date().toISOString().slice(0, 7);

const keyCache = new Map(); const minute = new Map(); const usage = new Map();
function perMinute(id, limit) {
  const m = Math.floor(Date.now() / 60000); const e = minute.get(id);
  if (!e || e.m !== m) { if (minute.size > 5000) minute.clear(); minute.set(id, { m, n: 1 }); return true; }
  e.n++; return e.n <= limit;
}
async function loadKey(env, hash) {
  const c = keyCache.get(hash);
  if (c && Date.now() - c.at < 60000) return c.rec;
  const rec = env.KV ? await env.KV.get(`key:${hash}`, 'json') : null;
  keyCache.set(hash, { rec, at: Date.now() }); return rec;
}
async function countUsage(env, ctx, hash, plan) {
  const mo = month(); let u = usage.get(hash);
  if (!u || u.month !== mo) { const base = Number((env.KV && (await env.KV.get(`usage:${hash}:${mo}`))) || 0); u = { month: mo, base, delta: 0, flushedAt: Date.now() }; usage.set(hash, u); }
  const used = u.base + u.delta;
  if (plan.monthly && used >= plan.monthly) return { ok: false, used };
  u.delta++;
  if (env.KV && (Date.now() - u.flushedAt > 60000 || u.delta >= 50)) {
    const d = u.delta; u.flushedAt = Date.now();
    ctx.waitUntil((async () => { const cur = Number((await env.KV.get(`usage:${hash}:${mo}`)) || 0); await env.KV.put(`usage:${hash}:${mo}`, String(cur + d), { expirationTtl: 60 * 60 * 24 * 70 }); u.base = cur + d; u.delta -= d; })().catch(() => {}));
  }
  return { ok: true, used: used + 1 };
}
async function authenticate(req, env, ctx, url, { allowAnonymousDemo = false } = {}) {
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  if (env.RAPIDAPI_PROXY_SECRET && req.headers.get('x-rapidapi-proxy-secret') === env.RAPIDAPI_PROXY_SECRET) return { plan: PLANS.rapidapi, planId: 'rapidapi', id: 'mkt:' + (req.headers.get('x-rapidapi-user') || ip) };
  let key = req.headers.get('x-api-key') || (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '') || url.searchParams.get('api_key');
  if (!key && allowAnonymousDemo) key = DEMO_KEY;
  if (!key) return { error: err(401, 'missing_api_key', 'Send your key in the X-API-Key header. Get a free key at /#get-key, or try with the key `demo` (10 requests/minute).') };
  if (key === DEMO_KEY) {
    if (!perMinute('demo:' + ip, PLANS.demo.perMinute)) return { error: err(429, 'rate_limited', 'Demo key limit: 10 requests per minute per IP. Get a free key for more.', { 'retry-after': '60' }) };
    return { plan: PLANS.demo, planId: 'demo', id: 'demo' };
  }
  const hash = await sha256(key); const rec = await loadKey(env, hash);
  if (!rec || rec.disabled) return { error: err(401, 'invalid_api_key', 'Unknown or disabled API key.') };
  const plan = PLANS[rec.plan] || PLANS.free;
  if (!perMinute(hash, plan.perMinute)) return { error: err(429, 'rate_limited', `Rate limit: ${plan.perMinute} requests per minute on the ${plan.name} plan.`, { 'retry-after': '60' }) };
  const u = await countUsage(env, ctx, hash, plan);
  if (!u.ok) return { error: err(429, 'quota_exceeded', `Monthly quota of ${plan.monthly} requests reached on the ${plan.name} plan.`) };
  return { plan, planId: rec.plan, id: hash, used: u.used, rec };
}
async function readJson(req) { try { return await req.json(); } catch { return null; } }
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

async function createKey(req, env) {
  const body = await readJson(req);
  if (!body || !EMAIL.test(String(body.email || ''))) return err(400, 'invalid_email', 'A valid `email` is required.');
  if (body.accept_terms !== true) return err(400, 'terms_not_accepted', 'Set `accept_terms` to true to accept the terms and privacy policy at /legal and /privacy.');
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  if (!perMinute('signup:' + ip, 3)) return err(429, 'rate_limited', 'Too many key requests, try again in a minute.');
  const day = new Date().toISOString().slice(0, 10); const ipKey = `signup:${await sha256(ip)}:${day}`;
  const n = Number((await env.KV.get(ipKey)) || 0);
  if (n >= 5) return err(429, 'rate_limited', 'Maximum 5 free keys per day from one network.');
  const key = newKey(); const hash = await sha256(key);
  await env.KV.put(`key:${hash}`, JSON.stringify({ plan: 'free', email: String(body.email).toLowerCase().slice(0, 320), created: new Date().toISOString() }));
  await env.KV.put(ipKey, String(n + 1), { expirationTtl: 172800 });
  return json({ api_key: key, plan: 'free', monthly_requests: PLANS.free.monthly, note: 'Store this key now: it is shown only once. Send it in the X-API-Key header.' }, 201);
}
async function waitlist(req, env) {
  const body = await readJson(req);
  if (!body || !EMAIL.test(String(body.email || ''))) return err(400, 'invalid_email', 'A valid `email` is required.');
  if (body.consent !== true) return err(400, 'consent_required', 'Set `consent` to true: we will only e-mail you about paid-plan availability for Company Check EU.');
  const plan = ['starter', 'pro', 'business', 'enterprise'].includes(body.plan) ? body.plan : 'pro';
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  if (!perMinute('wl:' + ip, 3)) return err(429, 'rate_limited', 'Too many requests.');
  const h = await sha256(String(body.email).toLowerCase());
  await env.KV.put(`waitlist:${h}`, JSON.stringify({ email: String(body.email).toLowerCase().slice(0, 320), plan, use_case: String(body.use_case || '').slice(0, 500), at: new Date().toISOString() }));
  return json({ ok: true, message: 'Thanks! You will get one e-mail when paid plans open. Reply to it to unsubscribe and be deleted.' }, 201);
}
async function privacyRequest(req, env) {
  const body = await readJson(req);
  if (!body || !EMAIL.test(String(body.email || ''))) return err(400, 'invalid_email', 'A valid `email` is required so we can answer.');
  const type = ['access', 'erasure', 'objection', 'rectification', 'other'].includes(body.type) ? body.type : 'other';
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  if (!perMinute('pr:' + ip, 3)) return err(429, 'rate_limited', 'Too many requests.');
  const id = crypto.randomUUID();
  await env.KV.put(`privacy:${id}`, JSON.stringify({ email: String(body.email).slice(0, 320), type, message: String(body.message || '').slice(0, 2000), at: new Date().toISOString() }), { expirationTtl: 60 * 60 * 24 * 400 });
  return json({ ok: true, reference: id, message: 'Request received. We answer within one month (GDPR art. 12.3).' }, 201);
}
async function admin(req, env, url) {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!env.ADMIN_TOKEN || !(await timingSafeEqual(tok, env.ADMIN_TOKEN))) return err(401, 'unauthorized', 'Admin token required.');
  if (url.pathname === '/admin/keys' && req.method === 'POST') {
    const b = (await readJson(req)) || {};
    if (!PLANS[b.plan] || ['demo', 'rapidapi'].includes(b.plan)) return err(400, 'invalid_plan', 'plan must be free, starter, pro or business');
    const key = newKey(); const hash = await sha256(key);
    await env.KV.put(`key:${hash}`, JSON.stringify({ plan: b.plan, email: b.email || null, note: b.note || null, created: new Date().toISOString() }));
    return json({ api_key: key, plan: b.plan }, 201);
  }
  if (url.pathname === '/admin/stats') {
    const count = async (prefix) => { let n = 0; let cursor; do { const r = await env.KV.list({ prefix, cursor }); n += r.keys.length; cursor = r.list_complete ? undefined : r.cursor; } while (cursor); return n; };
    return json({ keys: await count('key:'), waitlist: await count('waitlist:'), privacy_requests: await count('privacy:') });
  }
  if (url.pathname === '/admin/privacy') {
    const r = await env.KV.list({ prefix: 'privacy:' }); const items = [];
    for (const k of r.keys.slice(0, 100)) items.push({ id: k.name, ...(await env.KV.get(k.name, 'json')) });
    return json({ items });
  }
  return err(404, 'not_found', 'Unknown admin route.');
}

const ROUTES = { '/v1/check': C.check, '/v1/search': C.search, '/v1/vat': C.vatOnly, '/v1/peppol': C.peppolOnly };

async function mcp(req, env, ctx, url) {
  if (req.method === 'GET') return new Response('This MCP endpoint uses Streamable HTTP without server-initiated streams. POST JSON-RPC messages here.', { status: 405, headers: { allow: 'POST', ...CORS } });
  if (req.method === 'DELETE') return new Response(null, { status: 405, headers: { allow: 'POST', ...CORS } });
  const body = await readJson(req);
  if (body === null) return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400);
  let authResult;
  const authorize = async () => (authResult ||= await authenticate(req, env, ctx, url, { allowAnonymousDemo: true }));
  const msgs = Array.isArray(body) ? body : [body];
  const out = [];
  for (const m of msgs) { const r = await handleRpc(m, { env, ctx, authorize }); if (r) out.push(r); }
  if (!out.length) return new Response(null, { status: 202, headers: CORS });
  return json(Array.isArray(body) ? out : out[0]);
}

export default {
  async fetch(req, env, ctx) {
    return withSecurityHeaders(await handleRequest(req, env, ctx));
  },
};

async function handleRequest(req, env, ctx) {
  const url = new URL(req.url); const base = `${url.protocol}//${url.host}`;
  const p = url.pathname.replace(/\/+$/, '') || '/';
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  try {
    if (p === '/' || p === '/es' || p === '/ca') return html(landing(p === '/' ? 'en' : p.slice(1), base));
    if (p === '/docs') return html(docsPage(base));
    if (LEGAL_PATHS.includes(p)) { const [, a, b] = p.split('/'); const lang = b ? a : 'en'; return html(legalPage(lang, b || a, base)); }
    if (p === '/openapi.json') return json(openapi(base));
    if (p === '/.well-known/mcp/server.json' || p === '/server.json') return json((await import('./serverjson.js')).serverJson(base));
    if (p === '/robots.txt') return new Response(`User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`, { headers: { 'content-type': 'text/plain' } });
    if (p === '/sitemap.xml') return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/es', '/ca', '/docs', ...LEGAL_PATHS].map((x) => `<url><loc>${base}${x}</loc></url>`).join('')}</urlset>`, { headers: { 'content-type': 'application/xml' } });
    if (p === '/health') return json({ status: 'ok', version: VERSION, time: new Date().toISOString() });
    if (p === '/mcp') return await mcp(req, env, ctx, url);
    if (p === '/v1/countries') return json(C.countries(env));
    if (p === '/v1/keys' && req.method === 'POST') return await createKey(req, env);
    if (p === '/v1/waitlist' && req.method === 'POST') return await waitlist(req, env);
    if (p === '/v1/privacy-request' && req.method === 'POST') return await privacyRequest(req, env);
    if (p.startsWith('/admin/')) return await admin(req, env, url);
    const fn = ROUTES[p];
    if (!fn && p !== '/v1/usage' && !(p === '/v1/keys' && req.method === 'DELETE')) return err(404, 'not_found', `No route ${p}. See ${base}/docs`);
    if (fn && req.method !== 'GET') return err(405, 'method_not_allowed', 'Use GET.');
    const auth = await authenticate(req, env, ctx, url);
    if (auth.error) return auth.error;
    if (p === '/v1/usage') return json({ plan: auth.planId, monthly_quota: auth.plan.monthly, used_this_month_approx: auth.used ?? null, per_minute: auth.plan.perMinute });
    if (p === '/v1/keys') {
      if (!auth.rec) return err(400, 'not_deletable', 'Only personal keys can be deleted.');
      await env.KV.delete(`key:${auth.id}`); keyCache.delete(auth.id);
      return json({ ok: true, message: 'Your key and the e-mail stored with it were deleted.' });
    }
    const result = await fn(Object.fromEntries(url.searchParams), env, ctx);
    const headers = { 'x-plan': auth.planId };
    if (result && result.cache) headers['x-cache'] = result.cache;
    if (auth.plan.monthly) headers['x-quota-remaining'] = String(Math.max(0, auth.plan.monthly - (auth.used || 0)));
    return json(result, 200, headers);
  } catch (e) {
    if (e instanceof ApiError) return err(e.status, e.code, e.message, e.extra || {});
    console.error(e);
    return err(500, 'internal_error', 'Unexpected error.');
  }
}
