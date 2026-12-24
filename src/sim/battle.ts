import { clamp, dist2, TAU, v3, yawToDir, type Vec3 } from '../core/math';
import { Rng } from '../core/rng';
import { CLASSES, TRAIT_IDS } from '../data/classes';
import { NATIONS } from '../data/nations';
import { prop } from '../data/props';
import { INF, weapon, type Inventory, type WeaponDef, type WeaponId, WEAPON_IDS } from '../data/weapons';
import { explode, hurtPig } from './combat';
import { Director } from './director';
import { placeStructure, stepPigs, stepStructures } from './physics';
import { stepBoars, stepProjectiles } from './projectiles';
import { Solids } from './solids';
import type { Terrain } from './terrain';
import type {
  BattleMap, BattleOptions, Boar, Crate, CrateSpawn, GameEvent, Intent, Mine, Phase, Pig, PigSetup, Projectile,
  Structure, Team, TeamSetup, Vehicle, VehicleSpawn, Weather, Zone,
} from './types';
import { exitVehicle, stepVehicles, tryEnterExit, VEHICLES } from './vehicles';
import { finishSeq, handleFire, releaseCharge, startStrike } from './shooting';

export const DT = 1 / 60;
export const G = 18;
export const PIG_R = 0.42;
export const PIG_H = 1.35;

export type Command =
  | { c: 'arma'; id: WeaponId }
  | { c: 'cambia'; dir: 1 | -1 }
  | { c: 'elige'; pig: number }
  | { c: 'vehiculo' }
  | { c: 'fin' }
  | { c: 'blanco'; x: number; z: number; yaw: number };

/** Secuencia de disparo en curso (ráfagas, golpes, colocar…). */
export interface FireSeq { weapon: WeaponId; t: number; shots: number; next: number; done: boolean; pig: number; tally: Map<number, number> }

export class Battle {
  readonly rng: Rng;
  readonly terrain: Terrain;
  readonly solids = new Solids();
  readonly pigs: Pig[] = [];
  readonly teams: Team[] = [];
  readonly structures: Structure[] = [];
  readonly vehicles: Vehicle[] = [];
  readonly projectiles: Projectile[] = [];
  readonly mines: Mine[] = [];
  readonly crates: Crate[] = [];
  readonly boars: Boar[] = [];
  readonly zones: Zone[];
  events: GameEvent[] = [];

  time = 0;
  tick = 0;
  phase: Phase = 'inicio';
  phaseT = 0;
  team = -1;
  active = -1;
  turn = 0;
  round = 1;
  clock = 0;
  clockOn = false;
  wind: Vec3 = v3();
  weather: Weather;

  charge = 0;
  charging = false;
  fireHeld = true;
  aimYaw = 0;
  aimPitch = 0;
  attacked = false;
  moved = false;
  freeUsed: Partial<Record<WeaponId, number>> = {};
  seq: FireSeq | null = null;
  /** Mochila cohete en uso este turno. */
  jetting = false;
  jumpHeld = true;
  /** Se ha usado en este turno, para el resumen. */
  lastShot: { weapon: WeaponId; pig: number } | null = null;

  winner: number | null = null;
  readonly director: Director;
  private readonly queue: { at: number; fn: () => void }[] = [];
  private nextId = 1;
  private stillT = 0;
  private dyingPig = -1;

  constructor(readonly map: BattleMap, teams: TeamSetup[], readonly opt: BattleOptions) {
    this.rng = new Rng(opt.seed);
    this.terrain = map.terrain;
    this.weather = map.weather;
    this.zones = map.zones.map((z) => ({ ...z }));
    for (const p of map.props) placeStructure(this, p);
    for (const v of map.vehicles) this.addVehicle(v);
    for (const m of map.mines) this.addMine(m.x, m.z, -1, m.jumping ?? false, -1);
    for (const c of map.crates) this.addCrate(c, false);
    teams.forEach((t, i) => this.addTeam(t, i));
    this.director = new Director(this);
    this.rollWind(true);
    this.emit({ t: 'fase', phase: 'inicio' });
  }

  uid(): number { return this.nextId++; }
  emit(e: GameEvent): void { this.events.push(e); }
  /** Programa algo para dentro de `s` segundos de simulación. */
  later(s: number, fn: () => void): void { this.queue.push({ at: this.time + s, fn }); }
  get busy(): boolean { return this.queue.length > 0; }

