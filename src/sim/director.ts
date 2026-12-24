import { dist2 } from '../core/math';
import { NATIONS } from '../data/nations';
import { weapon, WEAPON_IDS, type WeaponId } from '../data/weapons';
import type { Battle } from './battle';
import { damageStructure, explode } from './combat';
import { spawnStampede } from './projectiles';
import type { Crate, Objective, Pig, Structure, Trigger, TriggerDo, TriggerWhen, Vehicle } from './types';

export type ObjState = 'oculto' | 'activo' | 'hecho' | 'fallado';
export type LiveObjective = Objective & { state: ObjState; have: number; need: number };

/** Sitio que le importa a la misión: lo señalan el mapa, el visor y la IA. */
export interface Mark { kind: 'romper' | 'proteger' | 'rescatar' | 'recoger' | 'llegar' | 'eliminar'; what: 'estructura' | 'vehiculo' | 'cerdo' | 'caja' | 'zona'; id: number; x: number; y: number; z: number; r: number; label?: string }

const LOOT = WEAPON_IDS.filter((w) => (weapon(w).crate ?? 0) > 0);

/** Objetivos, disparadores, cajas y condiciones de victoria. */
export class Director {
  readonly objectives: LiveObjective[];
  private readonly triggers: Trigger[];
  private readonly picked = new Set<string>();
  private collected = 0;
  private rescued = 0;
  /** Marranos caídos pendientes de volver en los modos con reaparición. */
  private readonly respawn: { pig: Pig; at: number }[] = [];
  private over = false;
  waiting = false;
  reason = '';
  suddenDeath = false;

  constructor(private readonly b: Battle) {
    this.objectives = (b.opt.objectives ?? []).map((o) => ({ ...o, state: o.later ? 'oculto' : 'activo', have: 0, need: this.need(o) }));
    this.triggers = (b.opt.triggers ?? []).map((t) => ({ ...t, done: false }));
    if (b.opt.mode === 'trufa') this.spawnTruffle();
  }

  private need(o: Objective): number {
    const b = this.b;
    switch (o.kind) {
      case 'destruir': return o.n ?? Math.max(1, this.tagged(o.tag).length);
      case 'recoger': case 'llegar': return o.n;
      case 'resistir': case 'tiempo': return o.rounds;
      case 'rescatar': return o.n ?? Math.max(1, b.pigs.filter((p) => p.tag === o.tag).length);
      default: return 1;
    }
  }

  private tagged(tag: string): { dead: boolean }[] {
    return [...this.b.structures.filter((s) => s.tag === tag), ...this.b.vehicles.filter((v) => v.tag === tag)];
  }

  /** Sitios de interés de los objetivos en curso. */
  marks(): Mark[] {
    const b = this.b, out: Mark[] = [];
    const things = (kind: Mark['kind'], tag: string): void => {
      for (const s of b.structures) if (!s.dead && s.tag === tag) out.push({ kind, what: 'estructura', id: s.id, x: s.x, y: s.y, z: s.z, r: 2 });
      for (const v of b.vehicles) if (!v.dead && v.tag === tag) out.push({ kind, what: 'vehiculo', id: v.id, x: v.pos.x, y: v.pos.y, z: v.pos.z, r: 2 });
    };
    const pigs = (kind: Mark['kind'], ok: (p: Pig) => boolean): void => { for (const p of b.pigs) if (!p.dead && !p.dying && ok(p)) out.push({ kind, what: 'cerdo', id: p.id, x: p.pos.x, y: p.pos.y, z: p.pos.z, r: 1 }); };
    for (const o of this.objectives) {
      if (o.state !== 'activo') continue;
      if (o.kind === 'destruir') things('romper', o.tag);
      else if (o.kind === 'proteger') { things('proteger', o.tag); pigs('proteger', (p) => p.tag === o.tag); }
      else if (o.kind === 'rescatar') pigs('rescatar', (p) => p.captive && p.tag === o.tag);
      else if (o.kind === 'eliminar' && o.tag) pigs('eliminar', (p) => p.tag === o.tag && !p.hidden);
      else if (o.kind === 'recoger') { for (const c of b.crates) if (!c.dead && c.kind === 'objetivo') out.push({ kind: 'recoger', what: 'caja', id: c.id, x: c.pos.x, y: c.pos.y, z: c.pos.z, r: 1 }); }
      else if (o.kind === 'llegar') { const z = b.zones.find((q) => q.id === o.zone); if (z) out.push({ kind: 'llegar', what: 'zona', id: b.zones.indexOf(z), x: z.x, y: b.terrain.heightAt(z.x, z.z), z: z.z, r: z.r, label: z.label }); }
    }
    return out;
  }

