import * as THREE from 'three';
import { angleDiff, clamp, damp, TAU } from '../core/math';
import { VEHICLES } from '../sim/vehicles';
import type { Vehicle, VehicleKind } from '../sim/types';
import { itemMaterial } from './items';
import { Kit, type P3 } from './kit';
import { KIND, rigid, toGeometry } from './pig/body';
import { pigMaterial, pigUniforms } from './pig/material';
import { Skin } from './pig/sculpt';

interface Parts { hull: THREE.BufferGeometry; turret: THREE.BufferGeometry; gun: THREE.BufferGeometry; pivot: P3; mount: P3; wheels: { x: number; y: number; z: number; r: number }[]; seat: P3; track?: { x: number; r: number; z0: number; z1: number; y: number } }

const HALF = Math.PI / 2;
const PAINT = { olive: '#7d8248', dark: '#5b6136', tan: '#c9b27a', steel: '#5b6268', black: '#2a2a2e', brass: '#dba83a', cream: '#efe6d2', red: '#c94a35', wood: '#9a6238', blue: '#4f7f93', sand: '#cbb78a' };

/** Tela, metal y pintura en una sola malla. */
function make(f: (w: Kit, m: Kit, p: Kit) => void): THREE.BufferGeometry {
  const w = new Kit(3), m = new Kit(4), p = new Kit(5); w.vary = m.vary = p.vary = 0.03;
  f(w, m, p);
  const out = new Skin();
  rigid(out, w, 0, 0.9, KIND.cloth); rigid(out, m, 0, 0.34, KIND.metal); rigid(out, p, 0, 0.55, KIND.skin);
  const g = toGeometry(out);
  g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight');
  g.computeBoundingSphere();
  return g;
}
const rivets = (m: Kit, pts: P3[], r = 0.028): void => { m.color(PAINT.steel); for (const p of pts) m.in(p[0], p[1], p[2], 0, 0, 0, () => m.ball(r, r, r, 0)); };
const wheel = (m: Kit, p: Kit, x: number, y: number, z: number, r: number, w: number, col: string): void => {
  m.color(PAINT.black).in(x, y, z, 0, 0, HALF, () => m.in(0, -w / 2, 0, 0, 0, 0, () => m.cyl(r, r, w, 16, r * 0.12)));
  p.color(col).in(x, y, z, 0, 0, HALF, () => p.in(0, -w / 2 - 0.012, 0, 0, 0, 0, () => p.cyl(r * 0.66, r * 0.66, w + 0.024, 14, 0.02)));
  m.color(PAINT.brass).in(x + (x > 0 ? w / 2 + 0.02 : -w / 2 - 0.02), y, z, 0, 0, 0, () => m.ball(0.05, r * 0.24, r * 0.24, 1));
};
const cannon = (m: Kit, p: Kit, len: number, r: number, col: string): void => {
  p.color(col).in(0, 0, 0.05, -HALF, 0, 0, () => p.lathe([[0, 0], [r * 1.6, 0], [r * 1.7, 0.1], [r * 1.5, 0.3], [r * 1.05, 0.42], [r, len * 0.62], [r * 0.96, len - 0.26], [r * 1.45, len - 0.22], [r * 1.5, len - 0.04], [r * 1.2, len], [r * 0.7, len], [r * 0.66, len - 0.2], [0, len - 0.2]], 16));
  m.color(PAINT.brass).in(0, 0, -len * 0.5, HALF, 0, 0, () => m.tubeRing(r * 1.06, 0.018, 16, 5));
};

