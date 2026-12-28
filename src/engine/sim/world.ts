import * as THREE from 'three';
import { RUNWAY } from './terrain';
/** Dirección hacia el sol: media tarde, detrás y a la izquierda del rumbo de despegue. */
export const SUN = new THREE.Vector3(0.62, 0.42, 0.66).normalize();
const v3 = (v: THREE.Vector3) => `vec3(${v.toArray().map((n) => n.toFixed(4)).join(',')})`;
export const SKY_GLSL = `const vec3 SUN=${v3(SUN)};
vec3 skyCol(vec3 d){ float h=max(d.y,0.); float s=max(dot(d,SUN),0.); vec3 c=mix(vec3(.62,.70,.76),vec3(.20,.38,.66),pow(smoothstep(0.,.42,h),.62)); c=mix(c,vec3(.075,.17,.40),smoothstep(.25,1.,h)); float hz=exp(-h*7.); c+=vec3(.42,.25,.09)*pow(s,5.)*hz; c+=vec3(.5,.36,.2)*pow(s,40.)*.6; return c; }`;
/** Perspectiva aérea: la bruma toma el color del cielo en la dirección en que se mira. */
export function installHaze() {
  const C = THREE.ShaderChunk as Record<string, string>; if (C.__haze) return; C.__haze = '1';
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vHaze;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vec4 hz4=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n hz4=instanceMatrix*hz4;\n#endif\n vHaze=(modelMatrix*hz4).xyz-cameraPosition;\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; varying vec3 vHaze; uniform float fogDensity;\n${SKY_GLSL}\n#endif`;
  C.fog_fragment = '#ifdef USE_FOG\n float hd=length(vHaze); vec3 hv=vHaze/hd; float hf=1.-exp(-pow(hd*fogDensity,1.15)); gl_FragColor.rgb=mix(gl_FragColor.rgb,skyCol(normalize(vec3(hv.x,max(hv.y,.0)+.015,hv.z)))*fogColor,hf);\n#endif';
}
export function makeSky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }', fragmentShader: `varying vec3 d;${SKY_GLSL}
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);} float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);} float f2(vec2 p){return n2(p)*.5+n2(p*2.1+3.)*.25+n2(p*4.3)*.15+n2(p*9.)*.1;}
void main(){ vec3 v=normalize(d); vec3 c=skyCol(v); if(v.y>.02){ vec2 q=v.xz/(v.y+.12); float w=f2(q*vec2(.9,2.6)+f2(q*.7)*1.6); float a=smoothstep(.5,.86,w)*smoothstep(.03,.3,v.y)*.5; c=mix(c,vec3(.95,.93,.9)*(.9+.5*pow(max(dot(v,SUN),0.),6.)),a); } float s=dot(v,SUN); c+=vec3(1.,.86,.62)*(smoothstep(.99985,.99993,s)*30.+pow(max(s,0.),900.)*2.); gl_FragColor=vec4(c,1.); 
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }));
  m.frustumCulled = false; m.renderOrder = -100; return m;
}

