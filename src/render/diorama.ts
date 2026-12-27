import * as THREE from 'three';
import { clamp } from '../core/math';
import { Rng } from '../core/rng';
import type { ClassId } from '../data/classes';
import type { NationId } from '../data/nations';
import { weapon, type WeaponId } from '../data/weapons';
import { MapBuilder } from '../maps/builder';
import { Battle } from '../sim/battle';
import type { BattleMap, TeamSetup } from '../sim/types';
import { BattleView } from './battleView';
import { VRNG } from './fx';
import type { ActName } from './pig/actor';
import type { Stage } from './stage';

/** La Gran Trufa en su loma, con media humanidad porcina alrededor. */
function stageMap(): BattleMap {
  const b = new MapBuilder({ id: 'portada', name: 'La Gran Trufa', size: 96, seed: 20, biome: 'dehesa', sky: 'manana', edge: 'vacio', water: 0, wind: 2.4 });
  b.base(2.4).hills(2.2, 30, 3).hill(0, -3, 26, 2.6).flat(0, 0, 15, 4.6, 9);
  b.road([[-46, 24], [-24, 15], [-9, 11], [6, 13], [26, 20], [46, 18]], 1.9);
  b.scar(-13, 5, 2).scar(15, 8.5, 1.6).scar(-19, 14, 2.6);
  b.put('gran_trufa', 0, -3, 0);
  b.put('molino', -25, -17, 0.5).put('ermita', 30, -21, -0.5).put('casa_blanca', -33, -4, 1.1).put('casa_paja', 24, -6, -0.7);
  b.put('bandera', -11.5, 1.5, 0.4).put('bandera', 11.8, 2, -0.3).put('jamon_gigante', 20, -30, 0);
  b.row('sacos', -14.5, 7.6, -10.2, 9.4).row('sacos', 10.6, 9.2, 15, 7).row('valla', -20, 20, -8, 17, { skip: [2] }).row('valla', 12, 17.5, 26, 24, { skip: [1] });
  b.put('cajas', -9.8, 3.2, 0.3).put('barril', -11.2, 4.6).put('barril', 12.6, 5).put('fardo', 14.6, 3.4, 0.5).put('carro', 17, 13, 2.2).put('fardo', -16.5, 10.6, 0.2).put('cajas', 9.4, 3.4, 0.9);
  b.vehicle('tanque', -20, 6.5, -2.1);
  b.spawn(0, [[0, 9]]);
  // Sin árboles delante: en vertical la cámara se va muy atrás.
  b.nature(52, 26, 18, (x, z) => z < 9 || Math.abs(x) > 6 + z * 0.42);
  return b.build();
}

/** Quién posa, dónde y con qué. */
const CAST: { n: NationId; cls: ClassId; w: WeaponId; x: number; z: number; to: [number, number] }[] = [
  { n: 'espana', cls: 'heroe', w: 'sable', x: -0.75, z: 9.3, to: [0.6, 13] }, { n: 'britania', cls: 'francotirador', w: 'precision', x: 1.05, z: 9.1, to: [-0.4, 13] },
  { n: 'francia', cls: 'cirujano', w: 'cura', x: -2.35, z: 8.5, to: [0.5, 11] }, { n: 'alemania', cls: 'ingeniero', w: 'pala', x: 2.75, z: 8.5, to: [0, 11] },
  { n: 'usa', cls: 'husar', w: 'ametralladora', x: 4.3, z: 7.3, to: [1, 9.5] }, { n: 'rusia', cls: 'pirotecnico', w: 'bazuca', x: -3.7, z: 7, to: [-1, 9.5] },
  { n: 'italia', cls: 'paracaidista', w: 'escopeta', x: 0.2, z: 6.7, to: [0.5, 12] }, { n: 'mexico', cls: 'dinamitero', w: 'tnt', x: -1.75, z: 6.4, to: [0, 12] },
];
const ACTS: ActName[] = ['celebra', 'risa', 'saluda', 'senala', 'risa', 'lanza', 'come'];

