import * as THREE from 'three';
import type { Lugar } from '@/data/lugares';
import { RUNWAY, SIZE, Terrain } from './terrain';
interface Meta { pista: number; centro: [number, number]; foto: [number, number, number]; max: number }
export async function bitmap(url: string) { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); }

/** Lugar real: relieve medido, imagen aérea en dos escalas y agua, con detalle propio de cerca. */
export class Place extends Terrain {
  meta!: Meta; photo!: { far: THREE.Texture; near: THREE.Texture }; time = { value: 0 }; /** giro del mapa (coseno, seno) cuando el espectáculo lo orienta hacia el público */ turn = { value: new THREE.Vector2(1, 0) };
  constructor(private high: boolean, public l: Lugar) { super(high); }
  async build(progress: (p: number) => void) {
    const d = `/lugares/${this.l.datos}/`, m = this.high ? '' : '-m'; let k = 0; const step = <X,>(p: Promise<X>) => p.then((x) => { progress((++k / 4) * 0.75); return x; });
    const [meta, alto, lejos, cerca] = await Promise.all([step(fetch(d + 'lugar.json').then((r) => { if (!r.ok) throw new Error(`lugar ${this.l.id}: ${r.status}`); return r.json() as Promise<Meta>; })), step(bitmap(d + 'alto.webp')), step(bitmap(`${d}lejos${m}.webp`)), step(bitmap(`${d}cerca${m}.webp`))]);
    this.meta = meta; RUNWAY.y = meta.pista; this.c.set(...meta.centro);
    const N = alto.width, n = this.n, q = N / n; const cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d', { willReadFrequently: true })!; x.drawImage(alto, 0, 0); alto.close(); const px = x.getImageData(0, 0, N, N).data; cv.width = 0;
    const h = (this.data = new Float32Array(n * n)); const w = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let a = 0, b = 0; for (let v = 0; v < q; v++) for (let u = 0; u < q; u++) { const o = ((j * q + v) * N + i * q + u) * 4; a += px[o] * 256 + px[o + 1]; b += px[o + 2]; } h[j * n + i] = a / (4 * q * q); w[j * n + i] = b / (q * q); }
    progress(0.85); await new Promise((r) => setTimeout(r));
    const s = SIZE / n, nd = new Uint8Array(n * n * 4); const at = (i: number, j: number) => h[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const dx = (at(i - 1, j) - at(i + 1, j)) / (2 * s), dz = (at(i, j - 1) - at(i, j + 1)) / (2 * s), L = 1 / Math.hypot(dx, 1, dz), c = at(i, j), cv2 = (at(i - 3, j) + at(i + 3, j) + at(i, j - 3) + at(i, j + 3)) / 4 - c, o = (j * n + i) * 4; nd[o] = (dx * L * 0.5 + 0.5) * 255; nd[o + 1] = (dz * L * 0.5 + 0.5) * 255; nd[o + 2] = Math.min(255, Math.max(0, 200 - cv2 * 1.3)); nd[o + 3] = w[j * n + i]; }
    const tex = (b: ImageBitmap, wrap: THREE.Wrapping) => { const t = new THREE.Texture(b); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = t.wrapT = wrap; t.anisotropy = this.high ? 12 : 4; t.needsUpdate = true; return t; };
    this.photo = { far: tex(lejos, THREE.MirroredRepeatWrapping), near: tex(cerca, THREE.ClampToEdgeWrapping) };
    this.surface(nd, { uFar: { value: this.photo.far }, uNear: { value: this.photo.near }, uF: { value: new THREE.Vector3(...meta.foto) }, uRock: { value: this.l.roca }, uT: this.time, uTurn: this.turn }); progress(1);
  }
  protected ground(s: THREE.WebGLProgramParametersWithUniforms, uni: string) {
    const Z = SIZE.toFixed(1);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
${uni} uniform sampler2D uFar,uNear; uniform vec3 uF; uniform float uRock,uT; uniform vec2 uTurn; varying vec2 vXZ; varying float vRaw;
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.5+ns(p*2.13+7.)*.27+ns(p*4.31+3.)*.15+ns(p*8.7)*.08;}
vec2 wave(vec2 p,float t){ return vec2(ns(p+vec2(t,t*.6))-ns(p-vec2(t*.7,-t)+19.),ns(p.yx*1.1+vec2(-t*.8,t)+7.)-ns(p.yx*.9-vec2(t,t*.4)+41.)); } float wet=0.,cliff=0.,leaf=0.;`)
      .replace('#include <map_fragment>', `vec2 st=(vXZ-uC)/${Z}+.5; vec4 nm=texture2D(uNm,st); vec3 wn=vec3(nm.r*2.-1.,0.,nm.g*2.-1.); vec2 mq=mod(floor(st),2.); wn.xz*=1.-2.*mq; wn.y=sqrt(max(.02,1.-dot(wn.xz,wn.xz)));
