import { upstream, sha256Bytes, base32, nowIso, cached } from '../util.js';
export const SML_ZONE = 'participant.sml.prod.tech.peppol.org';
export const meta = {
  name: 'Peppol SML (OpenPeppol production DNS zone) + participant SMP', url: 'https://docs.peppol.eu/edelivery/',
  terms: 'Public Peppol dynamic-discovery infrastructure (DNS NAPTR + SMP ServiceGroup), queried per the Peppol Policy for use of Identifiers 4.4 (POLICY 7).',
  terms_url: 'https://docs.peppol.eu/edelivery/policies/Peppol-EDN-Policy-for-use-of-identifiers-4.4.0-2025-02-06.pdf',
};
export const SCHEMES = { '0002': 'FR:SIRENE', '0007': 'SE:ORGNR', '0009': 'FR:SIRET', '0184': 'DK:DIGST (CVR)', '0192': 'NO:ORG', '0208': 'BE:EN', '0211': 'IT:IVA', '0216': 'FI:OVT2', '0225': 'FR:CTC', '9910': 'HU:VAT', '9914': 'AT:VAT', '9920': 'ES:VAT', '9925': 'BE:VAT', '9926': 'BG:VAT', '9928': 'CY:VAT', '9929': 'CZ:VAT', '9930': 'DE:VAT', '9931': 'EE:VAT', '9932': 'GB:VAT', '9933': 'GR:VAT', '9934': 'HR:VAT', '9935': 'IE:VAT', '9937': 'LT:VAT', '9938': 'LU:VAT', '9939': 'LV:VAT', '9943': 'MT:VAT', '9944': 'NL:VAT', '9945': 'PL:VAT', '9946': 'PT:VAT', '9947': 'RO:VAT', '9949': 'SI:VAT', '9950': 'SK:VAT', '9957': 'FR:VAT' };
const VAT_SCHEME = { AT: '9914', BE: '9925', BG: '9926', CY: '9928', CZ: '9929', DE: '9930', EE: '9931', GB: '9932', EL: '9933', HR: '9934', IE: '9935', LT: '9937', LU: '9938', LV: '9939', MT: '9943', NL: '9944', PL: '9945', PT: '9946', RO: '9947', SI: '9949', SK: '9950', FR: '9957', ES: '9920', HU: '9910' };
export function idsFromVat(fullVat) {
  const cc = fullVat.slice(0, 2); const n = fullVat.slice(2); const ids = [];
  if (VAT_SCHEME[cc]) ids.push(`${VAT_SCHEME[cc]}:${(cc === 'EL' ? 'gr' : cc.toLowerCase()) + n.toLowerCase()}`);
  if (cc === 'BE') ids.unshift(`0208:${n.padStart(10, '0')}`);
  if (cc === 'DK') ids.push(`0184:${n}`);
  if (cc === 'SE' && /^\d{12}$/.test(n)) ids.push(`0007:${n.slice(0, 10)}`);
  if (cc === 'IT') ids.push(`0211:it${n}`);
  if (cc === 'FI') ids.push(`0216:0037${n}`);
  if (cc === 'NO') ids.push(`0192:${n.replace(/MVA$/i, '')}`);
  return ids;
}
export async function smlHost(id) {
  const h = base32(await sha256Bytes(id.toLowerCase()));
  return `${h}.iso6523-actorid-upis.${SML_ZONE}`;
}
async function resolveSmp(id) {
  const host = await smlHost(id);
  const r = await upstream('dns', `https://cloudflare-dns.com/dns-query?name=${host}&type=NAPTR`, { headers: { accept: 'application/dns-json' } }, 6000);
  if (!r.ok) throw new Error('dns ' + r.status);
  const j = await r.json();
  if (j.Status === 3) return null;
  for (const a of j.Answer || []) { const m = /"Meta:SMP"\s+"!\^?\.\*\$?!([^!]+)!"/.exec(a.data || ''); if (m) return m[1].replace(/\/$/, ''); }
  return null;
}
async function lookupOne(env, ctx, id) {
  const { value } = await cached(env, ctx, 'peppol:' + id.toLowerCase(), 21600, async () => {
    const smp = await resolveSmp(id);
    if (!smp) return { participant_id: `iso6523-actorid-upis::${id}`, registered: false };
    const out = { participant_id: `iso6523-actorid-upis::${id}`, scheme: SCHEMES[id.split(':')[0]] || id.split(':')[0], registered: true, smp_url: smp, receives_invoices: null, receives_credit_notes: null, document_types: null };
    try {
      const r = await upstream('smp', `${smp}/${encodeURIComponent('iso6523-actorid-upis::' + id)}`, { headers: { accept: 'application/xml, text/xml' } }, 8000);
      if (r.ok) {
        const xml = await r.text();
        const hrefs = [...xml.matchAll(/href="([^"]+)"/g)].map((m) => { try { return decodeURIComponent(decodeURIComponent(m[1])); } catch { return m[1]; } });
        out.document_types = hrefs.length;
        out.receives_invoices = hrefs.some((h) => /Invoice-2::Invoice##/.test(h));
        out.receives_credit_notes = hrefs.some((h) => /CreditNote-2::CreditNote##/.test(h));
      } else out.smp_error = `SMP HTTP ${r.status}`;
    } catch (e) { out.smp_error = 'SMP unreachable'; }
    return out;
  });
  return value;
}
export async function peppolCheck(env, ctx, ids) {
  const uniq = [...new Set(ids.map((x) => x.toLowerCase()))].slice(0, 6);
  if (!uniq.length) return { registered: null, can_receive_invoices: null, checked: [], participants: [], note: 'No Peppol identifier could be derived. Send `vat` or a registry id.', source: 'Peppol SML + SMP' };
  const results = await Promise.all(uniq.map((id) => lookupOne(env, ctx, id).catch(() => ({ participant_id: `iso6523-actorid-upis::${id}`, registered: null, error: 'lookup_failed' }))));
  const found = results.filter((r) => r.registered);
  const anyInvoice = found.some((r) => r.receives_invoices);
  const unknown = found.length && found.every((r) => r.receives_invoices === null);
  return {
    registered: found.length > 0 ? true : results.some((r) => r.registered === null) ? null : false,
    can_receive_invoices: found.length ? (anyInvoice ? true : unknown ? null : false) : results.some((r) => r.registered === null) ? null : false,
    participants: found, checked: uniq.map((x) => `iso6523-actorid-upis::${x}`), checked_at: nowIso(), source: 'Peppol SML (' + SML_ZONE + ') + SMP',
  };
}
