import { PLANS } from './plans.js';
import * as FR from './sources/fr.js';
import * as NO from './sources/no.js';
import * as FI from './sources/fi.js';
import * as CZ from './sources/cz.js';
import * as PL from './sources/pl.js';
import * as GB from './sources/gb.js';
import * as VIES from './sources/vies.js';
import * as PEPPOL from './sources/peppol.js';
import { footer, legalDoc, legalPath } from './legal.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const CSS = `:root{--bg:#0d1117;--fg:#e6edf3;--muted:#9aa7b4;--card:#161b22;--line:#2a313c;--accent:#3fb950;--accent2:#58a6ff}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.6 ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
a{color:var(--accent2)}.wrap{max-width:1080px;margin:0 auto;padding:0 20px}nav{display:flex;justify-content:space-between;align-items:center;padding:18px 0;border-bottom:1px solid var(--line)}
nav .brand{font-weight:800;font-size:20px;color:var(--fg);text-decoration:none}nav .links a{margin-left:16px;color:var(--muted);text-decoration:none}
header{display:grid;grid-template-columns:1.05fr 1fr;gap:32px;padding:56px 0 24px}@media(max-width:860px){header{grid-template-columns:1fr}}
h1{font-size:44px;line-height:1.1;margin:10px 0 16px;letter-spacing:-.02em}h2{font-size:28px;margin:48px 0 14px}h3{margin:0 0 6px;font-size:18px}
.lead{color:var(--muted);font-size:18px}.tag{display:inline-block;font-size:13px;color:var(--accent);border:1px solid var(--line);border-radius:999px;padding:3px 10px}
.btns{margin-top:22px}.btn{display:inline-block;padding:11px 18px;border-radius:8px;border:1px solid var(--line);color:var(--fg);text-decoration:none;margin-right:10px;font-weight:600}.btn.primary{background:var(--accent);color:#06210d;border-color:var(--accent)}
pre{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px;overflow:auto;font-size:13px;line-height:1.5}code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:18px}.card p{color:var(--muted);margin:0}
.price{font-size:30px;font-weight:800;margin:6px 0}.price small{font-size:14px;color:var(--muted);font-weight:400}
table{width:100%;border-collapse:collapse;font-size:14px}td,th{border-bottom:1px solid var(--line);padding:8px;text-align:left;vertical-align:top}
input,select,textarea{background:var(--card);border:1px solid var(--line);color:var(--fg);padding:10px;border-radius:8px;font:inherit;width:100%;max-width:420px;margin:4px 0}
label.chk{display:block;color:var(--muted);font-size:14px;margin:6px 0}label.chk input{width:auto;margin-right:6px}
.out{white-space:pre-wrap}footer{color:var(--muted);font-size:14px;border-top:1px solid var(--line);margin-top:60px;padding:24px 0 40px}`;

const T = {
  en: {
    lang: 'en', title: 'Company Check EU — company registry, VAT (VIES) and Peppol check API',
    desc: 'One API call to verify a European business partner: official registry record, EU VAT validity via VIES and whether it can receive Peppol e-invoices. REST, OpenAPI and MCP for AI agents.',
    h1: 'Know who you invoice. One call.', lead: 'Official registry record, EU VAT validity (VIES) and Peppol e-invoicing reachability for European companies, normalised into one JSON answer. Built for onboarding, KYB and e-invoicing flows.',
    cta: 'Get a free key', docs: 'Docs', featTitle: 'What you get',
    feats: [['Official registry record', 'Name, status, address, legal form, registration date and (on request) officers, straight from France (RNE/Sirene), Norway (Brreg), Finland (PRH), Czech Republic (ARES) and Poland (KRS). UK Companies House coming.'], ['VAT validity', 'Live VIES check for all EU member states, with the VAT number derived from the registry when you only have the company number.'], ['Peppol reachability', 'Direct lookup in the Peppol SML and the participant SMP: is the company registered, and does it accept invoices and credit notes? Essential for the 2026–2028 e-invoicing mandates.'], ['Agent-ready', 'OpenAPI 3 spec and a remote MCP server (Streamable HTTP) so AI agents can verify suppliers on their own.']],
    useTitle: 'Used for', uses: ['Supplier and customer onboarding (KYB)', 'Checking a VAT number before a zero-rated intra-EU invoice', 'Routing invoices: Peppol or e-mail?', 'Cleaning CRM / ERP master data', 'AI agents that prepare invoices or contracts'],
    priceTitle: 'Pricing', perMonth: '/month', reqs: 'checks / month', notes: { free: 'No card. Instant key.', starter: 'Small teams', pro: 'SaaS in production', business: 'High volume' },
    soon: 'Paid plans open soon. Join the list and we send one e-mail when they do. Compare: OpenCorporates API starts at £2,250/year for 500 calls a month.',
    keyTitle: 'Get your free key', keyText: '250 checks per month, no card. Or try now with the key', email: 'you@company.com', accept: 'I accept the terms of use', acceptP: 'privacy policy', getKey: 'Create key',
    wlTitle: 'Want a paid plan?', wlText: 'Tell us the plan and what you are building. One e-mail when paid plans open, nothing else.', consent: 'E-mail me only about Company Check EU paid-plan availability', join: 'Join the list',
    covTitle: 'Coverage', cov: 'Registry: FR, NO, FI, CZ, PL (GB pending). VAT (VIES) + Peppol: all EU member states.', disclaimer: 'Data from official public sources, provided as-is. Not an official extract.',
  },
  es: {
    lang: 'es', title: 'Company Check EU — API de registro mercantil, IVA (VIES) y Peppol',
    desc: 'Una sola llamada para verificar a una empresa europea: ficha oficial del registro, validez del NIF-IVA en VIES y si puede recibir facturas electrónicas Peppol. REST, OpenAPI y MCP para agentes de IA.',
    h1: 'Sabe a quién facturas. En una llamada.', lead: 'Ficha oficial del registro, validez del IVA intracomunitario (VIES) y alcance Peppol para facturación electrónica, normalizados en una sola respuesta JSON. Para altas de clientes y proveedores, KYB y flujos de factura electrónica.',
    cta: 'Clave gratuita', docs: 'Documentación', featTitle: 'Qué obtienes',
    feats: [['Ficha oficial del registro', 'Nombre, estado, domicilio, forma jurídica, fecha de alta y, si lo pides, administradores, directamente de Francia (RNE/Sirene), Noruega (Brreg), Finlandia (PRH), Chequia (ARES) y Polonia (KRS). Reino Unido (Companies House) en camino.'], ['Validez del IVA', 'Consulta VIES en tiempo real para todos los Estados miembros, con el número de IVA deducido del registro si solo tienes el número de empresa.'], ['Alcance Peppol', 'Consulta directa al SML de Peppol y al SMP del participante: ¿está registrada y acepta facturas y abonos? Clave para las obligaciones de factura electrónica 2026–2028.'], ['Listo para agentes', 'Especificación OpenAPI 3 y servidor MCP remoto (Streamable HTTP) para que los agentes de IA verifiquen proveedores por su cuenta.']],
    useTitle: 'Para qué sirve', uses: ['Alta de clientes y proveedores (KYB)', 'Comprobar un NIF-IVA antes de una factura intracomunitaria exenta', 'Enrutar facturas: ¿Peppol o correo?', 'Limpiar datos maestros de CRM / ERP', 'Agentes de IA que preparan facturas o contratos'],
    priceTitle: 'Precios', perMonth: '/mes', reqs: 'consultas / mes', notes: { free: 'Sin tarjeta. Clave al momento.', starter: 'Equipos pequeños', pro: 'SaaS en producción', business: 'Gran volumen' },
    soon: 'Los planes de pago abren pronto. Apúntate y te enviaremos un único correo. Compara: la API de OpenCorporates empieza en 2.250 £/año por 500 llamadas al mes.',
    keyTitle: 'Tu clave gratuita', keyText: '250 consultas al mes, sin tarjeta. O pruébalo ya con la clave', email: 'tu@empresa.com', accept: 'Acepto las condiciones de uso', acceptP: 'política de privacidad', getKey: 'Crear clave',
    wlTitle: '¿Quieres un plan de pago?', wlText: 'Dinos qué plan y qué estás construyendo. Un solo correo cuando abran, nada más.', consent: 'Enviadme solo un correo sobre los planes de pago de Company Check EU', join: 'Apuntarme',
    covTitle: 'Cobertura', cov: 'Registro: FR, NO, FI, CZ, PL (GB pendiente). IVA (VIES) + Peppol: todos los Estados de la UE.', disclaimer: 'Datos de fuentes públicas oficiales, sin garantía. No es una certificación oficial.',
  },
  ca: {
    lang: 'ca', title: 'Company Check EU — API de registre mercantil, IVA (VIES) i Peppol',
    desc: 'Una sola crida per verificar una empresa europea: fitxa oficial del registre, validesa del NIF-IVA a VIES i si pot rebre factures electròniques Peppol. REST, OpenAPI i MCP per a agents d\'IA.',
    h1: 'Sàpigues a qui factures. En una crida.', lead: 'Fitxa oficial del registre, validesa de l\'IVA intracomunitari (VIES) i abast Peppol per a la factura electrònica, normalitzats en una sola resposta JSON. Per a altes de clients i proveïdors, KYB i fluxos de factura electrònica.',
    cta: 'Clau gratuïta', docs: 'Documentació', featTitle: 'Què obtens',
    feats: [['Fitxa oficial del registre', 'Nom, estat, domicili, forma jurídica, data d\'alta i, si ho demanes, administradors, directament de França (RNE/Sirene), Noruega (Brreg), Finlàndia (PRH), Txèquia (ARES) i Polònia (KRS). Regne Unit (Companies House) en camí.'], ['Validesa de l\'IVA', 'Consulta VIES en temps real per a tots els estats membres, amb el número d\'IVA deduït del registre si només tens el número d\'empresa.'], ['Abast Peppol', 'Consulta directa a l\'SML de Peppol i a l\'SMP del participant: està registrada i accepta factures i abonaments? Clau per a les obligacions de factura electrònica 2026–2028.'], ['A punt per a agents', 'Especificació OpenAPI 3 i servidor MCP remot (Streamable HTTP) perquè els agents d\'IA verifiquin proveïdors pel seu compte.']],
    useTitle: 'Per a què serveix', uses: ['Alta de clients i proveïdors (KYB)', 'Comprovar un NIF-IVA abans d\'una factura intracomunitària exempta', 'Encaminar factures: Peppol o correu?', 'Netejar dades mestres de CRM / ERP', 'Agents d\'IA que preparen factures o contractes'],
    priceTitle: 'Preus', perMonth: '/mes', reqs: 'consultes / mes', notes: { free: 'Sense targeta. Clau a l\'instant.', starter: 'Equips petits', pro: 'SaaS en producció', business: 'Gran volum' },
    soon: 'Els plans de pagament obren aviat. Apunta-t\'hi i t\'enviarem un únic correu. Compara: l\'API d\'OpenCorporates comença a 2.250 £/any per 500 crides al mes.',
    keyTitle: 'La teva clau gratuïta', keyText: '250 consultes al mes, sense targeta. O prova-ho ara amb la clau', email: 'tu@empresa.cat', accept: 'Accepto les condicions d\'ús', acceptP: 'política de privacitat', getKey: 'Crear clau',
    wlTitle: 'Vols un pla de pagament?', wlText: 'Digues-nos quin pla i què estàs construint. Un sol correu quan obrin, res més.', consent: 'Envieu-me només un correu sobre els plans de pagament de Company Check EU', join: 'Apuntar-m\'hi',
    covTitle: 'Cobertura', cov: 'Registre: FR, NO, FI, CZ, PL (GB pendent). IVA (VIES) + Peppol: tots els estats de la UE.', disclaimer: 'Dades de fonts públiques oficials, sense garantia. No és una certificació oficial.',
  },
};

export const CSS_TEXT = CSS;
export function legalPage(lang, kind, base) { return legalDoc(lang, kind, base, CSS); }

export function landing(lang, base) {
  const t = T[lang] || T.en;
  const plans = ['free', 'starter', 'pro', 'business'].map((id) => [PLANS[id].name, PLANS[id].price_eur, PLANS[id].monthly.toLocaleString('en'), id]);
  const ex = `curl -H "X-API-Key: demo" \\\n  "${base}/v1/check?country=NO&id=923609016"`;
  const sample = `{
  "summary": {
    "exists": true, "active": true,
    "vat_valid": true,
    "peppol_registered": true,
    "can_receive_peppol_invoices": true
  },
  "company": { "name": "EQUINOR ASA", "status": "active",
    "legal_form": { "label": "Allmennaksjeselskap" }, ... },
  "peppol": { "participants": [{
    "participant_id": "iso6523-actorid-upis::0192:923609016",
    "receives_invoices": true }] }
}`;
  return `<!doctype html><html lang="${t.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(t.title)}</title><meta name="description" content="${esc(t.desc)}">
