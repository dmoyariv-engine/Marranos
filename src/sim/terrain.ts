import { clamp, clamp01, smoothstep, type Vec3 } from '../core/math';
import { Noise2 } from '../core/noise';

/** Tipo de suelo de cada vértice. El orden importa: el motor gráfico lo usa como índice de textura. */
export enum Surf {
  Hierba, Seca, Tierra, Arena, Roca, Nieve, Hielo, Barro, Camino, Ceniza,
}
export const SURF_COUNT = 10;

/** Multiplicador de velocidad al andar por cada suelo. */
export const SURF_SPEED: readonly number[] = [1, 1, 1, 0.92, 1, 0.86, 1, 0.62, 1.06, 0.95];

export interface RayHit { t: number; x: number; y: number; z: number; nx: number; ny: number; nz: number }
export interface DirtyRect { i0: number; j0: number; i1: number; j1: number }

export type Edge = 'mar' | 'vacio';

/** Terreno deformable: rejilla de alturas centrada en el origen. */
export class Terrain {
  readonly cell = 0.5;
  readonly n: number;
  readonly half: number;
  readonly height: Float32Array;
  readonly surf: Uint8Array;
  /** Quemado de 0 a 255. */
  readonly scorch: Uint8Array;
  /** Dureza: 0 blando, 255 indestructible. */
  readonly hard: Uint8Array;
  /** Fondo bajo el hielo; se usa cuando el hielo se rompe. */
  bed: Float32Array | null = null;
  /** Sube con cada cambio; sirve para invalidar cachés. */
  version = 0;
  dirty: DirtyRect[] = [];

  private readonly rough = new Noise2(7331);

  constructor(readonly size: number, public water: number, public edge: Edge) {
    this.n = Math.round(size / this.cell) + 1;
    this.half = size / 2;
    const count = this.n * this.n;
    this.height = new Float32Array(count);
    this.surf = new Uint8Array(count);
    this.scorch = new Uint8Array(count);
    this.hard = new Uint8Array(count);
  }

  idx(i: number, j: number): number { return j * this.n + i; }
  vx(i: number): number { return i * this.cell - this.half; }
  vi(x: number): number { return clamp(Math.round((x + this.half) / this.cell), 0, this.n - 1); }

  inside(x: number, z: number, margin = 0): boolean {
    const h = this.half - margin;
    return x >= -h && x <= h && z >= -h && z <= h;
  }

  /** Altura exacta del triángulo bajo el punto, idéntica a la malla que se dibuja. */
  heightAt(x: number, z: number): number {
    const n = this.n;
    let fx = (x + this.half) * 2, fz = (z + this.half) * 2;
    const max = n - 1.0001;
    fx = fx < 0 ? 0 : fx > max ? max : fx;
    fz = fz < 0 ? 0 : fz > max ? max : fz;
    const i = fx | 0, j = fz | 0;
    const u = fx - i, v = fz - j;
    const k = j * n + i, H = this.height;
    const h10 = H[k + 1]!, h01 = H[k + n]!;
    if (u + v <= 1) {
      const h00 = H[k]!;
      return h00 + u * (h10 - h00) + v * (h01 - h00);
    }
    const h11 = H[k + n + 1]!;
    return h11 + (1 - u) * (h01 - h11) + (1 - v) * (h10 - h11);
  }

  /** Suelo real: fuera del mapa con borde al vacío no hay nada debajo. */
  groundAt(x: number, z: number): number {
    if (this.edge === 'vacio' && !this.inside(x, z)) return -1000;
    return this.heightAt(x, z);
  }

  normalAt(x: number, z: number, out: Vec3): Vec3 {
    const e = 0.35;
    const dx = this.heightAt(x - e, z) - this.heightAt(x + e, z);
    const dz = this.heightAt(x, z - e) - this.heightAt(x, z + e);
    const l = 1 / Math.sqrt(dx * dx + 4 * e * e + dz * dz);
    out.x = dx * l; out.y = 2 * e * l; out.z = dz * l;
    return out;
  }

  /** Pendiente (tangente del ángulo) en un punto. */
  slopeAt(x: number, z: number): number {
    const e = 0.5;
    const dx = (this.heightAt(x + e, z) - this.heightAt(x - e, z)) / (2 * e);
    const dz = (this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e);
    return Math.sqrt(dx * dx + dz * dz);
  }

  surfAt(x: number, z: number): Surf { return this.surf[this.idx(this.vi(x), this.vi(z))]! as Surf; }

  waterDepth(x: number, z: number): number { return this.water - this.heightAt(x, z); }

  /** Rayo contra el terreno. `dir` debe estar normalizado. */
  raycast(o: Vec3, d: Vec3, max: number): RayHit | null {
    const step = 0.3;
    let prevT = 0;
    let prevGap = o.y - this.groundAt(o.x, o.z);
    if (prevGap < 0) return this.hitAt(o, d, 0);
    for (let t = step; ; t += step) {
      const last = t >= max;
      if (last) t = max;
      const gap = o.y + d.y * t - this.groundAt(o.x + d.x * t, o.z + d.z * t);
      if (gap < 0) {
        let a = prevT, b = t;
        for (let k = 0; k < 7; k++) {
          const m = (a + b) / 2;
          if (o.y + d.y * m - this.groundAt(o.x + d.x * m, o.z + d.z * m) < 0) b = m; else a = m;
        }
        return this.hitAt(o, d, a);
      }
      if (last) return null;
      // Lejos del suelo se avanza más deprisa.
      if (gap > 3 && prevGap > 3) t += Math.min(gap, 6) * 0.35;
      prevT = t; prevGap = gap;
    }
  }

