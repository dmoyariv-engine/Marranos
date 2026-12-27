import type { Synth } from './synth';
import { grunt, oink, squeal } from './voice';

interface Tone {
  t: number; d: number; f: number; v: number;
  /** Osciladores: forma, desafine en cents, volumen y octava. */
  w: readonly (readonly [OscillatorType, number, number, number?])[];
  a: number; r?: number; /** Volumen al que se asienta y prisa por llegar. */ s?: number; dec?: number;
  /** Filtro: arranque, cima, asiento y tiempo hasta la cima. */
  lp?: readonly [number, number, number, number]; q?: number;
  vib?: readonly [number, number, number]; scoop?: number; breath?: number;
}

/** Nota sostenida con filtro, vibrato tardío y un poco de aire. */
function tone(s: Synth, o: Tone): void {
  const { ctx } = s, { t, d, f, v } = o, r = o.r ?? 0.07, end = t + d, stop = end + r * 3, amp = ctx.createGain(); let into: AudioNode = amp;
  amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(v, t + o.a); amp.gain.setTargetAtTime(v * (o.s ?? 0.8), t + o.a, o.dec ?? 0.14); amp.gain.setTargetAtTime(0, Math.max(end, t + o.a), r * 0.45); amp.connect(s.out);
  if (o.lp) { const flt = ctx.createBiquadFilter(), top = Math.min(ctx.sampleRate * 0.45, 20000), c = (x: number): number => Math.min(top, x); flt.type = 'lowpass'; flt.Q.value = o.q ?? 0.8; flt.frequency.setValueAtTime(c(o.lp[0]), t); flt.frequency.linearRampToValueAtTime(c(o.lp[1]), t + o.lp[3]); flt.frequency.setTargetAtTime(c(o.lp[2]), t + o.lp[3], 0.13); flt.connect(amp); into = flt; }
  let vg: GainNode | null = null;
  if (o.vib && d > o.vib[2]) { const l = ctx.createOscillator(); vg = ctx.createGain(); l.frequency.value = o.vib[0]; vg.gain.setValueAtTime(0, t); vg.gain.setTargetAtTime(o.vib[1], t + o.vib[2], 0.12); l.connect(vg); l.start(t); l.stop(stop); }
  for (const [type, det, k, oct] of o.w) { const n = ctx.createOscillator(), g = ctx.createGain(), q = f * 2 ** (oct ?? 0); n.type = type; n.frequency.setValueAtTime(q * (1 - (o.scoop ?? 0)), t); if (o.scoop) n.frequency.exponentialRampToValueAtTime(q, t + 0.05); n.detune.value = det; vg?.connect(n.detune); g.gain.value = k; n.connect(g); g.connect(into); n.start(t); n.stop(stop); }
  if (o.breath) s.noise({ t, d: Math.min(d, 0.25), v: v * o.breath, type: 'bandpass', f: Math.min(9000, f * 2.4), q: 1.2, a: 0.012 });
}

type Play = (s: Synth, f: number, t: number, d: number, v: number) => void;
/** Cuerda pulsada: se apaga sola, más deprisa cuanto más aguda. */
const pluck = (w: Tone['w'], bright: number, len: number): Play => (s, f, t, d, v) => tone(s, { t, f, v, d: 0.01, a: 0.003, r: Math.min(1.1, len * (220 / f) ** 0.45) * Math.min(1, 0.5 + d), w, lp: [f * bright, f * bright, f * 1.6, 0.004], q: 0.9 });

