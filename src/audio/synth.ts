import { Rng } from '../core/rng';

type Noise = 'blanco' | 'rosa' | 'marron';
const NOISE = new Map<string, AudioBuffer>();

/** Ruido de cuatro segundos, compartido por todos los sonidos de la misma frecuencia de muestreo. */
export function noiseBuffer(ctx: BaseAudioContext, kind: Noise): AudioBuffer {
  const key = `${kind}${ctx.sampleRate}`, hit = NOISE.get(key);
  if (hit) return hit;
  const n = Math.floor(ctx.sampleRate * 4), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0), r = new Rng(kind.length * 77 + 5);
  if (kind === 'blanco') for (let i = 0; i < n; i++) d[i] = r.next() * 2 - 1;
  else if (kind === 'marron') { let v = 0; for (let i = 0; i < n; i++) { v = (v + 0.02 * (r.next() * 2 - 1)) / 1.02; d[i] = v * 3.5; } }
  else { let a = 0, c = 0, e = 0, f = 0; for (let i = 0; i < n; i++) { const w = r.next() * 2 - 1; a = 0.997 * a + 0.029 * w; c = 0.985 * c + 0.0325 * w; e = 0.95 * e + 0.048 * w; f = 0.8 * f + 0.06 * w; d[i] = (a + c + e + f + w * 0.05) * 1.6; } }
  // Cose el final con el principio para poder repetirlo sin chasquidos.
  const m = Math.floor(ctx.sampleRate * 0.05); for (let i = 0; i < m; i++) { const k = i / m; d[n - m + i] = d[n - m + i]! * (1 - k) + d[i]! * k; }
  NOISE.set(key, b);
  return b;
}

const curves = new Map<number, Float32Array<ArrayBuffer>>();
function curve(k: number): Float32Array<ArrayBuffer> {
  let c = curves.get(k);
  if (!c) { c = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); } curves.set(k, c); }
  return c;
}

interface Base { t?: number; d: number; v?: number; a?: number; dst?: AudioNode }
export interface Osc extends Base { type?: OscillatorType; f: number; to?: number; /** Segundos que tarda en deslizarse. */ slide?: number; det?: number; /** Se sostiene hasta el final en vez de apagarse poco a poco. */ hold?: boolean; vib?: [number, number] }
export interface Hiss extends Base { kind?: Noise; type?: BiquadFilterType; f?: number; to?: number; q?: number; rate?: number; hold?: boolean }

/** Caja de herramientas para fabricar sonidos en cualquier contexto de audio. */
export class Synth {
  constructor(readonly ctx: BaseAudioContext, readonly out: AudioNode, readonly rng: Rng) {}

  /** Otra caja con la misma maquinaria pero que desemboca en otro sitio. */
  to(dst: AudioNode): Synth { return new Synth(this.ctx, dst, this.rng); }
  gain(v: number, dst: AudioNode = this.out): GainNode { const g = this.ctx.createGain(); g.gain.value = v; g.connect(dst); return g; }
  filter(type: BiquadFilterType, f: number, q = 0.7, dst: AudioNode = this.out): BiquadFilterNode { const n = this.ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(dst); return n; }
  drive(k: number, dst: AudioNode = this.out): WaveShaperNode { const n = this.ctx.createWaveShaper(); n.curve = curve(k); n.connect(dst); return n; }
  pan(p: number, dst: AudioNode = this.out): StereoPannerNode { const n = this.ctx.createStereoPanner(); n.pan.value = p; n.connect(dst); return n; }
  /** Eco: copias que se apagan. */
  echo(time: number, fb: number, tone: number, wet: number, dst: AudioNode = this.out): AudioNode {
    const i = this.gain(1, dst), d = this.ctx.createDelay(1), f = this.filter('lowpass', tone, 0.5, dst), g = this.ctx.createGain(); d.delayTime.value = time; g.gain.value = fb;
    f.disconnect(); const w = this.gain(wet, dst); f.connect(w); i.connect(d); d.connect(f); f.connect(g); g.connect(d); return i;
  }

