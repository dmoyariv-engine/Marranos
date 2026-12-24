import * as THREE from 'three';
import { prop, type PropId } from '../data/props';
import { hash01 } from '../core/rng';
import type { Structure } from '../sim/types';
import { propDepthMaterial, propMaterial } from './kit';
import { propModel, variants } from './propModels';
import type { TerrainView } from './terrainView';

interface Batch { mesh: THREE.InstancedMesh; used: number; key: string; prop: PropId; variant: number }
interface Item { s: Structure; batch: Batch; slot: number; y: number; hp: number; dead: boolean; tilt: number; tiltX: number; tiltZ: number; shake: number; spin: THREE.Mesh | null; speed: number; grow: number }

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color();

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
    const key = this.keyOf(s);
    let b = this.batches.get(key);
    if (b && b.used < b.mesh.instanceMatrix.count) return b;
    const variant = this.variantOf(s), size = b ? b.used * 2 + 4 : cap;
    const mesh = new THREE.InstancedMesh(propModel(s.prop, variant).geo, propMaterial(), size);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(size * 3).fill(1), 3);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = propDepthMaterial();
    if (b) {
      (mesh.instanceMatrix.array as Float32Array).set(b.mesh.instanceMatrix.array as Float32Array);
      (mesh.instanceColor.array as Float32Array).set(b.mesh.instanceColor!.array as Float32Array);
      this.group.remove(b.mesh); b.mesh.dispose();
      b.mesh = mesh;
    } else {
      b = { mesh, used: 0, key, prop: s.prop, variant };
      this.batches.set(key, b);
    }
    mesh.count = b.used;
    this.group.add(mesh);
    return b;
  }

  private add(s: Structure, cap = 4, grow = 1): void {
    const b = this.batch(s, cap);
    const model = propModel(s.prop, b.variant);
    let spin: THREE.Mesh | null = null;
    if (model.spin) {
      spin = new THREE.Mesh(model.spin.geo, propMaterial());
      spin.castShadow = true;
      this.group.add(spin);
    }
    const it: Item = { s, batch: b, slot: b.used++, y: s.y, hp: s.hp, dead: s.dead, tilt: 0, tiltX: 0, tiltZ: 0, shake: 0, spin, speed: model.spin?.speed ?? 0, grow };
    b.mesh.count = b.used;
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
    m4.compose(p3.set(s.x, it.y, s.z), q, s3.set(sc, sc, sc));
    it.batch.mesh.setMatrixAt(it.slot, m4);
    it.batch.mesh.instanceMatrix.needsUpdate = true;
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
    if (d.mat === 'planta') col.setRGB(k * (0.86 + h * 0.3), k * (0.92 + hash01(s.seed + 9) * 0.16), k * (0.84 + h * 0.12));
    else col.setRGB(k * (0.94 + h * 0.1), k * (0.94 + h * 0.08), k * (0.95 + h * 0.06));
    it.batch.mesh.setColorAt(it.slot, col);
    it.batch.mesh.instanceColor!.needsUpdate = true;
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

  dispose(): void { for (const b of this.batches.values()) b.mesh.dispose(); }
}
