import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Jet, type Finish } from './jet';
import { makeSky } from './sky';
import type { Screens, Flight } from './screens';
import { buildCockpit } from './cockpit';
import type { JetState } from './rig';
import type { CineFrame, Intro } from './intro';

export type SetName = 'sky' | 'hangar' | 'cockpit';
/** az 0 = de frente, 90 = costado izquierdo, 180 = cola. Ángulos en grados, distancias en metros. */
export interface Shot { t: [number, number, number]; az: number; el: number; d: number; fov?: number; sx?: number; sy?: number }
export interface Look { yaw: number; pitch: number; fov: number }
export interface StageOptions { base?: string; quality?: 'high' | 'low'; livery: string; finish: Finish; title?: boolean; fps?: number; set?: SetName }

const D = Math.PI / 180;
const damp = THREE.MathUtils.damp;

export function detectQuality(): 'high' | 'low' | 'none' {
  try {
    const c = document.createElement('canvas'); const gl = c.getContext('webgl2'); if (!gl) return 'none';
    const e = gl.getExtension('WEBGL_debug_renderer_info'); const r = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    if (/swiftshader|llvmpipe|software|basic render/i.test(r)) return new URLSearchParams(location.search).has('gl') ? 'low' : 'none';
    const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
    return matchMedia('(pointer: coarse)').matches || mem <= 4 || navigator.hardwareConcurrency <= 4 ? 'low' : 'high';
  } catch { return 'none'; }
}

export class Stage {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(32, 1, 0.1, 900);
  jet: Jet; set: SetName = 'sky';
  autoSpin = 0; onFrame: (() => void) | null = null; onDrag: (() => void) | null = null;
  private composer?: EffectComposer; private bloom?: UnrealBloomPass;
  private sky = makeSky(); private env: Partial<Record<'sky' | 'hangar', THREE.Texture>> = {}; private hangarBg?: THREE.Texture;
  private key = new THREE.DirectionalLight(0xffffff, 2); private rim = new THREE.DirectionalLight(0xffffff, 1);
  private floor!: THREE.Mesh; private titleMesh?: THREE.Mesh;
  private blend = 1; private envMix = 1;
  private cur = { t: new THREE.Vector3(-1, 0, 0), az: 40, el: 8, d: 26, fov: 30, sx: 0, sy: 0 };
  private goal = { t: new THREE.Vector3(-1, 0, 0), az: 40, el: 8, d: 18, fov: 30, sx: 0, sy: 0 };
  private vel = { az: 0, el: 0 }; private rate = 3.2;
  private look: Look = { yaw: 0, pitch: -8, fov: 62 }; private lookGoal: Look = { yaw: 0, pitch: -8, fov: 62 };
  private cockpit?: THREE.Group; private cockpitLoading?: Promise<void>; screens?: Screens;
  private running = false; private raf = 0; private last = 0; private time = 0; private acc = 0;
  private w = 1; private h = 1; private high: boolean; private base: string; private loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private slow = 0; private frames = 0; private dpr = 1; private disposed = false;
  flight: Flight = { hdg: 84, pitch: 2, roll: 0, kt: 432, alt: 24300, g: 1, mach: 0.86 };
  zoomRange: [number, number] = [3.2, 34];

