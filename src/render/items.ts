import * as THREE from 'three';
import type { WeaponId } from '../data/weapons';
import { Kit, type P3 } from './kit';
import { KIND, rigid, toGeometry } from './pig/body';
import { pigMaterial, pigUniforms } from './pig/material';
import { Skin, type V3 } from './pig/sculpt';

/** Modelo suelto: arma, proyectil, caja… Las armas tienen la culata en el origen y apuntan hacia −Z. */
export interface Item {
  geo: THREE.BufferGeometry;
  /** Dónde va la mano izquierda y dónde está la boca. */
  left?: V3;
  muzzle: V3;
}

const C = { wood: '#9a6238', dark: '#4e3322', light: '#c49a63', steel: '#5b6268', bright: '#a9b2b7', black: '#26262b', brass: '#dba83a', red: '#cf3a2b', green: '#5f7a45', olive: '#74753f', cream: '#f0e6cf', pink: '#f2a59a', yellow: '#eec23e', truffle: '#3a2a26' };

/** w: mate, m: metal, s: brillante (cristal, loza), g: luz propia. */
type Bench = { w: Kit; m: Kit; s: Kit };
type Make = (b: Bench) => { left?: V3; muzzle?: V3 } | void;

const HALF = Math.PI / 2;
/** Pieza de revolución tumbada a lo largo de −Z, desde z0 hacia delante. */
const along = (k: Kit, y: number, z0: number, prof: readonly (readonly [number, number])[], seg = 10, x = 0): Kit => k.in(x, y, z0, -HALF, 0, 0, () => k.lathe(prof, seg));
const barrel = (k: Kit, y: number, z0: number, len: number, r: number, seg = 10, x = 0): Kit => along(k, y, z0, [[0, 0], [r, 0], [r, len - 0.004], [r * 0.62, len], [r * 0.6, len - 0.03], [0, len - 0.03]], seg, x);
const stock = (w: Kit, col: string, len = 0.3, h = 0.075): void => {
  w.color(col).loft([[0.02, 0.0], [-0.02, 0.03], [-0.05, len * 0.55], [-0.062, len]].map(([y, z], i) => { const hh = h * [0.5, 0.52, 0.8, 1.15][i]! * 0.5, ww = 0.027 + i * 0.003; return Array.from({ length: 9 }, (_, j) => { const a = (j / 8) * Math.PI * 2; return [Math.cos(a) * ww, y! + Math.sin(a) * hh, z!] as P3; }); }));
  w.in(0, -0.062, len, 0, 0, 0, () => w.ball(0.034, h * 0.57, 0.012, 1));
};
const grip = (w: Kit, col: string, x = 0, z = 0.02, tilt = 0.35): void => { w.color(col).in(x, -0.115, z + 0.03, tilt, 0, 0, () => w.box(0.045, 0.13, 0.06, 0.016)); };
const guard = (m: Kit): void => { m.color(C.steel).tube([[0, -0.01, -0.06], [0, -0.055, -0.05], [0, -0.058, -0.01], [0, -0.02, 0.012]], 0.007, 0.007, 4); };

const rifle = (b: Bench, len: number, o: { wood?: string; fore?: boolean; r?: number } = {}): void => {
  const { w, m } = b;
  stock(w, o.wood ?? C.wood);
  w.color(o.wood ?? C.wood).in(0, -0.012, -0.24, 0, 0, 0, () => w.box(0.052, 0.058, 0.46, 0.02));
  m.color(C.steel).in(0, 0.012, -0.06, 0, 0, 0, () => m.box(0.05, 0.05, 0.2, 0.012));
  barrel(m, 0.045, -0.14, len, o.r ?? 0.0165);
  guard(m);
  m.color(C.bright).in(0.045, 0.045, 0.0, 0, 0, -0.5, () => m.box(0.05, 0.014, 0.014, 0.004)).in(0.072, 0.03, 0, 0, 0, 0, () => m.ball(0.015, 0.015, 0.015, 1));
};

