import { beforeEach, describe, expect, it } from 'vitest';
import { missionSetup, MISSIONS } from '../src/campaign';
import { Rng } from '../src/core/rng';
import { CLASS_IDS, CLASSES } from '../src/data/classes';
import { PLAYABLE_NATIONS } from '../src/data/nations';
import { castOf, canPromote, currentCareer, demote, doneCount, dropCareer, earned, finished, frontier, isOpen, loadCareer, medals, medalsOf, newCareer, nextMission, pathCost, promote, reckon, refund, regionOpen, saveCareer, settle, SQUAD, squadSetup, SQUADS, suggest, summary, type Career } from '../src/game/career';
import { Chronicle } from '../src/game/chronicle';
import { pack, unpack } from '../src/game/storage';
import { Battle } from '../src/sim/battle';

/** Termina una misión a la fuerza: `down` marranos propios caídos y todos los enemigos fuera de juego. */
function play(c: Career, id: string, win: boolean, down = 0): ReturnType<typeof settle> {
  const m = MISSIONS.find((q) => q.id === id)!, s = missionSetup(m, castOf(c, m.region), squadSetup(suggest(c, m.deploy)), 7), b = new Battle(s.map, s.teams, s.opt), log = new Chronicle(b);
  const mine = b.pigs.filter((p) => p.ref);
  mine.slice(0, down).forEach((p) => { p.dead = true; p.cause = 'explosion'; });
  if (mine[down]) { mine[down]!.stats.kills = 2; mine[down]!.stats.dmg = 80; }
  b.winner = win ? 0 : 1;
  return settle(c, m, log, new Rng(3));
}

