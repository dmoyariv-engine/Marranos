import * as THREE from 'three';
import { SunLight } from 'three/examples/jsm/lights/SunLight.js';
import { G_UNI } from './gfx';

export interface SkyDef {
  /** Altura y rumbo del sol en grados. */
  elev: number; azim: number;
  sun: string; sunI: number;
  zenith: string; horizon: string; below: string;
  cloud: string; clouds: number;
  stars: number; moon?: boolean;
  fog: string; fogD: number;
  amb: string; ambGround: string; ambI: number;
  exposure: number; sat: number; contrast: number;
  /** Tono de las sombras y de las luces. */
  shade: string; tint: string;
}

export const SKIES: Record<string, SkyDef> = {
  manana: {
    elev: 38, azim: 40, sun: '#ffe3b5', sunI: 3.7, zenith: '#2f7fc4', horizon: '#cfe6ea', below: '#9fc3d6', cloud: '#fffaf0', clouds: 0.5, stars: 0,
    fog: '#c9dfe4', fogD: 0.0038, amb: '#bcd9f2', ambGround: '#a58c62', ambI: 1.1, exposure: 1.08, sat: 1.02, contrast: 1.05, shade: '#27405e', tint: '#fff4dc',
  },
  mediodia: {
    elev: 60, azim: -35, sun: '#fff1d6', sunI: 3.8, zenith: '#1d74cf', horizon: '#bfe3f4', below: '#8fbcd8', cloud: '#ffffff', clouds: 0.38, stars: 0,
    fog: '#c3e0ee', fogD: 0.0032, amb: '#c3def5', ambGround: '#b49a6c', ambI: 1.1, exposure: 1.02, sat: 1.02, contrast: 1.05, shade: '#20456a', tint: '#fffaf0',
  },
  tarde: {
    elev: 17, azim: 62, sun: '#ffc080', sunI: 3.6, zenith: '#3d6bb5', horizon: '#ffd3a2', below: '#c9a08f', cloud: '#ffe3c4', clouds: 0.6, stars: 0.05,
    fog: '#e6c3a2', fogD: 0.0034, amb: '#bcc2e6', ambGround: '#a57c58', ambI: 1.12, exposure: 1.05, sat: 1.0, contrast: 1.05, shade: '#3a3a6a', tint: '#ffeed6',
  },
  noche: {
    elev: 42, azim: -50, sun: '#a9c4ff', sunI: 1.7, zenith: '#0a1536', horizon: '#2c4a7c', below: '#182a4c', cloud: '#7f97c8', clouds: 0.35, stars: 1, moon: true,
    fog: '#223a63', fogD: 0.0048, amb: '#6f8fd6', ambGround: '#2f3a55', ambI: 1.0, exposure: 1.25, sat: 1.0, contrast: 1.05, shade: '#101c46', tint: '#dfe8ff',
  },
  nublado: {
    elev: 48, azim: 20, sun: '#f2ede2', sunI: 1.9, zenith: '#8ba3b4', horizon: '#dde3e2', below: '#b7c4c9', cloud: '#eef1f0', clouds: 0.95, stars: 0,
    fog: '#ccd5d6', fogD: 0.0062, amb: '#d4dfe6', ambGround: '#99917e', ambI: 1.5, exposure: 1.0, sat: 0.98, contrast: 1.03, shade: '#33465a', tint: '#fbfbf4',
  },
  tormenta: {
    elev: 40, azim: -20, sun: '#cfd8e0', sunI: 1.35, zenith: '#3c4a5a', horizon: '#8d9aa2', below: '#66737c', cloud: '#7f8b95', clouds: 1, stars: 0,
    fog: '#808d95', fogD: 0.0095, amb: '#a9bccb', ambGround: '#6f6a5e', ambI: 1.25, exposure: 1.08, sat: 0.92, contrast: 1.06, shade: '#1f2f40', tint: '#eef4f6',
  },
  polvo: {
    elev: 30, azim: 30, sun: '#ffd08a', sunI: 2.6, zenith: '#c99a5e', horizon: '#f0cf98', below: '#d6ad78', cloud: '#f5ddb0', clouds: 0.8, stars: 0,
    fog: '#e6c08a', fogD: 0.0108, amb: '#eed3a5', ambGround: '#a97a4a', ambI: 1.15, exposure: 0.95, sat: 0.98, contrast: 1.04, shade: '#5a3f34', tint: '#fff0d2',
  },
  infierno: {
    elev: 30, azim: -62, sun: '#ffc49a', sunI: 3.3, zenith: '#2d2a4a', horizon: '#c98570', below: '#5e3a40', cloud: '#7d5a66', clouds: 0.92, stars: 0.15,
    fog: '#a87068', fogD: 0.0052, amb: '#b9aed6', ambGround: '#b06a48', ambI: 1.7, exposure: 1.22, sat: 0.98, contrast: 1.06, shade: '#2e2850', tint: '#fff0e2',
  },
};

