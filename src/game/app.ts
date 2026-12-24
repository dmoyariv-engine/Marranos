import { Sound } from '../audio/sound';
import type { NationId } from '../data/nations';
import { Stage } from '../render/stage';
import { Studio } from '../render/studio';
import type { Battle } from '../sim/battle';
import { Curtain } from '../ui/curtain';
import { h } from '../ui/dom';
import { Loading } from '../ui/overlays';
import { arsenalPage } from '../ui/pages/arsenal';
import { creditsPage } from '../ui/pages/credits';
import { skirmishPage } from '../ui/pages/skirmish';
import { titlePage } from '../ui/pages/title';
import { BattleScreen, type BattleSpec } from './battleScreen';
import type { Ctx, Scene } from './ctx';
import { Input } from './input';
import { Menus, type Page } from './menus';
import { settings } from './settings';
import { skirmishSpec, type SkirmishSetup } from './skirmish';

/** Reparte el juego en pantallas y mueve el reloj. */
export class App implements Ctx {
  readonly stage: Stage; readonly input: Input; readonly studio: Studio; readonly ui: HTMLElement; readonly sound = new Sound();
  readonly curtain: Curtain;
  scene: Scene | null = null;
  private last = 0;
  /** En pruebas el reloj lo lleva el guion. */
  manual = false;

  constructor(canvas: HTMLCanvasElement, ui: HTMLElement) {
    this.ui = ui;
    this.stage = new Stage(canvas, settings.quality);
    this.input = new Input(canvas); this.studio = new Studio(this.stage.renderer); this.curtain = new Curtain(document.body);
    addEventListener('resize', () => this.stage.resize());
    const wake = (): void => this.sound.unlock();
    addEventListener('pointerdown', wake, { capture: true }); addEventListener('keydown', wake, { capture: true });
    const loop = (now: number): void => { requestAnimationFrame(loop); const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; if (!this.manual) this.tick(dt); };
    requestAnimationFrame((t) => { this.last = t; loop(t); });
  }

  tick(dt: number): void {
    if (this.input.inMenu && !(this.scene instanceof BattleScreen)) this.input.update(dt);
    try { this.scene?.frame(dt); } catch (e) { this.scene = null; this.fail(e); }
  }

  /** Cambia de pantalla: primero se cierra la anterior. */
  set(s: Scene | null): void { const old = this.scene; this.scene = null; old?.dispose(); this.scene = s; }

  // ── Menús ──────────────────────────────────────────────────────────────────

  /** Ejército con el que se identifica el jugador en los menús. */
  get nation(): NationId { return 'espana'; }

  /** Abre una página bajando el telón si hay que cambiar de decorado. */
  open(make: () => Page): void {
    const m = this.scene instanceof Menus ? this.scene : null;
    void this.curtain.through(async () => {
      const menus = m && this.scene === m ? m : new Menus(this);
      if (menus !== m) this.set(menus);
      const p = make();
      if (p.scenic) { try { await menus.prepare(); } catch (e) { console.error(e); } }
      menus.show(p);
    });
  }

  /** Primer arranque, con barra de carga. */
  async boot(): Promise<void> {
    const L = new Loading(this.ui, 'Marranos', 'La Guerra de la Trufa');
    document.querySelector('#espera')?.remove();
    const menus = new Menus(this);
    this.set(menus);
    await menus.prepare((k, w) => L.set(k, w));
    menus.show(titlePage(this));
    L.done();
  }

  title(): void { this.open(() => titlePage(this)); }
  skirmish(): void { this.open(() => skirmishPage(this)); }
  arsenal(): void { this.open(() => arsenalPage(this)); }
  credits(): void { this.open(() => creditsPage(this)); }
  campaign(): void { this.title(); }
  daily(): void { this.title(); }
  training(): void { this.title(); }
  feats(): void { this.title(); }
  get career(): { note: string } | null { return null; }

  // ── Batallas ───────────────────────────────────────────────────────────────

  /** Juega una batalla. `end` recibe la partida terminada; `quit`, si se abandona. */
  battle(spec: BattleSpec, end: (b: Battle) => void, quit: () => void): void {
    const again = (): void => this.battle(spec, end, quit);
    void this.curtain.through(() => {
      const s = new BattleScreen(this, spec, { end, restart: again, quit });
      this.set(s);
      s.load().catch((e: unknown) => this.fail(e));
    });
  }

  playSkirmish(s: SkirmishSetup): void { this.battle(skirmishSpec(s), () => this.skirmish(), () => this.skirmish()); }

  /** Algo se ha roto: se cuenta y se ofrece volver. */
  fail(e: unknown): void {
    console.error(e);
    const root = h('div', { class: 'velo encima' }, h('div', { class: 'papel hoja chica', role: 'alertdialog', 'aria-label': 'Error' }, h('div', { class: 'cabecera' }, h('h2', null, 'Se ha roto algo')), h('p', null, 'La batalla no puede continuar. Tu campaña está guardada hasta la última misión terminada.'), h('p', { class: 'dicho' }, String((e as Error | undefined)?.message ?? e).slice(0, 160)), h('div', { class: 'botones' }, h('button', { class: 'btn', onclick: () => { off(); root.remove(); this.title(); } }, 'Volver a la portada'))));
    this.ui.append(root);
    const off = this.input.menu(root, () => undefined);
  }
}
