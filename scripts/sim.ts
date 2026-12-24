/** Partidas completas de la IA contra sí misma, sin gráficos: `npm run sim -- [partidas] [semilla]`. */
import { AiDriver } from '../src/ai/driver';
import { Rng } from '../src/core/rng';
import { CLASS_IDS, type ClassId } from '../src/data/classes';
import { PLAYABLE_NATIONS } from '../src/data/nations';
import { encodeMap, generateMap, randomSettings } from '../src/maps/generator';
import { Battle } from '../src/sim/battle';
import type { Difficulty, ModeId } from '../src/sim/types';

const count = Number(process.argv[2] ?? 10);
const seed0 = Number(process.argv[3] ?? 1);
const verbose = process.argv.includes('-v');
const wins = [0, 0, 0, 0, 0];
const use = new Map<string, { n: number; dmg: number }>();
const deaths = new Map<string, number>();
const ends = new Map<string, number>();
let turnsAll = 0, secsAll = 0, wall = 0, slow = 0, idle = 0;

for (let g = 0; g < count; g++) {
  const rng = new Rng(seed0 * 1000 + g);
  const s = randomSettings(rng);
  const mode: ModeId = 'supervivencia';
  const map = generateMap(s, 2, mode);
  const nations = rng.shuffle([...PLAYABLE_NATIONS]);
  const pool = CLASS_IDS.filter((c) => c !== 'jefe') as ClassId[];
  const mk = () => Array.from({ length: 5 }, () => ({ cls: rng.pick(pool) }));
  const diff = rng.int(0, 3) as Difficulty;
  const b = new Battle(map, [
    { nation: nations[0]!, control: 'ia', difficulty: diff, side: 0, pigs: mk() },
    { nation: nations[1]!, control: 'ia', difficulty: diff, side: 1, pigs: mk() },
  ], { seed: seed0 * 7 + g, mode, turnTime: 45, crateRate: 0.2, maxRounds: 25 });
  const ai = new AiDriver(b, g + 5);
  ai.budget = Infinity;
  const t0 = performance.now();
  let shots = 0, lastShot: string | null = null, turnHadShot = false;
  while (b.phase !== 'fin' && b.time < 3600) {
    const w0 = performance.now();
    b.step(ai.step());
    const w = performance.now() - w0;
    if (w > slow) slow = w;
    for (const e of b.events) {
      if (e.t === 'turno') { if (b.turn > 1 && !turnHadShot) idle++; turnHadShot = false; lastShot = null; }
      if (e.t === 'disparo') { shots++; turnHadShot = true; lastShot = e.weapon; const u = use.get(e.weapon) ?? { n: 0, dmg: 0 }; u.n++; use.set(e.weapon, u); }
      if (e.t === 'avion') { turnHadShot = true; lastShot = e.kind; const u = use.get(e.kind) ?? { n: 0, dmg: 0 }; u.n++; use.set(e.kind, u); }
      if (e.t === 'dano' && lastShot && b.activePig && e.pig !== b.activePig.id) use.get(lastShot)!.dmg += b.allied(b.activePig, b.pigs[e.pig]!) ? -e.n : e.n;
      if (e.t === 'muere') deaths.set(e.cause, (deaths.get(e.cause) ?? 0) + 1);
    }
    b.events.length = 0;
    for (const p of b.pigs) if (!Number.isFinite(p.pos.x + p.pos.y + p.pos.z + p.hp)) throw new Error(`NaN en ${p.name} (${p.state}) partida ${g}`);
  }
  const ms = performance.now() - t0;
  wall += ms; turnsAll += b.turn; secsAll += b.time;
  const w = b.winner ?? -2;
  wins[w < 0 ? 4 : w] = (wins[w < 0 ? 4 : w] ?? 0) + 1;
  ends.set(b.director.reason || 'sin acabar', (ends.get(b.director.reason || 'sin acabar') ?? 0) + 1);
  if (verbose) console.log(`#${g} ${encodeMap(s)} ${map.biome}/${map.size} dif ${diff}: gana ${w} · ${b.turn} turnos · ronda ${b.round} · ${(b.time / 60).toFixed(1)} min · ${shots} tiros · ${(ms / 1000).toFixed(1)} s de cálculo`);
}
console.log(`${count} partidas: victorias ${wins.join('/')} (último: empate) · ${(turnsAll / count).toFixed(1)} turnos · ${(secsAll / count / 60).toFixed(1)} min de juego · ${(wall / count / 1000).toFixed(1)} s de cálculo · paso más lento ${slow.toFixed(0)} ms · turnos sin tiro ${(idle / turnsAll * 100).toFixed(0)} %`);
console.log('Muertes:', [...deaths].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · '));
console.log('Finales:', [...ends].map(([k, v]) => `${k} ${v}`).join(' · '));
console.log([...use].sort((a, b) => b[1].n - a[1].n).map(([k, v]) => `${k} ${v.n}×${(v.dmg / v.n).toFixed(0)}`).join(' · '));