  // ── Avisos de la simulación ────────────────────────────────────────────────

  onDeath(p: Pig): void {
    const m = this.b.opt.mode;
    if (m === 'mision' || m === 'supervivencia') return;
    this.respawn.push({ pig: p, at: this.b.round + 1 });
    if (m === 'muerte') {
      const k = p.attacker >= 0 ? this.b.pigs[p.attacker]! : null;
      if (k && !this.b.allied(k, p)) this.score(k.team, 1, p.pos.x, p.pos.z);
    }
  }
  onDestroyed(_s: Structure, _by: number): void { this.refresh(); }
  onVehicleDead(_v: Vehicle, _by: number): void { this.refresh(); }

  onCrate(c: Crate, p: Pig): void {
    if (c.tag) this.picked.add(c.tag);
    if (c.kind === 'objetivo') {
      if (this.b.opt.mode === 'trufa') { p.carry = true; this.b.emit({ t: 'trufa', what: 'coge', pig: p.id }); return; }
      if (this.b.teams[p.team]!.side === 0) this.collected++;
    }
    if (c.kind === 'medalla' && this.b.teams[p.team]!.side === 0) this.b.emit({ t: 'medalla', pig: p.id });
    this.refresh();
  }

  rescue(q: Pig, by: Pig): void {
    if (!q.captive) return;
    q.captive = false;
    this.rescued++;
    for (const s of this.b.structures) if (!s.dead && s.prop === 'jaula' && Math.hypot(s.x - q.pos.x, s.z - q.pos.z) < 1.2) damageStructure(this.b, s, 999, by.id);
    this.b.emit({ t: 'rescate', pig: q.id });
    this.b.emit({ t: 'voz', pig: q.id, cat: 'rescate' });
    if (q.team !== by.team) {
      const from = this.b.teams[q.team]!, to = this.b.teams[by.team]!;
      from.pigs.splice(from.pigs.indexOf(q.id), 1);
      to.pigs.push(q.id);
      q.team = to.id;
    }
    this.refresh();
  }

  dropTruffle(p: Pig): void {
    p.carry = false;
    const s = this.b.freeSpot(p.pos.x, p.pos.z, 10, 0);
    this.b.addCrate({ kind: 'objetivo', x: s.x, z: s.z, y: p.pos.y + 0.8, tag: 'trufa' }, false);
    this.b.emit({ t: 'trufa', what: 'suelta', pig: p.id });
  }

  private spawnTruffle(): void {
    const s = this.b.freeSpot(this.b.rng.range(-4, 4), this.b.rng.range(-4, 4), 14, 2);
    this.b.addCrate({ kind: 'objetivo', x: s.x, z: s.z, tag: 'trufa' }, this.b.turn > 0);
  }

  private score(team: number, n: number, x: number, z: number): void {
    this.b.teams[team]!.score += n;
    this.b.emit({ t: 'puntos', team, n, x, z });
  }

  // ── Entre turnos ───────────────────────────────────────────────────────────

  between(): void {
    const b = this.b;
    this.modeStep();
    b.closeTurn();
    this.refresh();
    let again = true;
    for (let guard = 0; again && guard < 6; guard++) {
      again = false;
      for (const t of this.triggers) {
        if (t.done || !this.holds(t.when)) continue;
        t.done = true;
        again = true;
        for (const d of t.run) this.run(d);
      }
      if (again) this.refresh();
    }
    this.hurry();
    if (b.rng.chance(b.opt.crateRate)) this.dropCrate();
    this.sudden();
    for (let i = this.respawn.length - 1; i >= 0; i--) {
      const r = this.respawn[i]!;
      if (b.round < r.at) continue;
      this.respawn.splice(i, 1);
      const spots = b.map.spawns[r.pig.team] ?? [];
      const s = spots.length ? b.rng.pick(spots) : b.randomLand() ?? { x: 0, z: 0 };
      b.addPig(b.teams[r.pig.team]!, { cls: r.pig.cls, name: r.pig.name, trait: r.pig.trait, x: s.x, z: s.z, yaw: r.pig.yaw, chute: true, ref: r.pig.ref });
    }
  }

