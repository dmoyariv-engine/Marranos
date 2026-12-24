import * as THREE from 'three';
import type { ClassId } from '../../data/classes';
import { CLASSES } from '../../data/classes';
import { NATIONS, type NationId } from '../../data/nations';
import { Kit } from '../kit';
import { gear, hat } from './gear';
import { B, EYE_SCALE, REST } from './rig';
import { band, capsule, ellipsoid, field, LOD, mesh, puck, Skin, type Prim, type RGB, type V3 } from './sculpt';

const tc = new THREE.Color();
export const rgb = (hex: string, k = 1): RGB => { tc.set(hex); return [tc.r * k, tc.g * k, tc.b * k]; };
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sm = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Pasa una pieza del taller a la malla con huesos, rígida a un hueso. */
export function rigid(out: Skin, k: Kit, bone: number, rough = 0.8, kind = 0): void {
  const r = k.raw(), b = out.count;
  for (let i = 0; i < r.pos.length / 3; i++) {
    const g = r.fx[i * 2 + 1]!;
    out.vert([r.pos[i * 3]!, r.pos[i * 3 + 1]!, r.pos[i * 3 + 2]!], [r.nor[i * 3]!, r.nor[i * 3 + 1]!, r.nor[i * 3 + 2]!], [r.col[i * 3]!, r.col[i * 3 + 1]!, r.col[i * 3 + 2]!], rough, g > 0 ? 4 : kind, [bone], [1]);
  }
  for (const i of r.idx) out.idx.push(b + i);
}

export const KIND = { cloth: 0, skin: 1, metal: 2, eye: 3, glow: 4 } as const;

const PIG = { skin: rgb('#f4a898'), snout: rgb('#f58f8b'), belly: rgb('#ffc4b0'), dark: rgb('#8a3f42'), inner: rgb('#e87f80'), hoof: rgb('#6d4238'), cheek: rgb('#f58a84') };
const WOLF = { fur: rgb('#6f7280'), light: rgb('#b9bcc6'), dark: rgb('#3a3c46'), nose: rgb('#1d1c22'), inner: rgb('#8d7f8d') };

const sides = [-1, 1] as const;
const bone = (l: number, r: number, s: number): number => (s < 0 ? l : r);

// ── Cabezas ──────────────────────────────────────────────────────────────────

