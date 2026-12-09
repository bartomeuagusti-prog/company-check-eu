import { VERSION } from './plans.js';
export const serverJson = (base) => ({
  $schema: 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json',
  name: 'io.github.bartomeuagusti-prog/company-check-eu',
  title: 'Company Check EU',
  description: 'Verify EU companies: official registry record, VIES VAT validity and Peppol e-invoice reachability.',
  version: VERSION,
  websiteUrl: base + '/',
  remotes: [{ type: 'streamable-http', url: base + '/mcp', headers: [{ name: 'X-API-Key', description: 'Your Company Check EU API key (free at ' + base + '/#get-key). Optional: without it the demo tier applies.', isRequired: false, isSecret: true }] }],
});
