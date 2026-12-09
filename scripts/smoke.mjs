// Live smoke test against the deployed worker with real companies. Usage: node scripts/smoke.mjs [baseUrl]
const BASE = process.argv[2] || 'https://company-check-api.mute-bush-e248.workers.dev';
const H = { 'x-api-key': 'demo' };
let pass = 0, fail = 0; const rows = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path, headers = H) { const r = await fetch(BASE + path, { headers }); let j = null; try { j = await r.json(); } catch {} return { r, j }; }
function ok(name, cond, info = '') { cond ? pass++ : fail++; rows.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); }
const cases = [
  ['NO Equinor', '/v1/check?country=NO&id=923609016&officers=true', (j) => j.company?.name === 'EQUINOR ASA' && j.summary.active && j.summary.can_receive_peppol_invoices === true && j.company.officers?.length > 0],
  ['FR Danone (SIREN)', '/v1/check?country=FR&id=552032534', (j) => (j.company?.name === 'DANONE' || j.registry_error) && j.vat?.number === 'FR27552032534'],
  ['FR Decathlon (name)', '/v1/check?country=FR&name=decathlon', (j) => !!j.company?.id && j.candidates?.length > 0],
  ['FR Michelin (SIREN)', '/v1/check?country=FR&id=855200887', (j) => (j.company?.id === '855200887' || j.registry_error) && /^FR\d{11}$/.test(j.vat?.number || '')],
  ['FI Nokia', '/v1/check?country=FI&id=0112038-9', (j) => j.company?.name === 'Nokia Oyj' && j.vat?.number === 'FI01120389'],
  ['CZ ČEZ', '/v1/check?country=CZ&id=45274649', (j) => j.company?.name === 'ČEZ, a. s.' && j.vat?.number === 'CZ45274649'],
  ['PL PKP (KRS)', '/v1/check?country=PL&id=0000019193&officers=true', (j) => /POLSKIE KOLEJE/.test(j.company?.name || '') && j.vat?.number === 'PL5250000251'],
  ['BE VAT only', '/v1/check?vat=BE0403170701', (j) => j.query.country === 'BE' && j.peppol?.checked?.length === 2],
  ['NO search', '/v1/search?country=NO&q=equinor', (j) => j.results?.length > 0],
  ['FI search', '/v1/search?country=FI&q=nokia', (j) => j.results?.length > 0],
  ['CZ search', '/v1/search?country=CZ&q=ČEZ ESCO', (j) => j.results?.length > 0],
  ['Peppol participant', '/v1/peppol?participant=0192:923609016', (j) => j.peppol?.registered === true],
  ['GB pending', '/v1/check?country=GB&id=00445790&peppol=false', (j) => j.summary?.exists === null && /pending/.test(j.warnings.join(' '))],
];
for (const [name, path, test] of cases) {
  const t0 = Date.now(); const { r, j } = await get(path); const ms = Date.now() - t0;
  const s = (j?.summary ? JSON.stringify(j.summary) : j?.error ? j.error.code : '') + (j?.registry_error ? ' DEGRADED:' + j.registry_error : '');
  ok(name, r.status === 200 && j && test(j), `${r.status} ${ms}ms ${s} vat=${j?.vat?.status ?? '-'} cache=${r.headers.get('x-cache') ?? '-'}`);
  await sleep(6500); // demo key: 10 req/min
}
const again = await get('/v1/check?country=FI&id=0112038-9'); ok('cache hit on repeat', again.r.headers.get('x-cache') === 'hit');
for (const p of ['/', '/es', '/ca', '/docs', '/legal', '/openapi.json', '/v1/countries', '/server.json']) { const r = await fetch(BASE + p); ok('page ' + p, r.status === 200); }
const mcp = (b) => fetch(BASE + '/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify(b) }).then((r) => r.json());
const init = await mcp({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'smoke', version: '1' } } });
ok('MCP initialize', init.result?.serverInfo?.name === 'company-check');
const tl = await mcp({ jsonrpc: '2.0', id: 2, method: 'tools/list' }); ok('MCP tools/list', tl.result?.tools?.length === 4);
await sleep(6500);
const tc = await mcp({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'peppol_lookup', arguments: { participant: '0192:923609016' } } });
ok('MCP tools/call peppol_lookup', tc.result?.isError === false && tc.result.structuredContent.peppol.registered === true);
console.log(rows.join('\n')); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
