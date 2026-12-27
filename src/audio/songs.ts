import type { DrumId, InsId } from './instruments';

export type BassStyle = 'marcha' | 'vals' | 'paso' | 'pedal' | 'jota' | 'larga';
export interface Part {
  ins: InsId; v?: number; pan?: number; /** Semitonos. */ tr?: number; /** Reverberación. */ wet?: number;
  notes?: string; bass?: BassStyle;
  /** Acompañamiento en acordes: una casilla por semicorchea, `x` pica, `X` acentúa, `o` sostiene. */
  comp?: string; /** Arpegio: cifras según la nota del acorde. */ arp?: string;
  oct?: number;
}
export interface Seg { bars: number; bpm?: number; chords?: string; parts: Part[]; drums?: Partial<Record<DrumId, string>>; dv?: number }
export interface Song { bpm: number; /** Negras por compás. */ beats: number; segs: Record<string, Seg>; order: string[]; once?: boolean; gain?: number; room?: number; sway?: number }

// ── Marcha de Trufalia (original) ────────────────────────────────────────────
const A = "f4e' a4e' c5q f5q. e5e | d5e' bb4e' d5q c5h | c5e' a4e' c5q bb4q. g4e | a4e' c5e' f4q rq c5q | f4e' a4e' c5q f5q. g5e | a5e' f5e' d5q c5h | d5e c5e bb4e a4e g4q c5q | f4q f4e' f4e' f4q rq";
const Ac = 'F | Bb F | F C7 | F | F | F Bb F F | Gm C7 | F';
const T = "f4h d4q. c4e | bb3h rq bb3e c4e | d4q. c4e d4q eb4q | c4=12 rq | eb4h c4q. bb3e | a3h rq a3e bb3e | c4q. d4e eb4q c4q | d4=12 rq | f4h d4q. c4e | bb3h rq bb3e c4e | d4q. c4e d4q f4q | g4=12 rq | g4q. f4e eb4q d4q | f4q. d4e bb3h | c4q eb4q d4q. c4e | bb3=12 rq";
const Tc = 'Bb | Bb | Bb Gm | F7 | F7 | F7 | F7 | Bb | Bb | Bb | Bb7 | Eb | Eb Ebm | Bb/F | F7 | Bb';
const SNARE = 'x...x.xxx...x.x.|x...x.xxx.xxx.x.';
const MARCH: Record<string, Seg> = {
  I: { bars: 2, chords: 'F | C7', dv: 0.9, drums: { caja: 'x.x.x.rrx.x.xxxx|x.x.x.rrx...x...', bombo: 'x.......x.......|x.......x...x...', plato: '................|............x...' }, parts: [{ ins: 'metal', notes: "rw | rq c4+e4e' c4+e4e' c4+e4q' c4+g4q'", v: 0.6 }, { ins: 'tuba', notes: "f2q' rq f2q' rq | c2q' rq c2q' c2q'", v: 0.8 }] },
  A: { bars: 8, chords: Ac, drums: { caja: SNARE, bombo: 'x.......x.......' }, dv: 0.5, parts: [{ ins: 'flautin', notes: A, tr: 12, v: 0.6, pan: 0.2 }, { ins: 'clarinete', notes: A, v: 0.55, pan: -0.25 }, { ins: 'xilo', notes: A, tr: 12, v: 0.3, pan: 0.35 }, { ins: 'tuba', bass: 'marcha', v: 0.85 }, { ins: 'trompa', comp: '....x.......x...', v: 0.42, pan: -0.15 }] },
  B: { bars: 8, chords: 'Dm | Dm | A7 | Dm | Bb | F | G7 | C7', dv: 0.55, drums: { bombo: 'x.......x.......', caja: '....x.......x.xx|....x.......x.xx|....x.......x.xx|....x.......xxxx|....x.......x.xx|....x.......x.xx|....x.......x.xx|x.x.x.rrx.......', oink: '................|................|................|................|................|................|................|............x...' },
    parts: [{ ins: 'metal', notes: "d3q' d3e' e3e' f3q d3q | a3q. g3e f3q d3q | e3q' e3e' f3e' g3q e3q | f3q. e3e d3h | bb3q' bb3e' a3e' g3q bb3q | a3q. f3e c4h | b3q' b3e' a3e' g3q b3q | c4q c4e' c4e' c4q rq", v: 0.75, pan: -0.1 }, { ins: 'flautin', notes: 'rw | rh a5s g5s f5s e5s d5q | rw | rh d5e f5e a5q | rw | rh c6s bb5s a5s g5s f5q | rw | c5s d5s e5s f5s g5s a5s bb5s b5s c6q rq', v: 0.5, tr: 12, pan: 0.3 }, { ins: 'tuba', bass: 'marcha', v: 0.75 }, { ins: 'clarinete', comp: '..x...x...x...x.', v: 0.3, pan: 0.2 }] },
  C: { bars: 8, chords: Ac, dv: 0.7, drums: { caja: 'x.x.x.xxx.x.x.xx', bombo: 'x.......x.......', plato: 'x...............|................|................|................|x...............|................|................|................' }, parts: [{ ins: 'metal', notes: A, v: 0.62, pan: -0.1 }, { ins: 'flautin', notes: A, tr: 24, v: 0.34, pan: 0.3 }, { ins: 'trompa', notes: "a3h c4h | bb3h a3h | a3h g3h | f3h. rq | a3h c4h | c4q d4q c4h | bb3h bb3q c4q | a3q a3e' a3e' a3q rq", v: 0.6, pan: 0.15 }, { ins: 'tuba', bass: 'marcha', v: 0.95 }, { ins: 'xilo', notes: A, tr: 12, v: 0.26, pan: 0.4 }] },
  T: { bars: 16, chords: Tc, dv: 0.3, drums: { caja: '....x.......x...|....x.......x.xx', bombo: 'x...............' }, parts: [{ ins: 'silbido', notes: T, tr: 24, v: 0.6, wet: 0.5 }, { ins: 'clarinete', notes: T, tr: 0, v: 0.3, pan: -0.3 }, { ins: 'tuba', bass: 'marcha', v: 0.6 }, { ins: 'pizz', comp: '....x.......x...', v: 0.5, pan: 0.2 }] },
};

