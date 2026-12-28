import { DT, depart, ease, follow, Path, place, twist, type Offset, type Track } from './path';
/** Coreografía según el «2021 FAA Maneuver Package» de los Thunderbirds. El documento da la figura, los aviones y el sentido; radios, tiempos y separaciones son una aproximación propia. */
export type Num = 1 | 2 | 3 | 4 | 5 | 6; export type Show = Partial<Record<Num, Track>>;
export type Group = 'rombo' | 'solos' | 'delta';
type Form = Partial<Record<Num, Offset>>;
const B = 7, W = 10.4;
const DIAMOND: Form = { 2: [B, -W, -0.5], 3: [B, W, -0.5], 4: [B * 2, 0, -1.6] };
const TRAIL: Form = { 2: [19, 0, -1.6], 3: [38, 0, -3.2], 4: [57, 0, -4.8] };
const ECHELON: Form = { 2: [B, -W, -0.5], 3: [B * 2, -W * 2, -1], 4: [B * 3, -W * 3, -1.5] };
const DELTA: Form = { ...DIAMOND, 5: [B * 2, -W * 2, -1], 6: [B * 2, W * 2, -1] };
const CARD: Form = { 2: [16, -W, -0.6], 3: [16, W, -0.6], 5: [16, 0, -1.4], 4: [32, 0, -2.6] };
const STINGER: Form = { ...DIAMOND, 6: [B * 4.3, 0, -3.2] };
const LINE: Form = { 2: [0, -W, 0], 3: [0, W, 0], 5: [0, W * 2, 0], 4: [0, -W * 2, 0] };
const mix = (a: Offset, b: Offset, u: number): Offset => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const team = (lead: Track, a: Form, b?: Form, t0 = 0, s = 1): Show => { const o: Show = { 1: lead }; for (const k of Object.keys(b ?? a) as unknown as Num[]) o[k] = follow(lead, (t) => (b ? mix(a[k]!, b[k]!, ease((t - t0) / s)) : a[k]!)); return o; };
const set = (s: Show, ref: Track, i: number, x: number, z: number, h: number, j = i) => { place(Object.values(s), ref, i, x, z, h, j); return s; };
/** Iguala la duración alargando en línea recta. */
const level = (s: Show) => { const n = Math.max(...Object.values(s).map((t) => t.length)); for (const k of Object.keys(s) as unknown as Num[]) { const t = s[k]!; if (t.length < n) s[k] = depart(t, t.length - 1, (p) => p.fly((n - t.length) * DT)).slice(0, n); } return s; };
const solo = (n: Num, p: Path, x: number, z: number, h: number): Show => set({ [n]: p.out }, p.out, p.marks.c, x, z, h);
/** Dos aviones que se cruzan en el centro en el mismo instante. */
const oppose = (a: Path, b: Path, gap: number, h = 0): Show => { const n = a.marks.c - b.marks.c; if (n) throw new Error('cruce sin sincronizar'); place([a.out], a.out, a.marks.c, 0, gap / 2, 180); place([b.out], b.out, b.marks.c, 0, -gap / 2, 0); if (h) b.out.forEach((k) => { k.p.y += h; }); return level({ 5: a.out, 6: b.out }); };
const V = 200, LEFT = 180, RIGHT = 0, IN = 90, OUT = -90;
/** Pase curvo: `z` negativo aleja la curva del público. */
const arc = (away: boolean, load: number, s: number) => { const p = new Path(110, V).fly(2.5); const i0 = p.out.length; p.turn(away ? -s : s, load, 1.6); p.marks.c = Math.round((i0 + p.out.length) / 2); return p.fly(2.5); };
const burst = (lead: Path, form: Form, legs: [Num, number, number][]) => { const s = team(lead.out, form); const i = lead.marks.c; for (const [n, deg, up] of legs) s[n] = depart(s[n]!, i, (p) => { if (up) p.pull(up, 900); if (deg) p.turn(deg, 3.4, 0.9); return p.fly(6); }); set(s, lead.out, i, 0, -620, IN); return level(s); };
const cross = (h: number, build: (i: number) => Path, hs: number[]): Show => { const s: Show = {}; ([1, 2, 3, 4] as Num[]).forEach((n, i) => { const p = build(i); place([p.out], p.out, p.marks.c, 0, 0, hs[i]); const dy = h + i * 15 - p.out[p.marks.c].p.y; p.out.forEach((k) => { k.p.y += dy; }); s[n] = p.out; }); return level(s); };

