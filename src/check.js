import { ApiError, clean, cached, nowIso } from './util.js';
import * as FR from './sources/fr.js';
import * as NO from './sources/no.js';
import * as FI from './sources/fi.js';
import * as CZ from './sources/cz.js';
import * as PL from './sources/pl.js';
import * as GB from './sources/gb.js';
import * as VIES from './sources/vies.js';
import * as PEPPOL from './sources/peppol.js';

export const REGISTRIES = { FR, NO, FI, CZ, PL, GB };
const EU_NAMES = { AT: 'Austria', BE: 'Belgium', BG: 'Bulgaria', CY: 'Cyprus', DE: 'Germany', DK: 'Denmark', EE: 'Estonia', EL: 'Greece', ES: 'Spain', HR: 'Croatia', HU: 'Hungary', IE: 'Ireland', IT: 'Italy', LT: 'Lithuania', LU: 'Luxembourg', LV: 'Latvia', MT: 'Malta', NL: 'Netherlands', PT: 'Portugal', RO: 'Romania', SE: 'Sweden', SI: 'Slovenia', SK: 'Slovakia', XI: 'Northern Ireland' };

export function countries(env = {}) {
  const reg = Object.values(REGISTRIES).map((m) => ({
    code: m.meta.code, name: m.meta.name, registry: true, registry_status: m.meta.requires_secret && !env[m.meta.requires_secret] ? 'pending' : 'live',
    id: m.meta.id_label, name_search: m.meta.search, officers: m.meta.officers, vat_check: m.meta.code === 'NO' ? 'Brreg MVA register' : m.meta.code === 'GB' ? 'not in VIES' : 'VIES', peppol: true,
    source: m.meta.registry,
  }));
  const vatOnly = Object.entries(EU_NAMES).map(([code, name]) => ({ code, name, registry: false, registry_status: 'not_covered_yet', vat_check: 'VIES', peppol: 'from VAT number' }));
  return { countries: [...reg, ...vatOnly], other_sources: { vies: VIES.meta, peppol: PEPPOL.meta } };
}

function normCountry(c) {
  const cc = String(c || '').trim().toUpperCase();
  if (cc === 'UK') return 'GB'; if (cc === 'GR') return 'EL';
  return cc;
}
const bool = (v, d) => (v === undefined || v === null || v === '' ? d : !['0', 'false', 'no', 'off'].includes(String(v).toLowerCase()));

export async function search(p, env, ctx) {
  const cc = normCountry(p.country); const q = String(p.q || p.name || '').trim();
  const R = REGISTRIES[cc];
  if (!R) throw new ApiError(422, 'country_not_supported', `Name search is available for: ${Object.keys(REGISTRIES).join(', ')}.`);
  if (q.length < 2 || q.length > 120) throw new ApiError(400, 'invalid_query', 'Send `q` (2–120 characters).');
  const { value, cache } = await cached(env, ctx, `search:${cc}:${q.toLowerCase()}`, 86400, () => R.search(q, { env }));
  return { country: cc, query: q, results: value, cache, source: R.meta.registry };
}

