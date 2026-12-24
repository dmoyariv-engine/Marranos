import { Sound } from '../audio/sound';
import { Stage } from '../render/stage';
import { Studio } from '../render/studio';
import type { Battle } from '../sim/battle';
import { BattleScreen, type BattleSpec } from './battleScreen';
import type { Ctx, Scene } from './ctx';
import { Input } from './input';
import { settings } from './settings';

/** Reparte el juego en pantallas y mueve el reloj. */
export class App implements Ctx {
  readonly stage: Stage; readonly input: Input; readonly studio: Studio; readonly ui: HTMLElement; readonly sound = new Sound();
  scene: Scene | null = null;
  private last = 0;
  /** En pruebas el reloj lo lleva el guion. */
  manual = false;

  constructor(canvas: HTMLCanvasElement, ui: HTMLElement) {
    this.ui = ui;
    this.stage = new Stage(canvas, settings.quality);
    this.input = new Input(canvas); this.studio = new Studio(this.stage.renderer);
    addEventListener('resize', () => this.stage.resize());
    const wake = (): void => this.sound.unlock();
    addEventListener('pointerdown', wake, { capture: true }); addEventListener('keydown', wake, { capture: true });
    const loop = (now: number): void => { requestAnimationFrame(loop); const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; if (!this.manual) this.tick(dt); };
    requestAnimationFrame((t) => { this.last = t; loop(t); });
  }

  tick(dt: number): void {
    if (this.input.inMenu && !(this.scene instanceof BattleScreen)) this.input.update(dt);
    this.scene?.frame(dt);
  }

  /** Cambia de pantalla: primero se cierra la anterior. */
  set(s: Scene | null): void { const old = this.scene; this.scene = null; old?.dispose(); this.scene = s; }

  /** Juega una batalla. `end` recibe la partida terminada; `quit`, si se abandona. */
  battle(spec: BattleSpec, end: (b: Battle) => void, quit: () => void): void {
    const again = (): void => this.battle(spec, end, quit);
    const s = new BattleScreen(this, spec, { end, restart: again, quit });
    this.set(s);
    s.load().catch((e: unknown) => { console.error(e); this.fail(e); });
  }

  fail(e: unknown): void { console.error('No se pudo montar la batalla', e); }
}
