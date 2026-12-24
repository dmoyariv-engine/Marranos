import type { Vec3 } from '../core/math';
import type { ClassId, TraitId } from '../data/classes';
import type { NationId } from '../data/nations';
import type { PropId } from '../data/props';
import type { ExplosionDef, Inventory, ProjectileDef, WeaponId } from '../data/weapons';
import type { Battle } from './battle';
import type { Terrain } from './terrain';

export type Difficulty = 0 | 1 | 2 | 3;
export type WaterKind = 'mar' | 'lago' | 'pantano' | 'caldo' | 'lava';

/** Lo que el jugador (o la IA) quiere hacer en este paso. */
export interface Intent {
  /** Dirección de movimiento en el mundo, módulo 0-1. */
  mx: number; mz: number;
  yaw: number; pitch: number;
  jump: boolean;
  fire: boolean;
}

export type PigState = 'pie' | 'aire' | 'volando' | 'levantando' | 'nadando' | 'paracaidas' | 'vehiculo' | 'muerto';

export interface PigStats { dmg: number; kills: number; healed: number; shots: number; hits: number; friendly: number; taken: number }

export interface Pig {
  id: number; team: number; name: string; cls: ClassId; trait: TraitId | null;
  hp: number; maxHp: number;
  pos: Vec3; vel: Vec3; yaw: number; pitch: number;
  state: PigState; stateT: number; onGround: boolean;
  /** Velocidad horizontal, para animar. */
  speed: number;
  inv: Inventory; weapon: WeaponId;
  poison: number; sleep: number; panic: number; burn: number; burnTick: number;
  panicYaw: number;
  hidden: boolean;
  jet: number;
  vehicle: number;
  swimT: number; swimAcc: number;
  /** Turno en el que actuó por última vez. */
  lastTurn: number;
  attacker: number;
  dying: boolean; dead: boolean;
  cause: DeathCause | null;
  /** Prisionero: no juega hasta que lo rescaten. */
  captive: boolean;
  tag: string;
  /** Identificador del marrano de campaña. */
  ref: string;
  /** Lleva la trufa (modo captura). */
  carry: boolean;
  stats: PigStats;
  /** Instante en que se movió por última vez, para no simular a los que están quietos. */
  restKey: number;
  boss: boolean;
  bigHead: boolean;
  /** Carácter de la IA que lo lleva. */
  ai: AiStyle;
}

export type AiStyle = 'normal' | 'guardia' | 'asalto' | 'quieto';

export type DeathCause = 'explosion' | 'bala' | 'golpe' | 'agua' | 'tiburon' | 'vacio' | 'veneno' | 'fuego' | 'caida' | 'mina' | 'reventon' | 'lava' | 'atropello';

export interface Team {
  id: number;
  nation: NationId;
  name: string;
  control: 'humano' | 'ia';
  difficulty: Difficulty;
  /** Bandos con el mismo lado son aliados. */
  side: number;
  pigs: number[];
  lastPig: number;
  turns: number;
  score: number;
}

export interface Structure {
  id: number; prop: PropId;
  x: number; y: number; z: number; yaw: number; scale: number; seed: number;
  hp: number; maxHp: number; dead: boolean;
  solids: number[];
  tag: string;
  /** Instante de arder, para el dibujo. */
  fire: number;
}

export type VehicleKind = 'tanque' | 'anfibio' | 'artilleria' | 'nido';

export interface Vehicle {
  id: number; kind: VehicleKind;
  pos: Vec3; yaw: number; vel: number; vy: number;
  turret: number; gun: number;
  hp: number; maxHp: number; dead: boolean;
  driver: number;
  inv: Inventory; weapon: WeaponId;
  solid: number;
  tag: string;
  wet: boolean;
}

export interface Projectile {
  id: number;
  def: ProjectileDef;
  weapon: WeaponId | null;
  owner: number; team: number;
  pos: Vec3; prev: Vec3; vel: Vec3;
  age: number; fuse: number;
  rest: boolean; dead: boolean;
  /** Pilotada por el jugador activo. */
  piloted: boolean;
  target: number;
  /** Altura máxima alcanzada, para el estallido en el aire. */
  apex: number;
  bounces: number;
  spin: number;
  /** Bomba de relojería: enseña la cuenta atrás. */
  timer: boolean;
  /** Espera antes de aparecer (bombas en fila). */
  delay: number;
  main: boolean;
}

export interface Mine {
  id: number; pos: Vec3; team: number; jumping: boolean;
  armedIn: number; trig: number; dead: boolean;
  /** Bandos que la conocen (bits). */
  known: number;
  owner: number;
  vy: number;
}

export type CrateKind = 'arma' | 'comida' | 'medalla' | 'objetivo' | 'trampa';