function pigHead(out: Skin): void {
  const c = PIG;
  out.append(mesh([
    { sd: capsule([0, 0.76, 0], [0, 0.95, 0], 0.155, 0.17), bone: B.chest, k: 0, col: c.skin },
    { sd: ellipsoid([0, 1.12, 0.02], [0.27, 0.235, 0.245]), bone: B.head, k: 0.07, col: c.skin },
    ...sides.map((s): Prim => ({ sd: ellipsoid([s * 0.135, 1.012, -0.08], [0.145, 0.118, 0.142]), bone: B.head, k: 0.07, col: c.skin })),
    { sd: capsule([0, 1.045, -0.14], [0, 1.045, -0.3], 0.13, 0.11), bone: B.head, k: 0.06, col: c.skin },
    { sd: puck([0, 1.05, -0.35], -0.12, 0.122, 0.05, 0.03, 1.14), bone: B.head, k: 0.022, col: c.snout },
    ...sides.map((s): Prim => ({ sd: ellipsoid([s * 0.05, 1.052, -0.412], [0.021, 0.036, 0.034], 0, 0, s * 0.16), bone: B.head, k: 0.012, cut: true })),
  ], {
    lo: [-0.33, 0.82, -0.44], hi: [0.33, 1.4, 0.3], h: 0.0265, rough: 0.52, kind: KIND.skin,
    paint: (x, y, z, col) => {
      // Mofletes sonrosados y papada clara.
      const d = Math.hypot(Math.abs(x) - 0.205, y - 1.02, (z + 0.12) * 0.8);
      return mix(mix(col, c.cheek, 0.75 * (1 - sm(0.02, 0.1, d))), c.belly, 0.6 * (1 - sm(0.88, 0.98, y)));
    },
  }));
  const n = new Kit(3); n.vary = 0;
  for (const s of sides) n.color('#7d343c').in(s * 0.05, 1.052, -0.386, 0, 0, s * 0.16, () => n.ball(0.021, 0.036, 0.011, 1));
  rigid(out, n, B.head, 0.6, KIND.skin);
  // Mandíbula y boca.
  out.append(mesh([
    { sd: ellipsoid([0, 0.908, -0.19], [0.108, 0.04, 0.125], 0.12), bone: B.jaw, k: 0, col: c.skin },
    { sd: ellipsoid([0, 0.898, -0.12], [0.14, 0.055, 0.12]), bone: B.jaw, k: 0.05, col: c.belly },
  ], { lo: [-0.18, 0.8, -0.35], hi: [0.18, 1.0, 0.04], h: 0.023, rough: 0.52, kind: KIND.skin }));
  const m = new Kit(3); m.vary = 0;
  m.color('#5e1f28').in(0, 0.932, -0.17, 0.1, 0, 0, () => m.ball(0.096, 0.022, 0.118, 1));
  rigid(out, m, B.jaw, 0.5, KIND.skin);
  const t = new Kit(3); t.vary = 0;
  t.color('#e8737a').in(0, 0.942, -0.19, 0.1, 0, 0, () => t.ball(0.052, 0.016, 0.082, 1));
  rigid(out, t, B.jaw, 0.35, KIND.skin);
  // Colmillitos.
  const f = new Kit(3); f.vary = 0;
  for (const s of sides) f.color('#fff6e2').in(s * 0.088, 0.93, -0.25, -0.15, 0, -s * 0.18, () => f.lathe([[0.019, 0], [0.015, 0.03], [0, 0.056]], 7, true));
  rigid(out, f, B.jaw, 0.3, KIND.eye);
  // Orejas: hoja cóncava con la punta caída.
  for (const s of sides) {
    const hollow = ellipsoid([s * 0.232, 1.35, -0.028], [0.066, 0.108, 0.036], -0.12, s * 0.35, -s * 0.52);
    out.append(mesh([
      { sd: ellipsoid([s * 0.228, 1.34, 0.018], [0.092, 0.142, 0.036], -0.12, s * 0.35, -s * 0.52), bone: bone(B.earL, B.earR, s), k: 0, col: c.skin },
      { sd: ellipsoid([s * 0.312, 1.453, -0.03], [0.05, 0.062, 0.026], 0.75, s * 0.3, -s * 0.7), bone: bone(B.earL, B.earR, s), k: 0.05, col: c.skin },
      { sd: hollow, bone: 0, k: 0.02, cut: true },
    ], { lo: [Math.min(s * 0.08, s * 0.4), 1.16, -0.13], hi: [Math.max(s * 0.08, s * 0.4), 1.54, 0.12], h: 0.022, rough: 0.55, kind: KIND.skin, paint: (x, y, z, col) => mix(c.inner, col, sm(0.002, 0.014, hollow(x, y, z))) }));
  }
}

