import * as THREE from 'three';
import { aimDir, clamp, dist2, lerp, TAU, yawToDir, type Vec3 } from '../core/math';
import { hash01 } from '../core/rng';
import { BIOMES, type BiomeId } from '../data/biomes';
import { NATIONS } from '../data/nations';
import { prop } from '../data/props';
import { weapon, type WeaponId } from '../data/weapons';
import type { Battle } from '../sim/battle';
import type { GameEvent, Pig } from '../sim/types';
import { AimGuide, type AimHelp, type AimInfo } from './aimGuide';
import { CameraRig } from './cameraRig';
import { Fx, lin, TILE, VRNG } from './fx';
import { G_UNI } from './gfx';
import { GrassView } from './grass';
import { itemMaterial, objectItem, weaponItem } from './items';
import { objMesh, ObjectsView } from './objects';
import { PigActor, type ActorState } from './pig/actor';
import { pigGeometry } from './pig/body';
import { PropsView } from './propsView';
import type { Stage } from './stage';
import { TerrainView } from './terrainView';
import { VehicleView } from './vehicleView';
import { WaterView } from './waterView';

interface Slot {
  p: Pig; a: PigActor; s: ActorState; pos: { x: number; y: number; z: number }; prev: Vec3;
  dying: number; sign: number; jet: number; burn: number; gone: boolean; muz: THREE.Vector3;
}

const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), c0 = new THREE.Color();
const GREEN = lin('#3fd06a', 1.6), RED = lin('#ff5a4a', 1.4), GOLD = lin('#ffd24a', 2), WHITE = lin('#ffffff', 1.2);

/** Una batalla en pantalla: junta el tablero, los marranos, los efectos y la cámara. */
export class BattleView {
  readonly root = new THREE.Group();
  readonly terrain: TerrainView;
  private props!: PropsView; private grass!: GrassView; private water!: WaterView;
  readonly fx: Fx;
  readonly objects: ObjectsView;
  readonly rig: CameraRig;
  readonly guide = new AimGuide();
  readonly slots: Slot[] = [];
  private readonly cars: { v: VehicleView; pos: Vec3; prev: Vec3; smoke: number }[] = [];
  private readonly arrow: THREE.Mesh;
  private flashTick = -1;
  private bolt = 4;
  /** Zona marcada por el jugador para un ataque aéreo. */
  mark: { x: number; z: number; r: number; yaw: number; ok: boolean } | null = null;
  private readonly lane: THREE.Mesh;
  aim: AimInfo | null = null;
  /** El jugador lleva el turno ahora mismo. */
  human = false;
  showGuide = false;
  help: AimHelp = 'parcial';
  /** Marrano bajo la lupa de la interfaz. */
  onThunder: (() => void) | null = null;
  /** Fuera de la partida (portada): decide a quién mira cada uno. */
  gaze: ((id: number) => THREE.Vector3 | null) | null = null;

