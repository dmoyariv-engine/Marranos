import * as THREE from 'three';
import type { BiomeDef } from '../data/biomes';
import type { Terrain } from '../sim/terrain';
import type { WaterKind } from '../sim/types';
import { G_UNI } from './gfx';
import type { Sky } from './sky';

const COLORS: Partial<Record<WaterKind, { deep: string; shallow: string; foam: string }>> = {
  lava: { deep: '#7a1504', shallow: '#ff7a14', foam: '#ffd873' },
  caldo: { deep: '#8a5a1a', shallow: '#d99b35', foam: '#ffe6a8' },
  pantano: { deep: '#2f3d1c', shallow: '#6d7f36', foam: '#c9d08a' },
};

const FRAG = /* glsl */`
uniform sampler2D tNoise, tHeight; uniform float uTime, uHalf, uN, uLevel, uKind, uSea, uFogD;
uniform vec3 uDeep, uShallow, uFoam, uSunDir, uSunCol, uHor, uZen, uFogCol; uniform vec2 uWind;
varying vec3 vWp;
float h(vec2 p) {
  return texture2D(tNoise, p * 0.045 + uTime * vec2(0.012, 0.007)).r * 0.6 + texture2D(tNoise, p * 0.11 - uTime * vec2(0.016, 0.02)).r * 0.35
    + texture2D(tNoise, p * 0.35 + uTime * vec2(-0.03, 0.035)).g * 0.13;
}
void main() {
  vec2 p = vWp.xz;
  vec2 guv = ((p + uHalf) * 2.0 + 0.5) / uN;
  float inside = step(abs(p.x), uHalf) * step(abs(p.y), uHalf);
  if (inside < 0.5 && uSea < 0.5) discard;
  float ground = mix(uLevel - 6.0, texture2D(tHeight, clamp(guv, 0.0, 1.0)).r, inside);
  float depth = uLevel - ground;
  if (depth < -0.12) discard;
  vec3 V = normalize(cameraPosition - vWp);
  float dist = length(cameraPosition - vWp);
  float e = 0.16 + dist * 0.004;
  float c0 = h(p), cx = h(p + vec2(e, 0.0)), cz = h(p + vec2(0.0, e));
  float amp = (uKind > 1.5 ? 0.3 : mix(0.42, 0.8, uSea)) / (1.0 + dist * 0.012);
  vec3 N = normalize(vec3((c0 - cx) / e * amp, 1.0, (c0 - cz) / e * amp));
  float n = texture2D(tNoise, p * 0.23 + uTime * 0.012).r, n2 = texture2D(tNoise, p * 0.8 - uTime * 0.02).g;
  vec3 col; float a;
  if (uKind > 2.5) {
    // Lava: costra oscura que se abre en grietas de luz.
    vec2 q = p * 0.09 + vec2(uTime * 0.006, uTime * 0.004) + (n - 0.5) * 0.12;
    float cell = texture2D(tNoise, q).b, cell2 = texture2D(tNoise, q * 2.3 + 0.3).b;
    float hot = 1.0 - smoothstep(0.03, 0.34, cell * 0.75 + cell2 * 0.3);
    hot = max(hot, smoothstep(0.7, 0.0, depth) * 0.85);
    // De lejos las grietas se funden en un brillo parejo: si no, centellean.
    float far = smoothstep(45.0, 170.0, dist);
    hot = mix(hot, 0.13 + 0.12 * cell2, far * 0.85);
    float pulse = 0.85 + 0.15 * sin(uTime * 1.3 + n * 8.0), glow = mix(2.4, 1.5, uSea);
    col = mix(uDeep * mix(0.22, 0.3, far), uShallow * glow * pulse, hot);
    col = mix(col, uFoam * glow * 1.3, smoothstep(0.75, 1.0, hot));
    a = 1.0;
  } else {
    float k = 1.0 - exp(-max(depth, 0.0) * (uKind > 1.5 ? 1.5 : 0.62));
    col = mix(uShallow, uDeep, k);
    col *= 0.88 + 0.26 * c0;
    a = mix(0.42, 0.95, k);
    if (uKind > 1.5) {
      // Pantano y caldo: verdín y burbujas a la deriva.
      float sc = smoothstep(0.5, 0.64, texture2D(tNoise, p * 0.06 + uTime * 0.002).r + n2 * 0.12);
      col = mix(col, uFoam * 0.62, sc * 0.75); a = max(a, 0.9);
    }
    float sunl = max(dot(N, uSunDir), 0.0);
    col *= 0.5 + 0.62 * sunl * uSunCol + 0.12;
    float fr = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    vec3 R = reflect(-V, N);
    vec3 sky = mix(uHor, uZen, 1.0 - pow(1.0 - max(R.y, 0.0), 3.0));
    col = mix(col, sky, clamp(fr * 0.85 + 0.05, 0.0, 0.8));
    float sp = pow(max(dot(R, uSunDir), 0.0), 260.0);
    float gl = pow(max(dot(R, uSunDir), 0.0), 36.0) * smoothstep(0.6, 0.72, texture2D(tNoise, p * 0.9 + uTime * 0.05).g);
    col += uSunCol * (sp * 2.6 + gl * 1.1);
    // Espuma: borde y ondas que llegan a la orilla.
    float edge = 1.0 - smoothstep(0.0, 0.34 + n * 0.3, depth + sin(uTime * 1.1 + n * 12.0) * 0.07);
    float wave = depth * 1.15 + uTime * 0.28 + n * 1.3;
    float ln = smoothstep(0.93, 0.99, sin(wave * 6.2831) * 0.5 + 0.5 + (n2 - 0.5) * 0.12) * (1.0 - smoothstep(0.15, mix(0.8, 1.9, uSea), depth));
    float foam = clamp(max(edge, ln * mix(0.4, 0.75, uSea)) * smoothstep(0.3, 0.55, n2 + edge * 0.4), 0.0, 1.0);
    if (uSea > 0.5) {
      float cap = smoothstep(0.74, 0.8, texture2D(tNoise, p * vec2(0.05, 0.12) + uTime * vec2(0.01, 0.02)).r) * smoothstep(0.5, 0.7, n2);
      foam = max(foam, cap * 0.5 * smoothstep(2.0, 4.0, depth));
    }
    col = mix(col, uFoam * (0.55 + 0.5 * sunl), foam * 0.92);
    a = max(a, foam);
    a = max(a, fr);
    a *= smoothstep(-0.1, 0.02, depth);
  }
  float fog = 1.0 - exp(-uFogD * uFogD * dist * dist);
  col = mix(col, uFogCol, fog);
  gl_FragColor = vec4(col, a);
}`;

