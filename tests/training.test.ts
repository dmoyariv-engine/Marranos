import { describe, expect, it } from 'vitest';
import { field, LESSONS, newGrade, trainingSpec } from '../src/campaign/training';
import { Battle, DT } from '../src/sim/battle';
import type { GameEvent, Intent } from '../src/sim/types';
import type { WeaponId } from '../src/data/weapons';

/** Pone al recluta en un sitio y le hace disparar con un ángulo y una fuerza. */
const shoot = (x: number, z: number, w: WeaponId, tx: number, tz: number, pitch: number | null, power = 1, ty = 1): { b: Battle; ev: GameEvent[] } => {
  const { map, teams, opt } = trainingSpec('espana', newGrade()).make(), b = new Battle(map, teams, opt), ev: GameEvent[] = [];
  const step = (i: Intent | null): void => { b.step(i); ev.push(...b.events); b.events = []; };
  const idle = (): Intent => ({ mx: 0, mz: 0, yaw: b.aimYaw, pitch: b.aimPitch, jump: false, fire: false });
  while (b.phase !== 'control') step(null);
  const p = b.activePig!; p.pos.x = x; p.pos.z = z; p.pos.y = b.floorAt(x, z); p.inv[w] = -1; b.command({ c: 'arma', id: w });
  const yaw = Math.atan2(-(tx - x), -(tz - z)), aim = pitch ?? Math.atan2(b.terrain.heightAt(tx, tz) + ty - p.pos.y - 1, Math.hypot(tx - x, tz - z));
  for (let i = 0; i < 30; i++) step({ ...idle(), yaw, pitch: aim });
  let n = 0; do step({ ...idle(), yaw, pitch: aim, fire: true }); while (b.charging && b.charge < power && n++ < 200);
  for (let t = 0; t < 8 / DT && (b.phase as string) !== 'inicio'; t++) step({ ...idle(), yaw, pitch: aim });
  return { b, ev };
};
const down = (b: Battle, tag: string): number => b.structures.filter((s) => s.tag === tag && s.dead).length;

describe('instrucción', () => {
  it('el campo tiene todo lo que piden los ejercicios', () => {
    const m = field();
    for (const l of LESSONS) if (l.zone) expect(m.zones.some((z) => z.id === l.zone), l.id).toBe(true);
    for (const t of ['mono', 'paja', 'patio', 'polvorin', 'casa']) expect(m.props.some((p) => p.tag === t), t).toBe(true);
    expect(m.vehicles).toHaveLength(1);
  });
  it('el espantapájaros cae de un tiro', () => { expect(down(shoot(0.5, 13, 'fusil', -7.5, 3, null).b, 'mono')).toBe(1); });
  it('la bazuca llega a la casa de paja', () => { expect([0.6, 0.7, 0.8, 0.9].some((k) => down(shoot(0.5, 13, 'bazuca', 12, -9, 0.25, k).b, 'paja') === 1)).toBe(true); });
  it('la granada pasa por encima de la tapia', () => { expect([0.6, 0.68, 0.76, 0.84].some((k) => down(shoot(-10, 1, 'granada', -11, -13, 0.95, k).b, 'patio') > 0)).toBe(true); });
  it('el tanque alcanza la casa de madera', () => {
    const hit = [0.7, 0.78, 0.86, 0.94].some((k) => {
      const { map, teams, opt } = trainingSpec('espana', newGrade()).make(), b = new Battle(map, teams, opt), idle = (o: Partial<Intent> = {}): Intent => ({ mx: 0, mz: 0, yaw: b.aimYaw, pitch: 0.24, jump: false, fire: false, ...o });
      while (b.phase !== 'control') { b.step(null); b.events = []; }
      const v = b.vehicles[0]!, p = b.activePig!; p.pos.x = v.pos.x + 2.2; p.pos.z = v.pos.z; p.pos.y = b.floorAt(p.pos.x, p.pos.z); expect(b.command({ c: 'vehiculo' })).toBe(true);
      const yaw = Math.atan2(v.pos.x + 14, v.pos.z + 29);
      for (let i = 0; i < 300; i++) b.step(idle({ yaw }));
      do b.step(idle({ yaw, fire: true })); while (b.charging && b.charge < k);
      for (let t = 0; t < 8 / DT && (b.phase as string) !== 'inicio'; t++) b.step(idle({ yaw }));
      return down(b, 'casa') === 1;
    });
    expect(hit).toBe(true);
  });
  it('la clase no se acaba sola mientras no llegue el examen', () => {
    const { b, ev } = shoot(0.5, 13, 'fusil', 20, 20, 0);
    expect(ev.some((e) => e.t === 'fin')).toBe(false); expect(b.winner).toBe(null); expect(b.activeTeam!.id).toBe(0);
  });
});
