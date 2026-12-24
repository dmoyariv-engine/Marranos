import { describe, expect, it } from 'vitest';
import { dirToYaw } from '../src/core/math';
import { WEAPON_IDS, weapon } from '../src/data/weapons';
import { speedFor, trace } from '../src/sim/ballistics';
import { G } from '../src/sim/battle';
import { explode, hurtPig } from '../src/sim/combat';
import { spawnProjectile } from '../src/sim/projectiles';
import { field, run, still, toControl } from './helpers';

describe('turnos', () => {
  it('alternan los bandos y no repiten marrano', () => {
    const two = [{ cls: 'recluta', trait: null, x: 0, z: 10 }, { cls: 'recluta', trait: null, x: 4, z: 10 }] as const;
    const b = field([...two], [{ cls: 'recluta', trait: null, x: 0, z: -10 }, { cls: 'recluta', trait: null, x: 4, z: -10 }]);
    const seen: [number, number][] = [];
    for (let i = 0; i < 6; i++) {
      toControl(b);
      seen.push([b.team, b.active]);
      expect(b.command({ c: 'fin' })).toBe(true);
      run(b, 8, null, () => b.phase === 'inicio');
    }
    expect(seen.map((s) => s[0])).toEqual([0, 1, 0, 1, 0, 1]);
    expect(seen[0]![1]).not.toBe(seen[2]![1]);
    expect(seen[0]![1]).toBe(seen[4]![1]);
    // Seis turnos de dos bandos son tres rondas: ya ha empezado la cuarta.
    expect(b.round).toBe(4);
  });

  it('el reloj no corre hasta la primera acción', () => {
    const b = field();
    toControl(b);
    run(b, 2, still());
    expect(b.clock).toBe(30);
    run(b, 1, still({ mx: 1 }));
    expect(b.clock).toBeLessThan(29.1);
  });

  it('se elige marrano solo antes de moverse', () => {
    const b = field([{ cls: 'recluta', trait: null, x: 0, z: 10 }, { cls: 'recluta', trait: null, x: 4, z: 10 }]);
    toControl(b);
    const first = b.active;
    expect(b.command({ c: 'cambia', dir: 1 })).toBe(true);
    expect(b.active).not.toBe(first);
    run(b, 0.5, still({ mz: 1 }));
    expect(b.command({ c: 'cambia', dir: 1 })).toBe(false);
  });

  it('un disparo gasta el ataque y da paso a la retirada', () => {
    const b = field([{ cls: 'recluta', trait: null, x: 0, z: 3 }], [{ cls: 'recluta', trait: null, x: 0, z: -5 }]);
    toControl(b);
    b.command({ c: 'arma', id: 'fusil' });
    run(b, 0.1, still());
    const ev = run(b, 3, still({ fire: true, pitch: -0.03 }), () => b.phase === 'retirada');
    expect(ev.some((e) => e.t === 'bala' && e.hit === 'cerdo')).toBe(true);
    expect(b.pigs[1]!.hp).toBeLessThan(50);
    expect(b.usable(b.pigs[0]!, 'fusil')).toBe(false);
  });
});

