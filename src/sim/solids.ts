import { clamp, type Vec3 } from '../core/math';
import type { RayHit } from './terrain';

/** Forma de la parte superior de una caja. */
export type Top = 'plano' | 'tejado' | 'rampa';

/** Obstáculo macizo: caja girada en planta o cilindro vertical. */
export interface Solid {
  id: number;
  kind: 'caja' | 'cil';
  x: number; y: number; z: number;
  /** Semiejes en planta (caja) o radio (cilindro, en hx). */
  hx: number; hz: number;
  /** Altura de la base al borde superior. */
  h: number;
  /** Altura extra del tejado o de la rampa. */
  rise: number;
  top: Top;
  yaw: number; c: number; s: number;
  /** Entidad dueña: estructura (>=0) o vehículo (codificado como -2 - id). -1: nadie. */
  owner: number;
  /** Los cerdos lo atraviesan (follaje, alambre). */
  pass: boolean;
  /** Las balas lo atraviesan. */
  shootThrough: boolean;
}

const CELL = 4;

export interface SolidHit extends RayHit { solid: Solid }

export class Solids {
  readonly list: (Solid | null)[] = [];
  private readonly cells = new Map<number, number[]>();
  private stamp: Int32Array = new Int32Array(256);
  private tick = 1;
  private readonly found: Solid[] = [];
  version = 0;

  add(s: Omit<Solid, 'id' | 'c' | 's'>): Solid {
    const solid: Solid = { ...s, id: this.list.length, c: Math.cos(s.yaw), s: Math.sin(s.yaw) };
    this.list.push(solid);
    if (this.list.length > this.stamp.length) {
      const bigger = new Int32Array(this.stamp.length * 2);
      bigger.set(this.stamp);
      this.stamp = bigger;
    }
    this.insert(solid);
    this.version++;
    return solid;
  }

  remove(id: number): void {
    const s = this.list[id];
    if (!s) return;
    this.extract(s);
    this.list[id] = null;
    this.version++;
  }

  /** Mueve un sólido (vehículos). No cuenta como cambio de mapa. */
  move(id: number, x: number, y: number, z: number, yaw: number): void {
    const s = this.list[id];
    if (!s) return;
    this.extract(s);
    s.x = x; s.y = y; s.z = z; s.yaw = yaw; s.c = Math.cos(yaw); s.s = Math.sin(yaw);
    this.insert(s);
  }

  private reach(s: Solid): number { return s.kind === 'cil' ? s.hx : Math.hypot(s.hx, s.hz); }

  private each(s: Solid, fn: (key: number) => void): void {
    const r = this.reach(s);
    const i0 = Math.floor((s.x - r) / CELL), i1 = Math.floor((s.x + r) / CELL);
    const j0 = Math.floor((s.z - r) / CELL), j1 = Math.floor((s.z + r) / CELL);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn((j + 512) * 1024 + i + 512);
  }

  private insert(s: Solid): void {
    this.each(s, (k) => {
      const c = this.cells.get(k);
      if (c) c.push(s.id); else this.cells.set(k, [s.id]);
    });
  }

  private extract(s: Solid): void {
    this.each(s, (k) => {
      const c = this.cells.get(k);
      if (!c) return;
      const i = c.indexOf(s.id);
      if (i >= 0) c.splice(i, 1);
    });
  }