function wolfHead(out: Skin): void {
  const c = WOLF;
  const prims: Prim[] = [
    { sd: capsule([0, 0.76, 0], [0, 0.95, 0.01], 0.15, 0.16), bone: B.chest, k: 0, col: c.fur },
    { sd: ellipsoid([0, 1.09, 0.02], [0.25, 0.225, 0.24]), bone: B.head, k: 0.07, col: c.fur },
    ...sides.map((s): Prim => ({ sd: ellipsoid([s * 0.185, 0.985, -0.02], [0.11, 0.13, 0.1], 0, 0, s * 0.5), bone: B.head, k: 0.07, col: c.light })),
    { sd: capsule([0, 1.02, -0.14], [0, 0.985, -0.44], 0.115, 0.066), bone: B.head, k: 0.07, col: c.fur },
    { sd: ellipsoid([0, 0.985, -0.3], [0.088, 0.055, 0.17]), bone: B.head, k: 0.04, col: c.light },
    // Mechones en las mejillas.
    ...sides.flatMap((s) => [0, 1].map((i): Prim => ({ sd: capsule([s * 0.2, 0.98 - i * 0.07, 0.0], [s * (0.33 - i * 0.03), 0.93 - i * 0.1, 0.05], 0.06, 0.008), bone: B.head, k: 0.03, col: c.light }))),
    { sd: capsule([0, 1.28, 0], [0.03, 1.4, 0.05], 0.06, 0.008), bone: B.head, k: 0.04, col: c.dark },
  ];
  out.append(mesh(prims, {
    lo: [-0.38, 0.8, -0.54], hi: [0.38, 1.44, 0.3], h: 0.024, rough: 0.85, kind: KIND.skin,
    paint: (x, y, _z, col) => mix(col, c.dark, 0.75 * sm(1.1, 1.28, y) * (1 - sm(0.05, 0.2, Math.abs(x)))),
  }));
  const n = new Kit(3); n.vary = 0;
  n.color('#1d1c22').in(0, 1.015, -0.5, 0, 0, 0, () => n.ball(0.042, 0.034, 0.03, 2));
  rigid(out, n, B.head, 0.2, KIND.eye);
  out.append(mesh([{ sd: capsule([0, 0.93, -0.1], [0, 0.915, -0.385], 0.07, 0.04), bone: B.jaw, k: 0, col: c.light }], { lo: [-0.12, 0.82, -0.47], hi: [0.12, 1.03, 0.02], h: 0.024, rough: 0.85, kind: KIND.skin }));
  const f = new Kit(3); f.vary = 0;
  for (const s of sides) {
    for (let i = 0; i < 3; i++) f.color('#fff6e2').in(s * (0.05 + i * 0.012), 0.952, -0.41 + i * 0.07, Math.PI, 0, 0, () => f.lathe([[0.014, 0], [0, 0.045 - i * 0.008]], 5));
    f.color('#fff6e2').in(s * 0.045, 0.93, -0.38, 0, 0, 0, () => f.lathe([[0.012, 0], [0, 0.038]], 5));
  }
  rigid(out, f, B.head, 0.3, KIND.eye);
  for (const s of sides) {
    const hollow = ellipsoid([s * 0.17, 1.37, -0.035], [0.05, 0.13, 0.036], -0.05, s * 0.2, -s * 0.2);
    out.append(mesh([
      { sd: capsule([s * 0.15, 1.22, 0.02], [s * 0.2, 1.53, 0.0], 0.088, 0.008), bone: bone(B.earL, B.earR, s), k: 0, col: c.fur },
      { sd: hollow, bone: 0, k: 0.015, cut: true },
    ], { lo: [Math.min(s * 0.03, s * 0.32), 1.12, -0.13], hi: [Math.max(s * 0.03, s * 0.32), 1.58, 0.14], h: 0.021, rough: 0.85, kind: KIND.skin, paint: (x, y, z, col) => mix(c.inner, mix(col, c.dark, sm(1.42, 1.5, y)), sm(0.002, 0.014, hollow(x, y, z))) }));
  }
}

