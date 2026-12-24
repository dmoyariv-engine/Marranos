import { aimDir, angleDiff, clamp, dist2, dirToYaw, turnToward, v3, yawToDir, type Vec3 } from '../core/math';
import { CLASSES } from '../data/classes';
import { prop } from '../data/props';
import {
  ASCUA, BOMBA, CUESCO_BOOM, INF, JAMON, REVENTON_BOOM, weapon, type ProjectileDef, type WeaponId, type WeaponUse,
} from '../data/weapons';
import { DT, type Battle } from './battle';
import { applyStatus, damageStructure, explode, exposure, hurtPig, launch, ownerOf } from './combat';
import { placeStructure } from './physics';
import { muzzleOf, spawnProjectile, spawnStampede } from './projectiles';
import type { Intent, Pig } from './types';
import { damageVehicle, VEHICLES } from './vehicles';

/** Segundos de carga hasta la potencia máxima. */
export const CHARGE_TIME = 1.45;
export const MIN_POWER = 0.12;

export interface Aim { yaw: number; pitch: number; o: Vec3 }

/** Límites de elevación de un arma. */
export function pitchRange(use: WeaponUse): [number, number] {
  if (use.kind === 'launch') return [use.minPitch ?? -0.6, use.maxPitch ?? 1.4];
  if (use.kind === 'throw') return [-0.5, 1.35];
  return [-1.1, 1.2];
}

/** Desde dónde y hacia dónde sale el disparo ahora mismo. */
export function aimOf(b: Battle, p: Pig, id: WeaponId, yaw = b.aimYaw, pitch = b.aimPitch): Aim {
  if (p.vehicle >= 0) {
    const v = b.vehicles[p.vehicle]!;
    const d = VEHICLES[v.kind];
    const f = aimDir(v.turret, v.gun);
    const k = d.muzzle.fwd;
    return { yaw: v.turret, pitch: v.gun, o: { x: v.pos.x + f.x * k, y: v.pos.y + d.muzzle.y + f.y * k, z: v.pos.z + f.z * k } };
  }
  const [lo, hi] = pitchRange(weapon(id).use);
  const pt = clamp(pitch, lo, hi);
  return { yaw, pitch: pt, o: muzzleOf(b, p, yaw, pt) };
}

export const chargeable = (id: WeaponId): boolean => {
  const u = weapon(id).use;
  return u.kind === 'throw' || (u.kind === 'launch' && !u.fixed);
};

export function shotSpeed(p: Pig, def: ProjectileDef, use: WeaponUse, power: number): number {
  return def.speed * power * (use.kind === 'throw' && p.trait === 'brazo' ? 1.15 : 1);
}

export function handleFire(b: Battle, p: Pig, it: Intent): void {
  const id = b.weaponOf(p);
  const w = weapon(id);
  const pressed = it.fire && !b.fireHeld;
  const released = !it.fire && b.fireHeld;
  b.fireHeld = it.fire;
  if (b.charging) {
    b.charge = Math.min(1, b.charge + DT / CHARGE_TIME);
    if (p.vehicle < 0) { p.yaw = turnToward(p.yaw, it.yaw, 12 * DT); p.pitch = it.pitch; }
    if (released) releaseCharge(b);
    return;
  }
  if (!pressed || !b.usable(p, id)) return;
  const flying = !p.onGround && p.vehicle < 0;
  const u = w.use;
  if (flying && !(p.jet > 0 && (u.kind === 'throw' || u.kind === 'gun'))) return;
  if (p.state === 'nadando') return;
  if (u.kind === 'strike' || u.kind === 'warp') return;
  if (u.kind === 'skip') { b.endTurn(); return; }
  b.clockOn = true;
  if (chargeable(id)) { b.charging = true; b.charge = 0; return; }
  if (u.kind === 'launch') { shoot(b, p, id, 1); return; }
  if (u.kind === 'jet') {
    b.spend(p, id);
    p.jet = u.time;
    b.emit({ t: 'mochila', pig: p.id });
    return;
  }
  b.seq = { weapon: id, t: 0, shots: 0, next: 0, done: false, pig: p.id, tally: new Map() };
  if (p.vehicle < 0) p.yaw = it.yaw;
  b.setPhase('accion');
  if (u.kind !== 'gun' && u.kind !== 'flame') b.spend(p, id);
  const a = aimOf(b, p, id);
  b.emit({ t: 'disparo', pig: p.id, weapon: id, x: a.o.x, y: a.o.y, z: a.o.z, yaw: a.yaw, pitch: a.pitch });
  bark(b, p);
}

