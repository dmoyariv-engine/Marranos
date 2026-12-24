import * as THREE from 'three';
import { Rng } from '../core/rng';
import type { ClassId } from '../data/classes';
import type { NationId } from '../data/nations';
import type { PropId } from '../data/props';
import type { WeaponId } from '../data/weapons';
import { propMaterial } from './kit';
import { objMesh } from './objects';
import type { ActName, PigActor } from './pig/actor';
import { propModel } from './propModels';
import { posed, type Studio } from './studio';
import { VehicleView } from './vehicleView';
import type { Vehicle, VehicleKind } from '../sim/types';

export interface ScenePig { n: NationId; cls: ClassId; x: number; z: number; yaw?: number; seed?: number; act?: ActName; at?: number; w?: WeaponId; aim?: number; sleep?: boolean; captive?: boolean; hurt?: boolean; y?: number; s?: number }
export interface SceneProp { id: PropId; x: number; z: number; yaw?: number; s?: number; y?: number; v?: number }
export interface SceneObj { id: string; x: number; y: number; z: number; yaw?: number; tilt?: number; s?: number }
export interface SceneCar { k: VehicleKind; x: number; z: number; yaw?: number; turret?: number; gun?: number; s?: number }
export interface Tableau {
  back: Backdrop;
  pigs: ScenePig[]; props?: SceneProp[]; objs?: SceneObj[]; cars?: SceneCar[];
  /** Cámara: distancia, altura y punto de mira. */
  cam?: { d?: number; y?: number; ty?: number; yaw?: number; fov?: number };
  /** Nubes de humo o explosiones pintadas al fondo: x de −1 a 1, tamaño. */
  smoke?: [number, number][];
  seed?: number;
}
export type Backdrop = 'dehesa' | 'costa' | 'montana' | 'desierto' | 'nieve' | 'volcan' | 'pantano' | 'cuartel' | 'despacho' | 'noche';

const BACK: Record<Backdrop, { sky: [string, string]; far: string; land: [string, string]; ridge: number; sharp?: boolean }> = {
  dehesa: { sky: ['#6fa8d6', '#e6efe6'], far: '#8fae7a', land: ['#8aa35a', '#55703a'], ridge: 0.07 },
  costa: { sky: ['#5fa6dc', '#e4f3f5'], far: '#5a9fb8', land: ['#e3cf9c', '#c0a56c'], ridge: 0.015 },
  montana: { sky: ['#8fa6b8', '#e6eae6'], far: '#7c8a86', land: ['#8a8f62', '#5c5b40'], ridge: 0.26, sharp: true },
  desierto: { sky: ['#e2b063', '#f8e6bf'], far: '#d8a862', land: ['#e2b876', '#b98947'], ridge: 0.08 },
  nieve: { sky: ['#8fb0cc', '#eef3f6'], far: '#c6d6e2', land: ['#f2f6f8', '#c3d3de'], ridge: 0.18, sharp: true },
  volcan: { sky: ['#4a2430', '#d8683a'], far: '#3a2228', land: ['#5a4440', '#2e2222'], ridge: 0.34, sharp: true },
  pantano: { sky: ['#8b9a86', '#dfe0c6'], far: '#6d7d5c', land: ['#74794a', '#454d30'], ridge: 0.05 },
  cuartel: { sky: ['#a98f74', '#dcc7a4'], far: '#8d7257', land: ['#9a7a58', '#6b4f38'], ridge: 0 },
  despacho: { sky: ['#6a4a3a', '#8d6850'], far: '#5a3c30', land: ['#5a3a2c', '#3c261e'], ridge: 0 },
  noche: { sky: ['#16213f', '#4a6390'], far: '#22304c', land: ['#3a4a48', '#1e2a2c'], ridge: 0.1 },
};