<link rel="canonical" href="${base}${lang === 'en' ? '/' : '/' + lang}"><link rel="alternate" hreflang="en" href="${base}/"><link rel="alternate" hreflang="es" href="${base}/es"><link rel="alternate" hreflang="ca" href="${base}/ca">
<meta property="og:title" content="${esc(t.title)}"><meta property="og:description" content="${esc(t.desc)}"><meta property="og:type" content="website">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebAPI', name: 'Company Check EU', description: t.desc, documentation: base + '/docs', url: base + '/', offers: plans.map(([n, p]) => ({ '@type': 'Offer', name: n, price: p, priceCurrency: 'EUR' })) })}</script>
<style>${CSS}</style></head><body><div class="wrap">
<nav><a class="brand" href="/${lang === 'en' ? '' : lang}">Company Check <span style="color:var(--accent)">EU</span></a><div class="links"><a href="#pricing">${t.priceTitle}</a><a href="/docs">${t.docs}</a><a href="/openapi.json">OpenAPI</a><a href="/">EN</a><a href="/es">ES</a><a href="/ca">CA</a></div></nav>
<header><div><div class="tag">Registry · VIES · Peppol · MCP</div><h1>${esc(t.h1)}</h1><p class="lead">${esc(t.lead)}</p><div class="btns"><a class="btn primary" href="#get-key">${esc(t.cta)}</a><a class="btn" href="/docs">${esc(t.docs)}</a></div></div>
<pre>${esc(ex)}

