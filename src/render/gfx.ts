import * as THREE from 'three';
import { Rng } from '../core/rng';

/** Uniformes compartidos por todos los materiales. */
export const G_UNI = {
  uTime: { value: 0 },
  uWind: { value: new THREE.Vector2(1, 0) },
  tNoise: { value: null as THREE.Texture | null },
  /** Dónde está el que juega, visto desde la cámara; w: cuánto se transparenta lo que lo tapa. */
  uPeek: { value: new THREE.Vector4(0, 0, -1, 0) },
};

export type QualityId = 'baja' | 'media' | 'alta';
export interface Quality {
  id: QualityId;
  dpr: number; shadow: number; msaa: number; grass: number; particles: number; bloom: boolean; far: number; lights: number;
  /** Multiplica la distancia hasta la que los modelos se ven con todo su detalle. */
  detail: number;
}
/** Detalle en uso; lo fija el escenario según la calidad. */
export const DETAIL = { k: 1 };
export const QUALITY: Record<QualityId, Quality> = {
  baja: { id: 'baja', dpr: 1, shadow: 1024, msaa: 0, grass: 0.35, particles: 900, bloom: true, far: 70, lights: 1, detail: 0.7 },
  media: { id: 'media', dpr: 1.25, shadow: 1536, msaa: 4, grass: 0.75, particles: 1800, bloom: true, far: 95, lights: 2, detail: 1 },
  alta: { id: 'alta', dpr: 2, shadow: 2048, msaa: 4, grass: 1, particles: 3200, bloom: true, far: 120, lights: 3, detail: 1.35 },
};

// ── Ruido que se repite sin costuras ─────────────────────────────────────────

function tilePerlin(seed: number, period: number): (x: number, y: number) => number {
  const rng = new Rng(seed);
  const gx = new Float32Array(period * period), gy = new Float32Array(period * period);
  for (let i = 0; i < gx.length; i++) { const a = rng.range(0, Math.PI * 2); gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  const m = (v: number): number => ((v % period) + period) % period;
  const f = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const x0 = m(xi), x1 = m(xi + 1), y0 = m(yi), y1 = m(yi + 1);
    const g = (ix: number, iy: number, dx: number, dy: number): number => { const k = iy * period + ix; return gx[k]! * dx + gy[k]! * dy; };
    const u = f(xf), v = f(yf);
    const a = g(x0, y0, xf, yf) * (1 - u) + g(x1, y0, xf - 1, yf) * u;
    const b = g(x0, y1, xf, yf - 1) * (1 - u) + g(x1, y1, xf - 1, yf - 1) * u;
    return (a * (1 - v) + b * v) * 1.5;
  };
}

/**
 * Textura de ruido para todo: R nubes grandes, G grano fino, B celdas (piedras, grietas), A trazos alargados (hierba).
 */
export function noiseTexture(size = 256): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const o1 = [4, 8, 16, 32].map((p, i) => ({ n: tilePerlin(10 + i, p), p }));
  const o2 = [32, 64].map((p, i) => ({ n: tilePerlin(30 + i, p), p }));
  const st = tilePerlin(55, 64);
  const cells = 12;
  const rng = new Rng(99);
  const cx = Array.from({ length: cells * cells }, () => rng.next()), cy = cx.map(() => rng.next());
  const byte = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = i / size, v = j / size;
      let a = 0, w = 1, t = 0;
      for (const o of o1) { a += o.n(u * o.p, v * o.p) * w; t += w; w *= 0.55; }
      const r = 0.5 + (a / t) * 0.95;
      const g = 0.5 + (o2[0]!.n(u * 32, v * 32) * 0.6 + o2[1]!.n(u * 64, v * 64) * 0.4) * 0.8;
      const px = u * cells, py = v * cells, ix = Math.floor(px), iy = Math.floor(py);
      let d1 = 9, d2 = 9;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const qx = (ix + dx + cells) % cells, qy = (iy + dy + cells) % cells, k = qy * cells + qx;
        const d = Math.hypot(ix + dx + cx[k]! - px, iy + dy + cy[k]! - py);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
      // Trazos: ruido estirado en vertical y deformado para que no parezca una rejilla.
      const s = st(u * 64 + o1[1]!.n(u * 8, v * 8) * 2.2, v * 16);
      const k = (j * size + i) * 4;
      data[k] = byte(r); data[k + 1] = byte(g); data[k + 2] = byte(Math.min(1, (d2 - d1) * 1.5)); data[k + 3] = byte(0.5 + s * 0.7);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function initShared(): void {
  G_UNI.tNoise.value ??= noiseTexture();
}

// ── Injertos en los materiales de three ──────────────────────────────────────

export interface Patch {
  uniforms?: Record<string, THREE.IUniform>;
  /** Declaraciones comunes, de vértices y de fragmentos. */
  vpars?: string; fpars?: string;
  /** Tras calcular `transformed` en espacio de objeto. */
  vertex?: string;
  /** Tras `objectNormal`. */
  vnormal?: string;
  /** Tras tener `diffuseColor`. */
  color?: string;
  rough?: string;
  /** Tras tener `normal` en espacio de cámara. */
  normal?: string;
  emissive?: string;
  /** Justo antes de escribir el color final (`outgoingLight`). */
  light?: string;
}

/** Bump a partir de una altura calculada en el fragmento. */
export const BUMP = /* glsl */`
vec3 bumpN(vec3 p, vec3 n, float h, float k) {
  vec3 dx = dFdx(p), dy = dFdy(p);
  float hx = dFdx(h) * k, hy = dFdy(h) * k;
  vec3 r1 = cross(dy, n), r2 = cross(n, dx);
  float det = dot(dx, r1);
  return normalize(abs(det) * n - sign(det) * (hx * r1 + hy * r2));
}`;

export function patch<T extends THREE.Material>(mat: T, p: Patch, key: string): T {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G_UNI, p.uniforms ?? {});
    const share = 'uniform float uTime; uniform vec2 uWind; uniform sampler2D tNoise;\n';
    let v = s.vertexShader, f = s.fragmentShader;
    v = v.replace('#include <common>', `#include <common>\n${share}${p.vpars ?? ''}`);
    f = f.replace('#include <common>', `#include <common>\n${share}${p.fpars ?? ''}`);
    if (p.vnormal) v = v.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${p.vnormal}`);
    if (p.vertex) v = v.replace('#include <begin_vertex>', `#include <begin_vertex>\n${p.vertex}`);
    if (p.color) f = f.replace('#include <color_fragment>', `#include <color_fragment>\n${p.color}`);
    if (p.rough) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${p.rough}`);
    if (p.normal) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${p.normal}`);
    if (p.emissive) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${p.emissive}`);
    if (p.light) f = f.replace('#include <opaque_fragment>', `${p.light}\n#include <opaque_fragment>`);
    s.vertexShader = v; s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

/** Material de sombra a juego cuando los vértices se mueven en el sombreador. */
export function patchDepth(p: Patch, key: string): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial();
  return patch(m, { ...(p.uniforms ? { uniforms: p.uniforms } : {}), ...(p.vpars ? { vpars: p.vpars } : {}), ...(p.vertex ? { vertex: p.vertex } : {}) }, `${key}-depth`);
}

export const srgb = (hex: string): THREE.Color => new THREE.Color(hex);
