import { dist2 } from '../core/math';
import type { ClassId } from '../data/classes';
import type { NationId } from '../data/nations';
import { INF, type Inventory, type WeaponId } from '../data/weapons';
import type { BattleScreen, BattleSpec, Coach } from '../game/battleScreen';
import type { Device } from '../game/input';
import { MapBuilder } from '../maps/builder';
import type { Battle } from '../sim/battle';
import type { Mark } from '../sim/director';
import { placeStructure } from '../sim/physics';
import type { BattleMap, GameEvent, Pig, PigSetup } from '../sim/types';
import { cramped, h, icon } from '../ui/dom';
import { castFor } from './index';

// ── El campo ─────────────────────────────────────────────────────────────────

/** Lo que hay que romper en cada ejercicio, para volver a plantarlo si ya no está. */
const TARGETS = {
  mono: [['espantapajaros', -7.5, 3, 0.2]],
  paja: [['casa_paja', 12, -9, 0.5]],
  patio: [['espantapajaros', -13.5, -12.4, 0.2], ['espantapajaros', -11, -13.2, -0.1], ['espantapajaros', -8.6, -12.2, 0.4]],
  polvorin: [['polvorin', 7, -32, 0.3]],
  casa: [['casa_madera', -14, -29, 0.6]],
} as const;
type Target = keyof typeof TARGETS;
/** Aguante de los blancos: el muñeco cae de un tiro y las casas, de un buen impacto. */
const TOUGH: Partial<Record<Target, number>> = { mono: 3, paja: 26, casa: 40 };
const hpOf = (t: Target): { hp?: number } => (TOUGH[t] ? { hp: TOUGH[t] } : {});

export const field = (): BattleMap => {
  const m = new MapBuilder({ id: 'instruccion', name: 'Campo de la Pocilga', size: 88, biome: 'dehesa', sky: 'manana', wind: 0 })
    .base(2.8).hills(1.4, 28).hill(-34, -8, 12, 3.2).hill(34, -20, 13, 3.6).hill(32, 30, 11, 2.4).hill(-32, 28, 12, 2.2)
    .flatBox(0, -1, 19, 38, 0, 2.9, 7)
    .road([[0, 24], [0.6, 12], [-0.4, 0], [1.6, -14], [0, -26], [2, -44]], 2.2)
    // El corral de los novatos
    .pen('valla', 0, 29.5, 8.6, 7.4)
    // La tapia de las granadas
    .row('muro_alto', -16.5, -8.4, -5.6, -8.4)
    // El campamento
    .put('tienda', 14, 27, -0.5).put('tienda', 17.5, 20.5, -0.9).put('bandera', 11.4, 21.4).put('pozo', 18.5, 13, 0).put('cajas', 12.6, 15.8, 0.4).put('sacos', -12, 14.5, 0.5).put('sacos', -15.5, 10.5, 1.1).put('fardo', -13, 24, 0.3).put('fardo', -14.2, 25.3, 0.9)
    .put('cartel', 3.4, 20.2, 0.3).put('torre_vigia', -21, 33, 0.4)
    // Parapetos para el examen
    .put('sacos', 5.5, -7, 0.1).put('sacos', -4, -18, 0.2).put('sacos', 12, -20.5, -0.4).put('fardo', 3, -22.6, 0.4).put('fardo', -8.6, -21.4, 1.2)
    .vehicle('tanque', 13.4, 5.5, 0.35, 'escuela')
    .zone('andar', 4.4, 25.4, 1.8, 'El corro').zone('saltar', 0.5, 13, 2.1, 'El corro').zone('mono', -7.5, 3, 1.5, 'El espantapájaros').zone('paja', 12, -9, 3.4, 'La casa de paja').zone('patio', -11, -12.6, 4, 'Los muñecos')
    .zone('caja', 0, 0, 1.6, 'La caja').zone('polvorin', 7, -32, 2.6, 'El polvorín').zone('tanque', 13.4, 5.5, 2.9, 'El tanque').zone('casa', -14, -29, 4, 'La casa de madera')
    .spawn(0, [[4, 33]], [0, 13]);
  for (const [tag, l] of Object.entries(TARGETS)) for (const [prop, x, z, yaw] of l) m.put(prop, x, z, yaw, { tag, ...hpOf(tag as Target) });
  const b = m.nature(30, 24, 10, (x, z) => Math.abs(x) > 20 || z < -38).build();
  for (const z of b.zones) z.show = false;
  return b;
};

