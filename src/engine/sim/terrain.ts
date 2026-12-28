import * as THREE from 'three';
/** Mundo de 64 km de lado que se repite en espejo. Alturas en metros sobre el nivel del agua. */
export const SIZE = 65536; export const RUNWAY = { y: 40, half: 1500, w: 23 };
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const P = new Uint8Array(512); { let s = 1974; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); const a = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
function noise(x: number, y: number) {
  const X = Math.floor(x), Y = Math.floor(y); x -= X; y -= Y; const xi = X & 255, yi = Y & 255; const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10);
  const g = (h: number, a: number, b: number) => { const k = h & 7; const p = k < 4 ? a : b, q = k < 4 ? b : a; return (k & 1 ? -p : p) + (k & 2 ? -0.5 * q : 0.5 * q); };
  const A = P[xi] + yi, B = P[xi + 1] + yi; return mix(mix(g(P[A], x, y), g(P[B], x - 1, y), u), mix(g(P[A + 1], x, y - 1), g(P[B + 1], x - 1, y - 1), u), v);
}
const fbm = (x: number, y: number, n: number) => { let a = 0.5, s = 0; for (let i = 0; i < n; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= 0.5; } return s; };
const ridged = (x: number, y: number, n: number) => { let a = 0.55, s = 0, w = 1; for (let i = 0; i < n; i++) { const r = 1 - Math.abs(noise(x, y)) * 1.7; const q = r * r * w; s += q * a; w = Math.min(1, Math.max(0, q * 1.7)); x = x * 2.07 + 5.3; y = y * 2.07 + 11.9; a *= 0.5; } return s; };

/** Eje del cañón, en metros. Empieza al norte de la base y termina en el lago. */
const CTRL: [number, number][] = [[-9000, -5200], [-11200, -6900], [-12100, -9600], [-14600, -10800], [-17000, -9700], [-19200, -11400], [-19400, -14600], [-17200, -16800], [-17900, -19800], [-20800, -21400], [-23800, -20200], [-26200, -21800]];
export const CANYON = new THREE.CatmullRomCurve3(CTRL.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
const LINE = CANYON.getSpacedPoints(160);
const canyonDist = (x: number, z: number) => { let m = 1e12; for (let i = 0; i < 160; i++) { const a = LINE[i], b = LINE[i + 1]; const dx = b.x - a.x, dz = b.z - a.z; const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))); const ex = x - a.x - dx * t, ez = z - a.z - dz * t; const d = ex * ex + ez * ez; if (d < m) m = d; } return Math.sqrt(m); };

function shape(x: number, z: number) {
  const M = smooth(-0.1, 0.24, fbm(x / 21000 + 3.1, z / 21000 - 1.7, 3)); const wx = x + noise(x / 3100, z / 3100) * 700, wz = z + noise(x / 3100 + 40, z / 3100) * 700;
  let h = 70 + fbm(x / 5200, z / 5200, 5) * 230 + Math.pow(ridged(wx / 8200, wz / 8200, 7), 1.55) * 2500 * M;
  if (x < -5000 && x > -31000 && z < -1500 && z > -27000) {
    const d = canyonDist(x, z); if (d < 4200) {
      const k = 1 - smooth(1500, 4200, d); const edge = smooth(-8600, -11000, x) * smooth(-25800, -23600, x); h = mix(h, Math.max(h * 0.8, 470 + fbm(x / 1500, z / 1500, 4) * 190), k * edge);
      const n = noise(x / 260, z / 260) * 55 + noise(x / 90, z / 90) * 16; const e = Math.max(0, d + n); const step = smooth(95, 210, e) * 260 + smooth(250, 330, e) * 210 + smooth(420, 1500, e) * 900; h = Math.min(h, 14 + step - 24 * (1 - smooth(26, 86, d)));
    }
  }
  const lake = 1 - smooth(2600, 6200, Math.hypot(x + 28200, z + 22400)); h = mix(h, -30, lake);
  const f = smooth(2300, 9500, Math.hypot(x * 0.8, z * 1.15)); h = mix(RUNWAY.y, h, f);
  // pasillo de aproximación: el terreno queda por debajo de una senda de 3° en ambas cabeceras
  const lane = (1 - smooth(900, 3600, Math.abs(z))) * (1 - smooth(11000, 15000, Math.abs(x))); return mix(h, Math.min(h, RUNWAY.y + Math.max(0, Math.abs(x) - 2200) * 0.018 + noise(x / 700, z / 700) * 18 * f), lane);
}

