import type { MetadataRoute } from 'next';
import { path, PATHS, type Route } from '@/i18n';
export const dynamic = 'force-static';
export default function sitemap(): MetadataRoute.Sitemap { const u = process.env.SITE_URL ?? 'http://localhost:4316'; return (Object.keys(PATHS) as Route[]).filter((r) => r !== 'desk').flatMap((r) => (['es', 'en'] as const).map((l) => ({ url: u + path(r, l), priority: r === 'home' ? 1 : 0.7, alternates: { languages: { es: u + path(r, 'es'), en: u + path(r, 'en') } } }))); }