function bark(b: Battle, p: Pig): void {
  b.lastShot = { weapon: b.weaponOf(p), pig: p.id };
  if (b.rng.chance(0.4)) b.emit({ t: 'voz', pig: p.id, cat: 'ataque' });
}

export function releaseCharge(b: Battle): void {
  const p = b.activePig;
  b.charging = false;
  if (!p) return;
  shoot(b, p, b.weaponOf(p), Math.max(MIN_POWER, b.charge));
  b.charge = 0;
}

function shoot(b: Battle, p: Pig, id: WeaponId, power: number): void {
  const u = weapon(id).use;
  if (u.kind !== 'throw' && u.kind !== 'launch') return;
  const a = aimOf(b, p, id);
  const d = aimDir(a.yaw, a.pitch);
  const s = shotSpeed(p, u.proj, u, power);
  const target = u.proj.seek ? lockTarget(b, p, a.yaw, a.pitch) : null;
  if (p.vehicle < 0) p.yaw = a.yaw;
  b.spend(p, id);
  if (p.hidden) { p.hidden = false; b.emit({ t: 'estado', pig: p.id, s: 'visible' }); }
  spawnProjectile(b, u.proj, a.o, { x: d.x * s, y: d.y * s, z: d.z * s }, {
    owner: p.id, team: p.team, weapon: id, main: true, piloted: u.proj.pilot !== undefined, target: target?.id ?? -1,
    timer: u.kind === 'throw' && u.proj.fuse !== undefined && u.proj.fuse > 2.5,
  });
  b.emit({ t: 'disparo', pig: p.id, weapon: id, x: a.o.x, y: a.o.y, z: a.o.z, yaw: a.yaw, pitch: a.pitch });
  bark(b, p);
  if (u.kind === 'throw') b.beginRetreat(5); else b.setPhase('vuelo');
}

/** Enemigo más centrado en la mira, para la paloma. */
export function lockTarget(b: Battle, p: Pig, yaw: number, pitch: number): Pig | null {
  let best: Pig | null = null, bs = 0.3;
  for (const q of b.pigs) {
    if (q.dead || q.dying || q.hidden || q.captive || b.allied(p, q)) continue;
    const d = dist2(p.pos.x, p.pos.z, q.pos.x, q.pos.z);
    if (d > 75 || (CLASSES[q.cls].stealth && d > 14)) continue;
    const off = Math.abs(angleDiff(yaw, dirToYaw(q.pos.x - p.pos.x, q.pos.z - p.pos.z)));
    const el = Math.atan2(q.pos.y - p.pos.y, d);
    const s = off + Math.abs(el - pitch) * 0.25 + d * 0.0008;
    if (s < bs) { bs = s; best = q; }
  }
  return best;
}

// ── Balas ────────────────────────────────────────────────────────────────────

export interface PigHit { pig: Pig; t: number; head: boolean }

function sphere(o: Vec3, d: Vec3, x: number, y: number, z: number, r: number): number {
  const dx = o.x - x, dy = o.y - y, dz = o.z - z;
  const bq = dx * d.x + dy * d.y + dz * d.z;
  const c = dx * dx + dy * dy + dz * dz - r * r;
  const h = bq * bq - c;
  if (h < 0) return Infinity;
  const t = -bq - Math.sqrt(h);
  return t >= 0 ? t : c < 0 ? 0 : Infinity;
}

