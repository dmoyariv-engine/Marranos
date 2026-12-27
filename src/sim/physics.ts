import { angleDiff, clamp, dist2, TAU, turnToward, dirToYaw } from '../core/math';
import { CLASSES } from '../data/classes';
import { prop } from '../data/props';
import { G, PIG_H, PIG_R, type Battle } from './battle';
import { hurtPig, launch } from './combat';
import { Surf, SURF_SPEED } from './terrain';
import type { Intent, Pig, PropSpawn, Structure } from './types';

const STEP = 0.5;
const RUN = 5.3;
const SWIM = 2.7;
const FALL_SAFE = 12.6;

export function placeStructure(b: Battle, p: PropSpawn): Structure {
  const d = prop(p.prop);
  const id = b.structures.length, hp = (p.hp ?? d.hp) * (p.scale > 1.05 ? p.scale : 1);
  const s: Structure = {
    id, prop: p.prop, x: p.x, y: p.y ?? footing(b, p.x, p.z, d.r * p.scale * 0.55), z: p.z, yaw: p.yaw, scale: p.scale, seed: p.seed,
    hp, maxHp: hp, dead: false, solids: [], tag: p.tag ?? '', fire: -99,
  };
  const c = Math.cos(p.yaw), sn = Math.sin(p.yaw);
  for (const q of d.solids) {
    const k = p.scale;
    const lx = q.x * k, lz = q.z * k;
    s.solids.push(b.solids.add({
      kind: q.k, x: p.x + lx * c + lz * sn, y: s.y + q.y * k, z: p.z - lx * sn + lz * c,
      hx: q.hx * k, hz: q.hz * k, h: q.h * k, rise: (q.rise ?? 0) * k, top: q.top ?? 'plano', yaw: p.yaw + (q.yaw ?? 0),
      owner: id, pass: q.pass ?? false, shootThrough: q.shootThrough ?? false,
    }).id);
  }
  b.structures.push(s);
  if (d.anchor) {
    // El suelo bajo los edificios grandes aguanta: así no quedan flotando.
    const t = b.terrain, r = d.r * p.scale * 0.9;
    for (let j = t.vi(p.z - r); j <= t.vi(p.z + r); j++) {
      for (let i = t.vi(p.x - r); i <= t.vi(p.x + r); i++) {
        if (dist2(t.vx(i), t.vx(j), p.x, p.z) < r) t.hard[t.idx(i, j)] = 255;
      }
    }
  }
  return s;
}

/** Altura media del suelo bajo la huella de un objeto. */
function footing(b: Battle, x: number, z: number, r: number): number {
  const t = b.terrain;
  return (t.heightAt(x, z) * 2 + t.heightAt(x + r, z) + t.heightAt(x - r, z) + t.heightAt(x, z + r) + t.heightAt(x, z - r)) / 6;
}

const seen = new WeakMap<Battle, number>();

/** Si el suelo cede, lo que hay encima baja con él. */
export function stepStructures(b: Battle): void {
  const v = b.terrain.version;
  if (seen.get(b) === v) return;
  const first = !seen.has(b);
  seen.set(b, v);
  if (first) return;
  for (const s of b.structures) {
    if (s.dead) continue;
    const d = prop(s.prop);
    if (d.fixed || d.anchor) continue;
    const y = footing(b, s.x, s.z, d.r * s.scale * 0.55);
    if (y > s.y - 0.04) continue;
    const dy = y - s.y;
    s.y = y;
    for (const id of s.solids) {
      const q = b.solids.list[id];
      if (q) q.y += dy;
    }
    b.solids.version++;
    b.emit({ t: 'cruje', id: s.id, n: -dy });
  }
}

/** Rumbo a la orilla más cercana, o null si no hay tierra a la vista. */
export function shoreDir(b: Battle, x: number, z: number): { x: number; z: number; d: number } | null {
  const t = b.terrain;
  let best: { x: number; z: number; d: number } | null = null, soft = false;
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * TAU, cx = Math.cos(a), cz = Math.sin(a);
    const max = best && soft ? best.d : 60;
    for (let d = 0.8; d < max; d += 0.8) {
      const px = x + cx * d, pz = z + cz * d;
      if (!t.inside(px, pz, 1)) break;
      if (t.waterDepth(px, pz) >= 0.35) continue;
      // Mejor una playa que un talud del que se resbala, aunque pille algo más lejos.
      const easy = t.slopeAt(px, pz) < 1 && t.slopeAt(px + cx * 0.8, pz + cz * 0.8) < 1;
      if (easy ? !soft || !best || d < best.d : !soft && (!best || d < best.d)) { best = { x: cx, z: cz, d }; soft = easy; }
      if (easy) break;
    }
  }
  return best;
}

