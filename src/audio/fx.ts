import type { Synth } from './synth';
import { grunt, oink, squeal } from './voice';

export interface FxDef {
  /** Duración en segundos, variaciones y pico. */
  d: number; n?: number; peak?: number;
  /** Se repite sin fin: se cose al terminar. */
  loop?: boolean;
  make: (s: Synth, i: number) => void;
}
const TAU = Math.PI * 2;

/** Explosión por capas: chasquido, golpe grave, aire, escombro y cola. */
function boom(s: Synth, k: number): void {
  const { rng } = s, dr = s.drive(2.4 + k, s.gain(0.8)), L = 0.55 + k * 0.45;
  s.noise({ d: 0.03, v: 0.9, type: 'highpass', f: 1800 }); s.osc({ f: rng.range(130, 165) / (0.7 + k * 0.25), to: 30, slide: 0.35 + k * 0.12, d: L * 1.3, v: 1, dst: dr }); s.osc({ type: 'triangle', f: 74, to: 26, d: L * 1.6, v: 0.55, dst: dr });
  s.noise({ kind: 'rosa', f: 3400 - k * 500, to: 160, d: L * 1.35, v: 1.3, dst: dr, a: 0.004 }); s.noise({ kind: 'marron', f: 420, to: 70, d: L * 2.8, v: 0.9, a: 0.03 });
  s.grains({ t: 0.12, d: L * 2.2, n: 14 + k * 12, v: 0.2, f: [500, 3800], len: [0.008, 0.045] });
}
/** Disparo: chasquido, cuerpo y eco del campo. */
function shot(s: Synth, o: { low: number; body: number; len: number; tail: number; crack?: number }): void {
  const { rng } = s, e = s.echo(rng.range(0.16, 0.24), 0.42, 1500, o.tail), m = s.drive(3, s.gain(0.75, e));
  s.noise({ d: 0.014, v: o.crack ?? 1, type: 'highpass', f: 2600, dst: e }); s.noise({ d: o.len, v: 1, type: 'bandpass', f: o.body * rng.range(0.92, 1.1), to: o.body * 0.4, q: 0.6, dst: m }); s.osc({ f: o.low * rng.range(0.94, 1.08), to: 45, d: o.len * 1.1, v: 0.9, dst: m });
}
const step = (f: number, type: BiquadFilterType, v = 0.6, extra?: (s: Synth) => void): FxDef => ({ d: 0.2, n: 4, peak: 0.5, make: (s) => { s.noise({ d: 0.075, v, type, f: f * s.rng.range(0.85, 1.2), q: 0.9, a: 0.006 }); s.osc({ f: 95 * s.rng.range(0.9, 1.15), to: 55, d: 0.06, v: 0.35 }); extra?.(s); } });
const splash = (s: Synth, k: number): void => { s.noise({ d: 0.5 + k * 0.5, v: 0.7, type: 'bandpass', f: 900, to: 2600, q: 0.5, a: 0.02 + k * 0.03 }); s.noise({ kind: 'rosa', d: 0.8 + k * 0.7, v: 0.55, f: 3000, to: 500, a: 0.05 }); for (let i = 0; i < 6 + k * 8; i++) { const t = s.rng.range(0.1, 0.55 + k * 0.6), f = s.rng.range(500, 1500); s.osc({ t, f, to: f * s.rng.range(1.5, 2.3), d: s.rng.range(0.03, 0.08), v: 0.13 }); } };
/** Ruido continuo para bucles, con vaivén suave de volumen que cierra el ciclo. */
const bed = (s: Synth, d: number, f: number, type: BiquadFilterType, v: number, q = 0.7, kind: 'blanco' | 'rosa' | 'marron' = 'rosa', cycles = 2, depth = 0.35): void => {
  const g = s.gain(v), flt = s.filter(type, f, q, g), n = 48, c = new Float32Array(n + 1), c2 = new Float32Array(n + 1);
  for (let i = 0; i <= n; i++) { const w = Math.sin((i / n) * TAU * cycles) * 0.6 + Math.sin((i / n) * TAU * (cycles + 1) + 1) * 0.4; c[i] = v * (1 + w * depth); c2[i] = f * (1 + w * depth * 0.7); }
  g.gain.setValueCurveAtTime(c, 0, d); flt.frequency.setValueCurveAtTime(c2, 0, d); s.noise({ kind, d: d + 0.1, v: 1, hold: true, a: 0.001, dst: flt });
};

