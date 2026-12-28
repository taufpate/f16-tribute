import * as THREE from 'three';
/** Cielo de atardecer con un mar de nubes procedural. Una sola malla, sin texturas. */
export function makeSky() {
  const u = { t: { value: 0 }, fade: { value: 1 }, sun: { value: new THREE.Vector3(0.7, 0.05, -0.71).normalize() }, speed: { value: 1 }, oct: { value: 5 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: true, uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=vec4(p.xy,p.w*.999999,p.w); }',
    fragmentShader: `uniform float t,fade,speed; uniform vec3 sun; varying vec3 d;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; mat2 r=mat2(.8,.6,-.6,.8); for(int i=0;i<5;i++){ s+=a*n(p); p=r*p*2.03; a*=.5; } return s; }
void main(){ vec3 r=normalize(d); float y=r.y; float s=max(dot(r,sun),0.);
 vec3 zen=vec3(.003,.008,.022), mid=vec3(.012,.032,.072), hor=vec3(.17,.19,.235), warm=vec3(1.,.46,.19);
 float hz=exp(-abs(y)*9.);
 vec3 c=mix(mid,zen,smoothstep(0.,.62,y)); c=mix(c,hor,hz*.62*(.35+.65*pow(s,1.4)));
 c+=warm*(pow(s,6.)*.42*exp(-abs(y)*7.)+pow(s,70.)*.55+pow(s,2600.)*7.);
 if(y>0.02){ vec2 q=r.xz/(y+.12)*1.3+vec2(t*.004*speed,0.); float w=fbm(q*vec2(.7,2.4)); c+=mix(vec3(.05,.065,.10),warm*.5,pow(s,3.))*smoothstep(.52,.9,w)*smoothstep(.02,.2,y)*.5; }
 if(y<0.){ float k=1./(-y+.018); vec2 q=r.xz*k*.55+vec2(t*.085*speed,0.); float a=fbm(q), b=fbm(q*2.1+a*1.6+vec2(t*.01,0.)); float dn=smoothstep(.28,.78,a*.62+b*.45);
  float lit=clamp((fbm(q+sun.xz*.32)-a)*-2.4+.42,0.,1.); vec3 sh=vec3(.008,.016,.034), hi=mix(vec3(.075,.10,.15),warm*.62,pow(s,2.2)*.8); vec3 cl=mix(sh,hi,lit*dn); cl=mix(vec3(.003,.007,.016),cl,dn);
  c=mix(cl,c,exp(-(-y)*13.)); }
 c+=(h(gl_FragCoord.xy+fract(t))-.5)*.006;
 gl_FragColor=vec4(c,fade); }`,
  }));
  m.renderOrder = -100; m.frustumCulled = false; m.name = 'sky';
  return { mesh: m, u };
}
