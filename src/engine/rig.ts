import { Matrix4, Vector3, MathUtils } from 'three';

/** Estado mecánico del avión. Todos los valores van de 0 a 1 salvo los mandos (-1 a 1). */
export interface JetState {
  gear: number; canopy: number; flaps: number; brake: number;
  roll: number; pitch: number; yaw: number;
  nozzle: number; burner: number; explode: number; hook: number;
}
export const defaultState: JetState = { gear: 0, canopy: 0, flaps: 0, brake: 0, roll: 0, pitch: 0, yaw: 0, nozzle: 0.35, burner: 0, explode: 0, hook: 0 };

type Joint = { re: RegExp; c: Vector3; a: Vector3; deg: (s: JetState) => number };
// FlightGear (x atrás, y derecha, z arriba) → modelo (x atrás, y arriba, z izquierda)
const v = (x: number, y: number, z: number) => new Vector3(x, z, -y);
const J = (re: RegExp, c: [number, number, number], a: [number, number, number], deg: Joint['deg']): Joint => ({ re, c: v(...c), a: v(...a).normalize(), deg });
const clamp = MathUtils.clamp;

/* Pivotes y recorridos tomados de Models/F-16.xml del proyecto de FlightGear. El orden importa: exterior → interior. */
const JOINTS: Joint[] = [
  J(/^Canopy(Frame|FrameInner|ForwardInside|ForwardOutside)$/, [-3.3, 0, 0.6], [0, 1, 0], (s) => s.canopy * 30),
  J(/^ArresterHook$/, [2.58, 0, -0.73], [0, 1, 0], (s) => s.hook * 40),
  J(/^Right(Upper|Lower)Flap$/, [1.54, 2.35, 0.12], [0.150157, 0.987872, -0.039515], (s) => s.flaps * 20 + s.roll * 14),
  J(/^Left(Upper|Lower)Flap$/, [1.54, -2.35, 0.12], [0.150157, -0.987872, -0.039515], (s) => -(s.flaps * 20 - s.roll * 14)),
  J(/^Right(Upper|Lower)Lef$/, [0.24, 3.0025, 0.0362], [2.107447, 3.17186, -0.085542], (s) => -s.flaps * 18),
  J(/^Left(Upper|Lower)Lef$/, [0.24, -3.0025, 0.0362], [2.107447, -3.17186, -0.085542], (s) => s.flaps * 18),
  J(/^(Rudder.*|VstabBand(Left|Right)Aft)$/, [4.915, 0, 2.095], [0.547371, 0, 0.83689], (s) => s.yaw * 25),
  J(/^Right(Upper|Lower)HorizonTail$/, [4.36, 1.965, -0.1], [0, 0.981645, -0.19072], (s) => -s.pitch * 16 + s.roll * 6),
  J(/^Left(Upper|Lower)HorizonTail$/, [4.36, -1.965, -0.1], [0, -0.981645, -0.19072], (s) => s.pitch * 16 + s.roll * 6),
  J(/^(Internal|External)FrontGearDoor$/, [-2.5, 0.28, -0.805], [0.999843, 0.015871, 0.007935], (s) => clamp(s.gear * 420 - 100, -91, 0)),
  J(/^Front(Tire|LowerStrut|UpperStrut|AftStrut)$/, [-2.97, 0, -0.805], [0, 1, 0], (s) => s.gear * 112 - 112),
  J(/^FrontAftStrut$/, [-2.97, 0, -1.17], [0, 1, 0], (s) => 120 - s.gear * 120),
  J(/^Front(Tire|LowerStrut)$/, [-2.97, 0, -0.805], [0, 0, 1], (s) => s.gear * 90 - 90),
  J(/^ExternalRightMainDoor$/, [-0.755, 0.76, -0.43], [1, 0, 0], (s) => clamp(s.gear * 460, 0, 95)),
  J(/^Right(MainTire|InnerStrut|OuterLowerStrut|OuterUpperStrut|UpperMainStrut|LowerMainStrut)$/, [0.64, 0.44, -0.66], [0, -0.868243, -0.496139], (s) => s.gear * 95 - 95),
  J(/^Right(Upper|Lower)MainStrut$/, [0.62, 0.92, -1.34], [0, -0.868243, -0.496139], (s) => s.gear * 55 - 55),
  J(/^RightUpperMainStrut$/, [0.005, 0.61, -1.055], [0.147442, -0.884651, -0.442327], (s) => 205 - s.gear * 205),
  J(/^RightMainTire$/, [0.62, 1.12, 0], [0, 0, -1], (s) => s.gear * 90 - 90),
  J(/^ExternalLeftMainDoor$/, [-0.755, -0.76, -0.43], [-1, 0, 0], (s) => clamp(s.gear * 460, 0, 95)),
  J(/^Left(MainTire|InnerStrut|OuterLowerStrut|OuterUpperStrut|UpperMainStrut|LowerMainStrut)$/, [0.64, -0.44, -0.66], [0, 0.868243, -0.496139], (s) => 95 - s.gear * 95),
  J(/^Left(Upper|Lower)MainStrut$/, [0.62, -0.92, -1.34], [0, 0.868243, -0.496139], (s) => 55 - s.gear * 55),
  J(/^LeftUpperMainStrut$/, [0.005, -0.61, -1.055], [0.147442, 0.884651, -0.442327], (s) => s.gear * 205 - 205),
  J(/^LeftMainTire$/, [0.62, -1.12, 0], [0, 0, -1], (s) => 90 - s.gear * 90),
  J(/^RightUpperSpeedbrake/, [4.55, 0.88, 0.15], [0, 1, 0.0454], (s) => -s.brake * 58),
  J(/^RightLowerSpeedbrake/, [4.55, 0.88, 0.08], [0, 1, 0.0454], (s) => s.brake * 58),
  J(/^LeftUpperSpeedbrake/, [4.55, -0.88, 0.15], [0, 1, -0.0454], (s) => -s.brake * 58),
  J(/^LeftLowerSpeedbrake/, [4.55, -0.88, 0.08], [0, 1, -0.0454], (s) => s.brake * 58),
];

