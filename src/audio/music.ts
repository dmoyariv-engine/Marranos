import { hashString, Rng } from '../core/rng';
import { DRUM, INS, type DrumId } from './instruments';
import { chords, freq, parse, type Chord } from './score';
import { SONGS, type BassStyle, type Part, type Seg, type Song } from './songs';
import { impulse, Synth } from './synth';

export const MUSIC_RATE = 32000;
const TAIL = 2.2;
export const segSeconds = (song: Song, seg: Seg): number => (seg.bars * song.beats * 60) / (seg.bpm ?? song.bpm);
/** Encargo de nota: cuándo empieza y cómo se fabrica. */
interface Job { t: number; run: () => void }

/** Lleva una nota al hueco de octava que empieza en `lo`. */
const into = (m: number, lo: number): number => lo + ((((m - lo) % 12) + 12) % 12);

function bassLine(style: BassStyle, list: Chord[], bar: number, lo: number): { m: number; t: number; d: number; v: number }[] {
  const out: { m: number; t: number; d: number; v: number }[] = [];
  list.forEach((c, i) => {
    const r = into(c.bass, lo), f = into(c.root + (c.tones[2] ?? 7), lo - 5), third = into(c.root + (c.tones[1] ?? 4), lo), put = (m: number, t: number, d: number, v = 1): void => { if (t < c.d - 0.01) out.push({ m, t: c.t + t, d: Math.min(d, c.d - t), v }); };
    switch (style) {
      case 'marcha': put(r, 0, 3); put(f, 8, 3, 0.85); break;
      case 'vals': put(i % 2 && list[i - 1]?.root === c.root ? f : r, 0, 3.4); break;
      case 'jota': put(r, 0, 3.4); put(f, 6, 3, 0.8); break;
      case 'paso': put(r, 0, 3); put(third, 4, 3, 0.75); put(f + 12 > r + 7 ? f : f + 12, 8, 3, 0.85); put(third, 12, 3, 0.7); break;
      case 'pedal': for (let t = 0; t < c.d; t += 2) put(r, t, 1.4, t % 8 === 0 ? 1 : 0.65); break;
      case 'larga': put(r, 0, bar); break;
    }
  });
  return out;
}
/** Acorde colocado alrededor de `lo`, sin dar saltos. */
const voicing = (c: Chord, lo: number): number[] => { const n = c.tones.map((t) => into(c.root + t, lo)); return [...new Set(n)].sort((a, b) => a - b).slice(0, 4); };

function playPart(s: Synth, p: Part, seg: Seg, song: Song, list: Chord[], at: (t: number) => number, jobs: Job[]): void {
  const bar = song.beats * 4, total = seg.bars * bar, ins = INS[p.ins], v = p.v ?? 0.6, { rng } = s, hum = (): number => rng.range(-0.004, 0.007), go = (m: number, t: number, d: number, k: number): void => { const q = Math.max(0, at(t) + hum()), secs = Math.max(0.05, at(t + d) - at(t)), vol = v * k * rng.range(0.92, 1.06); jobs.push({ t: q, run: () => ins(s, freq(m), q, secs, vol) }); };
  if (p.notes) {
    const { notes } = parse(p.notes, bar);
    for (const n of notes) { if (n.t >= total) break; const k = (n.acc ? 1.2 : 1) * (n.t % bar === 0 ? 1.06 : 1) / Math.sqrt(n.p.length); for (const m of n.p) go(m + (p.tr ?? 0), n.t, n.stac ? n.d * 0.5 : n.d * 0.94, k); }
  }
  if (p.bass) for (const n of bassLine(p.bass, list, bar, 12 * ((p.oct ?? 1) + 1) + 5)) go(n.m, n.t, n.d, n.v);
  if (p.comp) {
    const bars = p.comp.split('|'), lo = 12 * ((p.oct ?? 3) + 1) + 6;
    for (let b = 0; b < seg.bars; b++) { const pat = bars[b % bars.length]!; for (let i = 0; i < bar; i++) { const c = pat[i] ?? '.'; if (c === '.') continue; const t = b * bar + i, ch = list.find((q) => t >= q.t - 1e-6 && t < q.t + q.d - 1e-6); if (!ch) continue; let d = 1.1; if (c === 'o') { d = 1; while (i + d < bar && (pat[i + d] ?? '.') === '.') d++; d = Math.min(d, ch.t + ch.d - t); } voicing(ch, lo).forEach((m, k) => { const strum = p.ins === 'guitarra' ? k * 0.12 : 0; go(m, t + strum, d, (c === 'X' ? 1.2 : 0.9) * 0.75); }); } }
  }
  if (p.arp) {
    const bars = p.arp.split('|'), oct = p.oct ?? 4;
    for (let b = 0; b < seg.bars; b++) { const pat = bars[b % bars.length]!; for (let i = 0; i < bar; i++) { const c = pat[i] ?? '.'; if (c < '0' || c > '9') continue; const t = b * bar + i, ch = list.find((q) => t >= q.t - 1e-6 && t < q.t + q.d - 1e-6); if (!ch) continue; const k = Number(c), n = ch.tones.length; go(12 * (oct + 1) + ch.root + ch.tones[k % n]! + 12 * Math.floor(k / n), t, 2, i % 4 === 0 ? 1 : 0.8); } }
  }
}