export const INS = {
  tuba: (s, f, t, d, v) => tone(s, { t, f, d: Math.min(d, 0.5), v: v * 0.9, a: 0.018, w: [['sawtooth', 0, 0.5], ['sine', 0, 0.8]], lp: [140, 620, 300, 0.05], s: 0.55, dec: 0.1, scoop: 0.03 }),
  metal: (s, f, t, d, v) => tone(s, { t, f, d, v: v * 0.42, a: 0.022, w: [['sawtooth', -7, 0.5], ['sawtooth', 6, 0.5], ['square', 0, 0.12]], lp: [f * 1.2, f * 6.5, f * 3.6, 0.06], q: 1, vib: [5.4, 14, 0.25], scoop: 0.015 }),
  trompa: (s, f, t, d, v) => tone(s, { t, f, d, v: v * 0.6, a: 0.05, w: [['sawtooth', -4, 0.4], ['triangle', 3, 0.6]], lp: [f, f * 3.4, f * 2.2, 0.09], vib: [4.8, 9, 0.35], r: 0.14 }),
  sordina: (s, f, t, d, v) => { const g = s.gain(1.1), b = s.filter('bandpass', 700, 2.2, g); b.frequency.setValueAtTime(600, t); b.frequency.linearRampToValueAtTime(1900, t + Math.min(0.16, d * 0.5)); b.frequency.linearRampToValueAtTime(700, t + d); tone(s.to(b), { t, f, d, v: v * 0.8, a: 0.02, w: [['sawtooth', 0, 0.7], ['square', 4, 0.3]], vib: [5.8, 24, 0.12], scoop: 0.05 }); },
  clarinete: (s, f, t, d, v) => tone(s, { t, f, d, v: v * 0.36, a: 0.024, w: [['square', 0, 0.62], ['sine', 0, 0.5]], lp: [f * 2, f * 5, f * 4, 0.04], vib: [5, 7, 0.3], breath: 0.1 }),
  fagot: (s, f, t, d, v) => { const g = s.filter('peaking', 480, 1.4); (g as BiquadFilterNode).gain.value = 9; tone(s.to(g), { t, f, d, v: v * 0.42, a: 0.016, w: [['sawtooth', 0, 0.5], ['square', 5, 0.35]], lp: [f * 3, Math.max(900, f * 8), Math.max(620, f * 5), 0.03], s: 0.7, dec: 0.09, breath: 0.12 }); },
  flautin: (s, f, t, d, v) => tone(s, { t, f, d, v: v * 0.42, a: 0.02, w: [['sine', 0, 0.85], ['triangle', 0, 0.22], ['sine', 0, 0.12, 1]], vib: [5.8, 16, 0.14], breath: 0.32 }),
  silbido: (s, f, t, d, v) => tone(s, { t, f, d, v: v * 0.5, a: 0.045, w: [['sine', 0, 1]], vib: [5.4, 26, 0.12], scoop: 0.045, breath: 0.22, r: 0.1 }),
  dulzaina: (s, f, t, d, v) => { const g = s.filter('peaking', 1300, 1.2); (g as BiquadFilterNode).gain.value = 10; tone(s.to(g), { t, f, d, v: v * 0.22, a: 0.016, w: [['sawtooth', 0, 0.6], ['sawtooth', 9, 0.4]], lp: [f * 3, f * 7, f * 5, 0.03], vib: [6, 30, 0.16], scoop: 0.03 }); },
  violin: (s, f, t, d, v) => tone(s, { t, f, d, v: v * 0.34, a: 0.05, w: [['sawtooth', -5, 0.5], ['sawtooth', 5, 0.5]], lp: [f * 2, f * 5, f * 4, 0.08], vib: [5.8, 20, 0.14], r: 0.1 }),
  cuerdas: (s, f, t, d, v) => tone(s, { t, f, d, v: v * 0.26, a: 0.07, w: [['sawtooth', -11, 0.35], ['sawtooth', 9, 0.35], ['sawtooth', 2, 0.35]], lp: [f * 2, f * 4.4, f * 3.4, 0.12], r: 0.16 }),
  acordeon: (s, f, t, d, v) => tone(s, { t, f, d, v: v * 0.3, a: 0.028, w: [['square', -9, 0.4], ['square', 9, 0.4], ['sawtooth', 0, 0.25]], lp: [f * 3, f * 6, f * 5, 0.04], s: 0.92, r: 0.06 }),
  pizz: pluck([['triangle', 0, 0.9], ['sawtooth', 3, 0.25]], 7, 0.3),
  guitarra: pluck([['sawtooth', 0, 0.5], ['triangle', 2, 0.7]], 10, 0.75),
  arpa: pluck([['triangle', 0, 1], ['sine', 0, 0.3, 1]], 8, 1.1),
  xilo: (s, f, t, _d, v) => { s.osc({ t, f, d: 0.28, v: v * 0.6, a: 0.001 }); s.osc({ t, f: f * 3.93, d: 0.07, v: v * 0.26, a: 0.001 }); s.noise({ t, d: 0.012, v: v * 0.22, type: 'bandpass', f: 3400, q: 1 }); },
  celesta: (s, f, t, _d, v) => { s.osc({ t, f, d: 1.1, v: v * 0.42, a: 0.002 }); s.osc({ t, f: f * 4, d: 0.5, v: v * 0.12, a: 0.001 }); s.osc({ t, f: f * 2, d: 0.7, v: v * 0.12, a: 0.002 }); },
  campana: (s, f, t, _d, v) => { for (const [m, k, d] of [[0.5, 0.3, 2.4], [1, 0.5, 2], [1.19, 0.25, 1.5], [1.56, 0.18, 1.1], [2, 0.3, 1.2], [2.74, 0.12, 0.7]] as const) s.osc({ t, f: f * m, d, v: v * k * 0.6, a: 0.002 }); },
  coro: (s, f, t, d, v) => { const g = s.gain(1.5), a = s.filter('bandpass', 480, 4, g), b = s.filter('bandpass', 860, 5, g), q = s.ctx.createGain(); q.connect(a); q.connect(b); tone(s.to(q), { t, f, d, v: v * 0.5, a: 0.07, w: [['sawtooth', -12, 0.4], ['sawtooth', 10, 0.4], ['sawtooth', 0, 0.4]], vib: [5, 16, 0.1], r: 0.16 }); },
} satisfies Record<string, Play>;
export type InsId = keyof typeof INS;

