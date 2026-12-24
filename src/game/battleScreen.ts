import { clamp } from '../core/math';
import { INF, weapon, type WeaponCat, type WeaponId } from '../data/weapons';
import type { Battle } from '../sim/battle';
import { chargeable, pitchRange } from '../sim/shooting';
import type { BattleMap, BattleOptions, GameEvent, Intent, Pig, TeamSetup } from '../sim/types';
import { VEHICLES } from '../sim/vehicles';
import { h, nextFrame } from '../ui/dom';
import { Hud } from '../ui/hud';
import { Loading, openHelp, openPause } from '../ui/overlays';
import { WeaponMenu } from '../ui/weaponMenu';
import { Chronicle } from './chronicle';
import type { Ctx, Scene } from './ctx';
import type { Action } from './input';
import { Session } from './session';
import { onSetting, settings } from './settings';

/** Acompaña al jugador durante la batalla: lo usa el campo de instrucción. */
export interface Coach {
  on(e: GameEvent): void; frame(dt: number): void; dispose(): void;
  /** Se puede saltar lo que está enseñando ahora. */
  readonly skippable?: boolean; skip?(): void;
}

export interface BattleSpec {
  title: string;
  sub: string;
  make: () => { map: BattleMap; teams: TeamSetup[]; opt: BattleOptions };
  goals?: string[];
  /** Lo que dice el mando nada más empezar. */
  opening?: { who: string; text: string }[];
  quitText: string;
  coach?: (s: BattleScreen) => Coach;
  /** Pista musical. */
  music?: string;
  /** No cuenta para los logros. */
  unranked?: boolean;
  /** Se entera de cada suceso: la campaña apunta las bajas en el momento. */
  watch?: (e: GameEvent, log: Chronicle) => void;
  /** Aviso al abandonar o empezar de nuevo. */
  lose?: string;
  /** Qué hacer al empezar de nuevo, si no vale con repetir la misma batalla. */
  again?: () => void;
}

const SLOTS: WeaponCat[] = ['cuerpo', 'fuego', 'lanzable', 'pesada', 'trampa', 'aire', 'apoyo'];
const NO_DIR = 99;
/** Sucesos tras los que puede haber un logro nuevo. */
const MARK = new Set<GameEvent['t']>(['muere', 'dano', 'estructura', 'cura', 'caja', 'roba', 'fin']);

/** Una batalla de principio a fin: carga, presentación, mandos y desenlace. */
export class BattleScreen implements Scene {
  ses!: Session;
  log!: Chronicle;
  hud!: Hud;
  private menu!: WeaponMenu;
  state: 'carga' | 'intro' | 'juego' | 'fin' = 'carga';
  private paused = false;
  private map: { kind: 'mapa' | 'blanco'; yaw: number; down: { x: number; y: number } | null; dragged: boolean; tap: { x: number; z: number } | null } | null = null;
  private fast = false;
  private endT = 0; private endAt = 0;
  private readonly pitches = new Map<string, number>(); private aimKey = '';
  /** Tras cerrar un menú hay que soltar el botón antes de poder disparar. */
  private eatFire = false; private wasFire = false;
  private free = false;
  private coach: Coach | null = null;
  private readonly offs: (() => void)[] = [];
  private closeMenu: (() => void) | null = null; private closeIntro: (() => void) | null = null;
  private readonly prompt = h('div', { class: 'pulsa oculto' }, 'Haz clic para tomar el mando');
  private gone = false;

  constructor(readonly ctx: Ctx, readonly spec: BattleSpec, private readonly out: { end: (log: Chronicle) => void; restart: () => void; quit: () => void }) {}

  get b(): Battle { return this.ses.b; }

  // ── Carga ──────────────────────────────────────────────────────────────────

