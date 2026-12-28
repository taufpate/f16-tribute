import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Jet, type Finish } from '../jet';
import { buildCockpit } from '../cockpit';
import type { Screens } from '../screens';
import { DATA, Flight6, type Input } from './flight';
import { CANYON, RUNWAY, Terrain } from './terrain';
import { Place } from './place';
import { Stores, Vapour } from './stores';
import type { LoadId, StoreId, StoreKind } from '@/data/cargas';
import { City } from './city';
import { Landmarks } from './landmarks';
import { lugar, marco, type LugarId } from '@/data/lugares';
import { Clouds, installHaze, makeBase, makeSky, SUN, Trail } from './world';
import { Sound } from './sound';

export type Mission = 'despegue' | 'libre' | 'aterrizaje' | 'canon';
export type View = 'fuera' | 'cabina' | 'orbita' | 'paso';
export interface Hud { kt: number; alt: number; agl: number; g: number; mach: number; hdg: number; aoa: number; vs: number; power: number; fuel: number; gear: number; brake: boolean; gcas: boolean; ground: boolean; gate: number; gates: number; time: number; view: View; warn: string; vertical: number }
export type SimEvent = { type: 'crash'; text: string } | { type: 'landed'; vs: number; center: number } | { type: 'gate'; n: number } | { type: 'finish'; time: number } | { type: 'air' };
const onRunway = (x: number, z: number) => Math.abs(x) < 1520 && (Math.abs(z) < 27 || Math.abs(z + 190) < 14) || (Math.abs(x - 150) < 450 && z < -200 && z > -395);
const damp = THREE.MathUtils.damp, cl = THREE.MathUtils.clamp;