// ── Las lecciones ────────────────────────────────────────────────────────────

/** Lo que queda anotado para el diploma. */
export interface Grade { from: number; name: string; lost: number; skipped: number; shots: number; time: number }
export const newGrade = (from = 0): Grade => ({ from, name: 'Un recluta', lost: 0, skipped: 0, shots: 0, time: 0 });

interface Lesson {
  id: string; title: string;
  /** Lo que dice el sargento. */
  say: string;
  /** Lo que hay que hacer. Entre corchetes, el mando que toca. */
  todo: string;
  /** Ayuda si se atasca. */
  tip: string;
  zone?: string;
  begin?: (d: Drill) => void;
  ok: (d: Drill) => boolean;
}

const KEYS: Record<Device, Record<string, string[]>> = {
  raton: { mira: ['Ratón'], anda: ['W', 'A', 'S', 'D'], salta: ['Espacio'], macuto: ['Q'], tira: ['Clic izq.'], cerca: ['Clic der.'], sube: ['E'], cambia: ['C'], fin: ['Intro'] },
  mando: { mira: ['Palanca der.'], anda: ['Palanca izq.'], salta: ['A'], macuto: ['Y'], tira: ['RT'], cerca: ['LT'], sube: ['X'], cambia: ['Cruceta abajo'], fin: ['Select'] },
  tactil: { mira: ['Arrastra a la derecha'], anda: ['Arrastra a la izquierda'], macuto: ['Toca el arma'] },
};
/** Con los dedos se enseña el dibujo del botón. */
const BUTTONS: Record<string, string> = { salta: 'salto', tira: 'mira', cerca: 'mas', sube: 'volante', cambia: 'cambio', fin: 'bandera' };

const inZone = (d: Drill, id: string): boolean => { const z = d.b.zones.find((q) => q.id === id), p = d.pig; return !!z && !!p && p.onGround && dist2(p.pos.x, p.pos.z, z.x, z.z) < z.r; };
const broken = (t: Target) => (d: Drill): boolean => d.b.structures.filter((s) => s.tag === t).length > 0 && d.planted === t && d.b.structures.some((s) => s.tag === t && s.dead && !d.gone.has(s.id));