/** Compone una escena posada: fondo pintado, sombras y figuras del juego. */
export function tableau(st: Studio, t: Tableau, w: number, h: number): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d')!, B = BACK[t.back], rng = new Rng((t.seed ?? 1) * 97 + 5), group = new THREE.Group(), pigs: PigActor[] = [];
  for (const p of t.pigs) {
    const a = posed(p.n, p.cls, p.seed ?? 3, { ...(p.act ? { act: p.act, at: p.at ?? 0.6 } : {}), ...(p.w ? { weapon: p.w } : {}), aim: p.aim ?? 0, sleep: !!p.sleep, captive: !!p.captive, hurt: !!p.hurt });
    const o = new THREE.Group(); o.add(a.group); o.position.set(p.x, p.y ?? 0, p.z); o.rotation.y = p.yaw ?? 0; o.scale.setScalar(p.s ?? 1); group.add(o); pigs.push(a);
  }
  for (const p of t.props ?? []) { const m = new THREE.Mesh(propModel(p.id, p.v ?? 0).geo, propMaterial()); m.position.set(p.x, p.y ?? 0, p.z); m.rotation.y = p.yaw ?? 0; m.scale.setScalar(p.s ?? 1); group.add(m); }
  for (const p of t.objs ?? []) { const m = objMesh(p.id); m.castShadow = m.receiveShadow = false; m.position.set(p.x, p.y, p.z); m.rotation.set(p.tilt ?? 0, p.yaw ?? 0, 0, 'YXZ'); m.scale.setScalar(p.s ?? 1); group.add(m); }
  for (const p of t.cars ?? []) { const v = new VehicleView({ id: 0, kind: p.k, pos: { x: 0, y: 0, z: 0 }, yaw: 0, turret: p.turret ?? 0, gun: p.gun ?? 0.1, vel: 0, dead: false, wet: false } as Vehicle, () => 0), g = new THREE.Group(); v.update(0.016, { x: 0, y: 0, z: 0 }); g.add(v.group); g.position.set(p.x, 0, p.z); g.rotation.y = p.yaw ?? 0; g.scale.setScalar(p.s ?? 1); g.traverse((m) => { m.castShadow = m.receiveShadow = false; }); group.add(g); }
  const c = t.cam ?? {}, yaw = c.yaw ?? 0, d = c.d ?? 6, ty = c.ty ?? 0.85, spots: { x: number; y: number; r: number }[] = [];
  let hy = h * 0.5;
  const fig = st.shoot(group, w, (cam) => {
    cam.fov = c.fov ?? 26; cam.position.set(-Math.sin(yaw) * d, c.y ?? 1.35, -Math.cos(yaw) * d); cam.lookAt(0, ty, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const at = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).project(cam);
    hy = (0.5 - at(Math.sin(yaw) * 400, 0, Math.cos(yaw) * 400).y / 2) * h;
    const ground = (x: number, z: number, r: number): void => { const a = at(x, 0, z), b = at(x + Math.cos(yaw) * r, 0, z - Math.sin(yaw) * r); spots.push({ x: (a.x + 1) * 0.5 * w, y: (1 - a.y) * 0.5 * h, r: Math.abs(b.x - a.x) * 0.5 * w }); };
    for (const p of t.pigs) if (!p.y) ground(p.x, p.z, 0.5 * (p.s ?? 1));
    for (const p of t.cars ?? []) ground(p.x, p.z, 1.5 * (p.s ?? 1));
    for (const p of t.props ?? []) { const s = new THREE.Box3().setFromBufferAttribute(propModel(p.id, p.v ?? 0).geo.getAttribute('position') as THREE.BufferAttribute).getSize(new THREE.Vector3()); if (!p.y) ground(p.x, p.z, Math.max(s.x, s.z) * 0.55 * (p.s ?? 1)); }
  }, h);
  for (const a of pigs) a.dispose();

  // Cielo, sol, nubes y relieve.
  const sk = g.createLinearGradient(0, 0, 0, hy); sk.addColorStop(0, B.sky[0]); sk.addColorStop(1, B.sky[1]); g.fillStyle = sk; g.fillRect(0, 0, w, hy + 2);
  const inside = t.back === 'despacho' || t.back === 'cuartel';
  if (inside) {
    g.fillStyle = 'rgb(0 0 0 / .13)'; for (let x = 0; x < w; x += w / 14) g.fillRect(x, 0, 2, hy);
    g.fillStyle = B.far; g.fillRect(0, hy - h * 0.05, w, h * 0.05);
  } else {
    if (t.back === 'noche') { g.fillStyle = '#e8efff'; for (let i = 0; i < 70; i++) g.fillRect(rng.range(0, w), rng.range(0, hy * 0.8), rng.range(0.8, 2.2), rng.range(0.8, 2.2)); g.beginPath(); g.arc(w * 0.78, hy * 0.28, h * 0.055, 0, 7); g.fill(); }
    else for (let i = 0; i < 5; i++) { const x = rng.range(0, w), y = rng.range(hy * 0.12, hy * 0.6), s = rng.range(0.05, 0.12) * h; g.fillStyle = 'rgb(255 255 255 / .34)'; for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + (k - 2.5) * s * 0.9, y + rng.range(-0.25, 0.25) * s, s * rng.range(0.8, 1.3), s * 0.45, 0, 0, 7); g.fill(); } }
    for (let l = 0; l < 2; l++) {
      const a = B.ridge * h * (l ? 0.55 : 1), f = rng.range(2, 3.4), o = rng.range(0, 9); g.fillStyle = B.far; g.globalAlpha = l ? 1 : 0.55; g.beginPath(); g.moveTo(0, hy + 2);
      for (let x = 0; x <= w; x += 4) { const u = (x / w) * f * 3.1 + o, n = B.sharp ? 1 - Math.abs(((u * 0.55 + 50) % 1) * 2 - 1) * (0.7 + 0.3 * Math.sin(u * 1.3)) : 0.5 + 0.5 * Math.sin(u) * Math.cos(u * 0.43 + 1); g.lineTo(x, hy + 1 - a * (0.25 + n * 0.75)); }
      g.lineTo(w, hy + 2); g.fill(); g.globalAlpha = 1;
    }
  }
  // Columnas de humo: muchas bolas blandas que se ensanchan y se inclinan con el viento.
  for (const [x, s] of t.smoke ?? []) for (let i = 0; i < 64; i++) {
    const k = i / 64, r = s * h * (0.03 + k * 0.1) * rng.range(0.7, 1.25), px = (x * 0.5 + 0.5) * w + (k * k * 0.26 + rng.range(-0.05, 0.05) * (0.4 + k * 1.6)) * s * h, py = hy - k * s * h * 0.62, q = g.createRadialGradient(px - r * 0.25, py - r * 0.35, 0, px, py, r), c = k < 0.12 ? '255 190 110' : `${150 - k * 40} ${136 - k * 36} ${124 - k * 30}`;
    q.addColorStop(0, `rgb(${c} / ${0.62 - k * 0.3})`); q.addColorStop(0.55, `rgb(${c} / ${0.4 - k * 0.2})`); q.addColorStop(1, `rgb(${c} / 0)`); g.fillStyle = q; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill();
  }
  const gr = g.createLinearGradient(0, hy, 0, h); gr.addColorStop(0, B.land[0]); gr.addColorStop(1, B.land[1]); g.fillStyle = gr; g.fillRect(0, hy, w, h - hy);
  if (!inside) for (let i = 0; i < 260; i++) { const k = rng.next(), y = hy + k * k * (h - hy), s = 1 + ((y - hy) / (h - hy)) * 7; g.fillStyle = rng.chance(0.5) ? 'rgb(255 255 255 / .1)' : 'rgb(0 0 0 / .1)'; g.fillRect(rng.range(0, w), y, s * 1.6, s * 0.5); }
  else { g.fillStyle = 'rgb(0 0 0 / .16)'; for (let i = -9; i <= 9; i++) { g.beginPath(); g.moveTo(w / 2 + i * w * 0.05, hy); g.lineTo(w / 2 + i * w * 0.19, h); g.lineTo(w / 2 + i * w * 0.19 + 3, h); g.lineTo(w / 2 + i * w * 0.05 + 1, hy); g.fill(); } }
  for (const s of spots) { const q = g.createRadialGradient(0, 0, 0, 0, 0, s.r); q.addColorStop(0, 'rgb(20 12 10 / .5)'); q.addColorStop(0.6, 'rgb(20 12 10 / .3)'); q.addColorStop(1, 'rgb(20 12 10 / 0)'); g.save(); g.translate(s.x, s.y); g.scale(1, 0.3); g.fillStyle = q; g.beginPath(); g.arc(0, 0, s.r, 0, 7); g.fill(); g.restore(); }
  g.drawImage(fig, 0, 0);
  return cv;
}