export function stepPigs(b: Battle, dt: number, it: Intent | null): void {
  const key = b.terrain.version * 4099 + b.solids.version;
  for (const p of b.pigs) {
    if (p.dead) continue;
    p.stateT += dt;
    if (p.state === 'vehiculo') {
      const v = b.vehicles[p.vehicle]!;
      p.pos.x = v.pos.x; p.pos.y = v.pos.y; p.pos.z = v.pos.z; p.yaw = v.turret;
      continue;
    }
    const ctrl = p.id === b.active && it ? it : null;
    if (p.burn > 0) {
      p.burn -= dt; p.burnTick -= dt;
      if (p.state === 'nadando') p.burn = 0;
      else if (p.burnTick <= 0) { p.burnTick = 0.8; hurtPig(b, p, 4, { by: p.attacker, cause: 'fuego' }); }
    }
    if (p.panic > 0) p.panic -= dt;
    const quiet = !ctrl && p.panic <= 0 && p.burn <= 0;
    if (quiet && p.state === 'pie' && p.onGround && p.restKey === key && p.id !== b.active) { p.speed = 0; continue; }
    switch (p.state) {
      case 'volando': tumble(b, p, dt); break;
      case 'levantando':
        if (p.dying) { p.state = 'pie'; break; }
        if (p.stateT > 0.65) { p.state = 'pie'; p.stateT = 0; }
        settleY(b, p, dt);
        break;
      case 'nadando': swim(b, p, dt, ctrl); break;
      case 'paracaidas': chute(b, p, dt, ctrl); break;
      default: walk(b, p, dt, ctrl);
    }
    if (p.dead) continue;
    if (quiet && p.state === 'pie' && p.onGround && Math.abs(p.vel.x) + Math.abs(p.vel.z) < 0.05) p.restKey = key;
    else p.restKey = -1;
    bounds(b, p);
  }
}

function bounds(b: Battle, p: Pig): void {
  const t = b.terrain;
  if (t.edge === 'vacio') {
    if (p.pos.y < -24) b.kill(p, 'vacio', false);
    return;
  }
  if (!t.inside(p.pos.x, p.pos.z, 0.5) && p.pos.y < t.water + 0.3) {
    b.emit({ t: 'tiburon', x: p.pos.x, z: p.pos.z, pig: p.id });
    b.kill(p, 'tiburon', false);
  }
}

function settleY(b: Battle, p: Pig, dt: number): void {
  const g = b.floorAt(p.pos.x, p.pos.z, p.pos.y);
  if (p.pos.y > g + 0.02) { p.vel.y -= G * dt; p.pos.y = Math.max(g, p.pos.y + p.vel.y * dt); } else { p.pos.y = g; p.vel.y = 0; }
}

