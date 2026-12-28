'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Stage as StageT } from '@/engine/stage';
import type { Livery, Note } from '@/data';
import type { JetState } from '@/engine/rig';
import { useLang, useT } from './Lang';
import { path, type T } from '@/i18n';
import { IntroPlayer, firstVisit } from './Intro';
import { COCKPIT, HOTS, SHOTS, VIEWS } from '@/data/scenes';

type Mode = 'boot' | 'live' | 'fallback';
export type Chapter = 'hero' | 'explore' | 'livery' | 'cockpit' | 'none';
const Ctx = createContext<{ stage: StageT | null; mode: Mode }>({ stage: null, mode: 'boot' });
const useStage = () => useContext(Ctx);

/** Ancla un botón a un punto del modelo, escribiendo directo en el DOM en cada fotograma. */
function usePins(stage: StageT | null, on: boolean, pts: { id: string; p: [number, number, number] }[]) {
  const refs = useRef(new Map<string, HTMLElement>());
  useEffect(() => {
    if (!stage || !on) return; const prev = stage.onFrame;
    stage.onFrame = () => { const put: { x: number; y: number }[] = []; for (const { id, p } of pts) { const el = refs.current.get(id); if (!el) continue; const q = stage.project(p); if (q.on && put.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < 27)) q.on = false; else if (q.on) put.push(q); /* nunca dos puntos encimados */ el.style.transform = `translate3d(${q.x}px,${q.y}px,0)`; el.style.visibility = q.on ? 'visible' : 'hidden'; } };
    return () => { stage.onFrame = prev; };
  }, [stage, on, pts]);
  return (id: string) => (el: HTMLElement | null) => { if (el) refs.current.set(id, el); else refs.current.delete(id); };
}