  async load(): Promise<void> {
    const { ctx, spec } = this, L = new Loading(ctx.ui, spec.title, spec.sub);
    await nextFrame(); await nextFrame();
    ctx.stage.setQuality(settings.quality); const noise = ctx.sound.prepare();
    L.set(0.06, 'Levantando el terreno'); await nextFrame();
    const m = spec.make();
    L.set(0.2, 'Clavando estacas'); await nextFrame();
    this.ses = new Session(ctx.stage, m.map, m.teams, m.opt);
    const { b, view } = this.ses, total = 6 + b.pigs.length * 2;
    this.log = new Chronicle(b);
    let n = 0, t = performance.now();
    const breathe = async (): Promise<void> => { if (performance.now() - t > 24) { await nextFrame(); t = performance.now(); } };
    for (const w of view.build()) { n++; L.set(0.2 + (0.5 * n) / total, w); await breathe(); }
    // Iconos de lo que llevan los jugadores y foto de cada marrano.
    const ids = new Set<WeaponId>(), mine = b.pigs.filter((p) => b.teams[p.team]!.control === 'humano');
    for (const p of mine) for (const w of Object.keys(p.inv) as WeaponId[]) ids.add(w);
    n = 0;
    for (const w of ids) { ctx.studio.weapon(w); L.set(0.7 + (0.12 * ++n) / ids.size, 'Engrasando el armamento'); await breathe(); }
    n = 0;
    for (const p of b.pigs) { ctx.studio.pig(b.teams[p.team]!.nation, p.cls, p.id); L.set(0.82 + (0.16 * ++n) / b.pigs.length, 'Haciendo fotos de carné'); await breathe(); }
    if (this.gone) return;
    this.hud = new Hud(this.ses, ctx.input, ctx.studio, { menu: () => this.act('menu'), command: (a) => this.command(a) });
    this.hud.root.append(this.prompt);
    this.hud.show(false);
    ctx.ui.append(this.hud.root);
    this.menu = new WeaponMenu(ctx.studio, ctx.ui);
    this.hud.onSpeech = (p, text) => ctx.sound.say(text, b.teams[p.team]!.nation, p.id, view.posOf(p.id));
    this.hud.onTelegram = (who, text) => ctx.sound.narrate(text, who);
    this.ses.hooks = { intent: () => this.intent(), on: (e) => this.on(e), busy: () => Math.hypot(ctx.input.move.x, ctx.input.move.y) > 0.2 };
    ctx.input.onAction = (a) => this.act(a);
    ctx.input.onDevice = (d) => this.hud.device(d);
    ctx.input.onPoint = (k, x, y, btn) => this.point(k, x, y, btn);
    ctx.input.onWheel = (d) => this.wheel(d);
    this.offs.push(onSetting(() => this.apply()));
    this.apply();
    view.onThunder = () => ctx.sound.event({ t: 'clima', weather: 'lluvia' }, view);
    this.coach = spec.coach?.(this) ?? null;
    ctx.sound.music(spec.music ?? `batalla:${b.map.biome}`);
    L.set(0.98, 'Afinando la banda'); await Promise.race([noise, new Promise((r) => { setTimeout(r, 2500); })]);
    // Un fotograma a oscuras para que el navegador prepare los materiales.
    this.ses.hold = true; this.intro(); this.ses.frame(1 / 60);
    L.set(1, 'Listos'); await nextFrame();
    L.done();
  }

  private apply(): void {
    const { view, cam, stage } = this.ses;
    view.rig.fov = settings.fov; view.rig.shakeMul = settings.shake; view.help = settings.aimHelp; view.showGuide = true;
    cam.followShots = settings.followShots; stage.adaptive = settings.adaptive;
    this.hud.scale();
  }

  // ── Presentación ───────────────────────────────────────────────────────────

  private intro(): void {
    const { spec, ctx } = this, { b, view } = this.ses, live = b.pigs.filter((p) => !p.dead);
    const c = { x: 0, y: 0, z: 0 }; for (const p of live) { c.x += p.pos.x / live.length; c.z += p.pos.z / live.length; }
    view.rig.flyover(c, b.terrain.half, 8);
    this.state = 'intro';
    const start = (): void => { this.closeIntro?.(); this.closeIntro = null; ctx.sound.click('sello'); this.begin(); ctx.input.lock(); };
    const btn = h('button', { class: 'btn gordo empieza', onclick: start }, '¡A la carga!');
    const goals = spec.goals ?? b.director.objectives.filter((o) => o.state === 'activo').map((o) => o.text);
    const root = h('div', { class: 'hud', style: 'pointer-events:auto', onclick: (e: Event) => { if (e.target === root) start(); } }, h('div', { class: 'cartel' }, h('p', null, spec.sub), h('h2', null, spec.title), h('ul', null, ...goals.map((g) => h('li', null, g)))), btn);
    ctx.ui.append(root);
    const end = ctx.input.menu(root, start);
    btn.focus({ preventScroll: true });
    this.closeIntro = () => { end(); root.remove(); };
  }

