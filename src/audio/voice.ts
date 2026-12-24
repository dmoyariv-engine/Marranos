import type { NationId } from '../data/nations';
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

/** Música del habla de cada país: tono, prisa, vaivén y cómo acaba la frase. */
interface Lilt { f: number; rate: number; swing: number; end: number; nasal?: number; beat: number }
const LILT: Record<NationId, Lilt> = {
  espana: { f: 168, rate: 1.16, swing: 0.13, end: -0.12, beat: 3 }, britania: { f: 176, rate: 1, swing: 0.24, end: -0.3, beat: 2 }, francia: { f: 172, rate: 1.05, swing: 0.1, end: 0.26, beat: 4, nasal: 0.35 }, alemania: { f: 140, rate: 0.98, swing: 0.12, end: -0.2, beat: 2 },
  usa: { f: 146, rate: 0.86, swing: 0.2, end: -0.08, beat: 3 }, rusia: { f: 118, rate: 0.84, swing: 0.16, end: -0.22, beat: 3 }, italia: { f: 182, rate: 1.08, swing: 0.34, end: 0.1, beat: 2 }, mexico: { f: 178, rate: 0.98, swing: 0.3, end: 0.18, beat: 3 }, lobos: { f: 98, rate: 0.86, swing: 0.1, end: -0.25, beat: 4 },
};

export interface Syllable { on: string; v: string; gap: number; end: '' | '?' | '!' | '…' }
/** Parte una frase en sílabas a ojo: consonantes de entrada, vocal y pausa. */
export function syllables(text: string): Syllable[] {
  const out: Syllable[] = [], clean = text.toLowerCase().normalize('NFD').replace(/[\u0300\u0301\u0308]/g, '').replace(/qu(?=[ei])/g, 'k').replace(/gu(?=[ei])/g, 'g').replace(/h/g, '');
  for (const m of clean.matchAll(/([^aeiouy\s.,;:!?¡¿…«»"—-]*)([aeiou]+|y(?![a-z]))?([\s.,;:!?…»—-]*)/g)) {
    if (!m[0]) continue;
    const p = m[3] ?? '', end = p.includes('…') || p.includes('...') ? '…' : p.includes('?') ? '?' : p.includes('!') ? '!' : '', gap = /[.;:!?…]/.test(p) ? 0.2 : /[,—-]/.test(p) ? 0.12 : p ? 0.02 : 0;
    if (!m[2]) { const l = out[out.length - 1]; if (l) { l.gap = Math.max(l.gap, gap); if (end) l.end = end; } continue; }
    out.push({ on: m[1] ?? '', v: m[2] === 'y' ? 'i' : m[2]!, gap, end });
  }
  return out;
}

/** Habla de marrano: vocales y consonantes de verdad sobre un gruñido. Devuelve lo que dura. */
export function babble(s: Synth, text: string, nation: NationId, seed: number, dry = false): number {
  const { rng, ctx } = s, L = LILT[nation], syl = syllables(text).slice(0, 44), base = L.f * (0.86 + ((seed * 0.618) % 1) * 0.36), k = 1.02 + ((seed * 0.37) % 1) * 0.2, U = 0.118 / L.rate;
  let t = 0.02; const plan = syl.map((q, i) => { const long = q.end === '…' ? 1.9 : q.gap > 0.05 ? 1.45 : i % L.beat === 0 ? 1.15 : 0.92, d = U * long * (q.v.length > 1 ? 1.25 : 1), at = t; t += d + q.gap / L.rate + (/[ptkbdgcq]/.test(q.on) ? 0.018 : 0); return { ...q, t: at, d }; });
  const total = t + 0.12; if (dry || !plan.length) return total;
  const m = mouth(s, k, 1.9), src = ctx.createOscillator(), amp = ctx.createGain(), vib = ctx.createOscillator(), vg = ctx.createGain();
  src.type = 'sawtooth'; vib.frequency.value = 27; vg.gain.value = base * 0.035; vib.connect(vg); vg.connect(src.frequency); src.connect(amp); amp.connect(m.node); amp.gain.value = 0.0001; src.frequency.value = base;
  plan.forEach((q, i) => {
    const left = plan.length - i, tail = left <= 3 ? (4 - left) / 3 : 0, up = q.end === '?' ? 0.42 : q.end === '!' ? 0.2 : L.end, beat = i % L.beat === 0 ? 1 : i % 2 ? -0.35 : 0.1, f = base * (1 + L.swing * beat + tail * up + rng.range(-0.035, 0.035)), on = q.on[0] ?? '';
    src.frequency.setTargetAtTime(f, q.t, 0.022); if (q.end === '…') src.frequency.setTargetAtTime(base * 0.72, q.t + q.d * 0.4, 0.09);
    const v = q.v; shape(m, v[0]!, q.t, k, 0.016); if (v.length > 1) shape(m, v[1]!, q.t + q.d * 0.5, k, 0.03);
    if (L.nasal && left <= 2) shape(m, 'n', q.t + q.d * 0.7, k * 1.05, 0.04);
    let open = q.t;
    if (/[ptkcq]/.test(on)) { s.noise({ t: q.t, d: 0.022, v: 0.5, type: 'bandpass', f: on === 'p' ? 900 : on === 't' ? 3200 : 1900, q: 1.2 }); open += 0.024; }
    else if (/[szxfj]/.test(on) || (on === 'c' && /[ei]/.test(v[0]!))) { s.noise({ t: q.t, d: 0.07, v: 0.3, type: 'bandpass', f: on === 'j' ? 1700 : on === 'f' ? 3600 : 5200, q: 1, a: 0.014 }); open += 0.045; }
    else if (/[mnñ]/.test(on)) { m.f.forEach((p, j) => p.setTargetAtTime(VOWEL.n![j]! * k, q.t, 0.004)); shape(m, v[0]!, q.t + 0.04, k, 0.012); }
    else if (/[bdg]/.test(on)) open += 0.012; else if (on === 'r') { for (let j = 0; j < 2; j++) amp.gain.setTargetAtTime(0.12, q.t + j * 0.026, 0.003); open += 0.03; }
    amp.gain.setTargetAtTime(q.end === '!' ? 0.95 : 0.75, open, 0.009); amp.gain.setTargetAtTime(0.0001, q.t + q.d - 0.008, 0.013);
    if (i % 5 === 3 && rng.chance(0.3)) s.noise({ t: q.t + q.d * 0.8, d: 0.05, v: 0.22, type: 'bandpass', f: 700, q: 1.4 });
  });
  const br = s.noise({ t: 0, d: total, v: 0.12, type: 'highpass', f: 1500, hold: true, a: 0.01, dst: amp }); void br;
  src.start(0); vib.start(0); src.stop(total); vib.stop(total);
  return total;
}