export function Experience({ only, liveries, airframe, systems }: { only: Exclude<Chapter, 'none'>; liveries: Livery[]; airframe: Record<string, Note>; systems: Record<string, Note> }) {
  const t = useT(), lang = useLang(); const cv = useRef<HTMLCanvasElement>(null); const root = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<StageT | null>(null); const [mode, setMode] = useState<Mode>('boot'); const [pct, setPct] = useState(0);
  const [ch, setCh] = useState<Chapter>(only); const [liv, setLiv] = useState(liveries[0].id); const [zen, setZen] = useState(false);
  const cur = liveries.find((l) => l.id === liv)!; const [intro, setIntro] = useState(false);

  useEffect(() => {
    let dead = false; let s: StageT | null = null;
    (async () => {
      const m = await import('@/engine/stage'); const q = m.detectQuality(); if (dead) return; if (q === 'none') { setMode('fallback'); return; }
      try {
        s = new m.Stage(cv.current!, { livery: liveries[0].id, finish: liveries[0].finish, quality: q, title: only === 'hero' });
        cv.current!.addEventListener('stage-lost', () => setMode('fallback'));
        s.shot({ ...SHOTS.hero, az: 64, el: 13, d: 34 }, { snap: true }); const want = new URLSearchParams(location.search).get('librea'); const own = only === 'livery' ? liveries.find((l) => l.id === want) : undefined; await s.load((p) => setPct(only === 'cockpit' ? p * 0.6 : p)); if (own) { await s.jet.setLivery(own.id, own.finish); setLiv(own.id); } if (only === 'cockpit') await s.loadCockpit(); if (dead) return;
        const still = matchMedia('(prefers-reduced-motion: reduce)').matches; const first = only === 'hero' && !still && firstVisit(); if (first) { s.stop(); setIntro(true); } if (only === 'hero') s.shot(SHOTS.hero, { rate: 1.1, snap: still || first }); else { if (only !== 'cockpit') s.shot({ ...SHOTS[only], d: SHOTS[only].d * 1.25 }, { snap: true }); s.setScene(only === 'cockpit' ? 'cockpit' : 'hangar'); } if (!first) s.start(); setStage(s); setMode('live');
        if (process.env.NODE_ENV !== 'production' || location.search.includes('debug')) (window as unknown as { stage: StageT }).stage = s;
      } catch (e) { console.error(e); setMode('fallback'); }
    })();
    return () => { dead = true; s?.dispose(); };
  }, [liveries, only]);

  // capítulo activo según la sección que ocupa el centro de la pantalla
  useEffect(() => {
    const els = [...root.current!.querySelectorAll<HTMLElement>('[data-ch]')];
    const calc = () => { const mid = innerHeight * 0.5; let c: Chapter = 'none'; for (const e of els) { const r = e.getBoundingClientRect(); if (r.top <= mid && r.bottom > 0) c = e.dataset.ch as Chapter; } setCh(c); };
    let raf = 0; const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(calc); }; calc(); addEventListener('scroll', on, { passive: true }); addEventListener('resize', on); return () => { removeEventListener('scroll', on); removeEventListener('resize', on); };
  }, []);

  useEffect(() => {
    if (!stage) return;
    if (ch === 'none') { const t = setTimeout(() => stage.stop(), 500); return () => clearTimeout(t); }
    stage.start(); stage.titleOpacity = ch === 'hero' ? 1 : 0; stage.autoSpin = 0; stage.freeUnder = false; void stage.jet.compare(null);
    const calm = { canopy: 0, flaps: 0, brake: 0, burner: 0, explode: 0, yaw: 0, roll: 0, pitch: 0, nozzle: 0.35 };
    if (ch === 'hero') { stage.setScene('sky'); stage.state = { ...calm, gear: 0 }; stage.shot(SHOTS.hero, { rate: 1.8 }); }
    if (ch === 'explore') { stage.setScene('hangar'); stage.state = { ...calm, gear: 1 }; stage.shot(SHOTS.explore, { rate: 1.9 }); }
    if (ch === 'livery') { stage.setScene('hangar'); stage.state = { ...calm, gear: 1 }; stage.shot(innerWidth < innerHeight ? { ...SHOTS.livery, sy: -0.09 } : SHOTS.livery, { rate: 2 }); setTimeout(() => void stage.loadCockpit(), 1500); }
    if (ch === 'cockpit') { stage.setScene('cockpit'); stage.state = { ...calm, gear: 0 }; stage.lookAt({ yaw: 0, pitch: -15, fov: 64 }); }
  }, [stage, ch]);

  const endIntro = useCallback(() => setIntro(false), []);
  useEffect(() => { if (intro && stage && ch !== 'hero') setIntro(false); }, [intro, stage, ch]);

  const pick = useCallback((id: string) => { setLiv(id); const l = liveries.find((x) => x.id === id)!; void stage?.jet.setLivery(id, l.finish); const u = new URL(location.href); u.searchParams.set('librea', id); history.replaceState(null, '', u); }, [stage, liveries]);
  useEffect(() => { document.documentElement.classList.toggle('zen', zen); if (zen) scrollTo(0, 0); if (stage) stage.wheelZoom = zen; const k = (e: KeyboardEvent) => e.key === 'Escape' && setZen(false); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [zen, stage]);

  return (
    <Ctx.Provider value={{ stage, mode }}>
      <div ref={root} className={`exp solo mode-${mode}`} data-on={ch}>
        <div className="stage" aria-hidden={mode !== 'live'}>
          <canvas ref={cv} role="img" aria-label={t("Modelo 3D interactivo del F-16. Arrastra para girarlo.", "Interactive 3D model of the F-16. Drag to turn it.")} />
          {mode === 'fallback' && <picture className="still"><img src={`/posters/${ch === 'hero' ? 'hero' : ch === 'cockpit' ? 'cabina' : `liv-${liv}`}.webp`} alt={ch === 'cockpit' ? t("Cabina del F-16", "F-16 cockpit") : t(`F-16 con la librea ${cur.title}`, `F-16 in the ${cur.title} livery`)} /></picture>}
        </div>
        <div className={`boot ${mode === 'boot' ? '' : 'gone'}`} aria-hidden><i style={{ transform: `scaleX(${Math.max(0.04, pct)})` }} /></div>

        {only === 'hero' && <section data-ch="hero" id="inicio" className="ch hero">
          <h1 className={mode === 'live' ? 'sr' : 'h1-flat'}>F-16 <span>Fighting Falcon</span></h1>
          <div className="hero-foot">
            <p>{t("Nació como un experimento ligero y barato. Cinco décadas después, sigue siendo la medida con la que se compara a los demás cazas.", "It began as a cheap, lightweight experiment. Five decades later, it is still the yardstick other fighters are measured against.")}</p>
            <a href={path('jet', lang)} className="btn">{t("Acércate al avión", "Get closer to the jet")}</a>
            {mode === 'live' && <button className="replay" onClick={() => setIntro(true)}>{t("Ver la intro", "Watch the intro")}</button>}
          </div>
          {mode === 'live' && <p className="hint">{t("Arrastra para girarlo", "Drag to turn it")}</p>}
        </section>}
        {intro && stage && ch === 'hero' && <IntroPlayer stage={stage} end={endIntro} />}
        {only === 'explore' && <Explore on={ch === 'explore'} notes={airframe} zen={zen} setZen={setZen} />}
        {only === 'livery' && <Liveries on={ch === 'livery'} list={liveries} cur={cur} pick={pick} />}
        {only === 'cockpit' && <Cockpit on={ch === 'cockpit'} notes={systems} />}
      </div>
    </Ctx.Provider>
  );
}

