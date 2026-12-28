'use client';
import { useMemo, useState } from 'react';
import type { Variant, Spec } from '@/data';
import { useLang, useT } from './Lang';
import { num as nfmt, type T } from '@/i18n';
import planos from '@/data/planos.json';

const num = (s?: Spec) => (typeof s?.v === 'number' ? s.v : null);
const nd = (t: T) => t('Sin cifra fiable', 'No reliable figure');
const useF = () => { const l = useLang(); return (n: number, d = 0) => nfmt(l, n, d); };
interface Plan { sil: string; fino: string }
const P = planos as Record<'lado' | 'planta' | 'frente', Plan>;
const View = ({ p }: { p: Plan }) => <><path className="sil" d={p.sil} /><path className="fino" d={p.fino} /></>;
/** Cota con topes; a y b en metros del dibujo */
const Dim = ({ x1, y1, x2, y2, label, v }: { x1: number; y1: number; x2: number; y2: number; label: string; v?: boolean }) => (
  <g className="dim"><path d={`M${x1} ${y1}L${x2} ${y2}` + (v ? `M${x1 - 0.16} ${y1}h.32M${x2 - 0.16} ${y2}h.32` : `M${x1} ${y1 - 0.16}v.32M${x2} ${y2 - 0.16}v.32`)} />
    <text x={(x1 + x2) / 2} y={(y1 + y2) / 2} dy={v ? 0 : -0.18} textAnchor="middle" transform={v ? `rotate(-90 ${(x1 + x2) / 2} ${(y1 + y2) / 2}) translate(0 -.18)` : undefined}>{label}</text></g>);

function Blueprint({ s }: { s: Record<string, Spec> }) {
  const t = useT(), fmt = useF(); const L = num(s.length_m), S = num(s.span_m), H = num(s.height_m), A = num(s.wing_area_m2);
  return (
    <figure className="plan">
      <svg viewBox="-9.6 -3.9 17.2 16.8" role="img" aria-label={`${t('Plano lateral y en planta. Longitud', 'Side and plan views. Length')} ${L ? fmt(L, 2) : nd(t)} m, ${t('envergadura', 'wingspan')} ${S ? fmt(S, 2) : nd(t)} m, ${t('altura', 'height')} ${H ? fmt(H, 2) : nd(t)} m.`}>
        <View p={P.lado} /><g transform="translate(0 7.6)"><View p={P.planta} /></g>
        {L && <Dim x1={-8.55} y1={2.1} x2={6} y2={2.1} label={`${fmt(L, 2)} m`} />}
        {H && <Dim v x1={6.9} y1={-3.3} x2={6.9} y2={1.35} label={`${fmt(H, 2)} m`} />}
        {S && <Dim v x1={-8.95} y1={7.6 - S / 2} x2={-8.95} y2={7.6 + S / 2} label={`${fmt(S, 2)} m`} />}
      </svg>
      <figcaption>{t("Trazado sobre la malla del modelo 3D, que representa un F-16C. La silueta de otras variantes cambia en los detalles que indica cada ficha.", "Traced from the 3D model mesh, which represents an F-16C. Other variants differ in the details noted in each entry.")}</figcaption>
    </figure>);
}