const FALL = /* glsl */`
uniform sampler2D tNoise; uniform float uTime, uKind; uniform vec3 uDeep, uShallow, uFoam; varying vec2 vUv; varying float vK;
void main() {
  float a = texture2D(tNoise, vec2(vUv.x * 0.22, vUv.y * 0.05 - uTime * 0.16)).a, b = texture2D(tNoise, vec2(vUv.x * 0.6, vUv.y * 0.11 - uTime * 0.27)).g;
  float s = a * 0.6 + b * 0.5;
  vec3 c = mix(uShallow, uFoam, smoothstep(0.42, 0.72, s + vK * 0.12));
  if (uKind > 2.5) c = mix(uDeep, uShallow * 2.6, smoothstep(0.35, 0.7, s));
  float al = mix(0.95, 0.0, smoothstep(0.35, 1.0, vK + (b - 0.5) * 0.3));
  gl_FragColor = vec4(c, al);
}`;

export class WaterView {
  readonly group = new THREE.Group();
  private readonly mesh: THREE.Mesh;
  private falls: THREE.Mesh | null = null;
  private readonly uni: Record<string, THREE.IUniform>;
  level: number;

  constructor(private readonly t: Terrain, biome: BiomeDef, kind: WaterKind, tHeight: THREE.Texture, private readonly sky: Sky) {
    const c = COLORS[kind] ?? biome.water;
    const k = kind === 'lava' ? 3 : kind === 'pantano' || kind === 'caldo' ? 2 : 1;
    const sea = t.edge === 'mar';
    this.level = t.water;
    this.uni = {
      tHeight: { value: tHeight }, tNoise: G_UNI.tNoise, uTime: G_UNI.uTime, uWind: G_UNI.uWind,
      uHalf: { value: t.half }, uN: { value: t.n }, uLevel: { value: t.water }, uKind: { value: k }, uSea: { value: sea ? 1 : 0 },
      uDeep: { value: new THREE.Color(c.deep) }, uShallow: { value: new THREE.Color(c.shallow) }, uFoam: { value: new THREE.Color(c.foam) },
      uSunDir: { value: sky.dir }, uSunCol: { value: new THREE.Color() }, uHor: sky.uni.uHor!, uZen: sky.uni.uZen!,
      uFogCol: { value: sky.fog.color }, uFogD: { value: sky.fog.density },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uni, transparent: true, depthWrite: kind === 'lava', fragmentShader: FRAG,
      vertexShader: /* glsl */`
        uniform float uTime; varying vec3 vWp;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          w.y += (sin(w.x * 0.35 + uTime * 1.1) + sin(w.z * 0.28 - uTime * 0.9 + w.x * 0.1)) * 0.035;
          vWp = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
    });
    const g = sea ? seaGeometry(t.half) : new THREE.PlaneGeometry(t.size, t.size, 48, 48).rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.position.y = t.water;
    this.mesh.renderOrder = 5;
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    if (!sea) this.buildFalls();
    this.update(0);
  }

  /** Cascadas donde el agua llega al canto del tablero. */
  private buildFalls(): void {
    const { t } = this;
    const pos: number[] = [], uv: number[] = [], k: number[] = [], idx: number[] = [];
    const rows = 9, drop = 17;
    const h = t.half, n = t.n;
    const sides: [(q: number) => [number, number], number, number][] = [
      [(q) => [q, -h], 0, -1], [(q) => [q, h], 0, 1], [(q) => [-h, q], -1, 0], [(q) => [h, q], 1, 0],
    ];
    for (const [at, ox, oz] of sides) {
      for (let i = 0; i < n - 1; i++) {
        const qa = t.vx(i), qb = t.vx(i + 1);
        const [ax, az] = at(qa), [bx, bz] = at(qb);
        const da = t.waterDepth(ax, az), db = t.waterDepth(bx, bz);
        if (Math.max(da, db) < 0.05) continue;
        const b0 = pos.length / 3;
        for (let r = 0; r <= rows; r++) {
          const f = r / rows, y = t.water - drop * f * f, out = 0.05 + Math.sqrt(f) * 1.3;
          pos.push(ax + ox * out, y, az + oz * out, bx + ox * out, y, bz + oz * out);
          uv.push(qa, y, qb, y); k.push(f, f);
        }
        for (let r = 0; r < rows; r++) { const p = b0 + r * 2; idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
      }
    }
    if (!idx.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1));
    g.setIndex(idx);
    this.falls = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uni, transparent: true, depthWrite: false, side: THREE.DoubleSide, fragmentShader: FALL,
      vertexShader: 'attribute float aK; varying vec2 vUv; varying float vK; void main(){ vUv = uv; vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    }));
    this.falls.renderOrder = 6;
    this.group.add(this.falls);
  }

  update(dt: number): void {
    const { t, uni, sky } = this;
    this.level += (t.water - this.level) * Math.min(1, dt * 1.5);
    this.mesh.position.y = this.level;
    uni.uLevel!.value = this.level;
    uni.uFogD!.value = sky.fog.density;
    (uni.uSunCol!.value as THREE.Color).copy(sky.sun.color).multiplyScalar(Math.min(1.25, sky.sun.intensity / 3));
  }

  dispose(): void { this.mesh.geometry.dispose(); this.falls?.geometry.dispose(); }
}

/** Rejilla fina bajo el mapa y faldones hasta el horizonte. */
function seaGeometry(h: number): THREE.BufferGeometry {
  const xs: number[] = [];
  const far = [900, 500, 280, 160, 100].map((d) => h + d);
  for (const f of far) xs.push(-f);
  const inner = 64;
  for (let i = 0; i <= inner; i++) xs.push(-h - 40 + ((2 * h + 80) * i) / inner);
  for (const f of [...far].reverse()) xs.push(f);
  const n = xs.length;
  const pos = new Float32Array(n * n * 3);
  const idx: number[] = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = (j * n + i) * 3;
      pos[k] = xs[i]!; pos[k + 1] = 0; pos[k + 2] = xs[j]!;
      if (i < n - 1 && j < n - 1) { const p = j * n + i; idx.push(p, p + n, p + 1, p + 1, p + n, p + n + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