/** Ojos, párpados y cejas. */
function face(out: Skin, lid: RGB, brow: string, iris: string, angry: boolean): void {
  const R = 0.074;
  for (const s of sides) {
    const e = REST[bone(B.eyeL, B.eyeR, s)]!.p;
    const eye = (k: Kit, fn: () => void): void => {
      // Las piezas del ojo se modelan en esfera y se achatan como el hueso.
      fn();
      const r = k.raw();
      for (let i = 0; i < r.pos.length; i += 3) for (let a = 0; a < 3; a++) { r.pos[i + a] = e[a]! + r.pos[i + a]! * EYE_SCALE[a]!; }
    };
    const w = new Kit(1); w.vary = 0;
    eye(w, () => { w.color('#fffdf6').ball(R, R, R, 2); });
    rigid(out, w, bone(B.eyeL, B.eyeR, s), 0.12, KIND.eye);
    const p = new Kit(1); p.vary = 0;
    eye(p, () => {
      const X = -s * 0.012;
      if (iris) p.color(iris).in(X, -0.004, -R * 0.9, 0, 0, 0, () => p.ball(0.036, 0.036, 0.0135, 2));
      p.color('#1b1214').in(X, -0.004, -R * 0.93, 0, 0, 0, () => p.ball(iris ? 0.02 : 0.034, iris ? 0.026 : 0.034, 0.0145, 2));
    });
    rigid(out, p, bone(B.pupL, B.pupR, s), 0.08, KIND.eye);
    const g = new Kit(1); g.vary = 0;
    eye(g, () => { g.glow(1).color('#ffffff').in(-s * 0.012 + 0.014, 0.014, -R * 1.105, 0, 0, 0, () => g.ball(0.0105, 0.0105, 0.004, 1)); });
    rigid(out, g, bone(B.pupL, B.pupR, s), 0.1, KIND.glow);
    // Párpado: media esfera que gira sobre el ojo.
    const l = new Kit(1); l.vary = 0;
    const n = 12, arc: [number, number][] = Array.from({ length: 6 }, (_, i) => { const a = (i / 5) * (Math.PI / 2); return [Math.cos(a) * R * 1.09, Math.sin(a) * R * 1.09]; });
    eye(l, () => { l.color('#ffffff').lathe([[R * 0.98, 0], ...arc], n, true); });
    const from = out.count;
    rigid(out, l, bone(B.lidL, B.lidR, s), 0.5, KIND.skin);
    for (let i = from; i < out.count; i++) { out.col[i * 3] = lid[0]; out.col[i * 3 + 1] = lid[1]; out.col[i * 3 + 2] = lid[2]; }
    const bp = REST[bone(B.browL, B.browR, s)]!.p, th = angry ? 0.021 : 0.017, bc = rgb(brow);
    const pt = (o: number, dy: number, dz: number): V3 => [bp[0] + s * o, bp[1] + dy, bp[2] + dz];
    out.append(mesh([
      { sd: capsule(pt(-0.052, -0.012, -0.014), pt(0.002, 0.01, -0.016), th * 1.1, th), bone: bone(B.browL, B.browR, s), k: 0, col: bc },
      { sd: capsule(pt(0.002, 0.01, -0.016), pt(0.06, -0.006, 0.014), th, th * 0.6), bone: bone(B.browL, B.browR, s), k: 0.02, col: bc },
    ], { lo: [Math.min(pt(-0.08, 0, 0)[0], pt(0.09, 0, 0)[0]), bp[1] - 0.05, bp[2] - 0.055], hi: [Math.max(pt(-0.08, 0, 0)[0], pt(0.09, 0, 0)[0]), bp[1] + 0.05, bp[2] + 0.05], h: 0.0115, rough: 0.85, kind: KIND.cloth }));
  }
}

// ── Cuerpo ───────────────────────────────────────────────────────────────────

const torso = (g: number): Prim[] => [
  { sd: ellipsoid([0, 0.545, -0.018], [0.262 + g, 0.205 + g, 0.25 + g]), bone: B.spine, k: 0 },
  { sd: ellipsoid([0, 0.69, 0.002], [0.215 + g, 0.17 + g, 0.19 + g]), bone: B.chest, k: 0.1 },
];

function lower(out: Skin, col: { skin: RGB; belly: RGB }, jacket: (x: number, y: number, z: number) => number): void {
  out.append(mesh([
    { sd: ellipsoid([0, 0.43, 0.035], [0.25, 0.19, 0.225]), bone: B.hips, k: 0, col: col.skin },
    ...torso(-0.012).map((p) => ({ ...p, k: 0.09, col: col.belly })),
    ...sides.flatMap((s): Prim[] => [
      { sd: capsule([s * 0.115, 0.34, 0.012], [s * 0.125, 0.2, 0.004], 0.112, 0.092), bone: bone(B.legL, B.legR, s), k: 0.05, col: col.skin },
      { sd: capsule([s * 0.125, 0.2, 0.004], [s * 0.13, 0.09, 0.004], 0.088, 0.078), bone: bone(B.shinL, B.shinR, s), k: 0.03, col: col.skin },
    ]),
    // La raya.
    { sd: capsule([0, 0.5, 0.29], [0, 0.32, 0.23], 0.012, 0.016), bone: 0, k: 0.05, cut: true },
  ], { lo: [-0.32, 0.04, -0.34], hi: [0.32, 0.72, 0.34], h: 0.032, rough: 0.55, kind: KIND.skin, hide: (x, y, z) => Math.max(jacket(x, y, z), 0.43 - y) }));
}

