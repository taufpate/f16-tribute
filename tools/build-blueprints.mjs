// Planos a tres vistas trazados desde la malla: aristas vivas y siluetas, con eliminación de líneas ocultas.
import fs from 'node:fs'; import * as THREE from 'three'; import { MeshBVH } from 'three-mesh-bvh'; import { loadModel, fgOffset, Matrix4 } from './ac3d.mjs';
const R = process.argv[2] + '/Models';
const SKIP = /^(ExternalFlame|InternalFlame|Fan.*|RNLAF_Tailroot|Chute|Poly\.001|.*Light.*|.*Logo.*|Vstab.*|Rect|Canopy.*Inside|CanopyFrameInner|Turbine|AntiColl.*|Front(Tire|.*Strut)|(Left|Right)(MainTire|.*Strut)|InternalFrontGearDoor|ExternalFrontGearDoor|Box.*|[LR]WStation.)$/;
let parts = loadModel(R, 'f16.ac').filter((p) => !SKIP.test(p.name));
for (let k = 0; k < 16; k++) parts.push(...loadModel(R, 'nozzle-section.xml', new Matrix4().makeTranslation(4.617, 0, 0).multiply(fgOffset({ 'roll-deg': k * 22.5 }))).filter((p) => p.name === 'us1'));
const all = new Float32Array(parts.flatMap((p) => p.pos)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(all, 3)); const bvh = new MeshBVH(g);
// aristas con las normales de sus dos caras
const V = (a, i) => new THREE.Vector3(a[i], a[i + 1], a[i + 2]); const key = (v) => `${Math.round(v.x * 500)},${Math.round(v.y * 500)},${Math.round(v.z * 500)}`; const E = new Map();
for (const p of parts) for (let f = 0; f < p.pos.length; f += 9) { const v = [V(p.pos, f), V(p.pos, f + 3), V(p.pos, f + 6)]; const n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])); if (n.length() < 1e-9) continue; n.normalize(); for (let i = 0; i < 3; i++) { const a = v[i], b = v[(i + 1) % 3]; const ka = key(a), kb = key(b); if (ka === kb) continue; const k = ka < kb ? ka + '|' + kb : kb + '|' + ka; if (!E.has(k)) E.set(k, { a, b, n: [] }); E.get(k).n.push(n); } }
const views = { lado: { d: [0, 0, 1], p: (v) => [v.x, -v.y] }, planta: { d: [0, 1, 0], p: (v) => [v.x, v.z] }, frente: { d: [-1, 0, 0], p: (v) => [v.z, -v.y] } };
const ray = new THREE.Ray(); const out = {};
for (const [name, w] of Object.entries(views)) {
  const d = new THREE.Vector3(...w.d); const fine = [], bold = [];
  for (const e of E.values()) {
    const f = e.n.map((n) => n.dot(d)); const sil = e.n.length === 1 || (Math.max(...f) > 1e-3 && Math.min(...f) < -1e-3) || false; let cr = 1; for (let i = 1; i < e.n.length; i++) cr = Math.min(cr, e.n[0].dot(e.n[i])); const crease = cr < Math.cos(0.62);
    if (!sil && !crease) continue; const L = e.a.distanceTo(e.b), N = Math.max(1, Math.ceil(L / 0.12)); let run = null;
    for (let i = 0; i <= N; i++) { let vis = false; if (i < N) { const m = e.a.clone().lerp(e.b, (i + 0.5) / N).addScaledVector(d, 0.022); for (const n of e.n) m.addScaledVector(n, 0.004); ray.set(m, d); vis = !bvh.raycastFirst(ray, THREE.DoubleSide); } if (vis && run === null) run = i; if (!vis && run !== null) { const a = w.p(e.a.clone().lerp(e.b, run / N)), b = w.p(e.a.clone().lerp(e.b, i / N)); if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.02) (sil ? bold : fine).push(`M${a.map((x) => x.toFixed(2)).join(' ')}L${b.map((x) => x.toFixed(2)).join(' ')}`); run = null; } }
  }
  out[name] = { sil: bold.join(''), fino: fine.join('') };
  console.log(name, bold.length, fine.length);
}
fs.writeFileSync('src/data/planos.json', JSON.stringify(out)); console.log((fs.statSync('src/data/planos.json').size / 1e3).toFixed(0), 'KB');
let svg = ''; let y = 0; for (const [n, v] of Object.entries(out)) { svg += `<g transform="translate(9 ${3.6 + y})" fill="none" stroke="#123"><path stroke-width=".022" d="${v.sil}"/><path stroke-width=".01" d="${v.fino}"/></g>`; y += n === 'lado' ? 7 : 9; }
fs.writeFileSync(process.argv[3], `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 25" width="1000"><rect width="16" height="25" fill="#ccd"/>${svg}</svg>`);
