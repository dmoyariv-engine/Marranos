import * as THREE from 'three';
import { TAU } from '../core/math';
import { BIOMES, type BiomeId } from '../data/biomes';
import { CLASSES } from '../data/classes';
import { NATIONS } from '../data/nations';
import type { Battle } from '../sim/battle';
import { Surf } from '../sim/terrain';
import { GLYPH } from './badges';

const N = 192;
/** Mapa redondo de la esquina, girado hacia donde mira la cámara. */
export class Radar {
  readonly canvas = document.createElement('canvas');
  private readonly map = document.createElement('canvas');
  private version = -1; private wait = 0;
  private readonly paths = new Map<string, Path2D>();
  /** Metros de radio que se ven. */
  range = 34;

  constructor(private readonly b: Battle, px = 168) {
    this.canvas.width = this.canvas.height = px * 2;
    this.map.width = this.map.height = N;
    for (const t of b.teams) this.paths.set(t.nation, new Path2D(GLYPH[t.nation]));
    this.range = Math.min(40, b.terrain.half * 0.8);
  }

  /** Fotografía el terreno desde arriba, con relieve y agua. */
  private paint(): void {
    const { b } = this, t = b.terrain, bio = BIOMES[b.map.biome as BiomeId], g = this.map.getContext('2d')!, img = g.createImageData(N, N), D = img.data, c = new THREE.Color();
    const fall: Record<number, string> = { [Surf.Hierba]: '#8aa04a', [Surf.Seca]: '#c4ac5c', [Surf.Tierra]: '#94694a', [Surf.Arena]: '#e6cc98', [Surf.Roca]: '#a39c92', [Surf.Nieve]: '#eef3f8', [Surf.Hielo]: '#b4dcec', [Surf.Barro]: '#5f4c36', [Surf.Camino]: '#c8aa80', [Surf.Ceniza]: '#57504f' };
    const pal = new Map<number, [number, number, number]>();
    const rgb = (hex: string): [number, number, number] => { c.set(hex).convertLinearToSRGB(); return [c.r * 255, c.g * 255, c.b * 255]; };
    const deep = rgb(b.map.waterKind === 'lava' ? '#b5380c' : bio.water.deep), shal = rgb(b.map.waterKind === 'lava' ? '#ff8a24' : bio.water.shallow);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = ((i + 0.5) / N) * t.size - t.half, z = ((j + 0.5) / N) * t.size - t.half, y = t.heightAt(x, z), k = (j * N + i) * 4, s = t.surfAt(x, z);
      if (!pal.has(s)) pal.set(s, rgb((bio.colors as Record<number, string>)[s] ?? fall[s]!));
      let q = pal.get(s)!, l = 1 + (t.heightAt(x - 0.8, z - 0.8) - t.heightAt(x + 0.8, z + 0.8)) * 0.16 + y * 0.012;
      const w = t.water - y;
      if (w > 0.02) { const u = Math.min(1, w / 2.2); q = [shal[0] + (deep[0] - shal[0]) * u, shal[1] + (deep[1] - shal[1]) * u, shal[2] + (deep[2] - shal[2]) * u]; l = 1; }
      const edge = t.edge === 'vacio' && y < t.water - 4 ? 0 : 255;
      D[k] = q[0] * l; D[k + 1] = q[1] * l; D[k + 2] = q[2] * l; D[k + 3] = edge;
    }
    g.putImageData(img, 0, 0);
    g.save(); g.scale(N / t.size, N / t.size); g.translate(t.half, t.half);
    for (const s of b.structures) if (!s.dead) { const r = Math.max(0.7, b.solids ? 1.1 * s.scale : 1); g.fillStyle = s.maxHp > 90 ? '#7a4634' : 'rgba(60,46,40,.55)'; g.save(); g.translate(s.x, s.z); g.rotate(-s.yaw); const w = s.maxHp > 90 ? 2.3 : r * 0.6; g.fillRect(-w, -w, w * 2, w * 2); g.restore(); }
    g.restore();
    this.version = t.version;
  }

  /** `yaw` es hacia donde mira la cámara; `seen` decide qué enemigos se muestran. */
  draw(dt: number, cx: number, cz: number, yaw: number, side: number, time: number): void {
    const { b, canvas } = this, t = b.terrain, g = canvas.getContext('2d')!, S = canvas.width, h = S / 2, k = h / this.range;
    this.wait -= dt;
    if (this.version < 0 || (this.version !== t.version && this.wait <= 0)) { this.paint(); this.wait = 0.8; }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = t.edge === 'mar' ? BIOMES[b.map.biome as BiomeId].water.deep : '#b8cdd6'; g.fillRect(0, 0, S, S);
    g.translate(h, h); g.rotate(yaw); g.scale(k, k); g.translate(-cx, -cz);
    g.imageSmoothingEnabled = true; g.drawImage(this.map, -t.half, -t.half, t.size, t.size);
    const mark = (x: number, z: number, f: () => void, clampIt = true): void => {
      let dx = x - cx, dz = z - cz; const d = Math.hypot(dx, dz), m = this.range * 0.9;
      if (d > m) { if (!clampIt) return; dx *= m / d; dz *= m / d; }
      g.save(); g.translate(cx + dx, cz + dz); g.rotate(-yaw); g.scale(1 / k, 1 / k); f(); g.restore();
    };
    for (const z of b.zones) if (z.show) { g.strokeStyle = '#ffd75a'; g.lineWidth = 5 / k; g.beginPath(); g.arc(z.x, z.z, z.r, 0, TAU); g.stroke(); mark(z.x, z.z, () => { g.fillStyle = '#ffd75a'; g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fill(); }); }
    for (const c of b.crates) if (!c.dead) mark(c.pos.x, c.pos.z, () => { g.fillStyle = c.kind === 'comida' ? '#4fae6a' : c.kind === 'medalla' || c.kind === 'objetivo' ? '#ffd24a' : '#c98a4a'; g.strokeStyle = '#2b1a1e'; g.lineWidth = 3; g.fillRect(-7, -7, 14, 14); g.strokeRect(-7, -7, 14, 14); }, c.kind === 'objetivo');
    for (const v of b.vehicles) if (!v.dead) mark(v.pos.x, v.pos.z, () => { g.fillStyle = '#e8e2d2'; g.strokeStyle = '#2b1a1e'; g.lineWidth = 3; g.beginPath(); g.rect(-9, -6, 18, 12); g.fill(); g.stroke(); }, false);
    for (const p of b.pigs) {
      if (p.dead) continue;
      const team = b.teams[p.team]!, foe = team.side !== side;
      if (foe && (p.hidden || CLASSES[p.cls].stealth)) continue;
      const on = p.id === b.active;
      mark(p.pos.x, p.pos.z, () => {
        const n = NATIONS[team.nation], s = on ? 1.05 : 0.8;
        if (on) { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(0, 0, 15 + Math.sin(time * 6) * 2.5, 0, TAU); g.fill(); }
        g.scale(s, s); g.translate(-12, -12); g.lineWidth = 6; g.strokeStyle = p.captive ? '#fff' : '#2b1a1e'; g.lineJoin = 'round'; const q = this.paths.get(team.nation)!; g.stroke(q); g.fillStyle = n.ui; g.fill(q);
      });
    }
    // Abanico de visión.
    g.setTransform(1, 0, 0, 1, h, h);
    const f = g.createRadialGradient(0, 0, 0, 0, 0, h * 0.95); f.addColorStop(0, 'rgba(255,250,235,.4)'); f.addColorStop(1, 'rgba(255,250,235,0)');
    g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, h, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); g.fill();
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
}
