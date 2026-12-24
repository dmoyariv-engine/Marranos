import { aimDir, angleDiff, clamp, dirToYaw, dist2, dist3, TAU, v3, yawToDir, type Vec3 } from '../core/math';
import type { ProjectileDef, WeaponId } from '../data/weapons';
import { G, type Battle } from './battle';
import { damageStructure, explode, hurtPig, launch, ownerOf } from './combat';
import type { Intent, Pig, Projectile } from './types';

export interface SpawnOpts {
  owner?: number; team?: number; weapon?: WeaponId | null; timer?: boolean; delay?: number; main?: boolean; target?: number; piloted?: boolean;
}

export function spawnProjectile(b: Battle, def: ProjectileDef, pos: Vec3, vel: Vec3, o: SpawnOpts = {}): Projectile {
  const q: Projectile = {
    id: b.uid(), def, weapon: o.weapon ?? null, owner: o.owner ?? -1, team: o.team ?? -1,
    pos: { ...pos }, prev: { ...pos }, vel: { ...vel }, age: 0, fuse: def.fuse ?? def.pilot ?? 30,
    rest: false, dead: false, piloted: o.piloted ?? false, target: o.target ?? -1, apex: pos.y, bounces: 0,
    spin: b.rng.range(-1, 1), timer: o.timer ?? false, delay: o.delay ?? 0, main: o.main ?? false,
  };
  b.projectiles.push(q);
  b.emit({ t: 'proyectil', id: q.id, weapon: q.weapon });
  return q;
}

/** Contacto de un proyectil con algo. */
export interface Contact { kind: 'suelo' | 'solido' | 'cerdo' | 'agua'; nx: number; ny: number; nz: number; pig: number; owner: number }

const contact: Contact = { kind: 'suelo', nx: 0, ny: 1, nz: 0, pig: -1, owner: -1 };
const nrm = v3();
const dir = v3();

/**
 * Avanza un proyectil sin efectos: solo movimiento y rebotes. Lo comparten la partida, la guía de puntería y la IA,
 * de modo que lo que se ve antes de disparar es lo que pasa después.
 */