/** Interpreta un trozo de canción en un contexto sin conexión y lo devuelve grabado. */
export async function renderSeg(id: string, key: string): Promise<AudioBuffer> {
  const song = SONGS[id]!, seg = song.segs[key]!, bar = song.beats * 4, beat = 60 / (seg.bpm ?? song.bpm), secs = segSeconds(song, seg), ctx = new OfflineAudioContext(2, Math.ceil((secs + TAIL) * MUSIC_RATE), MUSIC_RATE), rng = new Rng(hashString(id + key));
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.012; comp.release.value = 0.2; comp.connect(ctx.destination);
  const dry = ctx.createGain(); dry.gain.value = 0.5; dry.connect(comp);
  const rev = ctx.createConvolver(); rev.buffer = impulse(ctx, 1.7 * (song.room ?? 1), 2.6, 0.42, 6); const wet = ctx.createGain(); wet.gain.value = 0.42; wet.connect(rev); rev.connect(comp);
  // El vals adelanta un pelo el segundo pulso, como mandan en Viena.
  const at = (t: number): number => { const k = ((t % bar) + bar) % bar; return (t / 4) * beat - (song.sway && k >= 3 && k < 6 ? song.sway * 2 : 0); };
  const list = seg.chords ? chords(seg.chords, bar) : [], jobs: Job[] = [];
  for (const p of seg.parts) {
    const s = new Synth(ctx, dry, rng), pan = s.pan(p.pan ?? 0, dry), out = s.gain(1, pan), send = s.gain(p.wet ?? 0.24, wet); pan.connect(send);
    playPart(s.to(out), p, seg, song, list, at, jobs);
  }
  for (const [d, pat] of Object.entries(seg.drums ?? {})) {
    const s = new Synth(ctx, dry, rng), out = s.gain(seg.dv ?? 0.5, dry), send = s.gain(d === 'bombo' ? 0.08 : 0.2, wet); out.connect(send);
    const hit = DRUM[d as DrumId], q = s.to(out), bars = pat!.split('|');
    for (let b = 0; b < seg.bars; b++) { const l = bars[b % bars.length]!; for (let i = 0; i < bar; i++) { const c = l[i] ?? '.'; if (c === '.' || c === ' ') continue; const t = Math.max(0, at(b * bar + i) + rng.range(-0.003, 0.005)); const vol = c === 'r' ? 0.4 : (c === 'X' ? 1.05 : i % 4 === 0 ? 0.85 : 0.66) * rng.range(0.92, 1.05); jobs.push({ t, run: () => hit(q, t, vol) }); if (c === 'r') jobs.push({ t: t + beat / 8, run: () => hit(q, t + beat / 8, 0.46) }); } }
  }
  // Las notas se crean por tandas, parando la grabación: así nunca hay miles de osciladores esperando su turno.
  jobs.sort((a, b) => a.t - b.t); let i = 0; const take = (to: number): void => { while (i < jobs.length && jobs[i]!.t < to) jobs[i++]!.run(); }, W = 0.75;
  if (typeof ctx.suspend === 'function') { take(W + 0.15); for (let t = W; t < secs; t += W) void ctx.suspend(t).then(() => { take(t + W + 0.15); return ctx.resume(); }).catch(() => undefined); } else take(Infinity);
  const b = await ctx.startRendering();
  return balance(b, 0.1 * (song.gain ?? 1), secs);
}

/** Acerca cada trozo al volumen de crucero sin borrar del todo la diferencia entre fuerte y piano. */
function balance(b: AudioBuffer, target: number, secs: number): AudioBuffer {
  const n = Math.min(b.length, Math.floor(secs * b.sampleRate)); let e = 0, peak = 0;
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) { const v = d[i]!; e += v * v; if (v > peak) peak = v; else if (-v > peak) peak = -v; } }
  const rms = Math.sqrt(e / (n * b.numberOfChannels)); if (rms < 1e-6) return b;
  const k = Math.min((target / rms) ** 0.82 * (target / 0.1) ** 0.18, 0.92 / peak);
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = d[i]! * k; }
  return b;
}

