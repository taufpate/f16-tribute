import test from 'node:test'; import assert from 'node:assert/strict'; import vm from 'node:vm';
import { ELEGIR, preferido } from '../src/idioma.ts';
const corre = (lang, languages, elegido = null, userAgent = 'Safari') => { let ir = null; vm.runInNewContext(ELEGIR, { URL, document: { documentElement: { lang }, querySelector: (s) => ({ href: `https://x.test/${/=en\]/.test(s) ? 'en/fly/' : 'volar/'}` }) }, navigator: { languages, language: languages[0], userAgent }, localStorage: { getItem: () => elegido }, location: { search: '?lugar=rio', hash: '#a', replace: (u) => { ir = u; } } }); return ir; };
test('el idioma sale del navegador', () => {
  assert.equal(corre('es', ['en-US', 'es']), '/en/fly/?lugar=rio#a'); assert.equal(corre('en', ['es-CO', 'en']), '/volar/?lugar=rio#a');
  assert.equal(corre('es', ['es-VE']), null); assert.equal(corre('en', ['en-GB']), null);
  assert.equal(corre('es', ['fr-FR', 'es-ES']), null, 'francés y luego español: español'); assert.equal(corre('es', ['de-DE']), '/en/fly/?lugar=rio#a', 'ninguno de los dos: inglés');
});
test('la elección a mano manda y los buscadores no se redirigen', () => { assert.equal(corre('es', ['en-US'], 'es'), null); assert.equal(corre('es', ['es-ES'], 'en'), '/en/fly/?lugar=rio#a'); assert.equal(corre('es', ['en-US'], null, 'Googlebot/2.1'), null); });
test('el guion y la función coinciden', () => { for (const n of [['es'], ['en'], ['fr'], ['pt', 'es'], ['ja', 'en', 'es']]) for (const e of [null, 'es', 'en']) assert.equal(corre('es', n, e) === null, preferido(e, n) === 'es'); });