export function advance(b: Battle, q: Projectile, dt: number, ghost: boolean): Contact | null {
  const d = q.def;
  const t = b.terrain;
  q.prev.x = q.pos.x; q.prev.y = q.pos.y; q.prev.z = q.pos.z;
  if (q.rest) {
    const g = b.floorAt(q.pos.x, q.pos.z, q.pos.y);
    if (g < q.pos.y - (d.radius ?? 0.15) - 0.1) q.rest = false; else return null;
  }
  // Aceleración constante e integración exacta: la parábola no depende del paso, así la guía y la IA pueden ir más rápido.
  const wind = d.wind ?? 0;
  const gx = b.wind.x * wind, gy = -G * (d.grav ?? 1), gz = b.wind.z * wind;
  const inWater = q.pos.y < t.water && t.waterDepth(q.pos.x, q.pos.z) > 0.2;
  if (inWater) { const k = Math.exp(-3.2 * dt); q.vel.x *= k; q.vel.y *= Math.exp(-2.2 * dt); q.vel.z *= k; }
  const sp = Math.sqrt(q.vel.x ** 2 + q.vel.y ** 2 + q.vel.z ** 2);
  if (sp > 60) { const k = 60 / sp; q.vel.x *= k; q.vel.y *= k; q.vel.z *= k; }
  const steps = Math.max(1, Math.ceil(((sp + G * dt) * dt) / 0.34));
  const h = dt / steps;
  const r = d.radius ?? 0.15;
  let out: Contact | null = null;
  for (let s = 0; s < steps; s++) {
    const ox = q.pos.x, oy = q.pos.y, oz = q.pos.z;
    q.pos.x += (q.vel.x + gx * h * 0.5) * h; q.pos.y += (q.vel.y + gy * h * 0.5) * h; q.pos.z += (q.vel.z + gz * h * 0.5) * h;
    q.vel.x += gx * h; q.vel.y += gy * h; q.vel.z += gz * h;
    if (q.pos.y > q.apex) q.apex = q.pos.y;

    // Marranos.
    if (q.age > 0.06) {
      for (const p of b.pigs) {
        if (p.dead || p.state === 'vehiculo' || (p.id === q.owner && q.age < 0.35)) continue;
        const cy = clamp(q.pos.y, p.pos.y + 0.35, p.pos.y + 1.1);
        const dx = q.pos.x - p.pos.x, dy = q.pos.y - cy, dz = q.pos.z - p.pos.z;
        const rr = 0.44 + r;
        if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
        const l = Math.hypot(dx, dz) || 1;
        contact.kind = 'cerdo'; contact.pig = p.id; contact.owner = -1;
        contact.nx = dx / l; contact.ny = 0.2; contact.nz = dz / l;
        if (d.bounce === undefined || d.touchy) return contact;
        const vn = q.vel.x * contact.nx + q.vel.z * contact.nz;
        if (vn < 0) { q.vel.x -= contact.nx * vn * 1.3; q.vel.z -= contact.nz * vn * 1.3; }
      }
    }

    // Sólidos.
    const mx = q.pos.x - ox, my = q.pos.y - oy, mz = q.pos.z - oz;
    const ml = Math.sqrt(mx * mx + my * my + mz * mz);
    if (ml > 1e-6) {
      dir.x = mx / ml; dir.y = my / ml; dir.z = mz / ml;
      nrm.x = ox; nrm.y = oy; nrm.z = oz;
      const hit = b.solids.raycast(nrm, dir, ml + r, q.age < 0.35 && q.owner >= 0 ? vehicleOwner(b, q.owner) : -9999);
      if (hit) {
        contact.kind = 'solido'; contact.pig = -1; contact.owner = hit.solid.owner;
        contact.nx = hit.nx; contact.ny = hit.ny; contact.nz = hit.nz;
        const back = Math.max(0, hit.t - r - 0.02);
        q.pos.x = ox + dir.x * back; q.pos.y = oy + dir.y * back; q.pos.z = oz + dir.z * back;
        if (d.bounce === undefined) return contact;
        bounce(q, hit.nx, hit.ny, hit.nz, h);
        if (!ghost && sp > 2.5) b.emit({ t: 'rebote', id: q.id, x: q.pos.x, y: q.pos.y, z: q.pos.z, v: sp, model: d.model });
        out = contact;
        continue;
      }
    }

    // Terreno.
    const g = t.groundAt(q.pos.x, q.pos.z);
    if (q.pos.y - r <= g) {
      t.normalAt(q.pos.x, q.pos.z, nrm);
      contact.kind = 'suelo'; contact.pig = -1; contact.owner = -1;
      contact.nx = nrm.x; contact.ny = nrm.y; contact.nz = nrm.z;
      q.pos.y = g + r;
      if (d.bounce === undefined) return contact;
      const vn = -(q.vel.x * nrm.x + q.vel.y * nrm.y + q.vel.z * nrm.z);
      if (d.roll) roll(q, nrm, h); else bounce(q, nrm.x, nrm.y, nrm.z, h);
      if (!ghost && vn > 2.2) b.emit({ t: 'rebote', id: q.id, x: q.pos.x, y: q.pos.y, z: q.pos.z, v: vn, model: d.model });
      out = contact;
      if (q.rest) break;
    }
  }
  if (!inWater && q.pos.y < t.water && t.waterDepth(q.pos.x, q.pos.z) > 0.4) {
    if (!ghost) b.emit({ t: 'chapoteo', x: q.pos.x, y: t.water, z: q.pos.z, big: 0.5 });
    if (d.bounce === undefined && !d.roll) {
      contact.kind = 'agua'; contact.pig = -1; contact.owner = -1; contact.nx = 0; contact.ny = 1; contact.nz = 0;
      return contact;
    }
  }
  return out;
}

const vehicleOwner = (b: Battle, pig: number): number => {
  const v = b.pigs[pig]?.vehicle ?? -1;
  return v >= 0 ? -2 - v : -9999;
};

function bounce(q: Projectile, nx: number, ny: number, nz: number, h: number): void {
  const e = q.def.bounce ?? 0;
  const vn = q.vel.x * nx + q.vel.y * ny + q.vel.z * nz;
  if (vn >= 0) return;
  const k = vn < -1.6 ? 1 + e : 1;
  q.vel.x -= nx * vn * k; q.vel.y -= ny * vn * k; q.vel.z -= nz * vn * k;
  const f = vn < -1.6 ? 1 - (q.def.friction ?? 0.4) * 0.55 : 1 - Math.min(1, (q.def.friction ?? 0.4) * 14 * h);
  q.vel.x *= f; q.vel.z *= f;
  q.bounces++;
  if (ny > 0.55 && Math.hypot(q.vel.x, q.vel.y, q.vel.z) < 0.7) {
    q.rest = true;
    q.vel.x = q.vel.y = q.vel.z = 0;
  }
}

