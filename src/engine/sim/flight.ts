import * as THREE from 'three';
/**
 * Modelo de vuelo de un F-16C Block 50 simplificado para el navegador.
 * Masa, superficie alar y empuje salen de la ficha documentada; los coeficientes aerodinámicos son aproximaciones propias.
 * Ejes del modelo: nariz -x, arriba +y, izquierda +z.
 */
export const DATA = { empty: 8273, pilot: 120, fuel: 3175, S: 27.87, mil: 76300, ab: 131200 };
export interface Input { pitch: number; roll: number; yaw: number; throttle: number; brake: boolean; gear: boolean }
const G = 9.80665; const D = Math.PI / 180; const cl = THREE.MathUtils.clamp;
export class Flight6 {
  pos = new THREE.Vector3(); vel = new THREE.Vector3(); q = new THREE.Quaternion(); fuel = DATA.fuel; power = 0; gear = 1; brake = 0; ground = false; crashed = ''; gcas = false; gcasOn = true; landedVs = 0; events: string[] = []; /** rumbo verdadero del eje -x */ north = 30;
  alpha = 0; beta = 0; g = 1; tas = 0; mach = 0; pitch = 0; roll = 0; hdg = 0; agl = 0; vs = 0; private rates = new THREE.Vector3(); private f = new THREE.Vector3(); private u = new THREE.Vector3(); private l = new THREE.Vector3(); private probe = 0;
  private height: (x: number, z: number) => number; private runway: (x: number, z: number) => boolean;
  constructor(height: (x: number, z: number) => number, runway: (x: number, z: number) => boolean) { this.height = height; this.runway = runway; }
  reset(o: { pos: [number, number, number]; hdg: number; speed: number; pitch?: number; gear: boolean; power: number; ground?: boolean }) {
    this.pos.set(...o.pos); this.q.setFromEuler(new THREE.Euler(0, -o.hdg * D, -(o.pitch ?? 0) * D, 'YXZ')); this.f.set(-1, 0, 0).applyQuaternion(this.q); this.vel.copy(this.f).multiplyScalar(o.speed); if (!o.ground) { this.vel.y = 0; }
    this.fuel = DATA.fuel; this.power = o.power; this.gear = o.gear ? 1 : 0; this.brake = 0; this.ground = !!o.ground; this.crashed = ''; this.gcas = false; this.rates.set(0, 0, 0); this.events = []; this.derive();
  }
  get mass() { return DATA.empty + DATA.pilot + this.fuel; }
  get kt() { return this.tas * Math.sqrt(Math.exp(-this.pos.y / 9300)) * 1.94384; }
  private derive() {
    this.f.set(-1, 0, 0).applyQuaternion(this.q); this.u.set(0, 1, 0).applyQuaternion(this.q); this.l.set(0, 0, 1).applyQuaternion(this.q); const V = (this.tas = this.vel.length());
    if (V > 3) { const a = -this.vel.dot(this.u), b = this.vel.dot(this.f); this.alpha = Math.atan2(a, Math.max(b, 0.1)); this.beta = Math.asin(cl(-this.vel.dot(this.l) / V, -1, 1)); } else this.alpha = this.beta = 0;
    this.pitch = Math.asin(cl(this.f.y, -1, 1)); this.roll = Math.atan2(this.l.y, this.u.y); this.hdg = ((Math.atan2(-this.f.z, -this.f.x) / D + this.north) % 360 + 360) % 360; this.mach = V / (340.3 - Math.min(this.pos.y, 11000) * 0.00387); this.agl = this.pos.y - this.height(this.pos.x, this.pos.z); this.vs = this.vel.y;
  }
  update(dt: number, i: Input) { const n = Math.max(1, Math.ceil(dt / (1 / 120))); for (let k = 0; k < n && !this.crashed; k++) this.step(dt / n, i); }
  private step(dt: number, i: Input) {
    const rho = 1.225 * Math.exp(-this.pos.y / 9300), V = Math.max(this.tas, 1), Q = 0.5 * rho * V * V, m = this.mass, S = DATA.S;
    // motor: el empuje tarda en responder y cae con la densidad
    this.power += cl(i.throttle - this.power, -dt * 0.35, dt * (this.power > 0.78 ? 0.5 : 0.28)); if (this.fuel <= 0) this.power = Math.max(0, this.power - dt * 0.3);
    const p = this.power; const ab = Math.max(0, (p - 0.8) / 0.2), sl = p <= 0.8 ? DATA.mil * (0.05 + 0.95 * Math.pow(p / 0.8, 1.6)) : DATA.mil + (DATA.ab - DATA.mil) * ab; const T = this.fuel > 0 ? sl * Math.pow(rho / 1.225, 0.75) * (1 + 0.16 * Math.min(this.mach, 1.6)) : 0;
    this.fuel = Math.max(0, this.fuel - dt * (0.12 + 1.05 * Math.min(1, p / 0.8) + 6.4 * ab));
    this.gear += cl((i.gear ? 1 : 0) - this.gear, -dt / 2.6, dt / 2.6); this.brake += ((i.brake ? 1 : 0) - this.brake) * (1 - Math.exp(-dt * 5));
    const flap = cl((230 - this.kt) / 90, 0, 1) * (this.gear > 0.5 || this.kt < 200 ? 1 : 0);
    let pitch = i.pitch, roll = i.roll; if (this.gcas) { const r = this.roll; roll = cl(-r * 1.9, -1, 1); pitch = Math.abs(r) < 1 ? 0.62 : 0; }
    // FLCS: la palanca pide factor de carga, no posición de timón. Suelta, mantiene la trayectoria.
    const CLa = 4.0, cr = Math.cos(this.roll), gam = Math.asin(cl(this.vel.y / V, -1, 1)); const hold = Math.abs(this.roll) < 1.2 && cr > 0.3 ? Math.min(Math.cos(gam) / cr, 3) : Math.cos(gam) * cr;
    let nz = hold + (pitch > 0 ? pitch * (9 - hold) : pitch * (3 + hold)); let aT = (nz * m * G) / (Q * S * CLa) - flap * 0.05; const aMax = 25 * D; aT = cl(aT, -8 * D, aMax);
    const CL = cl(CLa * this.alpha, -1.0, 1.75) + flap * 0.2; const wave = 0.026 * THREE.MathUtils.smoothstep(this.mach, 0.88, 1.12); const CD = 0.0185 + wave + 0.125 * CL * CL + this.gear * 0.026 + this.brake * 0.055 + flap * 0.012 + Math.abs(this.beta) * 0.2;
    const F = this.f.clone().multiplyScalar(T); const vd = this.tas > 0.5 ? this.vel.clone().divideScalar(this.tas) : this.f.clone(); const lift = this.u.clone().addScaledVector(vd, -this.u.dot(vd)).normalize();
    F.addScaledVector(lift, CL * Q * S).addScaledVector(vd, -CD * Q * S).addScaledVector(this.l, this.beta * 0.9 * Q * S); this.g = F.dot(this.u) / (m * G); F.y -= m * G;
    const eff = cl(Q / 9000, 0, 1); const R = this.rates; const track = (n0: number, t: number, k: number) => n0 + (t - n0) * (1 - Math.exp(-dt * k));
    if (this.ground) {
      const fr = this.runway(this.pos.x, this.pos.z) ? 0.025 : 0.09; const W = Math.max(0, m * G - CL * Q * S * Math.cos(this.pitch)); const dec = (fr + (i.brake ? 0.42 : 0)) * W; const fw = this.vel.dot(this.f); F.addScaledVector(this.f, fw > 0.3 ? -dec : Math.max(-T, -dec)); if (fw < 0.3 && T < dec) { this.vel.set(0, 0, 0); F.set(0, 0, 0); }
      const steer = cl(i.yaw + i.roll, -1, 1) * cl(8 / Math.max(V, 8), 0.05, 1) * 0.5; const pT = V > 55 ? cl(Math.max(0, i.pitch) * 13, 0, 13) * D * cl((V - 50) / 25, 0, 1) : 0; const e = new THREE.Euler().setFromQuaternion(this.q, 'YXZ'); e.y -= steer * dt; e.x = 0; e.z = -track(-e.z, pT, 2.2); this.q.setFromEuler(e); this.f.set(-1, 0, 0).applyQuaternion(this.q);
      const flat = new THREE.Vector3(this.f.x, 0, this.f.z).normalize(); const sp = Math.max(0, this.vel.x * flat.x + this.vel.z * flat.z); this.vel.addScaledVector(F, dt / m); const vy = this.vel.y; const s2 = Math.max(0, this.vel.x * flat.x + this.vel.z * flat.z); void sp; this.vel.copy(flat).multiplyScalar(s2); this.vel.y = Math.max(0, vy); this.g = 1; R.set(0, 0, 0);
    } else {
      // recorre alabeo, guiñada y cabeceo en ejes del avión
      const pT = roll * 230 * D * (0.25 + 0.75 * eff) * (1 - 0.5 * cl(this.alpha / aMax, 0, 1)); const rT = i.yaw * 12 * D * eff + this.beta * 2.2 + (G / Math.max(V, 60)) * Math.sin(this.roll) * Math.cos(this.pitch); nz = (aT * Q * S * CLa) / (m * G); const qT = cl((G / Math.max(V, 60)) * (nz - Math.cos(gam) * cr) + 3.2 * (aT - this.alpha), -0.7, 0.75);
      R.set(track(R.x, pT, 7), track(R.y, rT, 5), track(R.z, qT, 8)); const w = Math.hypot(R.x, R.y, R.z) * dt; if (w > 1e-7) this.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-R.x, -R.y, -R.z).normalize(), w)).normalize(); this.vel.addScaledVector(F, dt / m);
    }
    this.pos.addScaledVector(this.vel, dt); this.derive(); this.contact(); this.avoid(dt, i);
  }
  /** Altura del punto de referencia con el tren abajo: 1,81 m, medida en el modelo. */
  private contact() {
    const h = this.height(this.pos.x, this.pos.z); const leg = this.gear > 0.9 ? 1.81 : 0.75; const low = this.pos.y - h - leg;
    if (this.ground) { if (low > 0.05 || (this.vel.y > 0.35)) { this.ground = false; this.events.push('air'); } else this.pos.y = h + leg; if (this.ground && this.tas > 25 && h < 0.01) this.crashed = 'agua'; return; }
    if (low > 0) return; const vs = -this.vel.y; const next = this.height(this.pos.x + this.vel.x * 0.15, this.pos.z + this.vel.z * 0.15) - h;
    if (h < 0.01) this.crashed = 'mar'; else if (this.gear < 0.95) this.crashed = this.runway(this.pos.x, this.pos.z) ? 'tren' : 'suelo'; else if (vs > 5.5) this.crashed = `dura:${Math.round(vs * 196.85)}`; else if (Math.abs(this.roll) > 0.3) this.crashed = 'ala'; else if (Math.abs(next) > 3 || !this.runway(this.pos.x, this.pos.z) && this.tas > 30) this.crashed = 'fuera'; else if (this.pitch > 15 * D) this.crashed = 'tobera';
    else { this.ground = true; this.landedVs = vs; this.vel.y = 0; this.pos.y = h + leg; this.events.push('land'); } 
  }
  /** Auto GCAS: simula la recuperación y toma el mando si el margen se agota. */
  private avoid(dt: number, i: Input) {
    if ((this.probe -= dt) > 0) return; this.probe = 0.08; if (!this.gcasOn || this.ground || this.gear > 0.05 || this.tas < 90) { this.gcas = false; return; }
    const roll = Math.abs(this.roll), wait = 0.35 + roll / 3.2, p = this.pos.clone(), v = this.vel.clone(); let min = 1e9, t = 0; const n = Math.min(5, (this.tas * this.tas) / 7200 * 5); void i;
    while (t < 9) { const h = 0.12; if (t > wait) { const sp = v.length(); const w = ((n - 1) * G) / sp; const hz = Math.hypot(v.x, v.z) || 1; const gm = Math.min(Math.atan2(v.y, hz) + w * h, 0.7); const c = Math.cos(gm) * sp / hz; v.x *= c; v.z *= c; v.y = Math.sin(gm) * sp; } else v.y -= G * 0.4 * h; p.addScaledVector(v, h); min = Math.min(min, p.y - this.height(p.x, p.z)); t += h; if (min < 0) break; }
    if (!this.gcas && min < 32) { this.gcas = true; this.events.push('gcas'); } else if (this.gcas && min > 120 && this.vel.y > 0) this.gcas = false;
  }
}