const FRAG = /* glsl */`
uniform vec3 uZen, uHor, uBelow, uCloud, uSunCol, uSunDir;
uniform float uClouds, uStars, uTime, uMoon, uVoid, uFlash;
uniform sampler2D tNoise;
varying vec3 vDir;
float cloudAt(vec2 p) {
  // Sin mipmaps: el horizonte los emborrona.
  float a = textureLod(tNoise, p * 0.052 + vec2(uTime * 0.0009, 0.0), 0.0).r;
  float b = textureLod(tNoise, p * 0.13 + vec2(uTime * 0.0016, 0.3), 0.0).r;
  float c = textureLod(tNoise, p * 0.31 - vec2(uTime * 0.002, 0.0), 0.0).r;
  float d = textureLod(tNoise, p * 0.74 + 0.2, 0.0).r;
  float e = textureLod(tNoise, p * 1.7 - 0.4, 0.0).r;
  return a * 0.52 + b * 0.25 + c * 0.13 + d * 0.07 + e * 0.035;
}
void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  vec3 col = mix(uHor, uZen, 1.0 - pow(1.0 - up, 3.2));
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunCol * (pow(sd, 6.0) * 0.14 + pow(sd, 48.0) * 0.28);
  if (uStars > 0.0 && d.y > 0.0) {
    vec2 q = d.xz / (0.4 + d.y) * 34.0;
    vec2 id = floor(q), f = fract(q) - 0.5;
    float h = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
    float s = smoothstep(0.11, 0.0, length(f + (vec2(h, fract(h * 57.0)) - 0.5) * 0.6)) * step(0.8, h);
    col += vec3(0.9, 0.95, 1.0) * s * uStars * (0.6 + 0.4 * sin(uTime * 2.0 + h * 60.0)) * smoothstep(0.0, 0.25, d.y) * 1.6;
  }
  float disc = uMoon > 0.5 ? smoothstep(0.9991, 0.9994, sd) : smoothstep(0.9986, 0.9995, sd);
  vec3 dcol = uSunCol * (uMoon > 0.5 ? 1.7 - 0.6 * texture2D(tNoise, d.xy * 9.0).r : 9.0);
  col = mix(col, dcol, disc);
  if (d.y > 0.01) {
    vec2 p = d.xz / (d.y + 0.2) * 2.3;
    float n = cloudAt(p);
    float lim = mix(0.64, 0.36, uClouds);
    float c = smoothstep(lim, lim + 0.05, n);
    float n2 = cloudAt(p + uSunDir.xz * 0.28);
    float thick = smoothstep(lim + 0.02, lim + 0.26, n);
    float lit = clamp(1.02 - thick * 0.34 + (n - n2) * 3.4, 0.35, 1.2);
    vec3 cc = mix(uCloud * lit, uCloud * lit * mix(uZen, uHor, 0.7) * 1.35, clamp(1.0 - lit, 0.0, 0.55)) + uSunCol * pow(sd, 10.0) * 0.35;
    col = mix(col, cc, c * smoothstep(0.015, 0.16, d.y) * 0.95);
  } else {
    // Mar de nubes bajo los tableros flotantes.
    vec3 low = mix(uHor, uBelow, smoothstep(0.0, -0.45, d.y));
    if (uVoid > 0.5) {
      vec2 p = d.xz / (-d.y + 0.14) * 2.6 + 7.0;
      float n = cloudAt(p), n2 = cloudAt(p + uSunDir.xz * 0.28);
      float c = smoothstep(0.43, 0.49, n);
      float thick = smoothstep(0.45, 0.72, n);
      float lit = clamp(1.0 - thick * 0.2 + (n - n2) * 3.2, 0.45, 1.15);
      vec3 cc = mix(uCloud * lit, uCloud * lit * uHor * 1.1, clamp(1.05 - lit, 0.0, 0.6));
      low = mix(low, cc, c * smoothstep(-0.02, -0.2, d.y) * 0.92);
    }
    col = low;
  }
  col += vec3(0.75, 0.82, 1.0) * uFlash;
  gl_FragColor = vec4(col, 1.0);
}`;

