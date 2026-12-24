import * as THREE from 'three';
import { prop, type PropId } from '../data/props';
import { hash01 } from '../core/rng';
import type { Structure } from '../sim/types';
import { DETAIL } from './gfx';
import { propDepthMaterial, propMaterial } from './kit';
import { propModel, variants } from './propModels';
import { shadeOnly, type Sky } from './sky';
import type { TerrainView } from './terrainView';

/** Un modelo del mapa con sus tres dibujos: de cerca, de lejos y la sombra. */
interface Batch { prop: PropId; variant: number; items: Item[]; cap: number; near: THREE.InstancedMesh; far: THREE.InstancedMesh; shade: THREE.InstancedMesh; dirty: boolean; n0: number; n1: number }
interface Item { s: Structure; batch: Batch; m: THREE.Matrix4; tone: THREE.Color; ball: THREE.Sphere; at: number; y: number; hp: number; dead: boolean; tiltX: number; tiltZ: number; shake: number; spin: THREE.Mesh | null; speed: number; grow: number }

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), v3 = new THREE.Vector3();
const frustum = new THREE.Frustum(), slice = [new THREE.Sphere(), new THREE.Sphere()] as const;
const enum At { Near = 1, Far = 2, Shade0 = 4, Shade1 = 8 }

/** ¿La sombra de `a`, en la dirección del sol, puede caer dentro de `b`? */
const shades = (a: THREE.Sphere, b: THREE.Sphere, sun: THREE.Vector3): boolean => {
  v3.subVectors(b.center, a.center);
  const down = -v3.dot(sun), r = a.radius + b.radius;
  return down > -r && v3.lengthSq() - down * down < r * r;
};

/** Objetos del mapa: un dibujo por modelo, con una instancia por objeto. */
export class PropsView {
  readonly group = new THREE.Group();
  private readonly batches = new Map<string, Batch>();
  private readonly items: Item[] = [];

  constructor(private readonly list: readonly Structure[], private readonly ground: TerrainView) {
    const count = new Map<string, number>();
    for (const s of list) { const k = this.keyOf(s); count.set(k, (count.get(k) ?? 0) + 1); }
    for (const s of list) this.add(s, count.get(this.keyOf(s))!);
  }

  private variantOf(s: Structure): number { return Math.floor(hash01(s.seed * 7 + 3) * variants(s.prop)) % variants(s.prop); }
  private keyOf(s: Structure): string { return `${s.prop}#${this.variantOf(s)}`; }

  private batch(s: Structure, cap: number): Batch {
    const key = this.keyOf(s), old = this.batches.get(key);
    if (old && old.items.length < old.cap) return old;
    const variant = this.variantOf(s), size = old ? old.cap * 2 + 4 : cap;
    const make = (far: boolean, shade: boolean): THREE.InstancedMesh => {
      const m = new THREE.InstancedMesh(propModel(s.prop, variant, far).geo, propMaterial(), size);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // El reparto y el descarte se hacen aquí, en `cull`.
      m.frustumCulled = false; m.visible = false; m.count = 0;
      if (shade) { shadeOnly(m); m.customDepthMaterial = propDepthMaterial(); } else { m.receiveShadow = true; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(size * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage); }
      this.group.add(m);
      return m;
    };
    const near = make(false, false), far = make(true, false), shade = make(true, true);
    if (old) {
      for (const m of [old.near, old.far, old.shade]) { this.group.remove(m); m.dispose(); }
      Object.assign(old, { near, far, shade, cap: size, dirty: true });
      this.hook(old);
      return old;
    }
    const b: Batch = { prop: s.prop, variant, items: [], cap: size, near, far, shade, dirty: true, n0: 0, n1: 0 };
    this.batches.set(key, b);
    this.hook(b);
    return b;
  }

  /** En la cascada cercana solo se dibuja lo que puede dar sombra en ella: va lo primero en la lista. */
  private hook(b: Batch): void {
    b.shade.onBeforeShadow = (_r, _o, _c, cam) => { b.shade.count = cam === this.sky?.sun.shadow.getCamera(0) ? b.n0 : b.n1; };
  }
  private sky: Sky | null = null;

