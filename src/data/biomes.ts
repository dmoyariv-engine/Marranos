import { Surf } from '../sim/terrain';
import type { PropId } from './props';

export type BiomeId = 'dehesa' | 'costa' | 'montana' | 'desierto' | 'nieve' | 'volcan' | 'pantano';

export interface BiomeDef {
  name: string;
  /** Suelo dominante, manchas y roca de las pendientes. */
  main: Surf; patch: Surf; steep: Surf; shore: Surf;
  /** Pendiente a partir de la que asoma la roca. */
  rockAt: number;
  trees: readonly (readonly [PropId, number])[];
  bushes: readonly PropId[];
  rocks: readonly PropId[];
  houses: readonly PropId[];
  /** Césped: densidad y tonos (raíz, punta, punta seca). */
  grass: { density: number; height: number; root: string; tip: string; dry: string };
  /** Color de cada suelo, indexado por Surf. */
  colors: Partial<Record<Surf, string>>;
  /** Estratos del corte del terreno. */
  strata: readonly string[];
  water: { deep: string; shallow: string; foam: string };
}

export const BIOMES: Record<BiomeId, BiomeDef> = {
  dehesa: {
    name: 'Dehesa', main: Surf.Hierba, patch: Surf.Seca, steep: Surf.Roca, shore: Surf.Tierra, rockAt: 0.95,
    trees: [['encina', 6], ['olivo', 2], ['cipres', 0.6]], bushes: ['arbusto'], rocks: ['roca_s', 'roca_m'],
    houses: ['casa_paja', 'casa_madera', 'casa_blanca'],
    grass: { density: 1, height: 0.42, root: '#8a9447', tip: '#cfc866', dry: '#e6c974' },
    colors: { [Surf.Hierba]: '#98a052', [Surf.Seca]: '#cbae68', [Surf.Tierra]: '#a0714f', [Surf.Roca]: '#a39480', [Surf.Camino]: '#c9a874' },
    strata: ['#9a6a3e', '#7d5030', '#a98a63', '#6b4a33'],
    water: { deep: '#1f5d70', shallow: '#4fa39a', foam: '#f3f0dc' },
  },
  costa: {
    name: 'Costa', main: Surf.Hierba, patch: Surf.Seca, steep: Surf.Roca, shore: Surf.Arena, rockAt: 0.9,
    trees: [['pino', 3], ['cipres', 2], ['olivo', 2.5], ['palmera', 1]], bushes: ['arbusto'], rocks: ['roca_s', 'roca_m'],
    houses: ['casa_blanca', 'casa_blanca', 'casa_ladrillo'],
    grass: { density: 0.95, height: 0.36, root: '#6f9449', tip: '#b2cb68', dry: '#d9cf7c' },
    colors: { [Surf.Hierba]: '#7f9e55', [Surf.Seca]: '#c0b36c', [Surf.Tierra]: '#a9764a', [Surf.Arena]: '#ecd9a4', [Surf.Roca]: '#cbbda4', [Surf.Camino]: '#dcc79a' },
    strata: ['#a9764a', '#c7a679', '#8f6a4c', '#b99c78'],
    water: { deep: '#0c5f8f', shallow: '#37c1c4', foam: '#ffffff' },
  },
  montana: {
    name: 'Montaña', main: Surf.Hierba, patch: Surf.Tierra, steep: Surf.Roca, shore: Surf.Barro, rockAt: 0.72,
    trees: [['pino', 5], ['abeto', 0], ['arbol_seco', 1], ['arbol_quemado', 1]], bushes: ['arbusto'], rocks: ['roca_s', 'roca_m', 'roca_l'],
    houses: ['casa_madera', 'casa_ladrillo', 'granero'],
    grass: { density: 0.9, height: 0.36, root: '#5a7340', tip: '#92a95a', dry: '#ada566' },
    colors: { [Surf.Hierba]: '#6b844b', [Surf.Seca]: '#8f8a4c', [Surf.Tierra]: '#6f5238', [Surf.Barro]: '#574330', [Surf.Roca]: '#85837d', [Surf.Camino]: '#93795a' },
    strata: ['#6f5238', '#5a4636', '#77736c', '#4b3f36'],
    water: { deep: '#24404a', shallow: '#56807a', foam: '#dfe8e2' },
  },
  desierto: {
    name: 'Desierto', main: Surf.Arena, patch: Surf.Tierra, steep: Surf.Roca, shore: Surf.Hierba, rockAt: 0.85,
    trees: [['cactus', 3], ['palmera', 0.7], ['arbol_seco', 1]], bushes: [], rocks: ['roca_s', 'roca_m', 'roca_l'],
    houses: ['jaima', 'casa_blanca'],
    grass: { density: 0.35, height: 0.34, root: '#6f7d3a', tip: '#a9b659', dry: '#d3b96c' },
    colors: { [Surf.Arena]: '#e6b973', [Surf.Tierra]: '#c98f52', [Surf.Hierba]: '#8f9f4e', [Surf.Seca]: '#c9a55c', [Surf.Roca]: '#b9744a', [Surf.Camino]: '#d8b27c' },
    strata: ['#d59a5a', '#b9744a', '#e0b37a', '#94573a'],
    water: { deep: '#17695f', shallow: '#4fc0a0', foam: '#f6f3df' },
  },
  nieve: {
    name: 'Nieve', main: Surf.Nieve, patch: Surf.Tierra, steep: Surf.Roca, shore: Surf.Nieve, rockAt: 0.95,
    trees: [['abeto', 7], ['arbol_seco', 1]], bushes: [], rocks: ['roca_s', 'roca_m', 'roca_l'],
    houses: ['casa_madera', 'casa_madera', 'iglu'],
    grass: { density: 0.12, height: 0.28, root: '#7c8566', tip: '#c9cfb4', dry: '#d9d2b0' },
    colors: { [Surf.Nieve]: '#eef3f8', [Surf.Tierra]: '#8a7763', [Surf.Roca]: '#8d949e', [Surf.Hielo]: '#a9d6e8', [Surf.Camino]: '#cfd3d6', [Surf.Hierba]: '#a9b09a', [Surf.Seca]: '#c5c0a8' },
    strata: ['#dfe7ee', '#8a7763', '#9aa1aa', '#6f6458'],
    water: { deep: '#1b4a63', shallow: '#6fb0c0', foam: '#ffffff' },
  },
  volcan: {
    name: 'Volcán', main: Surf.Ceniza, patch: Surf.Tierra, steep: Surf.Roca, shore: Surf.Roca, rockAt: 0.75,
    trees: [['arbol_quemado', 4], ['arbol_seco', 1]], bushes: [], rocks: ['basalto', 'roca_m', 'roca_l'],
    houses: ['casa_ladrillo', 'almacen'],
    grass: { density: 0.18, height: 0.3, root: '#3c3a34', tip: '#6e6a52', dry: '#8b7a52' },
    colors: { [Surf.Ceniza]: '#4d4849', [Surf.Tierra]: '#5e4438', [Surf.Roca]: '#37343a', [Surf.Camino]: '#6a6262', [Surf.Hierba]: '#5f6247', [Surf.Seca]: '#75694a' },
    strata: ['#37343a', '#5e3a30', '#2a282d', '#6a4034'],
    water: { deep: '#8c1d08', shallow: '#ff8a1e', foam: '#ffe08a' },
  },
  pantano: {
    name: 'Pantano', main: Surf.Hierba, patch: Surf.Barro, steep: Surf.Tierra, shore: Surf.Barro, rockAt: 1.1,
    trees: [['arbol_seco', 3], ['pino', 1], ['olivo', 1]], bushes: ['arbusto'], rocks: ['roca_s'],
    houses: ['casa_madera', 'casa_paja'],
    grass: { density: 1, height: 0.62, root: '#3c5130', tip: '#87924a', dry: '#a99a58' },
    colors: { [Surf.Hierba]: '#5f7340', [Surf.Seca]: '#8a854a', [Surf.Barro]: '#4d3f2d', [Surf.Tierra]: '#5f4b34', [Surf.Roca]: '#77756b', [Surf.Camino]: '#7e6a4c' },
    strata: ['#4d3f2d', '#5f4b34', '#3b3226', '#6b5a44'],
    water: { deep: '#2f3d1c', shallow: '#6d7f36', foam: '#c9d08a' },
  },
};
