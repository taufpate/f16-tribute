// Uso: node tools/build-models.mjs <carpeta con el repo NikolaiVChr/f16>
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { weld, meshopt, prune, dedup } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { loadModel, fgOffset, Matrix4 } from './ac3d.mjs';
const SRC = process.argv[2]; const R = SRC + '/Models';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;

function writer() {
  const doc = new Document(); const buf = doc.createBuffer(); const scene = doc.createScene(); const mats = new Map();
  return {
    doc,
    async material(key, { texture, rgb = [1, 1, 1], alpha = 1, rough = .6, metal = 0, two = false, size = 1024, emis }) {
      if (mats.has(key)) return mats.get(key);
      const m = doc.createMaterial(key).setBaseColorFactor([...rgb.map((c) => Math.pow(c, 2.2)), alpha]).setRoughnessFactor(rough).setMetallicFactor(metal).setDoubleSided(two);
      if (emis) m.setEmissiveFactor(emis);
      if (texture) {
        const meta = await sharp(texture).metadata();
        const img = await sharp(texture).resize({ width: Math.min(size, meta.width), withoutEnlargement: true }).webp({ quality: 86, alphaQuality: 90 }).toBuffer();
        m.setBaseColorTexture(doc.createTexture(path.basename(texture)).setImage(img).setMimeType('image/webp'));
        if (meta.hasAlpha) { const st = await sharp(texture).stats(); if (st.channels[3] && st.channels[3].min < 200) m.setAlphaMode('MASK').setAlphaCutoff(.35); }
      }
      if (alpha < 1) m.setAlphaMode('BLEND');
      mats.set(key, m); return m;
    },
    node(name, prims) {
      const mesh = doc.createMesh(name);
      for (const { mat, geo } of prims) {
        const p = doc.createPrimitive().setMaterial(mat);
        const acc = (arr, t) => doc.createAccessor().setType(t).setArray(new Float32Array(arr)).setBuffer(buf);
        p.setAttribute('POSITION', acc(geo.pos, 'VEC3')).setAttribute('NORMAL', acc(geo.nor, 'VEC3')).setAttribute('TEXCOORD_0', acc(geo.uv, 'VEC2'));
        mesh.addPrimitive(p);
      }
      scene.addChild(doc.createNode(name).setMesh(mesh));
    },
    async save(file) {
      await doc.transform(weld(), dedup(), prune({ keepLeaves: false, keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeNormal: 10, quantizeTexcoord: 14 }));
      const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
      await io.write(file, doc); console.log(file, (fs.statSync(file).size / 1e6).toFixed(2), 'MB');
    },
  };
}
const push = (a, b) => { for (const v of b) a.push(v); };
function group(parts, keyFn) { const g = new Map(); for (const p of parts) { const k = keyFn(p); if (k == null) continue; if (!g.has(k)) g.set(k, []); g.get(k).push(p); } return g; }
function mergeByMat(parts, matKey) { const g = new Map(); for (const p of parts) { const k = matKey(p); if (!g.has(k)) g.set(k, { p, geo: { pos: [], nor: [], uv: [] } }); const o = g.get(k).geo; push(o.pos, p.pos); push(o.nor, p.nor); push(o.uv, p.uv); } return g; }

function clip(tris, axis, at) { // → [menor, mayor]
  const out = [[], []];
  for (const t of tris) for (const side of [0, 1]) {
    const d = (v) => (side ? v[axis] - at : at - v[axis]); let poly = [];
    for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3], da = d(a), db = d(b); if (da >= 0) poly.push(a); if ((da > 0 && db < 0) || (da < 0 && db > 0)) { const k = da / (da - db); poly.push(a.map((v, j) => v + (b[j] - v) * k)); } }
    for (let i = 1; i < poly.length - 1; i++) out[side].push([poly[0], poly[i], poly[i + 1]]);
  }
  return out;
}
function splitHull(p) {
  let tris = []; for (let i = 0; i < p.pos.length / 3; i += 3) tris.push([0, 1, 2].map((k) => { const v = i + k; return [...p.pos.slice(v * 3, v * 3 + 3), ...p.nor.slice(v * 3, v * 3 + 3), ...p.uv.slice(v * 2, v * 2 + 2)]; }));
  const mk = (name, t) => ({ ...p, name, pos: t.flat().flatMap((v) => v.slice(0, 3)), nor: t.flat().flatMap((v) => v.slice(3, 6)), uv: t.flat().flatMap((v) => v.slice(6, 8)) });
  const [radome, rest] = clip(tris, 0, -6.02); const [right, mid] = clip(rest, 2, -1.07); const [body, left] = clip(mid, 2, 1.07);
  return [mk('Radome', radome), mk('Hull', body), mk('WingLeft', left), mk('WingRight', right)].filter((q) => q.pos.length);
}