describe('carrera de campaña', () => {
  beforeEach(() => { for (const n of PLAYABLE_NATIONS) dropCareer(n); });

  it('empieza con ocho reclutas de nombre y rasgo distintos', () => {
    for (const n of PLAYABLE_NATIONS) {
      const c = newCareer(n, 1, false, '', 5);
      expect(c.pigs).toHaveLength(SQUAD);
      expect(new Set(c.pigs.map((p) => p.name)).size).toBe(SQUAD); expect(new Set(c.pigs.map((p) => p.trait)).size).toBe(SQUAD);
      expect(c.pigs.every((p) => p.cls === 'recluta')).toBe(true); expect(SQUADS[n]).toContain(c.squad);
      expect(medals(c)).toBe(0); expect(nextMission(c)!.id).toBe('aperitivo');
    }
  });

  it('se puede llegar de la primera misión a la última ganándolas en el orden que propone', () => {
    const c = newCareer('espana', 1, false, 'Los Siestas', 1);
    let n = 0;
    while (nextMission(c)) { const m = nextMission(c)!; expect(isOpen(c, m)).toBe(true); play(c, m.id, true); if (++n > 40) break; }
    expect(n).toBe(MISSIONS.length); expect(finished(c)).toBe(true); expect(doneCount(c)).toBe(27); expect(earned(c)).toBeGreaterThanOrEqual(54); expect(summary(c)).toContain('terminada');
  });

  it('dentro de una región se elige, pero la última pide casi todas las demás', () => {
    const c = newCareer('italia', 1, false, 'I Prosciutti', 2), open = (): string[] => MISSIONS.filter((m) => isOpen(c, m)).map((m) => m.id);
    expect(open()).toEqual(['aperitivo']);
    play(c, 'aperitivo', true); expect(open()).toEqual(['aperitivo', 'puente', 'siesta', 'cocinero']);
    play(c, 'siesta', true); expect(open()).not.toContain('polvorin');
    play(c, 'cocinero', true); expect(open()).toContain('polvorin'); expect(regionOpen(c, 2)).toBe(false);
    const o = play(c, 'polvorin', true); expect(o.region).toBe(1); expect(frontier(c)).toBe(2); expect(open()).toContain('panceta'); expect(open()).toContain('puente');
  });

  it('reparte medallas una sola vez y permite volver a por las que faltan', () => {
    const c = newCareer('usa', 1, false, 'The Ribs', 3);
    let o = play(c, 'aperitivo', true, 1); expect(o.gains.win).toBe(true); expect(o.gains.clean).toBe(false); const first = medals(c);
    o = play(c, 'aperitivo', true); expect(o.gains.win).toBe(false); expect(o.gains.clean).toBe(true); expect(medals(c)).toBe(first + 1);
    o = play(c, 'aperitivo', true); expect(o.gains.clean).toBe(false); expect(medals(c)).toBe(first + 1);
    expect(medalsOf(c.done.aperitivo)).toBe(first + 1);
  });

  it('manda a la bodega a los caídos y los devuelve a la misión siguiente', () => {
    const c = newCareer('rusia', 1, false, 'Los Bajo Cero', 4), o = play(c, 'aperitivo', true, 2);
    expect(o.fell).toHaveLength(2); expect(c.pigs).toHaveLength(SQUAD); expect(c.pigs.filter((p) => p.rest)).toHaveLength(2); expect(c.fallen.every((f) => !f.gone)).toBe(true);
    const hurt = c.pigs.find((p) => p.rest)!; expect(squadSetup([hurt])[0]!.hp).toBe(Math.round(CLASSES[hurt.cls].hp / 2)); expect(suggest(c, 5)).not.toContain(hurt);
    play(c, 'puente', true); expect(c.pigs.some((p) => p.rest)).toBe(false);
  });

  it('perder no deja heridos ni medallas', () => {
    const c = newCareer('mexico', 1, false, 'Salsa Brava', 4), o = play(c, 'aperitivo', false, 3);
    expect(o.won).toBe(false); expect(c.done).toEqual({}); expect(c.pigs.some((p) => p.rest)).toBe(false); expect(c.fallen).toHaveLength(0); expect(c.tries).toBe(1);
  });

  it('con muerte definitiva se pierden también en la derrota, y llegan reclutas nuevos', () => {
    const c = newCareer('francia', 1, true, 'Quesos Libres', 6), ids = suggest(c, 5).slice(0, 3).map((p) => p.id), o = play(c, 'aperitivo', false, 3);
    expect(o.fell.map((p) => p.id)).toEqual(ids); expect(c.pigs).toHaveLength(SQUAD); expect(c.pigs.some((p) => ids.includes(p.id))).toBe(false); expect(o.fresh).toHaveLength(3); expect(c.fallen.every((f) => f.gone)).toBe(true);
    // Aunque caiga un ejército entero, no se repite nombre.
    for (let i = 0; i < 12; i++) play(c, 'aperitivo', false, 5);
    const all = [...c.pigs.map((p) => p.name), ...c.fallen.map((f) => f.name)]; expect(new Set(all).size).toBe(all.length);
  });

  it('una batalla abandonada con muerte definitiva también pasa factura', () => {
    const c = newCareer('espana', 1, true, 'Los Siestas', 11), id = c.pigs[2]!.id;
    c.limbo.push({ id, mission: 'puente', cause: 'agua', kills: 1 }); saveCareer(c);
    const d = loadCareer('espana')!, o = reckon(d, new Rng(1));
    expect(o.fell).toHaveLength(1); expect(o.fresh).toHaveLength(1); expect(d.limbo).toHaveLength(0); expect(d.pigs).toHaveLength(SQUAD); expect(d.pigs.some((p) => p.id === id)).toBe(false); expect(d.fallen[0]).toMatchObject({ mission: 'puente', kills: 1, gone: true });
  });

  it('asciende pagando, no se salta rangos y devuelve casi todo al volver a recluta', () => {
    const c = newCareer('alemania', 1, false, 'Los Puntuales', 7), p = c.pigs[0]!;
    expect(canPromote(c, p)).toBe(false); expect(promote(c, p, 'artillero')).toBe(false);
    for (const id of ['aperitivo', 'puente', 'siesta', 'cocinero', 'polvorin', 'panceta', 'faro', 'percebes', 'regata']) play(c, id, true);
    const n = medals(c); expect(n).toBeGreaterThanOrEqual(18);
    expect(promote(c, p, 'bombardero')).toBe(false); expect(promote(c, p, 'artillero')).toBe(true); expect(promote(c, p, 'medico')).toBe(false);
    for (const k of ['bombardero', 'pirotecnico', 'comando', 'heroe', 'pata_negra'] as const) expect(promote(c, p, k)).toBe(true);
    expect(n - medals(c)).toBe(pathCost('pata_negra')); expect(canPromote(c, p)).toBe(false);
    expect(refund(p)).toBe(pathCost('pata_negra') - 1); demote(c, p); expect(p.cls).toBe('recluta'); expect(medals(c)).toBe(n - 1);
  });

  it('todas las clases tienen un camino desde recluta', () => { for (const id of CLASS_IDS) if (id !== 'jefe' && id !== 'recluta') expect(pathCost(id)).toBeGreaterThan(0); });

  it('guarda una campaña por ejército y sobrevive al viaje en código', () => {
    const a = newCareer('espana', 1, false, 'Ñandúes con mortero', 8), z = newCareer('italia', 2, true, 'I Prosciutti', 9);
    play(a, 'aperitivo', true); saveCareer(a); saveCareer(z);
    expect(currentCareer()!.nation).toBe('italia'); expect(loadCareer('espana')).toEqual(a);
    expect(unpack<Career>(pack(a))).toEqual(a);
    dropCareer('italia'); expect(currentCareer()).toBeNull(); expect(loadCareer('italia')).toBeNull(); expect(loadCareer('espana')).not.toBeNull();
  });
});
