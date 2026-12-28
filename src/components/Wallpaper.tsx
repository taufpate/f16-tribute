'use client';
import { useEffect, useRef } from 'react';
import type { Finish } from '@/engine/jet';
import type { Stage as S, Shot } from '@/engine/stage';
/** Planos lentos para el fondo de escritorio. El avión queda a la derecha, lejos de los iconos habituales del centro. */
const FLY: Shot[] = [
  { t: [-1, 0, 0], az: 40, el: 6, d: 27, fov: 30, sy: -0.02 }, { t: [-1, 0.2, 0], az: 118, el: 10, d: 25, fov: 30 }, { t: [-0.5, 0.2, 0], az: 205, el: 14, d: 25, fov: 30 },
  { t: [-1, 0, 0], az: 312, el: 4, d: 27, fov: 30 }, { t: [-1, 0, 0], az: 66, el: 42, d: 28, fov: 30 },
];
const PARK: Shot[] = [{ t: [-1, 0, 0], az: 46, el: 8, d: 25, fov: 30, sy: -0.02 }, { t: [-1, 0, 0], az: 100, el: 5, d: 26, fov: 30 }, { t: [0, 0, 0], az: 150, el: 11, d: 24, fov: 30 }, { t: [-1, 0, 0], az: 320, el: 14, d: 26, fov: 30 }];
declare global { interface Window { f16?: { livery(id: string): void; scene(s: 'sky' | 'hangar'): void; pause(p: boolean): void; still(): string; ready: boolean } } }
import { useT } from './Lang';
export function Wallpaper({ list }: { list: { id: string; title: string; finish: Finish; iso3: string }[] }) {
  const t = useT(); const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let s: S | null = null; let dead = false; let timer = 0;
    (async () => {
      const m = await import('@/engine/stage'); if (dead) return; const q = new URLSearchParams(location.search); const pick = (id: string | null) => list.find((l) => l.id === id) ?? list[0];
      let set: 'sky' | 'hangar' = q.get('escena') === 'hangar' ? 'hangar' : 'sky'; const l = pick(q.get('librea')); let i = 0;
      s = new m.Stage(ref.current!, { livery: l.id, finish: l.finish, quality: 'high', fps: Number(q.get('fps')) || 30, set }); s.interactive = false;
      s.state = { gear: set === 'hangar' ? 1 : 0, nozzle: 0.35 }; const shots = () => (set === 'sky' ? FLY : PARK); s.shot(shots()[0], { snap: true });
      const next = () => { i = (i + 1) % shots().length; s!.shot(shots()[i], { rate: 0.12 }); s!.autoSpin = 0.35; };
      await s.load(); if (dead) return; s.start(); s.autoSpin = 0.35; timer = window.setInterval(next, 45000);
      window.f16 = { ready: true, livery: (id) => { const x = pick(id); void s!.jet.setLivery(x.id, x.finish); }, scene: (n) => { set = n; i = 0; s!.setScene(n); s!.state = { gear: n === 'hangar' ? 1 : 0 }; s!.shot(shots()[0], { rate: 0.6 }); }, pause: (p) => (p ? s!.stop() : s!.start()), still: () => s!.still() };
      (window as unknown as { webkit?: { messageHandlers?: { f16?: { postMessage(m: unknown): void } } } }).webkit?.messageHandlers?.f16?.postMessage(list.map(({ id, title, iso3 }) => ({ id, title, iso3 })));
    })();
    return () => { dead = true; clearInterval(timer); s?.dispose(); };
  }, [list]);
  return <div style={{ position: 'fixed', inset: 0, background: '#0b0e12' }}><canvas ref={ref} style={{ width: '100%', height: '100%', display: 'block' }} aria-label={t("F-16 en vuelo", "F-16 in flight")} /></div>;
}