// ── Campo: pizzicato de puntillas con castañuelas (original) ─────────────────
const CAMPO: Song = {
  bpm: 98, beats: 4, gain: 0.8, order: ['A', 'V', 'B', 'A', 'V', 'B', 'C'], segs: {
    A: { bars: 8, chords: 'Am | Am | E7 | E7 | Am | Dm | E7 | Am', dv: 0.35, drums: { castan: '........x...x.x.|............xxx.', bombo: 'x...............' }, parts: [{ ins: 'fagot', notes: "a2e' rq c3e' e3q' d#3e' e3e' | c3q a2q rh | g#2e' rq b2e' e3q' d3e' b2e' | c3q b2q rh | a2e' rq c3e' e3q' d#3e' e3e' | f3q d3q rq a2q | g#2q b2q d3q c3e b2e | a2q' e3q' a2q' rq", v: 0.9, pan: -0.1 }, { ins: 'pizz', bass: 'paso', v: 0.55, oct: 3 }, { ins: 'guitarra', comp: '....x.......x...', v: 0.35, pan: 0.3 }] },
    V: { bars: 4, chords: 'Am | Am | E7 | E7', dv: 0.4, drums: { castan: 'x..x..x.x..x..x.|x..x..x.x.xxx.x.', palmas: '....x.......x...', bombo: 'x.......x.......' }, parts: [{ ins: 'pizz', arp: '0.1.2.1.0.1.2.3.', v: 0.42, oct: 3 }, { ins: 'guitarra', comp: 'X.....x...x.....', v: 0.4, pan: 0.3 }] },
    B: { bars: 8, chords: 'F | C | Dm | Am | F | G | E7 | E7', dv: 0.35, drums: { castan: '........x...x.x.', bombo: 'x.......x.......', pandero: '....x.......x...' }, parts: [{ ins: 'clarinete', notes: "rq a4e' c5e' f5q. e5e | e5e d5e c5q rh | rq d5e' f5e' a5q. g5e | g5e f5e e5q rh | rq a4e' c5e' f5q. e5e | d5e' g5e' rq b4e' d5e' rq | e5q. f5e e5e d5e c5e b4e | g#4q b4q e5q rq", v: 0.6, pan: 0.15 }, { ins: 'pizz', bass: 'paso', v: 0.55, oct: 3 }, { ins: 'guitarra', arp: '0.2.3.2.4.2.3.2.', v: 0.34, pan: -0.3, oct: 3 }] },
    C: { bars: 8, chords: 'Dm | Dm | Am | Am | E7 | E7 | Am | Am', dv: 0.4, drums: { bombo: 'x.....x.x.......', castan: 'x..x..x.x..x..x.|x..x..x.x.xxx.x.' }, parts: [{ ins: 'dulzaina', notes: 'f4q. e4e f4e g4e a4q | f4h d4h | e4q. d4e e4e f4e e4q | c4h a3h | g#3q. a3e b3q d4q | f4q e4q d4q b3q | c4q. b3e a3h | rw', v: 0.7, pan: 0.1, wet: 0.4 }, { ins: 'pizz', arp: '0.1.2.1.0.1.2.1.', v: 0.42, oct: 3 }, { ins: 'guitarra', comp: 'X.....x...x.....', v: 0.4, pan: 0.3 }] },
  },
};

// ── Mar: saloma con acordeón (original) ──────────────────────────────────────
const MAR: Song = {
  bpm: 124, beats: 3, gain: 0.8, order: ['A', 'B', 'V', 'A', 'B', 'C', 'V'], segs: {
    A: { bars: 8, chords: 'Dm | Dm | C | C | Dm | F | C | Dm', dv: 0.35, drums: { bombo: 'x...........', pandero: '......x...x.' }, parts: [{ ins: 'acordeon', notes: 'd4q f4e a4q f4e | d5q c5e a4q. | c4q e4e g4q e4e | c5q a4e g4q. | d4q f4e a4q d5e | c5q a4e f4q g4e | a4q g4e e4q c4e | d4q. d4q.', v: 0.7, pan: -0.15 }, { ins: 'pizz', bass: 'vals', v: 0.6, oct: 2 }, { ins: 'acordeon', comp: '....x.....x.', v: 0.26, pan: 0.2 }] },
    B: { bars: 8, chords: 'F | C | Dm | Am | Bb | F | Gm | A7', dv: 0.4, drums: { bombo: 'x.....x.....', pandero: '....x.....x.' }, parts: [{ ins: 'violin', notes: 'f5q e5e f5q a5e | g5q. e5q. | f5q e5e d5q f5e | e5q. c5q. | d5q c5e bb4q d5e | c5q a4e f4q a4e | bb4q a4e g4q bb4e | a4q. a4q.', v: 0.66, pan: 0.15 }, { ins: 'acordeon', comp: 'o.....o.....', v: 0.22, pan: -0.2 }, { ins: 'pizz', bass: 'vals', v: 0.6, oct: 2 }] },
    V: { bars: 4, chords: 'Dm | Dm | C | Dm', dv: 0.45, drums: { bombo: 'x.....x.....', pandero: '..x.x...x.x.', aro: 'x.....x.....' }, parts: [{ ins: 'pizz', arp: '0.1.2.3.2.1.', v: 0.45, oct: 3 }] },
    C: { bars: 8, chords: 'Dm | C | Bb | A7 | Dm | C | Bb A7 | Dm', dv: 0.4, drums: { bombo: 'x.....x.....', pandero: '....x.....x.' }, parts: [{ ins: 'coro', notes: 'd3h. | c3q. e3q. | d3h. | c#3q. a2q. | d3q. f3q. | e3q. c3q. | d3q. c#3q. | d3h.', v: 0.75, wet: 0.45 }, { ins: 'flautin', notes: 'a5e d6e a5e f5q. | g5e c6e g5e e5q. | f5e bb5e f5e d5q. | e5q. c#5q. | a5e d6e a5e f5q. | g5e c6e g5e e5q. | f5e g5e f5e e5e f5e g5e | d5h.', v: 0.42, pan: 0.25 }, { ins: 'pizz', bass: 'vals', v: 0.6, oct: 2 }] },
  },
};

