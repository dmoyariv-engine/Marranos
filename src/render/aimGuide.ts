import * as THREE from 'three';
import { aimDir, clamp, type Vec3 } from '../core/math';
import { weapon, type ProjectileDef, type WeaponId } from '../data/weapons';
import { trace } from '../sim/ballistics';
import type { Battle } from '../sim/battle';
import { aimOf, chargeable, lockTarget, rayPigs, shotSpeed } from '../sim/shooting';
import type { Pig } from '../sim/types';

export type AimHelp = 'completa' | 'parcial' | 'nada';
export interface AimInfo {
  /** Dónde caería o daría el disparo. */
  end: Vec3 | null;
  /** Marrano en la mira. */
  pig: number;
  /** Radio de la explosión, si la hay. */
  r: number;
  /** La mira va en el centro (tiro directo) o es un arco. */
  arc: boolean;
  far: boolean;
}

const MAX = 90;
const c0 = new THREE.Color();

/** Puntitos de la trayectoria y cálculo de lo que hay en la mira. */
export class AimGuide {
  readonly points: THREE.Points;
  private readonly pos: THREE.BufferAttribute; private readonly dat: THREE.BufferAttribute;
  private readonly mat: THREE.ShaderMaterial;
  readonly info: AimInfo = { end: null, pig: -1, r: 0, arc: false, far: false };
  private skip = 0;

  constructor() {
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3); this.dat = new THREE.BufferAttribute(new Float32Array(MAX * 2), 2);
    this.pos.setUsage(THREE.DynamicDrawUsage); this.dat.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('aD', this.dat);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uC: { value: new THREE.Color('#fff4d0') }, uH: { value: 900 } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec2 aD; uniform float uH; varying float vA; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = clamp(aD.y * uH / max(0.5, -v.z), 3.0, 22.0); vA = aD.x; }',
      fragmentShader: 'uniform vec3 uC; varying float vA; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.72, r) * vA; if (a < 0.02) discard; vec3 c = mix(uC, vec3(0.08, 0.05, 0.04), smoothstep(0.6, 0.78, r)); gl_FragColor = vec4(c, a); }',
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false; this.points.renderOrder = 18; this.points.visible = false;
  }

  hide(): void { this.points.visible = false; this.info.end = null; this.info.pig = -1; this.info.r = 0; this.info.arc = false; }

  /** Calcula la mira del marrano activo. `h` es el alto de la pantalla en píxeles. */
  update(b: Battle, p: Pig, id: WeaponId, help: AimHelp, yaw: number, pitch: number, h: number, time: number): AimInfo {
    const i = this.info, use = weapon(id).use;
    this.points.visible = false;
    i.end = null; i.pig = -1; i.r = 0; i.arc = false; i.far = false;
    const a = aimOf(b, p, id, yaw, pitch), d = aimDir(a.yaw, a.pitch);
    if (use.kind === 'gun' || use.kind === 'flame') {
      let max = use.range;
      const own = p.vehicle >= 0 ? -2 - p.vehicle : -9999;
      const g = b.terrain.raycast(a.o, d, max); if (g) max = g.t;
      const s = b.solids.raycast(a.o, d, max, own); if (s) max = s.t;
      const q = rayPigs(b, a.o, d, max, p.id); if (q) { max = q.t; i.pig = q.pig.id; }
      i.far = !g && !s && !q;
      i.end = { x: a.o.x + d.x * max, y: a.o.y + d.y * max, z: a.o.z + d.z * max };
      return i;
    }
    let def: ProjectileDef | null = null;
    if (use.kind === 'throw' || use.kind === 'launch') def = use.proj;
    if (!def) return i;
    i.r = def.boom?.r ?? def.heal?.r ?? 0;
    if (def.seek) { const t = lockTarget(b, p, a.yaw, a.pitch); if (t) { i.pig = t.id; i.end = { x: t.pos.x, y: t.pos.y + 0.8, z: t.pos.z }; } else { i.far = true; i.end = { x: a.o.x + d.x * 40, y: a.o.y + d.y * 40, z: a.o.z + d.z * 40 }; } return i; }
    if (def.pilot) { i.far = true; i.end = { x: a.o.x + d.x * 30, y: a.o.y + d.y * 30, z: a.o.z + d.z * 30 }; return i; }
    const can = chargeable(id);
    i.arc = can;
    if (help === 'nada' && can) { i.r = 0; return i; }
    // Antes de cargar se enseña el alcance máximo, tenue; al cargar, el arco real.
    const power = can ? (b.charging ? Math.max(0.12, b.charge) : 1) : 1, sp = shotSpeed(p, def, use, power);
    const tr = trace(b, def, a.o, { x: d.x * sp, y: d.y * sp, z: d.z * sp }, p.id, 7, true, 1 / 40);
    const n = tr.pts.length / 3, part = can && help === 'parcial';
    const upto = part ? Math.floor(n * 0.42) : n, alpha = can && !b.charging ? 0.32 : 0.95;
    // Un punto cada tantos metros, corriendo hacia el blanco.
    let acc = -((time * 1.6) % 0.9), k = 0, lx = tr.pts[0]!, ly = tr.pts[1]!, lz = tr.pts[2]!;
    const pa = this.pos.array as Float32Array, da = this.dat.array as Float32Array;
    for (let j = 1; j < upto && k < MAX; j++) {
      const x = tr.pts[j * 3]!, y = tr.pts[j * 3 + 1]!, z = tr.pts[j * 3 + 2]!, l = Math.hypot(x - lx, y - ly, z - lz);
      acc += l;
      if (acc >= 0.9) {
        acc -= 0.9;
        pa[k * 3] = x; pa[k * 3 + 1] = y; pa[k * 3 + 2] = z;
        const fade = part ? clamp((upto - j) / (upto * 0.5), 0, 1) : 1;
        da[k * 2] = alpha * fade * clamp(k * 0.35, 0, 1); da[k * 2 + 1] = 0.13; k++;
      }
      lx = x; ly = y; lz = z;
    }
    this.points.geometry.setDrawRange(0, k);
    this.pos.needsUpdate = this.dat.needsUpdate = true;
    this.mat.uniforms.uH!.value = h;
    (this.mat.uniforms.uC!.value as THREE.Color).copy(c0.set(b.charging ? '#ffe27a' : '#fff6e0'));
    this.points.visible = k > 0;
    i.pig = part ? -1 : tr.pig;
    i.end = part ? null : tr.end;
    if (part) i.r = 0;
    void this.skip;
    return i;
  }
}
