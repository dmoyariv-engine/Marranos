import * as THREE from 'three';
import { clamp, damp, dirToYaw, lerp, smoothstep, TAU, yawToDir, type Vec3 } from '../core/math';
import { hash01 } from '../core/rng';
import type { Battle } from '../sim/battle';
import type { Projectile, Zone } from '../sim/types';
import { type Fx, lin, TILE } from './fx';
import { itemMaterial, objectItem } from './items';

const v0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), FWD = new THREE.Vector3(0, 0, -1), eu = new THREE.Euler();

export function objMesh(id: string): THREE.Mesh {
  const m = new THREE.Mesh(objectItem(id).geo, itemMaterial());
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** Vuelan de punta; los demás van dando vueltas. */
const POINTED = new Set(['cohete', 'mortero', 'obus', 'obus_gordo', 'bomba', 'hucha', 'paloma', 'clavo', 'chorizo']);
const TRAIL_GAP: Record<string, number> = { humo: 0.42, fuego: 0.34, chispa: 0.3, gas: 0.5, nada: 0 };

interface Shot { mesh: THREE.Object3D; q: Projectile; last: THREE.Vector3; from: THREE.Vector3 | null; ax: THREE.Vector3; prev: THREE.Vector3; props: THREE.Object3D[] }
interface Plane { g: THREE.Group; prop: THREE.Object3D; t: number; x: number; y: number; z: number; yaw: number; speed: number; t0: number; ham: THREE.Object3D | null }
interface Boar { g: THREE.Group; legs: THREE.Object3D[]; x: number; z: number; ph: number }

/** Todo lo que se mueve y no es un marrano ni un vehículo. */
export class ObjectsView {
  readonly group = new THREE.Group();
  private readonly shots = new Map<number, Shot>();
  private readonly mines = new Map<number, { mesh: THREE.Mesh; blink: number }>();
  private readonly crates = new Map<number, { g: THREE.Group; chute: THREE.Object3D | null; land: number; seed: number }>();
  private readonly boars = new Map<number, Boar>();
  private readonly planes: Plane[] = [];
  private readonly tombs: { mesh: THREE.Object3D; x: number; z: number; t: number; rot: number }[] = [];
  private shark: { g: THREE.Object3D; t: number; x: number; z: number; yaw: number } | null = null;
  private readonly zones = new Map<string, { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; at: string }>();
  /** Bandos que miran la pantalla: deciden qué minas se ven. */
  viewers = 1;
  zoneColor: (z: Zone) => string = () => '#ffd75a';

  constructor(private readonly b: Battle, private readonly fx: Fx) {}

  /** Guarda dónde estaba todo antes de avanzar la partida. */
  before(): void { for (const s of this.shots.values()) s.prev.set(s.q.pos.x, s.q.pos.y, s.q.pos.z); }

  addShot(id: number, from: THREE.Vector3 | null): void {
    const q = this.b.projectiles.find((p) => p.id === id);
    if (!q || this.shots.has(id)) return;
    const g = new THREE.Group(), body = objMesh(q.def.model || 'bolita'), props: THREE.Object3D[] = [];
    g.add(body);
    if (q.def.model === 'hucha' || q.def.model === 'paloma') { /* las alas van en el modelo */ }
    if (q.def.model === 'jamonazo') { const c = objMesh('paracaidas'); c.scale.setScalar(2.2); c.position.y = 6; g.add(c); props.push(c); }
    this.group.add(g);
    const h = hash01(id);
    this.shots.set(id, { mesh: g, q, last: new THREE.Vector3(q.pos.x, q.pos.y, q.pos.z), from: from ? from.clone() : null, ax: new THREE.Vector3(h - 0.5, 0.2, hash01(id + 9) - 0.5).normalize(), prev: new THREE.Vector3(q.pos.x, q.pos.y, q.pos.z), props });
  }

  tomb(x: number, y: number, z: number, yaw: number): void {
    const m = objMesh('lapida');
    m.position.set(x, y, z); m.rotation.y = yaw; m.scale.setScalar(0.01);
    this.group.add(m);
    this.tombs.push({ mesh: m, x, z, t: 0, rot: (hash01(x * 7 + z) - 0.5) * 0.16 });
  }

  plane(x: number, z: number, yaw: number, kind: string): void {
    if (kind === 'estampida') return;
    const g = new THREE.Group(), body = objMesh('avion'), prop = objMesh('helice');
    prop.position.set(0, 0, -1.63); g.add(body, prop); g.scale.setScalar(1.7);
    const gy = Math.max(this.b.terrain.groundAt(x, z), this.b.terrain.water), up = kind === 'jamon' ? 50 : kind === 'traslado' ? 13 : 40.5;
    let speed = 20, off = -17.3, ham: THREE.Object3D | null = null;
    if (kind === 'barbacoa') { speed = 24.7; off = -16.8; }
    if (kind === 'jamon') { off = 0; ham = objMesh('jamonazo'); ham.scale.setScalar(0.62); ham.position.y = -1.6; g.add(ham); }
    if (kind === 'traslado') { speed = 26; off = 14; }
    this.group.add(g);
    this.planes.push({ g, prop, t: 0, x, y: gy + up, z, yaw, speed, t0: 1.1 - off / speed, ham });
  }

  /** Avión más reciente, para seguirlo con la cámara. */
  planePos(): Vec3 | null { return this.planes[this.planes.length - 1]?.g.position ?? null; }

  bite(x: number, z: number): void {
    if (this.shark) this.group.remove(this.shark.g);
    const g = objMesh('tiburon'); g.scale.setScalar(1.25);
    this.group.add(g);
    this.shark = { g, t: 0, x, z, yaw: hash01(x + z) * TAU };
    this.fx.splash(x, this.b.terrain.water, z, 2.2);
  }

  /** Posición dibujada de un proyectil. */
  shotPos(id: number): THREE.Vector3 | null { return this.shots.get(id)?.mesh.position ?? null; }

  update(dt: number, alpha: number, time: number): void {
    const { b, fx } = this;
    // Proyectiles
    for (const [id, s] of this.shots) {
      const q = s.q;
      if (q.dead || !b.projectiles.includes(q)) { this.group.remove(s.mesh); this.shots.delete(id); continue; }
      s.mesh.visible = q.delay <= 0;
      if (!s.mesh.visible) continue;
      const p = s.mesh.position.set(q.pos.x, q.pos.y, q.pos.z);
      if (s.prev.distanceToSquared(p) < 9) p.lerpVectors(s.prev, p.clone(), alpha);
      if (s.from) { const u = q.age / 0.16; if (u < 1) p.lerpVectors(s.from, p.clone(), smoothstep(0, 1, u)); else s.from = null; }
      const sp = Math.hypot(q.vel.x, q.vel.y, q.vel.z), m = q.def.model;
      if (POINTED.has(m)) {
        if (sp > 0.6) { s.mesh.quaternion.setFromUnitVectors(FWD, v0.set(q.vel.x / sp, q.vel.y / sp, q.vel.z / sp)); eu.set(0, dirToYaw(q.vel.x, q.vel.z), 0); if (m === 'hucha' || m === 'paloma') { const pt = Math.asin(clamp(q.vel.y / sp, -1, 1)); s.mesh.rotation.set(pt, eu.y, 0, 'YXZ'); } else if (m !== 'bomba') s.mesh.rotateZ(time * 9); }
      } else if (m === 'jamonazo') { s.mesh.rotation.set(Math.sin(time * 2) * 0.12, time * 0.4, Math.cos(time * 1.7) * 0.12); } else if (m === 'tnt' || m === 'fabada' || q.rest) { /* quieto en el suelo */ } else {
        // Rueda o voltea según avance.
        const r = Math.max(0.12, q.def.radius ?? 0.14), k = q.def.roll ? 1 / r : 0.55 / r;
        v0.set(q.vel.z, 0, -q.vel.x); if (v0.lengthSq() < 0.01) v0.copy(s.ax); v0.normalize();
        s.mesh.quaternion.premultiply(q0.setFromAxisAngle(v0, sp * dt * k));
      }
      const kind = q.def.trail ?? (q.timer ? 'chispa' : 'nada'), gap = TRAIL_GAP[kind]!;
      if (gap > 0) {
        const d = s.last.distanceTo(p);
        if (d > gap) { const n = Math.min(5, Math.floor(d / gap)); for (let i = 1; i <= n; i++) { v0.lerpVectors(s.last, p, i / n); fx.trail(kind, v0.x, v0.y, v0.z); } s.last.copy(p); } else if (kind === 'chispa' && Math.random() < dt * 24) fx.trail('chispa', p.x, p.y + 0.18, p.z);
      }
      if (q.timer) { const beat = q.fuse < 2 ? 7 : 3; s.mesh.scale.setScalar(1 + Math.max(0, Math.sin(time * beat * TAU * 0.5)) * 0.07); }
    }
    // Minas
    for (const m of b.mines) {
      let v = this.mines.get(m.id);
      const show = !m.dead && ((m.known & this.viewers) !== 0 || m.trig >= 0);
      if (!v) { if (!show) continue; v = { mesh: objMesh(m.jumping ? 'saltarina' : 'mina'), blink: 0 }; v.mesh.rotation.y = hash01(m.id) * TAU; this.group.add(v.mesh); this.mines.set(m.id, v); }
      v.mesh.visible = show;
      if (!show) continue;
      v.mesh.position.set(m.pos.x, m.pos.y - 0.02, m.pos.z);
      if (m.jumping && m.trig >= 0) v.mesh.rotation.y += dt * 14;
      v.blink += dt * (m.trig >= 0 ? 9 : 0.5);
      if (v.blink > 1) { v.blink = 0; fx.parts.add({ x: m.pos.x, y: m.pos.y + 0.18, z: m.pos.z, s0: 0.2, s1: 0.3, life: 0.2, c: lin('#ff3a20', 4), a: m.trig >= 0 ? 1 : 0.55, tile: TILE.glow, glow: 1 }); }
    }
    // Cajas
    for (const c of b.crates) {
      let v = this.crates.get(c.id);
      if (c.dead) { if (v) { this.group.remove(v.g); this.crates.delete(c.id); } continue; }
      if (!v) {
        const g = new THREE.Group(); g.add(objMesh(c.tag === 'trufa' ? 'trufa' : c.kind === 'trampa' ? 'caja_arma' : `caja_${c.kind}`));
        let chute: THREE.Object3D | null = null;
        if (c.chute) { chute = objMesh('paracaidas'); chute.position.y = 2.1; chute.scale.setScalar(1.2); g.add(chute); }
        g.rotation.y = hash01(c.id) * TAU; this.group.add(g);
        v = { g, chute, land: 9, seed: hash01(c.id + 3) * 9 }; this.crates.set(c.id, v);
      }
      const g = v.g;
      g.position.set(c.pos.x, c.pos.y, c.pos.z);
      if (c.chute) { g.rotation.x = Math.sin(time * 1.6 + v.seed) * 0.1; g.rotation.z = Math.cos(time * 1.3 + v.seed) * 0.1; v.land = 0; } else {
        v.land += dt;
        g.rotation.x = damp(g.rotation.x, 0, 12, dt); g.rotation.z = damp(g.rotation.z, 0, 12, dt);
        const sq = Math.exp(-v.land * 6) * Math.sin(v.land * 22) * 0.28; g.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
        if (v.chute) { v.chute.scale.set(1.2 + v.land * 0.6, Math.max(0.02, 1.2 - v.land * 2), 1.2 + v.land * 0.6); v.chute.position.y = Math.max(0.6, 2.1 - v.land * 2.4); if (v.land > 0.7) { g.remove(v.chute); v.chute = null; } }
        if (c.kind === 'medalla' || c.kind === 'objetivo') { g.position.y += 0.22 + Math.sin(time * 2.4 + v.seed) * 0.09; g.rotation.y += dt * 1.1; if (Math.random() < dt * 1.6) fx.sign(TILE.star, c.pos.x, c.pos.y + 0.8, c.pos.z, lin('#ffd75a', 2), 1, 0.13); }
      }
    }
    // Jabalíes
    const seen = new Set<number>();
    for (const o of b.boars) {
      seen.add(o.id);
      let v = this.boars.get(o.id);
      if (!v) {
        const g = new THREE.Group(); g.add(objMesh('jabali'));
        const legs = [[-0.2, -0.36], [0.2, -0.36], [-0.2, 0.34], [0.2, 0.34]].map(([x, z]) => { const l = objMesh('pata'); l.position.set(x!, 0.42, z!); g.add(l); return l; });
        this.group.add(g); v = { g, legs, x: o.x, z: o.z, ph: hash01(o.id) * 9 }; this.boars.set(o.id, v);
      }
      v.g.visible = o.delay <= 0;
      const mv = Math.hypot(o.x - v.x, o.z - v.z); v.x = o.x; v.z = o.z; v.ph += mv * 3.4;
      const hop = Math.abs(Math.sin(v.ph)) * 0.2;
      v.g.position.set(o.x, o.y + hop, o.z); v.g.rotation.set(Math.sin(v.ph * 2) * 0.14, o.yaw, 0, 'YXZ');
      v.legs.forEach((l, i) => { l.rotation.x = Math.sin(v!.ph + (i < 2 ? 0 : 2.4) + (i % 2) * 0.5) * 1.0; });
      if (v.g.visible && Math.random() < dt * 26) fx.step(o.x, o.y, o.z, 2, 1.7);
    }
    for (const [id, v] of this.boars) if (!seen.has(id)) { fx.step(v.x, v.g.position.y, v.z, 2, 3); this.group.remove(v.g); this.boars.delete(id); }
    // Aviones
    for (let i = this.planes.length - 1; i >= 0; i--) {
      const p = this.planes[i]!; p.t += dt;
      const f = yawToDir(p.yaw), u = (p.t - p.t0) * p.speed, climb = Math.max(0, u - 26) * 0.24;
      p.g.position.set(p.x + f.x * u, p.y + climb + Math.sin(time * 2.2) * 0.25, p.z + f.z * u);
      p.g.rotation.set(climb > 0 ? 0.24 : 0, p.yaw, Math.sin(time * 1.6) * 0.07, 'YXZ');
      p.prop.rotation.z += dt * 42;
      if (p.ham && p.t > 1.08) { p.g.remove(p.ham); p.ham = null; }
      if (Math.random() < dt * 14) fx.puff(p.g.position.x - f.x * 3, p.g.position.y, p.g.position.z - f.z * 3, 0.9, 1.4, lin('#f4efe6'), lin('#d6d0c6'), 0.5, [0, 0.2, 0], 1);
      if (u > 95) { this.group.remove(p.g); this.planes.splice(i, 1); }
    }
    // Tiburón
    const sh = this.shark;
    if (sh) {
      sh.t += dt;
      const u = sh.t / 1.15, w = b.terrain.water, f = yawToDir(sh.yaw), along = lerp(-2.6, 2.8, u), y = w - 1.4 + Math.sin(Math.min(1, u) * Math.PI) * 3.1;
      sh.g.position.set(sh.x + f.x * along, y, sh.z + f.z * along); sh.g.rotation.set(lerp(1.05, -1.25, u), sh.yaw, 0, 'YXZ');
      if (u > 0.92 && u - dt / 1.15 <= 0.92) fx.splash(sh.g.position.x, w, sh.g.position.z, 2.4);
      if (u >= 1.1) { this.group.remove(sh.g); this.shark = null; }
    }
    // Lápidas
    for (const t of this.tombs) {
      if (t.t < 1) { t.t = Math.min(1, t.t + dt * 2.6); const e = 1 + 2.2 * (t.t - 1) ** 3 + 1.2 * (t.t - 1) ** 2; t.mesh.scale.setScalar(Math.max(0.01, e)); }
      const g = b.floorAt(t.x, t.z, t.mesh.position.y + 0.8); t.mesh.position.y = damp(t.mesh.position.y, g, 10, dt); t.mesh.rotation.z = t.rot;
    }
    // Zonas
    for (const z of b.zones) {
      let v = this.zones.get(z.id);
      if (!v) { if (!z.show) continue; v = this.zoneMesh(); this.zones.set(z.id, v); }
      v.mesh.visible = z.show;
      if (!z.show) continue;
      const at = `${z.x},${z.z},${b.terrain.version}`; if (v.at !== at) { v.at = at; this.drape(v.mesh, z); }
      // Al llegar, la pared de luz se retira para no estorbar.
      const p = b.activePig, k = p ? clamp((Math.hypot(p.pos.x - z.x, p.pos.z - z.z) - z.r) / 5, 0.12, 1) : 1;
      v.mat.uniforms.uK!.value = damp(v.mat.uniforms.uK!.value as number, k, 4, dt);
      v.mat.uniforms.uT!.value = time; (v.mat.uniforms.uC!.value as THREE.Color).set(this.zoneColor(z));
    }
  }

  private zoneMesh(): { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; at: string } {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uK: { value: 1 }, uC: { value: new THREE.Color() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uT, uK; uniform vec3 uC; varying vec2 vU; void main() { float v = 1.0 - vU.y; float s = smoothstep(0.2, 0.3, abs(fract(vU.x * 26.0 + vU.y * 1.5 - uT * 0.12) - 0.5)); float up = fract(vU.y * 1.4 - uT * 0.35); float a = (pow(v, 1.7) * (0.26 + 0.2 * s) + smoothstep(0.1, 0.0, abs(up - 0.5)) * v * 0.16) * uK + smoothstep(0.075, 0.045, vU.y) * 0.8; gl_FragColor = vec4(uC * (1.0 + 0.25 * v), min(a, 0.95)); }',
    });
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 72, 1, true), mat);
    mesh.renderOrder = 15; mesh.frustumCulled = false;
    this.group.add(mesh);
    return { mesh, mat, at: '' };
  }
  /** Pega el cilindro de luz al suelo: el borde de abajo sigue el terreno. */
  private drape(mesh: THREE.Mesh, z: Zone): void {
    const t = this.b.terrain, p = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, u = mesh.geometry.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const a = u.getX(i) * TAU, x = z.x + Math.sin(a) * z.r, q = z.z + Math.cos(a) * z.r; p.setXYZ(i, x, Math.max(t.heightAt(x, q), t.water) + 0.03 + (u.getY(i) > 0.5 ? 3.1 : 0), q); }
    p.needsUpdate = true;
  }

  /** Bombas con cuenta atrás, para enseñar los segundos. */
  timers(out: { p: Vec3; s: number }[]): void { out.length = 0; for (const s of this.shots.values()) if (s.q.timer && !s.q.dead) out.push({ p: s.mesh.position, s: s.q.fuse }); }
}