function walk(b: Battle, p: Pig, dt: number, ctrl: Intent | null): void {
  const t = b.terrain;
  const cls = CLASSES[p.cls];
  const mad = p.panic > 0 || p.burn > 0;
  let tx = 0, tz = 0, wantJump = false;
  const surf = t.surfAt(p.pos.x, p.pos.z);
  if (!p.dying) {
    if (mad) {
      p.panicYaw += (b.rng.next() - 0.5) * 9 * dt;
      if (b.rng.chance(0.012)) p.panicYaw += b.rng.range(-1.6, 1.6);
      const s = RUN * 1.18;
      tx = -Math.sin(p.panicYaw) * s; tz = -Math.cos(p.panicYaw) * s;
      p.yaw = turnToward(p.yaw, p.panicYaw, 12 * dt);
      wantJump = b.rng.chance(0.008);
    } else if (ctrl) {
      let m = Math.hypot(ctrl.mx, ctrl.mz);
      const k = m > 1 ? 1 / m : 1;
      m = Math.min(1, m);
      const s = RUN * (cls.speed ?? 1) * (p.trait === 'ligero' ? 1.12 : 1) * (p.onGround ? SURF_SPEED[surf]! : 1) * (p.carry ? 0.8 : 1);
      tx = ctrl.mx * k * s; tz = ctrl.mz * k * s;
      if (m > 0.08) {
        p.yaw = turnToward(p.yaw, dirToYaw(ctrl.mx, ctrl.mz), 13 * dt);
        if (p.hidden) { p.hidden = false; b.emit({ t: 'estado', pig: p.id, s: 'visible' }); }
      } else p.yaw = turnToward(p.yaw, ctrl.yaw, 11 * dt);
      p.pitch = ctrl.pitch;
      wantJump = ctrl.jump && !b.jumpHeld;
      b.jumpHeld = ctrl.jump;
    }
  }

  const ice = surf === Surf.Hielo && p.onGround;
  const acc = (p.onGround ? (ice ? 7 : 42) : p.jet > 0 ? 16 : 9) * dt;
  const ax = tx - p.vel.x, az = tz - p.vel.z, al = Math.hypot(ax, az);
  if (al > acc) { p.vel.x += (ax / al) * acc; p.vel.z += (az / al) * acc; } else { p.vel.x = tx; p.vel.z = tz; }

  if (p.onGround) {
    if (wantJump) {
      p.vel.y = 7.4; p.onGround = false; p.state = 'aire'; p.stateT = 0;
      b.emit({ t: 'salto', pig: p.id });
    } else {
      // Las cuestas muy empinadas resbalan y no se suben.
      const e = 0.35;
      const gx = (t.heightAt(p.pos.x + e, p.pos.z) - t.heightAt(p.pos.x - e, p.pos.z)) / (2 * e);
      const gz = (t.heightAt(p.pos.x, p.pos.z + e) - t.heightAt(p.pos.x, p.pos.z - e)) / (2 * e);
      const sl = Math.hypot(gx, gz);
      const onTerrain = p.pos.y < t.heightAt(p.pos.x, p.pos.z) + 0.15;
      if (onTerrain && sl > 1.05) {
        const up = (p.vel.x * gx + p.vel.z * gz) / sl;
        const over = clamp((sl - 1.05) / 0.5, 0, 1);
        if (up > 0) { p.vel.x -= (gx / sl) * up * over; p.vel.z -= (gz / sl) * up * over; }
        if (sl > 1.35) { p.vel.x -= (gx / sl) * 5 * over * dt * 10; p.vel.z -= (gz / sl) * 5 * over * dt * 10; }
      } else if (onTerrain && sl > 0.25) {
        const up = (p.vel.x * gx + p.vel.z * gz) / sl;
        const brake = 1 - clamp(up / RUN, 0, 1) * clamp((sl - 0.25) * 0.42, 0, 0.45);
        p.pos.x += p.vel.x * (brake - 1) * dt; p.pos.z += p.vel.z * (brake - 1) * dt;
      }
    }
  } else if (p.id === b.active && p.jet > 0 && ctrl?.jump) {
    p.vel.y = Math.min(6.2, p.vel.y + 34 * dt);
    p.jet -= dt;
    b.jetting = true;
  } else b.jetting = false;

  const px = p.pos.x, pz = p.pos.z;
  p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt;
  const hit = b.solids.push(p.pos, PIG_R, PIG_H, p.onGround ? STEP : 0.25);
  if (hit) {
    const vn = p.vel.x * hit.x + p.vel.z * hit.z;
    if (vn < 0) { p.vel.x -= hit.x * vn; p.vel.z -= hit.z * vn; }
    if (mad) p.panicYaw = dirToYaw(hit.x, hit.z) + b.rng.range(-0.9, 0.9);
  }
  bump(b, p, mad);

  const g = b.floorAt(p.pos.x, p.pos.z, p.pos.y);
  if (p.onGround) {
    if (g < p.pos.y - 0.5) { p.onGround = false; p.state = 'aire'; p.stateT = 0; p.vel.y = 0; } else { p.pos.y = g; p.vel.y = 0; }
  } else {
    p.vel.y -= G * dt;
    p.pos.y += p.vel.y * dt;
    if (p.pos.y <= g && p.vel.y <= 0) land(b, p, g);
  }
  p.speed = p.onGround ? Math.hypot(p.pos.x - px, p.pos.z - pz) / dt : 0;
  if (p.onGround && p.speed > 1 && Math.floor(p.stateT / 0.3) !== Math.floor((p.stateT - dt) / 0.3)) {
    b.emit({ t: 'paso', pig: p.id, surf, x: p.pos.x, y: p.pos.y, z: p.pos.z });
  }
  water(b, p);
}

