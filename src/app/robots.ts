import type { MetadataRoute } from 'next';
export const dynamic = 'force-static';
export default function robots(): MetadataRoute.Robots { const u = process.env.SITE_URL ?? 'http://localhost:4316'; return { rules: { userAgent: '*', allow: '/', disallow: '/escritorio/' }, sitemap: u + '/sitemap.xml' }; }
