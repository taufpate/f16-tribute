// Uso: node tools/build-weapons.mjs <carpeta con el repo NikolaiVChr/f16>
// Convierte el armamento externo del F-16 de FlightGear (GPL-2.0) en public/models/armas.glb y calcula dónde cuelga cada pieza (src/data/cargas.json).
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp';
import { XMLParser } from 'fast-xml-parser'; import { Quaternion } from 'three';
import { Document, NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, meshopt, prune, dedup, simplify } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { loadModel, fgOffset, Matrix4, Vector3 } from './ac3d.mjs';
const R = process.argv[2] + '/Models', A = R + '/Armament/'; await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
/** nodo → archivo original */
const W = (d, f = d) => `Weapons/${d}/${f}.ac`, X = (d, f) => `External-stores/${d}/${f}.ac`;
const STORES = { 'AIM-7': W('AIM-7', 'AIM-7F'), 'AIM-9L': W('AIM-9L'), 'AIM-9M': W('AIM-9M'), 'AIM-9X': W('AIM-9X'), 'AIM-120': W('AIM-120', 'AIM-120B'), 'AGM-65': W('AGM-65D'), 'AGM-84': W('AGM-84'), 'AGM-88': W('AGM-88'), 'AGM-119': W('AGM-119'), 'AGM-154': W('AGM-154A'), 'AGM-158': W('AGM-158'), 'CBU-87': W('CBU-87'), 'GBU-12': W('GBU-12'), 'GBU-24': W('GBU-24'), 'GBU-31': W('GBU-31'), 'GBU-54': W('GBU-54'), 'LAU-68': W('LAU-68'), 'MK-82': W('MK-82'), 'MK-84': W('MK-84'),
  'TANK-300': X('Fueltanks', '300G'), 'TANK-370': X('Fueltanks', '370G'), 'TANK-600': X('Fueltanks', '600G'), 'ALQ-131': X('AN_ALQ-131', 'AN_ALQ-131'), 'ALQ-184': X('AN_ALQ-184', 'AN_ALQ-184'), 'LANTIRN-NAV': X('LANTIRN', 'AN-AAQ-13'), 'LANTIRN-TGT': X('LANTIRN', 'AN-AAQ-14'), LITENING: X('LITENING_AT', 'AN-AAQ-28'), SNIPER: X('SniperATP', 'AN-AAQ-33'), HTS: X('HARM_TS', 'AN-ASQ-213'), 'MXU-648': X('MXU-648', 'MXU-648'),
  'TER-9A': 'Racks/TER-9A/TER-9A.ac', 'BRU-57': 'Racks/BRU-57/BRU-57.ac', 'PYLON-C': '../central-pylon.ac', 'PYLON-L': X('Pylons', 'fuselage-pylon-left'), 'PYLON-R': X('Pylons', 'fuselage-pylon-right') };
const DROP = /BLU-97|Hydra|Glass|glass|IRsphere|ir-sphere|Lens/;

const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(), mats = new Map(), center = {}, info = {};
async function material(p) {
  const tex = p.texture && fs.existsSync(p.texture) ? p.texture : null, dark = !tex && DROP.test(p.name); const key = tex ? path.basename(tex).replace(/\.\w+$/, '') : dark ? 'lente' : 'mat_' + p.mat.rgb.map((c) => Math.round(c * 99)).join('_');
  if (mats.has(key)) return [key, mats.get(key)];
  const m = doc.createMaterial(key).setRoughnessFactor(dark ? 0.12 : 0.58).setMetallicFactor(dark ? 0.4 : 0.05).setDoubleSided(true); if (!tex) m.setBaseColorFactor([...(dark ? [0.04, 0.045, 0.06] : p.mat.rgb.map((c) => c ** 2.2)), 1]);
  if (tex) { const w = (await sharp(tex).metadata()).width; m.setBaseColorTexture(doc.createTexture(key).setImage(await sharp(tex).removeAlpha().resize({ width: Math.min(512, w) }).webp({ quality: 80 }).toBuffer()).setMimeType('image/webp')); }
  mats.set(key, m); return [key, m];
}
for (const [name, file] of Object.entries(STORES)) {
  const parts = loadModel(R, 'Armament/' + file).filter((p) => !/BLU-97/.test(p.name)); const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], p.pos[i + a]); b[a + 3] = Math.max(b[a + 3], p.pos[i + a]); }
  // el origen queda en el eje del cuerpo, a media longitud: así gira bien al soltarse. Los pilones conservan las coordenadas del avión.
  const fixed = /^PYLON/.test(name); const c = (center[name] = new Vector3(fixed ? 0 : (b[0] + b[3]) / 2, 0, 0)); info[name] = { size: [b[3] - b[0], b[4] - b[1], b[5] - b[2]].map((v) => +v.toFixed(2)), top: +b[4].toFixed(3) };
  const g = new Map(); for (const p of parts) { const [k, m] = await material(p); if (!g.has(k)) g.set(k, { m, pos: [], nor: [], uv: [] }); const o = g.get(k); for (let i = 0; i < p.pos.length; i++) o.pos.push(p.pos[i] - (i % 3 ? 0 : c.x)); for (const v of p.nor) o.nor.push(v); for (const v of p.uv) o.uv.push(v); }
  const mesh = doc.createMesh(name); for (const o of g.values()) { const acc = (a, t) => doc.createAccessor().setType(t).setArray(new Float32Array(a)).setBuffer(buf); mesh.addPrimitive(doc.createPrimitive().setMaterial(o.m).setAttribute('POSITION', acc(o.pos, 'VEC3')).setAttribute('NORMAL', acc(o.nor, 'VEC3')).setAttribute('TEXCOORD_0', acc(o.uv, 'VEC2'))); }
  scene.addChild(doc.createNode(name).setMesh(mesh));
}
await doc.transform(weld(), dedup(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.45, error: 0.0012 }), prune({ keepAttributes: true }));
for (const n of doc.getRoot().listNodes()) info[n.getName()].tris = n.getMesh().listPrimitives().reduce((s, p) => s + p.getIndices().getCount() / 3, 0);
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }));
await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }).write('public/models/armas.glb', doc);
console.log('armas.glb', (fs.statSync('public/models/armas.glb').size / 1e6).toFixed(2), 'MB', Object.values(info).reduce((s, i) => s + i.tris, 0), 'triángulos');