describe('física', () => {
  it('camina, choca con los muros y salta', () => {
    const b = field(undefined, undefined, {}, (m) => m.put('muro_alto', 0, 5, 0));
    toControl(b);
    run(b, 4, still({ mz: -1 }));
    expect(b.pigs[0]!.pos.z).toBeGreaterThan(5.5);
    const ev = run(b, 1, still({ jump: true }));
    expect(ev.filter((e) => e.t === 'salto').length).toBe(1);
  });

  it('quien cae al agua honda nada, pierde vida y sale', () => {
    const b = field([{ cls: 'recluta', trait: null, x: 0, z: 20 }], undefined, {}, (m) => m.lake(0, 0, 9, 3, 0));
    const p = b.pigs[1]!;
    p.pos.x = 0; p.pos.z = 0; p.pos.y = 1; p.onGround = false; p.state = 'aire'; p.restKey = -1;
    const ev = run(b, 12, null);
    expect(ev.some((e) => e.t === 'chapoteo')).toBe(true);
    expect(p.hp).toBeLessThan(50);
    expect(p.dead).toBe(false);
    expect(p.state).toBe('pie');
  });

  it('de una poza de paredes empinadas también se sale, y pronto', () => {
    // Antes hacía pie en el talud, resbalaba y volvía a caer: la partida se quedaba esperándolo.
    const b = field([{ cls: 'recluta', trait: null, x: 0, z: 24 }], undefined, {}, (m) => m.each((h, x, z) => (Math.hypot(x, z) < 6 ? -2.5 : h)));
    const p = b.pigs[1]!;
    p.pos.x = 0; p.pos.z = 0; p.pos.y = 0.5; p.onGround = false; p.state = 'aire'; p.restKey = -1;
    run(b, 9, null, () => p.state === 'pie');
    run(b, 1.5, null);
    expect(p.dead).toBe(false);
    expect(p.state).toBe('pie');
    expect(p.pos.y).toBeGreaterThan(b.terrain.water - 0.35);
    expect(b.settled()).toBe(true);
  });

  it('a nado se trepa a un muelle, pero no atravesándolo desde abajo', () => {
    const b = field([{ cls: 'recluta', trait: null, x: 0, z: 24 }], undefined, {}, (m) => m.each((_h, x, z) => (Math.abs(x) < 14 && Math.abs(z) < 14 ? -3 : 2)).put('muelle', 0, 0, 0, { y: 0.2 }));
    toControl(b);
    const p = b.pigs[0]!, dip = (z: number): void => { p.pos.x = 0; p.pos.z = z; p.pos.y = -0.8; p.vel.x = 0; p.vel.y = 0; p.vel.z = 0; p.onGround = false; p.state = 'aire'; p.restKey = -1; };
    dip(5);
    run(b, 0.3, still());
    expect(p.state).toBe('nadando');
    run(b, 5, still({ mz: -1 }), () => p.state === 'pie');
    run(b, 0.2, still());
    expect(p.state).toBe('pie');
    expect(p.pos.y).toBeGreaterThan(b.terrain.water + 0.2);
    expect(Math.abs(p.pos.z)).toBeLessThan(1.6);
    dip(0);
    run(b, 0.7, still({ mx: 1 }));
    expect(p.state).toBe('nadando');
  });

  it('fuera del tablero se cae al vacío', () => {
    const b = field();
    const p = b.pigs[1]!;
    p.pos.x = 33; p.pos.y = 6; p.onGround = false; p.state = 'volando'; p.restKey = -1;
    const ev = run(b, 6, null);
    expect(p.dead).toBe(true);
    expect(ev.some((e) => e.t === 'muere' && e.cause === 'vacio')).toBe(true);
  });
});

describe('vehículos', () => {
  it('dos tanques que se tocan pueden separarse', () => {
    const b = field([{ cls: 'recluta', trait: null, inVehicle: 'mio' }], [{ cls: 'recluta', trait: null, inVehicle: 'suyo' }], {}, (m) => m.vehicle('tanque', 0, 6, 0, 'mio').vehicle('tanque', 0, -8, 0, 'suyo'));
    toControl(b);
    const v = b.vehicles[b.pigs[b.active]!.vehicle]!, w = b.vehicles.find((q) => q !== v)!;
    // Pegados por el morro, como tras un choque o un giro.
    w.pos.x = v.pos.x; w.pos.z = v.pos.z - 2.6;
    b.solids.move(w.solid, w.pos.x, w.pos.y, w.pos.z, w.yaw);
    const from = v.pos.z;
    run(b, 1.5, still({ mz: -1 }));
    expect(v.pos.z).toBeGreaterThan(from - 0.8);
    const at = v.pos.z;
    run(b, 4, still({ mz: 1 }));
    expect(v.pos.z).toBeGreaterThan(at + 3);
  });
});

