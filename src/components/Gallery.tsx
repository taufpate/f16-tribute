'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Photo } from '@/data';
import { useT } from './Lang';
export function Gallery({ photos, cats, intro }: { photos: Photo[]; cats: { id: string; label: string }[]; intro?: string }) {
  const t = useT(); const [cat, setCat] = useState('todas'); const [at, setAt] = useState<number | null>(null); const list = cat === 'todas' ? photos : photos.filter((p) => p.cat === cat);
  const dlg = useRef<HTMLDialogElement>(null); const [z, setZ] = useState(1); const [pan, setPan] = useState({ x: 0, y: 0 }); const drag = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(null);
  const p = at == null ? null : list[at];
  const go = useCallback((d: number) => { setAt((n) => (n == null ? n : (n + d + list.length) % list.length)); setZ(1); setPan({ x: 0, y: 0 }); }, [list.length]);
  const zoom = (f: number) => setZ((v) => { const n = Math.min(5, Math.max(1, v * f)); if (n === 1) setPan({ x: 0, y: 0 }); return n; });
  useEffect(() => { const d = dlg.current!; if (at != null && !d.open) d.showModal(); if (at == null && d.open) d.close(); document.documentElement.classList.toggle('lock', at != null); }, [at]);
  useEffect(() => { if (at == null) return; const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); if (e.key === '+') zoom(1.4); if (e.key === '-') zoom(1 / 1.4); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [at, go]);
  return (
    <section id="galeria" className="gal">
      <div className="wrap gal-head"><h2>{t("Galería", "Gallery")}</h2><p>{intro ?? `${photos.length} ${t('fotografías reales, casi todas tomadas por militares estadounidenses en acto de servicio. Cada una conserva su autor y su licencia.', 'real photographs, almost all taken by American service members on duty. Each keeps its author and its license.')}`}</p></div>
      {cats.length > 0 && <div className="chips" role="group" aria-label={t("Categorías", "Categories")}>{[{ id: 'todas', label: t("Todas", "All") }, ...cats].map((c) => <button key={c.id} aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</button>)}</div>}
      <div className="mosaic">{list.map((x, n) => <button key={x.id} style={{ '--r': x.w / x.h } as React.CSSProperties} onClick={() => { setAt(n); setZ(1); setPan({ x: 0, y: 0 }); }} aria-label={`${t('Ampliar', 'Enlarge')}: ${x.title}`}><img src={`/fotos/${x.id}-800.webp`} srcSet={`/fotos/${x.id}-800.webp 800w, /fotos/${x.id}-1600.webp 1600w`} sizes={`(max-width: 700px) 100vw, ${Math.round((x.w / x.h) * 24)}vw`} alt={x.title} width={x.w} height={x.h} loading="lazy" /></button>)}<i /></div>
      <dialog ref={dlg} className="lb" onClose={() => setAt(null)} aria-label={t("Fotografía ampliada", "Enlarged photograph")}>{p && <>
        <div className="lb-img" onWheel={(e) => zoom(Math.exp(-e.deltaY * 0.002))} onDoubleClick={() => (z > 1 ? zoom(0) : zoom(2.5))}
          onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { const d = drag.current; if (!d) return; if (Math.abs(e.clientX - d.x) > 6) d.moved = true; if (z > 1) setPan({ x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y }); }}
          onPointerUp={(e) => { const d = drag.current; drag.current = null; if (d && z === 1 && Math.abs(e.clientX - d.x) > 60) go(e.clientX < d.x ? 1 : -1); }}>
          <img key={p.id} src={`/fotos/${p.id}-2400.webp`} alt={p.title} draggable={false} style={{ transform: `translate(${pan.x}px,${pan.y}px) scale(${z})`, cursor: z > 1 ? 'grab' : 'zoom-in' }} /></div>
        <div className="lb-bar"><div><p>{p.title}</p><p className="mono">{p.credit}{p.date ? `, ${p.date}` : ''}. <a href={p.licurl || p.page} rel="noopener" target="_blank">{p.lic}</a>, <a href={p.page} rel="noopener" target="_blank">{t("original en Wikimedia Commons", "original on Wikimedia Commons")}</a></p></div>
          <div className="lb-ctl"><span className="mono">{at! + 1} / {list.length}</span><button aria-label={t("Alejar", "Zoom out")} onClick={() => zoom(1 / 1.5)}>−</button><button aria-label={t("Acercar", "Zoom in")} onClick={() => zoom(1.5)}>+</button><button aria-label={t("Anterior", "Previous")} onClick={() => go(-1)}>‹</button><button aria-label={t("Siguiente", "Next")} onClick={() => go(1)}>›</button><button className="wide" onClick={() => setAt(null)}>{t("Cerrar", "Close")}</button></div></div></>}</dialog>
    </section>);
}
