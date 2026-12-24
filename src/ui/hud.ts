import { angleDiff, clamp, damp } from '../core/math';
import { CLASSES } from '../data/classes';
import { COMIC, speech } from '../data/lines';
import { NATIONS } from '../data/nations';
import { weapon } from '../data/weapons';
import type { Device, Input } from '../game/input';
import type { Session } from '../game/session';
import { settings } from '../game/settings';
import type { Studio } from '../render/studio';
import type { Mark } from '../sim/director';
import type { GameEvent, Pig, SpeechCat, Team } from '../sim/types';
import { chargeable } from '../sim/shooting';
import { nearVehicle, VEHICLES } from '../sim/vehicles';
import { badge, glyphSvg, insignia } from './badges';
import { clear, cramped, h, icon, sausage } from './dom';
import { Radar } from './radar';
import { ammoText, CAT_NAME } from './weaponInfo';
import { Waypoints } from './waypoints';

const SPEAKERS: Record<string, { name: string; nation: 'espana' | 'lobos'; cls: 'heroe' | 'comando' | 'jefe' | 'recluta'; seed: number }> = {
  cochinillo: { name: 'General Cochinillo', nation: 'espana', cls: 'heroe', seed: 5 }, morcon: { name: 'Sargento Morcón', nation: 'espana', cls: 'comando', seed: 2 }, lobo: { name: 'Lobo Feroz, S. A.', nation: 'lobos', cls: 'jefe', seed: 1 },
};

interface Plate { root: HTMLElement; hp: HTMLElement; shown: number; seen: number; on: boolean; x: number; y: number; d: number; s: number; half: number; up: number; bare: boolean }
interface Float { el: HTMLElement; x: number; y: number; z: number; t: number; pig: number; life: number; key?: string }

export interface HudHooks { menu: () => void; command: (a: 'cambia' | 'vehiculo' | 'fin' | 'mapa' | 'pausa' | 'rapido' | 'arma+' | 'arma-' | 'lanza' | 'gira' | 'cancela') => void }

/** Panel de combate. Solo toca la página cuando algo cambia. */
export class Hud {
  readonly root: HTMLElement;
  private readonly world = h('div', { class: 'mundo' });
  private readonly plates: Plate[] = [];
  private readonly floats: Float[] = [];
  private readonly bubbles = new Map<number, Float>();
  private readonly card: { root: HTMLElement; img: HTMLImageElement; name: HTMLElement; cls: HTMLElement; bar: ReturnType<typeof sausage>; hp: HTMLElement; barBox: HTMLElement; id: number; links: number };
  private readonly states = h('div', { class: 'estados' });
  private readonly clock = h('b', null, '45'); private readonly dial = h('div', { class: 'reloj' }, this.clock);
  private readonly round = h('b', null, '1');
  private readonly vane: SVGSVGElement; private readonly windText = h('span', null, 'Calma');
  private readonly rows: { el: HTMLElement; bar: ReturnType<typeof sausage>; troop: HTMLElement; pts: HTMLElement | null; sig: string }[] = [];
  private readonly goals = h('ul', { class: 'objetivos' }); private goalSig = '';
  private readonly goalTab = h('li', { class: 'plegar' }, h('button', { onclick: () => { this.foldGoals(!this.goalsShut); this.goalT = Infinity; } }, h('span', null, 'Objetivos'), icon('flecha')));
  private goalsShut = false; private goalT = 0;
  private readonly radar: Radar; private readonly radarBox: HTMLElement;
  private readonly gun: { root: HTMLElement; img: HTMLImageElement; name: HTMLElement; info: HTMLElement; ammo: HTMLElement; sig: string };
  private readonly power: { root: HTMLElement; last: HTMLElement };
  private readonly hints = h('div', { class: 'pistas' }); private hintSig = '';
  private readonly cross: { root: HTMLElement; text: HTMLElement; svg: SVGSVGElement };
  private readonly fast: HTMLElement;
  private readonly bar = h('div', { class: 'barra oculto' });
  private telegram: { el: HTMLElement; t: number } | null = null; private readonly mail: { who: string; text: string }[] = [];
  private readonly touch: HTMLElement; private readonly stick: HTMLElement; private readonly knob = h('i');
  private readonly p = { x: 0, y: 0, d: 0, on: false };
  /** Fuerza del último disparo de cada arma, para repetir o corregir. */
  private readonly lastPower = new Map<string, number>();
  private sig = ''; private occl = 0; private readonly hidden = new Map<number, boolean>();
  /** Modo apuntar en el mapa. */
  mode: 'normal' | 'mapa' | 'blanco' = 'normal';
  /** Sitios que se señalan además de los objetivos. */
  extra: (() => Mark[]) | null = null;
  private readonly pins = new Waypoints();
  onSpeech: ((p: Pig, text: string, cat: SpeechCat) => void) | null = null;
  onTelegram: ((who: string, text: string) => void) | null = null;

