import * as THREE from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Screens } from './screens';
/** Cabina completa con HUD, pantallas y DED dinámicos. La comparten la visita guiada y el simulador. */
export async function buildCockpit(loader: GLTFLoader, base: string, hudGain = 1) {
  const g = await loader.loadAsync(base + 'models/cockpit.glb'); const sc = new Screens(); const grp = new THREE.Group();
  grp.add(g.scene); const swap: Record<string, THREE.Texture> = { SCREEN_MFD_L: sc.tex.left, SCREEN_MFD_R: sc.tex.right };
  const drop: THREE.Object3D[] = [];
  g.scene.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return; const n = m.parent && m.parent !== g.scene && /SCREEN|DED|HUD/.test(m.parent.name) ? m.parent.name : m.name; const mat = m.material as THREE.MeshStandardMaterial;
    m.receiveShadow = true; mat.envMapIntensity = 0.75; if (mat.map) mat.map.anisotropy = 4;
    if (swap[n]) { swap[n].flipY = false; m.material = new THREE.MeshBasicMaterial({ map: swap[n], toneMapped: false, side: THREE.DoubleSide }); }
    if (/SCREEN_HUD|SCREEN_PFD|DED_poly003|DED_poly\.003/.test(n)) drop.push(m);
    if (n === 'HUD_GLASS') m.material = new THREE.MeshPhysicalMaterial({ color: 0x9fd8c0, transparent: true, opacity: 0.07, roughness: 0.02, metalness: 0, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.2 });
  });
  drop.forEach((m) => { m.visible = false; });
  const hud = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshBasicMaterial({ map: sc.tex.hud, color: new THREE.Color(hudGain, hudGain, hudGain), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  hud.position.set(-4.61, 0.775, 0); hud.rotation.y = Math.PI / 2; hud.renderOrder = 9; grp.add(hud);
  const ded = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.0267), new THREE.MeshBasicMaterial({ map: sc.tex.ded, toneMapped: false })); ded.position.set(-4.6545, 0.6625, -0.1295); ded.rotation.set(0, Math.PI / 2, 0); ded.rotation.order = 'YXZ'; ded.rotation.x = -0.24; grp.add(ded);
  const lamp = new THREE.PointLight(0xffe2c0, 0.1, 2, 1.4); lamp.position.set(-3.95, 1.05, 0.12); grp.add(lamp);
  return { group: grp, screens: sc };
}