  pig(id: number): Pig { return this.pigs[id]!; }
  get activePig(): Pig | null { return this.active >= 0 ? this.pigs[this.active]! : null; }
  get activeTeam(): Team | null { return this.team >= 0 ? this.teams[this.team]! : null; }
  sideOf(pigId: number): number { return this.teams[this.pigs[pigId]!.team]!.side; }
  allied(a: Pig, b: Pig): boolean { return this.teams[a.team]!.side === this.teams[b.team]!.side; }
  alive(team: number): Pig[] {
    return this.teams[team]!.pigs.map((i) => this.pigs[i]!).filter((p) => !p.dead && !p.dying && !p.captive);
  }
  sideAlive(side: number): Pig[] {
    return this.pigs.filter((p) => !p.dead && !p.dying && !p.captive && this.teams[p.team]!.side === side);
  }

  // ── Altas ──────────────────────────────────────────────────────────────────

  private addTeam(setup: TeamSetup, idx: number): void {
    const nat = NATIONS[setup.nation];
    const team: Team = {
      id: idx, nation: setup.nation, name: setup.name ?? nat.name, control: setup.control,
      difficulty: setup.difficulty ?? 1, side: setup.side, pigs: [], lastPig: -1, turns: 0, score: 0,
    };
    this.teams.push(team);
    const spots = this.map.spawns[idx] ?? [];
    const names = this.rng.shuffle([...nat.names]);
    setup.pigs.forEach((ps, k) => {
      const spot = spots.length ? spots[k % spots.length]! : { x: 0, z: 0, yaw: 0 };
      this.addPig(team, {
        ...ps, name: ps.name ?? names[k % names.length]!, x: ps.x ?? spot.x, z: ps.z ?? spot.z, yaw: ps.yaw ?? spot.yaw,
      });
    });
  }

  addPig(team: Team, s: PigSetup & { x: number; z: number; name: string }): Pig {
    const cls = CLASSES[s.cls];
    const trait = s.trait === undefined ? this.rng.pick(TRAIT_IDS) : s.trait;
    const inv: Inventory = { ...cls.kit, ...(s.inv ?? {}) };
    if (s.extra) {
      for (const k of Object.keys(s.extra) as WeaponId[]) {
        const add = s.extra[k]!;
        const cur = inv[k];
        inv[k] = add === INF || cur === INF ? INF : (cur ?? 0) + add;
      }
    }
    const hp = s.hp ?? cls.hp;
    const spot = s.chute ? { x: s.x, z: s.z } : this.freeSpot(s.x, s.z, 6);
    // Se apoya en puentes y tejados bajos, pero no en lo que flota por encima.
    const soil = this.terrain.heightAt(spot.x, spot.z), ground = Math.max(soil, this.solids.supportAt(spot.x, spot.z, Math.max(soil, this.terrain.water) + 5, 0));
    const first = (Object.keys(cls.kit) as WeaponId[]).find((w) => w !== 'pasar') ?? 'pasar';
    const pig: Pig = {
      id: this.pigs.length, team: team.id, name: s.name, cls: s.cls, trait,
      hp, maxHp: hp,
      pos: { x: spot.x, y: s.chute ? ground + 24 : ground, z: spot.z }, vel: v3(), yaw: s.yaw ?? 0, pitch: 0.25,
      state: s.chute ? 'paracaidas' : 'pie', stateT: 0, onGround: !s.chute, speed: 0,
      inv, weapon: first, poison: s.poison ? 4 : 0, sleep: s.sleep ?? 0, panic: 0, burn: 0, burnTick: 0, panicYaw: 0,
      hidden: s.hidden ?? false, jet: 0, vehicle: -1, swimT: 0, swimAcc: 0, lastTurn: -1, attacker: -1,
      dying: false, dead: false, cause: null, captive: s.captive ?? false, tag: s.tag ?? '', ref: s.ref ?? '', carry: false,
      stats: { dmg: 0, kills: 0, healed: 0, shots: 0, hits: 0, friendly: 0, taken: 0 },
      restKey: -1, boss: s.boss ?? false, bigHead: this.opt.bigHeads === true || trait === 'cabezon', ai: s.ai ?? 'normal',
    };
    this.pigs.push(pig);
    team.pigs.push(pig.id);
    if (s.chute) this.emit({ t: 'refuerzo', pig: pig.id });
    if (s.inVehicle) {
      const v = this.vehicles.find((q) => q.tag === s.inVehicle && q.driver < 0);
      if (v) { v.driver = pig.id; pig.vehicle = v.id; pig.state = 'vehiculo'; Object.assign(pig.pos, v.pos); }
    }
    return pig;
  }

