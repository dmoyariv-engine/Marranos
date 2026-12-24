import * as THREE from 'three';
import { clamp, TAU } from '../core/math';
import { Rng } from '../core/rng';
import type { Weather } from '../sim/types';
import { G_UNI } from './gfx';
import { itemMaterial, objectItem } from './items';

/** Azar solo del dibujo: nunca toca la partida. */
export const VRNG = new Rng(20001);
const R = (a: number, b: number): number => VRNG.range(a, b);

export type RGB = readonly [number, number, number];
/** Color sRGB a lineal, con intensidad para que brille. */
export const lin = (hex: string, k = 1): RGB => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };

export const TILE = { glow: 0, puffA: 1, puffB: 2, flame: 3, spark: 4, ring: 5, burst: 6, drop: 7, clod: 8, leaf: 9, z: 10, heart: 11, cross: 12, skull: 13, star: 14, feather: 15 } as const;

function atlas(): THREE.CanvasTexture {
  const T = 128, cv = document.createElement('canvas');
  cv.width = cv.height = T * 4;
  const g = cv.getContext('2d')!, img = g.createImageData(T * 4, T * 4), D = img.data;
  const put = (tile: number, f: (x: number, y: number) => [number, number]): void => {
    const ox = (tile % 4) * T, oy = Math.floor(tile / 4) * T;
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const [l, a] = f(((i + 0.5) / T) * 2 - 1, 1 - ((j + 0.5) / T) * 2), k = ((oy + j) * T * 4 + ox + i) * 4;
      D[k] = D[k + 1] = D[k + 2] = clamp(l, 0, 1) * 255; D[k + 3] = clamp(a, 0, 1) * 255;
    }
  };
  const ss = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  put(0, (x, y) => { const r = Math.hypot(x, y); return [1, Math.pow(Math.max(0, 1 - r), 2.1)]; });
  // Bolas de algodón: racimo de esferas con luz desde arriba.
  const puff = (seed: number) => {
    const rn = new Rng(seed), s = Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TAU + rn.range(-0.3, 0.3), d = i ? rn.range(0.34, 0.5) : 0; return [Math.cos(a) * d, Math.sin(a) * d, i ? rn.range(0.26, 0.42) : 0.5] as const; });
    return (x: number, y: number): [number, number] => {
      let h = -1, nx = 0, ny = 0, edge = -1;
      for (const [cx, cy, r] of s) { const dx = x - cx, dy = y - cy, q = r * r - dx * dx - dy * dy; edge = Math.max(edge, 1 - Math.hypot(dx, dy) / r); if (q > 0 && Math.sqrt(q) > h) { h = Math.sqrt(q); nx = dx / r; ny = dy / r; } }
      return [0.62 + 0.3 * ny + 0.1 * nx + h * 0.16, ss(0, 0.3, edge)];
    };
  };
  put(1, puff(5)); put(2, puff(12));
  put(3, (x, y) => { const w = 0.62 * Math.sqrt(Math.max(0, (y + 0.92) * 1.1)) * Math.pow(clamp((0.96 - y) / 1.9, 0, 1), 0.85) * 1.5, d = Math.abs(x + Math.sin(y * 4) * 0.08) / Math.max(0.02, w); return [0.65 + 0.35 * (1 - d), ss(1, 0.45, d) * ss(-0.98, -0.72, y)]; });
  put(4, (x, y) => [1, Math.pow(Math.max(0, 1 - Math.abs(x) * 5), 1.4) * Math.pow(Math.max(0, 1 - Math.abs(y)), 0.7)]);
  put(5, (x, y) => { const r = Math.hypot(x, y); return [1, ss(0.62, 0.86, r) * ss(1, 0.9, r)]; });
  put(6, (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(y, x), e = 0.34 + 0.6 * Math.pow(Math.abs(Math.cos(a * 4)), 6); return [1, ss(e, e * 0.72, r)]; });
  put(7, (x, y) => { const w = y > -0.2 ? 0.55 * Math.pow(clamp((0.92 - y) / 1.12, 0, 1), 0.8) : Math.sqrt(Math.max(0, 0.3 - (y + 0.2) ** 2)), d = Math.abs(x) / Math.max(0.01, w); return [0.75 + (x < -0.05 && y < 0.1 && y > -0.35 ? 0.25 : 0), ss(1, 0.8, d)]; });
  put(8, (x, y) => { const a = Math.atan2(y, x), r = Math.hypot(x, y), e = 0.7 + 0.13 * Math.sin(a * 3 + 1) + 0.09 * Math.sin(a * 7); return [0.62 + y * 0.42 - x * 0.12, ss(e, e - 0.1, r)]; });
  put(9, (x, y) => { const d = Math.hypot(x * 2.1, y) + Math.abs(x) * 0.2; return [0.8 - (Math.abs(x) < 0.05 ? 0.25 : 0) + x * 0.3, ss(0.92, 0.8, d)]; });
  put(15, (x, y) => { const d = Math.hypot((x - y * y * 0.2) * 3, y); return [0.85 + x * 0.6, ss(0.94, 0.8, d) * (Math.abs(((y * 9 + Math.abs(x) * 7) % 1 + 1) % 1 - 0.5) < 0.06 ? 0.6 : 1)]; });
  g.putImageData(img, 0, 0);
  const draw = (tile: number, f: () => void): void => { g.save(); g.translate((tile % 4) * T + T / 2, Math.floor(tile / 4) * T + T / 2); g.scale(T / 2, T / 2); g.lineJoin = g.lineCap = 'round'; g.fillStyle = g.strokeStyle = '#fff'; f(); g.restore(); };
  draw(10, () => { g.lineWidth = 0.26; g.beginPath(); g.moveTo(-0.5, -0.6); g.lineTo(0.5, -0.6); g.lineTo(-0.5, 0.6); g.lineTo(0.5, 0.6); g.stroke(); });
  draw(11, () => { g.beginPath(); g.moveTo(0, 0.72); g.bezierCurveTo(-1.25, -0.1, -0.6, -1, 0, -0.38); g.bezierCurveTo(0.6, -1, 1.25, -0.1, 0, 0.72); g.fill(); });
  draw(12, () => { g.fillRect(-0.24, -0.76, 0.48, 1.52); g.fillRect(-0.76, -0.24, 1.52, 0.48); });
  draw(13, () => { g.beginPath(); g.arc(0, -0.12, 0.6, 0, TAU); g.fill(); g.fillRect(-0.32, 0.25, 0.64, 0.48); g.globalCompositeOperation = 'destination-out'; for (const x of [-0.24, 0.24]) { g.beginPath(); g.arc(x, -0.08, 0.17, 0, TAU); g.fill(); } g.fillRect(-0.14, 0.45, 0.06, 0.3); g.fillRect(0.08, 0.45, 0.06, 0.3); });
  draw(14, () => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - Math.PI / 2, r = i % 2 ? 0.4 : 0.9; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.premultiplyAlpha = false;
  return t;
}
let atlasTex: THREE.CanvasTexture | null = null;

