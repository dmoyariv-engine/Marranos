import { clamp, clamp01, dist3, type Vec3 } from '../core/math';
import { prop } from '../data/props';
import type { ExplosionDef, WeaponId } from '../data/weapons';
import type { Battle } from './battle';
import type { DeathCause, Pig, Structure, Vehicle } from './types';
import { damageVehicle } from './vehicles';

export interface Blast {
  x: number; y: number; z: number;
  def: ExplosionDef;
  by: number;
  cause: DeathCause;
  weapon?: WeaponId;
  /** Marrano que no se ve afectado. */
  skip?: number;
}

const BARRIL: ExplosionDef = { dmg: 45, r: 4.4, knock: 12, crater: 1.7, vsBuild: 1.3 };
const POLVORIN: ExplosionDef = { dmg: 90, r: 7.5, knock: 17, crater: 3.6, vsBuild: 1.5 };
const VENENO: ExplosionDef = { dmg: 12, r: 5, knock: 3, kind: 'gas', status: 'veneno' };

const tmpO: Vec3 = { x: 0, y: 0, z: 0 };
const tmpD: Vec3 = { x: 0, y: 0, z: 0 };

/** Cuánta explosión llega a un punto: los muros y el relieve protegen. */
export function exposure(b: Battle, x: number, y: number, z: number, tx: number, ty: number, tz: number, ignoreOwner = -9999): number {
  tmpO.x = x; tmpO.y = y + 0.2; tmpO.z = z;
  const dx = tx - x, dy = ty - tmpO.y, dz = tz - z;
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (d < 0.6) return 1;
  tmpD.x = dx / d; tmpD.y = dy / d; tmpD.z = dz / d;
  const s = b.solids.raycast(tmpO, tmpD, d - 0.35, ignoreOwner);
  if (s && s.t > 0.05) return 0.35;
  const g = b.terrain.raycast(tmpO, tmpD, d - 0.35);
  return g && g.t > 0.3 ? 0.5 : 1;
}

/** Daño a una distancia dada: pleno cerca del centro, un cuarto en el borde. */
export const falloff = (d: number, r: number): number => {
  if (d >= r) return 0;
  return 1 - 0.75 * clamp01((d - r * 0.25) / (r * 0.75));
};