export function rayPigs(b: Battle, o: Vec3, d: Vec3, max: number, ignore: number): PigHit | null {
  let best: PigHit | null = null;
  for (const p of b.pigs) {
    if (p.dead || p.id === ignore || p.state === 'vehiculo') continue;
    const rx = p.pos.x - o.x, rz = p.pos.z - o.z;
    const along = rx * d.x + (p.pos.y + 0.7 - o.y) * d.y + rz * d.z;
    if (along < -1.5 || along > max + 1.5) continue;
    let t: number, head = false;
    if (p.state === 'volando' || p.state === 'levantando' || p.dying || p.sleep > 0) {
      t = sphere(o, d, p.pos.x, p.pos.y + 0.4, p.pos.z, 0.52);
    } else {
      t = Math.min(sphere(o, d, p.pos.x, p.pos.y + 0.42, p.pos.z, 0.44), sphere(o, d, p.pos.x, p.pos.y + 0.8, p.pos.z, 0.42));
      const h = sphere(o, d, p.pos.x, p.pos.y + (p.bigHead ? 1.36 : 1.22), p.pos.z, p.bigHead ? 0.5 : 0.34);
      if (h <= t + 0.1 && h < Infinity) { t = Math.min(t, h); head = true; }
    }
    if (t < max && (!best || t < best.t)) best = { pig: p, t, head };
  }
  return best;
}

function bullet(b: Battle, p: Pig, id: WeaponId, a: Aim, use: Extract<WeaponUse, { kind: 'gun' }>, tally: Map<number, number>): void {
  const spread = use.spread * (p.trait === 'lince' ? 0.6 : 1);
  const n = use.pellets ?? 1;
  const hits = new Map<number, { n: number; head: number; d: Vec3; t: number }>();
  const ownV = p.vehicle >= 0 ? -2 - p.vehicle : -9999;
  for (let k = 0; k < n; k++) {
    const d = aimDir(a.yaw + b.rng.gauss() * spread, a.pitch + b.rng.gauss() * spread * 0.8);
    let max = use.range;
    let what: 'cerdo' | 'suelo' | 'agua' | 'solido' | 'nada' = 'nada';
    let mat: string | undefined;
    const g = b.terrain.raycast(a.o, d, max);
    if (g) { max = g.t; what = 'suelo'; }
    const wt = b.terrain.water;
    if (d.y < -1e-4 && a.o.y > wt) {
      const tw = (wt - a.o.y) / d.y;
      if (tw > 0 && tw < max && b.terrain.waterDepth(a.o.x + d.x * tw, a.o.z + d.z * tw) > 0.05) { max = tw; what = 'agua'; }
    }
    const s = b.solids.raycast(a.o, d, max, ownV);
    if (s) { max = s.t; what = 'solido'; }
    const q = rayPigs(b, a.o, d, max, p.id);
    if (q) {
      what = 'cerdo'; max = q.t;
      const h = hits.get(q.pig.id);
      if (h) { h.n++; if (q.head) h.head++; } else hits.set(q.pig.id, { n: 1, head: q.head ? 1 : 0, d, t: q.t });
    } else if (s) {
      const own = ownerOf(b, s.solid.owner);
      const arm = use.armor ?? 0.2;
      if (own.v) { damageVehicle(b, own.v, use.dmg * arm, p.id); mat = 'metal'; } else if (own.s) {
        const pr = prop(own.s.prop);
        mat = pr.mat;
        damageStructure(b, own.s, use.dmg * (pr.boom ? 1 : arm) * (p.trait === 'manitas' ? 1.3 : 1), p.id);
      }
    }
    b.emit({
      t: 'bala', pig: p.id, weapon: id, ax: a.o.x, ay: a.o.y, az: a.o.z,
      bx: a.o.x + d.x * max, by: a.o.y + d.y * max, bz: a.o.z + d.z * max, hit: what, ...(mat ? { mat } : {}),
    });
  }
  for (const [pid, h] of hits) {
    const q = b.pigs[pid]!;
    if (use.heal) { b.heal(q, use.heal, p); continue; }
    let dmg = use.pellets ? Math.min(use.max ?? 99, use.dmg + (use.extra ?? 0) * (h.n - 1)) : use.dmg;
    const head = h.head > 0 && !use.pellets && (use.rounds ?? 1) === 1;
    if (head) dmg *= p.trait === 'lince' ? 1.5 : 1.3;
    const far = use.scope ? 0 : clamp((h.t / use.range - 0.6) / 0.4, 0, 1);
    dmg *= 1 - far * 0.4;
    tally.set(pid, (tally.get(pid) ?? 0) + 1);
    hurtPig(b, q, dmg, { by: p.id, cause: 'bala', head, weapon: id });
    if (use.status) applyStatus(b, q, use.status, p.id);
    const k = (use.knock ?? 1) * (1 + 0.32 * (h.n - 1));
    if (k > 0.8) launch(b, q, h.d.x * k, Math.min(5, 0.5 + k * 0.42), h.d.z * k);
  }
}

