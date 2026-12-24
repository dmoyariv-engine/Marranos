import { dist2, type Vec3 } from '../core/math';
import { weapon } from '../data/weapons';
import type { BattleView } from '../render/battleView';
import type { Shot } from '../render/cameraRig';
import type { Battle } from '../sim/battle';
import type { GameEvent } from '../sim/types';

/** Realizador: decide qué plano toca según lo que pasa en la batalla. */
export class Cameraman {
  private prio = 0;
  private hold = 0;
  private track = -1;
  /** Seguir los proyectiles del jugador. */
  followShots = true;
  /** El jugador tiene abierto el mapa o está en una secuencia: aquí no se toca nada. */
  locked = false;

  constructor(private readonly b: Battle, private readonly view: BattleView) {}

  private want(s: Shot, prio: number, hold: number, dur?: number): boolean {
    if (this.locked || (this.hold > 0 && prio < this.prio)) return false;
    this.prio = prio; this.hold = hold;
    this.view.rig.go(s, dur);
    return true;
  }

  private get human(): boolean { return this.view.human; }

  /** Vuelve con quien lleva el turno. */
  home(dur?: number): void {
    const { b, view } = this;
    if (b.active < 0) return;
    this.hold = 0;
    view.rig.auto = !this.human;
    this.want({ k: 'cerdo', id: b.active }, 1, 0, dur);
  }

  private spot(at: () => Vec3 | null, dist: number, prio: number, hold: number, up = 0.42, spin = 0.1, face?: number): boolean { return this.want({ k: 'punto', at, dist, up, spin, face }, prio, hold); }

  on(e: GameEvent): void {
    const { b, view } = this;
    switch (e.t) {
      case 'turno': case 'elige': this.hold = 0; this.home(); break;
      case 'proyectil': {
        const q = b.projectiles.find((p) => p.id === e.id);
        if (!q || !q.main || q.vel.y < -5.5 || !q.weapon) break;
        const u = weapon(q.weapon).use;
        if (u.kind === 'throw' && this.human) break;
        if (u.kind !== 'throw' && u.kind !== 'launch') break;
        if (this.human && !this.followShots && !q.piloted) break;
        this.want({ k: 'bala', id: q.id }, 4, 20, q.piloted ? 0.5 : 0.55);
        break;
      }
      case 'explosion': {
        const cur = view.rig.shot;
        if (e.dmg === 0 && e.kind !== 'gas') break;
        if (cur.k === 'bala') { const q = b.projectiles.find((p) => p.id === cur.id); if (q && !q.dead) break; }
        if (cur.k !== 'bala' && this.human && (b.phase === 'retirada' || b.phase === 'control')) break;
        const at = { x: e.x, y: e.y, z: e.z };
        this.track = -1;
        this.spot(() => this.flying(at), 9 + e.r * 1.5, 4, 1.35);
        break;
      }
      case 'dano': {
        if (this.human && b.phase !== 'resolver' && b.phase !== 'entre' && b.phase !== 'muertes') break;
        if (this.prio >= 4 && this.hold > 0) break;
        if (e.by !== b.active || e.pig === b.active) break;
        const id = e.pig;
        this.spot(() => (b.pigs[id]!.dead ? null : view.posOf(id)), 8, 3, 1.1, 0.34);
        break;
      }
      case 'agoniza': { const id = e.pig; this.hold = 0; this.spot(() => view.posOf(id), 4.8, 6, 2, 0.26, 0.28, b.pigs[id]!.yaw); break; }
      case 'muere': if (this.prio === 6) this.hold = Math.max(this.hold, 0.75); else if (e.cause === 'agua' || e.cause === 'vacio' || e.cause === 'lava') { const { x, z } = e, y = Math.max(e.y, b.terrain.water); this.spot(() => ({ x, y, z }), 8, 5, 1.1); } break;
      case 'tiburon': { const { x, z } = e; this.spot(() => ({ x, y: b.terrain.water, z }), 9.5, 6, 1.5, 0.3); break; }
      case 'caja_cae': { const id = e.id; this.spot(() => b.crates.find((c) => c.id === id && !c.dead)?.pos ?? null, 11, 3, 5.8, 0.24, 0.12); break; }
      case 'caja_suelo': if (this.prio === 3) this.hold = Math.min(this.hold, 0.7); break;
      case 'refuerzo': { const id = e.pig; if (b.turn > 0) this.spot(() => view.posOf(id), 11, 3, 5.5, 0.24, 0.12); break; }
      case 'paracaidas': { const id = e.pig; this.hold = 0; this.spot(() => view.posOf(id), 10, 5, 6, 0.2, 0.14); break; }
      case 'avion': {
        if (this.locked || e.kind === 'estampida' || e.kind === 'traslado') break;
        const y = Math.max(b.terrain.groundAt(e.x, e.z), b.terrain.water);
        this.prio = 5; this.hold = 4.4;
        view.rig.airstrike({ x: e.x, y, z: e.z }, e.yaw, () => view.objects.planePos(), () => b.projectiles.find((q) => !q.dead && q.delay <= 0 && q.vel.y < -4)?.pos ?? null);
        break;
      }
      case 'mira': {
        if (b.phase === 'vuelo' && this.prio === 5 && this.hold > 0) break; const p = { x: e.x, y: e.y, z: e.z }; this.spot(() => p, b.phase === 'vuelo' ? 24 : 17, 5, e.time, b.phase === 'vuelo' ? 0.5 : 0.4, 0.14); break; }
      case 'fin': {
        const w = b.pigs.filter((p) => !p.dead && b.teams[p.team]!.side === e.winner), p = w[0] ?? b.pigs.find((q) => !q.dead);
        this.hold = 0;
        if (p) { const near = w.filter((q) => dist2(q.pos.x, q.pos.z, p.pos.x, p.pos.z) < 14).length; this.spot(() => view.posOf(p.id), 5.4 + near, 9, 999, 0.24, 0.3, p.yaw); }
        break;
      }
      case 'fase': this.phase(); break;
      default:
    }
  }