function hands(out: Skin, col: { skin: RGB; tip: RGB }): void {
  for (const s of sides) {
    const h = bone(B.handL, B.handR, s);
    out.append(mesh([
      { sd: capsule([s * 0.39, 0.53, -0.01], [s * 0.42, 0.495, -0.012], 0.052, 0.055), bone: bone(B.foreL, B.foreR, s), k: 0, col: col.skin },
      { sd: ellipsoid([s * 0.436, 0.47, -0.014], [0.062, 0.062, 0.06]), bone: h, k: 0.03, col: col.skin },
      { sd: capsule([s * 0.448, 0.45, -0.046], [s * 0.472, 0.392, -0.056], 0.034, 0.028), bone: h, k: 0.02, col: col.skin },
      { sd: capsule([s * 0.45, 0.45, 0.014], [s * 0.476, 0.392, 0.022], 0.034, 0.028), bone: h, k: 0.012, col: col.skin },
      { sd: capsule([s * 0.41, 0.46, -0.05], [s * 0.385, 0.425, -0.085], 0.026, 0.021), bone: h, k: 0.02, col: col.skin },
    ], {
      lo: [Math.min(s * 0.3, s * 0.54), 0.33, -0.14], hi: [Math.max(s * 0.3, s * 0.54), 0.6, 0.09], h: 0.0215, rough: 0.5, kind: KIND.skin,
      paint: (_x, y, _z, c) => mix(col.tip, c, sm(0.384, 0.402, y)),
    }));
  }
}

function boots(out: Skin, col: RGB, sole: RGB): void {
  for (const s of sides) {
    out.append(mesh([
      { sd: capsule([s * 0.126, 0.158, 0.004], [s * 0.13, 0.085, 0.004], 0.097, 0.09), bone: bone(B.shinL, B.shinR, s), k: 0, col },
      { sd: ellipsoid([s * 0.137, 0.062, -0.052], [0.098, 0.072, 0.142]), bone: bone(B.footL, B.footR, s), k: 0.045, col },
      { sd: ellipsoid([s * 0.133, 0.06, 0.03], [0.09, 0.075, 0.085]), bone: bone(B.footL, B.footR, s), k: 0.03, col },
    ], {
      lo: [Math.min(s * -0.03, s * 0.29), -0.04, -0.24], hi: [Math.max(s * -0.03, s * 0.29), 0.28, 0.17], h: 0.0255, rough: 0.62, kind: KIND.cloth,
      clip: (_x, y) => Math.max(-y, y - 0.205),
      paint: (_x, y, _z, c) => (y < 0.022 ? sole : y > 0.178 ? mix(c, sole, 0.55) : c),
    }));
  }
}

export const JACKET: Prim[] = [
  ...torso(0.026),
  { sd: ellipsoid([0, 0.45, 0.022], [0.285, 0.15, 0.262]), bone: B.hips, k: 0.09 },
];