export const LESSONS: readonly Lesson[] = [
  {
    id: 'andar', title: 'Andar sin tropezar', zone: 'andar', ok: (d) => inZone(d, 'andar'),
    say: '¡Firmes! Soy el sargento Morcón. Hoy vas a aprender a volver a casa con las mismas patas que has traído.',
    todo: 'Para mirar, [mira]; para andar, [anda]. Métete en el corro de luz.', tip: 'El corro también sale en el mapa redondo de la esquina, en amarillo.',
  },
  {
    id: 'saltar', title: 'Saltar la valla', zone: 'saltar', ok: (d) => inZone(d, 'saltar'),
    say: 'Una valla es un enemigo que no dispara. Empezamos por ahí.',
    todo: 'Coge carrerilla y salta con [salta]. El siguiente corro te espera al otro lado.', tip: 'Corre hacia la valla y salta justo antes de tocarla.',
  },
  {
    id: 'macuto', title: 'El macuto', begin: (d) => { d.hold('pala'); }, ok: (d) => d.b.weaponOf(d.pig ?? d.b.pigs[0]!) === 'fusil',
    say: 'Todo lo que pincha, quema o explota vive en el macuto. Mi bocadillo también, y el bocadillo no se toca.',
    todo: 'Abre el macuto con [macuto] y saca el fusil.', tip: 'Las armas de fuego están en su propio apartado del macuto.',
  },
  {
    id: 'fusil', title: 'Dar en el blanco', zone: 'mono', begin: (d) => { d.plant('mono'); }, ok: broken('mono'),
    say: 'Ese espantapájaros me debe dinero.',
    todo: 'Pon la cruz encima y dispara con [tira]. Con [cerca] lo ves más de cerca.', tip: 'Acércate un poco: con el fusil, cuanto más cerca, menos excusas.',
  },
  {
    id: 'bazuca', title: 'Medir la fuerza', zone: 'paja', begin: (d) => { d.plant('paja'); d.lend('bazuca'); }, ok: broken('paja'),
    say: 'En esa casa de paja vivía el primer cerdito. Se mudó hace tiempo, así que sin miedo.',
    todo: 'Te presto mi bazuca: está en el macuto. Mantén [tira] para cargar y suelta. Los puntos enseñan por dónde irá.', tip: 'Si se queda corto, carga más o apunta más arriba. La raya blanca marca la fuerza de tu último tiro.',
  },
  {
    id: 'granada', title: 'Por encima de la tapia', zone: 'patio', begin: (d) => { d.plant('patio'); d.lend('granada'); }, ok: broken('patio'),
    say: 'Detrás de esa tapia se esconden tres muñecos muy insolentes.',
    todo: 'Saca la granada, apunta hacia arriba y pásala por encima con [tira]. Estalla a los tres segundos.', tip: 'Acércate a la tapia: una granada no llega tan lejos como un cohete.',
  },
  {
    id: 'caja', title: 'Regalos del cielo', zone: 'caja', begin: (d) => { d.gift(); }, ok: (d) => d.opened,
    say: 'Las cajas no traen remitente. Tú no preguntes y da las gracias.',
    todo: 'Pisa la caja para abrirla. Las de madera traen armas; las verdes, comida que cura.', tip: 'Sigue el corro de luz: la caja ha caído dentro.',
  },
  {
    id: 'aire', title: 'Que trabajen otros', zone: 'polvorin', begin: (d) => { d.plant('polvorin'); d.lend('bombardeo'); }, ok: broken('polvorin'),
    say: 'Lo bueno de la aviación es que el riesgo lo corre la aviación.',
    todo: 'Saca el bombardeo que venía en la caja, pulsa [tira] y señala el polvorín en el mapa.', tip: 'En el mapa, el polvorín es lo que está dentro del corro de luz, al norte del todo.',
  },
  {
    id: 'tanque', title: 'Carné de conducir', zone: 'tanque', begin: (d) => { d.plant('casa'); }, ok: (d) => broken('casa')(d) || d.tankless,
    say: 'El tanque es propiedad del ejército. Si lo rayas, lo pagas.',
    todo: 'Acércate al tanque y súbete con [sube]. Luego derriba la casa de madera a cañonazos.', tip: 'El cañón también se carga: mantén y suelta. La casa está al noroeste, dentro del corro.',
  },
  {
    id: 'examen', title: 'El examen', ok: () => false,
    say: 'Se acabó el recreo. Hacen de enemigo dos cocineros disfrazados. No les cojas cariño.', todo: '', tip: '',
  },
];
const EXAM = LESSONS.length - 1;

/** Parte del examen que toca explicar ahora. */
type Step = 'llega' | 'turno' | 'ataca' | 'huye' | 'ellos' | 'otro';
const STEPS: Record<Step, string> = {
  llega: 'Te mando un compañero. En cada turno sale un marrano distinto.',
  turno: 'Antes de moverte puedes cambiar de marrano con [cambia]. El reloj corre desde el primer paso: tienes 45 segundos.',
  ataca: 'Muévete, busca un buen sitio y ataca. Solo hay un ataque por turno. Si prefieres no atacar, acaba con [fin].',
  huye: '¡Cinco segundos para esconderte! Corre detrás de algo que no sea de paja.',
  ellos: 'Ahora les toca a ellos. Tú, ni respires.',
  otro: 'Este turno sale el otro marrano. Derriba a los dos cocineros y habrás aprobado.',
};

