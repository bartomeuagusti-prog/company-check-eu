import { readFileSync } from 'node:fs';
const fx = (n) => readFileSync(new URL('./fixtures/' + n, import.meta.url), 'utf8');
export const calls = [];
export function installFetchMock() {
  globalThis.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url; calls.push(url);
    const J = (body, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    if (url.includes('recherche-entreprises') ) return url.includes('q=552032534') ? J(fx('fr.json')) : J({ results: [] });
    if (url.includes('data.brreg.no')) { if (url.endsWith('/roller')) return J(fx('noroller.json')); if (url.includes('/enheter/923609016')) return J(fx('no.json')); if (url.includes('navn=')) return J({ _embedded: { enheter: [JSON.parse(fx('no.json'))] } }); return J({}, 404); }
    if (url.includes('avoindata.prh.fi')) return url.includes('0112038-9') ? J(fx('fi.json')) : J({ totalResults: 0, companies: [] });
    if (url.includes('ares.gov.cz')) return url.includes('45274649') ? J(fx('cz.json')) : J({ kod: 'NENALEZENO' }, 404);
    if (url.includes('api-krs.ms.gov.pl')) return url.includes('0000019193') && url.includes('rejestr=P') ? J(fx('pl.json')) : J('', 404);
    if (url.includes('vies/rest-api/check-vat-number')) { const b = JSON.parse(init.body); return J({ countryCode: b.countryCode, vatNumber: b.vatNumber, valid: b.vatNumber !== '00000000000', requestDate: '2026-12-09T07:00:00Z', name: 'X', address: 'Y' }); }
    if (url.includes('cloudflare-dns.com')) {
      // 0192:923609016 -> registered; anything else -> NXDOMAIN
      if (url.includes('XQK4T3FMTEZDUY5BOVJMTNAQ45N7E4TIBYHWFPGOT75BSP7UYG2A')) return J({ Status: 0, Answer: [{ type: 35, data: '100 10 "U" "Meta:SMP" "!.*!https://smp.elma-smp.no/!" .' }] });
      return J({ Status: 3 });
    }
    if (url.startsWith('https://smp.elma-smp.no')) return new Response(fx('smp_no.xml'), { headers: { 'content-type': 'application/xml' } });
    if (url.includes('company-information.service.gov.uk')) return J({ company_number: '00445790', company_name: 'TESCO PLC', company_status: 'active', type: 'plc', date_of_creation: '1947-11-27', registered_office_address: { address_line_1: 'Tesco House', locality: 'Welwyn Garden City', postal_code: 'AL7 1GA' }, sic_codes: ['47110'] });
    return J({ error: 'unmocked ' + url }, 599);
  };
}
