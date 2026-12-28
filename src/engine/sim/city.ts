import * as THREE from 'three';
import type { Lugar } from '@/data/lugares';
import type { Place } from './place';
const CELL = 900, G = 10;
/** Ciudad: decenas de miles de edificios reales extruidos, con fachadas dibujadas en el sombreador y tejados tomados de la foto aérea. */
export class City {
  group = new THREE.Group(); count = 0; private mat!: THREE.MeshStandardMaterial; private roofs?: Float32Array; private gn = 0; private ox = 0; private oz = 0;
  constructor(private l: Lugar, private place: Place) {}
  async build(max: number, progress: (p: number) => void) {
    const r = await fetch(`/lugares/${this.l.datos}/edificios.bin`); if (!r.ok) throw new Error(`edificios ${this.l.id}: ${r.status}`); const v = new DataView(await r.arrayBuffer()); const total = v.getUint32(0, true); const n = (this.count = Math.min(total, max)); let o = 8; const [fx, fz, side] = this.place.meta.foto;
    this.gn = Math.ceil((side * 1.5) / G); this.ox = fx - side * 0.75; this.oz = fz - side * 0.75; const R = (this.roofs = new Float32Array(this.gn * this.gn)); this.mat = this.material();
    type B = { p: number[]; n: number[]; w: number[]; c: number[]; i: number[] }; const cells = new Map<string, B>(); const col = new THREE.Color(); let t0 = performance.now();
    for (let b = 0; b < n; b++) {
      const nr = v.getUint8(o), rs = v.getUint8(o + 1), kind = v.getUint8(o + 2), own = v.getUint8(o + 3), H = v.getUint16(o + 4, true) / 10, mn = v.getUint16(o + 6, true) / 10, rh = v.getUint16(o + 8, true) / 10; const rgb = [v.getUint8(o + 10), v.getUint8(o + 11), v.getUint8(o + 12)]; o += 14;
      const rings: THREE.Vector2[][] = []; for (let k = 0; k < nr; k++) { const m = v.getUint16(o, true); o += 2; const a: THREE.Vector2[] = []; for (let q = 0; q < m; q++) { a.push(new THREE.Vector2(fx + v.getInt16(o, true) / 2, fz + v.getInt16(o + 2, true) / 2)); o += 4; } rings.push(a); }
      const out = rings[0]; if (THREE.ShapeUtils.isClockWise(out)) out.reverse(); for (let k = 1; k < nr; k++) if (!THREE.ShapeUtils.isClockWise(rings[k])) rings[k].reverse();
      let cx = 0, cz = 0, lo = 1e9; for (const p of out) { cx += p.x; cz += p.y; lo = Math.min(lo, this.place.height(p.x, p.y)); } cx /= out.length; cz /= out.length; const g0 = Math.max(lo, this.place.height(cx, cz) - 6), y0 = mn > 0.5 ? g0 + mn : lo - 3, y1 = g0 + H - rh;
      const key = `${Math.floor(cx / CELL)},${Math.floor(cz / CELL)}`; let B = cells.get(key); if (!B) cells.set(key, (B = { p: [], n: [], w: [], c: [], i: [] }));
      const seed = ((b * 2654435761) >>> 0) / 4294967296; if (own) { col.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace); const h = col.getHSL({ h: 0, s: 0, l: 0 }); if (h.s > 0.42) col.setHSL(h.h, 0.42, h.l); /* OSM anota a veces colores puros */ } else if (kind === 2 || (H > 45 && seed < 0.45)) col.setHex([0x5f7686, 0x6d7f88, 0x4f6472, 0x7a8a90][(seed * 4) | 0]); else if (H > 45) col.setHex([0xc9c4b8, 0xb5b3ac, 0xd6d3ca, 0xa39f97][((seed * 97) % 4) | 0]).multiplyScalar(0.85 + ((seed * 7919) % 1) * 0.25); else col.setHex(this.l.pared[(seed * this.l.pared.length) | 0]).multiplyScalar(0.82 + ((seed * 7919) % 1) * 0.3); const C = [Math.min(255, col.r * 255), Math.min(255, col.g * 255), Math.min(255, col.b * 255), kind === 2 ? 200 : 60 + seed * 40]; const roofA = 0;
      const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number, a = C[3]) => { B.p.push(x, y, z); B.n.push(nx * 127, ny * 127, nz * 127, 0); B.w.push(u, w); B.c.push(C[0], C[1], C[2], a); return B.p.length / 3 - 1; };
      if (y1 > y0) for (const ring of rings) { let run = seed * 40; for (let q = 0; q < ring.length; q++) { const a = ring[q], e = ring[(q + 1) % ring.length], dx = e.x - a.x, dz = e.y - a.y, len = Math.hypot(dx, dz); if (len < 0.05) continue; const nx = dz / len, nz = -dx / len; const top = y1 - g0, bot = y0 - g0; const A = put(a.x, y0, a.y, nx, 0, nz, run, bot), D = put(e.x, y0, e.y, nx, 0, nz, run + len, bot), E = put(e.x, y1, e.y, nx, 0, nz, run + len, top), F = put(a.x, y1, a.y, nx, 0, nz, run, top); B.i.push(A, F, E, A, E, D); run += len; } }
      if (rs === 1 || rs === 2) { // cúpulas y agujas
        const S = rs === 1 ? 6 : 1; let prev: number[] = []; for (let k = 0; k <= S; k++) { const a = (k / S) * Math.PI * 0.5, sc = rs === 1 ? Math.cos(a) : 1 - k / S, y = y1 + rh * (rs === 1 ? Math.sin(a) : k / S); const cur = out.map((p) => { const dx = p.x - cx, dz = p.y - cz, l = Math.hypot(dx, dz) || 1, ny = rs === 1 ? Math.sin(a) : l / Math.hypot(l, rh), nh = rs === 1 ? Math.cos(a) : rh / Math.hypot(l, rh); return put(cx + dx * sc, y, cz + dz * sc, (dx / l) * nh, ny, (dz / l) * nh, 0, 0, 20); }); if (k) for (let q = 0; q < out.length; q++) { const e = (q + 1) % out.length; B.i.push(prev[q], cur[q], cur[e], prev[q], cur[e], prev[e]); } prev = cur; }
      } else { const f = THREE.ShapeUtils.triangulateShape(out, rings.slice(1)); const all = rings.flat(); const base = B.p.length / 3; for (const p of all) put(p.x, y1, p.y, 0, 1, 0, 0, 0, own && kind ? 30 : roofA); for (const t of f) B.i.push(base + t[0], base + t[2], base + t[1]); }
      // mapa de alturas para no atravesar edificios
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of out) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.y); z1 = Math.max(z1, p.y); } if (H > 14) for (let j = Math.max(0, Math.floor((z0 - this.oz) / G)); j <= Math.min(this.gn - 1, (z1 - this.oz) / G); j++) for (let i = Math.max(0, Math.floor((x0 - this.ox) / G)); i <= Math.min(this.gn - 1, (x1 - this.ox) / G); i++) { const X = this.ox + (i + 0.5) * G, Z = this.oz + (j + 0.5) * G; let ins = false; for (let q = 0, e = out.length - 1; q < out.length; e = q++) { const a = out[q], d = out[e]; if (a.y > Z !== d.y > Z && X < ((d.x - a.x) * (Z - a.y)) / (d.y - a.y) + a.x) ins = !ins; } if (ins) { const k = j * this.gn + i; R[k] = Math.max(R[k], g0 + H); } }
      if ((b & 255) === 0 && performance.now() - t0 > 30) { progress(b / n); await new Promise((q) => setTimeout(q)); t0 = performance.now(); }
    }
    for (const B of cells.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(B.n), 4, true)); g.setAttribute('aW', new THREE.Float32BufferAttribute(B.w, 2)); g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(B.c), 4, true)); g.setIndex(B.i); g.computeBoundingSphere(); const m = new THREE.Mesh(g, this.mat); m.matrixAutoUpdate = true; this.group.add(m); }
    progress(1);
  }
  private material() {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, envMapIntensity: 1, side: THREE.DoubleSide }); const f = this.place.meta.foto;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uNear: { value: this.place.photo.near }, uF: { value: new THREE.Vector3(...f) }, uWin: { value: this.l.ventana } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aW; attribute vec4 aC; varying vec2 vW,vP; varying vec4 vC; varying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=aW; vC=aC; vP=position.xz; vUp=normal.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uNear; uniform vec3 uF; uniform float uWin; varying vec2 vW,vP; varying vec4 vC; varying float vUp; float glz=0.;