// ── Monte: marcha cansada por el barro (original) ────────────────────────────
const MONTE: Song = {
  bpm: 86, beats: 4, gain: 0.8, room: 1.4, order: ['A', 'V', 'B', 'V', 'A', 'B', 'C'], segs: {
    A: { bars: 8, chords: 'Em | Em | C | B7 | Em | Am | B7 | Em', dv: 0.4, drums: { bombo: 'x.......x.......', caja: '............x.xx' }, parts: [{ ins: 'trompa', notes: 'e3h g3q a3q | b3h. g3q | c4q. b3e a3q g3q | f#3h. rq | e3h g3q a3q | c4h b3q a3q | b3q a3q g3q f#3q | e3h. rq', v: 0.75, wet: 0.45 }, { ins: 'pizz', arp: '0.2.4.2.0.2.4.2.', v: 0.42, oct: 3, pan: 0.2 }, { ins: 'cuerdas', comp: 'o...............', v: 0.2, pan: -0.2 }] },
    V: { bars: 4, chords: 'Em | Em | Am | B7', dv: 0.45, drums: { bombo: 'x.......x...x...', caja: 'x...x.xxx...x.x.', aro: '....x.......x...' }, parts: [{ ins: 'pizz', bass: 'paso', v: 0.55, oct: 3 }, { ins: 'fagot', notes: "e2e' e2e' rq g2e' e2e' rq | b2e' a2e' g2q e2q rq | a2e' a2e' rq c3e' a2e' rq | b2q' f#2q' b2q' rq", v: 0.7 }] },
    B: { bars: 8, chords: 'G | D | Am | Em | C | G | F#m7b5 | B7', dv: 0.35, drums: { bombo: 'x.......x.......', triangulo: 'x...............' }, parts: [{ ins: 'clarinete', notes: 'b4q. c5e d5q g5q | f#5h. d5q | e5q. d5e c5q a4q | b4h. rq | c5q. d5e e5q g5q | d5h b4q g4q | a4q. g4e f#4q e4q | d#4q f#4q b4q rq', v: 0.6, pan: 0.1, wet: 0.35 }, { ins: 'arpa', arp: '0.1.2.3.4.3.2.1.', v: 0.36, oct: 3, pan: -0.25 }, { ins: 'cuerdas', comp: 'o...............', v: 0.22 }] },
    C: { bars: 8, chords: 'Em | D | C | B7 | Em | D | C B7 | Em', dv: 0.5, drums: { bombo: 'x.....x.x.......', caja: 'x...x.xxx...x.x.' }, parts: [{ ins: 'metal', notes: 'e4h b3h | d4q. c4e b3h | c4q. b3e a3h | b3h. rq | e4h g4h | f#4q. e4e d4h | e4q c4q b3q d#4q | e4h. rq', v: 0.55, wet: 0.4 }, { ins: 'tuba', bass: 'marcha', v: 0.7 }, { ins: 'cuerdas', comp: 'o.......o.......', v: 0.2, pan: -0.2 }] },
  },
};

