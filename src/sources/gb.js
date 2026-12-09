import { upstream, ApiError, clean, nowIso } from '../util.js';
const BASE = 'https://api.company-information.service.gov.uk';
export const meta = {
  code: 'GB', name: 'United Kingdom', id_label: 'Companies House company number (8 chars, e.g. 00445790 or SC123456)', search: true, officers: true, requires_secret: 'CH_API_KEY',
  registry: { name: 'Companies House Public Data API', url: BASE, licence: 'Companies House register data: no restrictions on re-use (Companies House public task statement); OGL v3.0 for its own publications', licence_url: 'https://www.gov.uk/government/publications/companies-house-accreditation-to-information-fair-traders-scheme/public-task-copyright-and-crown-copyright', attribution: 'Source: Companies House', rate_limit: '600 requests per 5 minutes per key (documented); we self-limit to 500' },
};
export function normaliseId(raw) {
  let d = clean(raw);
  if (/^\d{1,8}$/.test(d)) d = d.padStart(8, '0');
  if (/^[A-Z]{2}\d{6}$|^\d{8}$/.test(d)) return d;
  throw new ApiError(400, 'invalid_id', 'United Kingdom: send the 8-character Companies House number, e.g. 00445790 or SC123456.');
}
function auth(env) {
  if (!env.CH_API_KEY) throw new ApiError(503, 'source_pending', 'United Kingdom registry is pending: the Companies House API key is not configured yet. VAT and Peppol checks still work with `vat`.');
  return { authorization: 'Basic ' + btoa(env.CH_API_KEY + ':') };
}
export async function byId(id, { officers, env } = {}) {
  const h = auth(env);
  const res = await upstream('gb', `${BASE}/company/${id}`, { headers: h });
  if (res.status === 404) return null;
  if (!res.ok) throw new ApiError(502, 'upstream_error', `Companies House answered HTTP ${res.status}.`);
  const c = await res.json(); const a = c.registered_office_address || {};
  const out = {
    country: 'GB', id: c.company_number, id_type: 'Company number', name: c.company_name,
    status: c.company_status === 'active' ? 'active' : ['dissolved', 'closed', 'converted-closed', 'removed'].includes(c.company_status) ? 'inactive' : 'unknown',
    status_detail: c.company_status_detail || c.company_status || null,
    legal_form: { code: c.type || null, label: null, scheme: 'Companies House company type' },
    registration_date: c.date_of_creation || null,
    address: { full: [a.premises, a.address_line_1, a.address_line_2, a.locality, a.region, a.postal_code].filter(Boolean).join(', ') || null, postcode: a.postal_code || null, city: a.locality || null, country_code: 'GB' },
    activity: { code: (c.sic_codes || [])[0] || null, label: null, scheme: 'UK SIC 2007' },
    identifiers: { company_number: c.company_number, vat: null },
    retrieved_at: nowIso(),
  };
  if (officers) {
    const r = await upstream('gb', `${BASE}/company/${id}/officers?items_per_page=35`, { headers: h });
    if (r.ok) out.officers = ((await r.json()).items || []).filter((o) => !o.resigned_on).map((o) => ({ type: o.identification ? 'company' : 'person', name: o.name, role: o.officer_role, appointed_on: o.appointed_on || null }));
  }
  return out;
}
export async function search(name, { env } = {}) {
  const res = await upstream('gb', `${BASE}/search/companies?q=${encodeURIComponent(name)}&items_per_page=5`, { headers: auth(env) });
  if (!res.ok) throw new ApiError(502, 'upstream_error', `Companies House answered HTTP ${res.status}.`);
  return ((await res.json()).items || []).map((i) => ({ country: 'GB', id: i.company_number, name: i.title, status: i.company_status === 'active' ? 'active' : 'inactive', city: i.address?.locality || null, legal_form: i.company_type || null }));
}
export const peppolIds = () => [];
