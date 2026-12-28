type V = [number, number, number];
/** Un fotograma de la intro. El avión no se mueve: se mueve la cámara, y el cielo solo depende de la dirección. */
export interface CineFrame {
  pos?: V; look?: V; fov?: number; roll?: number; shake?: number;
  /** Solo en el plano final: cuánto le falta al avión para llegar a su sitio en la portada. */
  arrive?: V;
  /** Luz: dirección y fuerza del sol, relleno, ambiente y cielo (1 = portada). */
  key: V; white?: number; keyI: number; rim: number; env: number; sky: number;
  bank: number; stickRoll: number; burner: number; nozzle: number; title: number; black: number;
}
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const ease = (x: number) => x * x * (3 - 2 * x);
const out = (x: number) => 1 - (1 - x) ** 3;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mixV = (a: V, b: V, k: number): V => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const SUN: V = [17, 5, -17];

/** Cortes: luz sobre el fuselaje, cabina, ala, tobera, pasada y llegada al título. */
export const CUTS = [0, 2.7, 4.2, 5.5, 7.2, 9.1, 11.4] as const;
export const LENGTH = CUTS[6];
/** Instante en que el avión pasa junto a la cámara; ahí tiene que sonar la pasada. */
export const PASS_AT = CUTS[4] + (165 / 283) * (CUTS[5] - CUTS[4]);

export function frame(t: number): CineFrame {
  const [, B, C, N, P, H, Z] = CUTS;
  const day = { key: SUN, keyI: 3.4, rim: 0.95, env: 1, sky: 1, bank: 0, stickRoll: 0, burner: 0, nozzle: 0.35, title: 0, black: 0 };
  if (t < B) { // a oscuras, una luz recorre el avión de la nariz a la cola
    const k = seg(t, 0, B), x = mix(-30, 24, ease(seg(t, 0.2, B)));
    return { ...day, pos: mixV([-10.6, 1.5, 4.6], [-9.7, 1.75, 5.3], k), look: mixV([-4.4, 0.35, 0], [-3.4, 0.4, 0], k), fov: 34, key: [x, 7, -9], white: 1, keyI: 4.2 * Math.sin(Math.PI * seg(t, 0.2, B + 0.5)), rim: 0, env: 0.03, sky: 0, black: 1 - seg(t, 0.1, 0.7) };
  }
  if (t < C) { const k = seg(t, B, C); return { ...day, pos: mixV([-7.0, 1.55, 2.6], [-6.5, 1.5, 2.9], k), look: [-3.9, 0.85, 0], fov: 30, bank: 0.05 }; }
  if (t < N) { const k = seg(t, C, N); return { ...day, pos: mixV([-4.6, 2.3, -8.2], [-3.4, 2.7, -8.8], k), look: mixV([0.2, 0.2, -1.6], [0.5, 0.1, -1.7], k), fov: 36, bank: mix(0, -0.4, ease(k)), stickRoll: Math.sin(Math.PI * clamp(k * 1.3)) }; }
  if (t < P) { // se abre la tobera y enciende la poscombustión
    const k = seg(t, N, P), on = ease(seg(t, N + 0.45, N + 0.95));
    return { ...day, pos: mixV([10.4, 0.75, 2.2], [11.6, 0.95, 2.7], out(k)), look: [5.2, 0.1, 0], fov: 32, burner: on, nozzle: mix(0.15, 1, ease(seg(t, N, N + 0.8))), shake: on * 0.022 };
  }
  if (t < H) { // pasada: la cámara queda quieta y el avión la cruza a pocos metros
    const x = mix(-165, 118, seg(t, P, H)); const d = Math.hypot(x, 6); const near = 1 / (1 + (d / 22) ** 2);
    return { ...day, pos: [x, -1.9 + Math.abs(x) * 0.012, 6.2], look: [clamp((x + 8) / 16) * 5 - 2, 0, 0], fov: mix(26, 44, near), burner: 1, nozzle: 1, bank: 0.12, shake: near * 0.09, black: 0.9 * seg(t, H - 0.12, H)};
  }
  const k = seg(t, H, Z), away = (1 - k) ** 3; // llega desde el sol y se coloca delante del título
  return { ...day, arrive: [95 * away, -2.5 * away, -10 * away], bank: -0.3 * away, burner: 1 - ease(seg(k, 0.25, 0.8)), nozzle: mix(1, 0.35, ease(seg(k, 0.25, 0.8))), title: ease(seg(t, H + 0.1, H + 1.1)), black: 0.9 * (1 - seg(t, H, H + 0.3)) };
}

export class Intro {
  t = 0; onEnd: (() => void) | null = null; onFrame: ((f: CineFrame) => void) | null = null;
  next(dt: number) { this.t = Math.min(LENGTH, this.t + dt); const f = frame(this.t); this.onFrame?.(f); if (this.t >= LENGTH) { const e = this.onEnd; this.onEnd = null; e?.(); } return f; }
}