/** Rodar: conserva la velocidad y acelera cuesta abajo. */
function roll(q: Projectile, n: Vec3, h: number): void {
  const vn = q.vel.x * n.x + q.vel.y * n.y + q.vel.z * n.z;
  if (vn < 0) {
    const k = vn < -2.5 ? 1 + (q.def.bounce ?? 0) : 1;
    q.vel.x -= n.x * vn * k; q.vel.y -= n.y * vn * k; q.vel.z -= n.z * vn * k;
  }
  const f = Math.exp(-0.42 * h);
  q.vel.x = q.vel.x * f + n.x * G * 0.75 * h;
  q.vel.z = q.vel.z * f + n.z * G * 0.75 * h;
  const s = Math.hypot(q.vel.x, q.vel.z);
  if (s > 15) { q.vel.x *= 15 / s; q.vel.z *= 15 / s; }
}

export function stepProjectiles(b: Battle, dt: number, it: Intent | null): void {
  for (let i = 0; i < b.projectiles.length; i++) {
    const q = b.projectiles[i]!;
    if (q.dead) continue;
    if (q.delay > 0) { q.delay -= dt; continue; }
    q.age += dt;
    q.fuse -= dt;
    if (q.piloted) steerPilot(b, q, dt, it);
    else if (q.def.seek) steerSeek(b, q, dt);
    const c = advance(b, q, dt, false);
    const t = b.terrain;
    if (Math.abs(q.pos.x) > t.half + 60 || Math.abs(q.pos.z) > t.half + 60 || q.pos.y < -30) { q.dead = true; continue; }
    if (c) {
      if (c.kind === 'cerdo' && q.def.touchy) { detonate(b, q, c); continue; }
      if (q.def.bounce === undefined) { detonate(b, q, c); continue; }
    }
    if (q.def.burstAt !== undefined && q.vel.y < 0 && q.age > 0.4) {
      const g = Math.max(t.groundAt(q.pos.x, q.pos.z), t.water);
      if (q.pos.y - g < q.def.burstAt) { detonate(b, q, null); continue; }
    }
    if (q.fuse <= 0) detonate(b, q, null);
  }
  if (b.projectiles.length > 40 && b.projectiles.every((q) => q.dead)) b.projectiles.length = 0;
}

function steerPilot(b: Battle, q: Projectile, dt: number, it: Intent | null): void {
  const sp = q.def.speed * (1 + Math.min(0.5, q.age * 0.12));
  let yaw = dirToYaw(q.vel.x, q.vel.z);
  let pitch = Math.asin(clamp(q.vel.y / (Math.hypot(q.vel.x, q.vel.y, q.vel.z) || 1), -1, 1));
  if (it) {
    yaw += clamp(angleDiff(yaw, it.yaw), -2.5 * dt, 2.5 * dt);
    pitch += clamp(it.pitch - pitch, -2.1 * dt, 2.1 * dt);
    if (it.fire && !b.fireHeld && q.age > 0.4) q.fuse = 0;
    b.fireHeld = it.fire;
  }
  aimDir(yaw, pitch, q.vel);
  q.vel.x *= sp; q.vel.y *= sp; q.vel.z *= sp;
}

function steerSeek(b: Battle, q: Projectile, dt: number): void {
  const target = q.target >= 0 ? b.pigs[q.target]! : null;
  const sp = q.def.speed;
  if (target && !target.dead && q.age > 0.35) {
    const tx = target.pos.x - q.pos.x, tz = target.pos.z - q.pos.z;
    const flat = Math.hypot(tx, tz);
    // Sube para librar obstáculos y pica al acercarse.
    const ahead = b.floorAt(q.pos.x + (q.vel.x / sp) * 5, q.pos.z + (q.vel.z / sp) * 5, 90);
    const climb = flat > 9 ? Math.max(target.pos.y + 5, ahead + 3.5) : target.pos.y + 0.6;
    const ty = climb - q.pos.y;
    const l = Math.hypot(tx, ty, tz) || 1;
    const k = Math.min(1, q.def.seek! * dt);
    q.vel.x += ((tx / l) * sp - q.vel.x) * k;
    q.vel.y += ((ty / l) * sp - q.vel.y) * k;
    q.vel.z += ((tz / l) * sp - q.vel.z) * k;
  }
  const l = Math.hypot(q.vel.x, q.vel.y, q.vel.z) || 1;
  q.vel.x *= sp / l; q.vel.y *= sp / l; q.vel.z *= sp / l;
}

