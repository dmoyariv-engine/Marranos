import { Rng } from '../core/rng';
import { castFor, MISSIONS, REGIONS, type Cast, type MissionDef } from '../campaign';
import { CLASSES, TRAIT_IDS, type ClassId, type TraitId } from '../data/classes';
import { NATIONS, PLAYABLE_NATIONS, type NationId } from '../data/nations';
import { epitaph } from '../data/press';
import type { DeathCause, PigSetup } from '../sim/types';
import type { Chronicle } from './chronicle';
import { load, read, save, write } from './storage';

export const SQUAD = 8;

export interface Recruit {
  id: number; name: string; cls: ClassId; trait: TraitId;
  battles: number; kills: number; dmg: number; healed: number; falls: number;
  /** Misiones que le quedan de cura en la bodega: mientras, sale con media vida. */
  rest: number;
}
/** Etiqueta de la bodega: quién cayó, dónde y cómo. */
export interface Fallen { name: string; cls: ClassId; mission: string; text: string; kills: number; gone: boolean }
export interface MissionRecord { clean: boolean; challenge: boolean; extra: boolean; rounds: number }
export interface Career {
  v: 1; nation: NationId; difficulty: number; iron: boolean; squad: string;
  pigs: Recruit[]; fallen: Fallen[]; spent: number; done: Record<string, MissionRecord>;
  /** Noticiarios ya vistos: del 1 al 6, uno por región; el 7 es el final. */
  reels: number[]; tries: number; time: number; born: number; next: number;
  /** Bajas definitivas de una batalla sin terminar: cerrar la ventana no resucita a nadie. */
  limbo: { id: number; mission: string; cause: DeathCause; kills: number }[];
}

/** Nombres de pelotón que se le ocurren a cada ejército. */
export const SQUADS: Record<NationId, string[]> = {
  espana: ['Los Siestas', 'La Quinta del Torrezno', 'Los de Sobremesa', 'Batallón Croqueta', 'Los Cuatro Gatos'],
  britania: ['Los de las Cinco', 'The Rashers', 'Los Paraguas', 'Té con Pólvora', 'La Cola del Pan'],
  francia: ['Los del Postre', 'Les Lardons', 'La Baguette Blindada', 'Quesos Libres', 'Los Croissants'],
  alemania: ['Los Puntuales', 'Die Würste', 'Los de las Ocho', 'Chucrut de Choque', 'La Norma Quince'],
  usa: ['Los Extra Grandes', 'The Ribs', 'Doble de Beicon', 'Los Barbacoa', 'Los del Rancho'],
  rusia: ['Los Bajo Cero', 'La Remolacha Roja', 'Los Osos Flacos', 'Borsch de Guardia', 'Los Samovares'],
  italia: ['Los Al Dente', 'I Prosciutti', 'Mortadela Veloce', 'La Vespa Blindada', 'Los de la Nonna'],
  mexico: ['Los Carnitas', 'Salsa Brava', 'Los Pibiles', 'Los del Metate', 'Chicharrón Letal'],
  lobos: ['Recursos Lobunos'],
};