const W: Partial<Record<WeaponId, Make>> = {
  bayoneta: (b) => {
    rifle(b, 0.56);
    b.m.color('#d8dee1').in(0, 0.028, -0.7, -HALF, 0, 0, () => b.m.lathe([[0.017, 0], [0.02, 0.05], [0.013, 0.24], [0, 0.32]], 4, false, 0.4));
    return { left: [0, -0.02, -0.32], muzzle: [0, 0.045, -0.98] };
  },
  pezunazo: ({ w, m }) => {
    w.color(C.red).in(0.01, 0, -0.06, 0, 0, 0, () => w.blob(0.105, 0.1, 0.12, 0.05, 2, 2)); w.in(-0.075, 0.03, -0.05, 0, 0, 0.5, () => w.ball(0.045, 0.05, 0.075, 1));
    w.color(C.cream).in(0.01, -0.0, 0.06, HALF, 0, 0, () => w.lathe([[0.07, -0.02], [0.082, 0], [0.08, 0.05], [0.066, 0.06]], 12, true)); m.color(C.brass); for (let i = 0; i < 4; i++) m.in(-0.045 + i * 0.036, 0.045, -0.165, 0, 0, 0, () => m.ball(0.017, 0.017, 0.014, 1));
    return { muzzle: [0, 0, -0.2] };
  },
  cuchillo: ({ w, m }) => {
    w.color(C.dark).in(0, 0, 0.05, -HALF, 0, 0, () => w.lathe([[0.018, 0], [0.026, 0.02], [0.021, 0.08], [0.024, 0.13]], 8, true));
    m.color('#dfe5e8').in(0, 0.006, -0.08, 0, 0, 0, () => m.loft([[-0.02, 0.022, 0], [-0.016, 0.022, -0.2], [-0.002, 0.02, -0.34], [0.014, 0.016, -0.4]].map(([lo, hi, z]) => [[0.001, hi!, z!], [0.0055, 0, z!], [0.001, lo!, z!], [-0.0055, 0, z!], [0.001, hi!, z!]] as P3[])));
    m.color(C.brass).in(0, 0, -0.08, 0, 0, 0, () => m.ball(0.024, 0.032, 0.012, 1));
    return { muzzle: [0, 0, -0.45] };
  },
  sable: ({ w, m }) => {
    w.color(C.black).in(0, 0, 0.06, -HALF, 0, 0, () => w.lathe([[0.017, 0], [0.024, 0.03], [0.02, 0.13]], 8, true));
    m.color(C.brass).tube([[0, 0.02, -0.08], [0, -0.06, -0.06], [0, -0.066, 0.02], [0, -0.012, 0.075]], 0.009, 0.009, 5).in(0, 0, -0.075, 0, 0, 0, () => m.ball(0.036, 0.05, 0.011, 1));
    m.color('#e6ebee').loft([0, 0.15, 0.3, 0.45, 0.6, 0.72].map((f) => { const y = 0.16 * f * f, h = 0.021 * (1 - f * 0.7) + 0.001; return [[0.001, y + h, -0.08 - f], [0.005, y, -0.08 - f], [0.001, y - h, -0.08 - f], [-0.005, y, -0.08 - f], [0.001, y + h, -0.08 - f]] as P3[]; }));
    return { muzzle: [0, 0.05, -0.8] };
  },
  picana: ({ w, m, s }) => {
    w.color(C.yellow).in(0, 0, 0.1, -HALF, 0, 0, () => w.lathe([[0.026, 0], [0.032, 0.02], [0.028, 0.22], [0.022, 0.26]], 10, true)); w.color(C.black); for (let i = 0; i < 3; i++) w.in(0, 0, 0.05 - i * 0.05, HALF, 0, 0, () => w.tubeRing(0.031, 0.007, 10, 4));
    m.color(C.steel); barrel(m, 0, -0.15, 0.42, 0.014); m.color(C.brass); for (const x of [-1, 1]) m.tube([[0, 0, -0.55], [x * 0.03, 0, -0.6], [x * 0.03, 0, -0.68]], 0.009, 0.007, 5); s.glow(1).color('#8fe3ff').in(0, 0, -0.64, 0, 0, 0, () => s.ball(0.017, 0.017, 0.017, 1)).glow(0);
    return { muzzle: [0, 0, -0.7] };
  },
  pistola: ({ w, m }) => {
    grip(w, C.wood, 0, 0.0, 0.3); m.color(C.steel).in(0, -0.004, -0.11, 0, 0, 0, () => m.box(0.046, 0.06, 0.26, 0.012)); barrel(m, 0.028, -0.2, 0.1, 0.016); m.color(C.bright).in(0, 0.055, 0.0, 0, 0, 0, () => m.box(0.014, 0.022, 0.03, 0.005)); m.in(0, 0.05, -0.22, 0, 0, 0, () => m.box(0.008, 0.018, 0.016, 0.003)); guard(m);
    return { muzzle: [0, 0.028, -0.31] };
  },
  fusil: (b) => { rifle(b, 0.56); return { left: [0, -0.02, -0.32], muzzle: [0, 0.045, -0.71] }; },
  rafaga: (b) => {
    const { w, m } = b; stock(w, C.dark, 0.26, 0.07); grip(w, C.dark); m.color(C.steel).in(0, -0.01, -0.13, 0, 0, 0, () => m.box(0.058, 0.08, 0.34, 0.014)); w.color(C.dark).in(0, -0.02, -0.36, 0, 0, 0, () => w.box(0.056, 0.062, 0.2, 0.02)); m.color(C.black).in(0, -0.2, -0.17, -0.25, 0, 0, () => m.box(0.036, 0.2, 0.075, 0.012)); m.color(C.steel); barrel(m, 0.035, -0.44, 0.22, 0.016); m.in(0, 0.07, -0.1, 0, 0, 0, () => m.box(0.02, 0.035, 0.12, 0.006));
    return { left: [0, -0.025, -0.36], muzzle: [0, 0.035, -0.67] };
  },
  ametralladora: (b) => {
    const { w, m } = b; stock(w, C.wood, 0.24, 0.075); grip(w, C.wood); grip(w, C.wood, 0, -0.38, 0.1); m.color(C.steel).in(0, -0.01, -0.14, 0, 0, 0, () => m.box(0.066, 0.085, 0.34, 0.014)); barrel(m, 0.032, -0.3, 0.38, 0.022); for (let i = 0; i < 7; i++) m.in(0, 0.032, -0.36 - i * 0.03, HALF, 0, 0, () => m.tubeRing(0.027, 0.006, 10, 4));
    m.color(C.black).in(0, -0.1, -0.24, 0, 0, HALF, () => m.in(0, -0.045, 0, 0, 0, 0, () => m.cyl(0.095, 0.095, 0.09, 16, 0.012))); m.color(C.brass).in(0, -0.1, -0.24, 0, 0, HALF, () => m.in(0, -0.052, 0, 0, 0, 0, () => m.cyl(0.03, 0.03, 0.104, 10)));
    return { left: [0, -0.06, -0.4], muzzle: [0, 0.032, -0.69] };
  },
  ametralladora_pesada: (b) => {
    const { w, m } = b; grip(w, C.dark, 0, 0.05); m.color(C.olive).in(0, -0.03, -0.12, 0, 0, 0, () => m.box(0.1, 0.12, 0.38, 0.02)); m.color(C.steel); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; barrel(m, 0.03 + Math.sin(a) * 0.036, -0.3, 0.46, 0.014, 7, Math.cos(a) * 0.036); } m.color(C.black).in(0, 0.03, -0.4, -HALF, 0, 0, () => m.cyl(0.062, 0.062, 0.03, 14)); m.in(0, 0.03, -0.66, -HALF, 0, 0, () => m.cyl(0.06, 0.06, 0.03, 14));
    m.color(C.steel).tube([[0, 0.09, 0.0], [0, 0.15, -0.05], [0, 0.15, -0.2], [0, 0.09, -0.25]], 0.014, 0.014, 6); m.color(C.brass); for (let i = 0; i < 8; i++) m.in(0.075 + Math.sin(i * 0.3) * 0.05, -0.02 - i * 0.035, -0.1, 0, 0, HALF, () => m.cyl(0.013, 0.007, 0.06, 6));
    return { left: [0, 0.15, -0.13], muzzle: [0, 0.03, -0.76] };
  },
  escopeta: (b) => {
    const { w, m } = b; stock(w, C.wood, 0.3, 0.08); m.color(C.steel).in(0, 0, -0.06, 0, 0, 0, () => m.box(0.06, 0.064, 0.17, 0.014)); for (const x of [-0.019, 0.019]) barrel(m, 0.04, -0.13, 0.5, 0.0195, 10, x); w.color(C.wood).in(0, -0.012, -0.28, 0, 0, 0, () => w.box(0.066, 0.042, 0.22, 0.018)); guard(m);
    return { left: [0, -0.02, -0.3], muzzle: [0, 0.04, -0.64] };
  },
  trabuco: (b) => {
    const { w, m } = b; stock(w, C.dark, 0.26, 0.085); w.color(C.dark).in(0, -0.015, -0.18, 0, 0, 0, () => w.box(0.06, 0.055, 0.32, 0.022)); m.color(C.brass); along(m, 0.04, -0.08, [[0, 0], [0.027, 0], [0.026, 0.2], [0.032, 0.32], [0.066, 0.46], [0.072, 0.475], [0.056, 0.46], [0.02, 0.36], [0, 0.35]], 14); m.color(C.steel).in(0.032, 0.045, -0.02, 0, 0, 0, () => m.box(0.02, 0.05, 0.05, 0.006)); m.in(0.034, 0.09, 0.0, 0.5, 0, 0, () => m.ball(0.013, 0.03, 0.013, 1)); guard(m);
    return { left: [0, -0.02, -0.27], muzzle: [0, 0.04, -0.56] };
  },
  precision: (b) => {
    rifle(b, 0.74, { wood: '#6d4327', r: 0.018 }); const { m, s } = b; m.color(C.black); along(m, 0.112, 0.06, [[0, 0], [0.03, 0], [0.03, 0.05], [0.02, 0.08], [0.02, 0.2], [0.036, 0.25], [0.036, 0.31], [0, 0.31]], 12); for (const z of [-0.03, -0.12]) m.in(0, 0.05, z, 0, 0, 0, () => m.box(0.018, 0.05, 0.02, 0.004)); s.color('#8fd0ff').in(0, 0.112, -0.252, HALF, 0, 0, () => s.cyl(0.031, 0.031, 0.008, 12));
    return { left: [0, -0.02, -0.34], muzzle: [0, 0.045, -0.89] };
  },
  dardo_siesta: (b) => {
    const { w, m, s } = b; stock(w, '#5c6f8f', 0.28, 0.07); w.color('#5c6f8f').in(0, -0.012, -0.22, 0, 0, 0, () => w.box(0.05, 0.05, 0.38, 0.02)); m.color(C.bright); barrel(m, 0.04, -0.06, 0.56, 0.015); guard(m); s.color('#9fc6ff').in(0, 0.085, -0.02, -HALF, 0, 0, () => s.cyl(0.026, 0.026, 0.15, 10)); w.color('#ff7a59').in(0, 0.04, -0.62, HALF, 0, 0, () => w.cone(0.026, 0.08, 6));
    return { left: [0, -0.02, -0.3], muzzle: [0, 0.04, -0.64] };
  },
  dardo_medico: (b) => {
    const { w, m, s } = b; stock(w, C.cream, 0.26, 0.07); w.color(C.cream).in(0, -0.012, -0.2, 0, 0, 0, () => w.box(0.054, 0.054, 0.36, 0.02)); m.color(C.bright); barrel(m, 0.045, -0.04, 0.5, 0.027); guard(m); w.color('#3f9f63').in(0, -0.0, -0.18, 0, 0, 0, () => { w.box(0.06, 0.05, 0.016, 0.003); w.box(0.06, 0.016, 0.05, 0.003); }); s.color('#ffd9e0').in(0, 0.045, -0.56, 0, 0, 0, () => s.ball(0.021, 0.021, 0.045, 1));
    return { left: [0, -0.02, -0.3], muzzle: [0, 0.045, -0.6] };
  },
  lanzallamas: (b) => {
    const { w, m, s } = b; grip(w, C.black); m.color(C.red).in(0, -0.005, 0.08, -HALF, 0, 0, () => m.lathe([[0, 0], [0.05, 0.02], [0.056, 0.05], [0.056, 0.24], [0.05, 0.27], [0, 0.29]], 14, true)); m.color(C.steel); barrel(m, 0.0, -0.2, 0.42, 0.021); along(m, 0, -0.58, [[0, 0], [0.03, 0], [0.046, 0.08], [0.04, 0.085], [0.02, 0.05], [0, 0.05]], 12); m.color(C.brass).tube([[0, 0.05, -0.1], [0, 0.11, -0.2], [0, 0.07, -0.42], [0, 0.03, -0.58]], 0.009, 0.009, 5); w.color(C.black).tube([[0, -0.02, 0.08], [-0.02, -0.14, 0.16], [-0.12, -0.2, 0.22]], 0.017, 0.017, 6); s.glow(1).color('#ffb03a').in(0, 0.055, -0.64, 0, 0, 0, () => s.ball(0.014, 0.024, 0.014, 1)).glow(0); grip(w, C.black, 0, -0.34, 0);
    return { left: [0, -0.06, -0.33], muzzle: [0, 0, -0.68] };
  },
  bazuca: (b) => {
    const { w, m } = b; m.color(C.olive).in(0, 0.09, 0.36, -HALF, 0, 0, () => m.lathe([[0.066, 0], [0.09, -0.015], [0.092, 0.02], [0.07, 0.07], [0.07, 0.86], [0.084, 0.9], [0.084, 0.96], [0.064, 0.96], [0.058, 0.6]], 16)); m.color(C.yellow); for (const z of [0.12, -0.42]) m.in(0, 0.09, z, HALF, 0, 0, () => m.tubeRing(0.0715, 0.006, 16, 4)); grip(w, C.wood); grip(w, C.wood, 0, -0.28, 0); m.color(C.steel).in(0.078, 0.13, -0.18, 0, 0, 0, () => m.box(0.012, 0.075, 0.05, 0.004)); m.color(C.black).in(0, 0.09, -0.44, HALF, 0, 0, () => m.cyl(0.056, 0.056, 0.02, 14)); w.color(C.dark).in(0, 0.005, 0.18, 0, 0, 0, () => w.box(0.08, 0.035, 0.2, 0.012));
    return { left: [0, -0.06, -0.28], muzzle: [0, 0.09, -0.62] };
  },
  mortero: (b) => {
    const { w, m } = b; m.color('#4f5a52').in(0, 0.09, 0.26, -HALF, 0, 0, () => m.lathe([[0, 0], [0.09, 0.0], [0.1, 0.03], [0.088, 0.07], [0.088, 0.56], [0.104, 0.6], [0.104, 0.65], [0.08, 0.65], [0.076, 0.3]], 16)); m.color(C.brass); for (const z of [0.1, -0.2]) m.in(0, 0.09, z, HALF, 0, 0, () => m.tubeRing(0.09, 0.008, 16, 4)); grip(w, C.dark); grip(w, C.dark, 0, -0.22, 0);
    return { left: [0, -0.06, -0.22], muzzle: [0, 0.09, -0.4] };
  },
  lanzacohetes: (b) => {
    const { w, m } = b; m.color('#5e6d48').in(0, 0.03, 0.02, 0, 0, 0, () => m.box(0.24, 0.22, 0.72, 0.025)); m.color(C.black); for (const x of [-0.058, 0.058]) for (const y of [0.085, 0.195]) { barrel(m, y, 0.36, 0.76, 0.045, 12, x); } m.color(C.red); for (const x of [-0.058, 0.058]) for (const y of [0.085, 0.195]) m.in(x, y, -0.35, -HALF, 0, 0, () => m.lathe([[0.034, 0], [0, 0.055]], 8)); grip(w, C.black); grip(w, C.black, 0, -0.22, 0); m.color(C.yellow).in(0, 0.12, 0.16, 0, 0, 0, () => m.box(0.246, 0.045, 0.05, 0.004));
    return { left: [0, -0.06, -0.22], muzzle: [0, 0.14, -0.42] };
  },
  lanzagranadas: (b) => {
    const { w, m } = b; stock(w, C.dark, 0.26, 0.075); grip(w, C.dark); m.color(C.olive).in(0, 0.0, -0.06, 0, 0, 0, () => m.box(0.05, 0.06, 0.2, 0.012)); m.color(C.steel).in(0, 0.035, -0.12, -HALF, 0, 0, () => m.cyl(0.085, 0.085, 0.14, 12, 0.014)); m.color(C.black); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; m.in(Math.cos(a) * 0.052, 0.035 + Math.sin(a) * 0.052, -0.262, HALF, 0, 0, () => m.cyl(0.02, 0.02, 0.01, 8)); } m.color(C.olive); barrel(m, 0.075, -0.24, 0.3, 0.036, 12); w.color(C.dark).in(0, -0.02, -0.38, 0, 0, 0, () => w.box(0.05, 0.05, 0.16, 0.018));
    return { left: [0, -0.02, -0.38], muzzle: [0, 0.075, -0.55] };
  },
  pala: (b) => {
    b.w.color(C.light).in(0, 0, 0.32, -HALF, 0, 0, () => b.w.cyl(0.019, 0.019, 0.8, 8)); b.w.in(0, 0, 0.33, 0, 0, HALF, () => b.w.in(0, -0.06, 0, 0, 0, 0, () => b.w.cyl(0.018, 0.018, 0.12, 8)));
    b.m.color(C.bright).loft([[0.05, -0.44], [0.092, -0.5], [0.095, -0.62], [0.06, -0.7], [0.012, -0.735]].map(([w, z]) => [-1, -0.5, 0, 0.5, 1].map((e) => [e * w!, 0.022 * e * e, z!] as P3)), false, true); b.m.in(0, 0, -0.4, -HALF, 0, 0, () => b.m.cyl(0.026, 0.02, 0.1, 8));
    return { left: [0, 0, -0.26], muzzle: [0, 0, -0.73] };
  },
  bocata: ({ w }) => {
    w.color('#d29a4e').in(0, 0.035, -0.04, 0, 0, 0, () => w.ball(0.062, 0.05, 0.19)); w.in(0, -0.03, -0.04, 0, 0, 0, () => w.ball(0.062, 0.044, 0.188)); w.color('#c4483a').in(0, 0.008, -0.04, 0, 0, 0, () => w.ball(0.071, 0.016, 0.18, 1)); w.color('#7fae4a').in(0.0, -0.006, -0.04, 0, 0, 0, () => w.blob(0.078, 0.012, 0.185, 0.2, 6, 2)); w.color('#a9702f'); for (let i = 0; i < 4; i++) w.in(0, 0.083, -0.16 + i * 0.08, 0, 0.5, 0, () => w.box(0.07, 0.007, 0.014, 0.003)); w.color(C.cream).in(0, -0.012, 0.09, HALF, 0, 0, () => w.lathe([[0.078, -0.07], [0.082, 0], [0.05, 0.09]], 10, true));
  },
};