/* ─────────── Célula ─────────── */
const T = (x, y, z) => new Matrix4().makeTranslation(x, y, z);
{
  const w = writer();
  const SKIP = /^(ExternalFlame|InternalFlame|FanRHighSpeed.*|FanSpinning|Fan|RNLAF_Tailroot|Chute|Poly\.001|.*PosLight2$)/;
  let parts = loadModel(R, 'f16.ac', undefined, {}).filter((p) => !SKIP.test(p.name));
  for (const p of parts) if (p.trail.includes('RightMainStrut') || p.trail.includes('LeftMainStrut')) p.strut = true;
  const add = (f, M, pre, o = {}) => parts.push(...loadModel(R, f, M, o).map((p) => ({ ...p, name: pre(p) })));
  for (let k = 0; k < 16; k++) add('nozzle-section.xml', T(4.617, 0, 0).multiply(fgOffset({ 'roll-deg': k * 22.5 })), (p) => `PW_${p.name}_${k}`);
  // GE: el modelo original vive centrado en (7.754,-1.371,... ) → se recoloca en el eje del motor
  const s = loadModel(R, 'nozzle-GE.xml', undefined, {}).filter((p) => !/Open$/.test(p.name));
  { let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const p of s) for (let i = 0; i < p.pos.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], p.pos[i + a]); mx[a] = Math.max(mx[a], p.pos[i + a]); }
    const cy = (mn[1] + mx[1]) / 2, cz = (mn[2] + mx[2]) / 2, k = 0.545 / ((mx[1] - mn[1]) / 2);
    for (const p of s) { for (let i = 0; i < p.pos.length; i += 3) { p.pos[i] = 4.59 + (p.pos[i] - mn[0]) * 1.08; p.pos[i + 1] = (p.pos[i + 1] - cy) * k; p.pos[i + 2] = (p.pos[i + 2] - cz) * k; } p.name = 'GE_' + p.name; } parts.push(...s); }
  add('InnerBrakeUpper.ac', undefined, (p) => p.name.replace('.001', 'Inner'));
  add('InnerBrakeLower.ac', undefined, (p) => p.name.replace('.001', 'Inner'));
  add('outlet.ac', undefined, (p) => 'ENG_' + p.name);
  add('pilot_externalview.ac', undefined, (p) => (/spring|Torus|mount|paper|cylinder|object$/.test(p.name) ? 'DROP' : 'Pilot'));
  add('Cockpit/chair/chair.ac', undefined, (p) => (/cables|bottle|screws|manometer/.test(p.name) ? 'DROP' : 'ExtSeat'));
  add('Cockpit/Main/cockpit.ac', undefined, (p) => (/^(COCKPIT|center_console|poly|floor|cockpit_border|frontpart|center-console)$/.test(p.name) ? 'ExtTub' : 'DROP'));
  add('Armament/Weapons/AIM-120/AIM-120B_LW.ac', T(0.55, 0, 4.92), () => 'STORE_AMRAAM_L');
  add('Armament/Weapons/AIM-120/AIM-120B_RW.ac', T(0.55, 0, -4.92), () => 'STORE_AMRAAM_R');
  parts = parts.filter((p) => p.name !== 'DROP');
  // El original trae fuselaje y alas en una sola malla: se corta por las uniones reales para poder despiezarlo.
  parts = parts.flatMap((p) => (p.name === 'RadarDomeTop' ? splitHull(p) : [p]));
  // la compuerta delantera no tiene UV propias: se le asigna el tono liso de la panza
  for (const p of parts) if (/FrontGearDoor$/.test(p.name)) { p.texture = path.resolve(R, 'f16.png'); for (let i = 0; i < p.uv.length; i += 2) { p.uv[i] = .3; p.uv[i + 1] = .235; } }
  parts = parts.filter((p) => p.name !== 'InternalFrontGearDoor');
  const isSkin = (p) => p.texture && path.basename(p.texture) === 'f16.png';
  const mkey = (p) => {
    if (isSkin(p)) return /^(FanR|FanRCentre|Turbine|FanR\.001)$/.test(p.name) ? 'engine' : /Gear|Strut|Tire|Fan/.test(p.name + p.trail.join()) ? 'gear' : /^AirIntake$/.test(p.name) ? 'skin' : 'skin';
    if (p.texture && path.basename(p.texture) === 'f16trans.png') return 'decal';
    if (/Canopy.*Outside/.test(p.name)) return 'glass'; if (/Canopy.*Inside/.test(p.name)) return 'glassInner';
    if (/Light|Strobe/.test(p.name)) return 'light_' + p.name;
    if (p.texture && fs.existsSync(p.texture)) return 'tex_' + path.basename(p.texture).replace(/\.\w+$/, '');
    return 'mat_' + p.mat.name.replace(/\W/g, '_') + (p.name === 'Pilot' ? '_p' : '');
  };
  const matFor = (k, p) => {
    if (k === 'skin' || k === 'gear' || k === 'engine' || k === 'decal') return w.material(k, { two: k !== 'decal' });
    if (k.startsWith('glass')) return w.material(k, { alpha: .3 });
    if (k.startsWith('tex_')) return w.material(k, { texture: p.texture, two: true, size: /nozzle/.test(k) ? 1024 : 1024, rough: /nozzle/.test(k) ? .42 : .75, metal: /nozzle/.test(k) ? .85 : 0 });
    return w.material(k, { rgb: p.mat.rgb, two: true, rough: .6 });
  };
  const box = {};
  for (const [name, ps] of group(parts, (p) => p.name)) {
    const prims = []; for (const [k, { p, geo }] of mergeByMat(ps, mkey)) prims.push({ mat: await matFor(k, p), geo });
    w.node(name, prims);
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const p of ps) for (let i = 0; i < p.pos.length; i += 3) for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], p.pos[i + a]); b[a + 3] = Math.max(b[a + 3], p.pos[i + a]); }
    box[name] = b.map((v) => +v.toFixed(3));
  }
  fs.writeFileSync('research/parts.json', JSON.stringify(box, null, 0).replace(/\],/g, '],\n'));
  console.log('célula tris', parts.reduce((s, p) => s + p.pos.length / 9, 0), 'nodos', Object.keys(box).length);
  await w.save('public/models/f16.glb');
  // geometría cruda para hornear AO
  const skin = parts.filter((p) => isSkin(p) && !/Gear|Strut|Tire|Fan|Turbine/.test(p.name + p.trail.join())); 
  fs.writeFileSync('node_modules/.cache/f16/ao.json', JSON.stringify({ skin: skin.map((p) => ({ n: p.name, pos: p.pos, nor: p.nor, uv: p.uv })), all: parts.filter((p) => !/STORE|Pilot|Logo|Band|^Rect$|Canopy.*side|GE_|Gear|Tire|Strut|Door/.test(p.name)).map((p) => p.pos) }));
}
/* ─────────── Cabina ─────────── */
{
  const w = writer();
  let parts = loadModel(R, 'Cockpit/Main/cockpit.xml', undefined, { skip: [/^(HUDb|HUDc|HUDd|F-16-FS-B10|AI|knee1|knee2|CDU|EHSI|HMCS|ADIb)$/, /hud_basic|f16_war|kneeboard|hmcs/] });
  const drop = (p) => /_lit$|bkg2|B10|b15|block-15|-off-flag|off-flag|aux-flag|gs-flag|loc-flag|_LB$|cdi-on|tofrom|validity-flag|out-of-range|brg-needle-off/.test(p.name) || p.mat.trans > .95;
  parts = parts.filter((p) => !drop(p));
  const SCREENS = { MFDimage1: 'SCREEN_MFD_L', MFDimage2: 'SCREEN_MFD_R', PFDscreen: 'SCREEN_PFD', HUDImage2: 'SCREEN_HUD', HUDedge: 'HUD_GLASS' };
  const nodeOf = (p) => SCREENS[p.name] ?? (p.label === 'DED' ? 'DED_' + p.name : ({ HUDa: 'HUD', chair: 'SEAT', 'F-16-FS': 'STICK', Throttle: 'THROTTLE', ICP: 'ICP', MFD1: 'MFD_L', MFD2: 'MFD_R', RudderPedals: 'PEDALS', LeftConsole: 'CONSOLE_L', RightConsole: 'CONSOLE_R', LeftAuxConsole: 'AUX_L', RightAuxConsole: 'AUX_R' }[p.label] ?? (['adi', 'ASI', 'altitude', 'vsi', 'aoa-gauge', 'HSI'].includes(p.label) ? 'INSTRUMENTS' : 'TUB')));
  const mkey = (p) => (p.name in SCREENS || p.label === 'DED' ? 'screen_' + p.name : p.texture && fs.existsSync(p.texture) ? 'tex_' + path.basename(p.texture).replace(/\.\w+$/, '') : `mat_${p.mat.rgb.map((c) => Math.round(c * 255)).join('_')}_${p.mat.trans > 0 ? 't' : ''}`);
  for (const [name, ps] of group(parts, nodeOf)) {
    const prims = [];
    for (const [k, { p, geo }] of mergeByMat(ps, mkey)) prims.push({ mat: await w.material(k, k.startsWith('tex_') ? { texture: p.texture, two: true, rough: .72, size: /console|MLU|panels|mfd_mount|icp/.test(k) ? 1536 : 1024 } : { rgb: p.mat.rgb, two: true, rough: .6, alpha: p.mat.trans > .05 && !k.startsWith('screen') ? Math.max(.12, 1 - p.mat.trans) : 1 }), geo });
    w.node(name, prims);
  }
  console.log('cabina tris', parts.reduce((s, p) => s + p.pos.length / 9, 0));
  await w.save('public/models/cockpit.glb');
}
