import { clamp, dist2, lerp, smoothstep, TAU } from '../core/math';
import { Rng } from '../core/rng';
import { BIOMES, type BiomeId } from '../data/biomes';
import type { PropId } from '../data/props';
import type { BattleMap, ModeId, Weather } from '../sim/types';
import { MapBuilder, type Pt } from './builder';

export const GEN_BIOMES: readonly BiomeId[] = ['dehesa', 'costa', 'montana', 'desierto', 'nieve', 'volcan', 'pantano'];
export const GEN_LANDS = ['continente', 'isla', 'archipielago', 'rio'] as const;
export const GEN_SKIES = ['manana', 'mediodia', 'tarde', 'noche', 'nublado', 'tormenta'] as const;
export const GEN_SIZES = [72, 96, 128] as const;

export interface GenSettings {
  seed: number;
  size: number; biome: number; land: number; relief: number; mines: number; build: number; sky: number;
  vehicles: boolean; mirror: boolean;
}

// ── Código para compartir ────────────────────────────────────────────────────

const ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const FIELDS: readonly (readonly [Exclude<keyof GenSettings, 'vehicles' | 'mirror'>, number])[] = [
  ['size', 3], ['biome', 7], ['land', 4], ['relief', 4], ['mines', 4], ['build', 3], ['sky', 6],
];
const SEEDS = 1 << 20;

/** Convierte los ajustes en un código corto con dígito de control. */
export function encodeMap(s: GenSettings): string {
  let n = BigInt(s.seed % SEEDS);
  for (const [k, m] of FIELDS) n = n * BigInt(m) + BigInt(clamp(Math.floor(s[k]), 0, m - 1));
  n = n * 2n + (s.vehicles ? 1n : 0n);
  n = n * 2n + (s.mirror ? 1n : 0n);
  let out = '', sum = 7;
  for (let i = 0; i < 8; i++) { const d = Number(n % 32n); out = ALPHA[d]! + out; sum = (sum * 31 + d) % 32; n /= 32n; }
  out += ALPHA[sum]!;
  return `${out.slice(0, 3)}-${out.slice(3, 6)}-${out.slice(6)}`;
}

export function decodeMap(code: string): GenSettings | null {
  const c = code.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V').replace(/[^0-9A-Z]/g, '');
  if (c.length !== 9) return null;
  let n = 0n, sum = 7;
  const ds = [...c].map((q) => ALPHA.indexOf(q));
  if (ds.some((d) => d < 0)) return null;
  for (let i = 7; i >= 0; i--) sum = (sum * 31 + ds[i]!) % 32;
  if (sum !== ds[8]) return null;
  for (let i = 0; i < 8; i++) n = n * 32n + BigInt(ds[i]!);
  const s: GenSettings = { seed: 0, size: 0, biome: 0, land: 0, relief: 0, mines: 0, build: 0, sky: 0, vehicles: false, mirror: false };
  s.mirror = n % 2n === 1n; n /= 2n;
  s.vehicles = n % 2n === 1n; n /= 2n;
  for (let i = FIELDS.length - 1; i >= 0; i--) { const [k, m] = FIELDS[i]!; s[k] = Number(n % BigInt(m)); n /= BigInt(m); }
  if (n >= BigInt(SEEDS)) return null;
  s.seed = Number(n);
  return s;
}

export function randomSettings(rng: Rng): GenSettings {
  return {
    seed: rng.int(0, SEEDS - 1), size: rng.weighted([0, 1, 2], (k) => [3, 5, 2][k]!), biome: rng.int(0, 6), land: rng.int(0, 3), relief: rng.int(0, 3),
    mines: rng.weighted([0, 1, 2, 3], (k) => [4, 3, 2, 1][k]!), build: rng.int(0, 2), sky: rng.int(0, 5), vehicles: rng.chance(0.5), mirror: rng.chance(0.4),
  };
}