const BUILD: Record<VehicleKind, () => Parts> = {
  tanque: () => ({
    hull: make((w, m, p) => {
      p.color(PAINT.olive).loft([[-1.72, 0.52, 0.5], [-1.5, 0.95, 0.42], [-0.6, 1.08, 0.36], [1.2, 1.1, 0.36], [1.7, 0.96, 0.5]].map(([z, top, bot]) => { const x = 0.82; return [[-x, bot!, z!], [-x, top! - 0.08, z!], [-x + 0.1, top!, z!], [x - 0.1, top!, z!], [x, top! - 0.08, z!], [x, bot!, z!], [-x, bot!, z!]] as P3[]; }), true);
      for (const s of [-1, 1]) {
        p.color(PAINT.dark).in(s * 1.0, 0.92, 0, 0, 0, 0, () => p.box(0.56, 0.09, 3.3, 0.04));
        for (const z of [-1.62, 1.62]) p.in(s * 1.0, 0.8, z, z > 0 ? 0.7 : -0.7, 0, 0, () => p.box(0.56, 0.08, 0.34, 0.03));
        for (let i = 0; i < 4; i++) wheel(m, p, s * 1.0, 0.36, -0.96 + i * 0.64, 0.31, 0.34, PAINT.tan);
        wheel(m, p, s * 1.0, 0.46, -1.5, 0.22, 0.34, PAINT.dark); wheel(m, p, s * 1.0, 0.46, 1.5, 0.22, 0.34, PAINT.dark);
        w.color('#e9d27a').in(s * 0.6, 0.8, -1.56, 0, 0, 0, () => w.ball(0.12, 0.12, 0.07, 2)); m.color(PAINT.black).in(s * 0.6, 0.8, -1.53, HALF, 0, 0, () => m.tubeRing(0.12, 0.025, 14, 5));
      }
      rivets(m, [-1, 1].flatMap((s) => Array.from({ length: 7 }, (_, i) => [s * 0.83, 0.74, -1.2 + i * 0.42] as P3)));
      m.color(PAINT.black); for (const s of [-0.3, 0.3]) m.in(s, 0.94, 1.66, 0.35, 0, 0, () => m.lathe([[0.07, 0], [0.07, 0.42], [0.095, 0.46], [0.06, 0.46], [0.05, 0.3], [0, 0.3]], 10));
      w.color(PAINT.wood).in(-0.62, 1.12, 0.9, 0, 0, HALF, () => w.in(0, -0.3, 0, 0, 0, 0, () => w.cyl(0.1, 0.1, 0.6, 10))); w.color(PAINT.cream).in(0.5, 1.1, 1.05, 0, 0.1, 0, () => w.box(0.6, 0.22, 0.42, 0.07));
      w.color(PAINT.cream).in(-0.835, 0.76, 0.2, 0, -HALF, 0, () => w.ball(0.17, 0.15, 0.01, 1)); w.in(0.835, 0.76, 0.2, 0, HALF, 0, () => w.ball(0.17, 0.15, 0.01, 1));
      p.color('#d98a80'); for (const s of [-1, 1]) p.in(s * 0.845, 0.76, 0.2, 0, s * HALF, 0, () => p.ball(0.1, 0.07, 0.012, 1));
    }),
    turret: make((w, m, p) => {
      p.color(PAINT.olive).lathe([[0, 0], [0.72, 0], [0.8, 0.08], [0.78, 0.3], [0.62, 0.52], [0.4, 0.6], [0.36, 0.6], [0.34, 0.46], [0, 0.46]], 22, true); m.color(PAINT.steel).in(0, 0.6, 0, 0, 0, 0, () => m.tubeRing(0.39, 0.04, 20, 6)); p.color(PAINT.dark).in(0, 0.64, 0.42, -1.2, 0, 0, () => p.cyl(0.36, 0.36, 0.06, 18, 0.02)); p.in(0, 0.26, -0.68, 0, 0, 0, () => p.ball(0.34, 0.24, 0.24, 2)); rivets(m, Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU; return [Math.sin(a) * 0.79, 0.2, Math.cos(a) * 0.79] as P3; }));
      m.color(PAINT.black).in(0.55, 0.4, 0.4, 0, 0, 0, () => m.cyl(0.014, 0.008, 1.3, 5)); w.color(PAINT.red).in(0.55, 1.45, 0.4, 0, 0, 0, () => w.quad([0, 0, 0], [0, 0.05, 0.34], [0, 0.2, 0.34], [0, 0.24, 0])); m.color(PAINT.black).in(-0.36, 0.45, -0.42, 0, 0, 0, () => m.box(0.24, 0.16, 0.18, 0.03));
    }),
    gun: make((_w, m, p) => cannon(m, p, 1.75, 0.125, PAINT.olive)), mount: [0, 1.08, 0.1], pivot: [0, 0.3, -0.78], wheels: [], seat: [0, 0.1, 0.02], track: { x: 1.0, r: 0.4, z0: -1.5, z1: 1.5, y: 0.42 },
  }),
  anfibio: () => ({
    hull: make((w, m, p) => {
      p.color(PAINT.blue).loft([[-1.95, 0.84, 0.92, 0.1], [-1.7, 0.6, 1.02, 0.42], [-1.2, 0.36, 1.05, 0.68], [0, 0.26, 1.02, 0.82], [1.3, 0.28, 1.0, 0.82], [1.8, 0.44, 1.0, 0.72]].map(([z, bot, top, x]) => [[-x!, top!, z!], [x!, top!, z!], [x!, top! - 0.18, z!], [x! * 0.7, bot!, z!], [-x! * 0.7, bot!, z!], [-x!, top! - 0.18, z!], [-x!, top!, z!]] as P3[]), true);
      w.color(PAINT.cream).tube([[-0.14, 0.96, -1.9], [-0.7, 1.05, -1.3], [-0.86, 1.03, 0], [-0.84, 1.02, 1.8], [0.84, 1.02, 1.8], [0.86, 1.03, 0], [0.7, 1.05, -1.3], [0.14, 0.96, -1.9]], 0.07, 0.07, 7);
      for (const s of [-1, 1]) { p.color(PAINT.blue).in(s * 1.0, 0.94, 0.05, 0, 0, 0, () => p.box(0.5, 0.08, 2.9, 0.04)); for (let i = 0; i < 4; i++) wheel(m, p, s * 0.99, 0.34, -0.9 + i * 0.62, 0.29, 0.32, PAINT.cream); w.color(PAINT.red).in(s * 0.93, 0.74, 1.35, 0, 0, HALF, () => w.tubeRing(0.2, 0.065, 16, 7)); w.color('#17151b').in(s * 0.5, 0.86, -1.62, 0, s * -0.4, 0, () => w.ball(0.07, 0.09, 0.04, 1)); w.color('#ffffff').in(s * 0.5, 0.87, -1.58, 0, s * -0.4, 0, () => w.ball(0.13, 0.15, 0.05, 1)); }
      m.color(PAINT.brass); for (let i = 0; i < 3; i++) m.in(0, 0.52, 1.92, 0, 0, (i / 3) * TAU, () => m.in(0, 0.12, 0, 0, 0.6, 0, () => m.ball(0.075, 0.14, 0.02, 1))); m.color(PAINT.black).in(0.5, 1.0, 1.3, 0, 0, 0, () => m.lathe([[0.08, 0], [0.08, 0.5], [0.12, 0.52], [0.12, 0.62], [0.08, 0.62]], 12));
    }),
    turret: make((_w, m, p) => { p.color(PAINT.cream).lathe([[0, 0], [0.6, 0], [0.66, 0.08], [0.64, 0.34], [0.5, 0.5], [0.37, 0.54], [0.34, 0.54], [0.32, 0.4], [0, 0.4]], 20, true); m.color(PAINT.brass).in(0, 0.54, 0, 0, 0, 0, () => m.tubeRing(0.36, 0.04, 18, 6)); p.color(PAINT.blue).in(0, 0.24, -0.58, 0, 0, 0, () => p.ball(0.28, 0.2, 0.2, 2)); m.color(PAINT.black); for (let i = 0; i < 5; i++) { const a = -1.9 - i * 0.6; m.in(Math.sin(a) * 0.65, 0.24, Math.cos(a) * 0.65, 0, 0, 0, () => m.ball(0.05, 0.05, 0.05, 1)); } }),
    gun: make((_w, m, p) => cannon(m, p, 1.6, 0.11, PAINT.cream)), mount: [0, 1.03, 0.05], pivot: [0, 0.27, -0.66], wheels: [], seat: [0, 0.06, 0.02], track: { x: 0.99, r: 0.37, z0: -1.05, z1: 1.12, y: 0.4 },
  }),
  artilleria: () => ({
    hull: make((w, m, p) => { p.color(PAINT.dark).lathe([[0, 0], [0.75, 0], [0.75, 0.06], [0.5, 0.14], [0.42, 0.34], [0, 0.34]], 20); m.color(PAINT.brass).in(0, 0.33, 0, 0, 0, 0, () => m.tubeRing(0.42, 0.035, 20, 6)); void w; }),
    turret: make((w, m, p) => {
      for (const s of [-1, 1]) { w.color(PAINT.wood).in(s * 0.78, 0.36, -0.1, 0, 0, HALF, () => w.tubeRing(0.56, 0.065, 24, 8)); m.color(PAINT.steel).in(s * 0.78, 0.36, -0.1, 0, 0, HALF, () => m.tubeRing(0.625, 0.022, 24, 5)); for (let i = 0; i < 8; i++) w.in(s * 0.78, 0.36, -0.1, (i / 8) * TAU, 0, 0, () => w.box(0.055, 0.56, 0.06, 0.012)); m.color(PAINT.brass).in(s * 0.78, 0.36, -0.1, 0, 0, HALF, () => m.in(0, -0.09, 0, 0, 0, 0, () => m.cyl(0.13, 0.13, 0.18, 12, 0.02))); }
      m.color(PAINT.steel).in(0, 0.36, -0.1, 0, 0, HALF, () => m.in(0, -0.78, 0, 0, 0, 0, () => m.cyl(0.05, 0.05, 1.56, 8))); for (const s of [-1, 1]) p.color(PAINT.olive).in(s * 0.3, 0.02, 0.85, 0.13, s * 0.14, 0, () => p.box(0.15, 0.17, 2.0, 0.03)); p.color(PAINT.olive).in(0, 0.42, -0.35, -0.12, 0, 0, () => { for (const s of [-1, 1]) p.in(s * 0.42, 0, 0, 0, 0, 0, () => p.box(0.5, 0.95, 0.07, 0.03)); p.in(0, 0, 0, 0, 0, 0, () => p.box(0.4, 0.28, 0.07, 0.03)); }); rivets(m, [-1, 1].flatMap((s) => [0.55, 0.85, 1.15].map((y) => [s * 0.6, y, -0.42 + y * -0.02] as P3)));
      m.color(PAINT.brass); for (let i = 0; i < 4; i++) m.in(0.95 + (i % 2) * 0.16, -0.28, 0.7 + i * 0.13, 0, 0, 0, () => m.lathe([[0, 0], [0.065, 0], [0.065, 0.22], [0.045, 0.32], [0, 0.4]], 10)); w.color(PAINT.wood).in(-1.0, -0.28, 0.85, 0, 0.3, 0, () => w.box(0.42, 0.28, 0.6, 0.02));
    }),
    gun: make((_w, m, p) => { cannon(m, p, 2.55, 0.15, '#6f7550'); p.color('#5b6136').in(0, -0.13, 0.25, -HALF, 0, 0, () => p.cyl(0.075, 0.075, 1.2, 10, 0.02)); m.color(PAINT.steel).in(0, 0, 0.12, -HALF, 0, 0, () => m.cyl(0.2, 0.2, 0.16, 14, 0.03)); m.color(PAINT.brass).in(0.24, 0, 0.05, 0, 0, 0, () => m.tubeRing(0.12, 0.018, 14, 5)); }),
    mount: [0, 0.34, 0], pivot: [0, 0.78, 0.0], wheels: [], seat: [0, -0.32, 1.05],
  }),
  nido: () => ({
    hull: make((w) => { for (let r = 0; r < 5; r++) for (let i = 0; i < 14; i++) { const a = ((i + (r % 2) * 0.5) / 14) * TAU; if (Math.abs(Math.sin(a / 2 - HALF)) < 0.13 && r < 4) continue; const R0 = 1.34 - r * 0.035; w.color(['#cbb78a', '#bfa878', '#d6c49a'][(i * 7 + r * 3) % 3]!).in(Math.sin(a) * R0, r * 0.21, Math.cos(a) * R0, 0, a, 0, () => w.in(0, 0.12, 0, 0, 0, 0, () => w.ball(0.35, 0.13, 0.21, 1))); } w.color('#8f7a50').in(0, 0, 0, 0, 0, 0, () => w.cyl(1.2, 1.2, 0.12, 20)); }),
    turret: make((_w, m, p) => { m.color(PAINT.steel).lathe([[0.24, 0], [0.07, 0.1], [0.06, 0.86], [0, 0.86]], 12); p.color(PAINT.olive).in(0, 0.72, -0.3, -0.1, 0, 0, () => { for (const s of [-1, 1]) p.in(s * 0.32, 0, 0, 0, 0, 0, () => p.box(0.36, 0.56, 0.05, 0.03)); p.box(0.3, 0.16, 0.05, 0.02); }); }),
    gun: make((w, m, p) => { p.color(PAINT.dark).in(0, -0.07, 0.05, 0, 0, 0, () => p.box(0.15, 0.17, 0.62, 0.03)); m.color(PAINT.black).in(0, 0.02, -0.24, -HALF, 0, 0, () => m.lathe([[0, 0], [0.085, 0], [0.09, 0.08], [0.09, 0.95], [0.06, 1.0], [0.034, 1.02], [0.034, 1.2], [0.05, 1.22], [0.05, 1.32], [0, 1.32]], 14)); m.color(PAINT.steel); for (let i = 0; i < 6; i++) m.in(0, 0.02, -0.4 - i * 0.14, HALF, 0, 0, () => m.tubeRing(0.092, 0.012, 14, 4)); m.color(PAINT.brass); for (let i = 0; i < 9; i++) m.in(0.12 + Math.sin(i * 0.35) * 0.09, 0.02 - i * 0.045, 0.0, 0, 0, HALF, () => m.cyl(0.018, 0.01, 0.09, 6)); w.color(PAINT.wood); for (const s of [-1, 1]) w.in(s * 0.12, -0.1, 0.4, 0.4, 0, 0, () => w.cyl(0.026, 0.03, 0.18, 7)); }),
    mount: [0, 0.12, 0], pivot: [0, 1.02, -0.1], wheels: [], seat: [0, 0.12, 0.62],
  }),
};