float dist=length(vViewPosition), slope=1.-wn.y; vec3 c=texture2D(uFar,st).rgb; vec2 q=(vXZ-uF.xy)/uF.z+.5; vec2 ed=min(q,1.-q); float inn=smoothstep(0.,.06,min(ed.x,ed.y)); if(inn>0.) c=mix(c,texture2D(uNear,clamp(q,0.,1.)).rgb,inn);
wet=smoothstep(.35,.65,nm.a)*(1.-smoothstep(.04,.12,slope));
// de cerca la foto se queda corta: copas de árbol donde es verde, grano donde no
leaf=smoothstep(.0,.035,c.g-max(c.r,c.b))*(1.-wet); float near=1.-smoothstep(700.,5200.,dist); float tree=near>0.?ns(vXZ/7.5)*.62+ns(vXZ/2.9)*.38:.5; float grain=near>0.?fb(vXZ/5.):.5; c*=1.+near*mix((grain-.5)*.42,(tree-.5)*1.25,leaf);
cliff=smoothstep(.2,.46,slope)*uRock*(1.-wet); if(cliff>0.){ vec2 tw=pow(abs(wn.zx),vec2(4.)); tw/=tw.x+tw.y+1e-4; vec2 pa=vec2(vXZ.x,vRaw), pb=vec2(vXZ.y,vRaw); float cr=tw.x*fb(pa/vec2(46.,230.))+tw.y*fb(pb/vec2(46.,230.)); float fi=dist<7000.?tw.x*fb(pa/vec2(9.,34.))+tw.y*fb(pb/vec2(9.,34.)):.5; float ly=.5+.5*sin(vRaw*.075+cr*5.); vec3 rock=mix(vec3(.25,.165,.125),vec3(.50,.385,.30),cr*.75+ly*.25)*mix(.62,1.3,fi); rock=mix(rock,vec3(.10,.085,.075),smoothstep(.56,.74,cr)*.7); c=mix(c,rock,cliff*mix(.55,.92,smoothstep(.3,.6,slope))); }
c*=mix(.66,1.08,nm.b); vec3 deep=mix(vec3(.010,.040,.055),c*.42,.5); c=mix(c,deep,wet); diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.95,.8,leaf),.13,wet);')
      .replace('#include <normal_fragment_maps>', `vec3 bn=wn; float am=1.-smoothstep(300.,4200.,dist); bn.xz+=(vec2(tree,ns(vXZ/7.5+31.))-.5)*am*leaf*1.1+(vec2(fb(vXZ/9.+3.),fb(vXZ/9.+31.))-.5)*am*cliff*1.4; if(wet>0.){ float wa=1.-smoothstep(1500.,16000.,dist); vec2 wv=wave(vXZ/46.,uT*.10)*.05+wave(vXZ/11.,uT*.28)*.045*wa+(dist<1800.?wave(vXZ/2.6,uT*.7)*.05*(1.-dist/1800.):vec2(0.)); bn=mix(bn,vec3(wv.x,1.,wv.y),wet); } bn=vec3(bn.x*uTurn.x+bn.z*uTurn.y,bn.y,bn.z*uTurn.x-bn.x*uTurn.y); normal=normalize((viewMatrix*vec4(normalize(bn),0.)).xyz);`);
  }
  dispose() { super.dispose(); this.photo?.far.dispose(); this.photo?.near.dispose(); }
}
