import { clamp, dist2, lerp, segDist2, smoothstep, TAU, dirToYaw } from '../core/math';
import { Noise2 } from '../core/noise';
import { Rng } from '../core/rng';
import { BIOMES, type BiomeId } from '../data/biomes';
import { prop, type PropId } from '../data/props';
import type { Inventory, WeaponId } from '../data/weapons';
import { Surf, Terrain, type Edge } from '../sim/terrain';
import type {
  BattleMap, CrateKind, CrateSpawn, MineSpawn, PropSpawn, SpawnPoint, VehicleKind, VehicleSpawn, WaterKind, Weather, Zone,
} from '../sim/types';

export type Pt = readonly [number, number];

export interface MapOpts {
  id: string; name: string; size?: number; seed?: number | string;
  biome: BiomeId; sky?: string; edge?: Edge; water?: number; waterKind?: WaterKind; weather?: Weather; wind?: number;
}

/**
 * Lenguaje para hacer mapas. Primero se modela el terreno, luego se pinta y al final se colocan las cosas.
 * Coordenadas en metros con el origen en el centro: +x este, +z sur.
 */
export class MapBuilder {
  readonly t: Terrain;
  readonly rng: Rng;
  readonly noise: Noise2;
  readonly biome;
  readonly props: PropSpawn[] = [];
  private readonly vehicles: VehicleSpawn[] = [];
  private readonly crates: CrateSpawn[] = [];
  private readonly mines: MineSpawn[] = [];
  private readonly zones: Zone[] = [];
  private readonly spawns: SpawnPoint[][] = [];
  /** Zonas donde no se siembra vegetación: x, z, radio. */
  private readonly clear: [number, number, number][] = [];
  private painted = false;

  constructor(readonly o: MapOpts) {
    this.t = new Terrain(o.size ?? 96, o.water ?? 0, o.edge ?? 'vacio');
    const seed = o.seed ?? o.id;
    this.rng = new Rng(typeof seed === 'string' ? seed : seed + 1);
    this.noise = new Noise2(typeof seed === 'string' ? `${seed}n` : seed + 77);
    this.biome = BIOMES[o.biome];
  }

  get half(): number { return this.t.half; }

  // ── Relieve ────────────────────────────────────────────────────────────────

  /** Recorre todos los vértices. */
  each(fn: (h: number, x: number, z: number, k: number) => number): this {
    const { t } = this;
    for (let j = 0; j < t.n; j++) {
      for (let i = 0; i < t.n; i++) {
        const k = t.idx(i, j);
        t.height[k] = fn(t.height[k]!, t.vx(i), t.vx(j), k);
      }
    }
    return this;
  }