  /** Oleadas que aún están por venir, en orden de llegada. */
  private waves(): Trigger[] {
    const at = (t: Trigger): number => (t.when.on === 'ronda' ? t.when.n * 1000 : t.when.on === 'turno' ? t.when.n * 400 : Infinity);
    return this.triggers.filter((t) => !t.done && at(t) < Infinity && t.run.some((r) => r.do === 'refuerzos')).sort((x, y) => at(x) - at(y));
  }
  /** Si no queda nadie enfrente, la siguiente oleada no se hace esperar. Y a los últimos se les acaba la paciencia: salen a buscarte. */
  private hurry(): void {
    const left = this.b.pigs.filter((p) => !p.dead && !p.dying && !p.captive && this.b.teams[p.team]!.side !== 0);
    if (this.b.opt.mode === 'mision' && this.b.round > 7 && left.length <= 2 && !this.waves().length) for (const p of left) if (p.cls !== 'jefe' && (p.ai === 'guardia' || p.ai === 'quieto')) p.ai = 'asalto';
    if (this.b.opt.mode !== 'mision' || this.b.pigs.some((p) => !p.dead && !p.dying && !p.captive && this.b.teams[p.team]!.side !== 0)) return;
    const t = this.waves()[0]; if (!t) return;
    t.done = true; for (const d of t.run) this.run(d); this.refresh();
  }

  private modeStep(): void {
    const b = this.b;
    const p = b.activePig;
    if (b.opt.mode === 'pocilga') {
      const z = b.zones.find((q) => q.id === 'colina');
      if (!z) return;
      const inside = b.pigs.filter((q) => !q.dead && !q.dying && dist2(q.pos.x, q.pos.z, z.x, z.z) < z.r);
      const sides = new Set(inside.map((q) => b.teams[q.team]!.side));
      if (sides.size === 1) this.score(inside[0]!.team, 1, z.x, z.z);
    }
    if (b.opt.mode === 'trufa' && p && p.carry && !p.dead) {
      const z = b.zones.find((q) => q.id === `base${p.team}`);
      if (z && dist2(p.pos.x, p.pos.z, z.x, z.z) < z.r) {
        p.carry = false;
        b.emit({ t: 'trufa', what: 'entrega', pig: p.id });
        this.score(p.team, 1, z.x, z.z);
        this.spawnTruffle();
      }
    }
  }

  dropCrate(): void {
    const b = this.b;
    const spot = b.randomLand();
    if (!spot) return;
    const hurt = b.pigs.filter((p) => !p.dead && p.hp < p.maxHp * 0.6).length;
    if (b.rng.chance(hurt > 1 ? 0.5 : 0.25)) {
      b.addCrate({ kind: 'comida', x: spot.x, z: spot.z, amount: b.rng.pick([25, 50, 50, 75]) }, true);
    } else {
      const w: WeaponId = b.rng.weighted(LOOT, (id) => weapon(id).crate ?? 0);
      b.addCrate({ kind: 'arma', x: spot.x, z: spot.z, weapon: w }, true);
    }
  }

  /** Muerte súbita: si la partida se eterniza, sube la marea o llueven bombas. */
  private sudden(): void {
    const b = this.b;
    if (!b.opt.maxRounds || b.opt.mode === 'mision' || b.round <= b.opt.maxRounds || b.opt.mode !== 'supervivencia') return;
    if (!this.suddenDeath) {
      this.suddenDeath = true;
      b.emit({ t: 'mensaje', who: 'cochinillo', text: b.terrain.edge === 'mar' ? '¡Sube la marea! El último seco gana.' : '¡Se acabó el recreo! Bombas para todos.' });
    }
    if (b.terrain.edge === 'mar') this.run({ do: 'agua', level: b.terrain.water + 0.4 });
    else {
      for (let k = 0; k < 3; k++) {
        const s = b.randomLand();
        if (s) b.later(0.3 + k * 0.4, () => explode(b, { x: s.x, y: b.floorAt(s.x, s.z), z: s.z, def: { dmg: 40, r: 4, knock: 11, crater: 2.4 }, by: -1, cause: 'explosion' }));
      }
    }
  }