  private begin(): void {
    this.state = 'juego'; this.ses.hold = false; this.eatFire = true;
    this.hud.show(true);
    for (const m of this.spec.opening ?? []) this.hud.message(m.who, m.text);
  }

  // ── Mandos ─────────────────────────────────────────────────────────────────

  private intent(): Intent {
    const { view } = this.ses, { input } = this.ctx, y = view.rig.yaw, s = Math.sin(y), c = Math.cos(y), on = this.free, m = input.move;
    return { mx: on ? c * m.x - s * m.y : 0, mz: on ? -s * m.x - c * m.y : 0, yaw: y, pitch: view.rig.pitch, jump: on && input.jump, fire: on && input.fire && !this.eatFire && !this.aerial() };
  }

  /** El arma en mano se lanza señalando en el mapa. */
  private aerial(): boolean { const p = this.b.activePig; if (!p) return false; const k = weapon(this.b.weaponOf(p)).use.kind; return k === 'strike' || k === 'warp'; }

  private steer(dt: number): void {
    const { ses, ctx: { input } } = this, { b, view } = ses, rig = view.rig, p = b.activePig, human = ses.human && this.state === 'juego';
    input.active = this.state === 'juego' && !this.paused && !this.menu.open;
    const live = b.phase === 'control' || b.phase === 'accion' || b.phase === 'retirada' || b.phase === 'vuelo' || b.phase === 'inicio';
    this.free = human && !!p && live && !this.menu.open && !this.map && !this.paused;
    input.capture = this.free;
    this.prompt.classList.toggle('oculto', !(this.free && input.device === 'raton' && !input.locked && !input.loose));
    if (!input.fire) this.eatFire = false;
    const press = input.fire && !this.wasFire; this.wasFire = input.fire;
    if (this.map) { this.mapFrame(dt, press); input.look(); return; }
    if (!human || !p) { rig.zoom = 0; rig.scope = 0; rig.lob = 0; input.look(); return; }
    const id = b.weaponOf(p), use = weapon(id).use, pilot = b.projectiles.some((q) => !q.dead && q.piloted), arc = chargeable(id);
    // Cada marrano recuerda la inclinación que usó con cada arma.
    const key = `${p.id}:${id}`;
    if (key !== this.aimKey) {
      if (this.aimKey) this.pitches.set(this.aimKey, rig.pitch);
      this.aimKey = key;
      const [lo] = pitchRange(use);
      rig.pitch = this.pitches.get(key) ?? (arc ? Math.max(lo + 0.12, use.kind === 'throw' ? 0.6 : 0.42) : 0);
    }
    const ctl = b.phase === 'control' || b.phase === 'accion';
    rig.zoom = input.aim && ctl && p.vehicle < 0 ? 1 : 0; rig.scope = use.kind === 'gun' && use.scope ? use.scope : 0; rig.lob = arc && !pilot ? 1 : 0;
    if (this.free) {
      const l = input.look(pilot ? 0.85 : rig.scoped > 0.5 ? 1.4 / Math.max(1, rig.scope) : rig.zoom ? 0.55 : 1);
      rig.yaw += l.yaw; rig.pitch += l.pitch;
      const [lo, hi] = pilot ? [-1.3, 1.3] : p.vehicle >= 0 ? VEHICLES[b.vehicles[p.vehicle]!.kind].gun : pitchRange(use);
      rig.pitch = clamp(rig.pitch, Math.min(lo, -0.5), Math.max(hi, 0.4));
      if (arc && !pilot) rig.pitch = clamp(rig.pitch, lo, hi);
      if (press && b.phase === 'control' && !this.eatFire) {
        if (!b.usable(p, id)) { this.hud.toast('Eso ya lo has usado este turno'); this.ctx.sound.click('error'); } else if (this.aerial()) this.openMap('blanco');
      }
    } else input.look();
  }

  private command(a: Action | 'lanza' | 'gira' | 'cancela'): void {
    if (a === 'lanza') this.launch(); else if (a === 'gira') { if (this.map) this.map.yaw += Math.PI / 4; } else if (a === 'cancela') this.closeMap(); else this.act(a);
  }