// ── El sargento ──────────────────────────────────────────────────────────────

/** Lleva la clase: enseña el ejercicio, mira si sale y pasa al siguiente. */
export class Drill implements Coach {
  i = -1;
  readonly b: Battle;
  /** Objetivo plantado para este ejercicio y restos de los anteriores. */
  planted: Target | '' = ''; readonly gone = new Set<number>();
  opened = false;
  private t = 0; private rest = 0; private tries = 0; private tipped = false;
  private dev: Device; private step: Step | '' = ''; private called = false; private landed = false; private turns = 0;
  private crate = -1;
  /** Queda por enseñar dónde está el blanco. */
  private look = false;
  private readonly head = h('h3'); private readonly count = h('small'); private readonly said = h('p', { class: 'dice' }); private readonly text = h('p', { class: 'haz' }); private readonly hint = h('p', { class: 'pista oculto' });
  private readonly jump = h('button', { class: 'btn peq claro', onclick: () => this.skip() }, 'Saltar ejercicio');
  private readonly beads = h('div', { class: 'cuentas', 'aria-hidden': 'true' }, ...LESSONS.map(() => h('i')));
  private readonly tab = h('button', { class: 'dobla', onclick: () => { this.fold(!this.shut); this.handy = this.shut; this.read = Infinity; } }, icon('flecha'));
  private readonly box: HTMLElement;
  /** Cartel plegado, si lo ha plegado el jugador y cuánto queda para que se pliegue solo. */
  private shut = false; private handy = false; private read = Infinity;

  constructor(private readonly s: BattleScreen, private readonly grade: Grade) {
    this.b = s.b; this.dev = s.ctx.input.device; grade.name = this.b.pigs[0]!.name;
    this.box = h('section', { class: 'leccion oculto', 'aria-live': 'polite', 'aria-label': 'Ejercicio' }, h('img', { alt: 'Sargento Morcón', src: s.ctx.studio.pig('espana', 'comando', 2, { act: 'senala' }) }),
      h('div', { class: 'cabeza' }, this.count, this.head), this.said, this.text, this.hint, h('div', { class: 'pie' }, this.beads, this.jump), this.tab);
    s.hud.root.append(this.box);
    s.hud.root.dataset.aula = '0';
    s.hud.extra = () => this.b.zones.flatMap((z, id): Mark[] => (z.show ? [{ kind: z.id === 'andar' || z.id === 'saltar' ? 'llegar' : z.id === 'caja' || (z.id === 'tanque') ? 'recoger' : 'romper', what: 'zona', id, x: z.x, y: this.b.terrain.heightAt(z.x, z.z), z: z.z, r: z.r * 0.6, label: z.label }] : []));
  }

  /** El marrano que da la clase. */
  get pig(): Pig | null { const p = this.b.activePig; return p && p.team === 0 && !p.dead ? p : null; }
  /** Sin tanque no hay examen de conducir. */
  get tankless(): boolean { return this.b.vehicles.every((v) => v.dead); }
  private get mine(): Pig[] { return this.b.alive(0); }

  // ── Material ───────────────────────────────────────────────────────────────

