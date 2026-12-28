import { Quaternion, Vector3 } from 'three';

/** Trayectorias muestreadas a paso fijo. Ejes: x a lo largo de la línea de exhibición, y altura sobre el terreno, z hacia el público. El avión mira hacia −x en su propio marco. */
export const DT = 0.05; const G = 9.81, D = Math.PI / 180;
const FWD = new Vector3(-1, 0, 0), UP = new Vector3(0, 1, 0), RIGHT = new Vector3(0, 0, -1);
const cl = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)); export const ease = (u: number) => { const k = cl(u, 0, 1); return k * k * (3 - 2 * k); };
export interface Pose { p: Vector3; q: Quaternion; ab: boolean }
export type Track = Pose[];
export type Offset = [back: number, right: number, up: number];

export class Path {
  out: Track = []; p: Vector3; q: Quaternion; ab = false; marks: Record<string, number> = {}; energy = 0.55; private h0: number; v: number;
  constructor(h: number, v: number, from?: Pose) { this.v = v; this.p = from ? from.p.clone() : new Vector3(0, h, 0); this.q = from ? from.q.clone() : new Quaternion().setFromAxisAngle(UP, Math.PI); this.h0 = this.p.y; if (!from) this.push(); }
  private push(att?: Quaternion) { this.out.push({ p: this.p.clone(), q: (att ?? this.q).clone(), ab: this.ab }); }
  /** La energía de altura se cambia en parte por velocidad: el avión frena arriba del rizo y recupera al bajar. */
  get tas() { return Math.sqrt(Math.max(this.v * this.v - 2 * G * this.energy * (this.p.y - this.h0), 85 * 85)); }
  private go(att?: Quaternion) { this.p.addScaledVector(FWD.clone().applyQuaternion(this.q), this.tas * DT); this.push(att); }
  private spin(axis: Vector3, a: number) { this.q.multiply(new Quaternion().setFromAxisAngle(axis, a)).normalize(); }
  mark(k = 'c') { this.marks[k] = this.out.length - 1; return this; }
  burn(on: boolean) { this.ab = on; return this; }
  fly(s: number) { for (let i = 0; i < Math.round(s / DT); i++) this.go(); return this; }
  accel(to: number, s: number) { const n = Math.round(s / DT), a = this.v; for (let i = 0; i < n; i++) { this.v = a + (to - a) * ease((i + 1) / n); this.go(); } return this; }
  /** Alabeo sobre el eje de avance; positivo a la derecha. */
  roll(deg: number, s: number) { const n = Math.round(s / DT); let a = 0; for (let i = 0; i < n; i++) { const b = deg * D * ease((i + 1) / n); this.spin(FWD, b - a); a = b; this.go(); } return this; }
  /** Alabeo por puntos, con parada en cada uno. */
  points(n: number, dir = 1, move = 0.34, hold = 0.5) { for (let i = 0; i < n; i++) this.roll((dir * 360) / n, move).fly(hold); return this; }
  /** Tirón de la palanca: gira en el plano de sustentación con radio R. */
  pull(deg: number, R: number, mark?: [number, string]) { const A = Math.abs(deg) * D, s = Math.sign(deg), r = Math.min(A * 0.3, 0.35); let a = 0; while (a < A - 1e-6) { const w = (this.tas / R) * Math.min(1, 0.12 + a / r, 0.12 + (A - a) / r); const d = Math.min(w * DT, A - a); this.spin(RIGHT, s * d); a += d; this.go(); if (mark && a >= mark[0] * D) { this.mark(mark[1]); mark = undefined; } } return this; }
  /** Baja en línea recta y recupera a la altura `h`. */
  recover(h: number, R: number) { const f = FWD.clone().applyQuaternion(this.q), g = Math.asin(cl(-f.y, 0, 1)); const c = new Path(0, this.tas, this.out[this.out.length - 1]); c.energy = 0; c.q.copy(this.q); const drop = this.p.y - c.pull(g / D, R).p.y; while (this.p.y - drop > h) this.go(); return this.pull(g / D, R); }
  /** Viraje nivelado coordinado; positivo a la derecha. `load` es el factor de carga. */
  turn(deg: number, load: number, ramp = 1.3) { const A = Math.abs(deg) * D, s = Math.sign(deg), top = Math.acos(1 / load), n = Math.round(ramp / DT); let a = 0, i = 0, rampA = 0, out = false; const step = (phi: number) => { const w = (G * Math.tan(phi)) / this.tas * DT; this.q.premultiply(new Quaternion().setFromAxisAngle(UP, -s * w)).normalize(); a += w; this.go(this.q.clone().multiply(new Quaternion().setFromAxisAngle(FWD, s * phi))); return w; };
    while (!out) { if (i < n) { rampA += step(top * ease(++i / n)); if (a + rampA >= A) out = true; } else if (a + rampA < A) step(top); else out = true; } for (let j = i; j > 0; j--) step(top * ease((j - 1) / n)); return this; }
  /** Tonel volado: la trayectoria rodea un cilindro de radio r mientras el avión da la vuelta con él. */
  barrel(r: number, s: number, dir = 1) { const n = Math.round(s / DT), p0 = this.p.clone(), q0 = this.q.clone(), f = FWD.clone().applyQuaternion(q0), u = UP.clone().applyQuaternion(q0), R = RIGHT.clone().applyQuaternion(q0); let x = 0; const at = (t: number, d: number) => { const th = 2 * Math.PI * ease(t); return p0.clone().addScaledVector(f, d).addScaledVector(u, r * (1 - Math.cos(th))).addScaledVector(R, -dir * r * Math.sin(th)); };
    for (let i = 1; i <= n; i++) { const dx = this.v * DT; const a = at((i - 0.5) / n, x + dx * 0.5), b = at((i + 0.5) / n, x + dx * 1.5); x += dx; const th = 2 * Math.PI * ease(i / n); const t = b.sub(a).normalize(); const up = u.clone().multiplyScalar(Math.cos(th)).addScaledVector(R, dir * Math.sin(th)); this.p.copy(at(i / n, x)); this.push(frame(t, up)); } this.q.copy(q0); return this; }
  /** Vuelo lento con mucho ángulo de ataque: la nariz apunta alto y la trayectoria sigue plana. */
  alpha(deg: number, s: number, inOut = 2.2) { const n = Math.round(s / DT); for (let i = 1; i <= n; i++) { const a = deg * D * ease((i * DT) / inOut) * ease(((n - i) * DT) / inOut); this.go(this.q.clone().multiply(new Quaternion().setFromAxisAngle(RIGHT, a))); } return this; }
}
export const frame = (f: Vector3, up: Vector3) => { const x = f.clone().negate(), y = up.clone().addScaledVector(f, -up.dot(f)).normalize(), z = x.clone().cross(y); const m = [x.x, y.x, z.x, x.y, y.y, z.y, x.z, y.z, z.z]; const t = m[0] + m[4] + m[8]; const q = new Quaternion(); if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); q.set((m[7] - m[5]) * s, (m[2] - m[6]) * s, (m[3] - m[1]) * s, 0.25 / s); } else if (m[0] > m[4] && m[0] > m[8]) { const s = 2 * Math.sqrt(1 + m[0] - m[4] - m[8]); q.set(0.25 * s, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s); } else if (m[4] > m[8]) { const s = 2 * Math.sqrt(1 + m[4] - m[0] - m[8]); q.set((m[1] + m[3]) / s, 0.25 * s, (m[5] + m[7]) / s, (m[2] - m[6]) / s); } else { const s = 2 * Math.sqrt(1 + m[8] - m[0] - m[4]); q.set((m[2] + m[6]) / s, (m[5] + m[7]) / s, 0.25 * s, (m[3] - m[1]) / s); } return q.normalize(); };

