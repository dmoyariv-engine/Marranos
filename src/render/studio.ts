import * as THREE from 'three';
import type { ClassId } from '../data/classes';
import type { NationId } from '../data/nations';
import { WEAPON_IDS, type WeaponId } from '../data/weapons';
import { propMaterial } from './kit';
import { objMesh } from './objects';
import { itemMesh, weaponItem } from './items';
import { PigActor, type ActName, type ActorState } from './pig/actor';
import { propModel } from './propModels';

/** Armas sin modelo propio: se retratan con el objeto que sueltan. */
const STAND_IN: Partial<Record<WeaponId, string>> = {
  mina: 'mina', mina_saltarina: 'saltarina', tnt: 'tnt', fabada: 'fabada', reventon: 'jamon', bombardeo: 'bomba', barbacoa: 'ascua', jamonazo: 'jamonazo', estampida: 'jabali',
  hucha: 'hucha', paloma: 'paloma', lluvia: 'chorizo', superlluvia: 'chorizo', camuflaje: 'rama', carterista: 'medalla',
  cura: 'caja_comida', mochila: 'mochila', traslado: 'avion', obus_largo: 'obus', obus_minas: 'mina', obus_mostaza: 'gas_mostaza', obus_fuego: 'ascua', obus_media: 'obus_gordo', obus_choque: 'obus', canon_tanque: 'obus', nido_ametralladora: 'clavo',
};

export interface Pose { act?: ActName; at?: number; weapon?: WeaponId; big?: boolean; aim?: number; sleep?: boolean; captive?: boolean; hurt?: boolean; x?: number; y?: number; z?: number; yaw?: number }

/** Marrano congelado en una postura, listo para la foto. */
export function posed(nation: NationId, cls: ClassId, seed: number, o: Pose = {}): PigActor {
  const a = new PigActor(nation, cls, seed), H = 1 / 30, T = 1.6, at = o.at ?? 0.5;
  const st: ActorState = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: o.aim ?? 0, state: 'pie', stateT: 1, onGround: true, speed: 0, weapon: o.weapon ?? 'pasar', poison: 0, sleep: o.sleep ? 2 : 0, panic: 0, burn: 0, hidden: false, jet: 0, dying: false, dead: false, captive: o.captive ?? false, carry: false, hp: o.hurt ? 12 : 50, maxHp: 50, bigHead: o.big ?? false };
  let acted = false;
  for (let t = 0; t < T; t += H) { if (o.act && !acted && t >= T - at) { a.play(o.act); acted = true; } a.update(st, { dt: H, time: t + 0.2 + seed * 0.7, active: !!o.weapon, charge: 0, charging: false }); }
  a.group.traverse((m) => { m.castShadow = false; });
  return a;
}

/** Fotografía los modelos del juego para iconos y retratos. */
export class Studio {
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.PerspectiveCamera(26, 1, 0.05, 60);
  private readonly cache = new Map<string, string>();
  private readonly rt = new Map<string, THREE.WebGLRenderTarget>();

  constructor(private readonly r: THREE.WebGLRenderer) {
    const key = new THREE.DirectionalLight('#fff0d8', 2.3), fill = new THREE.DirectionalLight('#bcd4ff', 0.55), rim = new THREE.DirectionalLight('#ffd9b0', 1.1);
    key.position.set(-2.2, 3.4, -3.4); fill.position.set(3.5, 0.6, -2.4); rim.position.set(1.4, 2.6, 3.6);
    this.scene.add(key, fill, rim, new THREE.HemisphereLight('#fff6ea', '#a98a78', 1.05));
  }

