import * as THREE from 'three';
import { prop, type PropId, type SolidSpec } from '../data/props';
import { Kit, type P3 } from './kit';

export interface PropModel {
  geo: THREE.BufferGeometry;
  /** Pieza que gira (aspas). */
  spin?: { geo: THREE.BufferGeometry; x: number; y: number; z: number; speed: number };
}

const C = {
  wood: '#8a5a34', dark: '#5b3a24', light: '#b98a55', gray: '#8f8273', plaster: '#efe5d0', tile: '#bf5f38', stone: '#9f968a', stone2: '#7d766d', brick: '#a5533c',
  straw: '#dcb558', straw2: '#c2953d', metal: '#7d878c', metal2: '#4c5257', rust: '#8f4d2e', red: '#b7372b', canvas: '#8d8a5a', white: '#eeeae0', green: '#4c7a3b',
  leaf: '#4f6b32', leafTop: '#7f9444', olive: '#7d8a63', oliveTop: '#a9b28a', pine: '#3b6138', pineTop: '#6d8f49', fir: '#2f5548', snow: '#f1f6fb', bark: '#6d5140', bark2: '#8a7561',
  gold: '#d8a531', glass: '#6fa3b0', lit: '#ffd27a', black: '#26221f', sand: '#d9b27a', sand2: '#bf9258', concrete: '#a7a398',
} as const;

type Fn = (k: Kit, v: number) => PropModel['spin'] | void;

const windowAt = (k: Kit, x: number, y: number, z: number, ry: number, w = 0.7, h = 0.85, frame: string = C.wood, lit = false): void => {
  k.in(x, y, z, 0, ry, 0, () => {
    k.color(frame).box(w + 0.18, h + 0.18, 0.12, 0.03);
    k.in(0, 0.09, 0.05, 0, 0, 0, () => { k.glow(lit ? 0.55 : 0).color(lit ? C.lit : C.glass).box(w, h, 0.05, 0.01); k.glow(0); });
    k.color(frame).in(0, 0.09, 0.09, 0, 0, 0, () => k.box(0.07, h, 0.04, 0.01));
    k.in(0, 0.09 + h * 0.48, 0.09, 0, 0, 0, () => k.box(w, 0.07, 0.04, 0.01));
    k.in(0, -0.02, 0.07, 0, 0, 0, () => k.box(w + 0.3, 0.09, 0.2, 0.03));
  });
};
const doorAt = (k: Kit, x: number, z: number, ry: number, w = 0.9, h = 1.55, col: string = C.dark): void => {
  k.in(x, 0, z, 0, ry, 0, () => {
    k.color(C.wood).box(w + 0.24, h + 0.13, 0.14, 0.04);
    k.color(col).in(0, 0.02, 0.05, 0, 0, 0, () => k.box(w, h, 0.09, 0.03));
    k.color(col, 0.75).in(0, 0.1, 0.1, 0, 0, 0, () => k.box(0.05, h - 0.15, 0.03, 0.01));
    k.color(C.gold).in(w * 0.33, h * 0.48, 0.13, 0, 0, 0, () => k.ball(0.055, 0.055, 0.055, 1));
  });
};
/** Pared de sillares irregulares. */
const stones = (k: Kit, w: number, h: number, d: number, sx = 0.55, sy = 0.34, col: string = C.stone, ragged = 0): void => {
  const rows = Math.max(1, Math.round(h / sy)), ry = h / rows;
  const tall = Array.from({ length: 24 }, (_, i) => 1 - ragged * (0.15 + 0.85 * Math.abs(Math.sin(i * 1.3 + k.rng.next() * 0.9))));
  for (let r = 0; r < rows; r++) {
    const n = Math.max(1, Math.round(w / sx)), cw = w / n, off = r % 2 ? cw * 0.5 : 0;
    for (let i = 0; i < n + (r % 2); i++) {
      const x0 = Math.max(-w / 2, -w / 2 + i * cw - off), x1 = Math.min(w / 2, -w / 2 + (i + 1) * cw - off);
      if (x1 - x0 < 0.05) continue;
      if (ragged && r / rows > tall[Math.floor((((x0 + x1) / 2 + w / 2) / w) * 7.99)]!) continue;
      k.color(col, k.rng.range(0.86, 1.1)).in((x0 + x1) / 2, r * ry, k.rng.range(-0.02, 0.02), 0, 0, 0, () => k.box(x1 - x0 - 0.02, ry - 0.015, d * k.rng.range(0.94, 1.05), 0.05));
    }
  }
};
const planks = (k: Kit, w: number, h: number, d: number, col: string = C.wood, n = Math.round(w / 0.42)): void => {
  for (let i = 0; i < n; i++) k.color(col, k.rng.range(0.85, 1.12)).in(-w / 2 + (w / n) * (i + 0.5), 0, 0, 0, 0, 0, () => k.box(w / n - 0.02, h * k.rng.range(0.985, 1.01), d, 0.03));
};
const boxHouse = (k: Kit, hx: number, hz: number, h: number, wall: string): void => { k.color(wall).box(hx * 2, h, hz * 2, 0.08); };
/** Hojas en racimo. */
const crown = (k: Kit, list: readonly (readonly [number, number, number, number])[], col: string, top: string, flat = 0.82, rough = 0.2): void => {
  for (const [x, y, z, r] of list) k.color(col).in(x, y, z, 0, k.rng.range(0, 6), 0, () => k.blob(r, r * flat, r, rough, 2.4, 2, { top }));
};
const flowerPot = (k: Kit, x: number, y: number, z: number, col = '#d2425a'): void => {
  k.in(x, y, z, 0, 0, 0, () => {
    k.color(C.tile).cyl(0.11, 0.15, 0.22, 7);
    k.color('#5b8a3c').in(0, 0.3, 0, 0, 0, 0, () => k.blob(0.19, 0.16, 0.19, 0.25, 2, 1));
    for (let i = 0; i < 4; i++) { const a = i * 1.7; k.color(col).in(Math.cos(a) * 0.13, 0.38, Math.sin(a) * 0.13, 0, 0, 0, () => k.ball(0.055, 0.055, 0.055, 0)); }
  });
};
const barrel = (k: Kit, body: string, band: string): void => {
  k.color(body).lathe([[0, 0], [0.33, 0], [0.37, 0.05], [0.385, 0.5], [0.37, 0.95], [0.33, 1], [0, 1]], 14);
  for (const y of [0.14, 0.5, 0.86]) k.color(band).in(0, y, 0, 0, 0, 0, () => k.tubeRing(0.378, 0.03, 14, 5));
};
/** Cara de cerdo esculpida, mirando a +z. */
const pigFace = (k: Kit, r: number, col: string): void => {
  k.color(col).ball(r, r * 0.95, r * 0.92);
  k.color(col, 1.05).in(0, -r * 0.12, r * 0.86, Math.PI / 2, 0, 0, () => k.cyl(r * 0.42, r * 0.38, r * 0.36, 12));
  for (const s of [-1, 1]) {
    k.color(col, 0.45).in(s * r * 0.15, -r * 0.12, r * 1.23, 0, 0, 0, () => k.ball(r * 0.075, r * 0.11, r * 0.03, 1));
    k.color(col, 0.5).in(s * r * 0.36, r * 0.24, r * 0.83, 0, 0, 0, () => k.ball(r * 0.1, r * 0.13, r * 0.06, 1));
    k.color(col, 0.95).in(s * r * 0.62, r * 0.78, 0, 0.35, 0, -s * 0.55, () => k.lathe([[r * 0.34, 0], [r * 0.22, r * 0.34], [0, r * 0.62]], 7, true, 0.42));
  }
};
/** La trufa: piel de verrugas en punta y un tajo que deja ver la carne veteada. */
function truffle(k: Kit): void {
  const R: P3 = [6.7, 4.7, 6.3], Y = 3.3, n: P3 = [-0.42, 0.2, 0.885], cut = 5.35, N = Math.round(330 / Kit.lod);
  k.color('#2a1c18').in(0, Y, 0, 0, 0, 0, () => k.blob(R[0], R[1], R[2], 0.07, 1.6, Kit.lod > 1 ? 3 : 4));
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N; if (y < -0.72) continue;
    const a = i * 2.399963, r = Math.sqrt(1 - y * y), x = Math.cos(a) * r, z = Math.sin(a) * r;
    // Normal del elipsoide, para que cada verruga salga recta de la piel.
    let nx = x / R[0], ny = y / R[1], nz = z / R[2]; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const s = k.rng.range(0.82, 1.2) * Math.sqrt(330 / N);
    k.color(k.rng.pick(['#4a332b', '#3d2a24', '#573c31', '#442f29']), k.rng.range(0.9, 1.15)).in(x * R[0] * 0.965, Y + y * R[1] * 0.965, z * R[2] * 0.965, Math.acos(ny), Math.atan2(nx, nz), 0, () => k.in(0, 0, 0, 0, k.rng.range(0, 2), 0, () => k.lathe([[0.84 * s, 0], [0.5 * s, 0.33 * s], [0.12 * s, 0.52 * s], [0, 0.54 * s]], k.rng.int(5, 6))));
  }
  const d = cut + n[1] * Y; k.slice(n, d, '#8a6552');
  // Vetas claras sobre el corte: líneas que serpentean y se ramifican.
  const c: P3 = [n[0] * d, n[1] * d, n[2] * d], u: P3 = [n[2] / Math.hypot(n[0], n[2]), 0, -n[0] / Math.hypot(n[0], n[2])], w: P3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const at = (p: number, q: number): P3 => { const h = 0.03; return [c[0] + u[0] * p + w[0] * q + n[0] * h, c[1] + u[1] * p + w[1] * q + n[1] * h, c[2] + u[2] * p + w[2] * q + n[2] * h]; };
  const inside = (p: number, q: number): boolean => { const v = at(p, q); return (v[0] / R[0]) ** 2 + ((v[1] - Y) / R[1]) ** 2 + (v[2] / R[2]) ** 2 < 0.9; };
  // El centro del corte cae donde el eje de la trufa atraviesa el plano, no a sus pies.
  const mid = cut - 0, cp = (n[0] * mid - c[0]) * u[0] + (Y + n[1] * mid - c[1]) * u[1] + (n[2] * mid - c[2]) * u[2], cq = (n[0] * mid - c[0]) * w[0] + (Y + n[1] * mid - c[1]) * w[1] + (n[2] * mid - c[2]) * w[2];
  for (let i = 0; i < 70; i++) {
    const a = i * 2.4, e = Math.sqrt((i + 0.5) / 70) * 3.9;
    let p = cp + Math.cos(a) * e, q = cq + Math.sin(a) * e * 0.8, t = k.rng.range(0, 6.28); const l: P3[] = [];
    for (let j = 0; j < 11; j++) { if (!inside(p, q)) break; l.push(at(p, q)); t += k.rng.range(-0.95, 0.95); p += Math.cos(t) * 0.2; q += Math.sin(t) * 0.2; }
    if (l.length > 3) k.color('#e9d3b4').tube(l, k.rng.range(0.035, 0.08), 0.015, 4);
  }
}