// ── Arena: dulzaina y darbuka (original) ─────────────────────────────────────
const ARENA: Song = {
  bpm: 102, beats: 4, gain: 0.8, order: ['V', 'A', 'V', 'B', 'A', 'C'], segs: {
    A: { bars: 8, chords: 'D | D | Gm | D | D | D | Cm | D', dv: 0.5, drums: { dum: 'x.......x.......', tek: '..x...x.....x.x.', pandero: '....x.......x...' }, parts: [{ ins: 'dulzaina', notes: 'd5q. eb5e f#5e g5e f#5e eb5e | d5h. rq | g5q. f#5e eb5e d5e eb5e f#5e | d5h. rq | a5q. bb5e a5e g5e f#5e g5e | f#5q eb5q d5h | c5e d5e eb5e d5e c5e bb4e a4e c5e | d5h. rq', v: 0.72, wet: 0.4 }, { ins: 'guitarra', arp: '0..2..0.2..0..2.', v: 0.45, oct: 2, pan: -0.2 }] },
    V: { bars: 4, chords: 'D | D | Cm | D', dv: 0.6, drums: { dum: 'x.......x.......', tek: '..x...x.....x.x.|..x...x...x.x.xx', palmas: '....x.......x...' }, parts: [{ ins: 'guitarra', notes: "d3e' d3e' rq eb3e' f#3e' rq | g3e' f#3e' eb3q d3h | c3e' d3e' eb3q g3e' f#3e' eb3q | d3q' a2q' d3q' rq", v: 0.6 }] },
    B: { bars: 8, chords: 'Gm | Gm | Cm | Cm | D | D | Eb | D', dv: 0.5, drums: { dum: 'x..x....x.......', tek: '......x.....x.x.' }, parts: [{ ins: 'violin', notes: 'bb4h. a4e g4e | d5h bb4h | c5h. bb4e a4e | eb5h c5h | d5q. eb5e f#5q a5q | g5q f#5q eb5q f#5q | g5q. f#5e eb5q bb4q | d5h. rq', v: 0.55, pan: 0.15, wet: 0.4 }, { ins: 'pizz', arp: '0..2..3.2..0..2.', v: 0.5, oct: 2 }, { ins: 'cuerdas', comp: 'o...............', v: 0.18, pan: -0.2 }] },
    C: { bars: 4, chords: 'D | Eb | Cm | D', dv: 0.6, drums: { dum: 'x..x..x.x.......', tek: '..x..x..x.xxx.xx' }, parts: [{ ins: 'fagot', notes: "d3e' eb3e' f#3e' g3e' f#3q eb3q | g3e' f#3e' eb3e' d3e' eb3h | c3e' d3e' eb3e' f#3e' g3q eb3q | d3h. rq", v: 0.8 }, { ins: 'guitarra', comp: 'X..x..x.X..x..x.', v: 0.3, pan: 0.25 }] },
  },
};

// ── Nieve: celesta y cascabeles (original) ───────────────────────────────────
const NIEVE: Song = {
  bpm: 104, beats: 4, gain: 0.78, room: 1.5, order: ['A', 'B', 'V', 'A', 'B', 'C', 'V'], segs: {
    A: { bars: 8, chords: 'Gm | Gm | Cm | D7 | Gm | Eb | Cm D7 | Gm', dv: 0.4, drums: { cascabel: 'x...x...x...x...', bombo: 'x...............' }, parts: [{ ins: 'celesta', notes: "g5e' d5e' bb4e' d5e' g5q a5q | bb5q. a5e g5h | c6e' g5e' eb5e' g5e' c6q bb5q | a5q. g5e f#5h | g5e' d5e' bb4e' d5e' g5q a5q | bb5q c6q bb5q g5q | eb5e g5e c6e bb5e a5e f#5e d5e f#5e | g5h. rq", v: 0.8, pan: 0.12, wet: 0.45 }, { ins: 'pizz', bass: 'paso', v: 0.5, oct: 3 }, { ins: 'cuerdas', comp: 'o...............', v: 0.17, pan: -0.2 }] },
    B: { bars: 8, chords: 'Bb | F | Gm | Dm | Eb | Bb | Cm | D7', dv: 0.4, drums: { cascabel: 'x...x...x...x...', bombo: 'x.......x.......' }, parts: [{ ins: 'trompa', notes: 'd4h f4q bb3q | c4h. a3q | bb3h d4q g3q | a3h. rq | g3h bb3q eb4q | d4h. bb3q | c4q. bb3e a3q g3q | f#3q a3q d4q rq', v: 0.62, wet: 0.45 }, { ins: 'arpa', arp: '0.2.3.4.3.2.4.3.', v: 0.38, oct: 4, pan: 0.25 }, { ins: 'pizz', bass: 'paso', v: 0.45, oct: 3 }] },
    V: { bars: 4, chords: 'Gm | Gm | Eb | D7', dv: 0.45, drums: { cascabel: 'x.x.x.x.x.x.x.x.', aro: '....x.......x...', bombo: 'x.......x.......' }, parts: [{ ins: 'pizz', arp: '0.1.2.1.3.2.1.2.', v: 0.48, oct: 3 }] },
    C: { bars: 8, chords: 'Eb | F | Gm | Gm | Cm | Cm | D7 | D7', dv: 0.4, drums: { cascabel: 'x...x...x...x...', triangulo: 'x...............' }, parts: [{ ins: 'violin', notes: 'g5h. bb5q | a5h f5h | g5h. d5q | bb4h. rq | eb5h. g5q | f5q eb5q d5q c5q | d5h f#5h | a5h. rq', v: 0.5, pan: -0.1, wet: 0.45 }, { ins: 'celesta', arp: '4.3.2.3.4.3.2.3.', v: 0.36, oct: 4, pan: 0.25 }, { ins: 'pizz', bass: 'paso', v: 0.45, oct: 3 }] },
  },
};

