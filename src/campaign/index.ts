import { CLASSES, type ClassId } from '../data/classes';
import type { NationId } from '../data/nations';
import type { BattleSpec } from '../game/battleScreen';
import { settings } from '../game/settings';
import type { BattleMap, BattleOptions, Difficulty, PigSetup, TeamSetup } from '../sim/types';
import { fill, type Cast, type MissionDef, type RegionDef } from './kit';
import { REGION1 } from './region1';
import { REGION2 } from './region2';
import { REGION3 } from './region3';
import { REGION4 } from './region4';
import { REGION5 } from './region5';
import { REGION6 } from './region6';

export type { Cast, MissionDef, RegionDef } from './kit';
export { fill } from './kit';

export const REGIONS: readonly RegionDef[] = [
  { id: 1, roman: 'I', name: 'Bellotania', biome: 'dehesa', music: 'campo', desc: 'Encinas, siesta y vecinos con opinión.' },
  { id: 2, roman: 'II', name: 'Cerdeña', biome: 'costa', music: 'mar', desc: 'Sol, playa y minas magnéticas.' },
  { id: 3, roman: 'III', name: 'Jamonegro', biome: 'montana', music: 'monte', desc: 'Barro, más barro y una trinchera con goteras.' },
  { id: 4, roman: 'IV', name: 'El Sahocico', biome: 'desierto', music: 'arena', desc: 'Arena en los bocadillos y faraones resentidos.' },
  { id: 5, roman: 'V', name: 'Puercoslovaquia', biome: 'nieve', music: 'nieve', desc: 'Veinte bajo cero. En la cocina.' },
  { id: 6, roman: 'VI', name: 'Isla de la Gran Trufa', biome: 'volcan', music: 'fuego', desc: 'Todos vienen a por la trufa. Alguien los estaba esperando.' },
];
export const MISSIONS: readonly MissionDef[] = [...REGION1, ...REGION2, ...REGION3, ...REGION4, ...REGION5, ...REGION6];
export const mission = (id: string): MissionDef => MISSIONS.find((m) => m.id === id)!;

const ORDER: readonly NationId[] = ['britania', 'francia', 'alemania', 'usa', 'rusia', 'italia', 'mexico', 'espana'];
export const DIFFICULTIES = [
  { name: 'Tierno', desc: 'El enemigo apunta regular y aguanta menos.' },
  { name: 'Al punto', desc: 'La campaña tal como la cocinó el general.' },
  { name: 'Curado', desc: 'El enemigo ha entrenado. Bastante más que tú.' },
] as const;

/** Quién se enfrenta a quién en cada región. */
export function castFor(mine: NationId, region: number, difficulty: number): Cast {
  const e = ORDER.filter((n) => n !== mine), base = [0, 1, 1, 1, 2, 2][region - 1] ?? 1;
  return {
    mine, foe: region === 6 ? 'lobos' : e[region - 1]!, foe2: e[region === 4 ? 5 : (region + 4) % e.length]!, level: Math.max(0, Math.min(3, base + difficulty - 1)) as Difficulty, hp: [0.76, 1, 1.12][difficulty] ?? 1,
    slack: difficulty === 0 ? 3 : 0,
  };
}

/** Objetivos de una misión con sus textos y plazos ya puestos. */
export function goalsOf(m: MissionDef, c: Cast): MissionDef['goals'][number][] {
  return m.goals.map((g) => { const o = g.kind === 'tiempo' ? { ...g, rounds: g.rounds + c.slack } : g; return { ...o, text: fill(o.text.replace('{n}', String('rounds' in o ? o.rounds : '')), c) }; });
}

/** Junta el mapa, los bandos y las reglas de una misión. */
export function missionSetup(m: MissionDef, c: Cast, squad: PigSetup[], seed: number, control: 'humano' | 'ia' = 'humano'): { map: BattleMap; teams: TeamSetup[]; opt: BattleOptions } {
  const teams: TeamSetup[] = [{ nation: c.mine, control, difficulty: control === 'ia' ? 2 : c.level, side: 0, pigs: [...squad, ...(m.friends?.(c) ?? [])] }, ...m.foes(c)];
  const tough = (p: PigSetup): PigSetup => (c.hp === 1 ? p : { ...p, hp: Math.round((p.hp ?? CLASSES[p.cls].hp) * c.hp) });
  for (const t of teams.slice(1)) t.pigs = t.pigs.map(tough);
  return {
    map: m.map(), teams,
    opt: {
      seed, mode: 'mision', turnTime: m.turnTime ?? 45, crateRate: m.crates ?? 0.15, bigHeads: settings.bigHeads, grace: m.grace ?? 1e9,
      objectives: goalsOf(m, c),
      triggers: (m.triggers?.(c) ?? []).map((t) => ({ ...t, run: t.run.map((r) => (r.do === 'mensaje' ? { ...r, text: fill(r.text, c) } : r.do === 'refuerzos' && r.team > 0 ? { ...r, pigs: r.pigs.map(tough) } : r)) })),
    },
  };
}

export function missionSpec(m: MissionDef, c: Cast, squad: PigSetup[], seed = (Math.random() * 1e9) | 0): BattleSpec {
  return {
    title: m.title, sub: `Misión ${MISSIONS.indexOf(m) + 1} · ${REGIONS[m.region - 1]!.name}`, quitText: 'Abandonar la misión', opening: m.talk.map(([who, text]) => ({ who, text: fill(text, c) })),
    make: () => missionSetup(m, c, squad, seed), ...(m.music ? { music: m.music } : {}),
  };
}

/** Pelotón de prueba con el nivel que se espera al llegar a cada región. */
export function sampleSquad(region: number, n: number): PigSetup[] {
  const L: Record<number, ClassId[]> = {
    1: ['recluta', 'recluta', 'artillero', 'recluta', 'sanitario'], 2: ['artillero', 'zapador', 'explorador', 'sanitario', 'paracaidista'], 3: ['bombardero', 'zapador', 'francotirador', 'sanitario', 'asaltante'],
    4: ['bombardero', 'ingeniero', 'francotirador', 'medico', 'asaltante'], 5: ['pirotecnico', 'dinamitero', 'espia', 'cirujano', 'husar'], 6: ['pirotecnico', 'comando', 'espia', 'cirujano', 'comando'],
  };
  return L[region]!.slice(0, n).map((cls) => ({ cls }));
}
