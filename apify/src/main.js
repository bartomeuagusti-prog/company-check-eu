import { Actor, log } from 'apify';

const BASE = process.env.COMPANY_CHECK_BASE_URL || 'https://company-check-api.mute-bush-e248.workers.dev';
await Actor.init();
const input = (await Actor.getInput()) || {};
const companies = Array.isArray(input.companies) ? input.companies.slice(0, 5000) : [];
const key = input.apiKey || process.env.COMPANY_CHECK_API_KEY || 'demo';
if (!companies.length) { log.warning('No companies in input.'); await Actor.exit(); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const gap = key === 'demo' ? 6500 : 400; // demo key: 10 requests/minute

for (const [i, c] of companies.entries()) {
  const qs = new URLSearchParams();
  for (const k of ['country', 'id', 'vat', 'name']) if (c[k]) qs.set(k, String(c[k]));
  if (input.officers) qs.set('officers', 'true');
  let row = { input_country: c.country || null, input_id: c.id || null, input_vat: c.vat || null, input_name: c.name || null };
  try {
    const res = await fetch(`${BASE}/v1/check?${qs}`, { headers: { 'x-api-key': key, 'user-agent': 'apify-eu-company-check/0.1' } });
    const j = await res.json();
    if (!res.ok) row.error = `${j?.error?.code || res.status}: ${j?.error?.message || ''}`;
    else row = { ...row, name: j.company?.name ?? null, status: j.company?.status ?? null, registry_id: j.company?.id ?? null, vat_number: j.vat?.number ?? null, vat_valid: j.summary.vat_valid, peppol_registered: j.summary.peppol_registered, can_receive_peppol_invoices: j.summary.can_receive_peppol_invoices, warnings: j.warnings, result: j };
  } catch (e) { row.error = 'network_error: ' + e.message; }
  await Actor.pushData(row);
  if (typeof Actor.charge === 'function' && !row.error) { try { await Actor.charge({ eventName: 'company-checked' }); } catch { /* pay-per-event not configured */ } }
  log.info(`${i + 1}/${companies.length} ${row.name || row.input_vat || row.input_id}: ${row.error || 'ok'}`);
  if (i < companies.length - 1) await sleep(gap);
}
await Actor.exit();
