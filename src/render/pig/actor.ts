import * as THREE from 'three';
import { angleDiff, clamp, damp, dirToYaw, lerp, smoothstep, TAU } from '../../core/math';
import { hash01 } from '../../core/rng';
import type { ClassId } from '../../data/classes';
import type { NationId } from '../../data/nations';
import { weapon, type WeaponId } from '../../data/weapons';
import type { Pig } from '../../sim/types';
import { DETAIL } from '../gfx';
import { itemMesh, objectItem, weaponItem, type Item } from '../items';
import { propMaterial } from '../kit';
import { propModel } from '../propModels';
import { shadeOnly } from '../sky';
import { pigGeometry } from './body';
import { pigMaterial, pigUniforms } from './material';
import { B, makeRig, REST } from './rig';

/** Lo que el dibujo necesita saber de un marrano. La partida pasa su `Pig`; los menús, uno de mentira. */
export type ActorState = Pick<Pig,
  'pos' | 'vel' | 'yaw' | 'pitch' | 'state' | 'stateT' | 'onGround' | 'speed' | 'weapon' | 'poison' | 'sleep' | 'panic' | 'burn' | 'hidden'
  | 'jet' | 'dying' | 'dead' | 'captive' | 'carry' | 'hp' | 'maxHp' | 'bigHead'>;

export interface ActorCtx {
  dt: number; time: number;
  /** Lleva el turno y puede apuntar. */
  active: boolean;
  charge: number; charging: boolean;
  /** Altura del suelo bajo un punto, para apoyar las pezuñas. */
  ground?: (x: number, z: number, from: number) => number;
  camera?: THREE.Vector3;
  /** Cuánto acerca el objetivo: 1 a simple vista, menos con la mira. */
  zoom?: number;
  /** Asiento cuando va en un vehículo. */
  seat?: { x: number; y: number; z: number; yaw: number; pitch: number } | null;
}

export type ActName = 'golpe' | 'lanza' | 'coloca' | 'cava' | 'come' | 'toca' | 'celebra' | 'llora' | 'saluda' | 'infla' | 'aprieta' | 'risa' | 'senala';
const DUR: Record<ActName, number> = { golpe: 0.62, lanza: 0.6, coloca: 0.55, cava: 0.6, come: 0.9, toca: 0.55, celebra: 3, llora: 3, saluda: 1.3, infla: 0.6, aprieta: 1.1, risa: 1.6, senala: 1.6 };

const RUN = 5.3;
const V = THREE.Vector3, Q = THREE.Quaternion;
const s0 = new V(), u0 = new V(), p0 = new V(), e0 = new V(), d0 = new V(), t0 = new V(), h0 = new V(), w0 = new V();
const qi = new Q(), qa = new Q(), qp = new Q(), qh = new Q(), qt = new Q();
const eu = new THREE.Euler(), m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4();
const ONE = new V(1, 1, 1);

interface Limb { a: THREE.Bone; b: THREE.Bone; c: THREE.Bone; ra: THREE.Vector3; rb: THREE.Vector3; la: number; lb: number; pb: THREE.Vector3; pc: THREE.Vector3 }
function limb(bones: THREE.Bone[], a: number, b: number, c: number): Limb {
  const pb = bones[b]!.position.clone(), pc = bones[c]!.position.clone();
  return { a: bones[a]!, b: bones[b]!, c: bones[c]!, ra: pb.clone().normalize(), rb: pc.clone().normalize(), la: pb.length(), lb: pc.length(), pb, pc };
}

/** Dos huesos hasta un punto. Si no llega, se estira: son de dibujos animados. */
function reach(l: Limb, parent: THREE.Matrix4, pq: THREE.Quaternion, t: THREE.Vector3, hint: THREE.Vector3, end: THREE.Quaternion | null, max = 1.55): void {
  s0.copy(l.a.position).applyMatrix4(parent);
  u0.subVectors(t, s0);
  let d = Math.max(u0.length(), 1e-3);
  u0.multiplyScalar(1 / d);
  const st = clamp(d / ((l.la + l.lb) * 0.995), 1, max), la = l.la * st, lb = l.lb * st;
  d = clamp(d, Math.abs(la - lb) + 1e-3, (la + lb) * 0.9995);
  const ca = clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1), h = la * Math.sqrt(1 - ca * ca);
  p0.copy(hint).addScaledVector(u0, -hint.dot(u0));
  if (p0.lengthSq() < 1e-6) p0.set(0, 0, 1);
  p0.normalize();
  e0.copy(s0).addScaledVector(u0, la * ca).addScaledVector(p0, h);
  d0.subVectors(e0, s0).normalize().applyQuaternion(qi.copy(pq).invert());
  l.a.quaternion.setFromUnitVectors(l.ra, d0);
  qa.copy(pq).multiply(l.a.quaternion);
  d0.copy(s0).addScaledVector(u0, d).sub(e0).normalize().applyQuaternion(qi.copy(qa).invert());
  l.b.quaternion.setFromUnitVectors(l.rb, d0);
  l.b.position.copy(l.pb).multiplyScalar(st); l.c.position.copy(l.pc).multiplyScalar(st);
  if (end) l.c.quaternion.copy(qa.multiply(l.b.quaternion).invert()).multiply(end); else l.c.quaternion.identity();
}

