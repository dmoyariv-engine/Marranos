import { prop } from '../data/props';
import { weapon, type WeaponId } from '../data/weapons';
import type { Battle } from '../sim/battle';
import type { CrateKind, DeathCause, GameEvent, Pig } from '../sim/types';

export interface Fall { pig: number; by: number; cause: DeathCause; round: number; turn: number; weapon: WeaponId | null }

/** Cronista: apunta lo que pasa en la batalla para el periódico, los logros y los desafíos. */
export class Chronicle {
  readonly falls: Fall[] = [];
  /** Edificios caídos, por nombre, y quién jugaba cuando cayeron. */
  readonly wrecked: { name: string; tag: string; by: number; turn: number; building: boolean }[] = [];
  /** Todo lo que se ha recogido, en orden. */
  readonly loot: { pig: number; kind: CrateKind }[] = [];
  /** Cajas recogidas por marrano. */
  readonly crates = new Map<number, number>();
  /** Diana más lejana de cada marrano, en metros. */
  readonly longest = new Map<number, number>();
  /** Curación total que ha dado cada marrano. */
  readonly healed = new Map<number, number>();
  steals: number[] = [];
  sharks: number[] = [];
  medals: number[] = [];
  rescued: number[] = [];
  /** Ronda en la que se soltó a cada preso. */
  readonly freed: number[] = [];
  /** Los que han acabado en el agua. */
  readonly soaked = new Set<number>();
  /** Achaques: quién, qué y en el turno de quién. */
  readonly ills: { pig: number; s: string; by: number }[] = [];
  /** Último disparo del turno. */
  shot: { pig: number; weapon: WeaponId; x: number; z: number; turn: number; kills: number } | null = null;
  turnKills = 0;
  /** Mejor racha en un turno y con un solo disparo de los marranos de cada bando. */
  readonly best = new Map<number, { turn: number; shot: number }>();

  constructor(readonly b: Battle) {}

  /** Lo juega una persona. */
  mine(id: number): boolean { const p = this.b.pigs[id]; return !!p && this.b.teams[p.team]!.control === 'humano'; }

  on(e: GameEvent): void {
    const { b } = this;
    switch (e.t) {
      case 'turno': this.turnKills = 0; this.shot = null; break;
      case 'disparo': case 'golpe': { const p = b.pigs[e.pig]!; if (!this.shot || this.shot.weapon !== e.weapon || !weapon(e.weapon).free) this.shot = { pig: e.pig, weapon: e.weapon, x: p.pos.x, z: p.pos.z, turn: b.turn, kills: 0 }; break; }
      case 'dano': {
        const p = b.pigs[e.pig], s = this.shot;
        if (p && s && e.by === s.pig && e.by !== e.pig && !b.allied(p, b.pigs[e.by]!)) this.longest.set(e.by, Math.max(this.longest.get(e.by) ?? 0, Math.hypot(p.pos.x - s.x, p.pos.z - s.z)));
        break;
      }
      case 'muere': {
        const p = b.pigs[e.pig]!, k = b.pigs[e.by], foe = !!k && e.by !== e.pig && !b.allied(k, p), s = this.shot && this.shot.pig === e.by ? this.shot : null;
        this.falls.push({ pig: e.pig, by: e.by, cause: e.cause, round: b.round, turn: b.turn, weapon: s?.weapon ?? null });
        if (foe && e.by === b.active) {
          this.turnKills++; if (s) s.kills++;
          const q = this.best.get(k!.team) ?? { turn: 0, shot: 0 }; q.turn = Math.max(q.turn, this.turnKills); q.shot = Math.max(q.shot, s?.kills ?? 0); this.best.set(k!.team, q);
        }
        break;
      }
      case 'estructura': if (e.dead) { const s = b.structures[e.id]; if (s) this.wrecked.push({ name: prop(s.prop).name, tag: s.tag, by: b.active, turn: b.turn, building: !!prop(s.prop).building }); } break;
      case 'cura': if (b.active >= 0 && b.active !== e.pig) this.healed.set(b.active, (this.healed.get(b.active) ?? 0) + e.n); break;
      case 'caja': this.crates.set(e.pig, (this.crates.get(e.pig) ?? 0) + 1); this.loot.push({ pig: e.pig, kind: e.kind }); break;
      case 'roba': this.steals.push(e.pig); break;
      case 'tiburon': this.sharks.push(e.pig); break;
      case 'medalla': this.medals.push(e.pig); break;
      case 'rescate': this.rescued.push(e.pig); this.freed.push(b.round); break;
      case 'voz': if (e.cat === 'agua') this.soaked.add(e.pig); break;
      case 'estado': if (e.s === 'veneno' || e.s === 'sueno' || e.s === 'locura' || e.s === 'fuego') this.ills.push({ pig: e.pig, s: e.s, by: b.active }); break;
      default:
    }
  }

  // ── Consultas ──────────────────────────────────────────────────────────────

  pig(id: number): Pig { return this.b.pigs[id]!; }
  /** Lado que ha ganado; −1 si nadie. */
  get winner(): number { return this.b.winner ?? -1; }
  won(side: number): boolean { return this.b.winner === side; }
  /** Enemigos tumbados por ese lado. */
  kills(side: number): Fall[] { const { b } = this; return this.falls.filter((f) => { const k = b.pigs[f.by]; return !!k && b.teams[k.team]!.side === side && b.teams[b.pigs[f.pig]!.team]!.side !== side; }); }
  losses(side: number): Fall[] { const { b } = this; return this.falls.filter((f) => b.teams[b.pigs[f.pig]!.team]!.side === side); }
  /** Bajas causadas por los propios compañeros. */
  friendly(side: number): Fall[] { const { b } = this; return this.losses(side).filter((f) => f.by !== f.pig && !!b.pigs[f.by] && b.teams[b.pigs[f.by]!.team]!.side === side); }
  /** El que más ha hecho por ese lado. */
  star(side: number): Pig | null {
    const l = this.b.pigs.filter((p) => this.b.teams[p.team]!.side === side && !p.captive), v = (p: Pig): number => p.stats.kills * 45 + p.stats.dmg + p.stats.healed * 0.8 - p.stats.friendly * 1.2 + (p.dead ? 0 : 8);
    return l.sort((a, c) => v(c) - v(a))[0] ?? null;
  }
}