// ── Fuego: timbales y metales (original) ─────────────────────────────────────
const RIFF = "c2e' c2e' eb2e' c2e' f#2e' c2e' g2e' f#2e'";
const FUEGO: Song = {
  bpm: 108, beats: 4, gain: 0.85, room: 1.3, order: ['V', 'A', 'V', 'B', 'A'], segs: {
    V: { bars: 4, dv: 0.7, drums: { taiko: 'x...x.x.x...x...|x...x.x.x.x.x.x.', yunque: '....x.......x...' }, parts: [{ ins: 'fagot', notes: `${RIFF} | ${RIFF} | ${RIFF} | ${RIFF}`, v: 0.7 }, { ins: 'pizz', notes: `${RIFF} | ${RIFF} | ${RIFF} | ${RIFF}`, tr: 12, v: 0.4 }] },
    A: { bars: 8, chords: 'Cm | Cm | Db | Cm | Cm | Ab | Db | G7', dv: 0.7, drums: { taiko: 'x.....x.x.......', caja: '....x.......x.xx' }, parts: [{ ins: 'metal', notes: 'c4h. eb4q | g4h f#4h | f4q. eb4e db4h | c4w | c4h. eb4q | ab4h g4h | f4q eb4q db4q f4q | g4w', v: 0.62, wet: 0.4 }, { ins: 'tuba', bass: 'pedal', v: 0.7 }, { ins: 'cuerdas', comp: 'x.x.x.x.x.x.x.x.', v: 0.22, pan: 0.2 }] },
    B: { bars: 8, chords: 'Fm | Fm | Cm | Cm | Db | Db | G7 | G7', dv: 0.6, drums: { taiko: 'x.......x...x...', yunque: '............x...' }, parts: [{ ins: 'coro', notes: 'f3h ab3h | g3q. f3e ab3h | eb3h g3h | f#3q. eb3e g3h | db3h f3h | ab3q. g3e f3h | g3h b3h | d4h. rq', v: 0.75, wet: 0.5 }, { ins: 'pizz', arp: '0.2.0.2.0.2.0.2.', v: 0.5, oct: 2 }, { ins: 'clarinete', arp: '4.3.2.3.4.3.2.3.', v: 0.22, oct: 4, pan: 0.25 }] },
  },
};

// ── Lobo Feroz: «En la gruta del rey de la montaña», de Grieg (dominio público) ──
const G1 = "b2e' c#3e' d3e' e3e' f#3e' d3e' f#3q' | f3e' c#3e' f3q' e3e' c3e' e3q' | b2e' c#3e' d3e' e3e' f#3e' d3e' f#3e' b3e' | a3e' f#3e' d3e' f#3e' a3h", G2 = "f#3e' g#3e' a#3e' b3e' c#4e' a#3e' c#4q' | d4e' a#3e' d4q' c#4e' a#3e' c#4q' | f#3e' g#3e' a#3e' b3e' c#4e' a#3e' c#4q' | d4e' a#3e' d4q' c#4h", G = `${G1} | ${G2}`;
const Gb = "b1q' f#2q' b1q' f#2q' | b1q' f#2q' c2q' g2q' | b1q' f#2q' b1q' f#2q' | d2q' a2q' d2q' a2q' | f#2q' c#3q' f#2q' c#3q' | f#2q' d3q' f#2q' c#3q' | f#2q' c#3q' f#2q' c#3q' | f#2q' d3q' f#2q' c#3q'";
const JEFE: Song = {
  bpm: 112, beats: 4, gain: 0.95, room: 1.2, order: ['A', 'B', 'C', 'D'], segs: {
    A: { bars: 8, bpm: 104, dv: 0.3, drums: { aro: '....x.......x...' }, parts: [{ ins: 'fagot', notes: G, v: 0.8 }, { ins: 'pizz', notes: G, v: 0.5 }, { ins: 'pizz', notes: Gb, v: 0.45 }] },
    B: { bars: 8, bpm: 118, dv: 0.4, drums: { caja: '....x.......x...', bombo: 'x.......x.......' }, parts: [{ ins: 'clarinete', notes: G, tr: 12, v: 0.6 }, { ins: 'pizz', notes: G, tr: 12, v: 0.5, pan: 0.2 }, { ins: 'tuba', notes: Gb, v: 0.6 }, { ins: 'cuerdas', notes: G, v: 0.3, pan: -0.2 }] },
    C: { bars: 8, bpm: 134, dv: 0.6, drums: { caja: '..x...x...x...x.', bombo: 'x...x...x...x...', plato: 'x...............|................|................|................' }, parts: [{ ins: 'violin', notes: G, tr: 24, v: 0.5, pan: 0.2 }, { ins: 'metal', notes: G, tr: 12, v: 0.5 }, { ins: 'tuba', notes: Gb, v: 0.8 }, { ins: 'xilo', notes: G, tr: 24, v: 0.3, pan: 0.35 }] },
    D: { bars: 8, bpm: 156, dv: 0.8, drums: { caja: 'x.xxx.xxx.xxx.xx', bombo: 'x...x...x...x...', plato: 'x...............|................' }, parts: [{ ins: 'metal', notes: G, tr: 12, v: 0.62 }, { ins: 'violin', notes: G, tr: 24, v: 0.5, pan: 0.2 }, { ins: 'flautin', notes: G, tr: 36, v: 0.24, pan: 0.3 }, { ins: 'tuba', notes: Gb, v: 0.95 }, { ins: 'coro', notes: 'b2h f#3h | f3h e3h | b2h f#3h | a3w | f#3h c#4h | d4h c#4h | f#3h c#4h | d4h c#4h', v: 0.5 }] },
  },
};