/** Botella, lata o bomba de gas con su color. */
const gas = (label: string, cap: string, mark: 'x' | 'z' | 'cuerno'): Make => ({ w, m, s }) => {
  s.color(label).lathe([[0, -0.12], [0.068, -0.12], [0.075, -0.105], [0.075, 0.06], [0.05, 0.1], [0.028, 0.115], [0.028, 0.14], [0, 0.14]], 14, true); m.color(cap).in(0, 0.13, 0, 0, 0, 0, () => m.cyl(0.036, 0.034, 0.035, 10)); m.color(C.bright).tube([[0.02, 0.16, 0], [0.07, 0.14, 0], [0.085, 0.06, 0]], 0.008, 0.008, 4);
  w.color(C.cream).lathe([[0.0765, -0.07], [0.0775, 0.03]], 14); w.color('#2a2320');
  if (mark === 'z') for (const [y, l] of [[0.012, 0.045], [-0.052, 0.045]] as const) w.in(0, y, -0.078, 0, 0, 0, () => w.box(l, 0.011, 0.008, 0.002)); if (mark === 'z') w.in(0, -0.02, -0.078, 0, 0, -0.62, () => w.in(0, -0.032, 0, 0, 0, 0, () => w.box(0.011, 0.064, 0.008, 0.002)));
  if (mark === 'x') for (const r of [0.7, -0.7]) w.in(0, -0.02, -0.078, 0, 0, r, () => w.in(0, -0.032, 0, 0, 0, 0, () => w.box(0.013, 0.064, 0.008, 0.002)));
  if (mark === 'cuerno') for (const x of [-1, 1]) w.tube([[x * 0.008, -0.045, -0.078], [x * 0.034, -0.025, -0.078], [x * 0.03, 0.012, -0.078]], 0.0085, 0.003, 5);
};
const mineTop = (body: string, k: number): Make => ({ m, s }) => {
  m.color(body).lathe([[0, 0], [0.19, 0], [0.21, 0.03], [0.2, 0.075], [0.13, 0.1], [0, 0.105]], 18, true); m.color(C.steel).in(0, 0.095, 0, 0, 0, 0, () => m.cyl(0.075, 0.07, 0.03, 14)); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; m.in(Math.cos(a) * 0.15, 0.085, Math.sin(a) * 0.15, 0, 0, 0, () => m.cyl(0.012, 0.008, 0.035 * k, 6)); } s.glow(1).color('#ff4030').in(0, 0.128, 0, 0, 0, 0, () => s.ball(0.024, 0.016, 0.024, 1)).glow(0);
};
const feathers = (k: Kit, col: string, z: number, r: number, n = 4): void => { k.color(col); for (let i = 0; i < n; i++) k.in(0, 0, z, 0, 0, (i / n) * Math.PI * 2, () => k.quad([0, r * 0.3, -0.06], [0, r * 0.3, 0.05], [0, r, 0.07], [0, r, 0.0])); };

