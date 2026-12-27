import { Rng } from '../core/rng';
import { CLASSES } from '../data/classes';
import { NATIONS, type NationId } from '../data/nations';
import { advert, article, epitaph, headline, placeOf, PRICES, type Facts } from '../data/press';
import type { Backdrop, ScenePig, Tableau } from '../render/tableau';
import type { Pig } from '../sim/types';
import type { Kid } from '../ui/dom';
import type { News } from '../ui/pages/newspaper';
import type { Chronicle } from './chronicle';

export const dateText = (d = new Date()): string => new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(d).replace(/^./, (c) => c.toUpperCase());

/** Lado del que informa el periódico: el del jugador, o el ganador si juegan varios o ninguno. */
export function viewpoint(log: Chronicle): number {
  const { b } = log, humans = new Set(b.teams.filter((t) => t.control === 'humano').map((t) => t.side));
  return humans.size === 1 ? [...humans][0]! : log.winner >= 0 ? log.winner : b.teams[0]!.side;
}

export function facts(log: Chronicle, side: number, place: string): Facts {
  const { b } = log, team = b.teams.find((t) => t.side === side)!, foe = b.teams.filter((t) => t.side !== side).sort((p, q) => b.alive(q.id).length - b.alive(p.id).length)[0], mine = b.pigs.filter((p) => b.teams[p.team]!.side === side && !p.captive), left = mine.filter((p) => !p.dead);
  const best = b.teams.filter((t) => t.side === side).reduce((a, t) => { const q = log.best.get(t.id); return q ? { turn: Math.max(a.turn, q.turn), shot: Math.max(a.shot, q.shot) } : a; }, { turn: 0, shot: 0 });
  return {
    won: b.winner === side, draw: log.winner < 0, army: NATIONS[team.nation].the, foe: foe ? NATIONS[foe.nation].the : 'el enemigo', place, rounds: Math.max(1, b.round), mine: mine.length, losses: mine.length - left.length, kills: log.kills(side).length,
    friendly: log.friendly(side).length, drowned: log.kills(side).filter((f) => f.cause === 'agua' || f.cause === 'tiburon').length + log.falls.filter((f) => f.by < 0 && (f.cause === 'agua' || f.cause === 'tiburon') && b.teams[b.pigs[f.pig]!.team]!.side !== side).length,
    wrecked: log.wrecked.filter((w) => w.building).map((w) => w.name), bestShot: best.shot, bestTurn: best.turn, star: log.star(side)?.name ?? 'Nadie', alone: left.length === 1 ? left[0]!.name : null, sleepers: 0,
  };
}

/** Quien sale en la foto: el mejor del día o, si no ha llegado al final, el mejor de los que quedan. */
const face = (log: Chronicle, side: number): Pig | null => { const st = log.star(side); return st && !st.dead ? st : log.b.pigs.filter((p) => log.b.teams[p.team]!.side === side && !p.captive && !p.dead).sort((p, q) => q.stats.dmg + q.stats.healed - p.stats.dmg - p.stats.healed)[0] ?? st; };

