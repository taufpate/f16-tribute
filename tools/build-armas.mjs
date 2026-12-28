// Imágenes de la página Armamento: perfiles 3D a escala, cargas del avión y fotos con licencia.
//   node tools/build-armas.mjs <carpeta con perfiles PNG a 300 px/m y cargas h-*.png> <carpeta de originales>
import fs from 'node:fs'; import { join } from 'node:path'; import sharp from 'sharp';
const [src, orig] = process.argv.slice(2); const root = join(import.meta.dirname, '..'), out = join(root, 'public/armas'); fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(orig, { recursive: true });
const A = JSON.parse(fs.readFileSync(join(root, 'src/data/armas.json'))), img = {};
for (const a of A) if (a.store) { const i = await sharp(join(src, a.store + '.png')).resize({ width: Math.round(JSON.parse(fs.readFileSync(join(root, 'src/data/cargas.json'))).stores[a.store].size[0] * 260) }).webp({ quality: 84 }).toFile(join(out, a.id + '.webp')); img[a.id] = { w: i.width, h: i.height }; }
const loads = {}; for (const f of fs.readdirSync(src).filter((f) => /^h-.*\.png$/.test(f))) { const i = await sharp(join(src, f)).resize(1600).webp({ quality: 82 }).toFile(join(out, f.replace('.png', '.webp'))); loads[f.slice(2, -4)] = { w: i.width, h: i.height }; }
const fotos = {}; for (const p of JSON.parse(fs.readFileSync(join(root, 'tools/armas-fotos.json')))) {
  const f = join(orig, p.id + '.img'); if (!fs.existsSync(f)) { const r = await fetch(p.big, { headers: { 'user-agent': 'photo-build/1.0 (static site build)' } }); if (!r.ok) { console.log('FALTA', p.id, r.status); continue; } fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); await new Promise((r) => setTimeout(r, 900)); }
  const i = await sharp(f).rotate().resize({ width: 1100, withoutEnlargement: true }).webp({ quality: 78 }).toFile(join(out, `foto-${p.id}.webp`)); const { big, id, ...rest } = p; fotos[id] = { ...rest, w: i.width, h: i.height };
}
fs.writeFileSync(join(root, 'src/data/armas-img.json'), JSON.stringify({ img, loads, fotos }, null, 1)); console.log(Object.keys(img).length, Object.keys(loads), Object.keys(fotos).length);
