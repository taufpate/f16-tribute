// Libreas → WebP, mapa de normales por mediana de libreas, y AO horneada.
// Etapas independientes, pensadas para lanzarse en paralelo:  build-textures.mjs <src> liv | nor | ao
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp';
import * as THREE from 'three'; import { MeshBVH } from 'three-mesh-bvh';
const SRC = process.argv[2] + '/Models'; const only = process.argv[3];
const LIV = JSON.parse(fs.readFileSync('tools/liveries.json', 'utf8'));
const pool = async (items, n, fn) => { const q = [...items]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); };
if (!only || only === 'liv') await pool(LIV.filter((l) => !process.argv[4] || l.id === process.argv[4]), 4, async (l) => {
  const x = fs.readFileSync(`${SRC}/Liveries/${l.src}.xml`, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const tex = x.match(/<livery>[\s\S]*?<texture[^>]*>([^<]+)</)[1]; const logo = x.match(/<livery-logo>[\s\S]*?<texture[^>]*>([^<]+)</)?.[1];
  const base = sharp(`${SRC}/${tex}`).flatten({ background: '#8b9095' });
  await base.clone().webp({ quality: 88, effort: 5 }).toFile(`public/liveries/${l.id}.webp`);
  await base.clone().resize(1024).webp({ quality: 82 }).toFile(`public/liveries/${l.id}-sm.webp`);
  if (logo && !/transp/.test(logo) && fs.existsSync(`${SRC}/${logo}`)) { await sharp(`${SRC}/${logo}`).resize(1024, 1024, { fit: 'fill' }).webp({ quality: 88, alphaQuality: 95 }).toFile(`public/liveries/${l.id}-decal.webp`); l.decal = true; } else l.decal = false;
  console.log(l.id, tex, logo, (x.match(/<livery-specular[^>]*>([^<]+)/) || [])[1]);
});
if (!only || only === 'liv') fs.writeFileSync('tools/liveries.json', JSON.stringify(LIV, null, 1));
const N = 2048;
if (!only || only === 'nor') {
  const files = ['Block30', 'Block40', 'Block50'].flatMap((b) => fs.readdirSync(`${SRC}/Liveries/${b}`).filter((f) => /^\d\d-\d+\.png$/.test(f)).map((f) => `${SRC}/Liveries/${b}/${f}`)).filter((_, i) => i % 5 === 0).slice(0, 25);
  const hp = [];
  for (const f of files) {
    const g = sharp(f).flatten({ background: '#888' }).resize(N, N).greyscale();
    const a = await g.clone().raw().toBuffer(); const b = await g.clone().blur(5).raw().toBuffer();
    const o = new Int8Array(N * N); for (let i = 0; i < o.length; i++) o[i] = Math.max(-127, Math.min(127, a[i] - b[i])); hp.push(o);
  }
  const H = new Float32Array(N * N); const t = new Int8Array(hp.length); const mid = hp.length >> 1;
  for (let i = 0; i < H.length; i++) { for (let k = 0; k < hp.length; k++) t[k] = hp[k][i]; t.sort(); const m = t[mid]; H[i] = Math.max(-1, Math.min(.35, m / 26)); }
  const out = Buffer.alloc(N * N * 3); const S = 1.5;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const h = (a, b) => H[Math.min(N - 1, Math.max(0, b)) * N + Math.min(N - 1, Math.max(0, a))];
    const dx = (h(x + 1, y) - h(x - 1, y)) * S, dy = (h(x, y + 1) - h(x, y - 1)) * S; const l = Math.hypot(dx, dy, 1); const i = (y * N + x) * 3;
    out[i] = (-dx / l * .5 + .5) * 255; out[i + 1] = (dy / l * .5 + .5) * 255; out[i + 2] = (1 / l * .5 + .5) * 255;
  }
  await sharp(out, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 90 }).toFile('public/models/skin-normal.webp');
  const hb = Buffer.alloc(N * N); for (let i = 0; i < H.length; i++) hb[i] = Math.round((H[i] + 1) / 1.35 * 255);
  await sharp(hb, { raw: { width: N, height: N, channels: 1 } }).png().toFile('node_modules/.cache/f16/height.png');
  console.log('normales de', files.length, 'libreas');
}
if (!only || only === 'ao') {
  const d = JSON.parse(fs.readFileSync('node_modules/.cache/f16/ao.json')); const M = 1024;
  const pos = new Float32Array(d.all.flat()); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const bvh = new MeshBVH(geo); const acc = new Float32Array(M * M).fill(0), cnt = new Uint16Array(M * M);
  const dirs = []; const RAYS = 40; for (let i = 0; i < RAYS; i++) { const u = (i + .5) / RAYS, ph = i * 2.399963; const r = Math.sqrt(u); dirs.push([r * Math.cos(ph), r * Math.sin(ph), Math.sqrt(1 - u)]); }
  const n = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), p = new THREE.Vector3(), dir = new THREE.Vector3(), ray = new THREE.Ray();
  for (const s of d.skin) for (let f = 0; f < s.pos.length / 9; f++) {
    const U = [0, 1, 2].map((k) => [s.uv[f * 6 + k * 2] * M, s.uv[f * 6 + k * 2 + 1] * M]);
    const x0 = Math.floor(Math.min(...U.map((u) => u[0]))) - 1, x1 = Math.ceil(Math.max(...U.map((u) => u[0]))) + 1, y0 = Math.floor(Math.min(...U.map((u) => u[1]))) - 1, y1 = Math.ceil(Math.max(...U.map((u) => u[1]))) + 1;
    const [a, b, c] = U; const D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(D) < 1e-6) continue;
    for (let y = Math.max(0, y0); y <= Math.min(M - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(M - 1, x1); x++) {
      const px = x + .5, py = y + .5; let l0 = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / D, l1 = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / D, l2 = 1 - l0 - l1;
      const e = -.02; if (l0 < e || l1 < e || l2 < e) continue; const g = (arr, k) => l0 * arr[f * 9 + k] + l1 * arr[f * 9 + 3 + k] + l2 * arr[f * 9 + 6 + k];
      n.set(g(s.nor, 0), g(s.nor, 1), g(s.nor, 2)).normalize(); p.set(g(s.pos, 0), g(s.pos, 1), g(s.pos, 2)).addScaledVector(n, .012);
      t1.set(Math.abs(n.y) < .9 ? 0 : 1, Math.abs(n.y) < .9 ? 1 : 0, 0).cross(n).normalize(); t2.crossVectors(n, t1); let o = 0;
      for (const q of dirs) { dir.set(0, 0, 0).addScaledVector(t1, q[0]).addScaledVector(t2, q[1]).addScaledVector(n, q[2]); ray.set(p, dir); const h = bvh.raycastFirst(ray, THREE.DoubleSide); if (h && h.distance < 2.2) o += 1 - h.distance / 2.2; }
      const i = y * M + x; acc[i] += 1 - o / RAYS; cnt[i]++;
    }
  }
  const A = Buffer.alloc(M * M); const val = new Float32Array(M * M); for (let i = 0; i < A.length; i++) val[i] = cnt[i] ? acc[i] / cnt[i] : -1;
  for (let it = 0; it < 10; it++) { const v = val.slice(); for (let y = 1; y < M - 1; y++) for (let x = 1; x < M - 1; x++) { const i = y * M + x; if (v[i] >= 0) continue; let s = 0, k = 0; for (const j of [i - 1, i + 1, i - M, i + M]) if (v[j] >= 0) { s += v[j]; k++; } if (k) val[i] = s / k; } }
  for (let i = 0; i < A.length; i++) A[i] = val[i] < 0 ? 255 : Math.round(255 * Math.pow(val[i], 1.15));
  await sharp(A, { raw: { width: M, height: M, channels: 1 } }).blur(.6).webp({ quality: 88 }).toFile('public/models/skin-ao.webp'); console.log('ao ok');
}
