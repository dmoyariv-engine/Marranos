import { describe, expect, it } from 'vitest';
import { AiDriver } from '../src/ai/driver';
import { Rng } from '../src/core/rng';
import { decodeMap, encodeMap, generateMap, randomSettings } from '../src/maps/generator';
import { Battle } from '../src/sim/battle';

describe('generador de mapas', () => {
  it('el código de un mapa va y vuelve', () => {
    const rng = new Rng(9);
    for (let i = 0; i < 300; i++) {
      const s = randomSettings(rng);
      expect(decodeMap(encodeMap(s))).toEqual(s);
      expect(decodeMap(encodeMap(s).toLowerCase().replace('-', ' '))).toEqual(s);
    }
    expect(decodeMap('ZZZ-ZZZ-ZZZ')).toBeNull();
    expect(decodeMap('hola')).toBeNull();
  });

  it('el mismo código da el mismo mapa', () => {
    const s = randomSettings(new Rng(4));
    const a = generateMap(s), b = generateMap(s);
    expect(a.props).toEqual(b.props);
    expect([...a.terrain.height]).toEqual([...b.terrain.height]);
  });

  it('todos salen en tierra firme, con dos y con cuatro bandos', () => {
    const rng = new Rng(77);
    for (let i = 0; i < 24; i++) {
      const s = randomSettings(rng);
      const n = i % 3 === 0 ? 4 : 2;
      const map = generateMap(s, n);
      expect(map.spawns.length).toBe(n);
      const b = new Battle(map, Array.from({ length: n }, (_, k) => ({
        nation: 'espana' as const, control: 'ia' as const, side: k, pigs: Array.from({ length: 5 }, () => ({ cls: 'recluta' as const })),
      })), { seed: i, mode: 'supervivencia', turnTime: 45, crateRate: 0 });
      for (const p of b.pigs) {
        expect(b.terrain.waterDepth(p.pos.x, p.pos.z), encodeMap(s)).toBeLessThan(0.5);
        expect(b.solids.free(p.pos.x, p.pos.y, p.pos.z, 0.4, 1.3), encodeMap(s)).toBe(true);
      }
    }
  });
});

describe('IA contra IA', () => {
  const play = (seed: number): { b: Battle; log: string } => {
    const s = randomSettings(new Rng(seed));
    const b = new Battle(generateMap({ ...s, size: 0 }), [0, 1].map((k) => ({
      nation: k ? ('usa' as const) : ('rusia' as const), control: 'ia' as const, difficulty: 2 as const, side: k,
      pigs: [{ cls: 'bombardero' as const }, { cls: 'zapador' as const }, { cls: 'explorador' as const }],
    })), { seed, mode: 'supervivencia', turnTime: 45, crateRate: 0.3 });
    const ai = new AiDriver(b, seed);
    ai.budget = Infinity;
    const log: string[] = [];
    while (b.phase !== 'fin' && b.time < 3000) {
      b.step(ai.step());
      for (const e of b.events) if (e.t === 'explosion' || e.t === 'muere') log.push(`${e.t}${b.tick}:${e.x.toFixed(2)}`);
      b.events.length = 0;
    }
    return { b, log: log.join('|') };
  };
  it('las partidas terminan y se repiten igual con la misma semilla', () => {
    for (const seed of [3, 8]) {
      const x = play(seed), y = play(seed);
      expect(x.b.phase).toBe('fin');
      expect(x.log.length).toBeGreaterThan(20);
      expect(x.log).toBe(y.log);
    }
  });
});