export function explode(b: Battle, e: Blast): void {
  const { def } = e;
  const kind = def.kind ?? 'normal';
  const ground = b.terrain.groundAt(e.x, e.z);
  const wet = b.terrain.water > ground + 0.4 && e.y < b.terrain.water + 0.5;
  const surf = b.terrain.surfAt(e.x, e.z);
  if (def.crater) {
    b.terrain.crater(e.x, e.y, e.z, def.crater, def.crater * 0.6, kind === 'choque' || wet ? 0 : 1);
  } else if (kind === 'fuego' || kind === 'normal') {
    b.terrain.crater(e.x, e.y, e.z, def.r * 0.5, 0, 0.8);
  }
  const by = e.by >= 0 ? b.pigs[e.by]! : null;
  const manitas = by?.trait === 'manitas' ? 1.3 : 1;

  for (const p of b.pigs) {
    if (p.dead || p.id === e.skip || p.state === 'vehiculo') continue;
    const cy = p.pos.y + 0.65;
    const d = Math.max(0, Math.sqrt((p.pos.x - e.x) ** 2 + (cy - e.y) ** 2 + (p.pos.z - e.z) ** 2) - 0.4);
    if (d >= def.r) continue;
    const ex = kind === 'gas' ? 1 : exposure(b, e.x, e.y, e.z, p.pos.x, cy, p.pos.z);
    const f = falloff(d, def.r) * ex;
    const dmg = def.dmg * f;
    if (def.status) applyStatus(b, p, def.status, e.by);
    if (dmg >= 1) hurtPig(b, p, dmg, { by: e.by, cause: e.cause });
    const k = def.knock * (1 - 0.6 * clamp01(d / def.r)) * (0.4 + 0.6 * ex);
    if (k > 1.2) {
      let dx = p.pos.x - e.x, dz = p.pos.z - e.z;
      const l = Math.hypot(dx, dz);
      if (l < 0.15) { const a = b.rng.range(0, Math.PI * 2); dx = Math.cos(a); dz = Math.sin(a); } else { dx /= l; dz /= l; }
      const below = clamp((cy - e.y) / 1.2, 0, 1);
      const up = 0.62 + 0.25 * below, out = Math.sqrt(1 - Math.min(0.85, up * up * 0.8));
      launch(b, p, dx * k * out, k * up, dz * k * out);
    }
  }

  for (const v of b.vehicles) {
    if (v.dead) continue;
    const d = Math.max(0, dist3(v.pos, e) - 1.6);
    if (d < def.r && def.dmg > 0) damageVehicle(b, v, def.dmg * falloff(d, def.r) * (def.vsBuild ?? 1) * 0.8 * manitas, e.by);
  }

  for (const s of b.structures) {
    if (s.dead || s.maxHp <= 0) continue;
    const pr = prop(s.prop);
    if (Math.abs(s.x - e.x) > def.r + pr.r * 1.6 || Math.abs(s.z - e.z) > def.r + pr.r * 1.6) continue;
    const d = structureDist(b, s, e.x, e.y, e.z);
    if (d >= def.r) continue;
    let n = def.dmg * falloff(d, def.r) * (def.vsBuild ?? 1) * manitas;
    if (kind === 'fuego' && pr.burns) { n *= 2.2; s.fire = b.time; }
    if (kind === 'gas' || kind === 'choque') n *= 0.3;
    damageStructure(b, s, n, e.by);
  }

  if (kind !== 'gas') {
    for (const m of b.mines) if (!m.dead && dist3(m.pos, e) < def.r * 0.85) b.trigMine(m, b.rng.range(0.1, 0.32));
    for (const c of b.crates) {
      if (c.dead || c.kind === 'objetivo' || c.kind === 'medalla' || dist3(c.pos, e) > def.r * 0.45) continue;
      c.dead = true;
      if (c.kind === 'arma' || c.kind === 'trampa') {
        const { x, y, z } = c.pos;
        b.later(0.18, () => explode(b, { x, y: y + 0.4, z, by: e.by, cause: 'explosion', def: { dmg: 25, r: 3, knock: 8, crater: 1.2 } }));
      }
    }
    for (const q of b.projectiles) {
      if (!q.dead && q.timer && dist3(q.pos, e) < def.r * 0.8) q.fuse = Math.min(q.fuse, 0.18);
    }
  }
  b.emit({
    t: 'explosion', x: e.x, y: e.y, z: e.z, r: def.r, kind, dmg: def.dmg, water: wet, surf,
    ...(def.status ? { status: def.status } : {}),
  });
}

export function structureDist(b: Battle, s: Structure, x: number, y: number, z: number): number {
  let best = Infinity;
  for (const id of s.solids) {
    const q = b.solids.list[id];
    if (!q) continue;
    const dx = x - q.x, dz = z - q.z;
    const top = q.y + q.h + (q.top !== 'plano' ? q.rise * 0.5 : 0);
    const dy = y < q.y ? q.y - y : y > top ? y - top : 0;
    let dh: number;
    if (q.kind === 'cil') dh = Math.max(0, Math.hypot(dx, dz) - q.hx);
    else {
      const u = Math.abs(dx * q.c - dz * q.s) - q.hx, v = Math.abs(dx * q.s + dz * q.c) - q.hz;
      dh = Math.hypot(Math.max(0, u), Math.max(0, v));
    }
    best = Math.min(best, Math.hypot(dh, dy));
  }
  return best === Infinity ? Math.hypot(x - s.x, y - s.y, z - s.z) : best;
}

export function damageStructure(b: Battle, s: Structure, n: number, by: number): void {
  if (s.dead || s.maxHp <= 0 || n < 0.5) return;
  s.hp -= n;
  if (s.hp > 0) { b.emit({ t: 'estructura', id: s.id, hp: s.hp, dead: false }); return; }
  s.hp = 0;
  s.dead = true;
  for (const id of s.solids) b.solids.remove(id);
  s.solids.length = 0;
  b.emit({ t: 'estructura', id: s.id, hp: 0, dead: true });
  const pr = prop(s.prop);
  if (pr.boom) {
    const def = pr.boom === 'explosivo' ? BARRIL : pr.boom === 'gordo' ? POLVORIN : VENENO;
    const y = s.prop === 'zepelin' ? s.y : s.y + 0.5;
    b.later(b.rng.range(0.06, 0.28), () => explode(b, { x: s.x, y, z: s.z, def, by, cause: pr.boom === 'veneno' ? 'veneno' : 'explosion' }));
  }
  b.director.onDestroyed(s, by);
}

