import * as THREE from 'three';
import { Rng } from '../core/rng';
import { BUMP, patch, patchDepth, type Patch } from './gfx';

const tmpV = new THREE.Vector3(), tmpN = new THREE.Vector3(), tmpC = new THREE.Color(), tmpM = new THREE.Matrix4(), tmpE = new THREE.Euler();

/** Ruido 3D barato para arrugar bultos. */
const wob = (x: number, y: number, z: number, s: number): number =>
  Math.sin(x * 2.1 + s * 1.7 + Math.sin(y * 1.7 + s)) * 0.4 + Math.sin(y * 2.7 - s * 2.3 + Math.sin(z * 2.2)) * 0.35 + Math.sin(z * 3.1 + s * 0.9 + Math.sin(x * 2.9)) * 0.25;

interface Ico { v: number[]; f: number[] }
const icos: Ico[] = [];
function ico(detail: number): Ico {
  if (icos[detail]) return icos[detail]!;
  let r: Ico;
  if (detail === 0) {
    const t = (1 + Math.sqrt(5)) / 2, l = Math.hypot(1, t), a = 1 / l, b = t / l;
    r = {
      v: [-a, b, 0, a, b, 0, -a, -b, 0, a, -b, 0, 0, -a, b, 0, a, b, 0, -a, -b, 0, a, -b, b, 0, -a, b, 0, a, -b, 0, -a, -b, 0, a],
      f: [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1],
    };
  } else {
    const p = ico(detail - 1);
    const v = [...p.v], f: number[] = [], mid = new Map<string, number>();
    const m = (a: number, b: number): number => {
      const k = a < b ? `${a},${b}` : `${b},${a}`;
      let q = mid.get(k);
      if (q === undefined) {
        const x = v[a * 3]! + v[b * 3]!, y = v[a * 3 + 1]! + v[b * 3 + 1]!, z = v[a * 3 + 2]! + v[b * 3 + 2]!, l = Math.hypot(x, y, z);
        q = v.length / 3; v.push(x / l, y / l, z / l); mid.set(k, q);
      }
      return q;
    };
    for (let i = 0; i < p.f.length; i += 3) {
      const a = p.f[i]!, b = p.f[i + 1]!, c = p.f[i + 2]!, ab = m(a, b), bc = m(b, c), ca = m(c, a);
      f.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
    }
    r = { v, f };
  }
  icos[detail] = r;
  return r;
}

export type P3 = readonly [number, number, number];

/**
 * Taller de modelos: junta piezas con color por vértice en una sola geometría.
 * Atributo `aFx`: x = cuánto lo mueve el viento, y = cuánto brilla.
 */
