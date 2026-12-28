'use client';
import { useState } from 'react';
import planos from '@/data/planos.json';
import { useT } from './Lang';
const P = (planos as unknown as Record<string, { sil: string; fino: string }>).planta;
/** Posición de cada avión en metros, visto desde arriba y con la nariz hacia arriba. Esquema, no medida exacta. */
const POS: Record<string, [number, number][]> = {
  diamond: [[0, 0], [-11, 13], [11, 13], [0, 26]],
  delta: [[0, 0], [-11, 13], [11, 13], [0, 26], [-22, 26], [22, 26]],
  echelon: [[17, 6], [6, 18], [-5, 30], [-16, 42]],
  trail: [[0, -4], [0, 14], [0, 32], [0, 50]],
  line: [[0, 20], [-15, 20], [15, 20], [-30, 20], [30, 20]],
  five: [[0, 20], [-14, 6], [14, 6], [-14, 34], [14, 34]],
};
export function Formation({ list }: { list: { id: string; name: string; text: string }[] }) {
  const t = useT(); const L = list.filter((f) => POS[f.id]); const [at, setAt] = useState(L[0]?.id); const cur = L.find((f) => f.id === at); if (!cur) return null; const q = POS[cur.id]; const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); const x0 = Math.min(...xs) - 6, x1 = Math.max(...xs) + 6, y0 = Math.min(...ys) - 9, y1 = Math.max(...ys) + 9; const k = Math.min(84 / (x1 - x0), 52 / (y1 - y0));
  return <div className="tbf"><div className="tbf-l"><div className="seg" role="group" aria-label={t('Formación', 'Formation')}>{L.map((f) => <button key={f.id} aria-pressed={f.id === at} onClick={() => setAt(f.id)}>{f.name}</button>)}</div><p aria-live="polite">{cur.text}</p></div>
    <svg viewBox="-44 -28 88 56" role="img" aria-label={cur.name}><g className="all" style={{ transform: `scale(${k}) translate(${-(x0 + x1) / 2}px,${-(y0 + y1) / 2}px)` }}>{[0, 1, 2, 3, 4, 5].map((i) => { const p = q[i]; const [x, y] = p ?? [i === 4 ? -60 : 60, 30]; return <g key={i} style={{ transform: `translate(${x}px,${y}px)`, opacity: p ? 1 : 0 }}><g transform="rotate(90)"><path d={P.sil} className="o" /><path d={P.fino} className="f" /></g><text x="0" y="2.6">{i + 1}</text></g>; })}</g></svg></div>;
}
