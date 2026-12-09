import { upstream, ApiError, clean, nowIso } from '../util.js';
const BASE = 'https://avoindata.prh.fi/opendata-ytj-api/v3';
export const meta = {
  code: 'FI', name: 'Finland', id_label: 'Y-tunnus / Business ID (1234567-8)', search: true, officers: false,
  registry: { name: 'PRH — Finnish Patent and Registration Office, YTJ open data API v3', url: BASE, licence: 'Creative Commons Attribution 4.0 (CC BY 4.0)', licence_url: 'https://creativecommons.org/licenses/by/4.0/', attribution: 'Source: Finnish Patent and Registration Office (PRH), CC BY 4.0. Not a PRH service.', rate_limit: 'No published limit; we self-limit to 120/min' },
};
export function normaliseId(raw) {
  let d = clean(raw).replace(/^FI/, '');
  if (/^\d{8}$/.test(d)) d = d.slice(0, 7) + '-' + d.slice(7);
  else if (/^\d{7}-?\d$/.test(String(raw).trim())) d = String(raw).trim().replace(/^(\d{7})-?(\d)$/, '$1-$2');
  if (/^\d{7}-\d$/.test(d)) return d;
  throw new ApiError(400, 'invalid_id', 'Finland: send the Business ID (Y-tunnus) like 0112038-9, or FI01120389.');
}
const en = (arr) => (arr || []).find((x) => x.languageCode === '3')?.description || (arr || [])[0]?.description || null;
function map(c) {
  const name = (c.names || []).find((n) => n.type === '1' && !n.endDate)?.name || (c.names || [])[0]?.name || null;
  const form = (c.companyForms || []).find((f) => !f.endDate) || (c.companyForms || [])[0];
  const addr = (c.addresses || []).find((a) => a.type === 1) || (c.addresses || [])[0] || {};
  const city = (addr.postOffices || []).find((p) => p.languageCode === '1')?.city || (addr.postOffices || [])[0]?.city || null;
  const situations = (c.companySituations || []).filter((s) => !s.endDate).map((s) => en(s.descriptions) || s.type);
  const trade = (c.registeredEntries || []).find((e) => e.register === '1' && !e.endDate);
  const registered = c.tradeRegisterStatus === '1' || (trade && trade.type === '1');
  const street = [addr.street, addr.buildingNumber, addr.entrance, addr.apartmentNumber].filter(Boolean).join(' ');
  const digits = c.businessId.value.replace('-', '');
  return {
    country: 'FI', id: c.businessId.value, id_type: 'Y-tunnus', name,
    status: c.endDate ? 'inactive' : registered ? 'active' : 'unknown',
    status_detail: [registered ? 'Registered in the Trade Register' : (trade ? en(trade.descriptions) : null), ...situations].filter(Boolean).join('; ') || null,
    legal_form: { code: form?.type || null, label: en(form?.descriptions), scheme: 'PRH company form' },
    registration_date: c.registrationDate || c.businessId.registrationDate || null,
    address: { full: [street, [addr.postCode, city].filter(Boolean).join(' ')].filter(Boolean).join(', ') || null, postcode: addr.postCode || null, city, country_code: 'FI' },
    activity: { code: c.mainBusinessLine?.type || null, label: en(c.mainBusinessLine?.descriptions), scheme: 'TOL (Finnish NACE)' },
    identifiers: { business_id: c.businessId.value, euid: c.euId?.value || null, vat: 'FI' + digits },
    last_updated: c.lastModified || null,
  };
}
export async function byId(id) {
  const res = await upstream('fi', `${BASE}/companies?businessId=${encodeURIComponent(id)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new ApiError(502, 'upstream_error', `PRH answered HTTP ${res.status}.`);
  const c = ((await res.json()).companies || [])[0];
  return c ? { ...map(c), retrieved_at: nowIso(), officers_note: 'Officers are not part of PRH open data.' } : null;
}
export async function search(name) {
  const res = await upstream('fi', `${BASE}/companies?name=${encodeURIComponent(name)}`);
  if (res.status === 404) return [];
  if (!res.ok) throw new ApiError(502, 'upstream_error', `PRH answered HTTP ${res.status}.`);
  return ((await res.json()).companies || []).slice(0, 5).map((c) => { const m = map(c); return { country: 'FI', id: m.id, name: m.name, status: m.status, city: m.address.city, legal_form: m.legal_form.label }; });
}
export const peppolIds = (c) => [`0216:0037${c.id.replace('-', '')}`];
export const fromId = (id) => ({ vat: 'FI' + id.replace('-', ''), peppol: [`0216:0037${id.replace('-', '')}`] });