  addVehicle(s: VehicleSpawn): Vehicle {
    const d = VEHICLES[s.kind];
    const y = this.terrain.heightAt(s.x, s.z);
    const id = this.vehicles.length;
    const solid = this.solids.add({
      kind: d.round ? 'cil' : 'caja', x: s.x, y, z: s.z, hx: d.hx, hz: d.hz, h: d.h, rise: 0, top: 'plano', yaw: s.yaw,
      owner: -2 - id, pass: false, shootThrough: false,
    });
    const inv: Inventory = { ...d.kit, ...(s.inv ?? {}) };
    const v: Vehicle = {
      id, kind: s.kind, pos: { x: s.x, y, z: s.z }, yaw: s.yaw, vel: 0, vy: 0, turret: s.yaw, gun: 0.15,
      hp: s.hp ?? d.hp, maxHp: s.hp ?? d.hp, dead: false, driver: -1, inv,
      weapon: (Object.keys(inv) as WeaponId[])[0]!, solid: solid.id, tag: s.tag ?? '', wet: false,
    };
    this.vehicles.push(v);
    return v;
  }

  addMine(x: number, z: number, team: number, jumping: boolean, owner: number): Mine {
    const m: Mine = {
      id: this.uid(), pos: { x, y: this.floorAt(x, z), z }, team, jumping, armedIn: team < 0 ? 0 : 1.6, trig: -1, dead: false,
      known: team < 0 ? 0 : 1 << team, owner, vy: 0,
    };
    this.mines.push(m);
    return m;
  }

  addCrate(s: CrateSpawn, chute: boolean): Crate {
    const spot = chute ? this.freeSpot(s.x, s.z, 8) : { x: s.x, z: s.z };
    const base = this.floorAt(spot.x, spot.z);
    const w = s.weapon ?? null;
    const c: Crate = {
      id: this.uid(), kind: s.kind, pos: { x: spot.x, y: s.y ?? (chute ? base + 26 : base), z: spot.z }, vy: 0, chute, dead: false,
      weapon: w, amount: s.amount ?? (w ? weapon(w).crateAmmo ?? 1 : s.kind === 'comida' ? 50 : 1), tag: s.tag ?? '',
    };
    this.crates.push(c);
    if (chute) this.emit({ t: 'caja_cae', id: c.id });
    return c;
  }

  // ── Consultas del terreno ─────────────────────────────────────────────────

  /** Suelo pisable desde arriba: terreno o techo de un sólido por debajo de `from`. */
  floorAt(x: number, z: number, from = 60): number {
    return Math.max(this.terrain.groundAt(x, z), this.solids.supportAt(x, z, from, 0.5));
  }

  isLand(x: number, z: number, margin = 1.5): boolean {
    return this.terrain.inside(x, z, margin) && this.terrain.waterDepth(x, z) < 0.45;
  }

  /** ¿Puede un marrano estar de pie aquí sin problemas? */
  standable(x: number, z: number, r = 0.55): boolean {
    if (!this.isLand(x, z)) return false;
    if (this.terrain.slopeAt(x, z) > 1) return false;
    return this.solids.free(x, this.terrain.heightAt(x, z), z, r, PIG_H, 0.45);
  }