  private target(w: number, h: number): THREE.WebGLRenderTarget {
    const k = `${w}x${h}`; let t = this.rt.get(k);
    if (!t) { t = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace }); this.rt.set(k, t); }
    return t;
  }

  /** Dibuja un objeto encuadrado y lo devuelve en un lienzo con fondo transparente. */
  shoot(o: THREE.Object3D, px: number, frame: (cam: THREE.PerspectiveCamera, box: THREE.Box3) => void, py = px): HTMLCanvasElement {
    const { r, scene, cam } = this, t = this.target(px, py);
    scene.add(o); o.updateMatrixWorld(true); cam.aspect = px / py; cam.up.set(0, 1, 0);
    frame(cam, new THREE.Box3().setFromObject(o)); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const old = r.getRenderTarget(), col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(), sh = r.shadowMap.autoUpdate, auto = r.autoClear;
    r.shadowMap.autoUpdate = false; r.autoClear = true;
    r.setRenderTarget(t); r.setClearColor(0, 0); r.clear(); r.render(scene, cam);
    const buf = new Uint8Array(px * py * 4);
    r.readRenderTargetPixels(t, 0, 0, px, py, buf);
    r.setRenderTarget(old); r.setClearColor(col, al); r.shadowMap.autoUpdate = sh; r.autoClear = auto;
    scene.remove(o);
    const cv = document.createElement('canvas'); cv.width = px; cv.height = py;
    const g = cv.getContext('2d')!, img = g.createImageData(px, py), D = img.data;
    for (let y = 0; y < py; y++) for (let x = 0; x < px; x++) {
      const s = ((py - 1 - y) * px + x) * 4, d = (y * px + x) * 4, a = buf[s + 3]!, k = a > 0 ? 255 / a : 0;
      D[d] = Math.min(255, buf[s]! * k); D[d + 1] = Math.min(255, buf[s + 1]! * k); D[d + 2] = Math.min(255, buf[s + 2]! * k); D[d + 3] = a;
    }
    g.putImageData(img, 0, 0);
    return cv;
  }

  /** Reborde de pegatina alrededor de la figura. */
  private sticker(src: HTMLCanvasElement, w: number, color: string): HTMLCanvasElement {
    const n = src.width, sil = document.createElement('canvas'), out = document.createElement('canvas');
    sil.width = sil.height = out.width = out.height = n;
    const s = sil.getContext('2d')!, o = out.getContext('2d')!;
    s.drawImage(src, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = color; s.fillRect(0, 0, n, n);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; o.drawImage(sil, Math.cos(a) * w, Math.sin(a) * w); }
    o.drawImage(src, 0, 0);
    return out;
  }

  /** Los que no son un objeto se dibujan a mano. */
  private drawn(id: WeaponId): HTMLCanvasElement | null {
    const cv = document.createElement('canvas'); cv.width = cv.height = 144;
    const g = cv.getContext('2d')!; g.lineJoin = 'round';
    if (id === 'cuesco') {
      const c = [[46, 86, 27], [98, 90, 25], [72, 64, 32], [70, 96, 26]] as const;
      for (const [x, y, r] of c) { const q = g.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r); q.addColorStop(0, '#dbe27a'); q.addColorStop(1, '#8a9a35'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      g.strokeStyle = '#5a6a20'; g.lineWidth = 5; g.lineCap = 'round'; for (const x of [50, 72, 94]) { g.beginPath(); g.moveTo(x, 40); g.bezierCurveTo(x - 12, 30, x + 12, 22, x, 10); g.stroke(); }
      return cv;
    }
    if (id === 'pasar') {
      g.strokeStyle = '#6d4a30'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(44, 126); g.lineTo(44, 20); g.stroke();
      g.fillStyle = '#fdf8ec'; g.beginPath(); g.moveTo(48, 24); g.bezierCurveTo(74, 12, 92, 40, 122, 26); g.lineTo(118, 78); g.bezierCurveTo(92, 92, 74, 62, 48, 76); g.fill();
      g.strokeStyle = '#d9cdb6'; g.lineWidth = 4; g.beginPath(); g.moveTo(66, 26); g.lineTo(66, 70); g.moveTo(90, 32); g.lineTo(88, 78); g.stroke();
      return cv;
    }
    return null;
  }

  /** Icono de un arma, visto de lado y en diagonal. */
  weapon(id: WeaponId): string {
    const k = `a:${id}`, hit = this.cache.get(k);
    if (hit) return hit;
    const art = this.drawn(id);
    if (art) { const u = this.sticker(art, 3.2, '#fff4e4').toDataURL('image/png'); this.cache.set(k, u); return u; }
    const stand = STAND_IN[id], it = stand ? null : weaponItem(id);
    const o = new THREE.Group(), m = id === 'sacos' ? new THREE.Mesh(propModel('sacos', 0).geo, propMaterial()) : it ? itemMesh(it) : objMesh(stand ?? 'casco');
    m.castShadow = m.receiveShadow = false;
    o.add(m);
    if (id === 'superlluvia') for (const [x, r] of [[-0.24, 0.5], [0.24, -0.4]] as const) { const c = objMesh('chorizo'); c.position.set(x, x * 0.4, 0.1); c.rotation.x = r; c.castShadow = c.receiveShadow = false; o.add(c); }
    if (it) {
      const s = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
      if (s.z > s.y * 1.35) o.rotation.set(0.12, Math.PI / 2 + 0.28, 0.62, 'ZXY'); else o.rotation.set(0.1, 0.5, -0.32);
    } else o.rotation.set(0.32, 0.55, 0, 'XYZ');
    const px = 144, cv = this.shoot(o, px, (cam, box) => {
      const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), d = (Math.max(s.x, s.y) * 0.5 * 1.04) / Math.tan((13 * Math.PI) / 180) + s.z * 0.5;
      cam.fov = 26; cam.aspect = 1; cam.position.set(c.x, c.y, c.z - d); cam.up.set(0, 1, 0); cam.lookAt(c);
    });
    const url = this.sticker(cv, 3.2, '#fff4e4').toDataURL('image/png');
    this.cache.set(k, url);
    return url;
  }

  /** Icono de un objeto suelto. */
  object(id: string, px = 160): string {
    const k = `o:${id}:${px}`, hit = this.cache.get(k);
    if (hit) return hit;
    const o = new THREE.Group(), m = objMesh(id); m.castShadow = m.receiveShadow = false; o.add(m); o.rotation.set(0.32, 0.5, 0);
    const cv = this.shoot(o, px, (cam, box) => { const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), d = (Math.max(s.x, s.y) * 0.5 * 1.14) / Math.tan((13 * Math.PI) / 180) + s.z * 0.5; cam.fov = 26; cam.position.set(c.x, c.y, c.z - d); cam.lookAt(c); });
    const url = this.sticker(cv, 3.2, '#fff4e4').toDataURL('image/png');
    this.cache.set(k, url);
    return url;
  }

  /** Retrato de un marrano: busto o de cuerpo entero. */
  pig(nation: NationId, cls: ClassId, seed = 3, o: { full?: boolean; act?: ActName; at?: number; weapon?: WeaponId; yaw?: number; px?: number; big?: boolean } = {}): string {
    const px = o.px ?? 160, k = `p:${nation}:${cls}:${seed % 7}:${o.full ? 1 : 0}:${o.act ?? ''}:${o.weapon ?? ''}:${o.yaw ?? ''}:${px}:${o.big ? 1 : 0}`, hit = this.cache.get(k);
    if (hit) return hit;
    const a = posed(nation, cls, seed, o);
    const url = this.shoot(a.group, px, (cam) => {
      const yaw = o.yaw ?? 0.42, d = o.full ? 4.3 : 2.35, y = o.full ? 0.82 : 1.13;
      cam.fov = 26; cam.position.set(Math.sin(yaw) * -d, y + (o.full ? 0.42 : 0.16), -Math.cos(yaw) * d); cam.lookAt(0, y, 0);
    }).toDataURL('image/png');
    a.dispose();
    this.cache.set(k, url);
    return url;
  }

  /** Fabrica poco a poco los iconos de todas las armas. */
  *warm(ids: readonly WeaponId[] = WEAPON_IDS): Generator<void, void> { for (const id of ids) { this.weapon(id); yield; } }
  dispose(): void { for (const t of this.rt.values()) t.dispose(); }
}
