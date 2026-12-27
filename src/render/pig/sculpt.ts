/**
 * Escultor: convierte campos de distancia con uniones suaves en mallas con huesos.
 * Cada pieza lleva su hueso y su color; pesos y tonos se funden igual que la forma.
 */

export type V3 = readonly [number, number, number];
export type RGB = readonly [number, number, number];

export interface Prim {
  sd: (x: number, y: number, z: number) => number;
  bone: number;
  /** Suavidad de la unión con lo anterior. */
  k: number;
  col?: RGB;
  /** Resta en vez de sumar. */
  cut?: boolean;
  /** Color sin fundir con el de las piezas vecinas. */
  hard?: boolean;
}

/** Tamaño de celda relativo: 1 para primeros planos, más para verlos de lejos. */
export const LOD = { k: 1 };

/** Acumulador de malla con huesos. */
export class Skin {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly col: number[] = [];
  /** Rugosidad y tipo de material (0 tela, 1 piel, 2 metal, 3 ojo, 4 brillo propio). */
  readonly mat: number[] = [];
  readonly bi: number[] = [];
  readonly bw: number[] = [];
  readonly idx: number[] = [];
  get count(): number { return this.pos.length / 3; }

  vert(p: V3, n: V3, c: RGB, rough: number, kind: number, b: readonly number[], w: readonly number[]): number {
    this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.col.push(c[0], c[1], c[2]);
    this.mat.push(rough, kind);
    this.bi.push(b[0] ?? 0, b[1] ?? 0, b[2] ?? 0, b[3] ?? 0);
    this.bw.push(w[0] ?? 0, w[1] ?? 0, w[2] ?? 0, w[3] ?? 0);
    return this.count - 1;
  }
  append(o: Skin): void {
    const b = this.count;
    const push = (a: number[], c: number[]): void => { for (const v of c) a.push(v); };
    push(this.pos, o.pos); push(this.nor, o.nor); push(this.col, o.col); push(this.mat, o.mat); push(this.bi, o.bi); push(this.bw, o.bw);
    for (const i of o.idx) this.idx.push(b + i);
  }
}

// ── Formas ───────────────────────────────────────────────────────────────────

export const ellipsoid = (c: V3, r: V3, rx = 0, ry = 0, rz = 0): Prim['sd'] => {
  const m = rot(rx, ry, rz);
  return (x, y, z) => {
    const [a, b, d] = inv(m, x - c[0], y - c[1], z - c[2]);
    const px = a / r[0], py = b / r[1], pz = d / r[2];
    const k0 = Math.sqrt(px * px + py * py + pz * pz);
    const qx = px / r[0], qy = py / r[1], qz = pz / r[2];
    const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz);
    return k1 < 1e-6 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
  };
};

/** Cápsula cónica de `a` a `b`. */
export const capsule = (a: V3, b: V3, ra: number, rb = ra): Prim['sd'] => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l2 = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const h = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / l2));
    return Math.hypot(px - dx * h, py - dy * h, pz - dz * h) - (ra + (rb - ra) * h);
  };
};

/** Disco grueso con cantos redondeados, eje en z girado `rx`. */
export const puck = (c: V3, rx: number, r: number, half: number, round: number, squash = 1): Prim['sd'] => {
  const cs = Math.cos(rx), sn = Math.sin(rx);
  return (x, y, z) => {
    const qx = (x - c[0]) / squash, dy = y - c[1], dz = z - c[2];
    const py = dy * cs + dz * sn, pz = -dy * sn + dz * cs;
    const d = Math.hypot(qx, py) - r + round, e = Math.abs(pz) - half + round;
    return Math.min(Math.max(d, e), 0) + Math.hypot(Math.max(d, 0), Math.max(e, 0)) - round;
  };
};

const rot = (rx: number, ry: number, rz: number): number[] => {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  // Y · X · Z
  return [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx, cx * sz, cx * cz, -sx, -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx];
};
const inv = (m: number[], x: number, y: number, z: number): [number, number, number] =>
  [m[0]! * x + m[3]! * y + m[6]! * z, m[1]! * x + m[4]! * y + m[7]! * z, m[2]! * x + m[5]! * y + m[8]! * z];

