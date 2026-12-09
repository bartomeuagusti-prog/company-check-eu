import { upstream, ApiError, clean, nowIso, dmyToIso } from '../util.js';
const BASE = 'https://api-krs.ms.gov.pl/api/krs';
export const meta = {
  code: 'PL', name: 'Poland', id_label: 'KRS number (10 digits)', search: false, officers: true,
  registry: { name: 'Krajowy Rejestr Sądowy — open API of the Ministry of Justice', url: BASE, licence: 'Re-use under the Polish Act on open data and re-use of public sector information (Dz.U. 2023 poz. 1524); KRS Act art. 4b', licence_url: 'https://www.gov.pl/web/sprawiedliwosc/uruchomienie-otwartego-api-krajowego-rejestru-sadowego', attribution: 'Source: Krajowy Rejestr Sądowy, Ministerstwo Sprawiedliwości', rate_limit: 'No published limit; we self-limit to 60/min' },
};
export function normaliseId(raw) {
  const d = clean(raw).replace(/^KRS/, '');
  if (/^\d{1,10}$/.test(d)) return d.padStart(10, '0');
  throw new ApiError(400, 'invalid_id', 'Poland: send the KRS number (up to 10 digits). Name search is not available for Poland.');
}
export async function byId(id, { officers } = {}) {
  let j = null;
  for (const reg of ['P', 'S']) {
    const res = await upstream('pl', `${BASE}/OdpisAktualny/${id}?rejestr=${reg}&format=json`);
    if (res.status === 404 || res.status === 204) continue;
    if (!res.ok) throw new ApiError(502, 'upstream_error', `KRS answered HTTP ${res.status}.`);
    j = await res.json(); break;
  }
  if (!j || !j.odpis) return null;
  const h = j.odpis.naglowekA || {}; const d = j.odpis.dane || {}; const d1 = d.dzial1 || {};
  const p = d1.danePodmiotu || {}; const adr = d1.siedzibaIAdres?.adres || {};
  const ids = p.identyfikatory || {};
  const liquidation = !!(d.dzial6 && (d.dzial6.likwidacja || d.dzial6.postepowanieUpadlosciowe));
  const deleted = !!h.dataWykreslenia || !!h.dataWykresleniaZRejestruPrzedsiebiorcow;
  const out = {
    country: 'PL', id, id_type: 'KRS', name: p.nazwa || null,
    status: deleted ? 'inactive' : 'active', status_detail: deleted ? 'Removed from KRS' : liquidation ? 'Liquidation or insolvency entry present' : `Registered in KRS (${h.rejestr === 'RejS' ? 'associations register' : 'entrepreneurs register'})`,
    legal_form: { code: null, label: p.formaPrawna || null, scheme: 'KRS forma prawna' },
    registration_date: dmyToIso(h.dataRejestracjiWKRS),
    address: { full: [[adr.ulica, adr.nrDomu].filter(Boolean).join(' ') + (adr.nrLokalu ? '/' + adr.nrLokalu : ''), [adr.kodPocztowy, adr.miejscowosc].filter(Boolean).join(' ')].filter((x) => x && x.trim()).join(', ') || null, postcode: adr.kodPocztowy || null, city: adr.miejscowosc || null, country_code: 'PL' },
    activity: { code: null, label: null, scheme: null },
    identifiers: { krs: id, nip: ids.nip || null, regon: ids.regon || null, vat: ids.nip ? 'PL' + ids.nip : null },
    last_updated: dmyToIso(h.stanZDnia),
    retrieved_at: nowIso(),
  };
  if (officers) {
    const sk = d.dzial2?.reprezentacja?.sklad || [];
    out.officers = sk.map((x) => ({ type: 'person', name: null, role: x.funkcjaWOrganie || null, suspended: !!x.czyZawieszona }));
    out.officers_note = 'KRS open API masks officer names; only roles are returned.';
  }
  return out;
}
export async function search() { throw new ApiError(422, 'search_not_supported', 'Poland: the KRS open API has no name search. Send the KRS number in `id`, or a Polish VAT number in `vat`.'); }
export const peppolIds = (c) => (c.identifiers.nip ? [`9945:pl${c.identifiers.nip}`] : []);