// ── Secuencias ───────────────────────────────────────────────────────────────

const front = (p: Pig, q: { x: number; y: number; z: number }, range: number, arc: number): boolean => {
  const dx = q.x - p.pos.x, dz = q.z - p.pos.z;
  const d = Math.hypot(dx, dz);
  return d < range + 0.42 && Math.abs(q.y - p.pos.y) < 1.5 && (d < 0.7 || Math.abs(angleDiff(p.yaw, dirToYaw(dx, dz))) < arc);
};

/** Se llama en cada paso mientras dura la acción. */
export function finishSeq(b: Battle): void {
  const q = b.seq;
  if (!q) { b.beginRetreat(4); return; }
  const p = b.pigs[q.pig]!;
  if (p.dead || p.dying) { b.seq = null; b.setPhase('resolver'); return; }
  const u = weapon(q.weapon).use;
  q.t += DT;
  const end = (retreat: number): void => {
    b.seq = null;
    if (weapon(q.weapon).free) { b.fireHeld = true; b.setPhase('control'); b.clockOn = true; } else b.beginRetreat(retreat);
  };
  switch (u.kind) {
    case 'gun': {
      const rounds = u.rounds ?? 1;
      if (p.vehicle < 0) { p.yaw = turnToward(p.yaw, b.aimYaw, (rounds > 1 ? 2.2 : 12) * DT); p.pitch = b.aimPitch; }
      if (q.shots < rounds && q.t >= q.next) {
        if (q.shots === 0) { b.spend(p, q.weapon); if (p.hidden) { p.hidden = false; b.emit({ t: 'estado', pig: p.id, s: 'visible' }); } }
        bullet(b, p, q.weapon, aimOf(b, p, q.weapon, rounds > 3 ? p.yaw : b.aimYaw, b.aimPitch), u, q.tally);
        q.shots++;
        q.next += u.interval ?? 0.3;
      }
      if (q.shots >= rounds && q.t > q.next + 0.12) {
        if (!q.tally.size && !u.heal) b.emit({ t: 'voz', pig: p.id, cat: 'fallo' });
        end(4);
      }
      return;
    }
    case 'flame': {
      p.yaw = turnToward(p.yaw, b.aimYaw, 2.4 * DT);
      p.pitch = b.aimPitch;
      if (q.shots === 0) b.spend(p, q.weapon);
      while (q.shots < u.flames && q.t >= q.next) {
        q.shots++;
        q.next += u.interval;
        flame(b, p, q.weapon, u, q.tally);
      }
      if (q.shots >= u.flames && q.t > q.next + 0.2) end(4);
      return;
    }
    case 'melee':
      if (!q.done && q.t > 0.24) { q.done = true; melee(b, p, q.weapon, u); }
      if (q.t > 0.62) end(4);
      return;
    case 'place':
      if (!q.done && q.t > 0.32) { q.done = true; place(b, p, u.item); }
      if (q.t > 0.55) end(5);
      return;
    case 'touch':
      if (!q.done && q.t > 0.3) { q.done = true; touch(b, p, u); }
      if (q.t > 0.55) end(4);
      return;
    case 'dig': {
      if (!q.done && q.t > 0.3) {
        q.done = true;
        const f = yawToDir(p.yaw);
        const x = p.pos.x + f.x * 1.5, z = p.pos.z + f.z * 1.5;
        if (b.terrain.inside(x, z, 2)) {
          b.terrain.crater(x, b.terrain.heightAt(x, z), z, u.r, u.depth, 0);
          b.emit({ t: 'cava', x, y: b.terrain.heightAt(x, z), z, pig: p.id });
          for (const m of b.mines) if (!m.dead && dist2(m.pos.x, m.pos.z, x, z) < 1.2) b.trigMine(m, 0.3);
        }
      }
      if (q.t > 0.6) end(4);
      return;
    }
    case 'self': {
      const at = u.effect === 'reventon' ? 1.1 : u.effect === 'cuesco' ? 0.55 : u.effect === 'bocata' ? 0.7 : 0.35;
      if (!q.done && q.t > at) {
        q.done = true;
        if (u.effect === 'bocata') b.heal(p, 50, p);
        else if (u.effect === 'camuflaje') { p.hidden = true; b.emit({ t: 'estado', pig: p.id, s: 'oculto' }); } else if (u.effect === 'cuesco') {
          explode(b, { x: p.pos.x, y: p.pos.y + 0.4, z: p.pos.z, def: CUESCO_BOOM, by: p.id, cause: 'explosion', skip: p.id });
        } else {
          const { x, y, z } = p.pos;
          b.seq = null;
          b.kill(p, 'reventon', false);
          explode(b, { x, y: y + 0.6, z, def: REVENTON_BOOM, by: p.id, cause: 'explosion', skip: p.id });
          b.setPhase('resolver');
          return;
        }
      }
      if (q.t > at + 0.45) {
        if (u.effect === 'camuflaje') { b.seq = null; b.setPhase('resolver'); } else end(4);
      }
      return;
    }
    default:
      end(4);
  }
}