function jacket(out: Skin, coat: RGB, trim: RGB, accent: RGB, suit: boolean): void {
  const seam = (x: number, z: number): number => (z < 0 ? Math.abs(x) : 1);
  const prims: Prim[] = [
    ...JACKET.map((p) => ({ ...p, col: coat })),
    ...sides.flatMap((s): Prim[] => [
      { sd: capsule([s * 0.185, 0.745, 0], [s * 0.325, 0.61, 0], 0.092, 0.078), bone: bone(B.armL, B.armR, s), k: 0.05, col: coat },
      { sd: capsule([s * 0.325, 0.61, 0], [s * 0.402, 0.516, -0.01], 0.077, 0.071), bone: bone(B.foreL, B.foreR, s), k: 0.03, col: coat },
    ]),
  ];
  out.append(mesh(prims, {
    lo: [-0.52, 0.36, -0.33], hi: [0.52, 0.9, 0.33], h: 0.031, rough: 0.92, kind: KIND.cloth,
    clip: (_x, y) => 0.392 - y,
    paint: (x, _y, z, c) => {
      const d = seam(x, z);
      return d < 0.012 && Math.abs(x) < 0.05 ? [c[0] * 0.55, c[1] * 0.55, c[2] * 0.55] : c;
    },
  }));
  // Cinturón y ribete, ceñidos a la barriga.
  const jf = field(JACKET);
  out.append(band(jf, 0.48, 0.538, 0.013, accent, 0.45, KIND.cloth, () => B.spine));
  out.append(band(jf, 0.389, 0.414, 0.01, trim, 0.9, KIND.cloth, () => B.hips));
  const k = new Kit(5); k.vary = 0;
  k.color('#e2b23c');
  k.in(0, 0.509, -0.303, 0.05, 0, 0, () => k.in(0, -0.038, 0, 0, 0, 0, () => k.box(0.1, 0.076, 0.024, 0.01)));
  rigid(out, k, B.spine, 0.25, KIND.metal);
  if (suit) {
    // Pechera blanca y solapas.
    const f2 = field(JACKET), sh: V3[][] = [];
    for (const [e, o] of [[-1, -0.004], [-0.55, 0.006], [0, 0.009], [0.55, 0.006], [1, -0.004]] as const) sh.push(Array.from({ length: 9 }, (_, i) => { const y = 0.545 + (i / 8) * 0.28, w = 0.012 + (i / 8) * 0.105, x = e * w; let z = -0.36; while (f2(x, y, z) > 0 && z < 0) z += 0.003; return [x, y, z - o] as V3; }));
    const sk = new Kit(5); sk.vary = 0; sk.color('#efeaf6').loft(sh, false, true); rigid(out, sk, B.chest, 0.8, KIND.cloth);
  } else {
    const b = new Kit(5); b.vary = 0;
    const skin = field(JACKET);
    for (const y of [0.585, 0.65, 0.715, 0.775]) for (const s of sides) {
      let z = -0.34; while (skin(s * 0.052, y, z) > 0.004 && z < 0) z += 0.004;
      b.color('#f0c44e').in(s * 0.052, y, z, 0, 0, 0, () => b.ball(0.0175, 0.0175, 0.012, 1));
    }
    rigid(out, b, B.chest, 0.25, KIND.metal);
  }
  // Bocamangas vueltas.
  for (const q of sides) {
    const cf = new Kit(5); cf.vary = 0;
    cf.color('#ffffff').in(q * 0.392, 0.529, -0.009, 0, 0, -q * 2.455, () => cf.lathe([[0.066, 0.03], [0.083, 0.028], [0.0865, -0.022], [0.078, -0.036], [0.07, -0.03]], 16, true));
    const at0 = out.count;
    rigid(out, cf, bone(B.foreL, B.foreR, q), 0.9, KIND.cloth);
    for (let i = at0; i < out.count; i++) { out.col[i * 3] = trim[0]; out.col[i * 3 + 1] = trim[1]; out.col[i * 3 + 2] = trim[2]; }
  }
  // Cuello.
  const c = new Kit(5); c.vary = 0;
  c.color('#ffffff').in(0, 0.852, -0.004, 0.1, 0, 0, () => c.lathe([[0.168, -0.045], [0.192, -0.03], [0.196, 0.01], [0.178, 0.022], [0.166, 0.005]], 18, true));
  const from = out.count;
  rigid(out, c, B.chest, 0.9, KIND.cloth);
  for (let i = from; i < out.count; i++) { out.col[i * 3] = trim[0]; out.col[i * 3 + 1] = trim[1]; out.col[i * 3 + 2] = trim[2]; }
}

function tail(out: Skin, wolf: boolean): void {
  if (wolf) {
    out.append(mesh([
      { sd: capsule([0, 0.45, 0.2], [0, 0.38, 0.36], 0.05, 0.085), bone: B.tail, k: 0, col: WOLF.fur },
      { sd: capsule([0, 0.38, 0.36], [0, 0.5, 0.56], 0.09, 0.012), bone: B.tail, k: 0.05, col: WOLF.dark },
    ], { lo: [-0.13, 0.24, 0.12], hi: [0.13, 0.62, 0.62], h: 0.025, rough: 0.9, kind: KIND.skin }));
    return;
  }
  const k = new Kit(2); k.vary = 0;
  const p: V3[] = [];
  for (let i = 0; i <= 22; i++) { const f = i / 22, a = f * Math.PI * 3.6, r = 0.048 * Math.sin(Math.min(1, f * 1.5) * Math.PI * 0.5) * (1 - f * 0.25); p.push([Math.sin(a) * r, 0.47 + (1 - Math.cos(a)) * r * 0.9 + f * 0.02, 0.232 + f * 0.135]); }
  k.color('#f4a898').tube(p, 0.021, 0.011, 6);
  rigid(out, k, B.tail, 0.55, KIND.skin);
}

