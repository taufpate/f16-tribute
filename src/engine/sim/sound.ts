/** Sonido del F-16 con grabaciones reales: una exhibición al aire libre y la poscombustión de un F110 en su banco.
 * Nada de cambiar el tono con la potencia: es lo que hace que un reactor suene a sintetizador. */
const FILES = { jet: 'vuelo', ab: 'poscombustion' } as const;
type Clip = keyof typeof FILES;
let raw: Promise<Record<Clip, ArrayBuffer>> | null = null;
/** Baja los audios una sola vez; se puede llamar antes de que alguien pida sonido. */
export function preloadSound() {
  raw ??= Promise.all((Object.keys(FILES) as Clip[]).map(async (k) => { const r = await fetch(`/audio/${FILES[k]}.m4a`); if (!r.ok) throw new Error(`audio ${k}: ${r.status}`); return [k, await r.arrayBuffer()] as const; }))
    .then((l) => Object.fromEntries(l) as Record<Clip, ArrayBuffer>);
  raw.catch(() => { raw = null; }); return raw;
}
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** Hace que el final de un audio se funda con su principio para que el bucle no se note. */
function loop(c: BaseAudioContext, b: AudioBuffer, fade = 1.5, trim = 0.08) {
  const r = b.sampleRate, s = Math.round(trim * r), f = Math.round(fade * r), n = b.length - 2 * s - f; const o = c.createBuffer(b.numberOfChannels, n, r);
  for (let k = 0; k < b.numberOfChannels; k++) { const i = b.getChannelData(k), d = o.getChannelData(k); for (let j = 0; j < n; j++) { const a = j < f ? j / f : 1; d[j] = i[s + j] * Math.sqrt(a) + (j < f ? i[s + n + j] * Math.sqrt(1 - a) : 0); } }
  return o;
}
interface Voice { g: GainNode; f: BiquadFilterNode; s: AudioBufferSourceNode }