  private phase(): void {
    const { b } = this;
    if (b.phase === 'inicio' && b.turn > 0) this.home();
    if (b.phase === 'control' && !this.locked && this.prio < 6) { const s = this.view.rig.shot; if (s.k !== 'cerdo' || s.id !== b.active) this.home(); }
  }

  /** Lo más interesante cerca de una explosión: un marrano por los aires o el propio boquete. */
  private flying(at: Vec3): Vec3 {
    const { b, view } = this;
    const cur = this.track >= 0 ? b.pigs[this.track] : null;
    if (cur && !cur.dead) return view.posOf(cur.id);
    let best = -1, bs = 3.5;
    for (const p of b.pigs) {
      if (p.dead || p.state !== 'volando' || p.id === b.active) continue;
      const s = Math.hypot(p.vel.x, p.vel.y, p.vel.z) - dist2(p.pos.x, p.pos.z, at.x, at.z) * 0.12;
      if (s > bs) { bs = s; best = p.id; }
    }
    if (best >= 0) { this.track = best; this.hold = Math.max(this.hold, 1.5); return view.posOf(best); }
    return at;
  }

  /** `busy`: el jugador está moviéndose y quiere recuperar la cámara ya. */
  update(dt: number, busy: boolean): void {
    const { b, view } = this, rig = view.rig;
    this.hold = Math.max(0, this.hold - dt);
    if (this.locked) return;
    if (busy && this.human && b.phase === 'retirada' && rig.shot.k !== 'cerdo' && this.prio <= 4) { this.home(0.35); return; }
    if (this.hold > 0) return;
    const s = rig.shot;
    if (s.k === 'cerdo' && s.id === b.active) return;
    if (b.phase === 'control' || b.phase === 'accion' || b.phase === 'retirada' || (b.phase === 'inicio' && b.turn > 0)) this.home();
    else if (b.phase === 'vuelo' && this.human && !b.projectiles.some((q) => !q.dead && q.main)) { /* espera al desenlace */ } else if (b.phase === 'resolver') {
      const p = b.pigs.find((q) => !q.dead && (q.state === 'volando' || (q.state === 'nadando' && !q.dying)));
      if (p && (s.k !== 'punto' || this.track !== p.id)) { this.track = p.id; this.spot(() => (p.dead ? null : view.posOf(p.id)), 9, 2, 0.8); }
    }
  }
}