function flame(b: Battle, p: Pig, id: WeaponId, u: Extract<WeaponUse, { kind: 'flame' }>, tally: Map<number, number>): void {
  const a = aimOf(b, p, id, p.yaw, b.aimPitch);
  const d = aimDir(a.yaw + b.rng.gauss() * 0.05, a.pitch + b.rng.gauss() * 0.04);
  let max = u.range;
  const s = b.solids.raycast(a.o, d, max, p.vehicle >= 0 ? -2 - p.vehicle : -9999);
  if (s) {
    max = s.t;
    const own = ownerOf(b, s.solid.owner);
    if (own.v) damageVehicle(b, own.v, 5, p.id);
    else if (own.s) { if (prop(own.s.prop).burns) own.s.fire = b.time; damageStructure(b, own.s, prop(own.s.prop).burns ? 9 : 2.5, p.id); }
  }
  const g = b.terrain.raycast(a.o, d, max);
  if (g) { max = g.t; b.terrain.crater(g.x, g.y, g.z, 0.9, 0, 0.6); }
  b.emit({ t: 'llama', pig: p.id, x: a.o.x, y: a.o.y, z: a.o.z, dx: d.x, dy: d.y, dz: d.z });
  for (const q of b.pigs) {
    if (q.dead || q === p || q.state === 'vehiculo') continue;
    const dx = q.pos.x - a.o.x, dy = q.pos.y + 0.6 - a.o.y, dz = q.pos.z - a.o.z;
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (l > max + 0.6) continue;
    const cos = (dx * d.x + dy * d.y + dz * d.z) / (l || 1);
    if (l > 0.8 && cos < Math.cos(0.13 + 0.45 / l)) continue;
    const had = tally.get(q.id) ?? 0;
    if (had >= u.max) continue;
    const n = Math.min(u.dmg, u.max - had);
    tally.set(q.id, had + n);
    hurtPig(b, q, n, { by: p.id, cause: 'fuego' });
    if (had === 0) applyStatus(b, q, 'fuego', p.id);
  }
}