  /** Sólidos cuyas celdas tocan el cuadrado. El array devuelto se reutiliza: no guardarlo. */
  near(x: number, z: number, r: number): readonly Solid[] {
    const out = this.found;
    out.length = 0;
    const t = ++this.tick;
    const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL);
    const j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const c = this.cells.get((j + 512) * 1024 + i + 512);
        if (!c) continue;
        for (const id of c) {
          if (this.stamp[id] === t) continue;
          this.stamp[id] = t;
          out.push(this.list[id]!);
        }
      }
    }
    return out;
  }

  /** Altura de la cara superior en coordenadas locales. */
  static topAt(s: Solid, u: number, v: number): number {
    if (s.kind === 'cil' || s.top === 'plano') return s.y + s.h;
    if (s.top === 'tejado') return s.y + s.h + s.rise * (1 - Math.min(1, Math.abs(v) / s.hz));
    return s.y + s.h + s.rise * clamp((u + s.hx) / (2 * s.hx), 0, 1);
  }

  /** ¿Cubre el punto? Devuelve la altura de su cara superior o null. */
  static cover(s: Solid, x: number, z: number, margin: number): number | null {
    const dx = x - s.x, dz = z - s.z;
    if (s.kind === 'cil') {
      const r = s.hx + margin;
      return dx * dx + dz * dz <= r * r ? s.y + s.h : null;
    }
    const u = dx * s.c - dz * s.s, v = dx * s.s + dz * s.c;
    if (Math.abs(u) > s.hx + margin || Math.abs(v) > s.hz + margin) return null;
    return Solids.topAt(s, u, v);
  }

  /** Superficie pisable más alta bajo los pies, sin superar `y + step`. */
  supportAt(x: number, z: number, y: number, step: number, margin = 0.12): number {
    let best = -Infinity;
    for (const s of this.near(x, z, margin + 0.1)) {
      if (s.pass) continue;
      const top = Solids.cover(s, x, z, margin);
      if (top !== null && top <= y + step && top > best) best = top;
    }
    return best;
  }

  /** Saca un cilindro vertical de los sólidos. Devuelve la normal del último choque o null. */
  push(p: Vec3, r: number, height: number, step: number, ignore = -1): { x: number; z: number; solid: Solid } | null {
    let hit: { x: number; z: number; solid: Solid } | null = null;
    for (const s of this.near(p.x, p.z, r)) {
      if (s.pass || s.id === ignore) continue;
      const dx = p.x - s.x, dz = p.z - s.z;
      if (s.kind === 'cil') {
        if (p.y + height <= s.y || p.y + step >= s.y + s.h) continue;
        const R = r + s.hx;
        const d2 = dx * dx + dz * dz;
        if (d2 >= R * R) continue;
        const d = Math.sqrt(d2) || 1e-4;
        const nx = d > 1e-3 ? dx / d : 1, nz = d > 1e-3 ? dz / d : 0;
        p.x = s.x + nx * R; p.z = s.z + nz * R;
        hit = { x: nx, z: nz, solid: s };
        continue;
      }
      const u = dx * s.c - dz * s.s, v = dx * s.s + dz * s.c;
      const cu = clamp(u, -s.hx, s.hx), cv = clamp(v, -s.hz, s.hz);
      if (p.y + height <= s.y) continue;
      if (p.y + step >= Solids.topAt(s, cu, cv)) continue;
      let du = u - cu, dv = v - cv;
      const d2 = du * du + dv * dv;
      if (d2 >= r * r) continue;
      let nu: number, nv: number, out: number;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        nu = du / d; nv = dv / d; out = r - d;
      } else {
        // Centro dentro de la caja: se sale por la cara más cercana.
        const eu = s.hx - Math.abs(u), ev = s.hz - Math.abs(v);
        if (eu < ev) { nu = u < 0 ? -1 : 1; nv = 0; out = eu + r; } else { nu = 0; nv = v < 0 ? -1 : 1; out = ev + r; }
      }
      du = nu * out; dv = nv * out;
      p.x += du * s.c + dv * s.s;
      p.z += -du * s.s + dv * s.c;
      hit = { x: nu * s.c + nv * s.s, z: -nu * s.s + nv * s.c, solid: s };
    }
    return hit;
  }

  /** ¿Cabe un cilindro en ese punto? */
  free(x: number, y: number, z: number, r: number, height: number, step = 0.45): boolean {
    for (const s of this.near(x, z, r)) {
      if (s.pass) continue;
      const dx = x - s.x, dz = z - s.z;
      if (y + height <= s.y) continue;
      if (s.kind === 'cil') {
        if (y + step >= s.y + s.h) continue;
        if (dx * dx + dz * dz < (r + s.hx) ** 2) return false;
        continue;
      }
      const u = dx * s.c - dz * s.s, v = dx * s.s + dz * s.c;
      const cu = clamp(u, -s.hx, s.hx), cv = clamp(v, -s.hz, s.hz);
      if (y + step >= Solids.topAt(s, cu, cv)) continue;
      if ((u - cu) ** 2 + (v - cv) ** 2 < r * r) return false;
    }
    return true;
  }

  /** Rayo contra todos los sólidos. `d` normalizado. */
  raycast(o: Vec3, d: Vec3, max: number, ignoreOwner = -9999): SolidHit | null {
    let best: SolidHit | null = null;
    let bestT = max;
    const hl = Math.hypot(d.x, d.z);
    const span = hl * max;
    // Se recorren las celdas en tramos cortos para no revisar el mapa entero.
    const stepT = hl > 1e-4 ? (CELL * 1.5) / hl : max;
    for (let t0 = 0; t0 < bestT; t0 += stepT) {
      const mid = Math.min(t0 + stepT / 2, max);
      const cx = o.x + d.x * mid, cz = o.z + d.z * mid;
      const r = hl > 1e-4 ? CELL * 0.75 + 0.05 : 0.05;
      for (const s of this.near(cx, cz, Math.min(r, span / 2 + 0.05))) {
        if (s.shootThrough || s.owner === ignoreOwner) continue;
        const h = rayOne(s, o, d, bestT);
        if (h && h.t < bestT) { bestT = h.t; best = h; }
      }
    }
    return best;
  }
}