const tent = (k: Kit, hx: number, hz: number, h: number, rise: number, a: string, b: string, stripes = 6): void => {
  const w = (hx * 2) / stripes;
  for (let i = 0; i < stripes; i++) {
    const x = -hx + w * (i + 0.5), col = i % 2 ? a : b;
    k.color(col).in(x, h, 0, 0, 0, 0, () => { k.prism(w, hz * 2 + 0.3, rise); });
    k.color(col, 0.92).in(x, 0, 0, 0, 0, 0, () => k.box(w, h + 0.02, hz * 2, 0.02));
  }
  k.color(C.dark);
  for (const s of [-1, 1]) k.in(s * (hx + 0.04), 0, 0, 0, 0, 0, () => k.cyl(0.06, 0.05, h + rise + 0.28, 6));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.color('#cbbf95').tube([[sx * hx, h * 0.98, sz * hz], [sx * (hx + 0.5), 0.02, sz * (hz + 0.6)]], 0.018, 0.018, 4);
};
const wheel = (k: Kit, r: number, col: string = C.dark): void => {
  k.color(col).tubeRing(r, r * 0.13, 14, 5);
  for (let i = 0; i < 4; i++) k.in(0, 0, 0, 0, (i * Math.PI) / 4, 0, () => k.in(0, -0.03, 0, 0, 0, 0, () => k.box(r * 1.9, 0.06, 0.07, 0.02)));
  k.in(0, -0.07, 0, 0, 0, 0, () => k.cyl(r * 0.2, r * 0.2, 0.14, 8));
};