export async function check(p, env, ctx) {
  const cc = normCountry(p.country || (p.vat ? clean(p.vat).slice(0, 2) : ''));
  if (!cc) throw new ApiError(400, 'missing_country', 'Send `country` (ISO 3166-1 alpha-2, e.g. FR) — or a `vat` with country prefix.');
  const R = REGISTRIES[cc];
  if (!R && !EU_NAMES[cc]) throw new ApiError(422, 'country_not_supported', `Country ${cc} is not supported. See /v1/countries.`);
  const wantOfficers = bool(p.officers, false), wantVat = bool(p.vat_check, true), wantPeppol = bool(p.peppol, true);
  if (!p.id && !p.vat && !p.name) throw new ApiError(400, 'missing_identifier', 'Send one of `id` (registry number), `vat` or `name`.');
  const warnings = []; const sources = [];
  let company = null, candidates, cacheState = null, registryPending = false, registryError, fallback = null;

  if (R && (p.id || p.name || (p.vat && cc !== 'GB'))) {
    let id = null;
    if (p.id) id = R.normaliseId(p.id);
    else if (p.vat && ['FR', 'NO', 'FI', 'CZ'].includes(cc)) { try { id = R.normaliseId(p.vat); } catch { /* not derivable */ } }
    if (!id && p.name) {
      let s = { results: [] };
      try { s = await search({ country: cc, q: p.name }, env, ctx); } catch (e) { if (e instanceof ApiError && (['source_pending', 'search_not_supported'].includes(e.code) || e.code.startsWith('upstream_'))) { warnings.push(e.message); registryPending = e.code !== 'search_not_supported'; if (e.code.startsWith('upstream_')) registryError = e.code; } else throw e; }
      candidates = s.results;
      if (!candidates.length) warnings.push('No company found for that name.');
      else { id = candidates[0].id; warnings.push(`Resolved by name: picked the first of ${candidates.length} match(es). Pass \`id\` for an exact check.`); }
    }
    if (id) {
      try {
        const r = await cached(env, ctx, `reg:${cc}:${id}:${wantOfficers ? 1 : 0}`, 86400, async () => (await R.byId(id, { officers: wantOfficers, env })) || null);
        company = r.value; cacheState = r.cache;
        if (!company) warnings.push(`No ${R.meta.name} registry record found for ${id}.`);
        sources.push({ ...R.meta.registry, used_for: 'registry' });
      } catch (e) {
        if (e instanceof ApiError && e.code === 'source_pending') { warnings.push(e.message); registryPending = true; }
        else if (e instanceof ApiError && e.code.startsWith('upstream_')) { warnings.push(`Registry temporarily unavailable: ${e.message} VAT and Peppol checks were still run.`); registryPending = true; registryError = e.code; }
        else throw e;
      }
      if (!company && registryPending && R.fromId) fallback = R.fromId(id);
    } else if (!p.name && p.vat) warnings.push(`For ${cc}, the registry number cannot be derived from the VAT number; send \`id\` to also get the registry record.`);
  } else if (!R && (p.id || p.name)) warnings.push(`Registry for ${cc} is not covered yet; only VAT (VIES) and Peppol checks were run.`);

  if (company && wantOfficers && company.officers && company.officers.some((o) => o.type === 'person')) warnings.push('Officer data contains personal data: use it only for a lawful purpose (e.g. KYB/AML, contract checks) and do not build profiles. See /legal.');
  if (company && company.sole_trader) warnings.push('This entity is a sole trader: the record is personal data of a natural person.');

  // VAT
  let vat = null;
  const vatNumber = p.vat ? clean(p.vat) : company?.identifiers?.vat || fallback?.vat || null;
  if (wantVat) {
    if (cc === 'NO') {
      vat = company ? { number: company.identifiers.vat || `NO${company.id}MVA`, valid: company.vat_registered_no, status: company.vat_registered_no ? 'registered' : 'not_registered', source: 'Brreg Merverdiavgiftsregisteret (Norway is not in VIES)', checked_at: company.retrieved_at || nowIso() } : null;
    } else if (vatNumber) {
      vat = await VIES.checkVat(vatNumber, cc);
      if (vat.source === 'VIES' && vat.status !== 'not_applicable') sources.push({ ...VIES.meta, used_for: 'vat' });
      if (!p.vat && company) vat.derived_from_registry = true;
    } else vat = { valid: null, status: 'no_vat_number', note: 'No VAT number given or found in the registry record.' };
  }

  // Peppol
  let peppol = null;
  if (wantPeppol) {
    const ids = [];
    if (company && R) ids.push(...R.peppolIds(company));
    else if (fallback) ids.push(...fallback.peppol);
    if (vatNumber) ids.push(...PEPPOL.idsFromVat(vatNumber.replace(/^GR/, 'EL')));
    peppol = await PEPPOL.peppolCheck(env, ctx, ids);
    sources.push({ ...PEPPOL.meta, used_for: 'peppol' });
  }

  const summary = {
    exists: company ? true : (R && (p.id || p.name) && !registryPending ? false : null),
    active: company ? company.status === 'active' : null,
    vat_valid: vat ? vat.valid : null,
    peppol_registered: peppol ? peppol.registered : null,
    can_receive_peppol_invoices: peppol ? peppol.can_receive_invoices : null,
  };
  return { query: { country: cc, id: p.id || null, vat: p.vat || null, name: p.name || null, officers: wantOfficers }, summary, company, candidates, vat, peppol, registry_error: registryError, warnings, sources, cache: cacheState, generated_at: nowIso(), disclaimer: 'Data from official public sources, provided as-is. Not an official extract.' };
}

export async function vatOnly(p) {
  if (!p.vat) throw new ApiError(400, 'missing_vat', 'Send `vat`, e.g. FR40303265045.');
  return { vat: await VIES.checkVat(p.vat, normCountry(p.country)), source: VIES.meta };
}
export async function peppolOnly(p, env, ctx) {
  const ids = [];
  if (p.participant) {
    const v = String(p.participant).replace(/^iso6523-actorid-upis::/i, '').trim();
    if (!/^\d{4}:[^\s]{1,130}$/.test(v)) throw new ApiError(400, 'invalid_participant', 'participant must look like 0192:923609016');
    ids.push(v);
  }
  if (p.vat) { const { full } = VIES.splitVat(p.vat, normCountry(p.country)); ids.push(...PEPPOL.idsFromVat(full)); }
  if (p.country && p.id) {
    const cc = normCountry(p.country); const R = REGISTRIES[cc];
    if (!R) throw new ApiError(422, 'country_not_supported', 'Registry id lookups: FR, NO, FI, CZ, PL, GB. Otherwise send `vat` or `participant`.');
    const id = R.normaliseId(p.id);
    if (cc === 'NO') ids.push(`0192:${id}`);
    else if (cc === 'FR') ids.push(`0002:${id}`, `0225:${id}`, `9957:${FR.vatFromSiren(id).toLowerCase()}`);
    else if (cc === 'FI') ids.push(`0216:0037${id.replace('-', '')}`);
    else { const c = await R.byId(id, { env }); if (c) ids.push(...R.peppolIds(c)); }
  }
  if (!ids.length) throw new ApiError(400, 'missing_identifier', 'Send `participant` (scheme:value), `vat`, or `country`+`id`.');
  return { peppol: await PEPPOL.peppolCheck(env, ctx, ids), source: PEPPOL.meta };
}