const NAMES_A = ['Vega', 'Cerro', 'Loma', 'Barranco', 'Charco', 'Páramo', 'Solana', 'Hoya', 'Peña', 'Dehesa', 'Cala', 'Umbría'];
const NAMES_B = ['del Tocino', 'del Chorizo', 'de la Panceta', 'del Jamón', 'de la Morcilla', 'del Codillo', 'de la Papada', 'del Torrezno', 'del Lomo', 'de la Careta', 'del Rabo', 'del Farinato'];

/** Genera un mapa jugable a partir de los ajustes. */
export function generateMap(s: GenSettings, teams = 2, mode: ModeId = 'supervivencia'): BattleMap {
  const biomeId = GEN_BIOMES[s.biome]!;
  const biome = BIOMES[biomeId];
  const size = GEN_SIZES[s.size]!;
  const land = GEN_LANDS[s.land]!;
  const sea = land === 'isla' || land === 'archipielago';
  const rng = new Rng(s.seed * 7919 + 13);
  const weather: Weather = s.sky === 5
    ? biomeId === 'nieve' ? 'ventisca' : biomeId === 'desierto' ? 'arena' : biomeId === 'volcan' ? 'ceniza' : 'lluvia'
    : biomeId === 'nieve' && s.sky === 4 ? 'nieve' : 'despejado';
  const b = new MapBuilder({
    id: `gen-${encodeMap(s)}`, name: `${rng.pick(NAMES_A)} ${rng.pick(NAMES_B)}`, size, seed: s.seed + 101, biome: biomeId, sky: GEN_SKIES[s.sky]!,
    edge: sea ? 'mar' : 'vacio', weather, wind: s.sky === 5 ? 4 : 2.4,
    waterKind: biomeId === 'volcan' ? 'lava' : biomeId === 'pantano' && !sea ? 'pantano' : sea ? 'mar' : 'lago',
  });
  const h = size / 2;
  const amp = [1.2, 2.6, 4.4, 6.5][s.relief]!;
  b.base(biomeId === 'pantano' ? 0.9 : 2.2).hills(amp, 26 + size * 0.08);
  if (s.relief >= 2 && !sea) b.ridges(amp * 0.8, 34, h * 0.45);
  if (biomeId === 'pantano') b.each((v) => Math.max(v, -0.9));
  else b.each((v) => Math.max(v, sea ? 0.7 : 0.9));

  // Salidas repartidas en círculo.
  const turn = rng.range(0, TAU);
  const ringR = h * (sea ? 0.52 : 0.62);
  const homes: Pt[] = Array.from({ length: teams }, (_, i) => {
    const a = turn + (i / teams) * TAU;
    return [Math.cos(a) * ringR, Math.sin(a) * ringR] as const;
  });

  let river: Pt[] | null = null;
  if (land === 'isla') b.island(h * 0.78, 9);
  if (land === 'archipielago') {
    const isles: [number, number, number][] = homes.map(([x, z]) => [x, z, h * 0.3]);
    isles.push([0, 0, h * 0.27]);
    for (let k = 0; k < 2 + s.size; k++) {
      const a = turn + ((k + 0.5) / (2 + s.size)) * TAU + rng.range(-0.3, 0.3);
      isles.push([Math.cos(a) * h * rng.range(0.42, 0.62), Math.sin(a) * h * rng.range(0.42, 0.62), h * rng.range(0.13, 0.2)]);
    }
    b.islands(isles);
  }
  if (land === 'rio') {
    const a = turn + TAU / (teams === 2 ? 4 : 8);
    const cx = Math.cos(a), cz = Math.sin(a), w = h * 1.5;
    const bend = rng.range(-0.22, 0.22) * h;
    river = [[-cx * w, -cz * w], [-cx * h * 0.45 - cz * bend, -cz * h * 0.45 + cx * bend], [0, 0], [cx * h * 0.45 + cz * bend, cz * h * 0.45 - cx * bend], [cx * w, cz * w]];
    b.river(river, 3.6 + s.size, 2.2);
  }
  if (land === 'continente') {
    for (let k = 0; k < 1 + s.size; k++) {
      const x = rng.range(-h * 0.5, h * 0.5), z = rng.range(-h * 0.5, h * 0.5);
      if (homes.every((p) => dist2(p[0], p[1], x, z) > 17)) {
        if (biomeId === 'nieve') b.ice(x, z, rng.range(5, 9)); else b.lake(x, z, rng.range(4, 8), 2);
      }
    }
  }
  if (s.mirror) {
    const src = Float32Array.from(b.t.height);
    const n = b.t.n;
    b.each((_v, _x, z, k) => { const w = smoothstep(-7, 7, z); return lerp(src[k]!, src[n * n - 1 - k]!, w); });
  }
  for (const [x, z] of homes) b.flat(x, z, 7, Math.max(b.y(x, z), 1.2), 6);

  /** Coloca con simetría si toca. */
  const put = (id: PropId, x: number, z: number, yaw: number, scale = 1): void => {
    b.put(id, x, z, yaw, { scale });
    if (s.mirror) b.put(id, -x, -z, yaw + Math.PI, { scale });
  };
  const sound = (x: number, z: number, r: number): boolean =>
    b.t.inside(x, z, 4) && b.t.waterDepth(x, z) < -0.4 && b.t.slopeAt(x, z) < 0.5 && b.isClear(x, z, r) && homes.every((p) => dist2(p[0], p[1], x, z) > 6 + r);

  homes.forEach(([x, z], i) => {
    const pts: Pt[] = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + 0.3, r = k % 2 ? 7.5 : 4;
      pts.push([b.clampIn(x + Math.cos(a) * r), b.clampIn(z + Math.sin(a) * r)]);
    }
    b.spawn(i, pts);
    if (mode === 'trufa') b.zone(`base${i}`, x, z, 4.5, 'Base');
  });
  if (mode === 'pocilga') {
    b.flat(0, 0, 6, Math.max(2, b.y(0, 0) + 1.2), 6);
    b.zone('colina', 0, 0, 6, 'La Pocilga');
    b.keep(0, 0, 5);
  }

  if (river) {
    const c = MapBuilder.curve(river);
    for (const f of teams > 2 || s.size > 0 ? [0.36, 0.64] : [0.5]) {
      const i = Math.floor(c.length * f);
      const p = c[i]!, q = c[Math.min(c.length - 1, i + 1)]!;
      const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1;
      const w = (3.6 + s.size) * 1.9;
      b.bridge(p[0] - (dz / l) * w, p[1] + (dx / l) * w, p[0] + (dz / l) * w, p[1] - (dx / l) * w, biomeId === 'costa' || biomeId === 'dehesa' ? 'puente_piedra' : 'puente');
    }
  }
  if (land === 'archipielago') {
    for (const [x, z] of homes) {
      const l = Math.hypot(x, z), ux = x / l, uz = z / l;
      let a = l, c0 = 0;
      while (a > 0 && b.t.waterDepth(ux * a, uz * a) < -0.3) a -= 0.5;
      while (c0 < l && b.t.waterDepth(ux * c0, uz * c0) < -0.3) c0 += 0.5;
      if (a - c0 > 2) b.bridge(ux * (a + 1.2), uz * (a + 1.2), ux * (c0 - 1.2), uz * (c0 - 1.2), 'muelle');
    }
  }

  // Pueblo, granjas y posiciones de cobertura.
  const marks: PropId[] = biomeId === 'dehesa' ? ['molino', 'ermita', 'jamon_gigante'] : biomeId === 'costa' ? ['faro', 'ermita', 'ruina'] : biomeId === 'desierto' ? ['esfinge', 'obelisco', 'ruina']
    : biomeId === 'nieve' ? ['ermita', 'torre_vigia'] : biomeId === 'volcan' ? ['tanque_caldo', 'almacen'] : biomeId === 'montana' ? ['castillo_torre', 'antena'] : ['torre_vigia', 'molino'];
  for (let k = 0; k < 40; k++) {
    const x = rng.range(-h * 0.35, h * 0.35), z = rng.range(-h * 0.35, h * 0.35);
    if (!sound(x, z, 4.5) || (s.mirror && Math.hypot(x, z) < 8) || (mode === 'pocilga' && Math.hypot(x, z) < 13)) continue;
    b.flat(x, z, 4, undefined, 3);
    if (s.mirror) b.flat(-x, -z, 4, undefined, 3);
    put(rng.pick(marks), x, z, rng.range(0, TAU));
    break;
  }
  const houses = [2, 5, 9][s.build]! + s.size;
  for (let k = 0, i = 0; k < houses && i < 200; i++) {
    const x = rng.range(-h * 0.75, h * 0.75), z = rng.range(-h * 0.75, h * 0.75);
    if (!sound(x, z, 4)) continue;
    b.flat(x, z, 3.2, undefined, 2.5);
    if (s.mirror) b.flat(-x, -z, 3.2, undefined, 2.5);
    const yaw = rng.int(0, 3) * (Math.PI / 2) + rng.range(-0.15, 0.15);
    put(rng.pick(biome.houses), x, z, yaw);
    k++;
    // Lo que rodea a una casa: vallas, balas de paja, carros.
    for (let q = 0; q < 3; q++) {
      const a = rng.range(0, TAU), r = rng.range(4.4, 6.5);
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (sound(px, pz, 0.8)) put(rng.pick(['fardo', 'carro', 'cajas', 'valla', 'valla', 'barril', 'pozo'] as const), px, pz, rng.range(0, TAU));
    }
  }
  const cover = [6, 12, 18][s.build]! + s.size * 4;
  for (let k = 0, i = 0; k < cover && i < 300; i++) {
    const x = rng.range(-h * 0.85, h * 0.85), z = rng.range(-h * 0.85, h * 0.85);
    if (!sound(x, z, 1.4)) continue;
    const id = rng.weighted(['sacos', 'muro', 'barril', 'barril_veneno', 'erizo', 'cajas', 'ruina', 'alambrada', 'tienda', 'tienda_medica'] as const,
      (q) => ({ sacos: 5, muro: 4, barril: 4, barril_veneno: 1, erizo: 1.5, cajas: 2, ruina: 1.5, alambrada: 1, tienda: 1.2, tienda_medica: 0.6 })[q]);
    const yaw = Math.atan2(x, z) + rng.range(-0.4, 0.4);
    put(id, x, z, yaw);
    if ((id === 'sacos' || id === 'muro') && rng.chance(0.6)) {
      const w = id === 'sacos' ? 2.2 : 2.9;
      put(id, x + Math.cos(yaw) * w, z - Math.sin(yaw) * w, yaw);
    }
    k++;
  }

  if (s.vehicles) {
    const kinds = land === 'archipielago' ? (['anfibio', 'nido'] as const) : (['tanque', 'artilleria', 'nido'] as const);
    for (let k = 0, i = 0; k < 2 + s.size && i < 80; i++) {
      const a = turn + TAU / (teams * 2) + (k % 2) * Math.PI + rng.range(-0.5, 0.5), r = h * rng.range(0.15, 0.6);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!sound(x, z, 2.6)) continue;
      b.vehicle(kinds[k % kinds.length]!, x, z, rng.range(0, TAU));
      if (s.mirror) b.vehicle(kinds[k % kinds.length]!, -x, -z, rng.range(0, TAU));
      k++;
    }
  }
  for (let k = 0, i = 0; k < 4 + s.size * 2 && i < 120; i++) {
    const r = h * 0.6 * Math.sqrt(rng.next()), a = rng.range(0, TAU);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!sound(x, z, 1.2)) continue;
    if (rng.chance(0.4)) b.crate('comida', x, z, { amount: 50 });
    else b.crate('arma', x, z, { weapon: rng.pick(['racimo', 'mortero', 'tnt', 'petardazo', 'rafaga', 'mostaza', 'paloma', 'bombardeo', 'picana'] as const) });
    k++;
  }
  const minesN = [0, 8, 18, 32][s.mines]! + (s.mines ? s.size * 4 : 0);
  if (minesN) b.minefield(0, 0, h * 0.8, h * 0.8, minesN);

  const area = (size / 96) ** 2;
  const green = biomeId === 'desierto' ? 0.4 : biomeId === 'volcan' ? 0.6 : 1;
  b.nature(Math.round(48 * area * green), Math.round(26 * area), Math.round(20 * area));
  return b.build();
}
