/** Notación musical en texto: `c5q` negra, `h` blanca, `w` redonda, `e` corchea, `s` semicorchea, `.` puntillo, `'` picado, `^` acento, `~` ligada, `r` silencio, `+` acorde, `=N` semicorcheas sueltas. */
export interface Note { p: number[]; t: number; d: number; stac: boolean; acc: boolean }

const STEP: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, LEN: Record<string, number> = { w: 16, h: 8, q: 4, e: 2, s: 1, z: 0.5 };
export function midi(n: string): number { const m = /^([a-g])([#b]?)(-?\d)$/.exec(n); if (!m) throw new Error(`Nota rara: ${n}`); return 12 * (Number(m[3]) + 1) + STEP[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); }
export const freq = (m: number): number => 440 * 2 ** ((m - 69) / 12);

const parsed = new Map<string, { notes: Note[]; len: number }>();
export function parse(text: string, bar = 0): { notes: Note[]; len: number } {
  const hit = parsed.get(text); if (hit) return hit;
  const notes: Note[] = []; let t = 0, tie: Note | null = null, from = 0, n = 0;
  for (const k of text.trim().split(/\s+/)) {
    if (k === '|') { n++; if (bar && Math.abs(t - from - bar) > 1e-6) throw new Error(`El compás ${n} dura ${t - from} y debe durar ${bar}: ${text.slice(0, 60)}`); from = t; continue; }
    const m = /^(r|[a-g][#b]?-?\d(?:\+[a-g][#b]?-?\d)*)(?:=([\d.]+)|([whqesz])(\.?)(t?))(['^~]*)$/.exec(k);
    if (!m) throw new Error(`Figura rara: ${k}`);
    const d = m[2] ? Number(m[2]) : LEN[m[3]!]! * (m[4] ? 1.5 : 1) * (m[5] ? 2 / 3 : 1), f = m[6] ?? '';
    if (m[1] === 'r') { t += d; tie = null; continue; }
    const p = m[1]!.split('+').map(midi);
    if (tie && tie.p.join() === p.join()) { tie.d += d; if (!f.includes('~')) tie = null; } else { const q: Note = { p, t, d, stac: f.includes("'"), acc: f.includes('^') }; notes.push(q); tie = f.includes('~') ? q : null; }
    t += d;
  }
  const out = { notes, len: t }; parsed.set(text, out);
  return out;
}

export interface Chord { root: number; tones: number[]; bass: number; t: number; d: number }
const KIND: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6], aug: [0, 4, 8], '6': [0, 4, 7, 9], m6: [0, 3, 7, 9], m7b5: [0, 3, 6, 10], sus4: [0, 5, 7], '5': [0, 7] };
/** Cifrado americano por compases: «F | Bb F | C7 ». */
export function chords(text: string, bar: number): Chord[] {
  const out: Chord[] = [];
  text.split('|').map((b) => b.trim()).filter(Boolean).forEach((b, i) => {
    const l = b.split(/\s+/), d = bar / l.length;
    l.forEach((c, k) => { const m = /^([A-G])([#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(c), ty = m && KIND[m[3]!]; if (!m || !ty) throw new Error(`Acorde raro: ${c}`); const pc = (n: string): number => (STEP[n[0]!.toLowerCase()]! + (n[1] === '#' ? 1 : n[1] === 'b' ? 11 : 0)) % 12, root = pc(m[1]! + m[2]!); out.push({ root, tones: ty, bass: m[4] ? pc(m[4]) : root, t: i * bar + k * d, d }); });
  });
  return out;
}
