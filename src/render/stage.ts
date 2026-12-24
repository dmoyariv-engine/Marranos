import * as THREE from 'three';
import { DETAIL, G_UNI, initShared, QUALITY, type Quality, type QualityId } from './gfx';
import { Post } from './post';
import { Sky } from './sky';

/** Lienzo, cámara, cielo y revelado. Es lo único que sobrevive entre batallas. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(58, 1.7, 0.12, 900);
  sky: Sky;
  post: Post;
  q: Quality;
  time = 0;
  private scale = 1;
  private slow = 0;
  private fast = 0;
  private w = 0; private h = 0;
  /** Ajusta la resolución sola para mantener la fluidez. */
  adaptive = true;

  constructor(readonly canvas: HTMLCanvasElement, quality: QualityId) {
    this.q = QUALITY[quality]; DETAIL.k = this.q.detail;
    initShared();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.info.autoReset = false;
    this.sky = new Sky(this.q.shadow, this.q.far);
    this.sky.addTo(this.scene);
    this.post = new Post(this.renderer, this.q.msaa);
    this.resize();
  }

  /** Cambia la calidad entre batalla y batalla. */
  setQuality(id: QualityId): void {
    if (this.q.id === id) return;
    this.q = QUALITY[id]; DETAIL.k = this.q.detail;
    this.sky.dispose(this.scene); this.post.dispose();
    this.sky = new Sky(this.q.shadow, this.q.far); this.sky.addTo(this.scene);
    this.post = new Post(this.renderer, this.q.msaa);
    this.scale = 1; this.resize();
  }

  setSky(name: string, overVoid: boolean): void {
    this.sky.set(name, overVoid);
    this.scene.environment = this.sky.bake(this.renderer);
    this.scene.environmentIntensity = 0.55;
    const u = this.post.final.uniforms, d = this.sky.def;
    u.uExposure!.value = d.exposure; u.uSat!.value = d.sat; u.uContrast!.value = d.contrast;
    (u.uShade!.value as THREE.Color).set(d.shade); (u.uTint!.value as THREE.Color).set(d.tint);
  }

  resize(): void {
    const w = Math.max(2, this.canvas.clientWidth || window.innerWidth), h = Math.max(2, this.canvas.clientHeight || window.innerHeight);
    this.w = w; this.h = h;
    const dpr = Math.min(window.devicePixelRatio || 1, this.q.dpr) * this.scale;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.post.setSize(Math.max(2, Math.floor(w * dpr)), Math.max(2, Math.floor(h * dpr)));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  get size(): { w: number; h: number } { return { w: this.w, h: this.h }; }

  /** Baja o sube la resolución si el equipo sufre o va sobrado. */
  private tune(dt: number): void {
    if (!this.adaptive || dt <= 0 || dt > 0.25) return;
    if (dt > 1 / 43) { this.slow += dt; this.fast = 0; } else { this.slow = Math.max(0, this.slow - dt * 0.6); this.fast += dt < 1 / 57 ? dt : 0; }
    if (this.slow > 1.4 && this.scale > 0.56) { this.scale = Math.max(0.55, this.scale - 0.12); this.slow = 0; this.resize(); } else if (this.fast > 14 && this.scale < 1) {
      this.scale = Math.min(1, this.scale + 0.08); this.fast = 0; this.resize();
    }
  }

  render(dt: number): void {
    this.time += dt;
    G_UNI.uTime.value = this.time;
    this.tune(dt);
    this.sky.update(dt);
    this.renderer.info.reset();
    this.post.render(this.scene, this.camera, this.time);
  }
}