export class Kit {
  /** Divide los segmentos de las piezas redondas, para las versiones lejanas. */
  static lod = 1;
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];
  private readonly fx: number[] = [];
  private readonly idx: number[] = [];
  private readonly stack: THREE.Matrix4[] = [];
  private m = new THREE.Matrix4();
  private nm = new THREE.Matrix3();
  private c: [number, number, number] = [1, 1, 1];
  private swayK = 0;
  private glowK = 0;
  readonly rng: Rng;
  /** Variación de tono entre piezas. */
  vary = 0.07;

  constructor(seed = 1) { this.rng = new Rng(seed * 31 + 7); }

  // ── Estado ─────────────────────────────────────────────────────────────────

  at(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1): this {
    this.stack.push(this.m.clone());
    this.m.multiply(tmpM.makeRotationFromEuler(tmpE.set(rx, ry, rz, 'YXZ')).setPosition(x, y, z));
    if (s !== 1) this.m.scale(tmpV.set(s, s, s));
    this.nm.getNormalMatrix(this.m);
    return this;
  }
  end(): this { this.m = this.stack.pop() ?? new THREE.Matrix4(); this.nm.getNormalMatrix(this.m); return this; }
  /** Dibuja algo en otro sitio y vuelve. */
  in(x: number, y: number, z: number, rx: number, ry: number, rz: number, fn: () => void, s = 1): this { this.at(x, y, z, rx, ry, rz, s); fn(); return this.end(); }

  color(hex: string, k = 1): this {
    tmpC.set(hex);
    const v = k * (1 + this.rng.range(-this.vary, this.vary));
    this.c = [tmpC.r * v, tmpC.g * v, tmpC.b * v];
    return this;
  }
  sway(k: number): this { this.swayK = k; return this; }
  glow(k: number): this { this.glowK = k; return this; }

  private v(x: number, y: number, z: number, nx: number, ny: number, nz: number, k = 1, sw = this.swayK): number {
    tmpV.set(x, y, z).applyMatrix4(this.m);
    tmpN.set(nx, ny, nz).applyMatrix3(this.nm).normalize();
    this.pos.push(tmpV.x, tmpV.y, tmpV.z);
    this.nor.push(tmpN.x, tmpN.y, tmpN.z);
    this.col.push(this.c[0] * k, this.c[1] * k, this.c[2] * k);
    this.fx.push(sw, this.glowK);
    return this.pos.length / 3 - 1;
  }

  /** Corta de un tajo todo lo hecho hasta ahora: lo que asoma del plano se aplasta contra él. */
  slice(n: P3, d: number, hex: string): this {
    const { pos: p, nor, col } = this; tmpC.set(hex);
    for (let i = 0; i < p.length; i += 3) {
      const o = p[i]! * n[0] + p[i + 1]! * n[1] + p[i + 2]! * n[2] - d;
      if (o <= 0) continue;
      for (let a = 0; a < 3; a++) { p[i + a] = p[i + a]! - n[a]! * o; nor[i + a] = n[a]!; }
      col[i] = tmpC.r; col[i + 1] = tmpC.g; col[i + 2] = tmpC.b;
    }
    return this;
  }

  // ── Piezas ─────────────────────────────────────────────────────────────────

  /** Caja con cantos matados, apoyada en su base (y = 0) y centrada en planta. */
  box(w: number, h: number, d: number, r = Math.min(w, h, d) * 0.12): this {
    const a = w / 2, b = h / 2, c = d / 2;
    if (Kit.lod > 1) {
      // De lejos no se distinguen los cantos: seis caras y listo.
      const f = (nx: number, ny: number, nz: number, p: readonly P3[]): void => { const i = p.map((o) => this.v(o[0], o[1], o[2], nx, ny, nz)); this.idx.push(i[0]!, i[1]!, i[2]!, i[0]!, i[2]!, i[3]!); };
      f(1, 0, 0, [[a, 0, c], [a, 0, -c], [a, h, -c], [a, h, c]]); f(-1, 0, 0, [[-a, 0, -c], [-a, 0, c], [-a, h, c], [-a, h, -c]]);
      f(0, 0, 1, [[-a, 0, c], [a, 0, c], [a, h, c], [-a, h, c]]); f(0, 0, -1, [[a, 0, -c], [-a, 0, -c], [-a, h, -c], [a, h, -c]]);
      f(0, 1, 0, [[-a, h, c], [a, h, c], [a, h, -c], [-a, h, -c]]); f(0, -1, 0, [[-a, 0, -c], [a, 0, -c], [a, 0, c], [-a, 0, c]]);
      return this;
    }
    r = Math.min(r, a * 0.95, b * 0.95, c * 0.95);
    const id: number[][] = [];
    for (let i = 0; i < 8; i++) {
      const sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1, sz = i & 4 ? 1 : -1;
      id.push([
        this.v(sx * a, b + sy * (b - r), sz * (c - r), sx, 0, 0),
        this.v(sx * (a - r), b + sy * b, sz * (c - r), 0, sy, 0),
        this.v(sx * (a - r), b + sy * (b - r), sz * c, 0, 0, sz),
      ]);
    }
    const q = (p0: number, p1: number, p2: number, p3: number): void => { this.idx.push(p0, p1, p2, p0, p2, p3); };
    const g = (i: number, ax: number): number => id[i]![ax]!;
    q(g(1, 0), g(3, 0), g(7, 0), g(5, 0)); q(g(0, 0), g(4, 0), g(6, 0), g(2, 0));
    q(g(2, 1), g(6, 1), g(7, 1), g(3, 1)); q(g(0, 1), g(1, 1), g(5, 1), g(4, 1));
    q(g(4, 2), g(5, 2), g(7, 2), g(6, 2)); q(g(0, 2), g(2, 2), g(3, 2), g(1, 2));
    // Cantos.
    q(g(3, 0), g(2 + 1, 1), g(7, 1), g(7, 0)); q(g(2, 1), g(2, 0), g(6, 0), g(6, 1));
    q(g(1, 1), g(1, 0), g(5, 0), g(5, 1)); q(g(0, 0), g(0, 1), g(4, 1), g(4, 0));
    q(g(6, 2), g(7, 2), g(7, 1), g(6, 1)); q(g(2, 1), g(3, 1), g(3, 2), g(2, 2));
    q(g(4, 1), g(5, 1), g(5, 2), g(4, 2)); q(g(0, 2), g(1, 2), g(1, 1), g(0, 1));
    q(g(5, 2), g(5, 0), g(7, 0), g(7, 2)); q(g(4, 0), g(4, 2), g(6, 2), g(6, 0));
    q(g(1, 0), g(1, 2), g(3, 2), g(3, 0)); q(g(0, 2), g(0, 0), g(2, 0), g(2, 2));
    const t = (i: number, flip: boolean): void => { const [x, y, z] = id[i]!; if (flip) this.idx.push(x!, z!, y!); else this.idx.push(x!, y!, z!); };
    t(7, false); t(6, true); t(5, true); t(4, false); t(3, true); t(2, false); t(1, false); t(0, true);
    return this;
  }

  /** Superficie de revolución. `smooth`: sin aristas entre tramos. */
  lathe(pts: readonly (readonly [number, number])[], seg = 12, smooth = false, squash = 1): this {
    if (Kit.lod > 1 && seg > 5) seg = Math.max(5, Math.min(seg, Math.round(seg / Kit.lod + 0.5)));
    const nrm = pts.slice(1).map((p, i) => {
      const q = pts[i]!, dx = p[0] - q[0], dy = p[1] - q[1], l = Math.hypot(dx, dy) || 1;
      return [dy / l, -dx / l] as const;
    });
    const ring = (r: number, y: number, nr: number, ny: number): number => {
      const first = this.pos.length / 3;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        this.v(c * r, y, s * r * squash, c * nr, ny, (s * nr) / squash);
      }
      return first;
    };
    let prev = -1;
    for (let k = 0; k + 1 < pts.length; k++) {
      const n = nrm[k]!, a = pts[k]!, b = pts[k + 1]!;
      const na = smooth && k > 0 ? nrm[k - 1]! : n, nb = smooth && k + 1 < nrm.length ? nrm[k + 1]! : n;
      const r0 = smooth && prev >= 0 ? prev : ring(a[0], a[1], n[0] + na[0], n[1] + na[1]);
      const r1 = ring(b[0], b[1], n[0] + nb[0], n[1] + nb[1]);
      for (let i = 0; i < seg; i++) {
        if (a[0] > 1e-4) this.idx.push(r0 + i, r1 + i, r0 + i + 1);
        if (b[0] > 1e-4) this.idx.push(r0 + i + 1, r1 + i, r1 + i + 1);
      }
      prev = r1;
    }
    return this;
  }

  cyl(r0: number, r1: number, h: number, seg = 12, bevel = Math.min(r0, r1, h) * 0.12): this {
    const b = Math.min(bevel, h * 0.45);
    return this.lathe([[0, 0], [Math.max(0, r0 - b), 0], [r0, b], [r1, h - b], [Math.max(0, r1 - b), h], [0, h]], seg);
  }
  cone(r: number, h: number, seg = 12): this { return this.lathe([[0, 0], [r * 0.92, 0], [r, h * 0.05], [0, h]], seg); }
  tubeRing(R: number, r: number, seg = 16, sides = 6): this {
    if (Kit.lod > 1) { seg = Math.max(7, Math.round(seg / Kit.lod)); sides = Math.max(3, Math.round(sides / Kit.lod)); }
    const f = this.pos.length / 3;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      for (let j = 0; j <= sides; j++) {
        const b = (j / sides) * Math.PI * 2, cb = Math.cos(b), sb = Math.sin(b);
        this.v(ca * (R + r * cb), r * sb, sa * (R + r * cb), ca * cb, sb, sa * cb);
      }
    }
    const w = sides + 1;
    for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) { const p = f + i * w + j; this.idx.push(p, p + 1, p + w, p + 1, p + w + 1, p + w); }
    return this;
  }

  /** Elipsoide liso. */
  ball(rx: number, ry = rx, rz = rx, detail = 2): this {
    if (Kit.lod > 1) detail = Math.max(0, detail - (Kit.lod > 2 ? 2 : 1));
    const { v, f } = ico(detail);
    const b = this.pos.length / 3;
    for (let i = 0; i < v.length; i += 3) this.v(v[i]! * rx, v[i + 1]! * ry, v[i + 2]! * rz, v[i]! / rx, v[i + 1]! / ry, v[i + 2]! / rz);
    for (const i of f) this.idx.push(b + i);
    return this;
  }

  /** Bulto irregular: follaje, rocas, humo sólido. `flat` lo deja facetado. */
  blob(rx: number, ry: number, rz: number, rough = 0.2, freq = 1.6, detail = 2, o: { flat?: boolean; top?: string; floor?: number } = {}): this {
    if (Kit.lod > 1) detail = Math.max(1, detail - (Kit.lod > 2 ? 2 : 1));
    const { v, f } = ico(detail);
    const s = this.rng.range(0, 90);
    const p: number[] = [];
    for (let i = 0; i < v.length; i += 3) {
      const x = v[i]!, y = v[i + 1]!, z = v[i + 2]!;
      const k = 1 + wob(x * freq, y * freq, z * freq, s) * rough + wob(x * freq * 2.7, y * freq * 2.7, z * freq * 2.7, s + 5) * rough * 0.45;
      let py = y * ry * k;
      if (o.floor !== undefined) py = Math.max(py, -ry * o.floor);
      p.push(x * rx * k, py, z * rz * k);
    }
    const top = o.top ? new THREE.Color(o.top) : null;
    const keep = this.c;
    const shade = (y: number, ny: number): number => 0.7 + 0.34 * Math.min(1, Math.max(0, (y / ry + 1) / 2)) + 0.06 * ny;
    const put = (i: number, nx: number, ny: number, nz: number): number => {
      const y = p[i * 3 + 1]!;
      if (top) { const t = Math.min(1, Math.max(0, (ny - 0.25) * 1.9)); this.c = [keep[0] + (top.r - keep[0]) * t, keep[1] + (top.g - keep[1]) * t, keep[2] + (top.b - keep[2]) * t]; }
      return this.v(p[i * 3]!, y, p[i * 3 + 2]!, nx, ny, nz, shade(y, ny));
    };
    const tri = (a: number, b: number, c: number): [number, number, number] => {
      const ux = p[b * 3]! - p[a * 3]!, uy = p[b * 3 + 1]! - p[a * 3 + 1]!, uz = p[b * 3 + 2]! - p[a * 3 + 2]!;
      const wx = p[c * 3]! - p[a * 3]!, wy = p[c * 3 + 1]! - p[a * 3 + 1]!, wz = p[c * 3 + 2]! - p[a * 3 + 2]!;
      return [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
    };
    if (o.flat) {
      for (let i = 0; i < f.length; i += 3) {
        const [a, b, c] = [f[i]!, f[i + 1]!, f[i + 2]!];
        const n = tri(a, b, c), l = Math.hypot(...n) || 1;
        this.idx.push(put(a, n[0] / l, n[1] / l, n[2] / l), put(b, n[0] / l, n[1] / l, n[2] / l), put(c, n[0] / l, n[1] / l, n[2] / l));
      }
    } else {
      const N = new Float32Array(v.length);
      for (let i = 0; i < f.length; i += 3) {
        const n = tri(f[i]!, f[i + 1]!, f[i + 2]!);
        for (let q = 0; q < 3; q++) { const k = f[i + q]! * 3; N[k]! += n[0]; N[k + 1]! += n[1]; N[k + 2]! += n[2]; }
      }
      const b = this.pos.length / 3;
      for (let i = 0; i < v.length / 3; i++) { const l = Math.hypot(N[i * 3]!, N[i * 3 + 1]!, N[i * 3 + 2]!) || 1; put(i, N[i * 3]! / l, N[i * 3 + 1]! / l, N[i * 3 + 2]! / l); }
      for (const i of f) this.idx.push(b + i);
    }
    this.c = keep;
    return this;
  }

  /** Tubo por una lista de puntos. */
  tube(pts: readonly P3[], r0: number, r1 = r0, sides = 6, swayTip = 0): this {
    if (Kit.lod > 1) sides = Math.max(3, Math.round(sides / Kit.lod));
    const b = this.pos.length / 3, w = sides + 1;
    const P = pts.map((p) => new THREE.Vector3(...p));
    const up = new THREE.Vector3(0, 0, 1), side = new THREE.Vector3(), dir = new THREE.Vector3(), up2 = new THREE.Vector3();
    P.forEach((p, i) => {
      dir.copy(P[Math.min(P.length - 1, i + 1)]!).sub(P[Math.max(0, i - 1)]!).normalize();
      if (Math.abs(dir.dot(up)) > 0.95) up.set(1, 0, 0);
      side.crossVectors(dir, up).normalize(); up2.crossVectors(side, dir);
      const f = i / (P.length - 1), r = r0 + (r1 - r0) * f;
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const nx = side.x * c + up2.x * s, ny = side.y * c + up2.y * s, nz = side.z * c + up2.z * s;
        this.v(p.x + nx * r, p.y + ny * r, p.z + nz * r, nx, ny, nz, 1, this.swayK + swayTip * f);
      }
    });
    for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j < sides; j++) { const p = b + i * w + j; this.idx.push(p, p + 1, p + w, p + 1, p + w + 1, p + w); }
    return this;
  }

  /** Piel lisa entre secciones con el mismo número de puntos. `inner` la hace visible también por dentro. */
  loft(rings: readonly (readonly P3[])[], closed = false, inner = false): this {
    const w = rings[0]!.length, h = rings.length;
    const P = rings.flat();
    const N = P.map(() => [0, 0, 0] as [number, number, number]);
    const tri: number[] = [];
    for (let i = 0; i + 1 < h; i++) for (let j = 0; j + (closed ? 0 : 1) < w; j++) {
      const a = i * w + j, b = i * w + ((j + 1) % w), c = a + w, d = b + w;
      tri.push(a, b, c, b, d, c);
    }
    for (let t = 0; t < tri.length; t += 3) {
      const a = P[tri[t]!]!, b = P[tri[t + 1]!]!, c = P[tri[t + 2]!]!;
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      for (let q = 0; q < 3; q++) { const m = N[tri[t + q]!]!; m[0] += n[0]!; m[1] += n[1]!; m[2] += n[2]!; }
    }
    for (const s of inner ? [1, -1] : [1]) {
      const o = this.pos.length / 3;
      P.forEach((p, i) => { const n = N[i]!; this.v(p[0], p[1], p[2], n[0] * s, n[1] * s, n[2] * s, s > 0 ? 1 : 0.72); });
      for (let t = 0; t < tri.length; t += 3) this.idx.push(o + tri[t]!, o + tri[t + (s > 0 ? 1 : 2)]!, o + tri[t + (s > 0 ? 2 : 1)]!);
    }
    return this;
  }

  /** Cuadrilátero de dos caras. */
  quad(a: P3, b: P3, c: P3, d: P3, sw: readonly [number, number, number, number] = [0, 0, 0, 0], k: readonly [number, number, number, number] = [1, 1, 1, 1]): this {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let nx = u[1]! * w[2]! - u[2]! * w[1]!, ny = u[2]! * w[0]! - u[0]! * w[2]!, nz = u[0]! * w[1]! - u[1]! * w[0]!;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const s of [1, -1]) {
      const i = [a, b, c, d].map((p, q) => this.v(p[0], p[1], p[2], nx * s, ny * s, nz * s, k[q]!, this.swayK + sw[q]!));
      if (s > 0) this.idx.push(i[0]!, i[1]!, i[2]!, i[0]!, i[2]!, i[3]!); else this.idx.push(i[0]!, i[2]!, i[1]!, i[0]!, i[3]!, i[2]!);
    }
    return this;
  }

  /** Tejado a dos aguas con alero; la cumbrera va a lo largo de x. */
  gable(w: number, d: number, rise: number, thick = 0.16, over = 0.25): this {
    const a = w / 2 + over, half = d / 2, ang = Math.atan2(rise, half), len = Math.hypot(half, rise) + over;
    for (const s of [1, -1]) {
      this.in(0, rise, 0, s * ang, 0, 0, () => this.in(0, -thick * 0.15, (s * len) / 2, 0, 0, 0, () => this.box(a * 2, thick, len, thick * 0.35)));
    }
    return this;
  }
  /** Triángulo de cierre bajo un tejado, como prisma macizo. */
  prism(w: number, d: number, rise: number): this {
    const a = w / 2, c = d / 2;
    const n = Math.hypot(rise, c), ny = c / n, nz = rise / n;
    const q = (p: P3[], x: number, y: number, z: number): void => { const i = p.map((v) => this.v(v[0], v[1], v[2], x, y, z)); this.idx.push(i[0]!, i[1]!, i[2]!); if (p.length > 3) this.idx.push(i[0]!, i[2]!, i[3]!); };
    q([[-a, 0, c], [a, 0, c], [a, rise, 0], [-a, rise, 0]], 0, ny, nz);
    q([[a, 0, -c], [-a, 0, -c], [-a, rise, 0], [a, rise, 0]], 0, ny, -nz);
    q([[a, 0, c], [a, 0, -c], [a, rise, 0]], 1, 0, 0);
    q([[-a, 0, -c], [-a, 0, c], [-a, rise, 0]], -1, 0, 0);
    return this;
  }

  /** Oscurece la base para asentar el objeto. */
  ground(h = 0.5, k = 0.62): this {
    for (let i = 0; i < this.pos.length; i += 3) {
      const y = this.pos[i + 1]!;
      if (y >= h) continue;
      const f = k + (1 - k) * Math.max(0, y / h);
      this.col[i]! *= f; this.col[i + 1]! *= f; this.col[i + 2]! *= f;
    }
    return this;
  }

  get tris(): number { return this.idx.length / 3; }

  /** Listas en crudo, para montar las piezas sobre un esqueleto. */
  raw(): { pos: number[]; nor: number[]; col: number[]; fx: number[]; idx: number[] } { return { pos: this.pos, nor: this.nor, col: this.col, fx: this.fx, idx: this.idx }; }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(this.fx, 2));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

