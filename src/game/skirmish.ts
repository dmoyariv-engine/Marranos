import { Rng } from '../core/rng';
import { CLASSES, type ClassId } from '../data/classes';
import { NATIONS, PLAYABLE_NATIONS, type NationId } from '../data/nations';
import { generateMap, randomSettings, type GenSettings } from '../maps/generator';
import type { BattleOptions, Difficulty, ModeId, TeamSetup } from '../sim/types';
import type { BattleSpec } from './battleScreen';
import { settings } from './settings';
import { load, save } from './storage';

export type SkirmishMode = Exclude<ModeId, 'mision'>;
export type TemplateId = 'surtido' | 'artilleria' | 'sigilo' | 'asalto' | 'chapuzas' | 'reclutas' | 'elite' | 'patanegra';

export const TEMPLATES: Record<TemplateId, { name: string; desc: string; pigs: ClassId[] }> = {
  surtido: { name: 'Surtido ibérico', desc: 'Un poco de todo.', pigs: ['artillero', 'zapador', 'explorador', 'sanitario', 'paracaidista', 'bombardero', 'francotirador', 'asaltante'] },
  artilleria: { name: 'Fuegos artificiales', desc: 'Bazucas y morteros.', pigs: ['bombardero', 'artillero', 'pirotecnico', 'sanitario', 'bombardero', 'artillero', 'pirotecnico', 'artillero'] },
  sigilo: { name: 'Los invisibles', desc: 'Espías y tiradores.', pigs: ['francotirador', 'explorador', 'espia', 'medico', 'explorador', 'francotirador', 'espia', 'explorador'] },
  asalto: { name: 'A lo bruto', desc: 'Rápidos y de cerca.', pigs: ['asaltante', 'paracaidista', 'husar', 'sanitario', 'paracaidista', 'asaltante', 'husar', 'paracaidista'] },
  chapuzas: { name: 'Manolo y Cía.', desc: 'Minas, TNT y sacos.', pigs: ['ingeniero', 'zapador', 'dinamitero', 'sanitario', 'zapador', 'ingeniero', 'dinamitero', 'zapador'] },
  reclutas: { name: 'La quinta del biberón', desc: 'Solo reclutas.', pigs: Array<ClassId>(8).fill('recluta') },
  elite: { name: 'Alta charcutería', desc: 'Oficiales y especialistas.', pigs: ['comando', 'cirujano', 'heroe', 'pirotecnico', 'espia', 'husar', 'dinamitero', 'comando'] },
  patanegra: { name: 'Reserva', desc: 'Todos Pata Negra. Que Dios nos pille cenados.', pigs: Array<ClassId>(8).fill('pata_negra') },
};
export const TEMPLATE_IDS = Object.keys(TEMPLATES) as TemplateId[];

export const MODES: Record<SkirmishMode, { name: string; desc: string }> = {
  supervivencia: { name: 'Supervivencia', desc: 'Gana el último bando en pie.' },
  muerte: { name: 'Combate a muerte', desc: 'Los caídos vuelven en paracaídas. Cuenta cada baja.' },
  pocilga: { name: 'Rey de la Pocilga', desc: 'Un punto por cada turno que tu bando ocupe la loma a solas.' },
  trufa: { name: 'Captura la Trufa', desc: 'Lleva la trufa a tu base. Quien la carga la suelta si cae.' },
};
export const DIFF_NAMES = ['Tierno', 'Al punto', 'Curado', 'Muy hecho'] as const;

export interface SkirmishTeam { nation: NationId; control: 'humano' | 'ia'; difficulty: Difficulty; squad: TemplateId; side: number }
export interface SkirmishSetup {
  mode: SkirmishMode; teams: SkirmishTeam[]; pigs: number; turnTime: number;
  /** Cajas: ninguna, algunas, muchas. */
  crates: number;
  /** Ronda en la que empieza la muerte súbita o termina la partida; 0 es nunca. */
  rounds: number; score: number; map: GenSettings;
}

export const defaultSkirmish = (): SkirmishSetup => ({
  mode: 'supervivencia', pigs: 4, turnTime: 45, crates: 1, rounds: 15, score: 5, map: { ...randomSettings(new Rng(Date.now() & 0xfffff)), size: 0 },
  teams: [{ nation: 'espana', control: 'humano', difficulty: 1, squad: 'surtido', side: 0 }, { nation: 'britania', control: 'ia', difficulty: 1, squad: 'surtido', side: 1 }],
});

