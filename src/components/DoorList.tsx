'use client';
import { useState } from 'react';
type Item = { href: string; name: string; text: string; img: string };
/** Lo señalado vive en el estado, no en :hover: las fotos ocupan toda la sección y nunca deben decidir qué nombre está activo */
export function DoorList({ items }: { items: Item[] }) {
  const [on, setOn] = useState(0), [used, setUsed] = useState(false); const pick = (i: number) => { setOn(i); setUsed(true); };
  return <ul data-used={used}>{items.map((d, i) => <li key={d.href}><a className={on === i ? 'on' : undefined} href={d.href} onPointerEnter={(e) => { if (e.pointerType === 'mouse') pick(i); }} onFocus={() => pick(i)}><img src={d.img} srcSet={d.img.startsWith('/fotos') ? `${d.img.replace('-1600', '-800')} 800w, ${d.img} 1600w` : undefined} sizes="100vw" alt="" loading="lazy" /><b>{d.name}</b><span>{d.text}</span></a></li>)}</ul>;
}
