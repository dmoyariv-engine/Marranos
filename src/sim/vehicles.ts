import { angleDiff, clamp, damp, dirToYaw, dist2, TAU, turnToward, yawToDir } from '../core/math';
import { prop } from '../data/props';
import { INF, type Inventory } from '../data/weapons';
import { G, PIG_H, type Battle } from './battle';
import { damageStructure, explode, hurtPig, launch } from './combat';
import type { Solid } from './solids';
import type { Intent, Pig, Vehicle, VehicleKind } from './types';

export interface VehicleDef {
  name: string; hp: number; hx: number; hz: number; h: number; round?: boolean;
  speed: number; turn: number;
  /** Límites de elevación del cañón. */
  gun: [number, number];
  /** Altura y largo del cañón, para la boca de fuego. */
  muzzle: { y: number; fwd: number };
  kit: Inventory;
  floats?: boolean;
}

export const VEHICLES: Record<VehicleKind, VehicleDef> = {
  tanque: {
    name: 'Tanque', hp: 150, hx: 1.25, hz: 1.75, h: 1.45, speed: 6.4, turn: 1.9, gun: [-0.18, 0.75], muzzle: { y: 1.62, fwd: 2.5 },
    kit: { canon_tanque: INF, lluvia: 1, pasar: INF },
  },
  anfibio: {
    name: 'Tanque anfibio', hp: 140, hx: 1.25, hz: 1.85, h: 1.4, speed: 5.8, turn: 1.8, gun: [-0.18, 0.8], muzzle: { y: 1.62, fwd: 2.4 }, floats: true,
    kit: { canon_tanque: INF, lanzagranadas: 3, pasar: INF },
  },
  artilleria: {
    name: 'Pieza de artillería', hp: 180, hx: 0.95, hz: 1.35, h: 1.25, speed: 0, turn: 0, gun: [0, 1.2], muzzle: { y: 1.5, fwd: 2.7 },
    kit: { obus_largo: 3, obus_media: 1, obus_fuego: 1, obus_mostaza: 1, obus_choque: 1, obus_minas: 1, pasar: INF },
  },
  nido: {
    name: 'Nido de ametralladoras', hp: 130, hx: 1.55, hz: 1.55, h: 1.5, round: true, speed: 0, turn: 0, gun: [-0.35, 0.45], muzzle: { y: 1.25, fwd: 1.8 },
    kit: { nido_ametralladora: INF, lanzallamas: 2, pasar: INF },
  },
};

export function tryEnterExit(b: Battle, p: Pig): boolean {
  if (p.vehicle >= 0) { exitVehicle(b, p, false); return true; }
  // Se puede subir de un salto, pero no mientras se vuela por los aires.
  if (!p.onGround && p.state !== 'nadando' && p.state !== 'aire') return false;
  const v = nearVehicle(b, p);
  if (!v) return false;
  v.driver = p.id;
  p.vehicle = v.id;
  p.state = 'vehiculo';
  p.hidden = false;
  p.speed = 0;
  b.aimYaw = v.turret;
  b.moved = true;
  b.emit({ t: 'vehiculo', id: v.id, what: 'entra', pig: p.id });
  return true;
}

/** Vehículo libre al alcance. */
export function nearVehicle(b: Battle, p: Pig): Vehicle | null {
  let best: Vehicle | null = null, bd = Infinity;
  for (const v of b.vehicles) {
    if (v.dead || v.driver >= 0) continue;
    const d = VEHICLES[v.kind];
    const dd = dist2(v.pos.x, v.pos.z, p.pos.x, p.pos.z);
    if (dd < Math.max(d.hx, d.hz) + 1.3 && Math.abs(v.pos.y - p.pos.y) < 2.2 && dd < bd) { best = v; bd = dd; }
  }
  return best;
}

export function exitVehicle(b: Battle, p: Pig, forced: boolean): void {
  const v = b.vehicles[p.vehicle];
  p.vehicle = -1;
  p.state = 'pie';
  p.restKey = -1;
  if (!v) return;
  v.driver = -1;
  const d = VEHICLES[v.kind];
  const r = Math.max(d.hx, d.hz) + 0.75;
  // Se prueba primero por la espalda, que es donde menos se expone.
  for (let k = 0; k < 12; k++) {
    const a = v.turret + Math.PI + ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * TAU) / 12;
    const dir = yawToDir(a);
    const x = v.pos.x + dir.x * r, z = v.pos.z + dir.z * r;
    const y = b.floorAt(x, z, v.pos.y + 1.5);
    if (Math.abs(y - v.pos.y) > 1.8 || !b.solids.free(x, y, z, 0.42, PIG_H)) continue;
    p.pos.x = x; p.pos.y = y; p.pos.z = z;
    p.onGround = true;
    p.vel.x = p.vel.y = p.vel.z = 0;
    if (!forced) b.emit({ t: 'vehiculo', id: v.id, what: 'sale', pig: p.id });
    return;
  }
  p.pos.x = v.pos.x; p.pos.z = v.pos.z; p.pos.y = v.pos.y + d.h + 0.05;
  p.onGround = false; p.state = 'aire';
}

