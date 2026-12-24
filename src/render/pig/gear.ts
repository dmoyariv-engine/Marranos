import { CLASSES, type ClassId } from '../../data/classes';
import type { HatId, NationDef } from '../../data/nations';
import { Kit, type P3 } from '../kit';
import { JACKET, KIND, rgb, rigid } from './body';
import { B } from './rig';
import { field, reach, ribbon, type Skin } from './sculpt';

const kit = (vary = 0): Kit => { const k = new Kit(9); k.vary = vary; return k; };
const TAU = Math.PI * 2;

/** Ala de sombrero: anillo con ondulación en altura. */
function brim(k: Kit, r0: number, r1: number, y: number, wave: (a: number, f: number) => number, seg = 28, thick = 0.014, squash = 1): void {
  const rings: P3[][] = [];
  const prof: [number, number][] = [[0, 0], [0.5, 0], [1, 0], [1, 1], [0.5, 1], [0, 1]];
  for (const [f, up] of prof) {
    const r = r0 + (r1 - r0) * f;
    rings.push(Array.from({ length: seg + 1 }, (_, i) => { const a = (i / seg) * TAU; return [Math.sin(a) * r * squash, y + wave(a, f) + up * thick, -Math.cos(a) * r] as P3; }));
  }
  k.loft(rings, false);
}