export interface Part {
  x: number; y: number; z: number; vx?: number; vy?: number; vz?: number;
  life: number; delay?: number; s0: number; s1?: number; rot?: number; vr?: number;
  c: RGB; a?: number; c2?: RGB; a2?: number;
  tile?: number; grav?: number; drag?: number;
  /** 1 suma luz, 0 tapa. */
  glow?: number;
  /** 0 mira a la cámara, 1 estirada en el sentido de la marcha, 2 tumbada en el suelo. */
  mode?: 0 | 1 | 2;
}

const STRIDE = 24;

/** Partículas que se mueven solas en la tarjeta gráfica: solo cuestan al nacer. */
export class Particles {
  readonly mesh: THREE.Mesh;
  private readonly buf: THREE.InstancedInterleavedBuffer;
  private readonly data: Float32Array;
  private head = 0; private from = -1; private to = -1; private wrapped = false;
  time = 0;
  readonly uni = { uNow: { value: 0 }, uFogCol: { value: new THREE.Color() }, uFogD: { value: 0 }, uDrift: { value: new THREE.Vector2() }, tAtlas: { value: null as THREE.Texture | null }, uDay: { value: new THREE.Color(1, 1, 1) }, tHeight: { value: null as THREE.Texture | null }, uHalf: { value: 1 }, uN: { value: 1 } };