  /** Pone un arma en la mano si la lleva encima. */
  hold(id: WeaponId): void { const p = this.pig; if (p && this.b.ammo(p, id)) this.b.command({ c: 'arma', id }); }
  lend(id: WeaponId): void { for (const p of this.mine) p.inv[id] = id === 'bombardeo' ? Math.max(1, p.inv[id] ?? 0) : INF; }
  /** Prepara el blanco del ejercicio; si alguien lo ha roto antes, planta otro. */
  plant(t: Target): void {
    const { b } = this; this.planted = t;
    for (const s of b.structures) if (s.tag === t && s.dead) this.gone.add(s.id);
    if (b.structures.some((s) => s.tag === t && !s.dead)) return;
    for (const [prop, x, z, yaw] of TARGETS[t]) placeStructure(b, { prop, x, z, yaw, scale: 1, seed: b.structures.length, tag: t, ...hpOf(t) });
  }
  gift(): void {
    const { b } = this, p = this.pig ?? this.mine[0], z = b.zones.find((q) => q.id === 'caja')!;
    // Cae a unos pasos, hacia el centro del campo.
    const at = p ? b.freeSpot(p.pos.x * 0.55, p.pos.z > -4 ? p.pos.z - 9 : p.pos.z + 9, 5) : { x: 0, z: 0 };
    z.x = at.x; z.z = at.z;
    this.crate = b.addCrate({ kind: 'arma', x: at.x, z: at.z, weapon: 'bombardeo', amount: 1, tag: 'regalo' }, true).id;
  }

  private fold(on: boolean): void { this.shut = on; this.box.classList.toggle('plegada', on); this.tab.setAttribute('aria-expanded', String(!on)); this.tab.setAttribute('aria-label', on ? 'Ver el ejercicio' : 'Plegar el cartel'); }
  /** Enseña el cartel el tiempo de leerlo. */
  private unfold(text: string): void { this.fold(false); this.handy = false; this.read = 3.5 + text.length * 0.06; }

  // ── Marcha de la clase ─────────────────────────────────────────────────────

  private open(i: number): void {
    const L = LESSONS[i]!; this.i = i; this.t = 0; this.rest = 0; this.tries = 0; this.tipped = false; this.opened = false;
    for (const z of this.b.zones) z.show = false;
    L.begin?.(this); this.zone(L.zone); this.look = i > 2 && i !== 6 && i < EXAM;
    this.s.hud.root.dataset.aula = String(i);
    this.box.classList.remove('oculto', 'hecha'); this.box.classList.toggle('prueba', i === EXAM);
    this.jump.classList.toggle('oculto', i === EXAM); this.hint.classList.add('oculto');
    [...this.beads.children].forEach((c, k) => { c.className = k < i ? 'si' : k === i ? 'es' : ''; });
    if (i === EXAM) this.explain('llega');
    this.unfold(L.todo); this.paint(); this.s.ctx.sound.narrate(L.say, 'morcon'); this.s.ctx.sound.play('papel', { v: 0.6 });
  }
  private zone(id?: string): void { for (const z of this.b.zones) z.show = z.id === id; }

  private paint(): void {
    const L = LESSONS[this.i]!; this.dev = this.s.ctx.input.device;
    this.count.textContent = this.i === EXAM ? 'Prueba final' : `Ejercicio ${this.i + 1} de ${EXAM}`; this.head.textContent = L.title;
    this.said.textContent = L.say; this.fill(this.text, this.i === EXAM ? STEPS[this.step || 'llega'] : L.todo); this.fill(this.hint, L.tip);
    this.jump.replaceChildren('Saltar ejercicio', ...(this.dev === 'raton' ? [h('kbd', null, 'N')] : []));
  }
  private fill(el: HTMLElement, text: string): void {
    const k = KEYS[this.dev];
    el.replaceChildren(...text.split(/(\[\w+\])/).flatMap((q): (Node | string)[] => {
      const m = /^\[(\w+)\]$/.exec(q); if (!m) return [q];
      const l = k[m[1]!];
      if (!l) return [h('span', { class: 'dedo', role: 'img', 'aria-label': 'el botón con este dibujo' }, icon(BUTTONS[m[1]!] ?? 'mira'))];
      return [h('span', { class: 'llaves' }, ...l.map((c) => h('kbd', null, c)))];
    }));
  }