export function damageVehicle(b: Battle, v: Vehicle, n: number, by: number): void {
  if (v.dead || n < 0.5) return;
  n = Math.round(n);
  v.hp -= n;
  b.emit({ t: 'vehiculo', id: v.id, what: 'dano', pig: v.driver });
  if (by >= 0 && v.driver >= 0 && !b.allied(b.pigs[by]!, b.pigs[v.driver]!)) b.pigs[by]!.stats.dmg += n;
  if (v.hp > 0) return;
  v.hp = 0;
  v.dead = true;
  v.vel = 0;
  const p = v.driver >= 0 ? b.pigs[v.driver]! : null;
  b.emit({ t: 'vehiculo', id: v.id, what: 'muere', pig: v.driver });
  if (p) {
    exitVehicle(b, p, true);
    p.pos.x = v.pos.x; p.pos.z = v.pos.z; p.pos.y = v.pos.y + VEHICLES[v.kind].h + 0.1;
    hurtPig(b, p, 40, { by, cause: 'explosion' });
    const a = b.rng.range(0, TAU);
    launch(b, p, Math.cos(a) * 4, 11, Math.sin(a) * 4);
  }
  b.later(0.05, () => explode(b, {
    x: v.pos.x, y: v.pos.y + 0.7, z: v.pos.z, by, cause: 'explosion', skip: p?.id ?? -1,
    def: { dmg: 25, r: 3.6, knock: 8, crater: 1.2 },
  }));
  b.director.onVehicleDead(v, by);
}

export function stepVehicles(b: Battle, dt: number, it: Intent | null): void {
  for (const v of b.vehicles) {
    const d = VEHICLES[v.kind];
    const driven = !v.dead && v.driver >= 0 && v.driver === b.active;
    if (driven) {
      const rate = v.kind === 'artilleria' ? 1.5 : 2.6;
      if (b.phase === 'control' || b.phase === 'accion') {
        v.turret = turnToward(v.turret, b.aimYaw, rate * dt);
        v.gun = clamp(v.gun + clamp(b.aimPitch - v.gun, -1.6 * dt, 1.6 * dt), d.gun[0], d.gun[1]);
      }
      if (d.speed > 0) drive(b, v, dt, it);
    } else if (v.vel !== 0) v.vel = Math.abs(v.vel) < 0.1 ? 0 : damp(v.vel, 0, 5, dt);
    if (v.vel !== 0) advance(b, v, dt);
    ground(b, v, dt);
  }
}

function drive(b: Battle, v: Vehicle, dt: number, it: Intent | null): void {
  const d = VEHICLES[v.kind];
  const m = it ? Math.min(1, Math.hypot(it.mx, it.mz)) : 0;
  let target = 0;
  if (it && m > 0.1) {
    const want = dirToYaw(it.mx, it.mz);
    const diff = angleDiff(v.yaw, want);
    const back = Math.abs(diff) > 2.1;
    const steer = back ? angleDiff(v.yaw, want + Math.PI) : diff;
    const before = v.yaw;
    v.yaw += clamp(steer, -d.turn * dt, d.turn * dt);
    // La torreta gira con el casco.
    v.turret += v.yaw - before;
    b.aimYaw = v.turret;
    target = Math.abs(steer) < 0.9 ? d.speed * m * (back ? -0.55 : 1) : 0;
  }
  v.vel += clamp(target - v.vel, -11 * dt, 7 * dt);
}

