import * as THREE from 'three';
import { Rng } from '../core/rng';
import { Noise2 } from '../core/noise';
import type { BiomeDef } from '../data/biomes';
import { prop } from '../data/props';
import { Surf, type Terrain } from '../sim/terrain';
import type { Structure } from '../sim/types';
import { patch } from './gfx';

const CELL = 12;

/** Mata de hierba: hojas curvas que se estrechan hacia la punta. */
function tuft(blades: number, seed: number): THREE.BufferGeometry {
  const r = new Rng(seed);
  const pos: number[] = [], aux: number[] = [], idx: number[] = [];
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + r.range(-0.4, 0.4), d = r.range(0.02, 0.2), h = r.range(0.6, 1), lean = r.range(0.16, 0.42), w = r.range(0.02, 0.034);
    const cx = Math.cos(a), cz = Math.sin(a), i0 = pos.length / 3, tone = r.range(0, 1);
    for (const [t, k] of [[0, 1], [0.5, 0.78], [1, 0]] as const) {
      const o = d + lean * t * t, y = h * (t - 0.12 * t * t);
      if (k > 0) {
        pos.push(cx * o - cz * w * k, y, cz * o + cx * w * k, cx * o + cz * w * k, y, cz * o - cx * w * k);
        aux.push(t, tone, t, tone);
      } else { pos.push(cx * o, y, cz * o); aux.push(t, tone); }
    }
    idx.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2, i0 + 2, i0 + 3, i0 + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(aux, 2));
  g.setIndex(idx);
  return g;
}