function land(b: Battle, p: Pig, g: number): void {
  const v = -p.vel.y;
  p.pos.y = g; p.vel.y = 0; p.onGround = true;
  p.state = 'pie'; p.stateT = 0;
  if (v > 5) b.emit({ t: 'cae', pig: p.id, v });
  fallHurt(b, p, v);
}

function fallHurt(b: Battle, p: Pig, v: number): void {
  if (b.opt.fallDamage === false || CLASSES[p.cls].soft || v < FALL_SAFE) return;
  hurtPig(b, p, (v - FALL_SAFE) * 4 * (p.trait === 'gomoso' ? 0.5 : 1), { by: p.attacker, cause: 'caida' });
}

/** Choque con otros marranos: el activo no los atraviesa; un loco se los lleva por delante. */
function bump(b: Battle, p: Pig, mad: boolean): void {
  if (p.id !== b.active && !mad) return;
  for (const q of b.pigs) {
    if (q === p || q.dead || q.state === 'vehiculo' || Math.abs(q.pos.y - p.pos.y) > 1.2) continue;
    const dx = p.pos.x - q.pos.x, dz = p.pos.z - q.pos.z;
    const d = Math.hypot(dx, dz);
    // Basta con acercarse para desatarlo, aunque esté en una jaula.
    if (q.captive && !mad && d < 1.95 && b.allied(p, q)) { b.director.rescue(q, p); continue; }
    if (d >= PIG_R * 1.9) continue;
    const k = d > 1e-3 ? 1 / d : 0;
    p.pos.x = q.pos.x + (k ? dx * k : 1) * PIG_R * 1.9;
    p.pos.z = q.pos.z + dz * k * PIG_R * 1.9;
    if (mad) {
      hurtPig(b, q, 5, { by: p.attacker, cause: 'golpe' });
      launch(b, q, -dx * k * 5, 3.4, -dz * k * 5);
      p.panicYaw += 2.2;
    }
  }
}

function water(b: Battle, p: Pig): void {
  const t = b.terrain;
  if (p.pos.y > t.water - 0.8 || t.water - t.groundAt(p.pos.x, p.pos.z) < 1) return;
  if (!t.inside(p.pos.x, p.pos.z) && t.edge === 'vacio') return;
  if (b.map.waterKind === 'lava') {
    b.emit({ t: 'chapoteo', x: p.pos.x, y: t.water, z: p.pos.z, big: 1.2 });
    if (p.dying) { b.kill(p, 'lava', false); return; }
    hurtPig(b, p, 35, { by: p.attacker, cause: 'lava' });
    const s = shoreDir(b, p.pos.x, p.pos.z);
    p.pos.y = t.water;
    p.vel.x = 0; p.vel.z = 0; p.vel.y = 0;
    if (s) { const k = clamp(s.d * 1.1, 4, 14); launch(b, p, s.x * k, 11, s.z * k); } else b.kill(p, 'lava', false);
    return;
  }
  p.state = 'nadando'; p.stateT = 0; p.swimT = 0; p.swimAcc = 0; p.onGround = false;
  p.burn = 0;
  p.vel.x *= 0.3; p.vel.z *= 0.3; p.vel.y *= 0.3;
  b.emit({ t: 'chapoteo', x: p.pos.x, y: t.water, z: p.pos.z, big: 1 });
  b.emit({ t: 'voz', pig: p.id, cat: 'agua' });
  if ((b.map.waterKind === 'caldo' || b.map.waterKind === 'pantano') && p.poison === 0 && !p.dying) {
    p.poison = 3;
    b.emit({ t: 'estado', pig: p.id, s: 'veneno' });
  }
}

/** Altura sobre el agua a la que llega un marrano a nado para trepar. */
export const CLIMB = 1.35;

