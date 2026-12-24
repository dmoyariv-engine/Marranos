import { Sound } from '../audio/sound';
import { LESSONS, newGrade, trainingSpec } from '../campaign/training';
import type { NationId } from '../data/nations';
import { Stage } from '../render/stage';
import { Studio } from '../render/studio';
import { Curtain } from '../ui/curtain';
import { h } from '../ui/dom';
import { Loading } from '../ui/overlays';
import { arsenalPage } from '../ui/pages/arsenal';
import { creditsPage } from '../ui/pages/credits';
import { dailyPage, shareText } from '../ui/pages/daily';
import { diplomaPage } from '../ui/pages/diploma';
import { featsPage } from '../ui/pages/feats';
import { newsPage } from '../ui/pages/newspaper';
import { skirmishPage } from '../ui/pages/skirmish';
import { titlePage } from '../ui/pages/title';
import { copyText } from '../ui/widgets';
import { BattleScreen, type BattleSpec } from './battleScreen';
import type { Chronicle } from './chronicle';
import type { Ctx, Scene } from './ctx';
import { Feats } from './feats';
import { Input } from './input';
import { cloud } from './cloud';
import { Menus, type Page } from './menus';
import { battleNews } from './report';
import { reloadSettings, settings } from './settings';
import { dailySetup, saveDaily, skirmishSpec, streak, today, type DailyRecord, type SkirmishSetup } from './skirmish';
import { War } from './war';

/** Reparte el juego en pantallas y mueve el reloj. */
export class App implements Ctx {
  readonly stage: Stage; readonly input: Input; readonly studio: Studio; readonly ui: HTMLElement; readonly sound = new Sound(); readonly feats: Feats;
  readonly curtain: Curtain;
  readonly war: War = new War(this);
  scene: Scene | null = null;
  private last = 0;
  /** En pruebas el reloj lo lleva el guion. */
  manual = false;

  constructor(canvas: HTMLCanvasElement, ui: HTMLElement) {
    this.ui = ui; this.feats = new Feats(document.body, this.sound);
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
  get nation(): NationId { return this.war.nation; }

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
    // Solo se trae la partida de la nube con la portada delante, para no cambiar nada a mitad de algo.
    void cloud(() => this.scene instanceof Menus && !!this.ui.querySelector('.portada'), () => { reloadSettings(); this.feats.reload(); this.war.reload(); this.title(); });
  }

  title(): void { this.open(() => titlePage(this)); }
  skirmish(): void { this.open(() => skirmishPage(this)); }
  arsenal(): void { this.open(() => arsenalPage(this)); }
  credits(): void { this.open(() => creditsPage(this)); }
  campaign(): void { this.war.enter(); }
  daily(): void { this.open(() => dailyPage(this)); }
  trophies(): void { this.open(() => featsPage(this)); }
  get career(): { note: string } | null { return this.war.note; }

  // ── Batallas ───────────────────────────────────────────────────────────────

  /** Juega una batalla. `end` recibe la partida terminada; `quit`, si se abandona. */
  battle(spec: BattleSpec, end: (log: Chronicle) => void, quit: () => void, again = (): void => this.battle(spec, end, quit)): void {
    void this.curtain.through(() => {
      const s = new BattleScreen(this, spec, { end, restart: again, quit });
      this.set(s);
      s.load().catch((e: unknown) => this.fail(e));
    });
  }

  /** Clase con el sargento Morcón. `out` es adonde se vuelve; `from`, el ejercicio por el que se empieza. */
  training(out: () => void = () => this.title(), from = 0): void {
    const g = newGrade(from), again = (): void => this.training(out, from), home = { t: 'A la portada', cls: 'claro', go: (): void => this.title() };
    this.battle(trainingSpec(this.nation, g), (log) => {
      const ok = log.won(0); if (ok) this.feats.give('instruccion');
      this.open(() => diplomaPage(this, g, ok, ok ? [{ t: 'A la campaña', go: () => this.campaign() }, { t: 'Repetir la clase', cls: 'claro', go: () => this.training(out) }, home] : [{ t: 'Repetir el examen', go: () => this.training(out, LESSONS.length - 1) }, home]));
    }, out, again);
  }

  playSkirmish(s: SkirmishSetup): void {
    const spec = skirmishSpec(s), again = (): void => this.playSkirmish(s), out = (): void => this.skirmish();
    this.battle(spec, (log) => {
      const me = s.teams.findIndex((t) => t.control === 'humano');
      if (me >= 0 && log.won(s.teams[me]!.side) && s.teams.some((t) => t.control === 'ia' && t.difficulty === 3 && t.side !== s.teams[me]!.side)) this.feats.give('curtido');
      this.open(() => newsPage(this, battleNews(log, { place: spec.place(), seed: log.b.opt.seed, buttons: [{ t: 'Revancha', go: again }, { t: 'Cambiar las reglas', cls: 'claro', go: out }, { t: 'A la portada', cls: 'claro', go: () => this.title() }] })));
    }, out);
  }

  playDaily(): void {
    const day = today(), { setup, seed } = dailySetup(day), spec = skirmishSpec(setup, seed), out = (): void => this.daily();
    this.battle({ ...spec, get title() { return spec.place(); }, sub: 'Batalla del día' }, (log) => {
      const { b } = log, mine = b.pigs.filter((p) => p.team === 0), left = mine.filter((p) => !p.dead), rec: DailyRecord = { day, won: log.won(0), rounds: b.round, left: left.length, hp: Math.round(left.reduce((a, p) => a + p.hp, 0)) };
      const best = saveDaily(rec), n = streak(); if (n >= 3) this.feats.give('diaria');
      const text = shareText(rec, mine.length), say = h('small', { role: 'status' });
      const box = h('div', { class: 'presume' }, h('b', null, rec.won ? (best ? 'Tu mejor resultado de hoy' : 'Hoy ya lo habías hecho mejor') : 'Mañana hay otra, y hoy se puede repetir'), h('pre', null, text), h('button', { class: 'btn claro peq', onclick: () => { void copyText(text).then((ok) => { say.textContent = ok ? 'Copiado.' : 'Tu navegador no deja copiar.'; this.sound.click(ok ? 'premio' : 'error'); }); } }, 'Copiar resultado'), say);
      this.open(() => newsPage(this, battleNews(log, { place: spec.place(), seed, box, buttons: [{ t: rec.won ? 'Mejorarlo' : 'Otra vez', go: () => this.playDaily() }, { t: 'Volver', cls: 'claro', go: out }] })));
    }, out);
  }

  /** Algo se ha roto: se cuenta y se ofrece volver. */
  fail(e: unknown): void {
    console.error(e);
    const root = h('div', { class: 'velo encima' }, h('div', { class: 'papel hoja chica', role: 'alertdialog', 'aria-label': 'Error' }, h('div', { class: 'cabecera' }, h('h2', null, 'Se ha roto algo')), h('p', null, 'La batalla no puede continuar. Tu campaña está guardada hasta la última misión terminada.'), h('p', { class: 'dicho' }, String((e as Error | undefined)?.message ?? e).slice(0, 160)), h('div', { class: 'botones' }, h('button', { class: 'btn', onclick: () => { off(); root.remove(); this.title(); } }, 'Volver a la portada'))));
    this.ui.append(root);
    const off = this.input.menu(root, () => undefined);
  }
}