function melee(b: Battle, p: Pig, id: WeaponId, u: Extract<WeaponUse, { kind: 'melee' }>): void {
  let hits = 0;
  const f = yawToDir(p.yaw);
  const k = p.trait === 'bruto' ? 1.35 : 1;
  for (const q of b.pigs) {
    if (q === p || q.dead || q.state === 'vehiculo' || !front(p, q.pos, u.range, u.arc)) continue;
    hits++;
    const back = q.sleep > 0 ? 1.5 : 1;
    hurtPig(b, q, u.dmg * back, { by: p.id, cause: 'golpe', weapon: id });
    launch(b, q, f.x * u.knock * k, u.up, f.z * u.knock * k);
  }
  const reach = { x: p.pos.x + f.x * 1.2, y: p.pos.y, z: p.pos.z + f.z * 1.2 };
  for (const s of b.structures) {
    if (s.dead || s.maxHp <= 0) continue;
    const r = prop(s.prop).r * s.scale;
    if (dist2(s.x, s.z, reach.x, reach.z) > r + 0.5 || Math.abs(s.y - p.pos.y) > 2) continue;
    hits++;
    damageStructure(b, s, u.dmg * 1.2 * (p.trait === 'manitas' ? 1.3 : 1), p.id);
  }
  for (const v of b.vehicles) {
    if (!v.dead && dist2(v.pos.x, v.pos.z, reach.x, reach.z) < 2) { hits++; damageVehicle(b, v, u.dmg * 0.5, p.id); }
  }
  b.emit({ t: 'golpe', pig: p.id, weapon: id, hit: hits });
}

const CARGA = (model: string, fuse: number, boom: ProjectileDef['boom']): ProjectileDef =>
  ({ model, speed: 0, bounce: 0, friction: 1, fuse, radius: 0.16, ...(boom ? { boom } : {}) });
const TNT = CARGA('tnt', 5, { dmg: 55, r: 4.6, knock: 13, crater: 2.8, vsBuild: 1.6 });
const FABADA = CARGA('fabada', 5.5, { dmg: 150, r: 9, knock: 20, crater: 5.5, vsBuild: 1.8, kind: 'embutido' });

function place(b: Battle, p: Pig, item: 'mina' | 'saltarina' | 'tnt' | 'fabada' | 'sacos'): void {
  const f = yawToDir(p.yaw);
  let k = item === 'sacos' ? 1.55 : 0.85;
  const y0 = p.pos.y;
  if (item !== 'sacos' && !b.solids.free(p.pos.x + f.x * k, y0, p.pos.z + f.z * k, 0.15, 0.4, 0.3)) k = 0.35;
  const x = p.pos.x + f.x * k, z = p.pos.z + f.z * k;
  b.emit({ t: 'coloca', pig: p.id, item, x, y: y0, z });
  if (item === 'mina' || item === 'saltarina') {
    const m = b.addMine(x, z, p.team, item === 'saltarina', p.id);
    b.emit({ t: 'mina', id: m.id, x, y: m.pos.y, z, what: 'pone' });
    return;
  }
  if (item === 'sacos') {
    placeStructure(b, { prop: 'sacos', x, z, yaw: p.yaw, scale: 1, seed: b.rng.int(0, 999) });
    return;
  }
  spawnProjectile(b, item === 'tnt' ? TNT : FABADA, v3(x, y0 + 0.25, z), v3(f.x * 0.4, 0, f.z * 0.4), {
    owner: p.id, team: p.team, weapon: item, timer: true,
  });
}