export const FX = {
  // ── Explosiones ────────────────────────────────────────────────────────────
  pum1: { d: 1.8, n: 3, peak: 0.9, make: (s) => boom(s, 0.3) },
  pum2: { d: 2.6, n: 3, peak: 0.95, make: (s) => boom(s, 1) },
  pum3: { d: 3.8, n: 2, peak: 0.98, make: (s) => boom(s, 2.2) },
  pum_agua: { d: 2.4, n: 2, peak: 0.9, make: (s) => { s.osc({ f: 110, to: 32, d: 0.8, v: 1 }); s.noise({ kind: 'marron', f: 400, to: 90, d: 1.1, v: 1 }); splash(s.to(s.gain(1.1)), 1.4); } },
  pum_gas: { d: 2.2, n: 2, peak: 0.6, make: (s) => { s.osc({ type: 'triangle', f: 320, to: 110, d: 0.12, v: 0.5 }); s.noise({ d: 2, v: 0.6, type: 'highpass', f: 2200, a: 0.03 }); s.noise({ kind: 'rosa', d: 1.6, v: 0.5, type: 'bandpass', f: 700, to: 300, a: 0.05 }); } },
  pum_fuego: { d: 2.2, n: 2, peak: 0.85, make: (s) => { s.noise({ kind: 'rosa', d: 1.5, v: 1, f: 300, to: 2400, a: 0.12 }); s.osc({ f: 120, to: 40, d: 0.6, v: 0.8 }); s.noise({ kind: 'marron', d: 2, v: 0.9, f: 500, to: 120, a: 0.05 }); s.grains({ t: 0.2, d: 1.8, n: 40, v: 0.3, f: [1500, 5000], len: [0.004, 0.02], fade: 1 }); } },
  revienta: { d: 1.6, n: 2, peak: 0.95, make: (s) => { s.noise({ d: 0.02, v: 1, type: 'highpass', f: 900 }); boom(s.to(s.gain(0.7)), 0.4); for (let i = 0; i < 9; i++) { const t = s.rng.range(0.05, 0.7), f = s.rng.range(180, 420); s.osc({ t, f, to: f * 0.5, d: 0.09, v: 0.3, type: 'triangle' }); s.noise({ t, d: 0.05, v: 0.3, type: 'bandpass', f: 700, q: 2 }); } } },
  infla: { d: 1.3, n: 2, peak: 0.6, make: (s) => { const f = s.filter('bandpass', 900, 1.2); s.osc({ type: 'sawtooth', f: 160, to: 620, d: 1.2, v: 0.5, hold: true, vib: [17, 26], dst: f }); s.noise({ d: 1.2, v: 0.35, type: 'bandpass', f: 1200, to: 4200, q: 2, hold: true }); for (let i = 0; i < 6; i++) s.osc({ t: 0.15 + i * 0.17, f: 900 + i * 180, to: 1500 + i * 200, d: 0.09, v: 0.16, type: 'triangle' }); } },
  lapida: { d: 0.6, peak: 0.7, make: (s) => { s.osc({ f: 120, to: 48, d: 0.35, v: 1 }); s.noise({ kind: 'marron', d: 0.4, v: 0.9, f: 700, to: 120 }); s.osc({ t: 0.02, type: 'triangle', f: 1900, d: 0.35, v: 0.1 }); } },
  trueno: { d: 5.5, n: 3, peak: 0.9, make: (s) => { const { rng } = s; s.noise({ t: 0.02, d: 0.35, v: 0.8, type: 'highpass', f: 700, to: 200 }); for (let i = 0; i < 9; i++) s.noise({ kind: 'marron', t: rng.range(0, 2.4), d: rng.range(0.7, 2.6), v: rng.range(0.4, 1), f: rng.range(120, 460), to: 50, a: rng.range(0.01, 0.2) }); } },
  // ── Armas ──────────────────────────────────────────────────────────────────
  fusil: { d: 1.4, n: 3, peak: 0.85, make: (s) => shot(s, { low: 170, body: 1300, len: 0.13, tail: 0.3 }) },
  rafaga: { d: 0.7, n: 4, peak: 0.75, make: (s) => shot(s, { low: 150, body: 1500, len: 0.075, tail: 0.16, crack: 0.8 }) },
  pistola: { d: 0.9, n: 2, peak: 0.75, make: (s) => shot(s, { low: 200, body: 1700, len: 0.09, tail: 0.2 }) },
  escopeta: { d: 1.8, n: 2, peak: 0.95, make: (s) => { shot(s, { low: 120, body: 850, len: 0.24, tail: 0.32 }); for (const t of [0.55, 0.72]) { s.noise({ t, d: 0.05, v: 0.35, type: 'bandpass', f: t < 0.6 ? 2400 : 1800, q: 3 }); s.osc({ t, type: 'square', f: 320, to: 180, d: 0.03, v: 0.08 }); } } },
  largo: { d: 2.8, n: 2, peak: 0.92, make: (s) => { const e = s.echo(0.33, 0.55, 1100, 0.5); s.noise({ d: 0.012, v: 1, type: 'highpass', f: 3000, dst: e }); s.noise({ d: 0.22, v: 1, type: 'bandpass', f: 1000, to: 260, q: 0.5, dst: s.drive(3, e) }); s.osc({ f: 150, to: 38, d: 0.3, v: 1, dst: e }); s.noise({ kind: 'marron', d: 2.2, v: 0.35, f: 500, to: 80, a: 0.05 }); } },
  cohete: { d: 1.5, n: 2, peak: 0.85, make: (s) => { s.osc({ f: 190, to: 50, d: 0.25, v: 0.8 }); s.noise({ kind: 'rosa', d: 1.3, v: 1.1, type: 'bandpass', f: 420, to: 2600, q: 0.6, a: 0.02 }); s.noise({ d: 0.9, v: 0.35, type: 'highpass', f: 2800, a: 0.04 }); } },
  mortero: { d: 0.9, n: 2, peak: 0.85, make: (s) => { s.osc({ f: 240, to: 62, slide: 0.09, d: 0.4, v: 1 }); s.noise({ d: 0.2, v: 0.8, type: 'bandpass', f: 320, q: 5 }); s.noise({ kind: 'rosa', d: 0.6, v: 0.35, type: 'bandpass', f: 900, to: 300, a: 0.02 }); s.osc({ type: 'triangle', f: 820, d: 0.25, v: 0.07 }); } },
  canon: { d: 2.4, n: 2, peak: 0.96, make: (s) => { boom(s.to(s.gain(0.8)), 0.8); s.osc({ f: 210, to: 45, slide: 0.12, d: 0.5, v: 0.9 }); } },
  soplo: { d: 0.4, n: 2, peak: 0.6, make: (s) => { s.noise({ d: 0.16, v: 0.8, type: 'bandpass', f: 2600, to: 900, q: 1.2 }); s.osc({ f: 500, to: 180, d: 0.08, v: 0.35 }); } },
  lanza: { d: 0.4, n: 3, peak: 0.45, make: (s) => { s.noise({ d: 0.26, v: 0.7, type: 'bandpass', f: 500, to: 1900, q: 1.6, a: 0.1 }); } },
  tajo: { d: 0.55, n: 3, peak: 0.55, make: (s) => { s.noise({ d: 0.2, v: 0.7, type: 'bandpass', f: 1400, to: 5200, q: 2, a: 0.07 }); s.osc({ t: 0.05, type: 'triangle', f: 3300 * s.rng.range(0.95, 1.05), d: 0.4, v: 0.07 }); s.osc({ t: 0.05, f: 4900, d: 0.35, v: 0.04 }); } },
  punetazo: { d: 0.4, n: 3, peak: 0.85, make: (s) => { s.osc({ f: 180 * s.rng.range(0.9, 1.1), to: 55, d: 0.16, v: 1 }); s.noise({ d: 0.05, v: 0.8, type: 'bandpass', f: 1500, q: 0.8 }); s.noise({ kind: 'marron', d: 0.18, v: 0.8, f: 600, to: 150 }); } },
  chispazo: { d: 0.7, n: 2, peak: 0.7, make: (s) => { for (let i = 0; i < 16; i++) { const t = s.rng.range(0, 0.5); s.osc({ t, type: 'sawtooth', f: s.rng.range(90, 130), d: 0.03, v: 0.4 }); s.noise({ t, d: 0.015, v: 0.6, type: 'highpass', f: 3000 }); } } },
  pala: { d: 0.55, n: 3, peak: 0.6, make: (s) => { s.noise({ d: 0.2, v: 0.8, type: 'bandpass', f: 2200, to: 700, q: 1.3, a: 0.02 }); s.grains({ t: 0.18, d: 0.3, n: 14, v: 0.3, f: [400, 1600], len: [0.01, 0.04] }); s.osc({ f: 130, to: 70, d: 0.1, v: 0.5 }); } },
  coloca: { d: 0.4, n: 2, peak: 0.6, make: (s) => { s.osc({ f: 150, to: 60, d: 0.14, v: 0.9 }); s.noise({ d: 0.06, v: 0.5, f: 1100 }); s.osc({ t: 0.09, type: 'square', f: 900, d: 0.025, v: 0.07 }); } },
  cuesco: { d: 1.1, n: 2, peak: 0.7, make: (s) => { const f = s.filter('bandpass', 480, 1.4), g = s.gain(0.9, f); let t = 0; while (t < 0.85) { const q = 62 + 40 * Math.sin(t * 7) + s.rng.range(-9, 9); s.osc({ t, type: 'sawtooth', f: q, d: 0.05, v: 0.8 * (1 - t * 0.6), hold: true, dst: g }); t += 0.028 + s.rng.next() * 0.014; } } },
  sirena: { d: 1.8, peak: 0.5, make: (s) => { const f = s.filter('lowpass', 1900, 1); s.osc({ type: 'sawtooth', f: 260, to: 720, slide: 0.9, d: 1.7, v: 0.4, a: 0.1, dst: f }); s.osc({ type: 'sawtooth', f: 263, to: 727, slide: 0.9, d: 1.7, v: 0.3, a: 0.1, dst: f }); } },
  // ── Impactos y rebotes ─────────────────────────────────────────────────────
  da_tierra: { d: 0.3, n: 3, peak: 0.5, make: (s) => { s.noise({ kind: 'rosa', d: 0.12, v: 1, f: 1400, to: 300 }); s.grains({ t: 0.03, d: 0.18, n: 6, v: 0.3, f: [600, 2400] }); } },
  da_piedra: { d: 0.7, n: 4, peak: 0.5, make: (s) => { const f = s.rng.range(2400, 4200); s.noise({ d: 0.02, v: 1, type: 'highpass', f: 2200 }); s.osc({ t: 0.01, f, to: f * s.rng.range(0.3, 0.55), d: s.rng.range(0.3, 0.6), v: 0.35, vib: [38, 60] }); } },
  da_madera: { d: 0.25, n: 3, peak: 0.55, make: (s) => { s.osc({ type: 'triangle', f: 420 * s.rng.range(0.85, 1.15), to: 260, d: 0.09, v: 0.9 }); s.noise({ d: 0.04, v: 0.7, type: 'bandpass', f: 1800, q: 1.4 }); } },
  da_carne: { d: 0.3, n: 3, peak: 0.6, make: (s) => { s.osc({ f: 210, to: 80, d: 0.1, v: 0.9 }); s.noise({ d: 0.07, v: 0.8, type: 'bandpass', f: 900, q: 0.8 }); } },
  gota: { d: 0.5, n: 3, peak: 0.5, make: (s) => splash(s, 0) },
  chapuzon: { d: 1.9, n: 2, peak: 0.8, make: (s) => { splash(s, 1); s.osc({ f: 120, to: 45, d: 0.3, v: 0.6 }); } },
  bota_metal: { d: 0.35, n: 3, peak: 0.5, make: (s) => { const f = s.rng.range(900, 1300); s.osc({ type: 'triangle', f, d: 0.16, v: 0.5 }); s.osc({ f: f * 2.76, d: 0.1, v: 0.25 }); s.noise({ d: 0.025, v: 0.5, type: 'bandpass', f: 2500 }); s.osc({ f: 160, to: 80, d: 0.06, v: 0.5 }); } },
  bota_blando: { d: 0.3, n: 3, peak: 0.5, make: (s) => { s.osc({ f: 260 * s.rng.range(0.9, 1.1), to: 110, d: 0.13, v: 0.9 }); s.noise({ d: 0.06, v: 0.4, f: 900 }); } },
  // ── Gargantas ──────────────────────────────────────────────────────────────
  oink: { d: 0.6, n: 5, peak: 0.6, make: (s, i) => { oink(s, 0.01, { f: s.rng.range(165, 225), d: s.rng.range(0.24, 0.36) }); if (i === 4) oink(s, 0.27, { f: 210, d: 0.24, v: 0.7 }); } },
  gruny: { d: 0.6, n: 4, peak: 0.55, make: (s, i) => { grunt(s, 0.01, { f: s.rng.range(68, 92), d: s.rng.range(0.16, 0.3) }); if (i % 2) grunt(s, 0.27, { f: 74, d: 0.18, v: 0.6 }); } },
  esfuerzo: { d: 0.4, n: 3, peak: 0.45, make: (s) => { grunt(s, 0.01, { f: s.rng.range(100, 130), d: 0.13 }); } },
  chilla: { d: 0.8, n: 5, peak: 0.6, make: (s) => { squeal(s, 0.01, { f: s.rng.range(780, 1180), d: s.rng.range(0.32, 0.6) }); } },
  alarido: { d: 1.7, n: 3, peak: 0.65, make: (s) => { squeal(s, 0.01, { f: s.rng.range(1050, 1300), d: 1.5, to: 340 }); } },
  jaleo: { d: 1.6, n: 2, peak: 0.6, make: (s) => { for (let i = 0; i < 6; i++) { const t = s.rng.range(0, 1); if (i % 3 === 2) squeal(s, t, { f: s.rng.range(900, 1300), d: 0.3, v: 0.35 }); else oink(s, t, { f: s.rng.range(150, 260), d: 0.26, v: 0.7 }); } } },
  // ── Marranos en movimiento ─────────────────────────────────────────────────
  paso_hierba: step(2600, 'bandpass', 0.55), paso_tierra: step(900, 'bandpass'), paso_arena: step(3600, 'bandpass', 0.6), paso_nieve: step(1500, 'bandpass', 0.7, (s) => s.grains({ d: 0.1, n: 8, v: 0.4, f: [1500, 4200], len: [0.004, 0.012], fade: 1 })),
  paso_piedra: step(2100, 'bandpass', 0.35, (s) => s.osc({ type: 'triangle', f: 760 * s.rng.range(0.9, 1.1), d: 0.03, v: 0.3 })), paso_madera: step(700, 'bandpass', 0.5, (s) => s.osc({ type: 'triangle', f: 230 * s.rng.range(0.9, 1.15), to: 170, d: 0.08, v: 0.6 })),
  paso_barro: step(500, 'bandpass', 0.7, (s) => s.osc({ t: 0.05, f: 300, to: 620, d: 0.07, v: 0.25 })), paso_agua: step(1300, 'bandpass', 0.5, (s) => s.osc({ t: 0.03, f: 600 * s.rng.range(0.8, 1.3), to: 1200, d: 0.06, v: 0.2 })),
  salta: { d: 0.3, n: 2, peak: 0.35, make: (s) => { s.noise({ d: 0.2, v: 0.6, type: 'bandpass', f: 600, to: 1500, q: 1.2, a: 0.05 }); } },
  aterriza: { d: 0.4, n: 3, peak: 0.6, make: (s) => { s.osc({ f: 130, to: 48, d: 0.2, v: 1 }); s.noise({ kind: 'rosa', d: 0.16, v: 0.7, f: 1200, to: 250 }); } },
  // ── Cosas que se rompen ────────────────────────────────────────────────────
  cruje: { d: 0.6, n: 3, peak: 0.55, make: (s) => { for (let i = 0; i < 5; i++) { const t = s.rng.range(0, 0.25); s.noise({ t, d: 0.03, v: 0.8, type: 'bandpass', f: s.rng.range(700, 2600), q: 2 }); s.osc({ t, type: 'triangle', f: s.rng.range(160, 420), to: 110, d: 0.09, v: 0.5 }); } } },
  derrumbe: { d: 3, n: 2, peak: 0.9, make: (s) => { s.noise({ kind: 'marron', d: 2.6, v: 1.2, f: 700, to: 110, a: 0.03 }); s.grains({ d: 2, n: 70, v: 0.55, f: [250, 2400], len: [0.015, 0.09], fade: 1.3 }); for (let i = 0; i < 12; i++) { const t = s.rng.next() ** 1.4 * 1.7; s.osc({ t, type: 'triangle', f: s.rng.range(80, 240), to: 50, d: 0.18, v: 0.55 }); } } },
  hielo: { d: 1, n: 2, peak: 0.6, make: (s) => { for (let i = 0; i < 9; i++) { const t = s.rng.range(0, 0.6), f = s.rng.range(1200, 3600); s.osc({ t, f, to: f * 0.5, d: 0.12, v: 0.25 }); s.noise({ t, d: 0.02, v: 0.6, type: 'highpass', f: 2500 }); } } },
  // ── Avisos y objetos ───────────────────────────────────────────────────────
  pita: { d: 0.14, peak: 0.45, make: (s) => { s.osc({ type: 'square', f: 1750, d: 0.09, v: 0.4, hold: true, dst: s.filter('lowpass', 4200) }); } },
  clic: { d: 0.12, peak: 0.5, make: (s) => { s.noise({ d: 0.01, v: 1, type: 'bandpass', f: 3200, q: 2 }); s.osc({ t: 0.03, type: 'square', f: 1200, d: 0.015, v: 0.25 }); } },
  tela: { d: 0.9, n: 2, peak: 0.55, make: (s) => { s.noise({ kind: 'rosa', d: 0.18, v: 1, f: 900, to: 2600, a: 0.03 }); for (let i = 0; i < 7; i++) s.noise({ kind: 'rosa', t: 0.15 + i * 0.09, d: 0.09, v: 0.5 * (1 - i * 0.1), type: 'bandpass', f: 700, q: 0.8, a: 0.02 }); } },
  caja_suelo: { d: 0.5, n: 2, peak: 0.7, make: (s) => { s.osc({ type: 'triangle', f: 170, to: 70, d: 0.18, v: 1 }); s.noise({ kind: 'marron', d: 0.22, v: 0.9, f: 900, to: 200 }); s.osc({ t: 0.12, type: 'triangle', f: 210, to: 120, d: 0.1, v: 0.45 }); } },
  caja_abre: { d: 1.3, peak: 0.6, make: (s) => { s.noise({ d: 0.05, v: 0.6, type: 'bandpass', f: 1500 }); [659, 831, 988, 1319].forEach((f, i) => { s.osc({ t: 0.04 + i * 0.075, type: 'triangle', f, d: 0.5, v: 0.4 }); s.osc({ t: 0.04 + i * 0.075, f: f * 3, d: 0.2, v: 0.08 }); }); } },
  moneda: { d: 0.9, peak: 0.5, make: (s) => { s.osc({ type: 'square', f: 988, d: 0.07, v: 0.25, hold: true, dst: s.filter('lowpass', 5000) }); s.osc({ t: 0.07, type: 'square', f: 1319, d: 0.6, v: 0.25, dst: s.filter('lowpass', 5000) }); } },
  cura: { d: 1.4, peak: 0.5, make: (s) => { [523, 659, 784, 1047, 1319].forEach((f, i) => { s.osc({ t: i * 0.09, f, d: 0.7, v: 0.35, a: 0.02 }); s.osc({ t: i * 0.09, f: f * 2.01, d: 0.5, v: 0.1, a: 0.02 }); }); s.noise({ d: 1.1, v: 0.08, type: 'highpass', f: 6000, a: 0.3 }); } },
  veneno: { d: 0.9, n: 2, peak: 0.45, make: (s) => { for (let i = 0; i < 8; i++) { const f = s.rng.range(170, 420); s.osc({ t: i * 0.09, f, to: f * 1.7, d: 0.1, v: 0.5 }); } } },
  ronquido: { d: 1.9, n: 2, peak: 0.4, make: (s) => { const f = s.filter('bandpass', 380, 1.6); for (let i = 0; i < 24; i++) s.osc({ t: 0.03 + i * 0.034, type: 'sawtooth', f: 52, d: 0.034, v: 0.7 * Math.sin((i / 24) * Math.PI), hold: true, dst: f }); s.noise({ t: 1, d: 0.8, v: 0.25, type: 'bandpass', f: 1500, to: 700, q: 2, a: 0.25 }); } },
  objetivo: { d: 1.8, peak: 0.6, make: (s) => { [392, 523, 659, 784].forEach((f, i) => { for (const [m, v] of [[1, 0.4], [2, 0.12]] as const) s.osc({ t: [0, 0.12, 0.24, 0.36][i]!, type: 'triangle', f: f * m, d: i === 3 ? 1.2 : 0.3, v }); }); } },
  perdido: { d: 1.8, peak: 0.36, make: (s) => { const f = s.filter('lowpass', 900, 2); [311, 294, 277, 233].forEach((q, i) => s.osc({ t: i * 0.26, type: 'sawtooth', f: q, to: i === 3 ? 205 : q * 0.985, d: i === 3 ? 0.9 : 0.25, v: 0.5, hold: true, a: 0.02, vib: [5.5, 5], dst: f })); } },
  punto: { d: 0.7, peak: 0.45, make: (s) => { s.osc({ type: 'triangle', f: 784, d: 0.18, v: 0.5 }); s.osc({ t: 0.1, type: 'triangle', f: 1175, d: 0.5, v: 0.5 }); } },
  // ── Interfaz ───────────────────────────────────────────────────────────────
  ui_pulsa: { d: 0.14, peak: 0.4, make: (s) => { s.osc({ type: 'triangle', f: 620, to: 380, d: 0.05, v: 0.7 }); s.noise({ d: 0.02, v: 0.5, type: 'bandpass', f: 2800, q: 1.5 }); } },
  ui_pasa: { d: 0.08, peak: 0.25, make: (s) => { s.osc({ type: 'triangle', f: 940, to: 760, d: 0.03, v: 0.6 }); s.noise({ d: 0.01, v: 0.3, type: 'highpass', f: 3500 }); } },
  ui_abre: { d: 0.3, peak: 0.35, make: (s) => { s.noise({ kind: 'rosa', d: 0.2, v: 0.8, type: 'bandpass', f: 900, to: 3200, q: 0.9, a: 0.05 }); s.osc({ t: 0.06, type: 'triangle', f: 440, to: 660, d: 0.12, v: 0.25 }); } },
  ui_cierra: { d: 0.3, peak: 0.35, make: (s) => { s.noise({ kind: 'rosa', d: 0.18, v: 0.8, type: 'bandpass', f: 3000, to: 800, q: 0.9, a: 0.03 }); s.osc({ t: 0.04, type: 'triangle', f: 560, to: 330, d: 0.12, v: 0.25 }); } },
  ui_error: { d: 0.4, peak: 0.4, make: (s) => { const f = s.filter('lowpass', 1100, 3); for (const t of [0, 0.13]) s.osc({ t, type: 'sawtooth', f: 155, to: 140, d: 0.11, v: 0.6, hold: true, dst: f }); } },
  ui_premio: { d: 1.5, peak: 0.5, make: (s) => { [784, 988, 1175, 1568].forEach((f, i) => { s.osc({ t: i * 0.08, type: 'triangle', f, d: 0.9, v: 0.35 }); s.osc({ t: i * 0.08, f: f * 2.76, d: 0.3, v: 0.08 }); }); } },
  ui_sello: { d: 0.5, peak: 0.75, make: (s) => { s.osc({ f: 140, to: 50, d: 0.18, v: 1 }); s.noise({ kind: 'marron', d: 0.2, v: 1, f: 1400, to: 200 }); s.noise({ d: 0.015, v: 0.6, type: 'bandpass', f: 1800 }); } },
  tic: { d: 0.1, peak: 0.4, make: (s) => { s.osc({ type: 'triangle', f: 1500, d: 0.03, v: 0.6 }); s.noise({ d: 0.008, v: 0.5, type: 'highpass', f: 3000 }); } },
  tac: { d: 0.1, peak: 0.4, make: (s) => { s.osc({ type: 'triangle', f: 1050, d: 0.03, v: 0.6 }); s.noise({ d: 0.008, v: 0.5, type: 'highpass', f: 2200 }); } },
  tecla: { d: 0.12, n: 5, peak: 0.35, make: (s) => { s.noise({ d: 0.012, v: 1, type: 'bandpass', f: s.rng.range(2200, 3800), q: 1.6 }); s.osc({ type: 'triangle', f: s.rng.range(260, 360), d: 0.03, v: 0.5 }); } },
  morse: { d: 0.9, n: 3, peak: 0.22, make: (s) => { let t = 0; while (t < 0.75) { const d = s.rng.chance(0.4) ? 0.12 : 0.045; s.osc({ t, f: 780, d, v: 0.5, hold: true }); t += d + 0.045; } } },
  papel: { d: 0.9, peak: 0.6, make: (s) => { for (let i = 0; i < 5; i++) s.noise({ kind: 'rosa', t: i * 0.1, d: 0.12, v: 0.3 + i * 0.07, type: 'bandpass', f: 1200 + i * 250, q: 0.8, a: 0.04 }); s.noise({ t: 0.56, d: 0.08, v: 1, type: 'bandpass', f: 1700, q: 0.6 }); s.osc({ t: 0.56, f: 130, to: 60, d: 0.12, v: 0.7 }); } },
  // ── Fauna y ambiente suelto ────────────────────────────────────────────────
  pajaro: { d: 1.2, n: 6, peak: 0.3, make: (s, i) => { const b = s.rng.range(2300, 4200), n = 2 + (i % 4); for (let k = 0; k < n; k++) { const f = b * s.rng.range(0.85, 1.2); s.osc({ t: k * s.rng.range(0.11, 0.2), f, to: f * s.rng.range(0.7, 1.45), d: s.rng.range(0.05, 0.14), v: 0.5, a: 0.012, vib: [s.rng.range(18, 45), s.rng.range(0, 160)] }); } } },
  gaviota: { d: 1.6, n: 3, peak: 0.3, make: (s) => { for (let k = 0; k < 3; k++) { const f = s.rng.range(1150, 1500); s.osc({ type: 'sawtooth', t: k * 0.42, f, to: f * 0.62, d: 0.34, v: 0.5, a: 0.03, vib: [11, 40], dst: s.filter('bandpass', 1900, 2.2) }); } } },
  grillo: { d: 0.8, n: 3, peak: 0.16, make: (s) => { const f = s.rng.range(3900, 4700); for (let k = 0; k < 9; k++) s.osc({ t: k * 0.062, f, d: 0.045, v: 0.5, a: 0.008 }); } },
  rana: { d: 0.7, n: 4, peak: 0.3, make: (s) => { const f = s.rng.range(210, 330), q = s.filter('bandpass', f * 4, 2.6); for (let k = 0; k < 12; k++) s.osc({ type: 'sawtooth', t: k * 0.034, f, d: 0.03, v: 0.8 * Math.sin(((k + 1) / 13) * Math.PI), hold: true, dst: q }); } },
  buho: { d: 1.6, n: 2, peak: 0.28, make: (s) => { for (const [t, d] of [[0, 0.24], [0.42, 0.7]] as const) s.osc({ t, f: 390, to: 350, d, v: 0.6, a: 0.06, hold: true }); } },
  cuervo: { d: 1.2, n: 2, peak: 0.28, make: (s) => { for (let k = 0; k < 2; k++) s.osc({ type: 'sawtooth', t: k * 0.42, f: 520, to: 400, d: 0.27, v: 0.6, a: 0.03, vib: [62, 90], dst: s.filter('bandpass', 1350, 2) }); } },
  // ── Bucles ─────────────────────────────────────────────────────────────────
  b_viento: { d: 8, loop: true, peak: 0.5, make: (s) => { bed(s, 8, 420, 'bandpass', 1, 0.9, 'rosa', 2, 0.6); bed(s, 8, 1500, 'bandpass', 0.18, 2.5, 'blanco', 3, 0.7); } },
  b_olas: { d: 9, loop: true, peak: 0.5, make: (s) => { bed(s, 9, 700, 'lowpass', 1, 0.5, 'rosa', 1, 0.75); bed(s, 9, 3600, 'highpass', 0.12, 0.6, 'blanco', 1, 0.85); } },
  b_lluvia: { d: 6, loop: true, peak: 0.45, make: (s) => { bed(s, 6, 5200, 'bandpass', 0.8, 0.4, 'blanco', 2, 0.12); bed(s, 6, 900, 'lowpass', 0.35, 0.6, 'rosa', 1, 0.2); s.grains({ d: 5.9, n: 150, v: 0.2, f: [1800, 6500], len: [0.003, 0.012], fade: 1 }); } },
  b_lava: { d: 7, loop: true, peak: 0.55, make: (s) => { bed(s, 7, 150, 'lowpass', 1.6, 0.8, 'marron', 2, 0.4); for (let i = 0; i < 16; i++) { const t = s.rng.range(0, 6.6), f = s.rng.range(60, 150); s.osc({ t, f, to: f * 1.9, d: 0.2, v: 0.4, a: 0.04 }); } } },
  b_insectos: { d: 6, loop: true, peak: 0.2, make: (s) => { bed(s, 6, 5400, 'bandpass', 0.5, 9, 'blanco', 3, 0.3); bed(s, 6, 700, 'bandpass', 0.25, 0.8, 'rosa', 1, 0.4); } },
  b_llama: { d: 2.5, loop: true, peak: 0.7, make: (s) => { bed(s, 2.5, 900, 'lowpass', 1, 0.6, 'rosa', 4, 0.35); bed(s, 2.5, 3200, 'bandpass', 0.25, 0.7, 'blanco', 5, 0.5); s.grains({ d: 2.4, n: 50, v: 0.2, f: [1500, 5000], len: [0.004, 0.015], fade: 1 }); } },
  b_cohete: { d: 2, loop: true, peak: 0.6, make: (s) => { bed(s, 2, 1100, 'bandpass', 1, 0.6, 'rosa', 5, 0.2); bed(s, 2, 220, 'lowpass', 0.8, 0.6, 'marron', 6, 0.3); } },
  b_motor: { d: 2, loop: true, peak: 0.6, make: (s) => { const f = s.filter('lowpass', 620, 1.4, s.drive(2)); for (let i = 0; i < 40; i++) { s.osc({ t: i * 0.05, type: 'sawtooth', f: 74, to: 48, d: 0.05, v: i % 4 ? 0.7 : 1, dst: f }); s.noise({ t: i * 0.05, d: 0.03, v: 0.3, f: 900, dst: f }); } } },
  b_avion: { d: 2, loop: true, peak: 0.6, make: (s) => { const f = s.filter('lowpass', 900, 1.2, s.drive(1.8)); s.osc({ type: 'sawtooth', f: 88, d: 2.05, v: 0.7, hold: true, a: 0.001, dst: f }); s.osc({ type: 'sawtooth', f: 91, d: 2.05, v: 0.6, hold: true, a: 0.001, dst: f }); bed(s, 2, 500, 'bandpass', 0.35, 0.8, 'rosa', 8, 0.5); } },
  b_mecha: { d: 1.6, loop: true, peak: 0.3, make: (s) => { bed(s, 1.6, 5200, 'highpass', 0.6, 0.7, 'blanco', 4, 0.4); s.grains({ d: 1.5, n: 40, v: 0.5, f: [3000, 7000], len: [0.003, 0.01], fade: 1 }); } },
  b_silba: { d: 1.5, loop: true, peak: 0.4, make: (s) => { s.osc({ f: 1400, d: 1.55, v: 0.6, hold: true, a: 0.001, vib: [8 / 1.5, 12] }); bed(s, 1.5, 1400, 'bandpass', 0.3, 5, 'blanco', 3, 0.2); } },
  b_cuerda: { d: 2, loop: true, peak: 0.35, make: (s) => { const f = s.filter('bandpass', 700, 1.6); s.osc({ type: 'sawtooth', f: 110, d: 2.05, v: 0.6, hold: true, a: 0.001, dst: f }); s.osc({ type: 'sawtooth', f: 110.5, d: 2.05, v: 0.6, hold: true, a: 0.001, dst: f }); s.osc({ type: 'triangle', f: 220, d: 2.05, v: 0.3, hold: true, a: 0.001 }); } },
  b_proyector: { d: 2, loop: true, peak: 0.3, make: (s) => { for (let i = 0; i < 48; i++) s.noise({ t: (i * 2) / 48, d: 0.014, v: i % 2 ? 0.4 : 0.7, type: 'bandpass', f: i % 2 ? 2600 : 1700, q: 1.4 }); bed(s, 2, 240, 'lowpass', 0.4, 0.7, 'marron', 2, 0.1); } },
} satisfies Record<string, FxDef>;

export type FxId = keyof typeof FX;
export const FX_IDS = Object.keys(FX) as FxId[];