// ── Cantina: vals de acordeón (original) ─────────────────────────────────────
const CANTINA: Song = {
  bpm: 138, beats: 3, gain: 0.8, sway: 0.012, order: ['A', 'B', 'A', 'C'], segs: {
    A: { bars: 16, chords: 'Gm | Gm | D7 | D7 | D7 | D7 | Gm | Gm | Gm | G7 | Cm | Cm | Cm | Gm | D7 | Gm', dv: 0.22, drums: { aro: '....x...x...' }, parts: [{ ins: 'acordeon', notes: 'd5q. c#5e d5q | bb4h g4q | c5q. b4e c5q | a4h. | f#4q a4q c5q | eb5h d5q | bb4h. | rq d5q g5q | g5q. f#5e g5q | f5h d5q | eb5q. d5e eb5q | c5h. | c5q eb5q g5q | d5h bb4q | a4q c5q f#4q | g4h.', v: 0.7 }, { ins: 'tuba', bass: 'vals', v: 0.55 }, { ins: 'guitarra', comp: '....x...x...', v: 0.42, pan: 0.25 }] },
    B: { bars: 16, chords: 'Bb | Bb | F7 | F7 | F7 | F7 | Bb | Bb | Eb | Eb | Bb | Bb | C7 | C7 | F7 | D7', dv: 0.25, drums: { aro: '....x...x...', triangulo: 'x...........|............' }, parts: [{ ins: 'violin', notes: 'f5q d5q bb4q | f5h. | eb5q c5q a4q | eb5h. | c5q d5q eb5q | g5h f5q | d5h. | rq bb4q d5q | g5q. f5e eb5q | bb4h. | f5q. eb5e d5q | bb4h. | e5q. d5e c5q | bb4h g4q | a4q c5q f5q | f#5h.', v: 0.6, pan: -0.1, wet: 0.35 }, { ins: 'acordeon', comp: '....x...x...', v: 0.24, pan: 0.2 }, { ins: 'tuba', bass: 'vals', v: 0.55 }] },
    C: { bars: 8, chords: 'Eb | Eb | Bb | Bb | A7 | A7 | D7 | D7', dv: 0.2, drums: { aro: '....x...x...' }, parts: [{ ins: 'silbido', notes: 'g5h bb5q | eb6h. | d6h c6q | bb5h. | c#6h bb5q | g5h. | f#5q a5q c6q | d6h.', v: 0.5, wet: 0.5 }, { ins: 'tuba', bass: 'vals', v: 0.5 }, { ins: 'guitarra', comp: '....x...x...', v: 0.4, pan: 0.25 }] },
  },
};

// ── Noticiario (original) ────────────────────────────────────────────────────
const NEWSREEL: Song = {
  bpm: 148, beats: 4, gain: 0.8, order: ['A', 'B'], segs: {
    A: { bars: 8, chords: 'C | G7 | C | G7 | F | C | D7 | G7', dv: 0.55, drums: { caja: 'x.x.x.xxx.x.x.xx', bombo: 'x.......x.......', plato: 'x...............|................|................|................' }, parts: [{ ins: 'metal', notes: "c5e' c5s c5s c5e' e5e' g5q. e5e | d5e' d5s d5s d5e' f5e' b5q. g5e | c6e' b5e' a5e' g5e' e5q g5q | f5e' e5e' d5e' c5e' b4q d5q | a5e' a5s a5s a5e' g5e' f5q. a5e | g5e' g5s g5s g5e' f5e' e5q. g5e | f#5e' a5e' d5e' f#5e' a5e' c6e' a5e' f#5e' | g5q' b5q' d6q' rq", tr: -12, v: 0.6 }, { ins: 'xilo', notes: "c5e' c5s c5s c5e' e5e' g5q. e5e | d5e' d5s d5s d5e' f5e' b5q. g5e | c6e' b5e' a5e' g5e' e5q g5q | f5e' e5e' d5e' c5e' b4q d5q | a5e' a5s a5s a5e' g5e' f5q. a5e | g5e' g5s g5s g5e' f5e' e5q. g5e | f#5e' a5e' d5e' f#5e' a5e' c6e' a5e' f#5e' | g5q' b5q' d6q' rq", v: 0.4, pan: 0.3 }, { ins: 'tuba', bass: 'marcha', v: 0.8 }, { ins: 'clarinete', comp: '..x...x...x...x.', v: 0.3, pan: -0.25 }] },
    B: { bars: 8, chords: 'Am | E7 | Am | C7 | F | C | G7 | C', dv: 0.45, drums: { caja: '....x.......x.x.', bombo: 'x.......x.......' }, parts: [{ ins: 'violin', notes: 'e5h c5q a4q | b4q. c5e d5h | c5q e5q a5q g5q | e5h. rq | f5q. e5e d5q c5q | e5q g5h e5q | d5q. c5e b4q d5q | c5h. rq', v: 0.55, pan: -0.15 }, { ins: 'tuba', bass: 'marcha', v: 0.7 }, { ins: 'xilo', arp: '0.2.3.2.4.3.2.3.', v: 0.26, oct: 5, pan: 0.3 }, { ins: 'clarinete', comp: '..x...x...x...x.', v: 0.28, pan: 0.2 }] },
  },
};