  /** Punto libre más cercano, buscando en espiral. */
  freeSpot(x: number, z: number, reach: number, avoidPigs = 1.1): { x: number; z: number } {
    const ok = (px: number, pz: number): boolean =>
      this.standable(px, pz) &&
      !this.pigs.some((p) => !p.dead && dist2(p.pos.x, p.pos.z, px, pz) < avoidPigs) &&
      !this.mines.some((m) => !m.dead && dist2(m.pos.x, m.pos.z, px, pz) < 2);
    if (ok(x, z)) return { x, z };
    for (let r = 0.6; r <= reach * 3; r += 0.6) {
      const n = Math.ceil(r * 5);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + r;
        const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        if (ok(px, pz)) return { x: px, z: pz };
      }
    }
    return { x: clamp(x, -this.terrain.half + 2, this.terrain.half - 2), z: clamp(z, -this.terrain.half + 2, this.terrain.half - 2) };
  }

  randomLand(tries = 60): { x: number; z: number } | null {
    const h = this.terrain.half - 5;
    for (let i = 0; i < tries; i++) {
      const x = this.rng.range(-h, h), z = this.rng.range(-h, h);
      if (this.standable(x, z, 0.8)) return { x, z };
    }
    return null;
  }

  // ── Paso de simulación ─────────────────────────────────────────────────────

  step(intent: Intent | null): void {
    this.tick++;
    this.time = this.tick * DT;
    if (this.queue.length) {
      const due = this.queue.filter((q) => q.at <= this.time);
      if (due.length) {
        for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i]!.at <= this.time) this.queue.splice(i, 1);
        for (const q of due) q.fn();
      }
    }
    const it = this.flow(intent);
    stepVehicles(this, DT, it);
    stepPigs(this, DT, it);
    stepProjectiles(this, DT, intent);
    stepBoars(this, DT);
    this.stepMines();
    this.stepCrates();
    stepStructures(this);
  }

  setPhase(p: Phase): void {
    if (this.phase === p) return;
    this.phase = p;
    this.phaseT = 0;
    this.stillT = 0;
    this.emit({ t: 'fase', phase: p });
  }

  /** Gestiona el turno. Devuelve la intención solo si el marrano activo puede moverse. */
  private flow(intent: Intent | null): Intent | null {
    this.phaseT += DT;
    const p = this.activePig;
    switch (this.phase) {
      case 'inicio':
        if (this.phaseT > 0.6) {
          if (this.turn === 0) this.nextTurn();
          else this.setPhase('control');
        }
        return null;

      case 'control': {
        if (!p || !intent) return null;
        if (p.dead || p.dying || p.state === 'volando' || p.panic > 0) { this.endTurn(); return null; }
        this.aimYaw = intent.yaw;
        this.aimPitch = intent.pitch;
        const acts = Math.abs(intent.mx) + Math.abs(intent.mz) > 0.05 || intent.jump || (intent.fire && !this.fireHeld);
        if (acts) this.moved = this.moved || Math.abs(intent.mx) + Math.abs(intent.mz) > 0.05 || intent.jump;
        if (!this.clockOn && (acts || this.phaseT > (this.opt.grace ?? 6) || this.activeTeam!.control === 'ia')) this.clockOn = true;
        if (this.clockOn && !this.charging) this.clock -= DT;
        handleFire(this, p, intent);
        if (this.phase !== 'control') return null;
        if (this.clock <= 0 && !this.charging) { this.clock = 0; this.endTurn(); return null; }
        return this.charging ? null : intent;
      }

      case 'accion': {
        if (intent) { this.aimYaw = intent.yaw; this.aimPitch = intent.pitch; }
        finishSeq(this);
        return null;
      }

      case 'vuelo':
        if (!this.projectiles.some((q) => !q.dead && q.main && !q.rest) && !this.busy && this.phaseT > 0.35) this.beginRetreat(5);
        else if (this.phaseT > 16) this.beginRetreat(3);
        return null;

      case 'retirada': {
        this.clock -= DT;
        if (!p || p.dead || p.dying || p.state === 'volando' || p.panic > 0) { this.setPhase('resolver'); return null; }
        const still = !intent || (Math.abs(intent.mx) + Math.abs(intent.mz) < 0.05 && !intent.jump);
        this.stillT = still ? this.stillT + DT : 0;
        const calm = !this.projectiles.some((q) => !q.dead);
        if (this.clock <= 0 || (this.stillT > 1.6 && calm)) { this.setPhase('resolver'); return null; }
        if (intent) { this.aimYaw = intent.yaw; this.aimPitch = intent.pitch; }
        return intent;
      }

      case 'resolver': {
        const settled = this.settled();
        this.stillT = settled ? this.stillT + DT : 0;
        if ((this.stillT > 0.45 && this.phaseT > 0.5) || this.phaseT > 18) {
          const dying = this.pigs.find((q) => q.dying && !q.dead);
          if (dying) {
            this.dyingPig = dying.id;
            this.setPhase('muertes');
            this.emit({ t: 'agoniza', pig: dying.id });
            this.emit({ t: 'voz', pig: dying.id, cat: 'muerte' });
          } else {
            this.setPhase('entre');
            this.director.between();
          }
        }
        return null;
      }

      case 'muertes': {
        const d = this.pigs[this.dyingPig];
        if (d && !d.dead) {
          if (this.phaseT > 1.7) this.kill(d, d.cause ?? 'explosion', true);
        } else if (this.phaseT > 2.1) this.setPhase('resolver');
        return null;
      }

      case 'entre':
        // Se espera a que aterrice lo que esté cayendo del cielo.
        if (this.phaseT > 0.4 && (this.settled() || this.phaseT > 12) && !this.director.waiting) {
          if (this.pigs.some((q) => q.dying && !q.dead)) this.setPhase('resolver');
          else if (this.director.verdict()) this.setPhase('fin');
          else this.nextTurn();
        }
        return null;

      case 'fin':
        return null;
    }
  }

  settled(): boolean {
    if (this.busy || this.boars.length) return false;
    for (const q of this.projectiles) if (!q.dead) return false;
    for (const c of this.crates) if (!c.dead && c.chute) return false;
    for (const m of this.mines) if (!m.dead && m.trig >= 0) return false;
    for (const v of this.vehicles) if (!v.dead && Math.abs(v.vy) > 0.5) return false;
    for (const q of this.pigs) {
      if (q.dead) continue;
      if (q.state === 'volando' || q.state === 'paracaidas' || q.state === 'levantando' || q.state === 'aire') return false;
      if (q.state === 'nadando' && !q.dying) return false;
      if (q.panic > 0 || q.burn > 0) return false;
    }
    return true;
  }

  private nextTurn(): void {
    this.turn++;
    const n = this.teams.length;
    for (let k = 1; k <= n; k++) {
      const idx = (this.team + k + n) % n;
      const team = this.teams[idx]!;
      if (this.team >= 0 && idx <= this.team && k > 0) {
        // Al dar la vuelta empieza una ronda nueva.
        if (!this.roundBumped) { this.round++; this.roundBumped = true; }
      }
      if (!this.alive(idx).length) continue;
      this.team = idx;
      this.roundBumped = false;
      team.turns++;
      this.openTurn(team);
      return;
    }
    this.setPhase('fin');
  }
  private roundBumped = false;

  private openTurn(team: Team): void {
    this.rollWind(false);
    // Achaques al empezar el turno del bando.
    for (const id of team.pigs) {
      const p = this.pigs[id]!;
      if (p.dead || p.dying) continue;
      if (p.sleep > 0 && --p.sleep === 0) this.emit({ t: 'estado', pig: id, s: 'despierta' });
      if (p.poison > 0) {
        p.poison--;
        hurtPig(this, p, 8, { by: p.attacker, cause: 'veneno' });
        if (p.poison === 0) this.emit({ t: 'estado', pig: id, s: 'sano' });
      }
      if (!p.dying && p.vehicle < 0) {
        for (const s of this.structures) {
          const heals = prop(s.prop).heals;
          if (s.dead || !heals || dist2(s.x, s.z, p.pos.x, p.pos.z) > prop(s.prop).r + 2.6) continue;
          this.heal(p, heals, null);
        }
      }
    }
    const pig = this.choosePig(team);
    this.attacked = false;
    this.moved = false;
    this.freeUsed = {};
    this.charging = false;
    this.charge = 0;
    this.seq = null;
    this.fireHeld = true;
    this.jetting = false;
    this.lastShot = null;
    this.clock = this.opt.turnTime;
    this.clockOn = false;
    if (!pig) {
      this.active = -1;
      if (this.alive(team.id).length) {
        this.emit({ t: 'salta_turno', team: team.id, why: 'dormidos' });
        this.later(1.2, () => undefined);
      }
      this.setPhase('resolver');
      return;
    }
    this.setActive(pig);
    this.emit({ t: 'turno', team: team.id, pig: pig.id, turn: this.turn, round: this.round });
    this.emit({ t: 'voz', pig: pig.id, cat: 'turno' });
    this.setPhase('inicio');
  }

  private canAct(p: Pig): boolean { return !p.dead && !p.dying && !p.captive && p.sleep === 0; }

  private choosePig(team: Team): Pig | null {
    const n = team.pigs.length;
    const start = team.lastPig >= 0 ? team.pigs.indexOf(team.lastPig) : -1;
    for (let k = 1; k <= n; k++) {
      const p = this.pigs[team.pigs[(start + k) % n]!]!;
      if (this.canAct(p)) return p;
    }
    return null;
  }

  private setActive(p: Pig): void {
    this.active = p.id;
    this.aimYaw = p.vehicle >= 0 ? this.vehicles[p.vehicle]!.turret : p.yaw;
    this.aimPitch = p.pitch;
    p.jet = 0;
    if (!this.ammo(p, p.weapon)) p.weapon = this.weapons(p)[0] ?? 'pasar';
  }

  /** Marranos que el jugador puede elegir ahora mismo. */
  selectable(): Pig[] {
    const team = this.activeTeam;
    if (!team || this.phase !== 'control' || this.moved || this.attacked || this.opt.fixedOrder) return [];
    const able = team.pigs.map((i) => this.pigs[i]!).filter((p) => this.canAct(p));
    // No se repite marrano dos turnos seguidos si hay otro disponible.
    return able.length > 1 ? able.filter((p) => p.id !== team.lastPig) : able;
  }

  command(cmd: Command): boolean {
    const p = this.activePig;
    if (!p || p.dead || p.dying) return false;
    if (cmd.c === 'fin') {
      if (this.phase === 'control' && !this.charging) { this.endTurn(); return true; }
      if (this.phase === 'retirada') { this.setPhase('resolver'); return true; }
      return false;
    }
    if (this.phase !== 'control' || this.charging) return false;
    switch (cmd.c) {
      case 'arma': {
        if (!this.ammo(p, cmd.id)) return false;
        const v = p.vehicle >= 0 ? this.vehicles[p.vehicle]! : null;
        if (v) v.weapon = cmd.id; else p.weapon = cmd.id;
        this.emit({ t: 'arma', pig: p.id, weapon: cmd.id });
        return true;
      }
      case 'cambia': {
        const list = this.selectable();
        if (list.length < 2) return false;
        const i = list.indexOf(p);
        const q = list[(i + cmd.dir + list.length) % list.length]!;
        this.setActive(q);
        this.emit({ t: 'elige', pig: q.id });
        return true;
      }
      case 'elige': {
        const q = this.selectable().find((s) => s.id === cmd.pig);
        if (!q || q === p) return false;
        this.setActive(q);
        this.emit({ t: 'elige', pig: q.id });
        return true;
      }
      case 'vehiculo': return tryEnterExit(this, p);
      case 'blanco': return startStrike(this, p, cmd.x, cmd.z, cmd.yaw);
    }
  }

  // ── Inventario ─────────────────────────────────────────────────────────────

  private bag(p: Pig): Inventory { return p.vehicle >= 0 ? this.vehicles[p.vehicle]!.inv : p.inv; }
  weaponOf(p: Pig): WeaponId { return p.vehicle >= 0 ? this.vehicles[p.vehicle]!.weapon : p.weapon; }
  ammo(p: Pig, id: WeaponId): number { return this.bag(p)[id] ?? 0; }

  /** Armas disponibles, en el orden de la tabla. */
  weapons(p: Pig): WeaponId[] {
    const inv = this.bag(p);
    return WEAPON_IDS.filter((w) => (inv[w] ?? 0) !== 0);
  }

  /** ¿Se puede usar ahora? Las armas gratuitas tienen un tope por turno. */
  usable(p: Pig, id: WeaponId): boolean {
    if (!this.ammo(p, id)) return false;
    const d: WeaponDef = weapon(id);
    if (!d.free) return !this.attacked;
    const cap = id === 'pala' ? 3 : id === 'cura' ? 2 : 1;
    return (this.freeUsed[id] ?? 0) < cap;
  }

  spend(p: Pig, id: WeaponId): void {
    const inv = this.bag(p);
    const n = inv[id];
    if (n !== undefined && n > 0) {
      if (n === 1) delete inv[id]; else inv[id] = n - 1;
    }
    p.stats.shots++;
    if (weapon(id).free) this.freeUsed[id] = (this.freeUsed[id] ?? 0) + 1;
    else this.attacked = true;
  }

  give(p: Pig, id: WeaponId, n: number): void {
    const cur = p.inv[id];
    p.inv[id] = cur === INF || n === INF ? INF : (cur ?? 0) + n;
  }

  // ── Fin de turno ───────────────────────────────────────────────────────────

  beginRetreat(seconds: number): void {
    const p = this.activePig;
    if (!p || p.dead || p.dying) { this.setPhase('resolver'); return; }
    this.clock = seconds;
    this.setPhase('retirada');
  }

  endTurn(): void {
    if (this.charging) releaseCharge(this);
    if (this.phase === 'vuelo' || this.phase === 'accion') return;
    this.setPhase('resolver');
  }

  /** Lo llama el paso «entre» al cerrar el turno. */
  closeTurn(): void {
    const team = this.activeTeam;
    const p = this.activePig;
    if (team && p) {
      team.lastPig = p.id;
      p.lastTurn = this.turn;
    }
    this.active = -1;
  }

  rollWind(first: boolean): void {
    const max = this.map.wind;
    if (max <= 0) { this.wind = v3(); return; }
    const a = first ? this.rng.range(0, TAU) : Math.atan2(this.wind.z, this.wind.x) + this.rng.range(-0.9, 0.9);
    const m = first ? this.rng.range(0, max * 0.7) : clamp(Math.hypot(this.wind.x, this.wind.z) + this.rng.range(-0.45, 0.45) * max, 0, max);
    this.wind = { x: Math.cos(a) * m, y: 0, z: Math.sin(a) * m };
  }

  // ── Vida y muerte ──────────────────────────────────────────────────────────

  heal(p: Pig, n: number, by: Pig | null): void {
    if (p.dead || p.dying) return;
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + Math.round(n));
    const got = p.hp - before;
    if (p.poison > 0) { p.poison = 0; this.emit({ t: 'estado', pig: p.id, s: 'sano' }); }
    if (by && by !== p) by.stats.healed += got;
    this.emit({ t: 'cura', pig: p.id, n: got });
  }

  /** Muerte definitiva. `burst`: revienta y daña alrededor. */
  kill(p: Pig, cause: NonNullable<Pig['cause']>, burst: boolean): void {
    if (p.dead) return;
    p.dead = true;
    p.dying = false;
    p.hp = 0;
    p.cause = cause;
    p.state = 'muerto';
    p.panic = 0; p.burn = 0;
    const by = p.attacker;
    if (by >= 0 && by !== p.id) {
      const k = this.pigs[by]!;
      if (!this.allied(k, p)) {
        k.stats.kills++;
        if (!k.dead && !k.dying) this.emit({ t: 'voz', pig: by, cat: 'baja' });
      }
    }
    if (p.vehicle >= 0) exitVehicle(this, p, true);
    if (p.carry) this.director.dropTruffle(p);
    this.emit({ t: 'muere', pig: p.id, cause, x: p.pos.x, y: p.pos.y, z: p.pos.z, by });
    if (burst) {
      explode(this, {
        x: p.pos.x, y: p.pos.y + 0.6, z: p.pos.z,
        def: { dmg: 15, r: 2.4, knock: 6.5, crater: 0.9, kind: 'embutido' }, by, cause: 'explosion',
      });
    }
    this.director.onDeath(p);
  }

  // ── Minas y cajas ──────────────────────────────────────────────────────────

  private stepMines(): void {
    const check = this.tick % 4 === 0;
    for (const m of this.mines) {
      if (m.dead) continue;
      const g = this.floorAt(m.pos.x, m.pos.z, m.pos.y + 0.6);
      if (m.pos.y > g + 0.02 || m.vy > 0) {
        m.vy -= G * DT;
        m.pos.y += m.vy * DT;
        if (m.pos.y <= g) { m.pos.y = g; m.vy = 0; }
      } else m.pos.y = g;
      if (g < -50) { m.dead = true; continue; }
      if (m.trig >= 0) {
        m.trig -= DT;
        if (m.trig < 0) this.blowMine(m);
        continue;
      }
      if (!check) continue;
      if (m.armedIn > 0) {
        m.armedIn -= DT * 4;
        // No salta mientras quien la puso siga encima.
        const o = m.owner >= 0 ? this.pigs[m.owner]! : null;
        if (o && !o.dead && dist2(o.pos.x, o.pos.z, m.pos.x, m.pos.z) < 2) m.armedIn = Math.max(m.armedIn, 0.1);
        continue;
      }
      let hit = false;
      for (const p of this.pigs) {
        if (p.dead || p.state === 'vehiculo' || p.state === 'paracaidas') continue;
        const d = dist2(p.pos.x, p.pos.z, m.pos.x, m.pos.z);
        const sapper = CLASSES[p.cls].sapper === true;
        if (sapper && d < 15) m.known |= 1 << p.team;
        if (d < 1.15 && Math.abs(p.pos.y - m.pos.y) < 1.2) hit = true;
        else if (d < 4 && p.id === this.active && this.tick % 40 === 0) {
          this.emit({ t: 'cerca_mina', x: m.pos.x, y: m.pos.y, z: m.pos.z });
        }
      }
      for (const v of this.vehicles) {
        if (!v.dead && Math.abs(v.vel) > 0.5 && dist2(v.pos.x, v.pos.z, m.pos.x, m.pos.z) < 2) hit = true;
      }
      if (hit) this.trigMine(m, 0.55);
    }
  }

  trigMine(m: Mine, delay: number): void {
    if (m.dead || m.trig >= 0) return;
    m.trig = delay;
    if (m.jumping) m.vy = 7;
    this.emit({ t: 'mina', id: m.id, x: m.pos.x, y: m.pos.y, z: m.pos.z, what: m.jumping ? 'salta' : 'pita' });
  }

  private blowMine(m: Mine): void {
    m.dead = true;
    explode(this, {
      x: m.pos.x, y: m.pos.y + 0.1, z: m.pos.z, by: m.owner, cause: 'mina',
      def: m.jumping ? { dmg: 40, r: 4, knock: 11, crater: 0.8 } : { dmg: 25, r: 2.7, knock: 10.5, crater: 1.3 },
    });
  }

  private stepCrates(): void {
    for (const c of this.crates) {
      if (c.dead) continue;
      const g = this.floorAt(c.pos.x, c.pos.z, c.pos.y + 0.3);
      if (c.pos.y > g + 0.02) {
        if (c.chute) {
          c.vy = -5.2;
          c.pos.x += this.wind.x * 0.05 * DT;
          c.pos.z += this.wind.z * 0.05 * DT;
        } else c.vy -= G * DT;
        c.pos.y += c.vy * DT;
        if (c.pos.y <= g) {
          c.pos.y = g; c.vy = 0;
          if (c.chute) { c.chute = false; this.emit({ t: 'caja_suelo', id: c.id }); }
        }
      } else if (c.chute) { c.chute = false; this.emit({ t: 'caja_suelo', id: c.id }); }
      if (c.pos.y < -20 || this.terrain.waterDepth(c.pos.x, c.pos.z) > 1.6 + (c.pos.y - g)) {
        if (c.kind !== 'objetivo') { c.dead = true; continue; }
        c.pos.y = Math.max(c.pos.y, this.terrain.water - 0.3);
      }
      if (this.tick % 3) continue;
      for (const p of this.pigs) {
        if (p.dead || p.dying || p.captive || p.state === 'volando') continue;
        const r = p.state === 'vehiculo' ? 2.2 : 1.15;
        if (Math.abs(p.pos.y - c.pos.y) < 1.6 && dist2(p.pos.x, p.pos.z, c.pos.x, c.pos.z) < r) { this.pickCrate(c, p); break; }
      }
    }
  }

  private pickCrate(c: Crate, p: Pig): void {
    c.dead = true;
    if (c.kind === 'trampa') {
      this.emit({ t: 'caja', id: c.id, pig: p.id, kind: c.kind, weapon: null, amount: 0 });
      explode(this, { x: c.pos.x, y: c.pos.y + 0.4, z: c.pos.z, def: { dmg: 30, r: 3, knock: 10, crater: 1.4 }, by: -1, cause: 'explosion' });
      this.director.onCrate(c, p);
      return;
    }
    if (c.kind === 'comida') this.heal(p, c.amount * (p.trait === 'tragon' ? 1.5 : 1), null);
    if (c.kind === 'arma' && c.weapon) this.give(p, c.weapon, c.amount);
    this.emit({ t: 'caja', id: c.id, pig: p.id, kind: c.kind, weapon: c.weapon, amount: c.amount });
    this.emit({ t: 'voz', pig: p.id, cat: 'caja' });
    this.director.onCrate(c, p);
  }

  /** Dirección hacia la que mira el marrano activo, en planta. */
  facing(p: Pig): { x: number; z: number } { return yawToDir(p.yaw); }
}
