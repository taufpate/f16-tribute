'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { loadPics, weapons, type Family, type Outline, type Weapon } from '@/data/armas';
import { LOADS, type LoadId } from '@/data/cargas';
import { num, type T } from '@/i18n';
import { useLang, useT } from './Lang';
const FAMS = (t: T): [Family, string][] => [['aire', t('Aire-aire', 'Air to air')], ['tierra', t('Contra tierra y mar', 'Against land and sea')], ['bomba', t('Bombas', 'Bombs')], ['canon', t('Cañón y cohetes', 'Gun and rockets')], ['equipo', t('Tanques y barquillas', 'Tanks and pods')]];
const LOAD_TEXT = (t: T): Record<LoadId, string> => ({
  limpio: t('Sin nada colgado: solo los pilones y los raíles de las puntas.', 'Nothing hanging: only the pylons and the wingtip rails.'),
  aire: t('Cuatro AMRAAM, dos Sidewinder y dos tanques de ala.', 'Four AMRAAMs, two Sidewinders and two wing tanks.'),
  tierra: t('Cuatro GBU-12, la barquilla que las guía, una de interferencia y misiles para defenderse.', 'Four GBU-12s, the pod that guides them, a jamming pod and missiles for self-defense.'),
  apoyo: t('Dos Maverick, seis Mk 82, cuatro Sidewinder y un tanque central.', 'Two Mavericks, six Mk 82s, four Sidewinders and a centerline tank.'),
  sead: t('Dos HARM y la barquilla HTS, que localiza los radares.', 'Two HARMs and the HTS pod, which locates the radars.'),
  traslado: t('Tres tanques y dos barquillas de equipaje para cruzar medio mundo.', 'Three tanks and two baggage pods for crossing half the world.'),
});
/** Contorno de perfil con la nariz a la izquierda, en metros. */
function Shape({ o, len }: { o: Outline; len: number }) {
  const r = o.d / 2, top = Math.max(r, ...o.fins.map((f) => r + f[2])), n = o.nose === 'sharp' ? o.d * 2.2 : o.nose === 'chisel' ? o.d * 1.3 : o.d * 0.8;
  const body = o.nose === 'gun' ? `M${len * 0.52} ${-r}H${len}V${r}H${len * 0.52}Z` : `M0 ${o.nose === 'chisel' ? r * 0.5 : 0}Q${n * 0.35} ${-r} ${n} ${-r}H${len}V${r}H${n}Q${n * 0.35} ${r} 0 ${o.nose === 'chisel' ? r * 0.5 : 0}Z`;
  return <svg viewBox={`0 ${-top} ${len} ${top * 2}`} aria-hidden="true">{o.fins.map(([a, b, h], i) => [-1, 1].map((s) => <path key={`${i}${s}`} d={`M${a * len} ${s * r}L${(a + (b - a) * 0.55) * len} ${s * (r + h)}H${b * len}V${s * r}Z`} />))}<path d={body} />{o.nose === 'gun' && [-0.6, -0.2, 0.2, 0.6].map((y) => <path key={y} d={`M0 ${y * r - 0.014}H${len * 0.53}V${y * r + 0.014}H0Z`} />)}</svg>;
}
const Look = ({ w }: { w: Weapon }) => w.img ? <img src={`/armas/${w.id}.webp`} width={w.img.w} height={w.img.h} alt="" loading="lazy" /> : w.sil && w.len ? <Shape o={w.sil} len={w.len} /> : <span className="arm-nolen" />;

