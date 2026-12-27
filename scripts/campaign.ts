/**
 * La IA juega las misiones de la campaña por los dos lados, sin gráficos.
 * `npx tsx scripts/campaign.ts [misiones separadas por comas | parte/total] [partidas] [dificultad]`
 */
import { AiDriver } from '../src/ai/driver';
import { castFor, missionSetup, MISSIONS, sampleSquad } from '../src/campaign';
import { Chronicle } from '../src/game/chronicle';
import { Battle } from '../src/sim/battle';

const which = process.argv[2] ?? '1/1', games = Number(process.argv[3] ?? 1), level = Number(process.argv[4] ?? 1), verbose = process.argv.includes('-v');
const [part, of] = which.includes('/') ? which.split('/').map(Number) as [number, number] : [0, 0];
const list = of ? MISSIONS.filter((_m, i) => i % of === part % of) : MISSIONS.filter((m) => which.split(',').includes(m.id));

for (const m of list) {
  let wins = 0, rounds = 0, lost = 0, medals = 0, secs = 0, calc = 0;
  const why = new Map<string, number>(), notes: string[] = [];
  for (let g = 0; g < games; g++) {
    const { map, teams, opt } = missionSetup(m, castFor('espana', m.region, level), sampleSquad(m.region, m.deploy), 100 + g * 17, 'ia');
    const b = new Battle(map, teams, opt), log = new Chronicle(b), ai = new AiDriver(b, g + 3);
    ai.budget = Infinity;
    const t0 = performance.now();
    while (b.phase !== 'fin' && b.round <= 30) {
      b.step(ai.step());
      for (const e of b.events) {
        log.on(e);
        if (verbose) {
          if (e.t === 'turno') notes.push(`· r${b.round} ${b.pigs[e.pig]!.name} (${e.team})`);
          if (e.t === 'muere') notes.push(`   † ${b.pigs[e.pig]!.name} (${b.pigs[e.pig]!.team}) ${e.cause} por ${b.pigs[e.by]?.name ?? '—'}`);
          if (e.t === 'objetivo') notes.push(`   objetivo ${e.id}: ${e.state}`);
          if (e.t === 'mensaje') notes.push(`   «${e.text}»`);
          if (e.t === 'disparo') notes.push(`   ${b.pigs[e.pig]!.name} usa ${e.weapon}`);
          if (e.t === 'rescate') notes.push(`   rescatado ${b.pigs[e.pig]!.name}`);
          if (e.t === 'estructura' && e.dead) notes.push(`   cae ${b.structures[e.id]!.prop} ${b.structures[e.id]!.tag}`);
        }
      }
      b.events.length = 0;
      for (const p of b.pigs) if (!Number.isFinite(p.pos.x + p.pos.y + p.pos.z + p.hp)) throw new Error(`NaN en ${p.name}, misión ${m.id}`);
    }
    calc += performance.now() - t0; secs += b.time; rounds += b.round;
    const won = b.winner === 0;
    if (won) { wins++; if (m.challenge.ok(log)) medals++; }
    lost += log.losses(0).length;
    const r = b.phase === 'fin' ? b.director.reason : 'sin acabar'; why.set(r, (why.get(r) ?? 0) + 1);
  }
  console.log(`${String(MISSIONS.indexOf(m) + 1).padStart(2)} ${m.id.padEnd(11)} gana ${wins}/${games} · rondas ${(rounds / games).toFixed(1)} · bajas ${(lost / games).toFixed(1)}/${m.deploy} · desafío ${medals} · ${(secs / games / 60).toFixed(1)} min · ${(calc / games / 1000).toFixed(1)} s · ${[...why].map(([k, v]) => `${v}× ${k}`).join(' | ')}`);
  if (verbose) console.log(notes.join('\n'));
}