/** Muelle amortiguado para orejas, rabo, gorro y retroceso. */
class Spring {
  x = 0; v = 0;
  constructor(readonly k: number, readonly c: number) {}
  step(target: number, dt: number): number {
    const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += ((target - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    return this.x;
  }
}

/** Posición y giro del arma respecto al cuerpo. */
type Grip = [number, number, number, number, number, number];

/** Marrano en pantalla: malla, esqueleto, arma y toda su actuación. */
/** Lo que ocupa un marrano en cualquier postura. */
const BALL = new THREE.Sphere(new THREE.Vector3(0, 0.85, 0), 1.75);

export class PigActor {
  readonly group = new THREE.Group();
  readonly bones: THREE.Bone[];
  readonly uni = pigUniforms();
  /** El mismo marrano con tres niveles de detalle, y dos versiones que solo dan sombra. */
  private readonly looks: readonly THREE.SkinnedMesh[];
  private readonly shades: readonly THREE.SkinnedMesh[];
  private lod = 0;
  private readonly arm: [Limb, Limb]; private readonly leg: [Limb, Limb];
  private readonly held = new THREE.Group();
  private item: Item | null = null;
  private itemId: WeaponId | null | undefined = undefined;
  private mesh: THREE.Mesh | null = null;
  private readonly extras: Partial<Record<'chute' | 'bush' | 'jet' | 'rope' | 'truffle' | 'bubble', THREE.Object3D>> = {};
  readonly seed: number;

  // Pesos suavizados de cada actitud.
  private w = { run: 0, air: 0, aim: 0, fly: 0, swim: 0, chute: 0, sit: 0, sleep: 0, panic: 0, bush: 0, tied: 0, seat: 0, sick: 0, jet: 0 };
  private g: Grip = [0.34, 0.5, -0.1, 0, 0, 0];
  private hl = new V(-0.36, 0.47, -0.06); private hr = new V(0.36, 0.47, -0.06);
  private look = { y: 0, p: 0, px: 0, py: 0 };
  private ph = 0; private lx = 0; private lz = 0; private first = true;
  private readonly tum = new Q(); private spin = 0;
  private readonly ear = new Spring(170, 11); private readonly tail = new Spring(120, 7); private readonly hatS = new Spring(210, 14);
  private readonly squash = new Spring(260, 15); private readonly rec = new Spring(240, 22); private readonly hurt = new Spring(190, 17);
  private vy = 0; private was = true;
  private blink = 1; private talk = 0; private flash = 0; private swap = 0;
  private act: { n: ActName; t: number } | null = null;
  private emote = { mad: 0, fear: 0, joy: 0, shut: 0 };
  private hideItem = 0;
  /** Crece al agonizar. */
  inflate = 0;
  /** Punto del mundo al que mira. */
  target: THREE.Vector3 | null = null;
  readonly headPos = new V();

  constructor(readonly nation: NationId, readonly cls: ClassId, seed: number) {
    this.seed = seed;
    const rig = makeRig();
    this.bones = rig.bones;
    const mat = pigMaterial(this.uni);
    const make = (lod: 0 | 1 | 2, shade = false): THREE.SkinnedMesh => {
      const m = new THREE.SkinnedMesh(pigGeometry(nation, cls, lod), mat);
      m.receiveShadow = true; if (shade) shadeOnly(m);
      m.boundingSphere = BALL;
      m.bind(rig.skeleton, new THREE.Matrix4());
      return m;
    };
    this.looks = [make(0), make(1), make(2)]; this.shades = [make(1, true), make(2, true)];
    this.group.add(rig.bones[0]!, ...this.looks, ...this.shades);
    this.detail(0);
    this.arm = [limb(this.bones, B.armL, B.foreL, B.handL), limb(this.bones, B.armR, B.foreR, B.handR)];
    this.leg = [limb(this.bones, B.legL, B.shinL, B.footL), limb(this.bones, B.legR, B.shinR, B.footR)];
    this.bones[0]!.add(this.held);
    const h = hash01(seed + 5), k = 0.93 + hash01(seed + 1) * 0.12;
    this.uni.uSkin.value.setRGB(k, k * (0.93 + h * 0.1), k * (0.92 + h * 0.13));
    this.group.rotation.order = 'YXZ';
    this.ph = hash01(seed) * TAU;
  }

  // ── Órdenes ────────────────────────────────────────────────────────────────

  play(n: ActName): void {
    this.act = { n, t: 0 };
    if (n === 'lanza') this.hideItem = 0.9;
    if (n === 'golpe') this.emote.mad = 1;
  }
  get acting(): ActName | null { return this.act?.n ?? null; }
  stop(): void { this.act = null; }
  /** Mueve la boca durante estos segundos. */
  say(s: number): void { this.talk = Math.max(this.talk, s); }
  recoil(k: number): void { this.rec.v += k * 14; this.emote.mad = 1; }
  hit(k: number, dir = 0): void { this.flash = Math.min(1, 0.35 + k); this.hurt.v += (3 + k * 5) * (Math.cos(dir) >= 0 ? 1 : -1); this.emote.shut = 0.4 + k * 0.3; this.ear.v += 6; }
  scare(k = 1): void { this.emote.fear = Math.max(this.emote.fear, k); }
  cheer(): void { this.emote.joy = 2; }

  /** Boca del arma en el mundo. */
  muzzle(out: THREE.Vector3): THREE.Vector3 {
    this.held.updateWorldMatrix(true, false);
    const m = this.item?.muzzle ?? [0, 0.1, -0.2];
    return out.set(m[0], m[1], m[2]).applyMatrix4(this.held.matrixWorld);
  }

  // ── Arma en la mano ────────────────────────────────────────────────────────

  private setItem(id: WeaponId | null): void {
    if (id === this.itemId) return;
    this.itemId = id;
    if (this.mesh) this.held.remove(this.mesh);
    this.item = id ? weaponItem(id) : null;
    this.mesh = this.item ? itemMesh(this.item) : null;
    if (this.mesh) this.held.add(this.mesh);
    this.swap = 1;
  }

  private extra(k: keyof PigActor['extras'], on: boolean, make: () => THREE.Object3D): THREE.Object3D | null {
    let o = this.extras[k];
    if (!o) { if (!on) return null; o = make(); this.extras[k] = o; }
    o.visible = on;
    return on ? o : null;
  }

  // ── Fotograma ──────────────────────────────────────────────────────────────

  update(s: ActorState, c: ActorCtx): void {
    const { dt } = c, w = this.w, b = this.bones, time = c.time + this.seed;
    if (s.dead) { this.group.visible = false; return; }
    this.group.visible = true;
    const seat = s.state === 'vehiculo' ? c.seat ?? null : null;
    if (s.state === 'vehiculo' && !seat) { this.group.visible = false; return; }
    const px = seat ? seat.x : s.pos.x, py = seat ? seat.y : s.pos.y, pz = seat ? seat.z : s.pos.z, yaw = seat ? seat.yaw : s.yaw;
    this.group.position.set(px, py, pz);
    this.group.rotation.y = this.first ? yaw : this.group.rotation.y + angleDiff(this.group.rotation.y, yaw) * (1 - Math.exp(-22 * dt));

    const act = this.act;
    if (act) { act.t += dt; if (act.t > DUR[act.n]) this.act = null; }
    const an = this.act?.n ?? null, at = this.act?.t ?? 0;

    // ── Pesos ──
    const flying = s.state === 'volando', swim = s.state === 'nadando', air = s.state === 'aire';
    const k = (key: keyof PigActor['w'], v: number, l = 11): number => (w[key] = this.first ? v : damp(w[key], v, l, dt));
    const run = k('run', seat || flying || air || s.state === 'paracaidas' ? 0 : clamp(s.speed / RUN, 0, 1.25), 14);
    k('air', air ? 1 : 0, 16); k('fly', flying ? 1 : 0, 14); k('swim', swim ? 1 : 0, 8); k('chute', s.state === 'paracaidas' ? 1 : 0, 9);
    k('panic', s.panic > 0 || s.burn > 0 ? 1 : 0, 9); k('sleep', s.sleep > 0 ? 1 : 0, 5); k('sick', s.poison > 0 ? 1 : 0, 4);
    k('sit', (s.dying && an !== 'saluda' && !flying) || s.sleep > 0 ? 1 : 0, 6); k('bush', s.hidden ? 1 : 0, 7); k('tied', s.captive ? 1 : 0, 8); k('seat', seat ? 1 : 0, 12);
    k('jet', s.jet > 0 && air ? 1 : 0, 10);
    const free = !flying && !swim && s.state !== 'paracaidas' && !s.dying && s.sleep === 0 && s.panic <= 0 && !s.captive && s.burn <= 0;
    k('aim', c.active && free && s.speed < 1.2 ? 1 : 0, 13);

    // ── Ciclo de carrera, por distancia recorrida ──
    const gx = this.first ? 0 : px - this.lx, gz = this.first ? 0 : pz - this.lz, moved = Math.hypot(gx, gz);
    this.lx = px; this.lz = pz;
    if (moved < 1) this.ph += (moved / lerp(0.72, 1.5, clamp(run, 0, 1))) * TAU + (swim ? dt * 7 : 0) + w.fly * dt * 11;
    const ph = this.ph, rn = Math.min(1, run);
    const idle = Math.max(0, 1 - rn - w.air - w.fly - w.swim - w.chute);
    const breath = Math.sin(time * (2.1 + w.sleep * -0.8)), sway = Math.sin(time * 0.9);

    // ── Golpes y muelles ──
    if (!this.was && s.onGround && !flying) { this.squash.v -= clamp(-this.vy * 0.45, 0.6, 5); this.ear.v -= this.vy * 1.2; }
    this.was = s.onGround; this.vy = s.vel.y;
    const sq = clamp(this.squash.step(0, dt), -0.32, 0.32), rec = this.rec.step(0, dt), hurt = this.hurt.step(0, dt);
    const acc = clamp(-s.vel.y * 0.07, -1, 1);
    const ear = this.ear.step(acc * 0.8 - rn * 0.32 + Math.cos(ph * 2) * 0.14 * rn - w.sick * 0.5 - w.sleep * 0.5, dt);
    const tail = this.tail.step(Math.sin(ph) * 0.35 * rn + sway * 0.12, dt), hat = this.hatS.step(-acc * 0.16 - hurt * 0.05, dt);

    // ── Tronco ──
    const root = b[0]!, hips = b[B.hips]!, spine = b[B.spine]!, chest = b[B.chest]!, head = b[B.head]!;
    const pitch = clamp(s.pitch, -1, 1.2), aim = w.aim;
    let hy = breath * 0.004 * idle + Math.cos(ph * 2) * 0.026 * rn - 0.02 * rn, hx = 0, hz = 0;
    let hrx = -0.1 * rn, hry = Math.sin(ph) * 0.16 * rn, hrz = Math.cos(ph) * 0.07 * rn;
    let crx = -0.12 * rn + breath * 0.012 + aim * pitch * 0.16 + hurt * 0.16 - rec * 0.35, cry = -Math.sin(ph) * 0.24 * rn, crz = -Math.cos(ph) * 0.05 * rn;
    let nrx = 0.14 * rn - breath * 0.01 + Math.cos(ph * 2 + 0.6) * 0.03 * rn, nry = 0, nrz = sway * 0.03 * idle - Math.cos(ph) * 0.03 * rn;
    let ry = 0, rx = 0, rz = 0, rootY = 0;

    // Pezuñas: medio ciclo en el aire y medio en el suelo.
    const S = lerp(0.1, 0.2, rn) * Math.min(1, rn * 3), H = 0.11 * Math.min(1, rn * 2.2);
    const foot = [0, 1].map((i) => {
      const f = ph + i * Math.PI, z = Math.cos(f) * S, up = Math.max(0, Math.sin(f)) * H, x = i ? 0.13 : -0.13;
      return { x, y: 0.075 + up, z: 0.005 + z, r: -Math.cos(f) * 0.6 * Math.min(1, rn * 2) + (up > 0 ? -0.25 * rn : 0) };
    }) as [Foot, Foot];

    // Saltando, volando y cayendo.
    const fall = clamp(-s.vel.y / 9, -0.6, 1);
    if (w.air > 0.01) for (const [i, f] of foot.entries()) { f.y += w.air * (0.075 - fall * 0.03); f.z += w.air * (i ? -0.06 : 0.1); f.r += w.air * -0.35; }
    if (w.jet > 0.01) for (const [i, f] of foot.entries()) { f.z += w.jet * (0.1 + Math.sin(time * 9 + i * 2) * 0.05); f.r -= w.jet * 0.5; hrx -= w.jet * 0.12; }
    if (w.fly > 0.01) for (const [i, f] of foot.entries()) { f.x += w.fly * (i ? 0.1 : -0.1); f.y += w.fly * (0.09 + Math.sin(ph * 1.3 + i * 2.4) * 0.09); f.z += w.fly * Math.cos(ph * 1.1 + i * 3) * 0.13; }
    if (w.chute > 0.01) for (const [i, f] of foot.entries()) { f.y -= w.chute * 0.03; f.z += w.chute * Math.sin(time * 2.3 + i * 1.7) * 0.07; f.r -= w.chute * 0.5; }
    if (w.swim > 0.01) { hrx -= w.swim * 0.5; nrx += w.swim * 0.5; hy += w.swim * Math.sin(time * 3) * 0.03; for (const [i, f] of foot.entries()) { f.y += w.swim * 0.06; f.z += w.swim * (0.2 + Math.sin(ph * 2 + i * Math.PI) * 0.12); f.r -= w.swim * 0.8; } }

    // Sentado: mareado o dormido.
    if (w.sit > 0.01) {
      hy -= w.sit * 0.2; hz += w.sit * 0.06; hrx += w.sit * 0.16;
      for (const [i, f] of foot.entries()) { f.x += w.sit * (i ? 0.06 : -0.06); f.y += w.sit * 0.02; f.z -= w.sit * 0.3; f.r += w.sit * 1.0; }
      nrx -= w.sleep * (0.42 - breath * 0.06); crx -= w.sleep * 0.16;
      const dz = w.sit * (1 - w.sleep);
      nrz += dz * Math.sin(time * 2.4) * 0.22; nrx += dz * Math.cos(time * 2.4) * 0.1; crz += dz * Math.sin(time * 1.2) * 0.07;
    }
    if (w.bush > 0.01) { hy -= w.bush * 0.13; crx -= w.bush * 0.1; for (const [i, f] of foot.entries()) f.x += w.bush * (i ? 0.05 : -0.05); }
    if (w.panic > 0.01) { nry += w.panic * Math.sin(time * 13) * 0.35; crx += w.panic * 0.2; }
    if (w.sick > 0.01) { nrz += w.sick * Math.sin(time * 1.4) * 0.09; crx -= w.sick * 0.08; }
    if (w.seat > 0.01) { hy = lerp(hy, 0, w.seat); for (const f of foot) { f.z = lerp(f.z, 0.02, w.seat); f.y = lerp(f.y, 0.075, w.seat); } }

    // ── Miradas ──
    let ly = 0, lp = 0;
    if (this.target && free && !(aim > 0.5 && c.active)) {
      const dx = this.target.x - px, dy = this.target.y - (py + 1.1), dz = this.target.z - pz;
      ly = clamp(angleDiff(this.group.rotation.y, dirToYaw(dx, dz)), -1.05, 1.05); lp = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.5, 0.7);
    } else if (free && aim < 0.5) { ly = Math.sin(time * 0.31) * 0.45 + Math.sin(time * 0.83) * 0.2; lp = Math.sin(time * 0.47) * 0.08; }
    if (aim > 0.01) { lp = lerp(lp, pitch * 0.72, aim); ly *= 1 - aim; }
    const L = this.look;
    L.y = damp(L.y, ly, 7, dt); L.p = damp(L.p, lp, 8, dt);
    L.px = damp(L.px, clamp((ly - L.y) * 1.6 + ly * 0.25, -1, 1), 16, dt); L.py = damp(L.py, clamp((lp - L.p) * 1.6 + lp * 0.4, -1, 1), 16, dt);
    const lk = 1 - Math.max(w.sleep, w.fly * 0.7);
    nry += L.y * 0.72 * lk; cry += L.y * 0.22 * lk; nrx += L.p * lk;

    // ── Arma: dónde va según cómo se lleve ──
    const id = s.captive || s.dying || s.sleep > 0 || s.panic > 0 || s.burn > 0 || flying || s.state === 'levantando' || swim || s.state === 'paracaidas' || seat || s.hidden ? null : s.weapon;
    this.setItem(id);
    const hold = id && this.item ? weapon(id).hold : 'nada';
    const G = this.grip(hold, id, pitch, rn, aim, c);
    let left: THREE.Vector3 | null = null;

    // Manos libres por defecto: cuelgan, se balancean al correr, bracean al caer.
    const hr = h0.set(0.36 + breath * 0.004, 0.47 + breath * 0.006, -0.06 + sway * 0.012), hl = w0.set(-0.36 - breath * 0.004, 0.47 + breath * 0.006, -0.06 - sway * 0.012);
    const sw = Math.cos(ph) * 0.2 * rn;
    hr.z += -sw - 0.05 * rn; hl.z += sw - 0.05 * rn; hr.y += 0.1 * rn + Math.abs(sw) * 0.25; hl.y += 0.1 * rn + Math.abs(sw) * 0.25; hr.x -= 0.03 * rn; hl.x += 0.03 * rn;
    const flap = Math.sin(time * 19) * 0.09;
    const mixAll = (kk: number, rxx: number, ryy: number, rzz: number, lxx = -rxx, lyy = ryy, lzz = rzz): void => {
      if (kk < 0.01) return;
      hr.lerp(t0.set(rxx, ryy, rzz), kk); hl.lerp(t0.set(lxx, lyy, lzz), kk);
    };
    mixAll(w.air, 0.44, 0.74 + fall * 0.16 + (fall > 0.5 ? flap : 0), -0.04, -0.44, 0.74 + fall * 0.16 - (fall > 0.5 ? flap : 0));
    mixAll(w.jet, 0.42, 0.52, 0.04);
    mixAll(w.fly, 0.44 + Math.sin(ph) * 0.05, 0.86 + Math.cos(ph * 1.2) * 0.14, Math.sin(ph * 0.9) * 0.16, -0.44, 0.84 + Math.sin(ph * 1.1) * 0.15, Math.cos(ph) * 0.16);
    mixAll(w.panic * (1 - w.fly), 0.4, 0.98 + Math.sin(time * 17) * 0.13, -0.06 + Math.cos(time * 15) * 0.1, -0.4, 0.98 - Math.sin(time * 16) * 0.13, -0.06 - Math.cos(time * 14) * 0.1);
    mixAll(w.chute, 0.24, 1.0, -0.06);
    mixAll(w.swim, 0.26 + Math.sin(ph * 2) * 0.1, 0.72 + Math.cos(ph * 2) * 0.08, -0.32 + Math.sin(ph * 2) * 0.14, -0.26 + Math.sin(ph * 2) * 0.1, 0.72 - Math.cos(ph * 2) * 0.08, -0.32 - Math.sin(ph * 2) * 0.14);
    mixAll(w.sit, 0.34, 0.36, -0.2);
    mixAll(w.tied, 0.12, 0.45, 0.3);
    mixAll(w.seat, 0.15, 0.7, -0.33);
    mixAll(w.bush, 0.24, 0.66, -0.26);

    // ── Gestos ──
    if (an) {
      const e = (a: number, bb: number): number => smoothstep(a, bb, at);
      switch (an) {
        case 'golpe':
          if (hold !== 'dos') { const a = e(0, 0.13) - e(0.17, 0.3), z = e(0.17, 0.29) * (1 - e(0.42, 0.62)); cry += -a * 0.55 + z * 0.75; hz -= z * 0.12; crx -= z * 0.2; hl.lerp(t0.set(-0.42, 0.74, 0.08), Math.max(a, z)); } else { const z = e(0.13, 0.24) * (1 - e(0.4, 0.62)), a = e(0, 0.12) * (1 - e(0.13, 0.22)); hz += a * 0.06 - z * 0.2; crx -= z * 0.3; cry -= z * 0.2; foot[0].z -= z * 0.16; }
          break;
        case 'lanza': { const z = e(0, 0.1) * (1 - e(0.32, 0.6)); cry += z * 0.55; crx -= z * 0.34; hz -= z * 0.05; nrx += z * 0.12; hl.lerp(t0.set(-0.42, 0.5, 0.14), z); foot[0].z -= z * 0.1; foot[1].z += z * 0.1; break; }
        case 'coloca': { const z = e(0, 0.26) * (1 - e(0.38, 0.55)); hy -= z * 0.13; hrx -= z * 0.4; crx -= z * 0.4; nrx += z * 0.4; hr.lerp(t0.set(0.1, 0.2, -0.46), z); hl.lerp(t0.set(-0.1, 0.2, -0.46), z); break; }
        case 'cava': { const z = e(0.1, 0.28) * (1 - e(0.32, 0.5)); hy -= z * 0.06; crx -= z * 0.45; hrx -= z * 0.15; break; }
        case 'toca': { const z = e(0, 0.24) * (1 - e(0.36, 0.55)); crx -= z * 0.2; cry += z * 0.3; hr.lerp(t0.set(0.06, 0.82, -0.5), z); break; }
        case 'come': { const z = e(0, 0.2) * (1 - e(0.75, 0.9)); nrx += z * 0.08; hl.lerp(t0.set(-0.08, 0.86, -0.42), z); this.talk = Math.max(this.talk, 0.05); break; }
        case 'celebra': { const q = Math.min(1, at * 5) * (1 - e(2.7, 3)), j = Math.abs(Math.sin(at * 7)); rootY += j * 0.24 * q; sqAdd(this.squash, j < 0.08 ? -0.6 * dt * 60 * 0.05 : 0); hr.lerp(t0.set(0.36, 1.0 + Math.sin(at * 14) * 0.07, -0.02), q); hl.lerp(t0.set(-0.36, 1.0 - Math.sin(at * 14) * 0.07, -0.02), q); nrx += 0.2 * q; ry += Math.sin(at * 3.5) * 0.5 * q; for (const f of foot) f.y += j * 0.05 * q; break; }
        case 'risa': { const q = Math.min(1, at * 5) * (1 - e(1.3, 1.6)); crx += Math.abs(Math.sin(at * 13)) * 0.14 * q; nrx += (0.25 + Math.sin(at * 26) * 0.05) * q; hr.lerp(t0.set(0.16, 0.56, -0.34), q); hl.lerp(t0.set(-0.16, 0.56, -0.34), q); this.talk = Math.max(this.talk, 0.05); break; }
        case 'llora': { const q = Math.min(1, at * 3) * (1 - e(2.7, 3)); nrx -= 0.45 * q; crx -= (0.12 + Math.abs(Math.sin(at * 9)) * 0.06) * q; break; }
        case 'saluda': { const q = e(0, 0.22) * (1 - e(1.15, 1.3)); hr.lerp(t0.set(0.25, 1.12, -0.24), q); hl.lerp(t0.set(-0.3, 0.42, -0.02), q); crx += 0.06 * q; nrx += 0.08 * q; break; }
        case 'senala': { const q = e(0, 0.2) * (1 - e(1.3, 1.6)); hr.lerp(t0.set(0.12, 0.84, -0.52), q); cry += 0.2 * q; break; }
        case 'aprieta': { const q = e(0, 0.3); hy -= q * 0.1; crx -= q * 0.3; nrx += q * 0.25 + Math.sin(at * 60) * 0.03 * q; hr.lerp(t0.set(0.3, 0.42, -0.2), q); hl.lerp(t0.set(-0.3, 0.42, -0.2), q); rx += Math.sin(at * 55) * 0.02 * q; break; }
        case 'infla': break;
      }
    }

    // ── Cuerpo entero ──
    if (flying) {
      const sp = Math.hypot(s.vel.x, s.vel.y, s.vel.z);
      this.spin = damp(this.spin, clamp(sp * 0.95, 0, 13), 5, dt);
      eu.set(-this.spin * dt, 0, this.spin * dt * 0.23 * (this.seed % 2 ? 1 : -1));
      this.tum.multiply(qt.setFromEuler(eu)).normalize();
    } else {
      const lie = s.state === 'levantando' ? smoothstep(0.12, 0.5, s.stateT) : 1;
      if (s.state === 'levantando' && lie < 1) { eu.set(-1.25 * (1 - lie), 0, 0); qt.setFromEuler(eu); this.tum.slerp(qt, 1 - Math.exp(-13 * dt)); } else this.tum.slerp(qt.identity(), 1 - Math.exp(-11 * dt));
      this.spin = 0;
    }
    eu.set(rx + (w.panic > 0.5 ? -0.12 : 0), ry, rz);
    root.quaternion.copy(this.tum).multiply(qt.setFromEuler(eu));
    const inf = this.inflate, big = 1 + inf * 0.34 + Math.sin(time * 40) * inf * 0.03;
    root.scale.set((1 - sq * 0.55) * big, (1 + sq) * (1 + inf * 0.18), (1 - sq * 0.55) * big);
    // Gira alrededor de la barriga, no de los pies.
    t0.set(0, 0.52, 0).applyQuaternion(root.quaternion);
    root.position.set(-t0.x, 0.52 - t0.y + rootY, -t0.z);
    const lying = 1 - Math.max(0, t1y(this.tum));
    root.position.y -= lying * 0.18 * (flying ? 0 : 1);

    // Pezuñas al terreno.
    if (c.ground && s.onGround && !seat && !flying && w.sit < 0.5 && s.state === 'pie') {
      const cy = Math.cos(this.group.rotation.y), sy = Math.sin(this.group.rotation.y);
      let low = 0;
      for (const f of foot) {
        const wx = px + f.x * cy + f.z * sy, wz = pz - f.x * sy + f.z * cy;
        const o = clamp(c.ground(wx, wz, py + 0.5) - py, -0.2, 0.22);
        f.y += o; low = Math.min(low, o);
      }
      this.plant = damp(this.plant, low, 14, dt);
    } else this.plant = damp(this.plant, 0, 14, dt);
    hy += this.plant * 0.75;

    const R = REST;
    hips.position.set(hx, R[B.hips]!.p[1] + hy, R[B.hips]!.p[2] + hz);
    hips.quaternion.setFromEuler(eu.set(hrx, hry, hrz));
    spine.quaternion.setFromEuler(eu.set(crx * 0.4, cry * 0.4, crz * 0.4));
    chest.quaternion.setFromEuler(eu.set(crx * 0.6, cry * 0.6, crz * 0.6));
    head.quaternion.setFromEuler(eu.set(nrx, nry, nrz, 'YXZ')); eu.order = 'XYZ';
    head.scale.setScalar(s.bigHead ? 1.5 : 1);
    hips.updateMatrix(); spine.updateMatrix(); chest.updateMatrix();
    m0.multiplyMatrices(hips.matrix, spine.matrix); m1.multiplyMatrices(m0, chest.matrix);
    qp.copy(hips.quaternion).multiply(spine.quaternion).multiply(chest.quaternion);

    // ── Arma y manos ──
    const g = this.g, gk = this.first ? 1 : 1 - Math.exp(-(an === 'golpe' || an === 'lanza' || an === 'cava' ? 34 : 15) * dt);
    for (let i = 0; i < 6; i++) g[i]! += (G[i]! - g[i]!) * gk;
    this.swap = Math.max(0, this.swap - dt * 4.5);
    this.hideItem = Math.max(0, this.hideItem - dt);
    if (this.mesh) {
      const show = this.hideItem > 0 ? 0 : 1 - this.swap * 0.9;
      this.held.visible = show > 0.01;
      this.held.scale.setScalar(show);
      const j = Math.cos(ph * 2) * 0.018 * rn, breathe = breath * 0.004;
      this.held.position.set(g[0] + Math.sin(ph) * 0.02 * rn, g[1] + j + breathe - this.swap * 0.12 + hy * 0.6, g[2] + rec * 0.16 + hz);
      this.held.quaternion.setFromEuler(eu.set(g[3] + rec * 0.32, g[4] + cry * 0.25, g[5], 'YXZ')); eu.order = 'XYZ';
      hr.copy(this.held.position);
      if (this.item?.left && hold === 'dos') { left = t0.set(...this.item.left).applyQuaternion(this.held.quaternion).add(this.held.position); hl.copy(left); }
      if (hold === 'hombro') hl.lerp(t0.set(-0.4, 0.62, -0.18), aim * 0.9);
      if (hold === 'lanzar') { hr.y -= 0.055; if (aim > 0.1) hl.lerp(t0.set(-0.3, 0.72 + pitch * 0.12, -0.3), aim * (0.35 + c.charge * 0.65)); }
    }
    const fast = this.first ? 1 : 1 - Math.exp(-26 * dt);
    this.hr.lerp(hr, this.mesh && this.held.visible ? 1 : fast); this.hl.lerp(hl, left ? Math.max(fast, 0.6) : fast);
    reach(this.arm[1], m1, qp, this.hr, d1.set(0.75, -0.55, 0.55), null);
    reach(this.arm[0], m1, qp, this.hl, d1.set(-0.75, -0.55, 0.55), null);
    qh.copy(hips.quaternion);
    for (const i of [0, 1] as const) { const f = foot[i]; reach(this.leg[i], hips.matrix, qh, d2.set(f.x, f.y, f.z), d1.set(i ? 0.25 : -0.25, 0, -1), qt.setFromEuler(eu.set(f.r, i ? -0.1 : 0.1, 0)), 1.4); }

    this.face(s, c, an, at, time, ear, hat, tail);

    // ── Accesorios de estado ──
    const chute = this.extra('chute', w.chute > 0.03, () => { const m = itemMesh(objectItem('paracaidas')); m.position.y = 2.25; b[0]!.add(m); return m; });
    if (chute) { chute.scale.setScalar(clamp(w.chute, 0.05, 1)); chute.rotation.set(Math.sin(time * 1.3) * 0.08, 0, Math.cos(time * 1.1) * 0.08); }
    const bush = this.extra('bush', w.bush > 0.03, () => { const m = new THREE.Mesh(propModel('arbusto', 0).geo, propMaterial()); m.castShadow = true; b[0]!.add(m); return m; });
    if (bush) { const kk = w.bush * (1 + Math.sin(time * 2.2) * 0.012); bush.scale.set(0.82 * kk, 1.12 * kk, 0.82 * kk); bush.rotation.y = this.seed; }
    this.extra('jet', s.jet > 0, () => { const m = itemMesh(objectItem('mochila')); m.position.set(0, 0, 0.1); b[B.pack]!.add(m); return m; });
    this.extra('rope', s.captive, () => { const m = itemMesh(objectItem('cuerda')); m.position.set(0, -0.1, 0); b[B.chest]!.add(m); return m; });
    const tr = this.extra('truffle', s.carry, () => { const m = itemMesh(objectItem('trufa')); m.position.set(0, 0.1, 0.2); m.scale.setScalar(1.35); b[B.pack]!.add(m); return m; });
    if (tr) tr.rotation.y = Math.sin(time) * 0.2;
    const bub = this.extra('bubble', w.sleep > 0.4, () => { const m = new THREE.Mesh(objectItem('burbuja').geo, SNOT); m.position.set(0.055, SNOUT_Y, -0.45); b[B.head]!.add(m); return m; });
    if (bub) bub.scale.setScalar(0.5 + (breath * 0.5 + 0.5) * 1.5);

    // ── Aspecto ──
    this.flash = Math.max(0, this.flash - dt * 4.5);
    const lost = 1 - clamp(s.hp / Math.max(1, s.maxHp), 0, 1), u = this.uni.uState.value;
    u.x = damp(u.x, clamp(lost * lost * 0.34 + (s.burn > 0 ? 0.3 : 0) + (s.dying ? 0.08 : 0), 0, 0.5), 3, dt);
    u.y = this.flash * 0.9 + inf * (0.25 + Math.sin(time * 30) * 0.2); u.z = w.sick; u.w = w.sleep * 0.4;
    b[B.venda]!.scale.setScalar(lost > 0.55 && !s.dying ? 1 : 0.0001);

    this.headPos.set(0, 1.55 * (s.bigHead ? 1.12 : 1) + rootY - w.sit * 0.2, 0).add(this.group.position);
    const d = c.camera ? (c.camera.distanceTo(this.headPos) * (c.zoom ?? 1)) / DETAIL.k : 0;
    this.detail(d < (this.lod === 0 ? 10.5 : 9) ? 0 : d < (this.lod === 2 ? 23 : 26) ? 1 : 2);
    this.first = false;
  }
  private detail(lod: number): void {
    this.lod = lod;
    this.looks.forEach((m, i) => { m.visible = i === lod; }); this.shades.forEach((m, i) => { m.visible = i === (lod ? 1 : 0); });
  }
  private plant = 0;

  /** Dónde y cómo se sujeta el arma en este instante. */
  private grip(hold: string, id: WeaponId | null, pitch: number, rn: number, aim: number, c: ActorCtx): Grip {
    const a = this.act, at = a?.t ?? 9;
    const mix = (p: Grip, q: Grip, k: number): Grip => p.map((v, i) => v + (q[i]! - v) * k) as Grip;
    const e = (x: number, y: number): number => smoothstep(x, y, at);
    switch (hold) {
      case 'dos': {
        let p = mix([0.2, 0.61, -0.31, -0.34, 0.55, 0.05], [0.2, 0.67, -0.3, 0.42, 0.72, 0], rn);
        p = mix(p, [0.155, 0.74, -0.25, pitch, 0, 0], aim);
        if (a?.n === 'golpe') { const w = e(0, 0.12) * (1 - e(0.13, 0.22)), z = e(0.13, 0.24) * (1 - e(0.42, 0.62)); p = mix(p, [0.2, 0.72, -0.08, 0.05, 0.05, 0], w); p = mix(p, [0.08, 0.76, -0.52, 0.02, 0.04, 0], z); }
        if (a?.n === 'cava') { const w = e(0, 0.12) * (1 - e(0.14, 0.26)), z = e(0.14, 0.28) * (1 - e(0.34, 0.5)), l = e(0.34, 0.46) * (1 - e(0.5, 0.6)); p = mix(p, [0.12, 0.86, -0.2, 0.2, 0, 0], w); p = mix(p, [0.08, 0.6, -0.4, -1.05, 0, 0], z); p = mix(p, [0.1, 0.8, -0.3, 0.5, -0.5, 0.5], l); }
        return p;
      }
      case 'hombro': return mix(mix([0.345, 0.79, -0.04, 0.5, 0.06, 0], [0.345, 0.8, -0.02, 0.72, 0.1, 0], rn), [0.345, 0.82, -0.06, pitch, 0, 0], aim);
      case 'lanzar': {
        const cg = c.charging ? c.charge : 0;
        let p = mix([0.36, 0.6, -0.2, 0, 0, 0], [0.36, 0.66, -0.16, 0, 0, 0], rn);
        p = mix(p, [0.34, 0.78, -0.24, 0, 0, 0], aim);
        if (c.charging) p = mix(p, [0.4, 1.0, 0.16, -0.5, 0, -0.3], 0.35 + cg * 0.65);
        if (a?.n === 'lanza') p = mix(mix(p, [0.12, 1.02, -0.46, 0, 0, 0], e(0, 0.09)), [-0.02, 0.5, -0.42, 0, 0, 0], e(0.1, 0.3) * (1 - e(0.4, 0.6)));
        return p;
      }
      case 'mano': {
        const cat = id ? weapon(id).cat : 'fuego';
        if (a?.n === 'come') return mix([0.34, 0.6, -0.2, 0, 0, 0], [0.07, 0.95, -0.44, 0.15, 0.5, 0], e(0, 0.18) * (1 - e(0.75, 0.9)));
        if (cat === 'cuerpo') {
          let p = mix([0.36, 0.55, -0.16, 0.55, -0.1, 0], [0.36, 0.64, -0.14, 0.9, -0.15, 0], rn);
          p = mix(p, [0.34, 0.72, -0.22, 0.75, 0.15, 0], aim);
          if (a?.n === 'golpe') { const w = e(0, 0.12) * (1 - e(0.15, 0.24)), z = e(0.15, 0.27) * (1 - e(0.44, 0.62)); p = mix(p, [0.46, 0.92, 0.08, 1.5, -0.5, 0], w); p = mix(p, [-0.04, 0.72, -0.46, -0.1, 0.85, 0.3], z); }
          return p;
        }
        if (cat === 'fuego') return mix(mix([0.36, 0.54, -0.14, -0.6, 0, 0], [0.35, 0.68, -0.12, 0.9, 0, 0], rn), [0.17, 0.77, -0.38, pitch, 0, 0], aim);
        return mix([0.34, 0.58, -0.24, 0, 0, 0], [0.3, 0.68, -0.3, 0, 0, 0], aim);
      }
      default: return [0.34, 0.5, -0.1, 0, 0, 0];
    }
  }

  /** Ojos, párpados, cejas, boca, orejas y rabo. */
  private face(s: ActorState, c: ActorCtx, an: ActName | null, at: number, time: number, ear: number, hat: number, tail: number): void {
    const { dt } = c, b = this.bones, m = this.emote, w = this.w, L = this.look;
    m.mad = Math.max(0, m.mad - dt * 0.8); m.fear = Math.max(0, m.fear - dt * 0.7); m.joy = Math.max(0, m.joy - dt); m.shut = Math.max(0, m.shut - dt);
    this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.4 + hash01(time * 3.1) * 3.6;
    const fear = Math.max(m.fear, w.panic, w.fly * 0.9), joy = Math.max(m.joy > 0 ? 1 : 0, an === 'celebra' || an === 'risa' ? 1 : 0);
    let lid = 0.72 + fear * 0.3;
    if (w.aim > 0.5 && c.active) lid = 0.6;
    lid -= w.sick * 0.3 + (s.dying ? 0.45 + Math.sin(time * 5) * 0.12 : 0);
    if (joy) lid = -0.1;
    if (an === 'llora' || an === 'aprieta') lid = -0.75;
    if (this.blink < 0 || m.shut > 0 || w.sleep > 0.5) lid = -1.05;
    // Al apuntar guiña el ojo izquierdo.
    const wink = c.active && w.aim > 0.8 && s.weapon !== 'pasar' && (c.charging || weapon(s.weapon).cat === 'fuego') ? 1 : 0;
    this.lid[0] = damp(this.lid[0]!, wink ? -0.9 : lid, 30, dt); this.lid[1] = damp(this.lid[1]!, lid, 30, dt);
    b[B.lidL]!.rotation.x = this.lid[0]!; b[B.lidR]!.rotation.x = this.lid[1]!;
    const ps = 1 - fear * 0.28;
    for (const [i, e] of [[B.pupL, -1], [B.pupR, 1]] as const) {
      const p = b[i]!, dz = s.dying ? time * 6 + e : 0;
      p.rotation.set(-L.py * -0.3 + (s.dying ? Math.sin(dz) * 0.35 : 0), L.px * 0.42 + (s.dying ? Math.cos(dz) * 0.35 : 0), 0);
      const shut = clamp((-0.15 - this.lid[e < 0 ? 0 : 1]!) * 2.4, 0, 1); p.scale.set(ps, ps, 1).multiplyScalar(1 - shut * 0.3);
    }
    const mad = Math.max(m.mad, w.aim * 0.6) * (1 - fear), worry = Math.max(fear, w.sick * 0.7, an === 'llora' ? 1 : 0, s.dying ? 0.8 : 0);
    this.brow[0] = damp(this.brow[0]!, mad * 0.3 - worry * 0.5 - joy * 0.25, 14, dt); this.brow[1] = damp(this.brow[1]!, worry * 0.045 + joy * 0.035 - mad * 0.012, 14, dt);
    for (const [i, e] of [[B.browL, -1], [B.browR, 1]] as const) {
      const p = b[i]!, r = REST[i]!.p, h = REST[B.head]!.p;
      p.position.set(r[0] - h[0], r[1] - h[1] + this.brow[1]!, r[2] - h[2]);
      p.rotation.z = e * this.brow[0]!;
    }
    this.talk = Math.max(0, this.talk - dt);
    const open = this.talk > 0 ? 0.12 + Math.abs(Math.sin(time * 17) * Math.sin(time * 7.3 + 1)) * 0.42 : w.fly > 0.4 || w.panic > 0.4 ? 0.42 + Math.sin(time * 20) * 0.08 : joy ? 0.3 : w.sleep > 0.5 ? 0.08 + Math.max(0, Math.sin(time * 1.3)) * 0.14 : 0;
    this.jaw = damp(this.jaw, open, 24, dt);
    b[B.jaw]!.rotation.x = -this.jaw;
    const tw = Math.max(0, Math.sin(time * 0.7) - 0.93) * 6 * Math.sin(time * 34);
    b[B.earL]!.rotation.set(ear * 0.9, 0, ear * 0.35 + tw * 0.4 + worry * 0.35); b[B.earR]!.rotation.set(ear * 0.9, 0, -ear * 0.35 - worry * 0.35);
    b[B.tail]!.rotation.set(-ear * 0.4, 0, tail);
    b[B.hat]!.rotation.set(hat, 0, 0); b[B.hat]!.position.y = REST[B.hat]!.p[1] - REST[B.head]!.p[1] + Math.max(0, hat) * 0.12;
    void at;
  }
  private lid = [0.7, 0.7]; private brow = [0, 0]; private jaw = 0;

  dispose(): void { this.looks[0]!.skeleton.dispose(); (this.looks[0]!.material as THREE.Material).dispose(); }
}

const SNOT = new THREE.MeshStandardMaterial({ color: '#e8f7ff', transparent: true, opacity: 0.5, roughness: 0.08, metalness: 0, emissive: '#7fb4c8', emissiveIntensity: 0.25 });
const SNOUT_Y = 1.045 - REST[B.head]!.p[1];

interface Foot { x: number; y: number; z: number; r: number }
const d1 = new V(), d2 = new V(), up0 = new V();
const t1y = (q: THREE.Quaternion): number => up0.set(0, 1, 0).applyQuaternion(q).y;
const sqAdd = (s: Spring, v: number): void => { s.v += v; };
void ONE;