const M: Record<PropId, Fn> = {
  // ── Vegetación ─────────────────────────────────────────────────────────────
  encina: (k, v) => {
    k.color(C.bark).tube([[0, -0.2, 0], [0.05, 0.6, 0], [-0.04, 1.3, 0.05], [0.05, 2, 0]], 0.36, 0.22, 8);
    k.tube([[0, 1.1, 0], [0.55, 1.75, 0.2], [0.95, 2.3, 0.3]], 0.17, 0.09, 6); k.tube([[0, 1.2, 0], [-0.5, 1.8, -0.3], [-0.9, 2.3, -0.35]], 0.16, 0.08, 6);
    k.sway(1);
    crown(k, v % 2 ? [[0, 3.05, 0, 1.35], [1.15, 2.65, 0.35, 1], [-1.1, 2.7, -0.35, 1.05], [0.1, 2.65, 1.1, 0.95], [-0.1, 2.75, -1.15, 0.95]]
      : [[0.1, 3.15, 0.1, 1.25], [1.2, 2.6, -0.3, 0.95], [-1.05, 2.75, 0.5, 1.1], [0.35, 2.55, 1.15, 0.9], [-0.35, 2.6, -1.1, 1]], C.leaf, C.leafTop);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 1.35 + (i % 3) * 0.2; k.color('#c98f3a').in(Math.cos(a) * r, 2.05 + (i % 4) * 0.12, Math.sin(a) * r, 0, 0, 0, () => k.ball(0.07, 0.1, 0.07, 0)); }
  },
  olivo: (k) => {
    k.color(C.bark2).tube([[0, -0.2, 0], [0.12, 0.45, 0.05], [-0.1, 0.9, -0.08], [0.32, 1.7, 0.1]], 0.36, 0.13, 7);
    k.tube([[0, 0.7, 0], [-0.4, 1.3, 0.15], [-0.62, 1.9, 0.1]], 0.2, 0.1, 6);
    k.sway(1.2);
    crown(k, [[0.5, 2.25, 0.05, 0.85], [-0.65, 2.2, 0.15, 0.8], [0, 2.6, -0.3, 0.78], [0.1, 2.1, 0.7, 0.6]], C.olive, C.oliveTop, 0.8, 0.28);
    for (let i = 0; i < 6; i++) { const a = i * 2.1; k.color('#3e3a2c').in(Math.cos(a) * 0.95, 1.85 + (i % 3) * 0.2, Math.sin(a) * 0.8, 0, 0, 0, () => k.ball(0.06, 0.08, 0.06, 0)); }
  },
  pino: (k, v) => {
    k.color('#8d5f43').tube([[0, -0.2, 0], [0.1, 1.4, 0], [v % 2 ? -0.1 : 0.2, 3, 0.05], [0.1, 4, 0]], 0.27, 0.15, 7);
    k.tube([[0.08, 2.8, 0], [0.8, 3.7, 0.3]], 0.1, 0.06, 5); k.tube([[0.08, 3, 0], [-0.7, 3.8, -0.3]], 0.1, 0.06, 5);
    k.sway(1.1);
    crown(k, [[0.1, 4.55, 0, 1.45], [1.1, 4.2, 0.35, 0.9], [-1, 4.25, -0.3, 1], [0, 4.2, 1, 0.85], [0.1, 4.2, -1.05, 0.85]], C.pine, C.pineTop, 0.5, 0.2);
  },
  abeto: (k) => {
    k.color(C.bark).cyl(0.26, 0.2, 1.1, 7);
    const layers: [number, number, number][] = [[0.75, 1.5, 1.7], [1.75, 1.22, 1.5], [2.7, 0.9, 1.35], [3.55, 0.55, 1.15]];
    for (const [y, r, h] of layers) {
      k.sway(y * 0.32);
      k.color(C.fir).in(0, y, 0, 0, k.rng.range(0, 1), 0, () => k.lathe([[0, 0.12], [r * 0.7, 0.04], [r, -0.1], [r * 0.62, h * 0.4], [0.05, h]], 10, false));
      k.color(C.snow).in(0, y + 0.02, 0, 0, k.rng.range(0, 1), 0, () => k.lathe([[r * 1.01, -0.09], [r * 0.93, 0.05], [r * 0.6, h * 0.45], [0.02, h * 1.03]], 9, true));
    }
  },
  cipres: (k) => {
    k.color(C.bark).cyl(0.2, 0.17, 0.7, 7);
    k.sway(0.8).color('#36552f').in(0, 2.65, 0, 0, 0, 0, () => k.blob(0.62, 2.35, 0.62, 0.13, 3.2, 3, { top: '#5c7a3d' }));
  },
  palmera: (k) => {
    const tr: P3[] = [[0, -0.2, 0], [0.12, 1.1, 0], [0.32, 2.4, 0.05], [0.62, 3.6, 0.05], [0.95, 4.5, 0]];
    k.color('#9b7a52').tube(tr, 0.25, 0.15, 8);
    for (let i = 0; i < 9; i++) { const f = i / 9, p = f * 4, a = tr[Math.floor(p)]!, b = tr[Math.floor(p) + 1]!, q = p % 1; k.color('#7c5f3d').in(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q, 0, 0, -0.2, () => k.tubeRing(0.25 - f * 0.09, 0.03, 9, 4)); }
    k.color('#6d4a2b'); for (let i = 0; i < 3; i++) k.in(0.95 + Math.cos(i * 2.1) * 0.2, 4.35, Math.sin(i * 2.1) * 0.2, 0, 0, 0, () => k.ball(0.15, 0.17, 0.15, 1));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, len = 1.9 + (i % 3) * 0.2, lift = 0.35 + (i % 2) * 0.3;
      k.color(i % 2 ? '#5e8b3a' : '#79a24a').in(0.95, 4.5, 0, 0, a, 0, () => {
        for (let s = 0; s < 4; s++) {
          const u = s / 4, w = (s + 1) / 4;
          const yy = (t: number): number => lift * Math.sin(t * 2.2) - t * t * 1.5;
          const hw = (t: number): number => 0.28 * Math.sin(Math.min(1, t * 1.05 + 0.12) * Math.PI) + 0.02;
          for (const sd of [-1, 1]) k.quad([u * len, yy(u), 0], [w * len, yy(w), 0], [w * len, yy(w) - hw(w) * 0.45, sd * hw(w)], [u * len, yy(u) - hw(u) * 0.45, sd * hw(u)], [u * 3, w * 3, w * 3, u * 3], [0.8, 0.95, 1.15, 1.05]);
        }
      });
    }
  },
  cactus: (k) => {
    k.color('#5f8a4a');
    const arm = (p: P3[], r: number): void => { k.tube(p, r, r * 0.94, 9); const e = p[p.length - 1]!; k.in(e[0], e[1], e[2], 0, 0, 0, () => k.ball(r * 0.94, r * 0.8, r * 0.94, 1)); };
    arm([[0, -0.1, 0], [0, 1, 0], [0.02, 2.1, 0]], 0.3);
    arm([[0.2, 0.95, 0], [0.62, 1, 0], [0.72, 1.3, 0], [0.72, 1.75, 0]], 0.17); arm([[-0.2, 1.2, 0], [-0.55, 1.25, 0.05], [-0.62, 1.5, 0.05], [-0.62, 1.85, 0.05]], 0.15);
    k.color('#e05a86').in(0.02, 2.32, 0, 0, 0, 0, () => k.blob(0.16, 0.11, 0.16, 0.3, 3, 1)); k.in(0.72, 1.92, 0, 0, 0, 0, () => k.blob(0.1, 0.08, 0.1, 0.3, 3, 1));
    k.color('#e9e2bd'); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 0.2 + (i / 26) * 1.9; k.in(Math.cos(a) * 0.3, y, Math.sin(a) * 0.3, 0, 0, 0, () => k.ball(0.022, 0.022, 0.022, 0)); }
  },
  arbol_seco: (k, v) => {
    k.color(C.bark2).tube([[0, -0.2, 0], [0.08, 0.9, 0.04], [-0.05, 1.9, 0], [0.14, 2.9, 0.1]], 0.25, 0.07, 7);
    for (let i = 0; i < 5; i++) {
      const a = i * 2.3 + v, y = 1.2 + i * 0.32, l = 1.15 - i * 0.12;
      k.tube([[0, y, 0], [Math.cos(a) * l * 0.55, y + 0.35, Math.sin(a) * l * 0.55], [Math.cos(a + 0.3) * l, y + 0.95, Math.sin(a + 0.3) * l]], 0.09, 0.025, 5);
    }
  },
  arbol_quemado: (k, v) => {
    k.color('#2b2522').tube([[0, -0.2, 0], [0.06, 0.9, 0], [v % 2 ? 0.15 : -0.1, 1.9, 0.05], [0.05, 2.5, 0]], 0.26, 0.1, 7);
    k.tube([[0, 1.1, 0], [0.55, 1.6, 0.15], [0.7, 2.05, 0.2]], 0.1, 0.03, 5); k.tube([[0, 1.5, 0], [-0.42, 1.95, -0.2]], 0.08, 0.03, 5);
    k.glow(0.55).color('#ff6a22'); for (let i = 0; i < 6; i++) { const a = i * 2.4; k.in(Math.cos(a) * 0.23, 0.3 + i * 0.28, Math.sin(a) * 0.22, 0, 0, 0, () => k.ball(0.04, 0.09, 0.04, 0)); } k.glow(0);
  },
  tocon: (k) => {
    k.color(C.bark).lathe([[0.42, -0.1], [0.36, 0.12], [0.33, 0.42]], 10, true);
    k.color('#d2a870').in(0, 0.41, 0, 0, 0, 0, () => k.cyl(0.33, 0.32, 0.03, 10)); k.color('#a87d4a').in(0, 0.435, 0, 0, 0, 0, () => k.tubeRing(0.2, 0.012, 12, 3)); k.in(0, 0.435, 0, 0, 0, 0, () => k.tubeRing(0.1, 0.012, 10, 3));
  },
  arbusto: (k, v) => {
    k.sway(1.2); const f = v % 3;
    crown(k, [[0, 0.42, 0, 0.55], [0.36, 0.32, 0.18, 0.38], [-0.34, 0.34, -0.12, 0.42], [0.05, 0.32, -0.38, 0.34]], f === 2 ? C.olive : '#557236', f === 2 ? C.oliveTop : '#8ba04c', 0.9, 0.26);
    if (f < 2) for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.3 + (i % 3) * 0.14; k.color(f ? '#e8c53e' : '#c65a9a').in(Math.cos(a) * r, 0.55 + (i % 4) * 0.1, Math.sin(a) * r, 0, 0, 0, () => k.ball(0.055, 0.055, 0.055, 0)); }
  },
  // ── Rocas ──────────────────────────────────────────────────────────────────
  roca_s: (k) => { k.color(C.stone).in(0, 0.22, 0, 0, 0, 0, () => k.blob(0.6, 0.42, 0.52, 0.22, 1.6, 2, { flat: true })); k.in(0.42, 0.1, 0.3, 0, 0, 0, () => k.blob(0.25, 0.2, 0.22, 0.2, 2, 1, { flat: true })); },
  roca_m: (k) => { k.color(C.stone).in(0, 0.5, 0, 0, 0, 0, () => k.blob(1.12, 0.92, 1.02, 0.2, 1.5, 2, { flat: true })); k.in(0.8, 0.22, 0.6, 0, 0, 0, () => k.blob(0.45, 0.4, 0.4, 0.2, 2, 1, { flat: true })); },
  roca_l: (k) => { k.color(C.stone).in(0, 1, 0, 0, 0, 0, () => k.blob(2, 1.75, 1.9, 0.18, 1.4, 3, { flat: true })); k.color(C.stone2).in(1.5, 0.4, 0.9, 0, 0, 0, () => k.blob(0.75, 0.7, 0.7, 0.2, 2, 2, { flat: true })); },
  basalto: (k) => {
    for (const [x, z, h] of [[0, 0, 3.15], [0.62, 0.1, 2.5], [-0.6, 0.15, 2.8], [0.3, 0.58, 1.9], [-0.32, -0.55, 2.2], [0.35, -0.55, 2.9], [-0.33, 0.68, 1.3], [0.95, -0.4, 1.1], [-0.95, -0.35, 1.5]] as const) {
      k.color('#45414a').in(x, -0.3, z, 0, 0.3, 0, () => k.cyl(0.36, 0.34, h + 0.3, 6, 0.05));
    }
  },
  // ── Campo ──────────────────────────────────────────────────────────────────
  valla: (k) => {
    for (const x of [-1.1, 0, 1.1]) k.color(C.wood).in(x, -0.15, 0, k.rng.range(-0.04, 0.04), 0, k.rng.range(-0.04, 0.04), () => k.box(0.15, 1.12, 0.15, 0.04));
    for (const y of [0.32, 0.68]) k.color(C.light).in(0, y, 0.09, 0, 0, k.rng.range(-0.03, 0.03), () => k.box(2.55, 0.15, 0.06, 0.02));
  },
  muro: (k) => { stones(k, 3, 0.86, 0.46, 0.5, 0.29); for (let i = 0; i < 6; i++) k.color(C.stone2).in(-1.25 + i * 0.5, 0.84, 0, 0, k.rng.range(-0.1, 0.1), 0, () => k.box(0.47, 0.2, 0.56, 0.06)); },
  muro_alto: (k) => { k.color(C.plaster, 0.94).box(3, 2.2, 0.5, 0.05); k.color(C.tile); for (let i = 0; i < 8; i++) k.in(-1.31 + i * 0.375, 2.2, 0, 0, 0, 0, () => k.box(0.35, 0.13, 0.72, 0.05)); k.color(C.brick); for (const [x, y] of [[-0.9, 0.3], [-0.55, 0.45], [1, 1.3], [0.7, 1.45], [0.2, 0.15]] as const) k.in(x, y, 0.235, 0, 0, 0, () => k.box(0.32, 0.12, 0.06, 0.02)); },
  fardo: (k) => {
    k.color(C.straw).box(1.24, 1.12, 1.24, 0.16);
    for (const x of [-0.3, 0.3]) k.color(C.straw2, 0.8).in(x, 0.565, 0, 0, 0, Math.PI / 2, () => k.box(1.16, 0.04, 1.28, 0.02));
    for (let i = 0; i < 22; i++) k.color(i % 2 ? '#ecca72' : C.straw2).in(k.rng.range(-0.55, 0.55), k.rng.range(0.08, 1.1), k.rng.range(-0.62, 0.62), k.rng.range(-1, 1), k.rng.range(0, 3), k.rng.range(-1, 1), () => k.box(0.32, 0.03, 0.03, 0.01));
  },
  carro: (k) => {
    k.color(C.wood).in(0, 0.52, 0, 0, 0, 0, () => k.box(2.1, 0.12, 1.15, 0.03));
    for (const s of [-1, 1]) { k.color(C.light).in(0, 0.6, s * 0.56, 0, 0, 0, () => k.box(2.1, 0.36, 0.08, 0.03)); k.in(s * -0.15 + 0.1, 0.46, s * 0.72, Math.PI / 2, 0, 0, () => wheel(k, 0.45)); }
    k.color(C.straw).in(-0.1, 0.72, 0, 0, 0, 0, () => k.blob(0.95, 0.42, 0.55, 0.2, 2, 2));
    for (const s of [-1, 1]) k.color(C.dark).tube([[1, 0.56, s * 0.35], [1.75, 0.35, s * 0.3]], 0.05, 0.04, 5);
  },
  pozo: (k) => {
    for (let r = 0; r < 3; r++) for (let i = 0; i < 10; i++) { const a = ((i + (r % 2) * 0.5) / 10) * Math.PI * 2; k.color(C.stone, k.rng.range(0.85, 1.12)).in(Math.cos(a) * 0.72, r * 0.3, Math.sin(a) * 0.72, 0, -a + Math.PI / 2, 0, () => k.box(0.47, 0.3, 0.26, 0.05)); }
    k.color('#1c2a30').in(0, 0.55, 0, 0, 0, 0, () => k.cyl(0.6, 0.6, 0.05, 12));
    for (const s of [-1, 1]) k.color(C.wood).in(s * 0.75, 0.6, 0, 0, 0, 0, () => k.box(0.12, 1.4, 0.12, 0.03));
    k.color(C.tile).in(0, 1.95, 0, 0, 0, 0, () => k.gable(1.6, 1, 0.42, 0.1, 0.12)); k.color(C.dark).in(-0.75, 1.72, 0, 0, 0, -Math.PI / 2, () => k.cyl(0.06, 0.06, 1.5, 6)); k.color(C.light).in(0.1, 1.1, 0, 0, 0, 0, () => k.cyl(0.13, 0.16, 0.25, 8));
  },
  espantapajaros: (k) => {
    k.color(C.wood).in(0, 0, 0, 0, 0, 0, () => k.cyl(0.06, 0.05, 1.5, 5)); k.in(-0.62, 1.12, 0, 0, 0, -Math.PI / 2, () => k.cyl(0.04, 0.04, 1.24, 5));
    k.color('#5f6e8f').in(0, 0.72, 0, 0, 0, 0, () => k.lathe([[0.3, 0], [0.24, 0.3], [0.17, 0.52]], 8, true)); for (const s of [-1, 1]) k.in(s * 0.32, 1.12, 0, 0, 0, s * Math.PI / 2, () => k.lathe([[0.12, -0.2], [0.11, 0.2]], 7));
    k.color('#8b8b90').in(0, 1.52, 0, 0, 0, 0, () => k.ball(0.22, 0.2, 0.21)); k.in(0, 1.46, 0.2, Math.PI / 2, 0, 0, () => k.lathe([[0.11, 0], [0.07, 0.22], [0, 0.26]], 7)); for (const s of [-1, 1]) k.in(s * 0.12, 1.66, 0, 0, 0, -s * 0.25, () => k.cone(0.07, 0.2, 4));
    k.color(C.straw).in(0, 1.7, 0, 0.1, 0, 0.1, () => { k.cyl(0.36, 0.34, 0.04, 9); k.cyl(0.18, 0.14, 0.2, 9); });
  },
  huerto: (k, v) => {
    for (let r = 0; r < 4; r++) {
      const z = -0.95 + r * 0.63;
      k.color('#6d4a30').in(0, 0.02, z, 0, 0, 0, () => k.blob(1.5, 0.13, 0.24, 0.1, 2, 2));
      for (let i = 0; i < 5; i++) {
        const x = -1.2 + i * 0.6;
        if ((r + v) % 2) k.sway(0.5).color('#7fae5a').in(x, 0.24, z, 0, 0, 0, () => k.blob(0.2, 0.17, 0.2, 0.22, 3, 1)).sway(0);
        else { k.color('#e2782c').in(x, 0.1, z, 0, 0, 0, () => k.cyl(0.05, 0.08, 0.1, 6)); k.sway(0.8).color('#6d9a3e'); for (let q = 0; q < 3; q++) k.in(x, 0.18, z, Math.cos(q * 2) * 0.35, 0, Math.sin(q * 2) * 0.35, () => k.cone(0.04, 0.26, 4)); k.sway(0); }
      }
    }
  },
  // ── Edificios ──────────────────────────────────────────────────────────────
  casa_paja: (k) => {
    k.color('#e3c069').box(4.5, 1.95, 3.9, 0.12); k.in(0, 1.9, 0, 0, 0, 0, () => k.prism(4.5, 3.9, 1.5));
    for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1; k.color(i % 3 ? C.straw2 : '#f0d385').in(k.rng.range(-2.2, 2.2), k.rng.range(0.1, 1.6), s * 1.96, 0, 0, k.rng.range(-0.25, 0.25), () => k.box(0.05, k.rng.range(0.4, 0.9), 0.05, 0.01)); }
    for (const s of [1, -1]) for (let r = 0; r < 4; r++) k.color(r % 2 ? '#cfa347' : '#dcb558').in(0, 3.42 - r * 0.42, s * (0.28 + r * 0.55), s * 0.66, 0, 0, () => k.in(0, 0, s * 0.2, 0, 0, 0, () => k.box(5.1, 0.2, 0.85, 0.08)));
    k.color('#b98a35').in(0, 3.45, 0, 0, 0, 0, () => k.box(5.15, 0.22, 0.5, 0.1));
    doorAt(k, -0.7, 1.96, 0, 0.9, 1.5, '#9a6b32'); windowAt(k, 1, 0.75, 1.96, 0, 0.7, 0.6, '#a87a3c'); windowAt(k, 2.26, 0.8, 0, Math.PI / 2, 0.7, 0.6, '#a87a3c'); windowAt(k, -2.26, 0.8, 0.2, -Math.PI / 2, 0.6, 0.6, '#a87a3c');
  },
  casa_madera: (k, v) => {
    const w = v % 2 ? '#94633a' : '#a0764a';
    k.color(w, 0.8).box(5.2, 2.3, 4.2, 0.05); k.in(0, 2.28, 0, 0, 0, 0, () => k.prism(5.2, 4.2, 1.5));
    for (const s of [1, -1]) { k.in(0, 0, s * 2.12, 0, 0, 0, () => planks(k, 5.3, 2.3, 0.14, w)); k.in(s * 2.62, 0, 0, 0, Math.PI / 2, 0, () => planks(k, 4.3, 2.3, 0.14, w)); }
    k.color(v % 2 ? '#6e3b2a' : '#50613f').in(0, 2.32, 0, 0, 0, 0, () => k.gable(5.4, 4.4, 1.5, 0.2, 0.35));
    for (const sx of [1, -1]) for (const sz of [1, -1]) k.color(C.dark).in(sx * 2.62, 0, sz * 2.12, 0, 0, 0, () => k.box(0.26, 2.4, 0.26, 0.05));
    k.color(C.stone).in(1.6, 2.6, -0.9, 0, 0, 0, () => k.box(0.6, 1.9, 0.6, 0.08)); doorAt(k, 0.7, 2.18, 0, 0.95, 1.65); windowAt(k, -1.2, 0.95, 2.18, 0, 0.8, 0.75, C.light, true); windowAt(k, 2.68, 0.95, 0, Math.PI / 2, 0.8, 0.75, C.light); windowAt(k, -2.68, 0.95, 0, -Math.PI / 2, 0.8, 0.75, C.light, true); windowAt(k, 0, 0.95, -2.18, Math.PI, 0.8, 0.75, C.light);
  },
  casa_ladrillo: (k, v) => {
    boxHouse(k, 2.95, 2.35, 2.9, C.brick); k.color(C.brick).in(0, 2.88, 0, 0, 0, 0, () => k.prism(5.9, 4.7, 1.5));
    for (let i = 0; i < 46; i++) { const f = i % 4, a = k.rng.range(-0.92, 0.92), y = Math.round(k.rng.range(0.5, 21)) * 0.13; const x = f < 2 ? a * 2.7 : (f === 2 ? 1 : -1) * 2.95, z = f < 2 ? (f ? 1 : -1) * 2.35 : a * 2.1; k.color(i % 3 ? '#8d4330' : '#bd6a4b').in(x, y, z, 0, f < 2 ? 0 : Math.PI / 2, 0, () => k.box(0.34, 0.12, 0.07, 0.02)); }
    k.color(v % 2 ? '#5a5f68' : '#7b3b2c').in(0, 2.92, 0, 0, 0, 0, () => k.gable(6, 4.8, 1.5, 0.2, 0.3)); k.color(C.white).in(0, 0, 0, 0, 0, 0, () => k.box(6.05, 0.28, 4.85, 0.06));
    k.color('#8d4330').in(1.7, 0, 0.9, 0, 0, 0, () => { k.box(0.7, 5, 0.7, 0.05); k.color(C.stone).in(0, 5, 0, 0, 0, 0, () => k.box(0.86, 0.16, 0.86, 0.04)); });
    doorAt(k, -1.1, 2.4, 0, 1, 1.75, '#2f5a4a'); for (const [x, z, r, l] of [[0.9, 2.42, 0, true], [-1.2, -2.42, Math.PI, false], [1.2, -2.42, Math.PI, true]] as const) windowAt(k, x, 1.05, z, r, 0.85, 0.95, C.white, l); windowAt(k, 3.02, 1.05, 0, Math.PI / 2, 0.85, 0.95, C.white, true); windowAt(k, -3.02, 1.05, 0, -Math.PI / 2, 0.85, 0.95, C.white);
    flowerPot(k, 0.6, 0.98, 2.62); flowerPot(k, 1.2, 0.98, 2.62, '#e8a03a');
  },
  casa_blanca: (k, v) => {
    const blue = ['#2f6f9f', '#3f8a7a', '#a8432f'][v % 3]!;
    k.color(C.plaster, 1.03).box(5.6, 2.9, 4.6, 0.14); k.in(-1.2, 2.9, -0.8, 0, 0, 0, () => k.box(2.6, 1.6, 2.4, 0.12));
    k.color(blue).in(0, 0, 0, 0, 0, 0, () => k.box(5.68, 0.3, 4.68, 0.1));
    k.color(C.plaster, 0.96); for (const s of [1, -1]) { k.in(0, 2.86, s * 2.2, 0, 0, 0, () => k.box(5.6, 0.4, 0.22, 0.07)); k.in(s * 2.7, 2.86, 0, 0, 0, 0, () => k.box(0.22, 0.4, 4.6, 0.07)); }
    k.color(C.tile).in(-1.2, 4.5, -0.8, 0, 0, 0, () => k.gable(2.6, 2.4, 0.45, 0.13, 0.18)); k.in(1.2, 2.2, 2.45, 0.35, 0, 0, () => k.box(1.9, 0.1, 0.7, 0.03));
    doorAt(k, 1.2, 2.32, 0, 0.95, 1.7, blue); for (const [x, y, z, r] of [[-1.3, 1, 2.34, 0], [-1.2, 3.35, 0.42, 0], [-1.2, 1, -2.34, Math.PI], [1.4, 1, -2.34, Math.PI]] as const) windowAt(k, x, y, z, r, 0.7, 0.9, blue, x < 0); windowAt(k, 2.84, 1, 0, Math.PI / 2, 0.7, 0.9, blue, true); windowAt(k, -2.84, 1, 0, -Math.PI / 2, 0.7, 0.9, blue);
    flowerPot(k, -1.6, 0.96, 2.52); flowerPot(k, -1, 0.96, 2.52, '#e35d8a'); flowerPot(k, 0.4, 0, 2.7, '#e35d8a'); flowerPot(k, 2, 0, 2.7); flowerPot(k, 2.2, 3.26, 1.7, '#e8a03a');
  },
  granero: (k) => {
    k.color(C.red, 0.8).box(7, 3, 5.2, 0.05); k.in(0, 2.98, 0, 0, 0, 0, () => k.prism(7, 5.2, 2));
    for (const s of [1, -1]) { k.in(0, 0, s * 2.62, 0, 0, 0, () => planks(k, 7.1, 3, 0.14, C.red, 15)); k.in(s * 3.52, 0, 0, 0, Math.PI / 2, 0, () => planks(k, 5.3, 3, 0.14, C.red, 11)); }
    k.color('#5a5048').in(0, 3.02, 0, 0, 0, 0, () => k.gable(7.2, 5.4, 2, 0.2, 0.35));
    k.in(3.6, 0, 0, 0, Math.PI / 2, 0, () => { k.color(C.dark).box(2.4, 2.3, 0.12, 0.03); k.color(C.white).in(0, 0, 0.06, 0, 0, 0, () => { for (const x of [-1.2, 0, 1.2]) k.in(x, 0, 0, 0, 0, 0, () => k.box(0.14, 2.35, 0.08, 0.02)); for (const y of [0, 2.25]) k.in(0, y, 0, 0, 0, 0, () => k.box(2.5, 0.14, 0.08, 0.02)); for (const s of [-1, 1]) for (const q of [-1, 1]) k.in(s * 0.6, 1.17, 0, 0, 0, q * 0.485 + (q > 0 ? 0 : 0), () => k.in(0, -1.2, 0, 0, 0, 0, () => k.box(0.12, 2.4, 0.06, 0.02))); }); k.color(C.straw).in(0, 3.4, 0.06, 0, 0, 0, () => k.box(0.95, 0.85, 0.08, 0.03)); });
  },
  molino: (k) => {
    k.color(C.plaster, 1.04).lathe([[2.08, 0], [1.9, 2.4], [1.72, 5.2]], 20, true); k.color('#3f6f9a').lathe([[2.12, 0], [2.08, 0.4]], 20);
    k.color('#4a4038').in(0, 5.15, 0, 0, 0, 0, () => k.lathe([[1.95, 0], [1.9, 0.12], [0.9, 1.15], [0, 1.85]], 18));
    doorAt(k, 0, 1.99, 0, 0.9, 1.6, '#3f6f9a'); for (const [a, y] of [[1.4, 2.6], [-1.3, 3.3], [3.1, 2.4], [0, 3.6]] as const) windowAt(k, Math.sin(a) * (1.98 - y * 0.07), y, Math.cos(a) * (1.98 - y * 0.07), a, 0.4, 0.5, '#3f6f9a', a === 0);
    k.color(C.dark).in(0, 5.55, 1, Math.PI / 2, 0, 0, () => k.cyl(0.17, 0.14, 1.45, 8));
    const s = new Kit(4);
    s.color(C.dark).in(0, 0, 0, Math.PI / 2, 0, 0, () => s.cyl(0.26, 0.2, 0.3, 8));
    for (let i = 0; i < 4; i++) s.in(0, 0, 0.12, 0, 0, (i * Math.PI) / 2 + 0.4, () => {
      s.color(C.wood).box(0.13, 4.3, 0.1, 0.03);
      s.color('#ece4cf').in(0.42, 1, 0.02, 0, 0.16, 0, () => s.box(0.78, 3.2, 0.04, 0.015));
      s.color(C.light); for (let y = 0; y < 6; y++) s.in(0.42, 1.05 + y * 0.6, 0.04, 0, 0.16, 0, () => s.box(0.84, 0.06, 0.05, 0.01));
    });
    return { geo: s.build(), x: 0, y: 5.6, z: 2.35, speed: 0.55 };
  },
  ermita: (k) => {
    k.color(C.plaster).box(7.2, 3.2, 4.4, 0.1); k.in(0, 3.18, 0, 0, 0, 0, () => k.prism(7.2, 4.4, 1.6)); k.color(C.tile).in(0, 3.22, 0, 0, 0, 0, () => k.gable(7.2, 4.5, 1.6, 0.2, 0.25));
    k.color(C.stone).in(-4.3, 0, 0, 0, 0, 0, () => { k.box(2.1, 5, 2.1, 0.08); for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.in(sx * 0.82, 5, sz * 0.82, 0, 0, 0, () => k.box(0.42, 1.2, 0.42, 0.05)); k.color(C.stone2).in(0, 6.1, 0, 0, 0, 0, () => k.box(2.2, 0.2, 2.2, 0.05)); k.color(C.tile).in(0, 6.28, 0, 0, Math.PI / 4, 0, () => k.lathe([[1.62, 0], [0, 1.25]], 4)); k.color(C.gold).in(0, 5.2, 0, 0, 0, 0, () => k.lathe([[0.4, 0], [0.33, 0.14], [0.24, 0.45], [0, 0.6]], 10, true)); k.in(0, 7.5, 0, 0, 0, 0, () => k.ball(0.17, 0.17, 0.17, 1)); });
    k.in(-4.3, 0, 1.06, 0, 0, 0, () => doorAt(k, 0, 0, 0, 1, 1.9)); for (const x of [-1.8, 0.4, 2.4]) for (const s of [1, -1]) windowAt(k, x, 1.3, s * 2.24, s > 0 ? 0 : Math.PI, 0.45, 1.2, C.stone, s > 0);
    k.color(C.stone).in(3.62, 2.1, 0, 0, 0, Math.PI / 2, () => k.tubeRing(0.55, 0.09, 14, 5)); k.glow(0.4).color('#d2664a').in(3.6, 2.1, 0, 0, 0, Math.PI / 2, () => k.cyl(0.5, 0.5, 0.05, 14)).glow(0);
  },
  bodega: (k) => {
    k.color(C.stone).box(7.6, 2.5, 5.6, 0.1); k.in(0, 2.48, 0, 0, 0, 0, () => k.prism(7.6, 5.6, 1.2)); k.color(C.tile).in(0, 2.52, 0, 0, 0, 0, () => k.gable(7.6, 5.7, 1.2, 0.2, 0.3));
    k.in(0, 0, 2.82, 0, 0, 0, () => { k.color(C.dark).box(1.9, 1.9, 0.12, 0.04); for (const x of [-2.4, 2.4]) k.in(x, 0.85, 0.2, Math.PI / 2, 0, 0, () => { k.color(C.wood).in(0, -0.2, 0, 0, 0, 0, () => k.cyl(0.78, 0.78, 0.4, 16, 0.06)); k.color(C.metal2).in(0, 0.16, 0, 0, 0, 0, () => k.tubeRing(0.75, 0.05, 16, 4)); }); });
    for (const s of [1, -1]) windowAt(k, s * 3.82, 1.1, 0, (s * Math.PI) / 2, 0.8, 0.6, C.wood, true);
  },
  faro: (k) => {
    for (let i = 0; i < 6; i++) { const y0 = i * 1.18, r = (y: number): number => 1.7 - y * 0.085; k.color(i % 2 ? '#c23a2e' : C.white).lathe([[r(y0), y0], [r(y0 + 1.18), y0 + 1.18]], 20); }
    k.color(C.metal2).in(0, 7.05, 0, 0, 0, 0, () => k.cyl(1.55, 1.55, 0.18, 18, 0.05)); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.in(Math.cos(a) * 1.45, 7.2, Math.sin(a) * 1.45, 0, 0, 0, () => k.cyl(0.03, 0.03, 0.5, 4)); } k.in(0, 7.7, 0, 0, 0, 0, () => k.tubeRing(1.45, 0.035, 20, 4));
    k.glow(1.2).color('#ffe39a').in(0, 7.2, 0, 0, 0, 0, () => k.cyl(0.72, 0.72, 1.05, 14)).glow(0); k.color(C.metal2); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.in(Math.cos(a) * 0.78, 7.2, Math.sin(a) * 0.78, 0, 0, 0, () => k.box(0.06, 1.1, 0.06, 0.01)); }
    k.color('#c23a2e').in(0, 8.28, 0, 0, 0, 0, () => k.lathe([[1, 0], [0.75, 0.35], [0, 0.72]], 16, true)); doorAt(k, 0, 1.66, 0, 0.85, 1.6, '#2f6f9f'); for (const [a, y] of [[0, 3], [2.1, 4.3], [-2, 2.4]] as const) windowAt(k, Math.sin(a) * (1.68 - y * 0.085), y, Math.cos(a) * (1.68 - y * 0.085), a, 0.4, 0.55, C.metal2, true);
  },
  torre_vigia: (k) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.color(C.wood).in(sx * 1.1, -0.2, sz * 1.1, 0, 0, 0, () => k.box(0.2, 5.9, 0.2, 0.04)); }
    for (let i = 0; i < 4; i++) k.in(0, 0, 0, 0, (i * Math.PI) / 2, 0, () => { for (const s of [1, -1]) k.color(C.light).in(0, 2, 1.12, 0, 0, s * 0.62, () => k.in(0, -1.35, 0, 0, 0, 0, () => k.box(0.1, 2.7, 0.07, 0.02))); k.color(C.wood).in(0, 4.75, 1.25, 0, 0, 0, () => k.box(2.6, 0.12, 0.08, 0.02)); });
    k.in(0, 3.9, 0, Math.PI / 2, 0, 0, () => k.in(0, -1.4, 0, 0, 0, 0, () => planks(k, 2.8, 2.8, 0.2, C.light, 7))); k.color('#6e3b2a').in(0, 5.65, 0, 0, 0, 0, () => k.lathe([[2.1, 0], [0, 1.1]], 4)); k.color(C.dark); for (let y = 0; y < 9; y++) k.in(0, 0.35 + y * 0.42, 1.32, 0, 0, 0, () => k.box(0.6, 0.07, 0.07, 0.02)); for (const s of [-1, 1]) k.in(s * 0.32, 0, 1.32, 0, 0, 0, () => k.box(0.08, 4, 0.08, 0.02));
  },
  jaima: (k, v) => { tent(k, 2.3, 1.9, 1.2, 1.2, v % 2 ? '#b8452f' : '#3f6f8f', '#ecd9ae', 8); k.color('#3a2a20').in(0, 0, 1.92, 0, 0, 0, () => k.box(1, 1.1, 0.06, 0.02)); k.color('#c98f3a').in(1.4, 0, 2.6, 0, 0, 0, () => k.cyl(0.4, 0.42, 0.16, 9)); },
  iglu: (k) => {
    for (let r = 0; r < 5; r++) { const a0 = (r / 5) * 1.42, y = Math.sin(a0) * 1.75, rad = Math.cos(a0) * 1.7, n = Math.max(5, Math.round(rad * 6.5)); for (let i = 0; i < n; i++) { const a = ((i + (r % 2) * 0.5) / n) * Math.PI * 2; k.color(i % 3 ? '#e8f2f8' : '#cfe4f0').in(Math.cos(a) * rad, y - 0.02, Math.sin(a) * rad, 0, -a + Math.PI / 2, 0, () => k.in(0, 0, 0, -a0 * 0.9, 0, 0, () => k.box((rad * Math.PI * 2) / n - 0.02, 0.5, 0.35, 0.07))); } }
    k.color('#dcebf4').in(0, 1.55, 0, 0, 0, 0, () => k.ball(0.5, 0.2, 0.5, 1)); k.color('#e8f2f8').in(0, 0, 1.75, 0, 0, 0, () => k.in(0, 0.05, 0, 0, 0, 0, () => k.box(1.3, 1.05, 0.8, 0.3))); k.color('#1e2b38').in(0, 0, 2.13, 0, 0, 0, () => k.box(0.75, 0.75, 0.08, 0.03));
  },
  castillo_torre: (k) => {
    for (let r = 0; r < 14; r++) for (let i = 0; i < 12; i++) { const a = ((i + (r % 2) * 0.5) / 12) * Math.PI * 2; k.color(C.stone, k.rng.range(0.84, 1.1)).in(Math.cos(a) * 1.9, r * 0.5, Math.sin(a) * 1.9, 0, -a + Math.PI / 2, 0, () => k.box(1.02, 0.5, 0.45, 0.05)); }
    k.color(C.stone2).in(0, 6.9, 0, 0, 0, 0, () => k.cyl(2.3, 2.35, 0.3, 18, 0.05)); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.color(C.stone).in(Math.cos(a) * 2.1, 7.2, Math.sin(a) * 2.1, 0, -a + Math.PI / 2, 0, () => k.box(0.75, 0.65, 0.42, 0.06)); }
    for (const a of [0.4, 2.5, 4.4]) k.color('#221e1c').in(Math.cos(a) * 2.13, 4, Math.sin(a) * 2.13, 0, -a + Math.PI / 2, 0, () => k.box(0.18, 1, 0.08, 0.02));
    k.color(C.dark).in(0, 7.1, 0, 0, 0, 0, () => k.cyl(0.07, 0.05, 2.4, 6)); k.color(C.red); for (let i = 0; i < 4; i++) k.quad([i * 0.35, 9.3, 0], [(i + 1) * 0.35, 9.3, 0], [(i + 1) * 0.35, 8.6, 0], [i * 0.35, 8.6, 0], [i * 3, (i + 1) * 3, (i + 1) * 3, i * 3]);
  },
  castillo_muro: (k) => { stones(k, 6, 4.2, 1.5, 0.85, 0.52); k.color(C.stone2).in(0, 4.15, 0, 0, 0, 0, () => k.box(6, 0.14, 1.7, 0.04)); for (let i = 0; i < 4; i++) k.color(C.stone).in(-2.25 + i * 1.5, 4.25, 0.6, 0, 0, 0, () => k.box(0.8, 0.7, 0.4, 0.07)); },
  castillo_puerta: (k) => {
    for (const s of [-1, 1]) k.in(s * 2.1, 0, 0, 0, 0, 0, () => stones(k, 1.8, 3.2, 1.7, 0.7, 0.53)); k.in(0, 3.2, 0, 0, 0, 0, () => stones(k, 6, 1.5, 1.7, 0.85, 0.5)); for (let i = 0; i < 4; i++) k.color(C.stone).in(-2.25 + i * 1.5, 4.7, 0.6, 0, 0, 0, () => k.box(0.8, 0.7, 0.4, 0.07));
    k.color(C.metal2); for (let i = 0; i < 5; i++) k.in(-1 + i * 0.5, 2.45, 0, 0, 0, 0, () => k.box(0.1, 0.8, 0.1, 0.02)); k.color(C.red).in(0, 3.5, 0.88, 0, 0, 0, () => k.box(1.1, 1.1, 0.06, 0.1)); k.in(0, 4.05, 0.98, 0, 0, 0, () => pigFace(k, 0.33, C.gold));
  },
  fabrica: (k) => {
    k.color('#8b4a3a').box(10, 4.2, 6.8, 0.08); k.color(C.metal2).in(0, 0, 0, 0, 0, 0, () => k.box(10.1, 0.4, 6.9, 0.05));
    for (let i = 0; i < 4; i++) k.in(-3.75 + i * 2.5, 4.18, 0, 0, Math.PI / 2, 0, () => { k.color('#59606a').in(0, 0, 0, 0, 0, 0, () => k.prism(6.8, 2.5, 1.1)); k.glow(0.35).color(C.lit).in(0, 0.45, 0.72, -0.72, 0, 0, () => k.box(6, 0.8, 0.06, 0.02)).glow(0); });
    for (const x of [3.6, 1.5]) k.in(x, 0, -2, 0, 0, 0, () => { k.color('#9c5a44').lathe([[0.8, 0], [0.62, 9]], 14, true); for (const y of [7.4, 8.3]) k.color(C.white).in(0, y, 0, 0, 0, 0, () => k.lathe([[0.68, 0], [0.665, 0.4]], 14)); k.color(C.black).in(0, 8.9, 0, 0, 0, 0, () => k.cyl(0.7, 0.72, 0.22, 14)); });
    k.color(C.metal).in(-2.6, 0, 3.42, 0, 0, 0, () => k.box(2.6, 2.9, 0.12, 0.03)); k.color(C.metal2); for (let i = 0; i < 6; i++) k.in(-2.6, 0.3 + i * 0.45, 3.5, 0, 0, 0, () => k.box(2.5, 0.05, 0.05, 0.01));
    for (const x of [0.6, 2.2, 3.8]) for (const s of [1, -1]) windowAt(k, x, 1.6, s * 3.43, s > 0 ? 0 : Math.PI, 1, 1.3, C.metal2, true);
    k.color('#2a2630').in(1.2, 3.35, 3.48, 0, 0, 0, () => k.box(4.6, 0.75, 0.14, 0.05)); k.glow(0.7).color('#b98aff').in(-0.6, 3.72, 3.6, 0, 0, 0, () => { k.ball(0.2, 0.2, 0.06, 1); for (const s of [-1, 1]) k.in(s * 0.13, 0.12, 0, 0, 0, -s * 0.2, () => k.cone(0.09, 0.24, 4)); }); for (let i = 0; i < 7; i++) k.in(0.1 + i * 0.4, 3.6, 3.58, 0, 0, 0, () => k.box(0.26, i % 3 ? 0.26 : 0.34, 0.05, 0.02)); k.glow(0);
  },
  almacen: (k, v) => {
    const c = ['#6f8a8c', '#8c7a55', '#7d5a4a'][v % 3]!;
    k.color(c, 0.9).box(6.8, 2.2, 4.8, 0.06); for (let i = 0; i < 17; i++) for (const s of [1, -1]) k.color(c, 1.05).in(-3.2 + i * 0.4, 0, s * 2.4, 0, 0, 0, () => k.box(0.16, 2.2, 0.1, 0.03));
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) / 12) * Math.PI, cy = Math.sin(a) * 1.05, cz = -Math.cos(a) * 2.45;
      k.color('#a9b0b0', i % 2 ? 1.04 : 0.95).in(0, 2.15 + cy, cz, Math.atan2(-1.05 * Math.cos(a), 2.45 * Math.sin(a)), 0, 0, () => k.in(0, -0.06, 0, 0, 0, 0, () => k.box(6.95, 0.12, 0.62, 0.04)));
    }
    for (const x of [-3.3, 3.3]) k.color(c, 0.8).in(x, 2.1, 0, 0, 0, 0, () => { for (let i = 0; i < 9; i++) { const z = -2.1 + i * 0.525; k.in(0, 0, z, 0, 0, 0, () => k.box(0.1, Math.max(0.1, 1.05 * Math.sqrt(1 - (z / 2.5) ** 2) + 0.03), 0.53, 0.01)); } });
    k.color(C.metal2).in(3.42, 0, 0, 0, Math.PI / 2, 0, () => { k.box(2.6, 2.1, 0.1, 0.03); k.color(C.gold).in(0, 0.1, 0.05, 0, 0, 0, () => { for (let i = 0; i < 5; i++) k.in(-1 + i * 0.5, 0, 0, 0, 0, 0.5, () => k.box(0.16, 0.42, 0.05, 0.01)); }); });
  },
  // ── Ruinas y monumentos ────────────────────────────────────────────────────
  ruina: (k) => { stones(k, 3.8, 2.4, 0.62, 0.6, 0.4, C.stone, 0.75); for (let i = 0; i < 6; i++) k.color(C.stone2).in(k.rng.range(-1.8, 1.8), 0.08, k.rng.range(0.4, 0.95) * (i % 2 ? 1 : -1), 0, k.rng.range(0, 3), 0, () => k.blob(0.24, 0.18, 0.2, 0.25, 2, 1, { flat: true })); },
  columna: (k) => { k.color(C.white, 0.9).box(1, 0.24, 1, 0.05); k.in(0, 0.24, 0, 0, 0, 0, () => k.lathe([[0.42, 0], [0.4, 1.6], [0.35, 2.9]], 14, true)); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.color(C.white, 0.74).in(Math.cos(a) * 0.385, 0.35, Math.sin(a) * 0.385, 0, 0, 0, () => k.box(0.05, 2.7, 0.05, 0.02)); } k.color(C.white, 0.94).in(0, 3.1, 0, 0, 0, 0, () => k.cyl(0.4, 0.56, 0.22, 12)); k.in(0, 3.32, 0, 0, 0, 0, () => k.box(1.05, 0.26, 1.05, 0.05)); },
  columna_rota: (k) => { k.color(C.white, 0.9).box(1, 0.24, 1, 0.05); k.in(0, 0.24, 0, 0, 0, 0, () => k.lathe([[0.42, 0], [0.4, 0.95]], 12)); k.in(0, 1.15, 0, 0.15, 0, 0.1, () => k.blob(0.41, 0.22, 0.41, 0.3, 2, 2, { flat: true })); k.in(0.75, 0.25, 0.35, 0, 0.7, Math.PI / 2, () => k.cyl(0.3, 0.3, 0.6, 10)); },
  arco: (k) => { for (const s of [-1, 1]) k.in(s * 1.7, 0, 0, 0, 0, 0, () => stones(k, 1, 3.3, 1.2, 0.5, 0.47, C.white)); k.in(0, 3.3, 0, 0, 0, 0, () => stones(k, 4.4, 0.65, 1.2, 0.6, 0.33, C.white)); k.color(C.white, 0.9).in(0, 3.95, 0, 0, 0, 0, () => k.box(4.7, 0.25, 1.4, 0.06)); k.color(C.gold).in(0, 3.62, 0.64, 0, 0, 0, () => pigFace(k, 0.26, C.gold)); },
  acueducto: (k) => { for (const s of [-1, 1]) k.in(s * 2.4, -0.2, 0, 0, 0, 0, () => stones(k, 1.2, 5.4, 1.4, 0.6, 0.45, C.sand)); for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; k.color(C.sand, k.rng.range(0.86, 1.05)).in(Math.cos(a) * 1.9, 4.2 + Math.sin(a) * 1.15, 0, 0, 0, a - Math.PI / 2, () => k.in(0, -0.2, 0, 0, 0, 0, () => k.box(0.95, 0.5, 1.36, 0.06))); } k.in(0, 5.3, 0, 0, 0, 0, () => stones(k, 6, 1, 1.4, 0.75, 0.5, C.sand)); },
  piramide: (k) => { [8, 7, 6, 5, 4, 3, 2, 1].forEach((h, i) => { k.color(i % 2 ? C.sand2 : C.sand).in(0, i, 0, 0, 0, 0, () => k.box(h * 2, 1, h * 2, 0.1)); for (let q = 0; q < 10 - i; q++) { const s = q % 4, a = k.rng.range(-0.9, 0.9) * h; k.color(C.sand2, 0.85).in(s < 2 ? a : (s === 2 ? 1 : -1) * (h - 0.42), i + (q % 2) * 0.46, s < 2 ? (s ? 1 : -1) * (h - 0.42) : a, 0, 0, 0, () => k.box(0.9, 0.5, 0.9, 0.05)); } }); k.color('#5a3a22').in(0, 0, 8.02, 0, 0, 0, () => k.box(1.6, 1.4, 0.2, 0.05)); k.color(C.gold).in(0, 8, 0, 0, 0, 0, () => pigFace(k, 0.6, C.gold)); },
  esfinge: (k) => {
    k.color(C.sand2).in(0.2, 0, 0, 0, 0, 0, () => k.box(9.4, 0.4, 3.8, 0.1)); k.color(C.sand).in(-0.9, 1.15, 0, 0, 0, 0, () => k.blob(3.4, 1.15, 1.5, 0.06, 1, 3)); for (const s of [-1, 1]) { k.in(3.4, 0.35, s * 0.95, 0, 0, 0, () => k.box(2.6, 0.7, 0.8, 0.3)); k.in(-3, 0.95, s * 1.25, 0, 0, 0, () => k.ball(1.1, 0.95, 0.55)); }
    k.in(2.9, 1.9, 0, 0, 0, 0, () => k.blob(1.3, 1.9, 1.3, 0.05, 1, 2)); k.in(3.2, 3.8, 0, 0, Math.PI / 2, 0, () => { pigFace(k, 1.05, C.sand); for (const s of [-1, 1]) k.color('#3f6f9a').in(s * 0.95, -0.95, -0.25, 0, 0, s * 0.12, () => k.box(0.4, 1.5, 0.9, 0.12)); k.color(C.gold).in(0, 0.62, 0.12, 0, 0, 0, () => k.box(1.9, 0.26, 1.7, 0.08)); });
  },
  obelisco: (k) => { k.color(C.sand2).box(1.5, 0.4, 1.5, 0.06); k.color(C.sand).in(0, 0.4, 0, 0, Math.PI / 4, 0, () => k.lathe([[0.76, 0], [0.5, 4.5], [0, 5.1]], 4)); for (let s = 0; s < 4; s++) k.in(0, 0, 0, 0, (s * Math.PI) / 2, 0, () => { for (let i = 0; i < 6; i++) k.color('#7a5230').in(k.rng.range(-0.12, 0.12), 0.8 + i * 0.6, 0.53 - i * 0.032, -0.04, 0, 0, () => (i % 3 === 0 ? k.ball(0.11, 0.11, 0.03, 1) : i % 3 === 1 ? k.box(0.24, 0.12, 0.05, 0.01) : k.box(0.08, 0.3, 0.05, 0.01))); }); },
  jamon_gigante: (k) => {
    k.color(C.stone).box(3.2, 0.5, 3.2, 0.08); k.in(0, 0.5, 0, 0, 0, 0, () => k.box(2.5, 0.42, 2.5, 0.06)); k.color('#8d3a2b').in(0, 2.25, 0, 0, 0, 0.12, () => { k.lathe([[0.12, -1.3], [0.75, -1.05], [1.12, -0.35], [1.02, 0.4], [0.55, 1.15], [0.28, 1.8], [0.25, 2.3]], 16, true); k.color('#ecd8b4').lathe([[0.3, 1.62], [0.27, 2.32]], 12); k.color('#d8b98a').in(0, 2.32, 0, 0, 0, 0, () => k.lathe([[0.27, 0], [0.33, 0.12], [0.24, 0.42], [0, 0.46]], 12)); k.color('#f0dfc0').in(0.12, -0.35, 0.72, 0, 0, 0, () => k.ball(0.72, 0.85, 0.45)); k.color('#c4574a').in(0.12, -0.35, 0.86, 0, 0, 0, () => k.ball(0.55, 0.66, 0.36)); k.color('#f3ead6').in(0.12, -0.35, 1.1, 0, 0, 0, () => k.ball(0.16, 0.18, 0.16, 1)); });
    k.color(C.gold).in(0, 0.58, 1.28, 0, 0, 0, () => k.box(1.5, 0.3, 0.06, 0.02));
  },
  gran_trufa: (k) => truffle(k),
  // ── Militar ────────────────────────────────────────────────────────────────
  tienda: (k, v) => tent(k, 1.6, 1.3, 0.55, 1.25, v % 2 ? '#7f7d4c' : '#8a7a50', v % 2 ? '#8d8b57' : '#98885c', 4),
  tienda_medica: (k) => { tent(k, 2.2, 1.7, 1.2, 1.3, '#ece8dc', '#e2ddce', 6); for (const s of [1, -1]) k.in(0, 1.75, s * 0.98, -s * 0.65, 0, 0, () => { k.color('#3f9a5f').in(0, -0.35, 0, 0, 0, 0, () => k.box(0.24, 0.8, 0.12, 0.03)); k.in(0, -0.07, 0, 0, 0, 0, () => k.box(0.8, 0.24, 0.12, 0.03)); }); k.color('#5a4a3a').in(2.24, 0, 0, 0, 0, 0, () => k.box(0.06, 1.2, 0.95, 0.02)); },
  bunker: (k) => { k.color(C.concrete).lathe([[0, 0], [3.35, 0], [2.9, 1.6], [2.55, 1.95], [0, 2]], 8, false, 0.84); k.color('#1f1c1a').in(0, 1.05, 2.36, -0.2, 0, 0, () => k.box(2.4, 0.3, 0.3, 0.03)); k.color(C.concrete, 0.85).in(0, 1.38, 2.35, -0.2, 0, 0, () => k.box(2.8, 0.18, 0.4, 0.05)); k.color(C.metal2).in(0, 0, -2.45, 0.12, 0, 0, () => k.box(1, 1.4, 0.16, 0.04)); k.color('#6b7a45'); for (const [x, z, r] of [[1, 0.4, 0.75], [-1.2, -0.3, 0.9], [0.1, -1, 0.6]] as const) k.in(x, 1.98, z, 0, 0, 0, () => k.blob(r, 0.1, r * 0.8, 0.3, 2, 2)); },
  sacos: (k) => { for (let r = 0; r < 3; r++) { const n = 4 - (r === 2 ? 1 : 0), w = 0.6; for (let i = 0; i < n; i++) for (const z of r < 2 ? [-0.17, 0.17] : [0]) k.color(r % 2 ? '#b8a272' : '#a8925f', k.rng.range(0.88, 1.1)).in((i - (n - 1) / 2) * w + (r % 2) * 0.12 - 0.05, r * 0.3 + 0.16, z, 0, k.rng.range(-0.12, 0.12), k.rng.range(-0.05, 0.05), () => k.blob(0.35, 0.19, 0.22, 0.07, 1.4, 2)); } },
  alambrada: (k) => { for (const x of [-1.2, 1.2]) k.color(C.dark).in(x, -0.1, 0, 0, 0, 0, () => { k.in(0, 0, 0, 0, 0, 0.5, () => k.box(0.1, 1, 0.1, 0.02)); k.in(0, 0, 0, 0, 0, -0.5, () => k.box(0.1, 1, 0.1, 0.02)); }); const p: P3[] = []; for (let i = 0; i <= 56; i++) { const a = i * 0.85; p.push([-1.25 + (i / 56) * 2.5, 0.42 + Math.sin(a) * 0.3, Math.cos(a) * 0.3]); } k.color('#8a8f92').tube(p, 0.018, 0.018, 3); for (let i = 2; i < 56; i += 3) k.in(p[i]![0], p[i]![1], p[i]![2], i, 0, i, () => k.box(0.12, 0.02, 0.02, 0.005)); },
  erizo: (k) => { k.color(C.rust); for (const [a, b, c] of [[0.6, 0, 0.62], [0.6, 2.1, 0.62], [0.6, 4.2, 0.62]] as const) k.in(0, 0.52, 0, 0, b, 0, () => k.in(0, 0, 0, a, 0, c, () => k.in(0, -0.85, 0, 0, 0, 0, () => { k.box(0.17, 1.7, 0.05, 0.01); for (const s of [-1, 1]) k.in(s * 0.08, 0, 0, 0, 0, 0, () => k.box(0.04, 1.7, 0.17, 0.01)); }))); },
  barril: (k) => { barrel(k, '#c23b2b', '#5a2620'); k.color('#f2c230').in(0, 0.5, 0.385, 0, 0, 0, () => k.lathe([[0, -0.16], [0.13, -0.06], [0.09, 0.08], [0, 0.22]], 6, true, 0.25)); k.in(0, 0.5, -0.385, 0, 0, 0, () => k.lathe([[0, -0.16], [0.13, -0.06], [0.09, 0.08], [0, 0.22]], 6, true, 0.25)); },
  barril_veneno: (k) => { barrel(k, '#d9a521', '#5a4a1a'); for (const s of [1, -1]) k.in(0, 0.52, s * 0.37, 0, s > 0 ? 0 : Math.PI, 0, () => { k.color('#26221f').ball(0.15, 0.14, 0.05, 1); for (const q of [-1, 1]) k.color('#d9a521').in(q * 0.055, 0.02, 0.04, 0, 0, 0, () => k.ball(0.035, 0.04, 0.02, 0)); }); k.color('#8fa32a').in(0, 1, 0, 0, 0, 0, () => k.blob(0.28, 0.06, 0.28, 0.3, 2, 1)); },
  polvorin: (k) => { const cr = (x: number, y: number, z: number, w: number, r: number): void => { k.in(x, y, z, 0, r, 0, () => { k.color(C.light, 0.85).box(w, 0.6, 0.72, 0.02); k.color(C.wood); for (const q of [-1, 1]) k.in(q * (w / 2 - 0.05), 0, 0, 0, 0, 0, () => k.box(0.1, 0.62, 0.76, 0.02)); k.color(C.red).in(0, 0.17, 0.365, 0, 0, 0, () => k.box(w * 0.5, 0.25, 0.03, 0.01)); }); }; cr(-0.45, 0, -0.33, 0.95, 0); cr(0.5, 0, -0.3, 0.9, 0.08); cr(0, 0, 0.42, 1.2, -0.05); cr(0.05, 0.6, -0.1, 1.1, 0.15); k.color('#d43f2e'); for (let i = 0; i < 5; i++) k.in(-0.25 + i * 0.13, 1.28, -0.35, Math.PI / 2, 0, 0, () => k.cyl(0.06, 0.06, 0.5, 7)); k.color('#e9d9a8').tube([[0, 1.3, 0.15], [0.1, 1.5, 0.25], [0.3, 1.45, 0.35]], 0.02, 0.02, 4); },
  antena: (k) => { for (let i = 0; i < 4; i++) k.in(0, 0, 0, 0, (i * Math.PI) / 2, 0, () => { k.color(C.metal).tube([[0.52, 0, 0.52], [0.12, 5.4, 0.12]], 0.05, 0.035, 5); for (let j = 0; j < 6; j++) { const y = j * 0.88, r = 0.52 - (y / 5.4) * 0.4, y2 = y + 0.88, r2 = 0.52 - (y2 / 5.4) * 0.4; k.color(j % 2 ? C.red : C.white).tube([[-r, y, r], [r2, y2, r2]], 0.028, 0.028, 4); } }); k.color(C.white).in(0.1, 4.4, 0.25, 1.1, 0.5, 0, () => k.lathe([[0.1, 0], [0.5, 0.14], [0.72, 0.36]], 14, true)); k.glow(1.5).color('#ff3a2a').in(0, 5.5, 0, 0, 0, 0, () => k.ball(0.09, 0.09, 0.09, 1)).glow(0); },
  generador: (k) => { k.color('#5f7a4a').box(2, 1.1, 1.3, 0.08); k.color(C.metal2); for (let i = 0; i < 6; i++) k.in(-0.7 + i * 0.16, 0.25, 0.66, 0, 0, 0, () => k.box(0.08, 0.6, 0.04, 0.01)); k.in(0.6, 1.05, -0.3, 0, 0, 0, () => k.cyl(0.11, 0.11, 0.5, 8)); k.glow(0.9).color('#7dff9a').in(0.55, 0.75, 0.66, 0, 0, 0, () => k.box(0.22, 0.12, 0.05, 0.01)).glow(0); k.color(C.gold).in(0.55, 0.35, 0.66, 0, 0, 0, () => k.box(0.35, 0.25, 0.04, 0.01)); },
  bandera: (k) => { k.color(C.light).cyl(0.07, 0.05, 3.6, 7); k.color(C.gold).in(0, 3.65, 0, 0, 0, 0, () => k.ball(0.1, 0.1, 0.1, 1)); for (let i = 0; i < 6; i++) { const a = i * 0.28, b = a + 0.28; k.color(i % 6 < 3 ? '#e8dcc0' : '#ddcfae').quad([a, 3.5, 0], [b, 3.5, 0], [b, 2.5, 0], [a, 2.5, 0], [i * 2.4, (i + 1) * 2.4, (i + 1) * 2.4, i * 2.4]); } },
  cartel: (k) => { for (const s of [-1, 1]) k.color(C.dark).in(s * 0.4, -0.1, 0, 0, 0, 0, () => k.box(0.1, 1.35, 0.1, 0.02)); k.color(C.light).in(0, 0.62, 0.03, 0, 0, 0.03, () => k.box(1.15, 0.6, 0.09, 0.03)); k.color(C.dark); for (const [y, w] of [[0.95, 0.8], [0.78, 0.6]] as const) k.in(0, y, 0.09, 0, 0, 0.03, () => k.box(w, 0.07, 0.02, 0.005)); },
  cajas: (k) => { const cr = (x: number, y: number, z: number, s: number, r: number, c: string): void => { k.in(x, y, z, 0, r, 0, () => { k.color(c).box(s, s, s, 0.02); k.color(C.dark); for (const a of [0, 1, 2, 3]) k.in(0, 0, 0, 0, (a * Math.PI) / 2, 0, () => { k.in(0, 0, s / 2, 0, 0, 0, () => k.box(s * 1.02, s * 0.13, 0.05, 0.01)); k.in(0, s * 0.87, s / 2, 0, 0, 0, () => k.box(s * 1.02, s * 0.13, 0.05, 0.01)); k.in(0, s * 0.1, s / 2, 0, 0, -0.75, () => k.in(-s * 0.32, -0.06, 0, 0, 0, 0, () => k.box(s * 0.12, s * 1.05, 0.04, 0.01))); }); }); }; cr(-0.35, 0, -0.2, 0.8, 0.05, C.light); cr(0.42, 0, 0.12, 0.65, -0.2, '#a87c4c'); cr(-0.3, 0.8, -0.15, 0.52, 0.4, C.light); },
  contenedor: (k, v) => { const c = ['#a8432f', '#2f6f7f', '#7d8a3f'][v % 3]!; k.color(c).box(5, 2.3, 2.1, 0.04); for (let i = 0; i < 16; i++) for (const s of [1, -1]) k.color(c, 0.86).in(-2.3 + i * 0.305, 0.12, s * 1.05, 0, 0, 0, () => k.box(0.13, 2.05, 0.08, 0.02)); for (const s of [1, -1]) { k.color(c, 0.7).in(0, 0, s * 1.06, 0, 0, 0, () => k.box(5, 0.13, 0.08, 0.02)); k.in(0, 2.17, s * 1.06, 0, 0, 0, () => k.box(5, 0.13, 0.08, 0.02)); } k.color(C.metal); for (const z of [-0.7, -0.25, 0.25, 0.7]) k.in(2.52, 0.12, z, 0, 0, 0, () => k.cyl(0.03, 0.03, 2, 5)); },
  jaula: (k) => { k.color(C.dark).box(2.2, 0.12, 2.2, 0.03); k.in(0, 1.82, 0, 0, 0, 0, () => k.box(2.2, 0.12, 2.2, 0.03)); k.color(C.metal); for (let i = 0; i < 6; i++) { const a = -1 + i * 0.4; for (const s of [-1.02, 1.02]) { k.in(a, 0.1, s, 0, 0, 0, () => k.cyl(0.035, 0.035, 1.75, 5)); k.in(s, 0.1, a, 0, 0, 0, () => k.cyl(0.035, 0.035, 1.75, 5)); } } k.color(C.gold).in(0, 0.85, 1.08, 0, 0, 0, () => k.box(0.26, 0.24, 0.1, 0.03)); },
  tanque_caldo: (k) => { k.color('#a86a34').lathe([[1.9, 0.25], [1.92, 3], [1.5, 3.4], [0.5, 3.6], [0, 3.62]], 20, true); k.color(C.metal2); for (const y of [0.3, 1.2, 2.1, 2.95]) k.in(0, y, 0, 0, 0, 0, () => k.tubeRing(1.93, 0.05, 20, 5)); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; k.in(Math.cos(a) * 1.4, -0.2, Math.sin(a) * 1.4, 0, 0, 0, () => k.cyl(0.14, 0.14, 0.6, 6)); } k.color('#e9b44a').in(0, 1.65, 1.9, 0, 0, 0, () => k.lathe([[0, -0.4], [0.35, -0.12], [0.22, 0.2], [0, 0.55]], 8, true, 0.18)); k.color(C.metal).tube([[1.2, 3.3, 0.4], [1.9, 3.7, 0.5], [2.15, 2.6, 0.55], [2.15, 0.1, 0.55]], 0.12, 0.12, 7); },
  tuberia: (k) => { k.color('#a86a34').in(-1.7, 0.5, 0, 0, 0, -Math.PI / 2, () => k.cyl(0.34, 0.34, 3.4, 14, 0.02)); k.color(C.metal2); for (const x of [-1.6, 0, 1.6]) k.in(x, 0.5, 0, 0, 0, Math.PI / 2, () => k.tubeRing(0.36, 0.07, 14, 5)); for (const x of [-1, 1]) k.in(x, -0.1, 0, 0, 0, 0, () => k.box(0.3, 0.32, 0.8, 0.04)); k.color(C.red).in(0.5, 0.85, 0, 0, 0, 0, () => { k.cyl(0.05, 0.05, 0.22, 5); k.in(0, 0.22, 0, 0, 0, 0, () => k.tubeRing(0.17, 0.035, 10, 4)); }); },
  vagoneta: (k) => { k.color(C.rust).in(0, 0.34, 0, 0, Math.PI / 4, 0, () => k.lathe([[0.72, 0], [1.02, 0.72]], 4, false, 0.72)); k.color(C.metal2).in(0, 0.26, 0, 0, 0, 0, () => k.box(1.5, 0.14, 0.8, 0.03)); for (const x of [-0.5, 0.5]) for (const s of [-1, 1]) k.in(x, 0.2, s * 0.45, Math.PI / 2, 0, 0, () => k.cyl(0.2, 0.2, 0.09, 10)); k.color('#3a2a26'); for (let i = 0; i < 9; i++) k.in(Math.cos(i * 2.4) * 0.42 * ((i % 3) * 0.4 + 0.3), 1.05 + (i % 2) * 0.1, Math.sin(i * 2.4) * 0.3 * ((i % 3) * 0.4 + 0.3), 0, 0, 0, () => k.blob(0.2, 0.17, 0.2, 0.25, 2, 1)); },
  zepelin: (k) => { k.color('#e58f8a').in(0, 1.7, 0, 0, 0, Math.PI / 2, () => k.lathe([[0, -4.6], [0.75, -4.3], [1.45, -2.8], [1.7, 0], [1.5, 2.5], [0.9, 4], [0, 4.6]], 18, true)); k.in(-4.5, 1.6, 0, 0, 0, Math.PI / 2, () => k.cyl(0.52, 0.45, 0.35, 12)); for (const s of [-1, 1]) { k.color('#8f4a48').in(-4.88, 1.68, s * 0.16, 0, 0, 0, () => k.ball(0.04, 0.13, 0.08, 1)); k.color(C.black).in(-3.75, 2.5, s * 0.72, 0, 0, 0, () => k.ball(0.13, 0.17, 0.13, 1)); k.color('#e58f8a', 0.92).in(-2.9, 3, s * 0.75, 0, 0, s * 0.1, () => k.in(0, 0, 0, s * 0.5, 0, 0, () => k.lathe([[0.5, 0], [0.32, 0.5], [0, 0.95]], 7, true, 0.4))); k.color(C.red).in(3.6, 1.7, s * 1, s * 0.3, 0, 0, () => k.box(1.6, 0.1, 1.3, 0.04)); } k.color(C.red).in(3.7, 2.4, 0, 0, 0, 0, () => k.box(1.6, 1.3, 0.1, 0.04)); k.color(C.wood).in(-0.4, -0.25, 0, 0, 0, 0, () => k.box(2.6, 0.75, 1.1, 0.12)); for (const x of [-1.2, -0.4, 0.4]) for (const s of [1, -1]) windowAt(k, x, 0.05, s * 0.56, s > 0 ? 0 : Math.PI, 0.4, 0.28, C.gold, true); },
  // ── Pasos y costa ──────────────────────────────────────────────────────────
  puente: (k) => { for (const s of [-1, 1]) k.color(C.dark).in(0, -0.1, s * 0.95, 0, 0, 0, () => k.box(4.05, 0.22, 0.2, 0.03)); for (let i = 0; i < 11; i++) k.color(C.light, k.rng.range(0.82, 1.1)).in(-1.83 + i * 0.366, 0.13, 0, 0, k.rng.range(-0.02, 0.02), 0, () => k.box(0.34, 0.15, 2.5, 0.03)); for (const s of [-1, 1]) { for (const x of [-1.9, 0]) k.color(C.wood).in(x, 0.1, s * 1.18, 0, 0, 0, () => k.box(0.14, 0.95, 0.14, 0.03)); k.color('#b9a57a').tube([[-2, 0.95, s * 1.18], [-1, 0.84, s * 1.18], [0, 0.95, s * 1.18], [1, 0.84, s * 1.18], [2, 0.95, s * 1.18]], 0.035, 0.035, 5); } },
  puente_piedra: (k) => { k.color(C.stone, 0.95).in(0, -0.35, 0, 0, 0, 0, () => k.box(4.05, 0.85, 3.2, 0.05)); for (const s of [-1, 1]) k.in(0, 0.45, s * 1.5, 0, 0, 0, () => stones(k, 4.05, 0.55, 0.26, 0.6, 0.28)); for (let i = 0; i < 14; i++) k.color(C.stone2, k.rng.range(0.9, 1.15)).in(-1.75 + (i % 7) * 0.58, 0.46, i < 7 ? -0.65 : 0.65, 0, k.rng.range(-0.2, 0.2), 0, () => k.box(0.5, 0.06, 0.6, 0.02)); },
  rampa: (k) => { const n = 8; for (let i = 0; i < n; i++) k.color(C.light, k.rng.range(0.85, 1.1)).in(-1.4 + (2.8 / n) * (i + 0.5), (1.2 / n) * (i + 0.5) - 0.06, 0, 0, 0, Math.atan2(1.2, 2.8), () => k.box(0.35, 0.12, 2.45, 0.03)); for (const s of [-1, 1]) { k.color(C.dark).tube([[-1.4, 0, s * 1.1], [1.35, 1.1, s * 1.1]], 0.08, 0.08, 5); k.in(1.25, -0.2, s * 1.1, 0, 0, 0, () => k.box(0.16, 1.3, 0.16, 0.03)); } },
  muelle: (k) => { for (let i = 0; i < 10; i++) k.color(C.gray, k.rng.range(0.85, 1.15)).in(-1.8 + i * 0.4, 0.12, 0, 0, k.rng.range(-0.02, 0.02), 0, () => k.box(0.37, 0.14, 2.2, 0.03)); for (const x of [-1.7, 1.7]) for (const s of [-1, 1]) { k.color(C.dark).in(x, -3.4, s * 0.98, 0, 0, 0, () => k.cyl(0.13, 0.12, 4.05, 7)); k.color('#d8c79a').in(x, 0.36, s * 0.98, 0, 0, 0, () => k.tubeRing(0.14, 0.03, 8, 4)); } },
  barca: (k, v) => {
    const c = ['#2f7f9f', '#c2452f', '#3f8a5a'][v % 3]!;
    const ring = (f: number, grow: number): P3[] => {
      const t = f * 2, half = 0.66 * Math.sqrt(Math.max(0.0004, 1 - Math.abs(t) ** 2.6)) * grow, top = 0.58 + t * t * 0.34, bot = 0.08 + t ** 4 * 0.4;
      return Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [f * 3.3 * grow, top - Math.sin(a) ** 0.8 * (top - bot), Math.cos(a) * half] as P3; });
    };
    const fs = [-0.5, -0.44, -0.34, -0.2, 0, 0.2, 0.34, 0.44, 0.5];
    k.color(c).loft(fs.map((f) => ring(f, 1)), false, true);
    for (const s of [0, 8]) k.color(C.white).tube(fs.map((f) => ring(f, 1.01)[s]!), 0.045, 0.045, 5);
    k.color(C.light); for (const x of [-0.75, 0.1, 0.9]) k.in(x, 0.42, 0, 0, 0, 0, () => k.box(0.26, 0.06, 1.2, 0.02));
    k.color(C.light).tube([[-0.5, 0.62, 0.35], [1.2, 0.72, 0.72]], 0.035, 0.035, 5); k.in(1.35, 0.7, 0.76, 0, -0.2, 0, () => k.box(0.42, 0.05, 0.16, 0.02));
  },
  muneco_nieve: (k) => { k.color(C.snow).in(0, 0.38, 0, 0, 0, 0, () => k.blob(0.48, 0.42, 0.48, 0.05, 2, 2)); k.in(0, 0.95, 0, 0, 0, 0, () => k.blob(0.34, 0.31, 0.34, 0.05, 2, 2)); k.in(0, 1.36, 0, 0, 0, 0, () => k.ball(0.25, 0.23, 0.25)); k.color('#f0a5a0').in(0, 1.34, 0.24, Math.PI / 2, 0, 0, () => k.cyl(0.1, 0.09, 0.1, 9)); k.color(C.black); for (const s of [-1, 1]) k.in(s * 0.1, 1.45, 0.21, 0, 0, 0, () => k.ball(0.03, 0.04, 0.03, 0)); for (const y of [0.75, 0.95, 1.12]) k.in(0, y, 0.33, 0, 0, 0, () => k.ball(0.035, 0.035, 0.03, 0)); k.color(C.bark); for (const s of [-1, 1]) k.tube([[s * 0.3, 1, 0], [s * 0.65, 1.25, 0.05]], 0.03, 0.015, 4); k.color(C.red).in(0, 1.17, 0, 0, 0, 0, () => k.tubeRing(0.24, 0.06, 12, 5)); k.color(C.metal2).in(0, 1.52, 0, 0.12, 0, 0.1, () => k.lathe([[0.3, 0], [0.27, 0.05], [0.2, 0.2], [0, 0.26]], 10, true)); },
};