describe('daño', () => {
  it('disminuye con la distancia y un muro protege', () => {
    const open = field([{ cls: 'recluta', trait: null, x: 0, z: 2.6 }], [{ cls: 'recluta', trait: null, x: 0, z: -1.2 }]);
    explode(open, { x: 0, y: 2.2, z: 0, def: { dmg: 40, r: 4, knock: 6 }, by: -1, cause: 'explosion' });
    expect(open.pigs[1]!.hp).toBeLessThan(open.pigs[0]!.hp);
    expect(open.pigs[0]!.hp).toBeLessThan(50);
    const wall = field([{ cls: 'recluta', trait: null, x: 0, z: 2.6 }], [{ cls: 'recluta', trait: null, x: 0, z: -1.2 }], {}, (m) => m.put('bunker', 0, 14, 0).put('muro_alto', 0, 1.3, 0));
    explode(wall, { x: 0, y: 2.2, z: 0, def: { dmg: 40, r: 4, knock: 6 }, by: -1, cause: 'explosion' });
    expect(wall.pigs[0]!.hp).toBeGreaterThan(open.pigs[0]!.hp);
  });

  it('los barriles explotan en cadena', () => {
    const b = field(undefined, undefined, {}, (m) => m.put('barril', 0, 0, 0).put('barril', 2.5, 0, 0).put('barril', 5, 0, 0));
    explode(b, { x: -1, y: 2.3, z: 0, def: { dmg: 30, r: 2, knock: 3 }, by: 0, cause: 'explosion' });
    const ev = run(b, 3, null);
    expect(ev.filter((e) => e.t === 'explosion').length).toBe(4);
    expect(b.structures.every((s) => s.dead)).toBe(true);
  });

  it('el veneno dura y se cura', () => {
    const b = field();
    const p = b.pigs[0]!;
    p.poison = 4;
    toControl(b);
    expect(p.hp).toBe(42);
    b.heal(p, 10, null);
    expect(p.poison).toBe(0);
    expect(p.hp).toBe(50);
  });

  it('dormir quita turnos y un golpe despierta', () => {
    const b = field([{ cls: 'recluta', trait: null, x: 0, z: 10 }, { cls: 'recluta', trait: null, x: 5, z: 10 }]);
    b.pigs[0]!.sleep = 2;
    toControl(b);
    expect(b.active).toBe(1);
    hurtPig(b, b.pigs[0]!, 5, { by: -1, cause: 'golpe' });
    expect(b.pigs[0]!.sleep).toBe(0);
  });

  it('al morir revienta y daña alrededor', () => {
    const b = field([{ cls: 'recluta', trait: null, x: 0, z: 10 }, { cls: 'recluta', trait: null, x: 1.2, z: 10 }, { cls: 'recluta', trait: null, x: 20, z: 10 }]);
    toControl(b);
    hurtPig(b, b.pigs[1]!, 999, { by: -1, cause: 'bala' });
    b.command({ c: 'fin' });
    const ev = run(b, 8, null, () => b.pigs[1]!.dead && b.phase === 'entre');
    expect(ev.some((e) => e.t === 'agoniza')).toBe(true);
    expect(b.pigs[0]!.hp).toBeLessThan(50);
  });
});

describe('balística', () => {
  it('la trayectoria prevista coincide con la real', () => {
    const b = field();
    b.wind = { x: 1.5, y: 0, z: -0.6 };
    for (const id of ['bazuca', 'granada', 'queso', 'mortero'] as const) {
      const u = weapon(id).use;
      if (u.kind !== 'throw' && u.kind !== 'launch') throw new Error(id);
      const o = { x: 0, y: 3.2, z: 9 }, v = { x: 2, y: 9, z: -9 };
      const want = trace(b, u.proj, o, v, 0, 12, false);
      const q = spawnProjectile(b, u.proj, o, v, { owner: 0, team: 0, weapon: id, main: true });
      const ev = run(b, 12, null, () => q.dead);
      const boom = ev.find((e) => e.t === 'explosion');
      expect(boom, id).toBeDefined();
      if (boom?.t === 'explosion') expect(Math.hypot(boom.x - want.end.x, boom.z - want.end.z), id).toBeLessThan(id === 'queso' ? 1.5 : 0.7);
    }
  });

  it('la fórmula de velocidad acierta en vacío', () => {
    const b = field();
    const def = { model: '', speed: 30 };
    const s = speedFor(14, -0.9, 0.8, G);
    const yaw = dirToYaw(0, -1);
    expect(yaw).toBeCloseTo(0);
    const tr = trace(b, def, { x: 0, y: 3, z: 10 }, { x: 0, y: Math.sin(0.8) * s, z: -Math.cos(0.8) * s }, -1, 9);
    expect(tr.end.z).toBeCloseTo(-4, 0);
  });
});

describe('arsenal', () => {
  it('ninguna arma cuelga la partida', () => {
    for (const id of WEAPON_IDS) {
      const b = field(
        [{ cls: 'recluta', trait: null, x: 0, z: 6, inv: { [id]: 2 } }, { cls: 'recluta', trait: null, x: 3, z: 9 }],
        [{ cls: 'recluta', trait: null, x: 0, z: 4.6, hp: 300 }, { cls: 'recluta', trait: null, x: 0, z: -12, hp: 300 }],
      );
      toControl(b);
      expect(b.active, id).toBe(0);
      expect(b.command({ c: 'arma', id }), id).toBe(true);
      run(b, 0.2, still({ pitch: 0.4 }));
      const u = weapon(id).use;
      if (u.kind === 'strike' || u.kind === 'warp') expect(b.command({ c: 'blanco', x: 0, z: -12, yaw: 0 }), id).toBe(true);
      let t = 0;
      const ev = run(b, 60, () => { t++; return still({ pitch: 0.4, fire: t < 45 }); }, () => b.turn > 1 || b.phase === 'fin');
      if (weapon(id).free) { b.command({ c: 'fin' }); run(b, 30, null, () => b.turn > 1 || b.phase === 'fin'); }
      expect(b.turn > 1 || b.phase === 'fin', id).toBe(true);
      if (u.kind !== 'skip' && u.kind !== 'jet') expect(ev.some((e) => ['disparo', 'avion', 'golpe'].includes(e.t)), id).toBe(true);
    }
  });
});
