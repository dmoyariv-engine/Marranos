import * as THREE from 'three';
import { angleDiff, clamp, damp, dirToYaw, lerp, smoothstep, TAU, type Vec3 } from '../core/math';
import type { Battle } from '../sim/battle';

/** Qué está mirando la cámara. */
export type Shot =
  /** Detrás de un marrano: la manejan el jugador o la propia IA. */
  | { k: 'cerdo'; id: number }
  /** Persigue un proyectil. */
  | { k: 'bala'; id: number }
  /** Se planta frente a un punto que puede moverse. */
  | { k: 'punto'; at: () => Vec3 | null; dist: number; up?: number; spin?: number;
      /** Lado preferido desde el que mirar (yaw del que posa). */
      face?: number }
  /** Mapa desde arriba. */
  | { k: 'mapa' }
  /** Recorrido escrito a mano. */
  | { k: 'cine'; f: (t: number, p: THREE.Vector3, look: THREE.Vector3) => number | void };

const UP = new THREE.Vector3(0, 1, 0);
const side = new THREE.Vector3(), over = new THREE.Vector3(), ray = new THREE.Vector3();
const m4 = new THREE.Matrix4(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Cámara de toda la partida. Cada plano calcula su sitio y el paso de uno a otro se funde solo. */
export class CameraRig {
  shot: Shot = { k: 'cine', f: () => 58 };
  /** Mira del jugador, compartida con el arma. */
  yaw = 0; pitch = 0.05;
  /** El plano sigue por su cuenta a quien juega (IA). */
  auto = false;
  /** El arma describe un arco: la cámara no sube con la mira, para no perder el suelo de vista. */
  lob = 0;
  /** 0-1: apuntando con zum. Con mira telescópica, aumentos. */
  zoom = 0; scope = 0;
  dist = 5.6;
  size = 1;
  shakeK = 0;
  /** Vibración de cámara, 0-1 según opciones. */
  shakeMul = 1;
  fov = 58;
  /** Mapa: centro, altura y giro. */
  readonly map = { x: 0, z: 0, h: 60, yaw: 0, tilt: 1.12 };
  t = 0;

  private lobK = 0; private zoomK = 0; private scopeK = 0; private distK = 5.6; private hit = 99;
  private readonly pivot = new THREE.Vector3(); private seen = -1;
  private readonly bulletP = new THREE.Vector3(); private readonly bulletD = new THREE.Vector3(0, 0, -1);
  private spotYaw = 0; private spotFresh = true; private readonly spotL = new THREE.Vector3();
  private readonly fromP = new THREE.Vector3(); private readonly fromQ = new THREE.Quaternion(); private fromF = 58;
  private readonly wantP = new THREE.Vector3(); private readonly wantQ = new THREE.Quaternion(); private wantF = 58;
  private u = 1; private dur = 0.6; private arc = 0;
  private time = 0;

  constructor(readonly cam: THREE.PerspectiveCamera, private readonly b: Battle, private readonly posOf: (id: number) => Vec3) {}

  /** Cambia de plano. `dur` 0 corta en seco. */
  go(s: Shot, dur?: number): void {
    const same = s.k === this.shot.k && (s.k !== 'cerdo' || s.id === (this.shot as { id: number }).id) && s.k !== 'punto' && s.k !== 'cine';
    this.shot = s;
    if (same) return;
    this.t = 0; this.spotFresh = true; this.hit = 99;
    if (s.k === 'cerdo') { this.seen = -1; }
    if (s.k === 'bala') {
      const q = this.b.projectiles.find((p) => p.id === s.id);
      if (q) { this.bulletD.set(q.vel.x, 0, q.vel.z); if (this.bulletD.lengthSq() < 1) this.bulletD.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); this.bulletD.normalize(); }
      this.bulletP.copy(this.cam.position);
    }
    this.fromP.copy(this.cam.position); this.fromQ.copy(this.cam.quaternion); this.fromF = this.cam.fov;
    this.u = dur === 0 ? 1 : 0;
    this.dur = dur ?? -1;
  }

  get settled(): boolean { return this.u >= 1; }

  shake(k: number): void { this.shakeK = Math.min(1, this.shakeK + k); }
  /** Temblor por algo que pasa lejos o cerca. */
  shakeAt(x: number, y: number, z: number, k: number): void {
    const d = this.cam.position.distanceTo(v0.set(x, y, z));
    this.shake(k * clamp(1.15 - d / 48, 0, 1));
  }

  /** Suelo mínimo bajo la cámara. */
  private lift(p: THREE.Vector3, gap = 0.4): void {
    const t = this.b.terrain;
    if (!t.inside(p.x, p.z, -30)) return;
    const g = t.inside(p.x, p.z, 0.2) ? t.heightAt(p.x, p.z) : -99;
    p.y = Math.max(p.y, g + gap, t.water + 0.35);
  }

  /** Distancia libre desde un punto hacia la cámara. */
  private free(o: THREE.Vector3, d: THREE.Vector3, max: number, skip = -9999): number {
    let m = max;
    // El rayo del centro y cuatro abiertos alrededor: así las esquinas de la imagen tampoco atraviesan paredes.
    side.crossVectors(d, UP).normalize(); over.crossVectors(side, d);
    for (let i = 0; i < 5; i++) {
      const a = i ? 0.34 : 0; ray.copy(d).multiplyScalar(max).addScaledVector(side, i === 1 ? a : i === 2 ? -a : 0).addScaledVector(over, i === 3 ? a : i === 4 ? -a : 0);
      const l = ray.length(), s = this.b.solids.raycast(o, ray.divideScalar(l), l, skip);
      if (s) m = Math.min(m, Math.max(0.35, (s.t / l) * max - 0.25));
    }
    const g = this.b.terrain.raycast(o, d, m);
    if (g) m = Math.min(m, Math.max(0.35, g.t - 0.25));
    return m;
  }

  private lookFrom(p: THREE.Vector3, at: THREE.Vector3): void { m4.lookAt(p, at, UP); this.wantQ.setFromRotationMatrix(m4); }

  private pigShot(id: number, dt: number): void {
    const p = this.b.pigs[id];
    if (!p) return;
    const pos = this.posOf(id), v = p.vehicle >= 0 ? this.b.vehicles[p.vehicle] : null;
    if (this.seen !== id) { this.seen = id; this.pivot.set(pos.x, pos.y, pos.z); if (this.auto) { this.yaw = v ? v.turret : p.yaw; this.pitch = -0.12; } }
    const far = this.pivot.distanceToSquared(v0.set(pos.x, pos.y, pos.z)) > 36;
    this.pivot.x = far ? pos.x : damp(this.pivot.x, pos.x, 20, dt); this.pivot.z = far ? pos.z : damp(this.pivot.z, pos.z, 20, dt);
    this.pivot.y = far ? pos.y : damp(this.pivot.y, pos.y, p.onGround ? 9 : 13, dt);
    if (this.auto) {
      const aiming = p.speed < 0.6 && this.b.phase === 'control';
      this.yaw += angleDiff(this.yaw, v ? v.turret : p.yaw) * (1 - Math.exp(-(aiming ? 3.4 : 1.9) * dt));
      this.pitch = damp(this.pitch, -0.16, 2, dt);
    }
    this.lobK = damp(this.lobK, this.lob, 7, dt); this.zoomK = damp(this.zoomK, this.zoom, 13, dt); this.scopeK = damp(this.scopeK, this.scope > 0 ? this.zoom : 0, 18, dt);
    const z = this.zoomK, sc = this.scopeK;
    const pt = this.pitch, squeezed = pt > 0.02 ? 0.02 + (pt - 0.02) * 0.2 : pt;
    const view = clamp(lerp(pt, squeezed, this.lobK * (1 - sc)) - 0.07 * (1 - sc) - this.lobK * 0.05 - (this.auto ? 0.12 : 0), -1.35, 1.35);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(view), sp = Math.sin(view);
    v1.set(-sy * cp, sp, -cy * cp);
    const h = (v ? 2.35 : 1.32) * this.size, side = lerp(v ? 0 : 0.42, v ? 0 : 0.78, z) * (this.auto ? 0.6 : 1);
    this.distK = damp(this.distK, lerp(v ? this.dist * 1.45 : this.auto ? this.dist * 1.18 : this.dist, v ? 5 : 2.7, z), 9, dt);
    v0.set(this.pivot.x, this.pivot.y + h, this.pivot.z);
    // El hombro se recoge si hay una pared al lado.
    const own = v ? -2 - v.id : -9999, room = side > 0.01 ? this.free(v0, v2.set(cy, 0, -sy), side + 0.25, own) : 0;
    v0.x += cy * Math.min(side, room); v0.z -= sy * Math.min(side, room);
    v2.copy(v1).negate();
    const lim = this.free(v0, v2, this.distK, own);
    this.hit = lim < this.hit ? damp(this.hit, lim, 40, dt) : damp(this.hit, lim, 4, dt);
    const d = Math.min(this.hit, this.distK);
    this.wantP.copy(v0).addScaledVector(v2, d);
    this.wantP.y += 0.12 * d * (1 - z) * 0.6;
    if (sc > 0.01) { v0.set(pos.x - sy * 0.35, pos.y + (v ? 1.9 : 1.12), pos.z - cy * 0.35); this.wantP.lerp(v0, sc); }
    this.lift(this.wantP, 0.3);
    v2.copy(this.wantP).add(v1);
    this.lookFrom(this.wantP, v2);
    const base = lerp(this.fov, this.fov * 0.7, z);
    this.wantF = lerp(base, (Math.atan(Math.tan((this.fov * Math.PI) / 360) / Math.max(1, this.scope)) * 360) / Math.PI, sc);
  }

  private bulletShot(id: number, dt: number): void {
    const q = this.b.projectiles.find((p) => p.id === id);
    if (!q || q.dead) return;
    const sp = Math.hypot(q.vel.x, q.vel.y, q.vel.z);
    if (q.piloted) {
      const cp = Math.cos(this.pitch);
      this.bulletD.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
      v0.set(q.pos.x, q.pos.y + 0.7, q.pos.z).addScaledVector(this.bulletD, -4.2);
      this.wantP.copy(v0); this.lift(this.wantP); this.lookFrom(this.wantP, v1.set(q.pos.x, q.pos.y + 0.5, q.pos.z).addScaledVector(this.bulletD, 6));
      this.wantF = 66;
      return;
    }
    const hx = q.vel.x, hz = q.vel.z, hs = Math.hypot(hx, hz);
    if (hs > 1.5) { const k = 1 - Math.exp(-3.5 * dt); this.bulletD.x += (hx / hs - this.bulletD.x) * k; this.bulletD.z += (hz / hs - this.bulletD.z) * k; this.bulletD.y = 0; this.bulletD.normalize(); }
    const back = clamp(5.5 + sp * 0.1, 6, 10);
    v0.set(q.pos.x - this.bulletD.x * back, q.pos.y + 2.4, q.pos.z - this.bulletD.z * back);
    // De caída se queda un poco arriba para ver dónde da.
    const g = Math.max(this.b.terrain.inside(v0.x, v0.z, 0) ? this.b.terrain.heightAt(v0.x, v0.z) : -9, this.b.terrain.water);
    v0.y = Math.max(v0.y, g + 2.6);
    const l = this.t < 0.05 ? 1 : 1 - Math.exp(-7.5 * dt);
    this.bulletP.lerp(v0, l);
    this.wantP.copy(this.bulletP);
    this.lookFrom(this.wantP, v1.set(q.pos.x + q.vel.x * 0.1, q.pos.y + q.vel.y * 0.06, q.pos.z + q.vel.z * 0.1));
    this.wantF = 60;
  }

  /** Busca un sitio desde el que se vea el punto, sin alejarse del ángulo actual. */
  private pickSpot(at: Vec3, dist: number, el: number, face?: number): number {
    // De cara: delante de quien mira hacia `face`, un poco ladeado.
    const now = face === undefined ? Math.atan2(this.cam.position.x - at.x, this.cam.position.z - at.z) : face + Math.PI + 0.42;
    let best = now, bs = -Infinity;
    for (let i = 0; i < 13; i++) {
      const a = now + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.5, sx = Math.cos(a) * 0.55, sz = -Math.sin(a) * 0.55;
      v1.set(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el));
      // Tres visuales: por el centro y rozando cada hombro.
      let s = -Math.abs(angleDiff(now, a)) * dist * 0.1;
      for (const k of [0, -1, 1]) { v0.set(at.x + sx * k, at.y + (k ? 0.55 : 1.05), at.z + sz * k); s += this.free(v0, v1, dist) / 3; }
      if (s > bs) { bs = s; best = a; }
      if (s > dist - 0.4) break;
    }
    return best;
  }

  private spotShot(s: Extract<Shot, { k: 'punto' }>, dt: number): void {
    const at = s.at();
    if (!at) { return; }
    const el = s.up ?? 0.42;
    if (this.spotFresh) { this.spotFresh = false; this.spotYaw = this.pickSpot(at, s.dist, el, s.face); this.spotL.set(at.x, at.y, at.z); this.hit = s.dist; }
    this.spotYaw += (s.spin ?? 0.1) * dt;
    const k = 1 - Math.exp(-7 * dt);
    this.spotL.x += (at.x - this.spotL.x) * k; this.spotL.y += (at.y - this.spotL.y) * k; this.spotL.z += (at.z - this.spotL.z) * k;
    v0.copy(this.spotL); v0.y += 0.9;
    v1.set(Math.sin(this.spotYaw) * Math.cos(el), Math.sin(el), Math.cos(this.spotYaw) * Math.cos(el));
    const lim = Math.max(2.4, this.free(v0, v1, s.dist));
    this.hit = damp(this.hit, lim, lim < this.hit ? 12 : 2.5, dt);
    this.wantP.copy(v0).addScaledVector(v1, this.hit);
    this.lift(this.wantP, 0.7);
    this.lookFrom(this.wantP, v0);
    this.wantF = 52;
  }

  private mapShot(dt: number): void {
    const m = this.map, half = this.b.terrain.half;
    m.x = clamp(m.x, -half, half); m.z = clamp(m.z, -half, half); m.h = clamp(m.h, 14, half * 2.1); m.tilt = clamp(m.tilt, 0.55, 1.45);
    const y = Math.max(this.b.terrain.water, this.b.terrain.heightAt(m.x, m.z)), c = Math.cos(m.tilt) * m.h, s = Math.sin(m.tilt) * m.h;
    v0.set(m.x, y, m.z); v1.set(m.x + Math.sin(m.yaw) * c, y + s, m.z + Math.cos(m.yaw) * c);
    const k = this.t < 0.02 ? 1 : 1 - Math.exp(-14 * dt);
    this.wantP.lerp(v1, k); this.spotL.lerp(v0, k);
    this.lift(this.wantP, 2);
    m4.lookAt(this.wantP, this.spotL, UP); this.wantQ.setFromRotationMatrix(m4);
    this.wantF = 48;
  }

  update(dt: number): void {
    this.time += dt; this.t += dt;
    const s = this.shot;
    if (s.k !== 'cerdo') { this.zoomK = damp(this.zoomK, 0, 12, dt); this.scopeK = damp(this.scopeK, 0, 16, dt); }
    switch (s.k) {
      case 'cerdo': this.pigShot(s.id, dt); break;
      case 'bala': this.bulletShot(s.id, dt); break;
      case 'punto': this.spotShot(s, dt); break;
      case 'mapa': this.mapShot(dt); break;
      case 'cine': { const f = s.f(this.t, this.wantP, v2); this.lift(this.wantP, 0.6); this.lookFrom(this.wantP, v2); this.wantF = f ?? 55; break; }
    }
    if (this.dur < 0) { const d = this.fromP.distanceTo(this.wantP); this.dur = clamp(0.38 + d * 0.0135, 0.4, 1.35); this.arc = d > 14 ? Math.min(9, d * 0.09) : 0; } else if (this.u === 0) this.arc = 0;
    const c = this.cam;
    if (this.u < 1) {
      this.u = Math.min(1, this.u + dt / Math.max(0.01, this.dur));
      const k = ease(this.u);
      c.position.lerpVectors(this.fromP, this.wantP, k); c.position.y += Math.sin(Math.PI * k) * this.arc;
      this.lift(c.position);
      c.quaternion.slerpQuaternions(this.fromQ, this.wantQ, k);
      this.wantF = lerp(this.fromF, this.wantF, k);
    } else { c.position.copy(this.wantP); c.quaternion.copy(this.wantQ); }
    // Temblor.
    this.shakeK = Math.max(0, this.shakeK - dt * 1.5);
    const q = this.shakeK * this.shakeK * this.shakeMul;
    if (q > 0.001) {
      const t = this.time * 31, n = (o: number): number => Math.sin(t + o) * 0.6 + Math.sin(t * 1.71 + o * 2.3) * 0.4;
      c.position.x += n(0) * q * 0.34; c.position.y += n(4.1) * q * 0.3; c.position.z += n(8.7) * q * 0.34;
      v0.set(0, 0, 1); c.quaternion.multiply(q0.setFromAxisAngle(v0, n(2.2) * q * 0.05));
      this.lift(c.position, 0.25);
    }
    if (Math.abs(c.fov - this.wantF) > 0.01) { c.fov = this.wantF; c.updateProjectionMatrix(); }
    c.updateMatrixWorld();
  }

  /** Cuánto se ha metido en la mira telescópica (0-1). */
  get scoped(): number { return this.shot.k === 'cerdo' ? this.scopeK : 0; }
  /** Cámara pegada al marrano: conviene esconderlo. */
  get inside(): boolean { return this.shot.k === 'cerdo' && this.u >= 0.8 && (this.scopeK > 0.55 || Math.min(this.hit, this.distK) < 1.1); }

  /** Rayo desde la pantalla (−1…1) hasta el suelo. */
  pick(nx: number, ny: number, max = 400): Vec3 | null {
    v0.set(nx, ny, 0.5).unproject(this.cam).sub(this.cam.position).normalize();
    const o = this.cam.position, g = this.b.terrain.raycast(o, v0, max), w = this.b.terrain.water;
    if (v0.y < -1e-4) { const t = (w - o.y) / v0.y; if (t > 0 && (!g || t < g.t)) return { x: o.x + v0.x * t, y: w, z: o.z + v0.z * t }; }
    return g ? { x: g.x, y: g.y, z: g.z } : null;
  }

  /** Empieza el mapa centrado en un punto. */
  openMap(x: number, z: number, h: number): void {
    Object.assign(this.map, { x, z, h, yaw: this.yaw, tilt: 1.12 });
    this.go({ k: 'mapa' }, 0.55);
    const c = Math.cos(1.12) * h, y = this.b.terrain.heightAt(x, z);
    this.wantP.set(x + Math.sin(this.yaw) * c, y + Math.sin(1.12) * h, z + Math.cos(this.yaw) * c); this.spotL.set(x, y, z);
    this.t = 1;
  }

  /** Bombardeo: primero el avión que llega y luego lo que cae. */
  airstrike(at: Vec3, yaw: number, plane: () => Vec3 | null, drop: () => Vec3 | null): void {
    const w = this.b.terrain.water, y = Math.max(at.y, w), side = Math.abs(angleDiff(yaw + Math.PI / 2, dirToYaw(at.x - this.cam.position.x, at.z - this.cam.position.z))) < Math.PI / 2 ? 1 : -1;
    // De lado al vuelo y algo por detrás, para verlo cruzar la pantalla.
    const a = yaw + side * 1.05, px = at.x + Math.sin(a) * 25, pz = at.z + Math.cos(a) * 25, py = y + 11;
    const sky = new THREE.Vector3(at.x + Math.sin(yaw) * 22, y + 38, at.z + Math.cos(yaw) * 22), cur = new THREE.Vector3(at.x, y + 30, at.z);
    let last = 0;
    this.go({
      k: 'cine', f: (t, p, look) => {
        const pl = plane(), fall = drop(), u = smoothstep(1.35, 2.5, t), dt = Math.max(0, t - last); last = t;
        if (pl && t < 1.6) sky.set(pl.x, pl.y - 2, pl.z);
        v2.set(at.x, y + 1.5, at.z);
        if (fall) v2.y = Math.max(v2.y, lerp(fall.y, y, 0.45));
        cur.lerp(v2.lerpVectors(sky, v2, u), 1 - Math.exp(-9 * dt));
        p.set(px, py, pz); look.copy(cur);
        return lerp(58, 52, u);
      },
    }, 0.7);
  }

  /** Vuelo de presentación alrededor del campo. */
  flyover(focus: Vec3, half: number, secs: number): void {
    const a0 = dirToYaw(focus.x || 0.01, focus.z || 0.01) + 2.2, w = this.b.terrain.water;
    this.go({
      k: 'cine', f: (t, p, look) => {
        const u = smoothstep(0, secs, t), a = a0 + u * 1.9 + Math.max(0, t - secs * 0.6) * 0.035, r = lerp(half * 1.15, half * 0.52, u), h = lerp(half * 0.62, half * 0.26 + 5, u);
        p.set(Math.sin(a) * r, w + h + 3, Math.cos(a) * r);
        look.set(focus.x * u * 0.75, w + lerp(2, 1.5, u), focus.z * u * 0.75);
        return lerp(50, 56, u);
      },
    }, 0);
  }
}
const q0 = new THREE.Quaternion();
void TAU;
