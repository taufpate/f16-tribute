// Libreas propias para los países que el modelo de FlightGear no cubre. Colores e insignias tomados de fotografías;
// las manchas son una interpretación. Uso: node tools/paint-world.mjs <fg-src> [id]
// Las coordenadas de los dibujos están en un lienzo de 1400 × 1400 sobre el despliegue UV del avión.
import sharp from 'sharp';
const [, , SRC, only] = process.argv; const N = 2048, K = 1400 / N;
const { data: B } = await sharp(`${SRC}/Models/Liveries/Block20/80-3662.png`).flatten({ background: '#fff' }).resize(N, N).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// ruido suave para los camuflajes
const h2 = (x, y, s) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
const vn = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const l = (a, b, t) => a + (b - a) * t; return l(l(h2(i, j, s), h2(i + 1, j, s), f), l(h2(i, j + 1, s), h2(i + 1, j + 1, s), f), g); };
const camo = (x, y, s, z) => { const wx = x + 34 * (vn(x / 60, y / 60, s + 7) - .5), wy = y + 34 * (vn(x / 60, y / 60, s + 9) - .5); return vn(wx / z, wy / z, s) * .8 + vn(wx / z * 2.1, wy / z * 2.1, s + 3) * .2; };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// zonas del despliegue
const inTop = (x, y) => x < 925 && (y < 400 || (x < 600 && y < 540) || (x < 470 && y < 670)) && !(x > 515 && y < 148) && !(x > 690 && y > 148 && y < 262 && x < 940 && y < 262 + (x - 690) * .1);
const inFin = (x, y) => x >= 925 && y > 30 && y < 500 && !(x < 1092 && y < 148) && !(y > 290 && y < 384 && x < 1083);
const radome = (x, y) => (x > 923 && x < 1083 && y > 290 && y < 384) || (x < 453 && x > 325 && y > 676 && y < 775);
const jet = (x, y) => y < 1060 && !(x < 268 && y > 538) && !(x > 268 && x < 745 && y > 845) && !(x > 1290 && y > 1046);
const WIPE = [[369, 97, 20, 20], [680, 299, 12, 12], [679, 371, 12, 12], [1042, 968, 20, 20], [1200, 160, 46, 42], [1198, 368, 46, 42], [1144, 723, 4, 48]];
const flag = (x, y, w, h, s) => `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 30 20" preserveAspectRatio="none">${s}</svg>`;
/** Lo que va en la deriva, a los dos lados. El eje está en y = 266. f: banderas y bandas, que se reflejan para que el asta mire a proa; t: números y emblemas [x, y, dibujo centrado en 0,0], que se giran para leerse bien. */
const fin = ({ f = '', t = [] }) => `${f}<g transform="translate(0 532) scale(1 -1)">${f}</g>` + t.map(([x, y, s]) => `<g transform="translate(${x} ${y})">${s}</g><g transform="translate(${x} ${532 - y}) rotate(180)">${s}</g>`).join('');
const txt = (x, y, s, size, c, extra = '') => `<text x="${x}" y="${y}" font-family="Arial" font-weight="700" font-size="${size}" fill="${c}" text-anchor="middle" ${extra}>${s}</text>`;
const rnd = (x, y, r, s) => `<svg x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" viewBox="-10 -10 20 20" overflow="visible">${s}</svg>`;
const ring = (...a) => a.map(([r, c]) => `<circle r="${r}" fill="${c}"/>`).join('');
const star = (r, c, a = 0) => `<polygon fill="${c}" transform="rotate(${a})" points="${Array.from({ length: 10 }, (_, i) => { const q = i * Math.PI / 5, R = i % 2 ? r * .39 : r; return `${(Math.sin(q) * R).toFixed(2)},${(-Math.cos(q) * R).toFixed(2)}`; }).join(' ')}"/>`;
/** insignia en ambas alas arriba y abajo, y en los costados del fuselaje */
const all = (s, r = 17, side = 11, both4 = true) => [[380, 128], [380, 540], [1034, 498], [1034, 948]].filter((_, i) => both4 || i === 0 || i === 3).map(([x, y]) => rnd(x, y, r, `<g transform="rotate(90)">${s}</g>`)).join('') + (side ? rnd(252, 306, side, `<g transform="rotate(180)">${s}</g>`) + rnd(252, 362, side, s) : '');
const G1 = '#6b7078', G2 = '#8d9196', G3 = '#a4a7ac', HG = '#6a6e70';
// contorno ondulado de los dos grises
const two = (top, front, bot, fn) => (x, y) => { if (inFin(x, y)) return fn ?? front; if (!inTop(x, y)) return bot; const e = 738 + 10 * Math.sin(y / 9) + 6 * Math.sin(y / 4.1); return [top, front, sm(e - 6, e + 6, x)]; };
const flat = (c, b = c, f = c) => (x, y) => (inFin(x, y) ? f : inTop(x, y) ? c : b);

