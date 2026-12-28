'use client';
import { useRef, useState, type KeyboardEvent } from 'react';
import type { Photo, Variant } from '@/data';
import { useLang, useT } from './Lang';
import { num } from '@/i18n';
export function Evolution({ variants, photos }: { variants: Variant[]; photos: Record<string, Photo> }) {
  const t = useT(), l = useLang(); const [i, setI] = useState(0); const v = variants[i]; const ph = photos[v.id]; const tabs = useRef<HTMLDivElement>(null);
  const y0 = 1972, y1 = 2026; const yr = (x: Variant) => x.year_first_flight ?? x.year_service!;
  const key = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); const n = (i + d + variants.length) % variants.length; setI(n); tabs.current?.querySelectorAll('button')[n]?.focus(); };
  const val = (k: string, u: string, d = 0) => { const s = v.specs[k]; return typeof s?.v === 'number' ? `${num(l, s.v, d)} ${u}` : s?.v ? String(s.v) : t("Sin cifra fiable", "No reliable figure"); };
  return (
    <section id="evolucion" className="evo">
      <div className="wrap"><h2>{t("Nueve formas de seguir siendo el mismo avión", "Nine ways of staying the same airplane")}</h2></div>
      <div className="evo-line" role="tablist" aria-label={t("Variantes del F-16", "F-16 variants")} ref={tabs} onKeyDown={key}>
        {variants.map((x, n) => <button key={x.id} role="tab" id={`t-${x.id}`} aria-selected={n === i} aria-controls="evo-panel" tabIndex={n === i ? 0 : -1} onClick={() => setI(n)}><b>{yr(x)}</b><span>{x.name.replace('F-16C/D ', '').replace(/ [«“"].*[»”"]/, '').replace(' (Block 25)', '')}</span></button>)}
        <i className="prog" style={{ width: `${((yr(v) - y0) / (y1 - y0)) * 100}%` }} aria-hidden />
      </div>
      <div className="evo-panel" id="evo-panel" role="tabpanel" aria-labelledby={`t-${v.id}`} key={v.id}>
        {ph && <figure><img src={`/fotos/${ph.id}-1600.webp`} srcSet={`/fotos/${ph.id}-800.webp 800w, /fotos/${ph.id}-1600.webp 1600w`} sizes="(max-width: 900px) 100vw, 60vw" width={ph.w} height={ph.h} style={v.id === 'yf16' ? { objectPosition: '0 100%' } : undefined} alt={ph.title} loading="lazy" /><figcaption>{ph.title}. <a href={ph.page} rel="noopener">{ph.credit}</a>, {ph.licurl ? <a href={ph.licurl} rel="noopener">{ph.lic}</a> : ph.lic}</figcaption></figure>}
        <div className="evo-txt"><h3>{v.name}</h3><p className="lead">{v.role_line}</p><p>{v.description}</p>
          <dl className="evo-facts"><div><dt>{t("Primer vuelo", "First flight")}</dt><dd>{v.year_first_flight ?? t("Sin fecha fiable", "No reliable date")}</dd></div><div><dt>{t("En servicio", "In service")}</dt><dd>{v.year_service ?? t("No entró en servicio", "Never entered service")}</dd></div><div><dt>{t("Empuje máximo", "Maximum thrust")}</dt><dd>{val('thrust_ab_kn', 'kN', 1)}</dd></div><div><dt>Radar</dt><dd>{val('radar', '')}</dd></div></dl></div>
        <div className="evo-cols"><div><h4>{t("Qué lo distingue", "What sets it apart")}</h4><ul>{v.distinctive.map((x) => <li key={x}>{x}</li>)}</ul></div><div><h4>{t("Qué mejoró", "What improved")}</h4><ul>{v.tech.map((x) => <li key={x}>{x}</li>)}</ul></div><div><h4>{t("Cómo reconocerlo", "How to spot it")}</h4><ul>{v.visual.map((x) => <li key={x}>{x}</li>)}</ul></div></div>
      </div>
    </section>);
}
