import { MapBuilder } from '../src/maps/builder';
import { Battle, DT } from '../src/sim/battle';
import type { BattleOptions, GameEvent, Intent, PigSetup, TeamSetup } from '../src/sim/types';

export const still = (over: Partial<Intent> = {}): Intent => ({ mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, fire: false, ...over });

/** Campo llano con dos bandos humanos, para probar cosas concretas. */
export function field(
  a: PigSetup[] = [{ cls: 'recluta', trait: null, x: 0, z: 10 }], z: PigSetup[] = [{ cls: 'recluta', trait: null, x: 0, z: -10 }],
  opt: Partial<BattleOptions> = {}, build?: (b: MapBuilder) => void,
): Battle {
  const m = new MapBuilder({ id: 'prueba', name: 'Prueba', size: 64, biome: 'dehesa', seed: 5, wind: 0 });
  m.base(2);
  build?.(m);
  const teams: TeamSetup[] = [
    { nation: 'espana', control: 'humano', side: 0, pigs: a },
    { nation: 'francia', control: 'humano', side: 1, pigs: z },
  ];
  return new Battle(m.build(), teams, { seed: 3, mode: 'supervivencia', turnTime: 30, crateRate: 0, ...opt });
}

/** Avanza hasta que se cumpla algo o pasen los segundos indicados. Devuelve los sucesos. */
export function run(b: Battle, seconds: number, it: Intent | (() => Intent) | null = null, until?: () => boolean): GameEvent[] {
  const out: GameEvent[] = [];
  for (let i = 0; i < seconds / DT; i++) {
    b.step(typeof it === 'function' ? it() : it);
    out.push(...b.events);
    b.events.length = 0;
    if (until?.()) break;
  }
  return out;
}

export const toControl = (b: Battle): void => { run(b, 5, still(), () => b.phase === 'control'); };
