import { TAU } from '../core/math';
import { BIOMES, type BiomeId } from '../data/biomes';
import { CLASSES } from '../data/classes';
import { NATIONS } from '../data/nations';
import type { Battle } from '../sim/battle';
import type { Mark } from '../sim/director';
import { GLYPH } from './badges';
import { paintMap } from './mapPaint';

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

  private paint(): void {
    const { b } = this, t = b.terrain;
    paintMap(this.map, t, b.map.biome, b.map.waterKind, b.structures.filter((s) => !s.dead).map((s) => ({ x: s.x, z: s.z, yaw: s.yaw, scale: s.scale, hp: s.maxHp })));
    this.version = t.version;
  }

  /** `yaw` es hacia donde mira la cámara; `seen` decide qué enemigos se muestran. */
  draw(dt: number, marks: readonly Mark[], cx: number, cz: number, yaw: number, side: number, time: number): void {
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
    // Objetivos de la misión.
    for (const m of marks) if (m.kind !== 'llegar') mark(m.x, m.z, () => { g.fillStyle = m.kind === 'proteger' ? '#a8d86a' : m.kind === 'romper' || m.kind === 'eliminar' ? '#ff6a48' : '#ffd24a'; g.strokeStyle = '#2b1a1e'; g.lineWidth = 3.5; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 5.5 : 13; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.stroke(); g.fill(); });
    // Abanico de visión.
    g.setTransform(1, 0, 0, 1, h, h);
    const f = g.createRadialGradient(0, 0, 0, 0, 0, h * 0.95); f.addColorStop(0, 'rgba(255,250,235,.4)'); f.addColorStop(1, 'rgba(255,250,235,0)');
    g.fillStyle = f; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, h, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); g.fill();
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
}