/** Foto de portada: los que ganan delante, los que pierden como pueden. */
export function photo(log: Chronicle, side: number, seed: number): Tableau {
  const { b } = log, rng = new Rng(seed), won = b.winner === side, nat = (p: Pig): NationId => b.teams[p.team]!.nation;
  const team = (s: number): Pig[] => { const st = face(log, s), l = b.pigs.filter((p) => b.teams[p.team]!.side === s && !p.captive); return [...(st ? [st] : []), ...l.filter((p) => p !== st).sort((p, q) => Number(p.dead) - Number(q.dead))]; };
  const mine = team(side), foes = team(log.winner >= 0 && !won ? log.winner : b.teams.find((t) => t.side !== side)?.side ?? side), pigs: ScenePig[] = [], put = (p: Pig | undefined, x: number, z: number, act: ScenePig['act'], yaw = 0): void => { if (p) pigs.push({ n: nat(p), cls: p.cls, seed: p.id, x, z, yaw, act: act!, at: 0.75, hurt: p.dead }); };
  if (won) { put(mine[0], 0, -0.7, 'celebra'); put(mine[1], 1.05, 0.15, rng.pick(['saluda', 'risa']), 0.25); put(mine[2], -1.05, 0.2, rng.pick(['risa', 'saluda']), -0.25); put(foes[0], 2.35, 0.9, 'llora', 0.6); }
  else { put(foes[0], 0.75, 0, 'risa', -0.35); put(foes[1], 1.75, 0.7, 'saluda', -0.2); put(mine[0], -0.8, -0.5, 'llora', 0.3); put(mine[1], -1.95, 0.5, 'llora', 0.4); }
  return { back: (b.map.sky === 'noche' ? 'noche' : b.map.biome) as Backdrop, pigs, props: [{ id: 'bandera', x: won ? -1.75 : 2.6, z: 2.2, yaw: Math.PI }, { id: rng.pick(['sacos', 'cajas', 'barril', 'erizo'] as const), x: won ? -2.5 : -2.9, z: 0.6, yaw: 0.4 }], smoke: [[rng.range(-0.9, -0.5), rng.range(0.7, 1.2)], [rng.range(0.55, 0.95), rng.range(0.6, 1)]], cam: { d: 7.4, y: 1.3, ty: 0.95 }, seed };
}

export interface ReportOptions { side?: number; place: string; seed: number; buttons: News['buttons']; box?: Kid; head?: { title: string; sub: string }; story?: string; date?: string; paper?: NationId; obits?: News['obits']; obitsHead?: string }

/** Redacta el periódico de una batalla terminada. */
export function battleNews(log: Chronicle, o: ReportOptions): News {
  const { b } = log, side = o.side ?? viewpoint(log), rng = new Rng(o.seed ^ 0x51ed), place = placeOf(o.place), f = facts(log, side, place), team = b.teams.find((t) => t.side === side)!, head = o.head ?? headline(f, rng), star = log.star(side);
  const mine = b.pigs.filter((p) => b.teams[p.team]!.side === side && !p.captive);
  const obits = o.obits ?? log.losses(side).filter((q, i, l) => l.findIndex((w) => w.pig === q.pig) === i).map((q) => { const p = b.pigs[q.pig]!; return { name: p.name, role: CLASSES[p.cls].name.toLowerCase(), text: epitaph(q.cause, rng) }; });
  const winStar = log.winner >= 0 ? face(log, log.winner) : star;
  return {
    nation: o.paper ?? team.nation, ...head, story: o.story ?? article(f, rng), photo: photo(log, side, o.seed), won: f.won, date: o.date ?? dateText(), price: rng.pick(PRICES),
    caption: f.won ? `${face(log, side)?.name ?? 'Un héroe'} celebra la victoria en ${place}. Foto: corresponsal valiente.` : `${winStar?.name ?? 'El rival'} se ríe en ${place}. Foto: corresponsal a la fuga.`,
    teams: b.teams.map((t) => { const l = b.pigs.filter((p) => p.team === t.id && !p.captive); return { nation: t.nation, name: NATIONS[t.nation].short, kills: l.reduce((a, p) => a + p.stats.kills, 0), dmg: Math.round(l.reduce((a, p) => a + p.stats.dmg, 0)), left: `${l.filter((p) => !p.dead).length} de ${l.length}`, note: b.opt.mode === 'supervivencia' || b.opt.mode === 'mision' ? '' : `${t.score} puntos` }; }),
    pigs: mine.map((p) => ({ name: p.name, role: CLASSES[p.cls].name, kills: p.stats.kills, dmg: Math.round(p.stats.dmg), healed: Math.round(p.stats.healed), dead: p.dead, star: p === star && p.stats.dmg + p.stats.healed > 0 })),
    obits, ad: advert(rng), ...(o.box ? { box: o.box } : {}), ...(o.obitsHead ? { obitsHead: o.obitsHead } : {}), buttons: o.buttons,
  };
}
