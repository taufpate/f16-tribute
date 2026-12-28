import * as THREE from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Armory } from '../armas';
import { SUN } from './world';
import type { LoadId, StoreId, StoreKind } from '@/data/cargas';
const V3 = THREE.Vector3, G = 9.80665;
/** Humo de un motor cohete: volutas que miran a la cámara, crecen, giran y se deshacen. Todo lo anima el sombreador. */
class Plume {
  mesh: THREE.Mesh; private n = 520; private k = 0; private lastT = -1e9; private from?: THREE.Vector3; private u: Record<string, { value: unknown }>; private g = new THREE.InstancedBufferGeometry(); private A: THREE.InstancedBufferAttribute; private B: THREE.InstancedBufferAttribute; private o = new V3();
  constructor(private life: number, wide: number) {
    this.u = { T: { value: 0 }, L: { value: life }, W: { value: wide }, sun: { value: SUN } }; const q = new THREE.PlaneGeometry(2, 2); this.g.index = q.index; this.g.setAttribute('position', q.getAttribute('position')); this.A = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 2).fill(-1e6), 2); this.g.setAttribute('a', this.A); this.g.setAttribute('b', this.B); this.g.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'attribute vec4 a; attribute vec2 b; uniform float T,L,W; varying vec2 p; varying float al,sd,far; void main(){ float t=T-b.x, k=clamp(t/L,0.,1.); sd=a.w; p=position.xy; float r=W*(.32+1.5*sqrt(max(t,0.))); float an=sd*6.28+t*.25*(sd-.5); vec2 q=mat2(cos(an),sin(an),-sin(an),cos(an))*position.xy*r; vec4 m=viewMatrix*modelMatrix*vec4(a.xyz+vec3(sd-.5,fract(sd*7.)-.5,fract(sd*13.)-.5)*r*.5,1.); m.xy+=q; al=b.y*pow(1.-k,1.6)*step(0.,t); al*=smoothstep(3.,16.,-m.z); far=-m.z; gl_Position=projectionMatrix*m; }', fragmentShader: `varying vec2 p; varying float al,sd,far; float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){ float d=length(p); if(d>1.) discard; vec2 q=p*2.+sd*40.; float b=n(q)*.55+n(q*2.3)*.3+n(q*4.7)*.15; float a=smoothstep(1.,.1,d+(b-.5)*.9)*al*.55; vec3 c=mix(vec3(.60,.63,.69),vec3(1.05,1.,.94),smoothstep(-.6,.8,p.y*.6+b*.8-.2)); gl_FragColor=vec4(c,a); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 14; }
  /** Rellena el tramo recorrido con volutas a distancia fija, para que no haya huecos a gran velocidad. */
  push(p: THREE.Vector3, k: number, t: number) {
    if (!this.from) { this.from = p.clone(); this.o.copy(p); this.mesh.position.copy(p); this.lastT = t; return; } const d = this.from.distanceTo(p), step = 2.6, m = Math.floor(d / step); if (!m) return; const v = new V3(), t0 = this.lastT;
    for (let i = 1; i <= m; i++) { const f = (i * step) / d; v.lerpVectors(this.from, p, f).sub(this.o); const j = this.k++ % this.n; this.A.setXYZW(j, v.x, v.y, v.z, Math.random()); this.B.setXY(j, t0 + (t - t0) * f, k); } this.from.lerp(p, (m * step) / d); this.lastT = t; this.g.instanceCount = Math.min(this.k, this.n); this.A.needsUpdate = this.B.needsUpdate = true; }
  /** Devuelve false cuando ya no queda humo que dibujar. */
  update(t: number) { this.u.T.value = t; return this.k === 0 ? this.from === undefined : t - this.lastT < this.life; }
  dispose() { this.mesh.removeFromParent(); this.g.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
interface Free { id: StoreId; kind: StoreKind; o: THREE.Group; p: THREE.Vector3; v: THREE.Vector3; dir: THREE.Vector3; spin: THREE.Vector3; t: number; flame?: THREE.Mesh; smoke?: Plume; roll: number; gone: boolean }
let halo: THREE.Texture | undefined;
const glow = () => { if (!halo) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.25, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); halo = new THREE.CanvasTexture(c); } return halo; };
/** Motor de cada misil: retardo hasta el encendido, segundos de empuje, aceleración y humo visible. */
const MOTOR: Partial<Record<StoreId, [number, number, number, number]>> = { 'AIM-9M': [0.05, 4.2, 210, 0.55], 'AIM-9X': [0.05, 4.2, 220, 0.4], 'AIM-9L': [0.05, 4.2, 210, 0.7], 'AIM-120': [0.45, 6.5, 190, 0.45], 'AIM-7': [0.45, 5, 180, 0.9], 'AGM-65': [0.35, 3.8, 90, 0.8], 'AGM-88': [0.35, 6, 170, 0.6] };
/** Lo que lleva el avión y lo que ya soltó. Solo se ve volar: nada choca, nada explota. */
export class Stores {
  armory = new Armory(); free: Free[] = []; private world: THREE.Group; private t = 0; last?: Free;
  constructor(private jet: THREE.Object3D, world: THREE.Group, private ground: (x: number, z: number) => number) { this.world = world; }
  init(l: GLTFLoader) { return this.armory.init(l); }
  fit(id: LoadId) { this.clear(); this.armory.fit(this.jet, id); }
  clear() { for (const f of this.free) { f.o.removeFromParent(); f.smoke?.dispose(); } this.free = []; this.last = undefined; }
  count(k: StoreKind) { return this.armory.mounted.filter((m) => m.kind === k).length; }
  next(k: StoreKind) { return this.armory.next(k)?.hung.store; }
  /** Combustible externo en kilos: 370 galones por ala, 300 en el centro (JP-8, 3,04 kg por galón). */
  get external() { return this.armory.mounted.reduce((s, m) => s + (m.hung.store === 'TANK-370' ? 1125 : m.hung.store === 'TANK-300' ? 912 : 0), 0); }
  release(k: StoreKind, pos: THREE.Vector3, vel: THREE.Vector3, q: THREE.Quaternion): StoreId | null {
    const n = this.armory.next(k); if (!n) return null; this.jet.updateMatrixWorld(true); const wp = new V3(), wq = new THREE.Quaternion(); n.o.getWorldPosition(wp); n.o.getWorldQuaternion(wq); this.armory.release(n, this.world); const id = n.hung.store, down = new V3(0, -1, 0).applyQuaternion(q), side = new V3(0, 0, Math.sign(n.hung.p[2]) || 0).applyQuaternion(q), tip = Math.abs(n.hung.p[2]) > 4.2;
    const p = wp.add(pos), v = vel.clone(); if (!tip) v.addScaledVector(down, k === 'tanque' ? 4.5 : 3.2).addScaledVector(side, k === 'tanque' ? 1.6 : 0.5); const f: Free = { id, kind: k, o: n.o, p, v, dir: new V3(-1, 0, 0).applyQuaternion(wq), spin: k === 'tanque' ? new V3(0.35 * (Math.sign(n.hung.p[2]) || 1), 0.25, -1.1) : new V3(), t: 0, roll: 0, gone: false };
    n.o.position.copy(p); n.o.quaternion.copy(wq); if (k === 'misil') { const S = new THREE.Box3().setFromObject(n.o).getSize(new V3()).length() / 2; const m = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.03, 1, 20, 12, true).translate(0, -0.5, 0).rotateZ(Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 o; varying float f; void main(){ o=position; vec3 n=normalize(normalMatrix*vec3(0.,normalize(position.yz+1e-5))); vec4 m=modelViewMatrix*vec4(position,1.); f=abs(dot(n,normalize(m.xyz))); gl_Position=projectionMatrix*m; }', fragmentShader: 'uniform float t; varying vec3 o; varying float f; void main(){ float x=clamp(o.x,0.,1.); float a=pow(f,1.3)*(1.-x)*(.85+.15*sin(t*70.+x*30.)); vec3 c=mix(vec3(1.,.95,.8),vec3(1.,.42,.1),smoothstep(0.,.6,x)); gl_FragColor=vec4(c*a*4.,a); }' })); m.scale.set(4.6, 1.5, 1.5); m.position.x = S * 0.92; m.visible = false; m.name = 'flama'; const hot = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: new THREE.Color(5, 3.4, 1.9), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); hot.scale.set(0.3, 0.9, 0.9); hot.position.x = 0.05; m.add(hot); n.o.add(m); f.flame = m; f.smoke = new Plume(9, id === 'AGM-88' || id === 'AIM-7' ? 1.1 : 0.8); this.world.add(f.smoke.mesh); }
    this.free.push(f); this.last = f; return id;
  }
  update(dt: number) {
    this.t += dt; const q0 = new THREE.Quaternion(), X = new V3(-1, 0, 0), T = new V3();
    for (const f of [...this.free]) {
      f.t += dt; if (!f.gone && dt) {
        const V = f.v.length(), rho = Math.exp(-f.p.y / 9300);
        if (f.kind === 'misil') { const [on, burn, acc, smoke] = MOTOR[f.id] ?? [0.3, 4, 150, 0.6]; const lit = f.t > on && f.t < on + burn; if (f.t > on) f.v.y += G * dt * 0.93; f.v.y -= G * dt; if (lit) f.v.addScaledVector(f.dir, acc * dt); f.v.addScaledVector(f.v, -Math.min(0.5, 0.00042 * rho * V * dt)); if (f.t > on + 0.2) { T.copy(f.dir); T.y += (f.id.startsWith('AIM') ? 0.05 : 0.015) * dt; f.v.lerp(T.normalize().multiplyScalar(f.v.length()), 1 - Math.exp(-dt * 3)); f.dir.copy(f.v).normalize(); } if (f.flame) { f.flame.visible = lit; ((f.flame.material as THREE.ShaderMaterial).uniforms.t.value as number) = this.t; } if (lit) f.smoke!.push(T.copy(f.p).addScaledVector(f.dir, -3.2), smoke * Math.min(1, (f.t - on) * 6), this.t); f.p.addScaledVector(f.v, dt); f.o.quaternion.setFromUnitVectors(X, f.dir); if (f.t > on + burn + 9) f.gone = true; }
        else { f.v.y -= G * dt; f.v.addScaledVector(f.v, -Math.min(0.5, (f.kind === 'tanque' ? 0.0011 : 0.00011) * rho * V * dt)); f.p.addScaledVector(f.v, dt); if (f.kind === 'tanque') { const w = f.spin.length() * dt * Math.min(1, f.t * 1.4); f.o.quaternion.multiply(q0.setFromAxisAngle(T.copy(f.spin).normalize(), w)); } else { f.dir.lerp(T.copy(f.v).normalize(), 1 - Math.exp(-dt * 1.6)).normalize(); f.roll += dt * 0.5; f.o.quaternion.setFromUnitVectors(X, f.dir).multiply(q0.setFromAxisAngle(X, f.roll)); } if (f.t > 60) f.gone = true; }
        // al llegar al suelo desaparece sin más
        if (f.p.y < this.ground(f.p.x, f.p.z) + 1) f.gone = true; if (f.gone) { f.o.visible = false; f.smoke && f.flame && (f.flame.visible = false); if (this.last === f) this.last = undefined; } f.o.position.copy(f.p);
      }
      const smoke = f.smoke ? f.smoke.update(this.t) : false; if (f.gone && !smoke) { f.o.removeFromParent(); f.smoke?.dispose(); this.free.splice(this.free.indexOf(f), 1); }
    }
  }
}
/** Condensación sobre el ala al tirar fuerte y cono de vapor cerca de Mach 1. */
export class Vapour {
  group = new THREE.Group(); private a = { value: 0 }; private c = { value: 0 }; private t = { value: 0 };
  constructor() {
    const N = 'float h(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);} float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}';
    const mat = (k: { value: number }, body: string) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k, t: this.t }, vertexShader: 'varying vec3 o; varying float f; varying vec2 q; void main(){ o=position; q=uv; vec4 m=modelViewMatrix*vec4(position,1.); f=abs(dot(normalize(normalMatrix*normal),normalize(m.xyz))); gl_Position=projectionMatrix*m; }', fragmentShader: `uniform float k,t; varying vec3 o; varying float f; varying vec2 q; ${N} void main(){ float a=0.; ${body} gl_FragColor=vec4(vec3(.93,.96,1.),clamp(a,0.,1.)); }` });
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(1, 1, 14, 14); const p = g.getAttribute('position'); for (let j = 0; j < p.count; j++) { const u = p.getX(j) + 0.5, v = p.getY(j) + 0.5; const z = 0.62 + v * 3.7; p.setXYZ(j, -1.9 + v * 2.0 + u * (4.4 - v * 2.3), 0.2 + i * 0.09 + Math.sin(u * 3.14) * (0.42 + i * 0.05) * (1 - v * 0.55), s * z); } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat(this.a, 'float w=n(vec3(o.x*1.3-t*21.,o.y*4.,o.z*2.2))*.6+n(vec3(o.x*3.1-t*44.,o.y*7.,o.z*5.))*.4; a=k*smoothstep(0.,.16,q.x)*(1.-smoothstep(.45,1.,q.x))*smoothstep(0.,.08,q.y)*(1.-smoothstep(.7,1.,q.y))*smoothstep(.25,.8,w+k*.25)*.30;')); m.renderOrder = 13; this.group.add(m); }
    const g = new THREE.CylinderGeometry(4.9, 0.95, 2.9, 64, 14, true); g.rotateZ(-Math.PI / 2); g.translate(0.4, 0.15, 0); const m = new THREE.Mesh(g, mat(this.c, 'float x=clamp((o.x+1.05)/2.9,0.,1.); float w=n(vec3(o.x*1.5-t*16.,o.yz*1.3)); a=k*smoothstep(0.,.2,x)*(1.-smoothstep(.86,1.,x))*(.18+.5*x)*(.55+.6*w)*mix(1.,.35,f);')); m.renderOrder = 13; this.group.add(m); this.group.visible = false;
  }
  update(g: number, mach: number, kt: number, alt: number, t: number) { const hum = Math.max(0, 1 - alt / 5200); this.a.value = Math.min(1, Math.max(0, (g - 4.6) / 3)) * Math.min(1, Math.max(0, (kt - 220) / 120)) * hum; this.c.value = Math.exp(-(((mach - 0.985) / 0.022) ** 2)) * hum; this.t.value = t; this.group.visible = this.a.value > 0.02 || this.c.value > 0.02; }
}