  private add(s: Structure, cap = 4, grow = 1): void {
    const b = this.batch(s, cap);
    const model = propModel(s.prop, b.variant);
    let spin: THREE.Mesh | null = null;
    if (model.spin) {
      spin = new THREE.Mesh(model.spin.geo, propMaterial());
      spin.castShadow = true;
      this.group.add(spin);
    }
    const it: Item = { s, batch: b, m: new THREE.Matrix4(), tone: new THREE.Color(1, 1, 1), ball: new THREE.Sphere(), at: 0, y: s.y, hp: s.hp, dead: s.dead, tiltX: 0, tiltZ: 0, shake: 0, spin, speed: model.spin?.speed ?? 0, grow };
    b.items.push(it);
    this.items.push(it);
    this.place(it, 0);
    this.tint(it);
    if (!s.dead) this.shade(it, 1);
  }

  private shade(it: Item, k: number): void {
    const d = prop(it.s.prop);
    if (d.fixed) return;
    const big = it.s.prop === 'arbusto' || d.mat === 'planta' ? 0.75 : 1;
    for (const o of d.solids) {
      if (o.y > 0.5) continue;
      const c = Math.cos(it.s.yaw), n = Math.sin(it.s.yaw), sc = it.s.scale;
      const cx = it.s.x + (o.x * c + o.z * n) * sc, cz = it.s.z + (-o.x * n + o.z * c) * sc;
      if (o.k === 'cil') { this.ground.addContact(cx, cz, Math.max(o.hx, 0.45) * sc * (d.mat === 'planta' ? 2.6 : 1.25), k * 0.8 * big); continue; }
      // Una caja se reparte en discos.
      const r = Math.min(o.hx, o.hz) * sc, L = Math.max(o.hx, o.hz) * sc, along = o.hx > o.hz;
      const steps = Math.max(1, Math.ceil(L / Math.max(0.5, r)));
      for (let i = 0; i < steps; i++) {
        const f = steps === 1 ? 0 : ((i / (steps - 1)) * 2 - 1) * (L - r);
        const lx = along ? f : 0, lz = along ? 0 : f;
        this.ground.addContact(cx + lx * c + lz * n, cz - lx * n + lz * c, r * 1.15, (k * 0.85) / Math.max(1, Math.min(2.2, (2 * r) / ((2 * (L - r)) / Math.max(1, steps - 1) || 2 * r))));
      }
    }
  }

  private place(it: Item, time: number): void {
    const { s } = it;
    const j = it.shake > 0 ? Math.sin(time * 60) * it.shake * 0.05 : 0;
    e.set(it.tiltX + j, s.yaw, it.tiltZ + j * 0.7, 'YXZ');
    q.setFromEuler(e);
    const sc = it.dead ? 0 : s.scale * (0.96 + hash01(s.seed) * 0.08) * it.grow;
    it.m.compose(p3.set(s.x, it.y, s.z), q, s3.set(sc, sc, sc));
    it.ball.copy(it.batch.near.geometry.boundingSphere!).applyMatrix4(it.m);
    it.batch.dirty = true;
    if (it.spin) {
      const sp = propModel(s.prop, it.batch.variant).spin!;
      it.spin.visible = !it.dead;
      it.spin.position.set(sp.x, sp.y, sp.z).multiplyScalar(sc).applyQuaternion(q).add(p3);
      e.set(0, s.yaw, time * it.speed, 'YXZ');
      it.spin.quaternion.setFromEuler(e);
      it.spin.scale.setScalar(sc);
    }
  }

  private tint(it: Item): void {
    const { s } = it;
    const d = prop(s.prop);
    const h = hash01(s.seed * 3 + 1);
    const hurt = s.maxHp > 0 ? 1 - Math.max(0, s.hp) / s.maxHp : 0;
    const k = 1 - hurt * 0.5;
    if (d.mat === 'planta') it.tone.setRGB(k * (0.86 + h * 0.3), k * (0.92 + hash01(s.seed + 9) * 0.16), k * (0.84 + h * 0.12));
    else it.tone.setRGB(k * (0.94 + h * 0.1), k * (0.94 + h * 0.08), k * (0.95 + h * 0.06));
    it.batch.dirty = true;
  }

