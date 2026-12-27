import { aimDir, angleDiff, clamp, dirToYaw, dist2, TAU, v3, yawToDir, type Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import { CLASSES } from '../data/classes';
import { prop } from '../data/props';
import {
  BOMBA, CUESCO_BOOM, FABADA_BOOM, JAMON, REVENTON_BOOM, TNT_BOOM, weapon, type ExplosionDef, type ProjectileDef, type WeaponId, type WeaponUse,
} from '../data/weapons';
import { speedFor, trace } from '../sim/ballistics';
import { G, type Battle } from '../sim/battle';
import { exposure, falloff, structureDist } from '../sim/combat';
import { muzzleOf } from '../sim/projectiles';
import { aimOf, lockTarget, MIN_POWER, rayPigs, shotSpeed } from '../sim/shooting';
import type { Difficulty, Pig, Vehicle } from '../sim/types';
import { nearVehicle, VEHICLES } from '../sim/vehicles';
import { Nav, type Reach } from './nav';

export interface Level {
  /** Error de puntería (radianes) y de potencia (fracción). */
  aim: number; power: number;
  /** Posiciones que estudia y ruido al elegir. */
  cells: number; noise: number;
  /** Segundos de paseo y de pensar. */
  walk: number; think: number;
}

export const LEVELS: Record<Difficulty, Level> = {
  0: { aim: 0.085, power: 0.085, cells: 9, noise: 16, walk: 5, think: 1 },
  1: { aim: 0.042, power: 0.045, cells: 14, noise: 8, walk: 6.5, think: 0.8 },
  2: { aim: 0.02, power: 0.022, cells: 20, noise: 4, walk: 7.5, think: 0.6 },
  3: { aim: 0.008, power: 0.009, cells: 28, noise: 1.5, walk: 8.5, think: 0.5 },
};

export interface Plan {
  kind: 'ataque' | 'cura' | 'avanza' | 'vehiculo' | 'pasar';
  weapon: WeaponId | null;
  path: { x: number; z: number; y: number }[];
  target: number;
  yaw: number; pitch: number; power: number;
  strike: { x: number; z: number; yaw: number } | null;
  /** Punto al que se apunta cuando el blanco no es un marrano. */
  spot?: Vec3 | null;
  score: number;
}

interface Option { score: number; weapon: WeaponId; target: number; yaw: number; pitch: number; power: number; strike: Plan['strike']; spot?: Vec3 | null }

/** Edificio o vehículo que la misión manda romper. */
interface Hit { x: number; y: number; z: number; r: number; hp: number; owner: number; soft: boolean; boom: boolean; dist: (x: number, y: number, z: number) => number }
/** Sitio al que conviene llegar. */
interface Go { x: number; z: number; r: number }

const BARREL: ExplosionDef = { dmg: 45, r: 4.4, knock: 12 };

/** Valor de una explosión para el bando de `p`, con él situado en `at`. */
export function blastValue(b: Battle, p: Pig, at: Vec3 | null, x: number, y: number, z: number, def: ExplosionDef, chain = true): number {
  let v = 0;
  const gas = def.kind === 'gas';
  for (const q of b.pigs) {
    if (q.dead || q.dying || q.state === 'vehiculo') continue;
    const self = q === p;
    const px = self && at ? at.x : q.pos.x, py = (self && at ? at.y : q.pos.y) + 0.65, pz = self && at ? at.z : q.pos.z;
    if (self && !at) continue;
    const d = Math.max(0, Math.sqrt((px - x) ** 2 + (py - y) ** 2 + (pz - z) ** 2) - 0.4);
    if (d >= def.r) continue;
    const ex = gas ? 1 : exposure(b, x, y, z, px, py, pz);
    const dmg = def.dmg * falloff(d, def.r) * ex;
    let gain = Math.min(dmg, q.hp);
    if (dmg >= q.hp) gain += 22;
    if (def.status === 'veneno' && !q.poison) gain += 16;
    if (def.status === 'sueno' && !q.sleep && q.trait !== 'cabezon') gain += 20;
    if (def.status === 'locura' && q.trait !== 'cabezon') gain += 14;
    if (!gas && def.knock > 4) gain += shoveBonus(b, q, px - x, pz - z, def.knock * (1 - 0.6 * (d / def.r)) * ex);
    if (q.captive) gain *= b.allied(p, q) ? 1.5 : 0;
    v += b.allied(p, q) ? (self ? -1.7 : -1.35) * gain : gain;
  }
  for (const w of b.vehicles) {
    if (w.dead || w.driver < 0) continue;
    const d = Math.max(0, Math.hypot(w.pos.x - x, w.pos.y - y, w.pos.z - z) - 1.6);
    if (d < def.r) v += (b.allied(p, b.pigs[w.driver]!) ? -1 : 0.8) * Math.min(w.hp, def.dmg * falloff(d, def.r));
  }
  if (chain && !gas) {
    for (const s of b.structures) {
      if (s.dead || !prop(s.prop).boom || Math.abs(s.x - x) > def.r + 1 || Math.abs(s.z - z) > def.r + 1) continue;
      if (structureDist(b, s, x, y, z) < def.r * 0.8) v += 0.8 * blastValue(b, p, at, s.x, s.y + 0.5, s.z, BARREL, false);
    }
  }
  return v;
}

/** Premio por empujar hacia el agua, el vacío, una mina o un precipicio. */
function shoveBonus(b: Battle, q: Pig, dx: number, dz: number, k: number): number {
  const l = Math.hypot(dx, dz);
  if (l < 0.05 || k < 4) return 0;
  const t = b.terrain;
  const reach = (k * k) / G * 0.8;
  const ux = dx / l, uz = dz / l;
  for (let d = 1; d < reach + 1; d += 1) {
    const x = q.pos.x + ux * d, z = q.pos.z + uz * d;
    if (!t.inside(x, z, 0.3)) return 45;
    if (t.waterDepth(x, z) > 1.1) return b.map.waterKind === 'lava' ? 35 : 14;
    if (t.heightAt(x, z) < q.pos.y - 5) return 12;
    for (const m of b.mines) if (!m.dead && dist2(m.pos.x, m.pos.z, x, z) < 1) return 16;
  }
  return 0;
}

/** Línea de tiro despejada: sin terreno, muros ni compañeros por medio. */
export function clearShot(b: Battle, p: Pig, o: Vec3, tx: number, ty: number, tz: number, ignoreOwner = -9999): boolean {
  const dx = tx - o.x, dy = ty - o.y, dz = tz - o.z;
  const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const d = { x: dx / l, y: dy / l, z: dz / l };
  if (b.solids.raycast(o, d, l - 0.4, ignoreOwner)) return false;
  if (b.terrain.raycast(o, d, l - 0.4)) return false;
  const h = rayPigs(b, o, d, l - 0.5, p.id);
  return !h || !b.allied(p, h.pig);
}

const hidden = (p: Pig, q: Pig): boolean => q.hidden && dist2(p.pos.x, p.pos.z, q.pos.x, q.pos.z) > 7;

export class Brain {
  readonly nav: Nav;
  /** Afina la puntería tras fallar sobre el mismo blanco. */
  private readonly memory = new Map<number, { target: number; n: number }>();

  constructor(readonly b: Battle, private readonly rng: Rng) { this.nav = new Nav(b); }

  foes(p: Pig): Pig[] {
    return this.b.pigs.filter((q) => !q.dead && !q.dying && !q.captive && !this.b.allied(p, q) && !hidden(p, q));
  }

  /** Lo que pide la misión: qué romper y adónde ir. El atacante rompe; el defensor va a por lo que el jugador protege. */
  private goals(p: Pig): { hit: Hit[]; go: Go[] } {
    const { b } = this, mine = b.teams[p.team]!.side === 0, hit: Hit[] = [], go: Go[] = [];
    if (b.opt.mode !== 'mision') return { hit, go };
    for (const m of b.director.marks()) {
      if (m.kind !== (mine ? 'romper' : 'proteger')) {
        if (mine && (m.kind === 'recoger' || m.kind === 'rescatar')) go.push({ x: m.x, z: m.z, r: 1 });
        if (mine && m.kind === 'llegar') { if (dist2(m.x, m.z, p.pos.x, p.pos.z) > m.r - 0.7) go.push({ x: m.x, z: m.z, r: m.r }); else go.push({ x: p.pos.x, z: p.pos.z, r: 1 }); }
        continue;
      }
      if (m.what === 'estructura') {
        const s = b.structures[m.id]!, d = prop(s.prop), q = b.solids.list[s.solids[0] ?? -1];
        hit.push({ x: s.x, y: s.y + Math.min(1.5, (q?.h ?? 1) * 0.5), z: s.z, r: d.r, hp: s.hp, owner: s.id, soft: !!d.boom, boom: d.boom === 'gordo', dist: (x, y, z) => structureDist(b, s, x, y, z) });
      } else if (m.what === 'vehiculo') { const v = b.vehicles[m.id]!; hit.push({ x: m.x, y: m.y + 0.9, z: m.z, r: 1.6, hp: v.hp, owner: -2 - v.id, soft: false, boom: false, dist: (x, y, z) => Math.max(0, Math.hypot(v.pos.x - x, v.pos.y - y, v.pos.z - z) - 1.6) }); }
      go.push({ x: m.x, z: m.z, r: 6 });
    }
    const near = (q: { x: number; z: number }): number => dist2(q.x, q.z, p.pos.x, p.pos.z);
    hit.sort((x, y) => near(x) - near(y)); go.sort((x, y) => near(x) - near(y));
    return { hit: hit.slice(0, 3), go: go.slice(0, 3) };
  }

  /** ¿Está ya dentro de la zona a la que hay que llegar? */
  private arrived(p: Pig): boolean {
    const { b } = this;
    return b.opt.mode === 'mision' && b.teams[p.team]!.side === 0 && b.director.marks().some((m) => m.kind === 'llegar' && dist2(m.x, m.z, p.pos.x, p.pos.z) <= m.r - 0.7);
  }

  /** Decide el turno. Es un generador para repartir el trabajo entre fotogramas. */
  *think(p: Pig, lv: Level, freeOnly = false, moved = false): Generator<void, Plan> {
    const { b, nav, rng } = this;
    const none: Plan = { kind: 'pasar', weapon: null, path: [], target: -1, yaw: p.yaw, pitch: 0, power: 0, strike: null, score: 0 };
    const foes = this.foes(p), { hit, go } = this.goals(p), mine = b.teams[p.team]!.side === 0;
    if (!foes.length && !hit.length && !go.length) return none;
    foes.sort((x, y) => dist2(x.pos.x, x.pos.z, p.pos.x, p.pos.z) - dist2(y.pos.x, y.pos.z, p.pos.x, p.pos.z));
    const focus = foes[0]?.pos ?? hit[0] ?? go[0]!;

    if (p.vehicle >= 0) {
      const v = b.vehicles[p.vehicle]!;
      let best: Option | null = null;
      for (const w of b.weapons(p)) {
        const o = this.fromVehicle(p, v, w, foes, lv, hit);
        yield;
        if (o && (!best || o.score > best.score)) best = o;
      }
      // Con ruedas, primero acercarse: de lejos no se acierta y de cerca se asusta más.
      const to = best ? best.spot ?? b.pigs[best.target]?.pos ?? focus : focus, rolls = VEHICLES[v.kind].speed > 0;
      const roll: Plan = { ...none, kind: 'avanza', path: [{ x: to.x, z: to.z, y: p.pos.y }], target: foes[0]?.id ?? -1, score: 1 };
      if (rolls && !moved && p.ai !== 'guardia' && p.ai !== 'quieto' && b.clock > 14 && dist2(to.x, to.z, v.pos.x, v.pos.z) > 24) return roll;
      if (best && best.score > 4) return { ...none, ...best, kind: 'ataque' };
      if (rolls) return roll;
      return { ...none, kind: 'vehiculo' };
    }

    nav.refresh(p.team, p.id);
    yield;
    // Si la misión es llegar a un sitio, lo primero es correr.
    const there = this.arrived(p), rush = mine && !freeOnly && !there && b.opt.mode === 'mision' && b.director.marks().some((m) => m.kind === 'llegar');
    // Ya en su sitio y con el enemigo dormido, mejor no hacer ruido.
    if (there && foes.every((f) => f.sleep > 0)) return none;
    const nearest = foes.length ? dist2(foes[0]!.pos.x, foes[0]!.pos.z, p.pos.x, p.pos.z) : 99;
    let walk = lv.walk;
    if (p.ai === 'quieto' || there) walk = 0.35;
    else if (p.ai === 'guardia') walk = nearest < 26 ? lv.walk * 0.7 : 1.2;
    else if (p.ai === 'asalto') walk = lv.walk * 1.35;
    walk = rush ? Math.max(0.4, b.clock - 5.5) : Math.min(walk, Math.max(0.4, b.clock - 7));
    const speed = CLASSES[p.cls].speed ?? 1;
    const reach = nav.flood(p.pos.x, p.pos.z, walk, speed);
    yield;

    // Cuánto acerca cada casilla a lo que pide la misión.
    const idle = p.ai === 'quieto' || p.ai === 'guardia', pull = go.length && !idle ? (mine ? 3.2 : 1.1) : 0, back = pull ? go.map((g) => nav.flood(g.x, g.z, 60, speed)) : [];
    const lead = (k: number): number => { let v = 0; for (const f of back) if (f.cost[reach.start]! < Infinity) v = Math.max(v, f.cost[reach.start]! - Math.min(f.cost[k]!, 60)); return v * pull; };
    if (back.length) yield;
    const cells = rush ? [] : this.candidates(p, reach, foes, focus, lv);
    if (pull && !rush) for (const f of back) { let bk = -1, bc = Infinity; for (let k = 0; k < f.cost.length; k++) if (reach.cost[k]! < walk && f.cost[k]! < bc && !nav.wet[k]) { bc = f.cost[k]!; bk = k; } if (bk >= 0 && !cells.includes(bk)) cells.push(bk); }
    const arms = b.weapons(p).filter((w) => b.usable(p, w) && (weapon(w).ai ?? 0) > 0 && (!freeOnly || weapon(w).free));
    let best: { o: Option; cell: number } | null = null;
    for (const cell of cells) {
      const at = v3(cell === reach.start ? p.pos.x : nav.cx(cell), cell === reach.start ? p.pos.y : nav.h[cell]!, cell === reach.start ? p.pos.z : nav.cz(cell));
      const pb = this.place(p, at, reach.cost[cell]!, foes) + lead(cell);
      for (const w of arms) {
        let o = foes.length ? this.evaluate(p, at, w, foes, lv) : null;
        if (hit.length) { const s = this.sap(p, at, w, hit, lv, mine); if (s && (!o || s.score > o.score)) o = s; }
        if (o) {
          o.score = o.score * (weapon(w).ai ?? 1) + pb + rng.range(0, lv.noise);
          if (!best || o.score > best.o.score) best = { o, cell };
        }
        yield;
      }
    }
    // Un tanque o un cañón libre a mano vale más que un tiro regular.
    if (!freeOnly && !rush && foes.length && p.ai !== 'quieto') {
      for (const v of b.vehicles) {
        if (v.dead || v.driver >= 0 || v.hp < v.maxHp * 0.3) continue;
        const def = VEHICLES[v.kind], fixed = def.speed === 0;
        if (fixed && !foes.some((f) => { const d = dist2(f.pos.x, f.pos.z, v.pos.x, v.pos.z); return v.kind === 'artilleria' ? d > 14 : d < 40 && clearShot(b, p, v3(v.pos.x, v.pos.y + def.muzzle.y + 0.3, v.pos.z), f.pos.x, f.pos.y + 0.8, f.pos.z, -2 - v.id); })) continue;
        const to = this.beside(reach, v); if (to < 0 || reach.cost[to]! > walk) continue;
        const score = (fixed ? (v.kind === 'nido' ? 27 : 36) : 42) * (0.5 + (0.5 * v.hp) / v.maxHp) - reach.cost[to]! * 0.7 + lead(to) + rng.range(0, lv.noise + 6);
        if (!best || score > best.o.score) return { ...none, kind: 'vehiculo', path: nav.path(reach, to), score };
      }
    }
    if (best && best.o.score > 5) {
      return { kind: weapon(best.o.weapon).cat === 'apoyo' ? 'cura' : 'ataque', path: nav.path(reach, best.cell), ...best.o };
    }
    if (freeOnly) return none;

    // Nada a tiro: subirse a un vehículo cercano o acercarse.
    for (const v of b.vehicles) {
      if (v.dead || v.driver >= 0 || p.ai === 'quieto' || rush) continue;
      const to = this.beside(reach, v);
      if (to >= 0 && reach.cost[to]! < walk) return { ...none, kind: 'vehiculo', path: nav.path(reach, to), score: 3 };
    }
    if (p.ai === 'quieto' || (p.ai === 'guardia' && nearest > 26)) return none;
    const far = nav.flood(p.pos.x, p.pos.z, 90, speed);
    yield;
    let goal = -1, gc = Infinity;
    if (!rush) for (const f of foes) {
      const c = nav.cell(f.pos.x, f.pos.z);
      for (const k of [c, c + 1, c - 1, c + nav.n, c - nav.n]) if (far.cost[k]! < gc) { gc = far.cost[k]!; goal = k; }
    }
    // Una caja de camino también vale.
    if (!rush) for (const q of b.crates) {
      if (q.dead || q.kind === 'objetivo' || q.kind === 'trampa') continue;
      const c = nav.cell(q.pos.x, q.pos.z);
      const cost = (far.cost[c] ?? Infinity) * 1.25 + (p.hp < p.maxHp * 0.5 && q.kind === 'comida' ? -6 : 0);
      if (far.cost[c]! < Infinity && cost < gc) { gc = cost; goal = c; }
    }
    for (const q of go) {
      const c = nav.cell(q.x, q.z), R = Math.ceil(q.r), near = Math.max(1, q.r - 1.1);
      for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) { const k = c + dj * nav.n + di; if (k >= 0 && k < far.cost.length && Math.hypot(di, dj) <= near && far.cost[k]! * (mine ? 0.4 : 0.8) < gc) { gc = far.cost[k]! * (mine ? 0.4 : 0.8); goal = k; } }
    }
    if (goal < 0) return none;
    let k = goal;
    while (k !== -1 && (far.cost[k]! > walk || nav.wet[k])) k = far.from[k]!;
    if (k < 0 || k === far.start) return none;
    return { ...none, kind: 'avanza', path: nav.path(far, k), score: 2 };
  }

  /** Camino a lo seco más cercano, para el que ha acabado a remojo. */
  shore(p: Pig): { x: number; z: number; y: number }[] {
    const { nav } = this;
    nav.refresh(p.team, p.id);
    const r = nav.flood(p.pos.x, p.pos.z, 40);
    let to = -1, tc = Infinity;
    for (let k = 0; k < r.cost.length; k++) if (r.cost[k]! < tc && !nav.wet[k] && nav.w[k]! < 5) { tc = r.cost[k]!; to = k; }
    return to < 0 ? [] : nav.path(r, to);
  }

  /** Casilla desde la que se sube a un vehículo, o -1. */
  private beside(r: Reach, v: Vehicle): number {
    const { nav } = this, c = nav.cell(v.pos.x, v.pos.z);
    let to = -1, tc = Infinity;
    for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) {
      const k = c + dj * nav.n + di;
      if (k >= 0 && k < r.cost.length && r.cost[k]! < tc && dist2(nav.cx(k), nav.cz(k), v.pos.x, v.pos.z) < 3) { tc = r.cost[k]!; to = k; }
    }
    return to;
  }

  private candidates(p: Pig, r: Reach, foes: Pig[], f: { x: number; z: number }, lv: Level): number[] {
    const { nav, b, rng } = this;
    const out = [r.start];
    const ok: number[] = [];
    for (let k = 0; k < r.cost.length; k++) if (r.cost[k]! < Infinity && k !== r.start && nav.w[k]! < 5 && !nav.wet[k]) ok.push(k);
    if (!ok.length) return out;
    // Casillas pegadas a cada enemigo: para el cuerpo a cuerpo y las cargas.
    for (const f of foes.slice(0, 3)) {
      let bk = -1, bd = Infinity;
      for (const k of ok) {
        const d = dist2(nav.cx(k), nav.cz(k), f.pos.x, f.pos.z);
        if (d < 1.75 && d > 0.75 && Math.abs(nav.h[k]! - f.pos.y) < 1 && r.cost[k]! + Math.abs(d - 1.2) < bd) { bd = r.cost[k]! + Math.abs(d - 1.2); bk = k; }
      }
      if (bk >= 0) out.push(bk);
    }
    for (const c of b.crates) {
      if (c.dead || c.kind === 'objetivo') continue;
      const k = nav.cell(c.pos.x, c.pos.z);
      if (r.cost[k]! < Infinity && !nav.wet[k] && out.length < lv.cells) out.push(k);
    }
    // El resto, por sorteo con preferencia por las que ven algo o están a media distancia.
    let guard = 0;
    while (out.length < lv.cells && guard++ < lv.cells * 6) {
      let a = rng.pick(ok);
      const c = rng.pick(ok);
      const da = Math.abs(dist2(nav.cx(a), nav.cz(a), f.x, f.z) - 16), dc = Math.abs(dist2(nav.cx(c), nav.cz(c), f.x, f.z) - 16);
      if (dc + r.cost[c]! * 0.8 < da + r.cost[a]! * 0.8) a = c;
      if (!out.includes(a)) out.push(a);
    }
    void p;
    return out;
  }

  /** Lo buena o mala que es una casilla para acabar el turno. */
  private place(p: Pig, at: Vec3, cost: number, foes: Pig[]): number {
    const { b } = this;
    let v = -cost * 0.7;
    const eye = { x: at.x, y: at.y + 0.9, z: at.z };
    let seen = 0;
    for (const f of foes.slice(0, 5)) {
      if (dist2(f.pos.x, f.pos.z, at.x, at.z) < 38 && clearShot(b, p, eye, f.pos.x, f.pos.y + 0.8, f.pos.z)) seen++;
    }
    v -= seen * (p.hp < 40 ? 2.6 : 1.4);
    for (const c of b.crates) {
      if (c.dead || dist2(c.pos.x, c.pos.z, at.x, at.z) > 1.3) continue;
      if (c.kind === 'arma') v += 12;
      if (c.kind === 'comida') v += Math.min(c.amount, p.maxHp - p.hp) * 0.6;
    }
    if (p.hp < p.maxHp * 0.5) for (const s of b.structures) if (!s.dead && prop(s.prop).heals && dist2(s.x, s.z, at.x, at.z) < prop(s.prop).r + 2) v += 12;
    for (const s of b.structures) if (!s.dead && prop(s.prop).boom && dist2(s.x, s.z, at.x, at.z) < 3.5) v -= 5;
    if (!b.terrain.inside(at.x, at.z, 3)) v -= 7;
    return v;
  }

  private evaluate(p: Pig, at: Vec3, id: WeaponId, foes: Pig[], lv: Level): Option | null {
    const { b } = this;
    const w = weapon(id);
    const u: WeaponUse = w.use;
    const mk = (score: number, target: Pig, yaw = 0, pitch = 0, power = 1): Option => ({ score, weapon: id, target: target.id, yaw, pitch, power, strike: null });
    let best: Option | null = null;
    const take = (o: Option | null): void => { if (o && (!best || o.score > best.score)) best = o; };
    const eye = v3(at.x, at.y + 1, at.z);

    switch (u.kind) {
      case 'melee':
        for (const f of foes) {
          const dx = f.pos.x - at.x, dz = f.pos.z - at.z, d = Math.hypot(dx, dz);
          if (d > u.range + 0.25 || Math.abs(f.pos.y - at.y) > 1.2) continue;
          take(mk(Math.min(u.dmg, f.hp) + (u.dmg >= f.hp ? 22 : 0) + shoveBonus(b, f, dx, dz, u.knock) + 3, f, dirToYaw(dx, dz)));
        }
        break;

      case 'gun': {
        const list = u.heal ? b.pigs.filter((q) => q !== p && !q.dead && !q.dying && b.allied(p, q) && q.hp < q.maxHp - 20) : foes;
        for (const f of list) {
          const d = dist2(f.pos.x, f.pos.z, at.x, at.z);
          if (d > u.range * 0.95) continue;
          const ty = f.pos.y + (lv.aim < 0.03 && u.scope ? 1.2 : 0.72);
          const target = f.vehicle >= 0 ? f.pos.y + 0.9 : ty;
          if (!clearShot(b, p, eye, f.pos.x, target, f.pos.z, f.vehicle >= 0 ? -2 - f.vehicle : -9999)) continue;
          const sigma = Math.hypot(u.spread, lv.aim * 0.42);
          const hit = clamp(0.42 / Math.max(0.35, d * sigma), 0, 1) ** 1.2;
          let dmg = u.pellets ? Math.min(u.max ?? 99, u.dmg + (u.extra ?? 0) * (u.pellets * clamp(0.42 / Math.max(0.3, d * u.spread), 0, 1) - 1)) : u.dmg * (u.rounds ?? 1);
          if (f.vehicle >= 0) dmg *= u.armor ?? 0.2;
          if (u.heal) { take(mk(Math.min(u.heal, f.maxHp - f.hp) * 0.8 * hit, f, dirToYaw(f.pos.x - at.x, f.pos.z - at.z), Math.atan2(target - eye.y, d))); continue; }
          let v = Math.min(dmg, f.hp) * hit + (dmg >= f.hp ? 22 * hit : 0);
          if (u.status === 'sueno') v += f.trait === 'cabezon' ? 0 : 18 * hit;
          v += shoveBonus(b, f, f.pos.x - at.x, f.pos.z - at.z, (u.knock ?? 0) * (u.pellets ? 3.4 : 1)) * hit * 0.6;
          take(mk(v, f, dirToYaw(f.pos.x - at.x, f.pos.z - at.z), Math.atan2(target - eye.y, d)));
        }
        break;
      }

      case 'flame':
        for (const f of foes) {
          const d = dist2(f.pos.x, f.pos.z, at.x, at.z);
          if (d > u.range * 0.8 || !clearShot(b, p, eye, f.pos.x, f.pos.y + 0.7, f.pos.z)) continue;
          take(mk(Math.min(u.max + 8, f.hp) * 0.9 + (u.max >= f.hp ? 22 : 0), f, dirToYaw(f.pos.x - at.x, f.pos.z - at.z), Math.atan2(f.pos.y + 0.7 - eye.y, d)));
        }
        break;

      case 'throw':
        if (u.proj.heal) {
          const hp = u.proj.heal;
          for (const q of b.pigs) {
            if (q.dead || q.dying || !b.allied(p, q) || q.hp > q.maxHp * 0.7) continue;
            const d = dist2(q.pos.x, q.pos.z, at.x, at.z);
            if (d < 1.5 || d > 16) continue;
            let v = 0;
            for (const r of b.pigs) if (!r.dead && dist2(r.pos.x, r.pos.z, q.pos.x, q.pos.z) < hp.r) v += (b.allied(p, r) ? 0.8 : -0.9) * Math.min(hp.hp, r.maxHp - r.hp);
            const s = this.lob(p, at, id, u.proj, u, q.pos, 0.95);
            if (s && v > 5) take({ ...mk(v, q, s.yaw, s.pitch, s.power) });
          }
          break;
        }
        for (const f of foes.slice(0, 3)) {
          const d = dist2(f.pos.x, f.pos.z, at.x, at.z);
          if (d < 3.4 || d > 24) continue;
          for (const pt of [0.7, 1.05]) {
            const s = this.lob(p, at, id, u.proj, u, f.pos, pt);
            if (s && u.proj.boom) take(mk(blastValue(b, p, at, s.x, s.y, s.z, wide(u.proj)) * 0.85, f, s.yaw, s.pitch, s.power));
          }
        }
        break;

      case 'launch': {
        if (u.proj.seek) {
          for (const f of foes) {
            const d = dist2(f.pos.x, f.pos.z, at.x, at.z);
            if (d > 60 || d < 6 || (CLASSES[f.cls].stealth && d > 13)) continue;
            take(mk(blastValue(b, p, at, f.pos.x, f.pos.y + 0.5, f.pos.z, u.proj.boom!) * 0.8, f, dirToYaw(f.pos.x - at.x, f.pos.z - at.z), 0.35));
          }
          break;
        }
        for (const f of foes.slice(0, 4)) {
          const d = dist2(f.pos.x, f.pos.z, at.x, at.z);
          if (d < 4.2) continue;
          const lo = u.minPitch ?? -0.6, hi = u.maxPitch ?? 1.4;
          for (const pt of u.fixed ? [0] : lo > 0.5 ? [0.95, 1.2] : [0.32, 0.8]) {
            if (pt < lo || pt > hi) continue;
            const s = u.fixed ? this.flat(p, at, u.proj, f.pos, f.id) : this.lob(p, at, id, u.proj, u, f.pos, pt);
            if (s && u.proj.boom) take(mk(blastValue(b, p, at, s.x, s.y, s.z, wide(u.proj)), f, s.yaw, s.pitch, s.power));
          }
        }
        break;
      }

      case 'place': {
        if (u.item !== 'tnt' && u.item !== 'fabada') break;
        const def = u.item === 'tnt' ? TNT_BOOM : FABADA_BOOM;
        for (const f of foes) {
          const dx = f.pos.x - at.x, dz = f.pos.z - at.z, d = Math.hypot(dx, dz);
          if (d > 2.1 || Math.abs(f.pos.y - at.y) > 1.5) continue;
          take(mk(blastValue(b, p, null, at.x + (dx / d) * 0.8, at.y + 0.2, at.z + (dz / d) * 0.8, def) * 0.95, f, dirToYaw(dx, dz)));
        }
        break;
      }

      case 'strike': {
        // Nada de aviones hasta la tercera ronda: al empezar, los pelotones están apiñados y sería una carnicería.
        if (b.round < 3 && b.teams[p.team]!.difficulty < 3) break;
        const f0 = foes[0]!;
        for (const f of foes) {
          const { x, y, z } = f.pos;
          if (u.strike === 'jamon') take({ ...mk(blastValue(b, p, at, x, y + 0.2, z, JAMON.boom!) * 0.9, f), strike: { x, z, yaw: 0 } });
          else {
            for (let k = 0; k < 4; k++) {
              const yaw = (k / 4) * Math.PI, dx = -Math.sin(yaw), dz = -Math.cos(yaw);
              let v = 0;
              if (u.strike === 'estampida') {
                for (const q of b.pigs) {
                  if (q.dead || q.state === 'vehiculo') continue;
                  const rx = q.pos.x - x, rz = q.pos.z - z;
                  if (Math.abs(rx * dx + rz * dz) < 14 && Math.abs(rx * dz - rz * dx) < 3) v += b.allied(p, q) ? -24 : 18;
                }
              } else {
                const n = u.strike === 'bombas' ? 5 : 4, gap = u.strike === 'bombas' ? 3.4 : 4.2;
                const def = u.strike === 'bombas' ? BOMBA.boom! : { dmg: 34, r: 4.4, knock: 5 };
                for (let i = 0; i < n; i++) {
                  const o = (i - (n - 1) / 2) * gap;
                  v += blastValue(b, p, at, x + dx * o, b.terrain.heightAt(x + dx * o, z + dz * o) + 0.2, z + dz * o, def, false) * 0.75;
                }
              }
              take({ ...mk(v, f), strike: { x, z, yaw } });
            }
          }
        }
        void f0;
        break;
      }

      case 'self':
        if (u.effect === 'cuesco') take(mk(blastValue(b, p, null, at.x, at.y + 0.4, at.z, CUESCO_BOOM), foes[0]!));
        else if (u.effect === 'reventon' && p.hp < 30) take(mk(blastValue(b, p, null, at.x, at.y + 0.6, at.z, REVENTON_BOOM) - 30, foes[0]!));
        else if (u.effect === 'bocata' && p.maxHp - p.hp > 45) take(mk(30, foes[0]!));
        else if (u.effect === 'camuflaje' && !p.hidden) take(mk(6, foes[0]!));
        break;

      case 'touch':
        for (const q of u.effect === 'curar' ? b.pigs : foes) {
          if (q === p || q.dead || q.dying) continue;
          const d = dist2(q.pos.x, q.pos.z, at.x, at.z);
          if (d > u.range || Math.abs(q.pos.y - at.y) > 1.2) continue;
          if (u.effect === 'curar') { if (b.allied(p, q) && q.maxHp - q.hp > 8) take(mk(Math.min(25, q.maxHp - q.hp) + (q.poison ? 10 : 0), q, dirToYaw(q.pos.x - at.x, q.pos.z - at.z))); } else take(mk(9, q, dirToYaw(q.pos.x - at.x, q.pos.z - at.z)));
        }
        break;

      default:
    }
    return best;
  }

  /** Tiro contra un edificio o un vehículo de la misión. */
  private sap(p: Pig, at: Vec3, id: WeaponId, hits: Hit[], lv: Level, mine: boolean): Option | null {
    const { b } = this, u: WeaponUse = weapon(id).use, own = (mine ? 1 : 0.62) * (p.trait === 'manitas' ? 1.3 : 1), eye = v3(at.x, at.y + 1, at.z);
    let best: Option | null = null;
    const take = (h: Hit, dmg: number, extra: number, o: { yaw?: number; pitch?: number; power?: number; strike?: Plan['strike'] }): void => {
      if (dmg < 1) return;
      const near = h.boom && dist2(h.x, h.z, at.x, at.z) < 8 ? 40 : 0, score = own * (Math.min(dmg, h.hp) * 0.75 + (dmg >= h.hp ? 30 : 0)) + extra - near;
      if (!best || score > best.score) best = { score, weapon: id, target: -1, yaw: o.yaw ?? 0, pitch: o.pitch ?? 0, power: o.power ?? 1, strike: o.strike ?? null, spot: { x: h.x, y: h.y, z: h.z } };
    };
    for (const h of hits) {
      const dx = h.x - at.x, dz = h.z - at.z, d = Math.hypot(dx, dz), yaw = dirToYaw(dx, dz);
      if (u.kind === 'gun' && !u.heal) {
        if (d > u.range * 0.95 || d < 0.5 || !clearShot(b, p, eye, h.x, h.y, h.z, h.owner)) continue;
        const hit = clamp(1.1 / Math.max(0.6, d * Math.hypot(u.spread, lv.aim * 0.42)), 0, 1);
        take(h, u.dmg * (u.rounds ?? 1) * (u.pellets ?? 1) * (h.soft ? 1 : u.armor ?? 0.2) * hit, 0, { yaw, pitch: Math.atan2(h.y - eye.y, d) });
      } else if ((u.kind === 'throw' || u.kind === 'launch') && !u.proj.heal && !u.proj.seek && u.proj.boom) {
        if (d < 4 + h.r || (u.kind === 'throw' && d > 24)) continue;
        const def = wide(u.proj), lo = u.kind === 'launch' ? u.minPitch ?? -0.6 : -0.6, hi = u.kind === 'launch' ? u.maxPitch ?? 1.4 : 1.4;
        for (const pt of u.kind === 'launch' && u.fixed ? [0] : lo > 0.5 ? [0.95, 1.2] : [0.35, 0.9]) {
          if (pt < lo || pt > hi) continue;
          const s = u.kind === 'launch' && u.fixed ? this.flat(p, at, u.proj, h) : this.lob(p, at, id, u.proj, u, h, pt);
          if (s) take(h, def.dmg * falloff(h.dist(s.x, s.y, s.z), def.r) * (def.vsBuild ?? 1), blastValue(b, p, at, s.x, s.y, s.z, def, false), s);
        }
      } else if (u.kind === 'place' && u.item === 'tnt') {
        if (h.dist(at.x, at.y + 0.3, at.z) < 1.9) take(h, TNT_BOOM.dmg * (TNT_BOOM.vsBuild ?? 1) * 0.8, blastValue(b, p, null, at.x + (dx / d) * 0.8, at.y + 0.2, at.z + (dz / d) * 0.8, TNT_BOOM), { yaw });
      } else if (u.kind === 'strike' && (u.strike === 'jamon' || u.strike === 'bombas')) {
        const boom = u.strike === 'jamon' ? JAMON.boom! : BOMBA.boom!;
        take(h, boom.dmg * (boom.vsBuild ?? 1) * (u.strike === 'jamon' ? 1 : 1.6), blastValue(b, p, at, h.x, h.y, h.z, boom, false), { strike: { x: h.x, z: h.z, yaw } });
      }
    }
    return best;
  }

  /** Tiro parabólico hasta un punto: fórmula en vacío y corrección con trayectorias reales. */
  lob(p: Pig, at: Vec3, id: WeaponId, def: ProjectileDef, u: WeaponUse, to: Vec3, pitch: number, from?: (yaw: number, pitch: number) => Vec3): { yaw: number; pitch: number; power: number; x: number; y: number; z: number; err: number } | null {
    const { b } = this;
    const top = shotSpeed(p, def, u, 1);
    const g = G * (def.grav ?? 1);
    const bouncy = def.bounce !== undefined && !def.touchy;
    let ax = to.x, az = to.z;
    const ty = to.y + (def.burstAt !== undefined ? def.burstAt : 0.3);
    let best: { yaw: number; pitch: number; power: number; x: number; y: number; z: number; err: number } | null = null;
    const keep = { x: p.pos.x, y: p.pos.y, z: p.pos.z };
    p.pos.x = at.x; p.pos.y = at.y; p.pos.z = at.z;
    if (bouncy) { const d = Math.hypot(ax - at.x, az - at.z) || 1; ax -= ((ax - at.x) / d) * d * 0.12; az -= ((az - at.z) / d) * d * 0.12; }
    for (let i = 0; i < 4; i++) {
      const yaw = dirToYaw(ax - at.x, az - at.z);
      const o = from ? from(yaw, pitch) : muzzleOf(b, p, yaw, pitch);
      const d = Math.hypot(ax - o.x, az - o.z);
      const v = speedFor(d, ty - o.y, pitch, g);
      if (!(v <= top * 1.02)) break;
      const s = Math.max(MIN_POWER * top, Math.min(v, top));
      const dir = aimDir(yaw, pitch);
      const tr = trace(b, def, o, { x: dir.x * s, y: dir.y * s, z: dir.z * s }, p.id, 7);
      const err = Math.hypot(tr.end.x - to.x, tr.end.z - to.z);
      if (!best || err < best.err) best = { yaw, pitch, power: s / top, x: tr.end.x, y: tr.end.y, z: tr.end.z, err };
      if (err < 0.55) break;
      ax += (to.x - tr.end.x) * 0.9; az += (to.z - tr.end.z) * 0.9;
    }
    p.pos.x = keep.x; p.pos.y = keep.y; p.pos.z = keep.z;
    void id;
    return best;
  }

  /** Tiro tenso de los cohetes de velocidad fija. */
  private flat(p: Pig, at: Vec3, def: ProjectileDef, f: Vec3, id = -1): { yaw: number; pitch: number; power: number; x: number; y: number; z: number } | null {
    const { b } = this;
    const keep = { x: p.pos.x, y: p.pos.y, z: p.pos.z };
    p.pos.x = at.x; p.pos.y = at.y; p.pos.z = at.z;
    const yaw = dirToYaw(f.x - at.x, f.z - at.z);
    const d = dist2(f.x, f.z, at.x, at.z);
    let pitch = Math.atan2(f.y + 0.6 - at.y - 1, d);
    let end: Vec3 | null = null;
    for (let i = 0; i < 3; i++) {
      const o = muzzleOf(b, p, yaw, pitch);
      const dir = aimDir(yaw, pitch);
      const tr = trace(b, def, o, { x: dir.x * def.speed, y: dir.y * def.speed, z: dir.z * def.speed }, p.id, 4);
      end = tr.end;
      const dd = dist2(end.x, end.z, at.x, at.z);
      if (tr.pig === id || Math.abs(dd - d) < 1) break;
      if (dd < d) pitch += 0.03;
      else pitch -= Math.atan2(end.y - f.y - 0.5, d) * 0.7;
    }
    p.pos.x = keep.x; p.pos.y = keep.y; p.pos.z = keep.z;
    return end ? { yaw, pitch, power: 1, x: end.x, y: end.y, z: end.z } : null;
  }

  private fromVehicle(p: Pig, v: Vehicle, id: WeaponId, foes: Pig[], lv: Level, hits: Hit[] = []): Option | null {
    const { b } = this;
    const u: WeaponUse = weapon(id).use;
    if (!b.usable(p, id)) return null;
    const d = VEHICLES[v.kind], mouth = (yaw: number, pt: number): Vec3 => { const k = d.muzzle.fwd * Math.cos(pt); return { x: v.pos.x - Math.sin(yaw) * k, y: v.pos.y + d.muzzle.y + d.muzzle.fwd * Math.sin(pt), z: v.pos.z - Math.cos(yaw) * k }; };
    let best: Option | null = null;
    for (const h of hits) {
      const yaw = dirToYaw(h.x - v.pos.x, h.z - v.pos.z), o = mouth(yaw, 0), far = dist2(h.x, h.z, v.pos.x, v.pos.z);
      if (u.kind === 'launch' && u.proj.boom) for (const pt of [0.12, 0.4, 0.72]) {
        if (pt < d.gun[0] || pt > d.gun[1]) continue;
        const s = this.lob(p, v.pos, id, u.proj, u, h, pt, mouth); if (!s) continue;
        const def = u.proj.boom, dmg = def.dmg * falloff(h.dist(s.x, s.y, s.z), def.r) * (def.vsBuild ?? 1), score = Math.min(dmg, h.hp) * 0.6 + (dmg >= h.hp ? 25 : 0) + blastValue(b, p, null, s.x, s.y, s.z, def, false);
        if (score > 5 && (!best || score > best.score)) best = { score, weapon: id, target: -1, yaw: s.yaw, pitch: pt, power: s.power, strike: null, spot: { x: h.x, y: h.y, z: h.z } };
      } else if (u.kind === 'gun' && far < u.range * 0.9) {
        const pitch = Math.atan2(h.y - o.y, far), dmg = u.dmg * (u.rounds ?? 1) * (h.soft ? 1 : u.armor ?? 0.2);
        if (pitch > d.gun[0] && pitch < d.gun[1] && clearShot(b, p, o, h.x, h.y, h.z, h.owner) && dmg * 0.6 > (best?.score ?? 5)) best = { score: dmg * 0.6, weapon: id, target: -1, yaw, pitch, power: 1, strike: null, spot: { x: h.x, y: h.y, z: h.z } };
      }
    }
    for (const f of foes.slice(0, 5)) {
      let yaw = dirToYaw(f.pos.x - v.pos.x, f.pos.z - v.pos.z);
      const o = mouth(yaw, 0);
      const dist = dist2(f.pos.x, f.pos.z, v.pos.x, v.pos.z);
      let score = 0, pitch = 0, power = 1;
      if (u.kind === 'launch' && u.proj.boom) {
        for (const pt of [0.12, 0.4, 0.72]) {
          if (pt < d.gun[0] || pt > d.gun[1]) continue;
          const s = this.lob(p, v.pos, id, u.proj, u, f.pos, pt, mouth);
          if (!s) continue;
          // Lo que se desvía el tiro a esa distancia frente a lo que cubre la explosión.
          const sure = clamp((u.proj.boom.r + 1) / (dist * (lv.aim * 0.8 + lv.power)), 0.25, 1);
          const val = blastValue(b, p, null, s.x, s.y, s.z, wide(u.proj)) * (weapon(id).ai ?? 1) * sure;
          if (val > score) { score = val; pitch = pt; power = s.power; yaw = s.yaw; }
        }
      } else if (u.kind === 'gun') {
        pitch = Math.atan2(f.pos.y + 0.7 - o.y, dist);
        if (dist < u.range * 0.9 && pitch > d.gun[0] && pitch < d.gun[1] && clearShot(b, p, o, f.pos.x, f.pos.y + 0.7, f.pos.z, -2 - v.id)) {
          score = Math.min(f.hp, u.dmg * (u.rounds ?? 1) * clamp(0.45 / (dist * u.spread), 0.1, 1));
        }
      } else if (u.kind === 'flame') {
        pitch = Math.atan2(f.pos.y + 0.7 - o.y, dist);
        if (dist < u.range * 0.8 && clearShot(b, p, o, f.pos.x, f.pos.y + 0.7, f.pos.z, -2 - v.id)) score = 40;
      }
      if (score > 0 && (!best || score > best.score)) best = { score, weapon: id, target: f.id, yaw, pitch, power, strike: null };
    }
    return best;
  }

  /** Recalcula la puntería desde donde está de verdad y le añade el error humano. */
  refine(p: Pig, plan: Plan, lv: Level): void {
    const { b, rng } = this;
    const id = plan.weapon!;
    const u: WeaponUse = weapon(id).use;
    const f = b.pigs[plan.target], h = plan.spot;
    if (h && p.vehicle < 0) {
      if ((u.kind === 'throw' || (u.kind === 'launch' && !u.fixed)) && !u.proj.seek) { const s = this.lob(p, p.pos, id, u.proj, u, h, plan.pitch); if (s) { plan.yaw = s.yaw; plan.power = s.power; } }
      else if (u.kind === 'launch' && !u.proj.seek) { const s = this.flat(p, p.pos, u.proj, h); if (s) { plan.yaw = s.yaw; plan.pitch = s.pitch; } }
      else if (u.kind !== 'strike' && u.kind !== 'self') { plan.yaw = dirToYaw(h.x - p.pos.x, h.z - p.pos.z); const a = aimOf(b, p, id, plan.yaw, plan.pitch); plan.pitch = Math.atan2(h.y - a.o.y, Math.max(0.5, dist2(h.x, h.z, a.o.x, a.o.z))); }
    } else if (f && p.vehicle < 0) {
      if ((u.kind === 'throw' || (u.kind === 'launch' && !u.fixed)) && !u.proj.seek) {
        const s = this.lob(p, p.pos, id, u.proj, u, f.pos, plan.pitch);
        if (s) { plan.yaw = s.yaw; plan.power = s.power; }
      } else if (u.kind === 'launch' && !u.proj.seek) {
        const s = this.flat(p, p.pos, u.proj, f.pos, f.id);
        if (s) { plan.yaw = s.yaw; plan.pitch = s.pitch; }
      } else if (u.kind === 'launch') {
        plan.yaw = dirToYaw(f.pos.x - p.pos.x, f.pos.z - p.pos.z);
        if (lockTarget(b, p, plan.yaw, plan.pitch)?.id !== f.id) plan.pitch = 0.25;
      } else if (u.kind !== 'strike' && u.kind !== 'self') {
        plan.yaw = dirToYaw(f.pos.x - p.pos.x, f.pos.z - p.pos.z);
        const a = aimOf(b, p, id, plan.yaw, plan.pitch);
        const ty = f.pos.y + (u.kind === 'gun' && u.scope && lv.aim < 0.03 ? 1.2 : 0.72);
        plan.pitch = Math.atan2(ty - a.o.y, Math.max(0.5, dist2(f.pos.x, f.pos.z, a.o.x, a.o.z)));
      }
    }
    const m = this.memory.get(p.id);
    const again = m && m.target === plan.target ? m.n : 0;
    this.memory.set(p.id, { target: plan.target, n: again + 1 });
    const k = 0.62 ** Math.min(4, again);
    const gun = u.kind === 'gun' || u.kind === 'flame';
    plan.yaw += rng.gauss() * lv.aim * k * (gun ? 0.42 : 0.8);
    plan.pitch += gun ? rng.gauss() * lv.aim * k * 0.3 : 0;
    plan.power = clamp(plan.power * (1 + rng.gauss() * lv.power * k), MIN_POWER, 1);
    if (plan.strike) { plan.strike.x += rng.gauss() * lv.aim * 22; plan.strike.z += rng.gauss() * lv.aim * 22; }
  }

  /** Mejor sitio para esconderse en los segundos que quedan. */
  shelter(p: Pig, seconds: number): { x: number; z: number; y: number }[] {
    if (this.arrived(p)) return [];
    const { b, nav, rng } = this;
    nav.refresh(p.team, p.id);
    const r = nav.flood(p.pos.x, p.pos.z, seconds, CLASSES[p.cls].speed ?? 1);
    const foes = this.foes(p).slice(0, 5);
    const bombs = b.projectiles.filter((q) => !q.dead && q.def.boom);
    let best = r.start, bs = -Infinity;
    for (let i = 0; i < 46; i++) {
      const k = i === 0 ? r.start : this.randomCell(r, p, seconds, rng);
      if (k < 0 || r.cost[k] === Infinity || nav.w[k]! > 4 || (i > 0 && nav.wet[k])) continue;
      const x = nav.cx(k), z = nav.cz(k), y = nav.h[k]!;
      let s = -r.cost[k]! * 0.4;
      const eye = v3(x, y + 0.9, z);
      for (const f of foes) if (dist2(f.pos.x, f.pos.z, x, z) < 40 && clearShot(b, p, eye, f.pos.x, f.pos.y + 0.8, f.pos.z)) s -= 5;
      for (const q of bombs) { const d = dist2(q.pos.x, q.pos.z, x, z); const R = q.def.boom!.r + 1.2; if (d < R) s -= 60 * (1 - d / R) + 12; }
      for (const q of b.structures) if (!q.dead && prop(q.prop).boom && dist2(q.x, q.z, x, z) < 4) s -= 6;
      if (s > bs) { bs = s; best = k; }
    }
    return nav.path(r, best);
  }

  private randomCell(r: Reach, p: Pig, seconds: number, rng: Rng): number {
    const a = rng.range(0, TAU), d = rng.range(1, seconds * 5);
    const k = this.nav.cell(p.pos.x + Math.cos(a) * d, p.pos.z + Math.sin(a) * d);
    return r.cost[k]! < Infinity ? k : -1;
  }

  nearVehicle(p: Pig): Vehicle | null { return nearVehicle(this.b, p); }

  /** Rumbo para conducir hacia un sitio esquivando muros, cuestas y agua honda. */
  heading(v: Vehicle, x: number, z: number): number {
    const want = dirToYaw(x - v.pos.x, z - v.pos.z);
    let best = want, bs = -Infinity;
    for (const o of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7]) {
      // Seguir como se iba pesa un poco: así no duda entre izquierda y derecha.
      const s = this.free(v, want + o) - Math.abs(o) * 1.6 - Math.abs(angleDiff(v.yaw, want + o)) * 0.5;
      if (s > bs) { bs = s; best = want + o; }
    }
    return best;
  }

  /** Metros libres (hasta 8) saliendo en un rumbo. */
  private free(v: Vehicle, yaw: number): number {
    const { b } = this, d = VEHICLES[v.kind], dir = yawToDir(yaw), t = b.terrain;
    const nose = d.hz * 0.9;
    let h = v.pos.y;
    for (let s = 0; s <= 8; s++) {
      const px = v.pos.x + dir.x * (s + nose), pz = v.pos.z + dir.z * (s + nose);
      if (!t.inside(px, pz, 1)) return s;
      const g = d.floats ? Math.max(t.heightAt(px, pz), t.water - 0.8) : t.heightAt(px, pz);
      if (g - h > (s ? 0.85 : nose * 0.9) || (!d.floats && t.water - g > 1)) return s;
      h = g;
      if (!s) continue;
      const cx = v.pos.x + dir.x * s, cz = v.pos.z + dir.z * s;
      for (const q of b.solids.near(cx, cz, d.hz + 0.2)) {
        if (q.id === v.solid || q.pass || q.y > g + d.h || q.y + q.h < g + 0.55) continue;
        const dx = cx - q.x, dz = cz - q.z, cil = q.kind === 'cil';
        const u = Math.max(0, Math.abs(dx * q.c - dz * q.s) - (cil ? 0 : q.hx)), w = Math.max(0, Math.abs(dx * q.s + dz * q.c) - (cil ? 0 : q.hz));
        if (Math.hypot(u, w) > d.hx + 0.2 + (cil ? q.hx : 0)) continue;
        const st = q.owner >= 0 ? b.structures[q.owner] : null;
        if (st && st.maxHp > 0 && st.maxHp <= 45 && !prop(st.prop).boom) continue;
        return s - 1;
      }
    }
    return 8;
  }
}

/** Las armas que se dividen cubren más: se valoran con una explosión equivalente. */
function wide(d: ProjectileDef): ExplosionDef {
  const m = d.boom!;
  if (!d.split) return m;
  const extra = d.split.def.boom?.dmg ?? 0;
  return { ...m, dmg: m.dmg + extra * Math.min(2, d.split.n * 0.22), r: m.r + d.split.spread * 0.35 };
}