  constructor(public canvas: HTMLCanvasElement, private opt: StageOptions) {
    this.high = opt.quality !== 'low'; this.base = opt.base ?? '/';
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.high, powerPreference: 'high-performance', alpha: false, stencil: false });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setClearColor(0x05080d, 1);
    this.dpr = Math.min(devicePixelRatio, this.high ? 2 : 1.5);
    this.jet = new Jet(this.base, Math.min(8, this.renderer.capabilities.getMaxAnisotropy()), !this.high);
    if (opt.set) this.set = opt.set;
    this.scene.add(this.jet.root, this.sky.mesh, this.key, this.key.target, this.rim, this.rim.target, this.camera);
    const s = this.key.shadow; this.key.castShadow = true; s.mapSize.setScalar(this.high ? 2048 : 1024); Object.assign(s.camera, { left: -10, right: 10, top: 9, bottom: -9, near: 1, far: 50 }); s.bias = -0.0004; s.normalBias = 0.025; s.radius = 5;
    this.makeFloor();
    if (this.high) {
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
      this.composer = new EffectComposer(this.renderer, rt); this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.26, 0.5, 1.15); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
    }
    this.canvas.addEventListener('webglcontextlost', this.lost); this.bind();
    this.resize();
  }
  private lost = (e: Event) => { e.preventDefault(); this.stop(); this.canvas.dispatchEvent(new CustomEvent('stage-lost')); };

  private makeFloor() {
    const g = new THREE.CircleGeometry(30, 64); g.rotateX(-Math.PI / 2);
    const m = new THREE.MeshStandardMaterial({ color: 0x24282d, roughness: 0.5, metalness: 0.1, transparent: true, envMapIntensity: 0.55 });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW; float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
float ff(vec2 p){return nn(p)*.5+nn(p*2.1)*.3+nn(p*4.7)*.2;}`)
        .replace('#include <map_fragment>', `float st=ff(vW.xz*.55), fine=nn(vW.xz*38.); diffuseColor.rgb*=.62+.55*st+.06*fine;
vec2 jn=abs(fract((vW.xz+vec2(1.6,0.))/6.)-.5)*6.; float joint=smoothstep(2.985,2.995,max(jn.x,jn.y)); diffuseColor.rgb*=1.-.55*joint;
float line=(1.-smoothstep(.07,.085,abs(vW.z)))*smoothstep(.25,.5,st+.25); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.30,.045),line*.6);
diffuseColor.a*=1.-smoothstep(9.,27.,length(vW.xz));`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(.8-.2*smoothstep(.3,.85,ff(vW.xz*.3)),.2,1.);');
    };
    this.floor = new THREE.Mesh(g, m); this.floor.position.y = -1.812; this.floor.receiveShadow = true; this.floor.renderOrder = -5; this.scene.add(this.floor);
  }

  async load(progress?: (p: number) => void) {
    THREE.DefaultLoadingManager.onProgress = (_u, l, t) => progress?.(l / Math.max(t, 6));
    const pm = new THREE.PMREMGenerator(this.renderer); const hdr = new HDRLoader();
    const env = async (n: 'sky' | 'hangar', f: string) => { const t = await hdr.loadAsync(`${this.base}env/${f}.hdr`); t.mapping = THREE.EquirectangularReflectionMapping; if (n === 'hangar') { /* las lámparas del hangar quemaban las alas al reflejarse */ const d = t.image.data as unknown as Uint16Array; const top = THREE.DataUtils.toHalfFloat(3.2); for (let i = 0; i < d.length; i++) if (i % 4 !== 3 && d[i] > top) d[i] = top; } this.env[n] = pm.fromEquirectangular(t).texture; if (n === 'hangar') this.hangarBg = this.env[n]; t.dispose(); };
    const first: 'sky' | 'hangar' = this.set === 'hangar' ? 'hangar' : 'sky';
    const files = { sky: 'kloppenheim_06', hangar: 'small_hangar_01' } as const;
    await Promise.all([this.jet.load(this.loader, this.opt.livery, this.opt.finish), env(first, files[first])]);
    this.applySet(true); void env(first === 'sky' ? 'hangar' : 'sky', files[first === 'sky' ? 'hangar' : 'sky']).then(() => pm.dispose());
    if (this.opt.title) await this.makeTitle();
    await this.renderer.compileAsync(this.scene, this.camera);
  }

  /** El titular vive dentro de la escena, detrás del avión, para que el fuselaje lo tape de verdad. */
  private async makeTitle() {
    const fam = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim() || 'sans-serif';
    try { await document.fonts.load(`800 200px ${fam}`); } catch { /* usa la de reserva */ }
    const c = document.createElement('canvas'); c.width = 2048; c.height = 860; const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const fit = (s: string, y: number, weight: number, maxW: number) => { let z = 800; x.font = `${weight} ${z}px ${fam}`; z *= maxW / x.measureText(s).width; x.font = `${weight} ${z}px ${fam}`; x.fillText(s, 1024, y); return z; };
    fit('F-16', 640, 800, 1560); fit('FIGHTING FALCON', 838, 800, 1560);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
    this.titleMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 860 / 2048), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: t }, o: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D map; uniform float o; varying vec2 v; void main(){ float a=texture2D(map,v).a; gl_FragColor=vec4(mix(vec3(.62,.70,.80),vec3(.95,.97,1.),v.y)*1.35, a*o); }' }));
    this.titleMesh.renderOrder = -50; this.camera.add(this.titleMesh);
  }
  titleOpacity = 1;

  setScene(s: SetName) { if (s === this.set) return; this.set = s; this.envMix = 0; if (s === 'cockpit') void this.loadCockpit(); this.applySet(false); }
  private applySet(snap: boolean) {
    const inside = this.set === 'cockpit'; const h = this.set === 'hangar';
    this.jet.show(/^(Pilot|ExtSeat|ExtTub|CanopyFrameInner|LogoPilotRight)$/, !inside || !this.cockpit); if (this.cockpit) this.cockpit.visible = inside;
    if (inside) { this.jet.target.canopy = 0; this.jet.target.explode = 0; }
    this.key.color.set(h ? 0xfff5ea : 0xff9d5c); this.key.intensity = h ? 2.9 : 3.4; if (this.bloom) this.bloom.threshold = h ? 2.8 : 1.15; this.rim.color.set(h ? 0x9cc4ff : 0xa9c6f5); this.rim.intensity = h ? 0.3 : 0.95;
    if (h) { this.key.position.set(-7, 15, 9); this.rim.position.set(-12, 6, -13); } else { this.key.position.set(17, 5, -17); this.rim.position.set(-14, 9, 13); }
    if (snap) { this.blend = h ? 1 : 0; this.envMix = 1; this.swapEnv(); }
  }
  private swapEnv() { const h = this.set === 'hangar'; const e = h ? this.env.hangar : this.env.sky; if (!e) return false; this.scene.environment = e; this.scene.environmentRotation.y = h ? 2.2 : 1.35; const g = this.jet.glass; if (g) { g.envMap = e; g.envMapRotation.y = h ? 2.2 : 1.35; g.envMapIntensity = h ? 0.9 : 0.8; g.needsUpdate = true; } return true; }

  loadCockpit() {
    return (this.cockpitLoading ??= (async () => {
      const { group: grp, screens } = await buildCockpit(this.loader, this.base); this.screens = screens;
      grp.visible = this.set === 'cockpit'; this.cockpit = grp; this.jet.root.add(grp); this.applySet(false);
    })());
  }
  get cockpitReady() { return !!this.cockpit; }

  shot(s: Shot, opt: { rate?: number; snap?: boolean; keepAngle?: boolean } = {}) {
    const g = this.goal; g.t.set(...s.t); if (!opt.keepAngle) { const n = Math.round((this.cur.az - s.az) / 360); g.az = s.az + n * 360; g.el = s.el; } g.d = s.d; g.fov = s.fov ?? 30; g.sx = s.sx ?? 0; g.sy = s.sy ?? 0; this.rate = opt.rate ?? 2.6; this.vel.az = this.vel.el = 0;
    if (opt.snap) { this.cur.t.copy(g.t); Object.assign(this.cur, { az: g.az, el: g.el, d: g.d, fov: g.fov, sx: g.sx, sy: g.sy }); }
  }
  lookAt(l: Look) { this.lookGoal = { ...l }; }
  zoom(f: number) { if (this.set === 'cockpit') this.lookGoal.fov = THREE.MathUtils.clamp(this.lookGoal.fov * f, 18, 80); else this.goal.d = THREE.MathUtils.clamp(this.goal.d * f, ...this.zoomRange); }
  rotateBy(az: number, el: number) { this.goal.az += az; this.goal.el = THREE.MathUtils.clamp(this.goal.el + el, this.minEl, 88); this.rate = 7; }
  set state(s: Partial<JetState>) { Object.assign(this.jet.target, s); }
  private get minEl() { return this.set === 'hangar' && !this.freeUnder ? 2 : -80; }
  freeUnder = false; wheelZoom = false; interactive = true;

  /* ── entrada ── */
  private ptr = new Map<number, { x: number; y: number }>(); private pinch = 0;
  private bind() {
    const c = this.canvas; const d = this.down, m = this.move, u = this.up;
    c.addEventListener('pointerdown', d); window.addEventListener('pointermove', m, { passive: true }); window.addEventListener('pointerup', u); window.addEventListener('pointercancel', u);
    c.addEventListener('wheel', this.wheel, { passive: false }); window.addEventListener('resize', this.resize); document.addEventListener('visibilitychange', this.vis);
  }
  private down = (e: PointerEvent) => { if (!this.interactive) return; this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.canvas.classList.add('is-drag'); if (this.ptr.size === 2) this.pinch = this.gap(); };
  private gap() { const [a, b] = [...this.ptr.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }
  private move = (e: PointerEvent) => {
    const p = this.ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (this.ptr.size === 2) { const g = this.gap(); if (this.pinch) this.zoom(this.pinch / g); this.pinch = g; return; }
    if (this.set === 'cockpit') { const k = this.lookGoal.fov / 620; this.lookGoal.yaw = THREE.MathUtils.clamp(this.lookGoal.yaw - dx * k * 1.4, -150, 150); this.lookGoal.pitch = THREE.MathUtils.clamp(this.lookGoal.pitch + dy * k * 1.4, -78, 60); }
    else { const k = 210 / Math.max(this.w, 700); this.rotateBy(dx * k, dy * k * 0.8); this.vel.az = dx * k; this.vel.el = dy * k * 0.5; }
    this.onDrag?.();
  };
  private up = (e: PointerEvent) => { this.ptr.delete(e.pointerId); this.pinch = 0; if (!this.ptr.size) this.canvas.classList.remove('is-drag'); };
  private wheel = (e: WheelEvent) => { if (!(this.wheelZoom || e.ctrlKey)) return; e.preventDefault(); this.zoom(Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0012))); };
  private vis = () => { if (document.hidden) { cancelAnimationFrame(this.raf); this.raf = 0; } else if (this.running && !this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); } };

  resize = () => {
    const r = this.canvas.parentElement?.getBoundingClientRect(); this.w = Math.max(1, Math.round(r?.width || innerWidth)); this.h = Math.max(1, Math.round(r?.height || innerHeight));
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(this.w, this.h, false); this.composer?.setPixelRatio(this.dpr); this.composer?.setSize(this.w, this.h);
    this.jet.u.uRes.value = this.w * this.dpr;
  };
  start() { if (this.running || this.disposed) return; this.running = true; this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); }
  stop() { this.running = false; cancelAnimationFrame(this.raf); this.raf = 0; }
  get isRunning() { return this.running; }

  private tick = (now: number) => {
    if (!this.running) return; this.raf = requestAnimationFrame(this.tick); let dt = (now - this.last) / 1000;
    if (this.opt.fps) { if (dt < 1 / this.opt.fps - 0.002) return; } this.last = now;
    // si el equipo no sostiene el ritmo, baja la resolución antes que los fotogramas
    if (this.frames++ > 40 && dt < 0.2 && !this.opt.fps) { this.slow = this.slow * 0.96 + (dt > 0.03 ? 0.04 : 0); if (this.slow > 0.6 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr - 0.25); this.slow = 0; this.resize(); } }
    dt = Math.min(dt, 0.05); this.step(dt); this.draw();
  };
  /** Intro en curso: manda sobre cámara, luces y motor mientras dura. */
  cine: Intro | null = null; private shot_: CineFrame | null = null;
  play(i: Intro) { this.cine = i; this.interactive = false; }
  /** Corta la intro y deja la portada tal como queda siempre. */
  cut(hero: Shot) { if (!this.cine) return; this.cine = null; this.shot_ = null; this.interactive = true; this.camera.up.set(0, 1, 0); this.canvas.style.opacity = ''; this.renderer.setClearColor(0x05080d, 1); this.applySet(false); if (this.jet.glass) this.jet.glass.envMapIntensity = 0.8; this.shot(hero, { snap: true, rate: 1.8 }); }
  private light(q: CineFrame) {
    this.key.position.set(...q.key); this.key.color.set(q.white ? 0xe8f0ff : 0xff9d5c); this.renderer.setClearColor(q.sky ? 0x05080d : 0x000000, 1); this.key.intensity = q.keyI; this.rim.intensity = q.rim; this.scene.environmentIntensity *= q.env; this.sky.mesh.visible = q.sky > 0; if (this.jet.glass) this.jet.glass.envMapIntensity = 0.8 * q.env;
    const s = this.jet.state, g = this.jet.target; s.burner = g.burner = q.burner; s.nozzle = g.nozzle = q.nozzle; s.roll = g.roll = q.stickRoll; this.canvas.style.opacity = String(1 - q.black);
  }
  /** Avanza la simulación y dibuja; se expone para capturas deterministas. */
  step(dt: number) {
    this.time += dt; const t = this.time; const hang = this.set === 'hangar'; const inside = this.set === 'cockpit';
    // transición entre escenarios: baja la luz ambiente, cambia el entorno y vuelve a subir
    if (this.envMix < 1) { const before = this.envMix; this.envMix = Math.min(1, this.envMix + dt / 1.1); if (before < 0.5 && this.envMix >= 0.5 && !this.swapEnv()) this.envMix = 0.49; }
    this.blend = damp(this.blend, hang ? 1 : 0, 3.4, dt);
    const dip = Math.abs(this.envMix * 2 - 1); this.scene.environmentIntensity = (inside ? 1.0 : this.blend > 0.5 ? 0.42 : 0.62) * (0.25 + 0.75 * dip);
    this.sky.u.t.value = t; this.sky.u.fade.value = 1 - this.blend; this.sky.mesh.visible = this.blend < 0.995;
    if (this.blend > 0.01 && this.hangarBg) { this.scene.background = this.hangarBg; this.scene.backgroundBlurriness = 0.32; this.scene.backgroundIntensity = 0.085 * this.blend; this.scene.backgroundRotation.y = 2.2; } else this.scene.background = null;
    (this.floor.material as THREE.Material).opacity = this.blend; this.floor.visible = this.blend > 0.02;
    const q = (this.shot_ = this.set === 'sky' ? this.cine?.next(dt) ?? null : null); if (q && !this.cine) this.shot_ = null;
    // vuelo: turbulencia leve; en tierra, quieto
    const f = 1 - this.blend; const r = this.jet.root;
    const bank = inside ? Math.sin(t * 0.23) * 0.12 : Math.sin(t * 0.42) * 0.028 + Math.sin(t * 0.9) * 0.008; const nose = Math.sin(t * 0.31) * 0.012;
    if (!inside) { r.rotation.set(bank * f + (this.shot_?.bank ?? 0), 0, -nose * f - 0.018 * this.blend); r.position.set(0, Math.sin(t * 0.55) * 0.05 * f, 0); } else { r.rotation.set(0, 0, 0); r.position.set(0, 0, 0); }
    if (!hang) { this.jet.target.roll = Math.sin(t * 0.42 + 0.7) * 0.12; this.jet.target.pitch = Math.sin(t * 0.31 + 0.5) * 0.1; }
    if (this.shot_) this.light(this.shot_);
    this.sky.mesh.rotation.x = inside ? -bank : 0; this.sky.mesh.rotation.z = inside ? 0.035 + nose * 2 : 0;
    this.jet.update(dt, t);
    if (inside && this.screens) { const F = this.flight; F.roll = bank; F.pitch = 2 + nose * 115; F.hdg = (F.hdg + bank * dt * 4 + 360) % 360; F.kt = 432 + Math.sin(t * 0.17) * 9; F.alt = 24300 + Math.sin(t * 0.21) * 160; F.g = 1 + Math.abs(bank) * 0.9; F.mach = 0.86 + Math.sin(t * 0.17) * 0.02; this.screens.update(t, F); }
    this.cam(dt, inside); this.onFrame?.();
  }
  private cam(dt: number, inside: boolean) {
    const c = this.camera, k = this.cur, g = this.goal, asp = this.w / this.h;
    if (inside) {
      const l = this.look, q = this.lookGoal; l.yaw = damp(l.yaw, q.yaw, 4, dt); l.pitch = damp(l.pitch, q.pitch, 4, dt); l.fov = damp(l.fov, q.fov, 4, dt);
      c.near = 0.02; c.far = 900; c.fov = asp < 1 ? Math.min(88, l.fov * 1.28) : l.fov; c.clearViewOffset(); const y = l.yaw * D, p = l.pitch * D; c.position.set(-4.03, 0.83, 0); c.lookAt(-4.03 - Math.cos(y) * Math.cos(p), 0.83 + Math.sin(p), Math.sin(y) * Math.cos(p)); c.aspect = asp; c.updateProjectionMatrix(); if (this.titleMesh) this.titleMesh.visible = false; return;
    }
    const q = this.shot_;
    if (q?.pos && q.look) {
      const s = q.shake ?? 0, t = this.time; const fit = asp < 1 ? 1.35 : 1; // en vertical se abre el campo para no perder el avión
      c.near = 0.1; c.far = 900; c.fov = Math.min(70, (q.fov ?? 32) * fit); c.aspect = asp; c.clearViewOffset(); c.position.set(...q.pos); c.up.set(0, 1, 0);
      c.lookAt(q.look[0] + Math.sin(t * 47) * s, q.look[1] + Math.sin(t * 61 + 1) * s, q.look[2] + Math.sin(t * 53 + 2) * s); if (q.roll) c.rotateZ(q.roll);
      c.updateProjectionMatrix(); if (this.titleMesh) { this.titleMesh.visible = false; (this.titleMesh.material as THREE.ShaderMaterial).uniforms.o.value = 0; } return;
    }
    if (!this.ptr.size) { this.vel.az *= Math.exp(-dt * 3.4); this.vel.el *= Math.exp(-dt * 4); if (Math.abs(this.vel.az) > 0.002) this.rotateBy(this.vel.az * dt * 40, this.vel.el * dt * 40); g.az += this.autoSpin * dt; }
    if (g.el < this.minEl) g.el = this.minEl;
    const R = this.rate; k.t.x = damp(k.t.x, g.t.x, R, dt); k.t.y = damp(k.t.y, g.t.y, R, dt); k.t.z = damp(k.t.z, g.t.z, R, dt); (['az', 'el', 'd', 'fov', 'sx', 'sy'] as const).forEach((n) => { k[n] = damp(k[n], g[n], n === 'd' ? Math.max(R, 3) : R, dt); });
    const fit = asp < 1.55 ? Math.pow(1.55 / asp, asp < 0.8 ? 0.86 : 1) : 1; const dist = k.d * fit; const a = k.az * D, e = k.el * D;
    c.near = 0.1; c.far = 900; c.fov = k.fov; c.aspect = asp; c.position.set(k.t.x - Math.cos(a) * Math.cos(e) * dist, k.t.y + Math.sin(e) * dist, k.t.z + Math.sin(a) * Math.cos(e) * dist);
    if (this.set === 'hangar' || this.blend > 0.4) c.position.y = Math.max(c.position.y, this.freeUnder ? -1.62 : -1.4);
    c.lookAt(k.t); const wide = asp > 1 ? 1 : 0; if (q?.arrive) c.position.set(c.position.x - q.arrive[0], c.position.y - q.arrive[1], c.position.z - q.arrive[2]); c.setViewOffset(this.w, this.h, k.sx * this.w * wide, k.sy * this.h, this.w, this.h); c.updateProjectionMatrix();
    if (this.titleMesh) { const o = (this.titleMesh.material as THREE.ShaderMaterial).uniforms.o; o.value = q ? q.title : damp(o.value, this.titleOpacity, 3, dt); this.titleMesh.visible = o.value > 0.01; const z = 80, H = 2 * z * Math.tan(c.fov * D / 2), W = H * asp; const s = asp > 1 ? Math.min(W * 0.93, H * 1.78) : W * 1.1; this.titleMesh.scale.setScalar(s); this.titleMesh.position.set(k.sx * W * wide, (asp > 1 ? 0.1 : 0.2) * H - k.sy * H, -z); }
  }
  /** Un fotograma suelto como JPEG, aunque la página no esté a la vista. */
  still() { this.stop(); for (let i = 0; i < 60; i++) this.step(0.05); this.draw(); const u = this.canvas.toDataURL('image/jpeg', 0.9); this.stop(); return u; }
  draw() { if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera); }

  private v = new THREE.Vector3();
  /** Proyecta un punto del modelo a píxeles CSS; `on` es falso si queda fuera o en el costado oculto. */
  project(p: [number, number, number]) { const far = this.set !== 'cockpit' && Math.abs(p[2]) > 0.45 && p[2] * (this.camera.position.z - this.jet.root.position.z) < 0 && this.camera.position.y < 9; this.v.set(...p).applyMatrix4(this.jet.root.matrixWorld).project(this.camera); return { x: (this.v.x * 0.5 + 0.5) * this.w, y: (-this.v.y * 0.5 + 0.5) * this.h, on: !far && this.v.z < 1 && Math.abs(this.v.x) < 1.05 && Math.abs(this.v.y) < 1.05 }; }
  dispose() {
    this.disposed = true; this.stop(); const c = this.canvas; c.removeEventListener('pointerdown', this.down); window.removeEventListener('pointermove', this.move); window.removeEventListener('pointerup', this.up); window.removeEventListener('pointercancel', this.up); c.removeEventListener('wheel', this.wheel); c.removeEventListener('webglcontextlost', this.lost); window.removeEventListener('resize', this.resize); document.removeEventListener('visibilitychange', this.vis); this.renderer.dispose();
  }
}