const HEIRS = ['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
/** Recluta recién llegado, con un nombre y un rasgo que no tenga nadie más. */
const fresh = (c: Pick<Career, 'nation' | 'pigs' | 'fallen' | 'next'>, rng: Rng): Recruit => {
  const def = NATIONS[c.nation], used = new Set([...c.pigs.map((p) => p.name), ...c.fallen.filter((f) => f.gone).map((f) => f.name)]), traits = new Set(c.pigs.map((p) => p.trait));
  const free = def.names.filter((n) => !used.has(n));
  let name = free.length ? rng.pick(free) : '';
  // Cuando se acaban los nombres, llegan los hijos y los primos.
  for (let k = 0; !name; k++) { const n = def.names.map((q) => `${q} ${HEIRS[k] ?? `n.º ${k + 2}`}`).filter((q) => !used.has(q)); if (n.length) name = rng.pick(n); }
  const left = TRAIT_IDS.filter((t) => !traits.has(t));
  return { id: c.next++, name, cls: 'recluta', trait: rng.pick(left.length ? left : TRAIT_IDS), battles: 0, kills: 0, dmg: 0, healed: 0, falls: 0, rest: 0 };
};

export function newCareer(nation: NationId, difficulty: number, iron: boolean, squad: string, seed = (Math.random() * 1e9) | 0): Career {
  const c: Career = { v: 1, nation, difficulty, iron, squad: squad.trim().slice(0, 28) || SQUADS[nation][0]!, pigs: [], fallen: [], spent: 0, done: {}, reels: [], tries: 0, time: 0, born: Date.now(), next: 1, limbo: [] }, rng = new Rng(seed);
  while (c.pigs.length < SQUAD) c.pigs.push(fresh(c, rng));
  return c;
}

// ── Avance por el mapa ───────────────────────────────────────────────────────

export const medalsOf = (r: MissionRecord | undefined): number => (r ? 1 + Number(r.clean) + Number(r.challenge) + Number(r.extra) : 0);
export const earned = (c: Career): number => Object.values(c.done).reduce((a, r) => a + medalsOf(r), 0);
export const medals = (c: Career): number => earned(c) - c.spent;
export const missionsOf = (region: number): MissionDef[] => MISSIONS.filter((m) => m.region === region);
/** Una región cae cuando cae su última misión. */
export const regionDone = (c: Career, region: number): boolean => { const l = missionsOf(region); return !!c.done[l[l.length - 1]!.id]; };
export const regionOpen = (c: Career, region: number): boolean => region === 1 || regionDone(c, region - 1);
export const finished = (c: Career): boolean => regionDone(c, REGIONS.length);

/** La primera de cada región abre las de en medio, en cualquier orden; la última pide haber ganado todas menos una. */
export function isOpen(c: Career, m: MissionDef): boolean {
  if (!regionOpen(c, m.region)) return false;
  const l = missionsOf(m.region), i = l.indexOf(m), done = l.filter((q) => c.done[q.id]).length;
  return !!c.done[m.id] || i === 0 || (i < l.length - 1 ? !!c.done[l[0]!.id] : done >= Math.max(1, l.length - 2));
}
/** Región en la que está el frente. */
export const frontier = (c: Career): number => { for (const r of REGIONS) if (!regionDone(c, r.id)) return r.id; return REGIONS.length; };
export const nextMission = (c: Career): MissionDef | null => MISSIONS.find((m) => !c.done[m.id] && isOpen(c, m)) ?? null;
export const doneCount = (c: Career): number => MISSIONS.filter((m) => c.done[m.id]).length;
export const castOf = (c: Career, region: number): Cast => castFor(c.nation, region, c.difficulty);

// ── Ascensos ─────────────────────────────────────────────────────────────────

/** Medallas que cuesta llegar hasta una clase desde recluta. */
export function pathCost(cls: ClassId): number {
  let n = 0, at: ClassId = cls;
  while (at !== 'recluta') { n += CLASSES[at].cost; const up = (Object.keys(CLASSES) as ClassId[]).find((k) => CLASSES[k].next.includes(at)); if (!up) break; at = up; }
  return n;
}
export const canPromote = (c: Career, p: Recruit): boolean => CLASSES[p.cls].next.some((n) => CLASSES[n].cost <= medals(c));
export function promote(c: Career, p: Recruit, cls: ClassId): boolean {
  if (!CLASSES[p.cls].next.includes(cls) || CLASSES[cls].cost > medals(c)) return false;
  c.spent += CLASSES[cls].cost; p.cls = cls;
  return true;
}
/** Medallas que se recuperan al volver a recluta: todas menos una, por el papeleo. */
export const refund = (p: Recruit): number => Math.max(0, pathCost(p.cls) - 1);
export function demote(c: Career, p: Recruit): boolean { if (p.cls === 'recluta') return false; c.spent -= refund(p); p.cls = 'recluta'; return true; }

// ── Ir a la batalla y volver ─────────────────────────────────────────────────

export const lifeOf = (p: Recruit): number => Math.round(CLASSES[p.cls].hp * (p.rest > 0 ? 0.5 : 1));
export const squadSetup = (pigs: readonly Recruit[]): PigSetup[] => pigs.map((p) => ({ cls: p.cls, name: p.name, trait: p.trait, ref: String(p.id), ...(p.rest > 0 ? { hp: lifeOf(p) } : {}) }));
/** Los mejores que están sanos, para salir ya elegidos. */
export function suggest(c: Career, n: number): Recruit[] {
  const v = (p: Recruit): number => (p.rest > 0 ? 0 : 1000) + pathCost(p.cls) * 20 + CLASSES[p.cls].hp + p.kills;
  return [...c.pigs].sort((a, b) => v(b) - v(a) || a.id - b.id).slice(0, n);
}

/** Apunta una baja en la bodega. Con muerte definitiva se queda allí. */
export function bury(c: Career, id: number, mission: string, cause: DeathCause, kills: number, rng: Rng): Recruit | null {
  const p = c.pigs.find((q) => q.id === id);
  if (!p) return null;
  c.fallen.push({ name: p.name, cls: p.cls, mission, text: epitaph(cause, rng), kills: p.kills + kills, gone: c.iron });
  if (c.iron) c.pigs = c.pigs.filter((q) => q !== p);
  return p;
}

const refill = (c: Career, rng: Rng): Recruit[] => { const l: Recruit[] = []; while (c.pigs.length < SQUAD) { const r = fresh(c, rng); c.pigs.push(r); l.push(r); } return l; };
/** Pasa cuentas de una batalla abandonada con muerte definitiva. */
export function reckon(c: Career, rng: Rng): { fell: Recruit[]; fresh: Recruit[] } {
  const fell = c.limbo.map((q) => bury(c, q.id, q.mission, q.cause, q.kills, rng)).filter((p): p is Recruit => !!p);
  c.limbo = [];
  return { fell, fresh: refill(c, rng) };
}

export interface Outcome { won: boolean; first: boolean; gains: { win: boolean; clean: boolean; challenge: boolean; extra: boolean }; got: MissionRecord; fell: Recruit[]; fresh: Recruit[]; region: number | null; finished: boolean }

/** Cierra una misión: medallas, estadísticas, heridos y reemplazos. */
export function settle(c: Career, m: MissionDef, log: Chronicle, rng: Rng): Outcome {
  const { b } = log, won = log.won(0), mine = b.pigs.filter((p) => p.ref), byId = new Map(c.pigs.map((p) => [p.id, p])), old = c.done[m.id], before = regionDone(c, m.region), over = finished(c);
  c.tries++; c.time += Math.round(b.time); c.limbo = [];
  const down = mine.filter((p) => p.dead);
  for (const q of mine) { const p = byId.get(Number(q.ref)); if (p) { p.battles++; p.dmg += Math.round(q.stats.dmg); p.healed += Math.round(q.stats.healed); } }
  const fell: Recruit[] = [];
  // Una derrota no deja heridos: se vuelve a intentar con los mismos. Con muerte definitiva, los que caen se quedan.
  if (won || c.iron) for (const q of down) { const p = byId.get(Number(q.ref)); if (p && c.pigs.includes(p)) { bury(c, p.id, m.id, q.cause ?? 'explosion', q.stats.kills, rng); fell.push(p); p.falls++; } }
  for (const q of mine) { const p = byId.get(Number(q.ref)); if (p) p.kills += q.stats.kills; }
  if (won) for (const p of c.pigs) p.rest = fell.includes(p) ? 1 : Math.max(0, p.rest - 1);
  const newcomers = refill(c, rng);
  const got: MissionRecord = { clean: won && !down.length, challenge: won && m.challenge.ok(log), extra: won && log.medals.some((id) => b.pigs[id]?.team === 0), rounds: Math.max(1, b.round) };
  const gains = { win: won && !old, clean: got.clean && !old?.clean, challenge: got.challenge && !old?.challenge, extra: got.extra && !old?.extra };
  if (won) c.done[m.id] = { clean: got.clean || !!old?.clean, challenge: got.challenge || !!old?.challenge, extra: got.extra || !!old?.extra, rounds: old ? Math.min(old.rounds, got.rounds) : got.rounds };
  return { won, first: won && !old, gains, got, fell, fresh: newcomers, region: !before && regionDone(c, m.region) ? m.region : null, finished: !over && finished(c) };
}

// ── Guardado: una campaña por ejército ───────────────────────────────────────

const key = (n: NationId): string => `campana:${n}`;
const valid = (c: Career | null): c is Career => !!c && c.v === 1 && Array.isArray(c.pigs) && c.pigs.length > 0 && c.pigs.every((p) => !!CLASSES[p.cls]) && !!NATIONS[c.nation];
export function loadCareer(n: NationId): Career | null { const c = load<Career | null>(key(n), () => null); if (!valid(c)) return null; c.limbo ??= []; return c; }
export const saveCareer = (c: Career): void => { save(key(c.nation), c); write('campana:actual', c.nation); };
export const dropCareer = (n: NationId): void => { save(key(n), null); if (read('campana:actual') === n) write('campana:actual', ''); };
/** La última campaña jugada. */
export function currentCareer(): Career | null { const n = read('campana:actual') as NationId | null; return n && (PLAYABLE_NATIONS as readonly NationId[]).includes(n) ? loadCareer(n) : null; }

export function summary(c: Career): string {
  if (finished(c)) return `${c.squad}: guerra terminada`;
  return `${c.squad}: ${REGIONS[frontier(c) - 1]!.name}, ${doneCount(c)} de ${MISSIONS.length}`;
}