/* ─────────── Dónde cuelga cada cosa, leído de los XML originales ─────────── */
const xml = new XMLParser({ ignoreAttributes: true, isArray: (n) => n === 'model' }); const read = (f) => xml.parse(fs.readFileSync(f, 'utf8').replace(/<!--[\s\S]*?-->/g, '')).PropertyList;
const byFile = Object.fromEntries(Object.entries(STORES).map(([n, f]) => [path.basename(f, '.ac').toLowerCase(), n])); const rx = (deg) => new Matrix4().makeRotationX((deg * Math.PI) / 180);
const models = {}; for (const f of ['-tip', '-outer', '-middle', '-inner', '']) for (const m of read(`${A}loads_models${f}.xml`).model) models[m.name] = m;
/** Devuelve [{store, p, q}] de una pieza o de un soporte con varias. */
function resolve(ref, M, name = '') {
  const file = ref.replace('Aircraft/f16/Models/Armament/', ''); const base = path.basename(file, '.xml').toLowerCase(), tip = /_(lw|rw)$/.exec(base); const id = byFile[base] ?? byFile[base.replace(/_(lw|rw)$/, '')];
  if (id) { const m = M.clone(); if (tip) m.multiply(rx(tip[1] === 'lw' ? -90 : 90)); else if (/_left$/.test(name)) m.multiply(rx(-50)); else if (/_right$/.test(name)) m.multiply(rx(50)); const p = center[id].clone().applyMatrix4(m), q = new Quaternion().setFromRotationMatrix(m); return [{ store: id, p: p.toArray().map((v) => +v.toFixed(3)), q: q.toArray().map((v) => +v.toFixed(4)) }]; }
  const x = read(A + file), N = M.clone().multiply(fgOffset(x.offsets)); return [...resolve(x.path, N), ...(x.model ?? []).flatMap((m) => resolve(m.path, N.clone().multiply(fgOffset(m.offsets)), m.name))];
}
const at = (name) => { const m = models[name]; if (!m) throw Error('no existe ' + name); return resolve(m.path, fgOffset(m.offsets), name); };
/** estación → nombre del modelo en la fuente */
const LOADS = {
  aire: { 1: 'Station1_AIM-120B', 2: 'Station2_AIM-9X', 3: 'Station3_AIM-120B', 4: 'LExtTank', 6: 'RExtTank', 7: 'Station7_AIM-120B', 8: 'Station8_AIM-9X', 9: 'Station9_AIM-120B' },
  tierra: { 1: 'Station1_AIM-120B', 2: 'Station2_AIM-9M', 3: 'Station3_2xGBU12', 4: 'LExtTank', 5: 'AN_ALQ-131', 6: 'RExtTank', 7: 'Station7_2xGBU12', 8: 'Station8_AIM-9M', 9: 'Station9_AIM-120B', '5R': 'Station10_LITENINGat' },
  apoyo: { 1: 'Station1_AIM-9M', 2: 'Station2_AIM-9M', 3: 'Station3_AGM-65D', 4: 'Station4_MK82', 5: 'VentralTank', 6: 'Station6_MK82', 7: 'Station7_AGM-65D', 8: 'Station8_AIM-9M', 9: 'Station9_AIM-9M', '5R': 'Station10_SniperATP' },
  sead: { 1: 'Station1_AIM-120B', 2: 'Station2_AIM-9X', 3: 'Station3_AGM-88', 4: 'LExtTank', 5: 'AN_ALQ-184', 6: 'RExtTank', 7: 'Station7_AGM-88', 8: 'Station8_AIM-9X', 9: 'Station9_AIM-120B', '5L': 'Station11_HARMts', '5R': 'Station10_SniperATP' },
  traslado: { 1: 'Station1_AIM-9M', 3: 'Station3_MXU-648', 4: 'LExtTank', 5: 'VentralTank', 6: 'RExtTank', 7: 'Station7_MXU-648', 9: 'Station9_AIM-9M' },
};
const out = { stores: info, loads: {} }; const I = [0, 0, 0, 1], O = [0, 0, 0];
for (const [k, l] of Object.entries(LOADS)) { const L = (out.loads[k] = []); for (const [s, n] of Object.entries(l)) for (const r of at(n)) L.push({ s, ...r });
  if (l[5] && l[5] !== 'VentralTank') L.push({ s: '5', store: 'PYLON-C', p: [0, 0, -0.02], q: I }); if (l['5L']) L.push({ s: '5L', store: 'PYLON-L', p: O, q: I }); if (l['5R']) L.push({ s: '5R', store: 'PYLON-R', p: O, q: I }); }
fs.writeFileSync('src/data/cargas.json', JSON.stringify(out).replace(/\{"s"/g, '\n{"s"').replace(/"stores"|"loads"/g, '\n$&') + '\n');
for (const [k, l] of Object.entries(out.loads)) console.log(k, l.length, l.map((e) => `${e.s}:${e.store}`).join(' ')); console.log(JSON.stringify(info));
