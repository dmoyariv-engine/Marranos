import * as THREE from 'three';
import { clamp, clamp01, smoothstep } from '../core/math';
import { Noise2 } from '../core/noise';
import type { BiomeDef } from '../data/biomes';
import { Surf, SURF_COUNT, type Terrain } from '../sim/terrain';
import { BUMP, G_UNI, patch } from './gfx';
import { shadeOnly } from './sky';

const CHUNK = 32;

/** Triángulos de una rejilla de `s` × `s` casillas. */
function gridIndex(s: number): THREE.BufferAttribute {
  const w = s + 1, a = w * w > 65535 ? new Uint32Array(s * s * 6) : new Uint16Array(s * s * 6);
  let k = 0;
  for (let j = 0; j < s; j++) {
    for (let i = 0; i < s; i++) {
      const p = j * w + i;
      a[k++] = p; a[k++] = p + w; a[k++] = p + 1;
      a[k++] = p + 1; a[k++] = p + w; a[k++] = p + w + 1;
    }
  }
  return new THREE.BufferAttribute(a, 1);
}

/** Rasgos de cada suelo: roca, hierba, brillo. */
const TRAIT: readonly (readonly [number, number, number])[] = [
  [0, 1, 0], [0, 0.75, 0], [0.12, 0.05, 0], [0, 0, 0], [1, 0, 0], [0, 0, 0.18], [0, 0, 1], [0, 0.05, 0.55], [0.3, 0, 0], [0.35, 0, 0],
];

export class TerrainView {
  readonly group = new THREE.Group();
  readonly tHeight: THREE.DataTexture;
  readonly tBase: THREE.DataTexture;
  readonly tInfo: THREE.DataTexture;
  readonly uni: Record<string, THREE.IUniform>;
  private readonly chunks: { ci: number; cj: number; geo: THREE.BufferGeometry }[] = [];
  private readonly dark: THREE.BufferGeometry;
  private readonly base: Uint8Array;
  private readonly info: Uint8Array;
  private readonly half16: Uint16Array;
  private readonly tones: [number, number, number][] = [];
  private readonly noise = new Noise2(4242);
  /** Sombra de contacto de los objetos, de 0 a 1. */
  readonly contact: Float32Array;
  private skirt: { geo: THREE.BufferGeometry; rows: number; ring: [number, number][] } | null = null;
  private seen = -1;

