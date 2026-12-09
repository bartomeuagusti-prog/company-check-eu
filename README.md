# Company Check EU

**Know who you invoice. One API call.** Official company-registry record + EU VAT validity (VIES) + Peppol e-invoicing reachability for European companies, normalised into one JSON answer. REST, OpenAPI 3 and a remote **MCP server** so AI agents can verify suppliers and customers on their own.

- **Live API:** https://company-check-api.mute-bush-e248.workers.dev
- **Docs:** https://company-check-api.mute-bush-e248.workers.dev/docs · **OpenAPI:** [`/openapi.json`](https://company-check-api.mute-bush-e248.workers.dev/openapi.json)
- **MCP (Streamable HTTP):** `https://company-check-api.mute-bush-e248.workers.dev/mcp`
- **Free key:** 250 checks/month, no card — [get one](https://company-check-api.mute-bush-e248.workers.dev/#get-key). Or try right now with the key `demo` (10 requests/minute per IP).

## Why

Onboarding a supplier, issuing a zero-rated intra-EU invoice or routing an e-invoice means checking three different systems: the national company register, VIES and the Peppol network. With the 2026–2028 e-invoicing mandates, "can this company receive a Peppol invoice?" is now a routine question. Company Check EU answers all three in one call and returns a `summary` with the booleans most flows need:

```json
{
  "summary": { "exists": true, "active": true, "vat_valid": true,
               "peppol_registered": true, "can_receive_peppol_invoices": true },
  "company": { "name": "EQUINOR ASA", "status": "active", "legal_form": { "label": "Allmennaksjeselskap" }, "...": "..." },
  "peppol":  { "participants": [{ "participant_id": "iso6523-actorid-upis::0192:923609016", "receives_invoices": true }] }
}
```

Typical uses: supplier/customer onboarding (KYB), checking a VAT number before an exempt intra-EU invoice, routing invoices (Peppol or e-mail?), cleaning CRM/ERP master data, AI agents that prepare invoices or contracts.

## Coverage (honest status)

| Country | Registry source | Licence / terms | Status |
|---|---|---|---|
| NO | Brønnøysundregistrene — Enhetsregisteret | NLOD 2.0 | **Live.** Search, officers on request, VAT via the MVA register |
| FI | PRH — YTJ open data API v3 | CC BY 4.0 | **Live.** Search; no officers in the source |
| CZ | ARES (Ministry of Finance) | Public data under the ARES operating conditions | **Live.** Search; no officers yet |
| PL | KRS open API (Ministry of Justice) | Polish open-data act | **Live by KRS number only** (no name search; officer names masked by the source) |
| FR | recherche-entreprises.api.gouv.fr (RNE + Sirene) | Licence Ouverte 2.0 | **Live but throttled.** The source limits 30 req/s per network and Cloudflare's shared network sometimes hits it, so a registry lookup can fail on an uncached call (VAT and Peppol are still returned, with a warning). An INSEE API Sirene fallback is implemented but untested until a key is configured |
| GB | Companies House | Register data re-use unrestricted | **Not active yet.** Code ready, waiting for an API key |
| Other EU | — | — | **VAT (VIES) + Peppol only** via `vat=` |

VAT validity (VIES) and Peppol reachability work for all EU member states. Registry coverage is limited to the countries above; more registries are added by request.

## Quick start

```bash
KEY=demo   # or your free key

# Registry + VAT + Peppol in one call
curl -H "X-API-Key: $KEY" "https://company-check-api.mute-bush-e248.workers.dev/v1/check?country=NO&id=923609016"
curl -H "X-API-Key: $KEY" "https://company-check-api.mute-bush-e248.workers.dev/v1/check?country=FR&id=552032534"
curl -H "X-API-Key: $KEY" "https://company-check-api.mute-bush-e248.workers.dev/v1/check?country=FI&name=nokia"
curl -H "X-API-Key: $KEY" "https://company-check-api.mute-bush-e248.workers.dev/v1/check?country=NO&id=923609016&officers=true"

# Any EU VAT number (VIES + Peppol)
curl -H "X-API-Key: $KEY" "https://company-check-api.mute-bush-e248.workers.dev/v1/check?vat=BE0403170701"

# Single-purpose endpoints
curl -H "X-API-Key: $KEY" "https://company-check-api.mute-bush-e248.workers.dev/v1/vat?vat=BE0403170701"
curl -H "X-API-Key: $KEY" "https://company-check-api.mute-bush-e248.workers.dev/v1/peppol?participant=0192:923609016"
curl -H "X-API-Key: $KEY" "https://company-check-api.mute-bush-e248.workers.dev/v1/search?country=NO&q=equinor"

# Free key
curl -X POST https://company-check-api.mute-bush-e248.workers.dev/v1/keys \
  -H 'content-type: application/json' -d '{"email":"you@company.com","accept_terms":true}'
```

| Endpoint | What |
|---|---|
| `GET /v1/check?country=&id=` · `vat=` · `name=` `[&officers=true]` | Registry record + VIES + Peppol, normalised, with a `summary` |
| `GET /v1/search?country=&q=` | Name search in a register |
| `GET /v1/vat?vat=` | VIES only |
| `GET /v1/peppol?participant=` · `vat=` · `country=&id=` | Peppol SML + SMP only |
| `GET /v1/countries` | Coverage, sources and licences (no key needed) |
| `GET /v1/usage` · `DELETE /v1/keys` | Plan/usage; delete your key and e-mail |
| `POST /v1/privacy-request` | GDPR requests (access, erasure, objection…), also for people listed as officers |
| `POST /mcp` | Remote MCP server |

## MCP (for AI agents)

Remote Streamable-HTTP server, no install:

```json
{ "mcpServers": { "company-check-eu": {
    "url": "https://company-check-api.mute-bush-e248.workers.dev/mcp",
    "headers": { "X-API-Key": "YOUR_KEY" } } } }
```

Tools: `check_company`, `search_companies`, `validate_vat`, `peppol_lookup`. Without a key the demo tier applies. Registry name: `io.github.bartomeuagusti-prog/company-check-eu` (manifest in [`mcp/server.json`](mcp/server.json)).

An [Apify Actor](apify/) wrapper is included in this repository.

## Plans

| Plan | Price | Checks / month | Rate limit |
|---|---|---|---|
| Demo key `demo` | free | — | 10 / min per IP |
| Free | €0 | 250 | 20 / min |
| Starter | €19 / month | 3,000 | 60 / min |
| Pro | €59 / month | 15,000 | 120 / min |
| Business | €199 / month | 75,000 | 300 / min |

A check bundles three lookups (registry + VIES + Peppol). **Paid plans are waitlist-only for now** — join the list on the website; free keys work today.

## Data sources, licences and attribution

Data is retrieved live from the official sources below and cached for at most 24 h (Peppol 6 h, VIES 10 min). If you redistribute it, keep the attribution each source requires. Results are informative, not official extracts.

- **France** — API Recherche d'entreprises (DINUM): RNE (INPI) + Sirene (INSEE). *Licence Ouverte / Open Licence 2.0 (Etalab).* Source: DINUM / INSEE / INPI (RNE).
- **Norway** — Brønnøysundregistrene, Enhetsregisteret. *Contains data under the Norwegian licence for Open Government data (NLOD) 2.0 made available by Brønnøysundregistrene.*
- **Finland** — Finnish Patent and Registration Office (PRH), YTJ open data API v3. *CC BY 4.0.* Source: PRH. Not a PRH service.
- **Czech Republic** — ARES, Ministerstvo financí ČR. Free use under the ARES operating conditions; data is informative only.
- **Poland** — Krajowy Rejestr Sądowy, Ministerstwo Sprawiedliwości (open API), re-use under the Polish Act on open data and re-use of public sector information.
- **United Kingdom (pending)** — Companies House public data; register data re-use unrestricted.
- **VAT** — European Commission VIES. Only the validity flag and request date are returned; trader name/address from VIES are neither extracted nor stored.
- **Peppol** — OpenPeppol SML (DNS) and participant SMPs, queried per the Peppol Policy for use of Identifiers.

Company Check EU is an independent service, not affiliated with or endorsed by any of these bodies.

## Privacy and compliance

Registers contain personal data (sole traders; officers). We process it under legitimate interest (GDPR art. 6.1.f) for business-to-business verification, return officers only on explicit request (`officers=true`), never return birth dates, personal ID numbers or home addresses, do not search by person, build profiles or sell data, and keep no long-term copy. Rights requests: `POST /v1/privacy-request` or contact@emasepp.com. Full texts (EN/CA/ES): [legal notice & terms](https://company-check-api.mute-bush-e248.workers.dev/legal) · [privacy policy](https://company-check-api.mute-bush-e248.workers.dev/privacy).

## Self-hosting / development

Cloudflare Workers + Workers KV, no runtime dependencies.

```bash
npm install
npm test                 # offline tests (mocked upstreams, fixtures)
node scripts/smoke.mjs   # live smoke test
npx wrangler dev
npx wrangler deploy      # after setting your own KV namespace id in wrangler.toml
npx wrangler secret put ADMIN_TOKEN
npx wrangler secret put CH_API_KEY      # Companies House (optional)
npx wrangler secret put INSEE_API_KEY   # INSEE Sirene fallback for FR (optional)
```

## Operator and licence

Operated by **CHEFANDVIP SL** (CIF B-55304117), Gran Via de Jaume I, 22, 17001 Girona, Spain — contact@emasepp.com.

The code is released under the [MIT licence](LICENSE). Registry data keeps the licence of its source (see above).
