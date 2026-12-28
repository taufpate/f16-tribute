import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8')); const es = J('research/facts.json'), en = J('research/facts.en.json'), W = J('research/world-liveries.json'), L = J('tools/liveries.json'), P = J('src/data/photos.json'), PE = J('src/data/photos.en.json');
const shape = (a, b, p = '') => { assert.equal(typeof a, typeof b, p); if (a && typeof a === 'object') { assert.deepEqual(Object.keys(a), Object.keys(b), p); for (const k of Object.keys(a)) shape(a[k], b[k], `${p}.${k}`); } else if (typeof a !== 'string') assert.equal(a, b, p); };
test('las fichas en inglés tienen la misma estructura y las mismas cifras', () => shape(es, en));
test('toda foto tiene título y fecha en inglés', () => { for (const p of [...P.gallery, ...Object.values(P.variants), ...Object.values(P.history)]) assert.ok(PE[p.id]?.title, p.id); });
test('hay librea de cada país que ha recibido el F-16', () => { const have = new Set(W.map((w) => w.iso3)); for (const o of es.operators) if (o.status !== 'ordered' && o.iso3 !== 'USA') assert.ok(have.has(o.iso3), o.country); });
test('cada librea tiene texturas, miniatura y textos en los dos idiomas', () => {
  const us = [...fs.readFileSync('src/data/index.ts', 'utf8').match(/ORDER = \[(.*?)\]/s)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]); const dec = new Map(L.map((l) => [l.id, l.decal]));
  for (const id of [...us, ...W.map((w) => w.id)]) { for (const f of [`liveries/${id}.webp`, `liveries/${id}-sm.webp`, `posters/liv-${id}.webp`, `posters/th-${id}.webp`, ...(dec.get(id) ? [`liveries/${id}-decal.webp`] : [])]) assert.ok(fs.existsSync(`public/${f}`), f); }
  for (const w of W) for (const k of ['unit', 'text']) for (const l of ['es', 'en']) assert.ok(w[k][l], `${w.id}.${k}.${l}`);
});
test('ninguna pieza de la interfaz queda sin traducir', () => {
  const bad = []; for (const d of ['src/components', 'src/views']) for (const f of fs.readdirSync(d)) { const s = fs.readFileSync(`${d}/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '').replace(/t\(\s*(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)/g, 't('); for (const m of s.matchAll(/>[^<>{}=]*[áéíóúñ¿¡][^<>{}=]*<|"[^"\n]*[áéíóúñ¿¡][^"\n]*"/g)) bad.push(`${f}: ${m[0].slice(0, 80)}`); } assert.deepEqual(bad.filter((b) => !/Español/.test(b)), []);
});
test('cada figura animada tiene nombre, textos y diagrama', () => {
  const eng = [...fs.readFileSync('src/engine/show/maneuvers.ts', 'utf8').matchAll(/\{ id: '([\w-]+)'/g)].map((m) => m[1]).sort(); const ui = [...fs.readFileSync('src/data/show.ts', 'utf8').matchAll(/^  \['([\w-]+)'/gm)].map((m) => m[1]).sort(); assert.deepEqual(ui, eng);
  for (const id of ui) if (id !== 'high-alpha') assert.ok(fs.existsSync(`public/diagramas/${id}.webp`), id);
});
test('cada video tiene archivo, autor, licencia, enlace y dos idiomas', () => {
  const V = JSON.parse(fs.readFileSync('src/data/videos.json', 'utf8')); assert.ok(V.length >= 15);
  for (const v of V) { assert.ok(v.author[0] && v.author[1] && v.lic, v.id); assert.match(v.page, /^https:\/\/commons\.wikimedia\.org\//); if (v.lic !== 'Public domain') assert.match(v.licurl, /creativecommons/); assert.ok(v.title[0] && v.title[1] && !!v.text[0] === !!v.text[1], v.id); for (const e of ['mp4', 'webp']) assert.ok(fs.existsSync(`public/videos/${v.id}.${e}`), v.id); }
});
test('cada fotografía enlaza a su original', () => { const P = JSON.parse(fs.readFileSync('src/data/photos.json', 'utf8')); for (const p of [...P.gallery, ...Object.values(P.variants), ...Object.values(P.history)]) { assert.match(p.page, /^https:/, p.id); assert.ok(p.credit && p.lic, p.id); if (/^CC/.test(p.lic)) assert.match(p.licurl, /^https?:/, p.id); } });

test('armamento: fuentes, dos idiomas, imágenes y cargas coherentes', () => {
  const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), A = J('src/data/armas.json'), I = J('src/data/armas-img.json'), C = J('src/data/cargas.json');
  assert.ok(A.length >= 18); assert.equal(new Set(A.map((a) => a.id)).size, A.length);
  for (const a of A) {
    for (const k of ['type', 'from', 'use', 'text']) assert.ok(a[k].length === 2 && a[k][0] && a[k][1], `${a.id} ${k}`);
    assert.ok(a.src.length && a.src.every(([n, u]) => n && u.startsWith('https://')), a.id);
    if (a.store) { assert.ok(C.stores[a.store], a.store); assert.ok(I.img[a.id] && fs.existsSync(`public/armas/${a.id}.webp`), a.id); }
    if (a.photo) { const p = I.fotos[a.id]; assert.ok(p?.author && p.lic, a.id); assert.match(p.page, /^https:\/\/commons\.wikimedia\.org\//); if (p.lic.startsWith('CC')) assert.match(p.licurl, /creativecommons/); assert.ok(fs.existsSync(`public/armas/foto-${a.id}.webp`)); }
  }
  for (const [k, l] of Object.entries(C.loads)) { assert.ok(fs.existsSync(`public/armas/h-${k}.webp`)); for (const h of l) { assert.ok(C.stores[h.store], h.store); assert.equal(h.p.length, 3); assert.ok(Math.abs(Math.hypot(...h.q) - 1) < 1e-3, `${k} ${h.s}`); } }
  assert.ok(fs.statSync('public/models/armas.glb').size < 1.5e6);
});