export interface HurtInfo { by: number; cause: DeathCause; head?: boolean; weapon?: WeaponId }

export function hurtPig(b: Battle, p: Pig, amount: number, o: HurtInfo): number {
  if (p.dead || amount <= 0) return 0;
  if (p.state === 'vehiculo' && p.vehicle >= 0) { damageVehicle(b, b.vehicles[p.vehicle]!, amount, o.by); return 0; }
  const by = o.by >= 0 ? b.pigs[o.by]! : null;
  let n = amount;
  if (p.trait === 'duro') n *= 0.9;
  if (p.trait === 'suertudo' && o.cause !== 'veneno' && b.rng.chance(0.15)) n *= 0.5;
  if (by && by !== p && by.trait === 'rencoroso' && by.attacker === p.id) n *= 1.25;
  if (p.hidden) {
    n = Math.max(1, n - 15);
    p.hidden = false;
    b.emit({ t: 'estado', pig: p.id, s: 'visible' });
  }
  if (p.sleep > 0 && o.cause !== 'veneno') { p.sleep = 0; b.emit({ t: 'estado', pig: p.id, s: 'despierta' }); }
  n = Math.max(1, Math.round(n));
  const real = Math.min(n, Math.max(0, p.hp));
  p.hp -= n;
  p.stats.taken += real;
  if (by && by !== p) {
    if (b.allied(by, p)) by.stats.friendly += real; else { by.stats.dmg += real; by.stats.hits++; }
  }
  if (o.by >= 0) p.attacker = o.by;
  b.emit({ t: 'dano', pig: p.id, n, head: o.head === true, by: o.by });
  if (p.hp <= 0) {
    p.hp = 0;
    if (!p.dying) { p.dying = true; p.cause = o.cause; }
  } else if (n >= 8 && o.cause !== 'veneno') {
    b.emit({ t: 'voz', pig: p.id, cat: by && by !== p && b.allied(by, p) ? 'fuego_amigo' : 'herido' });
  }
  return n;
}

export function applyStatus(b: Battle, p: Pig, s: NonNullable<ExplosionDef['status']>, by: number): void {
  if (p.dead || p.dying) return;
  if (by >= 0) p.attacker = by;
  if (s === 'veneno') {
    if (p.poison === 0) b.emit({ t: 'voz', pig: p.id, cat: 'veneno' });
    p.poison = 4;
  } else if (s === 'sueno') {
    if (p.trait === 'cabezon' || p.boss) return;
    p.sleep = 2;
    p.panic = 0;
    b.emit({ t: 'voz', pig: p.id, cat: 'sueno' });
  } else if (s === 'locura') {
    if (p.trait === 'cabezon' || p.boss) return;
    p.panic = 7;
    p.panicYaw = b.rng.range(-Math.PI, Math.PI);
    b.emit({ t: 'voz', pig: p.id, cat: 'locura' });
  } else {
    p.burn = 2.6;
    p.burnTick = 0.6;
    p.panicYaw = b.rng.range(-Math.PI, Math.PI);
  }
  b.emit({ t: 'estado', pig: p.id, s });
}

/** Lanza a un marrano por los aires. Los empujones flojos solo le hacen dar un saltito. */
export function launch(b: Battle, p: Pig, vx: number, vy: number, vz: number): void {
  if (p.dead || p.state === 'vehiculo') return;
  const m = p.trait === 'gomoso' ? 1.1 : p.boss ? 0.45 : 1;
  p.vel.x += vx * m; p.vel.z += vz * m;
  p.vel.y = Math.max(p.vel.y, 0) + vy * m;
  p.onGround = false;
  p.stateT = 0;
  p.restKey = -1;
  if (p.hidden) { p.hidden = false; b.emit({ t: 'estado', pig: p.id, s: 'visible' }); }
  const sp = Math.sqrt(p.vel.x ** 2 + p.vel.y ** 2 + p.vel.z ** 2);
  p.state = sp > 4.2 || p.dying ? 'volando' : 'aire';
  if (p.carry) b.director.dropTruffle(p);
}

/** Vehículo o estructura dueños de un sólido. */
export function ownerOf(b: Battle, owner: number): { s?: Structure; v?: Vehicle } {
  if (owner >= 0) return { s: b.structures[owner]! };
  if (owner <= -2) return { v: b.vehicles[-2 - owner]! };
  return {};
}