${esc(sample)}</pre></header>
<section><h2>${esc(t.featTitle)}</h2><div class="grid">${t.feats.map(([h, p]) => `<div class="card"><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join('')}</div></section>
<section><h2>${esc(t.covTitle)}</h2><p>${esc(t.cov)}</p></section>
<section><h2>${esc(t.useTitle)}</h2><ul>${t.uses.map((u) => `<li>${esc(u)}</li>`).join('')}</ul></section>
<section><h2>MCP</h2><pre>${esc(`{ "mcpServers": { "company-check-eu": { "url": "${base}/mcp", "headers": { "X-API-Key": "YOUR_KEY" } } } }`)}</pre></section>
<section id="pricing"><h2>${esc(t.priceTitle)}</h2><div class="grid">${plans.map(([n, p, r, id]) => `<div class="card"><h3>${n}</h3><div class="price">€${p}<small>${t.perMonth}</small></div><p>${r} ${esc(t.reqs)}<br>${esc(t.notes[id])}</p></div>`).join('')}</div><p style="color:var(--muted);margin-top:12px">${esc(t.soon)}</p></section>
<section id="get-key"><h2>${esc(t.keyTitle)}</h2><p>${esc(t.keyText)} <code>demo</code>.</p>
<form id="kf"><input type="email" name="email" required placeholder="${esc(t.email)}"><label class="chk"><input type="checkbox" name="accept" required> <a href="${legalPath(lang, 'legal')}">${esc(t.accept)}</a> · <a href="${legalPath(lang, 'privacy')}">${esc(t.acceptP)}</a></label><button class="btn primary" type="submit">${esc(t.getKey)}</button></form><pre class="out" id="ko" hidden></pre></section>
<section id="waitlist"><h2>${esc(t.wlTitle)}</h2><p>${esc(t.wlText)}</p>
<form id="wf"><input type="email" name="email" required placeholder="${esc(t.email)}"><select name="plan"><option value="starter">Starter</option><option value="pro" selected>Pro</option><option value="business">Business</option><option value="enterprise">Enterprise</option></select><textarea name="use_case" rows="2" placeholder="Use case"></textarea><label class="chk"><input type="checkbox" name="consent" required> ${esc(t.consent)}</label><button class="btn" type="submit">${esc(t.join)}</button></form><pre class="out" id="wo" hidden></pre></section>
${footer(lang, t.disclaimer)}</div>
<script>
async function post(u,b,o){const r=await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)});const j=await r.json();o.hidden=false;o.textContent=JSON.stringify(j,null,2);}
document.getElementById('kf').onsubmit=e=>{e.preventDefault();const f=e.target;post('/v1/keys',{email:f.email.value,accept_terms:f.accept.checked},document.getElementById('ko'));};
document.getElementById('wf').onsubmit=e=>{e.preventDefault();const f=e.target;post('/v1/waitlist',{email:f.email.value,plan:f.plan.value,use_case:f.use_case.value,consent:f.consent.checked},document.getElementById('wo'));};
</script></body></html>`;
}

export function docsPage(base) {
  const row = (m, p, d) => `<tr><td><code>${m}</code></td><td><code>${esc(p)}</code></td><td>${esc(d)}</td></tr>`;
  const regs = [FR, NO, FI, CZ, PL, GB].map((R) => `<tr><td>${R.meta.code}</td><td>${esc(R.meta.id_label)}</td><td>${R.meta.search ? 'yes' : 'no'}</td><td>${R.meta.officers ? 'yes' : 'no'}</td><td>${esc(R.meta.registry.name)}${R.meta.requires_secret ? ' <b>(pending)</b>' : ''}</td></tr>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Company Check EU — API docs</title><meta name="description" content="Docs for the Company Check EU API: registry record, VIES VAT and Peppol lookup for European companies. REST + MCP."><style>${CSS}</style></head><body><div class="wrap" style="max-width:900px">
<nav><a class="brand" href="/">Company Check <span style="color:var(--accent)">EU</span></a><div class="links"><a href="/openapi.json">OpenAPI</a><a href="/legal">Legal</a></div></nav>
<h1 style="font-size:36px">API documentation</h1>
<p>Base URL <code>${base}</code>. Auth: header <code>X-API-Key</code> (or <code>Authorization: Bearer</code>). Try with <code>demo</code> (10 req/min per IP). Free keys: 250 checks/month. OpenAPI 3: <a href="/openapi.json">/openapi.json</a>.</p>
<h2>Quick start</h2><pre>${esc(`curl -H "X-API-Key: demo" "${base}/v1/check?country=FR&id=552032534"
curl -H "X-API-Key: demo" "${base}/v1/check?country=NO&id=923609016&officers=true"
curl -H "X-API-Key: demo" "${base}/v1/check?country=FI&name=nokia"
curl -H "X-API-Key: demo" "${base}/v1/check?vat=BE0403170701"
curl -H "X-API-Key: demo" "${base}/v1/peppol?participant=0192:923609016"
curl -X POST ${base}/v1/keys -H 'content-type: application/json' -d '{"email":"you@company.com","accept_terms":true}'`)}</pre>
<h2>Endpoints</h2><table><tr><th>Method</th><th>Path</th><th>What</th></tr>
${row('GET', '/v1/check?country=&id=|vat=|name=[&officers=true]', 'Registry record + VIES VAT + Peppol in one normalised answer. `summary` gives the five booleans most flows need.')}
${row('GET', '/v1/search?country=&q=', 'Name search in a register (FR, NO, FI, CZ; GB pending)')}
${row('GET', '/v1/vat?vat=', 'VIES only')}
${row('GET', '/v1/peppol?participant=|vat=|country=&id=', 'Peppol SML + SMP only')}
${row('GET', '/v1/countries', 'Coverage, sources and licences (no key)')}
${row('GET', '/v1/usage', 'Plan and approximate usage')}
${row('POST/DELETE', '/v1/keys', 'Free key / delete key and e-mail')}
${row('POST', '/v1/waitlist', 'Paid-plan list (explicit consent)')}
${row('POST', '/v1/privacy-request', 'GDPR requests, including from people listed as officers')}
${row('POST', '/mcp', 'Remote MCP server, Streamable HTTP (JSON responses)')}
</table>
<h2>Registries</h2><table><tr><th>Country</th><th>id</th><th>Name search</th><th>Officers</th><th>Source</th></tr>${regs}</table>
<p>Any other EU member state: send <code>vat</code> to get VIES validity and Peppol reachability (registry not covered yet).</p>
<h2>Peppol logic</h2><p>We derive the participant identifiers that a company is likely to be registered under (e.g. NO <code>0192:orgnr</code>; FR <code>0002:SIREN</code>, <code>0009:SIRET</code>, <code>0225:SIREN</code>, <code>9957:VAT</code>; FI <code>0216:0037+ID</code>; BE <code>0208</code>/<code>9925</code>; other EU VAT schemes 99xx), resolve each through the Peppol SML (<code>${PEPPOL.SML_ZONE}</code>, U-NAPTR, SHA-256/Base32 per Peppol Policy for use of Identifiers 4.4) and read the SMP ServiceGroup to see whether invoices (UBL Invoice-2) and credit notes are accepted. A company can still be reachable under an identifier we did not try: <code>registered=false</code> means "not found under the identifiers listed in <code>checked</code>".</p>
<h2>MCP</h2><pre>${esc(`{ "mcpServers": { "company-check-eu": { "url": "${base}/mcp", "headers": { "X-API-Key": "YOUR_KEY" } } } }`)}</pre><p>Tools: <code>check_company</code>, <code>search_companies</code>, <code>validate_vat</code>, <code>peppol_lookup</code>. Without a key the demo tier applies.</p>
<h2>Errors</h2><p>JSON <code>{"error":{"code","message"}}</code>. Codes: missing_api_key, invalid_api_key, rate_limited, quota_exceeded, invalid_id, missing_identifier, country_not_supported, search_not_supported, upstream_busy, upstream_unavailable, upstream_rate_limited, upstream_error.</p>
<h2>Caching and fair use</h2><p>Registry records and searches are cached for 24 h, Peppol lookups for 6 h, VIES answers for 10 min. We keep each source under its published rate limit.</p>
${footer('en')}
</div></body></html>`;
}