function touch(b: Battle, p: Pig, u: Extract<WeaponUse, { kind: 'touch' }>): void {
  let best: Pig | null = null, bd = Infinity;
  for (const q of b.pigs) {
    if (q === p || q.dead || q.state === 'vehiculo' || !front(p, q.pos, u.range, 1.1)) continue;
    const wants = u.effect === 'curar' ? b.allied(p, q) : !b.allied(p, q);
    if (!wants) continue;
    const d = dist2(p.pos.x, p.pos.z, q.pos.x, q.pos.z);
    if (d < bd) { bd = d; best = q; }
  }
  if (u.effect === 'curar') {
    // Sin nadie delante, se cura uno mismo a media ración.
    if (best) { b.heal(best, u.hp ?? 25, p); b.emit({ t: 'voz', pig: best.id, cat: 'curado' }); } else b.heal(p, (u.hp ?? 25) * 0.5, p);
    return;
  }
  if (!best) { b.emit({ t: 'roba', pig: p.id, from: -1, weapon: null }); return; }
  const loot = (Object.keys(best.inv) as WeaponId[]).filter((w) => w !== 'pasar' && best!.inv[w] !== INF && best!.inv[w]! > 0);
  if (!loot.length) { b.emit({ t: 'roba', pig: p.id, from: best.id, weapon: null }); return; }
  const w = b.rng.pick(loot);
  if (best.inv[w] === 1) delete best.inv[w]; else best.inv[w] = best.inv[w]! - 1;
  b.give(p, w, 1);
  b.emit({ t: 'roba', pig: p.id, from: best.id, weapon: w });
}

// ── Del cielo ────────────────────────────────────────────────────────────────

const BOMBA_FUEGO: ProjectileDef = {
  model: 'bomba', speed: 10, wind: 0, trail: 'fuego',
  boom: { dmg: 22, r: 3.2, knock: 5, crater: 0.8, kind: 'fuego', status: 'fuego', vsBuild: 1.2 },
  split: { n: 6, def: ASCUA, up: 7, spread: 5.5 },
};

export function startStrike(b: Battle, p: Pig, x: number, z: number, yaw: number): boolean {
  const id = b.weaponOf(p);
  const u = weapon(id).use;
  if ((u.kind !== 'strike' && u.kind !== 'warp') || !b.usable(p, id)) return false;
  if (!p.onGround && p.vehicle < 0) return false;
  if (!b.terrain.inside(x, z, 0.5)) return false;
  b.clockOn = true;
  b.spend(p, id);
  if (u.kind === 'warp') {
    b.emit({ t: 'avion', x: p.pos.x, z: p.pos.z, yaw: dirToYaw(x - p.pos.x, z - p.pos.z), kind: 'traslado' });
    const spot = b.freeSpot(x, z, 4);
    p.pos.x = spot.x; p.pos.z = spot.z;
    p.pos.y = b.floorAt(spot.x, spot.z) + 24;
    p.vel = v3(); p.state = 'paracaidas'; p.stateT = 0; p.onGround = false; p.hidden = false; p.restKey = -1;
    b.emit({ t: 'paracaidas', pig: p.id });
    b.setPhase('resolver');
    return true;
  }
  const f = yawToDir(yaw);
  const gy = Math.max(b.terrain.heightAt(x, z), b.terrain.water);
  b.emit({ t: 'avion', x, z, yaw, kind: u.strike });
  b.emit({ t: 'mira', x, y: gy, z, time: 3 });
  const own = { owner: p.id, team: p.team, weapon: id, main: true };
  if (u.strike === 'estampida') {
    b.later(0.7, () => spawnStampede(b, x, z, yaw, p.id));
    b.later(3.4, () => undefined);
  } else if (u.strike === 'jamon') {
    b.later(1.1, () => spawnProjectile(b, JAMON, v3(x, gy + 46, z), v3(0, -4, 0), own));
  } else {
    const n = u.strike === 'bombas' ? 5 : 4;
    const def = u.strike === 'bombas' ? BOMBA : BOMBA_FUEGO;
    const gap = u.strike === 'bombas' ? 3.4 : 4.2;
    for (let k = 0; k < n; k++) {
      const off = (k - (n - 1) / 2) * gap - 10.5;
      b.later(1.1 + k * 0.17, () => spawnProjectile(b, def, v3(x + f.x * off, gy + 38, z + f.z * off), v3(f.x * 6, -6, f.z * 6), own));
    }
  }
  b.setPhase('vuelo');
  return true;
}

/** Fracción de la explosión que llegaría a un marrano: la usa la IA para valorar coberturas. */
export const coverOf = (b: Battle, x: number, y: number, z: number, p: Pig): number =>
  exposure(b, x, y, z, p.pos.x, p.pos.y + 0.65, p.pos.z);
