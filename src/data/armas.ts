import raw from './armas.json';
import pics from './armas-img.json';
import cargas from './cargas.json';
import type { Lang } from '@/i18n';
export type Family = 'aire' | 'tierra' | 'bomba' | 'canon' | 'equipo';
/** Contorno esquemático para las piezas sin modelo 3D: diámetro real y aletas aproximadas (inicio, fin y alto). */
export interface Outline { d: number; nose: string; fins: number[][] }
export interface Photo { title: string; author: string; lic: string; licurl: string | null; page: string; src: string; w: number; h: number }
export interface Weapon { id: string; fam: Family; name: string; type: string; from: string; year: string | null; len: number | null; lenNote: string | null; draw: number | null; kg: [number, number] | null; kgNote: string | null; use: string; text: string; src: string[][]; img: { w: number; h: number } | null; sil: Outline | null; photo: Photo | null }
interface Raw { id: string; fam: Family; store?: string; sil?: Outline; name: string | string[]; type: string[]; from: string[]; year?: number; yearNote?: string[]; len?: number; lenNote?: string[]; kg?: number | number[]; kgNote?: string[]; use: string[]; text: string[]; src: string[][]; photo?: string; site?: string }
const SITE: Record<string, Omit<Photo, 'lic'>> = { 'ausaf-10': { title: 'F-16A North Dakota ANG launches AIM-7 2003', author: 'MSgt. Michael Ammons, USAF', licurl: null, page: 'https://commons.wikimedia.org/wiki/File:F-16A_North_Dakota_ANG_launches_AIM-7_2003.JPEG', src: '/fotos/ausaf-10-800.webp', w: 800, h: 525 } };
export const weapons = (l: Lang): Weapon[] => {
  const k = l === 'en' ? 1 : 0, pd = k ? 'Public domain' : 'Dominio público', at = (s?: string[]) => s?.[k] ?? null;
  const fotos = pics.fotos as Record<string, Omit<Photo, 'src'>>, imgs = pics.img as Record<string, { w: number; h: number }>, stores = cargas.stores as Record<string, { size: number[] }>;
  return (raw as unknown as Raw[]).map((a) => { const f = fotos[a.id], s = a.site ? SITE[a.site] : null; return {
    id: a.id, fam: a.fam, name: typeof a.name === 'string' ? a.name : a.name[k], type: a.type[k], from: a.from[k], year: a.year ? `${a.year}${a.yearNote ? `, ${a.yearNote[k]}` : ''}` : at(a.yearNote),
    len: a.len ?? null, lenNote: at(a.lenNote), draw: a.len ?? (a.store ? stores[a.store].size[0] : null), kg: a.kg == null ? null : typeof a.kg === 'number' ? [a.kg, a.kg] : [a.kg[0], a.kg[1]], kgNote: at(a.kgNote),
    use: a.use[k], text: a.text[k], src: a.src, img: imgs[a.id] ?? null, sil: a.sil ?? null,
    photo: f ? { ...f, lic: f.lic === 'Public domain' ? pd : f.lic === 'Copyrighted free use' && !k ? 'Uso libre autorizado por el autor' : f.lic, src: `/armas/foto-${a.id}.webp` } : s ? { ...s, lic: pd } : null }; });
};
export const loadPics = pics.loads as Record<string, { w: number; h: number }>;
