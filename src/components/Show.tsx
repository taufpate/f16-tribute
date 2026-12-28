'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Finish } from '@/engine/jet';
import type { Airshow, Cam, Tick } from '@/engine/show/airshow';
import { PDF, type Maneuver } from '@/data/show';
import { LUGARES, nombres, type LugarId } from '@/data/lugares';
import { path, type T } from '@/i18n';
import { LangSwitch, useLang, useT } from './Lang';

const cams = (t: T): [Cam, string][] => [['director', t('Director', 'Director')], ['publico', t('Público', 'Crowd')], ['persecucion', t('Persecución', 'Chase')], ['cabina', t('Cabina', 'Cockpit')], ['ala', t('Ala', 'Wing')], ['cola', t('Cola', 'Tail')], ['cenital', t('Desde arriba', 'From above')], ['orbita', t('Órbita libre', 'Free orbit')]];
const roles = (t: T) => ['', t('Líder', 'Leader'), t('Ala izquierda', 'Left wing'), t('Ala derecha', 'Right wing'), t('Cierre', 'Slot'), t('Solista líder', 'Lead solo'), t('Solista opuesto', 'Opposing solo')];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function Show({ list, finish }: { list: Maneuver[]; finish: Finish }) {
  const t = useT(), lang = useLang(); const CAMS = cams(t), ROLES = roles(t); const cv = useRef<HTMLCanvasElement>(null), air = useRef<Airshow | null>(null);
  const [st, setSt] = useState<'carga' | 'ok' | 'error'>('carga'); const [prog, setProg] = useState(0); const [id, setId] = useState(list[0].id); const [k, setK] = useState<Tick | null>(null);
  const [cam, setCam] = useState<Cam>('director'); const [jet, setJet] = useState(0); const [ships, setShips] = useState<number[]>([]); const [rate, setRate] = useState(1); const [smoke, setSmoke] = useState(true); const [ribbon, setRibbon] = useState(false); const [mute, setMute] = useState(true); const [auto, setAuto] = useState(true); const [open, setOpen] = useState(false); const [big, setBig] = useState(false); const [done, setDone] = useState(false);
  const st0 = useRef({ id, auto, cam, jet }); st0.current = { id, auto, cam, jet }; const i = list.findIndex((m) => m.id === id), m = list[i]; const show = useMemo(() => list.filter((x) => !x.alt), [list]);
  const NAMES = nombres(t); const [site, setSite] = useState<LugarId>('desierto'); const [going, setGoing] = useState<number | null>(null);
  const travel = async (n: LugarId) => { const a = air.current; if (!a || going !== null || n === site) return; const old = site; setSite(n); setGoing(0); try { await a.setSite(n, setGoing); const u = new URL(location.href); if (n === 'desierto') u.searchParams.delete('lugar'); else u.searchParams.set('lugar', n); history.replaceState(null, '', u); } catch (e) { console.error(e); setSite(old); } setGoing(null); };
  const go = useCallback((n: string) => { const a = air.current; setId(n); setDone(false); if (a) { a.setManeuver(n); a.playing = true; setShips(a.ships); if (!a.ships.includes(st0.current.jet)) setJet(0); } try { history.replaceState(null, '', `#${n}`); } catch { /* */ } }, []);
  const step = useCallback((d: number) => { const j = list.findIndex((x) => x.id === st0.current.id); go(list[(j + d + list.length) % list.length].id); }, [list, go]);
  const pickCam = useCallback((c: Cam) => { air.current?.setCam(c); setCam(c); }, []); const pickJet = useCallback((n: number) => { air.current?.setJet(n); setJet(n); }, []);
  const play = useCallback(() => { const a = air.current; if (!a) return; a.toggle(!(a.playing && a.t < a.dur - 0.06)); setDone(false); }, []);
  const sound = useCallback(() => setMute((q) => { const a = air.current; if (a) { a.sound.start(); a.sound.mute(!q); } return !q; }), []);

  useEffect(() => {
    let dead = false; const h = location.hash.slice(1); const first = list.some((x) => x.id === h) ? h : list[0].id; setId(first); const co = matchMedia('(pointer: coarse)').matches; const q = new URLSearchParams(location.search);
    const probe = document.createElement('canvas').getContext('webgl2'); if (!probe) { setSt('error'); return; } probe.getExtension('WEBGL_lose_context')?.loseContext();
    void (async () => { try {
      const { Airshow } = await import('@/engine/show/airshow'); if (dead) return; const a = new Airshow(cv.current!, !co && q.get('calidad') !== 'baja', finish); air.current = a; a.id = first; const w = LUGARES.find((l) => l.id === q.get('lugar')); if (w) { a.site = w.id; setSite(w.id); } a.onTick = setK;
      a.onEnd = () => { const s = st0.current; const j = show.findIndex((x) => x.id === s.id); if (s.auto && j >= 0 && j < show.length - 1) window.setTimeout(() => { if (!dead && st0.current.id === s.id && a.t >= a.dur - 0.06) go(show[j + 1].id); }, 900); else setDone(true); };
      if (process.env.NODE_ENV === 'development' || q.has('debug')) (window as unknown as { air: Airshow }).air = a;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { a.setCam('publico'); setCam('publico'); setAuto(false); }
      await a.load(setProg); if (dead) return; setShips(a.ships); a.start(); setSt('ok');
    } catch (e) { console.error(e); if (!dead) setSt('error'); } })();
    return () => { dead = true; air.current?.dispose(); air.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { const f = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !air.current) return; const tg = e.target as HTMLElement; const c = e.code; if (c === 'Escape') { setOpen(false); setBig(false); return; } if (tg.tagName === 'INPUT' || tg.tagName === 'SUMMARY') return;
    if (c === 'Space') { if (tg.tagName === 'BUTTON' || tg.tagName === 'A') return; e.preventDefault(); play(); } if (c === 'ArrowRight' || c === 'ArrowLeft') air.current.seek(air.current.t + (c === 'ArrowRight' ? 2 : -2)); if (c === 'KeyN') step(1); if (c === 'KeyB') step(-1); if (c === 'KeyM') sound();
    if (c === 'KeyC') { const o = cams((a) => a).map((x) => x[0]); pickCam(o[(o.indexOf(st0.current.cam) + 1) % o.length]); } if (/^Digit[0-6]$/.test(c)) { const n = +c[5]; if (!n || air.current.ships.includes(n)) pickJet(n); }
  }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [play, step, pickCam, pickJet, sound]);
  useEffect(() => { const w = cv.current; if (!w) return; const f = (e: WheelEvent) => { e.preventDefault(); air.current?.zoom(Math.exp(-e.deltaY * 0.0012)); }; w.addEventListener('wheel', f, { passive: false }); return () => w.removeEventListener('wheel', f); }, []);
  const pts = useRef(new Map<number, { x: number; y: number }>()); const up = (e: React.PointerEvent) => { pts.current.delete(e.pointerId); };
  const move = (e: React.PointerEvent) => { const p = pts.current, o = p.get(e.pointerId); if (!o) return; const a = air.current; if (p.size === 1) a?.drag(e.clientX - o.x, e.clientY - o.y); else { const q = [...p].find(([n]) => n !== e.pointerId)![1]; a?.zoom(Math.hypot(e.clientX - q.x, e.clientY - q.y) / Math.max(20, Math.hypot(o.x - q.x, o.y - q.y))); } p.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const groups: [string, Maneuver[]][] = [[t('El espectáculo, en orden', 'The show, in order'), show], [t('Alternativas del espectáculo bajo y plano', 'Low and flat show alternatives'), list.filter((x) => x.alt)]];
  const paused = !k?.playing; const live = CAMS.find((c) => c[0] === k?.cam)?.[1];
  return (
    <main className={`air st-${st} ${open ? 'open' : ''}`}>
      <canvas ref={cv} aria-label={t('Vista 3D de la acrobacia', '3D view of the maneuver')} onPointerDown={(e) => { pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); e.currentTarget.setPointerCapture(e.pointerId); if (cam === 'director') { const c = k?.cam ?? 'publico'; pickCam(c === 'director' ? 'publico' : c); } }} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <header className="air-top"><a href={path('tb', lang)}>{t('Todo sobre el equipo', 'All about the team')}</a><h1>Thunderbirds</h1><LangSwitch route="air" /></header>
      {st === 'carga' && <div className="sim-load" role="status"><p>{t('Alineando seis aviones', 'Lining up six jets')}</p><i style={{ transform: `scaleX(${prog})` }} /></div>}
      {st === 'ok' && <>
        <button className="air-open" aria-expanded={open} aria-controls="figuras" onClick={() => setOpen(!open)}>{open ? t('Cerrar', 'Close') : t('Figuras', 'Maneuvers')}</button>
        <nav id="figuras" className="air-list" aria-label={t('Figuras', 'Maneuvers')}>{groups.map(([n, l]) => <section key={n}><h2>{n}</h2><ol>{l.map((x) => <li key={x.id}><button aria-current={x.id === id || undefined} onClick={() => { go(x.id); setOpen(false); }}>{x.name}</button></li>)}</ol></section>)}</nav>
        <aside className="air-info" aria-live="polite"><h2>{m.name}</h2><p>{m.text}</p>
          {m.img ? <figure><button onClick={() => setBig(true)} aria-label={t('Ampliar el diagrama', 'Enlarge the diagram')}><img src={m.img.src} width={m.img.w} height={m.img.h} alt={t(`Diagrama oficial de ${m.name}`, `Official diagram of ${m.name}`)} /></button><figcaption>{t('Diagrama', 'Diagram')}: <a href={PDF.url} rel="noopener">{PDF.author}, {PDF.title}</a></figcaption></figure> : <p className="air-note">{t('El documento oficial no trae diagrama de esta figura.', 'The official document has no diagram for this maneuver.')}</p>}</aside>
        <div className="air-ctl">
          <div className="air-row"><div className="seg" role="group" aria-label={t('Cámara', 'Camera')}>{CAMS.map(([c, n]) => <button key={c} aria-pressed={cam === c} onClick={() => pickCam(c)}>{n}</button>)}</div>
            <div className="seg jets" role="group" aria-label={t('Avión que sigue la cámara', 'Jet the camera follows')}><button aria-pressed={!jet} onClick={() => pickJet(0)}>{t('Todos', 'All')}</button>{[1, 2, 3, 4, 5, 6].map((n) => <button key={n} disabled={!ships.includes(n)} aria-pressed={jet === n} title={ROLES[n]} aria-label={`${n}, ${ROLES[n]}`} onClick={() => pickJet(n)}>{n}</button>)}</div></div>
          <div className="air-row air-bar"><button className="air-play" onClick={play}>{done ? t('Repetir', 'Replay') : paused ? t('Seguir', 'Play') : t('Pausa', 'Pause')}</button><button className="air-snd" onClick={sound} aria-pressed={!mute} aria-label={t('Sonido', 'Sound')}><span className="lg">{mute ? t('Activar sonido', 'Sound on') : t('Quitar sonido', 'Sound off')}</span><span className="sm">{t('Sonido', 'Sound')}</span></button>
            <input type="range" min={0} max={k?.dur ?? 1} step={0.05} value={k?.t ?? 0} aria-label={t('Momento de la figura', 'Position in the maneuver')} aria-valuetext={clock(k?.t ?? 0)} onChange={(e) => { air.current?.seek(+e.target.value); setDone(false); }} /><span className="mono">{clock(k?.t ?? 0)} / {clock(k?.dur ?? 0)}</span>
            <button onClick={() => step(-1)}>{t('Anterior', 'Previous')}</button><button onClick={() => step(1)}>{t('Siguiente', 'Next')}</button></div>
          <div className="air-row air-tog"><label className="air-site">{t('Escenario', 'Setting')}<select value={site} disabled={going !== null} onChange={(e) => { void travel(e.target.value as LugarId); e.target.blur(); }}><option value="desierto">{t('Base en el desierto', 'Desert air base')}</option>{LUGARES.map((l) => <option key={l.id} value={l.id}>{NAMES[l.id].name}</option>)}</select>{going !== null && <i role="status" aria-label={t('Cargando el escenario', 'Loading the setting')} style={{ transform: `scaleX(${Math.max(0.05, going)})` }} />}</label><div className="seg" role="group" aria-label={t('Velocidad', 'Speed')}>{[0.25, 0.5, 1, 2].map((r) => <button key={r} aria-pressed={rate === r} onClick={() => { setRate(r); if (air.current) air.current.rate = r; }}>{lang === 'en' ? r : String(r).replace('.', ',')}×</button>)}</div>
            <label><input type="checkbox" checked={smoke} onChange={(e) => { setSmoke(e.target.checked); if (air.current) air.current.smoke = e.target.checked; }} />{t('Humo', 'Smoke')}</label>
            <label><input type="checkbox" checked={ribbon} onChange={(e) => { setRibbon(e.target.checked); if (air.current) air.current.ribbon = e.target.checked; }} />{t('Trayectoria', 'Flight path')}</label>
            <label><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />{t('Función completa', 'Full show')}</label>
            {k && <p className="mono air-num"><span>{ROLES[k.jet]}</span> {Math.round(k.kt)} kt, {Math.round(k.ft / 10) * 10} ft, {k.g.toFixed(1).replace('.', lang === 'en' ? '.' : ',')} g{cam === 'director' && <span className="air-live">{live}</span>}</p>}</div>
        </div></>}
      {st === 'error' && <div className="air-flat"><p className="lead">{t('Este navegador no puede mostrar la escena 3D. Aquí están las figuras con sus diagramas oficiales.', 'This browser cannot show the 3D scene. Here are the maneuvers with their official diagrams.')} <a href={PDF.url} rel="noopener">{PDF.author}, {PDF.title}</a></p><ol>{list.map((x) => <li key={x.id}>{x.img && <img src={x.img.src} width={x.img.w} height={x.img.h} alt="" loading="lazy" />}<h2>{x.name}</h2><p>{x.text}</p></li>)}</ol></div>}
      {big && m.img && <div className="air-big" role="dialog" aria-modal="true" aria-label={m.name} onClick={() => setBig(false)}><button autoFocus>{t('Cerrar', 'Close')}</button><img src={m.img.src} width={m.img.w} height={m.img.h} alt={m.name} /></div>}
    </main>);
}