export function Armament() {
  const t = useT(), lang = useLang(), L = weapons(lang), fams = FAMS(t); const [load, setLoad] = useState<LoadId>('tierra'), [fam, setFam] = useState<Family | ''>(''), [id, setId] = useState('aim-120'), [open, setOpen] = useState(false); const card = useRef<HTMLElement>(null), from = useRef<HTMLElement | null>(null);
  const w = L.find((x) => x.id === id)!, n = (v: number) => num(lang, v, Number.isInteger(v) ? 0 : 1);
  const close = () => { setOpen(false); from.current?.focus(); };
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [open]);
  const pick = (x: string, e: HTMLElement) => { from.current = e; setId(x); setOpen(true); if (innerWidth < 900) requestAnimationFrame(() => card.current?.focus({ preventScroll: true })); card.current?.scrollTo(0, 0); };
  const ld = LOADS.find((x) => x.id === load)!;
  return (
    <div className="arm">
      <section className="arm-top"><div className="wrap">
        <h1>{t('Lo que cuelga de un F-16', 'What hangs from an F-16')}</h1>
        <img className="arm-jet" src={`/armas/h-${load}.webp`} width={loadPics[load].w} height={loadPics[load].h} alt={`${t('F-16 con la carga', 'F-16 with the load')}: ${ld[lang]}. ${LOAD_TEXT(t)[load]}`} />
        <div className="arm-loads"><div className="seg" role="group" aria-label={t('Carga del avión', 'Aircraft load')}>{LOADS.map((x) => <button key={x.id} aria-pressed={x.id === load} onClick={() => setLoad(x.id)}>{x[lang]}</button>)}</div><p aria-live="polite">{LOAD_TEXT(t)[load]}</p></div>
      </div></section>
      <section className="arm-floor" aria-labelledby="arm-h"><div className="wrap">
        <div className="arm-head"><h2 id="arm-h">{t('Todo a la misma escala', 'All at the same scale')}</h2><p>{t(`${L.length} piezas que llevan los F-16 del mundo, de Noruega a Singapur. Toca una para ver de dónde viene y quién la usa.`, `${L.length} items carried by F-16s around the world, from Norway to Singapore. Pick one to see where it comes from and who uses it.`)}</p></div>
        <div className="arm-tools"><div className="seg" role="group" aria-label={t('Tipo', 'Type')}><button aria-pressed={!fam} onClick={() => setFam('')}>{t('Todo', 'Everything')}</button>{fams.map(([k, x]) => <button key={k} aria-pressed={fam === k} onClick={() => setFam(k)}>{x}</button>)}</div><p className="arm-rule"><i />{t('1 metro', '1 meter')}</p></div>
        <div className="arm-room">
          <div className="arm-lines">{fams.filter(([k]) => !fam || k === fam).map(([k, x]) => <div key={k}><h3>{x}</h3><ul>{L.filter((a) => a.fam === k).sort((a, b) => (b.draw ?? 0) - (a.draw ?? 0)).map((a) => <li key={a.id}><button aria-pressed={a.id === id} onClick={(e) => pick(a.id, e.currentTarget)} style={{ '--l': a.draw ?? 1.6 } as CSSProperties}><Look w={a} /><span>{a.name}</span></button></li>)}</ul></div>)}</div>
          <article className="arm-card" data-open={open} ref={card} tabIndex={-1} aria-label={w.name}>
            <button className="arm-x" onClick={close}>{t('Cerrar', 'Close')}</button>
            {w.photo && <figure key={w.id}><img src={w.photo.src} width={w.photo.w} height={w.photo.h} alt={`${w.name}. ${w.type}`} /><figcaption>{t('Foto', 'Photo')}: <a href={w.photo.page} rel="noopener">{w.photo.author}</a>, {w.photo.licurl ? <a href={w.photo.licurl} rel="noopener">{w.photo.lic}</a> : w.photo.lic}</figcaption></figure>}
            <h3>{w.name}</h3><p className="arm-type">{w.type}</p><p>{w.text}</p>
            <dl><div><dt>{t('Origen', 'Origin')}</dt><dd>{w.from}</dd></div>{w.year && <div><dt>{t('En servicio desde', 'In service since')}</dt><dd>{w.year}</dd></div>}{w.len && <div><dt>{t('Longitud', 'Length')}</dt><dd>{num(lang, w.len, 2)} m{w.lenNote && `, ${w.lenNote}`}</dd></div>}{w.kg && <div><dt>{t('Peso', 'Weight')}</dt><dd>{w.kg[0] === w.kg[1] ? n(w.kg[0]) : `${n(w.kg[0])} ${t('a', 'to')} ${n(w.kg[1])}`} kg{w.kgNote && `, ${w.kgNote}`}</dd></div>}<div><dt>{t('Quién lo usa', 'Who uses it')}</dt><dd>{w.use}</dd></div></dl>
            <p className="arm-src">{t('Fuente', 'Source')}: {w.src.map(([n, u], i) => <span key={u}>{i > 0 && ', '}<a href={u} rel="noopener">{n}</a></span>)}</p>
            {!w.img && <p className="arm-src">{w.len ? t('El perfil es un dibujo esquemático a partir de su longitud y su diámetro.', 'The profile is a schematic drawing based on its length and diameter.') : t('Sin perfil a escala: su longitud depende de la versión.', 'No scale profile: its length depends on the version.')}</p>}
            {w.img && !w.len && <p className="arm-src">{t('No encontramos una longitud publicada fiable; el perfil usa la medida del modelo 3D.', 'We found no reliable published length; the profile uses the 3D model’s own size.')}</p>}
          </article></div>
      </div></section>
      <section className="arm-cred" id="fuentes"><div className="wrap"><h2>{t('Créditos', 'Credits')}</h2>
        <p>{t('Los perfiles y las cargas del avión salen del', 'The profiles and aircraft loads come from the')} <a href="https://github.com/NikolaiVChr/f16" rel="noopener">{t('F-16 de FlightGear', 'FlightGear F-16')}</a>{t(', de Nikolai V. Chr. y colaboradores, con licencia GPL 2.0 (', ', by Nikolai V. Chr. and contributors, under the GPL 2.0 license (')}<a href="/licencias/autores-f16-flightgear.txt">{t('lista de autores', 'list of authors')}</a>{t('). Se convirtieron a glTF y se simplificaron. Las cifras cambian según la versión y la fuente; cuando no hallamos una fiable, no la ponemos.', '). They were converted to glTF and simplified. Figures vary by version and source; where we found no reliable one, we leave it out.')}</p>
        <ul>{L.filter((x) => x.photo).map((x) => <li key={x.id}><b>{x.name}</b> <a href={x.photo!.page} rel="noopener">{x.photo!.title}</a>, {x.photo!.author}, {x.photo!.licurl ? <a href={x.photo!.licurl} rel="noopener">{x.photo!.lic}</a> : x.photo!.lic}</li>)}</ul>
        <p>{t('Fotos redimensionadas y comprimidas para la web.', 'Photos resized and compressed for the web.')}</p></div></section>
    </div>);
}