// ── Himnos de bolsillo: melodías de dominio público, arreglo propio ──────────
interface Tune { bpm: number; beats: number; chords: string; notes: string; bars: number; ins: InsId; two?: InsId; tr?: number; short: string; shortC: string; shortBars: number }
const TUNES: Record<string, Tune> = {
  // Bizet, «Carmen» (1875).
  espana: { bpm: 104, beats: 4, bars: 8, ins: 'metal', two: 'clarinete', tr: -12, chords: 'F | F | C7 F | Bb C7 | C7 | F | Am E7 | Am', notes: 'c5q d5e. c5s a4q a4q | a4e. g4s a4e. bb4s a4h | bb4q g4e. c5s a4h | f4q d4e. g4s c4h | g4h~ g4e d5e c5e bb4e | a4e g4e a4e bb4e a4h | e4q a4q a4q g#4e b4e | e5h. rq', short: 'c5q d5e. c5s a4q a4q | a4e. g4s a4e. bb4s a4h', shortC: 'F | F', shortBars: 2 },
  // Himno británico, anónimo (siglo XVIII).
  britania: { bpm: 100, beats: 3, bars: 14, ins: 'metal', two: 'trompa', chords: 'G | D7 | G | G | D7 | G | G | G | D7 | D7 | G | G | C D7 D7 | G', notes: 'g4q g4q a4q | f#4q. g4e a4q | b4q b4q c5q | b4q. a4e g4q | a4q g4q f#4q | g4h. | d5q d5q d5q | d5q. c5e b4q | c5q c5q c5q | c5q. b4e a4q | b4q c5e b4e a4e g4e | b4q. c5e d5q | e5e c5e b4q a4q | g4h.', short: 'g4q g4q a4q | f#4q. g4e a4q', shortC: 'G | D7', shortBars: 2 },
  // Rouget de Lisle (1792).
  francia: { bpm: 112, beats: 4, bars: 5, ins: 'metal', two: 'flautin', chords: 'G | G D | G | C D7 | G', notes: 'r=11 d4s d4e. d4s | g4q g4q a4q a4q | d5q. b4e g4e. g4s b4e. g4s | e4q c5h a4e. f#4s | g4h. rq', short: 'r=11 d4s d4e. d4s | g4q g4q a4q a4q | d5q. b4e g4h', shortC: 'G | G D | G', shortBars: 3 },
  // «Ach, du lieber Augustin», popular vienesa.
  alemania: { bpm: 150, beats: 3, bars: 8, ins: 'acordeon', two: 'tuba', chords: 'C | C | G7 | C | C | C | G7 | C', notes: 'g4q. a4e g4e f4e | e4q c4q c4q | d4q g3q g3q | e4q c4q c4q | g4q. a4e g4e f4e | e4q c4q c4q | d4q g3q g3q | c4h.', short: 'g4q. a4e g4e f4e | e4q c4q c4q | d4q g3q g3q | c4h.', shortC: 'C | C | G7 | C', shortBars: 4 },
  // «Yankee Doodle», popular.
  usa: { bpm: 116, beats: 4, bars: 8, ins: 'flautin', two: 'metal', chords: 'G D7 | G D7 | G C | D7 G | C | G | C | D7 G', notes: 'g4e g4e a4e b4e g4e b4e a4e d4e | g4e g4e a4e b4e g4q f#4q | g4e g4e a4e b4e c5e b4e a4e g4e | f#4e d4e e4e f#4e g4q g4q | e4e. f#4s e4e d4e e4e f#4e g4q | d4e. e4s d4e c4e b3q d4q | e4e. f#4s e4e d4e e4e f#4e g4e e4e | d4e g4e f#4e a4e g4q g4q', short: 'g4e g4e a4e b4e g4e b4e a4e d4e | g4e g4e a4e b4e g4q f#4q', shortC: 'G D7 | G D7', shortBars: 2 },
  // «Los remeros del Volga», popular; segunda parte propia.
  rusia: { bpm: 88, beats: 4, bars: 8, ins: 'coro', two: 'tuba', chords: 'Am | Am | Am | Am | Dm | Am | E7 | Am', notes: 'e3h c3q d3q | a2w | e3h c3q d3q | a2w | a3q. g3e f3q a3q | e3h. c3q | d3q c3q b2q g#2q | a2h. rq', short: 'e3h c3q d3q | a2w', shortC: 'Am | Am', shortBars: 2 },
  // Verdi, «Rigoletto» (1851).
  italia: { bpm: 132, beats: 3, bars: 8, ins: 'acordeon', two: 'violin', chords: 'C | G7 | G7 | C | C | G7 | G7 | C', notes: 'e5q e5q e5q | g5q. f5e d5q | d5q d5q d5q | f5q. e5e c5q | e5q e5q e5q | g5q. f5e d5q | d5q d5q d5q | f5q. e5e c5q', short: 'e5q e5q e5q | g5q. f5e d5q | d5q d5q d5q | f5q. e5e c5q', shortC: 'C | G7 | G7 | C', shortBars: 4 },
  // «La cucaracha», popular.
  mexico: { bpm: 150, beats: 4, bars: 9, ins: 'metal', two: 'violin', chords: 'F | F | F | F C7 | C7 | C7 | C7 | C7 | F', notes: 'r=10 c4e c4e c4e | f4q. a4e~ a4e c4e c4e c4e | f4q. a4e~ a4h | f4q f4e e4e e4e d4e d4e c4e~ | c4q. rq c4e c4e c4e | e4q. g4e~ g4e c4e c4e c4e | e4q. g4e~ g4h | c5q c5e d5e c5e bb4e a4e g4e | f4h. rq', short: 'r=10 c4e c4e c4e | f4q. a4e~ a4e c4e c4e c4e | f4q. a4e~ a4h', shortC: 'F | F | F', shortBars: 3 },
  // Grieg, «Peer Gynt» (1875).
  lobos: { bpm: 112, beats: 4, bars: 8, ins: 'fagot', two: 'pizz', chords: 'Bm | F C | Bm | D | F# | F# | F# | F#', notes: G, short: "b2e' c#3e' d3e' e3e' f#3e' d3e' f#3q' | f3e' c#3e' f3q' e3e' c3e' e3q'", shortC: 'Bm | F C', shortBars: 2 },
};
const waltz = (t: Tune): boolean => t.beats === 3;
function anthem(t: Tune): Song {
  const low = t.ins === 'coro' || t.ins === 'fagot';
  return { bpm: t.bpm, beats: t.beats, gain: 0.85, order: ['A', 'B'], segs: {
    A: { bars: t.bars, chords: t.chords, dv: 0.45, drums: waltz(t) ? { bombo: 'x...........', caja: '....x...x...' } : { bombo: 'x.......x.......', caja: SNARE }, parts: [{ ins: t.ins, notes: t.notes, tr: t.tr ?? 0, v: 0.7 }, { ins: 'tuba', bass: waltz(t) ? 'vals' : 'marcha', v: 0.75 }, { ins: 'trompa', comp: waltz(t) ? '....x...x...' : '....x.......x...', v: 0.34, pan: -0.2 }] },
    B: { bars: t.bars, chords: t.chords, dv: 0.6, drums: waltz(t) ? { bombo: 'x...........', caja: '....x...x.xx', plato: `x...........${'|............'.repeat(t.bars - 1)}` } : { bombo: 'x.......x.......', caja: SNARE, plato: `x...............${'|................'.repeat(t.bars - 1)}` }, parts: [{ ins: 'metal', notes: t.notes, tr: low ? 12 : t.ins === 'metal' ? t.tr ?? 0 : -12, v: 0.62 }, { ins: t.two === 'tuba' ? 'clarinete' : t.two ?? 'clarinete', notes: t.notes, tr: low ? 12 : 0, v: 0.45, pan: 0.2 }, { ins: 'flautin', notes: t.notes, tr: low ? 36 : 12, v: 0.3, pan: 0.3 }, { ins: 'tuba', bass: waltz(t) ? 'vals' : 'marcha', v: 0.85 }, { ins: 'trompa', comp: waltz(t) ? '....x...x...' : '....x.......x...', v: 0.36, pan: -0.2 }] },
  } };
}
const motif = (t: Tune): Song => ({ bpm: t.bpm * 1.08, beats: t.beats, once: true, gain: 0.95, order: ['A'], segs: { A: { bars: t.shortBars, chords: t.shortC, dv: 0.5, drums: waltz(t) ? { bombo: 'x...........', caja: '....x...x...' } : { bombo: 'x.......x.......', caja: '....x.......x.xx' }, parts: [{ ins: t.ins, notes: t.short, tr: t.tr ?? 0, v: 0.72 }, { ins: 'tuba', bass: waltz(t) ? 'vals' : 'marcha', v: 0.7 }] } } });