const togs = (t: T): { k: string; label: string; st: (v: boolean) => Partial<JetState> }[] => [
  { k: 'gear', label: t("Tren de aterrizaje", "Landing gear"), st: (v) => ({ gear: v ? 1 : 0 }) }, { k: 'canopy', label: t("Cúpula", "Canopy"), st: (v) => ({ canopy: v ? 1 : 0 }) },
  { k: 'flaps', label: 'Flaps', st: (v) => ({ flaps: v ? 1 : 0 }) }, { k: 'brake', label: t("Aerofrenos", "Speed brakes"), st: (v) => ({ brake: v ? 1 : 0 }) },
  { k: 'burner', label: t("Poscombustión", "Afterburner"), st: (v) => ({ burner: v ? 1 : 0, nozzle: v ? 1 : 0.35 }) }, { k: 'explode', label: t("Despiece", "Exploded view"), st: (v) => ({ explode: v ? 1 : 0 }) },
];
function Explore({ on, notes, zen, setZen }: { on: boolean; notes: Record<string, Note>; zen: boolean; setZen: (v: boolean) => void }) {
  const t = useT(); const TOG = togs(t); const { stage, mode } = useStage(); const [on_, setOn] = useState<Record<string, boolean>>({ gear: true }); const [arm, setArm] = useState(false); const [view, setView] = useState('q'); const [hot, setHot] = useState<string | null>(null);
  const pin = usePins(stage, on, HOTS); const h = HOTS.find((x) => x.id === hot);
  useEffect(() => { if (on) { setOn({ gear: true }); setView('q'); setHot(null); } }, [on]);
  const flip = (k: string) => { const v = !on_[k]; const n = { ...on_, [k]: v }; setOn(n); setHot(null); stage && (stage.state = TOG.find((x) => x.k === k)!.st(v)); if (k === 'explode') { stage?.shot(v ? { t: [-0.4, 0.2, 0], az: 50, el: 24, d: 31, fov: 30, sx: -0.06 } : SHOTS.explore); } if (k === 'burner' && v) { setView(''); stage?.shot({ t: [3, 0.3, 0], az: 146, el: 10, d: 16, fov: 30, sx: -0.09 }); } };
  const go = (id: string) => { const v = VIEWS.find((x) => x.id === id)!; setView(id); setHot(null); if (!stage) return; stage.freeUnder = !!v.under; stage.setScene(v.under ? 'sky' : 'hangar'); const gear = !v.under && on_.gear !== false; stage.state = { gear: gear ? 1 : 0 }; stage.shot(v.shot); };
  const open = (id: string) => {
    if (hot === id) { close(); return; } const x = HOTS.find((q) => q.id === id)!; setHot(id); setView(''); if (!stage) return; stage.setScene('hangar'); stage.freeUnder = false;
    const base = { gear: 1, canopy: 0, flaps: 0, brake: 0, burner: 0, nozzle: 0.35, explode: 0 }; stage.state = { ...base, ...x.state }; setOn({ gear: true, ...Object.fromEntries(Object.entries(x.state ?? {}).filter(([k]) => k !== 'nozzle').map(([k, v]) => [k, !!v])) }); stage.shot(x.shot);
  };
  const close = () => { setHot(null); setView('q'); stage?.shot(SHOTS.explore); };
  return (
    <section data-ch="explore" id="exploracion" className={`ch explore ${hot ? 'has-hot' : ''}`} aria-label={t("Exploración del avión", "Explore the aircraft")}>
      <div className="ch-title"><h2>{t("Da la vuelta al avión", "Walk around the jet")}</h2><p>{t("Los puntos abren cada detalle. Los mandos mueven las piezas de verdad.", "The points open each detail. The switches move the real parts.")}</p></div>
      {mode === 'live' && <div className="pins" hidden={!on || !!on_.explode || !!hot}>{HOTS.map((x) => (
        <button key={x.id} ref={pin(x.id)} className={`pin ${hot === x.id ? 'on' : ''}`} onClick={() => open(x.id)} aria-expanded={hot === x.id}><i /><span>{notes[x.key].title}</span></button>))}</div>}
      {h && <aside className="card" aria-live="polite"><h3>{notes[h.key].title}</h3><p>{notes[h.key].text}</p><div className="row"><button className="btn line" onClick={() => open(HOTS[(HOTS.indexOf(h) + 1) % HOTS.length].id)}>{t('Siguiente', 'Next')}: {notes[HOTS[(HOTS.indexOf(h) + 1) % HOTS.length].key].title}</button><button className="txt" onClick={close}>{t("Ver todo el avión", "See the whole jet")}</button></div></aside>}
      {mode === 'fallback' && <dl className="flat-notes">{HOTS.map((x) => <div key={x.id}><dt>{notes[x.key].title}</dt><dd>{notes[x.key].text}</dd></div>)}</dl>}
      {mode === 'live' && <div className="dock">
        <div className="seg" role="group" aria-label={t("Punto de vista", "Viewpoint")}>{VIEWS.map((v) => <button key={v.id} aria-pressed={view === v.id} onClick={() => go(v.id)}>{t(...v.label)}</button>)}</div>
        <div className="tog" role="group" aria-label={t("Mover piezas", "Move parts")}>{TOG.map((x) => <button key={x.k} role="switch" aria-checked={!!on_[x.k]} onClick={() => flip(x.k)}><i />{x.label}</button>)}
          <button role="switch" aria-checked={arm} onClick={() => { setArm(!arm); stage?.jet.show(/^STORE_/, !arm); }}><i />{t('Misiles AIM-120', 'AIM-120 missiles')}</button></div>
        <div className="zoom"><button aria-label={t("Alejar", "Zoom out")} onClick={() => stage?.zoom(1.22)}>−</button><button aria-label={t("Acercar", "Zoom in")} onClick={() => stage?.zoom(0.82)}>+</button><button className="wide" onClick={() => setZen(!zen)}>{zen ? t("Salir de pantalla completa", "Exit full screen") : t("Pantalla completa", "Full screen")}</button></div>
      </div>}
    </section>
  );
}

