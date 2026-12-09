import { upstream, ApiError, clean, nowIso, memo, memoGet } from '../util.js';
export const EU = ['AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'EL', 'ES', 'FI', 'FR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK', 'XI'];
export const meta = {
  name: 'VIES — VAT Information Exchange System (European Commission)', url: 'https://ec.europa.eu/taxation_customs/vies/',
  terms: 'Used only to confirm the validity of a VAT number (the purpose VIES is offered for). We return the validity flag and request date only; we do not extract, store or redistribute the trader name/address returned by VIES.',
  terms_url: 'https://taxation-customs.ec.europa.eu/vies-vat-information-exchange-system_en',
};
export function splitVat(raw, country) {
  let v = clean(raw);
  let cc = v.slice(0, 2);
  if (!/^[A-Z]{2}$/.test(cc)) { cc = (country || '').toUpperCase(); v = cc + v; }
  if (cc === 'GR') { cc = 'EL'; v = 'EL' + v.slice(2); }
  return { cc, number: v.slice(2), full: v };
}
export async function checkVat(raw, country) {
  const { cc, number, full } = splitVat(raw, country);
  if (cc === 'GB') return { number: full, valid: null, status: 'not_applicable', note: 'Great Britain VAT numbers are not in VIES since 2021 (only XI, Northern Ireland).', source: 'VIES' };
  if (!EU.includes(cc)) return { number: full, valid: null, status: 'not_applicable', note: `${cc} is not an EU VIES member state.`, source: 'VIES' };
  if (!/^[0-9A-Z+*]{2,14}$/.test(number)) return { number: full, valid: false, status: 'invalid_format', source: 'VIES', checked_at: nowIso() };
  const key = 'vies:' + full; const m = memoGet(key); if (m) return { ...m, cache: 'hit' };
  let res, j = null;
  for (let attempt = 0; attempt < 2; attempt++) {
  try {
    res = await upstream('vies', 'https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ countryCode: cc, vatNumber: number }) }, 12000);
  } catch (e) { if (e instanceof ApiError) return { number: full, valid: null, status: 'unavailable', note: e.message, source: 'VIES', checked_at: nowIso() }; throw e; }
  j = null; try { j = await res.json(); } catch { /* */ }
  const transient = j && ((j.errorWrappers || []).some((w) => /CONCURRENT|UNAVAILABLE|TIMEOUT|SERVICE/.test(w.error || '')) || /CONCURRENT|UNAVAILABLE|TIMEOUT/.test(j.userError || ''));
  if (!transient) break;
  await new Promise((r) => setTimeout(r, 1200));
  }
  if (!res.ok || !j || j.errorWrappers || (j.valid === undefined && j.isValid === undefined)) {
    const code = j?.errorWrappers?.[0]?.error || `HTTP ${res.status}`;
    return { number: full, valid: null, status: 'unavailable', note: `VIES error: ${code} (member-state service may be down; retry later).`, source: 'VIES', checked_at: nowIso() };
  }
  if (j.userError && j.userError !== 'VALID' && j.userError !== 'INVALID') {
    return { number: full, valid: j.userError === 'INVALID_INPUT' ? false : null, status: j.userError === 'INVALID_INPUT' ? 'invalid_format' : 'unavailable', note: `VIES: ${j.userError}`, source: 'VIES', checked_at: nowIso() };
  }
  const out = { number: full, valid: !!(j.valid ?? j.isValid), status: (j.valid ?? j.isValid) ? 'valid' : 'invalid', checked_at: j.requestDate || nowIso(), source: 'VIES' };
  memo(key, 600, out);
  return out;
}