/** Cúmulos: grupos de láminas suaves orientadas a la cámara que se repiten alrededor del avión. */
export class Clouds {
  mesh: THREE.Mesh; private u = { uP: { value: new THREE.Vector3() }, map: { value: null as THREE.Texture | null } };
  constructor(count: number) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = Math.pow(r(), 0.7) * 34, R = 12 + r() * 20; const g = x.createRadialGradient(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 0, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, R); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
    this.u.map.value = new THREE.CanvasTexture(c); const g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    const P: number[] = [], Q: number[] = []; for (let k = 0; k < count; k++) { const cx = r() * 44000, cz = r() * 44000, cy = 2350 + r() * 260, size = 0.55 + r() * 1.1; const n = 9 + Math.floor(r() * 7); for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 900 * size; const up = Math.pow(1 - d / (950 * size), 1.2) * r() * 620 * size; P.push(cx + Math.cos(a) * d, cy + up, cz + Math.sin(a) * d * 0.8); Q.push((420 + r() * 460) * size, r() * 6.28, up / (620 * size)); } }
    g.setAttribute('ip', new THREE.InstancedBufferAttribute(new Float32Array(P), 3)); g.setAttribute('iq', new THREE.InstancedBufferAttribute(new Float32Array(Q), 3)); g.instanceCount = P.length / 3;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `uniform vec3 uP; attribute vec3 ip,iq; varying vec2 v; varying float k,dd,ly; varying vec3 vd; void main(){ v=uv; k=iq.z; vec3 c=ip; c.xz=mod(c.xz-uP.xz+22000.,44000.)-22000.; c.y-=uP.y; vec4 mv=viewMatrix*vec4(c,1.); vec2 p=position.xy; float a=iq.y; p=mat2(cos(a),sin(a),-sin(a),cos(a))*p; mv.xy+=p*iq.x*vec2(1.,.72); ly=p.y; dd=length(mv.xyz); vd=c-cameraPosition; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec2 v; varying float k,dd,ly; varying vec3 vd; ${SKY_GLSL} void main(){ float a=texture2D(map,v).a; a=smoothstep(.04,.9,a)*.8; a*=smoothstep(120.,700.,dd)*(1.-smoothstep(17000.,21500.,dd)); if(a<.01) discard; vec3 d=normalize(vd); float s=max(dot(d,SUN),0.); vec3 c=mix(vec3(.50,.56,.65),vec3(1.12,1.05,.96),clamp(k*.8+ly*1.1+.42,0.,1.)); c+=vec3(.5,.4,.25)*pow(s,8.)*(1.-a); float f=1.-exp(-pow(dd*3.2e-5,1.15)); c=mix(c,skyCol(normalize(vec3(d.x,max(d.y,0.)+.015,d.z))),f); gl_FragColor=vec4(c,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20;
  }
  /** desplazamiento vertical de la capa, para lugares altos */ lift = 0;
  update(p: THREE.Vector3) { this.u.uP.value.copy(p); this.u.uP.value.y -= this.lift; }
}

function textTex(t: string) { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.font = '800 210px Arial Narrow, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.save(); x.translate(64, 134); x.scale(0.5, 1.1); x.fillText(t, 0, 0); x.restore(); const k = new THREE.CanvasTexture(c); k.anisotropy = 8; return k; }
/** Base aérea: pista 03/21 de 3000 × 46 m a lo largo del eje x, calle de rodaje, plataforma y edificios. */
export function makeBase() {
  const g = new THREE.Group(); g.position.y = RUNWAY.y;
  const asphalt = (w: number, l: number, runway: boolean, line = true) => { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -60 }); m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position.xy;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vP; float hh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);} float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);} float bx(float v,float a,float b){float w=fwidth(v)+.001;return smoothstep(a-w,a+w,v)*(1.-smoothstep(b-w,b+w,v));}`)
      .replace('#include <map_fragment>', `float n=nn(vP*.12)*.5+nn(vP*.9)*.3+nn(vP*7.)*.2; vec3 c=vec3(${runway ? '.115,.115,.118' : '.21,.205,.195'})*(.75+.5*n); float ax=abs(vP.x), ay=abs(vP.y); float mk=0.;
${runway ? `float e=1500.-ax; mk=bx(ay,-.2,.46)*step(.42,fract(ax/61.))*step(120.,e); mk=max(mk,bx(ay,21.,21.9)); float t=bx(e,6.,52.); mk=max(mk,t*bx(fract(ay/3.6),.25,.75)*step(1.8,ay)*step(ay,20.)); mk=max(mk,bx(e,300.,345.)*bx(ay,8.,16.)); for(int i=0;i<4;i++){ float q=150.+float(i)*(i<1?0.:150.)+(i>0?150.:0.); mk=max(mk,bx(e,q,q+22.)*bx(ay,7.,7.+7.2-float(i)*1.6)*step(.35,fract(ay/2.4))); } float rub=exp(-pow((ax-1130.)/210.,2.))*exp(-ay*ay/36.)*(.5+.5*nn(vP*vec2(.02,3.))); c*=1.-rub*.62;` : line ? 'mk=bx(ay,-.1,.16)*.9;' : 'mk=0.;'}
c=mix(c,${runway ? 'vec3(.62)' : 'vec3(.62,.44,.06)'}*(.72+.35*n),mk*.88); diffuseColor.rgb=c;`); }; const p = new THREE.Mesh(new THREE.PlaneGeometry(l, w, 40, 1), m); p.rotation.x = -Math.PI / 2; p.receiveShadow = true; return p; };
  const add = (o: THREE.Mesh, x: number, y: number, z: number) => { o.position.set(x, y, z); g.add(o); return o; };
  add(asphalt(46, 3000, true), 0, 0.02, 0); add(asphalt(23, 3000, false), 0, 0.01, -190); for (const x of [-1488, -500, 500, 1488]) { const c = add(asphalt(23, 190, false), x, 0.005, -95); c.rotation.z = Math.PI / 2; } add(asphalt(190, 900, false, false), 150, 0.008, -300);
  const nums: THREE.MeshStandardMaterial[] = []; for (const [t, x, r] of [['03', 1418, 1], ['21', -1418, -1]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(13, 20), new THREE.MeshStandardMaterial({ map: textTex(t), transparent: true, color: 0x9a9a9a, roughness: 1, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -90 })); m.rotation.set(-Math.PI / 2, 0, r * Math.PI / 2); add(m, x, 0.04, 0); nums.push(m.material); }
  // hangares y torre
  const wall = new THREE.MeshStandardMaterial({ color: 0xa99c86, roughness: 0.9 }), roof = new THREE.MeshStandardMaterial({ color: 0x8b9094, roughness: 0.55, metalness: 0.4 }), dark = new THREE.MeshStandardMaterial({ color: 0x23282c, roughness: 0.6 }); const cast = (m: THREE.Mesh) => { m.castShadow = m.receiveShadow = true; return m; };
  const arc = new THREE.CylinderGeometry(20, 20, 46, 28, 1, false, -Math.PI / 2, Math.PI); arc.rotateX(-Math.PI / 2); arc.scale(1, 0.62, 1);
  for (let i = 0; i < 9; i++) { const x = -230 + i * 92; add(cast(new THREE.Mesh(arc, roof)), x, 0, -430); add(new THREE.Mesh(new THREE.BoxGeometry(27, 8, 0.6), dark), x, 4, -406.9); }
  for (let i = 0; i < 6; i++) add(cast(new THREE.Mesh(new THREE.BoxGeometry(50 + (i % 3) * 18, 8 + (i % 2) * 5, 26), wall)), -260 + i * 150, 5, -500 - (i % 2) * 50);
  add(cast(new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.4, 32, 12), wall)), 640, 16, -330); add(cast(new THREE.Mesh(new THREE.CylinderGeometry(7.4, 5.4, 6, 8), dark)), 640, 35, -330); add(cast(new THREE.Mesh(new THREE.CylinderGeometry(7.8, 7.8, 0.8, 8), roof)), 640, 38.4, -330);
  // luces de borde y PAPI
  const pts: number[] = [], col: number[] = []; for (let x = -1500; x <= 1500; x += 60) for (const z of [-24.500, 24.500]) { pts.push(x, 0.5, z); col.push(1, 0.92, 0.72); } for (let z = -21; z <= 21; z += 3) { pts.push(1503, 0.5, z, -1503, 0.5, z); col.push(0.2, 1, 0.5, 1, 0.15, 0.1); } for (let i = 1; i < 16; i++) for (const z of [-6, 0, 6]) { pts.push(1500 + i * 30, 0.6, z); col.push(1, 0.95, 0.85); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const lights = new THREE.Points(bg, new THREE.PointsMaterial({ size: 3.2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.85, fog: false })); g.add(lights);
  const papi: THREE.Mesh[] = []; for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); add(m, 1200, 0.9, 40 + i * 9); papi.push(m); }
  const w = new THREE.Vector3();
  return { group: g, /** número de la cabecera de despegue; la otra es la opuesta */ numbers(t: string) { const o = String(((Number(t) + 17) % 36) + 1).padStart(2, '0'); [t, o].forEach((q, i) => { nums[i].map?.dispose(); nums[i].map = textTex(q); nums[i].needsUpdate = true; }); }, papi(cam: THREE.Vector3) { papi.forEach((m, i) => { w.copy(m.position); w.y += RUNWAY.y; const dx = cam.x - w.x, h = cam.y - w.y, d = Math.hypot(dx, cam.z - w.z); const a = (Math.atan2(h, d) * 180) / Math.PI; (m.material as THREE.MeshBasicMaterial).color.setRGB(a > 3.5 - i * 0.33 ? 5 : 5, a > 3.5 - i * 0.33 ? 5 : 0.3, a > 3.5 - i * 0.33 ? 5 : 0.15); m.scale.setScalar(Math.max(0.35, d * 0.0016)); m.visible = dx > 0; }); } };
}

