import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Burner, Jet, type Finish } from '../jet';
import { buildCockpit } from '../cockpit';
import type { Screens } from '../screens';
import { RUNWAY, Terrain } from '../sim/terrain';
import { Clouds, installHaze, makeBase, makeSky, SKY_GLSL, SUN } from '../sim/world';
import { Sound } from '../sim/sound';
import { Place } from '../sim/place';
import { City } from '../sim/city';
import { Landmarks } from '../sim/landmarks';
import { lugar, marco, type LugarId } from '@/data/lugares';
import { DT, MANEUVERS, type Num, type Show } from './maneuvers';

export type Cam = 'director' | 'publico' | 'persecucion' | 'cabina' | 'ala' | 'cola' | 'cenital' | 'orbita';
export interface Tick { t: number; dur: number; kt: number; ft: number; g: number; playing: boolean; jet: number; cam: Cam }
const cl = THREE.MathUtils.clamp, D = Math.PI / 180, V3 = THREE.Vector3, Q4 = THREE.Quaternion; const G0 = RUNWAY.y; const Y = new V3(0, 1, 0);
const CREW = /^(Pilot|ExtSeat|ExtTub|CanopyFrameInner|LogoPilotRight|Canopy.*)$/;
interface One { n: Num; root: THREE.Group; crew: THREE.Group; burner: Burner; p: THREE.Vector3; q: THREE.Quaternion; ab: number }