interface Playing { id: string; song: Song; gain: GainNode; next: number; i: number; srcs: AudioBufferSourceNode[]; done: boolean; after: string | null }

/** Tocadiscos: encadena trozos ya interpretados y funde de una canción a otra. */
export class Music {
  private tapes = new Map<string, Promise<AudioBuffer>>(); private ready = new Map<string, AudioBuffer>();
  private cur: Playing | null = null; private jobs: Promise<unknown> = Promise.resolve();
  constructor(private ctx: AudioContext, private out: AudioNode) {}

  get id(): string | null { return this.cur?.id ?? null; }

  /** Graba un trozo; los encargos van de uno en uno para no atragantar al móvil. */
  private tape(id: string, key: string): Promise<AudioBuffer> {
    const k = `${id}/${key}`; let p = this.tapes.get(k);
    if (!p) { p = this.jobs.then(() => renderSeg(id, key)); this.jobs = p.catch(() => undefined); this.tapes.set(k, p); void p.then((b) => { this.ready.set(k, b); }, () => this.tapes.delete(k)); }
    return p;
  }
  /** Deja grabada una canción entera para que luego no haya esperas. */
  prepare(id: string): Promise<unknown> { const s = SONGS[id]; return s ? Promise.all([...new Set(s.order)].map((k) => this.tape(id, k))) : Promise.resolve(); }
  /** Tira las cintas que ya no hacen falta. */
  private tidy(keep: string[]): void { for (const k of [...this.tapes.keys()]) { const id = k.split('/')[0]!; if (!keep.includes(id) && !id.startsWith('m_') && !id.startsWith('j_') && this.ready.has(k)) { this.tapes.delete(k); this.ready.delete(k); } } }

  /** Pone una canción; `first` es una cabecera que suena una vez antes. */
  play(id: string | null, first: string | null = null, fade = 0.9): void {
    const start = first ?? id;
    if (this.cur && !this.cur.done && (this.cur.id === start || (this.cur.id === id && !first))) return;
    this.stop(fade);
    if (!start || !SONGS[start]) return;
    const g = this.ctx.createGain(); g.gain.value = 0; g.connect(this.out);
    this.cur = { id: start, song: SONGS[start]!, gain: g, next: 0, i: 0, srcs: [], done: false, after: first ? id : null };
    this.tidy(['menu', start, id ?? '']); void this.tape(start, this.cur.song.order[0]!);
    if (first && id) void this.tape(id, SONGS[id]!.order[0]!);
  }
  stop(fade = 0.9): void {
    const c = this.cur; if (!c) return; this.cur = null;
    const t = this.ctx.currentTime; c.gain.gain.cancelScheduledValues(t); c.gain.gain.setTargetAtTime(0, t, fade / 3);
    for (const s of c.srcs) try { s.stop(t + fade * 1.6); } catch { /* ya había terminado */ }
    setTimeout(() => c.gain.disconnect(), fade * 2000 + 300);
  }

  frame(): void {
    const c = this.cur, now = this.ctx.currentTime; if (!c || c.done || this.ctx.state !== 'running') return;
    if (c.next && now < c.next - 1.2) return;
    const { order, segs } = c.song, last = c.song.once && c.i >= order.length;
    if (last) { if (now > c.next - 0.1) { c.done = true; const nx = c.after; if (nx) { this.cur = null; this.play(nx, null); } } return; }
    // La portada abre con su llamada una sola vez: después se repite desde el tema.
    const from = order[0] === 'I' ? 1 : 0, pick = (i: number): string => order[i < order.length ? i : from + ((i - order.length) % (order.length - from))]!, key = pick(c.i), b = this.ready.get(`${c.id}/${key}`);
    if (!b) { void this.tape(c.id, key); return; }
    const t = Math.max(now + 0.06, c.next), src = this.ctx.createBufferSource(); src.buffer = b; src.connect(c.gain); src.start(t); c.srcs = c.srcs.filter((q) => q !== src).slice(-2); c.srcs.push(src);
    if (!c.i) { c.gain.gain.setValueAtTime(0, t); c.gain.gain.linearRampToValueAtTime(1, t + 0.12); }
    c.next = t + segSeconds(c.song, segs[key]!); c.i++;
    if (!c.song.once || c.i < order.length) void this.tape(c.id, pick(c.i));
  }
}
