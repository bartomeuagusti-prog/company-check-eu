import { upstream, ApiError, clean, nowIso } from '../util.js';
const BASE = 'https://recherche-entreprises.api.gouv.fr';
const FORMS = { '1000': 'Entrepreneur individuel', '5410': 'SARL nationale', '5499': 'Société à responsabilité limitée (SARL)', '5498': 'SARL unipersonnelle (EURL)', '5599': 'SA à conseil d\'administration', '5699': 'SA à directoire', '5710': 'Société par actions simplifiée (SAS)', '5720': 'SAS à associé unique (SASU)', '6540': 'Société civile immobilière (SCI)', '9220': 'Association déclarée', '5202': 'Société en nom collectif (SNC)', '6599': 'Société civile' };
export const meta = {
  code: 'FR', name: 'France', id_label: 'SIREN (9 digits) or SIRET (14 digits)', search: true, officers: true,
  registry: { name: 'API Recherche d\'entreprises (DINUM) — RNE + Sirene (INSEE)', url: BASE, licence: 'Licence Ouverte / Open Licence 2.0 (Etalab)', licence_url: 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/', attribution: 'Source: DINUM / INSEE / INPI (RNE)', rate_limit: '7 requests/second per IP and 30/s per network (ASN), documented. Cloudflare\'s shared network often hits the ASN limit: we retry, cache 24 h, and fall back to INSEE API Sirene when INSEE_API_KEY is configured (pending).' },
};
export function normaliseId(raw) {
  const d = clean(raw).replace(/^FR\d{2}(?=\d{9}$)/, '');
  if (/^\d{14}$/.test(d)) return d.slice(0, 9);
  if (/^\d{9}$/.test(d)) return d;
  throw new ApiError(400, 'invalid_id', 'France: send a 9-digit SIREN, a 14-digit SIRET or a French VAT number (FRkk + SIREN).');
}
export function vatFromSiren(siren) { const k = (12 + 3 * (Number(siren) % 97)) % 97; return 'FR' + String(k).padStart(2, '0') + siren; }
function map(r, officers) {
  const s = r.siege || {};
  const st = r.etat_administratif || s.etat_administratif;
  const out = {
    country: 'FR', id: r.siren, id_type: 'SIREN', name: r.nom_raison_sociale || r.nom_complet,
    status: st === 'A' ? 'active' : st === 'C' ? 'inactive' : 'unknown', status_detail: st === 'C' ? `Ceased${r.date_fermeture ? ' on ' + r.date_fermeture : ''}` : st === 'A' ? 'Active (Sirene)' : null,
    legal_form: { code: r.nature_juridique || null, label: FORMS[r.nature_juridique] || null, scheme: 'INSEE catégorie juridique' },
    registration_date: r.date_creation || null,
    address: { full: s.adresse || null, postcode: s.code_postal || null, city: s.libelle_commune || null, country_code: 'FR' },
    activity: { code: r.activite_principale || null, scheme: 'NAF rév. 2', label: null },
    identifiers: { siren: r.siren, siret_head_office: s.siret || null, vat: vatFromSiren(r.siren) },
    sole_trader: !!(r.complements && r.complements.est_entrepreneur_individuel),
    last_updated: r.date_mise_a_jour || null,
  };
  if (officers) {
    out.officers = (r.dirigeants || []).map((d) => d.type_dirigeant === 'personne morale'
      ? { type: 'company', name: d.denomination || null, role: d.qualite || null, id: d.siren || null }
      : { type: 'person', name: [d.prenoms, d.nom].filter(Boolean).join(' ') || null, role: d.qualite || null });
  }
  return out;
}
async function query(q, n) {
  const res = await upstream('fr', `${BASE}/search?q=${encodeURIComponent(q)}&page=1&per_page=${n}`, {}, 8000, 3);
  if (res.status === 400) return [];
  if (!res.ok) throw new ApiError(502, 'upstream_error', `France registry answered HTTP ${res.status}.`);
  return (await res.json()).results || [];
}
export async function byId(id, { officers, env } = {}) {
  try {
    const r = (await query(id, 3)).find((x) => x.siren === id);
    return r ? { ...map(r, officers), retrieved_at: nowIso() } : null;
  } catch (e) {
    if (env && env.INSEE_API_KEY && e instanceof ApiError && e.code.startsWith('upstream_')) return inseeById(id, env.INSEE_API_KEY);
    throw e;
  }
}
// Fallback: INSEE API Sirene 3.11 (free key from portail-api.insee.fr; Licence Ouverte 2.0). Officers not available there.
async function inseeById(siren, key) {
  const h = { 'X-INSEE-Api-Key-Integration': key };
  const res = await upstream('fr', `https://api.insee.fr/api-sirene/3.11/siren/${siren}`, { headers: h });
  if (res.status === 404) return null;
  if (!res.ok) throw new ApiError(502, 'upstream_error', `INSEE Sirene answered HTTP ${res.status}.`);
  const u = (await res.json()).uniteLegale || {}; const per = (u.periodesUniteLegale || [])[0] || {};
  const siret = per.nicSiegeUniteLegale ? siren + per.nicSiegeUniteLegale : null;
  let address = { full: null, postcode: null, city: null, country_code: 'FR' };
  if (siret) {
    const r2 = await upstream('fr', `https://api.insee.fr/api-sirene/3.11/siret/${siret}`, { headers: h });
    if (r2.ok) { const a = (await r2.json()).etablissement?.adresseEtablissement || {}; address = { full: [a.numeroVoieEtablissement, a.typeVoieEtablissement, a.libelleVoieEtablissement, a.codePostalEtablissement, a.libelleCommuneEtablissement].filter(Boolean).join(' ') || null, postcode: a.codePostalEtablissement || null, city: a.libelleCommuneEtablissement || null, country_code: 'FR' }; }
  }
  const st = per.etatAdministratifUniteLegale;
  return { country: 'FR', id: siren, id_type: 'SIREN', name: per.denominationUniteLegale || [per.prenomUsuelUniteLegale || u.prenom1UniteLegale, per.nomUniteLegale].filter(Boolean).join(' ') || null,
    status: st === 'A' ? 'active' : st === 'C' ? 'inactive' : 'unknown', status_detail: st === 'C' ? 'Ceased (Sirene)' : st === 'A' ? 'Active (Sirene)' : null,
    legal_form: { code: per.categorieJuridiqueUniteLegale || null, label: FORMS[per.categorieJuridiqueUniteLegale] || null, scheme: 'INSEE catégorie juridique' },
    registration_date: u.dateCreationUniteLegale || null, address, activity: { code: per.activitePrincipaleUniteLegale || null, scheme: 'NAF', label: null },
    identifiers: { siren, siret_head_office: siret, vat: vatFromSiren(siren) }, sole_trader: per.categorieJuridiqueUniteLegale === '1000', retrieved_at: nowIso(), source_fallback: 'INSEE API Sirene' };
}
export async function search(name) {
  return (await query(name, 5)).map((r) => { const m = map(r, false); return { country: 'FR', id: m.id, name: m.name, status: m.status, city: m.address.city, legal_form: m.legal_form.label || m.legal_form.code }; });
}
export function peppolIds(c) {
  const ids = [`0002:${c.identifiers.siren}`, `0225:${c.identifiers.siren}`];
  if (c.identifiers.siret_head_office) ids.push(`0009:${c.identifiers.siret_head_office}`);
  ids.push(`9957:${c.identifiers.vat.toLowerCase()}`);
  return ids;
}

// Used when the registry is temporarily unavailable: VAT and Peppol ids can still be derived from the SIREN.
export const fromId = (siren) => ({ vat: vatFromSiren(siren), peppol: [`0002:${siren}`, `0225:${siren}`, `9957:${vatFromSiren(siren).toLowerCase()}`] });