/** Decorado vivo de la portada: nadie dispara, pero nadie se está quieto. */
export class Diorama {
  readonly view: BattleView;
  private readonly rng = new Rng(Date.now() & 0xffff);
  private act = 1.2; private boom = 5; private look = 2;
  private readonly gaze: (THREE.Vector3 | null)[] = [];

  constructor(private readonly stage: Stage) {
    const teams: TeamSetup[] = CAST.map((c, i) => ({ nation: c.n, control: 'ia', side: i, pigs: [{ cls: c.cls, x: c.x, z: c.z, yaw: Math.atan2(-(c.to[0] - c.x), -(c.to[1] - c.z)), extra: { [c.w]: 1 } }] }));
    const b = new Battle(stageMap(), teams, { seed: 7, mode: 'supervivencia', turnTime: 45, crateRate: 0 });
    b.events = [];
    for (const [i, c] of CAST.entries()) { const p = b.pigs[i]!; p.weapon = weapon(c.w) ? c.w : p.weapon; this.gaze[i] = null; }
    this.view = new BattleView(stage, b);
    this.view.gaze = (id) => this.gaze[id] ?? null;
    this.view.rig.go({ k: 'cine', f: (t, p, look) => {
      // En una pantalla alta hay que alejarse para que la trufa quepa de lado a lado.
      const as = stage.camera.aspect, a = Math.sin(t * 0.075) * 0.2 + 0.02, r = (as < 0.85 ? clamp(19.5 / as, 24, 41) : 20.5) + Math.sin(t * 0.05) * 0.9;
      p.set(Math.sin(a) * r, 7.3 + Math.sin(t * 0.09) * 0.4, -3 + Math.cos(a) * r + 2.6); look.set(0, 7.5, 0);
      return 40;
    } }, 0);
  }

  *build(): Generator<string, void> { yield* this.view.build(); }

  /** Deja sitio al menú: a la izquierda si la pantalla es ancha, abajo si es alta. */
  private frameUp(): void {
    const { w, h } = this.stage.size, wide = w / h > 0.85, cam = this.stage.camera;
    cam.setViewOffset(w, h, wide ? -w * 0.17 : 0, wide ? 0 : h * 0.2, w, h);
  }

  frame(dt: number): void {
    const { view, rng } = this, b = view.b;
    this.act -= dt; this.boom -= dt; this.look -= dt;
    if (this.act <= 0) { this.act = rng.range(0.7, 2); const s = view.slots[rng.int(0, CAST.length - 1)]!; s.a.play(rng.pick(ACTS)); s.a.say(rng.range(0.5, 1.4)); }
    if (this.look <= 0) {
      this.look = rng.range(0.9, 2.4);
      const i = rng.int(0, CAST.length - 1), o = rng.int(0, CAST.length - 1), q = b.pigs[o]!.pos;
      this.gaze[i] = rng.chance(0.3) || o === i ? (rng.chance(0.5) ? new THREE.Vector3(0, 9, -3) : this.stage.camera.position.clone()) : new THREE.Vector3(q.x, q.y + 1, q.z);
    }
    if (this.boom <= 0) {
      this.boom = rng.range(6, 13);
      const x = rng.pick([-1, 1]) * rng.range(14, 34), z = rng.range(-34, -14), y = b.terrain.heightAt(x, z);
      view.fx.explosion(x, y, z, rng.range(2.4, 4.2), b.terrain.surfAt(x, z), false);
      view.later(0.12, () => { for (const s of view.slots) if (VRNG.chance(0.6)) s.a.scare(0.7); });
    }
    this.frameUp();
    view.frame(dt, 1);
    this.stage.render(dt);
  }

  dispose(): void { this.stage.camera.clearViewOffset(); this.view.dispose(); }
}