function Liveries({ on, list, cur, pick }: { on: boolean; list: Livery[]; cur: Livery; pick: (id: string) => void }) {
  const t = useT(); const { stage, mode } = useStage(); const [cmp, setCmp] = useState(false); const [more, setMore] = useState(''); const [left, setLeft] = useState('standard_gray'); const [split, setSplit] = useState(50); const strip = useRef<HTMLDivElement>(null);
  const world = cur.iso3 !== 'USA'; const shown = useMemo(() => list.filter((l) => (l.iso3 !== 'USA') === world), [list, world]); const lands = useMemo(() => [...new Map(list.filter((l) => l.iso3 !== 'USA').map((l) => [l.iso3, l] as const)).values()].reverse().map((l) => list.find((x) => x.iso3 === l.iso3)!).sort((a, b) => a.country.localeCompare(b.country)), [list]);
  const i = shown.indexOf(cur); const step = (d: number) => pick(shown[(i + d + shown.length) % shown.length].id);
  useEffect(() => { if (!on) setCmp(false); }, [on]);
  useEffect(() => { if (!stage || !on) return; const L = list.find((l) => l.id === left)!; if (cmp) void stage.jet.compare([left, L.finish], [cur.id, cur.finish]); else void stage.jet.compare(null); }, [stage, on, cmp, left, cur, list]);
  useEffect(() => { if (stage) stage.jet.u.uSplit.value = split / 100; }, [stage, split]);
  useEffect(() => { const s = strip.current; const b = s?.querySelector<HTMLElement>('[aria-pressed=true]'); if (s && b) s.scrollTo({ left: b.offsetLeft - s.clientWidth / 2 + b.clientWidth / 2, behavior: 'smooth' }); }, [cur]);
  return (
    <section data-ch="livery" id="libreas" className="ch livery" aria-label={t("Colección de libreas", "Livery collection")}>
      <div className="ch-title"><h2>{cur.title}</h2>
        <p className="mono meta">{cur.unit}{cur.year ? `, ${cur.year}` : ''}</p><p className={`long ${more === cur.id ? 'all' : ''}`}>{cur.text}</p><button className="txt more" aria-expanded={more === cur.id} onClick={() => setMore(more === cur.id ? '' : cur.id)}>{more === cur.id ? t('Leer menos', 'Read less') : t('Leer más', 'Read more')}</button>{cur.own && <p className="own">{t('Interpretación propia, pintada para este sitio a partir de fotografías.', 'Our own interpretation, painted for this site from photographs.')}</p>}
        {mode === 'live' && <div className="row"><button className="btn line" aria-pressed={cmp} onClick={() => { if (!cmp && left === cur.id) setLeft(shown[(i + 2) % shown.length].id); setCmp(!cmp); }}>{cmp ? t("Cerrar comparación", "Close comparison") : t("Comparar con otra", "Compare with another")}</button>
          {cmp && <label className="sel"><span className="sr">{t("Librea de la izquierda", "Livery on the left")}</span><select value={left} onChange={(e) => setLeft(e.target.value)}><optgroup label={t('Estados Unidos', 'United States')}>{list.filter((l) => l.iso3 === 'USA').map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</optgroup><optgroup label={t('Otros países', 'Other countries')}>{list.filter((l) => l.iso3 !== 'USA').map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</optgroup></select></label>}</div>}
      </div>
      {cmp && <><div className="split" style={{ left: `${split}%` }}><i /><b>{list.find((l) => l.id === left)!.title}</b><b>{cur.title}</b></div><input className="split-in" type="range" min={5} max={95} value={split} onChange={(e) => setSplit(+e.target.value)} aria-label={t("Posición del divisor", "Divider position")} /></>}
      <div className="fleet"><div className="seg" role="group" aria-label={t('Fuerza aérea', 'Air force')}><button aria-pressed={!world} onClick={() => world && pick(list[0].id)}>{t('Estados Unidos', 'United States')}</button><button aria-pressed={world} onClick={() => !world && pick(lands[0].id)}>{t(`Otros ${lands.length} países`, `${lands.length} other countries`)}</button></div>
        {world && <label className="sel"><span className="sr">{t('País', 'Country')}</span><select value={cur.iso3} onChange={(e) => pick(list.find((l) => l.iso3 === e.target.value)!.id)}>{lands.map((l) => <option key={l.iso3} value={l.iso3}>{l.country}</option>)}</select></label>}</div>
      <div className="film"><button className="arr" aria-label={t("Librea anterior", "Previous livery")} onClick={() => step(-1)}>‹</button>
        <div className="strip" ref={strip}>{shown.map((l) => <button key={l.id} aria-pressed={l.id === cur.id} onClick={() => pick(l.id)}><img src={`/posters/th-${l.id}.webp`} alt="" width={220} height={110} loading="lazy" /><span>{l.title}</span></button>)}</div>
        <button className="arr" aria-label={t("Librea siguiente", "Next livery")} onClick={() => step(1)}>›</button></div>
    </section>
  );
}

function Cockpit({ on, notes }: { on: boolean; notes: Record<string, Note> }) {
  const t = useT(); const { stage, mode } = useStage(); const [sel, setSel] = useState<string | null>(null); const pts = useMemo(() => COCKPIT, []); const pin = usePins(stage, on, pts);
  useEffect(() => { if (!on) setSel(null); }, [on]);
  const go = (id: string | null) => { setSel(id); const c = COCKPIT.find((x) => x.id === id); stage?.lookAt(c ? c.look : { yaw: 0, pitch: -15, fov: 64 }); };
  const n = COCKPIT.find((x) => x.id === sel);
  return (
    <section data-ch="cockpit" id="cabina" className={`ch cockpit ${sel ? 'has-hot' : ''}`} aria-label={t("Cabina", "Cockpit")}>
      <div className="ch-title"><h2>{t("Siéntate dentro", "Take a seat inside")}</h2><p>{t("El asiento va reclinado 30 grados y casi todo se maneja sin soltar los mandos. Arrastra para mirar alrededor.", "The seat reclines 30 degrees and almost everything is worked without letting go of the controls. Drag to look around.")}</p></div>
      {mode === 'live' && <div className="pins" hidden={!on}>{COCKPIT.map((c) => <button key={c.id} ref={pin(c.id)} className={`pin ${sel === c.id ? 'on' : ''}`} onClick={() => go(sel === c.id ? null : c.id)} aria-expanded={sel === c.id}><i /><span>{notes[c.key].title}</span></button>)}</div>}
      {n && <aside className="card" aria-live="polite"><h3>{notes[n.key].title}</h3><p>{notes[n.key].text}</p><button className="txt" onClick={() => go(null)}>{t("Ver toda la cabina", "See the whole cockpit")}</button></aside>}
      {mode === 'fallback' && <dl className="flat-notes">{COCKPIT.map((x) => <div key={x.id}><dt>{notes[x.key].title}</dt><dd>{notes[x.key].text}</dd></div>)}</dl>}
      <div className="dock"><div className="seg" role="group" aria-label={t("Puntos de la cabina", "Cockpit points")}>{COCKPIT.map((c) => <button key={c.id} aria-pressed={sel === c.id} onClick={() => go(sel === c.id ? null : c.id)}>{notes[c.key].title}</button>)}</div></div>
      <p className="fine" hidden={mode === 'fallback'}>{t("La simbología de las pantallas es representativa y sus valores son de demostración.", "The display symbology is representative and its values are for demonstration.")}</p>
    </section>
  );
}