  private pass(): void {
    this.rest = this.i === 2 ? 0.7 : 1.5; this.box.classList.add('hecha'); this.zone();
    [...this.beads.children][this.i]!.className = 'si';
    this.s.ctx.sound.click(this.i === EXAM ? 'premio' : 'sello');
  }
  /** Pasa al siguiente ejercicio sin hacer este. */
  skip(): void {
    if (this.i < 0 || this.i >= EXAM || this.rest > 0) return;
    this.grade.skipped++; this.s.ctx.sound.click('pasa'); if (this.i === 6) this.lend('bombardeo');
    this.open(this.i + 1);
  }
  get skippable(): boolean { return this.i >= 0 && this.i < EXAM; }

  /** Kit de clase: vida entera y munición de lo que se está practicando. */
  private refill(): void {
    for (const p of this.mine) { p.hp = p.maxHp; p.poison = 0; if (this.i >= 4) p.inv.bazuca = INF; if (this.i >= 5) p.inv.granada = INF; if (this.i === 7) this.lend('bombardeo'); }
    for (const v of this.b.vehicles) if (!v.dead) v.hp = v.maxHp;
  }

  // ── Examen ─────────────────────────────────────────────────────────────────

  private explain(k: Step): void { if (this.step === k) return; this.step = k; this.fill(this.text, STEPS[k]); if (!this.handy) this.unfold(STEPS[k]); }

  /** Llega el compañero y se cierra el turno: el examen empieza en el siguiente. */
  private summon(): void {
    const { b } = this; this.called = true;
    const kit: Inventory = { fusil: INF, bayoneta: INF, granada: 3, bazuca: 3, pasar: INF };
    for (const p of this.mine) { p.hp = p.maxHp; p.inv = { ...kit }; }
    const at = b.freeSpot(-3.5, 6, 6);
    b.director.run({ do: 'refuerzos', team: 0, pigs: [{ cls: 'recluta', x: at.x, z: at.z, inv: kit }] });
    b.command({ c: 'fin' });
  }
  private enemy(): void {
    const { b } = this, l: [ClassId, number, number][] = [['recluta', 8, -19], ['recluta', -5, -22]];
    this.landed = true;
    b.director.run({ do: 'refuerzos', team: 1, pigs: l.map(([cls, x, z]): PigSetup => { const at = b.freeSpot(x, z, 6); return { cls, x: at.x, z: at.z, hp: 32, ai: 'quieto', trait: null }; }) });
    b.director.run({ do: 'objetivo', id: 'examen' }); b.round = 1;
    this.s.hud.root.dataset.aula = 'examen';
  }
  private advise(): void {
    const { b } = this;
    if (!this.landed) return;
    if (b.activeTeam?.id !== 0) { if (b.phase === 'control' || b.phase === 'inicio') this.explain('ellos'); return; }
    if (b.phase === 'retirada') this.explain('huye');
    else if (b.phase === 'control') this.explain(b.moved ? 'ataca' : this.turns > 1 ? 'otro' : 'turno');
  }

  // ── Coach ──────────────────────────────────────────────────────────────────

  on(e: GameEvent): void {
    const { b } = this, exam = this.called;
    switch (e.t) {
      case 'turno':
        if (exam) { if (e.team === 0) { this.turns++; if (!this.landed) this.enemy(); } break; }
        this.s.hud.root.querySelector('.cinta')?.remove(); this.refill();
        break;
      case 'disparo': if (b.pigs[e.pig]!.team === 0) { this.tries++; this.grade.shots++; } break;
      case 'caja': if (e.id === this.crate) this.opened = true; break;
      case 'muere':
        if (b.pigs[e.pig]!.team !== 0) break;
        this.grade.lost++;
        if (!exam) {
          // Siempre hay otro recluta en la cola.
          const z = b.zones.find((q) => q.show), at = this.i < 1 ? { x: 3, z: 32 } : b.freeSpot(this.i < 2 ? 2 : 1, z ? Math.min(18, z.z + 14) : 12, 6);
          b.director.run({ do: 'refuerzos', team: 0, pigs: [{ cls: 'recluta', x: at.x, z: at.z }] });
          this.s.hud.message('morcon', 'El siguiente. El anterior era muy valiente y muy torpe.');
        }
        break;
      case 'fin': this.box.classList.add('oculto'); if (e.winner === 0) this.pass(); this.grade.name = (b.alive(0)[0] ?? b.pigs[0]!).name; break;
      default:
    }
  }

