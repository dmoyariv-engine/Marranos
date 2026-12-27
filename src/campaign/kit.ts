import { dirToYaw } from '../core/math';
import type { BiomeId } from '../data/biomes';
import type { ClassId } from '../data/classes';
import { NATIONS, type NationId } from '../data/nations';
import { de } from '../data/press';
import type { Chronicle } from '../game/chronicle';
import type { BattleMap, Difficulty, Objective, PigSetup, TeamSetup, Trigger, TriggerDo } from '../sim/types';

/** Quién es quién en esta campaña: depende del ejército que haya elegido el jugador. */
export interface Cast {
  mine: NationId;
  /** Enemigo principal de la región y el segundo, para las batallas a tres. */
  foe: NationId; foe2: NationId;
  /** Nivel de la IA y vida de los enemigos. */
  level: Difficulty; hp: number;
  /** Rondas de propina en las misiones con prisa. */
  slack: number;
}

export type Line = readonly [who: string, text: string];

export interface MissionDef {
  id: string;
  region: number;
  title: string;
  /** Lugar, con su artículo si lo lleva. */
  place: string;
  /** Una línea para el mapa. */
  hook: string;
  /** Telegrama del general. */
  brief: readonly string[];
  /** Marranos que participan. */
  deploy: number;
  turnTime?: number;
  crates?: number;
  grace?: number;
  music?: string;
  map: () => BattleMap;
  /** Bandos enemigos. */
  foes: (c: Cast) => TeamSetup[];
  /** Presos y aliados que acompañan al jugador. */
  friends?: (c: Cast) => PigSetup[];
  goals: readonly Objective[];
  triggers?: (c: Cast) => Trigger[];
  challenge: { text: string; ok: (log: Chronicle) => boolean };
  /** Charla al empezar. */
  talk: readonly Line[];
  /** Titular y entradilla de la victoria; si no hay, los escribe el redactor. */
  news: readonly [string, string];
  /** Situación en el mapa de la campaña. */
  at: readonly [number, number];
}

export interface RegionDef { id: number; name: string; roman: string; biome: BiomeId; desc: string; music: string }

// ── Reparto ──────────────────────────────────────────────────────────────────

/** Rellena los nombres de los bandos: {foe}, {de}, {foe2}, {de2}, {yo}. */
export const fill = (t: string, c: Cast): string => {
  const f = NATIONS[c.foe].the, g = NATIONS[c.foe2].the, m = NATIONS[c.mine].the;
  return t.replace(/\{(\w+)\}/g, (_all, k: string) => ({ foe: f, de: de(f), foe2: g, de2: de(g), yo: m, deyo: de(m) } as Record<string, string>)[k] ?? k);
};

/** Enemigo en un sitio concreto; mira hacia el centro si no se dice otra cosa. */
export const foe = (cls: ClassId, x: number, z: number, o: Partial<PigSetup> = {}): PigSetup => ({ cls, x, z, yaw: dirToYaw(-x, -z), ...o });
/** Punto al que miran varios. */
export const facing = (tx: number, tz: number, l: PigSetup[]): PigSetup[] => l.map((p) => ({ ...p, yaw: dirToYaw(tx - (p.x ?? 0), tz - (p.z ?? 0)) }));
/** Refuerzos en paracaídas. */
export const drop = (l: readonly (readonly [ClassId, number, number])[], o: Partial<PigSetup> = {}): PigSetup[] => l.map(([cls, x, z]) => ({ cls, x, z, yaw: dirToYaw(-x, -z), ai: 'asalto', ...o }));

export const army = (nation: NationId, side: number, c: Cast, pigs: PigSetup[]): TeamSetup => ({ nation, control: 'ia', difficulty: c.level, side, pigs });

export const say = (who: string, text: string): TriggerDo => ({ do: 'mensaje', who, text });
export const look = (x: number, z: number, time = 2.4): TriggerDo => ({ do: 'mira', x, z, time });

/** Bajas enemigas cuyo golpe final fue con un arma. */
export const slain = (log: Chronicle, w: string): number => log.kills(0).filter((f) => f.weapon === w).length;
/** Vida que le queda a lo que lleva esa etiqueta, de 0 a 1. */
export const health = (log: Chronicle, tag: string): number => {
  const l = [...log.b.structures.filter((s) => s.tag === tag), ...log.b.vehicles.filter((v) => v.tag === tag)];
  return l.reduce((a, s) => a + Math.max(0, s.dead ? 0 : s.hp), 0) / (l.reduce((a, s) => a + s.maxHp, 0) || 1);
};
/** Nuestros marranos que están a salvo dentro de una zona. */
export const inside = (log: Chronicle, zone: string): number => {
  const z = log.b.zones.find((q) => q.id === zone);
  return z ? log.b.pigs.filter((p) => !p.dead && !p.captive && log.b.teams[p.team]!.side === 0 && Math.hypot(p.pos.x - z.x, p.pos.z - z.z) < z.r).length : 0;
};