export interface Man { id: string; group: Group; alt?: boolean; build: () => Show }
const M: Man[] = [
  { id: 'loop-takeoff', group: 'rombo', build: () => { const p = new Path(18, 105).burn(true).accel(185, 8).mark().pull(360, 640).burn(false).fly(4); const s = team(p.out, { ...DIAMOND, 4: [34, 17, -1] }, DIAMOND, 1.5, 5); return set(s, p.out, p.marks.c, 150, 0, LEFT); } },
  { id: 'roll-takeoff', group: 'solos', build: () => solo(5, new Path(14, 110).burn(true).accel(150, 4).pull(6, 700).roll(360, 2.4).mark().pull(32, 700).fly(5), 100, 0, LEFT) },
  { id: 'max-climb', group: 'solos', build: () => { const p = new Path(14, 110).burn(true).accel(190, 6).mark(); p.energy = 0.2; return solo(6, p.pull(90, 520).fly(3).pull(90, 380).burn(false).fly(0.8).pull(90, 480).recover(180, 560).fly(4), -250, 0, LEFT); } },
  { id: 'opener', group: 'rombo', build: () => { const p = new Path(170, V).fly(6).mark().pull(90, 640).roll(90, 1.8).pull(180, 480).recover(170, 640).fly(4); return set(team(p.out, DIAMOND), p.out, p.marks.c, 250, -60, OUT); } },
  { id: 'crossover', group: 'solos', build: () => { const a = new Path(170, 230).fly(5).mark(), i = a.marks.c; const s: Show = { 5: a.out, 6: follow(a.out, () => [16, 13, 9]) }; set(s, a.out, i, -6, 60, OUT); return level({ 5: depart(s[5]!, i, (p) => p.turn(95, 6, 0.6).fly(4)), 6: depart(s[6]!, i, (p) => p.turn(-95, 6, 0.6).fly(4)) }); } },
  { id: 'diamond-review', group: 'rombo', build: () => { const p = arc(true, 3, 66); return set(team(p.out, DIAMOND), p.out, p.marks.c, 0, -190, LEFT); } },
  { id: 'knife', group: 'solos', build: () => solo(6, new Path(70, 230).fly(3).roll(-90, 0.8).fly(2.6).mark().fly(2.6).roll(90, 0.8).fly(3), 0, 100, RIGHT) },
  { id: 'diamond-roll', group: 'rombo', build: () => { const p = new Path(150, V).fly(3); const i = p.out.length; p.barrel(80, 12); p.marks.c = i + 120; return set(team(p.fly(3).out, DIAMOND), p.out, p.marks.c, 0, 0, RIGHT, 0); } },
  { id: 'calypso', group: 'solos', build: () => { const p = new Path(80, V).fly(6.5).mark().fly(6.5); const s: Show = { 5: twist(twist(p.out, 1, 1.4, 180), 10.6, 1.4, 180), 6: follow(p.out, () => [6, 11.2, 0]) }; return set(s, p.out, p.marks.c, 0, 80, LEFT); } },
  { id: 'echelon', group: 'rombo', build: () => { const p = arc(false, 3, 66); return set(team(p.out, ECHELON), p.out, p.marks.c, 0, -190, RIGHT); } },
  { id: 'sneak', group: 'solos', build: () => solo(5, new Path(46, 305).burn(true).fly(6).mark().fly(1).pull(38, 1700).fly(3.5), 0, 120, RIGHT) },
  { id: 'slow-roll', group: 'solos', build: () => solo(6, new Path(90, V).fly(3).roll(180, 5).mark().roll(180, 5).fly(3), 0, 60, RIGHT) },
  { id: 'aileron', group: 'solos', build: () => solo(5, new Path(80, 220).fly(2.5).pull(5, 1500).roll(-540, 2.5).mark().roll(-540, 2.5).pull(-5, 1500).fly(2.5), 0, 60, LEFT) },
  { id: 'bonton', group: 'rombo', build: () => { const p = new Path(110, V).fly(6).mark().fly(6); const s = team(p.out, { 2: [9, -12.5, -0.5], 3: [9, 12.5, -0.5], 4: [18, 0, -1.6] }); for (const n of [1, 2, 3, 4] as Num[]) s[n] = twist(s[n]!, 4.7, 2.6, 360); return set(s, p.out, p.marks.c, 0, 0, LEFT); } },
  { id: 'opposing-knife', group: 'solos', build: () => { const f = (d: number) => new Path(75, 215).fly(3.4).roll(90 * d, 0.7).fly(1.9).mark().fly(1.9).roll(-90 * d, 0.7).fly(3.4); return oppose(f(1), f(1), 36); } },
  { id: 'trail-diamond', group: 'rombo', build: () => { const p = arc(true, 2.4, 110); return set(team(p.out, TRAIL, DIAMOND, 4, 7), p.out, p.marks.c, 0, -60, RIGHT); } },
  { id: 'opposing-inverted', group: 'solos', build: () => { const f = () => new Path(75, 215).fly(3).roll(180, 1.1).fly(1.9).mark().fly(1.9).roll(180, 1.1).fly(3); return oppose(f(), f(), 34); } },
  { id: 'trail-clover', group: 'rombo', build: () => { const p = new Path(150, V).fly(5).mark().pull(90, 640).roll(-90, 1.8).pull(180, 480).recover(150, 640).fly(5); return set(team(p.out, TRAIL, DIAMOND, 6, 10), p.out, p.marks.c, 200, -1000, IN); } },
  { id: 'low-burst', group: 'rombo', build: () => burst(new Path(420, V).pull(-9, 1600).fly(5).pull(9, 1600).fly(0.5).mark().fly(1), STINGER, [[1, 0, 14], [2, -88, 0], [3, 88, 0], [4, -40, 5], [6, 40, 5]]) },
  { id: 'low-cross', group: 'rombo', build: () => cross(165, () => new Path(150, V).turn(-55, 3.2, 1).turn(235, 3.6, 1).fly(4).mark().fly(5), [20, 70, 110, 160].map((a) => a * 2)) },
  { id: 'high-alpha', group: 'solos', build: () => { const p = new Path(95, 72).alpha(25, 22).mark().burn(true); p.energy = 0; return solo(5, p.accel(120, 3).pull(62, 260).fly(6), -250, 90, LEFT); } },
  { id: 'five-loop', group: 'rombo', build: () => { const p = new Path(120, V).fly(5).mark().pull(360, 720).fly(5); return set(team(p.out, CARD), p.out, p.marks.c, 0, 0, LEFT); } },
  { id: 'vertical-rolls', group: 'solos', build: () => { const p = new Path(60, 245).burn(true).fly(4).mark().pull(90, 760); p.energy = 0.62; return solo(5, p.roll(360, 2.4).roll(360, 2.6).roll(360, 2.8).roll(360, 3).fly(1.5), -350, 0, RIGHT); } },
  { id: 'line-break', group: 'rombo', build: () => { const p = new Path(120, V).fly(5).mark().pull(360, 720, [90, 'v']).fly(5); const s = team(p.out, LINE); s[4] = depart(s[4]!, p.marks.v, (k) => { return k.roll(180, 1.4).pull(180, 420).recover(160, 520).fly(8); }); return set(level(s), p.out, p.marks.c, -300, 0, RIGHT); } },
  { id: 'max-turn', group: 'solos', build: () => { const p = new Path(100, 190).burn(true).fly(4).mark().turn(-360, 7, 0.8).fly(1.6).pull(225, 520).roll(180, 1.6).recover(150, 900).burn(false).fly(2); return solo(5, p, -100, 130, RIGHT); } },
  { id: 'diamond-360', group: 'delta', build: () => { const p = new Path(170, V).fly(3).mark().turn(360, 2.6, 2).fly(4); const t = team(p.out, { ...DIAMOND, 5: [360, -190, 40], 6: [430, 210, 60] }, DELTA, 3, 26); return set(t, p.out, p.marks.c, 0, 40, OUT); } },
  { id: 'delta-review', group: 'delta', build: () => { const p = arc(false, 2.3, 105); return set(team(p.out, DELTA), p.out, p.marks.c, 0, -60, LEFT); } },
  { id: 'delta-roll', group: 'delta', build: () => { const p = new Path(160, V).fly(3); const i = p.out.length; p.barrel(90, 13); p.marks.c = i + 130; return set(team(p.fly(3).out, DELTA), p.out, p.marks.c, 0, 0, RIGHT, 0); } },
  { id: 'delta-loop', group: 'delta', build: () => { const p = new Path(120, 205).fly(5).mark().pull(360, 740).fly(5); return set(team(p.out, DELTA), p.out, p.marks.c, 0, 0, LEFT); } },
  { id: 'delta-burst', group: 'delta', build: () => burst(new Path(520, V).pull(-11, 1600).fly(5).pull(11, 1600).fly(0.4).mark().fly(1), DELTA, [[1, 12, 16], [4, -12, 7], [2, -52, 3], [3, 52, 3], [5, -100, 0], [6, 100, 0]]) },
  { id: 'split-s', group: 'solos', build: () => { const f = () => { const p = new Path(120, 215).fly(2).pull(45, 700).fly(6.2).roll(180, 1.4).pull(45, 600).fly(1.2).mark().fly(1.4); return p.pull(90, 560).recover(130, 600).fly(7); }; return oppose(f(), f(), 40); } },
  { id: 'high-burst', group: 'rombo', build: () => { const p = new Path(110, 215).burn(true).fly(4).mark().pull(90, 640).fly(1).mark('b').fly(1); const s = team(p.out, DIAMOND), i = p.marks.b; for (const [n, r] of [[1, 180], [2, -90], [3, 90], [4, 0]] as [Num, number][]) s[n] = depart(s[n]!, i, (k) => { return (r ? k.roll(r, 1.1) : k.fly(1.1)).pull(118, 430).fly(4); }); const c = new Path(110, 260).burn(true); c.energy = 0.4; const wait = 3.4; c.fly(4 + wait).mark().pull(90, 800); for (let j = 0; j < 5; j++) c.roll(360, 1.7); c.fly(1); set(s, p.out, p.marks.c, -400, 0, RIGHT); place([c.out], c.out, c.marks.c, -400, 0, RIGHT); s[5] = c.out; return level(s); } },
  { id: 'high-cross', group: 'rombo', build: () => cross(165, () => { const p = new Path(1500, 150).roll(180, 1.6).fly(1.4).pull(180, 620); return p.fly(5).mark().fly(5); }, [0, 90, 180, 270]) },
  { id: 'pitch', group: 'rombo', build: () => { const p = new Path(130, V).fly(5).mark().fly(14); const s = team(p.out, ECHELON); ([1, 2, 3, 4] as Num[]).forEach((n, i) => { s[n] = depart(s[n]!, p.marks.c + i * 30, (k) => k.roll(58, 0.6).pull(180, 540).roll(122, 1.6).fly(4)); }); return set(level(s), p.out, p.marks.c, 250, 0, LEFT); } },
  { id: 'reflection', group: 'solos', build: () => { const p = new Path(95, V).fly(7).mark().fly(4); const s: Show = { 6: p.out, 5: twist(twist(follow(p.out, () => [2.5, 0, 9]), 1, 1.5, 180), 8.6, 1.4, 180) }; const i = Math.round(10.2 / DT); s[5] = depart(s[5]!, i, (k) => k.roll(58, 0.6).pull(180, 540).roll(122, 1.6).fly(3)); s[6] = depart(s[6]!, i + 14, (k) => k.roll(58, 0.6).pull(180, 540).roll(122, 1.6).fly(3)); return set(level(s), p.out, p.marks.c, 150, 60, LEFT); } },
  { id: 'eight-point', group: 'solos', alt: true, build: () => { const p = new Path(85, V).fly(2.4); for (let i = 0; i < 8; i++) { p.roll(45, 0.3).fly(0.6); if (i === 3) p.mark(); } return solo(5, p.fly(2.4), 0, 60, RIGHT); } },
  { id: 'four-point', group: 'solos', alt: true, build: () => { const f = () => new Path(85, 210).fly(2.4).roll(90, 0.4).fly(1).roll(90, 0.4).fly(0.7).mark().fly(0.7).roll(90, 0.4).fly(1).roll(90, 0.4).fly(2.4); return oppose(f(), f(), 34); } },
  { id: 'high-low', group: 'rombo', alt: true, build: () => { const p = new Path(260, 175).fly(8).mark().fly(7); const s = set(team(p.out, DIAMOND), p.out, p.marks.c, 0, 0, LEFT); const c = new Path(60, 310).burn(true).fly(8).mark(); c.energy = 0.6; c.fly(0.6).pull(75, 1350).fly(3); place([c.out], c.out, c.marks.c, 0, 60, LEFT); s[5] = c.out; return level(s); } },
  { id: 'inverted-inverted', group: 'solos', alt: true, build: () => solo(6, new Path(80, V).fly(2).roll(180, 1.1).fly(3.4).roll(180, 1.1).mark().roll(180, 1.1).fly(3.4).roll(180, 1.1).fly(2), 0, 70, LEFT) },
  { id: 'inverted', group: 'solos', alt: true, build: () => solo(5, new Path(80, V).fly(2).roll(180, 1.2).fly(3.6).mark().fly(3.6).roll(180, 1.2).fly(2), 0, 70, LEFT) },
  { id: 'diamond-flat', group: 'rombo', alt: true, build: () => { const p = new Path(95, V).fly(7).mark().fly(7); return set(team(p.out, DIAMOND), p.out, p.marks.c, 0, 0, RIGHT); } },
  { id: 'five-flat', group: 'rombo', alt: true, build: () => { const p = new Path(155, V).fly(7).mark().fly(7); return set(team(p.out, CARD), p.out, p.marks.c, 0, 0, LEFT); } },
  { id: 'line-flat', group: 'rombo', alt: true, build: () => { const p = new Path(95, V).fly(7).mark().fly(7); return set(team(p.out, LINE), p.out, p.marks.c, 0, 0, RIGHT); } },
  { id: 'delta-blueout', group: 'delta', alt: true, build: () => { const p = new Path(110, V).fly(7).mark().fly(0.6).pull(42, 1100).fly(4); const s = set(team(p.out, DELTA), p.out, p.marks.c, 0, 0, RIGHT); for (const n of [5, 6] as Num[]) s[n] = depart(s[n]!, p.marks.c + 6, (k) => k.fly(11)); const m = Math.min(...Object.values(s).map((t) => t.length)); for (const n of Object.keys(s) as unknown as Num[]) s[n] = s[n]!.slice(0, m); return s; } },
  { id: 'high-rejoin', group: 'rombo', alt: true, build: () => { const p = new Path(420, 190).fly(2).mark().turn(-200, 2.4, 2).fly(5); return set(team(p.out, { 2: [240, -190, 30], 3: [280, 200, 50], 4: [420, 20, 70] }, DIAMOND, 2, 20), p.out, p.marks.c, 1200, -500, LEFT); } },
];
export const MANEUVERS = M;
export { DT };