export function loadSkirmish(): SkirmishSetup {
  const d = defaultSkirmish(), s = { ...d, ...load<Partial<SkirmishSetup>>('escaramuza', () => ({})) };
  const seen = new Set<NationId>();
  s.teams = (Array.isArray(s.teams) ? s.teams : []).filter((t) => t && t.nation in NATIONS && !seen.has(t.nation) && !!seen.add(t.nation)).slice(0, 4);
  if (s.teams.length < 2) s.teams = d.teams;
  for (const t of s.teams) if (!(t.squad in TEMPLATES)) t.squad = 'surtido';
  if (!(s.mode in MODES)) s.mode = 'supervivencia';
  return s;
}
export const saveSkirmish = (s: SkirmishSetup): void => save('escaramuza', s);

export function teamSetups(s: SkirmishSetup): TeamSetup[] {
  return s.teams.map((t) => ({ nation: t.nation, control: t.control, difficulty: t.difficulty, side: t.side, pigs: TEMPLATES[t.squad].pigs.slice(0, s.pigs).map((cls) => ({ cls })) }));
}

export function skirmishSpec(s: SkirmishSetup, seed = (Math.random() * 1e9) | 0): BattleSpec & { place: () => string } {
  const humans = s.teams.filter((t) => t.control === 'humano').length;
  const goal: Record<SkirmishMode, string> = { supervivencia: 'Que no quede ni un enemigo en pie.', muerte: `Primero que llegue a ${s.score} bajas.`, pocilga: `Primero que llegue a ${s.score} puntos en la loma.`, trufa: `Primero que entregue ${s.score} trufas.` };
  let name = '';
  return {
    get title() { return name || 'Escaramuza'; }, place: () => name || 'Trufalia', sub: MODES[s.mode].name, quitText: 'Dejar la partida', goals: [goal[s.mode], ...(s.rounds ? [s.mode === 'supervivencia' ? `A partir de la ronda ${s.rounds}, muerte súbita.` : `Como mucho, ${s.rounds} rondas.`] : [])],
    make: () => {
      const map = generateMap(s.map, s.teams.length, s.mode); name = map.name;
      const opt: BattleOptions = { seed, mode: s.mode, turnTime: s.turnTime, crateRate: [0, 0.4, 0.85][s.crates]!, scoreToWin: s.score, bigHeads: settings.bigHeads, grace: humans > 1 ? 12 : 1e9, ...(s.rounds ? { maxRounds: s.rounds } : {}) };
      return { map, teams: teamSetups(s), opt };
    },
  };
}

// ── Batalla del día ──────────────────────────────────────────────────────────

export const today = (d = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export interface DailyRecord { day: string; won: boolean; rounds: number; left: number; hp: number }

/** La misma batalla para todo el mundo durante un día. */
export function dailySetup(day: string): { setup: SkirmishSetup; seed: number } {
  const r = new Rng(`trufa-${day}`), map = { ...randomSettings(r), size: r.weighted([0, 1], (k) => [3, 2][k]!) }, nats = r.shuffle([...PLAYABLE_NATIONS]), n = r.weighted([2, 3], (k) => (k === 2 ? 4 : 1));
  const squads = TEMPLATE_IDS.filter((t) => t !== 'patanegra' && t !== 'elite');
  const teams: SkirmishTeam[] = nats.slice(0, n).map((nation, i) => ({ nation, control: i ? 'ia' : 'humano', difficulty: 2, squad: i ? r.pick(squads) : r.pick(['surtido', 'artilleria', 'asalto', 'chapuzas', 'sigilo'] as const), side: i }));
  return { setup: { mode: 'supervivencia', teams, pigs: n === 2 ? r.pick([4, 5]) : 3, turnTime: 45, crates: r.pick([1, 2]), rounds: 14, score: 5, map }, seed: r.int(1, 1e9) };
}
export const loadDaily = (): DailyRecord[] => load<DailyRecord[]>('diaria', () => []);
export function saveDaily(d: DailyRecord): boolean {
  const l = loadDaily(), i = l.findIndex((q) => q.day === d.day), old = l[i], better = !old || (d.won && !old.won) || (d.won === old.won && (d.rounds < old.rounds || (d.rounds === old.rounds && d.hp > old.hp)));
  if (!better) return false;
  if (i >= 0) l[i] = d; else l.push(d);
  save('diaria', l.slice(-400));
  return true;
}
/** Días seguidos ganando, contando hoy si ya está ganada. */
export function streak(l: DailyRecord[] = loadDaily(), now = new Date()): number {
  const won = new Set(l.filter((d) => d.won).map((d) => d.day)), d = new Date(now); let n = 0;
  if (!won.has(today(d))) d.setDate(d.getDate() - 1);
  while (won.has(today(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export const squadText = (t: TemplateId, n: number): string => { const c = new Map<string, number>(); for (const id of TEMPLATES[t].pigs.slice(0, n)) c.set(CLASSES[id].name, (c.get(CLASSES[id].name) ?? 0) + 1); return [...c].map(([k, v]) => (v > 1 ? `${v} × ${k}` : k)).join(', '); };