const smin = (a: number, b: number, k: number): number => {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

export type Field = (x: number, y: number, z: number) => number;

export function field(prims: readonly Prim[]): Field {
  return (x, y, z) => {
    let d = 1e3;
    for (const p of prims) d = p.cut ? -smin(-d, p.sd(x, y, z), p.k) : smin(d, p.sd(x, y, z), p.k);
    return d;
  };
}

export interface MeshOpt {
  lo: V3; hi: V3; h: number;
  rough: number; kind: number;
  /** Se descarta lo que quede dentro de este campo. */
  hide?: Field;
  /** Color según la posición; gana al de las piezas. */
  paint?: (x: number, y: number, z: number, c: RGB) => RGB;
  /** Recorte plano adicional. */
  clip?: Field;
}

/** Red de superficie: un vértice por celda atravesada, pegado a la superficie y con normal del propio campo. */
export function mesh(prims: readonly Prim[], o: MeshOpt): Skin {
  const base = field(prims);
  const f: Field = o.clip ? (x, y, z) => Math.max(base(x, y, z), o.clip!(x, y, z)) : base;
  // La rejilla gruesa necesita más margen: si no, se come lo que roza el borde de la caja.
  const h = o.h * LOD.k, pad = LOD.k > 1 ? h : 0, lo = o.lo.map((v) => v - pad) as unknown as V3, hi = o.hi.map((v) => v + pad) as unknown as V3;
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1;
  const g = new Float32Array(nx * ny * nz);
  for (let k = 0, q = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, q++) g[q] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const out = new Skin();
  const id = new Int32Array(nx * ny * nz).fill(-1);
  const at = (i: number, j: number, k: number): number => (k * ny + j) * nx + i;
  const e = h * 0.08;
  const grad = (x: number, y: number, z: number): [number, number, number] => {
    const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1;
    return [a / l, b / l, c / l];
  };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0, sx = 0, sy = 0, sz = 0, n = 0;
    for (let c = 0; c < 8; c++) if (g[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]! < 0) mask |= 1 << c;
    if (mask === 0 || mask === 255) continue;
    for (const [a, b] of EDGES) {
      const ia = (mask >> a) & 1, ib = (mask >> b) & 1;
      if (ia === ib) continue;
      const va = g[at(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))]!, vb = g[at(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))]!;
      const t = va / (va - vb);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
      n++;
    }
    let x = lo[0] + (i + sx / n) * h, y = lo[1] + (j + sy / n) * h, z = lo[2] + (k + sz / n) * h;
    for (let s = 0; s < 2; s++) { const gr = grad(x, y, z), d = Math.max(-h * 0.5, Math.min(h * 0.5, f(x, y, z))); x -= gr[0] * d; y -= gr[1] * d; z -= gr[2] * d; }
    const nn = grad(x, y, z);
    id[at(i, j, k)] = put(out, prims, x, y, z, nn, o);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[at(i, j, k)]! < 0;
    for (let ax = 0; ax < 3; ax++) {
      const t = g[at(i + (ax === 0 ? 1 : 0), j + (ax === 1 ? 1 : 0), k + (ax === 2 ? 1 : 0))]! < 0;
      if (s === t) continue;
      let q: [number, number, number, number];
      if (ax === 0) q = [id[at(i, j - 1, k - 1)]!, id[at(i, j, k - 1)]!, id[at(i, j, k)]!, id[at(i, j - 1, k)]!];
      else if (ax === 1) q = [id[at(i - 1, j, k - 1)]!, id[at(i - 1, j, k)]!, id[at(i, j, k)]!, id[at(i, j, k - 1)]!];
      else q = [id[at(i - 1, j - 1, k)]!, id[at(i, j - 1, k)]!, id[at(i, j, k)]!, id[at(i - 1, j, k)]!];
      if (q.some((v) => v < 0)) continue;
      if (o.hide && q.every((v) => o.hide!(out.pos[v * 3]!, out.pos[v * 3 + 1]!, out.pos[v * 3 + 2]!) < -0.014)) continue;
      if (s) out.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else out.idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  return compact(out);
}

/** Radio de la superficie en una dirección, buscándola desde fuera hacia el eje. */
export function reach(f: Field, a: number, y: number): number {
  const dx = Math.sin(a), dz = -Math.cos(a);
  let r = 0.5;
  for (let i = 0; i < 40; i++) { const d = f(dx * r, y, dz * r); r -= d * 0.8; if (d < 0.0004) break; }
  return r;
}