  /** Solo los vértices de un cuadrado. */
  private area(x: number, z: number, r: number, fn: (h: number, x: number, z: number, k: number) => number): this {
    const { t } = this;
    const i0 = t.vi(x - r), i1 = t.vi(x + r), j0 = t.vi(z - r), j1 = t.vi(z + r);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = t.idx(i, j);
        t.height[k] = fn(t.height[k]!, t.vx(i), t.vx(j), k);
      }
    }
    return this;
  }

  base(h: number): this { return this.each(() => h); }

  /** Ondulaciones suaves. */
  hills(amp: number, scale: number, oct = 4): this {
    return this.each((h, x, z) => h + this.noise.fbm(x / scale, z / scale, oct) * amp);
  }

  /** Crestas de montaña, opcionalmente solo alrededor del borde. */
  ridges(amp: number, scale: number, rim = 0): this {
    return this.each((h, x, z) => {
      const e = rim > 0 ? smoothstep(rim, this.half, Math.max(Math.abs(x), Math.abs(z))) : 1;
      return h + this.noise.ridged(x / scale + 9, z / scale - 4) * amp * e;
    });
  }

  hill(x: number, z: number, r: number, h: number): this {
    return this.area(x, z, r, (v, px, pz) => {
      const d = dist2(px, pz, x, z) / r;
      return d >= 1 ? v : v + h * (1 - d * d) ** 2;
    });
  }

  /** Meseta a una altura absoluta, con talud de `edge` metros. */
  plateau(x: number, z: number, r: number, h: number, edge = 4, wob = 0.18): this {
    return this.area(x, z, r * 1.4 + edge, (v, px, pz) => {
      const a = 1 + wob * this.noise.at(px * 0.13 + x, pz * 0.13 + z);
      const d = dist2(px, pz, x, z) / a;
      return lerp(h, v, smoothstep(r, r + edge, d));
    });
  }

  /** Aplana un círculo a la altura indicada o a la que haya en el centro. */
  flat(x: number, z: number, r: number, h?: number, edge = 4): this {
    const y = h ?? this.t.heightAt(x, z);
    return this.area(x, z, r + edge, (v, px, pz) => lerp(y, v, smoothstep(r, r + edge, dist2(px, pz, x, z))));
  }

  flatBox(x: number, z: number, hx: number, hz: number, yaw = 0, h?: number, edge = 3): this {
    const y = h ?? this.t.heightAt(x, z);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    return this.area(x, z, Math.hypot(hx, hz) + edge, (v, px, pz) => {
      const dx = px - x, dz = pz - z;
      const u = Math.max(0, Math.abs(dx * c - dz * s) - hx), w = Math.max(0, Math.abs(dx * s + dz * c) - hz);
      return lerp(y, v, smoothstep(0, edge, Math.hypot(u, w)));
    });
  }

  lake(x: number, z: number, r: number, depth = 2.2, wob = 0.25): this {
    return this.area(x, z, r * 1.7, (v, px, pz) => {
      const a = 1 + wob * this.noise.at(px * 0.1 + x, pz * 0.1 + z);
      const d = dist2(px, pz, x, z) / (r * a);
      const bed = this.t.water - depth * (1 - d * d);
      return d < 1 ? Math.min(v, bed) : lerp(Math.min(v, this.t.water + 0.35), v, smoothstep(1, 1.6, d));
    });
  }

  private along(pts: readonly Pt[], x: number, z: number): { d: number; s: number } {
    let d = Infinity, s = 0, acc = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i]!, [bx, bz] = pts[i + 1]!;
      const q = segDist2(x, z, ax, az, bx, bz);
      const l = dist2(ax, az, bx, bz);
      if (q.d < d) { d = q.d; s = acc + l * q.t; }
      acc += l;
    }
    return { d, s };
  }

  /** Curva suave que pasa por los puntos. */
  static curve(pts: readonly Pt[], per = 6): Pt[] {
    const out: Pt[] = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)]!, b = pts[i]!, c = pts[i + 1]!, d = pts[Math.min(pts.length - 1, i + 2)]!;
      for (let k = 0; k < per; k++) {
        const t = k / per, t2 = t * t, t3 = t2 * t;
        const f = (p0: number, p1: number, p2: number, p3: number): number =>
          0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
        out.push([f(a[0], b[0], c[0], d[0]), f(a[1], b[1], c[1], d[1])]);
      }
    }
    out.push(pts[pts.length - 1]!);
    return out;
  }

  river(points: readonly Pt[], width: number, depth = 2.2): this {
    const pts = MapBuilder.curve(points);
    return this.each((h, x, z) => {
      const { d } = this.along(pts, x, z);
      const w = width * (1 + 0.22 * this.noise.at(x * 0.08, z * 0.08 + 40));
      if (d > w * 2.4) return h;
      const k = d / w;
      if (k < 1) return Math.min(h, this.t.water - depth * (1 - k * k));
      return lerp(Math.min(h, this.t.water + 0.4), h, smoothstep(1, 2.4, k));
    });
  }

  /** Valle o desfiladero: excava un fondo de `y0` a `y1` metros a lo largo de la curva. */
  valley(points: readonly Pt[], width: number, y0: number, y1: number, wall = 2.1, wob = 0.25): this {
    const pts = MapBuilder.curve(points), len = pts.reduce((a, p, i) => (i ? a + dist2(p[0], p[1], pts[i - 1]![0], pts[i - 1]![1]) : 0), 0);
    return this.each((h, x, z) => {
      const { d, s } = this.along(pts, x, z), w = width * (1 + wob * this.noise.at(x * 0.09 + 8, z * 0.09 - 21));
      return d > w * wall ? h : lerp(Math.min(h, lerp(y0, y1, s / len) + 0.25 * this.noise.at(x * 0.2, z * 0.2)), h, smoothstep(w, w * wall, d));
    });
  }

  /** Distancia de un punto a una línea quebrada. */
  static away(pts: readonly Pt[], x: number, z: number): number { let d = Infinity; for (let i = 0; i + 1 < pts.length; i++) d = Math.min(d, segDist2(x, z, pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1]).d); return d; }

  /** Camino: suaviza el terreno a lo largo y lo pinta al final. */
  road(points: readonly Pt[], width = 2.2): this {
    const pts = MapBuilder.curve(points);
    const src = Float32Array.from(this.t.height);
    const smooth = (x: number, z: number): number => {
      let s = 0, n = 0;
      for (let a = 0; a < 8; a++) {
        const px = x + Math.cos((a / 8) * TAU) * 2.5, pz = z + Math.sin((a / 8) * TAU) * 2.5;
        s += src[this.t.idx(this.t.vi(px), this.t.vi(pz))]!; n++;
      }
      return s / n;
    };
    this.each((h, x, z) => {
      const { d } = this.along(pts, x, z);
      if (d > width * 2.4 || h < this.t.water + 0.1) return h;
      return lerp(smooth(x, z), h, smoothstep(width * 0.8, width * 2.4, d));
    });
    this.after.push(() => this.paint(Surf.Camino, (x, z, h) => h > this.t.water + 0.15 && this.along(pts, x, z).d < width * (0.85 + 0.25 * this.noise.at(x * 0.4, z * 0.4))));
    for (const [x, z] of pts) this.clear.push([x, z, width + 0.9]);
    return this;
  }

  trench(points: readonly Pt[], width = 1.3, depth = 1.5): this {
    this.each((h, x, z) => {
      const { d } = this.along(points, x, z);
      if (d < width) return h - depth * (1 - smoothstep(width * 0.72, width, d));
      if (d < width * 1.9) return h + 0.28 * Math.sin(((d - width) / (width * 0.9)) * Math.PI);
      return h;
    });
    this.after.push(() => this.paint(Surf.Barro, (x, z) => this.along(points, x, z).d < width * 1.25));
    for (let i = 0; i + 1 < points.length; i++) {
      const [ax, az] = points[i]!, [bx, bz] = points[i + 1]!;
      const n = Math.ceil(dist2(ax, az, bx, bz) / 2);
      for (let k = 0; k <= n; k++) this.clear.push([lerp(ax, bx, k / n), lerp(az, bz, k / n), width * 1.6]);
    }
    return this;
  }

  /** Convierte el mapa en una isla: el terreno cae al mar hacia los bordes. */
  island(r: number, coast = 9, wob = 0.22, cx = 0, cz = 0): this {
    return this.each((h, x, z) => {
      const a = Math.atan2(z - cz, x - cx);
      const w = 1 + wob * (this.noise.at(Math.cos(a) * 1.7 + 5, Math.sin(a) * 1.7 - 3) + 0.4 * this.noise.at(Math.cos(a) * 5, Math.sin(a) * 5));
      const k = smoothstep(r * w - coast, r * w + coast * 0.5, dist2(x, z, cx, cz));
      return lerp(h, this.t.water - 4.5, k);
    });
  }

  /** Varias islas: une círculos y hunde el resto. */
  islands(list: readonly (readonly [number, number, number])[], coast = 6): this {
    return this.each((h, x, z) => {
      let k = 1;
      for (const [cx, cz, r] of list) {
        const a = Math.atan2(z - cz, x - cx);
        const w = r * (1 + 0.2 * this.noise.at(Math.cos(a) * 1.6 + cx, Math.sin(a) * 1.6 + cz));
        k = Math.min(k, smoothstep(w - coast * 0.55, w + coast * 0.45, dist2(x, z, cx, cz)));
      }
      return lerp(h, this.t.water - 4.2, k);
    });
  }

  /** Lago helado: hielo pisable que se rompe con las explosiones. */
  ice(x: number, z: number, r: number, depth = 2.4): this {
    const t = this.t;
    t.bed ??= Float32Array.from(t.height);
    this.lake(x, z, r, depth, 0.22);
    t.bed.set(t.height);
    const top = t.water + 0.1;
    this.area(x, z, r * 1.7, (h, _x, _z, k) => {
      if (h >= top - 0.02) return h;
      this.iced.add(k);
      return top;
    });
    this.clear.push([x, z, r * 1.15]);
    return this;
  }
  private readonly iced = new Set<number>();

  /** Cráter ya hecho, de batallas anteriores. */
  scar(x: number, z: number, r: number): this {
    this.after.push(() => this.t.crater(x, this.t.heightAt(x, z), z, r, r * 0.5, 0.75));
    return this;
  }

  // ── Pintura ────────────────────────────────────────────────────────────────

  private readonly after: (() => void)[] = [];

  paint(s: Surf, test: (x: number, z: number, h: number) => boolean): this {
    const { t } = this;
    for (let j = 0; j < t.n; j++) {
      for (let i = 0; i < t.n; i++) {
        const k = t.idx(i, j);
        if (test(t.vx(i), t.vx(j), t.height[k]!)) t.surf[k] = s;
      }
    }
    return this;
  }

  /** Pinta según el bioma. Se llama sola antes de colocar el primer objeto. */
  finish(): this {
    if (this.painted) return this;
    this.painted = true;
    const { t, biome } = this;
    for (let j = 0; j < t.n; j++) {
      for (let i = 0; i < t.n; i++) {
        const k = t.idx(i, j), x = t.vx(i), z = t.vx(j), h = t.height[k]!;
        const sl = t.slopeAt(x, z);
        const n = this.noise.fbm(x * 0.055 + 30, z * 0.055 - 12, 3);
        let s = n > 0.16 ? biome.patch : biome.main;
        if (h < t.water + 0.55 + n * 0.5) s = biome.shore;
        if (sl > biome.rockAt + n * 0.35) s = biome.steep;
        if (this.iced.has(k)) s = Surf.Hielo;
        t.surf[k] = s;
      }
    }
    for (const f of this.after) f();
    t.dirty.length = 0;
    return this;
  }

  // ── Objetos ────────────────────────────────────────────────────────────────

  put(id: PropId, x: number, z: number, yaw?: number, o: { scale?: number; tag?: string; y?: number; hp?: number } = {}): this {
    this.finish();
    this.props.push({
      prop: id, x, z, yaw: yaw ?? this.rng.range(0, TAU), scale: o.scale ?? 1, seed: this.rng.int(0, 9999),
      ...(o.tag ? { tag: o.tag } : {}), ...(o.y !== undefined ? { y: o.y } : {}), ...(o.hp ? { hp: o.hp } : {}),
    });
    this.clear.push([x, z, prop(id).r * (o.scale ?? 1) + 0.8]);
    return this;
  }

  /** Fila de piezas entre dos puntos: vallas, muros, sacos. */
  row(id: PropId, ax: number, az: number, bx: number, bz: number, o: { skip?: number[]; tag?: string; step?: number } = {}): this {
    const w = o.step ?? prop(id).solids[0]!.hx * 2 * 0.98;
    const l = dist2(ax, az, bx, bz);
    const n = Math.max(1, Math.round(l / w));
    // El lado largo de la pieza es su eje x: se gira 90° respecto a la marcha.
    const yaw = dirToYaw(bx - ax, bz - az) + Math.PI / 2;
    for (let k = 0; k < n; k++) {
      if (o.skip?.includes(k)) continue;
      const f = (k + 0.5) / n;
      this.put(id, lerp(ax, bx, f), lerp(az, bz, f), yaw, o.tag ? { tag: o.tag } : {});
    }
    return this;
  }

  /** Rectángulo cercado. `gaps`: huecos por lado (n, e, s, o). */
  pen(id: PropId, x: number, z: number, hx: number, hz: number, gaps: { n?: number[]; e?: number[]; s?: number[]; o?: number[] } = {}): this {
    this.row(id, x - hx, z - hz, x + hx, z - hz, gaps.n ? { skip: gaps.n } : {});
    this.row(id, x + hx, z - hz, x + hx, z + hz, gaps.e ? { skip: gaps.e } : {});
    this.row(id, x + hx, z + hz, x - hx, z + hz, gaps.s ? { skip: gaps.s } : {});
    this.row(id, x - hx, z + hz, x - hx, z - hz, gaps.o ? { skip: gaps.o } : {});
    return this;
  }

  /** Lleva un extremo tierra adentro hasta dejar atrás el talud de la orilla. Si por ahí no hay tierra, lo deja donde está. */
  private inland(x: number, z: number, ux: number, uz: number): [number, number] {
    const { t } = this;
    for (let i = 0; i <= 16; i++) {
      const px = x + ux * i * 0.5, pz = z + uz * i * 0.5, h = t.heightAt(px, pz);
      if (h > t.water + 0.9 && t.heightAt(px + ux * 0.8, pz + uz * 0.8) - h < 0.3) return [px, pz];
    }
    return [x, z];
  }

  /** Puente de orilla a orilla, con rampas si hace falta. */
  bridge(ax: number, az: number, bx: number, bz: number, id: 'puente' | 'puente_piedra' | 'muelle' = 'puente', tag?: string): this {
    this.finish();
    const u = dist2(ax, az, bx, bz) || 1;
    [ax, az] = this.inland(ax, az, (ax - bx) / u, (az - bz) / u);
    [bx, bz] = this.inland(bx, bz, (bx - ax) / u, (bz - az) / u);
    const l = dist2(ax, az, bx, bz);
    const w = 3.92;
    const n = Math.max(1, Math.ceil(l / w));
    const yaw = dirToYaw(bx - ax, bz - az) + Math.PI / 2;
    const ha = this.t.heightAt(ax, az), hb = this.t.heightAt(bx, bz);
    const thick = prop(id).solids[0]!.h;
    for (let k = 0; k < n; k++) {
      const f = (k + 0.5) / n;
      const y = Math.max(lerp(ha, hb, f), this.t.water + 0.35) - thick + 0.06;
      this.put(id, lerp(ax, bx, f), lerp(az, bz, f), yaw, { y, scale: l / n / 4 > 1 ? l / n / 4 : 1, ...(tag ? { tag } : {}) });
    }
    return this;
  }

  isClear(x: number, z: number, r: number): boolean {
    for (const [cx, cz, cr] of this.clear) if (dist2(x, z, cx, cz) < cr + r) return false;
    return true;
  }

  /** Reserva un hueco sin vegetación. */
  keep(x: number, z: number, r: number): this { this.clear.push([x, z, r]); return this; }

  private okSpot(x: number, z: number, slope: number): boolean {
    const { t } = this;
    if (!t.inside(x, z, 1.5) || t.waterDepth(x, z) > -0.35 || t.slopeAt(x, z) > slope) return false;
    const s = t.surfAt(x, z);
    return s !== Surf.Hielo && s !== Surf.Camino;
  }

  /** Arbolado dentro de un círculo. */
  forest(kind: PropId | readonly PropId[], x: number, z: number, r: number, n: number, gap = 2.3): this {
    this.finish();
    let placed = 0;
    for (let i = 0; i < n * 12 && placed < n; i++) {
      const a = this.rng.range(0, TAU), d = r * Math.sqrt(this.rng.next());
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (!this.okSpot(px, pz, 0.85) || !this.isClear(px, pz, gap * 0.5)) continue;
      const id = typeof kind === 'string' ? kind : this.rng.pick(kind);
      this.put(id, px, pz, undefined, { scale: this.rng.range(0.82, 1.22) });
      this.clear[this.clear.length - 1]![2] = gap * 0.5;
      placed++;
    }
    return this;
  }

  /** Vegetación y rocas del bioma por todo el mapa, a manchas. */
  nature(trees: number, bushes: number, rocks: number, where?: (x: number, z: number) => boolean): this {
    this.finish();
    const h = this.half - 2;
    const sow = (n: number, gap: number, slope: number, pick: () => PropId, clump: number): void => {
      let placed = 0;
      for (let i = 0; i < n * 14 && placed < n; i++) {
        const x = this.rng.range(-h, h), z = this.rng.range(-h, h);
        if (where && !where(x, z)) continue;
        if (this.noise.fbm(x * 0.045 - 60, z * 0.045 + 25, 2) * clump < this.rng.range(-0.5, 0.35) - 0.05) continue;
        if (!this.okSpot(x, z, slope) || !this.isClear(x, z, gap)) continue;
        const id = pick();
        this.put(id, x, z, undefined, { scale: this.rng.range(0.8, 1.25) });
        this.clear[this.clear.length - 1]![2] = gap;
        placed++;
      }
    };
    const { biome, rng } = this;
    if (biome.trees.length) sow(trees, 1.25, 0.8, () => rng.weighted(biome.trees, (q) => q[1])[0], 1);
    if (biome.rocks.length) sow(rocks, 1.2, 1.2, () => rng.pick(biome.rocks), 0);
    if (biome.bushes.length) sow(bushes, 0.6, 0.9, () => rng.pick(biome.bushes), 0.6);
    return this;
  }

  vehicle(kind: VehicleKind, x: number, z: number, yaw = 0, tag?: string, o: { hp?: number; inv?: Inventory } = {}): this {
    this.finish();
    this.vehicles.push({ kind, x, z, yaw, ...(tag ? { tag } : {}), ...o });
    this.clear.push([x, z, 3]);
    return this;
  }

  crate(kind: CrateKind, x: number, z: number, o: { weapon?: WeaponId; amount?: number; tag?: string; y?: number } = {}): this {
    this.finish();
    this.crates.push({ kind, x, z, ...o });
    this.clear.push([x, z, 1.2]);
    return this;
  }

  mine(x: number, z: number, jumping = false): this { this.mines.push({ x, z, jumping }); return this; }

  minefield(x: number, z: number, hx: number, hz: number, n: number, jumping = false): this {
    this.finish();
    for (let i = 0, placed = 0; i < n * 10 && placed < n; i++) {
      const px = x + this.rng.range(-hx, hx), pz = z + this.rng.range(-hz, hz);
      if (this.t.waterDepth(px, pz) > -0.1 || this.mines.some((m) => dist2(m.x, m.z, px, pz) < 2)) continue;
      if (this.spawns.some((s) => s.some((q) => dist2(q.x, q.z, px, pz) < 3.5))) continue;
      this.mines.push({ x: px, z: pz, jumping });
      placed++;
    }
    return this;
  }

  zone(id: string, x: number, z: number, r: number, label = '', show = true): this {
    this.zones.push({ id, x, z, r, label, show });
    return this;
  }

  /** Puntos de salida de un bando, mirando hacia `look`. */
  spawn(team: number, pts: readonly Pt[], look: Pt = [0, 0]): this {
    this.finish();
    this.spawns[team] = pts.map(([x, z]) => {
      this.clear.push([x, z, 1.7]);
      return { x, z, yaw: dirToYaw(look[0] - x, look[1] - z) };
    });
    return this;
  }

  /** Grupo de salidas alrededor de un punto. */
  squad(team: number, x: number, z: number, n = 5, r = 4, look: Pt = [0, 0]): this {
    const pts: Pt[] = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + 0.4;
      pts.push(k === 0 && n > 3 ? [x, z] : [x + Math.cos(a) * r, z + Math.sin(a) * r]);
    }
    return this.spawn(team, pts, look);
  }

  build(): BattleMap {
    this.finish();
    const { o } = this;
    return {
      id: o.id, name: o.name, size: this.t.size, biome: o.biome, sky: o.sky ?? 'manana', weather: o.weather ?? 'despejado',
      waterKind: o.waterKind ?? (o.edge === 'mar' ? 'mar' : 'lago'), terrain: this.t,
      props: this.props, vehicles: this.vehicles, crates: this.crates, mines: this.mines, zones: this.zones, spawns: this.spawns,
      wind: o.wind ?? 2.2,
    };
  }

  /** Altura libre para comprobaciones. */
  y(x: number, z: number): number { return this.t.heightAt(x, z); }
  clampIn(v: number, m = 3): number { return clamp(v, -this.half + m, this.half - m); }
}