  constructor(readonly t: Terrain, readonly biome: BiomeDef, waterTint: string, lava: boolean) {
    const n = t.n;
    this.contact = new Float32Array(n * n);
    this.base = new Uint8Array(n * n * 4);
    this.info = new Uint8Array(n * n * 4);
    this.half16 = new Uint16Array(n * n);
    const fallback: Record<number, string> = {
      [Surf.Hierba]: '#7a8f3f', [Surf.Seca]: '#b8a052', [Surf.Tierra]: '#8a6040', [Surf.Arena]: '#e0c48c', [Surf.Roca]: '#9a938a',
      [Surf.Nieve]: '#eef3f8', [Surf.Hielo]: '#a9d6e8', [Surf.Barro]: '#55432f', [Surf.Camino]: '#c0a478', [Surf.Ceniza]: '#4d4849',
    };
    for (let s = 0; s < SURF_COUNT; s++) {
      const c = new THREE.Color(biome.colors[s as Surf] ?? fallback[s]!).convertLinearToSRGB();
      this.tones.push([c.r, c.g, c.b]);
    }
    const tex = (data: Uint8Array | Uint16Array, fmt: THREE.PixelFormat, type: THREE.TextureDataType, srgb = false): THREE.DataTexture => {
      const q = new THREE.DataTexture(data as Uint8Array<ArrayBuffer>, n, n, fmt, type);
      q.magFilter = q.minFilter = THREE.LinearFilter;
      q.wrapS = q.wrapT = THREE.ClampToEdgeWrapping;
      if (srgb) q.colorSpace = THREE.SRGBColorSpace;
      return q;
    };
    this.tBase = tex(this.base, THREE.RGBAFormat, THREE.UnsignedByteType, true);
    this.tInfo = tex(this.info, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.tHeight = tex(this.half16, THREE.RedFormat, THREE.HalfFloatType);
    this.uni = {
      tBase: { value: this.tBase }, tInfo: { value: this.tInfo }, uHalf: { value: t.half }, uN: { value: n }, uWater: { value: t.water },
      uWaterTint: { value: new THREE.Color(waterTint) }, uLava: { value: lava ? 1 : 0 }, uSnow: { value: biome.main === Surf.Nieve ? 1 : 0 },
      uRing: { value: new THREE.Vector4(0, 0, 0, 0) }, uRingCol: { value: new THREE.Color('#ff5a2a') },
    };
    const mat = this.material();
    const index = gridIndex(CHUNK);
    for (let cj = 0; cj * CHUNK < n - 1; cj++) {
      for (let ci = 0; ci * CHUNK < n - 1; ci++) {
        const geo = new THREE.BufferGeometry();
        const count = (CHUNK + 1) ** 2;
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
        geo.setIndex(index);
        const m = new THREE.Mesh(geo, mat);
        m.receiveShadow = true;
        this.group.add(m);
        this.chunks.push({ ci, cj, geo });
      }
    }
    // La sombra se hace con un vértice de cada dos y en una sola pieza.
    this.dark = new THREE.BufferGeometry();
    this.dark.setAttribute('position', new THREE.BufferAttribute(new Float32Array(((n + 1) >> 1) ** 2 * 3), 3)); this.dark.setIndex(gridIndex((n - 1) >> 1));
    const shade = new THREE.Mesh(this.dark, mat); shadeOnly(shade); shade.frustumCulled = false; shade.position.y = -0.04;
    this.group.add(shade);
    this.refresh(0, 0, n - 1, n - 1);
    if (t.edge === 'vacio') this.buildSkirt();
    this.seen = t.version;
    t.dirty.length = 0;
  }

  private material(): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0.5 });
    return patch(mat, {
      uniforms: this.uni,
      vpars: 'varying vec3 vWp; varying vec3 vWn;',
      vertex: 'vWp = position; vWn = normal;',
      fpars: /* glsl */`
        varying vec3 vWp; varying vec3 vWn;
        uniform sampler2D tBase, tInfo; uniform float uHalf, uN, uWater, uLava, uSnow; uniform vec3 uWaterTint, uRingCol; uniform vec4 uRing;
        float gBump; float gGloss; float gHeat;
        ${BUMP}`,
      color: /* glsl */`
        vec2 wuv = vWp.xz;
        vec4 nA = texture2D(tNoise, wuv * 0.037), nB = texture2D(tNoise, wuv * 0.16), nC = texture2D(tNoise, wuv * 0.71);
        vec2 warp = (vec2(nB.r, nB.g) - 0.5) * 2.6 + (vec2(nC.g, nC.r) - 0.5) * 0.9;
        vec2 guv = ((wuv + warp * 0.55 + uHalf) * 2.0 + 0.5) / uN;
        vec4 base = texture2D(tBase, guv);
        vec4 inf = texture2D(tInfo, guv);
        vec3 wn = normalize(vWn);
        float steep = smoothstep(0.30, 0.52, 1.0 - wn.y);
        float rock = clamp(max(inf.r, steep * 0.9), 0.0, 1.0);
        float grass = inf.g * (1.0 - rock);
        float loose = (1.0 - rock) * (1.0 - inf.g) * (1.0 - smoothstep(0.3, 0.7, inf.b));
        vec3 col = base.rgb;
        // Manchas amplias para romper la monotonía.
        col *= 0.86 + 0.3 * nA.r;
        // Hierba a trazos.
        float blades = texture2D(tNoise, wuv * 0.52).a * 0.5 + texture2D(tNoise, wuv * 0.21 + 0.2).a * 0.5;
        col = mix(col, col * mix(vec3(0.74, 0.82, 0.68), vec3(1.2, 1.14, 1.0), blades), grass * 0.8);
        // Roca: capas y grietas, proyectada por los lados.
        vec3 aw = pow(abs(wn), vec3(4.0)); aw /= aw.x + aw.y + aw.z;
        vec4 rx = texture2D(tNoise, vWp.zy * vec2(0.16, 0.34)), rz = texture2D(tNoise, vWp.xy * vec2(0.16, 0.34)), ry = texture2D(tNoise, wuv * 0.2);
        vec4 rk = rx * aw.x + rz * aw.z + ry * aw.y;
        float strata = 0.5 + 0.5 * sin(vWp.y * 5.2 + (rk.r - 0.5) * 9.0);
        float cracks = smoothstep(0.0, 0.2, rk.b);
        vec3 rc = col * (0.72 + 0.34 * strata * (1.0 - aw.y) + 0.36 * rk.g) * mix(0.62, 1.0, cracks);
        col = mix(col, rc, rock);
        // Arena y nieve: rizos y grano.
        float rip = sin(dot(wuv, vec2(3.1, 1.7)) + (nB.r - 0.5) * 11.0) * 0.5 + 0.5;
        col *= mix(1.0, 0.93 + 0.1 * rip + 0.1 * (nC.g - 0.5), loose);
        // Humedad junto al agua y fondo teñido.
        float above = vWp.y - uWater;
        float wet = (1.0 - smoothstep(0.02, 0.5 + 0.3 * nB.r, above)) * (1.0 - uLava);
        col *= 1.0 - 0.36 * wet;
        if (above < 0.0 && uLava < 0.5) {
          col = mix(col, uWaterTint * 0.55, 1.0 - exp(above * 0.6));
          float ca = texture2D(tNoise, wuv * 0.21 + vec2(uTime * 0.021, uTime * 0.013)).b * texture2D(tNoise, wuv * 0.27 - vec2(uTime * 0.017, -uTime * 0.02)).b;
          col += vec3(0.55, 0.62, 0.5) * smoothstep(0.16, 0.0, ca) * exp(above * 0.9) * 0.18;
        }
        // Quemado.
        float sc = smoothstep(0.06, 0.8, inf.a + (nC.r - 0.5) * 0.35);
        col = mix(col, vec3(0.035, 0.028, 0.025) * (0.7 + 0.8 * nC.g), sc * 0.86);
        // Hueco y contacto.
        col *= mix(vec3(0.42, 0.40, 0.46), vec3(1.0), base.a);
        diffuseColor.rgb = col;
        gGloss = inf.b;
        gHeat = uLava * (1.0 - smoothstep(0.0, 0.7, above + (nC.r - 0.5) * 0.5));
        gBump = grass * blades * 0.035 + rock * (rk.g * 0.07 + strata * 0.05 + cracks * 0.06) + loose * (rip * 0.028 + nC.g * 0.016) + (1.0 - grass) * nB.g * 0.05 + sc * nC.g * 0.05;`,
      rough: /* glsl */`
        roughnessFactor = mix(0.96, 0.42, smoothstep(0.35, 0.65, gGloss)) ;
        roughnessFactor = mix(roughnessFactor, 0.09, smoothstep(0.8, 1.0, gGloss));
        roughnessFactor = mix(roughnessFactor, 0.45, wet * 0.8);`,
      normal: 'normal = bumpN(-vViewPosition, normal, gBump, mix(1.0, 0.25, smoothstep(0.8, 1.0, gGloss)));',
      emissive: /* glsl */`
        totalEmissiveRadiance += vec3(1.0, 0.24, 0.03) * gHeat * gHeat * 1.6;
        if (uSnow > 0.5) {
          float sp = texture2D(tNoise, wuv * 3.7).g * texture2D(tNoise, wuv * 5.3 + 0.4).g;
          totalEmissiveRadiance += vec3(0.9, 0.95, 1.0) * smoothstep(0.52, 0.62, sp) * loose * 0.35;
        }
        if (uRing.w > 0.0) {
          // Radio de acción pintado en el suelo.
          float rd = length(vWp.xz - uRing.xy);
          float ln = smoothstep(0.16, 0.04, abs(rd - uRing.z)) + 0.16 * step(rd, uRing.z) * (0.6 + 0.4 * sin(rd * 9.0 - uTime * 6.0));
          totalEmissiveRadiance += uRingCol * ln * uRing.w;
          diffuseColor.rgb = mix(diffuseColor.rgb, uRingCol, ln * uRing.w * 0.4);
        }`,
    }, 'terreno');
  }

  /** Recalcula vértices, normales y texturas de un rectángulo de la rejilla. */
  private refresh(i0: number, j0: number, i1: number, j1: number): void {
    const { t } = this;
    const n = t.n, H = t.height;
    const pad = 6;
    const a0 = Math.max(0, i0 - pad), a1 = Math.min(n - 1, i1 + pad), b0 = Math.max(0, j0 - pad), b1 = Math.min(n - 1, j1 + pad);
    for (let j = b0; j <= b1; j++) {
      for (let i = a0; i <= a1; i++) this.paintAt(i, j);
    }
    this.tBase.needsUpdate = this.tInfo.needsUpdate = this.tHeight.needsUpdate = true;
    for (const c of this.chunks) {
      const oi = c.ci * CHUNK, oj = c.cj * CHUNK;
      if (oi > i1 + 1 || oj > j1 + 1 || oi + CHUNK < i0 - 1 || oj + CHUNK < j0 - 1) continue;
      const pos = c.geo.getAttribute('position') as THREE.BufferAttribute, nor = c.geo.getAttribute('normal') as THREE.BufferAttribute;
      const P = pos.array as Float32Array, N = nor.array as Float32Array;
      let k = 0;
      for (let j = 0; j <= CHUNK; j++) {
        for (let i = 0; i <= CHUNK; i++, k += 3) {
          const gi = Math.min(n - 1, oi + i), gj = Math.min(n - 1, oj + j);
          P[k] = t.vx(gi); P[k + 1] = H[gj * n + gi]!; P[k + 2] = t.vx(gj);
          const l = H[gj * n + Math.max(0, gi - 1)]!, r = H[gj * n + Math.min(n - 1, gi + 1)]!;
          const u = H[Math.max(0, gj - 1) * n + gi]!, d = H[Math.min(n - 1, gj + 1) * n + gi]!;
          const nx = l - r, nz = u - d, q = 1 / Math.sqrt(nx * nx + 1 + nz * nz);
          N[k] = nx * q; N[k + 1] = q; N[k + 2] = nz * q;
        }
      }
      pos.needsUpdate = nor.needsUpdate = true;
      c.geo.computeBoundingSphere();
    }
    const D = this.dark.getAttribute('position') as THREE.BufferAttribute, dw = (n + 1) >> 1;
    for (let j = j0 >> 1; j <= Math.min(dw - 1, (j1 + 1) >> 1); j++) for (let i = i0 >> 1; i <= Math.min(dw - 1, (i1 + 1) >> 1); i++) D.setXYZ(j * dw + i, t.vx(i * 2), H[j * 2 * n + i * 2]!, t.vx(j * 2));
    D.needsUpdate = true;
    if (this.skirt && (i0 <= 1 || j0 <= 1 || i1 >= n - 2 || j1 >= n - 2)) this.fillSkirt();
  }

  private paintAt(i: number, j: number): void {
    const { t, base, info } = this;
    const n = t.n, k = j * n + i, o = k * 4;
    const h = t.height[k]!;
    const s = t.surf[k]!;
    const c = this.tones[s]!;
    const v = 1 + this.noise.at(i * 0.21, j * 0.21) * 0.08;
    // Hueco: cuánto sobresalen los vecinos.
    let sum = 0;
    const H = t.height;
    const at = (a: number, b: number): number => H[clamp(b, 0, n - 1) * n + clamp(a, 0, n - 1)]!;
    for (const [dx, dz] of RING) sum += at(i + dx, j + dz);
    const occ = clamp((sum / RING.length - h) * 0.75, -0.25, 0.75);
    const ao = clamp01((1 - Math.max(0, occ)) * (1 - this.contact[k]! * 0.62) + Math.max(0, -occ) * 0.2);
    base[o] = clamp(c[0] * v * 255, 0, 255);
    base[o + 1] = clamp(c[1] * v * 255, 0, 255);
    base[o + 2] = clamp(c[2] * v * 255, 0, 255);
    base[o + 3] = ao * 255;
    const f = TRAIT[s]!;
    info[o] = f[0] * 255; info[o + 1] = f[1] * 255; info[o + 2] = f[2] * 255; info[o + 3] = t.scorch[k]!;
    this.half16[k] = THREE.DataUtils.toHalfFloat(h);
  }

  /** Oscurece el suelo alrededor de un objeto (o lo devuelve a su sitio con fuerza negativa). */
  addContact(x: number, z: number, r: number, k: number): void {
    const { t } = this;
    const R = r * 1.55 + 0.3;
    const i0 = t.vi(x - R), i1 = t.vi(x + R), j0 = t.vi(z - R), j1 = t.vi(z + R);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const d = Math.hypot(t.vx(i) - x, t.vx(j) - z);
        this.contact[j * t.n + i]! += k * (1 - smoothstep(r * 0.5, R, d));
      }
    }
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.paintAt(i, j);
    this.tBase.needsUpdate = true;
  }

  /** Aplica los cráteres pendientes. Devuelve los rectángulos cambiados en metros. */
  update(): { x0: number; z0: number; x1: number; z1: number }[] {
    const { t } = this;
    if (t.version === this.seen) return [];
    this.seen = t.version;
    this.uni.uWater!.value = t.water;
    const out = t.dirty.map((d) => ({ x0: t.vx(d.i0), z0: t.vx(d.j0), x1: t.vx(d.i1), z1: t.vx(d.j1) }));
    for (const d of t.dirty) this.refresh(d.i0, d.j0, d.i1, d.j1);
    t.dirty.length = 0;
    return out;
  }

  /** Círculo dibujado sobre el suelo: alcance, radio de explosión… Fuerza 0 lo quita. */
  ring(x: number, z: number, r: number, k: number, color?: string): void {
    (this.uni.uRing!.value as THREE.Vector4).set(x, z, r, k);
    if (color) (this.uni.uRingCol!.value as THREE.Color).set(color);
  }

  // ── Canto del tablero ──────────────────────────────────────────────────────

  private bottomAt(x: number, z: number): number {
    const h = this.t.half;
    const e = Math.max(Math.abs(x), Math.abs(z)) / h;
    return -7 - 13 * Math.pow(Math.max(0, 1 - e), 0.6) - this.noise.ridged(x * 0.06, z * 0.06, 3) * 5 + this.noise.at(x * 0.31, z * 0.31) * 0.9;
  }

  private buildSkirt(): void {
    const { t } = this;
    const rows = 12;
    const ring: [number, number][] = [];
    const n = t.n;
    for (let i = 0; i < n - 1; i++) ring.push([i, 0]);
    for (let j = 0; j < n - 1; j++) ring.push([n - 1, j]);
    for (let i = n - 1; i > 0; i--) ring.push([i, n - 1]);
    for (let j = n - 1; j > 0; j--) ring.push([0, j]);
    const w = ring.length;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((w + 1) * (rows + 1) * 3), 3));
    geo.setAttribute('aDepth', new THREE.BufferAttribute(new Float32Array((w + 1) * (rows + 1)), 1));
    const idx: number[] = [];
    for (let i = 0; i < w; i++) {
      for (let r = 0; r < rows; r++) {
        const a = r * (w + 1) + i, b = a + 1, c = a + w + 1, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    geo.setIndex(idx);
    this.skirt = { geo, rows, ring };
    this.fillSkirt();
    const cols = this.biome.strata.map((c) => new THREE.Color(c));
    const mat = patch(new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.4, side: THREE.DoubleSide }), {
      uniforms: { uStrata: { value: cols } },
      vpars: 'attribute float aDepth; varying float vDp; varying vec3 vWp;',
      vertex: 'vDp = aDepth; vWp = position;',
      fpars: `varying float vDp; varying vec3 vWp; uniform vec3 uStrata[${cols.length}]; float gBump; ${BUMP}`,
      color: /* glsl */`
        vec2 q = vec2(vWp.x + vWp.z, vWp.y);
        vec4 n1 = texture2D(tNoise, q * vec2(0.03, 0.07)), n2 = texture2D(tNoise, q * vec2(0.12, 0.19)), n3 = texture2D(tNoise, q * 0.5);
        float y = vDp * 0.62 + (n1.r - 0.5) * 3.4 + (n2.r - 0.5) * 0.9;
        float band = fract(y / ${cols.length}.0) * ${cols.length}.0;
        vec3 c = uStrata[int(band)];
        float ed = abs(fract(band) - 0.5) * 2.0;
        c *= 0.78 + 0.3 * n2.g + 0.16 * (1.0 - ed);
        float peb = smoothstep(0.16, 0.3, n2.b) * smoothstep(0.55, 0.75, n1.g + n3.r * 0.25);
        c = mix(c, vec3(0.62, 0.57, 0.5) * (0.7 + 0.5 * n3.r), peb * 0.7);
        c = mix(vec3(0.16, 0.1, 0.06), c, smoothstep(0.12, 0.5, vDp + (n3.r - 0.5) * 0.4));
        c *= mix(1.0, 0.5, smoothstep(5.0, 18.0, vDp));
        diffuseColor.rgb = c;
        gBump = n2.g * 0.14 + peb * 0.09 + ed * 0.05 + n3.g * 0.05;`,
      normal: 'normal = bumpN(-vViewPosition, normal, gBump, 1.0);',
    }, `canto${cols.length}`);
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    this.group.add(m);

    // Panza de la isla flotante.
    const step = 2, cn = Math.round(t.size / step) + 1;
    const bg = new THREE.BufferGeometry();
    const bp = new Float32Array(cn * cn * 3), bd = new Float32Array(cn * cn);
    for (let j = 0, k = 0; j < cn; j++) {
      for (let i = 0; i < cn; i++, k++) {
        const x = -t.half + i * step, z = -t.half + j * step;
        bp[k * 3] = x * 0.985; bp[k * 3 + 1] = this.bottomAt(x, z); bp[k * 3 + 2] = z * 0.985;
        bd[k] = 6 - bp[k * 3 + 1]! * 0.8;
      }
    }
    const bi: number[] = [];
    for (let j = 0; j < cn - 1; j++) for (let i = 0; i < cn - 1; i++) { const p = j * cn + i; bi.push(p, p + 1, p + cn, p + 1, p + cn + 1, p + cn); }
    bg.setAttribute('position', new THREE.BufferAttribute(bp, 3));
    bg.setAttribute('aDepth', new THREE.BufferAttribute(bd, 1));
    bg.setIndex(bi);
    bg.computeVertexNormals();
    this.group.add(new THREE.Mesh(bg, mat));
  }

  private fillSkirt(): void {
    const { t } = this;
    const { geo, rows, ring } = this.skirt!;
    const w = ring.length;
    const P = geo.getAttribute('position').array as Float32Array, D = geo.getAttribute('aDepth').array as Float32Array;
    for (let i = 0; i <= w; i++) {
      const [gi, gj] = ring[i % w]!;
      const x = t.vx(gi), z = t.vx(gj), h = t.height[t.idx(gi, gj)]!;
      const bot = this.bottomAt(x, z);
      for (let r = 0; r <= rows; r++) {
        const f = r / rows;
        const y = h + (bot - h) * f;
        // Hacia abajo se mete un poco y se arruga.
        const k = 1 - 0.015 * f - (r === 0 || r === rows ? 0 : 0.0035 * (1 + this.noise.at(x * 0.5 + r, z * 0.5 + y * 0.6)));
        const q = r * (w + 1) + i;
        P[q * 3] = x * k; P[q * 3 + 1] = y; P[q * 3 + 2] = z * k;
        D[q] = h - y;
      }
    }
    geo.getAttribute('position').needsUpdate = geo.getAttribute('aDepth').needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }

  dispose(): void {
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.tBase.dispose(); this.tInfo.dispose(); this.tHeight.dispose();
  }
}

const RING: [number, number][] = [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, 2], [2, -2], [-2, -2], [5, 1], [-5, -1], [1, -5], [-1, 5]];
void G_UNI;