function advance(b: Battle, v: Vehicle, dt: number): void {
  const d = VEHICLES[v.kind];
  const t = b.terrain;
  const dir = yawToDir(v.yaw);
  const s = Math.sign(v.vel) || 1;
  const nx = v.pos.x + dir.x * v.vel * dt, nz = v.pos.z + dir.z * v.vel * dt;
  const lead = d.hz * 0.9 * s;
  const fx = nx + dir.x * lead, fz = nz + dir.z * lead;
  if (!t.inside(fx, fz, 0.6)) { v.vel = 0; return; }
  const h0 = v.pos.y, h1 = b.terrain.heightAt(fx, fz);
  // Pendientes imposibles y agua honda.
  if ((h1 - h0) / Math.abs(lead) > 0.95) { v.vel = 0; return; }
  if (!d.floats && t.water - h1 > 1.1) { v.vel = 0; return; }
  // Choque aproximado: tres círculos a lo largo del casco. Devuelve cuánto se mete en el sólido.
  const bite = (q: Solid, x: number, z: number): number => {
    let m = 0;
    for (const o of [-0.6, 0, 0.6]) {
      const dx = x + dir.x * d.hz * o - q.x, dz = z + dir.z * d.hz * o - q.z, cil = q.kind === 'cil';
      const u = Math.abs(dx * q.c - dz * q.s) - (cil ? 0 : q.hx), w = Math.abs(dx * q.s + dz * q.c) - (cil ? 0 : q.hz);
      // Distancia con signo: metido hasta dentro también cuenta que se está saliendo.
      m = Math.max(m, d.hx + (cil ? q.hx : 0) - Math.hypot(Math.max(0, u), Math.max(0, w)) - Math.min(0, Math.max(u, w)));
    }
    return m;
  };
  for (const q of [...b.solids.near(nx, nz, d.hz + 0.3)]) {
    if (q.id === v.solid || q.y > v.pos.y + d.h || q.y + q.h < v.pos.y + 0.55) continue;
    const deep = bite(q, nx, nz);
    if (deep <= 0) continue;
    if (q.owner >= 0) {
      const st = b.structures[q.owner]!;
      const pr = prop(st.prop);
      if (st.maxHp > 0 && st.maxHp <= 45 && !pr.boom) { damageStructure(b, st, 999, v.driver); v.vel *= 0.7; continue; }
    }
    // Si ya estaba pegado (al girar, o por otro vehículo) y se está separando, que siga.
    if (deep < bite(q, v.pos.x, v.pos.z) - 1e-6) continue;
    v.vel = 0;
    return;
  }
  v.pos.x = nx; v.pos.z = nz;
  b.solids.move(v.solid, nx, v.pos.y, nz, v.yaw);
  if (Math.abs(v.vel) < 1.5) return;
  for (const p of b.pigs) {
    if (p.dead || p.state === 'vehiculo' || p.state === 'volando' || Math.abs(p.pos.y - v.pos.y) > 1.6) continue;
    const dx = p.pos.x - nx, dz = p.pos.z - nz;
    const along = dx * dir.x + dz * dir.z, side = dx * dir.z - dz * dir.x;
    if (Math.abs(along) > d.hz + 0.4 || Math.abs(side) > d.hx + 0.3) continue;
    hurtPig(b, p, 20, { by: v.driver, cause: 'atropello' });
    launch(b, p, dir.x * s * 7 + side * 1.5 * dir.z, 5.5, dir.z * s * 7 - side * 1.5 * dir.x);
  }
}

function ground(b: Battle, v: Vehicle, dt: number): void {
  const d = VEHICLES[v.kind];
  const t = b.terrain;
  const c = yawToDir(v.yaw);
  const k = d.hz * 0.7, w = d.hx * 0.7;
  let g = (t.heightAt(v.pos.x + c.x * k, v.pos.z + c.z * k) + t.heightAt(v.pos.x - c.x * k, v.pos.z - c.z * k)
    + t.heightAt(v.pos.x + c.z * w, v.pos.z - c.x * w) + t.heightAt(v.pos.x - c.z * w, v.pos.z + c.x * w)) / 4;
  g = Math.max(g, t.heightAt(v.pos.x, v.pos.z) - 0.25, b.solids.supportAt(v.pos.x, v.pos.z, v.pos.y - 0.05, 0.4) || -Infinity);
  v.wet = false;
  if (d.floats && g < t.water - 0.75) { g = t.water - 0.75; v.wet = true; }
  const before = v.pos.y;
  if (v.pos.y > g + 0.05) {
    v.vy -= G * dt;
    v.pos.y = Math.max(g, v.pos.y + v.vy * dt);
    if (v.pos.y === g) {
      if (v.vy < -9) damageVehicle(b, v, (-v.vy - 8) * 6, -1);
      v.vy = 0;
    }
  } else { v.pos.y = v.pos.y + (g - v.pos.y) * Math.min(1, dt * 14); v.vy = 0; }
  if (Math.abs(v.pos.y - before) > 1e-4 || v.vel !== 0) b.solids.move(v.solid, v.pos.x, v.pos.y, v.pos.z, v.yaw);
  if (!v.dead && !d.floats && t.water - v.pos.y > 1.5) damageVehicle(b, v, 9999, -1);
}
