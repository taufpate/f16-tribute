'use client';
import { useEffect, useState } from 'react';
import { LangSwitch, useLang, useT } from './Lang';
import { doors } from './Doors';
import { path, type Route } from '@/i18n';
/** La barra pasa a tinta oscura sobre las páginas de papel claro. */
const LIGHT = '.paper,.sheet,.arm,.tbs';
export function Nav({ route, at }: { route: Route; at: Route }) {
  const t = useT(), lang = useLang(); const [light, setLight] = useState(at === 'data' || at === 'arms' || at === 'tb'); const [open, setOpen] = useState(false); const [away, setAway] = useState(false); const [deep, setDeep] = useState(false);
  useEffect(() => { const f = () => setLight([...document.querySelectorAll(LIGHT)].some((e) => { const r = e.getBoundingClientRect(); return r.top < 40 && r.bottom > 40; })); let y = scrollY; const g = () => { const n = scrollY; setDeep(n > 60); if (Math.abs(n - y) > 6 || n < 60) { setAway(n > 120 && n > y); y = n; } }; f(); g(); addEventListener('scroll', g, { passive: true }); addEventListener('scroll', f, { passive: true }); return () => { removeEventListener('scroll', f); removeEventListener('scroll', g); }; }, []);
  useEffect(() => { document.documentElement.classList.toggle('lock', open); const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false); addEventListener('keydown', k); return () => { document.documentElement.classList.remove('lock'); removeEventListener('keydown', k); }; }, [open]);
  return <header className={`nav ${open ? 'open' : ''}`} data-light={light} data-away={away && !open} data-deep={deep} onFocus={() => setAway(false)}><a className="brand" href={path('home', lang)} aria-label={t('F-16, portada', 'F-16, home')}>F-16</a><button className="burger" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>{open ? t('Cerrar', 'Close') : t('Menú', 'Menu')}</button>
    <nav id="menu" aria-label={t('Páginas', 'Pages')}>{doors(t).map((d) => <a key={d.r} href={path(d.r, lang)} aria-current={d.r === at ? 'page' : undefined}>{d.name}</a>)}<LangSwitch route={route} /></nav></header>;
}
