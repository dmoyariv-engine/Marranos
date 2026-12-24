import { describe, expect, it } from 'vitest';
import { v3 } from '../src/core/math';
import { Solids } from '../src/sim/solids';
import { Surf, Terrain } from '../src/sim/terrain';

const flat = (h = 2): Terrain => { const t = new Terrain(40, 0, 'vacio'); t.height.fill(h); return t; };

describe('terreno', () => {
  it('interpola igual que la malla dibujada', () => {
    const t = flat(0);
    t.height[t.idx(40, 40)] = 1;
    const x = t.vx(40), z = t.vx(40);
    expect(t.heightAt(x, z)).toBeCloseTo(1);
    expect(t.heightAt(x + 0.25, z)).toBeCloseTo(0.5);
    // La diagonal une (1,0) con (0,1): el centro del cuadro siguiente queda a cero.
    expect(t.heightAt(x + 0.25, z + 0.25)).toBeCloseTo(0);
  });

  it('abre cráteres, los limita y avisa del cambio', () => {
    const t = flat();
    const v = t.version;
    t.crater(0, 2, 0, 3, 1.5);
    expect(t.heightAt(0, 0)).toBeLessThan(0.8);
    expect(t.heightAt(8, 8)).toBe(2);
    expect(t.version).toBeGreaterThan(v);
    expect(t.dirty.length).toBe(1);
    for (let i = 0; i < 30; i++) t.crater(0, t.heightAt(0, 0), 0, 3, 1.5);
    expect(t.heightAt(0, 0)).toBeGreaterThanOrEqual(t.water - 3.3);
  });

  it('una explosión en el aire no excava', () => {
    const t = flat();
    t.crater(0, 12, 0, 3, 1.5, 0);
    expect(t.heightAt(0, 0)).toBe(2);
  });

  it('el suelo protegido aguanta', () => {
    const t = flat();
    t.hard.fill(255);
    t.crater(0, 2, 0, 3, 1.5);
    expect(t.heightAt(0, 0)).toBe(2);
  });

  it('el hielo se rompe y deja ver el fondo', () => {
    const t = flat(0.1);
    t.bed = new Float32Array(t.height.length).fill(-2);
    t.surf.fill(Surf.Hielo);
    t.crater(0, 0.1, 0, 2, 1);
    expect(t.heightAt(0, 0)).toBeCloseTo(-2);
    expect(t.heightAt(6, 0)).toBeCloseTo(0.1);
  });

  it('el rayo encuentra el suelo', () => {
    const t = flat();
    const h = t.raycast(v3(0, 10, 0), v3(0, -1, 0), 50)!;
    expect(h.y).toBeCloseTo(2, 1);
    expect(h.ny).toBeCloseTo(1, 3);
    expect(t.raycast(v3(0, 10, 0), v3(0, 1, 0), 50)).toBeNull();
  });
});

describe('sólidos', () => {
  const mk = () => {
    const s = new Solids();
    const box = s.add({ kind: 'caja', x: 0, y: 0, z: 0, hx: 2, hz: 1, h: 2, rise: 1, top: 'tejado', yaw: 0, owner: 7, pass: false, shootThrough: false });
    return { s, box };
  };
  it('se puede estar encima, y el tejado tiene forma', () => {
    const { s } = mk();
    expect(s.supportAt(0, 0, 10, 0)).toBeCloseTo(3);
    expect(s.supportAt(0, 0.99, 10, 0)).toBeCloseTo(2.01, 1);
    expect(s.supportAt(5, 5, 10, 0)).toBe(-Infinity);
  });
  it('empuja hacia fuera a quien se mete dentro', () => {
    const { s } = mk();
    const p = v3(1.9, 0, 0);
    s.push(p, 0.4, 1.3, 0.3);
    expect(p.x).toBeCloseTo(2.4, 3);
  });
  it('detiene los rayos y respeta el dueño ignorado', () => {
    const { s } = mk();
    const h = s.raycast(v3(-10, 1, 0), v3(1, 0, 0), 30)!;
    expect(h.t).toBeCloseTo(8, 3);
    expect(h.nx).toBeCloseTo(-1);
    expect(s.raycast(v3(-10, 1, 0), v3(1, 0, 0), 30, 7)).toBeNull();
    expect(s.raycast(v3(-10, 5, 0), v3(1, 0, 0), 30)).toBeNull();
  });
});
