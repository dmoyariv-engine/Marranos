import { clamp, dist2 } from '../core/math';
import { prop } from '../data/props';
import { PIG_H, type Battle } from '../sim/battle';
import { CLIMB } from '../sim/physics';
import { Surf, SURF_SPEED } from '../sim/terrain';

const SPEED = 5;
/** Subida máxima andando y saltando, y caída que no duele. */
const WALK_UP = 0.72, JUMP_UP = 1.15, DROP = 3;

/** Dónde se mira si un suelo de obra se acaba. */
const EDGE = [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]] as const;

export interface Reach { cost: Float32Array; from: Int32Array; start: number }

/** Rejilla de 1 m con alturas y costes. Se reconstruye cuando cambia el mapa. */
export class Nav {
  readonly n: number;
  readonly h: Float32Array;
  /** Coste por metro; Infinity es intransitable. */
  readonly w: Float32Array;
  /** Casillas con el agua por encima de los tobillos: de paso, bien; para quedarse, no. */
  readonly wet: Uint8Array;
  /** Donde se nada, y los suelos de obra a los que se trepa desde el agua. */
  private readonly kind: Uint8Array;
  private key = '';
  private readonly heap: number[] = [];

  constructor(readonly b: Battle) {
    this.n = Math.floor(b.terrain.size);
    this.h = new Float32Array(this.n * this.n);
    this.w = new Float32Array(this.n * this.n);
    this.wet = new Uint8Array(this.n * this.n);
    this.kind = new Uint8Array(this.n * this.n);
  }

  cx(k: number): number { return (k % this.n) + 0.5 - this.b.terrain.half; }
  cz(k: number): number { return Math.floor(k / this.n) + 0.5 - this.b.terrain.half; }
  cell(x: number, z: number): number {
    const i = clamp(Math.floor(x + this.b.terrain.half), 0, this.n - 1);
    const j = clamp(Math.floor(z + this.b.terrain.half), 0, this.n - 1);
    return j * this.n + i;
  }

  refresh(team: number, self: number): void {
    const b = this.b;
    const key = `${b.terrain.version}|${b.solids.version}|${team}|${self}|${b.turn}`;
    if (key === this.key) return;
    this.key = key;
    const { terrain: t, solids } = b;
    const half = t.half;
    for (let j = 0; j < this.n; j++) {
      for (let i = 0; i < this.n; i++) {
        const k = j * this.n + i, x = i + 0.5 - half, z = j + 0.5 - half;
        const g = t.heightAt(x, z);
        const deep = t.water - g, open = solids.free(x, g, z, 0.38, PIG_H, 0.45), wet = deep > -0.7;
        let y = g, cost = 1, kind = 0;
        // En la orilla y sobre el agua manda el puente, aunque se pueda pasar por debajo.
        const top = !open || wet ? solids.supportAt(x, z, Math.max(g, t.water) + (wet ? 7 : 1.6), 0.4, 0) : -Infinity;
        if (top > Math.max(g, t.water - 0.2) + (open ? 0.4 : 0) && solids.free(x, top, z, 0.38, PIG_H, 0.3)) {
          y = top; kind = 2;
          // Por el borde de un puente se cae uno: mejor por el centro.
          for (const [ox, oz] of EDGE) if (Math.max(solids.supportAt(x + ox, z + oz, top, 0.4, 0), t.heightAt(x + ox, z + oz)) < top - 0.7) { cost = 3; break; }
        }
        else if (open && deep <= 0.9) {
          cost = 1 / SURF_SPEED[t.surfAt(x, z)]!;
          if (t.surfAt(x, z) === Surf.Hielo) cost = 1.3;
          if (deep > 0.4) cost += 0.8;
        } else if (deep > 0.9 && solids.free(x, t.water - 0.7, z, 0.38, PIG_H, 0.2)) { y = t.water - 0.7; kind = 1; cost = b.map.waterKind === 'lava' ? 60 : 9; } else cost = Infinity;
        if (i < 1 || j < 1 || i >= this.n - 1 || j >= this.n - 1) cost += 6;
        this.h[k] = y;
        this.w[k] = cost;
        this.wet[k] = y < t.water + 0.05 ? 1 : 0;
        this.kind[k] = kind;
      }
    }
    // Bordes al vacío, minas conocidas, barriles y otros marranos.
    const near = (x: number, z: number, r: number, add: number): void => {
      const i0 = Math.floor(x - r + half), i1 = Math.floor(x + r + half), j0 = Math.floor(z - r + half), j1 = Math.floor(z + r + half);
      for (let j = Math.max(0, j0); j <= Math.min(this.n - 1, j1); j++) {
        for (let i = Math.max(0, i0); i <= Math.min(this.n - 1, i1); i++) {
          if (dist2(i + 0.5 - half, j + 0.5 - half, x, z) <= r) this.w[j * this.n + i]! += add;
        }
      }
    };
    for (const m of b.mines) if (!m.dead && m.known & (1 << team)) near(m.pos.x, m.pos.z, 1.9, 40);
    for (const s of b.structures) if (!s.dead && prop(s.prop).boom) near(s.x, s.z, 1.6, 1.5);
    for (const p of b.pigs) if (!p.dead && p.id !== self && p.state !== 'vehiculo') near(p.pos.x, p.pos.z, 0.9, 5);
  }

