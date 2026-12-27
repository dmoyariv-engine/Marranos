import { describe, expect, it } from 'vitest';
import { AiDriver } from '../src/ai/driver';
import { Nav } from '../src/ai/nav';
import { castFor, fill, MISSIONS, missionSetup, REGIONS, sampleSquad } from '../src/campaign';
import { PLAYABLE_NATIONS } from '../src/data/nations';
import { Chronicle } from '../src/game/chronicle';
import { Battle } from '../src/sim/battle';
import { MAP_H, MAP_W } from '../src/ui/trufalia';

const start = (m: (typeof MISSIONS)[number], difficulty = 1): Battle => {
  const { map, teams, opt } = missionSetup(m, castFor('espana', m.region, difficulty), sampleSquad(m.region, m.deploy), 7, 'ia');
  return new Battle(map, teams, opt);
};

describe('campaña', () => {
  it('tiene 27 misiones con nombre propio, repartidas por regiones y colocadas en el mapa', () => {
    expect(MISSIONS).toHaveLength(27);
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(27);
    for (const r of REGIONS) expect(MISSIONS.filter((m) => m.region === r.id).length).toBe(r.id === 6 ? 2 : 5);
    MISSIONS.forEach((m, i) => { if (i) expect(m.region).toBeGreaterThanOrEqual(MISSIONS[i - 1]!.region); expect(m.at[0]).toBeGreaterThan(40); expect(m.at[0]).toBeLessThan(MAP_W - 40); expect(m.at[1]).toBeGreaterThan(40); expect(m.at[1]).toBeLessThan(MAP_H - 40); });
    // Los números no se pisan: hacen falta 36 píxeles con el mapa a unos 780 de ancho.
    for (const a of MISSIONS) for (const b of MISSIONS) if (a !== b) expect(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]), `${a.id} y ${b.id}`).toBeGreaterThan(50);
  });

  it('siete rivales distintos para cada ejército y los lobos al final', () => {
    for (const n of PLAYABLE_NATIONS) {
      const foes = [1, 2, 3, 4, 5].map((r) => castFor(n, r, 1));
      expect(new Set(foes.map((c) => c.foe)).size).toBe(5);
      for (const c of foes) { expect(c.foe).not.toBe(n); expect(c.foe2).not.toBe(n); expect(c.foe2).not.toBe(c.foe); }
      expect(castFor(n, 6, 1).foe).toBe('lobos');
    }
  });

  it('los textos no dejan huecos sin rellenar', () => {
    for (const m of MISSIONS) {
      const c = castFor('mexico', m.region, 1);
      const all = [m.hook, ...m.brief, ...m.goals.map((g) => g.text), ...m.talk.map((t) => t[1]), ...m.news, m.challenge.text, ...(m.triggers?.(c) ?? []).flatMap((t) => t.run.map((r) => (r.do === 'mensaje' ? r.text : '')))];
      for (const t of all) expect(fill(t, c), m.id).not.toMatch(/[{}]|undefined/);
    }
  });

  for (const m of MISSIONS) {
    it(`${m.id}: todo existe, se pisa suelo firme y se puede llegar a todas partes`, () => {
      const b = start(m), nav = new Nav(b);
      const tags = new Set([...b.structures.map((s) => s.tag), ...b.vehicles.map((v) => v.tag), ...b.pigs.map((p) => p.tag), ...b.crates.map((c) => c.tag)]);
      const later = new Set<string>(), ids = new Set(m.goals.map((g) => g.id));
      const events = m.triggers?.(castFor('espana', m.region, 1)) ?? [];
      for (const t of events) for (const r of t.run) { if (r.do === 'refuerzos') for (const p of r.pigs) if (p.tag) later.add(p.tag); if (r.do === 'caja' && r.crate.tag) later.add(r.crate.tag); if (r.do === 'objetivo') expect(ids).toContain(r.id); }
      for (const g of m.goals) {
        if ('tag' in g && g.tag) expect(tags.has(g.tag) || later.has(g.tag), `${m.id}: ${g.tag}`).toBe(true);
        if (g.kind === 'llegar') expect(b.zones.map((z) => z.id)).toContain(g.zone);
      }
      for (const { when } of events) {
        if ('tag' in when) expect(tags.has(when.tag) || later.has(when.tag), `${m.id}: ${when.tag}`).toBe(true);
        if (when.on === 'zona') expect(b.zones.map((z) => z.id)).toContain(when.zone);
        if (when.on === 'objetivo') expect(ids).toContain(when.id);
      }
      for (const p of b.pigs) if (p.vehicle < 0) { expect(p.pos.y, `${m.id}: ${p.name} en el agua`).toBeGreaterThan(b.terrain.water - 0.6); expect(b.terrain.inside(p.pos.x, p.pos.z, 1)).toBe(true); }

      // Desde la salida se llega andando (o nadando) a cada caja, zona, objetivo y enemigo a ras de suelo.
      nav.refresh(0, 0);
      const s = b.pigs[0]!, r = nav.flood(s.pos.x, s.pos.z, 900);
      const reach = (x: number, z: number, R: number): boolean => { for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (r.cost[nav.cell(x + i, z + j)]! < Infinity) return true; return false; };
      for (const z of b.zones) expect(reach(z.x, z.z, 2), `${m.id}: zona ${z.id}`).toBe(true);
      for (const v of b.vehicles) expect(reach(v.pos.x, v.pos.z, 3), `${m.id}: vehículo ${v.kind}`).toBe(true);
      for (const c of b.crates) if (c.pos.y < b.terrain.heightAt(c.pos.x, c.pos.z) + 2.5) expect(reach(c.pos.x, c.pos.z, 2), `${m.id}: caja en ${c.pos.x},${c.pos.z}`).toBe(true);
      for (const q of b.director.marks()) if (q.kind !== 'romper' && q.y < b.terrain.heightAt(q.x, q.z) + 2.5) expect(reach(q.x, q.z, 3), `${m.id}: ${q.kind} en ${q.x},${q.z}`).toBe(true);
    });
  }

  it('la IA termina la primera misión y la crónica sabe quién ha ganado', () => {
    const b = start(MISSIONS[0]!), log = new Chronicle(b), ai = new AiDriver(b, 3);
    ai.budget = Infinity;
    while (b.phase !== 'fin' && b.round <= 30) { b.step(ai.step()); for (const e of b.events) log.on(e); b.events.length = 0; }
    expect(b.phase).toBe('fin');
    expect(log.won(0)).toBe(b.winner === 0);
  });
});
