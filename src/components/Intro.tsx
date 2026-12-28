'use client';
import { useEffect, useRef, useState } from 'react';
import type { Stage } from '@/engine/stage';
import { Intro, LENGTH } from '@/engine/intro';
import { IntroSound, preloadIntro } from '@/engine/sim/sound';
import { SHOTS } from '@/data/scenes';
import { useT } from './Lang';

const KEY = 'f16-intro';
/** La intro sale sola una vez, y solo si se entra por arriba de la página. `?intro` la fuerza. */
export function firstVisit() {
  if (new URLSearchParams(location.search).has('intro')) return true;
  if (location.hash || scrollY > 40) return false;
  try { return !localStorage.getItem(KEY); } catch { return false; }
}

export function IntroPlayer({ stage, end }: { stage: Stage; end: () => void }) {
  const t = useT(); const snd = useRef<IntroSound | null>(null); const [loud, setLoud] = useState(false);
  useEffect(() => {
    try { localStorage.setItem(KEY, '1'); } catch { /* navegación privada: se verá otra vez */ }
    const root = document.documentElement; root.classList.add('intro');
    const i = new Intro(); void preloadIntro().catch(() => { /* la intro sigue en silencio */ }); i.onFrame = (f) => { root.classList.toggle('intro-open', f.title > 0); snd.current?.sync(i.t); }; i.onEnd = end;
    stage.shot(SHOTS.hero, { snap: true }); stage.play(i); stage.start();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') end(); }; const away = () => { if (scrollY > 40) end(); };
    addEventListener('keydown', key); addEventListener('scroll', away, { passive: true });
    return () => { removeEventListener('keydown', key); removeEventListener('scroll', away); root.classList.remove('intro', 'intro-open'); stage.cut(SHOTS.hero); const s = snd.current; snd.current = null; const done = i.t >= LENGTH; s?.mute(true, done ? 0.7 : 0.08); setTimeout(() => s?.dispose(), done ? 3500 : 500); };
  }, [stage, end]);
  const sound = () => { const s = (snd.current ??= new IntroSound()); s.mute(loud); setLoud(!loud); };
  return (
    <div className="intro-ui">
      <button onClick={sound} aria-pressed={loud}>{loud ? t('Quitar sonido', 'Sound off') : t('Activar sonido', 'Sound on')}</button>
      <button onClick={end}>{t('Saltar intro', 'Skip intro')}</button>
    </div>
  );
}
