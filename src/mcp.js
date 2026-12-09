import * as C from './check.js';
import { ApiError } from './util.js';
import { VERSION } from './plans.js';

const COUNTRY = { type: 'string', description: 'ISO 3166-1 alpha-2 country code. Registry: FR, NO, FI, CZ, PL, GB (GB pending). VAT/Peppol only: other EU states.' };
export const TOOLS = [
  { name: 'check_company', title: 'Check a European company',
    description: 'One call: official registry record (name, status, address, legal form, registration date, optional officers) + EU VAT validity (VIES) + whether the company can receive Peppol e-invoices. Give country plus id, vat or name.',
    inputSchema: { type: 'object', properties: { country: COUNTRY, id: { type: 'string', description: 'Registry number: FR SIREN/SIRET, NO organisasjonsnummer, FI Y-tunnus, CZ IČO, PL KRS, GB company number' }, vat: { type: 'string', description: 'VAT number with country prefix, e.g. FR40303265045' }, name: { type: 'string', description: 'Company name (first match is used; not for PL)' }, officers: { type: 'boolean', description: 'Include current officers (personal data; only for a lawful purpose such as KYB). Default false.' } } },
    annotations: { readOnlyHint: true, openWorldHint: true } },
  { name: 'search_companies', title: 'Search companies by name',
    description: 'Search an official business register by company name. Returns up to 5 candidates with their registry id. Countries: FR, NO, FI, CZ, GB (pending).',
    inputSchema: { type: 'object', properties: { country: COUNTRY, q: { type: 'string', description: 'Company name, 2–120 characters' } }, required: ['country', 'q'] },
    annotations: { readOnlyHint: true, openWorldHint: true } },
  { name: 'validate_vat', title: 'Validate an EU VAT number (VIES)',
    description: 'Check an EU VAT number against the European Commission VIES service. Returns valid/invalid/unavailable and the check time.',
    inputSchema: { type: 'object', properties: { vat: { type: 'string', description: 'VAT number with country prefix, e.g. DE811115368' } }, required: ['vat'] },
    annotations: { readOnlyHint: true, openWorldHint: true } },
  { name: 'peppol_lookup', title: 'Can this company receive Peppol e-invoices?',
    description: 'Looks up the Peppol network (SML DNS + SMP) and tells whether the participant is registered and accepts invoices/credit notes. Give a participant id (scheme:value), a VAT number, or country + registry id.',
    inputSchema: { type: 'object', properties: { participant: { type: 'string', description: 'e.g. 0192:923609016' }, vat: { type: 'string' }, country: COUNTRY, id: { type: 'string' } } },
    annotations: { readOnlyHint: true, openWorldHint: true } },
];
const SUPPORTED = ['2025-06-18', '2025-03-26', '2024-11-05', '2025-11-25'];
const rpcErr = (id, code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

export async function handleRpc(msg, ctxInfo) {
  const { env, ctx, authorize } = ctxInfo;
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return rpcErr(msg?.id, -32600, 'Invalid Request');
  const isNotification = msg.id === undefined || msg.id === null;
  const p = msg.params || {};
  switch (msg.method) {
    case 'initialize':
      return { jsonrpc: '2.0', id: msg.id, result: { protocolVersion: SUPPORTED.includes(p.protocolVersion) ? p.protocolVersion : '2025-06-18', capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'company-check', title: 'Company Check EU', version: VERSION }, instructions: 'Verify European companies: registry record + VIES VAT + Peppol e-invoicing reachability. Send your API key in the X-API-Key header; without a key the demo tier applies (10 calls/min per IP).' } };
    case 'ping': return isNotification ? null : { jsonrpc: '2.0', id: msg.id, result: {} };
    case 'tools/list': return { jsonrpc: '2.0', id: msg.id, result: { tools: TOOLS } };
    case 'resources/list': return { jsonrpc: '2.0', id: msg.id, result: { resources: [] } };
    case 'prompts/list': return { jsonrpc: '2.0', id: msg.id, result: { prompts: [] } };
    case 'tools/call': {
      const auth = await authorize();
      if (auth.error) { const b = await auth.error.json(); return { jsonrpc: '2.0', id: msg.id, result: { isError: true, content: [{ type: 'text', text: `${b.error.code}: ${b.error.message}` }] } }; }
      const a = p.arguments || {};
      try {
        let out;
        if (p.name === 'check_company') out = await C.check({ ...a, officers: a.officers === true ? 'true' : 'false' }, env, ctx);
        else if (p.name === 'search_companies') out = await C.search(a, env, ctx);
        else if (p.name === 'validate_vat') out = await C.vatOnly(a);
        else if (p.name === 'peppol_lookup') out = await C.peppolOnly(a, env, ctx);
        else return rpcErr(msg.id, -32602, `Unknown tool: ${p.name}`);
        return { jsonrpc: '2.0', id: msg.id, result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }], structuredContent: out, isError: false } };
      } catch (e) {
        if (e instanceof ApiError) return { jsonrpc: '2.0', id: msg.id, result: { isError: true, content: [{ type: 'text', text: `${e.code}: ${e.message}` }] } };
        console.error(e);
        return { jsonrpc: '2.0', id: msg.id, result: { isError: true, content: [{ type: 'text', text: 'internal_error' }] } };
      }
    }
    default:
      if (msg.method.startsWith('notifications/')) return null;
      return isNotification ? null : rpcErr(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}