const L = {
  egy: { col: two('#7f858c', '#9a9ea3', '#a3a7ab', '#777d85'),
    art: '<path d="M298 28H398L455 100H298Z M298 641H396L455 566H298Z" fill="#c4502d"/><path d="M1000 400H1112V480H930Z M1000 1044H1112V965H930Z" fill="#c4502d"/>'
      + all(ring([10, '#c8102e'], [7, '#fff'], [3.6, '#111']), 15, 0) + fin({ f: flag(1218, 84, 42, 27, '<rect width="30" height="20" fill="#c8102e"/><rect y="6.7" width="30" height="13.3" fill="#fff"/><rect y="13.3" width="30" height="6.7" fill="#111"/><path d="M13 8.2h4l-.6 4.2h-2.8z" fill="#c09300"/>'), t: [[1172, 232, txt(0, 9, '9763', 27, '#16181a')]] }) },
  pak: { col: two('#6d727b', '#93979c', '#a0a3a8', '#93979c'),
    art: all(ring([10, '#17603f'], [6.2, '#e8d56a'], [4.4, '#f3f1e2']), 14, 0) + fin({ f: '<path d="M1238 52H1330V70H1222Z" fill="#4c5158"/>' + flag(1212, 92, 42, 28, '<rect width="30" height="20" fill="#3f464c"/><rect width="7.5" height="20" fill="#eef0f1"/><circle cx="18.5" cy="10" r="6" fill="#eef0f1"/><circle cx="20.4" cy="8.7" r="5.2" fill="#3f464c"/><path d="M21 5.5l1 2 2.200.2-1.700 1.500.6 2.200-2-1.200-2 1.200.6-2.200-1.700-1.500 2.200-.2z" fill="#eef0f1"/>') }) },
  ven: { col: (x, y) => { if (!inTop(x, y) && !inFin(x, y)) return '#b3b3aa'; const a = sm(.5, .525, camo(x, y, 21, 105)), b = sm(.56, .585, camo(x + 300, y + 70, 48, 105)); return b > 0 ? [a > .5 ? '#6d8071' : '#b39c8a', '#474d45', b] : ['#b39c8a', '#6d8071', a]; },
    art: all('<rect x="-19" y="-3.4" width="38" height="6.8" fill="#f2c500"/><rect x="-19" y="-1.1" width="38" height="4.500" fill="#1b3f94"/><rect x="-19" y="1.200" width="38" height="2.200" fill="#c8102e"/>' + ring([8, '#c8102e'], [6, '#1b3f94'], [4, '#f2c500']), 9, 0, false)
      + fin({ f: '<path d="M1176 184L1236 172L1232 218Z" fill="#8a1f2b"/><circle cx="1218" cy="191" r="10.500" fill="#f1eee6"/><circle cx="1216" cy="191" r="7" fill="#8a1f2b"/>' }) + txt(196, 0, '4226', 21, '#111', 'transform="translate(0 378)"') + `<g transform="rotate(180 196 292)">${txt(196, 299, '4226', 21, '#111')}</g>` },
  kor: { col: two('#6f757e', '#989ca1', '#a3a6ab', '#989ca1'),
    art: all('<path d="M-19-4H19V4H-19Z" fill="none" stroke="#565b63" stroke-width="1.300"/><path d="M-19 0H19" stroke="#565b63" stroke-width="1.300"/>' + ring([8.500, '#565b63'], [7, '#a9adb2']) + '<path d="M-7 0A7 7 0 0 1 7 0A3.500 3.500 0 0 1 0 0A3.500 3.500 0 0 0-7 0Z" fill="#6b7079"/>', 11, 8, false)
      + fin({ f: '<path d="M1238 52H1330V60H1231Z" fill="#6a6f77"/>', t: [[1200, 178, txt(0, 9, 'ROKAF', 23, '#555a62')]] }) },
  sgp: { col: two('#757a80', '#8b8f94', '#9b9ea2', '#8b8f94'),
    art: all('<circle r="9" fill="none" stroke="#c9ccd0" stroke-width="1.400"/><path d="M-3-6.500C2-8 6-5 6-1C7 2 5 6 1 7C2 4-1 4-2 2C-5 3-7 1-6-1C-4-1-4-3-3-6.500Z" fill="#c9ccd0"/>', 13, 11, false)
      + fin({ f: '<path d="M1238 52H1330V74H1218Z" fill="#e0a21b"/>' + Array.from({ length: 11 }, (_, i) => `<rect x="${1236 + i * 9}" y="${52 + (i % 2) * 11}" width="9" height="11" fill="#1a1a1a"/>`).join(''), t: [[1176, 224, txt(0, 11, '645', 34, '#4c5157')], [1236, 124, '<path d="M0-20l5 10 14-9-4 16 12-3-11 14-6 21-5-1-4-21-10-14 12 3-3-15z" fill="#26292c"/>']] }) },
  tha: { col: two('#5f656f', '#8e9399', '#a1a5aa', '#7b8088'),
    art: all(ring([10, '#a51931'], [8, '#f4f5f8'], [6, '#2d2a4a'], [3.600, '#f4f5f8'], [2, '#a51931']), 13, 0) + fin({ f: '<path d="M1203 92H1330V97H1199Z M1138 158H1330V163H1133Z" fill="#cfd3d6"/>' + flag(1262, 56, 30, 19, '<rect width="30" height="20" fill="#a51931"/><rect y="3.300" width="30" height="13.400" fill="#f4f5f8"/><rect y="6.700" width="30" height="6.600" fill="#2d2a4a"/>'), t: [[1210, 128, rnd(0, 0, 26, star(10, '#2f343b'))], [1264, 130, rnd(0, 0, 17, star(10, '#2f343b'))]] }) },
  bhr: { col: two('#878b90', '#a0a3a7', '#a9acb0', '#a0a3a7'),
    art: all(ring([10, '#ce1126'], [7, '#fff'], [4.200, '#ce1126']), 13, 0) + fin({ f: Array.from({ length: 22 }, (_, i) => `<rect x="${1238 + (i % 11) * 8.400}" y="${50 + (i > 10 ? 7 : 0)}" width="8.400" height="7" fill="${(i + (i > 10 ? 1 : 0)) % 2 ? '#c9ccce' : '#26292c'}"/>`).join('') + flag(1250, 72, 42, 26, '<rect width="30" height="20" fill="#ce1126"/><path d="M0 0H8L12 2 8 4 12 6 8 8 12 10 8 12 12 14 8 16 12 18 8 20H0Z" fill="#fff"/>'), t: [[1206, 150, txt(0, 9, 'RBAF', 35, '#2c2f33')]] }) },
  jor: { col: two('#7d8489', '#969b9e', '#a2a6a8', '#969b9e'),
    art: all(ring([10, '#111'], [7.600, '#fff'], [5.200, '#007a3d']) + '<path d="M0-10L6 3H-6Z" fill="#ce1126"/>', 13, 9) + fin({ f: '<path d="M1238 54H1330V68H1224Z" fill="#26292c"/>' + flag(1212, 90, 48, 28, '<rect width="30" height="20" fill="#111"/><rect y="6.700" width="30" height="13.300" fill="#fff"/><rect y="13.300" width="30" height="6.700" fill="#007a3d"/><path d="M0 0L15 10L0 20Z" fill="#ce1126"/><circle cx="5" cy="10" r="1.700" fill="#fff"/>') }) },
  omn: { col: (x, y) => { if (inFin(x, y)) return '#959a9f'; if (!inTop(x, y)) return '#a0a4a8'; const e = 640 + 26 * Math.sin((y - 334) / 26) + Math.abs(y - 334) * .5; return ['#8d9499', '#4b4f56', sm(e - 5, e + 5, x)]; },
    art: all(ring([10, '#db161b'], [7.800, '#fff'], [6, '#db161b']) + '<path d="M-1-5h2v7l2 2-3 1.500-3-1.500 2-2z" fill="#fff"/>', 13, 0, false) + fin({ f: flag(1212, 92, 46, 27, '<rect width="30" height="20" fill="#fff"/><rect y="6.700" width="30" height="6.600" fill="#db161b"/><rect y="13.300" width="30" height="6.700" fill="#008000"/><rect width="8.500" height="20" fill="#db161b"/><path d="M3.500 2.500h1.500v3l1 1-1.700.8-1.800-.8 1-1z" fill="#fff"/>') }) },
  irq: { col: (x, y) => { if (!inTop(x, y) && !inFin(x, y)) return '#a5aaab'; return ['#6c7984', '#a3aaa9', sm(.47, .5, camo(x + 40, y, 5, 150))]; },
    art: all(ring([10, '#007a3d'], [7, '#fff'], [4.500, '#ce1126'], [2, '#111']), 12, 0, false) + fin({ f: flag(1222, 98, 44, 27, '<rect width="30" height="20" fill="#ce1126"/><rect y="6.700" width="30" height="13.300" fill="#fff"/><rect y="13.300" width="30" height="6.700" fill="#111"/><path d="M8 9.200h3v1.700h-3zM13 8.500h2v3h-2zM17 9.200h5v1.700h-5z" fill="#007a3d"/>'), t: [[1190, 226, txt(0, 9, '1634', 27, '#1d2023')]] }) },
  svk: { col: flat('#5c6063', '#686c6f', '#5c6063'),
    art: all('<path d="M-9-9H9V1C9 6 4 9 0 10.500C-4 9-9 6-9 1Z" fill="none" stroke="#3b3f43" stroke-width="1.300"/><path d="M-1.300-7.500h2.600v3h3v2.200h-3v2.300h4.500v2.300h-4.500v5h-2.600v-5h-4.500v-2.300h4.500v-2.300h-3v-2.200h3z" fill="#3b3f43"/>', 13, 0, false)
      + fin({ t: [[1236, 130, rnd(0, 0, 21, '<path d="M-8-9H8V1C8 6 4 9 0 10.500C-4 9-8 6-8 1Z" fill="none" stroke="#33373b" stroke-width="1.300"/><path d="M-1.200-7h2.400v2.800h2.800v2h-2.800v2.200h4.200v2.200h-4.200v5h-2.400v-5h-4.200v-2.200h4.200v-2.200h-2.800v-2h2.800z" fill="#33373b"/>')]] }) },
  ukr: { col: flat('#8b8f92', '#9a9ea0', '#8f9396'),
    art: fin({ t: [[1228, 134, rnd(0, 0, 29, '<path d="M-7-10H7V4C7 7 3 8.500 0 10C-3 8.500-7 7-7 4Z" fill="#153f8f" stroke="#f0d01e" stroke-width="1.300"/><path d="M-4.600-6.500C-2.800-5-2.500-2-2 1C-1.200-1-.8-4.500 0-7C.8-4.500 1.200-1 2 1C2.500-2 2.800-5 4.600-6.500V4H1.600L0 7L-1.600 4H-4.600Z" fill="#f0d01e"/>')]] }) },
  bgr: { col: two('#6a7078', '#93989c', '#8f9499', '#a3a7aa'),
    art: all(ring([10, '#fff'], [8.800, '#d62612'], [6, '#00966e'], [3.300, '#fff']), 13, 0) + fin({ f: '<path d="M1238 54H1330V68H1224Z" fill="#4a4f56"/>', t: [[1240, 122, rnd(0, 0, 25, ring([10, '#fff'], [8.800, '#d62612'], [6, '#00966e'], [3.300, '#fff']))]] }) },
  arg: { col: flat('#7c8184', '#888d90', '#7c8184'),
    art: all(ring([10, '#6cace4'], [6.800, '#fff'], [3.500, '#6cace4']), 14, 0, false) + fin({ f: '<path d="M1244 38H1332V258H1128C1210 214 1236 140 1244 38Z" fill="#6cace4"/><path d="M1270 38H1332V206C1296 214 1240 222 1186 258H1160C1236 206 1262 132 1270 38Z" fill="#eef3f6"/><path d="M1298 38H1332V160C1304 186 1276 200 1238 222C1282 172 1294 112 1298 38Z" fill="#3d7fc4"/>' }) },
};
for (const [id, d] of Object.entries(L)) {
  if (only && only !== id) continue;
  const o = Buffer.alloc(N * N * 3);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = (j * N + i) * 3, x = i * K, y = j * K; const r = B[k], g = B[k + 1], b = B[k + 2];
    if (!jet(x, y) || radome(x, y)) { o[k] = r; o[k + 1] = g; o[k + 2] = b; continue; }
    const l = (r + g + b) / 3; let q = l > 200 || Math.max(r, g, b) - Math.min(r, g, b) > 40 ? 1 : Math.max(.3, Math.min(1.15, l / 165)); if (y < 30 || (y > 638 && y < 668 && x < 470)) q = Math.max(q, .9);
    for (const [cx, cy, rx, ry] of WIPE) if (Math.abs(x - cx) < rx && Math.abs(y - cy) < ry) q = 1;
    let c = d.col(x, y); if (typeof c === 'string') c = hex(c); else { const a = hex(c[0]), e = hex(c[1]); c = a.map((v, n) => v + (e[n] - v) * c[2]); }
    for (let n = 0; n < 3; n++) o[k + n] = Math.min(255, c[n] * q);
  }
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}" viewBox="0 0 1400 1400">${d.art}</svg>`);
  const im = sharp(await sharp(o, { raw: { width: N, height: N, channels: 3 } }).composite([{ input: svg }]).png({ compressionLevel: 1 }).toBuffer());
  await im.clone().webp({ quality: 88, effort: 5 }).toFile(`public/liveries/${id}.webp`); await im.clone().resize(1024).webp({ quality: 82 }).toFile(`public/liveries/${id}-sm.webp`); console.log(id);
}