/** Un avión en posición fija respecto al líder; la posición puede cambiar con el tiempo. */
export const follow = (lead: Track, off: (t: number) => Offset): Track => lead.map((l, i) => { const [b, r, u] = off(i * DT); const o = new Vector3(b, u, -r), p = o.clone().applyQuaternion(l.q); const far = ease((Math.hypot(b, r) - 60) / 120); if (far > 0) { const f = FWD.clone().applyQuaternion(l.q); p.lerp(o.applyQuaternion(new Quaternion().setFromAxisAngle(UP, Math.atan2(f.z, -f.x))), far); } return { p: p.add(l.p), q: l.q.clone(), ab: l.ab }; });
/** Alabeo individual sobre el propio eje, sumado a la trayectoria de la formación. */
export const twist = (t: Track, from: number, s: number, deg: number): Track => t.map((k, i) => ({ ...k, q: k.q.clone().multiply(new Quaternion().setFromAxisAngle(FWD, deg * D * ease((i * DT - from) / s))) }));
/** Corta la trayectoria en `i` y la continúa por su cuenta. */
export const depart = (t: Track, i: number, go: (p: Path) => Path): Track => { const p = go(new Path(0, t[i].p.distanceTo(t[i - 1].p) / DT, t[i])); return [...t.slice(0, i + 1), ...p.out]; };
/** Gira y traslada un grupo rígidamente para que, en la muestra `i`, `ref` pase por (x, z) con el rumbo dado (grados: 0 hacia +x, 90 hacia el público). */
export function place(all: Track[], ref: Track, i: number, x: number, z: number, hdg: number, j = i) { const k = ref[i], f = FWD.clone().applyQuaternion(ref[j].q); const cur = Math.atan2(f.z, f.x); const r = new Quaternion().setFromAxisAngle(UP, cur - hdg * D), o = k.p.clone(); const seen = new Set<Pose>(); for (const t of all) for (const s of t) { if (seen.has(s)) continue; seen.add(s); s.p.sub(o).applyQuaternion(r); s.p.x += x; s.p.z += z; s.p.y += o.y; s.q.premultiply(r); } return all; }
