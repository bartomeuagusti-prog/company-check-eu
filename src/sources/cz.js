import { upstream, ApiError, clean, nowIso } from '../util.js';
const BASE = 'https://ares.gov.cz/ekonomicke-subjekty-v-be/rest';
const FORMS = { '101': 'Fyzická osoba podnikající (sole trader)', '112': 'Společnost s ručením omezeným (s.r.o.)', '121': 'Akciová společnost (a.s.)', '111': 'Veřejná obchodní společnost', '113': 'Komanditní společnost', '141': 'Obecně prospěšná společnost', '205': 'Družstvo', '301': 'Státní podnik', '331': 'Příspěvková organizace', '706': 'Spolek', '801': 'Obec', '931': 'Evropská společnost (SE)' };
export const meta = {
  code: 'CZ', name: 'Czech Republic', id_label: 'IČO (8 digits)', search: true, officers: false,
  registry: { name: 'ARES — Administrativní registr ekonomických subjektů (Ministry of Finance)', url: BASE, licence: 'Public data; free use under the ARES operating conditions (no explicit open licence published). Data is informative only.', licence_url: 'https://mf.gov.cz/cs/ministerstvo/informacni-systemy/ares', attribution: 'Source: ARES, Ministerstvo financí ČR', rate_limit: 'Max 500 requests/min (operating conditions); we self-limit to 250/min and cache' },
};
export function normaliseId(raw) {
  const d = clean(raw).replace(/^CZ/, '');
  if (/^\d{1,8}$/.test(d)) return d.padStart(8, '0');
  throw new ApiError(400, 'invalid_id', 'Czech Republic: send the 8-digit IČO (or CZ + IČO for legal entities).');
}
function map(s) {
  const reg = s.seznamRegistraci || {};
  const active = !s.datumZaniku && (reg.stavZdrojeVr === 'AKTIVNI' || reg.stavZdrojeRes === 'AKTIVNI' || reg.stavZdrojeRzp === 'AKTIVNI');
  const a = s.sidlo || {};
  return {
    country: 'CZ', id: s.ico, id_type: 'IČO', name: s.obchodniJmeno || null,
    status: s.datumZaniku ? 'inactive' : active ? 'active' : 'unknown',
    status_detail: s.datumZaniku ? 'Ceased on ' + s.datumZaniku : reg.stavZdrojeVr === 'AKTIVNI' ? 'Active in the Public Register' : null,
    legal_form: { code: s.pravniForma || null, label: FORMS[s.pravniForma] || null, scheme: 'ČSÚ právní forma' },
    registration_date: s.datumVzniku || null,
    address: { full: a.textovaAdresa || null, postcode: a.psc ? String(a.psc) : null, city: a.nazevObce || null, country_code: a.kodStatu || 'CZ' },
    activity: { code: (s.czNace || s.czNace2008 || [])[0] || null, label: null, scheme: 'CZ-NACE' },
    identifiers: { ico: s.ico, vat: s.dic || null },
    vat_registered_cz: reg.stavZdrojeDph === 'AKTIVNI',
    sole_trader: s.pravniForma === '101',
    last_updated: s.datumAktualizace || null,
  };
}
export async function byId(id) {
  const res = await upstream('cz', `${BASE}/ekonomicke-subjekty/${id}`);
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new ApiError(502, 'upstream_error', `ARES answered HTTP ${res.status}.`);
  return { ...map(await res.json()), retrieved_at: nowIso(), officers_note: 'Officers not included for CZ in this version.' };
}
export async function search(name) {
  const res = await upstream('cz', `${BASE}/ekonomicke-subjekty/vyhledat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ obchodniJmeno: name, start: 0, pocet: 5 }) });
  if (res.status === 400 || res.status === 404) return [];
  if (!res.ok) throw new ApiError(502, 'upstream_error', `ARES answered HTTP ${res.status}.`);
  return ((await res.json()).ekonomickeSubjekty || []).map((s) => { const m = map(s); return { country: 'CZ', id: m.id, name: m.name, status: m.status, city: m.address.city, legal_form: m.legal_form.label || m.legal_form.code }; });
}
export const peppolIds = (c) => (c.identifiers.vat ? [`9929:${c.identifiers.vat.toLowerCase()}`] : []);