  private holds(w: TriggerWhen): boolean {
    const b = this.b;
    switch (w.on) {
      case 'ronda': return b.round >= w.n;
      case 'turno': return b.turn >= w.n;
      case 'bajas': return b.pigs.filter((p) => p.dead && b.teams[p.team]!.side === w.side).length >= w.n;
      case 'muere': { const l = b.pigs.filter((p) => p.tag === w.tag); return l.length > 0 && l.every((p) => p.dead); }
      case 'destruido': { const l = this.tagged(w.tag); return l.length > 0 && l.every((s) => s.dead); }
      case 'zona': {
        const z = b.zones.find((q) => q.id === w.zone);
        return !!z && b.pigs.some((p) => !p.dead && !p.captive && b.teams[p.team]!.side === w.side && dist2(p.pos.x, p.pos.z, z.x, z.z) < z.r);
      }
      case 'vida': return b.pigs.some((p) => p.tag === w.tag && p.hp < p.maxHp * w.below);
      case 'objetivo': return this.objectives.some((o) => o.id === w.id && o.state === 'hecho');
      case 'caja': return this.picked.has(w.tag);
      case 'si': return w.fn(b);
    }
  }

  run(d: TriggerDo): void {
    const b = this.b;
    switch (d.do) {
      case 'mensaje': b.emit({ t: 'mensaje', who: d.who, text: d.text }); break;
      case 'caja': b.addCrate(d.crate, true); break;
      case 'refuerzos': {
        const team = b.teams[d.team]!;
        for (const s of d.pigs) {
          b.addPig(team, { ...s, chute: s.chute ?? true, name: s.name ?? this.spareName(d.team), x: s.x ?? 0, z: s.z ?? 0 });
        }
        break;
      }
      case 'explosion':
        explode(b, { x: d.x, y: b.floorAt(d.x, d.z) + 0.2, z: d.z, by: -1, cause: 'explosion', def: { dmg: d.dmg, r: d.r, knock: 6 + d.r * 1.6, crater: d.r * 0.6 } });
        break;
      case 'clima':
        b.weather = d.weather;
        if (d.wind !== undefined) (b.map as { wind: number }).wind = d.wind;
        b.emit({ t: 'clima', weather: d.weather });
        break;
      case 'objetivo': {
        const o = this.objectives.find((q) => q.id === d.id);
        if (o && o.state === 'oculto') { o.state = 'activo'; o.need = this.need(o); b.emit({ t: 'objetivo', id: o.id, state: 'nuevo' }); }
        break;
      }
      case 'mira': b.emit({ t: 'mira', x: d.x, y: b.floorAt(d.x, d.z), z: d.z, time: d.time ?? 2 }); break;
      case 'zona': { const z = b.zones.find((q) => q.id === d.id); if (z) { z.show = d.show; b.emit({ t: 'zona', id: z.id }); } break; }
      case 'estampida': spawnStampede(b, d.x, d.z, d.yaw, -1); break;
      case 'agua': b.terrain.water = d.level; b.terrain.version++; break;
      case 'fn': d.fn(b); break;
    }
  }

  private spareName(team: number): string {
    const used = new Set(this.b.pigs.map((p) => p.name));
    return NATIONS[this.b.teams[team]!.nation].names.find((n) => !used.has(n)) ?? 'Refuerzo';
  }

  // ── Objetivos ──────────────────────────────────────────────────────────────

