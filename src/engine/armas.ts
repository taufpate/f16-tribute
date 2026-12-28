import * as THREE from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { NOISE } from './jet';
import { LOADS, kindOf, type Hung, type LoadId, type StoreId, type StoreKind } from '../data/cargas';
/** Pintura de las armas: tono irregular, roces, grano y brillo rasante, calculados en el propio sombreador. */
function polish(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vJ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvJ = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vJ;\n' + NOISE)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat wn = jn(vJ * 5.), wf = jn(vJ * 90.), ws = jn(vec3(vJ.x * 2., vJ.yz * 40.)); diffuseColor.rgb *= .92 + (wn - .5) * .22 + (wf - .5) * .12 - smoothstep(.62, .92, ws) * .16;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (wn - .5) * .3 + (wf - .5) * .12 - .12, .18, 1.);')
      .replace('#include <opaque_fragment>', 'outgoingLight += vec3(.30, .33, .38) * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.5) * dot(irradiance, vec3(.333)) * .05;\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => 'arma'; m.needsUpdate = true;
}
export interface Mounted { hung: Hung; kind: StoreKind; o: THREE.Group }
/** Cuelga misiles, bombas, tanques y góndolas del avión. Cada pieza va en su propio grupo, listo para soltarse. */
export class Armory {
  private src: Partial<Record<StoreId, THREE.Object3D>> = {}; mounted: Mounted[] = []; load: LoadId = 'limpio';
  async init(loader: GLTFLoader, base = '/') { const g = await loader.loadAsync(`${base}models/armas.glb`); for (const o of [...g.scene.children]) { o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = m.receiveShadow = true; polish((m as THREE.Mesh).material as THREE.MeshStandardMaterial); } }); this.src[o.name as StoreId] = o; } }
  /** Copia nueva de una pieza (comparte geometría). El nodo interno lleva la escala de la malla: no hay que tocarlo. */
  make(id: StoreId) { const o = new THREE.Group(), s = this.src[id]; if (s) o.add(s.clone()); o.name = id; return o; }
  /** Monta una configuración sobre `parent`, que debe tener los ejes del avión. */
  fit(parent: THREE.Object3D, id: LoadId) {
    for (const m of this.mounted) m.o.removeFromParent(); this.load = id;
    this.mounted = (LOADS.find((l) => l.id === id)?.items ?? []).map((h) => { const o = this.make(h.store); o.position.fromArray(h.p); o.quaternion.fromArray(h.q); parent.add(o); return { hung: h, kind: kindOf(h.store), o }; });
  }
  /** Siguiente pieza que se puede soltar de los tipos pedidos, alternando alas para mantener el equilibrio. */
  next(...kinds: StoreKind[]) { const l = this.mounted.filter((m) => kinds.includes(m.kind)); const side = this.mounted.filter((m) => m.kind !== 'fijo').reduce((s, m) => s + Math.sign(m.hung.p[2]), 0); return l.sort((a, b) => (Math.sign(b.hung.p[2]) - Math.sign(a.hung.p[2])) * (side >= 0 ? 1 : -1) || a.hung.p[1] - b.hung.p[1])[0]; }
  /** Quita la pieza de la lista y la devuelve con su posición y giro en el mundo; quien llama se encarga de moverla. */
  release(m: Mounted, scene: THREE.Object3D) { this.mounted = this.mounted.filter((x) => x !== m); scene.attach(m.o); return m; }
}