/** Cuántas versiones distintas tiene cada objeto. */
const VARIANTS: Partial<Record<PropId, number>> = {
  encina: 2, olivo: 2, pino: 2, abeto: 2, arbol_seco: 2, arbol_quemado: 2, arbusto: 3, roca_s: 3, roca_m: 2, roca_l: 2, huerto: 2, casa_madera: 2, casa_ladrillo: 2, casa_blanca: 3,
  almacen: 3, jaima: 2, tienda: 2, contenedor: 3, barca: 3, ruina: 2,
};
export const variants = (id: PropId): number => VARIANTS[id] ?? 1;

const cache = new Map<string, PropModel>();
/** Marca los vértices que quedan fuera de los volúmenes sólidos: la cámara no los esquiva y hay que poder ver a través. */
function markSoft(g: THREE.BufferGeometry, solids: readonly SolidSpec[]): void {
  const p = g.getAttribute('position'), out = new Uint8Array(p.count), pad = 0.24, hard = solids.filter((s) => !s.pass);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    out[i] = hard.some((s) => {
      if (y < s.y - pad || y > s.y + s.h + (s.rise ?? 0) + pad) return false;
      let dx = x - s.x, dz = z - s.z;
      if (s.k === 'cil') return Math.hypot(dx, dz) < s.hx + pad;
      if (s.yaw) { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); [dx, dz] = [dx * c - dz * n, dx * n + dz * c]; }
      return Math.abs(dx) < s.hx + pad && Math.abs(dz) < s.hz + pad;
    }) ? 0 : 1;
  }
  g.setAttribute('aSoft', new THREE.BufferAttribute(out, 1));
}

/** `far`: la versión sencilla, para verla de lejos y para dar sombra. */
export function propModel(id: PropId, variant = 0, far = false): PropModel {
  const key = `${id}#${variant}${far ? '-' : ''}`;
  let m = cache.get(key);
  if (!m) {
    Kit.lod = far ? 1.8 : 1;
    const k = new Kit(variant * 7 + id.length * 13 + id.charCodeAt(0));
    const spin = M[id](k, variant);
    k.ground(0.45, 0.66);
    const geo = k.build(); markSoft(geo, prop(id).solids);
    Kit.lod = 1;
    m = { geo, ...(spin ? { spin } : {}) };
    cache.set(key, m);
  }
  return m;
}