/* Vista explotada: desplazamiento de cada conjunto, en metros. */
const EXPLODE: [RegExp, [number, number, number]][] = [
  [/^(Radome|PitotTube)$/, [-2.4, 0, 0]],
  [/^Canopy(Frame|FrameInner|Forward)/, [-0.5, 1.5, 0]],
  [/^CanopyBack/, [0.1, 1.0, 0]],
  [/^(Pilot|ExtSeat)$/, [0.3, 0.75, 0]],
  [/^(WingLeft|LeftUpperAileron|LeftLowerAileron|LWStation.|WinglogoRight.*|WingRedPosLight)$/, [0, 0, 1.7]],
  [/^(WingRight|RightUpperAileron|RightLowerAileron|RWStation.|Rect|WinglogoLeftTop|WingGreenPosLight)$/, [0, 0, -1.7]],
  [/^Left(Upper|Lower)Lef$/, [-0.75, 0, 2.2]],
  [/^Right(Upper|Lower)Lef$/, [-0.75, 0, -2.2]],
  [/^Left(Upper|Lower)Flap$/, [0.8, 0, 2.0]],
  [/^Right(Upper|Lower)Flap$/, [0.8, 0, -2.0]],
  [/^STORE_.*_L$/, [0, 0, 2.9]],
  [/^STORE_.*_R$/, [0, 0, -2.9]],
  [/^Left(Upper|Lower)HorizonTail$/, [0.9, 0, 1.1]],
  [/^Right(Upper|Lower)HorizonTail$/, [0.9, 0, -1.1]],
  [/^(Tail|FlashLightProtector|AntiCollisionStrobe|VstabLogo.*|VstabBand.*Front)$/, [0.2, 1.5, 0]],
  [/^(Rudder.*|VstabBand.*Aft)$/, [0.95, 1.5, 0]],
  [/^USAF_Tailroot$/, [0.1, 0.6, 0]],
  [/^VentralFins$/, [0, -0.8, 0]],
  [/^AirIntake$/, [-0.4, -1.25, 0]],
  [/^(FrontTire|Front.*Strut|.*FrontGearDoor|Box)$/, [-0.5, -1.35, 0]],
  [/^Left(MainTire|.*Strut)$/, [0, -0.9, 0.7]],
  [/^Right(MainTire|.*Strut)$/, [0, -0.9, -0.7]],
  [/^ExternalLeftMainDoor$/, [0, -0.5, 0.9]],
  [/^ExternalRightMainDoor$/, [0, -0.5, -0.9]],
  [/^(PW_.*|GE_.*|NozzleRing)$/, [2.0, 0, 0]],
  [/^(ENG_.*|Turbine|ENGINE_CORE)$/, [3.7, 0, 0]],
  [/^Left.*Speedbrake/, [1.0, 0, 0.55]],
  [/^Right.*Speedbrake/, [1.0, 0, -0.55]],
  [/^ArresterHook$/, [0.2, -0.7, 0]],
];

const petal = /^PW_(us1|ls1|ls2)_(\d+)$/;
const gePetal = /^GE_NozzlePetal/;
const m = new Matrix4(), t = new Matrix4(), t2 = new Matrix4();
const rotAbout = (out: Matrix4, c: Vector3, a: Vector3, deg: number) =>
  out.makeTranslation(c.x, c.y, c.z).multiply(t.makeRotationAxis(a, deg * MathUtils.DEG2RAD)).multiply(t2.makeTranslation(-c.x, -c.y, -c.z));

export interface RigNode { joints: Joint[]; offset: Vector3; key: string }

export function rigFor(name: string): RigNode {
  const joints = JOINTS.filter((j) => j.re.test(name));
  const p = name.match(petal);
  if (p) {
    const r = Number(p[2]) * 22.5 * MathUtils.DEG2RAD; // balanceo FG sobre x
    const c = new Vector3(4.617, 0.49 * Math.cos(r), 0.49 * Math.sin(r));
    const a = new Vector3(0, -Math.sin(r), Math.cos(r)).normalize();
    joints.push({ re: petal, c, a, deg: (s) => (p[1] === 'us1' ? s.nozzle * 10 - 5 : s.nozzle * 8 - 4) });
  }
  if (gePetal.test(name)) { /* pétalos GE: se abren con escala radial, ver Jet */ }
  const e = EXPLODE.find(([re]) => re.test(name));
  return { joints, offset: new Vector3(...(e ? e[1] : [0, 0, 0])), key: '' };
}

/** Devuelve true si la matriz cambió. */
export function pose(rig: RigNode, s: JetState, out: Matrix4): boolean {
  if (!rig.joints.length && !rig.offset.lengthSq()) return false;
  const deg = rig.joints.map((j) => j.deg(s));
  const key = deg.map((d) => d.toFixed(2)).join() + '|' + s.explode.toFixed(4);
  if (key === rig.key) return false;
  rig.key = key;
  out.makeTranslation(rig.offset.x * s.explode, rig.offset.y * s.explode, rig.offset.z * s.explode);
  rig.joints.forEach((j, i) => { if (Math.abs(deg[i]) > 1e-3) out.multiply(rotAbout(m, j.c, j.a, deg[i])); });
  return true;
}