/** Proyectiles y objetos: centrados en su punto medio; los que vuelan miran hacia −Z. */
const P: Record<string, Make> = {
  cohete: ({ m }) => { m.color(C.olive); along(m, 0, 0.2, [[0, 0], [0.036, 0], [0.055, 0.03], [0.055, 0.28]], 12); m.color(C.red); along(m, 0, -0.08, [[0.055, 0], [0.05, 0.07], [0.0, 0.17]], 12); m.color(C.yellow).in(0, 0, -0.06, HALF, 0, 0, () => m.tubeRing(0.056, 0.007, 12, 4)); feathers(m, C.red, 0.16, 0.13); },
  granada: ({ m, w }) => { m.color('#54683a'); for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) { const a = ((i + (r % 2) * 0.5) / 8) * Math.PI * 2, e = -0.95 + r * 0.63, q = Math.cos(e) * 0.066; m.in(Math.cos(a) * q, Math.sin(e) * 0.085, Math.sin(a) * q, 0, 0, 0, () => m.ball(0.028, 0.026, 0.028, 1)); } m.ball(0.07, 0.088, 0.07, 1); m.color(C.bright).in(0, 0.08, 0, 0, 0, 0, () => m.cyl(0.026, 0.024, 0.045, 8)); m.tube([[0, 0.12, 0], [0.05, 0.11, 0], [0.085, 0.04, 0], [0.088, -0.02, 0]], 0.0095, 0.0075, 5); m.color(C.brass).in(-0.045, 0.108, 0, HALF, 0, 0, () => m.tubeRing(0.026, 0.005, 10, 4)); void w; },
  racimo: ({ m }) => { m.color('#8a4a9a').ball(0.075, 0.075, 0.075, 2); m.color(C.brass); for (let i = 0; i < 12; i++) { const y = 1 - (i / 11) * 2, r = Math.sqrt(1 - y * y), a = i * 2.4; m.in(Math.cos(a) * r * 0.075, y * 0.075, Math.sin(a) * r * 0.075, 0, 0, 0, () => m.ball(0.022, 0.022, 0.022, 1)); } m.color(C.bright).in(0, 0.085, 0, 0, 0, 0, () => m.cyl(0.024, 0.02, 0.05, 8)); },
  petardo: ({ w, s }) => { w.color(C.red).lathe([[0, -0.17], [0.075, -0.17], [0.08, -0.155], [0.08, 0.13], [0.07, 0.145], [0, 0.145]], 14); w.color(C.yellow); for (const y of [-0.12, 0.09]) w.in(0, y, 0, 0, 0, 0, () => w.lathe([[0.0815, 0], [0.0815, 0.028]], 14)); w.in(0, -0.02, -0.08, HALF, 0, 0, () => w.lathe([[0.045, 0], [0.0, 0.006]], 5)); w.color(C.cream).tube([[0, 0.14, 0], [0.02, 0.19, 0], [-0.005, 0.235, 0.01]], 0.008, 0.007, 5); s.glow(1).color('#ffcf5a').in(-0.005, 0.24, 0.01, 0, 0, 0, () => s.ball(0.02, 0.026, 0.02, 1)).glow(0); },
  bote: ({ m, w }) => { m.color(C.bright).lathe([[0, -0.1], [0.062, -0.1], [0.066, -0.09], [0.062, -0.08], [0.062, 0.08], [0.066, 0.09], [0.062, 0.1], [0, 0.095]], 14); w.color('#4a7f9f').lathe([[0.0635, -0.06], [0.0635, 0.06]], 14); w.color(C.cream).in(0, 0.0, -0.064, 0, 0, 0, () => w.ball(0.03, 0.022, 0.006, 1)); m.color(C.steel); for (let i = 0; i < 7; i++) m.in(Math.cos(i * 0.9) * 0.032, 0.09, Math.sin(i * 0.9) * 0.032, Math.cos(i) * 0.4, 0, Math.sin(i) * 0.4, () => m.cyl(0.006, 0.006, 0.07, 5)); },
  clavo: ({ m }) => { m.color(C.bright); along(m, 0, 0.05, [[0.02, 0], [0.02, 0.01], [0.007, 0.012], [0.007, 0.09], [0, 0.11]], 6); },
  queso: ({ w, s }) => { s.color('#d2382a').ball(0.32, 0.3, 0.32, 3); w.color('#f4cf5a').in(0, 0.03, -0.17, 0.2, 0.2, 0, () => w.ball(0.17, 0.2, 0.17, 2)); w.color('#d9a93a'); for (const [x, y] of [[-0.05, 0.08], [0.06, 0.02], [-0.02, -0.06]] as const) w.in(x, y + 0.03, -0.33, 0, 0, 0, () => w.ball(0.03, 0.03, 0.018, 1)); w.color(C.cream).in(0, 0.3, 0, 0, 0, 0, () => w.tube([[0, 0, 0], [0.015, 0.05, 0], [0, 0.09, 0]], 0.012, 0.01, 5)); },
  gas_mostaza: gas('#e2b32c', '#3a2f1c', 'x'), gas_siesta: gas('#7fa8d8', '#2c4a70', 'z'), gas_locura: gas('#d8453a', '#f4efe2', 'cuerno'),
  olla: ({ m, w }) => { m.color('#b8483a').lathe([[0, -0.11], [0.12, -0.11], [0.14, -0.08], [0.145, 0.08], [0.152, 0.09]], 18, true); w.color('#e9b64a').in(0, 0.055, 0, 0, 0, 0, () => w.cyl(0.138, 0.138, 0.012, 16)); w.color('#e2782c'); for (let i = 0; i < 4; i++) w.in(Math.cos(i * 1.7) * 0.075, 0.07, Math.sin(i * 1.7) * 0.075, 0, 0, 0, () => w.ball(0.026, 0.017, 0.026, 1)); m.color(C.black); for (const x of [-1, 1]) m.tube([[x * 0.145, 0.05, -0.035], [x * 0.19, 0.06, -0.02], [x * 0.19, 0.06, 0.02], [x * 0.145, 0.05, 0.035]], 0.013, 0.013, 5); },
  mortero: ({ m }) => { m.color('#4f5a52'); along(m, 0, 0.17, [[0, 0], [0.026, 0], [0.026, 0.09], [0.07, 0.17], [0.074, 0.25]], 14); m.color(C.yellow); along(m, 0, -0.08, [[0.074, 0], [0.056, 0.08], [0, 0.14]], 14); feathers(m, '#3f4842', 0.12, 0.075, 6); },
  chorizo: ({ w }) => { w.color('#b5392a').tube([[-0.13, 0.03, 0], [-0.075, -0.012, 0], [0, -0.026, 0], [0.075, -0.012, 0], [0.13, 0.03, 0]], 0.042, 0.042, 8); for (const x of [-1, 1]) { w.in(x * 0.135, 0.034, 0, 0, 0, 0, () => w.ball(0.042, 0.04, 0.042, 1)); w.color(C.cream).tube([[x * 0.17, 0.055, 0], [x * 0.21, 0.085, 0.01]], 0.006, 0.006, 4).color('#b5392a'); } w.color('#f0c8b4'); for (let i = 0; i < 9; i++) w.in(-0.1 + i * 0.025, -0.02 + Math.abs(i - 4) * 0.008 + (i % 2) * 0.03, -0.036, 0, 0, 0, () => w.ball(0.009, 0.007, 0.006, 0)); },
  ascua: ({ s }) => { s.glow(1).color('#ff7a1e').blob(0.075, 0.065, 0.075, 0.25, 3, 1).glow(0); },
  bolita: ({ m }) => { m.color(C.steel).ball(0.075, 0.075, 0.075, 1); m.color(C.red).in(0, 0, 0, 0, 0, 0, () => m.lathe([[0.076, -0.013], [0.077, 0.013]], 10)); },
  hucha: ({ s, m }) => {
    s.color('#f29aa0').in(0, 0, 0.02, 0, 0, 0, () => s.ball(0.24, 0.21, 0.29, 3)); s.in(0, 0.02, -0.27, HALF, 0, 0, () => s.cyl(0.085, 0.085, 0.09, 14)); s.color('#a8505a'); for (const x of [-1, 1]) s.in(x * 0.032, 0.02, -0.32, 0, 0, 0, () => s.ball(0.014, 0.022, 0.01, 1)); s.color('#1b1214'); for (const x of [-1, 1]) s.in(x * 0.1, 0.1, -0.225, 0, 0, 0, () => s.ball(0.024, 0.03, 0.018, 1)); s.color('#f29aa0'); for (const x of [-1, 1]) { s.in(x * 0.13, 0.17, -0.12, 0.3, 0, -x * 0.5, () => s.lathe([[0.055, 0], [0.035, 0.06], [0, 0.1]], 7, true, 0.4)); for (const z of [-0.13, 0.17]) s.in(x * 0.12, -0.23, z, 0, 0, 0, () => s.cyl(0.05, 0.055, 0.1, 9)); }
    s.color('#6d2f38').in(0, 0.208, 0.02, 0, 0, 0, () => s.box(0.03, 0.012, 0.13, 0.003)); m.color(C.bright); for (const x of [-1, 1]) m.in(x * 0.24, 0.02, 0.1, 0, 0, x * 0.1, () => m.box(0.26, 0.018, 0.16, 0.006)); for (const x of [-1, 1]) m.in(x * 0.1, -0.02, 0.3, -HALF, 0, 0, () => m.lathe([[0.055, -0.06], [0.04, 0.02], [0.05, 0.05]], 10, true));
  },
  paloma: ({ w, s, m }) => {
    w.color('#c9ced8').in(0, 0, 0.02, 0, 0, 0, () => w.ball(0.085, 0.085, 0.17, 2)); w.color('#8fa3bf').in(0, 0.07, -0.13, 0, 0, 0, () => w.ball(0.055, 0.06, 0.06, 2)); w.color('#5e7a8f').in(0, 0.03, -0.1, 0, 0, 0, () => w.ball(0.062, 0.05, 0.05, 1)); w.color(C.yellow).in(0, 0.065, -0.185, -HALF, 0, 0, () => w.cone(0.017, 0.05, 6)); s.color('#1b1214'); for (const x of [-1, 1]) s.in(x * 0.045, 0.085, -0.15, 0, 0, 0, () => s.ball(0.012, 0.012, 0.012, 1)); for (const x of [-1, 1]) w.color('#e6e9ef').sway(0).in(x * 0.07, 0.04, 0.02, 0, 0, x * 0.25, () => w.quad([0, 0, -0.08], [x * 0.3, 0.05, -0.02], [x * 0.27, 0.05, 0.09], [0, 0, 0.1])); w.color('#aab2c2').quad([-0.05, 0.02, 0.15], [0.05, 0.02, 0.15], [0.08, 0.03, 0.27], [-0.08, 0.03, 0.27]); m.color(C.red).in(0, -0.1, 0.0, -HALF, 0, 0, () => m.cyl(0.032, 0.032, 0.13, 8)); m.color(C.olive).in(0, 0.125, -0.13, 0, 0, 0, () => m.lathe([[0.06, -0.02], [0.05, 0.02], [0, 0.035]], 10, true));
  },
  obus: ({ m }) => { m.color(C.brass); along(m, 0, 0.18, [[0, 0], [0.066, 0], [0.066, 0.16]], 14); m.color(C.steel); along(m, 0, 0.02, [[0.07, 0], [0.07, 0.07], [0.045, 0.19], [0, 0.26]], 14); m.color(C.red).in(0, 0, -0.02, HALF, 0, 0, () => m.tubeRing(0.0705, 0.006, 14, 4)); },
  obus_gordo: ({ m }) => { m.color('#3b3f45'); along(m, 0, 0.32, [[0, 0], [0.09, 0], [0.17, 0.12], [0.18, 0.36], [0.12, 0.58], [0, 0.72]], 18); m.color(C.yellow).in(0, 0, -0.02, HALF, 0, 0, () => m.tubeRing(0.182, 0.012, 18, 5)); feathers(m, '#3b3f45', 0.28, 0.22, 4); },
  bomba: ({ m }) => { m.color('#474c40'); along(m, 0, 0.22, [[0, 0], [0.05, 0], [0.12, 0.12], [0.125, 0.3], [0.08, 0.46], [0, 0.52]], 14); m.color(C.yellow).in(0, 0, -0.1, HALF, 0, 0, () => m.tubeRing(0.126, 0.008, 14, 4)); feathers(m, '#3a3f35', 0.2, 0.15, 4); },
  jamonazo: ({ s, w }) => { s.color('#a04434').in(0, 0, 0, HALF, 0, 0, () => s.lathe([[0.02, -0.85], [0.42, -0.7], [0.62, -0.25], [0.56, 0.25], [0.3, 0.75], [0.16, 1.1], [0.14, 1.4]], 18, true)); w.color('#efdcb8').in(0, 0, 0, HALF, 0, 0, () => w.lathe([[0.17, 1.0], [0.15, 1.42]], 14)); w.color('#e2c494').in(0, 0, 1.42, HALF, 0, 0, () => w.lathe([[0.15, 0], [0.19, 0.07], [0.13, 0.24], [0, 0.27]], 12)); w.color('#2a2320').in(0, 0, 1.6, 0, 0, 0, () => w.ball(0.1, 0.1, 0.09, 1)); s.color('#f3e2c8').in(0, 0.12, -0.42, 0, 0, 0, () => s.ball(0.46, 0.42, 0.42, 2)); s.color('#cf5a4c').in(0, 0.14, -0.52, 0, 0, 0, () => s.ball(0.37, 0.33, 0.37, 2)); s.color('#f7eedd').in(0, 0.16, -0.82, 0, 0, 0, () => s.ball(0.11, 0.11, 0.11, 1)); w.color(C.cream).tube([[0.3, 0.5, -0.1], [0.36, 0.72, -0.05], [0.33, 0.9, 0]], 0.02, 0.02, 5); w.in(0.33, 0.86, 0, 0, 0.4, 0, () => w.box(0.2, 0.26, 0.02, 0.01)); },
  tnt: ({ w, m, s }) => { w.color(C.red); for (const [x, z] of [[-0.075, 0.04], [0.075, 0.04], [0, 0.04], [-0.038, -0.03], [0.038, -0.03]] as const) w.in(x, 0, z, 0, 0, 0, () => w.cyl(0.039, 0.039, 0.3, 10)); w.color(C.black); for (const y of [0.07, 0.22]) w.in(0, y, 0.01, 0, 0, 0, () => w.lathe([[0.124, 0], [0.124, 0.03]], 12, false, 0.72)); m.color(C.cream).in(0, 0.09, -0.085, 0, 0, 0, () => m.box(0.14, 0.12, 0.03, 0.008)); s.glow(1).color('#ff3b2a').in(0, 0.115, -0.102, 0, 0, 0, () => s.box(0.1, 0.05, 0.006, 0.002)).glow(0); m.color(C.brass).tube([[0.05, 0.2, -0.08], [0.09, 0.33, 0], [0, 0.31, 0.04]], 0.008, 0.008, 4); },
  fabada: ({ m, w, s }) => { m.color('#8f4a2e').lathe([[0, 0], [0.2, 0], [0.3, 0.08], [0.32, 0.22], [0.25, 0.33], [0.24, 0.37], [0.265, 0.39]], 20, true); m.color('#a8603c').in(0, 0.38, 0, 0, 0, 0, () => m.lathe([[0.26, 0], [0.24, 0.05], [0.08, 0.1], [0, 0.105]], 20, true)); m.in(0, 0.49, 0, 0, 0, 0, () => m.ball(0.045, 0.04, 0.045, 1)); for (const x of [-1, 1]) m.tube([[x * 0.29, 0.26, -0.06], [x * 0.38, 0.27, -0.04], [x * 0.38, 0.27, 0.04], [x * 0.29, 0.26, 0.06]], 0.02, 0.02, 5); w.color(C.cream).in(0, 0.18, -0.318, 0, 0, 0, () => w.ball(0.1, 0.08, 0.012, 1)); w.color('#2a2320').in(0, 0.18, -0.332, 0, 0, 0, () => { w.ball(0.03, 0.035, 0.008, 1); for (let i = 0; i < 3; i++) w.in(0, 0.01, 0, 0, 0, (i / 3) * Math.PI * 2, () => w.in(0, 0.045, 0, 0, 0, 0, () => w.box(0.03, 0.026, 0.008, 0.002))); }); s.glow(1).color('#ff8a2a').in(0.19, 0.42, 0, 0, 0, 0, () => s.ball(0.022, 0.03, 0.022, 1)).glow(0); },
  mina: mineTop('#6b6f3e', 1), saltarina: mineTop('#7d3f33', 2.2),
  trufa: ({ w }) => { w.color(C.truffle).blob(0.21, 0.18, 0.2, 0.16, 3, 3, { top: '#6a4c40' }); for (let i = 0; i < 26; i++) { const y = 1 - (i / 25) * 2, r = Math.sqrt(1 - y * y), a = i * 2.4; w.color('#4a352d').in(Math.cos(a) * r * 0.2, y * 0.17, Math.sin(a) * r * 0.19, 0, 0, 0, () => w.blob(0.035, 0.03, 0.035, 0.3, 3, 0)); } },
  patata: ({ w }) => { w.color('#c9a063').blob(0.24, 0.17, 0.19, 0.14, 2, 3); for (let i = 0; i < 9; i++) { const a = i * 2.4; w.color('#8a6a3c').in(Math.cos(a) * 0.2, Math.sin(a * 1.3) * 0.12, Math.sin(a) * 0.17, 0, 0, 0, () => w.ball(0.018, 0.014, 0.018, 0)); } },
  medalla: ({ m, w }) => { w.color('#b3282d'); for (const x of [-1, 1]) w.in(x * 0.055, 0.12, 0, 0, 0, x * 0.32, () => w.box(0.085, 0.26, 0.012, 0.003)); m.color(C.brass).in(0, 0, 0, HALF, 0, 0, () => m.lathe([[0, -0.022], [0.13, -0.022], [0.14, -0.01], [0.14, 0.01], [0.13, 0.022], [0, 0.022]], 20)); m.color('#f6d574').in(0, 0, -0.03, 0, 0, 0, () => { m.ball(0.05, 0.042, 0.022, 1); for (const x of [-1, 1]) m.in(x * 0.04, 0.042, 0, 0, 0, -x * 0.4, () => m.cone(0.022, 0.035, 5)); }); },
  // ── Cajas: el color dice lo que llevan ─────────────────────────────────────
  caja_arma: ({ w, m }) => { crate(w, '#a77a45', C.dark); m.color(C.steel); for (const s of [0, 1, 2, 3]) m.in(0, 0.33, 0, 0, (s * Math.PI) / 2, 0, () => m.in(0, 0, -0.335, -HALF, 0, 0, () => m.lathe([[0, 0], [0.12, 0], [0.12, 0.012], [0.05, 0.014], [0.05, 0.03], [0, 0.03]], 14))); },
  caja_comida: ({ w }) => { crate(w, '#d9d2ba', '#3f8f5b'); for (const s of [0, 1, 2, 3]) w.color('#3f8f5b').in(0, 0.33, 0, 0, (s * Math.PI) / 2, 0, () => { w.in(0, -0.13, -0.34, 0, 0, 0, () => w.box(0.085, 0.26, 0.022, 0.005)); w.in(0, -0.0425, -0.34, 0, 0, 0, () => w.box(0.26, 0.085, 0.022, 0.005)); }); },
  caja_medalla: ({ w, m }) => { crate(w, '#8a2f2c', C.brass); m.color(C.brass); for (const s of [0, 1, 2, 3]) m.in(0, 0.33, 0, 0, (s * Math.PI) / 2, 0, () => { for (let i = 0; i < 5; i++) m.in(0, 0, -0.345, 0, 0, (i / 5) * Math.PI * 2, () => m.lathe([[0.045, 0], [0, 0.15]], 4, false, 0.4)); }); },
  caja_objetivo: ({ w, s }) => { crate(w, '#2f5d84', C.cream); s.glow(0.6).color('#ffe08a'); for (const q of [0, 1, 2, 3]) s.in(0, 0.33, 0, 0, (q * Math.PI) / 2, 0, () => { s.in(0, -0.05, -0.345, 0, 0, 0, () => s.box(0.06, 0.2, 0.02, 0.006)); s.in(0, -0.12, -0.345, 0, 0, 0, () => s.ball(0.035, 0.035, 0.014, 1)); }); s.glow(0); },
  paracaidas: ({ w }) => {
    const n = 12;
    for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2; w.color(i % 2 ? '#f1e7cd' : '#cf3a2b').loft([0, 0.35, 0.7, 1].map((f) => { const r = Math.sin(f * 1.35) * 1.32, y = Math.cos(f * 1.35) * 0.95 - 0.2; return [0, 0.5, 1].map((u) => { const a = a0 + (a1 - a0) * u, k = 1 + (u === 0.5 ? 0.045 * f : 0); return [Math.cos(a) * r * k, y, Math.sin(a) * r * k] as P3; }); }), false, true); }
    w.color('#e6dcc0'); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; w.tube([[Math.cos(a) * 1.28, 0.02, Math.sin(a) * 1.28], [Math.cos(a) * 0.16, -1.35, Math.sin(a) * 0.1]], 0.008, 0.008, 3); }
  },
  // Lápida: un jamón con casco.
  lapida: ({ w, m, s }) => { w.color('#8b8478').blob(0.36, 0.1, 0.3, 0.12, 2, 2, { flat: true }); s.color('#a04434').in(0, 0.42, 0, 0, 0, 0.08, () => { s.lathe([[0.05, -0.36], [0.16, -0.3], [0.21, -0.12], [0.17, 0.06], [0.08, 0.2], [0.055, 0.32]], 14, true); }); w.color('#efdcb8').in(-0.025, 0.72, 0, 0, 0, 0.08, () => { w.cyl(0.06, 0.055, 0.1, 10); w.in(0, 0.09, 0, 0, 0, 0, () => w.ball(0.065, 0.04, 0.05, 1)); }); s.color('#f3e2c8').in(0.0, 0.32, -0.13, 0, 0, 0, () => s.ball(0.13, 0.15, 0.08, 2)); s.color('#cf5a4c').in(0, 0.32, -0.155, 0, 0, 0, () => s.ball(0.1, 0.115, 0.07, 1)); m.color('#6d6f52').in(-0.02, 0.82, 0, 0.12, 0, 0.18, () => m.lathe([[0.19, -0.02], [0.17, 0], [0.15, 0.06], [0.09, 0.12], [0, 0.14]], 16, true)); },
  casco: ({ m }) => { m.color('#6d6f52').lathe([[0.27, -0.03], [0.24, 0], [0.21, 0.1], [0.13, 0.18], [0, 0.21]], 18, true); },
  hueso: ({ w }) => { w.color(C.cream).tube([[-0.13, 0, 0], [0.13, 0, 0]], 0.025, 0.025, 7); for (const x of [-1, 1]) for (const y of [-1, 1]) w.in(x * 0.145, y * 0.024, 0, 0, 0, 0, () => w.ball(0.034, 0.03, 0.03, 1)); },
  jamon: ({ s, w }) => { s.color('#a04434').lathe([[0.02, -0.2], [0.1, -0.16], [0.135, -0.04], [0.1, 0.08], [0.045, 0.16]], 12, true); w.color('#efdcb8').in(0, 0.14, 0, 0, 0, 0, () => { w.cyl(0.036, 0.03, 0.09, 8); w.in(0, 0.09, 0, 0, 0, 0, () => w.ball(0.045, 0.028, 0.036, 1)); }); s.color('#f0cdb8').in(0, -0.05, -0.07, 0, 0, 0, () => s.ball(0.085, 0.09, 0.06, 1)); },
  tabla: ({ w }) => { w.color(C.wood).box(0.62, 0.05, 0.14, 0.012); }, ladrillo: ({ w }) => { w.color('#a5533c').box(0.3, 0.13, 0.16, 0.02); }, cascote: ({ w }) => { w.color('#9f968a').blob(0.17, 0.13, 0.15, 0.25, 2, 1, { flat: true }); },
  chapa: ({ m }) => { m.color(C.steel).box(0.36, 0.03, 0.26, 0.008); }, paja: ({ w }) => { w.color('#dcb558').box(0.4, 0.035, 0.05, 0.01); w.in(0, 0.02, 0.04, 0.2, 0.4, 0, () => w.box(0.34, 0.03, 0.04, 0.01)); }, trapo: ({ w }) => { w.color('#cdbf97').quad([-0.16, 0, -0.12], [0.16, 0.03, -0.1], [0.14, 0, 0.13], [-0.15, 0.04, 0.1]); },
  rama: ({ w }) => { w.color('#6d5140').tube([[-0.2, 0, 0], [0, 0.03, 0.02], [0.22, 0, 0]], 0.03, 0.015, 5); w.color('#5f7a36').in(0.12, 0.05, 0, 0, 0, 0, () => w.blob(0.12, 0.09, 0.1, 0.25, 3, 1)); }, terron: ({ w }) => { w.color('#7d5636').blob(0.13, 0.11, 0.12, 0.25, 2, 1, { flat: true }); }, hielo: ({ s }) => { s.color('#cfe9f5').blob(0.16, 0.12, 0.14, 0.2, 2, 1, { flat: true }); },
  avion: ({ w, m, s }) => {
    w.color('#a3342b').in(0, 0, 1.2, -HALF, 0, 0, () => w.lathe([[0.05, -1.4], [0.22, -0.9], [0.5, 0.3], [0.56, 1.4], [0.48, 2.2], [0.3, 2.45], [0, 2.5]], 18, true)); m.color(C.steel).in(0, 0, -1.25, -HALF, 0, 0, () => m.lathe([[0.3, 0], [0.32, 0.12], [0.1, 0.32], [0, 0.36]], 14, true)); for (const y of [-0.28, 0.78]) { w.color(y > 0 ? '#e9dcc0' : '#d8c8a6').in(0, y, -0.25, 0, 0, 0, () => w.box(5.4, 0.1, 0.95, 0.045)); } w.color(C.dark); for (const x of [-1.9, -0.7, 0.7, 1.9]) for (const z of [-0.55, 0.05]) w.in(x, -0.22, z, 0, 0, 0, () => w.box(0.05, 1.02, 0.05, 0.012)); w.color('#e9dcc0').in(0, 0.05, 2.3, 0, 0, 0, () => w.box(1.9, 0.07, 0.6, 0.03)); w.color('#a3342b').in(0, 0.1, 2.35, 0, 0, 0, () => w.box(0.07, 0.8, 0.65, 0.03)); for (const x of [-0.55, 0.55]) { m.color(C.black).in(x, -0.9, -0.7, 0, 0, HALF, () => m.in(0, -0.07, 0, 0, 0, 0, () => m.cyl(0.24, 0.24, 0.14, 14))); w.color(C.dark).tube([[x * 0.6, -0.3, -0.7], [x, -0.88, -0.7]], 0.04, 0.04, 5); }
    s.color('#f4a898').in(0, 0.62, 0.35, 0, 0, 0, () => { s.ball(0.3, 0.28, 0.29, 2); s.in(0, -0.05, -0.27, HALF, 0, 0, () => s.cyl(0.13, 0.12, 0.13, 12)); }); w.color('#5a3b25').in(0, 0.72, 0.38, 0, 0, 0, () => w.ball(0.31, 0.24, 0.31, 2)); for (const x of [-1, 1]) s.color('#8fd0ff').in(x * 0.12, 0.74, 0.08, 0, 0, 0, () => s.ball(0.09, 0.08, 0.04, 1)); w.color('#efe6d2').tube([[0, 0.42, 0.55], [0.1, 0.5, 1.0], [-0.05, 0.62, 1.5]], 0.08, 0.05, 6);
  },
  helice: ({ w }) => { for (const r of [0, 1]) w.color(C.wood).in(0, 0, 0, 0, 0, r * Math.PI, () => w.in(0, 0, 0, 0, 0.5, 0, () => w.box(0.16, 1.05, 0.04, 0.015))); },
  jabali: ({ w, s }) => {
    w.color('#5a4335').in(0, 0.55, 0.05, 0, 0, 0, () => w.blob(0.32, 0.34, 0.58, 0.06, 2, 3)); w.color('#3c2c24'); for (let i = 0; i < 9; i++) w.in(0, 0.86 - Math.abs(i - 3) * 0.018, -0.42 + i * 0.115, -0.5, 0, 0, () => w.cone(0.05, 0.17, 4)); w.color('#5a4335').in(0, 0.56, -0.55, 0, 0, 0, () => w.ball(0.24, 0.25, 0.28, 2)); w.color('#6d5140').in(0, 0.46, -0.82, HALF, 0, 0, () => w.cyl(0.12, 0.13, 0.16, 12)); s.color('#2a1c1a'); for (const x of [-1, 1]) { s.in(x * 0.045, 0.46, -0.905, 0, 0, 0, () => s.ball(0.022, 0.03, 0.01, 1)); s.in(x * 0.12, 0.66, -0.75, 0, 0, 0, () => s.ball(0.034, 0.034, 0.026, 1)); } s.color(C.cream); for (const x of [-1, 1]) s.tube([[x * 0.1, 0.37, -0.8], [x * 0.17, 0.4, -0.88], [x * 0.18, 0.52, -0.9]], 0.026, 0.006, 6); w.color('#3c2c24'); for (const x of [-1, 1]) { w.in(x * 0.17, 0.75, -0.48, 0.3, 0, -x * 0.5, () => w.lathe([[0.07, 0], [0, 0.16]], 6, false, 0.4)); }
  },
  pata: ({ w }) => { w.color('#3c2c24').in(0, -0.36, 0, 0, 0, 0, () => w.cyl(0.05, 0.075, 0.38, 7)); },
  tiburon: ({ s }) => { s.color('#5d7288').in(0, 0, 0, 0, 0, 0, () => s.ball(0.34, 0.32, 1.1, 3)); s.color('#dfe6ea').in(0, -0.12, -0.1, 0, 0, 0, () => s.ball(0.29, 0.24, 0.98, 2)); s.color('#5d7288').in(0, 0.22, 0.15, -0.35, 0, 0, () => s.lathe([[0.26, 0], [0.12, 0.36], [0, 0.56]], 6, true, 0.22)); s.in(0, 0.0, 1.05, 0, 0, 0, () => { s.quad([0, 0.55, 0.5], [0, 0, 0], [0, -0.05, 0.12], [0, 0.2, 0.35]); s.quad([0, -0.35, 0.4], [0, 0, 0], [0, 0.05, 0.12], [0, -0.1, 0.3]); }); s.color('#17151b'); for (const x of [-1, 1]) s.in(x * 0.22, 0.1, -0.72, 0, 0, 0, () => s.ball(0.045, 0.05, 0.045, 1)); s.color('#8a2f35').in(0, -0.18, -0.82, 0.3, 0, 0, () => s.ball(0.17, 0.06, 0.17, 1)); s.color('#ffffff'); for (let i = 0; i < 8; i++) { const a = -1.3 + (i / 7) * 2.6; s.in(Math.sin(a) * 0.16, -0.13, -0.82 - Math.cos(a) * 0.15, Math.PI, 0, 0, () => s.lathe([[0.028, 0], [0, 0.07]], 4)); } },
  mochila: ({ m, w, s }) => { for (const x of [-1, 1]) { m.color('#c94a35').in(x * 0.085, -0.16, 0.04, 0, 0, 0, () => m.lathe([[0, 0], [0.05, 0], [0.066, 0.03], [0.066, 0.24], [0.05, 0.3], [0, 0.33]], 12, true)); m.color(C.steel).in(x * 0.085, -0.23, 0.04, 0, 0, 0, () => m.lathe([[0.06, -0.02], [0.034, 0.05], [0.034, 0.08]], 10, true)); s.color(C.cream).in(x * 0.085, -0.02, 0.04, 0, 0, 0, () => s.lathe([[0.068, 0], [0.068, 0.045]], 12)); } w.color(C.dark).in(0, -0.1, 0.01, 0, 0, 0, () => w.box(0.2, 0.22, 0.05, 0.015)); m.color(C.brass).in(0, 0.13, 0.05, 0, 0, 0, () => m.ball(0.03, 0.03, 0.03, 1)); },
  cuerda: ({ w }) => { w.color('#d8c08a'); for (let i = 0; i < 4; i++) w.in(0, -0.09 + i * 0.055, 0.01, 0.06 * (i % 2 ? 1 : -1), 0, 0.03 * (i % 3 - 1), () => w.tubeRing(0.35 - i * 0.016, 0.022, 26, 6)); w.in(0.05, -0.0, -0.38, 0, 0, 0.5, () => w.ball(0.035, 0.03, 0.03, 1)); },
  burbuja: ({ s }) => { s.color('#ffffff').ball(0.1, 0.1, 0.1, 2); },
  pilon: ({ s }) => { s.glow(0.8).color('#ffd75a').in(0, 0, 0, 0, 0, 0, () => s.lathe([[0, -0.24], [0.15, 0.06], [0.05, 0.05], [0.05, 0.26], [0, 0.26]], 4)).glow(0); },
};
function crate(w: Kit, body: string, band: string): void {
  w.color(body).box(0.66, 0.66, 0.66, 0.02); w.color(band);
  for (const s of [0, 1, 2, 3]) w.in(0, 0, 0, 0, (s * Math.PI) / 2, 0, () => { w.in(0, 0, -0.335, 0, 0, 0, () => w.box(0.68, 0.09, 0.03, 0.006)); w.in(0, 0.58, -0.335, 0, 0, 0, () => w.box(0.68, 0.09, 0.03, 0.006)); w.in(-0.3, 0, -0.335, 0, 0, 0, () => w.box(0.09, 0.66, 0.034, 0.006)); });
}