export interface Crate {
  id: number; kind: CrateKind; pos: Vec3; vy: number;
  chute: boolean; dead: boolean;
  weapon: WeaponId | null; amount: number;
  tag: string;
}

export interface Boar { id: number; x: number; y: number; z: number; yaw: number; left: number; delay: number; hit: number[] }

export interface Zone { id: string; x: number; z: number; r: number; label: string; show: boolean }

export type Phase =
  | 'inicio' | 'control' | 'accion' | 'vuelo' | 'retirada' | 'resolver' | 'muertes' | 'entre' | 'fin';

export type SpeechCat =
  | 'turno' | 'ataque' | 'herido' | 'muerte' | 'victoria' | 'fuego_amigo' | 'curado' | 'agua' | 'mina' | 'baja'
  | 'fallo' | 'caja' | 'sueno' | 'veneno' | 'locura' | 'rescate' | 'burla';

/** Sucesos que la simulación cuenta hacia fuera. El dibujo, el sonido y la interfaz viven de ellos. */
export type GameEvent =
  | { t: 'fase'; phase: Phase }
  | { t: 'turno'; team: number; pig: number; turn: number; round: number }
  | { t: 'elige'; pig: number }
  | { t: 'salta_turno'; team: number; why: 'dormidos' }
  | { t: 'arma'; pig: number; weapon: WeaponId }
  | { t: 'disparo'; pig: number; weapon: WeaponId; x: number; y: number; z: number; yaw: number; pitch: number }
  | { t: 'bala'; pig: number; weapon: WeaponId; ax: number; ay: number; az: number; bx: number; by: number; bz: number; hit: 'cerdo' | 'suelo' | 'agua' | 'solido' | 'nada'; mat?: string }
  | { t: 'llama'; pig: number; x: number; y: number; z: number; dx: number; dy: number; dz: number }
  | { t: 'golpe'; pig: number; weapon: WeaponId; hit: number }
  | { t: 'proyectil'; id: number; weapon: WeaponId | null }
  | { t: 'rebote'; id: number; x: number; y: number; z: number; v: number; model: string }
  | { t: 'explosion'; x: number; y: number; z: number; r: number; kind: NonNullable<ExplosionDef['kind']>; dmg: number; status?: string; water: boolean; surf: number }
  | { t: 'chapoteo'; x: number; y: number; z: number; big: number }
  | { t: 'dano'; pig: number; n: number; head: boolean; by: number }
  | { t: 'cura'; pig: number; n: number }
  | { t: 'estado'; pig: number; s: 'veneno' | 'sueno' | 'locura' | 'fuego' | 'despierta' | 'sano' | 'oculto' | 'visible' }
  | { t: 'cae'; pig: number; v: number }
  | { t: 'salto'; pig: number }
  | { t: 'paso'; pig: number; surf: number; x: number; y: number; z: number }
  | { t: 'agoniza'; pig: number }
  | { t: 'muere'; pig: number; cause: DeathCause; x: number; y: number; z: number; by: number }
  | { t: 'tiburon'; x: number; z: number; pig: number }
  | { t: 'voz'; pig: number; cat: SpeechCat }
  | { t: 'estructura'; id: number; hp: number; dead: boolean }
  | { t: 'cruje'; id: number; n: number }
  | { t: 'cerca_mina'; x: number; y: number; z: number }
  | { t: 'mina'; id: number; x: number; y: number; z: number; what: 'pone' | 'pita' | 'salta' }
  | { t: 'caja_cae'; id: number }
  | { t: 'caja_suelo'; id: number }
  | { t: 'caja'; id: number; pig: number; kind: CrateKind; weapon: WeaponId | null; amount: number }
  | { t: 'roba'; pig: number; from: number; weapon: WeaponId | null }
  | { t: 'cava'; x: number; y: number; z: number; pig: number }
  | { t: 'coloca'; pig: number; item: string; x: number; y: number; z: number }
  | { t: 'avion'; x: number; z: number; yaw: number; kind: string }
  | { t: 'vehiculo'; id: number; what: 'entra' | 'sale' | 'muere' | 'dano'; pig: number }
  | { t: 'mochila'; pig: number }
  | { t: 'paracaidas'; pig: number }
  | { t: 'mensaje'; who: string; text: string }
  | { t: 'objetivo'; id: string; state: 'nuevo' | 'hecho' | 'fallado' }
  | { t: 'medalla'; pig: number }
  | { t: 'zona'; id: string }
  | { t: 'clima'; weather: Weather }
  | { t: 'refuerzo'; pig: number }
  | { t: 'rescate'; pig: number }
  | { t: 'trufa'; what: 'coge' | 'suelta' | 'entrega'; pig: number }
  | { t: 'puntos'; team: number; n: number; x: number; z: number }
  | { t: 'mira'; x: number; y: number; z: number; time: number }
  | { t: 'fin'; winner: number; reason: string };