  refresh(): void {
    const b = this.b;
    for (const o of this.objectives) {
      if (o.state === 'oculto' || o.state === 'hecho' || o.state === 'fallado') continue;
      let done = false, failed = false;
      switch (o.kind) {
        case 'eliminar': {
          const l = b.pigs.filter((p) => !p.captive && (o.tag ? p.tag === o.tag : o.side !== undefined ? b.teams[p.team]!.side === o.side : b.teams[p.team]!.side !== 0));
          o.need = l.length; o.have = l.filter((p) => p.dead).length;
          done = l.length > 0 && o.have === l.length && (!!o.tag || !this.waves().length);
          break;
        }
        case 'destruir': o.have = Math.min(o.need, this.tagged(o.tag).filter((s) => s.dead).length); done = o.have >= o.need; break;
        case 'proteger': failed = [...this.tagged(o.tag), ...b.pigs.filter((p) => p.tag === o.tag)].some((s) => s.dead); break;
        case 'resistir': o.have = Math.min(o.rounds, b.round - 1); done = b.round > o.rounds; break;
        case 'tiempo': o.have = b.round; failed = b.round > o.rounds; break;
        case 'recoger': o.have = Math.min(o.n, this.collected); done = this.collected >= o.n; break;
        case 'rescatar': o.have = this.rescued; done = this.rescued >= o.need; failed = b.pigs.some((p) => p.tag === o.tag && p.captive && p.dead); break;
        case 'llegar': {
          const z = b.zones.find((q) => q.id === o.zone);
          o.have = z ? b.pigs.filter((p) => !p.dead && !p.dying && !p.captive && b.teams[p.team]!.side === 0 && dist2(p.pos.x, p.pos.z, z.x, z.z) < z.r).length : 0;
          done = o.have >= o.n;
          break;
        }
      }
      if (done) { o.state = 'hecho'; b.emit({ t: 'objetivo', id: o.id, state: 'hecho' }); } else if (failed) { o.state = 'fallado'; b.emit({ t: 'objetivo', id: o.id, state: 'fallado' }); }
    }
  }

  private finish(side: number, reason: string): true {
    this.over = true;
    this.b.winner = side;
    this.reason = reason;
    this.b.emit({ t: 'fin', winner: side, reason });
    return true;
  }

  /** ¿Se ha acabado? Deja el lado ganador en `battle.winner` (-1 si es empate). */
  verdict(): boolean {
    if (this.over) return true;
    const b = this.b;
    const sides = [...new Set(b.teams.map((t) => t.side))];
    const living = sides.filter((s) => b.sideAlive(s).length > 0);
    if (b.opt.mode === 'mision') {
      this.refresh();
      const foe = living.find((s) => s !== 0) ?? sides.find((s) => s !== 0) ?? 1;
      const bad = this.objectives.find((o) => o.state === 'fallado');
      if (bad) return this.finish(foe, bad.text);
      if (!living.includes(0)) return this.finish(foe, 'No queda nadie en pie.');
      const goals = this.objectives.filter((o) => o.kind !== 'proteger' && o.kind !== 'tiempo' && o.state !== 'oculto');
      if (goals.length && goals.every((o) => o.state === 'hecho') && !this.pending()) return this.finish(0, 'Misión cumplida.');
      // Sin enemigos ni refuerzos en camino, el resto es papeleo.
      if (living.length === 1 && living[0] === 0 && !this.pending()) {
        for (const o of goals) if (o.state === 'activo') { o.state = 'hecho'; b.emit({ t: 'objetivo', id: o.id, state: 'hecho' }); }
        return this.finish(0, 'No queda ni un enemigo.');
      }
      return false;
    }
    if (b.opt.mode === 'supervivencia') {
      if (living.length === 1) return this.finish(living[0]!, 'Último bando en pie.');
      if (living.length === 0) return this.finish(-1, 'No ha sobrevivido nadie.');
      return false;
    }
    const goal = b.opt.scoreToWin ?? 5;
    const best = [...b.teams].sort((x, y) => y.score - x.score);
    if (best[0]!.score >= goal) return this.finish(best[0]!.side, 'Puntuación alcanzada.');
    if (b.opt.maxRounds && b.round > b.opt.maxRounds) {
      return this.finish(best.length > 1 && best[0]!.score === best[1]!.score ? -1 : best[0]!.side, 'Fin del tiempo.');
    }
    return false;
  }

  /** Quedan refuerzos u objetivos ocultos por llegar. */
  private pending(): boolean {
    return this.waves().length > 0 || this.objectives.some((o) => o.state === 'oculto' && this.triggers.some((t) => !t.done && t.run.some((r) => r.do === 'objetivo' && r.id === o.id)));
  }
}
