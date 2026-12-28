// Lector de AC3D + ensamblador de los XML de FlightGear.
// Coordenadas de salida: las del .ac (x hacia la cola, y arriba, z hacia el ala izquierda), en metros.
import fs from 'node:fs';
import path from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import { Matrix4, Vector3, Euler, Quaternion } from 'three';

const D = Math.PI / 180;

export function parseAC(file) {
  const L = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  let i = 0;
  const materials = [];
  const unq = (s) => s.trim().replace(/^"|"$/g, '');
  while (i < L.length && !L[i].startsWith('OBJECT')) {
    if (L[i].startsWith('MATERIAL')) {
      const m = L[i].match(/MATERIAL\s+"?(.*?)"?\s+rgb\s+(\S+)\s+(\S+)\s+(\S+).*?emis\s+(\S+)\s+(\S+)\s+(\S+).*?spec\s+(\S+)\s+(\S+)\s+(\S+)\s+shi\s+(\S+)\s+trans\s+(\S+)/);
      materials.push(m ? { name: m[1], rgb: [+m[2], +m[3], +m[4]], emis: [+m[5], +m[6], +m[7]], shi: +m[11], trans: +m[12] } : { name: '?', rgb: [1, 1, 1], emis: [0, 0, 0], shi: 10, trans: 0 });
    }
    i++;
  }
  function obj() {
    const o = { type: L[i++].split(/\s+/)[1], name: '', texture: null, crease: 45, loc: [0, 0, 0], rot: null, texrep: [1, 1], texoff: [0, 0], verts: [], surfs: [], kids: [] };
    while (i < L.length) {
      const l = L[i];
      const [k, ...a] = l.trim().split(/\s+/);
      if (k === 'name') o.name = unq(l.slice(5));
      else if (k === 'texture') o.texture = unq(l.slice(8));
      else if (k === 'crease') o.crease = +a[0];
      else if (k === 'loc') o.loc = a.map(Number);
      else if (k === 'rot') o.rot = a.map(Number);
      else if (k === 'texrep') o.texrep = a.map(Number);
      else if (k === 'texoff') o.texoff = a.map(Number);
      else if (k === 'data') { i++; }
      else if (k === 'numvert') {
        const n = +a[0];
        for (let v = 0; v < n; v++) o.verts.push(L[++i].trim().split(/\s+/).slice(0, 3).map(Number));
      } else if (k === 'SURF') {
        const s = { flags: parseInt(a[0], 16), mat: 0, refs: [] };
        while (true) {
          const t = L[++i].trim().split(/\s+/);
          if (t[0] === 'mat') s.mat = +t[1];
          else if (t[0] === 'refs') {
            for (let r = 0; r < +t[1]; r++) { const q = L[++i].trim().split(/\s+/).map(Number); s.refs.push(q); }
            break;
          }
        }
        o.surfs.push(s);
      } else if (k === 'kids') {
        const n = +a[0]; i++;
        for (let c = 0; c < n && L[i]?.startsWith('OBJECT'); c++) o.kids.push(obj()); // algunos .ac declaran más hijos de los que traen
        return o;
      }
      i++;
    }
    return o;
  }
  return { file, materials, root: obj() };
}

const C = new Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1); // ac -> fg
const Ci = C.clone().invert();

export function fgOffset(o = {}) {
  const n = (k) => parseFloat(o[k] ?? 0) || 0;
  const m = new Matrix4().makeTranslation(n('x-m'), n('y-m'), n('z-m'))
    .multiply(new Matrix4().makeRotationZ(n('heading-deg') * D))
    .multiply(new Matrix4().makeRotationY(n('pitch-deg') * D))
    .multiply(new Matrix4().makeRotationX(n('roll-deg') * D));
  return Ci.clone().multiply(m).multiply(C);
}

/** Aplana un .ac en piezas {name, path, texture, mat, tris} con normales suavizadas según ángulo de crease. */
export function flatten(ac, base = new Matrix4(), opts = {}) {
  const parts = [];
  const dir = path.dirname(ac.file);
  const walk = (o, M, trail) => {
    const m = M.clone();
    const local = new Matrix4();
    if (o.rot) { const r = o.rot; local.set(r[0], r[3], r[6], 0, r[1], r[4], r[7], 0, r[2], r[5], r[8], 0, 0, 0, 0, 1); }
    local.setPosition(...o.loc);
    m.multiply(local);
    const tr = [...trail, o.name];
    if (o.surfs.length) parts.push(...meshParts(o, m, tr, ac.materials, dir, opts));
    o.kids.forEach((k) => walk(k, m, tr));
  };
  walk(ac.root, base, []);
  return parts;
}