/** Qué se ve en la mano al llevar cada arma sin modelo propio. */
const HAND: Partial<Record<WeaponId, string>> = {
  granada: 'granada', racimo: 'racimo', petardazo: 'petardo', metralla: 'bote', queso: 'queso', mostaza: 'gas_mostaza', siesta: 'gas_siesta', sanfermin: 'gas_locura', caldo: 'olla', tnt: 'tnt', fabada: 'fabada',
  mina: 'mina', mina_saltarina: 'saltarina',
};
const SAME: Partial<Record<WeaponId, WeaponId>> = { lluvia: 'mortero', superlluvia: 'mortero', hucha: 'bazuca', paloma: 'bazuca' };

const cache = new Map<string, Item>();
function build(key: string, make: Make): Item {
  let it = cache.get(key);
  if (it) return it;
  const kit = (seed: number): Kit => { const k = new Kit(seed); k.vary = 0.03; return k; };
  const b: Bench = { w: kit(3), m: kit(4), s: kit(5) };
  const r = make(b) ?? {};
  const out = new Skin();
  rigid(out, b.w, 0, 0.82, KIND.cloth); rigid(out, b.m, 0, 0.32, KIND.metal); rigid(out, b.s, 0, 0.2, KIND.eye);
  const geo = toGeometry(out);
  geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight');
  geo.computeBoundingSphere();
  it = { geo, muzzle: r.muzzle ?? [0, 0, -0.2], ...(r.left ? { left: r.left } : {}) };
  cache.set(key, it);
  return it;
}

/** Arma en la mano; null si no se lleva nada. */
export function weaponItem(id: WeaponId): Item | null {
  const same = SAME[id] ?? id;
  if (W[same]) return build(`w:${same}`, W[same]!);
  return HAND[id] ? objectItem(HAND[id]!) : null;
}
export const objectItem = (id: string): Item => build(`o:${id}`, P[id] ?? P.granada!);
export const OBJECT_IDS = Object.keys(P);

let shared: THREE.MeshStandardMaterial | null = null;
/** Material común de armas, cajas y escombros. */
export function itemMaterial(): THREE.MeshStandardMaterial { return (shared ??= pigMaterial(pigUniforms())); }

export function itemMesh(it: Item): THREE.Mesh {
  const m = new THREE.Mesh(it.geo, itemMaterial());
  m.castShadow = true;
  return m;
}