/** Estelas de condensación en las puntas de ala, visibles al tirar fuerte. */
export class Trail {
  mesh: THREE.Mesh; private n = 90; private p: Float32Array; private a: Float32Array; private hist: { x: number; y: number; z: number; k: number }[] = [];
  constructor() { const n = this.n; this.p = new Float32Array(n * 2 * 3); this.a = new Float32Array(n * 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('al', new THREE.BufferAttribute(this.a, 1)); const ix: number[] = []; for (let i = 0; i < n - 1; i++) { const o = i * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } g.setIndex(ix); this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute float al; varying float a; void main(){a=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(vec3(.93,.95,1.),a); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 15; }
  clear() { this.hist = []; }
  /** `tip` en coordenadas del mundo, `cam` también; se dibuja relativo al avión en `o`. */
  update(tip: THREE.Vector3, o: THREE.Vector3, k: number, cam: THREE.Vector3) {
    this.hist.unshift({ x: tip.x, y: tip.y, z: tip.z, k }); if (this.hist.length > this.n) this.hist.pop(); const A = new THREE.Vector3(), T = new THREE.Vector3(), S = new THREE.Vector3(); const h = this.hist; let on = false;
    for (let i = 0; i < this.n; i++) { const c = h[Math.min(i, h.length - 1)], d = h[Math.min(i + 1, h.length - 1)]; A.set(c.x, c.y, c.z); T.set(d.x - c.x, d.y - c.y, d.z - c.z); S.copy(cam).sub(A).cross(T); if (S.lengthSq() < 1e-9) S.set(0, 1, 0); S.normalize().multiplyScalar(0.03 + i * 0.0035); const j = i * 6; this.p[j] = A.x + S.x - o.x; this.p[j + 1] = A.y + S.y - o.y; this.p[j + 2] = A.z + S.z - o.z; this.p[j + 3] = A.x - S.x - o.x; this.p[j + 4] = A.y - S.y - o.y; this.p[j + 5] = A.z - S.z - o.z; const a = c.k * 0.34 * Math.pow(1 - i / this.n, 1.3) * (i < h.length - 1 ? 1 : 0); this.a[i * 2] = this.a[i * 2 + 1] = a; if (a > 0.01) on = true; }
    this.mesh.visible = on; this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.al.needsUpdate = true;
  }
}