// ── Material de los objetos ──────────────────────────────────────────────────

const SWAY = /* glsl */`
  #ifdef USE_INSTANCING
    vec3 iw = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  #else
    vec3 iw = modelMatrix[3].xyz;
  #endif
  float ph = iw.x * 0.31 + iw.z * 0.23;
  float gust = 0.55 + 0.45 * sin(uTime * 0.7 + ph * 0.6);
  float sw = aFx.x * gust * (0.35 + 0.22 * length(uWind));
  transformed.x += sw * (sin(uTime * 1.9 + ph + position.y * 0.6) * 0.09 + uWind.x * 0.02);
  transformed.z += sw * (cos(uTime * 1.6 + ph * 1.3 + position.y * 0.5) * 0.08 + uWind.y * 0.02);
  transformed.y += sw * sin(uTime * 2.6 + position.x * 2.0 + position.z * 1.7) * 0.02;`;

export const PROP_PATCH: Patch = {
  vpars: 'attribute vec2 aFx; attribute float aSoft; varying vec2 vFx; varying vec3 vOp; varying vec3 vOn; varying float vSoft;',
  vertex: `${SWAY}\nvFx = aFx; vOp = position; vOn = normal; vSoft = aSoft;`,
  fpars: `uniform vec4 uPeek; varying vec2 vFx; varying vec3 vOp; varying vec3 vOn; varying float vSoft; float gBump; ${BUMP}`,
  color: /* glsl */`
    // Hojas, toldos y coladas entre la cámara y el que juega: se ve a través.
    if (vSoft > 0.5 && uPeek.w > 0.01) {
      vec3 pv = -vViewPosition; float pt = pv.z / uPeek.z;
      if (pt < 0.94) {
        float pd = min(length(pv.xy - uPeek.xy * pt), length(pv.xy) + 0.3);
        float pk = mix(1.0, max(smoothstep(0.5, 1.25, pd), smoothstep(0.74, 0.94, pt)), uPeek.w);
        vec2 fp = floor(mod(gl_FragCoord.xy, 4.0));
        if (fract(fp.x * 0.25 + fp.y * 0.0625 + fp.x * fp.y * 0.31 + 0.03) >= pk) discard;
      }
    }
    vec3 aw = abs(vOn); aw /= aw.x + aw.y + aw.z + 1e-4;
    vec4 t1 = texture2D(tNoise, vOp.zy * 0.33) * aw.x + texture2D(tNoise, vOp.xz * 0.33) * aw.y + texture2D(tNoise, vOp.xy * 0.33) * aw.z;
    vec4 t2 = texture2D(tNoise, vOp.zy * 1.3) * aw.x + texture2D(tNoise, vOp.xz * 1.3) * aw.y + texture2D(tNoise, vOp.xy * 1.3) * aw.z;
    diffuseColor.rgb *= 0.84 + 0.2 * t1.r + 0.14 * t2.g;
    gBump = t1.r * 0.03 + t1.g * 0.012 + t2.r * 0.01;`,
  normal: 'normal = bumpN(-vViewPosition, normal, gBump, 1.0);',
  emissive: 'totalEmissiveRadiance += diffuseColor.rgb * vFx.y * 3.0;',
};

let propMat: THREE.MeshStandardMaterial | null = null;
let propDepth: THREE.MeshDepthMaterial | null = null;

/** Material compartido por edificios, árboles y trastos. */
export function propMaterial(): THREE.MeshStandardMaterial {
  propMat ??= patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, envMapIntensity: 0.6 }), PROP_PATCH, 'pieza');
  return propMat;
}
export function propDepthMaterial(): THREE.MeshDepthMaterial {
  propDepth ??= patchDepth({ vpars: 'attribute vec2 aFx;', vertex: SWAY }, 'pieza');
  return propDepth;
}