type Hit = (s: Synth, t: number, v: number) => void;
export const DRUM = {
  bombo: (s, t, v) => { s.osc({ t, f: 118, to: 44, slide: 0.09, d: 0.34, v }); s.noise({ t, kind: 'marron', d: 0.08, v: v * 0.7, f: 700 }); },
  caja: (s, t, v) => { s.noise({ t, d: 0.13, v: v * 0.62, type: 'highpass', f: 1700 }); s.osc({ t, type: 'triangle', f: 205, to: 165, d: 0.08, v: v * 0.5 }); },
  aro: (s, t, v) => { s.osc({ t, type: 'triangle', f: 860, d: 0.035, v: v * 0.7 }); s.noise({ t, d: 0.02, v: v * 0.4, type: 'bandpass', f: 2600 }); },
  plato: (s, t, v) => { s.noise({ t, d: 1.5, v: v * 0.42, type: 'highpass', f: 4800 }); for (const f of [3120, 4370, 5510]) s.osc({ t, type: 'square', f, d: 0.7, v: v * 0.025 }); },
  chaston: (s, t, v) => { s.noise({ t, d: 0.045, v: v * 0.42, type: 'highpass', f: 7200 }); },
  pandero: (s, t, v) => { s.noise({ t, d: 0.09, v: v * 0.4, type: 'bandpass', f: 7600, q: 1.4 }); s.noise({ t: t + 0.03, d: 0.07, v: v * 0.22, type: 'highpass', f: 6800 }); },
  castan: (s, t, v) => { for (const [q, k] of [[0, 1], [0.024, 0.5]] as const) { s.osc({ t: t + q, type: 'triangle', f: 1380, d: 0.028, v: v * 0.55 * k }); s.noise({ t: t + q, d: 0.014, v: v * 0.5 * k, type: 'bandpass', f: 2500, q: 2 }); } },
  palmas: (s, t, v) => { for (const q of [0, 0.011, 0.023]) s.noise({ t: t + q, d: q > 0.02 ? 0.09 : 0.014, v: v * 0.55, type: 'bandpass', f: 1500, q: 1.1 }); },
  dum: (s, t, v) => { s.osc({ t, f: 128, to: 72, slide: 0.06, d: 0.3, v }); s.noise({ t, d: 0.02, v: v * 0.3, f: 1500 }); },
  tek: (s, t, v) => { s.osc({ t, type: 'triangle', f: 470, to: 390, d: 0.05, v: v * 0.5 }); s.noise({ t, d: 0.04, v: v * 0.42, type: 'bandpass', f: 3200, q: 1.1 }); },
  taiko: (s, t, v) => { s.osc({ t, f: 92, to: 46, slide: 0.14, d: 0.7, v }); s.noise({ t, kind: 'marron', d: 0.16, v: v * 0.8, f: 500 }); },
  cascabel: (s, t, v) => { for (const f of [5200, 6400, 7900]) s.osc({ t, type: 'square', f, d: 0.075, v: v * 0.05 }); s.noise({ t, d: 0.07, v: v * 0.22, type: 'highpass', f: 6500 }); },
  triangulo: (s, t, v) => { for (const [f, k] of [[4100, 0.2], [6230, 0.12], [8010, 0.07]] as const) s.osc({ t, f, d: 1.1, v: v * k }); },
  yunque: (s, t, v) => { for (const [f, k] of [[1480, 0.3], [2310, 0.24], [3890, 0.16]] as const) s.osc({ t, type: 'triangle', f, d: 0.5, v: v * k }); s.noise({ t, d: 0.012, v: v * 0.5, type: 'highpass', f: 3000 }); },
  oink: (s, t, v) => { oink(s, t, { f: 175, d: 0.24, v: v * 0.6 }); },
  gruny: (s, t, v) => { grunt(s, t, { f: 82, d: 0.2, v: v * 0.6 }); },
  chilla: (s, t, v) => { squeal(s, t, { f: 820, d: 0.3, v: v * 0.22 }); },
} satisfies Record<string, Hit>;
export type DrumId = keyof typeof DRUM;
