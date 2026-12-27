import * as THREE from 'three';
import { BIOMES, type BiomeId } from '../data/biomes';
import { Surf, type Terrain } from '../sim/terrain';
import type { WaterKind } from '../sim/types';

export interface PaintBox { x: number; z: number; yaw: number; scale: number; hp: number }

const FALL: Record<number, string> = { [Surf.Hierba]: '#8aa04a', [Surf.Seca]: '#c4ac5c', [Surf.Tierra]: '#94694a', [Surf.Arena]: '#e6cc98', [Surf.Roca]: '#a39c92', [Surf.Nieve]: '#eef3f8', [Surf.Hielo]: '#b4dcec', [Surf.Barro]: '#5f4c36', [Surf.Camino]: '#c8aa80', [Surf.Ceniza]: '#57504f' };
type RGB = [number, number, number];

/** Fotografía el terreno desde arriba, con relieve, agua y edificios. */
export function paintMap(cv: HTMLCanvasElement, t: Terrain, biome: string, water: WaterKind, boxes: Iterable<PaintBox>): void {
  const N = cv.width, bio = BIOMES[biome as BiomeId], g = cv.getContext('2d')!, img = g.createImageData(N, N), D = img.data, c = new THREE.Color();
  const pal = new Map<number, RGB>(), lava = water === 'lava';
  const rgb = (hex: string): RGB => { c.set(hex).convertLinearToSRGB(); return [c.r * 255, c.g * 255, c.b * 255]; };
  const deep = rgb(lava ? '#b5380c' : bio.water.deep), shal = rgb(lava ? '#ff8a24' : bio.water.shallow);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = ((i + 0.5) / N) * t.size - t.half, z = ((j + 0.5) / N) * t.size - t.half, y = t.heightAt(x, z), k = (j * N + i) * 4, s = t.surfAt(x, z);
    if (!pal.has(s)) pal.set(s, rgb((bio.colors as Record<number, string>)[s] ?? FALL[s]!));
    let q = pal.get(s)!, l = 1 + (t.heightAt(x - 0.8, z - 0.8) - t.heightAt(x + 0.8, z + 0.8)) * 0.16 + y * 0.012;
    const w = t.water - y;
    if (w > 0.02) { const u = Math.min(1, w / 2.2); q = [shal[0] + (deep[0] - shal[0]) * u, shal[1] + (deep[1] - shal[1]) * u, shal[2] + (deep[2] - shal[2]) * u]; l = 1; }
    D[k] = q[0] * l; D[k + 1] = q[1] * l; D[k + 2] = q[2] * l; D[k + 3] = t.edge === 'vacio' && y < t.water - 4 ? 0 : 255;
  }
  g.putImageData(img, 0, 0);
  g.save(); g.scale(N / t.size, N / t.size); g.translate(t.half, t.half);
  for (const s of boxes) { const big = s.hp > 90; g.fillStyle = big ? '#7a4634' : 'rgba(60,46,40,.55)'; g.save(); g.translate(s.x, s.z); g.rotate(-s.yaw); const w = big ? 2.3 : 0.66 * s.scale; g.fillRect(-w, -w, w * 2, w * 2); g.restore(); }
  g.restore();
}