  constructor(readonly stage: Stage, readonly b: Battle) {
    const biome = BIOMES[b.map.biome as BiomeId], q = stage.q;
    stage.setSky(b.map.sky, b.terrain.edge === 'vacio');
    this.terrain = new TerrainView(b.terrain, biome, biome.water.shallow, b.map.waterKind === 'lava');
    this.fx = new Fx(q.particles, q.lights);
    this.objects = new ObjectsView(b, this.fx);
    this.rig = new CameraRig(stage.camera, b, (id) => this.posOf(id));
    Object.assign(this.fx.parts.uni.tHeight, { value: this.terrain.tHeight }); this.fx.parts.uni.uHalf.value = b.terrain.half; this.fx.parts.uni.uN.value = b.terrain.n;
    this.fx.shake = (x, y, z, k) => this.rig.shakeAt(x, y, z, k);
    this.fx.debris.floor = (x, z, y) => b.floorAt(x, z, y);
    this.fx.debris.water = (x, z) => (b.terrain.inside(x, z, 0) || b.terrain.edge === 'mar' ? b.terrain.water : -60);
    this.objects.zoneColor = (z) => { const m = /^base(\d+)$/.exec(z.id); return m ? NATIONS[b.teams[+m[1]!]!.nation].ui : '#ffd75a'; };
    this.arrow = objMesh('pilon'); this.arrow.castShadow = false; this.arrow.visible = false;
    this.lane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, uniforms: { uT: { value: 0 } }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uT; varying vec2 vU; void main() { float e = min(vU.x, 1.0 - vU.x); float a = 0.1 + smoothstep(0.06, 0.0, e) * 0.6; float ch = step(0.5, fract((vU.y * 7.0 - uT * 1.6) - abs(vU.x - 0.5) * 1.6)); gl_FragColor = vec4(1.0, 0.36, 0.16, a + ch * 0.22); }',
    }));
    this.lane.visible = false; this.lane.renderOrder = 17;
    this.root.add(this.terrain.group, this.fx.group, this.objects.group, this.guide.points, this.arrow, this.lane);
    stage.scene.add(this.root);
  }

  /** Construye lo pesado por partes, para poder enseñar una barra de carga. */
  *build(): Generator<string, void> {
    const { b, stage } = this, biome = BIOMES[b.map.biome as BiomeId];
    yield 'Plantando el decorado';
    this.props = new PropsView(b.structures, this.terrain); this.root.add(this.props.group);
    yield 'Segando el césped';
    this.grass = new GrassView(b.terrain, b.map.biome, biome, b.structures, stage.q.grass, stage.q.id === 'baja' ? 34 : 46); this.root.add(this.grass.group);
    this.water = new WaterView(b.terrain, biome, b.map.waterKind, this.terrain.tHeight, stage.sky); this.root.add(this.water.group);
    for (const v of b.vehicles) this.addCar(v.id);
    for (const p of b.pigs) {
      yield `Uniformando a ${p.name}`;
      pigGeometry(b.teams[p.team]!.nation, p.cls, 1);
      yield `Uniformando a ${p.name}`;
      this.addPig(p);
    }
    yield 'Repartiendo munición';
    for (const p of b.pigs) for (const id of Object.keys(p.inv) as WeaponId[]) weaponItem(id);
    for (const id of ['cohete', 'granada', 'terron', 'chorizo', 'jamon', 'hueso', 'casco', 'cascote', 'tabla', 'lapida', 'paracaidas', 'caja_arma', 'caja_comida', 'mina']) objectItem(id);
    this.setWeather();
  }

  private addCar(id: number): void {
    const v = this.b.vehicles[id]!, view = new VehicleView(v, (x, z) => this.b.terrain.heightAt(x, z));
    this.root.add(view.group);
    this.cars[id] = { v: view, pos: { ...v.pos }, prev: { ...v.pos }, smoke: 0 };
  }

  private addPig(p: Pig): Slot {
    const a = new PigActor(this.b.teams[p.team]!.nation, p.cls, p.id * 13 + hash01(this.b.opt.seed) * 97 | 0);
    if (p.boss) a.group.scale.setScalar(1.22);
    const pos = { ...p.pos }, s = Object.create(p) as ActorState;
    Object.defineProperty(s, 'pos', { value: pos, enumerable: true });
    const slot: Slot = { p, a, s, pos, prev: { ...p.pos }, dying: -1, sign: VRNG.range(0, 1), jet: 0, burn: 0, gone: p.dead, muz: new THREE.Vector3() };
    this.slots[p.id] = slot;
    this.root.add(a.group);
    return slot;
  }

  posOf(id: number): Vec3 {
    const s = this.slots[id];
    if (!s) return this.b.pigs[id]!.pos;
    return s.p.vehicle >= 0 ? this.cars[s.p.vehicle]!.pos : s.pos;
  }

  setWeather(): void {
    const { stage } = this, d = stage.sky.def, day = c0.set(d.sun).multiplyScalar(d.sunI * 0.17);
    const amb = new THREE.Color(d.amb).multiplyScalar(d.ambI * 0.36); day.add(amb);
    this.day.copy(day);
    this.applyWind();
  }
  private readonly day = new THREE.Color();
  private applyWind(): void {
    const { b, stage } = this, w = b.wind;
    G_UNI.uWind.value.set(w.x * 0.32 + 0.35, w.z * 0.32 + 0.1);
    this.fx.setFog(stage.sky.fog.color, stage.sky.fog.density, this.day, w.x * 0.5, w.z * 0.5);
    this.fx.weather.set(b.weather, w.x, w.z, this.day);
  }

  // ── Antes y después de cada paso ───────────────────────────────────────────

  before(): void {
    for (const s of this.slots) { s.prev.x = s.p.pos.x; s.prev.y = s.p.pos.y; s.prev.z = s.p.pos.z; }
    for (const [i, c] of this.cars.entries()) { const p = this.b.vehicles[i]!.pos; c.prev.x = p.x; c.prev.y = p.y; c.prev.z = p.z; }
    this.objects.before();
  }

  /** Traduce lo que cuenta la partida a imágenes. */
  on(e: GameEvent): void {
    const { b, fx } = this;
    switch (e.t) {
      case 'turno': case 'elige': this.applyWind(); break;
      case 'refuerzo': { const p = b.pigs[e.pig]!; if (!this.slots[p.id]) this.addPig(p); break; }
      case 'disparo': this.fire(e.pig, e.weapon); break;
      case 'bala': {
        const s = this.slots[e.pig]!, m = this.muzzle(s), heavy = e.weapon === 'precision' || e.weapon === 'trabuco';
        const dx = e.bx - e.ax, dy = e.by - e.ay, dz = e.bz - e.az, l = Math.hypot(dx, dy, dz) || 1;
        fx.tracer(m.x, m.y, m.z, e.bx, e.by, e.bz, heavy);
        if (this.flashTick !== b.tick) {
          this.flashTick = b.tick;
          fx.muzzle(m.x, m.y, m.z, dx / l, dy / l, dz / l, heavy ? 1.7 : e.weapon === 'escopeta' ? 1.5 : 1);
          const k = heavy ? 1 : e.weapon === 'escopeta' ? 0.9 : e.weapon === 'fusil' || e.weapon === 'pistola' ? 0.65 : 0.38;
          if (s.p.vehicle >= 0) this.cars[s.p.vehicle]!.v.recoil(0.35); else s.a.recoil(k);
          if (e.pig === b.active) this.rig.shake(k * 0.16);
        }
        if (e.hit !== 'nada') fx.impact(e.bx, e.by, e.bz, e.hit, e.mat, b.terrain.surfAt(e.bx, e.bz));
        break;
      }
      case 'llama': {
        const s = this.slots[e.pig]!, m = this.muzzle(s);
        for (let i = 0; i < 3; i++) {
          const v = VRNG.range(9, 13), j = (): number => VRNG.range(-0.9, 0.9);
          fx.parts.add({ x: m.x, y: m.y, z: m.z, vx: e.dx * v + j(), vy: e.dy * v + j() + 0.5, vz: e.dz * v + j(), s0: 0.14, s1: VRNG.range(0.7, 1.15), life: VRNG.range(0.45, 0.85), delay: i * 0.02, c: lin('#ffd070', 4.5), c2: lin('#ff3c10', 1.1), a: 0.95, a2: 0, tile: VRNG.chance(0.5) ? 1 : 2, glow: 0.8, drag: 1.4, grav: -1.4, vr: VRNG.range(-3, 3) });
        }
        if (VRNG.chance(0.6)) fx.puff(m.x + e.dx * 4, m.y + e.dy * 4 + 0.4, m.z + e.dz * 4, 0.9, 1.1, lin('#4a403a'), lin('#8b8178'), 0.45, [e.dx * 5, 1.4, e.dz * 5], 1.6, -0.8, 0.2);
        fx.light(m.x + e.dx * 2.5, m.y + e.dy * 2.5, m.z + e.dz * 2.5, 30, 0.16, '#ff8a3a');
        break;
      }
      case 'golpe': if (e.hit > 0) { const s = this.slots[e.pig]!, f = yawToDir(s.p.yaw); fx.impact(s.pos.x + f.x * 1.1, s.pos.y + 0.8, s.pos.z + f.z * 1.1, 'cerdo', undefined, 0); if (e.weapon === 'picana') fx.shock(s.pos.x + f.x * 1.1, s.pos.y + 0.3, s.pos.z + f.z * 1.1, 1.5); this.rig.shake(0.3); } break;
      case 'proyectil': {
        const q = b.projectiles.find((p) => p.id === e.id), s = q && q.owner >= 0 ? this.slots[q.owner] : null;
        const own = q && q.main && s && q.weapon && (weapon(q.weapon).use.kind === 'launch' || weapon(q.weapon).use.kind === 'throw');
        this.objects.addShot(e.id, own ? this.muzzle(s!) : null);
        break;
      }
      case 'rebote': if (e.model === 'queso' || e.v > 5) fx.step(e.x, e.y - 0.1, e.z, b.terrain.surfAt(e.x, e.z), clamp(e.v * 0.12, 0.6, 1.8)); break;
      case 'explosion': this.boom(e); break;
      case 'chapoteo': fx.splash(e.x, e.y, e.z, e.big); break;
      case 'dano': {
        const s = this.slots[e.pig];
        if (!s) break;
        const by = e.by >= 0 ? b.pigs[e.by] : null, a = by ? Math.atan2(-(by.pos.x - s.p.pos.x), -(by.pos.z - s.p.pos.z)) - s.p.yaw : 0;
        s.a.hit(clamp(e.n / 40, 0.1, 1), a); s.a.say(0.4);
        break;
      }
      case 'cura': { const p = this.posOf(e.pig); if (e.n > 0) { fx.sign(TILE.cross, p.x, p.y + 1, p.z, GREEN, 6, 0.17); fx.sign(TILE.heart, p.x, p.y + 1.1, p.z, RED, 2, 0.15); } break; }
      case 'estado': {
        const p = this.posOf(e.pig);
        if (e.s === 'oculto' || e.s === 'visible') { for (let i = 0; i < 12; i++) fx.parts.add({ x: p.x + VRNG.range(-0.5, 0.5), y: p.y + VRNG.range(0.2, 1.3), z: p.z + VRNG.range(-0.5, 0.5), vx: VRNG.range(-1.6, 1.6), vy: VRNG.range(0.6, 2.4), vz: VRNG.range(-1.6, 1.6), s0: 0.09, life: VRNG.range(0.8, 1.5), c: lin(VRNG.pick(['#6f9a3e', '#8fb04a', '#557a30'])), a: 1, a2: 0.7, tile: TILE.leaf, grav: 3.5, drag: 1.5, vr: 6 }); }
        break;
      }
      case 'cae': { const s = this.slots[e.pig]; if (s) { fx.landing(s.p.pos.x, s.p.pos.y, s.p.pos.z, e.v, b.terrain.surfAt(s.p.pos.x, s.p.pos.z)); this.rig.shakeAt(s.p.pos.x, s.p.pos.y, s.p.pos.z, clamp(e.v * 0.02, 0, 0.35)); } break; }
      case 'salto': { const p = this.posOf(e.pig); fx.step(p.x, p.y, p.z, b.terrain.surfAt(p.x, p.z), 1.4); break; }
      case 'paso': if (e.pig >= 0) { if (b.terrain.waterDepth(e.x, e.z) > 0.05) fx.splash(e.x, b.terrain.water, e.z, 0.22); else fx.step(e.x, e.y, e.z, e.surf, 0.8); } break;
      case 'agoniza': { const s = this.slots[e.pig]!; s.dying = 0; s.a.play('saluda'); break; }
      case 'muere': this.death(e); break;
      case 'tiburon': this.objects.bite(e.x, e.z); break;
      case 'voz': this.slots[e.pig]?.a.say(1.3); if (e.cat === 'baja') this.slots[e.pig]?.a.play('risa'); break;
      case 'estructura': if (e.dead) { const s = b.structures[e.id]!, d = prop(s.prop), h = Math.max(...d.solids.map((q) => q.y + q.h + (q.rise ?? 0) * 0.5)); fx.shatter(s.x, s.y, s.z, d.r * s.scale * 0.8, h * s.scale, d.mat, d.building === true); if (d.building) this.rig.shakeAt(s.x, s.y, s.z, 0.35); } else this.props.shake(e.id, 0.6); break;
      case 'cruje': { const s = b.structures[e.id]; if (s) fx.landing(s.x, s.y, s.z, 6, 2); break; }
      case 'cerca_mina': fx.parts.add({ x: e.x, y: e.y + 0.1, z: e.z, s0: 0.2, s1: 1.1, life: 0.5, c: lin('#ff4a2a', 2), a: 0.6, tile: TILE.ring, mode: 2, glow: 1 }); break;
      case 'caja': { const s = this.slots[e.pig]!; fx.sign(e.kind === 'comida' ? TILE.heart : TILE.star, s.pos.x, s.pos.y + 1, s.pos.z, e.kind === 'comida' ? RED : GOLD, 7, 0.16); for (let i = 0; i < 5; i++) fx.debris.add('tabla', s.pos.x, s.pos.y + 0.4, s.pos.z, VRNG.range(-3, 3), VRNG.range(3, 6), VRNG.range(-3, 3), 0.55, 1.4); break; }
      case 'roba': if (e.from >= 0) { const p = this.posOf(e.pig); fx.sign(TILE.star, p.x, p.y + 1, p.z, GOLD, 4); } break;
      case 'cava': fx.landing(e.x, e.y, e.z, 9, b.terrain.surfAt(e.x, e.z)); for (let i = 0; i < 7; i++) fx.debris.add('terron', e.x, e.y + 0.3, e.z, VRNG.range(-2.4, 2.4), VRNG.range(3, 6), VRNG.range(-2.4, 2.4), VRNG.range(0.5, 1), 1.8); break;
      case 'coloca': fx.landing(e.x, e.y, e.z, 3, b.terrain.surfAt(e.x, e.z)); break;
      case 'avion': this.objects.plane(e.x, e.z, e.yaw, e.kind); break;
      case 'vehiculo': {
        const c = this.cars[e.id]!;
        if (e.what === 'dano') c.v.hit();
        else if (e.what === 'entra' || e.what === 'sale') fx.landing(c.pos.x, c.pos.y, c.pos.z, 5, 2);
        else { for (let i = 0; i < 6; i++) fx.debris.add('chapa', c.pos.x, c.pos.y + 1, c.pos.z, VRNG.range(-5, 5), VRNG.range(4, 9), VRNG.range(-5, 5), 1.2, 3); c.smoke = 14; }
        break;
      }
      case 'clima': this.applyWind(); break;
      case 'puntos': fx.sign(TILE.star, e.x, b.floorAt(e.x, e.z) + 1.2, e.z, GOLD, 10, 0.2); break;
      case 'rescate': { const s = this.slots[e.pig]!; s.a.cheer(); s.a.play('celebra'); fx.sign(TILE.heart, s.pos.x, s.pos.y + 1.2, s.pos.z, RED, 6); break; }
      case 'medalla': { const p = this.posOf(e.pig); fx.sign(TILE.star, p.x, p.y + 1.4, p.z, GOLD, 12, 0.2); break; }
      case 'fin': for (const s of this.slots) if (!s.p.dead) { const won = b.teams[s.p.team]!.side === e.winner; if (won) s.a.cheer(); s.a.play(won ? 'celebra' : 'llora'); } break;
      default:
    }
  }

  private muzzle(s: Slot): THREE.Vector3 { return s.p.vehicle >= 0 ? this.cars[s.p.vehicle]!.v.muzzle(s.muz) : s.a.muzzle(s.muz); }

  private fire(id: number, w: WeaponId): void {
    const s = this.slots[id]!, u = weapon(w).use, { fx } = this;
    switch (u.kind) {
      case 'throw': s.a.play('lanza'); break;
      case 'melee': s.a.play('golpe'); break;
      case 'place': s.a.play('coloca'); break;
      case 'touch': s.a.play('toca'); break;
      case 'dig': s.a.play('cava'); break;
      case 'self': s.a.play(u.effect === 'bocata' ? 'come' : u.effect === 'camuflaje' ? 'coloca' : 'aprieta'); if (u.effect === 'reventon') s.dying = 0.35; break;
      case 'launch': {
        const m = this.muzzle(s), d = aimDir(this.b.aimYaw, this.b.aimPitch), big = s.p.vehicle >= 0;
        fx.muzzle(m.x, m.y, m.z, d.x, d.y, d.z, big ? 2.6 : 1.8);
        if (big) this.cars[s.p.vehicle]!.v.recoil(1); else { s.a.recoil(1); if (weapon(w).hold === 'hombro') fx.backblast(m.x - d.x * 1.4, m.y - d.y * 1.4, m.z - d.z * 1.4, d.x, d.y, d.z); }
        this.rig.shake(big ? 0.55 : 0.4);
        break;
      }
      default:
    }
  }

  private boom(e: Extract<GameEvent, { t: 'explosion' }>): void {
    const { fx, b } = this;
    if (e.kind === 'gas') { fx.gas(e.x, e.y, e.z, e.r, e.status ?? 'veneno'); return; }
    const pig = e.kind === 'embutido' && e.dmg === 15 && e.r < 3;
    if (e.kind === 'choque') fx.shock(e.x, e.y, e.z, e.r);
    else if (e.kind === 'fuego') { fx.explosion(e.x, e.y, e.z, e.r * 0.7, e.surf, e.water); if (!e.water) fx.fire(e.x, e.y, e.z, e.r); } else if (pig) fx.landing(e.x, e.y - 0.5, e.z, 8, e.surf);
    else fx.explosion(e.x, e.y, e.z, e.r, e.surf, e.water);
    if (e.kind === 'embutido' && !pig) for (let i = 0; i < Math.min(9, e.r * 1.6); i++) fx.debris.add(i % 3 ? 'chorizo' : 'jamon', e.x, e.y + 0.4, e.z, VRNG.range(-5, 5), VRNG.range(5, 10), VRNG.range(-5, 5), VRNG.range(0.8, 1.2), 3.6);
    for (const s of this.slots) if (!s.p.dead && dist2(s.pos.x, s.pos.z, e.x, e.z) < e.r + 7) s.a.scare(1);
    for (const st of b.structures) if (!st.dead && Math.abs(st.x - e.x) + Math.abs(st.z - e.z) < e.r * 2.2 + 3) this.props.shake(st.id, 0.45);
  }

  private death(e: Extract<GameEvent, { t: 'muere' }>): void {
    const s = this.slots[e.pig]!, { fx, b } = this;
    s.gone = true; s.dying = -1; s.a.inflate = 0;
    const wet = e.cause === 'agua' || e.cause === 'tiburon' || e.cause === 'vacio' || e.cause === 'lava';
    if (!wet) {
      fx.sausages(e.x, e.y, e.z, s.p.boss ? 2 : e.cause === 'reventon' ? 1.7 : 1);
      const { x, y, z } = e; this.later(0.75, () => { if (b.terrain.inside(x, z, 0) && b.terrain.waterDepth(x, z) < 0.5) this.objects.tomb(x, y, z, hash01(x + z) * TAU); });
    } else if (e.cause === 'lava') { fx.fire(e.x, b.terrain.water, e.z, 1.4); fx.debris.add('casco', e.x, b.terrain.water + 0.4, e.z, 0, 8, 0, 1, 1.3); } else if (e.cause !== 'vacio') {
      fx.splash(e.x, b.terrain.water, e.z, 1.3); fx.debris.add('casco', e.x, b.terrain.water + 0.4, e.z, VRNG.range(-1, 1), 6, VRNG.range(-1, 1), 1, 1.6);
    }
  }

  private readonly queue: { t: number; f: () => void }[] = [];
  later(t: number, f: () => void): void { this.queue.push({ t, f }); }

  // ── Fotograma ──────────────────────────────────────────────────────────────

  frame(dt: number, alpha: number): void {
    const { b, fx, stage } = this, time = stage.time, cam = stage.camera.position, active = b.activePig;
    for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]!; q.t -= dt; if (q.t <= 0) { this.queue.splice(i, 1); q.f(); } }
    for (const r of this.terrain.update()) this.grass.damage(r.x0, r.z0, r.x1, r.z1);
    // Vehículos primero: los marranos van sentados en ellos.
    for (const [i, c] of this.cars.entries()) {
      const v = b.vehicles[i]!;
      const jump = Math.hypot(v.pos.x - c.prev.x, v.pos.z - c.prev.z) > 3;
      c.pos.x = jump ? v.pos.x : lerp(c.prev.x, v.pos.x, alpha); c.pos.y = jump ? v.pos.y : lerp(c.prev.y, v.pos.y, alpha); c.pos.z = jump ? v.pos.z : lerp(c.prev.z, v.pos.z, alpha);
      c.v.update(dt, c.pos);
      if (c.smoke > 0) { c.smoke -= dt; if (Math.random() < dt * 9) fx.puff(c.pos.x, c.pos.y + 1.1, c.pos.z, 1.2, 2.4, lin('#2f2a28'), lin('#7d766e'), 0.6, [0, 2.2, 0], 0.7, -0.5); if (Math.random() < dt * 14) fx.flame(c.pos.x + VRNG.range(-0.6, 0.6), c.pos.y + 0.9, c.pos.z + VRNG.range(-0.6, 0.6), 0.4); }
      if (Math.abs(v.vel) > 1.5 && Math.random() < dt * 16) { const f = yawToDir(v.yaw); if (v.wet) fx.splash(c.pos.x - f.x * 1.9, b.terrain.water, c.pos.z - f.z * 1.9, 0.5); else for (const s of [-1, 1]) fx.step(c.pos.x - f.x * 1.6 + f.z * s, c.pos.y, c.pos.z - f.z * 1.6 - f.x * s, b.terrain.surfAt(c.pos.x, c.pos.z), 1.8); }
    }
    // A quién miran todos: al que lleva el turno o a lo que vuela.
    const shot = b.projectiles.find((q) => !q.dead && q.main);
    const focus = shot ? v1.set(shot.pos.x, shot.pos.y, shot.pos.z) : null;
    const hideActive = this.rig.inside, zoom = Math.tan((this.rig.cam.fov * Math.PI) / 360) / 0.554;
    for (const s of this.slots) {
      if (!s) continue;
      const { p, a, pos } = s;
      const jump = (p.pos.x - s.prev.x) ** 2 + (p.pos.y - s.prev.y) ** 2 + (p.pos.z - s.prev.z) ** 2 > 9;
      pos.x = jump ? p.pos.x : lerp(s.prev.x, p.pos.x, alpha); pos.y = jump ? p.pos.y : lerp(s.prev.y, p.pos.y, alpha); pos.z = jump ? p.pos.z : lerp(s.prev.z, p.pos.z, alpha);
      if (p.dead) { a.group.visible = false; continue; }
      const on = p === active, car = p.vehicle >= 0 ? this.cars[p.vehicle]! : null;
      if (on) a.target = null; else if (focus && focus.distanceToSquared(v0.set(pos.x, pos.y, pos.z)) < 3600) a.target = (a.target ?? new THREE.Vector3()).copy(focus);
      else if (active && dist2(pos.x, pos.z, active.pos.x, active.pos.z) < 22) a.target = (a.target ?? new THREE.Vector3()).set(active.pos.x, active.pos.y + 1, active.pos.z);
      else a.target = null;
      if (this.gaze) a.target = this.gaze(p.id);
      if (s.dying >= 0) { s.dying += dt; a.inflate = clamp((s.dying - 1.15) / 0.5, 0, 1); }
      a.update(s.s, {
        dt, time, active: on && (b.phase === 'control' || b.phase === 'accion' || (b.phase === 'inicio' && b.turn > 0)), charge: on ? b.charge : 0, charging: on && b.charging, camera: cam, zoom,
        ground: (x, z, from) => b.floorAt(x, z, from),
        seat: car ? { x: car.v.seatPos.x, y: car.v.seatPos.y, z: car.v.seatPos.z, yaw: b.vehicles[p.vehicle]!.turret, pitch: b.vehicles[p.vehicle]!.gun } : null,
      });
      if (on && hideActive) a.group.visible = false;
      // Quien se cruza entre la cámara y el que juega se vuelve transparente.
      let fade = 1;
      if (!on && this.rig.shot.k === 'cerdo' && active) {
        const q = this.posOf(active.id), dx = q.x - cam.x, dy = q.y + 1.1 - cam.y, dz = q.z - cam.z, l2 = dx * dx + dy * dy + dz * dz || 1, px = pos.x - cam.x, py = pos.y + 0.8 - cam.y, pz = pos.z - cam.z, u = clamp((px * dx + py * dy + pz * dz) / l2, 0, 1);
        const d = Math.hypot(px - dx * u, (py - dy * u) * 0.7, pz - dz * u);
        if (u < 0.88) fade = Math.min(clamp((d - 0.35) / 0.55, 0.12, 1), clamp((Math.hypot(px, py, pz) - 1.7) / 1.3, 0.12, 1));
      }
      a.uni.uFade.value += (fade - a.uni.uFade.value) * Math.min(1, dt * 10); if (fade === 1 && a.uni.uFade.value > 0.98) a.uni.uFade.value = 1;
      this.status(s, dt);
    }
    this.objects.update(dt, alpha, time);
    this.props.update(dt, time);
    this.water.update(dt);
    for (const st of b.structures) if (st.fire > 0 && !st.dead && b.time - st.fire < 5 && Math.random() < dt * 20) { const r = prop(st.prop).r * 0.6 * st.scale; fx.flame(st.x + VRNG.range(-r, r), st.y + VRNG.range(0.2, 1.8), st.z + VRNG.range(-r, r), VRNG.range(0.35, 0.8)); if (VRNG.chance(0.25)) fx.puff(st.x, st.y + 2, st.z, 1.1, 2, lin('#3a3330'), lin('#8a8178'), 0.5, [0, 1.8, 0], 1, -0.4); }

    this.guideStep(active, dt, time);
    this.rig.update(dt);
    this.props.cull(this.rig.cam, stage.sky);
    this.peek(active, dt);
    fx.update(dt, cam, b.terrain.water);
    this.grass.update(cam);
    this.pushGrass(active);
    // Relámpagos.
    if (b.map.sky === 'tormenta' && b.weather !== 'nieve') { this.bolt -= dt; if (this.bolt < 0) { this.bolt = VRNG.range(5, 15); stage.sky.flash(1); this.onThunder?.(); } }
    const u = stage.post.final.uniforms, tilt = this.rig.shot.k === 'mapa' ? 0.75 : this.rig.shot.k === 'cine' ? 0.55 : 0;
    u.uTilt!.value += (tilt - (u.uTilt!.value as number)) * Math.min(1, dt * 4);
    u.uScope!.value = clamp((this.rig.scoped - 0.6) / 0.4, 0, 1);
    u.uHurt!.value = Math.max(0, (u.uHurt!.value as number) - dt * 1.6);
  }

  /** Lo que no es sólido (copas, toldos, coladas) se transparenta si tapa al que juega. */
  private peek(active: Pig | null, dt: number): void {
    const u = G_UNI.uPeek.value, cam = this.rig.cam, on = !!active && this.rig.shot.k === 'cerdo' && !this.rig.inside;
    u.w += ((on ? 1 : 0) - u.w) * Math.min(1, dt * 9);
    if (!on) return;
    const q = this.posOf(active!.id); cam.updateMatrixWorld();
    v0.set(q.x, q.y + 0.9, q.z).applyMatrix4(cam.matrixWorldInverse); u.x = v0.x; u.y = v0.y; u.z = Math.min(-0.5, v0.z);
  }

  hurtFlash(k: number): void { const u = this.stage.post.final.uniforms.uHurt!; u.value = Math.min(1, (u.value as number) + k); }

  private status(s: Slot, dt: number): void {
    const { p, pos } = s, { fx, b } = this;
    s.sign -= dt;
    const h = pos.y + 1.55;
    if (s.sign <= 0) {
      s.sign = VRNG.range(0.45, 0.8);
      if (p.sleep > 0) fx.sign(TILE.z, pos.x + 0.15, pos.y + 1.25, pos.z, lin('#e6f1ff', 1.3), 1, 0.2);
      else if (p.dying) fx.sign(TILE.star, pos.x, pos.y + 1.2, pos.z, GOLD, 2, 0.12);
      else if (p.panic > 0) fx.sign(TILE.star, pos.x, h, pos.z, RED, 1, 0.13);
      else if (p.poison > 0) { fx.sign(TILE.skull, pos.x, h, pos.z, lin('#b9c23a', 1.2), 1, 0.14); fx.puff(pos.x, pos.y + 0.8, pos.z, 0.4, 0.9, lin('#b9b23a'), lin('#8a9a2a'), 0.35, [0, 0.6, 0]); }
    }
    if (p.burn > 0 && Math.random() < dt * 38) { fx.flame(pos.x + VRNG.range(-0.3, 0.3), pos.y + VRNG.range(0.1, 1.1), pos.z + VRNG.range(-0.3, 0.3), VRNG.range(0.22, 0.42)); if (VRNG.chance(0.3)) fx.puff(pos.x, pos.y + 1.2, pos.z, 0.5, 1, lin('#3a3330'), lin('#8a8178'), 0.5, [0, 1.6, 0], 1, -0.4); }
    if (p.jet > 0 && p.state === 'aire' && p.vel.y > -3 && Math.random() < dt * 60) { const f = yawToDir(p.yaw); for (const q of [-0.1, 0.1]) fx.parts.add({ x: pos.x - f.x * 0.36 + f.z * q, y: pos.y + 0.42, z: pos.z - f.z * 0.36 - f.x * q, vx: p.vel.x * 0.3, vy: -5, vz: p.vel.z * 0.3, s0: 0.18, s1: 0.34, life: 0.26, c: lin('#ffd27a', 5), c2: lin('#ff4a10', 1.2), a: 1, tile: 1, glow: 0.8 }); if (VRNG.chance(0.4)) fx.trail('humo', pos.x - f.x * 0.36, pos.y + 0.2, pos.z - f.z * 0.36); }
    if (p.state === 'volando' && Math.random() < dt * 16) fx.trail('humo', pos.x, pos.y + 0.5, pos.z);
    if (p.captive || p.dead) return;
    if (p.state === 'nadando' && Math.random() < dt * 7) fx.splash(pos.x + VRNG.range(-0.4, 0.4), b.terrain.water, pos.z + VRNG.range(-0.4, 0.4), 0.3);
  }

  private guideStep(active: Pig | null, dt: number, time: number): void {
    const { b, rig } = this, ctl = b.phase === 'control';
    this.aim = null;
    const t = this.terrain;
    if (active && this.human && ctl && this.showGuide && !this.mark) this.aim = this.guide.update(b, active, b.weaponOf(active), this.help, rig.yaw, rig.pitch, this.stage.renderer.domElement.height, time); else this.guide.hide();
    // Anillo: blanco del ataque aéreo, caída del proyectil o marrano activo.
    this.lane.visible = false;
    if (this.mark) {
      const m = this.mark, on = m.ok ? 1 : 0.35;
      t.ring(m.x, m.z, m.r, on, m.ok ? '#ff5a2a' : '#8a8a8a');
      if (m.yaw < 90) { const f = yawToDir(m.yaw); this.lane.visible = m.ok; this.lane.scale.set(m.r * 1.6, 1, m.r * 4.2); this.lane.rotation.y = m.yaw; this.lane.position.set(m.x - f.x * 0.5, Math.max(b.terrain.heightAt(m.x, m.z), b.terrain.water) + 0.35, m.z - f.z * 0.5); (((this.lane.material as THREE.ShaderMaterial).uniforms.uT)!).value = time; }
    } else if (this.aim?.end && this.aim.r > 0 && this.aim.arc && b.charging) t.ring(this.aim.end.x, this.aim.end.z, this.aim.r, 0.9, '#ff5a2a');
    else if (active && !active.dead && active.vehicle < 0 && (ctl || b.phase === 'inicio' || b.phase === 'retirada')) { const p = this.posOf(active.id); t.ring(p.x, p.z, 0.78 + Math.sin(time * 4) * 0.05, 0.75, NATIONS[b.teams[active.team]!.nation].ui); } else t.ring(0, 0, 0, 0);
    // Flecha que señala a quien le toca, hasta que se mueve.
    const show = !!active && !active.dead && (b.phase === 'inicio' || (ctl && !b.moved && !b.charging && b.phaseT < 5)) && !rig.inside;
    this.arrowK += ((show ? 1 : 0) - this.arrowK) * Math.min(1, dt * 10);
    this.arrow.visible = this.arrowK > 0.03;
    if (this.arrow.visible && active) { const p = this.posOf(active.id); this.arrow.position.set(p.x, p.y + (active.vehicle >= 0 ? 3.7 : active.bigHead ? 2.6 : 2.25) + Math.sin(time * 4.5) * 0.1, p.z); this.arrow.rotation.y = time * 2.4; this.arrow.scale.setScalar(this.arrowK * 1.15); }
  }
  private arrowK = 0;

  /** La hierba se aparta de los cuatro marranos más cercanos a la cámara. */
  private pushGrass(active: Pig | null): void {
    const cam = this.stage.camera.position, near = this.slots.filter((s) => s && !s.p.dead && s.p.vehicle < 0).sort((x, y) => (x.p === active ? -1 : y.p === active ? 1 : (x.pos.x - cam.x) ** 2 + (x.pos.z - cam.z) ** 2 - (y.pos.x - cam.x) ** 2 - (y.pos.z - cam.z) ** 2));
    for (let i = 0; i < 4; i++) { const s = near[i]; if (s) this.grass.push[i]!.set(s.pos.x, s.pos.z, 0.75); else this.grass.push[i]!.set(1e4, 1e4, 0); }
  }

  /** De mundo a píxeles. */
  project(x: number, y: number, z: number, out: { x: number; y: number; d: number; on: boolean }): typeof out {
    const c = this.stage.camera; v0.set(x, y, z); out.d = v0.distanceTo(c.position); v0.project(c);
    const { w, h } = this.stage.size; out.x = (v0.x * 0.5 + 0.5) * w; out.y = (0.5 - v0.y * 0.5) * h; out.on = v0.z < 1 && Math.abs(v0.x) < 1.15 && Math.abs(v0.y) < 1.2;
    return out;
  }

  get size(): { w: number; h: number } { return this.stage.size; }
  /** Como `project`, pero lo que no se ve se lleva al borde por el que queda. Márgenes: arriba, derecha, abajo, izquierda; `a` es el giro de la aguja desde abajo. */
  edge(x: number, y: number, z: number, m: readonly [number, number, number, number], out: { x: number; y: number; d: number; on: boolean; a: number }): typeof out {
    const c = this.stage.camera, { w, h } = this.stage.size, e = c.projectionMatrix.elements;
    v0.set(x, y, z); out.d = v0.distanceTo(c.position); v0.applyMatrix4(c.matrixWorldInverse);
    const ahead = v0.z < -0.2, k = 1 / Math.max(0.2, Math.abs(v0.z)), px = (v0.x * e[0]! * k * 0.5 + 0.5) * w, py = (0.5 - v0.y * e[5]! * k * 0.5) * h;
    const cx = (m[3] + w - m[1]) / 2, cy = (m[0] + h - m[2]) / 2, hw = (w - m[1] - m[3]) / 2, hh = (h - m[0] - m[2]) / 2;
    out.on = ahead && Math.abs(px - cx) < hw && Math.abs(py - cy) < hh;
    if (out.on) { out.x = px; out.y = py; out.a = 0; return out; }
    // Detrás de la cámara se señala hacia abajo, por el lado que quede más cerca.
    let dx = ahead ? px - cx : v0.x * e[0]! * w, dy = ahead ? py - cy : Math.max(-v0.y * e[5]! * h, Math.abs(v0.x) * h * 0.35 + 1);
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const t = Math.min(hw / Math.max(1e-4, Math.abs(dx)), hh / Math.max(1e-4, Math.abs(dy)));
    out.x = cx + dx * t; out.y = cy + dy * t; out.a = Math.atan2(-dx, dy);
    return out;
  }

  dispose(): void {
    this.stage.scene.remove(this.root);
    this.terrain.dispose(); this.props?.dispose(); this.grass?.dispose(); this.fx.dispose();
    for (const s of this.slots) s?.a.dispose();
    const u = this.stage.post.final.uniforms; u.uTilt!.value = u.uScope!.value = u.uHurt!.value = 0;
    G_UNI.uPeek.value.w = 0;
    void itemMaterial; void WHITE;
  }
}