export class Sound {
  private c?: AudioContext; private out?: GainNode; private v: Partial<Record<'jet' | 'ab' | 'air', Voice>> = {}; muted = false;
  get ready() { return !!this.v.ab; }
  start() {
    if (this.c) { void this.c.resume(); return; }
    const c = (this.c = new AudioContext()); void c.resume(); const out = (this.out = c.createGain()); out.gain.value = this.muted ? 0 : 1;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.004; lim.release.value = 0.22; out.connect(lim).connect(c.destination);
    void preloadSound().then(async (r) => {
      const [jet, ab] = await Promise.all((['jet', 'ab'] as const).map((k) => c.decodeAudioData(r[k].slice(0)))); if (this.c !== c) return; this.clip = ab;
      const voice = (b: AudioBuffer, hz: number): Voice => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = hz; f.Q.value = 0.4; const g = c.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start(0, Math.random() * b.duration); return { g, f, s }; };
      const far = loop(c, jet, 3); this.v = { jet: voice(far, 900), ab: voice(loop(c, ab), 600), air: voice(far, 900) }; // el aire arranca en otro punto de la toma
    }).catch((e) => console.warn('Sin sonido:', e));
  }
  /** `near` 0–1 es la cercanía: de lejos llega menos volumen y casi solo los graves. `tone` es el efecto Doppler. */
  update(power: number, kt: number, inside: boolean, pause: boolean, near = 1, tone = 1) {
    const c = this.c, { jet, ab, air } = this.v; if (!c || !jet || !ab || !air) return; const t = c.currentTime; const S = (p: AudioParam, v: number, k = 0.12) => p.setTargetAtTime(v, t, k);
    const on = pause ? 0 : cl(near, 0, 1.2) * (power > 0 ? 1 : 0), p = cl(power), burn = cl((p - 0.8) / 0.2), open = 0.15 + 0.85 * cl(near), dop = cl(tone, 0.8, 1.25);
    // la potencia mueve el volumen y el brillo, con la inercia de una turbina
    S(jet.g.gain, on * (0.16 + 0.75 * p ** 1.5) * (inside ? 0.8 : 1) * (1 - 0.35 * burn), 0.35); S(jet.f.frequency, inside ? 320 + 380 * p : (1100 + 9000 * p * p) * open, 0.35); S(jet.s.playbackRate, dop);
    S(ab.g.gain, on * (inside ? 0.45 : 0.62) * burn, 0.1); S(ab.f.frequency, inside ? 420 : 400 + 12000 * open * open); S(ab.s.playbackRate, dop);
    S(air.g.gain, pause ? 0 : (inside ? 0.5 : 0.05) * cl(kt / 600) ** 2, 0.3); S(air.f.frequency, 700 + cl(kt / 700) * 1500, 0.3);
  }
  beep(f = 880, d = 0.12, v = 0.12) { const c = this.c; if (!c || !this.out) return; const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; o.type = 'triangle'; g.gain.setValueAtTime(v, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + d); o.connect(g).connect(this.out); o.start(); o.stop(c.currentTime + d); }
  private clip?: AudioBuffer;
  /** Al soltar algo: el rugido real de la poscombustión alejándose para un misil, un golpe seco del enganche para lo demás. */
  release(k: 'misil' | 'bomba' | 'tanque' | 'fijo') {
    const c = this.c, b = this.clip; if (!c || !this.out || !b) return; const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'lowpass'; s.connect(f).connect(g).connect(this.out); g.gain.setValueAtTime(0, t);
    if (k === 'misil') { g.gain.linearRampToValueAtTime(0.95, t + 0.09); g.gain.exponentialRampToValueAtTime(0.25, t + 1.1); g.gain.exponentialRampToValueAtTime(0.001, t + 4); f.frequency.setValueAtTime(9000, t); f.frequency.exponentialRampToValueAtTime(350, t + 3.6); s.start(t, Math.random() * 2); s.stop(t + 4.1); }
    else { g.gain.linearRampToValueAtTime(0.9, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24); f.frequency.value = 240; s.start(t, Math.random() * 2); s.stop(t + 0.3); }
  }
  mute(m: boolean, k = 0.05) { this.muted = m; if (this.c && this.out) this.out.gain.setTargetAtTime(m ? 0 : 1, this.c.currentTime, k); }
  dispose() { void this.c?.close(); this.c = undefined; this.v = {}; }
}

let track: Promise<ArrayBuffer> | null = null;
/** Banda sonora de la intro: una sola pieza montada con despegues y una pasada reales, sin bucles ni cambios de tono. */
export function preloadIntro() { track ??= fetch('/audio/intro.m4a').then((r) => { if (!r.ok) throw new Error(`audio intro: ${r.status}`); return r.arrayBuffer(); }); track.catch(() => { track = null; }); return track; }
export class IntroSound {
  private c = new AudioContext(); private g = this.c.createGain(); private b?: AudioBuffer; private s?: AudioBufferSourceNode; private at = 0;
  constructor() { this.g.gain.value = 1; this.g.connect(this.c.destination); void this.c.resume(); void preloadIntro().then(async (r) => { this.b = await this.c.decodeAudioData(r.slice(0)); }).catch((e) => console.warn('Sin sonido:', e)); }
  /** Mantiene el audio pegado a la imagen: arranca en el segundo `t` y solo se recoloca si se separan de verdad. */
  sync(t: number) {
    const c = this.c; if (!this.b || c.state !== 'running') return; if (this.s && Math.abs(c.currentTime - this.at - t) < 0.18) return; if (t >= this.b.duration) return;
    const now = c.currentTime, e = c.createGain(); e.gain.setValueAtTime(0, now); e.gain.linearRampToValueAtTime(1, now + 0.06); const s = c.createBufferSource(); s.buffer = this.b; s.connect(e).connect(this.g); try { this.s?.stop(now + 0.05); } catch { /* ya había terminado */ } s.start(now, t); this.s = s; this.at = now - t;
  }
  mute(m: boolean, k = 0.06) { this.g.gain.setTargetAtTime(m ? 0 : 1, this.c.currentTime, k); }
  dispose() { void this.c.close(); }
}