const bars = (t: T): { k: string; label: string; unit: string; d: number; max: number }[] => [
  { k: 'empty_kg', label: t("Peso vacío", "Empty weight"), unit: 'kg', d: 0, max: 24000 }, { k: 'fuel_internal_kg', label: t("Combustible interno", "Internal fuel"), unit: 'kg', d: 0, max: 24000 }, { k: 'mtow_kg', label: t("Peso máximo al despegue", "Maximum takeoff weight"), unit: 'kg', d: 0, max: 24000 },
  { k: 'thrust_dry_kn', label: t("Empuje en seco", "Dry thrust"), unit: 'kN', d: 1, max: 150 }, { k: 'thrust_ab_kn', label: t("Empuje con poscombustión", "Afterburning thrust"), unit: 'kN', d: 1, max: 150 },
];
const rows = (t: T): { k: string; label: string; unit?: string; d?: number }[] => [
  { k: 'length_m', label: t("Longitud", "Length"), unit: 'm', d: 2 }, { k: 'span_m', label: t("Envergadura", "Wingspan"), unit: 'm', d: 2 }, { k: 'height_m', label: t("Altura", "Height"), unit: 'm', d: 2 }, { k: 'wing_area_m2', label: t("Superficie alar", "Wing area"), unit: 'm²', d: 2 },
  { k: 'engine', label: t("Motor", "Engine") }, { k: 'max_speed', label: t("Velocidad máxima", "Top speed") }, { k: 'ceiling_m', label: t("Techo operativo", "Service ceiling"), unit: 'm' }, { k: 'range', label: t("Alcance", "Range") }, { k: 'ferry_km', label: t("Alcance de traslado", "Ferry range"), unit: 'km' },
  { k: 'g_pos', label: t("Factor de carga positivo", "Positive load factor"), unit: 'g' }, { k: 'g_neg', label: t("Factor de carga negativo", "Negative load factor"), unit: 'g' }, { k: 'radar', label: 'Radar' }, { k: 'hardpoints', label: t("Puntos de anclaje", "Hardpoints") },
];
const shower = (t: T, fmt: (n: number, d?: number) => string) => (s: Spec | undefined, unit?: string, d = 0) => (s?.v == null ? nd(t) : typeof s.v === 'number' ? `${fmt(s.v, d)}${unit ? ' ' + unit : ''}` : s.v);