  frame(dt: number): void {
    const { s, b } = this;
    if (s.state !== 'juego') return;
    if (this.i < 0) { this.open(this.grade.from); return; }
    if (!s.ses.paused) { this.t += dt; this.grade.time += dt; }
    if (s.ctx.input.device !== this.dev) this.paint();
    // En pantallas pequeñas no estorba: se pliega tras leerlo o al preparar el disparo.
    if (cramped() && !this.shut && ((!s.ses.paused && (this.read -= dt) <= 0) || b.charging)) this.fold(true);
    if (this.i === EXAM && this.called) { this.advise(); return; }
    // En clase no corre el reloj y la retirada se abrevia.
    if (b.phase === 'control') { b.clock = b.opt.turnTime; b.clockOn = false; }
    if (b.phase === 'retirada' && b.phaseT > 0.7) b.command({ c: 'fin' });
    if (this.look && b.phase === 'control' && b.phaseT > 0.15) {
      const z = b.zones.find((q) => q.show); this.look = false;
      if (z) b.emit({ t: 'mira', x: z.x, y: b.terrain.heightAt(z.x, z.z) + 1, z: z.z, time: 1.8 });
    }
    if (this.i === EXAM) { if (b.phase === 'control' && this.t > 2.2) this.summon(); return; }
    if (this.rest > 0) { this.rest -= dt; if (this.rest <= 0) this.open(this.i + 1); return; }
    const L = LESSONS[this.i]!, p = this.pig;
    if (L.id === 'tanque') this.zone(p && p.vehicle >= 0 ? 'casa' : 'tanque');
    if (L.ok(this)) { this.pass(); return; }
    if (!this.tipped && (this.t > 26 || (this.tries > 1 && this.t > 8))) { this.tipped = true; this.hint.classList.remove('oculto'); this.unfold(L.todo + L.tip); }
  }

  dispose(): void { this.box.remove(); }
}

/** Una mañana en el campo de instrucción. `grade` va tomando nota para el diploma. */
export function trainingSpec(mine: NationId, grade: Grade): BattleSpec {
  return {
    title: 'Instrucción', sub: 'Campo de la Pocilga, seis de la mañana', quitText: 'Salir de la instrucción', lose: 'La clase vuelve a empezar desde el principio.', music: 'instruccion', unranked: true,
    goals: ['Andar, apuntar y no volarte las patas', 'Aprobar el examen del sargento Morcón'],
    make: () => ({
      map: field(),
      teams: [{ nation: mine, control: 'humano', side: 0, pigs: [{ cls: 'recluta', trait: null, inv: { granada: INF } }] }, { nation: castFor(mine, 1, 1).foe, name: 'Los cocineros', control: 'ia', difficulty: 0, side: 1, pigs: [] }],
      opt: {
        seed: 7, mode: 'mision', turnTime: 45, crateRate: 0, grace: 1e9,
        // El objetivo oculto mantiene viva la clase hasta que llegan los cocineros.
        objectives: [{ id: 'examen', text: 'Derriba a los dos cocineros', later: true, kind: 'eliminar', side: 1 }],
        triggers: [{ when: { on: 'si', fn: () => false }, run: [{ do: 'objetivo', id: 'examen' }] }],
      },
    }),
    coach: (s) => new Drill(s, grade),
  };
}