const cache = new Map<VehicleKind, Parts>();
export const vehicleParts = (k: VehicleKind): Parts => { let p = cache.get(k); if (!p) { p = BUILD[k](); cache.set(k, p); } return p; };

let link: THREE.BufferGeometry | null = null;
const LINKS = 34;
const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), p0 = new THREE.Vector3(), s1 = new THREE.Vector3(1, 1, 1), ex = new THREE.Vector3(1, 0, 0);

/** Un vehículo en pantalla: casco, torreta, cañón y orugas. */
export class VehicleView {
  readonly group = new THREE.Group();
  readonly turret = new THREE.Group(); readonly gun = new THREE.Group();
  private readonly tracks: THREE.InstancedMesh | null = null;
  private roll = 0; private lx: number; private lz: number; private last = -1;
  private rec = 0; private tilt = new THREE.Quaternion(); private wreck = false; private hurt = 0;
  readonly seatPos = new THREE.Vector3();
  smoke = 0;

  constructor(readonly v: Vehicle, private readonly height: (x: number, z: number) => number) {
    const p = vehicleParts(v.kind), mat = itemMaterial();
    const add = (g: THREE.BufferGeometry, to: THREE.Object3D): THREE.Mesh => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
    add(p.hull, this.group); add(p.turret, this.turret); add(p.gun, this.gun);
    this.turret.position.set(...p.mount); this.gun.position.set(...p.pivot);
    this.turret.add(this.gun); this.group.add(this.turret);
    if (p.track) {
      link ??= make((_w, m) => { m.color('#3a3a3e').box(0.42, 0.055, 0.17, 0.012); m.color('#2c2c30').in(0, 0.03, 0, 0, 0, 0, () => m.box(0.36, 0.045, 0.05, 0.01)); });
      this.tracks = new THREE.InstancedMesh(link, mat, LINKS * 2);
      this.tracks.castShadow = this.tracks.receiveShadow = true; this.tracks.frustumCulled = false;
      this.group.add(this.tracks);
    }
    this.lx = v.pos.x; this.lz = v.pos.z;
  }

