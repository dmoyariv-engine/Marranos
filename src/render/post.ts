import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const DOWN = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst; varying vec2 vUv;
vec3 s(vec2 o) { return min(texture2D(tSrc, vUv + o * uTexel).rgb, vec3(24.0)); }
float w(vec3 c) { return 1.0 / (1.0 + max(c.r, max(c.g, c.b)) * uFirst); }
void main() {
  // Media ponderada para que un píxel muy brillante no parpadee.
  vec3 a = s(vec2(-1.0, -1.0)), b = s(vec2(1.0, -1.0)), c = s(vec2(-1.0, 1.0)), d = s(vec2(1.0, 1.0)), e = s(vec2(0.0));
  float wa = w(a), wb = w(b), wc = w(c), wd = w(d), we = w(e) * 2.0;
  gl_FragColor = vec4((a * wa + b * wb + c * wc + d * wd + e * we) / (wa + wb + wc + wd + we), 1.0);
}`;
const UP = /* glsl */`
uniform sampler2D tSrc, tLow; uniform vec2 uTexel; uniform float uMix; varying vec2 vUv;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(tLow, vUv + vec2(-1.0, -1.0) * uTexel).rgb; c += texture2D(tLow, vUv + vec2(1.0, -1.0) * uTexel).rgb;
  c += texture2D(tLow, vUv + vec2(-1.0, 1.0) * uTexel).rgb; c += texture2D(tLow, vUv + vec2(1.0, 1.0) * uTexel).rgb;
  c += 2.0 * (texture2D(tLow, vUv + vec2(1.0, 0.0) * uTexel).rgb + texture2D(tLow, vUv - vec2(1.0, 0.0) * uTexel).rgb
    + texture2D(tLow, vUv + vec2(0.0, 1.0) * uTexel).rgb + texture2D(tLow, vUv - vec2(0.0, 1.0) * uTexel).rgb);
  c += 4.0 * texture2D(tLow, vUv).rgb;
  gl_FragColor = vec4(mix(texture2D(tSrc, vUv).rgb, c / 16.0, uMix), 1.0);
}`;
const FINAL = /* glsl */`
uniform sampler2D tHdr, tBloom, tSoft; uniform vec2 uTexel;
uniform float uBloom, uExposure, uSat, uContrast, uVignette, uTilt, uFocus, uFade, uHurt, uGrain, uTime, uAspect, uFxaa, uScope;
uniform vec3 uShade, uTint, uFadeCol;
varying vec2 vUv;
// Curva neutra: comprime solo las luces y no cambia los tonos.
vec3 tone(vec3 c) {
  float x = min(c.r, min(c.g, c.b));
  c -= x < 0.08 ? x - 6.25 * x * x : 0.04;
  float peak = max(c.r, max(c.g, c.b));
  if (peak < 0.7) return c;
  float np = 1.0 - 0.09 / (peak - 0.4);
  c *= np / peak;
  return mix(c, vec3(np), 1.0 - 1.0 / (0.22 * (peak - np) + 1.0));
}
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 scene(vec2 uv) {
  vec3 c = texture2D(tHdr, uv).rgb;
  if (uFxaa > 0.5) {
    vec3 n = texture2D(tHdr, uv + vec2(0.0, uTexel.y)).rgb, s = texture2D(tHdr, uv - vec2(0.0, uTexel.y)).rgb;
    vec3 e = texture2D(tHdr, uv + vec2(uTexel.x, 0.0)).rgb, w = texture2D(tHdr, uv - vec2(uTexel.x, 0.0)).rgb;
    float ln = luma(n), ls = luma(s), le = luma(e), lw = luma(w), lc = luma(c);
    float hi = max(lc, max(max(ln, ls), max(le, lw))), lo = min(lc, min(min(ln, ls), min(le, lw)));
    if (hi - lo > max(0.05, hi * 0.14)) {
      vec2 dir = vec2(-((ln + le) - (ls + lw)), (ln + lw) - (ls + le));
      dir = normalize(dir + 1e-5) * uTexel;
      c = (c + texture2D(tHdr, uv + dir * 0.6).rgb + texture2D(tHdr, uv - dir * 0.6).rgb) / 3.0;
    }
  }
  return c;
}
void main() {
  vec3 c = scene(vUv);
  if (uTilt > 0.0) {
    // Desenfoque de maqueta: nítido en una franja y suave arriba y abajo.
    float t = smoothstep(0.1, 0.52, abs(vUv.y - uFocus)) * uTilt;
    c = mix(c, texture2D(tSoft, vUv).rgb, t);
  }
  c = mix(c, texture2D(tBloom, vUv).rgb, uBloom);
  c *= uExposure;
  c = tone(c);
  float l = luma(c);
  c = mix(vec3(l), c, uSat);
  c = mix(c, c * uTint, 0.7);
  c += uShade * (1.0 - smoothstep(0.0, 0.42, l)) * 0.085;
  c = (c - 0.5) * uContrast + 0.5;
  vec2 q = (vUv - 0.5) * vec2(mix(1.0, uAspect, 0.35), 1.0);
  float vg = smoothstep(0.35, 1.05, length(q) * 1.25);
  c *= 1.0 - vg * uVignette;
  c = mix(c, vec3(0.72, 0.1, 0.06), vg * uHurt);
  if (uScope > 0.0) {
    vec2 s = (vUv - 0.5) * vec2(uAspect, 1.0);
    float r = length(s);
    c *= mix(1.0, smoothstep(0.47, 0.455, r), uScope);
    float line = min(abs(s.x), abs(s.y));
    float cross = (1.0 - smoothstep(0.0006, 0.0018, line)) * step(0.012, r) * step(r, 0.455);
    c = mix(c, vec3(0.04), cross * uScope * 0.85);
  }
  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  float g = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  c += g * uGrain;
  c = mix(c, uFadeCol, uFade);
  gl_FragColor = vec4(c, 1.0);
}`;

/** Cadena propia: imagen HDR, resplandor por reducción, revelado y viñeta en una pasada. */
export class Post {
  readonly hdr: THREE.WebGLRenderTarget;
  private readonly down: THREE.WebGLRenderTarget[] = [];
  private readonly up: THREE.WebGLRenderTarget[] = [];
  private readonly quad: THREE.Mesh;
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly mDown: THREE.ShaderMaterial;
  private readonly mUp: THREE.ShaderMaterial;
  readonly final: THREE.ShaderMaterial;
  bloom = 0.075;

  constructor(private readonly renderer: THREE.WebGLRenderer, msaa: number, private readonly levels = 5) {
    const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false } as const;
    this.hdr = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: true, samples: msaa });
    for (let i = 0; i < levels; i++) this.down.push(new THREE.WebGLRenderTarget(4, 4, o));
    for (let i = 0; i < levels - 1; i++) this.up.push(new THREE.WebGLRenderTarget(4, 4, o));
    const mk = (frag: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
    this.mDown = mk(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 1 } });
    this.mUp = mk(UP, { tSrc: { value: null }, tLow: { value: null }, uTexel: { value: new THREE.Vector2() }, uMix: { value: 0.6 } });
    this.final = mk(FINAL, {
      tHdr: { value: null }, tBloom: { value: null }, tSoft: { value: null }, uTexel: { value: new THREE.Vector2() }, uBloom: { value: 0.1 }, uExposure: { value: 1 },
      uSat: { value: 1 }, uContrast: { value: 1 }, uVignette: { value: 0.3 }, uTilt: { value: 0 }, uFocus: { value: 0.5 }, uFade: { value: 0 }, uHurt: { value: 0 },
      uGrain: { value: 0.018 }, uTime: { value: 0 }, uAspect: { value: 1.7 }, uFxaa: { value: msaa ? 0 : 1 }, uScope: { value: 0 },
      uShade: { value: new THREE.Color() }, uTint: { value: new THREE.Color(1, 1, 1) }, uFadeCol: { value: new THREE.Color(0, 0, 0) },
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.quad = new THREE.Mesh(g, this.final);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  setSize(w: number, h: number): void {
    this.hdr.setSize(w, h);
    let a = w, b = h;
    for (let i = 0; i < this.levels; i++) {
      a = Math.max(2, a >> 1); b = Math.max(2, b >> 1);
      this.down[i]!.setSize(a, b);
      this.up[i]?.setSize(a, b);
    }
    this.final.uniforms.uAspect!.value = w / h;
    (this.final.uniforms.uTexel!.value as THREE.Vector2).set(1 / w, 1 / h);
  }

  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void {
    this.quad.material = m;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.scene, this.cam);
  }

  render(scene: THREE.Scene, camera: THREE.Camera, time: number): void {
    const r = this.renderer;
    r.setRenderTarget(this.hdr);
    r.render(scene, camera);
    let src: THREE.WebGLRenderTarget = this.hdr;
    for (let i = 0; i < this.levels; i++) {
      const u = this.mDown.uniforms;
      u.tSrc!.value = src.texture;
      (u.uTexel!.value as THREE.Vector2).set(1 / src.width, 1 / src.height);
      u.uFirst!.value = i === 0 ? 1 : 0;
      this.pass(this.mDown, this.down[i]!);
      src = this.down[i]!;
    }
    let low: THREE.WebGLRenderTarget = this.down[this.levels - 1]!;
    for (let i = this.levels - 2; i >= 0; i--) {
      const u = this.mUp.uniforms;
      u.tSrc!.value = this.down[i]!.texture;
      u.tLow!.value = low.texture;
      (u.uTexel!.value as THREE.Vector2).set(1 / low.width, 1 / low.height);
      u.uMix!.value = 0.62;
      this.pass(this.mUp, this.up[i]!);
      low = this.up[i]!;
    }
    const f = this.final.uniforms;
    f.tHdr!.value = this.hdr.texture; f.tBloom!.value = low.texture; f.tSoft!.value = this.up[0]!.texture;
    f.uBloom!.value = this.bloom; f.uTime!.value = time;
    this.pass(this.final, null);
  }

  dispose(): void {
    this.hdr.dispose();
    for (const t of [...this.down, ...this.up]) t.dispose();
  }
}