/** Pasa la foto a tinta de periódico (trama de puntos) o a celuloide viejo. */
export function ink(cv: HTMLCanvasElement, mode: 'prensa' | 'cine', seed = 1): HTMLCanvasElement {
  const { width: w, height: h } = cv, g = cv.getContext('2d')!, img = g.getImageData(0, 0, w, h), D = img.data, rng = new Rng(seed * 13 + 3), cell = Math.max(3.2, w / 210), c = Math.SQRT1_2 * ((Math.PI * 2) / cell);
  const lo = mode === 'prensa' ? [38, 30, 30] : [34, 22, 14], hi = mode === 'prensa' ? [250, 240, 222] : [246, 226, 188];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; let l = (D[i]! * 0.34 + D[i + 1]! * 0.52 + D[i + 2]! * 0.14) / 255;
    l = l * l * (3 - 2 * l) * 0.55 + l * 0.52;
    if (mode === 'prensa') { const s = Math.sin((x + y) * c) * Math.sin((x - y) * c); l += s * 0.2 * (1 - Math.abs(l - 0.5) * 0.9); }
    else { const u = x / w - 0.5, v = y / h - 0.5; l = l * (1.06 - (u * u + v * v) * 1.25) + (rng.next() - 0.5) * 0.1; }
    l = Math.max(0, Math.min(1, l));
    for (let k = 0; k < 3; k++) D[i + k] = lo[k]! + (hi[k]! - lo[k]!) * l;
  }
  g.putImageData(img, 0, 0);
  return cv;
}