/** Humo blanco: cada bocanada se calcula a partir del instante en que salió, así que se puede adelantar o retroceder. */
class Smoke {
  mesh: THREE.Mesh; private u = { t: { value: 0 }, k0: { value: 1 }, O: { value: new V3() }, map: { value: null as THREE.Texture | null }, wind: { value: new V3(1.6, 0.25, -0.9) } }; private quad = new THREE.PlaneGeometry(1, 1);
  constructor(private step: number, k = 1) { this.u.k0.value = k;
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.62)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); this.u.map.value = new THREE.CanvasTexture(c);
    this.mesh = new THREE.Mesh(new THREE.InstancedBufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `uniform float t,k0; uniform vec3 O,wind; attribute vec4 ip; attribute vec3 iv; varying vec2 v; varying float a,k,dd; varying vec3 vd; float h(float n){return fract(sin(n*78.233)*43758.5453);} void main(){ float age=t-ip.w; v=uv; a=0.; if(age<0.||age>18.){ gl_Position=vec4(2.,2.,2.,1.); return; } float s=h(ip.w*91.7+ip.x), s2=h(ip.w*37.1+ip.z); float R=k0*(.62+1.15*pow(age,.72)*(.85+.3*s)); vec3 c=ip.xyz-O+iv*(1.-exp(-age*3.))*.12+wind*age*(.6+.8*s2)+vec3(s-.5,s2-.5,h(ip.w*13.)-.5)*R*.55; vec4 mv=viewMatrix*vec4(c,1.); vec2 p=position.xy; k=p.y; float an=s*6.28; p=mat2(cos(an),sin(an),-sin(an),cos(an))*p; mv.xy+=p*R*2.; dd=length(mv.xyz); vd=c; a=.4*k0*smoothstep(0.,.07,age)*(1.-smoothstep(5.,18.,age))/(1.+age*.16); a*=smoothstep(R*1.2+3.,R*4.+18.,dd); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec2 v; varying float a,k,dd; varying vec3 vd; ${SKY_GLSL} void main(){ float m=texture2D(map,v).a*a; if(m<.006) discard; vec3 d=normalize(vd); vec3 c=mix(vec3(.66,.71,.79),vec3(1.12,1.06,.98),clamp(.62+k*.75,0.,1.)); c+=vec3(.4,.32,.2)*pow(max(dot(d,SUN),0.),6.); float f=1.-exp(-pow(dd*3.2e-5,1.15)); c=mix(c,skyCol(normalize(vec3(d.x,max(d.y,0.)+.015,d.z))),f); gl_FragColor=vec4(c,m);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 14;
  }
  set(s: Show, up = 0) {
    const P: number[] = [], W: number[] = []; const a = new V3(), v = new V3();
    for (const t of Object.values(s)) { let left = 0; for (let i = 0; i < t.length - 1; i++) { const A = t[i], B = t[i + 1]; v.subVectors(B.p, A.p); const L = v.length(); let d = left; while (d < L) { const f = d / L; a.set(5.6, 0, 0).applyQuaternion(A.q).add(A.p).addScaledVector(v, f); P.push(a.x, a.y + G0 + up, a.z, (i + f) * DT); W.push(v.x / DT, v.y / DT, v.z / DT); d += this.step; } left = d - L; } }
    const g = new THREE.InstancedBufferGeometry(); g.index = this.quad.index; g.setAttribute('position', this.quad.attributes.position); g.setAttribute('uv', this.quad.attributes.uv); g.setAttribute('ip', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('iv', new THREE.InstancedBufferAttribute(new Float32Array(W), 3)); g.instanceCount = P.length / 4; this.mesh.geometry.dispose(); this.mesh.geometry = g;
  }
  update(t: number, o: THREE.Vector3) { this.u.t.value = t; this.u.O.value.copy(o); }
}

export class Airshow {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); inner = new THREE.Scene(); camera = new THREE.PerspectiveCamera(50, 1, 1, 90000); private far0 = 0; private tone = 1; sound = new Sound();
  t = 0; dur = 1; rate = 1; playing = true; cam: Cam = 'director'; jet = 0; smoke = true; ribbon = false; id = ''; onTick?: (t: Tick) => void; onEnd?: () => void;
  site: LugarId = 'desierto'; private city?: City; private marks?: Landmarks; private geo = new THREE.Group(); private people = crowd(); private lift = 0; private busy = 0; private at = { x: 0, y: 0, z: 0, c: 1, s: 0 };
  private terrain: Terrain; private world = new THREE.Group(); private base = makeBase(); private sky = makeSky(); private clouds: Clouds; private puffs: Smoke; private ribbons = new THREE.Group(); private fleet: One[] = []; private show!: Show;
  private sun = new THREE.DirectionalLight(0xffe2bd, 3.3); private sunIn = new THREE.DirectionalLight(0xffe2bd, 3); private composer?: EffectComposer; private cockpit?: THREE.Group; private screens?: Screens; private raf = 0; private last = 0; private clock = 0; private hudT = 0; private slow = 0; private dpr: number; private w = 1; private h = 1; private ended = false; private disposed = false;
  private look = { yaw: 0, pitch: 0, zoom: 1 }; private shot: Cam = 'publico'; private eye = new V3(); private fov = 30;
  constructor(public canvas: HTMLCanvasElement, private high: boolean, private finish: Finish) {
    installHaze(); const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !high, powerPreference: 'high-performance' })); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; this.dpr = Math.min(devicePixelRatio, high ? 1.75 : 1.25);
    this.terrain = new Terrain(high); this.clouds = new Clouds(high ? 120 : 60); this.puffs = new Smoke(high ? 1.15 : 2.6, high ? 1 : 1.45); this.scene.fog = new THREE.FogExp2(0xffffff, 3.4e-5);
    this.geo.add(this.terrain.group); this.world.add(this.geo, this.base.group, this.people); this.scene.add(this.sky, this.world, this.ribbons, this.sun, this.sun.target, new THREE.HemisphereLight(0x9dbbe0, 0x6b5640, 0.6), this.clouds.mesh, this.puffs.mesh); this.inner.add(this.sunIn, this.sunIn.target, new THREE.HemisphereLight(0x9dbbe0, 0x4a4038, 0.4));
    this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.setScalar(high ? 2048 : 1024); Object.assign(s.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 200 }); s.bias = -0.0006; s.normalBias = 0.05; s.radius = 3;
    if (high) { this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })); const me = this; class World extends Pass { render(rr: THREE.WebGLRenderer, _w: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) { rr.setRenderTarget(read); me.passes(); } } const p = new World(); p.needsSwap = false; this.composer.addPass(p); this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.2, 0.6, 1.7)); this.composer.addPass(new OutputPass()); }
    addEventListener('resize', this.resize); document.addEventListener('visibilitychange', this.vis); this.resize();
  }
  async load(progress: (p: number) => void) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); const part = [0, 0, 0]; const tick = (i: number, p: number) => { part[i] = p; progress(part[0] * 0.55 + part[1] * 0.3 + part[2] * 0.15); };
    const env = new HDRLoader().loadAsync('/env/kloppenheim_06.hdr').then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(this.renderer); const e = pm.fromEquirectangular(t).texture; t.dispose(); pm.dispose(); this.scene.environment = this.inner.environment = e; this.scene.environmentIntensity = 0.6; this.inner.environmentIntensity = 0.6; tick(2, 1); });
    const jet = new Jet('/', 8, !this.high); await Promise.all([jet.load(loader, 'thunderbirds', this.finish).then(() => tick(1, 0.6)), env]); if (this.disposed) return;
    Object.assign(jet.target, { gear: 0, canopy: 0, burner: 0, explode: 0 }); jet.update(0, 0, true); jet.u.uSweep.value = -1e7; jet.burner.group.visible = false;
    const body = bake(jet, false), crew = bake(jet, true);
    for (const n of [1, 2, 3, 4, 5, 6] as Num[]) { const root = new THREE.Group(), c = new THREE.Group(); root.add(...body.map((m) => m.clone())); c.add(...crew.map((m) => m.clone())); root.add(c); const burner = new Burner(); burner.daylight = 1; burner.light.removeFromParent(); root.add(burner.group); root.visible = false; this.scene.add(root); this.fleet.push({ n, root, crew: c, burner, p: new V3(), q: new Q4(), ab: 0 }); }
    const c = await buildCockpit(loader, '/', 2.6); this.cockpit = c.group; this.screens = c.screens; this.inner.add(c.group); tick(1, 1);
    await this.setSite(this.site, (p) => tick(0, p)); if (this.disposed) return; this.frame(0); await this.renderer.compileAsync(this.scene, this.camera);
  }
  /** Traslada el espectáculo a otro lugar: el mapa se gira para que el público mire hacia lo que merece verse. */
  async setSite(id: LugarId, progress: (p: number) => void) {
    const me = ++this.busy, l = lugar(id), stale = () => this.disposed || me !== this.busy; const T = l ? new Place(this.high, l) : new Terrain(this.high); await T.build((p) => progress(p * (l ? 0.6 : 1))); RUNWAY.y = G0; if (stale()) { T.dispose(); return false; }
    let c: City | undefined, k: Landmarks | undefined; if (T instanceof Place && l) { if (l.pared.length > 1) { c = new City(l, T); await c.build(this.high ? 1e9 : 13000, (p) => progress(0.6 + p * 0.35)); if (stale()) { c.dispose(); T.dispose(); return false; } } k = new Landmarks(l, T); }
    this.geo.clear(); this.terrain.dispose(); this.city?.dispose(); this.marks?.dispose(); this.terrain = T; this.city = c; this.marks = k; this.site = id; this.geo.add(T.group, ...(c ? [c.group] : []), ...(k ? [k.group] : [])); this.base.group.visible = this.people.visible = !l; (this.scene.fog as THREE.FogExp2).density = l ? l.bruma : 3.4e-5;
    if (l && T instanceof Place) { const [la, lo, h] = l.show, m = marco(l), [x, z] = m(la, lo), [u, v] = m(la + Math.cos(h * D) * 0.001, lo + (Math.sin(h * D) * 0.001) / Math.cos(la * D)); const a = Math.atan2(u - x, z - v); this.at = { x, y: T.height(x, z), z, c: Math.cos(a), s: Math.sin(a) }; T.turn.value.set(this.at.c, this.at.s); this.geo.rotation.y = a; this.geo.position.set(-(x * this.at.c + z * this.at.s), G0 - this.at.y, -(z * this.at.c - x * this.at.s)); }
    else { this.at = { x: 0, y: 0, z: 0, c: 1, s: 0 }; this.geo.rotation.y = 0; this.geo.position.set(0, 0, 0); }
    this.clouds.lift = l ? Math.max(0, l.nubes - this.at.y + G0) : 0; const t = this.t; this.setManeuver(this.id || MANEUVERS[0].id); if (t && t < this.dur) this.seek(t); progress(1); return true;
  }
  /** Suelo o tejado más alto bajo un punto del espectáculo, en su propia escala de alturas. */
  private floor(x: number, z: number) { const a = this.at; if (this.site === 'desierto') return this.terrain.height(x, z); const u = a.x + x * a.c - z * a.s, v = a.z + x * a.s + z * a.c; return Math.max(this.terrain.height(u, v), this.city?.roof(u, v) ?? 0) + G0 - a.y; }
  setManeuver(id: string) {
    this.id = id; if (!this.fleet.length) return; this.show = MANEUVERS.find((m) => m.id === id)!.build(); this.t = 0; this.ended = false; this.dur = (Object.values(this.show)[0].length - 1) * DT; this.lift = 0; if (this.site !== 'desierto') { let up = 0; for (const t of Object.values(this.show)) for (let i = 0; i < t.length; i += 4) up = Math.max(up, this.floor(t[i].p.x, t[i].p.z) + 40 - G0 - t[i].p.y); this.lift = Math.min(up, 900); } this.puffs.set(this.show, this.lift); if (this.jet && !this.show[this.jet as Num]) this.jet = 0; this.eye.set(1e9, 0, 0);
    for (const m of this.ribbons.children as THREE.Mesh[]) m.geometry.dispose(); this.ribbons.clear(); for (const [n, t] of Object.entries(this.show)) { const m = ribbon(t); m.userData.n = +n; this.ribbons.add(m); }
  }
  get ships() { return this.show ? Object.keys(this.show).map(Number) : []; }
  setCam(c: Cam) { this.cam = c; this.look = { yaw: 0, pitch: 0, zoom: 1 }; this.eye.set(1e9, 0, 0); if (c === 'orbita') { this.look.yaw = 35; this.look.pitch = 14; } }
  setJet(n: number) { this.jet = n; this.eye.set(1e9, 0, 0); }
  seek(t: number) { this.t = cl(t, 0, this.dur); this.ended = false; this.eye.set(1e9, 0, 0); }
  toggle(p = !this.playing) { this.playing = p; if (p && this.t >= this.dur - 0.05) this.seek(0); }
  drag(dx: number, dy: number) { if (this.cam === 'director') return; const k = this.cam === 'publico' ? 0.05 * this.camera.fov / 20 : 0.22; this.look.yaw -= dx * k; this.look.pitch = cl(this.look.pitch + dy * k, -85, 85); }
  zoom(f: number) { this.look.zoom = cl(this.look.zoom * f, 0.25, 5); }
  start() { this.last = performance.now(); if (!this.raf) this.raf = requestAnimationFrame(this.tick); }
  private vis = () => { if (document.hidden) { cancelAnimationFrame(this.raf); this.raf = 0; this.sound.update(0, 0, true, true); } else if (this.show) this.start(); };
  resize = () => { this.w = innerWidth; this.h = innerHeight; this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(this.w, this.h, false); this.composer?.setPixelRatio(this.dpr); this.composer?.setSize(this.w, this.h); };
  private tick = (now: number) => { this.raf = requestAnimationFrame(this.tick); let dt = (now - this.last) / 1000; this.last = now; if (dt < 0.2) { this.slow = this.slow * 0.97 + (dt > 0.024 ? 0.03 : 0); if (this.slow > 0.6 && this.dpr > 0.9) { this.dpr = Math.max(0.9, this.dpr - 0.2); this.slow = 0; this.resize(); } } dt = Math.min(dt, 0.05); this.frame(dt); this.draw(); };
  private pose(n: Num, t: number, p: THREE.Vector3, q: THREE.Quaternion) { const k = this.show[n]!; const x = cl(t / DT, 0, k.length - 1.001), i = Math.floor(x), f = x - i; p.lerpVectors(k[i].p, k[i + 1].p, f); p.y += G0 + this.lift; q.slerpQuaternions(k[i].q, k[i + 1].q, f); return k[i].ab; }
  private motion(n: Num) { const k = this.show[n]!, i = cl(Math.round(this.t / DT), 2, k.length - 3); const v = k[i + 2].p.clone().sub(k[i - 2].p).divideScalar(4 * DT); const a = k[i + 2].p.clone().add(k[i - 2].p).addScaledVector(k[i].p, -2).divideScalar(4 * DT * DT); a.y += 9.81; return { kt: v.length() * 1.94384, g: a.dot(Y.clone().applyQuaternion(k[i].q)) / 9.81, v }; }

  frame(dt: number) {
    this.clock += dt; if (this.playing && !this.ended) { this.t += dt * this.rate; if (this.t >= this.dur) { this.t = this.dur; this.ended = true; this.onEnd?.(); } }
    const on = this.fleet.filter((j) => { const v = !!this.show[j.n]; j.root.visible = v; return v; }); for (const j of on) { const ab = this.pose(j.n, this.t, j.p, j.q); j.ab += ((ab ? 1 : 0) - j.ab) * (1 - Math.exp(-dt * 5)); j.burner.group.visible = j.ab > 0.03; j.burner.update(j.ab, this.clock, 0); }
    const main = on.find((j) => j.n === this.jet) ?? on[0]; this.place(on, main, dt); const O = this.camera.userData.o as THREE.Vector3; const inside = this.shot === 'cabina';
    for (const j of on) { j.root.position.copy(j.p).sub(O); j.root.quaternion.copy(j.q); j.crew.visible = !(inside && j === main); }
    this.world.position.copy(O).negate(); this.ribbons.position.set(-O.x, G0 + this.lift - O.y, -O.z); this.ribbons.visible = this.ribbon; for (const m of this.ribbons.children as THREE.Mesh[]) (m.material as THREE.ShaderMaterial).uniforms.t.value = this.t;
    if (this.site === 'desierto') this.terrain.update(O); else { const a = this.at, L = new V3(a.x + O.x * a.c - O.z * a.s, O.y - G0 + a.y, a.z + O.x * a.s + O.z * a.c); this.terrain.update(L); (this.terrain as Place).time.value = this.clock; this.marks?.update(this.clock, L); } this.clouds.update(O); this.base.papi(O); this.puffs.mesh.visible = this.smoke; this.puffs.update(this.t, O);
    const c = main.p.clone(); let n = 1; for (const j of on) if (j !== main && j.p.distanceTo(main.p) < 45) { c.add(j.p); n++; } c.divideScalar(n).sub(O); const texel = 60 / 2048; c.set(Math.round(c.x / texel) * texel, Math.round(c.y / texel) * texel, Math.round(c.z / texel) * texel); this.sun.target.position.copy(c); this.sun.position.copy(c).addScaledVector(SUN, 90);
    const m = this.motion(main.n); if (inside && this.cockpit) { this.cockpit.position.copy(main.root.position); this.cockpit.quaternion.copy(main.q); const e = new V3(-4.4, 0.6, 0).applyQuaternion(main.q).add(main.root.position); this.sunIn.target.position.copy(e); this.sunIn.position.copy(e).addScaledVector(SUN, 4); const f = new V3(-1, 0, 0).applyQuaternion(main.q), u = new V3(0, 1, 0).applyQuaternion(main.q), r = new V3().crossVectors(f, Y).normalize(); const ft = (main.p.y - G0) * 3.28084; this.screens?.update(this.clock, { hdg: ((Math.atan2(f.z, f.x) / D) + 360) % 360, pitch: Math.asin(cl(f.y, -1, 1)) / D, roll: Math.atan2(u.dot(r), u.dot(r.clone().cross(f))) / D, kt: m.kt, alt: ft, g: m.g, mach: m.kt / 645, aoa: 0, beta: 0, route: [], next: 0, range: 15, mode: 'NAV', lines: [`TBIRD ${main.n}`, `RALT ${Math.round(ft)}`, 'SMOKE ON'] }); }
    const far = main.p.distanceTo(O); // Doppler: velocidad con que se acercan avión y cámara; un corte de plano no cuenta
    const vr = dt > 0 && this.far0 ? (far - this.far0) / dt : 0; this.far0 = far; if (Math.abs(vr) < 420) this.tone += (cl(340 / (340 + cl(vr, -200, 420)), 0.6, 1.5) - this.tone) * (1 - Math.exp(-dt * 8));
    // se oyen todos los aviones en escena, no solo el que sigue la cámara: así suenan los cruces y la formación
    let e = 0, ab = 0; for (const j of on) { const n = 1 / (1 + j.p.distanceTo(O) / 520); e += n * n; ab = Math.max(ab, j.ab * n); }
    this.sound.update(0.76 + 0.24 * (inside ? main.ab : Math.min(1, ab * 1.6)), m.kt, inside, !this.playing || this.ended, inside ? 1 : Math.min(1.2, Math.sqrt(e) * 1.25), inside ? 1 : this.tone);
    if ((this.hudT -= dt) <= 0) { this.hudT = 0.1; this.onTick?.({ t: this.t, dur: this.dur, kt: m.kt, ft: (main.p.y - G0) * 3.28084, g: m.g, playing: this.playing && !this.ended, jet: main.n, cam: this.shot }); }
  }
  /** Coloca la cámara en coordenadas del mundo y deja el origen flotante sobre ella. */
  private place(on: One[], main: One, dt: number) {
    const c = this.camera, L = this.look, asp = this.w / this.h, tall = asp < 1 ? 1.5 : 1; let s = this.cam, z = L.zoom; const solo = on.length === 1;
    if (s === 'director') { const seq: Cam[] = solo ? ['publico', 'persecucion', 'orbita', 'ala', 'cabina'] : ['publico', 'cola', 'orbita', 'ala', 'persecucion', 'cabina']; const n = Math.max(3, Math.round(this.dur / 7)); let i = Math.min(n - 1, Math.floor((this.t / this.dur) * n)); if (i === n - 1) i = 0; s = seq[i % seq.length]; z = 1; }
    const cut = s !== this.shot || this.eye.x > 1e8; this.shot = s; const all = !this.jet; const f = new V3(); let R = 9;
    if (all) { const near = s === 'publico' || s === 'cenital' ? on : on.filter((j) => j.p.distanceTo(main.p) < 90); near.forEach((j) => f.add(j.p)); f.divideScalar(near.length); R = Math.max(...near.map((j) => j.p.distanceTo(f))) + 9; } else f.copy(main.p);
    const P = new V3(), T = new V3(), up = new V3(0, 1, 0); let fov = 50; const loc = (x: number, y: number, zz: number, q = main.q) => new V3(x, y, zz).applyQuaternion(q).add(main.p); let free: THREE.Quaternion | null = null; const auto = this.cam === 'director';
    if (s === 'publico') { P.set(0, Math.max(G0, this.floor(0, 440)) + 2.6, 440); const d = f.distanceTo(P); fov = cl((2 * Math.atan((R * 1.5 * tall) / d)) / D, 3.2, 68) / z; const dir = f.clone().sub(P).normalize(); const side = new V3().crossVectors(dir, Y).normalize(); dir.applyAxisAngle(Y, L.yaw * D).applyAxisAngle(side, -L.pitch * D); T.copy(P).addScaledVector(dir, 100); }
    else if (s === 'cabina') { fov = (asp < 1 ? 74 : 54) / Math.min(z, 2); const q = new Q4().setFromEuler(new THREE.Euler((-L.pitch - 4.5) * D, Math.PI / 2 + L.yaw * D, 0, 'YXZ')); P.copy(loc(-4.03, 0.835, 0)); free = main.q.clone().multiply(q); }
    else if (s === 'cenital') { const h = cl(R * 2.7 * tall, 70, 7000) / z; P.copy(f).add(new V3(0, h * Math.cos(L.pitch * D * 0.6), h * Math.sin(Math.abs(L.pitch) * D * 0.6) + 0.01)); up.set(Math.sin(L.yaw * D), 0, -Math.cos(L.yaw * D)); T.copy(f); fov = 42; }
    else if (s === 'orbita') { const y = (auto ? 30 + this.t * 7 : L.yaw) * D, p = (auto ? 8 + 10 * Math.sin(this.t * 0.2) : L.pitch) * D, d = (R + 18) * 1.55 * tall / z; const v = this.motion(main.n).v.setY(0).normalize(); if (v.lengthSq() < 0.5) v.set(1, 0, 0); const h = Math.atan2(v.z, v.x) * 0; P.set(Math.cos(y + h) * Math.cos(p), Math.sin(p), Math.sin(y + h) * Math.cos(p)).multiplyScalar(d).add(f); T.copy(f); fov = 44; }
    else { const q = new Q4(), a = new V3(); this.pose(main.n, Math.max(0, this.t - (s === 'persecucion' ? 0.32 : 0.05)), a, q); const turn = new Q4().setFromEuler(new THREE.Euler(0, L.yaw * D, -L.pitch * D, 'YZX')); up.set(0, 1, 0).applyQuaternion(q);
      if (s === 'persecucion') { const back = (all && !solo ? R * 1.15 + 26 : 25) * tall / z; P.copy(new V3(back, back * 0.24, 0).applyQuaternion(turn).applyQuaternion(q)).add(main.p); T.copy(new V3(-40, 2, 0).applyQuaternion(turn).applyQuaternion(q)).add(main.p); fov = 48; }
      else { const mate = on.filter((j) => j !== main && j.p.distanceTo(main.p) < 60).map((j) => j.p.clone().sub(main.p).applyQuaternion(main.q.clone().invert())); const mz = mate.reduce((x, m) => x + m.z, 0); const sd = mz > 0.5 ? -1 : 1; const from = s === 'ala' ? new V3(-7.5 / Math.min(z, 1.4), 1.5, 9.5 * sd * tall / z) : new V3(6.4 / Math.min(z, 1.2), 4.5, 0); const dir = s === 'ala' ? new V3(0.52, -0.02, -0.85 * sd) : new V3(-1, -0.16, 0); P.copy(from).applyQuaternion(q).add(main.p); T.copy(dir.applyQuaternion(turn).applyQuaternion(q)).multiplyScalar(50).add(P); fov = s === 'ala' ? 62 : 66; } }
    const g = this.floor(P.x, P.z) + 1.4; if (P.y < g && !free) P.y = g;
    if (s === 'publico' && !cut) this.fov += (fov - this.fov) * (1 - Math.exp(-dt * 3)); else this.fov = fov; this.eye.copy(P); c.userData.o = P; c.position.set(0, 0, 0); if (free) c.quaternion.copy(free); else { c.up.copy(up); c.lookAt(T.sub(P)); }
    c.fov = this.fov; c.near = s === 'publico' || s === 'cenital' ? 4 : 0.8; c.far = 90000; c.aspect = asp; c.updateProjectionMatrix(); c.updateMatrixWorld(); this.sky.position.set(0, 0, 0);
  }
  private passes() { const r = this.renderer, c = this.camera; r.clear(); r.render(this.scene, c); if (this.shot === 'cabina') { r.clearDepth(); const n = c.near, f = c.far; c.near = 0.03; c.far = 12; c.updateProjectionMatrix(); r.render(this.inner, c); c.near = n; c.far = f; c.updateProjectionMatrix(); } }
  draw() { if (this.composer) this.composer.render(); else { this.renderer.setRenderTarget(null); this.passes(); } }
  dispose() { this.disposed = true; cancelAnimationFrame(this.raf); removeEventListener('resize', this.resize); document.removeEventListener('visibilitychange', this.vis); this.sound.dispose(); this.renderer.dispose(); }
}

/** Funde el avión en una malla por material: seis aviones cuestan menos que uno animado. */
function bake(jet: Jet, crew: boolean) {
  jet.root.updateMatrixWorld(true); const by = new Map<THREE.Material, { g: THREE.BufferGeometry[]; m: THREE.Mesh }>(); const v = new V3();
  const walk = (o: THREE.Object3D, inCrew: boolean) => { if (!o.visible) return; const c = inCrew || CREW.test((o.userData.name as string) || o.name); const m = o as THREE.Mesh;
    if (m.isMesh && c === crew && m.geometry.attributes.normal) { const s = m.geometry, n = s.attributes.position.count, p = new Float32Array(n * 3), k = new Float32Array(n * 3), u = new Float32Array(n * 2), nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld); for (let i = 0; i < n; i++) { v.fromBufferAttribute(s.attributes.position, i).applyMatrix4(m.matrixWorld).toArray(p, i * 3); v.fromBufferAttribute(s.attributes.normal, i).applyMatrix3(nm).normalize().toArray(k, i * 3); if (s.attributes.uv) { u[i * 2] = s.attributes.uv.getX(i); u[i * 2 + 1] = s.attributes.uv.getY(i); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aJet', new THREE.BufferAttribute(p.slice(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(k, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); const ix = s.index ? Array.from({ length: s.index.count }, (_, i) => s.index!.getX(i)) : Array.from({ length: n }, (_, i) => i); if (m.matrixWorld.determinant() < 0) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); const mat = m.material as THREE.Material; const e = by.get(mat); if (e) e.g.push(g); else by.set(mat, { g: [g], m }); }
    o.children.forEach((x) => walk(x, c)); };
  walk(jet.root, false); return [...by].map(([mat, e]) => { const m = new THREE.Mesh(mergeGeometries(e.g)!, mat); m.castShadow = e.m.castShadow; m.receiveShadow = e.m.receiveShadow; m.renderOrder = e.m.renderOrder; return m; });
}
/** Cinta con la figura completa, como en los diagramas del equipo: lo volado queda más claro. */
function ribbon(t: Show[Num] & object) {
  const P: number[] = [], T: number[] = [], ix: number[] = []; const v = new V3(); let n = 0; for (let i = 0; i < t.length; i += 2) { for (const s of [-1, 1]) { v.set(0, 0, s * 2.6).applyQuaternion(t[i].q).add(t[i].p); P.push(v.x, v.y, v.z); T.push(i * DT); } if (n) ix.push(n - 2, n - 1, n, n - 1, n + 1, n); n += 2; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('at', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: 'attribute float at; varying float a; void main(){ a=at; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float t; varying float a; void main(){ float d=step(a,t); gl_FragColor=vec4(gl_FrontFacing?vec3(.93,.96,1.):vec3(.16,.27,.5), mix(.5,.2,d)); }' })); m.frustumCulled = false; m.renderOrder = 12; return m;
}
/** Público, vallas y carpas en la línea de espectadores. */
function crowd() {
  const g = new THREE.Group(); g.position.y = G0; let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const m = new THREE.Matrix4(), q = new Q4(), col = new THREE.Color(); const N = 2600; const person = mergeGeometries([new THREE.CapsuleGeometry(0.2, 0.95, 2, 6).translate(0, 0.68, 0), new THREE.SphereGeometry(0.13, 6, 5).translate(0, 1.6, 0)])!; const people = new THREE.InstancedMesh(person, new THREE.MeshStandardMaterial({ roughness: 0.95 }), N);
  for (let i = 0; i < N; i++) { const k = 0.9 + r() * 0.2; m.compose(new V3((r() - 0.5) * 760, 0, 459 + Math.pow(r(), 1.7) * 46), q.setFromAxisAngle(Y, r() * 6), new V3(k, k, k)); people.setMatrixAt(i, m); people.setColorAt(i, col.setHSL(r(), r() * 0.5, 0.18 + r() * 0.5)); } people.receiveShadow = false; g.add(people);
  const white = new THREE.MeshStandardMaterial({ color: 0xe9ecee, roughness: 0.7, side: THREE.DoubleSide }); for (let i = 0; i < 12; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(7.4, 3.2, 4, 1, true), white); t.rotation.y = Math.PI / 4; t.position.set(-370 + i * 67, 4.6, 524); g.add(t); for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3, 6), white); p.position.set(t.position.x + a, 1.5, 524 + b); g.add(p); } }
  const fence = new THREE.Mesh(new THREE.PlaneGeometry(800, 1.05), new THREE.MeshStandardMaterial({ color: 0x23324f, roughness: 0.8, side: THREE.DoubleSide })); fence.position.set(0, 0.53, 456); g.add(fence); return g;
}