  private env(g: AudioParam, t: number, a: number, d: number, v: number, hold: boolean): void {
    g.setValueAtTime(0.0001, t); g.linearRampToValueAtTime(v, t + a);
    if (hold) { g.setValueAtTime(v, Math.max(t + a, t + d - 0.04)); g.linearRampToValueAtTime(0.0001, t + d); } else g.exponentialRampToValueAtTime(0.0008 * Math.max(v, 0.05), t + d);
  }

  osc(o: Osc): OscillatorNode {
    const { ctx } = this, t = o.t ?? 0, n = ctx.createOscillator(), g = ctx.createGain();
    n.type = o.type ?? 'sine'; n.frequency.setValueAtTime(o.f, t); if (o.to) n.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), t + (o.slide ?? o.d)); if (o.det) n.detune.value = o.det;
    if (o.vib) { const l = ctx.createOscillator(), k = ctx.createGain(); l.frequency.value = o.vib[0]; k.gain.value = o.vib[1]; l.connect(k); k.connect(n.frequency); l.start(t); l.stop(t + o.d + 0.02); }
    this.env(g.gain, t, o.a ?? 0.002, o.d, o.v ?? 0.5, !!o.hold); n.connect(g); g.connect(o.dst ?? this.out); n.start(t); n.stop(t + o.d + 0.02);
    return n;
  }

  noise(o: Hiss): AudioBufferSourceNode {
    const { ctx, rng } = this, t = o.t ?? 0, n = ctx.createBufferSource(), g = ctx.createGain(), b = noiseBuffer(ctx, o.kind ?? 'blanco');
    n.buffer = b; n.loop = true; n.playbackRate.value = o.rate ?? 1;
    this.env(g.gain, t, o.a ?? 0.002, o.d, o.v ?? 0.5, !!o.hold);
    if (o.f) { const f = ctx.createBiquadFilter(); f.type = o.type ?? 'lowpass'; f.Q.value = o.q ?? 0.7; f.frequency.setValueAtTime(o.f, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.d); n.connect(f); f.connect(g); } else n.connect(g);
    g.connect(o.dst ?? this.out); n.start(t, rng.range(0, 3.6)); n.stop(t + o.d + 0.02);
    return n;
  }

  /** Granitos sueltos: escombro, chispas, gotas. */
  grains(o: { t?: number; d: number; n: number; v: number; f: [number, number]; len?: [number, number]; type?: BiquadFilterType; q?: number; dst?: AudioNode; fade?: number }): void {
    const { rng } = this;
    for (let i = 0; i < o.n; i++) { const k = rng.next() ** (o.fade ?? 1.6), l = rng.range(...(o.len ?? [0.01, 0.05])); this.noise({ t: (o.t ?? 0) + k * o.d, d: l, v: o.v * rng.range(0.3, 1) * (1 - k * 0.75), type: o.type ?? 'bandpass', f: rng.range(...o.f), q: o.q ?? 1.4, a: 0.001, ...(o.dst ? { dst: o.dst } : {}) }); }
  }
}

/** Respuesta de sala fabricada con ruido que se apaga. */
export function impulse(ctx: BaseAudioContext, secs: number, decay: number, tone = 0.5, early = 0): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(2, n, ctx.sampleRate), r = new Rng(991);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let lp = 0;
    for (let i = 0; i < n; i++) { const k = i / n, w = (r.next() * 2 - 1) * Math.pow(1 - k, decay); lp += (w - lp) * (tone * (1 - k * 0.7)); d[i] = lp; }
    for (let e = 0; e < early; e++) { const i = Math.floor(ctx.sampleRate * r.range(0.008, 0.075)); d[i] = d[i]! + r.range(0.3, 0.8) * (r.chance(0.5) ? 1 : -1); }
  }
  return b;
}

/** Iguala el volumen: por pico para los efectos, por energía para la música. */
export function level(b: AudioBuffer, o: { peak?: number; rms?: number }): AudioBuffer {
  let p = 0, s = 0, n = 0;
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]!); if (v > p) p = v; s += v * v; n++; } }
  if (p < 1e-6) return b;
  let k = o.rms ? o.rms / Math.sqrt(s / n) : (o.peak ?? 0.9) / p;
  if (p * k > 0.98) k = 0.98 / p;
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = d[i]! * k; }
  return b;
}
