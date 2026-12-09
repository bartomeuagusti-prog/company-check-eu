# EU Company Check — Apify Actor (ready to push, NOT published)

Wraps the live Company Check EU API (`/v1/check`). One dataset row per company: registry name and status, VAT validity (VIES), Peppol registration and invoice capability, plus the full JSON.

Publish steps (need an Apify account, not created):
1. `npm i -g apify-cli && apify login`
2. In this folder: `apify push`
3. Set env var `COMPANY_CHECK_API_KEY` (an admin-issued Business key) in the Actor settings.
4. Monetisation: Pay-per-event, event `company-checked` (the code already calls `Actor.charge`). Suggested price: set when publishing.