/** Cinta de ancho `w` pegada a un campo siguiendo ángulos y alturas: correas y bandas. */
export function ribbon(f: Field, path: readonly (readonly [number, number])[], w: number, out: number, col: RGB, rough: number, kind: number, bone: number): Skin {
  const s = new Skin();
  const P = path.map(([a, y]): V3 => { const r = reach(f, a, y); return [Math.sin(a) * r, y, -Math.cos(a) * r]; });
  P.forEach((p, i) => {
    const q = P[Math.min(P.length - 1, i + 1)]!, o = P[Math.max(0, i - 1)]!, a = path[i]![0];
    const n: V3 = [Math.sin(a), 0.12, -Math.cos(a)];
    const t = [q[0] - o[0], q[1] - o[1], q[2] - o[2]];
    let sx = n[1] * t[2]! - n[2] * t[1]!, sy = n[2] * t[0]! - n[0] * t[2]!, sz = n[0] * t[1]! - n[1] * t[0]!;
    const l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l;
    for (const [k, h, m] of [[-1, -0.012, -1], [-1, 1, -0.4], [1, 1, 0.4], [1, -0.012, 1]] as const) {
      const g = h > 0 ? out : h, z = (w / 2) * k * (h > 0 ? 0.92 : 1);
      s.vert([p[0] + sx * z + n[0] * g, p[1] + sy * z + n[1] * g, p[2] + sz * z + n[2] * g], [n[0] * (1 - Math.abs(m) * 0.5) + sx * m, n[1] + sy * m, n[2] * (1 - Math.abs(m) * 0.5) + sz * m], col, rough, kind, [bone], [1]);
    }
  });
  for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j; s.idx.push(a, a + 1, a + 4, a + 1, a + 5, a + 4, a, a + 4, a + 1, a + 1, a + 4, a + 5); }
  return s;
}

/** Banda ceñida a un campo entre dos alturas: cinturones, ribetes. `out` es el grosor. */
export function band(f: Field, y0: number, y1: number, out: number, col: RGB, rough: number, kind: number, bone: (y: number) => number, seg = 40): Skin {
  const s = new Skin(), n = Math.round(seg / LOD.k);
  const prof: [number, number][] = [[y0, 0], [y0, out], [y1, out], [y1, 0]];
  const rows = prof.map(([y, o]) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2, r = reach(f, a, y) + o; return [Math.sin(a) * r, y, -Math.cos(a) * r] as V3; }));
  const normals: ((a: number) => V3)[] = [() => [0, -1, 0], (a) => [Math.sin(a), 0, -Math.cos(a)], () => [0, 1, 0]];
  for (let q = 0; q < 3; q++) {
    const b = s.count;
    for (const row of [rows[q]!, rows[q + 1]!]) row.forEach((p, i) => s.vert(p, normals[q]!((i / n) * Math.PI * 2), col, rough, kind, [bone(p[1])], [1]));
    for (let i = 0; i < n; i++) { const a = b + i, c = a + n + 1; s.idx.push(a, c, a + 1, a + 1, c, c + 1); }
  }
  return s;
}

const EDGES: readonly (readonly [number, number])[] = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

function put(out: Skin, prims: readonly Prim[], x: number, y: number, z: number, n: V3, o: MeshOpt): number {
  // Pesos: cuanto más cerca de una pieza, más manda su hueso y su color.
  let best = 1e3;
  const d: number[] = [];
  for (const p of prims) { const v = p.cut ? 1e3 : p.sd(x, y, z); d.push(v); if (v < best) best = v; }
  const bones = new Map<number, number>();
  let r = 0, g = 0, b = 0, cw = 0;
  prims.forEach((p, i) => {
    const s = Math.max(0.03, p.k * 1.5), w = Math.max(0, 1 - (d[i]! - best) / s) ** 2;
    if (w <= 0) return;
    bones.set(p.bone, Math.max(bones.get(p.bone) ?? 0, w));
    if (p.col) { const c = w * w; r += p.col[0] * c; g += p.col[1] * c; b += p.col[2] * c; cw += c; }
  });
  const top = [...bones.entries()].sort((a, q) => q[1] - a[1]).slice(0, 4);
  const sum = top.reduce((a, q) => a + q[1], 0);
  let c: RGB = cw > 0 ? [r / cw, g / cw, b / cw] : [1, 1, 1];
  prims.forEach((p, i) => { if (p.hard && p.col && d[i]! < best + 0.003) c = p.col; });
  if (o.paint) c = o.paint(x, y, z, c);
  return out.vert([x, y, z], n, c, o.rough, o.kind, top.map((t) => t[0]), top.map((t) => t[1] / sum));
}

/** Quita los vértices que ya no usa ninguna cara. */
function compact(s: Skin): Skin {
  const map = new Int32Array(s.count).fill(-1);
  const out = new Skin();
  for (const i of s.idx) {
    if (map[i]! < 0) {
      map[i] = out.vert([s.pos[i * 3]!, s.pos[i * 3 + 1]!, s.pos[i * 3 + 2]!], [s.nor[i * 3]!, s.nor[i * 3 + 1]!, s.nor[i * 3 + 2]!], [s.col[i * 3]!, s.col[i * 3 + 1]!, s.col[i * 3 + 2]!],
        s.mat[i * 2]!, s.mat[i * 2 + 1]!, s.bi.slice(i * 4, i * 4 + 4), s.bw.slice(i * 4, i * 4 + 4));
    }
    out.idx.push(map[i]!);
  }
  return out;
}