export type Weather = 'despejado' | 'lluvia' | 'nieve' | 'ventisca' | 'arena' | 'ceniza' | 'niebla';

// ── Definición del mapa y de la partida ──────────────────────────────────────

export interface PropSpawn { prop: PropId; x: number; z: number; y?: number; yaw: number; scale: number; seed: number; tag?: string; hp?: number }
export interface VehicleSpawn { kind: VehicleKind; x: number; z: number; yaw: number; tag?: string; inv?: Inventory; hp?: number }
export interface CrateSpawn { kind: CrateKind; x: number; z: number; weapon?: WeaponId; amount?: number; tag?: string; y?: number }
export interface MineSpawn { x: number; z: number; jumping?: boolean }
export interface SpawnPoint { x: number; z: number; yaw: number }

export interface PigSetup {
  cls: ClassId;
  name?: string;
  x?: number; z?: number; yaw?: number;
  trait?: TraitId | null;
  hp?: number;
  inv?: Inventory;
  /** Se suma al equipo de su clase. */
  extra?: Inventory;
  chute?: boolean;
  hidden?: boolean;
  captive?: boolean;
  tag?: string;
  ref?: string;
  /** Empieza dentro de este vehículo (por etiqueta). */
  inVehicle?: string;
  boss?: boolean;
  poison?: boolean;
  /** Empieza dormido estos turnos. */
  sleep?: number;
  ai?: AiStyle;
}

export interface TeamSetup {
  nation: NationId;
  name?: string;
  control: 'humano' | 'ia';
  difficulty?: Difficulty;
  side: number;
  pigs: PigSetup[];
}

export type ObjectiveKind =
  | { kind: 'eliminar'; side?: number; tag?: string }
  | { kind: 'destruir'; tag: string; n?: number }
  | { kind: 'proteger'; tag: string }
  | { kind: 'resistir'; rounds: number }
  | { kind: 'llegar'; zone: string; n: number }
  | { kind: 'recoger'; n: number }
  | { kind: 'rescatar'; tag: string; n?: number }
  | { kind: 'tiempo'; rounds: number };

export type Objective = ObjectiveKind & {
  id: string;
  text: string;
  /** Aparece más tarde, por un disparador. */
  later?: boolean;
};

export type TriggerWhen =
  | { on: 'ronda'; n: number }
  | { on: 'turno'; n: number }
  | { on: 'bajas'; side: number; n: number }
  | { on: 'muere'; tag: string }
  | { on: 'destruido'; tag: string }
  | { on: 'zona'; zone: string; side: number }
  | { on: 'vida'; tag: string; below: number }
  | { on: 'objetivo'; id: string }
  | { on: 'caja'; tag: string }
  /** Condición libre, que se mira entre turnos. */
  | { on: 'si'; fn: (b: Battle) => boolean };

export type TriggerDo =
  | { do: 'mensaje'; who: string; text: string }
  | { do: 'caja'; crate: CrateSpawn }
  | { do: 'refuerzos'; team: number; pigs: PigSetup[] }
  | { do: 'explosion'; x: number; z: number; r: number; dmg: number }
  | { do: 'clima'; weather: Weather; wind?: number }
  | { do: 'objetivo'; id: string }
  | { do: 'mira'; x: number; z: number; time?: number }
  | { do: 'zona'; id: string; show: boolean }
  | { do: 'estampida'; x: number; z: number; yaw: number }
  | { do: 'agua'; level: number }
  | { do: 'fn'; fn: (b: Battle) => void };

export interface Trigger { when: TriggerWhen; run: TriggerDo[]; done?: boolean }

export type ModeId = 'mision' | 'supervivencia' | 'muerte' | 'pocilga' | 'trufa';

export interface BattleMap {
  id: string;
  name: string;
  size: number;
  biome: string;
  sky: string;
  weather: Weather;
  waterKind: WaterKind;
  terrain: Terrain;
  props: PropSpawn[];
  vehicles: VehicleSpawn[];
  crates: CrateSpawn[];
  mines: MineSpawn[];
  zones: Zone[];
  /** Puntos de salida por bando. */
  spawns: SpawnPoint[][];
  wind: number;
}

export interface BattleOptions {
  seed: number;
  mode: ModeId;
  turnTime: number;
  /** Probabilidad de que caiga una caja en cada turno. */
  crateRate: number;
  objectives?: Objective[];
  triggers?: Trigger[];
  /** Orden fijo de marranos, como en el original. */
  fixedOrder?: boolean;
  maxRounds?: number;
  scoreToWin?: number;
  bigHeads?: boolean;
  /** Segundos que espera el reloj a que el jugador haga algo. */
  grace?: number;
  fallDamage?: boolean;
}