/** Deja un modelo solo para dar sombra: la cámara no lo ve. */
export function shadeOnly(m: THREE.Mesh): void { m.layers.set(1); m.castShadow = true; m.receiveShadow = false; }

/** Cúpula, sol con sombras, luz ambiente y niebla. */
export class Sky {
  readonly mesh: THREE.Mesh;
  readonly sun = new SunLight('#ffffff', 3);
  readonly hemi = new THREE.HemisphereLight('#ffffff', '#888888', 1);
  readonly fog = new THREE.FogExp2('#ffffff', 0.005);
  readonly dir = new THREE.Vector3(0, 1, 0);
  readonly uni: Record<string, THREE.IUniform>;
  def: SkyDef = SKIES.manana!;
  env: THREE.Texture | null = null;
  private envRt: THREE.WebGLRenderTarget | null = null;
  private flashT = 0;

  constructor(shadow: number, far: number) {
    this.uni = {
      uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uBelow: { value: new THREE.Color() },
      uCloud: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() }, uSunDir: { value: this.dir },
      uClouds: { value: 0.5 }, uStars: { value: 0 }, uMoon: { value: 0 }, uVoid: { value: 0 }, uFlash: { value: 0 },
      uTime: G_UNI.uTime, tNoise: G_UNI.tNoise,
    };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(500, 40, 24), new THREE.ShaderMaterial({
      uniforms: this.uni, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position = p; }',
      fragmentShader: FRAG,
    }));
    this.mesh.renderOrder = -1000;
    this.mesh.frustumCulled = false;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(shadow, shadow);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = far;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.035;
    this.sun.shadow.radius = 2.2;
    this.sun.shadow.camera.layers.enable(1);
  }

  addTo(scene: THREE.Scene): void {
    scene.add(this.mesh, this.sun, this.hemi);
    scene.fog = this.fog;
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.mesh, this.sun, this.hemi);
    this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.sun.dispose(); this.envRt?.dispose();
  }

  set(name: string, overVoid: boolean): void {
    const d = SKIES[name] ?? SKIES.manana!;
    this.def = d;
    const e = (d.elev * Math.PI) / 180, a = (d.azim * Math.PI) / 180;
    this.dir.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).normalize();
    this.sun.position.copy(this.dir).multiplyScalar(100);
    this.sun.color.set(d.sun); this.sun.intensity = d.sunI;
    this.hemi.color.set(d.amb); this.hemi.groundColor.set(d.ambGround); this.hemi.intensity = d.ambI;
    this.fog.color.set(d.fog); this.fog.density = d.fogD;
    const u = this.uni;
    (u.uZen!.value as THREE.Color).set(d.zenith); (u.uHor!.value as THREE.Color).set(d.horizon); (u.uBelow!.value as THREE.Color).set(d.below);
    (u.uCloud!.value as THREE.Color).set(d.cloud); (u.uSunCol!.value as THREE.Color).set(d.sun);
    u.uClouds!.value = d.clouds; u.uStars!.value = d.stars; u.uMoon!.value = d.moon ? 1 : 0; u.uVoid!.value = overVoid ? 1 : 0;
  }

  /** Reflejos: el propio cielo filtrado. */
  bake(renderer: THREE.WebGLRenderer): THREE.Texture {
    const pm = new THREE.PMREMGenerator(renderer);
    const s = new THREE.Scene();
    const m = new THREE.Mesh(this.mesh.geometry, this.mesh.material);
    m.frustumCulled = false;
    s.add(m);
    const old = this.envRt;
    this.envRt = pm.fromScene(s, 0.02, 0.1, 1000);
    this.env = this.envRt.texture;
    old?.dispose();
    pm.dispose();
    return this.env;
  }

  /** Hasta dónde llega cada cascada de sombras: el mismo reparto que hace `SunLightShadow`. */
  splits(cam: THREE.PerspectiveCamera): readonly [number, number] {
    const n = cam.near, f = Math.min(this.sun.shadow.camera.far, cam.far);
    return [((n + (f - n) / 2) + n * Math.sqrt(f / n)) / 2, f];
  }

  flash(k = 1): void { this.flashT = k; }

  update(dt: number): void {
    if (this.flashT > 0) {
      this.flashT = Math.max(0, this.flashT - dt * 3.4);
      const f = this.flashT * (0.6 + 0.4 * Math.sin(this.flashT * 40));
      this.uni.uFlash!.value = f * 0.5;
      this.hemi.intensity = this.def.ambI * (1 + f * 1.6);
    }
  }
}
