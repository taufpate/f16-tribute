import raw from './videos.json';
import type { Lang } from '@/i18n';
export interface Video { id: string; title: string; text: string; author: string; date: string; lic: string; licurl: string | null; page: string; source: string | null; w: number; h: number; dur: number; cut: boolean }
export const videos = (l: Lang): Video[] => { const k = l === 'en' ? 1 : 0; return raw.map((v) => ({ ...v, title: v.title[k], text: v.text[k], author: v.author[k], date: v.date[k], lic: v.licurl ? v.lic : l === 'en' ? 'Public domain' : 'Dominio público' })); };
