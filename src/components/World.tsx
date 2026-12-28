'use client';
import { useState } from 'react';
export interface Country { iso3: string; country: string; status: 'current' | 'former' | 'ordered'; since: number; variants: string; note: string; livery?: string; d: string; c: [number, number] }
import { useLang, useT } from './Lang';
import { path } from '@/i18n';
export function World({ list, land }: { list: Country[]; land: string }) {
  const t = useT(), lang = useLang(); const ST = { current: t(t("En servicio", "In service"), 'In service'), former: t(t("Ya retirado", "Retired"), 'Retired'), ordered: t(t("Pedido", "On order"), 'On order') };
  const [sel, setSel] = useState('USA'); const s = list.find((x) => x.iso3 === sel)!;
  return (
    <div className="world">
      <svg viewBox="105 15 800 425" aria-hidden><path className="land" d={land} />{list.map((o) => <path key={o.iso3} className={`op ${o.status} ${sel === o.iso3 ? 'on' : ''}`} d={o.d} onClick={() => setSel(o.iso3)} onPointerEnter={() => setSel(o.iso3)} />)}
        {list.map((o) => <circle key={o.iso3} className={`dot ${o.status} ${sel === o.iso3 ? 'on' : ''}`} cx={o.c[0]} cy={o.c[1]} r={sel === o.iso3 ? 5 : 2.2} onPointerEnter={() => setSel(o.iso3)} />)}</svg>
      <div className="world-card" aria-live="polite"><h3>{s.country}</h3><p className="mono">{ST[s.status]}, {t('desde', 'since')} {s.since}</p><p>{s.variants}</p>{s.note && <p className="dim">{s.note}</p>}{s.livery && <a className="btn line" href={`${path('livery', lang)}?librea=${s.livery}`}>{t('Ver su librea en 3D', 'See its livery in 3D')}</a>}</div>
      <ul className="world-list">{list.map((o) => <li key={o.iso3}><button className={o.status} aria-pressed={sel === o.iso3} onClick={() => setSel(o.iso3)}><span>{o.country}</span><b>{o.since}</b></button></li>)}</ul>
      <p className="legend"><i className="current" />{ST.current}<i className="former" />{ST.former}<i className="ordered" />{ST.ordered}</p>
    </div>);
}
