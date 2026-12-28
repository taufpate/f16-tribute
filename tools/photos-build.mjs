// Descarga los originales de Wikimedia Commons (una vez) y genera las versiones web.
//   node tools/photos-build.mjs <carpeta-de-originales>
import { readFile, writeFile, mkdir, stat, rename } from 'node:fs/promises'; import { join } from 'node:path'; import sharp from 'sharp';
const dir = process.argv[2]; const root = join(import.meta.dirname, '..'); const list = JSON.parse(await readFile(join(root, 'tools/photos.json'), 'utf8')); await mkdir(dir, { recursive: true }); await mkdir(join(root, 'public/fotos'), { recursive: true });
const ok = (p) => stat(p).then((s) => s.size > 0, () => false); const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const out = { gallery: [], variants: {}, history: {} };
for (const p of list) {
  const f = join(dir, p.id + '.img'); for (let t = 0; t < 6 && !(await ok(f)); t++) { const r = await fetch(t % 3 === 1 ? p.url : p.big, { headers: { 'user-agent': 'photo-build/1.0 (static site build)' } }); if (r.ok) { await writeFile(f + '.part', Buffer.from(await r.arrayBuffer())); await rename(f + '.part', f); await wait(1200); } else { console.log(p.id, r.status); await wait(t ? 15000 : 1500); } }
  if (!(await ok(f))) { console.log('FALTA', p.id); continue; }
  const src = sharp(f, { limitInputPixels: 1e9 }).rotate(); const { width: w, height: h } = await src.clone().toBuffer({ resolveWithObject: true }).then((r) => r.info);
  for (const s of [800, 1600, 2400]) { const o = join(root, `public/fotos/${p.id}-${s}.webp`); if (!(await ok(o))) await src.clone().resize({ width: h > w ? Math.round((s * w) / h) : s, withoutEnlargement: true }).webp({ quality: s === 2400 ? 80 : 77 }).toFile(o); }
  const { url, big, ...rest } = p; const e = { ...rest, w, h }; if (p.cat.startsWith('v:')) out.variants[p.cat.slice(2)] = e; else if (p.cat.startsWith('h:')) out.history[p.cat.slice(2)] = e; else out.gallery.push(e); console.log('ok', p.id);
}
await writeFile(join(root, 'src/data/photos.json'), JSON.stringify(out, null, 1)); console.log('FIN', out.gallery.length);