function swim(b: Battle, p: Pig, dt: number, ctrl: Intent | null): void {
  const t = b.terrain;
  const safe = CLASSES[p.cls].swimmer === true || p.trait === 'nadador';
  let dx = 0, dz = 0, v = SWIM;
  if (p.dying) { b.kill(p, 'agua', false); return; }
  if (ctrl) {
    const m = Math.hypot(ctrl.mx, ctrl.mz);
    if (m > 0.08) { dx = ctrl.mx / Math.max(1, m); dz = ctrl.mz / Math.max(1, m); p.yaw = turnToward(p.yaw, dirToYaw(dx, dz), 6 * dt); }
    p.pitch = ctrl.pitch;
  } else {
    // Ya en la orilla no se cambia de idea: cuesta arriba hasta donde se pueda estar de pie.
    if (p.panicYaw === 0 || (t.waterDepth(p.pos.x, p.pos.z) > 0.5 && Math.floor(p.stateT * 2) !== Math.floor((p.stateT - dt) * 2))) {
      const s = shoreDir(b, p.pos.x, p.pos.z);
      if (!s) { b.kill(p, 'agua', false); return; }
      p.panicYaw = dirToYaw(s.x, s.z);
    }
    dx = -Math.sin(p.panicYaw); dz = -Math.cos(p.panicYaw);
    v = SWIM * 1.35;
    p.yaw = turnToward(p.yaw, p.panicYaw, 6 * dt);
  }
  p.vel.x += (dx * v - p.vel.x) * Math.min(1, 6 * dt);
  p.vel.z += (dz * v - p.vel.z) * Math.min(1, 6 * dt);
  p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt;
  b.solids.push(p.pos, PIG_R, PIG_H, 0.2);
  p.speed = Math.hypot(p.vel.x, p.vel.z);
  const float = t.water - 0.72;
  p.vel.y += (float - p.pos.y) * 30 * dt - p.vel.y * 6 * dt;
  p.pos.y += p.vel.y * dt;
  p.swimT += dt;
  p.swimAcc += dt;
  if (p.swimAcc >= 1) {
    p.swimAcc -= 1;
    if (!safe && t.waterDepth(p.pos.x, p.pos.z) > 0.5) {
      const n = ctrl ? (p.swimT < 3.1 ? 2 : Math.min(12, 2 + (p.swimT - 3) * 2.5)) : 5;
      hurtPig(b, p, n, { by: p.attacker, cause: 'agua' });
      if (p.dying) { b.kill(p, 'agua', false); return; }
    }
  }
  // Contra un muelle o un puente bajo se trepa a pulso; debajo de él, no.
  if (ctrl && (dx || dz)) {
    const m = Math.hypot(dx, dz), ax = p.pos.x + (dx / m) * 0.8, az = p.pos.z + (dz / m) * 0.8, top = b.solids.supportAt(ax, az, t.water, CLIMB, 0.05);
    if (top > t.water - 0.3 && b.solids.supportAt(p.pos.x, p.pos.z, t.water, CLIMB + 1, -0.1) === -Infinity && b.solids.free(ax, top, az, PIG_R, PIG_H, 0.1)) {
      p.vel.y = Math.sqrt(2 * G * (top - p.pos.y + 0.3)); p.vel.x = (dx / m) * 2.6; p.vel.z = (dz / m) * 2.6;
      p.state = 'aire'; p.stateT = 0; p.onGround = false; p.panicYaw = 0;
      b.emit({ t: 'salto', pig: p.id }); b.emit({ t: 'chapoteo', x: p.pos.x, y: t.water, z: p.pos.z, big: 0.5 });
      return;
    }
  }
  // El que lleva los mandos hace pie enseguida; los demás salen a gatas hasta un sitio del que no se resbale.
  const deep = t.water - t.groundAt(p.pos.x, p.pos.z);
  if (deep < (ctrl ? 0.85 : 0.3) && (ctrl || t.slopeAt(p.pos.x, p.pos.z) < 1.1 || p.swimT > 14)) {
    p.state = 'pie'; p.stateT = 0; p.onGround = true; p.vel.y = 0;
    p.panicYaw = 0;
    p.pos.y = Math.max(p.pos.y, t.heightAt(p.pos.x, p.pos.z));
  } else if (deep < 0.72) p.pos.y = Math.max(p.pos.y, t.water - deep);
}