export function Specs({ variants, sources }: { variants: Variant[]; sources: Record<string, { title: string; publisher: string; url: string }> }) {
  const t = useT(), fmt = useF(); const ND = nd(t), BARS = bars(t), ROWS = rows(t), show = shower(t, fmt); const [a, setA] = useState('block5052'); const [b, setB] = useState(''); const A = variants.find((v) => v.id === a)!, B = variants.find((v) => v.id === b);
  const src = useMemo(() => [...new Set(Object.values(A.specs).map((s) => s.src).flat().filter(Boolean) as string[])].filter((x) => sources[x]), [A, sources]);
  return (
    <section id="especificaciones" className="paper">
      <div className="wrap">
        <header className="paper-head"><h2>{t("Las cifras, variante por variante", "The numbers, variant by variant")}</h2><p>{t("Cada número pertenece solo a la versión elegida. Donde las fuentes no coinciden, la nota lo dice; donde no hay fuente, no hay cifra.", "Every number belongs only to the version you pick. Where sources disagree, the note says so; where there is no source, there is no figure.")}</p></header>
        <div className="pickers">
          <label>{t('Variante', 'Variant')}<select value={a} onChange={(e) => setA(e.target.value)}>{variants.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
          <label>{t('Comparar con', 'Compare with')}<select value={b} onChange={(e) => setB(e.target.value)}><option value="">{t("Ninguna", "None")}</option>{variants.filter((v) => v.id !== a).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
        </div>
        <div className="spec-top"><Blueprint s={A.specs} />
          <div className="env">
            <Envelope a={num(A.specs.g_pos)} n={num(A.specs.g_neg)} />
            <svg className="front" viewBox="-5.6 -3.7 11.2 6.4" role="img" aria-label={`${t('Vista frontal. Envergadura', 'Front view. Wingspan')} ${show(A.specs.span_m, 'm', 2)}`}><View p={P.frente} />{num(A.specs.span_m) && <Dim x1={-num(A.specs.span_m)! / 2} y1={2.2} x2={num(A.specs.span_m)! / 2} y2={2.2} label={`${fmt(num(A.specs.span_m)!, 2)} m`} />}</svg>
          </div></div>
        <div className="bars">{BARS.map((r) => { const x = num(A.specs[r.k]), y = B ? num(B.specs[r.k]) : null; return (
          <div className="bar" key={r.k}><span>{r.label}</span><div className="tracks"><div className="track"><i style={{ width: `${((x ?? 0) / r.max) * 100}%` }} /><b>{x == null ? ND : `${fmt(x, r.d)} ${r.unit}`}</b></div>
            {B && <div className="track b"><i style={{ width: `${((y ?? 0) / r.max) * 100}%` }} /><b>{y == null ? ND : `${fmt(y, r.d)} ${r.unit}`}</b></div>}</div></div>); })}</div>
        <div className="tbl"><table><caption className="sr">{t('Especificaciones de', 'Specifications of')} {A.name}{B ? `, ${B.name}` : ''}</caption>
          <thead><tr><th scope="col">{t("Dato", "Figure")}</th><th scope="col">{A.name}</th>{B ? <th scope="col">{B.name}</th> : <th scope="col">{t("Condiciones y discrepancias", "Conditions and discrepancies")}</th>}</tr></thead>
          <tbody>{ROWS.map((r) => <tr key={r.k}><th scope="row">{r.label}</th><td className={A.specs[r.k]?.v == null ? 'nd' : ''}>{show(A.specs[r.k], r.unit, r.d)}</td>{B ? <td className={B.specs[r.k]?.v == null ? 'nd' : 'alt'}>{show(B.specs[r.k], r.unit, r.d)}</td> : <td className="note">{A.specs[r.k]?.note}</td>}</tr>)}
            {!B && BARS.filter((r) => A.specs[r.k]?.note).map((r) => <tr key={r.k}><th scope="row">{r.label}</th><td>{show(A.specs[r.k], r.unit, r.d)}</td><td className="note">{A.specs[r.k].note}</td></tr>)}
            <tr><th scope="row">{t("Autonomía", "Endurance")}</th><td className="nd">{ND}</td>{B ? <td className="nd">{ND}</td> : <td className="note">{t("Las fuentes publican alcance y radio de acción, no horas de vuelo.", "The sources publish range and combat radius, not hours of flight.")}</td>}</tr></tbody></table></div>
        <p className="srcs">{t('Fuentes de esta ficha', 'Sources for this entry')}: {src.map((x, i) => <span key={x}>{i ? ', ' : ''}<a href={sources[x].url} rel="noopener">{sources[x].publisher || sources[x].title}</a></span>)}.</p>
      </div>
    </section>);
}

/** Arco de factor de carga */
function Envelope({ a, n }: { a: number | null; n: number | null }) {
  const t = useT(), fmt = useF();
  const pt = (g: number, r: number) => { const w = ((g + 3) / 12) * Math.PI * 1.25 + Math.PI * 0.875; return [Math.cos(w) * r, Math.sin(w) * r]; };
  const arc = (g1: number, g2: number, r: number) => { const p = pt(g1, r), q = pt(g2, r); return `M${p[0].toFixed(3)} ${p[1].toFixed(3)}A${r} ${r} 0 ${((g2 - g1) / 12) * 1.25 > 1 ? 1 : 0} 1 ${q[0].toFixed(3)} ${q[1].toFixed(3)}`; };
  return <svg className="gee" viewBox="-5.4 -4.6 10.8 8.4" role="img" aria-label={`${t('Factor de carga', 'Load factor')}: ${n == null ? t('negativo sin cifra fiable', 'no reliable negative figure') : n + ' g'}, +${a} g`}>
    <path className="g-bg" d={arc(-3, 9, 4)} /><path className="g-on" d={arc(n ?? 0, a ?? 0, 4)} />
    {[-3, 0, 3, 6, 9].map((g) => { const p = pt(g, 3.35); return <text key={g} x={p[0]} y={p[1]} textAnchor="middle" dominantBaseline="middle">{g}</text>; })}
    <text className="g-big" textAnchor="middle" y={0.7}>+{a} g</text><text className="g-sm" textAnchor="middle" y={3.1}>{n == null ? t('negativo: sin cifra propia', 'negative: no figure of its own') : `${fmt(n)} g ${t('en negativo', 'negative')}`}</text></svg>;
}
