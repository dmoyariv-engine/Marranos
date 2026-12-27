import { angleDiff, clamp, dirToYaw, dist2, yawToDir } from '../core/math';
import { Rng } from '../core/rng';
import { weapon } from '../data/weapons';
import { DT, type Battle } from '../sim/battle';
import type { Intent, Pig } from '../sim/types';
import { Brain, LEVELS, type Plan } from './brain';

type Mode = 'pensar' | 'andar' | 'apuntar' | 'disparar' | 'libre' | 'refugio' | 'nada';

/** Lleva los mandos de los bandos de la IA: produce la misma intención que produciría un jugador. */
export class AiDriver {
  readonly brain: Brain;
  private mode: Mode = 'nada';
  private t = 0;
  private turn = -1;
  private job: Generator<void, Plan> | null = null;
  plan: Plan | null = null;
  private path: { x: number; z: number; y: number }[] = [];
  private i = 0;
  private stuckT = 0;
  private stuckN = 0;
  private lx = 0; private lz = 0;
  private yaw = 0; private pitch = 0;
  private replans = 0;
  /** Veces que ha tenido que salir del agua en este turno. */
  private dips = 0;
  /** Conduciendo: segundos en marcha, cuándo volver a mirar y hacia dónde. */
  private roll = 0; private lookT = 0; private way = 0;
  private phase = '';
  /** Milisegundos de cálculo por paso; Infinity en las pruebas. */
  budget = 5;

  constructor(readonly b: Battle, seed: number) { this.brain = new Brain(b, new Rng(seed ^ 0x51ed27)); }

  step(): Intent {
    const b = this.b;
    const p = b.activePig;
    const it: Intent = { mx: 0, mz: 0, yaw: this.yaw, pitch: this.pitch, jump: false, fire: false };
    if (!p) return it;
    if (b.turn !== this.turn) {
      this.turn = b.turn;
      this.mode = 'nada';
      this.replans = 0; this.dips = 0;
      this.yaw = p.vehicle >= 0 ? b.vehicles[p.vehicle]!.turret : p.yaw;
      this.pitch = 0.1;
      this.phase = '';
    }
    if (b.phase !== this.phase) {
      const was = this.phase;
      this.phase = b.phase;
      if (b.phase === 'control') this.startThinking(p, was === 'accion');
      if (b.phase === 'retirada') {
        this.mode = 'refugio';
        this.follow(p.vehicle >= 0 ? [] : this.brain.shelter(p, Math.max(0.5, b.clock - 0.6)));
      }
    }
    this.t += DT;
    if (b.phase === 'accion' || b.phase === 'vuelo') { this.track(p, it); return it; }
    if (b.phase !== 'control' && b.phase !== 'retirada') return it;

    switch (this.mode) {
      case 'pensar': this.thinking(p, it); break;
      case 'andar': if (this.walk(p, it)) this.arrive(p); break;
      case 'refugio': if (this.walk(p, it)) { this.mode = 'nada'; } break;
      case 'apuntar': this.aim(p, it); break;
      case 'disparar': this.shoot(p, it); break;
      default:
    }
    it.yaw = this.yaw; it.pitch = this.pitch;
    return it;
  }

  private get level() { return LEVELS[this.b.activeTeam!.difficulty]; }

  private startThinking(p: Pig, again: boolean, moved = again): void {
    this.mode = 'pensar';
    this.t = again ? this.level.think * 0.5 : 0;
    this.plan = null;
    this.job = this.brain.think(p, this.level, false, moved);
  }

  private thinking(p: Pig, it: Intent): void {
    const until = this.budget === Infinity ? Infinity : performance.now() + this.budget;
    if (this.job && !this.plan) {
      let guard = 0;
      do {
        const r = this.job.next();
        if (r.done) { this.plan = r.value; this.job = null; break; }
      } while (guard++ < 1e6 && (until === Infinity || performance.now() < until));
    }
    // Mira alrededor mientras se lo piensa.
    this.yaw += Math.sin(this.t * 3.1) * 0.012;
    it.yaw = this.yaw;
    if (!this.plan || this.t < this.level.think) return;
    const pl = this.plan;
    if (pl.kind === 'pasar') { if (!this.ashore(p)) { this.b.command({ c: 'fin' }); this.mode = 'nada'; } return; }
    if (pl.weapon) this.b.command({ c: 'arma', id: pl.weapon });
    this.mode = 'andar';
    this.follow(pl.path);
    if (p.vehicle >= 0 && pl.kind !== 'avanza') this.arrive(p);
  }

  private follow(path: { x: number; z: number; y: number }[]): void {
    this.path = path; this.i = 0; this.stuckT = 0; this.stuckN = 0; this.roll = 0; this.lookT = 0;
    const p = this.b.activePig!;
    this.lx = p.pos.x; this.lz = p.pos.z;
  }

