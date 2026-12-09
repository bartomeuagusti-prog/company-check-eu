import { upstream, ApiError, clean, nowIso } from '../util.js';
const BASE = 'https://data.brreg.no/enhetsregisteret/api';
export const meta = {
  code: 'NO', name: 'Norway', id_label: 'Organisasjonsnummer (9 digits)', search: true, officers: true,
  registry: { name: 'Brønnøysundregistrene — Enhetsregisteret (open data API)', url: BASE, licence: 'Norsk lisens for offentlige data (NLOD) 2.0', licence_url: 'https://data.norge.no/nlod/en/2.0', attribution: 'Contains data under the Norwegian licence for Open Government data (NLOD) made available by Brønnøysundregistrene', rate_limit: 'No published limit; we self-limit to 300/min' },
};
export function normaliseId(raw) {
  const d = clean(raw).replace(/^NO/, '').replace(/MVA$/, '');
  if (/^\d{9}$/.test(d)) return d;
  throw new ApiError(400, 'invalid_id', 'Norway: send the 9-digit organisasjonsnummer (optionally NO…MVA).');
}
function map(e) {
  const a = e.forretningsadresse || e.postadresse || {};
  let status = 'active', detail = 'Registered in Enhetsregisteret';
  if (e.slettedato) { status = 'inactive'; detail = 'Deleted on ' + e.slettedato; }
  else if (e.konkurs) { status = 'inactive'; detail = 'Bankruptcy (konkurs)'; }
  else if (e.underTvangsavviklingEllerTvangsopplosning) { status = 'active'; detail = 'Under compulsory dissolution'; }
  else if (e.underAvvikling) { status = 'active'; detail = 'Under liquidation (avvikling)'; }
  return {
    country: 'NO', id: e.organisasjonsnummer, id_type: 'Organisasjonsnummer', name: e.navn, status, status_detail: detail,
    legal_form: { code: e.organisasjonsform?.kode || null, label: e.organisasjonsform?.beskrivelse || null, scheme: 'Brreg organisasjonsform' },
    registration_date: e.registreringsdatoEnhetsregisteret || null, founded: e.stiftelsesdato || null,
    address: { full: [...(a.adresse || []), [a.postnummer, a.poststed].filter(Boolean).join(' ')].filter(Boolean).join(', ') || null, postcode: a.postnummer || null, city: a.poststed || null, country_code: a.landkode || 'NO' },
    activity: { code: e.naeringskode1?.kode || null, label: e.naeringskode1?.beskrivelse || null, scheme: 'SN2007 (NACE)' },
    employees: e.antallAnsatte ?? null,
    identifiers: { organisasjonsnummer: e.organisasjonsnummer, vat: e.registrertIMvaregisteret ? `NO${e.organisasjonsnummer}MVA` : null },
    vat_registered_no: !!e.registrertIMvaregisteret,
  };
}
export async function byId(id, { officers } = {}) {
  const res = await upstream('no', `${BASE}/enheter/${id}`);
  if (res.status === 404 || res.status === 410) {
    if (res.status === 410) { try { const e = await res.json(); if (e && e.organisasjonsnummer) return { ...map({ ...e, slettedato: e.slettedato || 'unknown date' }), retrieved_at: nowIso() }; } catch { /* */ } }
    return null;
  }
  if (!res.ok) throw new ApiError(502, 'upstream_error', `Brreg answered HTTP ${res.status}.`);
  const out = { ...map(await res.json()), retrieved_at: nowIso() };
  if (officers) {
    const r = await upstream('no', `${BASE}/enheter/${id}/roller`);
    if (r.ok) {
      const j = await r.json(); out.officers = [];
      for (const g of j.rollegrupper || []) for (const x of g.roller || []) {
        if (x.fratraadt || x.avregistrert) continue;
        if (x.person) out.officers.push({ type: 'person', name: [x.person.navn?.fornavn, x.person.navn?.mellomnavn, x.person.navn?.etternavn].filter(Boolean).join(' '), role: x.type?.beskrivelse || null });
        else if (x.enhet) out.officers.push({ type: 'company', name: (x.enhet.navn || []).join(' '), role: x.type?.beskrivelse || null, id: x.enhet.organisasjonsnummer || null });
      }
    }
  }
  return out;
}
export async function search(name) {
  const res = await upstream('no', `${BASE}/enheter?navn=${encodeURIComponent(name)}&size=5`);
  if (!res.ok) throw new ApiError(502, 'upstream_error', `Brreg answered HTTP ${res.status}.`);
  const j = await res.json();
  return (j._embedded?.enheter || []).map((e) => { const m = map(e); return { country: 'NO', id: m.id, name: m.name, status: m.status, city: m.address.city, legal_form: m.legal_form.label }; });
}
export const peppolIds = (c) => [`0192:${c.id}`];
export const fromId = (id) => ({ vat: null, peppol: [`0192:${id}`] });
