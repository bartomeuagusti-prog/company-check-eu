import test from 'node:test';
import assert from 'node:assert/strict';
import { installFetchMock } from './helpers.js';
import * as C from '../src/check.js';
import { base32, sha256Bytes } from '../src/util.js';
import { smlHost, idsFromVat } from '../src/sources/peppol.js';
import { vatFromSiren, normaliseId as frId } from '../src/sources/fr.js';
import { normaliseId as fiId } from '../src/sources/fi.js';
import { splitVat } from '../src/sources/vies.js';
installFetchMock();
const env = {}, ctx = { waitUntil() {} };

test('Peppol SML hostname matches the Peppol policy example', async () => {
  assert.equal(base32(await sha256Bytes('0088:123abc')), 'Y7DZFXAF3D4CJZ4KCGRXTEC6TWVCGA4KY7ZWA5BOIF6MSWD4TDRQ');
  assert.equal(await smlHost('0088:123ABC'), 'Y7DZFXAF3D4CJZ4KCGRXTEC6TWVCGA4KY7ZWA5BOIF6MSWD4TDRQ.iso6523-actorid-upis.participant.sml.prod.tech.peppol.org');
});
test('identifier normalisation', () => {
  assert.equal(vatFromSiren('552032534'), 'FR27552032534');
  assert.equal(vatFromSiren('303265045'), 'FR40303265045');
  assert.equal(frId('552 032 534 00703'), '552032534');
  assert.equal(frId('FR27552032534'), '552032534');
  assert.equal(fiId('01120389'), '0112038-9');
  assert.equal(fiId('FI01120389'), '0112038-9');
  assert.deepEqual(splitVat('GR094014201'), { cc: 'EL', number: '094014201', full: 'EL094014201' });
  assert.deepEqual(idsFromVat('BE0403170701'), ['0208:0403170701', '9925:be0403170701']);
  assert.throws(() => frId('123'), /SIREN/);
});
test('NO: registry + Brreg VAT + Peppol invoices + officers', async () => {
  const r = await C.check({ country: 'NO', id: '923609016', officers: 'true' }, env, ctx);
  assert.equal(r.company.name, 'EQUINOR ASA');
  assert.equal(r.summary.active, true);
  assert.equal(r.vat.number, 'NO923609016MVA');
  assert.equal(r.summary.can_receive_peppol_invoices, true);
  assert.equal(r.peppol.participants[0].receives_invoices, true);
  assert.ok(r.company.officers.length > 0);
  assert.ok(r.company.officers.every((o) => !('birth_date' in o) && !('fodselsdato' in o)));
});
test('FR: SIREN -> derived VAT valid, Peppol ids checked, no officers by default', async () => {
  const r = await C.check({ country: 'FR', id: '552032534' }, env, ctx);
  assert.equal(r.company.name, 'DANONE');
  assert.equal(r.vat.number, 'FR27552032534'); assert.equal(r.vat.valid, true); assert.equal(r.vat.derived_from_registry, true);
  assert.equal(r.company.officers, undefined);
  assert.equal(r.peppol.registered, false); assert.equal(r.peppol.checked.length, 4);
  assert.ok(!('name' in r.vat) && !('address' in r.vat), 'VIES trader data must not be passed through');
});
test('FI, CZ, PL records', async () => {
  const fi = await C.check({ country: 'FI', id: '0112038-9' }, env, ctx);
  assert.equal(fi.company.name, 'Nokia Oyj'); assert.equal(fi.vat.number, 'FI01120389');
  const cz = await C.check({ country: 'CZ', id: '45274649' }, env, ctx);
  assert.equal(cz.company.status, 'active'); assert.equal(cz.vat.number, 'CZ45274649');
  const pl = await C.check({ country: 'PL', id: '19193', officers: 'true' }, env, ctx);
  assert.equal(pl.company.identifiers.nip, '5250000251'); assert.equal(pl.vat.number, 'PL5250000251');
  assert.ok(pl.company.officers.every((o) => o.name === null));
});
test('not found, unsupported, VAT-only country, GB pending', async () => {
  const nf = await C.check({ country: 'CZ', id: '12345678', vat_check: 'false', peppol: 'false' }, env, ctx);
  assert.equal(nf.summary.exists, false);
  await assert.rejects(C.check({ country: 'US', id: '1' }, env, ctx), (e) => e.code === 'country_not_supported');
  const de = await C.check({ vat: 'DE811115368' }, env, ctx);
  assert.equal(de.query.country, 'DE'); assert.equal(de.vat.valid, true); assert.equal(de.company, null);
  const gb = await C.check({ country: 'GB', id: '445790' }, env, ctx);
  assert.equal(gb.summary.exists, null); assert.match(gb.warnings.join(' '), /pending/);
  const gb2 = await C.check({ country: 'GB', id: '445790', peppol: 'false' }, { CH_API_KEY: 'k' }, ctx);
  assert.equal(gb2.company.name, 'TESCO PLC');
  await assert.rejects(C.search({ country: 'PL', q: 'orlen' }, env, ctx), (e) => e.code === 'search_not_supported');
});
test('search by name', async () => {
  const r = await C.check({ country: 'NO', name: 'equinor', vat_check: 'false', peppol: 'false' }, env, ctx);
  assert.equal(r.company.id, '923609016'); assert.equal(r.candidates.length, 1);
});
test('registry throttled: FR still returns derived VAT + Peppol with a warning', async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async (u, i) => (String(u).includes('recherche-entreprises') ? new Response('{}', { status: 429, headers: { 'retry-after': '1' } }) : orig(u, i));
  try {
    const r = await C.check({ country: 'FR', id: '303265045' }, {}, { waitUntil() {} });
    assert.equal(r.company, null); assert.equal(r.summary.exists, null); assert.equal(r.vat.number, 'FR40303265045');
    assert.equal(r.registry_error, 'upstream_rate_limited'); assert.equal(r.peppol.checked.length, 3);
  } finally { globalThis.fetch = orig; }
});
test('VIES transient error is "unavailable", never "invalid"', async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async (u, i) => (String(u).includes('check-vat-number') ? new Response(JSON.stringify({ actionSucceed: false, errorWrappers: [{ error: 'MS_MAX_CONCURRENT_REQ' }] }), { status: 200 }) : orig(u, i));
  try { const { checkVat } = await import('../src/sources/vies.js'); const v = await checkVat('CZ99999999'); assert.equal(v.valid, null); assert.equal(v.status, 'unavailable'); }
  finally { globalThis.fetch = orig; }
});
