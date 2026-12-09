// Legal notice (LSSI), terms of use and privacy policy (GDPR) in en / ca / es.
import { PLANS } from './plans.js';
import * as FR from './sources/fr.js';
import * as NO from './sources/no.js';
import * as FI from './sources/fi.js';
import * as CZ from './sources/cz.js';
import * as PL from './sources/pl.js';
import * as GB from './sources/gb.js';
import * as VIES from './sources/vies.js';
import * as PEPPOL from './sources/peppol.js';

export const OPERATOR = {
  name: 'CHEFANDVIP SL', taxId: 'B-55304117', street: 'Gran Via de Jaume I, 22', city: '17001 Girona, Spain', email: 'contact@emasepp.com',
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const pre = (lang) => (lang === 'en' ? '' : '/' + lang);
export const legalPath = (lang, kind) => `${pre(lang)}/${kind}`;
export const LEGAL_PATHS = ['en', 'ca', 'es'].flatMap((l) => ['legal', 'privacy'].map((k) => legalPath(l, k)));

const FOOT = {
  en: { legal: 'Legal notice &amp; terms', privacy: 'Privacy policy', docs: 'Docs', sources: 'Sources', op: 'Operated by' },
  ca: { legal: 'Avís legal i condicions', privacy: 'Política de privacitat', docs: 'Documentació', sources: 'Fonts', op: 'Operat per' },
  es: { legal: 'Aviso legal y condiciones', privacy: 'Política de privacidad', docs: 'Documentación', sources: 'Fuentes', op: 'Operado por' },
};
export function footer(lang, disclaimer = '') {
  const f = FOOT[lang] || FOOT.en;
  return `<footer>${disclaimer ? esc(disclaimer) + '<br>' : ''}<a href="${legalPath(lang, 'legal')}">${f.legal}</a> · <a href="${legalPath(lang, 'privacy')}">${f.privacy}</a> · <a href="/docs">${f.docs}</a> · <a href="/openapi.json">OpenAPI</a> · <a href="/v1/countries">${f.sources}</a><br>${f.op} ${OPERATOR.name} · CIF ${OPERATOR.taxId} · ${OPERATOR.street}, ${OPERATOR.city} · <a href="mailto:${OPERATOR.email}">${OPERATOR.email}</a></footer>`;
}

const REGS = [FR, NO, FI, CZ, PL, GB];
const sources = () => REGS.map((R) => `<li><b>${esc(R.meta.name)}</b>: ${esc(R.meta.registry.name)} — ${esc(R.meta.registry.licence)} (<a href="${R.meta.registry.licence_url}">terms</a>). ${esc(R.meta.registry.attribution.replace(/\.$/, ''))}.${R.meta.requires_secret ? ' <i>(not active yet)</i>' : ''}</li>`).join('')
  + `<li><b>VAT</b>: ${esc(VIES.meta.name)}. ${esc(VIES.meta.terms)} (<a href="${VIES.meta.terms_url}">VIES</a>)</li><li><b>Peppol</b>: ${esc(PEPPOL.meta.name)}. ${esc(PEPPOL.meta.terms)}</li>`;

const OP_BLOCK = {
  en: `<ul><li>Name: <b>${OPERATOR.name}</b></li><li>Tax ID (CIF): ${OPERATOR.taxId}</li><li>Registered address: ${OPERATOR.street}, ${OPERATOR.city}</li><li>E-mail: <a href="mailto:${OPERATOR.email}">${OPERATOR.email}</a></li><li>Website: Company Check EU, {base}</li></ul>`,
  ca: `<ul><li>Denominació: <b>${OPERATOR.name}</b></li><li>NIF: ${OPERATOR.taxId}</li><li>Domicili social: ${OPERATOR.street}, ${OPERATOR.city}</li><li>Correu electrònic: <a href="mailto:${OPERATOR.email}">${OPERATOR.email}</a></li><li>Lloc web: Company Check EU, {base}</li></ul>`,
  es: `<ul><li>Denominación: <b>${OPERATOR.name}</b></li><li>NIF: ${OPERATOR.taxId}</li><li>Domicilio social: ${OPERATOR.street}, ${OPERATOR.city}</li><li>Correo electrónico: <a href="mailto:${OPERATOR.email}">${OPERATOR.email}</a></li><li>Sitio web: Company Check EU, {base}</li></ul>`,
};

const PAGES = {
  en: {
    title: { legal: 'Legal notice & terms of use', privacy: 'Privacy policy' }, other: { legal: 'Privacy policy', privacy: 'Legal notice & terms' },
    legal: (base) => `
<h2>1. Legal notice (Spanish Law 34/2002, LSSI-CE, art. 10)</h2>
<p>Company Check EU (the “Service”) is operated by:</p>${OP_BLOCK.en.replace('{base}', base)}
<h2>2. What the Service is</h2>
<p>Company Check EU is an API (REST and MCP) that compiles, in a single normalised answer, public data from official company registers, EU VAT number validity (VIES) and Peppol e-invoicing reachability. It is an independent service. It is not a government service and is not affiliated with or endorsed by any of the registers listed below.</p>
<h2>3. Terms of use</h2>
<ul><li><b>Business use.</b> The Service is intended for professionals and companies (onboarding, KYB, invoicing, compliance). Do not use it to market to individuals, to build profiles of people or to resell raw registry dumps.</li>
<li><b>As-is.</b> Data is retrieved at the time of the request from the official sources and may be incomplete, delayed or temporarily unavailable. Results are not official extracts or certificates. A positive VIES answer does not by itself give a right to VAT exemption: you remain responsible for your own due diligence. To the extent permitted by law, we exclude liability for indirect damages and limit our liability to the fees paid in the previous 12 months (free plan: none), without limiting liability that cannot be limited by law.</li>
<li><b>Keys and limits.</b> Free keys include ${PLANS.free.monthly} checks per month. Plans: Free €0, Starter €${PLANS.starter.price_eur}, Pro €${PLANS.pro.price_eur}, Business €${PLANS.business.price_eur} per month (VAT not included where applicable). Paid plans are not open yet; when they open, billing terms will be shown at checkout. Keep your key secret; abusive use (bulk scraping, circumventing limits) may lead to suspension.</li>
<li><b>Data licences.</b> Registry data remains subject to the licence and attribution requirements of each source below. You must keep the attribution when you redistribute it.</li>
<li><b>Changes.</b> We may update these terms; the current version is always at this URL.</li>
<li><b>Law and courts.</b> Spanish law applies. Consumers keep the rights granted by mandatory law; otherwise the courts of Girona have jurisdiction.</li></ul>
<h2>4. Data sources and licences</h2><ul>${sources()}</ul>
<p>Intellectual property: the software, design and texts of this website belong to the operator or its licensors; the API client code is published under the MIT licence at github.com/bartomeuagusti-prog/company-check-eu. Registry data keeps the licence of its source.</p>
<p>Disputes: the EU online dispute resolution platform has been discontinued; contact us first at ${OPERATOR.email}.</p>`,
    privacy: () => `
<p>Last updated: December 2026. This policy explains how we process personal data under Regulation (EU) 2016/679 (GDPR) and Spanish Organic Law 3/2018 (LOPDGDD).</p>
<h2>1. Controller</h2>
<p><b>${OPERATOR.name}</b>, CIF ${OPERATOR.taxId}, ${OPERATOR.street}, ${OPERATOR.city}. Contact for privacy matters: <a href="mailto:${OPERATOR.email}">${OPERATOR.email}</a>. We have not appointed a data protection officer (not required).</p>
<h2>2. Our users (account and waitlist)</h2>
<p>Data: e-mail, plan, creation date, a hash of your API key and monthly usage counters (never your query parameters). Purpose: provide the Service and the key you request. Legal basis: performance of the contract (art. 6.1.b). Waitlist: e-mail, chosen plan and use case, on your consent (art. 6.1.a), only to e-mail you once when paid plans open. Retention: while your key exists; <code>DELETE /v1/keys</code> deletes your key and e-mail immediately. Waitlist e-mails are deleted on request or after paid plans open. Abuse prevention: IP addresses are used transiently for rate limiting and, hashed, for a daily signup counter (legitimate interest, art. 6.1.f).</p>
<h2>3. People who appear in registry data (art. 14 GDPR notice)</h2>
<p><b>What.</b> Company registers contain personal data: for sole traders (empresarios individuales, <i>enkeltpersonforetak</i>, <i>osoba samostatně výdělečně činná</i>, etc.) the trader's name and registered business address, and, when a client explicitly requests it with <code>officers=true</code>, names and roles of directors and officers. We never return dates of birth, personal identification numbers or home addresses of officers, and we do not extract the trader name/address returned by VIES.</p>
<p><b>Sources.</b> We do not collect this data from you. We obtain it from the official public registers listed in the <a href="${legalPath('en', 'legal')}#sources">sources</a>: France (RNE/Sirene), Norway (Brønnøysundregistrene), Finland (PRH), Czech Republic (ARES), Poland (KRS), the EU VIES service and the Peppol network; the UK Companies House when activated.</p>
<p><b>Purpose and legal basis.</b> Letting businesses verify who they contract with or invoice: KYB, fraud prevention, tax-compliance and e-invoicing. Legal basis: legitimate interest (art. 6.1.f GDPR) of our clients and ours in reliable business-to-business verification, based on data the law already makes public. We carried out a balancing test: the data is limited to what registers publish for transparency, officers are returned only on request, there is no search by person, no profiling and no sale of data, and the data is cached at most 24 hours (VIES 10 minutes, Peppol 6 hours) and then deleted. We keep no long-term copy of registry data.</p>
<p><b>Recipients.</b> The client that made the request (who becomes an independent controller and must have its own lawful basis and purpose) and our processor Cloudflare, Inc. (hosting, KV storage; data processing addendum with standard contractual clauses). We do not sell data.</p>
<h2>4. Your rights and how to exercise them</h2>
<p>You may request access, rectification, erasure, restriction, objection (including to processing based on legitimate interest) and portability. <b>Procedure:</b> send <code>POST /v1/privacy-request</code> with JSON <code>{"email":"you@example.com","type":"access|erasure|objection|rectification|other","message":"…"}</code>, or write to <a href="mailto:${OPERATOR.email}">${OPERATOR.email}</a>. We may ask you to prove your identity and reply within one month (art. 12.3 GDPR). Erasure and objection requests concerning a person in registry data result in that person being excluded from our results and cache where technically possible. Errors in the data must also be corrected at the source register, because we would otherwise retrieve them again.</p>
<p>You may complain to the Spanish Data Protection Agency (AEPD, <a href="https://www.aepd.es">aepd.es</a>) or to your local authority.</p>
<h2>5. Cookies</h2><p>These pages use no cookies, analytics or trackers. The Service is hosted on Cloudflare, which may process technical logs (IP address, user agent) for security.</p>
<h2>6. International transfers</h2><p>Cloudflare may process data outside the EEA under the EU–US Data Privacy Framework and/or standard contractual clauses.</p>`,
  },
  ca: {
    title: { legal: 'Avís legal i condicions d\'ús', privacy: 'Política de privacitat' }, other: { legal: 'Política de privacitat', privacy: 'Avís legal i condicions' },
    legal: (base) => `
<h2>1. Avís legal (Llei 34/2002, LSSI-CE, art. 10)</h2>
<p>Company Check EU (el «Servei») és operat per:</p>${OP_BLOCK.ca.replace('{base}', base)}
<h2>2. Què és el Servei</h2>
<p>Company Check EU és una API (REST i MCP) que recull, en una sola resposta normalitzada, dades públiques de registres oficials d'empreses, la validesa del número d'IVA de la UE (VIES) i l'abast Peppol per a la factura electrònica. És un servei independent: no és un servei públic ni està afiliat o avalat per cap dels registres següents.</p>
<h2>3. Condicions d'ús</h2>
<ul><li><b>Ús professional.</b> El Servei és per a professionals i empreses (altes, KYB, facturació, compliment). No l'utilitzis per fer màrqueting a persones físiques, elaborar perfils de persones ni revendre bolcats bruts dels registres.</li>
<li><b>Tal com és.</b> Les dades s'obtenen de les fonts oficials en el moment de la consulta i poden ser incompletes, endarrerides o no estar disponibles temporalment. Els resultats no són extractes ni certificats oficials. Una resposta VIES positiva no dona per si sola dret a l'exempció d'IVA: la diligència deguda és responsabilitat teva. En la mesura que la llei ho permeti, excloem la responsabilitat per danys indirectes i limitem la nostra responsabilitat a les quotes pagades els últims 12 mesos (pla gratuït: cap), sense limitar la responsabilitat que la llei no permet limitar.</li>
<li><b>Claus i límits.</b> Les claus gratuïtes inclouen ${PLANS.free.monthly} consultes al mes. Plans: Free 0 €, Starter ${PLANS.starter.price_eur} €, Pro ${PLANS.pro.price_eur} €, Business ${PLANS.business.price_eur} € al mes (IVA no inclòs quan correspongui). Els plans de pagament encara no són oberts; quan ho siguin, les condicions de cobrament es mostraran en contractar. Guarda la clau en secret; l'ús abusiu (extracció massiva, eludir límits) pot comportar la suspensió.</li>
<li><b>Llicències de dades.</b> Les dades dels registres mantenen la llicència i l'atribució de cada font. Has de conservar l'atribució si les redistribueixes.</li>
<li><b>Canvis.</b> Podem actualitzar aquestes condicions; la versió vigent és sempre en aquesta URL.</li>
<li><b>Llei i jurisdicció.</b> S'aplica la llei espanyola. Els consumidors conserven els drets imperatius; per a la resta, són competents els jutjats de Girona.</li></ul>
<h2>4. Fonts de dades i llicències</h2><ul>${sources()}</ul>
<p>Propietat intel·lectual: el programari, el disseny i els textos del lloc pertanyen a l'operador o als seus llicenciadors; el codi es publica amb llicència MIT a github.com/bartomeuagusti-prog/company-check-eu. Les dades dels registres mantenen la llicència de la seva font.</p>
<p>Reclamacions: escriu-nos primer a ${OPERATOR.email}.</p>`,
    privacy: () => `
<p>Darrera actualització: desembre de 2026. Aquesta política explica com tractem dades personals segons el Reglament (UE) 2016/679 (RGPD) i la Llei orgànica 3/2018 (LOPDGDD).</p>
<h2>1. Responsable</h2>
<p><b>${OPERATOR.name}</b>, NIF ${OPERATOR.taxId}, ${OPERATOR.street}, ${OPERATOR.city}. Contacte de privacitat: <a href="mailto:${OPERATOR.email}">${OPERATOR.email}</a>. No hem designat delegat de protecció de dades (no és obligatori).</p>
<h2>2. Els nostres usuaris (compte i llista d'espera)</h2>
<p>Dades: correu electrònic, pla, data de creació, un hash de la teva clau d'API i comptadors d'ús mensuals (mai els paràmetres de les consultes). Finalitat: prestar el Servei i la clau que sol·licites. Base jurídica: execució del contracte (art. 6.1.b). Llista d'espera: correu, pla triat i cas d'ús, amb el teu consentiment (art. 6.1.a), només per enviar-te un correu quan obrin els plans de pagament. Conservació: mentre existeixi la clau; <code>DELETE /v1/keys</code> n'esborra immediatament la clau i el correu. Els correus de la llista d'espera s'eliminen a petició o quan s'obrin els plans de pagament. Prevenció d'abusos: les adreces IP s'usen transitòriament per limitar peticions i, en hash, per a un comptador diari d'altes (interès legítim, art. 6.1.f).</p>
<h2>3. Persones que apareixen a les dades dels registres (informació de l'art. 14 RGPD)</h2>
<p><b>Quines dades.</b> Els registres d'empreses contenen dades personals: en els empresaris individuals, el nom i el domicili professional registrat de l'empresari i, quan un client ho demana expressament amb <code>officers=true</code>, noms i càrrecs d'administradors i directius. Mai retornem dates de naixement, números d'identificació personal ni domicilis particulars, i no extraiem el nom/adreça del comerciant que retorna VIES.</p>
<p><b>Fonts.</b> No obtenim aquestes dades de tu, sinó dels registres públics oficials indicats a les <a href="${legalPath('ca', 'legal')}#sources">fonts</a>: França (RNE/Sirene), Noruega (Brønnøysundregistrene), Finlàndia (PRH), Txèquia (ARES), Polònia (KRS), el servei VIES de la UE i la xarxa Peppol; i Companies House (Regne Unit) quan s'activi.</p>
<p><b>Finalitat i base jurídica.</b> Permetre que les empreses verifiquin amb qui contracten o a qui facturen: KYB, prevenció del frau, compliment fiscal i factura electrònica. Base jurídica: interès legítim (art. 6.1.f RGPD) dels nostres clients i nostre en una verificació fiable entre empreses, sobre dades que la llei ja fa públiques. Hem fet una ponderació: només dades que els registres publiquen per transparència, administradors només a petició, sense cerca per persona, sense perfils ni venda de dades, i memòria cau de com a màxim 24 hores (VIES 10 minuts, Peppol 6 hores) i després s'esborra. No conservem còpies de llarga durada de les dades dels registres.</p>
<p><b>Destinataris.</b> El client que ha fet la consulta (que passa a ser responsable independent i ha de tenir la seva pròpia base jurídica i finalitat) i el nostre encarregat Cloudflare, Inc. (allotjament, emmagatzematge KV; addenda de tractament amb clàusules contractuals tipus). No venem dades.</p>
<h2>4. Els teus drets i com exercir-los</h2>
<p>Pots sol·licitar accés, rectificació, supressió, limitació, oposició (també al tractament basat en interès legítim) i portabilitat. <b>Procediment:</b> envia <code>POST /v1/privacy-request</code> amb JSON <code>{"email":"tu@exemple.com","type":"access|erasure|objection|rectification|other","message":"…"}</code>, o escriu a <a href="mailto:${OPERATOR.email}">${OPERATOR.email}</a>. Et podem demanar que acreditis la identitat i respondrem en el termini d'un mes (art. 12.3 RGPD). Les sol·licituds de supressió i oposició d'una persona que apareix en un registre comporten excloure-la dels nostres resultats i de la memòria cau quan sigui tècnicament possible. Els errors s'han de corregir també al registre d'origen, perquè si no tornaríem a obtenir-los.</p>
<p>Pots reclamar davant l'Agència Espanyola de Protecció de Dades (AEPD, <a href="https://www.aepd.es">aepd.es</a>) o l'Autoritat Catalana de Protecció de Dades (<a href="https://apdcat.gencat.cat">apdcat.gencat.cat</a>) si escau.</p>
<h2>5. Galetes</h2><p>Aquestes pàgines no fan servir galetes, analítica ni rastrejadors. El Servei s'allotja a Cloudflare, que pot tractar registres tècnics (IP, user agent) per seguretat.</p>
<h2>6. Transferències internacionals</h2><p>Cloudflare pot tractar dades fora de l'EEE amb el Marc de Privacitat de Dades UE-EUA i/o clàusules contractuals tipus.</p>`,
  },
  es: {
    title: { legal: 'Aviso legal y condiciones de uso', privacy: 'Política de privacidad' }, other: { legal: 'Política de privacidad', privacy: 'Aviso legal y condiciones' },
    legal: (base) => `
<h2>1. Aviso legal (Ley 34/2002, LSSI-CE, art. 10)</h2>
<p>Company Check EU (el «Servicio») es operado por:</p>${OP_BLOCK.es.replace('{base}', base)}
<h2>2. Qué es el Servicio</h2>
<p>Company Check EU es una API (REST y MCP) que reúne, en una sola respuesta normalizada, datos públicos de registros oficiales de empresas, la validez del número de IVA de la UE (VIES) y el alcance Peppol para la factura electrónica. Es un servicio independiente: no es un servicio público ni está afiliado ni avalado por ninguno de los registros siguientes.</p>
<h2>3. Condiciones de uso</h2>
<ul><li><b>Uso profesional.</b> El Servicio está pensado para profesionales y empresas (altas, KYB, facturación, cumplimiento). No lo uses para hacer marketing a personas físicas, elaborar perfiles de personas ni revender volcados en bruto de los registros.</li>
<li><b>Tal cual.</b> Los datos se obtienen de las fuentes oficiales en el momento de la consulta y pueden ser incompletos, desfasados o no estar disponibles temporalmente. Los resultados no son extractos ni certificados oficiales. Una respuesta VIES positiva no da por sí sola derecho a la exención de IVA: la diligencia debida es responsabilidad tuya. En la medida en que la ley lo permita, excluimos la responsabilidad por daños indirectos y limitamos nuestra responsabilidad a las cuotas pagadas en los últimos 12 meses (plan gratuito: ninguna), sin limitar la responsabilidad que la ley no permite limitar.</li>
<li><b>Claves y límites.</b> Las claves gratuitas incluyen ${PLANS.free.monthly} consultas al mes. Planes: Free 0 €, Starter ${PLANS.starter.price_eur} €, Pro ${PLANS.pro.price_eur} €, Business ${PLANS.business.price_eur} € al mes (IVA no incluido cuando corresponda). Los planes de pago aún no están abiertos; cuando lo estén, las condiciones de cobro se mostrarán al contratar. Guarda tu clave en secreto; el uso abusivo (extracción masiva, eludir límites) puede conllevar la suspensión.</li>
<li><b>Licencias de datos.</b> Los datos de los registros mantienen la licencia y la atribución de cada fuente. Debes conservar la atribución si los redistribuyes.</li>
<li><b>Cambios.</b> Podemos actualizar estas condiciones; la versión vigente está siempre en esta URL.</li>
<li><b>Ley y jurisdicción.</b> Se aplica la ley española. Los consumidores conservan los derechos imperativos; para el resto, son competentes los juzgados de Girona.</li></ul>
<h2>4. Fuentes de datos y licencias</h2><ul>${sources()}</ul>
<p>Propiedad intelectual: el software, el diseño y los textos del sitio pertenecen al operador o a sus licenciantes; el código se publica con licencia MIT en github.com/bartomeuagusti-prog/company-check-eu. Los datos de los registros mantienen la licencia de su fuente.</p>
<p>Reclamaciones: escríbenos primero a ${OPERATOR.email}.</p>`,
    privacy: () => `
<p>Última actualización: diciembre de 2026. Esta política explica cómo tratamos datos personales conforme al Reglamento (UE) 2016/679 (RGPD) y a la Ley Orgánica 3/2018 (LOPDGDD).</p>
<h2>1. Responsable</h2>
<p><b>${OPERATOR.name}</b>, NIF ${OPERATOR.taxId}, ${OPERATOR.street}, ${OPERATOR.city}. Contacto de privacidad: <a href="mailto:${OPERATOR.email}">${OPERATOR.email}</a>. No hemos designado delegado de protección de datos (no es obligatorio).</p>
<h2>2. Nuestros usuarios (cuenta y lista de espera)</h2>
<p>Datos: correo electrónico, plan, fecha de creación, un hash de tu clave de API y contadores de uso mensuales (nunca los parámetros de tus consultas). Finalidad: prestar el Servicio y la clave que solicitas. Base jurídica: ejecución del contrato (art. 6.1.b). Lista de espera: correo, plan elegido y caso de uso, con tu consentimiento (art. 6.1.a), solo para escribirte una vez cuando abran los planes de pago. Conservación: mientras exista la clave; <code>DELETE /v1/keys</code> borra de inmediato la clave y el correo. Los correos de la lista de espera se eliminan a petición o cuando se abran los planes de pago. Prevención de abusos: las direcciones IP se usan de forma transitoria para limitar peticiones y, en hash, para un contador diario de altas (interés legítimo, art. 6.1.f).</p>
<h2>3. Personas que aparecen en los datos de los registros (información del art. 14 RGPD)</h2>
<p><b>Qué datos.</b> Los registros de empresas contienen datos personales: en los empresarios individuales, el nombre y el domicilio profesional registrado del empresario y, cuando un cliente lo solicita expresamente con <code>officers=true</code>, nombres y cargos de administradores y directivos. Nunca devolvemos fechas de nacimiento, números de identificación personal ni domicilios particulares, y no extraemos el nombre/dirección del operador que devuelve VIES.</p>
<p><b>Fuentes.</b> No obtenemos estos datos de ti, sino de los registros públicos oficiales indicados en las <a href="${legalPath('es', 'legal')}#sources">fuentes</a>: Francia (RNE/Sirene), Noruega (Brønnøysundregistrene), Finlandia (PRH), Chequia (ARES), Polonia (KRS), el servicio VIES de la UE y la red Peppol; y Companies House (Reino Unido) cuando se active.</p>
<p><b>Finalidad y base jurídica.</b> Permitir que las empresas verifiquen con quién contratan o a quién facturan: KYB, prevención del fraude, cumplimiento fiscal y factura electrónica. Base jurídica: interés legítimo (art. 6.1.f RGPD) de nuestros clientes y nuestro en una verificación fiable entre empresas, sobre datos que la ley ya hace públicos. Hemos realizado una ponderación: solo datos que los registros publican por transparencia, administradores solo a petición, sin búsqueda por persona, sin perfiles ni venta de datos, y caché de como máximo 24 horas (VIES 10 minutos, Peppol 6 horas) tras la cual se borra. No conservamos copias de larga duración de los datos de los registros.</p>
<p><b>Destinatarios.</b> El cliente que hizo la consulta (que pasa a ser responsable independiente y debe tener su propia base jurídica y finalidad) y nuestro encargado Cloudflare, Inc. (alojamiento, almacenamiento KV; adenda de tratamiento con cláusulas contractuales tipo). No vendemos datos.</p>
<h2>4. Tus derechos y cómo ejercerlos</h2>
<p>Puedes solicitar acceso, rectificación, supresión, limitación, oposición (también al tratamiento basado en interés legítimo) y portabilidad. <b>Procedimiento:</b> envía <code>POST /v1/privacy-request</code> con JSON <code>{"email":"tu@ejemplo.com","type":"access|erasure|objection|rectification|other","message":"…"}</code>, o escribe a <a href="mailto:${OPERATOR.email}">${OPERATOR.email}</a>. Podemos pedirte que acredites tu identidad y responderemos en el plazo de un mes (art. 12.3 RGPD). Las solicitudes de supresión y oposición de una persona que aparece en un registro implican excluirla de nuestros resultados y de la caché cuando sea técnicamente posible. Los errores deben corregirse también en el registro de origen, porque de lo contrario volveríamos a obtenerlos.</p>
<p>Puedes reclamar ante la Agencia Española de Protección de Datos (AEPD, <a href="https://www.aepd.es">aepd.es</a>) o ante tu autoridad local.</p>
<h2>5. Cookies</h2><p>Estas páginas no usan cookies, analítica ni rastreadores. El Servicio se aloja en Cloudflare, que puede tratar registros técnicos (IP, user agent) por seguridad.</p>
<h2>6. Transferencias internacionales</h2><p>Cloudflare puede tratar datos fuera del EEE con el Marco de Privacidad de Datos UE-EEUU y/o cláusulas contractuales tipo.</p>`,
  },
};

export function legalDoc(lang, kind, base, css) {
  const L = PAGES[lang] || PAGES.en; const k = kind === 'privacy' ? 'privacy' : 'legal'; const other = k === 'legal' ? 'privacy' : 'legal';
  const body = k === 'legal' ? L.legal(base).replace('<h2>4.', '<h2 id="sources">4.') : L.privacy();
  const alts = ['en', 'ca', 'es'].map((l) => `<link rel="alternate" hreflang="${l}" href="${base}${legalPath(l, k)}">`).join('');
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Company Check EU — ${esc(L.title[k])}</title><meta name="robots" content="index,follow"><link rel="canonical" href="${base}${legalPath(lang, k)}">${alts}<style>${css}</style></head><body><div class="wrap" style="max-width:820px;padding-top:30px">
<nav><a class="brand" href="${pre(lang) || '/'}">Company Check <span style="color:var(--accent)">EU</span></a><div class="links"><a href="${legalPath(lang, other)}">${esc(L.other[k])}</a><a href="${legalPath('en', k)}">EN</a><a href="${legalPath('es', k)}">ES</a><a href="${legalPath('ca', k)}">CA</a></div></nav>
<h1 style="font-size:36px">${esc(L.title[k])}</h1>${body}
${footer(lang)}</div></body></html>`;
}