export class Terrain {
  group = new THREE.Group(); n: number; data!: Float32Array; /** centro del mapa respecto a la pista */ c = new THREE.Vector2(); protected levels: { m: THREE.Mesh; s: number; u: { uO: { value: THREE.Vector2 } } }[] = [];
  constructor(high: boolean) { this.n = high ? 2048 : 1024; RUNWAY.y = 40; }
  async build(progress: (p: number) => void) {
    const n = this.n, s = SIZE / n; const d = (this.data = new Float32Array(n * n)); let t0 = performance.now();
    for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) d[j * n + i] = shape((i + 0.5) * s - SIZE / 2, (j + 0.5) * s - SIZE / 2); if (performance.now() - t0 > 40) { progress((j / n) * 0.9); await new Promise((r) => setTimeout(r)); t0 = performance.now(); } }
    const nd = new Uint8Array(n * n * 4); const at = (i: number, j: number) => d[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const dx = (at(i - 1, j) - at(i + 1, j)) / (2 * s), dz = (at(i, j - 1) - at(i, j + 1)) / (2 * s); const L = 1 / Math.hypot(dx, 1, dz); const c = at(i, j); const cv = (at(i - 3, j) + at(i + 3, j) + at(i, j - 3) + at(i, j + 3)) / 4 - c; const o = (j * n + i) * 4; nd[o] = (dx * L * 0.5 + 0.5) * 255; nd[o + 1] = (dz * L * 0.5 + 0.5) * 255; nd[o + 2] = Math.min(255, Math.max(0, 200 - cv * 1.6)); nd[o + 3] = c < 0 ? 255 : 0; }
    this.surface(nd); progress(1);
  }
  /** Sube alturas y normales a la gráfica y crea los anillos de malla. */
  protected surface(nd: Uint8Array<ArrayBuffer>, extra: Record<string, { value: unknown }> = {}) {
    const n = this.n; const ht = new THREE.DataTexture(this.data as Float32Array<ArrayBuffer>, n, n, THREE.RedFormat, THREE.FloatType); ht.needsUpdate = true;
    const nt = new THREE.DataTexture(nd, n, n); nt.magFilter = THREE.LinearFilter; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.generateMipmaps = true; nt.anisotropy = 8; nt.wrapS = nt.wrapT = THREE.MirroredRepeatWrapping; nt.needsUpdate = true;
    const C = 128; const geo = new THREE.PlaneGeometry(C, C, C, C); geo.rotateX(-Math.PI / 2);
    for (let l = 0; l < 7; l++) { const cell = 10 * 2 ** l; const u = { uO: { value: new THREE.Vector2() }, uS: { value: cell }, uH: { value: ht }, uNm: { value: nt }, uN: { value: n }, uL: { value: l }, uC: { value: this.c }, ...extra }; const m = new THREE.Mesh(geo, this.mat(u)); m.frustumCulled = false; m.receiveShadow = l < 2; this.group.add(m); this.levels.push({ m, s: cell, u }); }
  }
  dispose() { this.levels.forEach((l) => { l.m.geometry.dispose(); (l.m.material as THREE.Material).dispose(); for (const v of Object.values(l.u) as { value: unknown }[]) if (v.value instanceof THREE.Texture) v.value.dispose(); }); this.levels = []; this.group.clear(); }
  protected mat(u: Record<string, { value: unknown }>) {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0.75 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      const uni = 'uniform vec2 uO,uC; uniform float uS,uN,uL; uniform highp sampler2D uH; uniform sampler2D uNm;';
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
${uni} varying vec2 vXZ; varying float vRaw;
float hf(ivec2 p){ int n=int(uN); p=((p%(2*n))+2*n)%(2*n); p=ivec2(p.x<n?p.x:2*n-1-p.x, p.y<n?p.y:2*n-1-p.y); return texelFetch(uH,p,0).r; }
float hAt(vec2 w){ vec2 q=((w-uC)/${SIZE.toFixed(1)}+.5)*uN-.5; vec2 f=fract(q); ivec2 i=ivec2(floor(q)); return mix(mix(hf(i),hf(i+ivec2(1,0)),f.x),mix(hf(i+ivec2(0,1)),hf(i+ivec2(1,1)),f.x),f.y); }`)
        .replace('#include <begin_vertex>', `vec2 g=position.xz; vec2 w=g*uS+uO; float h=hAt(w);
float e=max(abs(g.x),abs(g.y))/64.; float mo=smoothstep(.72,.95,e);
if(mo>0.&&uL<5.5){ vec2 c=floor(w/(2.*uS))*2.*uS; vec2 f=(w-c)/(2.*uS); float s2=2.*uS; float hc=mix(mix(hAt(c),hAt(c+vec2(s2,0)),f.x),mix(hAt(c+vec2(0,s2)),hAt(c+vec2(s2)),f.x),f.y); h=mix(h,hc,mo); }
vRaw=h; h=max(h,0.); if(uL>.5&&e<.46) h-=uS*3.;
vXZ=w; vec3 transformed=vec3(g.x*uS,h,g.y*uS);`);
      this.ground(s, uni);
    };
    return m;
  }
  protected ground(s: THREE.WebGLProgramParametersWithUniforms, uni: string) {
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
${uni} varying vec2 vXZ; varying float vRaw;
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.5+ns(p*2.13+7.)*.27+ns(p*4.31+3.)*.15+ns(p*8.7)*.08;} float wet=0.;`)
        .replace('#include <map_fragment>', `vec4 nm=texture2D(uNm,vXZ/${SIZE.toFixed(1)}+.5); vec3 wn=vec3(nm.r*2.-1.,0.,nm.g*2.-1.); vec2 sg=vec2(1.); vec2 mq=mod(floor(vXZ/${SIZE.toFixed(1)}+.5),2.); sg=1.-2.*mq; wn.xz*=sg; wn.y=sqrt(max(.02,1.-dot(wn.xz,wn.xz)));
float dist=length(vViewPosition); float big=fb(vXZ/1900.), mid=fb(vXZ/210.), fine=dist<5000.?fb(vXZ/14.):.5; float close=dist<900.?fb(vXZ/1.7):.5; float slope=1.-wn.y;
vec2 tw=pow(abs(wn.zx),vec2(4.)); tw/=tw.x+tw.y+1e-4; vec2 pa=vec2(vXZ.x,vRaw), pb=vec2(vXZ.y,vRaw); float steep=smoothstep(.1,.28,slope); if(steep>0.&&dist<9000.){ float rf=(tw.x*fb(pa/vec2(17.,11.))+tw.y*fb(pb/vec2(17.,11.))); float rm=(tw.x*fb(pa/vec2(190.,26.))+tw.y*fb(pb/vec2(190.,26.))); fine=mix(fine,rf,steep); mid=mix(mid,rm,steep); close=mix(close,dist<900.?tw.x*fb(pa/2.1)+tw.y*fb(pb/2.1):.5,steep); }
vec3 sand=mix(vec3(.40,.30,.195),vec3(.50,.385,.255),mid); vec3 scrub=mix(vec3(.175,.175,.095),vec3(.25,.23,.13),mid); float st=mix(.5+.5*sin(vRaw*.085+mid*3.+big*5.),.5,smoothstep(2500.,9000.,dist)); vec3 rock=mix(vec3(.29,.165,.105),vec3(.44,.285,.185),st)*mix(.75,1.15,fine);
vec3 c=mix(sand,scrub,smoothstep(.40,.62,big*.6+mid*.42)*(1.-smoothstep(900.,1700.,vRaw))*.85); c=mix(c,rock,smoothstep(.07,.24,slope+(mid-.5)*.12)); c=mix(c,vec3(.31,.27,.235)*mix(.7,1.2,fine),smoothstep(700.,1500.,vRaw+mid*300.)*.75);
c=mix(c,vec3(.80,.83,.88),smoothstep(1500.,1850.,vRaw+(mid-.5)*500.+(big-.5)*300.)*(1.-smoothstep(.3,.55,slope)));
c*=mix(.8,1.14,fine)*mix(.88,1.1,close); c*=mix(.62,1.1,nm.b); wet=1.-smoothstep(-.6,.5,vRaw); c=mix(c,mix(vec3(.05,.10,.10),vec3(.012,.045,.062),smoothstep(0.,-12.,vRaw)),wet); diffuseColor.rgb=c;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.96,.14,wet);')
        .replace('#include <normal_fragment_maps>', `vec3 bn=wn; float am=(1.-smoothstep(300.,5000.,dist)); bn.xz+=mix(vec2(fb(vXZ/9.+3.),fb(vXZ/9.+31.))-.5,vec2(fine,close)-.5,steep)*am*mix(.55,.9,steep)*(1.-wet)+(vec2(fb(vXZ/60.),fb(vXZ/60.+9.))-.5)*.35*(1.-wet)*(1.-smoothstep(4000.,16000.,dist)); bn=mix(bn,vec3((ns(vXZ/7.)-.5)*.05,1.,(ns(vXZ/7.+40.)-.5)*.05),wet); normal=normalize((viewMatrix*vec4(normalize(bn),0.)).xyz);`);
  }
  update(p: THREE.Vector3) { for (const l of this.levels) { const q = l.s * 2; const x = Math.round(p.x / q) * q, z = Math.round(p.z / q) * q; l.u.uO.value.set(x, z); l.m.position.set(x, 0, z); } }
  /** Altura del suelo (o del agua) en un punto, con la misma interpolación del sombreador. */
  height(x: number, z: number) {
    const n = this.n, d = this.data; const u = ((x - this.c.x) / SIZE + 0.5) * n - 0.5, v = ((z - this.c.y) / SIZE + 0.5) * n - 0.5; const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; const w = (k: number) => { k = ((k % (2 * n)) + 2 * n) % (2 * n); return k < n ? k : 2 * n - 1 - k; };
    const g = (p: number, q: number) => d[w(q) * n + w(p)]; return Math.max(0, mix(mix(g(i, j), g(i + 1, j), a), mix(g(i, j + 1), g(i + 1, j + 1), a), b));
  }
}