  private hitAt(o: Vec3, d: Vec3, t: number): RayHit {
    const x = o.x + d.x * t, z = o.z + d.z * t, y = o.y + d.y * t;
    const nrm = this.normalAt(x, z, { x: 0, y: 1, z: 0 });
    return { t, x, y, z, nx: nrm.x, ny: nrm.y, nz: nrm.z };
  }

  touch(i0: number, j0: number, i1: number, j1: number): void {
    this.version++;
    const m = this.n - 1;
    this.dirty.push({
      i0: clamp(i0, 0, m), j0: clamp(j0, 0, m), i1: clamp(i1, 0, m), j1: clamp(j1, 0, m),
    });
  }

  /**
   * Abre un cráter. `depth` positivo excava; el borde se levanta un poco.
   * Devuelve la profundidad media excavada, para saber cuánta tierra salta.
   */
  crater(x: number, y: number, z: number, radius: number, depth: number, burn = 1): number {
    const reach = radius * 1.7;
    const i0 = Math.floor((x - reach + this.half) / this.cell), i1 = Math.ceil((x + reach + this.half) / this.cell);
    const j0 = Math.floor((z - reach + this.half) / this.cell), j1 = Math.ceil((z + reach + this.half) / this.cell);
    const floor = this.water - 3.2;
    let dug = 0, cells = 0, brokeIce = false;
    const ground = this.heightAt(x, z);
    // Si la explosión es en el aire, excava menos.
    const contact = clamp01(1 - (y - ground) / (radius * 1.1));
    if (contact <= 0.02 && burn <= 0) return 0;
    for (let j = Math.max(0, j0); j <= Math.min(this.n - 1, j1); j++) {
      for (let i = Math.max(0, i0); i <= Math.min(this.n - 1, i1); i++) {
        const px = this.vx(i), pz = this.vx(j);
        const d0 = Math.sqrt((px - x) * (px - x) + (pz - z) * (pz - z));
        const wob = 1 + 0.16 * this.rough.at(px * 0.9 + x, pz * 0.9 + z);
        const d = d0 / (radius * wob);
        const k = this.idx(i, j);
        const s = this.surf[k]!;
        const soft = 1 - this.hard[k]! / 255;
        if (burn > 0 && d < 1.7) {
          const add = 255 * burn * contact * (1 - smoothstep(0.55, 1.65, d));
          if (add > this.scorch[k]!) this.scorch[k] = Math.min(255, add);
        }
        if (soft <= 0) continue;
        const h = this.height[k]!;
        if (s === Surf.Hielo && this.bed && d < 1.05 && contact > 0.3) {
          this.height[k] = Math.min(h, this.bed[k]!);
          this.surf[k] = Surf.Arena;
          brokeIce = true;
          continue;
        }
        const rock = s === Surf.Roca ? 0.55 : s === Surf.Camino ? 0.75 : 1;
        if (d < 1) {
          const bowl = (1 - d * d) * depth * rock * soft * contact;
          let nh = h - bowl;
          // Nunca más hondo que el propio cuenco respecto al centro: los cráteres sucesivos no abren pozos infinitos.
          if (nh < floor) nh = Math.min(h, floor);
          dug += h - nh; cells++;
          this.height[k] = nh;
          if (d < 0.9 && s !== Surf.Roca && s !== Surf.Hielo) {
            this.surf[k] = s === Surf.Arena || s === Surf.Nieve ? s : Surf.Tierra;
          }
        } else if (d < 1.6 && s !== Surf.Hielo) {
          const rim = Math.sin(((d - 1) / 0.6) * Math.PI) * depth * 0.2 * rock * soft * contact;
          this.height[k] = h + rim;
        }
      }
    }
    if (dug > 0 || brokeIce || burn > 0) this.touch(i0 - 1, j0 - 1, i1 + 1, j1 + 1);
    return cells ? dug / cells : 0;
  }

  /** Levanta un montículo (sacos, pala, derrumbes). */
  mound(x: number, z: number, radius: number, h: number, surf?: Surf): void {
    const i0 = this.vi(x - radius) - 1, i1 = this.vi(x + radius) + 1;
    const j0 = this.vi(z - radius) - 1, j1 = this.vi(z + radius) + 1;
    for (let j = Math.max(0, j0); j <= Math.min(this.n - 1, j1); j++) {
      for (let i = Math.max(0, i0); i <= Math.min(this.n - 1, i1); i++) {
        const d = Math.hypot(this.vx(i) - x, this.vx(j) - z) / radius;
        if (d >= 1) continue;
        const k = this.idx(i, j);
        this.height[k] = this.height[k]! + h * (1 - d * d) * (1 - d * d);
        if (surf !== undefined && d < 0.8) this.surf[k] = surf;
      }
    }
    this.touch(i0, j0, i1, j1);
  }
}