function meshParts(o, M, trail, mats, dir, opts) {
  const V = o.verts.map((v) => new Vector3(...v).applyMatrix4(M));
  // soldar por posición para que las costuras UV no rompan el sombreado
  const key = (v) => `${Math.round(v.x * 2e4)},${Math.round(v.y * 2e4)},${Math.round(v.z * 2e4)}`;
  const weld = new Map(); const id = V.map((v) => { const k = key(v); if (!weld.has(k)) weld.set(k, weld.size); return weld.get(k); });
  const faces = []; const at = [];
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (const s of o.surfs) {
    if ((s.flags & 15) !== 0 || s.refs.length < 3) continue; // solo polígonos
    const n = new Vector3();
    const p0 = V[s.refs[0][0]];
    for (let k = 1; k < s.refs.length - 1; k++) { a.subVectors(V[s.refs[k][0]], p0); b.subVectors(V[s.refs[k + 1][0]], p0); n.add(c.crossVectors(a, b)); }
    const area = n.length(); if (area < 1e-12) continue;
    const f = { s, n: n.clone().divideScalar(area), w: area, smooth: !!(s.flags & 0x10) };
    faces.push(f);
    for (const r of s.refs) (at[id[r[0]]] ??= []).push(f);
  }
  const cosC = Math.cos((opts.crease ?? o.crease) * D);
  const by = new Map();
  for (const f of faces) {
    const two = !!(f.s.flags & 0x20);
    const k = `${f.s.mat}|${two ? 1 : 0}`;
    if (!by.has(k)) by.set(k, { name: o.name, trail, texture: o.texture ? path.resolve(dir, o.texture.replace(/\\/g, '/')) : null, mat: mats[f.s.mat], two, pos: [], nor: [], uv: [] });
    const g = by.get(k);
    const corner = f.s.refs.map((r) => {
      const n = new Vector3();
      if (!f.smooth) n.copy(f.n);
      else for (const q of at[id[r[0]]]) if (q.smooth && q.n.dot(f.n) >= cosC) n.addScaledVector(q.n, q.w);
      if (n.lengthSq() < 1e-20) n.copy(f.n);
      n.normalize();
      return [V[r[0]], n, r[1] * o.texrep[0] + o.texoff[0], 1 - (r[2] * o.texrep[1] + o.texoff[1])];
    });
    for (let k2 = 1; k2 < corner.length - 1; k2++) for (const q of [corner[0], corner[k2], corner[k2 + 1]]) { g.pos.push(q[0].x, q[0].y, q[0].z); g.nor.push(q[1].x, q[1].y, q[1].z); g.uv.push(q[2], q[3]); }
  }
  return [...by.values()];
}

const xml = new XMLParser({ ignoreAttributes: true, isArray: (n) => ['model', 'object-name', 'animation'].includes(n) });

/** Carga recursivamente un XML de FlightGear con sus submodelos y desplazamientos. */
export function loadModel(root, file, base = new Matrix4(), opts = {}, label = '') {
  const abs = path.resolve(root, file);
  if (!fs.existsSync(abs)) { console.warn('  falta', file); return []; }
  if (abs.endsWith('.ac')) return flatten(parseAC(abs), base, opts).map((p) => ({ ...p, label }));
  const raw = fs.readFileSync(abs, 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/^\uFEFF/, '');
  const x = xml.parse(raw).PropertyList ?? {};
  const M = base.clone().multiply(fgOffset(x.offsets));
  const out = [];
  // materiales con textura sustituida
  const texSwap = {};
  for (const an of x.animation ?? []) if (an.type === 'material' && an.texture && an['object-name'] && !an.condition) for (const n of an['object-name']) texSwap[n] = path.resolve(path.dirname(abs), String(an.texture));
  if (x.path) {
    const p = String(x.path).trim();
    const f = p.startsWith('Aircraft/f16/') ? path.resolve(root, '..', p.replace('Aircraft/f16/', '')) : path.resolve(path.dirname(abs), p);
    out.push(...loadModel(root, f, M, opts, label).map((q) => (texSwap[q.name] && fs.existsSync(texSwap[q.name]) ? { ...q, texture: texSwap[q.name] } : q)));
  }
  for (const m of x.model ?? []) {
    if (!m.path) continue;
    const name = String(m.name ?? '');
    if (opts.skip && opts.skip.some((r) => r.test(name) || r.test(m.path))) continue;
    const p = String(m.path).trim();
    const f = p.startsWith('Aircraft/f16/') ? path.resolve(root, '..', p.replace('Aircraft/f16/', '')) : path.resolve(path.dirname(abs), p);
    out.push(...loadModel(root, f, M.clone().multiply(fgOffset(m.offsets)), opts, label ? `${label}/${name}` : name));
  }
  return out;
}
export { Matrix4, Vector3 };
