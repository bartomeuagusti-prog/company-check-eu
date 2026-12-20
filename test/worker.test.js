import test from 'node:test';
import assert from 'node:assert/strict';
import { installFetchMock } from './helpers.js';
import worker from '../src/index.js';
import { serverJson } from '../src/serverjson.js';
installFetchMock();
class FakeKV { constructor() { this.m = new Map(); } async get(k, t) { const v = this.m.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; } async put(k, v) { this.m.set(k, v); } async delete(k) { this.m.delete(k); } async list({ prefix }) { return { keys: [...this.m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; } }
const env = { KV: new FakeKV(), ADMIN_TOKEN: 'adm', RAPIDAPI_PROXY_SECRET: 'rps' };
const ctx = { waitUntil: (p) => p };
const call = (path, init = {}) => worker.fetch(new Request('https://x.test' + path, init), env, ctx);
const rpc = (body, headers = {}) => call('/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, body: JSON.stringify(body) });

test('pages, spec, countries, server.json', async () => {
  for (const p of ['/', '/es', '/ca', '/docs', '/legal', '/robots.txt', '/sitemap.xml', '/health']) assert.equal((await call(p)).status, 200, p);
  assert.match(await (await call('/ca')).text(), /Sàpigues a qui factures/);
  assert.match(await (await call('/privacy')).text(), /art\. 14/);
  const spec = await (await call('/openapi.json')).json(); assert.equal(spec.openapi, '3.0.3'); assert.ok(spec.paths['/v1/check']);
  const c = await (await call('/v1/countries')).json(); assert.ok(c.countries.find((x) => x.code === 'GB').registry_status === 'pending');
  const sj = serverJson('https://x.test'); assert.ok(sj.description.length <= 100); assert.equal(sj.remotes[0].type, 'streamable-http');
});
test('legal pages in en/ca/es with operator identity and footer', async () => {
  for (const l of ['', '/ca', '/es']) for (const k of ['legal', 'privacy']) {
    const r = await call(`${l}/${k}`); assert.equal(r.status, 200, `${l}/${k}`);
    const t = await r.text(); assert.match(t, /CHEFANDVIP SL/); assert.match(t, /B-55304117/); assert.match(t, /Gran Via de Jaume I, 22/); assert.match(t, /contact@emasepp\.com/);
  }
  assert.match(await (await call('/privacy')).text(), /\/v1\/privacy-request/);
  for (const p of ['/', '/ca', '/es', '/docs']) assert.match(await (await call(p)).text(), /CHEFANDVIP SL/, p);
  assert.equal((await call('/xx/legal')).status, 404);
});
test('auth, demo, check endpoint', async () => {
  assert.equal((await call('/v1/check?country=NO&id=923609016')).status, 401);
  const r = await call('/v1/check?country=NO&id=923609016', { headers: { 'x-api-key': 'demo' } });
  assert.equal(r.status, 200); const j = await r.json(); assert.equal(j.summary.can_receive_peppol_invoices, true);
  const bad = await call('/v1/check?country=FR&id=12', { headers: { 'x-api-key': 'demo' } });
  assert.equal(bad.status, 400); assert.equal((await bad.json()).error.code, 'invalid_id');
});
test('free key lifecycle, quota header, waitlist, privacy request, admin', async () => {
  const r = await call('/v1/keys', { method: 'POST', body: JSON.stringify({ email: 'a@b.co', accept_terms: true }) });
  assert.equal(r.status, 201); const { api_key } = await r.json(); assert.match(api_key, /^cck_/);
  const q = await call('/v1/vat?vat=FR40303265045', { headers: { 'x-api-key': api_key } });
  assert.equal(q.status, 200); assert.equal(q.headers.get('x-quota-remaining'), '249');
  assert.equal((await call('/v1/keys', { method: 'POST', body: JSON.stringify({ email: 'a@b.co' }) })).status, 400);
  assert.equal((await call('/v1/waitlist', { method: 'POST', body: JSON.stringify({ email: 'a@b.co', consent: true, plan: 'pro' }) })).status, 201);
  assert.equal((await call('/v1/privacy-request', { method: 'POST', body: JSON.stringify({ email: 'p@b.co', type: 'objection' }) })).status, 201);
  assert.equal((await call('/v1/keys', { method: 'DELETE', headers: { 'x-api-key': api_key } })).status, 200);
  assert.equal((await call('/admin/stats')).status, 401);
  assert.equal((await call('/admin/stats', { headers: { authorization: 'Bearer wrong' } })).status, 401);
  const st = await (await call('/admin/stats', { headers: { authorization: 'Bearer adm' } })).json();
  assert.equal(st.waitlist, 1); assert.equal(st.privacy_requests, 1);
  assert.equal((await call('/v1/peppol?participant=0192:923609016', { headers: { 'x-rapidapi-proxy-secret': 'rps' } })).status, 200);
});
test('MCP: initialize, tools/list, tools/call, notification, errors', async () => {
  const init = await (await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } })).json();
  assert.equal(init.result.serverInfo.name, 'company-check'); assert.equal(init.result.protocolVersion, '2025-06-18');
  assert.equal((await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);
  const list = await (await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })).json();
  assert.deepEqual(list.result.tools.map((t) => t.name), ['check_company', 'search_companies', 'validate_vat', 'peppol_lookup']);
  const callRes = await (await rpc({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'check_company', arguments: { country: 'NO', id: '923609016' } } })).json();
  assert.equal(callRes.result.isError, false); assert.equal(callRes.result.structuredContent.company.name, 'EQUINOR ASA');
  const e = await (await rpc({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'check_company', arguments: { country: 'XX', id: '1' } } })).json();
  assert.equal(e.result.isError, true);
  const bad = await (await rpc({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'check_company', arguments: {} } }, { 'x-api-key': 'cck_nope' })).json();
  assert.equal(bad.result.isError, true); assert.match(bad.result.content[0].text, /invalid_api_key/);
  assert.equal((await rpc({ jsonrpc: '2.0', id: 6, method: 'nope' })).status, 200);
  assert.equal((await call('/mcp')).status, 405);
});
test('security headers on HTML, JSON and MCP without dropping CORS', async () => {
  const html = await call('/');
  assert.equal(html.headers.get('strict-transport-security'), 'max-age=31536000; includeSubDomains');
  assert.equal(html.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(html.headers.get('x-frame-options'), 'DENY');
  assert.equal(html.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.match(html.headers.get('permissions-policy') || '', /camera=\(\)/);
  assert.match(html.headers.get('content-security-policy') || '', /frame-ancestors 'none'/);
  const api = await call('/health');
  assert.equal(api.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(api.headers.get('access-control-allow-origin'), '*');
  assert.equal(api.headers.get('content-security-policy'), null);
  const preflight = await call('/mcp', { method: 'OPTIONS' });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), '*');
  assert.equal(preflight.headers.get('x-frame-options'), 'DENY');
  const mcp = await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } });
  assert.equal(mcp.status, 200);
  assert.equal(mcp.headers.get('access-control-allow-origin'), '*');
  assert.equal(mcp.headers.get('x-content-type-options'), 'nosniff');
});