  /** Sacudida por un impacto cercano. */
  shake(id: number, k: number): void { const it = this.items[id]; if (it) it.shake = Math.max(it.shake, k); }

  update(dt: number, time: number): void {
    while (this.items.length < this.list.length) this.add(this.list[this.items.length]!, 4, 0.01);
    for (const it of this.items) {
      const { s } = it;
      let moved = false;
      if (s.hp !== it.hp) {
        const lost = (it.hp - s.hp) / Math.max(1, s.maxHp);
        it.hp = s.hp;
        it.shake = Math.min(1.6, 0.5 + lost * 2);
        // Con el daño los objetos pequeños se van torciendo.
        if (!prop(s.prop).building && !prop(s.prop).fixed) { it.tiltX += (hash01(s.seed + s.hp) - 0.5) * lost * 0.35; it.tiltZ += (hash01(s.seed - s.hp) - 0.5) * lost * 0.35; }
        this.tint(it);
        moved = true;
      }
      if (s.dead !== it.dead) { it.dead = s.dead; if (s.dead) this.shade(it, -1); moved = true; }
      if (it.dead) { if (moved) this.place(it, time); continue; }
      if (it.grow < 1) { it.grow = Math.min(1, it.grow + dt * 5); moved = true; }
      if (it.y !== s.y) { it.y += (s.y - it.y) * Math.min(1, dt * 9); if (Math.abs(it.y - s.y) < 0.004) it.y = s.y; moved = true; }
      if (it.shake > 0) { it.shake = Math.max(0, it.shake - dt * 3.2); moved = true; }
      if (moved || it.spin) this.place(it, time);
    }
  }

  /** Decide qué se dibuja desde esta cámara, con cuánto detalle y qué da sombra en cada cascada. */
  cull(cam: THREE.PerspectiveCamera, sky: Sky): void {
    this.sky = sky;
    cam.updateMatrixWorld();
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const eye = cam.position, half = Math.tan((cam.fov * Math.PI) / 360), zoom = half / 0.554 / DETAIL.k, tg2 = half * half * (1 + cam.aspect * cam.aspect);
    cam.getWorldDirection(p3);
    for (const [i, end] of sky.splits(cam).entries()) {
      // Esfera que envuelve el tronco de visión hasta `end`.
      const t = Math.min(end, (end * (1 + tg2)) / 2);
      slice[i]!.center.copy(eye).addScaledVector(p3, t); slice[i]!.radius = Math.sqrt((end - t) ** 2 + end * end * tg2) + 0.5;
    }
    for (const b of this.batches.values()) {
      const plant = prop(b.prop).mat === 'planta';
      let dirty = b.dirty;
      for (const it of b.items) {
        let at = 0;
        if (!it.dead) {
          const r = it.ball.radius;
          if (frustum.intersectsSphere(it.ball)) {
            const lim = (plant ? 9 + r * 4.2 : 7 + r * 2.8) * (it.at & At.Near ? 1.12 : 1);
            at = it.ball.center.distanceTo(eye) * zoom < lim ? At.Near : At.Far;
          }
          if (shades(it.ball, slice[1], sky.dir)) at |= shades(it.ball, slice[0], sky.dir) ? At.Shade0 : At.Shade1;
        }
        if (at !== it.at) { it.at = at; dirty = true; }
      }
      if (dirty) this.deal(b);
    }
  }

  private deal(b: Batch): void {
    b.dirty = false;
    const put = (m: THREE.InstancedMesh, mask: At, from = 0): number => {
      const M = m.instanceMatrix.array as Float32Array, C = m.instanceColor?.array as Float32Array | undefined;
      let n = from;
      for (const it of b.items) if (it.at & mask) { it.m.toArray(M, n * 16); if (C) it.tone.toArray(C, n * 3); n++; }
      if (n > from) for (const a of [m.instanceMatrix, m.instanceColor]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
      m.count = n; m.visible = n > 0;
      return n;
    };
    put(b.near, At.Near); put(b.far, At.Far);
    b.n0 = put(b.shade, At.Shade0); b.n1 = put(b.shade, At.Shade1, b.n0);
  }

  dispose(): void { for (const b of this.batches.values()) for (const m of [b.near, b.far, b.shade]) m.dispose(); }
}
