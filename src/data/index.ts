import es from '../../research/facts.json';
import en from '../../research/facts.en.json';
import intl from '../../research/world-liveries.json';
import photosEs from './photos.json';
import photosEn from './photos.en.json';
import { tr, type Lang } from '@/i18n';
import liv from '../../tools/liveries.json';
import type { Finish } from '@/engine/jet';
export type Src = string[] | string | null | undefined;
export interface Spec { v: string | number | null; src?: string | null; note?: string }
export interface Variant { id: string; name: string; year_first_flight: number | null; year_service: number | null; role_line: string; description: string; distinctive: string[]; tech: string[]; visual: string[]; specs: Record<string, Spec>; src: string[] }
export interface Note { title: string; text: string; src: Src }
export interface Livery { id: string; title: string; unit: string; base: string | null; year: number | null; text: string; serial: string; iso3: string; country: string; own?: boolean; decal: boolean; finish: Finish }
export interface Facts { sources: Record<string, { title: string; publisher: string; url: string }>; variants: Variant[]; systems: Record<string, Note>; airframe: Record<string, Note>; history: { id: string; date: string; year: number; title: string; text: string; src: string[] }[]; milestones: { date: string; text: string; src: string }[]; operators: { iso3: string; country: string; status: 'current' | 'former' | 'ordered'; since: number; variants: string; note: string; src: Src }[]; production: { total_built: number; in_service: number; notes: string }; liveries: (Note & { id: string; unit: string; base: string | null; year: number | null })[]; squadrons: { name: string; nickname: string; wing: string; base: string; tail_code: string | null; founded: number; text: string; src: Src }[]; trivia: Note[]; quotes: { text: string; text_es: string; attribution: string }[] }
export const facts = (l: Lang) => (l === 'en' ? en : es) as unknown as Facts;
/** [rugosidad, componente metálico, barniz] — criterio visual, no medición */
const FIN: Record<string, [number, number, number]> = { have_glass: [0.44, 0.34, 0.1], thunderbirds: [0.36, 0, 0.5], viperdemo2024: [0.38, 0, 0.45], yf16_rwb: [0.38, 0, 0.4], swampfox911: [0.46, 0.3, 0.1], aggressor_wraith: [0.44, 0.06, 0.3], venom: [0.52, 0.05, 0.2] };
const ORDER = ['standard_gray', 'have_glass', 'thunderbirds', 'venom', 'viperdemo2024', 'aggressor_flanker', 'aggressor_splinter', 'aggressor_ghost', 'aggressor_wraith', 'aggressor_arctic', 'tuskegee', 'wildweasel50', 'swampfox911', 'edwards75', 'makos', 'navy_nfws', 'gray_1980s', 'yf16_rwb'];
interface Intl { id: string; iso3: string; finish?: [number, number, number]; own?: boolean; special?: { es: string; en: string }; unit: { es: string; en: string }; text: { es: string; en: string } }
/** Primero la colección estadounidense, después una o más libreas por cada país que ha recibido el avión. */
export function liveries(lang: Lang): Livery[] {
  const F = facts(lang); const t = tr(lang); const us = F.operators.find((o) => o.iso3 === 'USA')!.country;
  const usaf = ORDER.map((id) => { const f = F.liveries.find((l) => l.id === id)!; const x = liv.find((l) => l.id === id)! as { serial: string; decal?: boolean }; const [gloss, metal, coat] = FIN[id] ?? [0.58, 0.04, 0.06]; return { id, title: f.title, unit: f.unit, base: f.base, year: f.year, text: f.text, serial: x.serial, iso3: 'USA', country: us, decal: !!x.decal, finish: { gloss, metal, coat, decal: !!x.decal } }; });
  const rest = (intl as Intl[]).map((x) => { const country = F.operators.find((o) => o.iso3 === x.iso3)!.country; const decal = !!(liv.find((l) => l.id === x.id) as { decal?: boolean } | undefined)?.decal; const [gloss, metal, coat] = x.finish ?? [0.58, 0.04, 0.06]; return { id: x.id, title: x.special ? `${country}, ${t(x.special.es, x.special.en)}` : country, unit: t(x.unit.es, x.unit.en), base: null, year: null, text: t(x.text.es, x.text.en), serial: '', iso3: x.iso3, country, own: x.own, decal, finish: { gloss, metal, coat, decal } }; });
  return [...usaf, ...rest];
}
export interface Photo { id: string; cat: string; w: number; h: number; title: string; credit: string; lic: string; licurl: string; page: string; date: string; use?: string }
type Photos = { gallery: Photo[]; variants: Record<string, Photo>; history: Record<string, Photo> };
export function photos(lang: Lang): Photos {
  const P = photosEs as unknown as Photos; if (lang === 'es') return P; const E = photosEn as Record<string, { title: string; date: string }>; const f = (p: Photo) => ({ ...p, ...E[p.id], lic: p.lic === 'Dominio público' ? 'Public domain' : p.lic }); const m = (o: Record<string, Photo>) => Object.fromEntries(Object.entries(o).map(([k, p]) => [k, f(p)]));
  return { gallery: P.gallery.map(f), variants: m(P.variants), history: m(P.history) };
}