export const SONGS: Record<string, Song> = {
  menu: { bpm: 114, beats: 4, segs: MARCH, order: ['I', 'A', 'C', 'B', 'C', 'T'] },
  instruccion: { bpm: 104, beats: 4, segs: MARCH, order: ['T', 'A', 'B'], gain: 0.75 },
  final: { bpm: 118, beats: 4, segs: MARCH, order: ['I', 'C', 'B', 'C', 'T', 'C'] },
  campo: CAMPO, mar: MAR, monte: MONTE, arena: ARENA, nieve: NIEVE, fuego: FUEGO, jefe: JEFE, cantina: CANTINA, noticiario: NEWSREEL,
  // Marcha fúnebre de Chopin (1839).
  derrota: { bpm: 76, beats: 4, gain: 0.8, room: 1.4, order: ['A', 'B'], segs: {
    A: { bars: 4, chords: 'Bbm | Gb Bbm | Bbm | Gb Bbm', dv: 0.45, drums: { bombo: 'x.......x.......', caja: '............rr..' }, parts: [{ ins: 'trompa', notes: 'bb2q bb2e. bb2s bb2h | db3e. c3s c3e. bb2s bb2e. a2s bb2q | bb2q bb2e. bb2s bb2h | db3e. c3s c3e. bb2s bb2e. a2s bb2q', v: 0.75 }, { ins: 'tuba', notes: 'bb1h bb1h | gb1h bb1h | bb1h bb1h | gb1h bb1h', v: 0.7 }, { ins: 'sordina', notes: 'rw | rh. f4q | rw | rh. db4q', v: 0.35, pan: 0.2 }] },
    B: { bars: 4, chords: 'Db | Ab7 | Gb | Bbm', dv: 0.35, drums: { bombo: 'x.......x.......' }, parts: [{ ins: 'sordina', notes: 'f4q. gb4e ab4q f4q | eb4h. c4q | db4q. c4e bb3q gb3q | f3h. rq', v: 0.6 }, { ins: 'tuba', bass: 'marcha', v: 0.65 }, { ins: 'cuerdas', comp: 'o...............', v: 0.2 }] },
  } },
  j_gana: { bpm: 132, beats: 4, once: true, gain: 1, order: ['A'], segs: { A: { bars: 3, chords: 'C | F G7 | C', dv: 0.7, drums: { caja: 'x.xxx.x.x.x.x.rr|x.x.x.x.x.x.rrrr|x...............', bombo: 'x.......x.......|x.......x.......|x...............', plato: '................|................|x...............', oink: '................|................|........x.x.....' }, parts: [{ ins: 'metal', notes: "g4s' g4s' g4e' c5e' e5e' g5q. e5e | f5e' a5e' c6q b5e' g5e' d5e' g5e' | c5+e5+g5+c6h. rq", tr: -12, v: 0.75 }, { ins: 'flautin', notes: "g4s' g4s' g4e' c5e' e5e' g5q. e5e | f5e' a5e' c6q b5e' g5e' d5e' g5e' | c6h. rq", tr: 12, v: 0.4 }, { ins: 'tuba', bass: 'marcha', v: 0.8 }] } } },
  j_pierde: { bpm: 96, beats: 4, once: true, gain: 1, order: ['A'], segs: { A: { bars: 2, dv: 0.6, drums: { bombo: '................|x...............', gruny: '................|........x.......' }, parts: [{ ins: 'sordina', notes: 'eb4q d4q db4q rq | c4w', v: 0.8 }, { ins: 'tuba', notes: 'eb3q d3q db3q rq | c2w', v: 0.7 }] } } },
};
for (const [k, t] of Object.entries(TUNES)) { SONGS[`h_${k}`] = anthem(t); SONGS[`m_${k}`] = motif(t); }
export { TUNES };