function chute(b: Battle, p: Pig, dt: number, ctrl: Intent | null): void {
  p.vel.y = -4.6;
  p.vel.x = b.wind.x * 0.12 + (ctrl ? ctrl.mx * 2 : 0);
  p.vel.z = b.wind.z * 0.12 + (ctrl ? ctrl.mz * 2 : 0);
  p.pos.x += p.vel.x * dt; p.pos.y += p.vel.y * dt; p.pos.z += p.vel.z * dt;
  const g = b.floorAt(p.pos.x, p.pos.z, p.pos.y);
  if (p.pos.y <= g) {
    p.pos.y = g; p.state = 'pie'; p.stateT = 0; p.onGround = true;
    p.vel.x = p.vel.y = p.vel.z = 0;
    b.emit({ t: 'cae', pig: p.id, v: 4 });
  }
  water(b, p);
}

function tumble(b: Battle, p: Pig, dt: number): void {
  const t = b.terrain;
  const bounce = p.trait === 'gomoso' ? 0.62 : 0.38;
  p.vel.y -= G * dt;
  const sp = Math.sqrt(p.vel.x ** 2 + p.vel.y ** 2 + p.vel.z ** 2);
  const n = Math.max(1, Math.ceil((sp * dt) / 0.3));
  const h = dt / n;
  let grounded = false;
  for (let k = 0; k < n; k++) {
    p.pos.x += p.vel.x * h; p.pos.y += p.vel.y * h; p.pos.z += p.vel.z * h;
    const hit = b.solids.push(p.pos, PIG_R, 0.9, 0.1);
    if (hit) {
      const vn = p.vel.x * hit.x + p.vel.z * hit.z;
      if (vn < 0) {
        if (vn < -6) { hurtPig(b, p, (-vn - 5) * 1.2, { by: p.attacker, cause: 'golpe' }); b.emit({ t: 'cae', pig: p.id, v: -vn }); }
        p.vel.x -= hit.x * vn * (1 + bounce); p.vel.z -= hit.z * vn * (1 + bounce);
      }
    }
    const g = b.floorAt(p.pos.x, p.pos.z, p.pos.y);
    if (p.pos.y <= g) {
      grounded = true;
      p.pos.y = g;
      const nrm = t.normalAt(p.pos.x, p.pos.z, { x: 0, y: 1, z: 0 });
      const flat = g > t.heightAt(p.pos.x, p.pos.z) + 0.1;
      const nx = flat ? 0 : nrm.x, ny = flat ? 1 : nrm.y, nz = flat ? 0 : nrm.z;
      const vn = p.vel.x * nx + p.vel.y * ny + p.vel.z * nz;
      if (vn < 0) {
        if (vn < -3) b.emit({ t: 'cae', pig: p.id, v: -vn });
        fallHurt(b, p, -vn);
        const e = vn < -2.5 ? 1 + bounce : 1;
        p.vel.x -= nx * vn * e; p.vel.y -= ny * vn * e; p.vel.z -= nz * vn * e;
        const ice = t.surfAt(p.pos.x, p.pos.z) === Surf.Hielo;
        const fr = vn < -2.5 ? (ice ? 0.95 : 0.72) : 1 - Math.min(1, (ice ? 0.8 : 5.5) * h);
        p.vel.x *= fr; p.vel.z *= fr;
      }
    }
  }
  // Un marrano volador es un bolo.
  if (sp > 6 && p.stateT > 0.12) {
    for (const q of b.pigs) {
      if (q === p || q.dead || (q.state !== 'pie' && q.state !== 'aire')) continue;
      if (Math.abs(q.pos.y - p.pos.y) > 1.1 || dist2(q.pos.x, q.pos.z, p.pos.x, p.pos.z) > 0.85) continue;
      hurtPig(b, q, 5, { by: p.attacker, cause: 'golpe' });
      launch(b, q, p.vel.x * 0.55, 3.2, p.vel.z * 0.55);
      p.vel.x *= 0.5; p.vel.z *= 0.5;
      break;
    }
  }
  p.speed = Math.hypot(p.vel.x, p.vel.z);
  p.yaw += angleDiff(p.yaw, dirToYaw(p.vel.x, p.vel.z)) * Math.min(1, dt * 4);
  if (grounded && Math.sqrt(p.vel.x ** 2 + p.vel.y ** 2 + p.vel.z ** 2) < 1.3) {
    p.vel.x = p.vel.y = p.vel.z = 0;
    p.onGround = true;
    p.state = p.dying ? 'pie' : 'levantando';
    p.stateT = 0;
  } else if (p.stateT > 9) { p.state = 'pie'; p.onGround = true; p.vel.x = p.vel.z = 0; }
  water(b, p);
}
