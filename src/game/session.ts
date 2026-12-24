import type { Stage } from '../render/stage';
import { BattleView } from '../render/battleView';
import { Battle, DT } from '../sim/battle';
import type { BattleMap, BattleOptions, GameEvent, Intent, TeamSetup } from '../sim/types';
import { AiDriver } from '../ai/driver';
import { Cameraman } from './cameraman';

export interface SessionHooks {
  /** Mandos del jugador en este paso. */
  intent?: () => Intent;
  on?: (e: GameEvent) => void;
  /** El jugador está moviendo a su marrano. */
  busy?: () => boolean;
}

/** Una batalla en marcha: avanza la partida a paso fijo y reparte los sucesos. */
export class Session {
  readonly b: Battle;
  readonly view: BattleView;
  readonly cam: Cameraman;
  private readonly ai: AiDriver;
  private acc = 0;
  /** Velocidad de la partida: 1 normal, 3 avance rápido. */
  speed = 1;
  paused = false;
  /** La imagen sigue viva pero la partida espera (presentación). */
  hold = false;
  hooks: SessionHooks = {};
  /** Cámara lenta para los momentos gloriosos. */
  slow = 0;

  constructor(readonly stage: Stage, map: BattleMap, teams: TeamSetup[], opt: BattleOptions) {
    this.b = new Battle(map, teams, opt);
    this.view = new BattleView(stage, this.b);
    this.cam = new Cameraman(this.b, this.view);
    this.ai = new AiDriver(this.b, opt.seed);
    this.ai.budget = 5;
  }

  get human(): boolean { return this.b.activeTeam?.control === 'humano'; }

  /** Un paso de partida. */
  private tick(): void {
    const { b, view } = this;
    view.before();
    view.human = this.human;
    b.step(this.human ? this.hooks.intent?.() ?? null : this.ai.step());
    this.drain();
  }

  drain(): void {
    const { b, view } = this;
    if (!b.events.length) return;
    const ev = b.events; b.events = [];
    for (const e of ev) { view.human = this.human; view.on(e); this.cam.on(e); this.hooks.on?.(e); }
  }

  frame(dt: number): void {
    dt = Math.min(dt, 0.1);
    let rate = this.paused ? 0 : this.speed;
    if (this.slow > 0) { this.slow -= dt; rate *= 0.35; }
    if (!this.hold) this.acc += dt * rate;
    let n = 0;
    while (this.acc >= DT && n < 14) { this.tick(); this.acc -= DT; n++; }
    if (n >= 14) this.acc = 0;
    this.cam.update(dt * rate, this.hooks.busy?.() ?? false);
    this.view.frame(this.paused ? 0 : dt * Math.min(rate, 2), this.acc / DT);
    this.stage.render(dt);
  }

  dispose(): void { this.view.dispose(); }
}
