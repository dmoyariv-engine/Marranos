import type { Synth } from './synth';

/** Formantes de cada vocal: de aquí sale que un gruñido parezca hablar. */
const VOWEL: Record<string, [number, number, number]> = { a: [800, 1320, 2700], e: [480, 1950, 2750], i: [300, 2350, 3050], o: [500, 900, 2600], u: [340, 760, 2500], n: [270, 1100, 2300] };

interface Mouth { node: AudioNode; f: AudioParam[]; g: GainNode }
/** Tracto vocal: tres resonancias en paralelo que se pueden mover. */
function mouth(s: Synth, k: number, v: number): Mouth {
  const g = s.gain(v), inp = s.ctx.createGain(), f: AudioParam[] = [];
  ([[7, 1], [9, 0.62], [9, 0.3]] as const).forEach(([q, a], i) => { const w = s.gain(a, g), b = s.filter('bandpass', VOWEL.o![i]! * k, q, w); inp.connect(b); f.push(b.frequency); });
  const lo = s.filter('lowpass', 420, 0.5, s.gain(0.22, g)); inp.connect(lo);
  return { node: inp, f, g };
}
const shape = (m: Mouth, v: keyof typeof VOWEL | string, t: number, k: number, quick = 0.03): void => { const q = VOWEL[v] ?? VOWEL.a!; m.f.forEach((p, i) => p.setTargetAtTime(q[i]! * k, t, quick)); };

/** Ronquido corto de hocico. */
export function grunt(s: Synth, t: number, o: { f?: number; d?: number; v?: number } = {}): void {
  const { rng } = s, f = o.f ?? 78, d = o.d ?? 0.24, m = mouth(s, 1, (o.v ?? 0.8) * 2.2); let q = t;
  shape(m, 'o', t, 0.95); shape(m, 'u', t + d * 0.6, 0.9, 0.05);
  // Pulsos irregulares: el velo del paladar que tiembla.
  while (q < t + d) { const k = (q - t) / d, l = 1 / (f * (0.52 + 0.1 * Math.sin(k * 9))); s.osc({ t: q, type: 'sawtooth', f: f * 2.6, to: f * 1.5, d: l * 0.9, v: 0.9 * Math.sin(Math.min(1, k * 1.15 + 0.12) * Math.PI) + 0.02, dst: m.node }); s.noise({ t: q, d: l * 0.7, v: 0.35 * (1 - k), type: 'bandpass', f: 900, q: 0.8, dst: m.node }); q += l * rng.range(0.9, 1.12); }
}

/** «Oink»: de la o a la i, con remate de nariz. */
export function oink(s: Synth, t: number, o: { f?: number; d?: number; v?: number } = {}): void {
  const f = o.f ?? 190, d = o.d ?? 0.32, m = mouth(s, 1.12, (o.v ?? 0.8) * 2);
  shape(m, 'o', t, 1.1); shape(m, 'i', t + d * 0.38, 1.1, 0.045); shape(m, 'n', t + d * 0.78, 1.1, 0.02);
  s.osc({ t, type: 'sawtooth', f: f * 0.82, to: f * 1.5, slide: d * 0.55, d, v: 0.8, a: 0.018, hold: true, vib: [31, f * 0.11], dst: m.node }); s.noise({ t, d: d * 0.9, v: 0.3, type: 'bandpass', f: 1300, q: 0.7, a: 0.02, dst: m.node });
  s.noise({ t: t + d * 0.92, d: 0.05, v: 0.4, type: 'bandpass', f: 1700, q: 1 });
}

/** Chillido: dos sierras muy agudas que tiemblan y caen. */
export function squeal(s: Synth, t: number, o: { f?: number; d?: number; v?: number; to?: number } = {}): void {
  const { rng } = s, f = o.f ?? 950, d = o.d ?? 0.5, g = s.gain((o.v ?? 0.8) * 1.3), a = s.filter('bandpass', 1500, 1.1, g), b = s.filter('bandpass', 3100, 1.6, s.gain(0.6, g)), src = s.ctx.createGain(); src.connect(a); src.connect(b);
  for (const [det, v] of [[0, 0.7], [22, 0.45]] as const) s.osc({ t, type: 'sawtooth', f: f * 0.8, to: f * 1.25, slide: d * 0.22, d: d * 0.24, v, det, hold: true, a: 0.012, vib: [rng.range(38, 60), f * 0.07], dst: src });
  for (const [det, v] of [[0, 0.7], [22, 0.45]] as const) s.osc({ t: t + d * 0.22, type: 'sawtooth', f: f * 1.25, to: o.to ?? f * 0.72, d: d * 0.78, v, det, a: 0.004, vib: [rng.range(26, 48), f * 0.09], dst: src });
  s.noise({ t, d: d * 0.9, v: 0.25, type: 'bandpass', f: 2600, q: 0.8, a: 0.02, dst: src });
}