/** Vendaje y tirita que aparecen con poca vida. */
function bandage(out: Skin): void {
  const k = new Kit(8); k.vary = 0.02;
  k.color('#f6efe0').in(0, 1.205, 0.012, 0.16, 0, 0.2, () => k.lathe([[0.272, -0.034], [0.283, -0.02], [0.281, 0.02], [0.262, 0.036]], 20, true, 0.92));
  k.color('#c9525a').in(-0.17, 1.245, -0.185, 0.3, 0.7, 0, () => k.ball(0.045, 0.035, 0.016, 1));
  k.color('#e9c79c'); for (const r of [0.6, -0.6]) k.in(0.175, 1.015, -0.218, 0, -0.65, r, () => k.in(0, -0.045, 0, 0, 0, 0, () => k.box(0.036, 0.09, 0.016, 0.007)));
  rigid(out, k, B.venda, 0.9);
}

// ── Montaje ──────────────────────────────────────────────────────────────────

interface Base { head: Skin; feet: Skin; rest: Skin; jacketField: (x: number, y: number, z: number) => number }
const bases = new Map<string, Base>();

function base(wolf: boolean): Base {
  const key = `${wolf}${LOD.k}`;
  let b = bases.get(key);
  if (b) return b;
  const jf = field(JACKET);
  const head = new Skin(), feet = new Skin(), rest = new Skin();
  if (wolf) { wolfHead(head); face(head, WOLF.fur, '#22232b', '#f2b632', true); } else { pigHead(head); face(head, rgb('#ec9a8c'), '#7a4030', '', false); }
  lower(rest, wolf ? { skin: WOLF.fur, belly: WOLF.light } : PIG, jf);
  hands(rest, wolf ? { skin: WOLF.fur, tip: WOLF.dark } : { skin: PIG.skin, tip: PIG.hoof });
  tail(rest, wolf);
  bandage(rest);
  b = { head, feet, rest, jacketField: jf };
  bases.set(key, b);
  return b;
}

const cache = new Map<string, THREE.BufferGeometry>();

/** Marrano completo de una nación y una clase: una sola malla. `lod`: 0 de cerca, 1 a media distancia, 2 de lejos y para las sombras. */
export function pigGeometry(nation: NationId, cls: ClassId, lod: 0 | 1 | 2 = 0): THREE.BufferGeometry {
  const wolf = nation === 'lobos', def = CLASSES[cls];
  const key = `${nation}|${cls === 'jefe' ? 'jefe' : `${def.branch}${def.rank}`}|${lod}`;
  let g = cache.get(key);
  if (g) return g;
  const n = NATIONS[nation];
  const s = new Skin();
  LOD.k = [1, 1.75, 2.7][lod]!; Kit.lod = [1, 1.8, 2.6][lod]!;
  const b = base(wolf);
  s.append(b.head); s.append(b.rest);
  jacket(s, rgb(n.coat), rgb(n.trim), wolf ? rgb('#efeaf6') : rgb(n.accent), wolf);
  boots(s, rgb(wolf ? '#1c1a20' : '#63442f'), rgb(wolf ? '#5b4a72' : '#2a1c16'));
  hat(s, n.hat, n);
  gear(s, cls, n, wolf);
  LOD.k = 1; Kit.lod = 1;
  g = toGeometry(s);
  cache.set(key, g);
  return g;
}

export function toGeometry(s: Skin): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(s.col, 3));
  g.setAttribute('aMat', new THREE.Float32BufferAttribute(s.mat, 2));
  g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(s.bi, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(s.bw, 4));
  g.setIndex(s.idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.75, 0), 1.4);
  return g;
}