/** Flor sencilla: tallo y cinco pétalos. */
function flower(): THREE.BufferGeometry {
  const pos: number[] = [], aux: number[] = [], idx: number[] = [];
  const v = (x: number, y: number, z: number, t: number, k: number): number => { pos.push(x, y, z); aux.push(t, k); return pos.length / 3 - 1; };
  const a = v(-0.014, 0, 0, 0, 0), b = v(0.014, 0, 0, 0, 0), c = v(0.02, 0.86, 0, 0.8, 0);
  idx.push(a, b, c);
  const o = v(0.02, 0.88, 0, 1, 2);
  for (let i = 0; i < 6; i++) {
    const q = (i / 6) * Math.PI * 2, w = 0.5, r = 0.085, up = 0.925 + (i % 2) * 0.02;
    const p0 = v(0.02 + Math.cos(q - w) * r, up, Math.sin(q - w) * r, 1, 1), p1 = v(0.02 + Math.cos(q + w) * r, up, Math.sin(q + w) * r, 1, 1), p2 = v(0.02 + Math.cos(q) * r * 1.35, up + 0.012, Math.sin(q) * r * 1.35, 1, 0.9);
    idx.push(o, p1, p0, p0, p1, p2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(aux, 2));
  g.setIndex(idx);
  return g;
}

const FLOWERS: Record<string, string[]> = {
  dehesa: ['#d8322a', '#d8322a', '#f2d34a'], costa: ['#f7f3e6', '#f2c93a', '#d765a0'], montana: ['#8a6fd0', '#f3efe2', '#e6c34a'],
  pantano: ['#e9dfc0', '#b98ad8'], desierto: ['#e9508a'], nieve: ['#dfe6f5'], volcan: ['#e0632a'],
};

interface Chunk {
  mesh: THREE.Mesh; geo: THREE.InstancedBufferGeometry;
  x: Float32Array; z: Float32Array; pos: THREE.InstancedBufferAttribute; n: number; cx: number; cz: number;
}

/** Césped y flores en matas instanciadas por parcelas. */
export class GrassView {
  readonly group = new THREE.Group();
  private readonly chunks: Chunk[] = [];
  /** Hasta cuatro puntos que aplastan la hierba: x, z, radio. */
  readonly push = Array.from({ length: 4 }, () => new THREE.Vector3(1e4, 1e4, 0));
  private readonly uni: Record<string, THREE.IUniform>;

  constructor(private readonly t: Terrain, biomeId: string, biome: BiomeDef, props: readonly Structure[], density: number, private readonly far: number) {
    const g = biome.grass;
    this.uni = {
      uRoot: { value: new THREE.Color(g.root) }, uTip: { value: new THREE.Color(g.tip) }, uDry: { value: new THREE.Color(g.dry) }, uTall: { value: g.height },
      uFar: { value: far }, uPush: { value: this.push }, uCam: { value: new THREE.Vector3() },
    };
    const rng = new Rng(`hierba${t.n}${biomeId}`), noise = new Noise2(77);
    const free = this.blocked(props);
    const petals = (FLOWERS[biomeId] ?? ['#ffffff']).map((c) => new THREE.Color(c));
    this.scatter(tuft(7, 3), 7.5 * density * g.density, free, rng, (x, z, s) => {
      const base = s === Surf.Hierba ? 1 : s === Surf.Seca ? 0.8 : s === Surf.Nieve || s === Surf.Ceniza || s === Surf.Arena ? 0.3 : s === Surf.Barro || s === Surf.Tierra ? 0.12 : 0;
      const n = noise.fbm(x * 0.07, z * 0.07, 2);
      if (rng.next() > base * (0.75 + n * 0.9)) return null;
      const dry = s === Surf.Hierba ? 0.18 + n * 0.5 + rng.range(-0.15, 0.2) : 0.85 + rng.range(-0.2, 0.15);
      return [0.7 + rng.next() * 0.55 + n * 0.35, Math.min(1, Math.max(0, dry)), 0, 0, 0];
    }, false);
    this.scatter(flower(), 0.55 * density * g.density, free, rng, (x, z, s) => {
      if (s !== Surf.Hierba && s !== Surf.Seca) return null;
      const n = noise.at(x * 0.09 + 40, z * 0.09);
      if (n < 0.12) return null;
      const c = petals[Math.floor((noise.at(x * 0.05 - 20, z * 0.05 + 9) * 0.5 + 0.5) * petals.length * 0.999)] ?? petals[0]!;
      return [0.75 + rng.next() * 0.5, 0.3, c.r, c.g, c.b];
    }, true);
  }

  /** Rejilla de medio metro con lo que ya está ocupado. */
  private blocked(props: readonly Structure[]): (x: number, z: number) => boolean {
    const { t } = this;
    const taken = new Uint8Array(t.n * t.n);
    for (const s of props) {
      const d = prop(s.prop);
      if (s.prop === 'arbusto' || d.fixed) continue;
      for (const o of d.solids) {
        if (o.y > 1) continue;
        const c = Math.cos(s.yaw), n = Math.sin(s.yaw), sc = s.scale;
        const cx = s.x + (o.x * c + o.z * n) * sc, cz = s.z + (-o.x * n + o.z * c) * sc;
        const R = Math.hypot(o.hx, o.hz) * sc + 0.4;
        for (let j = t.vi(cz - R); j <= t.vi(cz + R); j++) {
          for (let i = t.vi(cx - R); i <= t.vi(cx + R); i++) {
            const dx = t.vx(i) - cx, dz = t.vx(j) - cz, lx = dx * c - dz * n, lz = dx * n + dz * c;
            if (o.k === 'cil' ? dx * dx + dz * dz < (o.hx * sc + 0.1) ** 2 : Math.abs(lx) < o.hx * sc + 0.12 && Math.abs(lz) < o.hz * sc + 0.12) taken[t.idx(i, j)] = 1;
          }
        }
      }
    }
    return (x, z) => taken[t.idx(t.vi(x), t.vi(z))] === 1;
  }

  private scatter(base: THREE.BufferGeometry, perM2: number, taken: (x: number, z: number) => boolean, rng: Rng, pick: (x: number, z: number, s: Surf) => [number, number, number, number, number] | null, petals: boolean): void {
    const { t } = this;
    const mat = this.material(petals);
    const cells = Math.ceil(t.size / CELL);
    for (let cj = 0; cj < cells; cj++) {
      for (let ci = 0; ci < cells; ci++) {
        const P: number[] = [], A: number[] = [], C: number[] = [];
        const x0 = -t.half + ci * CELL, z0 = -t.half + cj * CELL;
        const want = Math.round(perM2 * CELL * CELL);
        for (let i = 0; i < want; i++) {
          const x = x0 + rng.next() * CELL, z = z0 + rng.next() * CELL;
          if (Math.abs(x) > t.half - 0.2 || Math.abs(z) > t.half - 0.2 || taken(x, z)) continue;
          const y = t.heightAt(x, z);
          if (y < t.water + 0.12 || t.slopeAt(x, z) > 0.95) continue;
          const v = pick(x, z, t.surfAt(x, z));
          if (!v) continue;
          P.push(x, y, z, v[0]); A.push(rng.range(0, 6.283), v[1]); C.push(v[2], v[3], v[4]);
        }
        const n = P.length / 4;
        if (!n) continue;
        const geo = new THREE.InstancedBufferGeometry();
        geo.setIndex(base.index); for (const k of ['position', 'normal', 'aT']) geo.setAttribute(k, base.getAttribute(k));
        const pos = new THREE.InstancedBufferAttribute(new Float32Array(P), 4);
        geo.setAttribute('aPos', pos);
        geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(new Float32Array(A), 2));
        if (petals) geo.setAttribute('aPetal', new THREE.InstancedBufferAttribute(new Float32Array(C), 3));
        geo.instanceCount = n;
        const mid = t.heightAt(x0 + CELL / 2, z0 + CELL / 2);
        geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(x0 + CELL / 2, mid, z0 + CELL / 2), CELL * 0.95);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.receiveShadow = true;
        this.group.add(mesh);
        this.chunks.push({ mesh, geo, x: new Float32Array(P.filter((_, k) => k % 4 === 0)), z: new Float32Array(P.filter((_, k) => k % 4 === 2)), pos, n, cx: x0 + CELL / 2, cz: z0 + CELL / 2 });
      }
    }
  }

  private material(petals: boolean): THREE.MeshStandardMaterial {
    return patch(new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, envMapIntensity: 0.45 }), {
      uniforms: this.uni,
      vpars: `attribute vec2 aT; attribute vec4 aPos; attribute vec2 aRnd; ${petals ? 'attribute vec3 aPetal;' : ''} varying vec4 vG; varying vec3 vPet; uniform float uFar, uTall; uniform vec3 uPush[4]; uniform vec3 uCam;`,
      vertex: /* glsl */`
        float gs = sin(aRnd.x), gc = cos(aRnd.x);
        float gd = distance(aPos.xz, uCam.xz);
        float gk = aPos.w * (1.0 - smoothstep(uFar * 0.62, uFar, gd));
        vec3 gp = position * vec3(gk * mix(1.0, uTall, 0.55), gk * uTall, gk * mix(1.0, uTall, 0.55)) * ${petals ? '1.25' : '1.0'};
        gp = vec3(gp.x * gc + gp.z * gs, gp.y, gp.z * gc - gp.x * gs);
        float gh = aT.x * aT.x;
        float w1 = sin(uTime * 1.7 + aPos.x * 0.35 + aPos.z * 0.27), w2 = sin(uTime * 3.9 + aPos.x * 1.9 - aPos.z * 1.3);
        vec2 gw = uWind * 0.045 * (0.75 + 0.55 * w1) + vec2(w2, w2 * 0.7) * 0.025;
        for (int i = 0; i < 4; i++) {
          vec2 pd = aPos.xz - uPush[i].xy; float pl = length(pd);
          gw += pd / max(pl, 0.05) * 0.42 * (1.0 - smoothstep(uPush[i].z * 0.4, uPush[i].z, pl)) * step(0.01, uPush[i].z);
        }
        gp.xz += gw * gh * gk; gp.y -= dot(gw, gw) * gh * gk * 0.8;
        transformed = gp + aPos.xyz;
        vG = vec4(aT, aRnd.y, gd);
        vPet = ${petals ? 'aPetal' : 'vec3(0.0)'};`,
      fpars: 'varying vec4 vG; varying vec3 vPet; uniform vec3 uRoot, uTip, uDry;',
      color: petals ? /* glsl */`
        diffuseColor.rgb = vG.x < 0.9 ? uRoot * 0.8 : mix(vPet, vec3(0.06, 0.04, 0.03), smoothstep(1.55, 1.8, vG.y));` : /* glsl */`
        vec3 gtip = mix(uTip, uDry, vG.z);
        diffuseColor.rgb = mix(uRoot, gtip, smoothstep(0.05, 1.0, vG.x)) * (0.86 + 0.26 * vG.y);`,
      // Las dos caras se iluminan igual, como el suelo.
      normal: 'normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);',
      emissive: 'totalEmissiveRadiance += diffuseColor.rgb * 0.06 * vG.x;',
    }, petals ? 'flor' : 'hierba');
  }

  /** Arranca la hierba de un rectángulo que ha cambiado y asienta la que queda. */
  damage(x0: number, z0: number, x1: number, z1: number): void {
    const { t } = this;
    for (const c of this.chunks) {
      if (c.cx + CELL / 2 < x0 || c.cx - CELL / 2 > x1 || c.cz + CELL / 2 < z0 || c.cz - CELL / 2 > z1) continue;
      const a = c.pos.array as Float32Array;
      for (let i = 0; i < c.n; i++) {
        const x = c.x[i]!, z = c.z[i]!;
        if (x < x0 || x > x1 || z < z0 || z > z1) continue;
        const k = t.idx(t.vi(x), t.vi(z));
        const y = t.heightAt(x, z);
        a[i * 4 + 1] = y;
        if (t.scorch[k]! > 60 || y < t.water) a[i * 4 + 3] = 0;
      }
      c.pos.needsUpdate = true;
    }
  }

  update(cam: THREE.Vector3): void {
    (this.uni.uCam!.value as THREE.Vector3).copy(cam);
    for (const c of this.chunks) c.mesh.visible = Math.hypot(c.cx - cam.x, c.cz - cam.z) < this.far + CELL * 0.72;
  }

  dispose(): void { for (const c of this.chunks) c.geo.dispose(); }
}
