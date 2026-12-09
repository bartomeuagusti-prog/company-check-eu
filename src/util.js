export class ApiError extends Error {
  constructor(status, code, message, extra = {}) { super(message); this.status = status; this.code = code; this.extra = extra; }
}
export const UA = 'company-check-api/0.1 (+https://company-check-api.mute-bush-e248.workers.dev; B2B verification service)';
export const nowIso = () => new Date().toISOString();

// ---- Self-imposed upstream rate limits (per isolate, best effort) ----
// Documented limits: FR 7 req/s/IP; CZ ARES 500/min; GB 600 per 5 min. Others: no published limit, we stay polite.
export const LIMITS = {
  fr: [5, 1000], cz: [250, 60000], gb: [500, 300000], no: [300, 60000], fi: [120, 60000], pl: [60, 60000],
  vies: [60, 60000], dns: [600, 60000], smp: [300, 60000],
};
const windows = new Map();
export function takeSlot(source) {
  const [max, ms] = LIMITS[source] || [60, 60000];
  const w = Math.floor(Date.now() / ms); const e = windows.get(source);
  if (!e || e.w !== w) { windows.set(source, { w, n: 1 }); return true; }
  e.n++; return e.n <= max;
}

export async function upstream(source, url, init = {}, timeoutMs = 9000, retries = 0) {
  for (let attempt = 0; ; attempt++) {
    const res = await upstreamOnce(source, url, init, timeoutMs, attempt < retries);
    if (res) return res;
    // 429 with retries left: honour Retry-After (capped at 3 s)
    await new Promise((r) => setTimeout(r, Math.min(3000, 700 * (attempt + 1))));
  }
}
async function upstreamOnce(source, url, init, timeoutMs, canRetry) {
  if (!takeSlot(source)) throw new ApiError(503, 'upstream_busy', `Upstream source ${source.toUpperCase()} is at its fair-use rate. Retry in a few seconds.`, { 'retry-after': '5' });
  let res;
  try {
    res = await fetch(url, { ...init, headers: { 'user-agent': UA, accept: 'application/json', ...(init.headers || {}) }, signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) {
    throw new ApiError(502, 'upstream_unavailable', `Upstream source ${source.toUpperCase()} did not answer (${e.name === 'TimeoutError' ? 'timeout' : 'network error'}).`);
  }
  if (res.status === 429 && canRetry) return null;
  if (res.status === 429) throw new ApiError(503, 'upstream_rate_limited', `Upstream source ${source.toUpperCase()} asked us to slow down. Retry later.`, { 'retry-after': res.headers.get('retry-after') || '10' });
  return res;
}

// ---- Two-level cache: isolate memory (L1) + Workers KV (L2) ----
const L1 = new Map();
export async function cached(env, ctx, key, ttlSec, fn) {
  const hit = L1.get(key);
  if (hit && hit.exp > Date.now()) return { value: hit.v, cache: 'hit' };
  if (env && env.KV) {
    try { const v = await env.KV.get('c:' + key, 'json'); if (v) { L1.set(key, { v, exp: Date.now() + Math.min(ttlSec, 900) * 1000 }); return { value: v, cache: 'hit' }; } } catch { /* ignore */ }
  }
  const v = await fn();
  if (v !== undefined) {
    if (L1.size > 2000) L1.clear();
    L1.set(key, { v, exp: Date.now() + Math.min(ttlSec, 900) * 1000 });
    if (env && env.KV && ttlSec >= 60) {
      const p = env.KV.put('c:' + key, JSON.stringify(v), { expirationTtl: ttlSec }).catch(() => {});
      if (ctx && ctx.waitUntil) ctx.waitUntil(p);
    }
  }
  return { value: v, cache: 'miss' };
}
export function memo(key, ttlSec, v) { L1.set(key, { v, exp: Date.now() + ttlSec * 1000 }); }
export function memoGet(key) { const h = L1.get(key); return h && h.exp > Date.now() ? h.v : undefined; }

export async function sha256Bytes(s) { return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))); }
export async function sha256Hex(s) { return [...(await sha256Bytes(s))].map((x) => x.toString(16).padStart(2, '0')).join(''); }
export function base32(bytes) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = 0, val = 0, out = '';
  for (const b of bytes) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += A[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += A[(val << (5 - bits)) & 31];
  return out;
}
export const clean = (s) => String(s ?? '').replace(/[\s.\-_/]/g, '').toUpperCase();
export const dmyToIso = (s) => { const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(s || ''); return m ? `${m[3]}-${m[2]}-${m[1]}` : (s || null); };
export const compact = (o) => { for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o; };
