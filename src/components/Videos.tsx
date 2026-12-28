'use client';
import { useRef, useState } from 'react';
import { videos } from '@/data/videos';
import { useLang, useT } from './Lang';
const mm = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/** `only`: prefijo de los videos que se muestran. */
export function Videos({ only }: { only?: string }) {
  const t = useT(), L = videos(useLang()).filter((x) => !only || x.id.startsWith(only)); const [at, setAt] = useState(0); const [play, setPlay] = useState(false); const top = useRef<HTMLDivElement>(null); const v = L[at];
  const pick = (n: number) => { setAt(n); setPlay(true); if (innerWidth < 900) top.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  return (
    <section id="videos" className="vid"><div className="wrap">
      <div className="gal-head"><h2>{t('Videos', 'Videos')}</h2>{!only && <p>{L.length} {t('grabaciones de F-16 reales: el HUD de un piloto que pierde el conocimiento, un motor en el banco de pruebas, repostajes y despegues. Cada una con su autor, su licencia y el enlace al original.', 'recordings of real F-16s: the HUD of a pilot who passes out, an engine in the test cell, refuelings and takeoffs. Each with its author, its license and a link to the original.')}</p>}</div>
      <div className="vid-room" ref={top}><div className="vid-main">
        {play ? <video key={v.id} src={`/videos/${v.id}.mp4`} poster={`/videos/${v.id}.webp`} width={v.w} height={v.h} controls autoPlay playsInline preload="metadata" aria-label={v.title} onEnded={() => setPlay(false)} />
          : <button onClick={() => setPlay(true)} aria-label={`${t('Reproducir', 'Play')}: ${v.title}`}><img src={`/videos/${v.id}.webp`} width={v.w} height={v.h} alt="" loading="lazy" /><span className="btn">{t('Reproducir', 'Play')}</span></button>}
        <div className="vid-cap"><h3>{v.title}</h3>{v.text && <p>{v.text}</p>}
          <p className="cite">{t('Autor', 'Author')}: {v.author}. {v.date}. {v.licurl ? <a href={v.licurl} rel="noopener">{v.lic}</a> : v.lic}. <a href={v.page} rel="noopener">{t('Original en Wikimedia Commons', 'Original on Wikimedia Commons')}</a>{v.source && <>, <a href={v.source} rel="noopener">DVIDS</a></>}. {v.cut ? t('Fragmento recomprimido para la web.', 'Excerpt, recompressed for the web.') : t('Recomprimido para la web.', 'Recompressed for the web.')}</p></div></div>
        <ol>{L.map((x, n) => <li key={x.id}><button aria-current={n === at || undefined} onClick={() => pick(n)}><img src={`/videos/${x.id}.webp`} alt="" width={x.w} height={x.h} loading="lazy" /><span><b>{x.title}</b><em>{x.author}, {mm(x.dur)}</em></span></button></li>)}</ol></div>
    </div></section>);
}
