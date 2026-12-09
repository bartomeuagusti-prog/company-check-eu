import { VERSION } from './plans.js';
const q = (name, description, required = false, schema = { type: 'string' }) => ({ name, in: 'query', required, description, schema });
const ERR = { description: 'Error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } };
export function openapi(base) {
  return {
    openapi: '3.0.3',
    info: { title: 'Company Check EU API', version: VERSION, description: 'One call to verify a European business partner: official registry record (FR, NO, FI, CZ, PL; GB pending), EU VAT validity via VIES, and Peppol e-invoicing reachability via the Peppol SML/SMP. Sources are free official registries reused under their licences (see /legal).', termsOfService: base + '/legal', contact: { url: base + '/' } },
    servers: [{ url: base }],
    security: [{ ApiKey: [] }],
    paths: {
      '/v1/check': { get: { operationId: 'checkCompany', summary: 'Registry record + VAT + Peppol in one answer', parameters: [q('country', 'ISO 3166-1 alpha-2 (FR, NO, FI, CZ, PL, GB, or any EU state for VAT/Peppol only). Optional when `vat` has a prefix.'), q('id', 'Registry number: FR SIREN/SIRET, NO orgnr, FI Y-tunnus, CZ IČO, PL KRS, GB company number'), q('vat', 'VAT number, e.g. FR40303265045'), q('name', 'Company name; the first match is used (not PL)'), q('officers', 'Include current officers (personal data). Default false', false, { type: 'boolean' }), q('vat_check', 'Run VIES check. Default true', false, { type: 'boolean' }), q('peppol', 'Run Peppol lookup. Default true', false, { type: 'boolean' })], responses: { 200: { description: 'Normalised result', content: { 'application/json': { schema: { $ref: '#/components/schemas/Check' } } } }, 400: ERR, 401: ERR, 422: ERR, 429: ERR, 502: ERR, 503: ERR } } },
      '/v1/search': { get: { operationId: 'searchCompanies', summary: 'Search a register by name', parameters: [q('country', 'FR, NO, FI, CZ, GB', true), q('q', 'Name, 2–120 chars', true)], responses: { 200: { description: 'Up to 5 candidates' }, 400: ERR, 422: ERR } } },
      '/v1/vat': { get: { operationId: 'validateVat', summary: 'VIES VAT validation only', parameters: [q('vat', 'VAT number with prefix', true)], responses: { 200: { description: 'Validity' }, 400: ERR } } },
      '/v1/peppol': { get: { operationId: 'peppolLookup', summary: 'Peppol reachability only', parameters: [q('participant', 'scheme:value, e.g. 0192:923609016'), q('vat', 'VAT number'), q('country', 'with id'), q('id', 'registry number')], responses: { 200: { description: 'Peppol result' }, 400: ERR } } },
      '/v1/countries': { get: { operationId: 'countries', summary: 'Coverage and sources (no key)', security: [], responses: { 200: { description: 'Coverage' } } } },
      '/v1/usage': { get: { operationId: 'usage', summary: 'Plan and approximate monthly usage', responses: { 200: { description: 'Usage' } } } },
      '/v1/keys': {
        post: { operationId: 'createKey', summary: 'Self-serve free key', security: [], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email', 'accept_terms'], properties: { email: { type: 'string' }, accept_terms: { type: 'boolean' } } } } } }, responses: { 201: { description: 'Key (shown once)' }, 400: ERR, 429: ERR } },
        delete: { operationId: 'deleteKey', summary: 'Delete your key and e-mail (GDPR erasure)', responses: { 200: { description: 'Deleted' } } },
      },
      '/v1/waitlist': { post: { operationId: 'waitlist', summary: 'Join the paid-plan list (explicit consent)', security: [], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email', 'consent'], properties: { email: { type: 'string' }, consent: { type: 'boolean' }, plan: { type: 'string', enum: ['starter', 'pro', 'business', 'enterprise'] }, use_case: { type: 'string' } } } } } }, responses: { 201: { description: 'Added' } } } },
      '/v1/privacy-request': { post: { operationId: 'privacyRequest', summary: 'GDPR request (access, erasure, objection) incl. from officers listed in registry data', security: [], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email'], properties: { email: { type: 'string' }, type: { type: 'string', enum: ['access', 'erasure', 'objection', 'rectification', 'other'] }, message: { type: 'string' } } } } } }, responses: { 201: { description: 'Logged' } } } },
      '/mcp': { post: { operationId: 'mcp', summary: 'Remote MCP server (Streamable HTTP, JSON-RPC 2.0). Tools: check_company, search_companies, validate_vat, peppol_lookup', security: [], responses: { 200: { description: 'JSON-RPC response' }, 202: { description: 'Notification accepted' } } } },
    },
    components: {
      securitySchemes: { ApiKey: { type: 'apiKey', in: 'header', name: 'X-API-Key' } },
      schemas: {
        Error: { type: 'object', properties: { error: { type: 'object', properties: { code: { type: 'string' }, message: { type: 'string' } } } } },
        Check: { type: 'object', properties: {
          summary: { type: 'object', properties: { exists: { type: 'boolean', nullable: true }, active: { type: 'boolean', nullable: true }, vat_valid: { type: 'boolean', nullable: true }, peppol_registered: { type: 'boolean', nullable: true }, can_receive_peppol_invoices: { type: 'boolean', nullable: true } } },
          company: { type: 'object', nullable: true, properties: { country: { type: 'string' }, id: { type: 'string' }, id_type: { type: 'string' }, name: { type: 'string' }, status: { type: 'string', enum: ['active', 'inactive', 'unknown'] }, status_detail: { type: 'string', nullable: true }, legal_form: { type: 'object' }, registration_date: { type: 'string', nullable: true }, address: { type: 'object' }, activity: { type: 'object' }, identifiers: { type: 'object' }, officers: { type: 'array', items: { type: 'object', properties: { type: { type: 'string' }, name: { type: 'string', nullable: true }, role: { type: 'string', nullable: true } } } }, retrieved_at: { type: 'string' } } },
          vat: { type: 'object', nullable: true, properties: { number: { type: 'string' }, valid: { type: 'boolean', nullable: true }, status: { type: 'string' }, checked_at: { type: 'string' }, source: { type: 'string' } } },
          peppol: { type: 'object', nullable: true, properties: { registered: { type: 'boolean', nullable: true }, can_receive_invoices: { type: 'boolean', nullable: true }, participants: { type: 'array', items: { type: 'object' } }, checked: { type: 'array', items: { type: 'string' } } } },
          candidates: { type: 'array', items: { type: 'object' } }, warnings: { type: 'array', items: { type: 'string' } }, sources: { type: 'array', items: { type: 'object' } } } },
      },
    },
  };
}