  /** Devuelve true al llegar o al rendirse. */
  private walk(p: Pig, it: Intent): boolean {
    const b = this.b;
    const wp = this.path[this.i];
    if (!wp) return true;
    if (b.phase === 'control' && this.mode === 'andar' && b.clock < 5) return true;
    const dx = wp.x - p.pos.x, dz = wp.z - p.pos.z, d = Math.hypot(dx, dz);
    const last = this.i === this.path.length - 1;
    if (p.vehicle >= 0) {
      const v = b.vehicles[p.vehicle]!;
      this.roll += DT;
      if (d < 17 || this.roll > 6.5) return true;
      this.stuckT = Math.abs(v.vel) < 0.35 ? this.stuckT + DT : 0;
      if (this.stuckT > 1.3) return true;
      if ((this.lookT -= DT) <= 0) { this.lookT = 0.2; this.way = this.brain.heading(v, wp.x, wp.z); }
      const w = yawToDir(this.way);
      it.mx = w.x; it.mz = w.z;
      return false;
    }
    if (d < (last ? 0.22 : 0.5)) { this.i++; return this.i >= this.path.length; }
    const k = last ? clamp(d * 1.6, 0.35, 1) : 1;
    it.mx = (dx / d) * k; it.mz = (dz / d) * k;
    const want = dirToYaw(dx, dz);
    this.yaw += clamp(angleDiff(this.yaw, want), -3.2 * DT, 3.2 * DT);
    if (wp.y - p.pos.y > 0.5 && d < 1.9 && p.onGround) it.jump = true;
    this.stuckT += DT;
    if (this.stuckT > 0.45) {
      if (dist2(p.pos.x, p.pos.z, this.lx, this.lz) < 0.3 && p.onGround) {
        this.stuckN++;
        it.jump = true;
        if (this.stuckN > 3) return true;
      }
      this.stuckT = 0; this.lx = p.pos.x; this.lz = p.pos.z;
    }
    return false;
  }

  private arrive(p: Pig): void {
    const pl = this.plan!;
    const b = this.b;
    if (pl.kind === 'vehiculo') {
      if (p.vehicle >= 0) { b.command({ c: 'fin' }); this.mode = 'nada'; return; }
      if (this.replans++ < 1 && b.command({ c: 'vehiculo' })) { this.startThinking(p, true, false); return; }
      b.command({ c: 'fin' });
      this.mode = 'nada';
      return;
    }
    if (pl.kind === 'avanza' || !pl.weapon) {
      // Al llegar quizá ya haya blanco.
      if (this.replans++ < (p.vehicle >= 0 ? 2 : 1) && b.clock > 9) { this.startThinking(p, true); return; }
      b.command({ c: 'fin' });
      this.mode = 'nada';
      return;
    }
    if (p.vehicle < 0 && this.path.length) {
      const e = this.path[this.path.length - 1]!;
      if (dist2(e.x, e.z, p.pos.x, p.pos.z) > 1.4 && this.replans++ < 2 && b.clock > 8) { this.startThinking(p, true); return; }
    }
    this.brain.refine(p, pl, this.level);
    this.mode = 'apuntar';
    this.t = 0;
  }

  /** A remojo no se dispara y la vida se va: primero, a tierra. */
  private ashore(p: Pig): boolean {
    if (p.state !== 'nadando' || p.vehicle >= 0 || this.dips++ > 2) return false;
    const path = this.brain.shore(p);
    if (!path.length) return false;
    this.plan = { kind: 'avanza', weapon: null, path, target: -1, yaw: this.yaw, pitch: 0, power: 0, strike: null, score: 0 };
    this.mode = 'andar'; this.follow(path);
    return true;
  }

  private aim(p: Pig, it: Intent): void {
    if (p.state === 'nadando' && p.vehicle < 0) { if (!this.ashore(p)) { this.b.command({ c: 'fin' }); this.mode = 'nada'; } return; }
    const pl = this.plan!;
    const dy = angleDiff(this.yaw, pl.yaw), dp = pl.pitch - this.pitch;
    this.yaw += dy * Math.min(1, DT * 6.5);
    this.pitch += dp * Math.min(1, DT * 6.5);
    it.yaw = this.yaw; it.pitch = this.pitch;
    let ready = Math.abs(dy) < 0.012 && Math.abs(dp) < 0.012 && this.t > 0.55;
    if (p.vehicle >= 0) {
      const v = this.b.vehicles[p.vehicle]!;
      ready = ready && Math.abs(angleDiff(v.turret, pl.yaw)) < 0.015 && Math.abs(v.gun - pl.pitch) < 0.02;
    }
    if (!p.onGround && p.vehicle < 0) return;
    if (!ready && this.t < 4.5) return;
    this.yaw = pl.yaw; this.pitch = pl.pitch;
    if (pl.strike) {
      const s = pl.strike;
      if (!this.b.command({ c: 'blanco', x: s.x, z: s.z, yaw: s.yaw })) this.b.command({ c: 'fin' });
      this.mode = 'nada';
      return;
    }
    this.mode = 'disparar';
    this.t = 0;
  }

  private shoot(p: Pig, it: Intent): void {
    const pl = this.plan!;
    it.yaw = this.yaw; it.pitch = this.pitch;
    if (this.t < 0.08) return;
    if (this.b.charging) {
      it.fire = this.b.charge < pl.power - 0.006;
      return;
    }
    if (this.t > 1.2 || (this.b.fireHeld && this.t > 0.4)) {
      // El arma no ha respondido (en el agua, sin apoyo…): se acaba el turno.
      this.b.command({ c: 'fin' });
      this.mode = 'nada';
      return;
    }
    it.fire = true;
    void p;
  }

  /** Durante una ráfaga corrige el tiro hacia el blanco. */
  private track(p: Pig, it: Intent): void {
    const pl = this.plan;
    const q = pl && pl.target >= 0 ? this.b.pigs[pl.target] : null;
    if (pl?.weapon && q && !q.dead) {
      const u = weapon(pl.weapon).use;
      if ((u.kind === 'gun' && (u.rounds ?? 1) > 3) || u.kind === 'flame') {
        const want = dirToYaw(q.pos.x - p.pos.x, q.pos.z - p.pos.z);
        this.yaw += angleDiff(this.yaw, want) * DT * (1 + this.b.activeTeam!.difficulty);
      }
    }
    it.yaw = this.yaw; it.pitch = this.pitch;
  }
}