export function hat(out: Skin, id: HatId, n: NationDef): void {
  // Origen del sombrero: coronilla, algo echada hacia atrás.
  const place = (k: Kit, fn: () => void, tilt = -0.06): Kit => k.in(0, 1.29, 0.03, tilt, 0, 0, fn);
  const k = kit(0.02), m = kit();
  switch (id) {
    case 'morrion': {
      place(m, () => {
        m.color('#c3c8cc').lathe([[0.232, 0], [0.228, 0.05], [0.2, 0.13], [0.13, 0.2], [0.05, 0.232], [0, 0.238]], 24, true, 1.05);
        // Cresta.
        const rings: P3[][] = [];
        for (const [w, up] of [[0.022, 0], [0.016, 0.7], [0, 1], [-0.016, 0.7], [-0.022, 0]] as const) {
          rings.push(Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * Math.PI, r = 0.205; return [w, 0.03 + Math.sin(a) * (r + 0.055 * up * Math.sin(a)) + 0.0, -Math.cos(a) * (r + 0.02 + 0.01 * up)] as P3; }));
        }
        m.color('#d9dde0').loft(rings, false, true);
        // Ala que sube por delante y por detrás.
        m.color('#aab0b5'); brim(m, 0.225, 0.345, 0.0, (a, f) => f * (0.16 * Math.cos(a) ** 2 * (0.4 + 0.6 * f) - 0.055 * Math.sin(a) ** 2), 32, 0.014, 0.86);
        m.color('#d8a531'); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; m.in(Math.sin(a) * 0.236, 0.02, -Math.cos(a) * 0.246, 0, 0, 0, () => m.ball(0.013, 0.013, 0.013, 0)); }
      });
      place(k, () => { k.color(n.trim); for (let i = 0; i < 7; i++) { const f = i / 6; k.in(0.1 + f * 0.05, 0.13 + Math.sin(f * 2.5) * 0.17, 0.17 + f * 0.25, -0.9 + f * 1.9, 0, 0, () => k.blob(0.042 - f * 0.012, 0.068 - f * 0.012, 0.05, 0.22, 4, 1)); } });
      break;
    }
    case 'bearskin': {
      place(k, () => { k.color('#211c1c').in(0, 0.22, 0.01, 0, 0, 0, () => k.blob(0.222, 0.3, 0.225, 0.07, 6, 3, { top: '#3a3232' })); });
      place(m, () => { m.color('#e2b23c'); m.tube(Array.from({ length: 15 }, (_, i) => { const a = -1.9 + (i / 14) * 3.8; return [Math.sin(a) * 0.262, -0.06 - Math.cos(a) * 0.15 - 0.03, -0.05 - Math.cos(a) * 0.17] as P3; }), 0.0105, 0.0105, 5); m.in(0.2, 0.18, 0.02, 0, 0, 0, () => { m.color('#f2ead6').tube([[0, 0, 0], [0.035, 0.09, 0], [0.03, 0.19, 0]], 0.022, 0.012, 6); }); });
      break;
    }
    case 'kepis': {
      place(k, () => {
        k.color(n.coat, 0.85).in(0, 0, 0, 0, 0, 0, () => k.lathe([[0.226, -0.01], [0.224, 0.06]], 22));
        k.color(n.trim).in(0, 0.055, 0, -0.1, 0, 0, () => k.lathe([[0.224, 0], [0.19, 0.12], [0.178, 0.145], [0.14, 0.132], [0, 0.128]], 22, false));
        k.color('#1b1b1f').in(0, 0.012, -0.2, 0.34, 0, 0, () => k.in(0, 0, 0, 0, 0, 0, () => k.lathe([[0, 0.012], [0.165, 0.012], [0.172, 0], [0, -0.004]], 20, false, 0.78)));
      }, -0.12);
      place(m, () => { m.color('#e8c14a'); m.in(0, 0.06, 0, 0, 0, 0, () => m.tubeRing(0.226, 0.008, 22, 5)); m.in(0, 0.105, -0.206, 0.25, 0, 0, () => m.ball(0.032, 0.036, 0.012, 1)); }, -0.12);
      break;
    }
    case 'pickelhaube': {
      place(k, () => {
        k.color('#24262b').lathe([[0.245, -0.02], [0.24, 0.04], [0.21, 0.13], [0.14, 0.2], [0.06, 0.226], [0, 0.23]], 24, true, 1.04);
        k.color('#17181c').in(0, -0.004, -0.205, 0.38, 0, 0, () => k.lathe([[0, 0.012], [0.17, 0.012], [0.176, 0], [0, -0.004]], 20, false, 0.72)); k.in(0, -0.012, 0.17, -0.55, 0, 0, () => k.lathe([[0, 0.012], [0.17, 0.012], [0.176, 0], [0, -0.004]], 20, false, 0.6));
      });
      place(m, () => {
        m.color('#e3b341').in(0, 0.222, 0, 0, 0, 0, () => m.lathe([[0.075, 0], [0.06, 0.02], [0.03, 0.035], [0.026, 0.06], [0.0, 0.2]], 14)); m.in(0, 0.095, -0.226, 0.42, 0, 0, () => { m.ball(0.062, 0.052, 0.016, 2); for (const s of [-1, 1]) m.in(s * 0.062, 0.022, 0, 0, 0, -s * 0.5, () => m.ball(0.05, 0.02, 0.01, 1)); });
        m.in(0, -0.018, 0, 0, 0, 0, () => m.tubeRing(0.247, 0.009, 24, 5));
      });
      break;
    }
    case 'stetson': {
      place(k, () => {
        k.color('#c9a06a').in(0, 0.0, 0, 0, 0, 0, () => { k.lathe([[0.215, -0.005], [0.205, 0.1], [0.185, 0.19], [0.14, 0.222], [0.06, 0.196], [0, 0.186]], 22, true, 1.12); brim(k, 0.2, 0.41, 0, (a, f) => f * f * (0.14 * Math.sin(a) ** 2 - 0.05 * Math.cos(a) ** 2), 32, 0.016, 0.92); });
        k.color(n.trim).in(0, 0.012, 0, 0, 0, 0, () => k.lathe([[0.222, 0], [0.217, 0.042]], 22, false, 1.12));
      });
      place(m, () => { m.color('#f0d27a').in(0, 0.05, -0.248, 0, 0, 0, () => { for (let i = 0; i < 5; i++) m.in(0, 0, 0, 0, 0, (i / 5) * TAU, () => m.in(0, 0, 0, 0, 0, 0, () => m.lathe([[0.017, 0], [0, 0.052]], 4, false, 0.4))); }); });
      break;
    }
    case 'ushanka': {
      place(k, () => {
        k.color('#6b5140').in(0, 0.035, 0, 0, 0, 0, () => k.lathe([[0.235, -0.05], [0.272, -0.02], [0.276, 0.05], [0.246, 0.085]], 24, true)); k.color(n.coat).in(0, 0.085, 0, 0, 0, 0, () => k.lathe([[0.236, 0], [0.225, 0.07], [0.17, 0.115], [0, 0.125]], 24, true));
        k.color('#6b5140').in(0, 0.075, -0.232, -0.18, 0, 0, () => k.blob(0.15, 0.078, 0.042, 0.08, 5, 2)); for (const s of [-1, 1]) k.in(s * 0.262, -0.075, 0.05, 0.12, 0, s * 0.12, () => k.blob(0.04, 0.135, 0.095, 0.08, 5, 2));
      });
      place(m, () => { m.color('#e8c14a').in(0, 0.085, -0.278, -0.18, 0, 0, () => { m.ball(0.036, 0.03, 0.012, 2); m.color('#b3282d').in(0, 0, -0.009, 0, 0, 0, () => m.ball(0.024, 0.019, 0.008, 1)); }); });
      break;
    }
    case 'bersagliere': {
      place(k, () => {
        k.in(0, 0, 0, 0, 0, 0.1, () => { k.color('#1c1f22').lathe([[0.225, -0.01], [0.215, 0.09], [0.185, 0.14], [0.1, 0.152], [0, 0.152]], 22, true, 1.03); brim(k, 0.21, 0.36, -0.006, (a, f) => f * f * 0.035 * Math.cos(2 * a), 30, 0.014); k.color(n.coat).in(0, 0.006, 0, 0, 0, 0, () => k.lathe([[0.229, 0], [0.224, 0.034]], 22, false, 1.03)); });
        for (let i = 0; i < 16; i++) { const f = i / 15, w = (i % 3) - 1; k.color(i % 3 ? '#16392f' : '#24604f').in(0.235 + Math.sin(f * 2.2) * 0.13, 0.11 + Math.sin(f * 2.6) * 0.1 - f * 0.2, -0.06 + f * 0.3 + w * 0.02, 0.5 + f, 0.3 * w, -0.5 - f, () => k.blob(0.034, 0.085, 0.045, 0.25, 4, 1)); }
      });
      place(m, () => { m.color('#e8c14a').in(0.02, 0.075, -0.228, 0.1, 0, 0, () => m.ball(0.034, 0.034, 0.012, 2)); });
      break;
    }
    case 'sombrero': {
      place(k, () => {
        k.color('#e2bd72').lathe([[0.215, -0.01], [0.2, 0.09], [0.15, 0.21], [0.095, 0.275], [0, 0.29]], 22, true); brim(k, 0.2, 0.52, 0, (_a, f) => 0.1 * f * f * f, 36, 0.018);
        k.color(n.accent); k.in(0, 0.016, 0, 0, 0, 0, () => k.lathe([[0.222, 0], [0.21, 0.05]], 22)); k.in(0, 0.115, 0, 0, 0, 0, () => k.tubeRing(0.52, 0.017, 36, 5));
        for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; k.color(i % 2 ? n.trim : '#d9432f').in(Math.sin(a) * 0.4, 0.062, -Math.cos(a) * 0.4, 0, -a, 0, () => k.in(0, 0, 0, -0.28, 0, 0, () => k.lathe([[0.034, 0], [0.026, 0.012], [0, 0.014]], 4))); }
      }, -0.12);
      break;
    }
    case 'chistera': {
      place(k, () => {
        k.in(0.02, 0.0, 0, 0, 0, -0.1, () => { k.color('#1d1a22').lathe([[0.2, 0], [0.188, 0.14], [0.2, 0.33], [0.212, 0.35], [0.2, 0.362], [0, 0.358]], 24, false, 1.05); brim(k, 0.19, 0.31, -0.004, (a, f) => f * f * (0.05 * Math.sin(a) ** 2 - 0.02), 30, 0.016); k.color(n.trim).in(0, 0.012, 0, 0, 0, 0, () => k.lathe([[0.206, 0], [0.196, 0.075]], 24, false, 1.05)); });
      });
      break;
    }
  }
  rigid(out, k, B.hat, 0.85, KIND.cloth);
  rigid(out, m, B.hat, 0.28, KIND.metal);
}