export class Sim {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); inner = new THREE.Scene(); camera = new THREE.PerspectiveCamera(58, 1, 2, 90000); jet: Jet; terrain: Terrain; f: Flight6; sound = new Sound();
  input: Input = { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: false, gear: true }; /** mandos ya normalizados que llegan de teclado, ratón, táctil o mando */ stick = { x: 0, y: 0, yaw: 0, direct: false };
  view: View = 'fuera'; paused = true; onHud: ((h: Hud) => void) | null = null; onEvent: ((e: SimEvent) => void) | null = null; hudCanvas: HTMLCanvasElement | null = null; mission: Mission = 'despegue';
  private world = new THREE.Group(); private base = makeBase(); private sky = makeSky(); private clouds: Clouds; private sun = new THREE.DirectionalLight(0xffe2bd, 3.3); private sunIn = new THREE.DirectionalLight(0xffe2bd, 3); private hemi = new THREE.HemisphereLight(0x9dbbe0, 0x6b5640, 0.55); private trails = [new Trail(), new Trail()]; private gates: { m: THREE.Mesh; p: THREE.Vector3; d: THREE.Vector3 }[] = []; private gate = 0; private clock = 0; private timing = false;
  private composer?: EffectComposer; private cockpit?: THREE.Group; private screens?: Screens; private raf = 0; private last = 0; private t = 0; private w = 1; private h = 1; private dpr = 1; private slow = 0; private hudT = 0; private camQ = new THREE.Quaternion(); private camP = new THREE.Vector3(); private shake = 0; private fly = new THREE.Vector3(); private look = { yaw: 0, pitch: 0, held: false }; private dead = 0; private warnT = 0; private disposed = false;
  constructor(public canvas: HTMLCanvasElement, private high: boolean, private livery: [string, Finish]) {
    installHaze(); this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !high, powerPreference: 'high-performance' }); const r = this.renderer; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; r.info.autoReset = true; this.dpr = Math.min(devicePixelRatio, high ? 1.75 : 1.25);
    this.jet = new Jet('/', 8, !high); this.terrain = new Terrain(high); this.f = new Flight6((x, z) => this.terrain.height(x, z), onRunway); this.clouds = new Clouds(high ? 120 : 60); this.stores = new Stores(this.jet.root, this.world, (x, z) => Math.max(this.terrain.height(x, z), this.city?.roof(x, z) ?? 0));
    this.scene.fog = new THREE.FogExp2(0xffffff, 3.4e-5); this.world.add(this.base.group); this.scene.add(this.sky, this.world, this.jet.root, this.sun, this.sun.target, this.hemi, this.clouds.mesh, ...this.trails.map((t) => t.mesh)); this.inner.add(this.sunIn, this.sunIn.target, new THREE.HemisphereLight(0x9dbbe0, 0x4a4038, 0.4));
    this.sun.position.copy(SUN).multiplyScalar(60); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.setScalar(high ? 2048 : 1024); Object.assign(s.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 160 }); s.bias = -0.0005; s.normalBias = 0.03; s.radius = 3;
    if (high) { this.sunIn.castShadow = true; this.sunIn.shadow.mapSize.setScalar(1024); Object.assign(this.sunIn.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 0.1, far: 8 }); this.sunIn.shadow.bias = -0.002; }
    if (high) { this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })); const me = this; class World extends Pass { render(rr: THREE.WebGLRenderer, _w: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) { rr.setRenderTarget(read); me.passes(); } } const p = new World(); p.needsSwap = false; this.composer.addPass(p); this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.6, 1.6)); this.composer.addPass(new OutputPass()); }
    this.makeGates(); window.addEventListener('resize', this.resize); document.addEventListener('visibilitychange', this.vis); this.resize();
  }
  stores!: Stores; private vapour = new Vapour(); loadId: LoadId = 'limpio'; /** cámara que sigue a lo último que se soltó */ chase = 0; private chaseP = new THREE.Vector3();
  setLoad(id: LoadId) { this.loadId = id; this.stores.fit(id); this.f.fuel = DATA.fuel + this.stores.external; this.tellStores(); }
  onStores: ((s: { misil: number; bomba: number; tanque: number; next: Partial<Record<StoreKind, StoreId>> }) => void) | null = null;
  private tellStores() { const s = this.stores; this.onStores?.({ misil: s.count('misil'), bomba: s.count('bomba'), tanque: s.count('tanque'), next: { misil: s.next('misil'), bomba: s.next('bomba'), tanque: s.next('tanque') } }); }
  /** Suelta la siguiente pieza de ese tipo. Devuelve cuál fue, 'suelo' si está en tierra o null si no queda. */
  release(k: StoreKind): StoreId | 'suelo' | null { const f = this.f; if (f.crashed || this.paused) return null; if (f.ground || f.gear > 0.5) return 'suelo'; const id = this.stores.release(k, f.pos, f.vel, f.q); if (id) { f.fuel = Math.min(f.fuel, DATA.fuel + this.stores.external); this.sound.release(k); this.tellStores(); this.chaseP.set(1e9, 0, 0); } return id; }
  place: LugarId = 'desierto'; city?: City; marks?: Landmarks; private busy = 0;
  /** Cambia de escenario: suelta el anterior, baja el nuevo y deja el avión en su pista. */
  async setPlace(id: LugarId, progress: (p: number) => void) {
    const me = ++this.busy, l = lugar(id); this.paused = true; this.world.remove(this.terrain.group, ...(this.city ? [this.city.group] : []), ...(this.marks ? [this.marks.group] : [])); this.terrain.dispose(); this.city?.dispose(); this.marks?.dispose(); this.city = this.marks = undefined;
    const T = l ? new Place(this.high, l) : new Terrain(this.high); await T.build((p) => progress(p * (l ? 0.6 : 1))); if (this.disposed || me !== this.busy) { T.dispose(); return false; }
    this.terrain = T; this.place = id; this.world.add(T.group); this.f.north = l ? l.pista[2] : 30; this.base.group.position.y = RUNWAY.y; this.base.numbers(l ? l.rotulo : '03'); this.clouds.lift = l ? l.nubes : 0; (this.scene.fog as THREE.FogExp2).density = l ? l.bruma : 3.4e-5;
    if (T instanceof Place && l) { if (l.pared.length > 1) { const c = new City(l, T); await c.build(this.high ? 1e9 : 13000, (p) => progress(0.6 + p * 0.3)); if (this.disposed || me !== this.busy) { c.dispose(); return false; } this.city = c; this.world.add(c.group); } this.marks = new Landmarks(l, T); this.world.add(this.marks.group); }
    else this.gates.forEach((g) => { g.p.y = Math.max(T.height(g.p.x, g.p.z), 0) + 105; g.m.position.copy(g.p); });
    this.start('despegue'); await this.renderer.compileAsync(this.scene, this.camera); progress(1); return true;
  }
  async load(progress: (p: number) => void, place: LugarId = 'desierto') {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); const part = [0, 0, 0]; const tick = (i: number, p: number) => { part[i] = p; progress(part[0] * 0.6 + part[1] * 0.25 + part[2] * 0.15); };
    const env = new HDRLoader().loadAsync('/env/kloppenheim_06.hdr').then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(this.renderer); const e = pm.fromEquirectangular(t).texture; t.dispose(); pm.dispose(); this.scene.environment = this.inner.environment = e; this.scene.environmentIntensity = 0.55; this.inner.environmentIntensity = 0.6; tick(2, 1); });
    await Promise.all([this.jet.load(loader, ...this.livery).then(() => { this.jet.burner.daylight = 1; tick(1, 0.5); }), env]); this.jet.root.add(this.vapour.group); await this.stores.init(loader); const c = await buildCockpit(loader, '/', 2.6); this.cockpit = c.group; this.screens = c.screens; c.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = !/HUD|SCREEN|GLASS/.test(o.name); }); this.inner.add(c.group); tick(1, 1);
    await this.setPlace(place, (p) => tick(0, p));
  }
  setLivery(id: string, fin: Finish) { void this.jet.setLivery(id, fin, true); }
  private makeGates() { const n = 13; const geo = new THREE.TorusGeometry(62, 1.5, 10, 72); for (let i = 0; i < n; i++) { const t = 0.045 + (i / (n - 1)) * 0.92; const p = CANYON.getPointAt(t), d = CANYON.getTangentAt(t); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x5dff9b, fog: false, transparent: true, opacity: 0.85 })); m.lookAt(d); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); this.gates.push({ m, p, d }); this.world.add(m); } }
  start(m: Mission) {
    this.mission = m; const canon = m === 'canon'; this.gates.forEach((g) => { g.m.visible = canon; }); this.gate = 0; this.clock = 0; this.timing = false; this.dead = 0;
    if (m === 'despegue') { this.f.reset({ pos: [1440, RUNWAY.y + 1.81, 0], hdg: 0, speed: 0, gear: true, power: 0, ground: true }); this.input.throttle = 0; }
    const L = lugar(this.place); if (m === 'libre' && L) { const [la, lo, y, h, v] = L.vista, [x, z] = marco(L)(la, lo); this.f.reset({ pos: [x, Math.max(y, this.terrain.height(x, z) + 150), z], hdg: h - L.pista[2], speed: v, gear: false, power: 0.58 }); this.input.throttle = 0.58; }
    else if (m === 'libre') { this.f.reset({ pos: [-3000, 1900, 4000], hdg: 20, speed: 225, gear: false, power: 0.62 }); this.input.throttle = 0.62; }
    if (m === 'aterrizaje') { this.f.reset({ pos: [1200 + 7200, RUNWAY.y + 378, 0], hdg: 0, speed: 86, gear: true, power: 0.42 }); this.input.throttle = 0.42; const g = -3 * Math.PI / 180; this.f.vel.y = 86 * Math.sin(g); }
    if (canon) { const g = this.gates[0]; const p = g.p.clone().addScaledVector(g.d, -3200); const y = Math.max(this.terrain.height(p.x, p.z) + 260, g.p.y + 150); this.f.reset({ pos: [p.x, y, p.z], hdg: Math.atan2(-g.d.z, -g.d.x) * 57.2958, speed: 205, gear: false, power: 0.62 }); this.input.throttle = 0.62; }
    this.chase = 0; this.stores.fit(this.loadId); this.f.fuel = DATA.fuel + this.stores.external; this.tellStores(); this.input.gear = this.f.gear > 0.5; this.input.brake = false; this.jet.state.gear = this.jet.target.gear = this.f.gear; this.trails.forEach((t) => t.clear()); this.camQ.copy(this.f.q); this.fly.set(1e9, 0, 0); this.look.yaw = this.look.pitch = 0; this.stick.x = this.stick.y = this.stick.yaw = 0; this.stick.direct = false; Object.assign(this.input, { pitch: 0, roll: 0, yaw: 0 }); this.frame(0); this.onGate();
  }
  private onGate() { this.gates.forEach((g, i) => { const m = g.m.material as THREE.MeshBasicMaterial; const k = i - this.gate; m.color.setHex(k === 0 ? 0xffffff : 0x5dff9b); m.opacity = k < 0 ? 0 : k === 0 ? 1 : 0.4; g.m.visible = this.mission === 'canon' && k >= 0; }); }
  cycle() { const v: View[] = ['fuera', 'cabina', 'orbita', 'paso']; this.setView(v[(v.indexOf(this.view) + 1) % 4]); }
  setView(v: View) { this.view = v; this.look.yaw = v === 'orbita' ? 140 : 0; this.look.pitch = v === 'orbita' ? 12 : 0; this.fly.set(1e9, 0, 0); this.jet.show(/^(Pilot|ExtSeat|ExtTub|CanopyFrameInner|LogoPilotRight|Canopy.*)$/, v !== 'cabina'); }
  toggleChase() { if (this.chase) { this.chase = 0; return true; } if (!this.stores.last) return false; this.chase = 1; this.chaseP.set(1e9, 0, 0); return true; }
  drag(dx: number, dy: number, held: boolean) { this.look.held = held; const k = 0.22; this.look.yaw -= dx * k; this.look.pitch = cl(this.look.pitch + dy * k * (this.view === 'cabina' ? 1 : 1), -70, 80); }
  run() { this.paused = false; this.last = performance.now(); if (!this.raf) this.raf = requestAnimationFrame(this.tick); }
  pause(p: boolean) { this.paused = p; if (!p) this.run(); this.sound.update(this.f.power, this.f.kt, this.view === 'cabina', p); }
  private vis = () => { if (document.hidden) { cancelAnimationFrame(this.raf); this.raf = 0; this.sound.update(0, 0, true, true); } else { this.last = performance.now(); if (!this.raf) this.raf = requestAnimationFrame(this.tick); } };
  resize = () => { this.w = innerWidth; this.h = innerHeight; const r = this.renderer; r.setPixelRatio(this.dpr); r.setSize(this.w, this.h, false); this.composer?.setPixelRatio(this.dpr); this.composer?.setSize(this.w, this.h); if (this.hudCanvas) { const d = Math.min(devicePixelRatio, 2); this.hudCanvas.width = this.w * d; this.hudCanvas.height = this.h * d; } };
  private tick = (now: number) => { this.raf = requestAnimationFrame(this.tick); let dt = (now - this.last) / 1000; this.last = now; if (dt < 0.2) { this.slow = this.slow * 0.97 + (dt > 0.024 ? 0.03 : 0); if (this.slow > 0.6 && this.dpr > 0.9) { this.dpr = Math.max(0.9, this.dpr - 0.2); this.slow = 0; this.resize(); } } dt = Math.min(dt, 0.05); this.frame(this.paused ? 0 : dt); this.draw(); };
  /** Un paso completo: física, misión, animación y cámara. */
  frame(dt: number) {
    const f = this.f, i = this.input; this.t += dt; const soft = this.stick.direct ? 14 : 3.2; i.pitch = damp(i.pitch, this.stick.y, soft, dt); i.roll = damp(i.roll, this.stick.x, soft * 1.3, dt); i.yaw = damp(i.yaw, this.stick.yaw, 4, dt); if (i.gear && f.kt > 330 && !f.ground) i.gear = false;
    if (dt && !f.crashed) { f.update(dt, i); this.rules(dt); } else if (f.crashed) this.dead += dt;
    const j = this.jet, T = j.target; T.gear = i.gear ? 1 : 0; j.state.gear = f.gear; T.brake = f.brake * (f.gear > 0.5 ? 0.72 : 1); T.roll = i.roll; T.pitch = cl(i.pitch * 0.7 + f.alpha * 0.4, -1, 1); T.yaw = i.yaw; T.flaps = cl((230 - f.kt) / 90, 0, 1); T.burner = Math.max(0, (f.power - 0.8) / 0.2); T.nozzle = f.power < 0.12 ? 0.9 : f.power > 0.8 ? 0.35 + (f.power - 0.8) * 3.2 : 0.12;
    j.root.quaternion.copy(f.q); j.root.position.set(0, 0, 0); j.root.visible = !f.crashed; j.update(dt, this.t); this.world.position.copy(f.pos).negate(); this.terrain.update(f.pos); this.cam(dt); const cw = this.camera.position.clone().add(f.pos); this.clouds.update(f.pos); if (this.terrain instanceof Place) this.terrain.time.value = this.t; this.marks?.update(this.t, cw); this.base.papi(cw); this.stores.update(dt); this.vapour.update(f.g, f.mach, f.kt, f.pos.y, this.t);
    const vap = cl((f.g - 3.6) / 3, 0, 1) * cl((f.kt - 180) / 120, 0, 1); if (dt) this.trails.forEach((t, k) => { const tip = new THREE.Vector3(1.6, 0.05, k ? -4.8 : 4.8).applyQuaternion(f.q).add(f.pos); t.update(tip, f.pos, vap, cw); });
    this.sun.target.position.set(0, 0, 0); if (f.agl < 90) { const c = f.agl / Math.max(SUN.y, 0.2); this.sun.shadow.camera.far = 80 + c * 1.6 + 30; this.sun.shadow.camera.updateProjectionMatrix(); }
    if (this.cockpit && this.view === 'cabina') { this.cockpit.quaternion.copy(f.q); const e = new THREE.Vector3(-4.4, 0.6, 0).applyQuaternion(f.q); this.sunIn.target.position.copy(e); this.sunIn.position.copy(e).addScaledVector(SUN, 4); this.panels(); }
    this.sound.update(f.crashed ? 0 : f.power, f.kt, this.view === 'cabina', this.paused); this.hud2d(); if ((this.hudT -= dt) <= 0) { this.hudT = 0.1; this.onHud?.(this.data()); }
  }
  private rules(dt: number) {
    const f = this.f; for (const e of f.events.splice(0)) { if (e === 'air') this.onEvent?.({ type: 'air' }); if (e === 'gcas') this.sound.beep(1200, 0.3, 0.15); if (e === 'land') { this.shake = 0.25; this.sound.beep(90, 0.18, 0.4); this.onEvent?.({ type: 'landed', vs: f.landedVs * 196.85, center: Math.abs(f.pos.z) }); } }
    if (this.city && !f.crashed && !f.ground && f.pos.y < this.city.roof(f.pos.x, f.pos.z)) f.crashed = 'edificio';
    if (f.crashed) { this.shake = 0; this.onEvent?.({ type: 'crash', text: f.crashed }); return; }
    if (this.warn && (this.warnT -= dt) <= 0) { this.warnT = 0.5; this.sound.beep(740, 0.1, 0.07); }
    if (this.mission === 'canon' && this.gate < this.gates.length) { if (this.timing) this.clock += dt; const g = this.gates[this.gate]; const r = f.pos.clone().sub(g.p); const along = r.dot(g.d); const side = r.addScaledVector(g.d, -along).length(); if (along > 0 && along < f.tas * 0.5 + 40) { if (side < 70) { this.timing = true; this.sound.beep(1320, 0.09, 0.1); this.gate++; this.onGate(); this.onEvent?.({ type: 'gate', n: this.gate }); if (this.gate === this.gates.length) { this.timing = false; this.onEvent?.({ type: 'finish', time: this.clock }); } } } else if (along > 700) { this.clock += 5; this.gate++; this.onGate(); if (this.gate === this.gates.length) { this.timing = false; this.onEvent?.({ type: 'finish', time: this.clock }); } } }
  }
  private get warn() { const f = this.f; if (f.gcas) return 'AUTO GCAS'; if (f.crashed || f.ground) return ''; if (f.gear < 0.5 && f.agl < 150 && f.kt < 190) return 'GEAR'; if (f.kt < 120 && f.alpha > 0.3) return 'AIRSPEED'; if (f.fuel < 340) return 'FUEL'; if (f.vs < 0 && f.gear < 0.5 && f.agl / -f.vs < 6 && !f.gcasOn) return 'PULL UP'; return ''; }
  private data(): Hud { const f = this.f; return { kt: f.kt, alt: f.pos.y * 3.28084, agl: f.agl * 3.28084, g: f.g, mach: f.mach, hdg: f.hdg, aoa: f.alpha * 57.2958, vs: f.vs * 196.85, power: this.input.throttle, fuel: f.fuel * 2.20462, gear: f.gear, brake: this.input.brake, gcas: f.gcas, ground: f.ground, gate: this.gate, gates: this.gates.length, time: this.clock, view: this.view, warn: this.warn, vertical: f.pitch }; }
  private panels() {
    const f = this.f, d = this.data(); const nm = 1852, R = 270 / 15; const pts = this.mission === 'canon' ? this.gates.map((g) => g.p) : [new THREE.Vector3(1500, 0, 0), new THREE.Vector3(-1500, 0, 0)]; const a = -f.north * Math.PI / 180;
    // norte magnético ficticio: la pista 03 apunta a -x
    const route = pts.map((p) => { const fw = -(p.x - f.pos.x) / nm, rt = -(p.z - f.pos.z) / nm; const n = fw * Math.cos(a) + rt * Math.sin(a), e = -fw * Math.sin(a) + rt * Math.cos(a); return [e * R, -n * R] as [number, number]; });
    this.screens?.update(this.t, { hdg: f.hdg, pitch: f.pitch * 57.2958, roll: -f.roll, kt: d.kt, alt: d.alt, g: f.g, mach: f.mach, aoa: f.alpha, beta: f.beta, route, next: this.mission === 'canon' ? this.gate : 0, range: 15, mode: f.gear > 0.5 ? 'ILS' : 'NAV', warn: this.warn, lines: [`FUEL ${Math.round(d.fuel / 10) * 10} LB`, `RALT ${Math.round(Math.min(d.agl, 50000))}`, this.mission === 'canon' ? `STPT ${this.gate + 1}/${d.gates}` : `HDG  ${Math.round(f.hdg)}`] });
  }
  private cam(dt: number) {
    const c = this.camera, f = this.f, D = Math.PI / 180; const asp = this.w / this.h; this.shake = Math.max(0, this.shake - dt); const buffet = (cl((f.alpha * 57.3 - 15) / 10, 0, 1) * 0.5 + Math.max(0, f.power - 0.8) * 0.5 + (f.ground ? Math.min(f.tas / 160, 0.5) : 0) + this.shake * 6) * (this.paused ? 0 : 1); const sh = () => (Math.random() - 0.5) * buffet;
    const L = this.look; if (!L.held && this.view !== 'orbita') { L.yaw = damp(L.yaw, 0, 2.4, dt); L.pitch = damp(L.pitch, 0, 2.4, dt); }
    c.aspect = asp;
    const w = this.chase ? this.stores.last : undefined; if (this.chase && !w) this.chase = 0;
    if (w) { const p = w.p.clone().sub(f.pos), back = w.dir.clone(); const at = p.clone().addScaledVector(back, -13).add(new THREE.Vector3(0, 3.2, 0)); if (this.chaseP.x > 1e8) this.chaseP.copy(at).sub(p); else this.chaseP.lerp(at.clone().sub(p), 1 - Math.exp(-dt * 3)); c.position.copy(p).add(this.chaseP); c.up.set(0, 1, 0); c.lookAt(p.addScaledVector(back, 6)); c.near = 1; c.fov = 50; }
    else if (this.view === 'cabina') { c.near = 1; c.fov = asp < 1 ? 74 : 50; const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((L.pitch * -1 - 4.5) * D + sh() * 0.0016, Math.PI / 2 + L.yaw * D, 0, 'YXZ')); c.quaternion.copy(f.q).multiply(q); c.position.set(-4.03, 0.835 + sh() * 0.0015, 0).applyQuaternion(f.q); }
    else if (this.view === 'paso') { const p = this.fly; const rel = p.clone().sub(f.pos); if (rel.length() > Math.max(220, f.tas * 4.2) || p.x > 1e8) { const side = Math.random() < 0.5 ? 1 : -1; const v = f.tas > 5 ? f.vel.clone().normalize() : new THREE.Vector3(-1, 0, 0); const l = new THREE.Vector3(-v.z, 0, v.x).normalize(); p.copy(f.pos).addScaledVector(v, Math.max(45, f.tas * 2.1)).addScaledVector(l, side * (24 + Math.random() * 30)); p.y += (Math.random() - 0.35) * 26; p.y = Math.max(p.y, Math.max(this.terrain.height(p.x, p.z), this.city?.roof(p.x, p.z) ?? 0) + 2.2); } c.near = 2; c.position.copy(p).sub(f.pos); const dist = c.position.length(); c.fov = cl(2 * Math.atan(16 / dist) / D, 6, 60); c.up.set(0, 1, 0); c.lookAt(0, 0, 0); }
    else { const orb = this.view === 'orbita'; this.camQ.slerp(f.q, 1 - Math.exp(-dt * 4.2)); const fwd = new THREE.Vector3(-1, 0, 0).applyQuaternion(this.camQ), up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camQ); if (orb) { const d = 24 * (asp < 1 ? 1.5 : 1); const y = (L.yaw + 0) * D - Math.atan2(-f.vel.z, -f.vel.x) + Math.PI, p = L.pitch * D; this.camP.set(-Math.cos(y) * Math.cos(p) * d, Math.sin(p) * d, Math.sin(y) * Math.cos(p) * d); c.position.copy(this.camP); c.up.set(0, 1, 0); c.lookAt(0, 0, 0); c.fov = 46; }
      else { up.lerp(new THREE.Vector3(0, 1, 0), 0.35 * cl(up.y + 0.6, 0, 1)).normalize(); const d = (19 + cl(f.tas / 60, 0, 6) + Math.max(0, f.power - 0.8) * 7) * (asp < 1 ? 1.35 : 1); const q = new THREE.Quaternion().setFromAxisAngle(up, L.yaw * D); const dir = fwd.clone().applyQuaternion(q); const side = new THREE.Vector3().crossVectors(dir, up).normalize(); dir.applyAxisAngle(side, -L.pitch * D); c.position.copy(dir).multiplyScalar(-d).addScaledVector(up, 4.1); c.up.copy(up); c.lookAt(dir.multiplyScalar(60).addScaledVector(up, 3.4)); c.rotateZ(sh() * 0.0025); c.fov = 56 + cl((f.kt - 250) / 40, 0, 9); }
      const wp = c.position.clone().add(f.pos); const g = this.terrain.height(wp.x, wp.z) + 1.6; if (wp.y < g) c.position.y += g - wp.y; c.near = 2; }
    c.far = 90000; c.updateProjectionMatrix(); c.updateMatrixWorld(); this.sky.position.set(0, 0, 0);
  }
  private passes() { const r = this.renderer, c = this.camera; r.clear(); r.render(this.scene, c); if (this.view === 'cabina' && !this.chase && !this.f.crashed) { r.clearDepth(); const n = c.near, fr = c.far; c.near = 0.03; c.far = 12; c.updateProjectionMatrix(); r.render(this.inner, c); c.near = n; c.far = fr; c.updateProjectionMatrix(); } }
  draw() { if (this.composer) this.composer.render(); else { this.renderer.setRenderTarget(null); this.passes(); } }

  /** Simbología superpuesta en vistas exteriores: vector de trayectoria, horizonte y rumbo a la siguiente puerta. */
  private hud2d() {
    const cv = this.hudCanvas; if (!cv) return; const x = cv.getContext('2d')!; const d = cv.width / this.w; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, this.w, this.h); const f = this.f; if (this.paused && this.t === 0 || f.crashed) return; const pj = (v: THREE.Vector3) => { const p = v.clone().project(this.camera); const b = v.clone().applyMatrix4(this.camera.matrixWorldInverse).z < 0; return { x: (p.x * 0.5 + 0.5) * this.w, y: (-p.y * 0.5 + 0.5) * this.h, f: b }; };
    x.strokeStyle = x.fillStyle = '#7dffb0'; x.lineWidth = 1.8; x.shadowColor = 'rgba(0,20,10,.7)'; x.shadowBlur = 3; x.font = '500 13px "IBM Plex Mono", ui-monospace, monospace'; const ch = this.view === 'fuera';
    if (ch && f.tas > 25) { const o = this.camera.position; const p = pj(f.vel.clone().normalize().multiplyScalar(4000).add(o)); if (p.f) { x.beginPath(); x.arc(p.x, p.y, 8, 0, 7); x.moveTo(p.x - 24, p.y); x.lineTo(p.x - 8, p.y); x.moveTo(p.x + 8, p.y); x.lineTo(p.x + 24, p.y); x.moveTo(p.x, p.y - 8); x.lineTo(p.x, p.y - 17); x.stroke(); }
      const n = pj(new THREE.Vector3(-1, 0, 0).applyQuaternion(f.q).multiplyScalar(4000).add(o)); if (n.f) { x.beginPath(); x.moveTo(n.x - 11, n.y); x.lineTo(n.x + 11, n.y); x.moveTo(n.x, n.y - 8); x.lineTo(n.x, n.y + 8); x.stroke(); }
      const y = Math.atan2(-f.vel.z, -f.vel.x); for (const a of [-20, -10, 0, 10, 20]) { const e = a * Math.PI / 180, w = a ? 0.055 : 0.13; const pt = (s: number) => pj(new THREE.Vector3(-Math.cos(y + s) * Math.cos(e), Math.sin(e), -Math.sin(y + s) * Math.cos(e)).multiplyScalar(4000).add(o)); const A = pt(-w), B = pt(-w * 0.35), C = pt(w * 0.35), E = pt(w); if (!A.f || !E.f) continue; x.globalAlpha = a ? 0.5 : 0.75; x.beginPath(); x.moveTo(A.x, A.y); x.lineTo(B.x, B.y); x.moveTo(C.x, C.y); x.lineTo(E.x, E.y); x.stroke(); if (a) x.fillText(String(Math.abs(a)), E.x + 5, E.y + 4); } x.globalAlpha = 1; }
    if (this.mission === 'canon' && this.gate < this.gates.length) { const g = this.gates[this.gate].p.clone().sub(f.pos); const p = pj(g); const m = 70, cx = this.w / 2, cy = this.h / 2; const km = (g.length() / 1000).toFixed(1); x.fillStyle = x.strokeStyle = '#fff'; if (p.f && p.x > m && p.x < this.w - m && p.y > m && p.y < this.h - m) { x.fillText(`${km} km`, p.x + 14, p.y - 14); x.strokeRect(p.x - 6, p.y - 6, 12, 12); } else { let a = Math.atan2(p.y - cy, p.x - cx); if (!p.f) a += Math.PI; const r = Math.min(this.w, this.h) * 0.36; x.save(); x.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.rotate(a); x.beginPath(); x.moveTo(14, 0); x.lineTo(-8, -9); x.lineTo(-8, 9); x.closePath(); x.fill(); x.restore(); x.fillText(`${km} km`, cx + Math.cos(a) * (r - 44) - 18, cy + Math.sin(a) * (r - 34)); } }
  }
  dispose() { this.disposed = true; cancelAnimationFrame(this.raf); window.removeEventListener('resize', this.resize); document.removeEventListener('visibilitychange', this.vis); this.sound.dispose(); this.renderer.dispose(); }
}