  private act(a: Action): void {
    const { ses, ctx } = this;
    if (this.state !== 'juego' || !ses) return;
    if (a === 'pausa') { if (this.map) this.closeMap(); else this.pause(); return; }
    if (this.paused) return;
    if (a === 'siguiente') { this.coach?.skip?.(); return; }
    const { b, view } = ses, p = b.activePig, human = ses.human;
    if (a === 'mapa') { if (this.map) this.closeMap(); else this.openMap('mapa'); return; }
    if (this.map) {
      if (a === 'cancelar') this.closeMap(); else if (a === 'aceptar' && this.map.kind === 'blanco') this.launch(); else if (a === 'gira+' || a === 'arma+') this.map.yaw -= 0.26; else if (a === 'gira-' || a === 'arma-') this.map.yaw += 0.26;
      return;
    }
    if (a === 'ayuda') { this.freeze(); openHelp(ctx, () => this.thaw()); return; }
    if (a === 'rapido') { if (!human) { this.fast = !this.fast; ctx.sound.click(); } return; }
    if (!human || !p) return;
    const ctl = b.phase === 'control' && !b.charging;
    switch (a) {
      case 'menu': if (this.menu.open) this.shutMenu(); else if (ctl) this.openMenu(p); break;
      case 'arma+': case 'arma-': {
        if (!ctl) break;
        const l = b.weapons(p).filter((w) => w !== 'pasar' && b.usable(p, w)); if (!l.length) break;
        const i = l.indexOf(b.weaponOf(p)), n = l[(i < 0 ? 0 : i + (a === 'arma+' ? 1 : -1) + l.length) % l.length]!;
        if (b.command({ c: 'arma', id: n })) ctx.sound.click('pasa');
        break;
      }
      case 'cambia': case 'cambia-': if (!b.command({ c: 'cambia', dir: a === 'cambia' ? 1 : -1 })) { this.hud.toast(b.moved || b.attacked ? 'Ya te has movido: ahora no se cambia' : 'Solo queda este para jugar'); ctx.sound.click('error'); } else ctx.sound.click('pasa'); break;
      case 'vehiculo': if (!b.command({ c: 'vehiculo' })) ctx.sound.click('error'); break;
      case 'centrar': view.rig.pitch = chargeable(b.weaponOf(p)) ? 0.45 : 0; view.rig.yaw = p.vehicle >= 0 ? b.vehicles[p.vehicle]!.turret : p.yaw; break;
      case 'fin': this.endTurn(); break;
      default: { const m = /^ranura(\d)$/.exec(a); if (m && ctl) this.slot(p, SLOTS[Number(m[1]) - 1]!); }
    }
    ses.drain();
  }

  private slot(p: Pig, cat: WeaponCat): void {
    const { b } = this, l = b.weapons(p).filter((w) => weapon(w).cat === cat && b.usable(p, w));
    if (!l.length) { this.ctx.sound.click('error'); return; }
    if (b.command({ c: 'arma', id: l[(l.indexOf(b.weaponOf(p)) + 1) % l.length]! })) this.ctx.sound.click('pasa');
  }

  private finT = -9;
  private endTurn(): void {
    const { b } = this, now = performance.now() / 1000;
    if (b.phase === 'control' && !b.attacked && now - this.finT > 2) { this.finT = now; this.hud.toast(this.ctx.input.device === 'tactil' ? 'Toca otra vez para acabar sin atacar' : 'Pulsa otra vez para acabar sin atacar'); return; }
    this.finT = -9; if (b.command({ c: 'fin' })) this.ctx.sound.click();
  }

  private openMenu(p: Pig): void {
    const { b } = this;
    this.menu.show(b, p, (id) => {
      if (id === 'pasar') { this.shutMenu(); this.finT = performance.now() / 1000; this.endTurn(); this.ses.drain(); return; }
      if (!b.usable(p, id) || !b.command({ c: 'arma', id })) { this.ctx.sound.click('error'); return; }
      this.ctx.sound.click(); this.ses.drain(); this.shutMenu();
    }, () => this.shutMenu());
    this.closeMenu = this.ctx.input.menu(this.ctx.ui.querySelector('.velo:last-child') as HTMLElement, () => this.shutMenu());
    this.ctx.sound.click('abre');
  }
  private shutMenu(): void {
    if (!this.menu.open) return;
    this.menu.hide(); this.closeMenu?.(); this.closeMenu = null; this.eatFire = true; this.ctx.sound.click('cierra'); this.ctx.input.lock();
  }

