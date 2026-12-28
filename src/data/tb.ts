import raw from './tb.json';
import type { Lang } from '@/i18n';
import type { Photo } from './index';
type L = { es: string; en: string };
interface Raw {
  sources: Record<string, { title: string; publisher: string; url: string }>;
  photos: Record<string, { w: number; h: number; title: L; credit: string; lic: string; licurl: string | null; page: string }>;
  numbers: { value: string | L; label: L; src: string[] }[];
  history: { date: string; title: L; text: L; photo: string | null; src: string[] }[];
  jets: { name: string; from: number; to: number | null; text: L; photo: string | null; src: string[] }[];
  positions: { n: number; name: L; text: L; src: string[] }[];
  crew: { title: L; text: L; src: string[] }[]; aircraft: { title: L; text: L; src: string[] }[]; trivia: { title: L; text: L; src: string[] }[];
  formations: { id: string; name: L; text: L; src: string[] }[];
  gallery: string[];
}
const R = raw as unknown as Raw;
/** Las otras formaciones que se ven en las acrobacias, según el documento oficial del que salen los diagramas. */
const MORE: Raw['formations'] = [
  { id: 'echelon', name: { es: 'Escalón', en: 'Echelon' }, text: { es: 'Los cuatro del rombo en diagonal, cada uno un poco más atrás que el anterior.', en: 'The diamond four on a diagonal, each a little behind the one before.' }, src: [] },
  { id: 'trail', name: { es: 'Columna', en: 'Trail' }, text: { es: 'Uno detrás de otro. De aquí se abren al rombo a mitad de una figura.', en: 'One behind the other. From here they open into the diamond halfway through a maneuver.' }, src: [] },
  { id: 'line', name: { es: 'Línea', en: 'Line abreast' }, text: { es: 'Cinco aviones ala con ala. Es de las más difíciles: nadie tiene a nadie delante para guiarse.', en: 'Five jets wingtip to wingtip. It is among the hardest: nobody has a jet ahead to follow.' }, src: [] },
];
/** Textos del minisitio en un idioma, con las fuentes de cada bloque. */
export function tb(l: Lang) {
  const x = (o: L) => o[l]; const photo = (id: string | null): Photo | null => { const p = id ? R.photos[id] : null; return p ? { id: id!, cat: 'tb', w: p.w, h: p.h, title: x(p.title), credit: p.credit, lic: /public domain|dominio/i.test(p.lic) ? (l === 'en' ? 'Public domain' : 'Dominio público') : p.lic, licurl: p.licurl ?? '', page: p.page, date: '' } : null; };
  const item = (o: { title: L; text: L; src: string[] }) => ({ title: x(o.title), text: x(o.text), src: o.src });
  return { sources: R.sources, numbers: R.numbers.map((n) => ({ value: typeof n.value === 'string' ? n.value : x(n.value), label: x(n.label), src: n.src })), history: R.history.map((h) => ({ ...item(h), date: h.date, photo: photo(h.photo) })), jets: R.jets.map((j) => ({ name: j.name, from: j.from, to: j.to, text: x(j.text), photo: photo(j.photo), src: j.src })),
    positions: R.positions.map((p) => ({ n: p.n, name: x(p.name), text: x(p.text), src: p.src })), crew: R.crew.map(item), aircraft: R.aircraft.map(item), trivia: R.trivia.map(item), formations: [...R.formations, ...MORE.filter((m) => !R.formations.some((f) => f.id === m.id))].map((f) => ({ id: f.id, name: x(f.name), text: x(f.text) })), gallery: R.gallery.map((id) => photo(id)!).filter(Boolean), photo, all: Object.keys(R.photos).map((id) => photo(id)!) };
}