function rayOne(s: Solid, o: Vec3, d: Vec3, max: number): SolidHit | null {
  const top = s.y + s.h + (s.kind === 'caja' && s.top !== 'plano' ? s.rise : 0);
  const dx = o.x - s.x, dz = o.z - s.z;
  if (s.kind === 'cil') {
    const a = d.x * d.x + d.z * d.z;
    const b = dx * d.x + dz * d.z;
    const c = dx * dx + dz * dz - s.hx * s.hx;
    let t = -1, nx = 0, ny = 0, nz = 0;
    if (c > 0) {
      if (a < 1e-9) return null;
      const disc = b * b - a * c;
      if (disc < 0) return null;
      const q = (-b - Math.sqrt(disc)) / a;
      if (q >= 0) {
        const y = o.y + d.y * q;
        if (y >= s.y && y <= top) { t = q; nx = (dx + d.x * q) / s.hx; nz = (dz + d.z * q) / s.hx; }
      }
    } else if (o.y >= s.y && o.y <= top) {
      return { t: 0, x: o.x, y: o.y, z: o.z, nx: -d.x, ny: -d.y, nz: -d.z, solid: s };
    }
    if (d.y < -1e-6 && o.y > top) {
      const q = (top - o.y) / d.y;
      const x = dx + d.x * q, z = dz + d.z * q;
      if (q >= 0 && x * x + z * z <= s.hx * s.hx && (t < 0 || q < t)) { t = q; nx = 0; ny = 1; nz = 0; }
    }
    if (t < 0 || t > max) return null;
    return { t, x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t, nx, ny, nz, solid: s };
  }
  // Caja: se pasa el rayo a coordenadas locales.
  const ou = dx * s.c - dz * s.s, ov = dx * s.s + dz * s.c, oy = o.y;
  const du = d.x * s.c - d.z * s.s, dv = d.x * s.s + d.z * s.c;
  let t0 = 0, t1 = max, axis = -1, sgn = 0;
  const slab = (oo: number, dd: number, lo: number, hi: number, ax: number): boolean => {
    if (Math.abs(dd) < 1e-9) return oo >= lo && oo <= hi;
    let a = (lo - oo) / dd, b = (hi - oo) / dd, sg = -1;
    if (a > b) { const q = a; a = b; b = q; sg = 1; }
    if (a > t0) { t0 = a; axis = ax; sgn = sg; }
    if (b < t1) t1 = b;
    return t0 <= t1;
  };
  if (!slab(ou, du, -s.hx, s.hx, 0) || !slab(ov, dv, -s.hz, s.hz, 2) || !slab(oy, d.y, s.y, top, 1)) return null;
  let t = t0;
  if (s.top !== 'plano' && s.rise > 0) {
    // Cara inclinada: se avanza en pasos cortos desde la entrada a la caja envolvente.
    const f = (q: number): number => oy + d.y * q - Solids.topAt(s, ou + du * q, ov + dv * q);
    if (f(t0) > 0) {
      let prev = t0, found = false;
      for (let q = t0 + 0.12; q <= t1 + 0.12; q += 0.12) {
        const qq = Math.min(q, t1);
        if (f(qq) <= 0) {
          let a = prev, b = qq;
          for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (f(m) <= 0) b = m; else a = m; }
          t = a; axis = 1; sgn = 1; found = true;
          break;
        }
        prev = qq;
      }
      if (!found) return null;
    }
  }
  const nu = axis === 0 ? sgn : 0, nv = axis === 2 ? sgn : 0, ny = axis === 1 ? sgn : axis === -1 ? 1 : 0;
  return {
    t, x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t,
    nx: nu * s.c + nv * s.s, ny, nz: -nu * s.s + nv * s.c, solid: s,
  };
}