float hh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float bar(float x,float w,float a){ float f=abs(fract(x)-.5); return 1.-smoothstep(w*.5-a,w*.5+a,f); }`)
        .replace('#include <map_fragment>', `float k=vC.a*255.; vec3 c=vC.rgb; if(vUp>.5&&k<10.){ vec2 q=(vP-uF.xy)/uF.z+.5; vec3 r=texture2D(uNear,q).rgb; float in1=step(0.,min(min(q.x,q.y),min(1.-q.x,1.-q.y))); c=mix(c*.55,r*1.12,in1*.86); }
else if(k>45.){ bool gl=k>150.; vec2 cell=gl?vec2(1.5,3.9):vec2(3.1,3.35); vec2 g=vW/cell; vec2 fw=fwidth(g); float lod=1.-smoothstep(.35,.9,max(fw.x,fw.y)); vec2 id=floor(g); float rnd=hh(id+floor(k)); float ground=smoothstep(3.,4.2,vW.y);
 float w=gl?bar(g.x,.88,fw.x)*bar(g.y,.80,fw.y):bar(g.x,uWin,fw.x)*bar(g.y+.04,.56,fw.y); float avg=gl?.70:uWin*.56; w=mix(avg,w,lod); glz=w*mix(.6,1.,ground);
 vec3 win=gl?mix(vec3(.045,.075,.095),vec3(.10,.15,.18),rnd*lod+.5*(1.-lod)):mix(vec3(.03,.036,.042),vec3(.15,.14,.12),step(.8,rnd)*lod*.8); c=mix(c*(gl?1.:.94+.12*hh(vec2(floor(vW.x/9.),k))),win,glz*.92); c*=mix(1.,bar(g.y,.94,fw.y)*.16+.86,lod); c*=mix(.62,1.,smoothstep(-2.,16.,vW.y)); }
diffuseColor.rgb=c;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.92,.12,glz);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=glz*.35;');
    }; return m;
  }
  /** Altura del tejado más alto en un punto, o 0. */
  roof(x: number, z: number) { const i = Math.floor((x - this.ox) / G), j = Math.floor((z - this.oz) / G); return this.roofs && i >= 0 && j >= 0 && i < this.gn && j < this.gn ? this.roofs[j * this.gn + i] : 0; }
  dispose() { this.group.children.forEach((m) => (m as THREE.Mesh).geometry.dispose()); this.group.clear(); this.mat?.dispose(); }
}