  /** Dijkstra desde un punto con un tope de coste en segundos. */
  flood(x: number, z: number, max: number, speed = 1, again = true): Reach {
    const { n, h, w, heap, b } = this;
    const cost = new Float32Array(n * n).fill(Infinity);
    const from = new Int32Array(n * n).fill(-1);
    const start = this.cell(x, z);
    cost[start] = 0;
    heap.length = 0;
    heap.push(start);
    const per = 1 / (SPEED * speed);
    let seen = 0;
    while (heap.length) {
      const k = this.pop(cost);
      const c = cost[k]!;
      if (c > max) continue;
      seen++;
      const i = k % n, j = (k / n) | 0;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const a = i + di, e = j + dj;
          if (a < 0 || e < 0 || a >= n || e >= n) continue;
          const q = e * n + a;
          if (w[q] === Infinity) continue;
          const diag = di !== 0 && dj !== 0;
          if (diag && (w[j * n + a] === Infinity || w[e * n + i] === Infinity)) continue;
          const dh = h[q]! - h[k]!;
          const len = diag ? 1.414 : 1;
          let extra = 0;
          if (this.kind[k] === 1 && dh > 0) { if (this.kind[q] === 2) { if (diag || h[q]! > b.terrain.water + CLIMB - 0.1) continue; extra = 0.9; } }
          else if (dh > WALK_UP * len) { if (dh > JUMP_UP || diag) continue; extra = 0.5; } else if (dh < -DROP) continue;
          else if (dh < -1.2) extra = 0.3;
          else if (dh > 0.25) extra = dh * 0.15;
          // El coste se guarda en 32 bits: sin redondear antes, una casilla se mejoraría a sí misma sin fin.
          const nc = Math.fround(c + len * w[q]! * per + extra);
          if (nc < cost[q]! && nc <= max) { cost[q] = nc; from[q] = k; this.push(cost, q); }
        }
      }
    }
    if (seen < 6 && again && max > 1) {
      // Encaramado o encajado: se parte de la casilla transitable más cercana y se llega a ella a saltos.
      let bk = -1, bd = Infinity;
      const i = start % n, j = (start / n) | 0;
      for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) {
        const a = i + di, e = j + dj, q = e * n + a;
        if (a < 0 || e < 0 || a >= n || e >= n || w[q]! > 4 || cost[q]! < Infinity) continue;
        const d = Math.hypot(di, dj) + Math.max(0, h[q]! - h[start]!) * 2.5;
        if (d < bd) { bd = d; bk = q; }
      }
      if (bk >= 0) { const r = this.flood(this.cx(bk), this.cz(bk), max, speed, false); return seen < r.cost.reduce((m, c) => m + (c < Infinity ? 1 : 0), 0) ? r : { cost, from, start }; }
    }
    return { cost, from, start };
  }

  private push(cost: Float32Array, k: number): void {
    const a = this.heap;
    a.push(k);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (cost[a[p]!]! <= cost[a[i]!]!) break;
      const t = a[p]!; a[p] = a[i]!; a[i] = t; i = p;
    }
  }

  private pop(cost: Float32Array): number {
    const a = this.heap;
    const top = a[0]!;
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < a.length && cost[a[l]!]! < cost[a[m]!]!) m = l;
        if (r < a.length && cost[a[r]!]! < cost[a[m]!]!) m = r;
        if (m === i) break;
        const t = a[m]!; a[m] = a[i]!; a[i] = t; i = m;
      }
    }
    return top;
  }

  /** Camino simplificado hasta una celda. */
  path(r: Reach, to: number): { x: number; z: number; y: number }[] {
    const cells: number[] = [];
    for (let k = to; k !== -1 && cells.length < 4000; k = r.from[k]!) cells.push(k);
    cells.reverse();
    const out: { x: number; z: number; y: number }[] = [];
    let anchor = 0;
    for (let i = 1; i < cells.length; i++) {
      // Tira de cuerda: se salta puntos mientras la línea recta sea transitable.
      if (i === cells.length - 1 || !this.straight(cells[anchor]!, cells[i + 1]!)) {
        out.push({ x: this.cx(cells[i]!), z: this.cz(cells[i]!), y: this.h[cells[i]!]! });
        anchor = i;
      }
    }
    return out;
  }

  private straight(a: number, c: number): boolean {
    const ax = this.cx(a), az = this.cz(a), bx = this.cx(c), bz = this.cz(c);
    const l = dist2(ax, az, bx, bz);
    if (l > 14) return false;
    let ph = this.h[a]!;
    const base = this.w[a]!;
    const n = Math.ceil(l * 2);
    const px = (bz - az) / (l || 1) * 0.4, pz = -(bx - ax) / (l || 1) * 0.4;
    for (let i = 1; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
      const k = this.cell(x, z);
      const w = Math.max(this.w[k]!, this.w[this.cell(x + px, z + pz)]!, this.w[this.cell(x - px, z - pz)]!);
      if (w > Math.max(base, 1) + 0.9) return false;
      const h = this.h[k]!;
      if (h - ph > 0.42 || ph - h > 0.9) return false;
      ph = h;
    }
    return true;
  }
}