  constructor(private readonly s: Session, private readonly input: Input, private readonly studio: Studio, private readonly hooks: HudHooks) {
    const { b } = s, img = h('img', { alt: '' }), name = h('h2'), cls = h('div', { class: 'clase' }), hp = h('strong'), bar = sausage(6), barBox = h('div', { class: 'vida' }, bar.el, hp);
    this.card = { root: h('div', { class: 'ficha fuera' }, h('div', { class: 'foto' }, img), h('div', { class: 'datos' }, name, cls, barBox)), img, name, cls, bar, hp, barBox, id: -1, links: 6 };
    this.vane = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.vane.setAttribute('viewBox', '0 0 52 52');
    for (const [d, f] of [['M26 3l9 13h-6v24l6 7h-18l6-7V16h-6z', '#c8321f']] as const) { const q = document.createElementNS('http://www.w3.org/2000/svg', 'path'); q.setAttribute('d', d); q.setAttribute('fill', f); q.setAttribute('stroke', '#2b1a1e'); q.setAttribute('stroke-width', '2.500'); q.setAttribute('stroke-linejoin', 'round'); this.vane.append(q); }
    const teams = h('div', { class: 'bandos' });
    for (const t of b.teams) {
      const q = sausage(8), troop = h('div', { class: 'tropa' }), pts = b.opt.mode === 'mision' || b.opt.mode === 'supervivencia' ? null : h('span', { class: 'puntos' }, '0');
      const el = h('div', { class: 'fila' }, badge(t.nation), h('div', null, h('div', { class: 'nom' }, h('span', null, NATIONS[t.nation].short), troop), q.el), pts);
      teams.append(el); this.rows.push({ el, bar: q, troop, pts, sig: '' });
    }
    this.radar = new Radar(b); this.radarBox = h('div', { class: 'radar toca', title: 'Abrir el mapa', onclick: () => this.hooks.command('mapa') }, this.radar.canvas);
    const gi = h('img', { alt: '' }), gn = h('h3'), gp = h('p'), ga = h('span', { class: 'muni' });
    this.gun = { root: h('div', { class: 'arma' }, h('button', { class: 'lado', 'aria-label': 'Arma anterior', onclick: () => this.hooks.command('arma-') }, icon('atras')), h('button', { class: 'chapa', 'aria-label': 'Elegir arma', onclick: () => this.hooks.menu() }, h('span', { class: 'pic' }, gi), h('span', null, gn, gp), ga), h('button', { class: 'lado', 'aria-label': 'Arma siguiente', style: 'transform:scaleX(-1)', onclick: () => this.hooks.command('arma+') }, icon('atras'))), img: gi, name: gn, info: gp, ammo: ga, sig: '' };
    const last = h('b', { class: 'oculto' });
    this.power = { root: h('div', { class: 'fuerza oculto' }, h('i'), ...[25, 50, 75].map((k) => h('u', { style: `left:${k}%` })), last), last };
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 44 44');
    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'path'); ring.setAttribute('d', 'M22 2v9M22 33v9M2 22h9M33 22h9M22 9a13 13 0 1 0 0 26 13 13 0 0 0 0-26zM22 20.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z'); ring.setAttribute('fill', 'none'); ring.setAttribute('stroke', 'currentColor'); ring.setAttribute('stroke-width', '2.600'); ring.setAttribute('stroke-linecap', 'round'); svg.append(ring);
    const ct = h('span'); this.cross = { root: h('div', { class: 'mira oculto' }, svg, ct), text: ct, svg };
    this.fast = h('div', { class: 'rapido oculto' }, h('button', { class: 'btn peq claro', onclick: () => this.hooks.command('rapido') }, icon('rapido'), 'Avance rápido'));
    this.stick = h('div', { class: 'palanca' }, this.knob);
    const hold = (cls: string, ic: string, label: string, k: 'fire' | 'jump'): HTMLElement => h('button', { class: `redondo ${cls}`, 'aria-label': label, onpointerdown: (e: PointerEvent) => { e.preventDefault(); try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* el dedo ya se ha levantado */ } input.hold(k, true); if (k === 'fire') input.fine(e); }, onpointerup: () => input.hold(k, false), onpointercancel: () => input.hold(k, false) }, icon(ic));
    const tap = (cls: string, ic: string, label: string, c: Parameters<HudHooks['command']>[0]): HTMLElement => h('button', { class: `redondo ${cls}`, 'aria-label': label, onclick: () => this.hooks.command(c) }, icon(ic));
    this.touch = h('div', { class: 'tactil oculto' }, this.stick, hold('fuego', 'mira', 'Atacar', 'fire'), hold('salta', 'salto', 'Saltar', 'jump'), h('button', { class: 'redondo zum', 'aria-label': 'Mirar de cerca', onclick: () => { input.zoomed = !input.zoomed; } }, icon('mas')), tap('coche', 'volante', 'Subir o bajar del vehículo', 'vehiculo'), tap('para', 'pausa', 'Pausa', 'pausa'), tap('finaliza', 'bandera', 'Terminar el turno', 'fin'), tap('otro', 'cambio', 'Cambiar de marrano', 'cambia'));
    this.root = h('div', { class: 'hud' }, this.world, h('div', { class: 'teles' }), this.pins.el, this.cross.root, this.card.root, this.states, h('div', { class: 'centro' }, h('div', { class: 'viento', title: 'Viento' }, this.vane, this.windText), this.dial, h('div', { class: 'ronda' }, this.round, h('span', null, 'ronda'))), teams, this.goals, this.radarBox, this.power.root, this.gun.root, this.hints, this.fast, this.bar, this.touch);
    input.onStick = (on, x, y, dx, dy) => { this.stick.classList.toggle('si', on); const k = settings.uiScale; this.stick.style.left = on ? `${x / k}px` : ''; this.stick.style.top = on ? `${y / k}px` : ''; this.stick.style.bottom = on ? 'auto' : ''; this.knob.style.transform = on ? `translate(${dx * 38}px, ${dy * 38}px)` : ''; };
    this.device(input.device);
    this.scale();
  }

  scale(): void { this.root.style.setProperty('--ui', String(settings.uiScale)); }
  device(d: Device): void { this.root.classList.toggle('dedos', d === 'tactil'); this.touch.classList.toggle('oculto', d !== 'tactil'); this.hintSig = ''; }
  show(on: boolean): void { this.root.classList.toggle('fuera', !on); }

  // ── Sucesos ────────────────────────────────────────────────────────────────

  float(x: number, y: number, z: number, text: string, cls = '', pig = -1, life = 1.25): Float {
    const b = h('b', null, text), el = h('div', { class: `flota ${cls}` }, b);
    b.style.setProperty('--g', `${Math.random() * 22 - 11}deg`);
    const f: Float = { el, x, y, z, t: 0, pig, life };
    this.world.append(el); this.floats.push(f);
    return f;
  }

  say(p: Pig, cat: SpeechCat, text = speech(this.s.b.teams[p.team]!.nation, cat)): void {
    this.onSpeech?.(p, text, cat);
    if (!settings.subtitles) return;
    this.bubbles.get(p.id)?.el.remove();
    const el = h('div', { class: 'bocadillo' }, h('div', null, text));
    this.world.append(el);
    const mine = p.id === this.s.b.active && this.s.human;
    this.bubbles.set(p.id, { el, x: 0, y: 0, z: 0, t: 0, pig: p.id, life: (mine ? 1.1 : 1.5) + text.length * (mine ? 0.032 : 0.045) });
  }

  /** Aviso breve en el centro. */
  toast(text: string): void {
    this.root.querySelector('.aviso')?.remove();
    const el = h('div', { class: 'aviso', role: 'status' }, text); this.root.append(el); setTimeout(() => el.remove(), 2100);
  }

  /** Mensaje del mando: esperan su turno en cola. */
  message(who: string, text: string): void { this.mail.push({ who, text }); }
  get talking(): boolean { return this.telegram !== null || this.mail.length > 0; }

  ribbon(team: Team, big: string, small: string): void {
    this.root.querySelector('.cinta')?.remove();
    this.root.append(h('div', { class: 'cinta', style: `--eq:${NATIONS[team.nation].ui}` }, h('b', null, big), h('span', null, small)));
  }

  on(e: GameEvent): void {
    const { b } = this.s, v = this.s.view;
    switch (e.t) {
      case 'turno': { const p = b.pigs[e.pig]!, t = b.teams[e.team]!; this.ribbon(t, p.name, `${t.name} · ronda ${e.round}`); break; }
      case 'salta_turno': this.ribbon(b.teams[e.team]!, 'Todos dormidos', `${b.teams[e.team]!.name} pierde el turno roncando`); break;
      case 'dano': {
        const p = b.pigs[e.pig]!, q = v.posOf(e.pig);
        this.float(q.x, q.y + 1.5, q.z, `−${e.n}`, e.head ? 'cabeza' : 'mal', e.pig);
        if (e.head && Math.random() < 0.6) this.comic(q.x, q.y + 2.1, q.z, 'cabeza');
        if (b.teams[p.team]!.control === 'humano') v.hurtFlash(clamp(e.n / 60, 0.15, 0.6));
        break;
      }
      case 'cura': if (e.n > 0) { const q = v.posOf(e.pig); this.float(q.x, q.y + 1.5, q.z, `+${e.n}`, 'bien', e.pig); } break;
      case 'explosion': if (e.kind === 'gas') this.comic(e.x, e.y + 1.4, e.z, 'gas'); else if (e.water) this.comic(e.x, e.y + 2, e.z, 'agua'); else if (e.r > 2.2 && Math.random() < 0.75) this.comic(e.x, e.y + e.r * 0.65, e.z, 'explosion', e.r > 5); break;
      case 'golpe': if (e.hit > 0) { const q = v.posOf(e.pig); this.comic(q.x - Math.sin(b.pigs[e.pig]!.yaw) * 1.2, q.y + 1.3, q.z - Math.cos(b.pigs[e.pig]!.yaw) * 1.2, 'golpe'); } break;
      case 'muere': if (e.cause === 'agua' || e.cause === 'tiburon') this.comic(e.x, b.terrain.water + 1.2, e.z, 'agua'); else if (e.cause !== 'vacio') this.comic(e.x, e.y + 1.2, e.z, 'muerte'); break;
      case 'voz': this.say(b.pigs[e.pig]!, e.cat); break;
      case 'mensaje': this.message(e.who, e.text); break;
      case 'caja': { const q = v.posOf(e.pig); this.float(q.x, q.y + 1.9, q.z, e.kind === 'comida' ? `Ración +${e.amount}` : e.weapon ? `${weapon(e.weapon).name}${e.amount > 1 ? ` ×${e.amount}` : ''}` : e.kind === 'medalla' ? '¡Una medalla!' : e.kind === 'trampa' ? '¡Trampa!' : '¡Conseguido!', 'bien', e.pig, 1.9); break; }
      case 'roba': { const q = v.posOf(e.pig); this.float(q.x, q.y + 1.9, q.z, e.weapon ? `Robado: ${weapon(e.weapon).name}` : 'Bolsillos vacíos', 'bien', e.pig, 1.9); break; }
      case 'puntos': this.float(e.x, b.floorAt(e.x, e.z) + 2, e.z, `+${e.n}`, 'cabeza'); break;
      case 'estructura': if (e.dead) this.comic(b.structures[e.id]!.x, b.structures[e.id]!.y + 2, b.structures[e.id]!.z, 'golpe'); break;
      case 'disparo': if (chargeable(e.weapon) && this.s.human) this.lastPower.set(`${e.pig}:${e.weapon}`, b.charge > 0 ? b.charge : this.peak); break;
      default:
    }
  }
  private peak = 0;

  private comic(x: number, y: number, z: number, kind: keyof typeof COMIC, big = false): void {
    const l = COMIC[kind], f = this.float(x, y, z, l[Math.floor(Math.random() * l.length)]!, `tebeo ${kind === 'agua' ? 'azul' : kind === 'explosion' || kind === 'golpe' ? '' : 'roja'}`, -1, 0.9);
    if (big) (f.el.firstElementChild as HTMLElement).style.fontSize = '78px';
  }

  // ── Fotograma ──────────────────────────────────────────────────────────────

  update(dt: number, aiming: boolean): void {
    const { b } = this.s, p = b.activePig, human = this.s.human;
    if (b.charging) this.peak = b.charge;
    this.cardUpdate(p); this.clockUpdate(); this.teamsUpdate(); this.goalsUpdate(dt); this.gunUpdate(p, human); this.crossUpdate(p, human, aiming); this.hintsUpdate(p, human); this.touchUpdate(p, human);
    this.platesUpdate(dt); this.worldUpdate(dt); this.mailUpdate(dt);
    const f = p ? this.s.view.posOf(p.id) : this.s.view.rig.cam.position, me = b.teams.find((t) => t.control === 'humano')?.side ?? 0;
    const marks = [...b.director.marks(), ...(this.extra?.() ?? [])];
    this.pins.update(dt, marks, this.s.view, f, settings.hints && human && !!p && (b.phase === 'control' || b.phase === 'retirada') && !b.charging && this.s.view.rig.scoped < 0.5, this.extra && this.mode === 'normal' ? 430 : 0, settings.uiScale, this.input.device === 'tactil');
    this.radar.draw(dt, marks, f.x, f.z, this.camYaw(), human ? b.activeTeam!.side : me, this.s.stage.time);
    this.fast.classList.toggle('oculto', human || !p || b.phase === 'fin' || this.mode !== 'normal' || this.telegram !== null);
    this.fast.firstElementChild!.classList.toggle('mostaza', this.s.speed > 1);
    const sc = this.root.children[1] as HTMLElement; sc.classList.toggle('si', this.s.view.rig.scoped > 0.6);
  }

  private camYaw(): number { const e = this.s.view.rig.cam.matrixWorld.elements; return Math.atan2(e[8]!, e[10]!); }

  private cardUpdate(p: Pig | null): void {
    const c = this.card, { b } = this.s;
    c.root.classList.toggle('fuera', !p || b.phase === 'fin');
    if (!p) return;
    if (c.id !== p.id) {
      c.id = p.id;
      const t = b.teams[p.team]!, d = CLASSES[p.cls];
      c.root.style.setProperty('--eq', NATIONS[t.nation].ui); c.img.src = this.studio.pig(t.nation, p.cls, p.id); c.name.textContent = p.name;
      clear(c.cls); c.cls.append(insignia(p.cls), p.vehicle >= 0 ? `${d.name}, al volante` : d.name);
      c.links = clamp(Math.round(p.maxHp / 14), 4, 9); c.bar = sausage(c.links); clear(c.barBox); c.barBox.append(c.bar.el, c.hp);
    }
    c.bar.set(clamp(p.hp / p.maxHp, 0, 1)); const t = String(Math.max(0, Math.ceil(p.hp))); if (c.hp.textContent !== t) c.hp.textContent = t;
    const st: string[] = [];
    if (p.poison > 0) st.push('Envenenado'); if (p.burn > 0) st.push('Ardiendo'); if (p.panic > 0) st.push('Fuera de sí'); if (p.hidden) st.push('Camuflado'); if (p.jet > 0) st.push(`Mochila ${p.jet.toFixed(1)} s`); if (p.carry) st.push('Lleva la trufa');
    if (p.state === 'nadando') st.push('En el agua');
    if (p.vehicle >= 0) { const v = b.vehicles[p.vehicle]!; st.push(`${VEHICLES[v.kind].name}: ${Math.ceil(v.hp)} de ${v.maxHp}`); }
    const sig = st.join('|');
    if (sig !== this.sig) { this.sig = sig; clear(this.states); this.states.append(...st.map((x) => h('span', null, x))); }
  }

  private clockUpdate(): void {
    const { b } = this.s, run = b.phase === 'retirada', max = run ? 5 : b.opt.turnTime, wait = b.phase === 'control' && !b.clockOn;
    const show = b.phase === 'control' || run || b.phase === 'inicio';
    const t = show ? String(Math.ceil(Math.max(0, b.clock))) : '·';
    if (this.clock.textContent !== t) this.clock.textContent = t;
    this.dial.style.setProperty('--t', String(show ? clamp(b.clock / max, 0, 1).toFixed(3) : 0));
    this.dial.classList.toggle('prisa', show && b.clockOn && (run || b.clock < 6)); this.dial.classList.toggle('parado', wait && this.s.human);
    const r = String(b.round); if (this.round.textContent !== r) this.round.textContent = r;
    const w = Math.hypot(b.wind.x, b.wind.z), lv = Math.round(w), a = w < 0.4 ? 0 : angleDiff(this.camYaw(), Math.atan2(-b.wind.x, -b.wind.z));
    this.vane.style.transform = `rotate(${(-a * 180) / Math.PI}deg)`; this.vane.style.opacity = w < 0.4 ? '.25' : '1';
    const wt = w < 0.4 ? 'Calma' : lv < 3 ? `Brisa ${lv}` : lv < 6 ? `Viento ${lv}` : `Vendaval ${lv}`; if (this.windText.textContent !== wt) this.windText.textContent = wt;
  }

  private teamsUpdate(): void {
    const { b } = this.s;
    b.teams.forEach((t, i) => {
      const r = this.rows[i]!, all = t.pigs.map((q) => b.pigs[q]!).filter((q) => !q.captive), max = all.reduce((a, q) => a + q.maxHp, 0) || 1, hp = all.reduce((a, q) => a + (q.dead ? 0 : Math.max(0, q.hp)), 0), live = all.filter((q) => !q.dead).length;
      const sig = `${live}/${all.length}/${Math.round(hp)}/${t.score}/${b.team === i}`;
      if (sig === r.sig) return;
      r.sig = sig; r.bar.set(hp / max); r.el.classList.toggle('turno', b.team === i); if (r.pts) r.pts.textContent = String(t.score);
      if (r.troop.childElementCount !== all.length) { clear(r.troop); for (let k = 0; k < all.length; k++) r.troop.append(icon('cerdo')); }
      [...r.troop.children].forEach((c, k) => c.classList.toggle('caido', k >= live));
    });
  }

  /** En el móvil los objetivos se pliegan en una pestaña. */
  private foldGoals(on: boolean): void { this.goalsShut = on; this.goals.classList.toggle('plegada', on); this.goalTab.firstElementChild!.setAttribute('aria-expanded', String(!on)); }

  private goalsUpdate(dt: number): void {
    const o = this.s.b.director.objectives.filter((q) => q.state !== 'oculto'), sig = o.map((q) => `${q.id}${q.state}${q.have}`).join();
    // Con el dedo se pliegan tras leerlos en el turno propio, y vuelven a abrirse si cambian.
    if (this.s.human && !this.telegram && this.goalT < Infinity && (this.goalT += dt) > 6) { this.goalT = Infinity; if (cramped()) this.foldGoals(true); }
    if (sig === this.goalSig) return;
    this.goalSig = sig; clear(this.goals); this.goalT = 0; this.foldGoals(false); if (o.length) this.goals.append(this.goalTab);
    for (const q of o) this.goals.append(h('li', { class: q.state }, h('i', null, q.state === 'hecho' ? icon('ok') : q.state === 'fallado' ? icon('cruz') : null), h('span', null, q.text, q.need > 1 && q.state === 'activo' ? h('b', null, ` ${q.have}/${q.need}`) : null)));
  }

  private gunUpdate(p: Pig | null, human: boolean): void {
    const { b } = this.s, g = this.gun, show = !!p && human && (b.phase === 'control' || b.phase === 'inicio' || b.phase === 'accion') && this.mode === 'normal';
    g.root.classList.toggle('oculto', !show);
    const id = p ? b.weaponOf(p) : null, ch = !!id && show && chargeable(id) && b.usable(p!, id);
    this.power.root.classList.toggle('oculto', !ch);
    if (ch) {
      this.power.root.style.setProperty('--f', String(b.charging ? b.charge : 0));
      const u = this.lastPower.get(`${p!.id}:${id}`); this.power.last.classList.toggle('oculto', u === undefined || u <= 0); if (u !== undefined) this.power.root.style.setProperty('--u', String(u));
    }
    if (!show || !id) return;
    const n = b.ammo(p!, id), ok = b.usable(p!, id), sig = `${id}/${n}/${ok}/${this.input.device}`;
    if (sig === g.sig) return;
    g.sig = sig; const d = weapon(id);
    g.img.src = this.studio.weapon(id); g.name.textContent = d.name; g.ammo.textContent = ammoText(n);
    g.info.textContent = !ok ? (d.free ? 'Ya la has usado este turno' : 'Ya has atacado') : d.free ? 'No gasta el ataque' : d.use.kind === 'strike' || d.use.kind === 'warp' ? 'Elige el sitio en el mapa' : chargeable(id) ? 'Mantén y suelta' : CAT_NAME[d.cat];
    g.root.classList.toggle('gastada', !ok);
  }

  private crossUpdate(p: Pig | null, human: boolean, aiming: boolean): void {
    const { b, view } = this.s, c = this.cross, a = view.aim, on = !!p && human && aiming && b.phase === 'control' && this.mode === 'normal' && view.rig.shot.k === 'cerdo' && view.rig.settled;
    c.root.classList.toggle('oculto', !on);
    if (!on || !p) return;
    const use = weapon(b.weaponOf(p)).use, cp = Math.cos(b.aimPitch), pos = view.posOf(p.id);
    let x: number, y: number, z: number;
    if (a?.end && !a.arc) { x = a.end.x; y = a.end.y; z = a.end.z; } else { const d = 16; x = pos.x - Math.sin(b.aimYaw) * cp * d; y = pos.y + 1.1 + Math.sin(b.aimPitch) * d; z = pos.z - Math.cos(b.aimYaw) * cp * d; }
    const q = view.project(x, y, z, this.p), { w, h: H } = this.s.stage.size, k = settings.uiScale;
    c.root.style.transform = `translate(${(clamp(q.x, 30, w - 30) / k).toFixed(1)}px, ${(clamp(q.y, 60, H - 130) / k).toFixed(1)}px)`;
    const t = a && a.pig >= 0 ? b.pigs[a.pig]! : null, ally = t && b.allied(p, t);
    c.root.classList.toggle('blanco', !!t && !ally); c.root.classList.toggle('amigo', !!ally);
    c.svg.style.opacity = use.kind === 'melee' || use.kind === 'touch' || use.kind === 'self' || use.kind === 'skip' || use.kind === 'place' || use.kind === 'dig' ? '0.25' : '1';
    const dist = t ? Math.hypot(t.pos.x - pos.x, t.pos.z - pos.z) : 0;
    const text = t ? `${ally ? '¡Es de los tuyos!' : t.name} · ${Math.round(dist)} m` : use.kind === 'throw' || (use.kind === 'launch' && !use.fixed) ? `${Math.round((b.aimPitch * 180) / Math.PI)}°` : '';
    if (c.text.textContent !== text) c.text.textContent = text;
  }

  private hintsUpdate(p: Pig | null, human: boolean): void {
    const { b } = this.s, out: [string, string, boolean?][] = [], pad = this.input.device === 'mando';
    if (p && human && this.mode === 'normal') {
      const v = b.phase === 'control' || b.phase === 'retirada' ? nearVehicle(b, p) : null;
      if (p.vehicle >= 0) out.push([pad ? 'X' : 'E', 'Bajar del vehículo', true]); else if (v) out.push([pad ? 'X' : 'E', `Subir: ${VEHICLES[v.kind].name}`, true]);
      if (settings.hints) {
        if (b.phase === 'control') { if (b.selectable().length > 1) out.push([pad ? '↓' : 'C', 'Otro marrano']); out.push([pad ? 'Y' : 'Q', 'Armas'], [pad ? '↑' : 'M', 'Mapa'], [pad ? 'Select' : 'Intro', 'Acabar turno']); } else if (b.phase === 'retirada') out.push([pad ? 'Select' : 'Intro', 'Ya estoy a salvo']);
      }
    }
    const sig = JSON.stringify(out);
    if (sig === this.hintSig) return;
    this.hintSig = sig; clear(this.hints);
    for (const [k, t, big] of out) this.hints.append(h('div', { class: big ? 'gorda' : '' }, t, h('kbd', null, k)));
  }

  private touchSig = '';
  /** Con el dedo solo se enseñan los botones que sirven en ese momento. */
  private touchUpdate(p: Pig | null, human: boolean): void {
    if (this.input.device !== 'tactil') return;
    const { b } = this.s, live = !!p && human && this.mode === 'normal' && (b.phase === 'control' || b.phase === 'retirada' || b.phase === 'inicio' || b.phase === 'accion' || b.phase === 'vuelo'), inside = live && p!.vehicle >= 0;
    const on = { reposo: !live, 'hay-coche': inside || (live && !!nearVehicle(b, p!)), 'hay-otro': live && !b.charging && b.selectable().length > 1, dentro: inside, cerca: this.input.zoomed, corre: b.phase === 'retirada' }, sig = Object.values(on).join();
    if (sig === this.touchSig) return;
    this.touchSig = sig; for (const [k, v] of Object.entries(on)) this.touch.classList.toggle(k, v);
  }

  /** Barra de instrucciones del mapa. */
  mapBar(kind: 'normal' | 'mapa' | 'blanco', weaponName = '', turns = false): void {
    this.mode = kind; this.bar.classList.toggle('oculto', kind === 'normal'); clear(this.bar); this.root.classList.toggle('enmapa', kind !== 'normal');
    if (kind === 'normal') return;
    const touch = this.input.device === 'tactil';
    if (kind === 'blanco') this.bar.append(h('h3', null, weaponName), h('span', null, touch ? 'Toca el sitio y pulsa lanzar.' : turns ? 'Clic: lanzar. Rueda: girar el ataque.' : 'Clic: lanzar ahí.'), ...(touch || turns ? [h('button', { class: 'btn peq claro', onclick: () => this.hooks.command('gira') }, 'Girar')] : []), h('button', { class: 'btn peq', onclick: () => this.hooks.command('lanza') }, 'Lanzar'), h('button', { class: 'btn peq claro', onclick: () => this.hooks.command('cancela') }, 'Volver'));
    else this.bar.append(h('span', null, touch ? 'Arrastra para mover el mapa.' : 'Arrastra para mover, rueda para acercar.'), h('button', { class: 'btn peq claro', onclick: () => this.hooks.command('cancela') }, 'Volver'));
  }

  private platesUpdate(dt: number): void {
    const { b, view } = this.s, cam = view.rig.cam.position, me = b.teams.find((t) => t.control === 'humano')?.side ?? -1, k = settings.uiScale;
    this.occl = (this.occl + 1) % Math.max(1, b.pigs.length * 3);
    for (const p of b.pigs) {
      let l = this.plates[p.id];
      if (!l) { const hp = h('div', { class: 'v' }), t = b.teams[p.team]!, root = h('div', { class: 'placa', style: `--eq:${NATIONS[t.nation].ui}` }, h('div', null, h('div', { class: 'n' }, settings.glyphs ? glyphSvg(t.nation) : null, h('span', null, p.name)), hp)); this.world.append(root); l = { root, hp, shown: p.hp, seen: 0, on: true, x: 0, y: 0, d: 0, s: 1, half: p.name.length * 3.7 + 8, up: 0, bare: false }; this.plates[p.id] = l; hp.textContent = String(Math.ceil(p.hp)); }
      const foe = b.teams[p.team]!.side !== me, pos = view.posOf(p.id);
      // De vez en cuando se mira si algo tapa a este marrano.
      if (this.occl === p.id * 3) { const dx = pos.x - cam.x, dy = pos.y + 1.1 - cam.y, dz = pos.z - cam.z, d = Math.hypot(dx, dy, dz) || 1, o = { x: cam.x, y: cam.y, z: cam.z }, dir = { x: dx / d, y: dy / d, z: dz / d }; this.hidden.set(p.id, !!b.terrain.raycast(o, dir, d - 0.8) || !!b.solids.raycast(o, dir, d - 0.8, p.vehicle >= 0 ? -2 - p.vehicle : -9999)); }
      const q = view.project(pos.x, pos.y + (p.vehicle >= 0 ? 3.1 : p.bigHead ? 2.35 : 1.95), pos.z, this.p), hid = this.hidden.get(p.id) ?? false;
      const want = !p.dead && q.on && settings.names && !this.bubbles.has(p.id) && !(p.hidden && foe && me >= 0) && !(p.id === b.active && view.rig.inside) && b.phase !== 'fin' && q.d < 95 && !(hid && foe) && !(this.s.human && p.id === b.active && view.rig.shot.k === 'cerdo') ? (hid ? 0.4 : clamp(1.35 - q.d / 85, 0.4, 1)) : 0;
      l.seen = damp(l.seen, want, 12, dt);
      const on = l.seen > 0.03; if (on !== l.on) { l.on = on; l.root.style.display = on ? '' : 'none'; }
      if (!on) { l.shown = p.hp; continue; }
      l.s = clamp(1.12 - q.d / 120, 0.62, 1); l.x = q.x / k; l.y = q.y / k; l.d = q.d; l.root.style.opacity = l.seen.toFixed(2);
      if (Math.abs(l.shown - p.hp) > 0.5) l.shown += Math.sign(p.hp - l.shown) * Math.min(Math.abs(p.hp - l.shown), dt * Math.max(26, Math.abs(p.hp - l.shown) * 3)); else l.shown = p.hp;
      const t = String(Math.max(0, Math.ceil(l.shown))); if (l.hp.textContent !== t) l.hp.textContent = t;
    }
    this.spread(dt);
  }

  private readonly crowd: Plate[] = []; private readonly boxes: number[] = [];
  /** Cuando los marranos se amontonan, el más cercano conserva el nombre y los demás se apartan hacia arriba. */
  private spread(dt: number): void {
    const l = this.crowd, bx = this.boxes; l.length = bx.length = 0;
    for (const p of this.plates) if (p?.on) l.push(p);
    l.sort((a, c) => a.d - c.d);
    const hit = (x0: number, y0: number, x1: number, y1: number): boolean => { for (let i = 0; i < bx.length; i += 4) if (x0 < bx[i + 2]! && x1 > bx[i]! && y0 < bx[i + 3]! && y1 > bx[i + 1]!) return true; return false; };
    for (const p of l) {
      const hw = 21 * p.s, hh = 25 * p.s, nw = p.half * p.s, nh = 17 * p.s; let up = 0;
      while (up < hh * 3.5 && hit(p.x - hw, p.y - up - hh, p.x + hw, p.y - up)) up += hh * 0.5;
      const y = p.y - up, m = p.bare ? 6 : 0;
      p.bare = hit(p.x - nw - m, y - hh - nh, p.x + nw + m, y - hh); p.root.classList.toggle('pelada', p.bare);
      bx.push(p.x - hw, y - hh, p.x + hw, y); if (!p.bare) bx.push(p.x - nw, y - hh - nh, p.x + nw, y - hh);
      p.up = damp(p.up, up, 14, dt);
      p.root.style.transform = `translate(${p.x.toFixed(1)}px, ${(p.y - p.up).toFixed(1)}px) scale(${p.s.toFixed(3)})`;
    }
  }

  private readonly timers: { p: { x: number; y: number; z: number }; s: number }[] = []; private readonly counts: Float[] = [];
  private worldUpdate(dt: number): void {
    const { view } = this.s, k = settings.uiScale, { w } = this.s.stage.size;
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i]!; f.t += dt;
      if (f.t > f.life) { f.el.remove(); this.floats.splice(i, 1); continue; }
      const q = view.project(f.x, f.y, f.z, this.p);
      f.el.style.transform = `translate(${(q.x / k).toFixed(1)}px, ${(q.y / k).toFixed(1)}px)`; f.el.style.visibility = q.on ? '' : 'hidden';
    }
    for (const [id, f] of this.bubbles) {
      f.t += dt;
      const p = this.s.b.pigs[id]!;
      if (f.t > f.life || (p.dead && f.t > 0.4) || (id === this.s.b.active && this.s.b.charging)) { f.el.remove(); this.bubbles.delete(id); continue; }
      const a = view.posOf(id), q = view.project(a.x, a.y + (p.vehicle >= 0 ? 3 : p.bigHead ? 2.2 : 1.8), a.z, this.p), m = 138 * k;
      f.el.style.transform = `translate(${(clamp(q.x, m, w - m) / k).toFixed(1)}px, ${(Math.max(120 * k, q.y) / k).toFixed(1)}px)`; f.el.style.visibility = q.on ? '' : 'hidden';
    }
    // Segundos que faltan en las bombas de relojería.
    view.objects.timers(this.timers);
    while (this.counts.length > this.timers.length) { this.counts.pop()!.el.remove(); }
    this.timers.forEach((t, i) => {
      let f = this.counts[i];
      if (!f) { const el = h('div', { class: 'flota cuenta' }, h('b')); this.world.append(el); f = { el, x: 0, y: 0, z: 0, t: 0, pig: -1, life: 1e9 }; this.counts[i] = f; }
      const q = view.project(t.p.x, t.p.y + 0.75, t.p.z, this.p), tx = String(Math.max(0, Math.ceil(t.s)));
      f.el.style.transform = `translate(${(q.x / k).toFixed(1)}px, ${(q.y / k).toFixed(1)}px)`; f.el.style.visibility = q.on ? '' : 'hidden'; if (f.el.firstElementChild!.textContent !== tx) f.el.firstElementChild!.textContent = tx;
    });
  }

  private mailUpdate(dt: number): void {
    if (this.telegram) { this.telegram.t -= dt; if (this.telegram.t <= 0) { this.telegram.el.remove(); this.telegram = null; } return; }
    const m = this.mail.shift();
    if (!m) return;
    const who = SPEAKERS[m.who] ?? SPEAKERS.cochinillo!;
    this.onTelegram?.(m.who, m.text);
    const el = h('div', { class: 'telegrama toca', onclick: () => { if (this.telegram) this.telegram.t = 0; } }, h('img', { src: this.studio.pig(who.nation, who.cls, who.seed, { px: 200 }), alt: '' }), h('div', null, h('h3', null, who.name), h('p', null, m.text)), h('span', { class: 'cierra', 'aria-hidden': 'true' }, icon('cruz')));
    this.root.append(el); this.telegram = { el, t: 2.2 + m.text.length * 0.056 };
  }

  dispose(): void { this.root.remove(); this.input.onStick = () => undefined; }
}