/** Explota, cura, siembra minas o se divide, según la definición. */
export function detonate(b: Battle, q: Projectile, c: Contact | null): void {
  if (q.dead) return;
  q.dead = true;
  const d = q.def;
  const nx = c?.nx ?? 0, ny = c?.ny ?? 1, nz = c?.nz ?? 0;
  const x = q.pos.x + nx * 0.12, y = q.pos.y + ny * 0.12, z = q.pos.z + nz * 0.12;
  if (d.model === 'mina' && !d.boom) {
    if (b.terrain.inside(x, z, 1) && b.terrain.waterDepth(x, z) < 0.6) b.addMine(x, z, q.team, false, q.owner);
    return;
  }
  if (d.heal) {
    const by = q.owner >= 0 ? b.pigs[q.owner]! : null;
    for (const p of b.pigs) {
      if (!p.dead && dist3(p.pos, q.pos) < d.heal.r + 0.5) b.heal(p, d.heal.hp, by);
    }
    b.emit({ t: 'explosion', x, y, z, r: d.heal.r, kind: 'gas', dmg: 0, status: 'cura', water: false, surf: 0 });
    return;
  }
  if (d.boom && !(d.burstAt !== undefined && !c)) {
    explode(b, {
      x, y, z, def: d.boom, by: q.owner, cause: q.def.boom?.kind === 'fuego' ? 'fuego' : 'explosion',
      ...(q.weapon ? { weapon: q.weapon } : {}),
    });
  } else if (d.burstAt !== undefined && !c) {
    b.emit({ t: 'explosion', x, y, z, r: 1.6, kind: 'embutido', dmg: 0, water: false, surf: 0 });
  }
  if (d.split) {
    const s = d.split;
    for (let k = 0; k < s.n; k++) {
      const a = (k / s.n) * TAU + b.rng.range(-0.4, 0.4);
      const m = s.spread * Math.sqrt(b.rng.range(0.08, 1));
      const carry = d.burstAt !== undefined ? 0.3 : 0.1;
      spawnProjectile(b, s.def, { x, y: y + 0.15, z }, {
        x: Math.cos(a) * m + q.vel.x * carry + nx * 2, y: s.up * b.rng.range(0.55, 1), z: Math.sin(a) * m + q.vel.z * carry + nz * 2,
      }, { owner: q.owner, team: q.team, weapon: q.weapon, main: q.main });
    }
  }
}

/** Jabalíes en estampida: corren en línea recta y se llevan todo por delante. */
export function spawnStampede(b: Battle, x: number, z: number, yaw: number, owner: number): void {
  const f = yawToDir(yaw);
  const len = 30;
  for (let k = 0; k < 9; k++) {
    const side = b.rng.range(-3.2, 3.2);
    const px = x - f.x * len * 0.5 + f.z * side, pz = z - f.z * len * 0.5 - f.x * side;
    b.boars.push({ id: b.uid(), x: px, y: b.floorAt(px, pz), z: pz, yaw, left: len, delay: k * 0.14 + b.rng.range(0, 0.1), hit: [owner] });
  }
}

export function stepBoars(b: Battle, dt: number): void {
  if (!b.boars.length) return;
  for (const o of b.boars) {
    if (o.delay > 0) { o.delay -= dt; continue; }
    const f = yawToDir(o.yaw);
    const v = 13 * dt;
    o.x += f.x * v; o.z += f.z * v; o.left -= v;
    o.y = Math.max(b.terrain.groundAt(o.x, o.z), b.terrain.water - 0.3);
    if (Math.floor(o.left * 1.4) !== Math.floor((o.left + v) * 1.4)) b.emit({ t: 'paso', pig: -1, surf: 2, x: o.x, y: o.y, z: o.z });
    for (const p of b.pigs) {
      if (p.dead || o.hit.includes(p.id) || dist2(p.pos.x, p.pos.z, o.x, o.z) > 1.1 || Math.abs(p.pos.y - o.y) > 1.6) continue;
      o.hit.push(p.id);
      hurtPig(b, p, 12, { by: o.hit[0]!, cause: 'atropello' });
      launch(b, p, f.x * 7.5 + b.rng.range(-2, 2), 5.5, f.z * 7.5 + b.rng.range(-2, 2));
    }
    if (b.tick % 5 === 0) {
      for (const s of b.solids.near(o.x, o.z, 0.8)) {
        const own = ownerOf(b, s.owner);
        if (own.s && !own.s.dead && own.s.maxHp > 0 && own.s.maxHp < 60 && dist2(s.x, s.z, o.x, o.z) < 1.6) {
          const target = own.s;
          b.later(0, () => damageStructure(b, target, 40, o.hit[0]!));
        }
      }
    }
  }
  for (let i = b.boars.length - 1; i >= 0; i--) if (b.boars[i]!.left <= 0) b.boars.splice(i, 1);
}

export function muzzleOf(b: Battle, p: Pig, yaw: number, pitch: number): Vec3 {
  const d = aimDir(yaw, pitch);
  const o = v3(p.pos.x, p.pos.y + 1, p.pos.z);
  const hit = b.solids.raycast(o, d, 0.75, vehicleOwner(b, p.id));
  const f = hit ? Math.max(0, hit.t - 0.12) : 0.62;
  return { x: o.x + d.x * f, y: o.y + d.y * f, z: o.z + d.z * f };
}