  constructor(readonly max: number) {
    atlasTex ??= atlas();
    this.uni.tAtlas.value = atlasTex;
    this.data = new Float32Array(max * STRIDE);
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buf.setUsage(THREE.DynamicDrawUsage);
    // Lo pendiente se acumula hasta que llega de verdad a la tarjeta.
    this.buf.onUpload(() => { this.from = this.to = -1; this.wrapped = false; });
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    'ABCDEF'.split('').forEach((n, i) => g.setAttribute(`i${n}`, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    g.instanceCount = max;
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uni, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
      vertexShader: /* glsl */`
        attribute vec4 iA, iB, iC, iD, iE, iF; uniform float uNow, uFogD; uniform vec2 uDrift;
        varying vec2 vUv; varying vec4 vCol; varying float vGlow, vFog; varying vec4 vWp;
        void main() {
          float t = uNow - iA.w, u = t / iB.w;
          if (t < 0.0 || u >= 1.0) { gl_Position = vec4(3.0, 3.0, 3.0, 1.0); return; }
          float mode = floor(iF.w * 0.5), k = iF.z, e = exp(-k * t);
          vGlow = iF.w - mode * 2.0;
          vec3 p = iA.xyz + (k > 0.01 ? iB.xyz * (1.0 - e) / k : iB.xyz * t);
          p.y -= k > 0.01 ? iF.y * (t - (1.0 - e) / k) / k : 0.5 * iF.y * t * t;
          p.xz += uDrift * t * t * 0.22 * step(0.6, iB.w) * step(mode, 0.5) * step(abs(iF.y), 3.0);
          float s = mix(iC.x, iC.y, 1.0 - (1.0 - u) * (1.0 - u));
          float r = iC.z + iC.w * t, cr = cos(r), sr = sin(r);
          vec2 q = vec2(position.x * cr - position.y * sr, position.x * sr + position.y * cr) * s;
          vec4 v;
          if (mode > 1.5) v = viewMatrix * vec4(p + vec3(q.x, 0.0, q.y), 1.0);
          else {
            v = viewMatrix * vec4(p, 1.0);
            if (mode > 0.5) {
              vec3 vel = iB.xyz * e; vel.y -= iF.y * t;
              vec3 a = (viewMatrix * vec4(vel, 0.0)).xyz; float l = length(a.xy) + 1e-4;
              vec2 ax = a.xy / l; float st = 1.0 + min(5.0, length(vel) * 0.16);
              v.xy += (vec2(ax.y, -ax.x) * position.x + ax * position.y * st) * s;
            } else v.xy += q;
          }
          gl_Position = projectionMatrix * v;
          // Posición en el mundo, para fundir el borde con el suelo.
          vWp = vec4((vec4(v.xyz - viewMatrix[3].xyz, 0.0) * viewMatrix).xyz, mode < 0.5 ? s * 0.45 : 0.0);
          float tile = iF.x; vec2 uv = position.xy * 0.485 + 0.5;
          vUv = (vec2(mod(tile, 4.0), 3.0 - floor(tile / 4.0)) + uv) * 0.25;
          vCol = mix(iD, iE, u); vCol.a *= smoothstep(0.0, 0.05, u);
          vFog = 1.0 - exp(-uFogD * uFogD * v.z * v.z);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tAtlas, tHeight; uniform vec3 uFogCol, uDay; uniform float uHalf, uN; varying vec2 vUv; varying vec4 vCol; varying float vGlow, vFog; varying vec4 vWp;
        void main() {
          vec4 t = texture2D(tAtlas, vUv); float a = t.a * vCol.a;
          if (vWp.w > 0.08) { vec2 g = ((vWp.xz + uHalf) / (2.0 * uHalf) * (uN - 1.0) + 0.5) / uN; if (all(greaterThan(g, vec2(0.0))) && all(lessThan(g, vec2(1.0)))) a *= clamp((vWp.y - texture2D(tHeight, g).r) / vWp.w, 0.0, 1.0); }
          if (a < 0.004) discard;
          vec3 c = vCol.rgb * t.r * mix(uDay, vec3(1.0), vGlow);
          c = mix(c, uFogCol, vFog * (1.0 - vGlow));
          gl_FragColor = vec4(c * a, a * (1.0 - vGlow));
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 20;
    for (let i = 0; i < max; i++) { this.data[i * STRIDE + 3] = -99; this.data[i * STRIDE + 7] = 0.01; }
  }

  add(p: Part): void {
    const i = this.head, d = this.data, o = i * STRIDE;
    this.head = (i + 1) % this.max;
    d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = this.time + (p.delay ?? 0);
    d[o + 4] = p.vx ?? 0; d[o + 5] = p.vy ?? 0; d[o + 6] = p.vz ?? 0; d[o + 7] = p.life;
    d[o + 8] = p.s0; d[o + 9] = p.s1 ?? p.s0; d[o + 10] = p.rot ?? (p.tile === 1 || p.tile === 2 ? R(-0.5, 0.5) : R(0, TAU)); d[o + 11] = p.vr ?? 0;
    const c = p.c, e = p.c2 ?? c;
    d[o + 12] = c[0]; d[o + 13] = c[1]; d[o + 14] = c[2]; d[o + 15] = p.a ?? 1;
    d[o + 16] = e[0]; d[o + 17] = e[1]; d[o + 18] = e[2]; d[o + 19] = p.a2 ?? 0;
    d[o + 20] = p.tile ?? 0; d[o + 21] = p.grav ?? 0; d[o + 22] = p.drag ?? 0; d[o + 23] = Math.min(0.999, p.glow ?? 0) + (p.mode ?? 0) * 2;
    if (this.from < 0) this.from = i;
    this.from = Math.min(this.from, i); this.to = Math.max(this.to, i);
    if (this.head === 0) this.wrapped = true;
  }

  update(dt: number): void {
    this.time += dt;
    this.uni.uNow.value = this.time;
    if (this.from < 0) return;
    this.buf.clearUpdateRanges();
    if (this.wrapped) this.buf.addUpdateRange(0, this.data.length); else this.buf.addUpdateRange(this.from * STRIDE, (this.to - this.from + 1) * STRIDE);
    this.buf.needsUpdate = true;
  }
}

// ── Trazadoras ───────────────────────────────────────────────────────────────

class Tracers {
  readonly mesh: THREE.Mesh;
  private readonly a: THREE.InstancedBufferAttribute; private readonly b: THREE.InstancedBufferAttribute; private readonly c: THREE.InstancedBufferAttribute;
  private i = 0; readonly now = { value: 0 };
  constructor(readonly n = 64) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = (s: number): THREE.InstancedBufferAttribute => { const at = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); at.setUsage(THREE.DynamicDrawUsage); return at; };
    this.a = mk(4); this.b = mk(4); this.c = mk(4);
    for (let i = 0; i < n; i++) this.a.setW(i, -99);
    g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); g.setAttribute('iC', this.c); g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uNow: this.now }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: /* glsl */`attribute vec4 iA, iB, iC; uniform float uNow; varying vec3 vC; varying vec2 vP;
        void main() { float t = uNow - iA.w; vec3 d = iB.xyz - iA.xyz; float l = length(d) + 1e-3, h = t * iB.w, tail = h - iC.w;
          if (t < 0.0 || tail > l) { gl_Position = vec4(3.0); return; }
          vec3 p0 = iA.xyz + d / l * clamp(tail, 0.0, l), p1 = iA.xyz + d / l * clamp(h, 0.0, l);
          vec4 a = viewMatrix * vec4(p0, 1.0), b = viewMatrix * vec4(p1, 1.0); vec4 m = mix(a, b, position.y);
          vec2 s = normalize((b.xy / max(0.1, -b.z) - a.xy / max(0.1, -a.z)) + 1e-5); float w = max(0.012, -m.z * 0.0016);
          m.xy += vec2(-s.y, s.x) * position.x * w; gl_Position = projectionMatrix * m; vC = iC.rgb; vP = position.xy; }`,
      fragmentShader: 'varying vec3 vC; varying vec2 vP; void main() { float e = 1.0 - abs(vP.x); gl_FragColor = vec4(vC * e * vP.y, 1.0); }',
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 21;
  }
  add(ax: number, ay: number, az: number, bx: number, by: number, bz: number, c: RGB, speed: number, tail: number): void {
    const i = this.i; this.i = (i + 1) % this.n;
    this.a.setXYZW(i, ax, ay, az, this.now.value); this.b.setXYZW(i, bx, by, bz, speed); this.c.setXYZW(i, c[0], c[1], c[2], tail);
    this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }
}

// ── Escombros ────────────────────────────────────────────────────────────────

interface Chunk { x: number; y: number; z: number; vx: number; vy: number; vz: number; q: THREE.Quaternion; ax: THREE.Vector3; w: number; s: number; life: number; r: number; rest: boolean }
const DCAP = 26;
const tq = new THREE.Quaternion(), tv = new THREE.Vector3(), ts = new THREE.Vector3(), tm = new THREE.Matrix4();

class Debris {
  readonly group = new THREE.Group();
  private readonly pools = new Map<string, { mesh: THREE.InstancedMesh; list: Chunk[]; r: number }>();
  floor: (x: number, z: number, y: number) => number = () => 0;
  water: (x: number, z: number) => number = () => -99;
  onSplash: ((x: number, y: number, z: number) => void) | null = null;

  add(model: string, x: number, y: number, z: number, vx: number, vy: number, vz: number, s = 1, life = 3.2): void {
    let p = this.pools.get(model);
    if (!p) {
      const geo = objectItem(model).geo;
      const mesh = new THREE.InstancedMesh(geo, itemMaterial(), DCAP);
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0;
      p = { mesh, list: [], r: (geo.boundingSphere?.radius ?? 0.15) * 0.55 };
      this.pools.set(model, p); this.group.add(mesh);
    }
    if (p.list.length >= DCAP) p.list.shift();
    p.list.push({ x, y, z, vx, vy, vz, q: new THREE.Quaternion().setFromAxisAngle(tv.set(R(-1, 1), R(-1, 1), R(-1, 1)).normalize(), R(0, 6)), ax: new THREE.Vector3(R(-1, 1), R(-0.4, 0.4), R(-1, 1)).normalize(), w: R(4, 14), s, life, r: p.r * s, rest: false });
  }

  update(dt: number): void {
    for (const p of this.pools.values()) {
      if (!p.list.length && p.mesh.count === 0) continue;
      for (let i = p.list.length - 1; i >= 0; i--) {
        const c = p.list[i]!;
        c.life -= dt;
        if (c.life <= 0) { p.list.splice(i, 1); continue; }
        if (c.rest) continue;
        c.vy -= 18 * dt;
        c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        const w = this.water(c.x, c.z);
        if (c.y < w) { this.onSplash?.(c.x, w, c.z); c.life = 0; continue; }
        const f = this.floor(c.x, c.z, c.y + 0.4) + c.r;
        if (c.y < f) {
          c.y = f;
          if (c.vy < -1.6) { c.vy *= -0.38; c.vx *= 0.66; c.vz *= 0.66; c.w *= 0.6; } else { c.vy = 0; c.vx *= 1 - Math.min(1, 7 * dt); c.vz *= 1 - Math.min(1, 7 * dt); c.w *= 1 - Math.min(1, 9 * dt); if (Math.abs(c.vx) + Math.abs(c.vz) < 0.15) c.rest = true; }
        }
        c.q.premultiply(tq.setFromAxisAngle(c.ax, c.w * dt));
      }
      p.list.forEach((c, i) => { const s = c.s * clamp(c.life * 2.5, 0, 1); p.mesh.setMatrixAt(i, tm.compose(tv.set(c.x, c.y, c.z), c.q, ts.set(s, s, s))); });
      p.mesh.count = p.list.length;
      p.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  dispose(): void { for (const p of this.pools.values()) p.mesh.dispose(); }
}

// ── Lluvia, nieve, ceniza y arena ────────────────────────────────────────────

const WX: Partial<Record<Weather, { n: number; vel: [number, number, number]; size: [number, number]; col: string; a: number; sway: number; box: number; glow: number; k: number }>> = {
  lluvia: { n: 1, vel: [0.4, -19, 0.2], size: [0.011, 0.42], col: '#dcebf5', a: 0.34, sway: 0, box: 26, glow: 0, k: 1 },
  nieve: { n: 0.7, vel: [0.3, -1.5, 0.2], size: [0.032, 0.032], col: '#ffffff', a: 0.95, sway: 0.5, box: 24, glow: 0, k: 1 },
  ventisca: { n: 1.2, vel: [9, -3.4, 4], size: [0.026, 0.12], col: '#ffffff', a: 0.9, sway: 0.6, box: 24, glow: 0, k: 2 },
  arena: { n: 0.8, vel: [13, -0.7, 5], size: [0.014, 0.34], col: '#f1cf96', a: 0.4, sway: 0.5, box: 24, glow: 0, k: 2 },
  ceniza: { n: 0.55, vel: [0.5, -0.8, 0.3], size: [0.03, 0.03], col: '#6d5a55', a: 0.9, sway: 0.7, box: 24, glow: 0.18, k: 1 },
};

class WeatherFx {
  readonly mesh: THREE.Mesh;
  private readonly uni = { uNow: { value: 0 }, uCam: { value: new THREE.Vector3() }, uOff: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uSize: { value: new THREE.Vector2() }, uCol: { value: new THREE.Color() }, uA: { value: 0 }, uSway: { value: 0 }, uBox: { value: 24 }, uEmber: { value: 0 }, uWater: { value: -99 } };
  private readonly geo = new THREE.InstancedBufferGeometry();
  private kind: Weather = 'despejado'; private alpha = 0; private wind = new THREE.Vector2();
  constructor(private readonly max: number) {
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    const o = new Float32Array(max * 4); for (let i = 0; i < o.length; i++) o[i] = VRNG.next();
    this.geo.setAttribute('iO', new THREE.InstancedBufferAttribute(o, 4)); this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      uniforms: this.uni, transparent: true, depthWrite: false,
      vertexShader: /* glsl */`attribute vec4 iO; uniform vec3 uCam, uOff, uVel; uniform vec2 uSize; uniform float uNow, uSway, uBox, uA, uEmber, uWater; varying vec2 vP; varying float vA, vE;
        void main() { vec3 b = iO.xyz * uBox + uOff * (0.75 + 0.5 * iO.w);
          b.xz += vec2(sin(uNow * (0.8 + iO.w) + iO.x * 30.0), cos(uNow * (0.7 + iO.w) + iO.z * 30.0)) * uSway;
          vec3 p = uCam + mod(b - uCam, uBox) - uBox * 0.5; vec4 v = viewMatrix * vec4(p, 1.0);
          vec3 a = normalize((viewMatrix * vec4(uVel, 0.0)).xyz); vec2 ax = normalize(a.xy + 1e-4); float d = length(p - uCam);
          float z = max(1.0, d * 0.09); v.xy += (vec2(ax.y, -ax.x) * position.x * uSize.x * z + ax * position.y * mix(uSize.x * z, uSize.y, step(uSize.x * 1.5, uSize.y)));
          gl_Position = projectionMatrix * v; vP = position.xy; vA = uA * smoothstep(uBox * 0.5, uBox * 0.32, d) * smoothstep(0.35, 1.4, d) * step(uWater, p.y); vE = step(1.0 - uEmber, iO.w); }`,
      fragmentShader: 'uniform vec3 uCol; varying vec2 vP; varying float vA, vE; void main() { float r = dot(vP, vP); float a = smoothstep(1.0, 0.35, r) * vA; if (a < 0.01) discard; gl_FragColor = vec4(mix(uCol, vec3(5.0, 1.6, 0.35), vE), a); }',
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 22; this.mesh.visible = false;
  }
  set(w: Weather, wx: number, wz: number, day: THREE.Color): void {
    this.kind = w; this.wind.set(wx, wz);
    const d = WX[w];
    if (!d) return;
    this.uni.uVel.value.set(d.vel[0] * (d.k > 1 ? 1 : 0) + wx * 0.8 * d.k, d.vel[1], d.vel[2] * (d.k > 1 ? 1 : 0) + wz * 0.8 * d.k);
    this.uni.uSize.value.set(...d.size); this.uni.uCol.value.set(d.col).multiply(day); this.uni.uSway.value = d.sway; this.uni.uBox.value = d.box; this.uni.uEmber.value = d.glow;
    this.geo.instanceCount = Math.min(this.max, Math.round(this.max * d.n));
  }
  update(dt: number, cam: THREE.Vector3, water: number): void {
    const d = WX[this.kind];
    this.alpha += ((d ? d.a : 0) - this.alpha) * Math.min(1, dt * 1.2);
    this.mesh.visible = this.alpha > 0.01;
    if (!this.mesh.visible) return;
    const u = this.uni;
    u.uNow.value += dt; u.uCam.value.copy(cam); u.uOff.value.addScaledVector(u.uVel.value, dt); u.uA.value = this.alpha; u.uWater.value = water - 0.05;
    for (const k of ['x', 'y', 'z'] as const) if (Math.abs(u.uOff.value[k]) > 4000) u.uOff.value[k] %= u.uBox.value;
  }
}

// ── Recetas ──────────────────────────────────────────────────────────────────

const FIRE1 = lin('#ffcf6a', 3.4), FIRE2 = lin('#f0440c', 1.25), SMOKE1 = lin('#7d6a5c'), SMOKE2 = lin('#d2c8bb'), DUST = lin('#cdb58c'), SPARK = lin('#ffc861', 6), SPARK2 = lin('#ff5a1e', 2.4), WHITE = lin('#ffffff'), FOAM = lin('#e9f6fb');
/** Color de la tierra que salta, por tipo de suelo. */
const SOIL: RGB[] = ['#8a6238', '#9a7444', '#8a5c38', '#dcbf88', '#96908a', '#f2f6fa', '#cfe6f2', '#5a4430', '#b39468', '#5a504e'].map((h) => lin(h));
export const GAS: Record<string, [RGB, RGB]> = { veneno: [lin('#d6c62e'), lin('#8a9a2a')], sueno: [lin('#9fc0f0'), lin('#7a8fd0')], locura: [lin('#f0584a'), lin('#a82a3a')], cura: [lin('#8fe6a0'), lin('#e9f7d8')], fuego: [lin('#ff8a2a'), lin('#a83a1a')] };

export class Fx {
  readonly group = new THREE.Group();
  readonly parts: Particles;
  private readonly tracers = new Tracers();
  readonly debris = new Debris();
  readonly weather: WeatherFx;
  private readonly lights: { l: THREE.PointLight; t: number; life: number; k: number }[] = [];
  shake: (x: number, y: number, z: number, k: number) => void = () => undefined;
  private readonly k: number;

  constructor(particles: number, lights: number) {
    this.parts = new Particles(particles);
    this.k = clamp(particles / 1800, 0.55, 1.4);
    this.weather = new WeatherFx(Math.round(particles * 0.9));
    for (let i = 0; i < lights; i++) { const l = new THREE.PointLight('#ffb45a', 0, 26, 1.7); this.lights.push({ l, t: 9, life: 1, k: 0 }); this.group.add(l); }
    this.group.add(this.parts.mesh, this.tracers.mesh, this.debris.group, this.weather.mesh);
    this.debris.onSplash = (x, y, z) => this.splash(x, y, z, 0.35);
  }

  private n(v: number): number { return Math.max(1, Math.round(v * this.k)); }

  setFog(col: THREE.Color, d: number, day: THREE.Color, wx: number, wz: number): void {
    const u = this.parts.uni; u.uFogCol.value.copy(col); u.uFogD.value = d; u.uDay.value.copy(day); u.uDrift.value.set(wx, wz);
  }

  light(x: number, y: number, z: number, k: number, life: number, col = '#ffb45a'): void {
    if (!this.lights.length) return;
    const s = this.lights.reduce((a, b) => (b.t / b.life > a.t / a.life ? b : a));
    s.l.position.set(x, y, z); s.l.color.set(col); s.t = 0; s.life = life; s.k = k;
  }

  update(dt: number, cam: THREE.Vector3, water: number): void {
    this.tracers.now.value += dt;
    this.debris.update(dt);
    this.parts.update(dt);
    this.weather.update(dt, cam, water);
    for (const s of this.lights) { s.t += dt; const u = 1 - s.t / s.life; s.l.intensity = u > 0 ? s.k * u * u : 0; }
  }

  puff(x: number, y: number, z: number, s: number, life: number, c: RGB, c2: RGB, a: number, v: [number, number, number], drag = 1.6, grav = -0.5, delay = 0): void {
    this.parts.add({ x, y, z, vx: v[0], vy: v[1], vz: v[2], s0: s * 0.45, s1: s, life, c, c2, a, a2: 0, tile: VRNG.chance(0.5) ? 1 : 2, drag, grav, vr: R(-0.7, 0.7), delay });
  }

  explosion(x: number, y: number, z: number, r: number, surf: number, water: boolean): void {
    const P = this.parts, q = Math.sqrt(r);
    if (water) { this.splash(x, y, z, r * 0.9); this.light(x, y + 1, z, 60 * r, 0.3); this.shake(x, y, z, r * 0.16); return; }
    P.add({ x, y: y + 0.4, z, s0: r * 0.9, s1: r * 1.6, life: 0.2, c: lin('#ffdf9a', 3.2), c2: lin('#ff8a2a', 1.6), a: 0.9, tile: 0, glow: 1 });
    P.add({ x, y: y + 0.5, z, s0: r * 0.7, s1: r * 1.05, life: 0.12, c: lin('#fff6dc', 8), a: 1, a2: 0.4, tile: 6, glow: 1 });
    P.add({ x, y: y + 0.12, z, s0: r * 0.3, s1: r * 1.75, life: 0.42, c: lin('#fff0d0', 1.3), a: 0.75, tile: 5, mode: 2, glow: 0.7, rot: 0 });
    for (let i = this.n(9 + r * 2.4); i--;) {
      const a = R(0, TAU), e = R(0.1, 1.45), v = R(1.5, 4.6) * q, c = Math.cos(e);
      P.add({ x: x + Math.cos(a) * c * r * 0.2, y: y + 0.25, z: z + Math.sin(a) * c * r * 0.2, vx: Math.cos(a) * c * v, vy: Math.sin(e) * v * 1.1, vz: Math.sin(a) * c * v, s0: r * R(0.18, 0.28), s1: r * R(0.34, 0.5), life: R(0.38, 0.78), c: FIRE1, c2: FIRE2, a: 1, a2: 0, tile: VRNG.chance(0.5) ? 1 : 2, glow: 0.45, drag: 3.4, vr: R(-0.8, 0.8) });
    }
    for (let i = this.n(8 + r * 2); i--;) {
      const a = R(0, TAU), v = R(0.5, 2.4) * q;
      this.puff(x + Math.cos(a) * r * 0.25, y + R(0.2, r * 0.45), z + Math.sin(a) * r * 0.25, r * R(0.4, 0.64), R(1.1, 2.3), SMOKE1, SMOKE2, 0.8, [Math.cos(a) * v, R(1.2, 3.6) * q * 0.7, Math.sin(a) * v], 1.9, -0.9, R(0.14, 0.4));
    }
    const soil = SOIL[surf] ?? SOIL[0]!;
    for (let i = this.n(12); i--;) { const a = (i / 12) * TAU + R(-0.2, 0.2), v = R(3.4, 5.6) * q; this.puff(x + Math.cos(a) * r * 0.3, y + 0.15, z + Math.sin(a) * r * 0.3, r * R(0.2, 0.34), R(0.7, 1.3), soil, DUST, 0.62, [Math.cos(a) * v, R(0.2, 0.9), Math.sin(a) * v], 3.6, -0.15); }
    for (let i = this.n(16 + r * 3); i--;) { const a = R(0, TAU), v = R(2, 7) * q * 0.72; P.add({ x, y: y + 0.2, z, vx: Math.cos(a) * v * 0.7, vy: R(4, 10.5) * q * 0.62, vz: Math.sin(a) * v * 0.7, s0: R(0.04, 0.13), life: R(0.7, 1.5), c: soil, a: 1, a2: 1, tile: 8, grav: 17, vr: R(-9, 9) }); }
    for (let i = this.n(13); i--;) { const a = R(0, TAU), v = R(6, 15) * q * 0.6; P.add({ x, y: y + 0.3, z, vx: Math.cos(a) * v, vy: R(2, 11) * q * 0.6, vz: Math.sin(a) * v, s0: R(0.03, 0.07), life: R(0.35, 0.95), c: SPARK, c2: SPARK2, a: 1, tile: 4, grav: 12, mode: 1, glow: 1, drag: 0.6 }); }
    for (let i = Math.min(8, this.n(r * 1.6)); i--;) { const a = R(0, TAU), v = R(2, 5.5); this.debris.add(surf === 5 || surf === 6 ? 'hielo' : surf === 4 ? 'cascote' : 'terron', x, y + 0.3, z, Math.cos(a) * v, R(4, 9), Math.sin(a) * v, R(0.5, 1.2)); }
    this.light(x, y + 1.1, z, 95 * r, 0.42);
    this.shake(x, y, z, r * 0.26);
  }

  gas(x: number, y: number, z: number, r: number, status: string): void {
    const [c, c2] = GAS[status] ?? GAS.veneno!;
    for (let i = this.n(30); i--;) { const a = R(0, TAU), d = r * Math.sqrt(R(0.05, 1)) * 0.75; this.puff(x + Math.cos(a) * d * 0.3, y + R(0.1, 0.8), z + Math.sin(a) * d * 0.3, r * R(0.26, 0.42), R(1.9, 3.6), c, c2, 0.6, [Math.cos(a) * d * 1.7, R(0.2, 1.1), Math.sin(a) * d * 1.7], 2.0, -0.12, R(0, 0.25)); }
    const t = status === 'cura' ? TILE.cross : status === 'sueno' ? TILE.z : status === 'locura' ? TILE.star : TILE.skull;
    for (let i = this.n(9); i--;) this.parts.add({ x: x + R(-r, r) * 0.6, y: y + R(0.3, 1.2), z: z + R(-r, r) * 0.6, vy: R(0.6, 1.4), s0: 0.05, s1: R(0.16, 0.26), life: R(1, 2), delay: R(0, 0.7), c: status === 'cura' ? lin('#35b45a', 1.4) : WHITE, a: 1, a2: 0, tile: t, rot: R(-0.3, 0.3) });
  }

  fire(x: number, y: number, z: number, r: number): void {
    const P = this.parts;
    P.add({ x, y: y + 0.4, z, s0: r * 0.7, s1: r * 1.3, life: 0.22, c: lin('#ff9a3a', 2.2), a: 0.9, tile: 0, glow: 1 });
    for (let i = this.n(30 + r * 8); i--;) { const a = R(0, TAU), d = Math.sqrt(R(0, 1)) * r * 0.75; this.flame(x + Math.cos(a) * d, y + 0.05, z + Math.sin(a) * d, R(0.36, 0.78), R(0, 1.1)); }
    for (let i = this.n(7); i--;) { const a = R(0, TAU); this.puff(x + Math.cos(a) * r * 0.4, y + 0.7, z + Math.sin(a) * r * 0.4, r * R(0.3, 0.5), R(1.2, 2.2), SMOKE1, SMOKE2, 0.7, [0, R(1.5, 3), 0], 1.2, -0.8, R(0.1, 0.5)); }
    for (let i = this.n(10); i--;) { const a = R(0, TAU), v = R(2, 6); P.add({ x, y: y + 0.3, z, vx: Math.cos(a) * v, vy: R(3, 7), vz: Math.sin(a) * v, s0: 0.05, life: R(0.5, 1.1), c: SPARK, c2: SPARK2, a: 1, tile: 4, grav: 11, mode: 1, glow: 1 }); }
    this.light(x, y + 1, z, 60 * r, 0.7, '#ff8a3a'); this.shake(x, y, z, r * 0.1);
  }

  flame(x: number, y: number, z: number, s: number, delay = 0): void {
    this.parts.add({ x, y: y + s * 0.5, z, vx: R(-0.25, 0.25), vy: R(0.9, 2), vz: R(-0.25, 0.25), s0: s, s1: s * 0.3, life: R(0.35, 0.75), delay, c: lin('#ffb52e', 2.1), c2: lin('#f2380a', 1.2), a: 1, a2: 0.25, tile: 3, glow: 0.3, rot: R(-0.25, 0.25), drag: 0.8 });
  }

  shock(x: number, y: number, z: number, r: number): void {
    for (const [i, s] of [1, 0.75, 0.5].entries()) this.parts.add({ x, y: y + 0.15 + i * 0.5, z, s0: r * 0.15, s1: r * 1.5 * s, life: 0.5 + i * 0.08, delay: i * 0.05, c: lin('#bfe6ff', 2.2), a: 0.8, tile: 5, mode: 2, glow: 0.9 });
    this.parts.add({ x, y: y + 0.8, z, s0: r * 0.3, s1: r * 1.1, life: 0.35, c: lin('#cfeeff', 2), a: 0.55, tile: 5, glow: 0.9 });
    for (let i = this.n(26); i--;) { const a = R(0, TAU), v = R(7, 14); this.puff(x + Math.cos(a) * 0.4, y + 0.15, z + Math.sin(a) * 0.4, R(0.5, 1), R(0.6, 1.1), DUST, DUST, 0.5, [Math.cos(a) * v, R(0.2, 1), Math.sin(a) * v], 2.8, -0.1); }
    this.light(x, y + 1, z, 70 * r, 0.3, '#a8dcff'); this.shake(x, y, z, r * 0.2);
  }

  /** Un marrano convertido en embutido. */
  sausages(x: number, y: number, z: number, big = 1, hatless = false): void {
    for (let i = this.n(14 * big); i--;) { const a = R(0, TAU), v = R(0.8, 3.4); this.puff(x, y + 0.3, z, R(0.4, 0.75) * big, R(0.4, 0.9), lin('#ffd9d2'), lin('#ffb0a4'), 0.95, [Math.cos(a) * v, R(0.5, 3), Math.sin(a) * v], 3, -0.4); }
    this.parts.add({ x, y: y + 0.4, z, s0: 1.2 * big, s1: 1.9 * big, life: 0.16, c: lin('#fff0dc', 3), a: 1, a2: 0.3, tile: 6, glow: 0.8 });
    const bits = ['chorizo', 'chorizo', 'chorizo', 'jamon', 'hueso', 'chorizo', 'jamon', 'chorizo'];
    for (const m of bits.slice(0, Math.round(bits.length * Math.min(1, big)))) { const a = R(0, TAU), v = R(1.4, 4.6); this.debris.add(m, x, y + 0.5, z, Math.cos(a) * v, R(4.5, 9), Math.sin(a) * v, R(1.35, 1.8), R(3.5, 5)); }
    if (!hatless) this.debris.add('casco', x, y + 0.9, z, R(-1.4, 1.4), R(8, 10), R(-1.4, 1.4), 1, 4.5);
    for (let i = this.n(12); i--;) { const a = R(0, TAU), v = R(1, 4); this.parts.add({ x, y: y + 0.5, z, vx: Math.cos(a) * v, vy: R(3, 7), vz: Math.sin(a) * v, s0: R(0.05, 0.1), life: R(0.7, 1.3), c: lin(VRNG.pick(['#d8483a', '#f2a59a', '#f6e2c8', '#b5392a'])), a: 1, a2: 1, tile: 8, grav: 15, vr: R(-10, 10) }); }
    this.shake(x, y, z, 0.35 * big);
  }

  splash(x: number, y: number, z: number, k: number): void {
    const P = this.parts;
    P.add({ x, y: y + 0.06, z, s0: k * 0.3, s1: k * 1.7, life: 0.9, c: FOAM, a: 0.8, tile: 5, mode: 2 });
    P.add({ x, y: y + 0.05, z, s0: k * 0.2, s1: k * 1.1, life: 1.2, delay: 0.15, c: FOAM, a: 0.6, tile: 5, mode: 2 });
    for (let i = this.n(8 + k * 12); i--;) { const a = R(0, TAU), v = R(0.3, 1.7) * k; P.add({ x: x + Math.cos(a) * k * 0.15, y, z: z + Math.sin(a) * k * 0.15, vx: Math.cos(a) * v, vy: R(2.4, 6.6) * Math.sqrt(k), vz: Math.sin(a) * v, s0: R(0.05, 0.14) * Math.sqrt(k), life: R(0.6, 1.2), c: FOAM, a: 0.9, a2: 0.5, tile: 7, grav: 14, mode: 1 }); }
    for (let i = this.n(3 + k * 5); i--;) { const a = R(0, TAU); this.puff(x + Math.cos(a) * k * 0.2, y + 0.1, z + Math.sin(a) * k * 0.2, k * R(0.3, 0.5), R(0.5, 1), FOAM, FOAM, 0.6, [Math.cos(a) * k * 0.7, R(1.4, 4.2) * Math.sqrt(k), Math.sin(a) * k * 0.7], 1.6, 7); }
  }

  muzzle(x: number, y: number, z: number, dx: number, dy: number, dz: number, k: number): void {
    const P = this.parts;
    P.add({ x: x + dx * 0.12, y: y + dy * 0.12, z: z + dz * 0.12, s0: 0.2 * k, s1: 0.42 * k, life: 0.07, c: lin('#ffd58a', 6), a: 1, a2: 0.5, tile: 6, glow: 1 });
    P.add({ x, y, z, s0: 0.5 * k, s1: 0.8 * k, life: 0.08, c: lin('#ffb45a', 2.5), a: 0.8, tile: 0, glow: 1 });
    for (let i = this.n(3 * k); i--;) this.puff(x + dx * 0.2, y + dy * 0.2, z + dz * 0.2, 0.26 * k, R(0.35, 0.8), lin('#e6dfd2'), lin('#c8c2b8'), 0.55, [dx * R(1, 3) * k + R(-0.3, 0.3), dy * R(1, 3) * k + R(0, 0.5), dz * R(1, 3) * k + R(-0.3, 0.3)], 3.4, -0.4);
    this.light(x, y, z, 16 * k, 0.1);
  }
  /** Rebufo por detrás del tubo. */
  backblast(x: number, y: number, z: number, dx: number, dy: number, dz: number): void {
    for (let i = this.n(10); i--;) this.puff(x, y, z, R(0.4, 0.75), R(0.5, 1.1), lin('#efe6d6'), SMOKE2, 0.75, [-dx * R(2, 6) + R(-0.8, 0.8), -dy * R(2, 6) + R(0, 0.9), -dz * R(2, 6) + R(-0.8, 0.8)], 3, -0.4);
  }

  tracer(ax: number, ay: number, az: number, bx: number, by: number, bz: number, big: boolean): void { this.tracers.add(ax, ay, az, bx, by, bz, big ? [7, 5, 2.2] : [4.5, 3.3, 1.5], big ? 190 : 150, big ? 9 : 4.5); }

  impact(x: number, y: number, z: number, hit: string, mat: string | undefined, surf: number): void {
    const P = this.parts;
    if (hit === 'agua') { this.splash(x, y, z, 0.32); return; }
    if (hit === 'cerdo') { P.add({ x, y, z, s0: 0.14, s1: 0.4, life: 0.13, c: lin('#fff2d8', 2.4), a: 1, tile: 6, glow: 0.6 }); return; }
    const metal = mat === 'metal', c = hit === 'suelo' ? SOIL[surf] ?? SOIL[0]! : mat === 'madera' ? lin('#b98a55') : mat === 'planta' ? lin('#6f9a3e') : lin('#c2b8a6');
    if (metal) for (let i = this.n(6); i--;) P.add({ x, y, z, vx: R(-4, 4), vy: R(1, 5), vz: R(-4, 4), s0: 0.035, life: R(0.2, 0.5), c: SPARK, c2: SPARK2, a: 1, tile: 4, grav: 12, mode: 1, glow: 1 });
    this.puff(x, y, z, R(0.22, 0.36), R(0.35, 0.7), c, DUST, 0.7, [R(-0.4, 0.4), R(0.6, 1.5), R(-0.4, 0.4)], 3, 0.4);
    for (let i = this.n(4); i--;) P.add({ x, y, z, vx: R(-1.6, 1.6), vy: R(1.4, 4), vz: R(-1.6, 1.6), s0: R(0.025, 0.055), life: R(0.4, 0.8), c, a: 1, a2: 1, tile: mat === 'planta' ? 9 : 8, grav: 15, vr: R(-9, 9) });
  }

  /** Trozos de un objeto que se rompe, según de qué esté hecho. */
  shatter(x: number, y: number, z: number, r: number, h: number, mat: string, building: boolean): void {
    const n = Math.min(14, Math.round((building ? 10 : 5) * Math.sqrt(r) + 2)), kind = { madera: ['tabla'], ladrillo: ['ladrillo', 'ladrillo', 'cascote'], piedra: ['cascote'], metal: ['chapa'], planta: ['rama'], paja: ['paja', 'paja', 'tabla'], tela: ['trapo', 'tabla'], hielo: ['hielo'], saco: ['trapo', 'terron'] }[mat] ?? ['tabla', 'cascote'];
    for (let i = 0; i < n; i++) { const a = R(0, TAU), v = R(1.4, 4.8); this.debris.add(VRNG.pick(kind), x + Math.cos(a) * r * R(0, 0.7), y + R(0.2, 1) * h, z + Math.sin(a) * r * R(0, 0.7), Math.cos(a) * v, R(2, 6.5), Math.sin(a) * v, R(0.7, 1.4) * (building ? 1.35 : 1), R(2.4, 4.4)); }
    const c = mat === 'planta' ? lin('#7f9a55') : mat === 'metal' ? SMOKE2 : mat === 'hielo' ? FOAM : DUST;
    for (let i = this.n(6 + r * 4); i--;) { const a = R(0, TAU), d = R(0, 1) * r; this.puff(x + Math.cos(a) * d, y + R(0.1, h * 0.8), z + Math.sin(a) * d, r * R(0.35, 0.6) + 0.2, R(0.8, 1.7), c, DUST, 0.7, [Math.cos(a) * R(0.4, 1.8), R(0.2, 1.4), Math.sin(a) * R(0.4, 1.8)], 1.8, -0.3); }
    if (mat === 'planta') for (let i = this.n(16); i--;) this.parts.add({ x: x + R(-r, r), y: y + R(0.3, 1) * h, z: z + R(-r, r), vx: R(-2, 2), vy: R(0.5, 3), vz: R(-2, 2), s0: R(0.05, 0.11), life: R(1, 2.2), c: lin(VRNG.pick(['#6f9a3e', '#8fb04a', '#557a30'])), a: 1, a2: 0.8, tile: 9, grav: 3.2, drag: 1.4, vr: R(-6, 6) });
  }

  step(x: number, y: number, z: number, surf: number, k = 1): void {
    const c = SOIL[surf] ?? DUST;
    for (let i = this.n(2 * k); i--;) this.puff(x + R(-0.12, 0.12), y + 0.05, z + R(-0.12, 0.12), R(0.16, 0.28) * k, R(0.35, 0.65), c, DUST, 0.42, [R(-0.5, 0.5), R(0.2, 0.7), R(-0.5, 0.5)], 3, -0.1);
  }
  landing(x: number, y: number, z: number, v: number, surf: number): void {
    const c = SOIL[surf] ?? DUST, n = this.n(Math.min(14, 3 + v));
    for (let i = n; i--;) { const a = (i / n) * TAU, s = 0.9 + v * 0.2; this.puff(x + Math.cos(a) * 0.25, y + 0.06, z + Math.sin(a) * 0.25, R(0.22, 0.4), R(0.4, 0.8), c, DUST, 0.55, [Math.cos(a) * s, R(0.2, 0.7), Math.sin(a) * s], 3.4, -0.1); }
  }

  /** Estela de un proyectil, una vez por tramo recorrido. */
  trail(kind: string, x: number, y: number, z: number): void {
    if (kind === 'humo') this.puff(x, y, z, R(0.2, 0.34), R(0.6, 1.2), lin('#e9e4da'), SMOKE2, 0.6, [R(-0.15, 0.15), R(0, 0.35), R(-0.15, 0.15)], 1, -0.2);
    else if (kind === 'fuego') { this.parts.add({ x, y, z, s0: R(0.16, 0.24), s1: 0.05, life: R(0.18, 0.34), c: FIRE1, c2: FIRE2, a: 1, tile: 1, glow: 0.8 }); if (VRNG.chance(0.6)) this.puff(x, y, z, R(0.22, 0.38), R(0.6, 1.2), SMOKE1, SMOKE2, 0.55, [0, R(0.1, 0.5), 0], 1, -0.3); } else if (kind === 'chispa') this.parts.add({ x, y, z, vx: R(-0.7, 0.7), vy: R(-0.3, 0.9), vz: R(-0.7, 0.7), s0: R(0.03, 0.06), life: R(0.25, 0.5), c: SPARK, c2: SPARK2, a: 1, tile: 14, grav: 4, glow: 1, vr: 6 });
    else if (kind === 'gas') this.puff(x, y, z, R(0.14, 0.24), R(0.4, 0.8), lin('#cfd8a0'), SMOKE2, 0.45, [0, 0.2, 0], 1, -0.2);
  }

  /** Símbolos que flotan: Zs, corazones, cruces, calaveras, estrellas. */
  sign(tile: number, x: number, y: number, z: number, col: RGB, n = 1, s = 0.16): void {
    for (let i = n; i--;) this.parts.add({ x: x + R(-0.25, 0.25), y: y + R(-0.1, 0.2), z: z + R(-0.25, 0.25), vx: R(-0.25, 0.25), vy: R(0.5, 1.1), vz: R(-0.25, 0.25), s0: s * 0.4, s1: s, life: R(0.9, 1.6), delay: i * 0.12, c: col, a: 1, a2: 0, tile, rot: R(-0.35, 0.35) });
  }

  dispose(): void { this.debris.dispose(); this.parts.mesh.geometry.dispose(); }
}
void G_UNI;