  recoil(k: number): void { this.rec = Math.max(this.rec, k); }
  hit(): void { this.hurt = 1; }

  /** Punto de la boca del cañón. */
  muzzle(out: THREE.Vector3): THREE.Vector3 { this.gun.updateWorldMatrix(true, false); return out.set(0, 0, -VEHICLES[this.v.kind].muzzle.fwd + (this.v.kind === 'nido' ? 0.3 : 0.75)).applyMatrix4(this.gun.matrixWorld); }

  update(dt: number, pos: { x: number; y: number; z: number }): void {
    const { v } = this, d = VEHICLES[v.kind], g = this.group;
    g.position.set(pos.x, pos.y, pos.z);
    // Se inclina con el terreno.
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw), h = this.height, a = d.hz * 0.75, b = d.hx * 0.8;
    const fz = h(pos.x - s * a, pos.z - c * a) - h(pos.x + s * a, pos.z + c * a), fx = h(pos.x + c * b, pos.z - s * b) - h(pos.x - c * b, pos.z + s * b);
    const float = v.wet || v.kind === 'nido' || v.kind === 'artilleria';
    const e = new THREE.Euler(float ? 0 : clamp(Math.atan2(fz, 2 * a), -0.55, 0.55), v.yaw, float ? 0 : clamp(Math.atan2(fx, 2 * b), -0.5, 0.5), 'YXZ');
    this.tilt.setFromEuler(e);
    if (this.last < 0) g.quaternion.copy(this.tilt); else g.quaternion.slerp(this.tilt, 1 - Math.exp(-12 * dt));
    this.turret.rotation.y = v.turret - v.yaw;
    this.rec = damp(this.rec, 0, 7, dt); this.hurt = Math.max(0, this.hurt - dt * 4);
    const p = vehicleParts(v.kind);
    this.gun.rotation.x = v.gun; this.gun.position.set(p.pivot[0], p.pivot[1], p.pivot[2] + this.rec * 0.32);
    this.turret.position.x = p.mount[0] + Math.sin(this.hurt * 30) * this.hurt * 0.04;
    if (v.dead && !this.wreck) {
      this.wreck = true;
      const u = pigUniforms(); u.uState.value.set(1.1, 0, 0, 0); const mat = pigMaterial(u);
      g.traverse((o) => { if (o instanceof THREE.Mesh) o.material = mat; });
      this.turret.rotation.z = 0.24; this.turret.rotation.x = -0.12; this.turret.position.y -= 0.08; this.gun.rotation.x = -0.32;
    }
    const mv = (pos.x - this.lx) * -s + (pos.z - this.lz) * -c, moved = Math.abs(mv) + Math.abs(angleDiff(this.last, v.yaw)) > 1e-4;
    this.lx = pos.x; this.lz = pos.z;
    if (this.tracks && p.track && (moved || this.last < 0)) {
      this.roll += mv;
      const t = p.track, L = t.z1 - t.z0, per = 2 * L + TAU * t.r;
      for (let k = 0; k < 2; k++) for (let i = 0; i < LINKS; i++) {
        let u = (((i / LINKS) * per + this.roll) % per + per) % per, y: number, z: number, r: number;
        if (u < L) { z = t.z1 - u; y = t.y + t.r; r = 0; } else if ((u -= L) < Math.PI * t.r) { const q = u / t.r; z = t.z0 - Math.sin(q) * t.r; y = t.y + Math.cos(q) * t.r; r = -q; } else if ((u -= Math.PI * t.r) < L) { z = t.z0 + u; y = t.y - t.r; r = Math.PI; } else { const q = (u - L) / t.r; z = t.z1 + Math.sin(q) * t.r; y = t.y - Math.cos(q) * t.r; r = Math.PI - q; }
        this.tracks.setMatrixAt(k * LINKS + i, m4.compose(p0.set(k ? t.x : -t.x, y, z), q0.setFromAxisAngle(ex, r), s1));
      }
      this.tracks.instanceMatrix.needsUpdate = true;
    }
    this.last = v.yaw;
    this.seatPos.set(...p.seat).applyAxisAngle(new THREE.Vector3(0, 1, 0), v.turret - v.yaw).add(p0.set(...p.mount)).applyQuaternion(g.quaternion).add(g.position);
  }
}
