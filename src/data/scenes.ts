import type { Look, Shot } from '@/engine/stage';
import type { JetState } from '@/engine/rig';
export const SHOTS: Record<string, Shot> = {
  hero: { t: [-1.0, 0.1, 0], az: 38, el: 5, d: 23, fov: 30, sy: -0.075 },
  explore: { t: [-1.0, -0.1, 0], az: 47, el: 9, d: 21.5, fov: 30, sx: -0.09, sy: 0.015 },
  livery: { t: [-0.8, 0.25, 0], az: 66, el: 15, d: 23.5, fov: 30, sx: -0.1, sy: 0.07 },
};
export const VIEWS: { id: string; label: [string, string]; shot: Shot; under?: boolean }[] = [
  { id: 'q', label: ['Tres cuartos', 'Three-quarter'], shot: SHOTS.explore },
  { id: 'frente', label: ['Frente', 'Front'], shot: { t: [-1, 0.2, 0], az: 0, el: 3, d: 21, fov: 28, sx: -0.09 } },
  { id: 'lado', label: ['Costado', 'Side'], shot: { t: [-1.2, 0.4, 0], az: 90, el: 2, d: 26, fov: 30, sx: -0.07 } },
  { id: 'cola', label: ['Cola', 'Tail'], shot: { t: [1.5, 0.5, 0], az: 158, el: 9, d: 18, fov: 30, sx: -0.09 } },
  { id: 'arriba', label: ['Arriba', 'Top'], shot: { t: [-1, 0, 0], az: 90, el: 86, d: 28, fov: 30, sx: -0.07 } },
  { id: 'abajo', label: ['Abajo', 'Below'], shot: { t: [-1, 0, 0], az: 60, el: -52, d: 23, fov: 30, sx: -0.07 }, under: true },
];
export interface Hot { id: string; key: string; p: [number, number, number]; shot: Shot; state?: Partial<JetState> }
const s = (t: [number, number, number], az: number, el: number, d: number): Shot => ({ t, az, el, d, fov: 30, sx: -0.1 });
export const HOTS: Hot[] = [
  { id: 'radome', key: 'radome', p: [-6.9, 0.1, 0.25], shot: s([-6.6, 0, 0], 48, 8, 6.5) },
  { id: 'canopy', key: 'canopy', p: [-4.5, 0.8, 0.2], shot: s([-4.2, 0.6, 0], 62, 16, 6.2), state: { canopy: 1 } },
  { id: 'gun', key: 'gun_m61', p: [-3.05, 0.32, 0.74], shot: s([-2.9, 0.3, 0.6], 74, 12, 4.6) },
  { id: 'intake', key: 'intake', p: [-3.55, -0.5, 0.3], shot: s([-3.2, -0.4, 0], 30, 3, 6) },
  { id: 'strake', key: 'strakes_lerx', p: [-2.4, 0.2, 0.95], shot: s([-1.9, 0.1, 0.7], 52, 30, 7) },
  { id: 'lef', key: 'leading_edge_flaps', p: [-0.1, 0.03, 3.1], shot: s([0.1, 0, 2.7], 44, 24, 7), state: { flaps: 1 } },
  { id: 'rail', key: 'wingtip_rails', p: [0.9, 0.05, 4.78], shot: s([0.8, 0, 4.4], 62, 14, 5.5) },
  { id: 'flaperon', key: 'flaperons', p: [1.8, 0.14, 2.3], shot: s([1.6, 0, 2.2], 138, 26, 6.5), state: { flaps: 1 } },
  { id: 'gear', key: 'main_gear', p: [0.55, -1.3, 1.2], shot: s([0.2, -1, 0.7], 66, 4, 5) },
  { id: 'nose', key: 'nose_gear', p: [-3.0, -1.4, 0.08], shot: s([-2.8, -1, 0], 58, 4, 4.6) },
  { id: 'tail', key: 'vertical_tail', p: [4.5, 2.4, 0.04], shot: s([4.3, 1.6, 0], 104, 8, 9) },
  { id: 'stab', key: 'stabilators', p: [4.6, -0.12, 2.2], shot: s([4.2, 0, 1.2], 130, 22, 7.5) },
  { id: 'brake', key: 'airbrakes', p: [5.0, 0.2, 0.85], shot: s([4.7, 0.1, 0.5], 146, 16, 4.6), state: { brake: 1 } },
  { id: 'nozzle', key: 'nozzle', p: [5.35, 0.35, 0.25], shot: s([5, 0, 0], 156, 8, 5), state: { burner: 1, nozzle: 1 } },
];
export const COCKPIT: { id: string; key: string; p: [number, number, number]; look: Look }[] = [
  { id: 'hud', key: 'hud', p: [-4.61, 0.8, 0], look: { yaw: 0, pitch: -3, fov: 30 } },
  { id: 'mfd', key: 'mfd', p: [-4.75, 0.48, 0.156], look: { yaw: 6, pitch: -26, fov: 34 } },
  { id: 'icp', key: 'icp_ded', p: [-4.55, 0.65, 0.0], look: { yaw: -3, pitch: -18, fov: 26 } },
  { id: 'nav', key: 'navigation', p: [-4.64, 0.29, 0], look: { yaw: 0, pitch: -42, fov: 34 } },
  { id: 'stick', key: 'sidestick', p: [-4.43, 0.33, -0.29], look: { yaw: -37, pitch: -50, fov: 40 } },
  { id: 'hotas', key: 'hotas', p: [-4.3, 0.26, 0.43], look: { yaw: 58, pitch: -46, fov: 40 } },
  { id: 'seat', key: 'seat_acesii', p: [-4.55, 0.2, 0], look: { yaw: 0, pitch: -66, fov: 48 } },
];