  private freeze(): void { this.paused = true; this.ses.paused = true; this.ctx.input.active = false; this.ctx.input.capture = false; }
  private thaw(): void { this.paused = false; this.ses.paused = false; this.eatFire = true; this.ctx.input.reset(); if (this.ses.human) this.ctx.input.lock(); }
  private pause(): void {
    if (this.paused) return;
    this.shutMenu(); this.freeze(); this.ctx.sound.click('abre');
    openPause(this.ctx, this.spec.title, { resume: () => this.thaw(), restart: this.spec.again ?? ((): void => this.out.restart()), quit: () => this.out.quit(), quitText: this.spec.quitText, ...(this.coach?.skippable ? { extra: { t: 'Saltar este ejercicio', go: () => { this.thaw(); this.coach?.skip?.(); } } } : {}), ...(this.spec.lose ? { lose: this.spec.lose } : {}) });
  }

  // ── Mapa ───────────────────────────────────────────────────────────────────

  private dir(): boolean { const p = this.b.activePig, u = p ? weapon(this.b.weaponOf(p)).use : null; return u?.kind === 'strike' && u.strike !== 'jamon'; }
  private radius(): number { const p = this.b.activePig, u = p ? weapon(this.b.weaponOf(p)).use : null; return u?.kind === 'strike' ? { bombas: 4, barbacoa: 4.2, jamon: 7.5, estampida: 3.4 }[u.strike] : 1.1; }

  private openMap(kind: 'mapa' | 'blanco'): void {
    const { b, view, cam } = this.ses, p = b.activePig, at = p ? view.posOf(p.id) : { x: 0, y: 0, z: 0 }, y = view.rig.yaw;
    if (b.phase === 'fin' || b.charging) return;
    const ahead = kind === 'blanco' ? 14 : 0;
    cam.locked = true;
    view.rig.openMap(at.x - Math.sin(y) * ahead, at.z - Math.cos(y) * ahead, clamp(b.terrain.half * 1.15, 36, 66));
    this.map = { kind, yaw: y, down: null, dragged: false, tap: null };
    this.hud.mapBar(kind, p ? weapon(b.weaponOf(p)).name : '', kind === 'blanco' && this.dir());
    this.ctx.input.unlock(); this.ctx.sound.click('abre');
  }

  private closeMap(relock = true): void {
    if (!this.map) return;
    this.map = null; this.ses.view.mark = null; this.hud.mapBar('normal'); this.ses.cam.locked = false; this.eatFire = true;
    this.ses.cam.home(0.5); this.ctx.sound.click('cierra');
    if (relock && this.ses.human) this.ctx.input.lock();
  }

  private mapFrame(dt: number, press: boolean): void {
    const { b, view } = this.ses, { input } = this.ctx, m = this.map!, r = view.rig.map, s = Math.sin(r.yaw), c = Math.cos(r.yaw), v = r.h * 0.95 * dt;
    r.x += (c * input.move.x - s * input.move.y) * v; r.z += (-s * input.move.x - c * input.move.y) * v;
    if (m.kind !== 'blanco') return;
    if (!this.ses.human || b.phase !== 'control') { this.closeMap(false); return; }
    const at = input.device === 'raton' ? (m.dragged && m.down ? view.mark : view.rig.pick(input.cursor.x, input.cursor.y)) : m.tap && input.device === 'tactil' ? m.tap : view.rig.pick(0, 0);
    if (at) { const ok = b.terrain.inside(at.x, at.z, 0.6) && (this.aerial() && weapon(b.weaponOf(b.activePig!)).use.kind === 'warp' ? b.isLand(at.x, at.z) : true); view.mark = { x: at.x, z: at.z, r: this.radius(), yaw: this.dir() ? m.yaw : NO_DIR, ok }; }
    if (press && input.device === 'mando') this.launch();
  }

  private launch(): void {
    const k = this.ses.view.mark, m = this.map;
    if (!m || m.kind !== 'blanco' || !k) return;
    if (!k.ok || !this.b.command({ c: 'blanco', x: k.x, z: k.z, yaw: m.yaw })) { this.hud.toast('Ahí no puede ser'); this.ctx.sound.click('error'); return; }
    this.map = null; this.ses.view.mark = null; this.hud.mapBar('normal'); this.ses.cam.locked = false; this.eatFire = true;
    this.ctx.sound.click('sello'); this.ses.drain(); this.ctx.input.lock();
  }