/** Distintivos de cada especialidad. */
export function gear(out: Skin, cls: ClassId, n: NationDef, wolf: boolean): void {
  const { branch, rank } = CLASSES[cls];
  const c = kit(0.03), m = kit(), pack = kit(0.03), hd = kit(), hm = kit();
  const jf = field(JACKET);
  /** Correa en bandolera alrededor del pecho. Devuelve puntos de su cara delantera. */
  const strap = (col: string, s: number, w = 0.046, metal = false): P3[] => {
    const path = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU; return [s * a, 0.655 - Math.sin(a) * 0.145 * (1 - 0.12 * Math.sin(a))] as [number, number]; });
    out.append(ribbon(jf, path, w, 0.013, rgb(col), metal ? 0.4 : 0.7, KIND.cloth, B.chest));
    return [19, 20.5, 22, 23.5, 25, 26.5, 28].map((i) => { const a = ((i % 24) / 24) * TAU, y = 0.655 - Math.sin(a) * 0.145, r = reach(jf, s * a, y) + 0.03; return [Math.sin(s * a) * r, y, -Math.cos(s * a) * r] as P3; });
  };
  /** Tirantes de mochila. */
  const braces = (col: string): void => { for (const s of [-1, 1]) out.append(ribbon(jf, Array.from({ length: 11 }, (_, i) => [s * (0.62 - i * 0.012), 0.56 + i * 0.026] as [number, number]), 0.036, 0.012, rgb(col), 0.7, KIND.cloth, B.chest)); };
  const crossAt = (k: Kit, x: number, y: number, z: number, ry: number, s: number): void => {
    k.in(x, y, z, 0, ry, 0, () => { k.color('#f6f1e4').in(0, 0, 0, 0, 0, 0, () => k.ball(s * 1.5, s * 1.5, 0.008, 2)); k.color('#35a05f').in(0, -s, -0.008, 0, 0, 0, () => k.box(s * 0.62, s * 2, 0.012, 0.003)); k.in(0, -s * 0.31, -0.008, 0, 0, 0, () => k.box(s * 2, s * 0.62, 0.012, 0.003)); });
  };
  const goggles = (up: number, glass: string): void => {
    for (const s of [-1, 1]) { hm.color('#8d6a3c').in(s * 0.083, up, -0.235, Math.PI / 2 - 0.12, 0, 0, () => hm.tubeRing(0.071, 0.017, 16, 6)); hd.color(glass).in(s * 0.083, up, -0.24, 0, 0, 0, () => hd.ball(0.064, 0.064, 0.02, 2)); }
    c.color('#4b3325').tube(Array.from({ length: 13 }, (_, i) => { const a = 0.62 + (i / 12) * (TAU - 1.24); return [Math.sin(a) * 0.283, up + 0.012, -Math.cos(a) * 0.262 + 0.012] as P3; }), 0.019, 0.019, 5);
  };
  if (branch === 'artilleria') {
    for (const a of strap('#5a3b25', 1)) m.color('#d9a53a').in(a[0], a[1], a[2], 0, 0, 0.55, () => m.lathe([[0, -0.042], [0.02, -0.042], [0.02, 0.012], [0.0, 0.05]], 8));
    if (rank >= 2) for (const a of strap('#5a3b25', -1)) m.color('#c23b2b').in(a[0], a[1], a[2] - 0.004, 0, 0, -0.55, () => m.lathe([[0, -0.04], [0.021, -0.04], [0.021, 0.02], [0, 0.044]], 8));
    if (rank >= 3) goggles(1.29, '#e58a2a');
  }
  if (branch === 'ingenieros') {
    pack.color('#8a7a4c').in(0, 0.555, 0.275, 0, 0, 0, () => pack.box(0.3, 0.27, 0.14, 0.05)); pack.color('#6d5f38').in(0, 0.75, 0.275, 0, 0, 0, () => pack.box(0.31, 0.09, 0.155, 0.04));
    pack.color('#d23c2c'); for (let i = 0; i < 1 + rank; i++) pack.in(-0.09 + i * 0.06, 0.83, 0.275, 0, 0, 0, () => pack.cyl(0.026, 0.026, 0.12, 8));
    pack.color('#a77c4c').in(0.2, 0.42, 0.29, 0, 0, 0.12, () => pack.cyl(0.018, 0.018, 0.5, 6)); pack.color('#8b9499').in(0.14, 0.88, 0.29, 0, 0, 0.12, () => pack.box(0.11, 0.15, 0.022, 0.01));
    braces('#5a3b25');
    if (rank >= 2) goggles(1.29, '#8fc6d8');
  }
  if (branch === 'inteligencia') {
    // Gafas de sol que no engañan a nadie.
    for (const s of [-1, 1]) {
      hd.color('#17151b').in(s * 0.092, 1.15, -0.272, Math.PI / 2, -s * 0.22, 0, () => hd.lathe([[0, -0.012], [0.08, -0.01], [0.086, 0], [0.08, 0.01], [0, 0.012]], 14, true, 0.86));
      hd.tube([[s * 0.165, 1.165, -0.25], [s * 0.262, 1.17, -0.12], [s * 0.274, 1.17, 0.04]], 0.0105, 0.0105, 5);
    }
    hd.in(0, 1.16, -0.284, 0, 0, 0, () => hd.box(0.05, 0.02, 0.018, 0.006));
    c.color('#3b3f4a'); c.in(0, 0.862, -0.002, 0.18, 0, 0, () => c.lathe([[0.18, -0.04], [0.225, 0.0], [0.24, 0.05], [0.226, 0.052], [0.19, 0.0]], 18, true));
    if (rank >= 2) { c.color('#2a2d36').in(-0.255, 0.44, 0.05, 0, 0, 0.1, () => c.box(0.05, 0.14, 0.11, 0.015)); }
    if (rank >= 3) { m.color('#16141a').in(0.036, 0.868, -0.205, 0, 0, 0, () => m.ball(0.036, 0.024, 0.014, 1)); m.in(-0.036, 0.868, -0.205, 0, 0, 0, () => m.ball(0.036, 0.024, 0.014, 1)); }
  }
  if (branch === 'sanidad') {
    strap('#efe6d2', 1);
    c.color('#efe6d2').in(-0.27, 0.42, 0.03, 0, 0, 0.12, () => c.box(0.09, 0.17, 0.2, 0.025)); crossAt(c, -0.332, 0.515, 0.03, Math.PI / 2, 0.042); crossAt(c, 0.11, 0.73, -0.222, -0.4, 0.034);
    if (rank >= 2) { hm.color('#cfd6da').in(0.0, 1.325, -0.225, Math.PI / 2 - 0.35, 0, 0, () => hm.lathe([[0.0, 0.0], [0.05, 0.006], [0.058, 0.02], [0.05, 0.022], [0, 0.012]], 14)); }
    if (rank >= 3) { m.color('#3a3d44').tube([[-0.1, 0.86, -0.13], [-0.09, 0.74, -0.215], [0, 0.67, -0.238], [0.09, 0.74, -0.215], [0.1, 0.86, -0.13]], 0.012, 0.012, 5); m.color('#cfd6da').in(0, 0.655, -0.25, Math.PI / 2, 0, 0, () => m.cyl(0.032, 0.032, 0.016, 10)); }
  }
  if (branch === 'asalto') {
    goggles(1.29, '#7fc3c9');
    pack.color('#d8cba0').in(0, 0.555, 0.26, 0, 0, 0, () => pack.box(0.29, 0.3, 0.12, 0.05)); pack.color('#a33a2a').in(0.0, 0.66, 0.326, 0, 0, 0, () => pack.box(0.06, 0.09, 0.016, 0.006));
    braces('#5a3b25');
    c.color('#f1ead6').in(0, 0.865, -0.004, 0.12, 0, 0, () => c.lathe([[0.17, -0.03], [0.215, -0.012], [0.212, 0.03], [0.17, 0.04]], 18, true)); c.tube([[0.1, 0.85, -0.17], [0.13, 0.76, -0.225], [0.12, 0.66, -0.25]], 0.03, 0.022, 6);
    if (rank >= 3) { for (const s of [-1, 1]) { m.color('#e8c14a').tube([[s * 0.06, 0.78, -0.2], [0, 0.765, -0.214]], 0.01, 0.01, 4); m.tube([[s * 0.07, 0.7, -0.225], [0, 0.685, -0.24]], 0.01, 0.01, 4); } }
  }
  if (branch === 'oficial' || cls === 'jefe') {
    if (!wolf) {
      for (const s of [-1, 1]) { m.color('#e8c14a').in(s * 0.208, 0.812, 0, 0, 0, -s * 0.5, () => { m.ball(0.095, 0.02, 0.075, 2); }); for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI - Math.PI / 2; m.in(s * (0.215 + Math.cos(a) * 0.082), 0.775 - Math.cos(a) * 0.035, Math.sin(a) * 0.072, 0, 0, 0, () => m.cyl(0.0095, 0.0075, 0.045, 5)); } }
      // Mostacho.
      for (const s of [-1, 1]) c.color('#7a4030').tube([[s * 0.012, 0.95, -0.372], [s * 0.07, 0.927, -0.352], [s * 0.135, 0.935, -0.3], [s * 0.175, 0.978, -0.262]], 0.027, 0.007, 7);
    }
    ['#c0392b', '#2f6f9f', '#3f8a5a', '#d9a531'].slice(0, Math.max(1, rank - 2)).forEach((col, i) => { c.color(col).in(-0.13 + (i % 2) * 0.052, 0.69 - Math.floor(i / 2) * 0.08, -0.228, 0, 0, 0, () => c.box(0.034, 0.042, 0.012, 0.003)); m.color('#e8c14a').in(-0.13 + (i % 2) * 0.052, 0.675 - Math.floor(i / 2) * 0.08, -0.234, 0, 0, 0, () => m.ball(0.021, 0.021, 0.009, 1)); });
    if (cls === 'heroe' || cls === 'pata_negra') {
      // Banda de gala.
      const col = cls === 'heroe' ? n.accent : '#1b1718';
strap(col === n.coat ? n.trim : col, 1, 0.075);
    }
    if (cls === 'jefe') { m.color('#f3c84a').in(-0.09, 0.62, -0.262, 0, 0, 0, () => { m.ball(0.05, 0.05, 0.018, 2); }); c.color('#7a4fb0').in(0, 0.835, -0.2, 0.25, 0, 0, () => { c.lathe([[0, 0], [0.034, -0.03], [0.046, -0.2], [0, -0.25]], 6, false, 0.4); }); }
  }
  if (wolf && cls !== 'jefe') c.color(n.trim).in(0, 0.83, -0.205, 0.25, 0, 0, () => c.lathe([[0, 0], [0.028, -0.025], [0.038, -0.17], [0, -0.21]], 6, false, 0.4));
  if (branch === 'recluta' && !wolf) c.color(n.trim).in(0, 0.858, -0.004, 0.14, 0, 0, () => c.lathe([[0.17, -0.03], [0.21, -0.012], [0.208, 0.022], [0.17, 0.034]], 16, true)).in(0, 0.83, -0.215, 0.35, 0, 0, () => c.lathe([[0.0, 0.03], [0.05, 0.0], [0, -0.1]], 5, false, 0.4));
  rigid(out, c, B.chest, 0.85, KIND.cloth);
  rigid(out, m, B.chest, 0.28, KIND.metal);
  rigid(out, pack, B.pack, 0.85, KIND.cloth);
  rigid(out, hd, B.head, 0.12, KIND.eye);
  rigid(out, hm, B.head, 0.3, KIND.metal);
}
