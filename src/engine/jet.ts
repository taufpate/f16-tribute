import * as THREE from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { defaultState, pose, rigFor, type JetState, type RigNode } from './rig';

export interface Finish { gloss: number; metal: number; coat: number; decal: boolean }
type Entry = { node: THREE.Object3D; rig: RigNode; base: THREE.Matrix4 };
interface Paint { map: THREE.Texture; decal: THREE.Texture; finish: Finish }

const blank = (() => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); t.needsUpdate = true; return t; })();

/** Ruido 3D en metros del avión, compartido por pintura, cúpula y tobera. */
export const NOISE = `float jh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float jn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(jh(i),jh(i+vec3(1,0,0)),f.x),mix(jh(i+vec3(0,1,0)),jh(i+vec3(1,1,0)),f.x),f.y),mix(mix(jh(i+vec3(0,0,1)),jh(i+vec3(1,0,1)),f.x),mix(jh(i+vec3(0,1,1)),jh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

export class Jet {
  root = new THREE.Group();
  state: JetState = { ...defaultState };
  target: JetState = { ...defaultState };
  private entries: Entry[] = [];
  private named = new Map<string, THREE.Object3D>();
  private delta = new THREE.Matrix4();
  private paints = new Map<string, Promise<Paint>>();
  private a?: Paint; private b?: Paint;
  private sweeping = false; private queued: string | null = null;
  current = '';
  burner!: Burner;
  private tl = new THREE.TextureLoader();
  private fans: THREE.Object3D[] = [];
  private lights: { m: THREE.MeshStandardMaterial; blink: boolean }[] = [];

  /** uMode 0: barrido a lo largo del fuselaje; 1: comparador por mitad de pantalla */
  u = {
    mapB: { value: blank as THREE.Texture }, decalA: { value: blank as THREE.Texture }, decalB: { value: blank as THREE.Texture },
    uSweep: { value: -99 }, uMode: { value: 0 }, uSplit: { value: 0.5 }, uRes: { value: 1 }, uInv: { value: new THREE.Matrix4() }, uWear: { value: 1 }, uHeat: { value: 0 },
    fA: { value: new THREE.Vector3(0.5, 0, 0) }, fB: { value: new THREE.Vector3(0.5, 0, 0) },
  };
  private skins: THREE.MeshPhysicalMaterial[] = [];

  constructor(private base: string, private aniso: number, private small: boolean) {}

  private tex(url: string, srgb: boolean) {
    return this.tl.loadAsync(this.base + url).then((t) => {
      t.flipY = false; t.anisotropy = this.aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
    });
  }
  paint(id: string, finish: Finish) {
    if (!this.paints.has(id)) this.paints.set(id, Promise.all([
      this.tex(`liveries/${id}${this.small ? '-sm' : ''}.webp`, true), finish.decal ? this.tex(`liveries/${id}-decal.webp`, true) : blank,
    ]).then(([map, decal]) => ({ map, decal, finish })));
    return this.paints.get(id)!;
  }

  private inject(mat: THREE.Material, decal: boolean) {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uInv; varying float vJetX; attribute vec3 aJet; varying vec3 vJ;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvJ = aJet; vJetX = (uInv * modelMatrix * vec4(transformed, 1.0)).x;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D mapB; uniform sampler2D decalA; uniform sampler2D decalB; uniform float uSweep, uMode, uSplit, uRes; uniform vec3 fA, fB; uniform float uWear; varying float vJetX; varying vec3 vJ;
${NOISE}
float paintMix(){ return uMode < .5 ? (1. - smoothstep(uSweep - .02, uSweep + .02, vJetX)) : step(uSplit, gl_FragCoord.x / uRes); }`)
        .replace('#include <map_fragment>', decal
          ? 'diffuseColor *= mix(texture2D(decalA, vMapUv), texture2D(decalB, vMapUv), paintMix());'
          : `float pm = paintMix(); vec4 tA = texture2D(map, vMapUv), tB = texture2D(mapB, vMapUv); diffuseColor *= mix(tA, tB, pm); vec3 fin = mix(fA, fB, pm);
// Desgaste en metros del avión: chapas con tono propio, chorretes hacia atrás, hollín junto a la tobera y grano de pintura mate.
float jd = length(vViewPosition), jw = uWear * mix(1., .35, clamp(fin.z * 1.6, 0., 1.));
vec3 cell = floor(vec3(vJ.x * 1.15 + 40., vJ.y * 1.6 + 20., vJ.z * 1.35 + 20.)); float plate = jh(cell) - .5;
float streak = jn(vec3(vJ.x * .85, vJ.y * 9., vJ.z * 11.)) * .6 + jn(vec3(vJ.x * 2.6, vJ.y * 27., vJ.z * 31.)) * .4; float cloud = jn(vJ * 1.9 + 7.);
float speck = jd < 26. ? jn(vJ * 95.) * .5 + jn(vJ * 41.) * .5 : .5; float soot = smoothstep(2.4, 4.7, vJ.x) * (1. - smoothstep(.55, 1.05, length(vJ.yz))) ;
diffuseColor.rgb *= 1. + jw * (plate * .085 + (cloud - .5) * .16 - smoothstep(.56, .9, streak) * .15 + (speck - .5) * .10); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.055, .05, .046), soot * jw * (.18 + .42 * cloud));`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (uMode < .5) { float d = abs(vJetX - uSweep); totalEmissiveRadiance += vec3(.32, 1., .55) * (1. - smoothstep(0., .05, d)) * 1.6; }`);
      if (!decal) s.fragmentShader = s.fragmentShader
        .replace('#include <roughnessmap_fragment>', `float grime = dot(texture2D(normalMap, vNormalMapUv * 3.7).xy, vec2(1.)) - 1.;
float roughnessFactor = clamp(roughness * fin.x + grime * .22 + jw * ((cloud - .5) * .22 + (speck - .5) * .12 - smoothstep(.6, .9, streak) * .06), .06, 1.);`)
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness + fin.y;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (jd < 22.) { float ja = jw * .05 * (1. - smoothstep(9., 22., jd)); vec3 e = vec3(.012, 0., 0.); float n0 = jn(vJ * 60.); normal = normalize(normal + ja * (vec3(jn((vJ + e.xyy) * 60.), jn((vJ + e.yxy) * 60.), jn((vJ + e.yyx) * 60.)) - n0) * 2.); }`)
        // Have Glass: la capa con partículas metálicas brilla en ángulos rasantes con un tono cálido
        .replace('#include <opaque_fragment>', `float jf = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.2); outgoingLight += mix(vec3(.30, .33, .38), vec3(.52, .43, .31), clamp(fin.y * 2.2, 0., 1.)) * jf * (.05 + fin.y * .30) * dot(irradiance, vec3(.333)) * .32;
#include <opaque_fragment>`)
        .replace('material.clearcoat = clearcoat;', 'material.clearcoat = clearcoat * fin.z;');
    };
    mat.customProgramCacheKey = () => (decal ? 'jet-decal' : 'jet-skin');
  }

  /** Cúpula: baño dorado que se vuelve espejo de canto, con un velo irisado y borde más denso. */
  private canopy(m: THREE.MeshPhysicalMaterial) {
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aJet; varying vec3 vJ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvJ = aJet;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vJ;\n' + NOISE)
        .replace('#include <opaque_fragment>', `float cf = 1. - saturate(abs(dot(normal, normalize(vViewPosition)))); float f3 = cf * cf * cf; float th = cf * 5.2 + jn(vJ * 1.3) * .8;
vec3 film = .5 + .5 * cos(vec3(0., 2.1, 4.2) + th * 2.); outgoingLight = outgoingLight * mix(vec3(1.), vec3(1.10, .97, .72), .55) + film * f3 * .045 * dot(outgoingLight, vec3(.4)); diffuseColor.a = clamp(mix(.30, .94, f3) + .05 * smoothstep(.55, .8, jn(vec3(vJ.x * 1.2, vJ.y * 14., vJ.z * 14.))) * cf, 0., 1.);
#include <opaque_fragment>`);
    }; m.customProgramCacheKey = () => 'jet-canopy';
  }
  /** Metal caliente: colores de revenido por anillos y brillo que sube con la poscombustión. */
  private hot(m: THREE.MeshStandardMaterial) {
    m.onBeforeCompile = (s) => {
      s.uniforms.uHeat = this.u.uHeat; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aJet; varying vec3 vJ, vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvJ = aJet; vR = mat3(modelViewMatrix) * vec3(0., aJet.yz);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHeat; varying vec3 vJ, vR;\n' + NOISE)
        .replace('#include <color_fragment>', `#include <color_fragment>
float hx = vJ.x + (jn(vec3(vJ.x * 2., vJ.yz * 9.)) - .5) * .30; float hb = smoothstep(3.6, 5.1, hx); vec3 temper = mix(mix(vec3(.62, .47, .30), vec3(.40, .28, .46), smoothstep(.15, .5, hb)), vec3(.24, .32, .47), smoothstep(.5, .95, hb)); float ang = atan(vJ.z, vJ.y);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * temper * 2.1, .55 * smoothstep(3.3, 3.8, vJ.x)); diffuseColor.rgb *= .78 + .34 * jn(vec3(vJ.x * 1.4, ang * 14., 3.));`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float in1 = mix(.012 * smoothstep(4.2, 5.1, vJ.x), 1., smoothstep(.06, -.06, dot(normalize(vR), normalize(vViewPosition)))); /* solo la cara interior arde */ totalEmissiveRadiance += mix(vec3(1., .20, .035), vec3(1., .55, .20), uHeat) * uHeat * uHeat * in1 * (.8 + .4 * jn(vec3(ang * 9., vJ.x * 3., 1.))) * 2.6; }`);
    }; m.customProgramCacheKey = () => 'jet-hot';
  }

  async load(loader: GLTFLoader, first: string, finish: Finish) {
    const [gltf, nrm, ao, p] = await Promise.all([loader.loadAsync(this.base + 'models/f16.glb'), this.tex('models/skin-normal.webp', false), this.tex('models/skin-ao.webp', false), this.paint(first, finish)]);
    this.a = this.b = p; this.current = first;
    const skin = (o: Partial<THREE.MeshPhysicalMaterialParameters> = {}) => {
      const m = new THREE.MeshPhysicalMaterial({ map: p.map, normalMap: nrm, normalScale: new THREE.Vector2(0.8, 0.8), aoMap: ao, aoMapIntensity: 1, roughness: 1, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.3, side: THREE.DoubleSide, ...o });
      this.inject(m, false); this.skins.push(m); return m;
    };
    gltf.scene.updateMatrixWorld(true); { const inv = gltf.scene.matrixWorld.clone().invert(), M = new THREE.Matrix4(), v = new THREE.Vector3(); gltf.scene.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const g = (m.geometry = m.geometry.clone()), p = g.getAttribute('position'), a = new Float32Array(p.count * 3); M.multiplyMatrices(inv, m.matrixWorld); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(M).toArray(a, i * 3); g.setAttribute('aJet', new THREE.BufferAttribute(a, 3)); }); }
    const mats: Record<string, THREE.Material> = {
      skin: skin(),
      gear: new THREE.MeshStandardMaterial({ map: p.map, roughness: 0.62, metalness: 0.15, side: THREE.DoubleSide }),
      engine: new THREE.MeshStandardMaterial({ map: p.map, roughness: 0.38, metalness: 0.85, side: THREE.DoubleSide }),
      decal: new THREE.MeshStandardMaterial({ map: p.map, transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0x4a3a1c, transparent: true, opacity: 0.42, roughness: 0.03, metalness: 0, envMapIntensity: 2.4, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1 }),
      glassInner: new THREE.MeshBasicMaterial({ visible: false }),
    };
    this.inject(mats.decal, true); this.canopy(mats.glass as THREE.MeshPhysicalMaterial); this.hot(mats.engine as THREE.MeshStandardMaterial);
    this.gearMat = mats.gear as THREE.MeshStandardMaterial; this.engineMat = mats.engine as THREE.MeshStandardMaterial;
    this.root.add(gltf.scene);
    const nodes: THREE.Object3D[] = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.children.slice().forEach((n) => nodes.push(n));
    for (const n of nodes) {
      const name = (n.userData.name as string) || n.name;
      n.updateMatrix(); n.matrixAutoUpdate = false;
      this.entries.push({ node: n, rig: rigFor(name), base: n.matrix.clone() }); this.named.set(name, n);
      n.traverse((o) => {
        const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
        const src = mesh.material as THREE.MeshStandardMaterial;
        mesh.castShadow = !/glass|decal|light/.test(src.name); mesh.receiveShadow = mesh.castShadow;
        if (mats[src.name]) mesh.material = mats[src.name];
        else if (src.name.startsWith('light_')) {
          const col = /Red/.test(src.name) ? 0xff2a1a : /Green/.test(src.name) ? 0x22ff77 : /Strobe/.test(src.name) ? 0xff5540 : /Formation/.test(src.name) ? 0xb8ff9a : 0xffffff;
          const m = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.5, roughness: 0.3 }); mesh.material = m; this.lights.push({ m, blink: /Strobe/.test(src.name) });
        } else if (/nozzle/.test(src.name)) { src.envMapIntensity = 1.3; this.hot(src); }
        if (/^Canopy(Forward|Back)Outside$/.test(name)) { mesh.material = mats.glass; mesh.castShadow = mesh.receiveShadow = false; }
        if (mesh.material === mats.glass) mesh.renderOrder = 5;
        if (mesh.material === mats.decal) mesh.renderOrder = 2;
        if (mesh.material === mats.glassInner) mesh.visible = false;
        if (/^FanR/.test(name)) this.fans.push(mesh);
      });
    }
    this.show(/^GE_/, false); this.show(/^STORE_/, false);
    this.apply(p, p);
    const core = engineCore(); core.name = 'ENGINE_CORE'; core.matrixAutoUpdate = false; gltf.scene.add(core);
    this.entries.push({ node: core, rig: rigFor('ENGINE_CORE'), base: new THREE.Matrix4() }); this.named.set('ENGINE_CORE', core);
    this.burner = new Burner(); this.root.add(this.burner.group);
    this.update(0, 0, true);
  }
  glass!: THREE.MeshPhysicalMaterial; private gearMat!: THREE.MeshStandardMaterial; private engineMat!: THREE.MeshStandardMaterial;

  private stowed = { front: false, brace: false, main: false };
  show(re: RegExp, on: boolean) { this.named.forEach((n, k) => { if (re.test(k)) n.visible = on; }); }
  nozzle(kind: 'PW' | 'GE') { this.show(/^PW_/, kind === 'PW'); this.show(/^GE_/, kind === 'GE'); }

  private apply(a: Paint, b: Paint) {
    this.skins.forEach((m) => { m.map = a.map; }); this.u.mapB.value = b.map; this.u.decalA.value = a.decal; this.u.decalB.value = b.decal;
    this.u.fA.value.set(a.finish.gloss, a.finish.metal, a.finish.coat); this.u.fB.value.set(b.finish.gloss, b.finish.metal, b.finish.coat);
    this.a = a; this.b = b;
  }
  /** Cambia la pintura con un barrido desde la nariz hasta la tobera. */
  async setLivery(id: string, finish: Finish, instant = false) {
    this.current = id; const p = await this.paint(id, finish); if (this.current !== id || !this.a) return;
    if (this.u.uMode.value > 0.5) { this.apply(this.a, p); return; }
    if (instant) { this.apply(p, p); this.u.uSweep.value = -99; this.sweeping = false; return; }
    if (this.sweeping) this.apply(this.b!, p); else this.apply(this.a, p);
    this.u.uSweep.value = -8.6; this.sweeping = true;
  }
  /** Comparador: izquierda y derecha de la pantalla con pinturas distintas. */
  async compare(left: [string, Finish] | null, right?: [string, Finish]) {
    if (!left || !right) { if (this.u.uMode.value) { this.u.uMode.value = 0; this.apply(this.b!, this.b!); this.u.uSweep.value = -99; } return; }
    const [a, b] = await Promise.all([this.paint(...left), this.paint(...right)]);
    this.sweeping = false; this.u.uMode.value = 1; this.apply(a, b); this.current = right[0];
  }

  update(dt: number, time: number, snap = false) {
    const k = (rate: number) => (snap ? 1 : 1 - Math.exp(-dt * rate));
    const s = this.state, g = this.target;
    for (const key in g) {
      const q = key as keyof JetState;
      // el tren y la cúpula se mueven a velocidad constante, como los actuadores reales
      if (!snap && (q === 'gear' || q === 'canopy')) { const v = dt / (q === 'gear' ? 2.6 : 3.2); s[q] += THREE.MathUtils.clamp(g[q] - s[q], -v, v); }
      else s[q] += (g[q] - s[q]) * k(q === 'explode' ? 2.2 : 4.5);
    }
    for (const e of this.entries) if (pose(e.rig, s, this.delta)) { e.node.matrix.multiplyMatrices(this.delta, e.base); e.node.matrixWorldNeedsUpdate = true; }
    // recogido, el tren del modelo cruza el conducto de aire y se vería desde el frente; en el despiece sí se enseña
    const out = s.explode > 0.02; if (this.stowed.front !== (this.stowed.front = !out && s.gear < 0.14)) this.show(/^Front(Tire|LowerStrut|UpperStrut)$/, !this.stowed.front); if (this.stowed.brace !== (this.stowed.brace = !out && s.gear < 0.7)) this.show(/^(FrontAftStrut|(Left|Right)UpperMainStrut)$/, !this.stowed.brace); if (this.stowed.main !== (this.stowed.main = !out && s.gear < 0.02)) this.show(/^(Left|Right)(MainTire|InnerStrut|Outer\w+Strut|LowerMainStrut)$/, !this.stowed.main);
    if (this.sweeping) {
      this.u.uSweep.value += dt * 9.5;
      if (this.u.uSweep.value > 6.5) { this.sweeping = false; this.apply(this.b!, this.b!); this.u.uSweep.value = -99; this.gearMat.map = this.engineMat.map = this.b!.map; }
    }
    this.root.updateMatrixWorld(); this.u.uInv.value.copy(this.root.matrixWorld).invert();
    const core = this.named.get('ENGINE_CORE'); if (core) core.visible = s.explode > 0.02;
    this.lights.forEach((l) => { l.m.emissiveIntensity = l.blink ? (time % 1.3 < 0.09 ? 14 : 0.1) : 1.6; });
    this.u.uHeat.value = s.burner; this.burner?.update(s.burner, time, s.explode);
  }
}

/** Motor simplificado para el despiece: silueta de turbofán de postcombustión, sin pretensión de detalle interno. */
function engineCore() {
  const g = new THREE.Group();
  const prof: [number, number][] = [[-1.75, 0.02], [-1.75, 0.44], [-1.6, 0.46], [-1.05, 0.45], [-1.0, 0.41], [-0.35, 0.385], [-0.3, 0.42], [-0.22, 0.42], [-0.18, 0.36], [0.5, 0.36], [0.55, 0.4], [0.62, 0.4], [0.68, 0.43], [1.5, 0.45], [1.55, 0.48], [1.63, 0.48]];
  const mat = new THREE.MeshStandardMaterial({ color: 0x8d8f90, metalness: 0.92, roughness: 0.36, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardMaterial({ color: 0x4a4b4c, metalness: 0.8, roughness: 0.5 });
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([x, r]) => new THREE.Vector2(r, x)), 72), mat); body.rotation.z = -Math.PI / 2; g.add(body);
  for (const x of [-1.32, -0.68, 0.02, 0.28, 0.95, 1.22]) { const r = new THREE.Mesh(new THREE.TorusGeometry(x < -1 ? 0.462 : x < 0.5 ? 0.4 : 0.45, 0.012, 10, 72), dark); r.rotation.y = Math.PI / 2; r.position.x = x; g.add(r); }
  const pipe = (a: number, x0: number, x1: number, r: number) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, x1 - x0, 8), dark); m.rotation.z = Math.PI / 2; m.position.set((x0 + x1) / 2, Math.cos(a) * r, Math.sin(a) * r); g.add(m); };
  for (let i = 0; i < 13; i++) pipe(i * 0.61 + 1.9, -0.95 + (i % 3) * 0.12, 0.5 + (i % 4) * 0.22, 0.43 + (i % 2) * 0.02);
  const gb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.34), dark); gb.position.set(-0.55, -0.47, 0); g.add(gb);
  g.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  const wrap = new THREE.Group(); g.position.x = 1.35; wrap.add(g); return wrap;
}

/** Penacho de postcombustión con discos de Mach. */
export class Burner {
  group = new THREE.Group(); light = new THREE.PointLight(0xff8a4a, 0, 14, 1.8);
  private u = { t: { value: 0 }, k: { value: 0 }, D: { value: 0 } }; /** A pleno sol el penacho casi no se ve: 0 noche, 1 día. */ set daylight(v: number) { this.u.D.value = v; }
  private glow: THREE.Mesh;
  constructor() {
    const L = 5.2;
    const geo = new THREE.CylinderGeometry(1, 1, 1, 40, 48, true); geo.rotateZ(-Math.PI / 2); geo.translate(0.5, 0, 0);
    const mk = (r: number, gain: number, col: THREE.Vector3) => new THREE.Mesh(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { ...this.u, R: { value: r }, L: { value: L }, G: { value: gain }, col: { value: col } },
      vertexShader: `uniform float R,L,k,t; varying float x,ax; varying vec3 vN,vV; void main(){ x=position.x; ax=abs(normalize(normalMatrix*vec3(1.,0.,0.)).z); float w=R*(1.-.62*smoothstep(0.,1.,x))*(1.+.07*sin(x*34.-1.2)*(1.-x))*(1.+.012*sin(t*61.+x*40.)); vec3 p=vec3(x*L*mix(.25,1.,k), position.yz*w); vec4 mv=modelViewMatrix*vec4(p,1.); vN=normalize(normalMatrix*vec3(0.,position.yz)); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform float t,k,G,D,R; uniform vec3 col; varying float x,ax; varying vec3 vN,vV; ${NOISE} void main(){ float f=pow(abs(dot(normalize(vN),normalize(vV))),1.6);
float ph=x*46.-1.2, dia=pow(.5+.5*cos(ph),3.), core=pow(f,2.2); float d=(dia*mix(.55,1.35,core)+.35*pow(.5+.5*cos(ph+3.14),6.)*(1.-core))*exp(-x*3.4); float n=jn(vec3(x*11.-t*17.,vN.y*2.6+t*2.,vN.z*2.6))*.6+jn(vec3(x*30.-t*38.,vN.yz*6.))*.4;
float a=f*(exp(-x*2.6)*.75+d*.75)*(1.-x)*k*G; a*=mix(1.,.45+1.1*n,smoothstep(.05,.6,x)); a*=.95+.05*sin(t*47.+x*21.); a*=mix(1.,.5*(1.-.86*smoothstep(.55,.98,ax)),D); vec3 c=mix(mix(col,vec3(1.,.52,.3),D*.75),vec3(1.,.82,.62),clamp(d*1.1,0.,1.)); c=mix(c,vec3(.45,.55,1.),(1.-smoothstep(.0,.16,x))*(1.-core)*.6*(1.-D*.5)); gl_FragColor=vec4(c*a,a); }`,
    }));
    const outer = mk(0.4, 0.9, new THREE.Vector3(1, 0.36, 0.16)); const inner = mk(0.24, 1.7, new THREE.Vector3(0.62, 0.55, 1));
    this.glow = new THREE.Mesh(new THREE.CircleGeometry(0.4, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: this.u, vertexShader: 'varying vec2 p; void main(){p=position.xy/.4;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k,t; varying vec2 p; void main(){float r=length(p);float a=atan(p.y,p.x);float s=.75+.25*sin(a*24.);vec3 c=mix(vec3(1.,.9,.7),vec3(1.,.35,.1),smoothstep(.1,1.,r));gl_FragColor=vec4(c*k*s*(1.-smoothstep(.75,1.,r))*2.4,k);}' }));
    this.glow.rotation.y = Math.PI / 2; this.glow.position.x = 4.45;
    this.group.add(outer, inner, this.glow, this.light); outer.position.x = inner.position.x = 5.25; this.light.position.x = 6.2;
    [outer, inner, this.glow].forEach((m) => { m.frustumCulled = false; m.renderOrder = 8; });
  }
  update(k: number, time: number, explode: number) { this.u.k.value = k; this.u.t.value = time; this.group.visible = k > 0.01 && explode < 0.05; this.light.intensity = k * (26 + Math.sin(time * 53) * 3); }
}