  private point(kind: 'baja' | 'mueve' | 'sube', x: number, y: number, button: number): void {
    const m = this.map;
    if (this.state === 'fin' && kind === 'sube' && this.endT > 1.2) { this.endAt = 0; return; }
    if (!m) return;
    const { view } = this.ses, r = view.rig.map, touch = this.ctx.input.device === 'tactil';
    if (kind === 'baja') { if (button === 2) { this.closeMap(); return; } m.down = { x, y }; m.dragged = false; return; }
    if (kind === 'mueve') {
      if (!m.down) return;
      const dx = x - m.down.x, dy = y - m.down.y;
      if (!m.dragged && Math.hypot(dx, dy) < 0.025) return;
      m.dragged = true; m.down = { x, y };
      const k = r.h * 0.44, a = this.ses.stage.camera.aspect, s = Math.sin(r.yaw), c = Math.cos(r.yaw), px = -dx * k * a, py = -dy * k * 1.1;
      r.x += c * px - s * py; r.z += -s * px - c * py;
      return;
    }
    if (!m.down || button === 2) return;
    const drag = m.dragged; m.down = null; m.dragged = false;
    if (drag) return;
    const at = view.rig.pick(x, y); if (!at) return;
    if (m.kind === 'blanco') { if (touch) m.tap = { x: at.x, z: at.z }; else this.launch(); return; }
    // En el mapa se puede elegir marrano tocándolo.
    const near = this.b.selectable().map((p) => ({ p, d: Math.hypot(p.pos.x - at.x, p.pos.z - at.z) })).sort((q, w) => q.d - w.d)[0];
    if (this.ses.human && near && near.d < 2.6 && near.p.id !== this.b.active) { this.closeMap(); this.b.command({ c: 'elige', pig: near.p.id }); this.ses.drain(); }
  }

  private wheel(d: number): boolean {
    const m = this.map; if (!m) return false;
    if (m.kind === 'blanco' && this.dir()) m.yaw += Math.sign(d) * -0.2; else this.ses.view.rig.map.h *= d > 0 ? 1.1 : 0.9;
    return true;
  }

  // ── Sucesos y fotograma ────────────────────────────────────────────────────

  private on(e: GameEvent): void {
    const { b, view } = this.ses;
    this.log.on(e); this.hud.on(e); this.ctx.sound.event(e, view); this.coach?.on(e); this.spec.watch?.(e, this.log);
    if (MARK.has(e.t) && !this.spec.unranked) this.ctx.feats.check(this.log, e.t === 'fin', b.teams.find((t) => t.control === 'humano')?.side ?? -1);
    switch (e.t) {
      case 'turno': case 'elige':
        this.aimKey = ''; this.ctx.input.zoomed = false;
        if (this.ses.human) { view.rig.auto = false; view.rig.yaw = b.aimYaw; view.rig.pitch = 0; this.fast = false; if (this.map) this.closeMap(); }
        break;
      case 'vehiculo': if (e.what === 'entra' && this.ses.human && e.pig === b.active) view.rig.yaw = b.aimYaw; break;
      case 'agoniza': if (settings.shake > 0) this.ses.slow = 0.25; break;
      case 'fin': this.state = 'fin'; this.endT = 0; this.endAt = 5.2; if (this.map) this.closeMap(false); this.shutMenu(); this.ctx.input.active = false; this.ctx.input.capture = false; this.ctx.input.unlock(); break;
      default:
    }
  }

  frame(dt: number): void {
    if (this.state === 'carga') return;
    const { ses, ctx } = this;
    ctx.input.update(dt);
    if (this.state !== 'intro') this.steer(dt);
    ses.speed = ses.human || ses.b.phase === 'fin' || this.state === 'intro' ? 1 : this.fast ? 4 : settings.aiSpeed;
    ses.frame(dt);
    this.hud.update(ses.paused ? 0 : dt, this.free);
    this.coach?.frame(dt);
    ctx.sound.frame(dt, ses.view);
    if (this.state === 'fin') { this.endT += dt; if (this.endT > this.endAt && !this.gone) { this.gone = true; this.out.end(this.log); } }
  }

  dispose(): void {
    this.gone = true;
    for (const f of this.offs) f();
    this.coach?.dispose(); this.closeMenu?.(); this.closeIntro?.(); this.menu?.hide(); this.hud?.dispose(); this.ses?.dispose();
    const i = this.ctx.input; i.active = false; i.capture = false; i.onAction = () => undefined; i.onPoint = () => undefined; i.onWheel = null; i.onDevice = () => undefined; i.reset(); i.unlock();
  }
}
void INF;
