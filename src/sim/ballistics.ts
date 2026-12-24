import { v3, type Vec3 } from '../core/math';
import type { ProjectileDef } from '../data/weapons';
import type { Battle } from './battle';
import { advance, type Contact } from './projectiles';
import type { Projectile } from './types';

export interface Trace {
  /** Puntos x,y,z seguidos (solo si se piden). */
  pts: number[];
  end: Vec3;
  t: number;
  contact: Contact['kind'] | null;
  pig: number;
}

const ghost: Projectile = {
  id: -1, def: { model: '', speed: 0 }, weapon: null, owner: -1, team: -1, pos: v3(), prev: v3(), vel: v3(), age: 0, fuse: 0,
  rest: false, dead: false, piloted: false, target: -1, apex: 0, bounces: 0, spin: 0, timer: false, delay: 0, main: false,
};

/** Recorre la trayectoria que seguiría un proyectil, con viento, rebotes y mecha, sin tocar la partida. */
export function trace(b: Battle, def: ProjectileDef, o: Vec3, v: Vec3, owner: number, maxT: number, keep = false, dt = 1 / 30): Trace {
  const q = ghost;
  q.def = def; q.owner = owner;
  q.pos.x = o.x; q.pos.y = o.y; q.pos.z = o.z;
  q.vel.x = v.x; q.vel.y = v.y; q.vel.z = v.z;
  q.age = 0; q.rest = false; q.apex = o.y; q.bounces = 0;
  const fuse = def.fuse ?? 99;
  const pts: number[] = keep ? [o.x, o.y, o.z] : [];
  let kind: Contact['kind'] | null = null, pig = -1;
  const lim = b.terrain.half + 45;
  while (q.age < maxT) {
    q.age += dt;
    const c = advance(b, q, dt, true);
    if (keep) pts.push(q.pos.x, q.pos.y, q.pos.z);
    if (c) {
      if (c.kind === 'cerdo' && (def.touchy || def.bounce === undefined)) { kind = 'cerdo'; pig = c.pig; break; }
      if (def.bounce === undefined) { kind = c.kind; pig = c.pig; break; }
      kind = c.kind;
    }
    if (def.burstAt !== undefined && q.vel.y < 0 && q.age > 0.4
      && q.pos.y - Math.max(b.terrain.groundAt(q.pos.x, q.pos.z), b.terrain.water) < def.burstAt) { kind = null; break; }
    if (q.age >= fuse) break;
    if (q.pos.y < -20 || Math.abs(q.pos.x) > lim || Math.abs(q.pos.z) > lim) break;
    if (q.rest) break;
  }
  return { pts, end: { x: q.pos.x, y: q.pos.y, z: q.pos.z }, t: q.age, contact: kind, pig };
}

/** Velocidad necesaria para caer a distancia `d` y altura `h` con una elevación dada. Sin viento. */
export function speedFor(d: number, h: number, pitch: number, g: number): number {
  const c = Math.cos(pitch);
  const k = d * Math.tan(pitch) - h;
  if (k <= 0.01) return Infinity;
  return Math.sqrt((g * d * d) / (2 * c * c * k));
}
