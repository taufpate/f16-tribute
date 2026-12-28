import * as THREE from 'three';
const G = '#5dff9b';
export interface Flight { hdg: number; pitch: number; roll: number; kt: number; alt: number; g: number; mach: number;
  /** Con estos campos el HUD pasa a ser conforme: cada símbolo cae sobre lo que señala fuera. Radianes. */
  aoa?: number; beta?: number; route?: [number, number][]; next?: number; range?: number; lines?: string[]; mode?: string; warn?: string }
const cv = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const mkTex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

/** Simbología representativa inspirada en el HUD y los MFD del F-16C. Los valores son de demostración. */
export class Screens {
  hud = cv(768, 768); left = cv(512, 512); right = cv(512, 512); ded = cv(384, 128);
  tex = { hud: mkTex(this.hud), left: mkTex(this.left), right: mkTex(this.right), ded: mkTex(this.ded) };
  private last = -1;
  update(time: number, f: Flight) {
    if (time - this.last < 1 / 24) return; this.last = time;
    this.drawHud(f, time); this.drawFcr(f, time); this.drawHsd(f, time); this.drawDed(f);
    Object.values(this.tex).forEach((t) => { t.needsUpdate = true; });
  }
  private drawHud(f: Flight, t: number) {
    const c = this.hud.getContext('2d')!, W = 768; c.clearRect(0, 0, W, W); c.strokeStyle = c.fillStyle = G; c.lineWidth = 3.2; c.font = '500 30px "IBM Plex Mono", monospace'; c.shadowColor = G; c.shadowBlur = 6; c.textBaseline = 'middle';
    const real = f.aoa !== undefined; const PX = 48.6; const cx = W / 2, cy = W * 0.44, py = real ? 120 : cy; const L = (a: number, b: number, d: number, e: number) => { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); };
    // escalera de cabeceo
    c.save(); c.beginPath(); c.rect(150, 40, W - 300, W - 190); c.clip(); c.translate(cx, py); c.rotate(f.roll); const px = real ? PX : 46; const fx = real ? (f.beta ?? 0) * 57.3 * PX : 0, fy = real ? f.aoa! * 57.3 * PX : 0; if (real) c.translate(THREE.MathUtils.clamp(fx * Math.cos(f.roll) + fy * Math.sin(f.roll), -170, 170), 0);
    for (let a = real ? -90 : -30; a <= (real ? 90 : 30); a += 5) { const y = (f.pitch - a) * px; if (Math.abs(y) > (real ? 760 : 420)) continue;
      if (a === 0) { L(-250, y, -42, y); L(42, y, 250, y); continue; }
      c.setLineDash(a < 0 ? [14, 10] : []); L(-150, y, -58, y); L(58, y, 150, y); c.setLineDash([]); const q = a > 0 ? 12 : -12; L(-150, y, -150, y + q); L(150, y, 150, y + q); c.textAlign = 'right'; c.fillText(String(Math.abs(a)), -158, y + 2); c.textAlign = 'left'; c.fillText(String(Math.abs(a)), 158, y + 2); }
    c.restore();
    // vector de trayectoria y cruz de cañón
    const vx = real ? cx + THREE.MathUtils.clamp(fx, -190, 190) : cx + Math.sin(t * 0.3) * 7, vy = real ? Math.min(py + fy, W - 190) : cy + 14; c.beginPath(); c.arc(vx, vy, 11, 0, 7); c.stroke(); L(vx - 32, vy, vx - 11, vy); L(vx + 11, vy, vx + 32, vy); L(vx, vy - 11, vx, vy - 24);
    L(cx - 14, 96, cx + 14, 96); L(cx, 82, cx, 110);
    // cintas de velocidad y altitud
    const tape = (x: number, val: number, step: number, dir: number, fmt: (n: number) => string) => { c.save(); c.beginPath(); c.rect(x - 100, cy - 140, 200, 280); c.clip(); const p = 28; const b = Math.floor(val / step); for (let i = b - 6; i <= b + 6; i++) { const y = cy + (val - i * step) / step * p; const M = i % 5 === 0; L(x, y, x + dir * (M ? 18 : 10), y); if (M) { c.textAlign = dir < 0 ? 'right' : 'left'; c.fillText(fmt(i * step), x + dir * 26, y); } } c.restore(); L(x + 4 * -dir, cy, x + 24 * -dir, cy); };
    tape(130, f.kt, 10, -1, (n) => String(Math.round(n / 10))); tape(W - 130, f.alt, 100, 1, (n) => (n / 1000).toFixed(1));
    // rumbo
    c.save(); c.beginPath(); c.rect(cx - 130, W - 142, 260, 80); c.clip(); for (let i = Math.floor(f.hdg / 5) - 4; i <= f.hdg / 5 + 4; i++) { const x = cx + (i * 5 - f.hdg) * 9; const M = i % 2 === 0; L(x, W - 134, x, W - (M ? 116 : 124)); if (M) { c.textAlign = 'center'; c.fillText(String(((i * 5 + 360) % 360) / 10 | 0).padStart(2, '0'), x, W - 94); } } c.restore(); L(cx, W - 142, cx, W - 158);
    c.textAlign = 'left'; c.fillText(f.g.toFixed(1), 92, 92); c.fillText(f.mach.toFixed(2), 60, W - 210); c.fillText(f.mode ?? 'NAV', 60, W - 172); if (f.warn && t % 0.5 < 0.32) { c.textAlign = 'center'; c.font = '500 44px "IBM Plex Mono", monospace'; c.fillText(f.warn, cx, cy + 40); }
  }
  private frame(c: CanvasRenderingContext2D, top: string[], bot: string[], l: string[], r: string[]) {
    c.fillStyle = '#020604'; c.fillRect(0, 0, 512, 512); c.font = '500 21px "IBM Plex Mono", monospace'; c.textBaseline = 'middle'; c.fillStyle = '#d8ffe6'; c.textAlign = 'center';
    top.forEach((s, i) => c.fillText(s, 96 + i * 80, 22)); bot.forEach((s, i) => c.fillText(s, 96 + i * 80, 492)); c.textAlign = 'left'; l.forEach((s, i) => c.fillText(s, 8, 110 + i * 74)); c.textAlign = 'right'; r.forEach((s, i) => c.fillText(s, 504, 110 + i * 74));
  }
  private drawFcr(f: Flight, t: number) {
    const c = this.left.getContext('2d')!; this.frame(c, ['CRM', 'RWS', 'NORM', 'OVRD', 'CNTL'], ['SWAP', 'FCR', 'HSD', 'SMS', 'DCLT'], ['40', 'A6', '4B'], []); c.strokeStyle = G; c.lineWidth = 2;
    c.strokeRect(70, 60, 372, 400); c.globalAlpha = 0.45; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(70, 60 + i * 100); c.lineTo(82, 60 + i * 100); c.moveTo(430, 60 + i * 100); c.lineTo(442, 60 + i * 100); c.stroke(); } c.globalAlpha = 1;
    c.save(); c.translate(256, 262); c.rotate(f.roll); c.beginPath(); c.moveTo(-120, 0); c.lineTo(-34, 0); c.lineTo(-34, 14); c.moveTo(120, 0); c.lineTo(34, 0); c.lineTo(34, 14); c.stroke(); c.restore();
    const s = 256 + Math.sin(t * 1.25) * 150; c.strokeStyle = '#8fd8ff'; c.beginPath(); c.moveTo(s, 460); c.lineTo(s, 446); c.moveTo(s - 8, 446); c.lineTo(s + 8, 446); c.stroke();
    c.fillStyle = '#e9fff2'; c.fillRect(300 + Math.sin(t * 0.07) * 30, 170 + (t * 1.6) % 60, 9, 9); c.fillRect(196, 240 + (t * 1.1) % 90, 9, 9);
    c.strokeStyle = G; const x = 256 + Math.sin(t * 0.21) * 40, y = 214; c.beginPath(); c.moveTo(x - 9, y - 12); c.lineTo(x - 9, y + 12); c.moveTo(x + 9, y - 12); c.lineTo(x + 9, y + 12); c.stroke();
  }
  private drawHsd(f: Flight, t: number) {
    const c = this.right.getContext('2d')!; this.frame(c, ['DEP', 'DCPL', 'NORM', '', 'CNTL'], ['SWAP', 'HSD', 'SMS', 'WPN', 'DCLT'], [String(f.range ?? 30)], ['FZ']); c.strokeStyle = '#7fd8e8'; c.lineWidth = 2; const cx = 256, cy = 340;
    [90, 180, 270].forEach((r) => { c.beginPath(); c.arc(cx, cy, r, 0, 7); c.save(); c.clip(); c.restore(); c.stroke(); });
    c.save(); c.translate(cx, cy); c.rotate(-f.hdg * Math.PI / 180); c.fillStyle = '#7fd8e8'; c.textAlign = 'center'; ['N', 'E', 'S', 'W'].forEach((q, i) => { c.save(); c.rotate(i * Math.PI / 2); c.fillText(q, 0, -194); c.restore(); });
    c.strokeStyle = '#e9fff2'; c.beginPath(); const P: [number, number][] = f.route ?? [[-40, 60], [-20, -90], [70, -200], [160, -150]]; P.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); P.forEach(([x, y], i) => { c.beginPath(); c.arc(x, y, 7, 0, 7); c.fillStyle = i === f.next ? '#5dff9b' : '#020604'; c.fill(); c.stroke(); }); c.restore();
    c.strokeStyle = '#8fd8ff'; c.beginPath(); c.moveTo(cx, cy - 16); c.lineTo(cx, cy + 16); c.moveTo(cx - 14, cy); c.lineTo(cx + 14, cy); c.moveTo(cx - 7, cy + 13); c.lineTo(cx + 7, cy + 13); c.stroke();
    c.setLineDash([6, 8]); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx - 200, cy - 260); c.moveTo(cx, cy); c.lineTo(cx + 200, cy - 260); c.stroke(); c.setLineDash([]);
  }
  private drawDed(f: Flight) {
    const c = this.ded.getContext('2d')!; c.fillStyle = '#020503'; c.fillRect(0, 0, 384, 128); c.fillStyle = '#9dff7a'; c.font = '500 24px "IBM Plex Mono", monospace'; c.textBaseline = 'middle';
    if (f.lines) { f.lines.forEach((s, i) => c.fillText(s, 14, 22 + i * 42)); return; }
    c.fillText('UHF  292.30   STPT  4', 14, 22); c.fillText('VHF  124.25   16:20:74', 14, 64); c.fillText(`M1 3C  6400  MAN T75X`, 14, 106); void f;
  }
}
