/** Banco de pruebas visual: solo se usa en desarrollo (`/dev.html?...`). */
import * as THREE from 'three';
import { BIOMES, type BiomeId } from '../data/biomes';
import { PROPS, type PropId } from '../data/props';
import { decodeMap, generateMap, randomSettings } from '../maps/generator';
import { Battle } from '../sim/battle';
import { GrassView } from '../render/grass';
import { G_UNI, type QualityId } from '../render/gfx';
import { propMaterial } from '../render/kit';
import type { ClassId } from '../data/classes';
import type { NationId } from '../data/nations';
import { WEAPON_IDS, type WeaponId } from '../data/weapons';
import { itemMesh, objectItem, OBJECT_IDS, weaponItem } from '../render/items';
import { PigActor, type ActName, type ActorState } from '../render/pig/actor';
import { pigGeometry } from '../render/pig/body';
import { pigMaterial, pigUniforms } from '../render/pig/material';
import { makeRig } from '../render/pig/rig';
import { propModel, variants } from '../render/propModels';
import { PropsView } from '../render/propsView';
import { Stage } from '../render/stage';
import { Studio } from '../render/studio';
import { Session } from '../game/session';
import { Rng } from '../core/rng';
import { VehicleView, vehicleParts } from '../render/vehicleView';
import type { Vehicle, VehicleKind, Weather } from '../sim/types';
import { TerrainView } from '../render/terrainView';
import { WaterView } from '../render/waterView';

const q = new URLSearchParams(location.search);
const num = (k: string, d: number): number => Number(q.get(k) ?? d);
const done = (): void => { (window as unknown as { __ready: boolean }).__ready = true; };
const stage = new Stage(document.querySelector('canvas')!, (q.get('q') ?? 'alta') as QualityId);
stage.adaptive = false;

/** Dibuja objetos sueltos en una lámina de casillas. */
function sheet(items: { name: string; make: () => THREE.Object3D }[], cols: number, fixed?: THREE.Box3): void {
  const { renderer } = stage;
  const scene = new THREE.Scene();
  stage.setSky(q.get('cielo') ?? 'manana', false);
  scene.environment = stage.scene.environment; scene.environmentIntensity = 0.6;
  scene.background = new THREE.Color('#b9b3a2');
  const sun = new THREE.DirectionalLight('#fff0d8', 3.2), hemi = new THREE.HemisphereLight('#cfe2ff', '#8a7a5a', 0.9);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun, sun.target, hemi);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#a59f88', roughness: 1 }));
  floor.receiveShadow = true;
  scene.add(floor);
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const { w, h } = stage.size;
  const rows = Math.ceil(items.length / cols), cw = w / cols, ch = h / rows;
  const cam = new THREE.PerspectiveCamera(30, cw / ch, 0.1, 400);
  renderer.setScissorTest(true);
  renderer.autoClear = true;
  items.forEach((it, i) => {
    const o = it.make();
    o.traverse((m) => { if (m instanceof THREE.Mesh) { m.castShadow = m.receiveShadow = true; } });
    scene.add(o);
    const b = fixed ?? new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
    const yaw = num('yaw', 0.6), pitch = num('pitch', 0.32), d = (r / Math.sin((15 * Math.PI) / 180)) * num('fit', 1.02);
    cam.position.set(c.x + Math.sin(yaw) * Math.cos(pitch) * d, c.y + Math.sin(pitch) * d, c.z + Math.cos(yaw) * Math.cos(pitch) * d);
    cam.lookAt(c);
    sun.position.set(c.x + r * 1.4, c.y + r * 2.4, c.z + r * 1.7); sun.target.position.copy(c);
    const s = sun.shadow.camera; s.left = s.bottom = -r * 1.3; s.right = s.top = r * 1.3; s.near = 0.1; s.far = r * 7; s.updateProjectionMatrix();
    sun.shadow.normalBias = 0.02 * r;
    const cx = (i % cols) * cw, cy = h - (Math.floor(i / cols) + 1) * ch;
    renderer.setViewport(cx, cy, cw, ch); renderer.setScissor(cx, cy, cw, ch);
    renderer.render(scene, cam);
    scene.remove(o);
    const el = document.createElement('div');
    el.textContent = it.name;
    el.style.cssText = `position:fixed;left:${cx + 4}px;top:${Math.floor(i / cols) * ch + 2}px;font:11px sans-serif;color:#221`;
    document.body.append(el);
  });
}

if (q.has('batalla')) {
  // Batalla entre dos IA: ?batalla=1&seed=&size=&biome=…&paso=<segundos que se adelantan>
  const rng = new Rng(num('seed', 5));
  const set = { ...randomSettings(rng), seed: num('seed', 5), size: num('size', 0), ...(q.has('biome') ? { biome: num('biome', 0) } : {}), ...(q.has('land') ? { land: num('land', 0) } : {}), ...(q.has('sky') ? { sky: num('sky', 0) } : {}), ...(q.has('build') ? { build: num('build', 1) } : {}), vehicles: num('veh', 0) === 1 };
  const map = generateMap(set, 2);
  if (q.has('clima')) map.weather = q.get('clima') as Weather;
  const squads: ClassId[][] = [['artillero', 'recluta', 'zapador', 'francotirador', 'medico'], ['bombardero', 'asaltante', 'recluta', 'sanitario', 'dinamitero']];
  const na = (q.get('n') ?? 'espana,britania').split(',') as NationId[];
  const ses = new Session(stage, map, na.map((nation, i) => ({ nation, control: 'ia' as const, difficulty: 2 as const, side: i, pigs: squads[i % 2]!.slice(0, num('cerdos', 5)).map((cls) => ({ cls })) })), { seed: num('seed', 5), mode: 'supervivencia', turnTime: 45, crateRate: 0.5 });
  const t0 = performance.now();
  for (const m of ses.view.build()) void m;
  console.log('montaje', (performance.now() - t0) | 0, 'ms');
  (window as unknown as { ses: Session }).ses = ses;
  const logs: string[] = [];
  ses.hooks.on = (e) => { if (['turno', 'disparo', 'muere', 'fin'].includes(e.t)) logs.push(`${ses.b.time.toFixed(1)} ${e.t} ${'pig' in e ? ses.b.pigs[e.pig]!.name : ''} ${'weapon' in e ? e.weapon : ''}`); };
  ses.b.events.length && ses.drain();
  ses.view.rig.flyover({ x: 0, y: 0, z: 0 }, map.terrain.half, 4);
  stage.adaptive = false;
  // Adelanta la partida sin dibujar y luego enseña un momento concreto.
  const until = num('paso', 0), fps = num('fps', 30), shots = (q.get('fotos') ?? '').split(',').filter(Boolean).map(Number);
  const real = stage.render.bind(stage);
  const W = window as unknown as { __shot: number; __next: () => Promise<void>; __logs: string[]; __until: (t: number) => Promise<void> };
  W.__logs = logs;
  W.__until = async (t) => { stage.render = () => { stage.time += 1 / fps; }; while (ses.b.time < t && ses.b.winner === null) ses.frame(1 / fps); stage.render = real; ses.frame(1 / fps); };
  void shots;
  // Avanza hasta que ocurra un suceso (`explosion`, `muere`…) y luego `d` segundos más.
  (W as unknown as { __evt: (t: string, d: number, max?: number) => Promise<string> }).__evt = async (t, d, max = 400) => {
    let hit = '';
    const old = ses.hooks.on; ses.hooks.on = (e) => { old?.(e); if (!hit && e.t === t) hit = JSON.stringify(e); };
    stage.render = () => { stage.time += 1 / fps; };
    while (!hit && ses.b.time < max && ses.b.winner === null) ses.frame(1 / fps);
    const end = ses.b.time + d; while (ses.b.time < end - 1 / fps) ses.frame(1 / fps);
    ses.hooks.on = old; stage.render = real; ses.frame(1 / fps);
    return `${ses.b.time.toFixed(1)} ${hit}`;
  };
  if (q.has('vivo')) { let last = performance.now(); const loop = (now: number): void => { ses.frame((now - last) / 1000); last = now; requestAnimationFrame(loop); }; requestAnimationFrame(loop); setTimeout(done, 500); } else { void W.__until(until).then(() => { done(); console.log('info', JSON.stringify(stage.renderer.info.render)); }); }
} else if (q.has('iconos')) {
  // Iconos y retratos tal como salen en la interfaz: ?iconos=1
  const st = new Studio(stage.renderer), box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;background:#e9b9a4;display:flex;flex-wrap:wrap;gap:6px;padding:8px;align-content:flex-start;overflow:auto;font:11px sans-serif';
  const put = (src: string, t: string, w = 84): void => { const d = document.createElement('div'); d.style.width = `${w}px`; const i = new Image(w, w); i.src = src; d.append(i, t); box.append(d); };
  const t0 = performance.now();
  if (q.get('iconos') !== 'cerdos') for (const id of WEAPON_IDS) put(st.weapon(id), id);
  const t1 = performance.now();
  if (q.get('iconos') !== 'armas') {
    (['espana', 'britania', 'francia', 'alemania', 'usa', 'rusia', 'italia', 'mexico', 'lobos'] as NationId[]).forEach((n, i) => put(st.pig(n, 'recluta', i), n, 130));
    (['artillero', 'zapador', 'espia', 'medico', 'paracaidista', 'heroe'] as ClassId[]).forEach((c, i) => put(st.pig('espana', c, i, { full: true }), c, 130));
  }
  console.log(`iconos ${(t1 - t0) | 0} ms, retratos ${(performance.now() - t1) | 0} ms`);
  document.body.append(box); setTimeout(done, 400);
} else if (q.has('vehiculos')) {
  const kinds: VehicleKind[] = ['tanque', 'anfibio', 'artilleria', 'nido'];
  sheet(kinds.map((kind) => ({ name: `${kind} · ${(['hull', 'turret', 'gun'] as const).reduce((n, k) => n + vehicleParts(kind)[k].index!.count / 3, 0)}`, make: () => {
    const v = { id: 0, kind, pos: { x: 0, y: 0, z: 0 }, yaw: 0, turret: 0.5, gun: 0.2, vel: 0, dead: q.has('roto'), wet: false } as Vehicle;
    const w = new VehicleView(v, () => 0); w.update(0.016, v.pos); w.update(0.016, v.pos);
    const g = new THREE.Group(); g.add(w.group);
    if (!v.dead) { const a = new PigActor('espana', 'recluta', 3); const st = { pos: v.pos, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, state: 'vehiculo', stateT: 1, onGround: true, speed: 0, weapon: 'fusil', poison: 0, sleep: 0, panic: 0, burn: 0, hidden: false, jet: 0, dying: false, dead: false, captive: false, carry: false, hp: 50, maxHp: 50, bigHead: false } as ActorState; for (let t = 0; t < 1; t += 1 / 60) a.update(st, { dt: 1 / 60, time: t, active: true, charge: 0, charging: false, seat: { x: w.seatPos.x, y: w.seatPos.y, z: w.seatPos.z, yaw: v.turret, pitch: v.gun } }); g.add(a.group); }
    g.updateMatrixWorld(true);
    return g;
  } })), num('cols', 4), new THREE.Box3(new THREE.Vector3(-1.6, 0, -2), new THREE.Vector3(1.6, 2.4, 2)));
  requestAnimationFrame(() => requestAnimationFrame(done));
} else if (q.has('poses')) {
  // Lámina de actuaciones: ?poses=corre,apunta…
  const base = (o: Partial<ActorState>): ActorState => ({ pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, state: 'pie', stateT: 1, onGround: true, speed: 0, weapon: 'fusil', poison: 0, sleep: 0, panic: 0, burn: 0, hidden: false, jet: 0, dying: false, dead: false, captive: false, carry: false, hp: 50, maxHp: 50, bigHead: false, ...o });
  type P = { s: Partial<ActorState>; active?: boolean; act?: ActName; at?: number; run?: number; charge?: number; seat?: boolean; T?: number };
  const POSES: Record<string, P> = {
    quieto: { s: {} }, corre1: { s: {}, run: 5.3, T: 1.02 }, corre2: { s: {}, run: 5.3, T: 1.1 }, corre3: { s: {}, run: 5.3, T: 1.17 }, anda: { s: {}, run: 1.6 }, apunta: { s: { pitch: 0.15 }, active: true }, alto: { s: { pitch: 0.9 }, active: true },
    bazuca: { s: { weapon: 'bazuca', pitch: 0.5 }, active: true }, bazucab: { s: { weapon: 'bazuca' } }, pistola: { s: { weapon: 'pistola' }, active: true }, granada: { s: { weapon: 'granada' }, active: true }, carga: { s: { weapon: 'granada', pitch: 0.5 }, active: true, charge: 1 }, lanza: { s: { weapon: 'granada' }, active: true, act: 'lanza', at: 0.12 },
    sable: { s: { weapon: 'sable' }, active: true }, tajo1: { s: { weapon: 'sable' }, active: true, act: 'golpe', at: 0.13 }, tajo2: { s: { weapon: 'sable' }, active: true, act: 'golpe', at: 0.3 }, bayoneta: { s: { weapon: 'bayoneta' }, active: true, act: 'golpe', at: 0.27 }, pesada: { s: { weapon: 'ametralladora_pesada' }, active: true },
    cava: { s: { weapon: 'pala' }, active: true, act: 'cava', at: 0.29 }, coloca: { s: { weapon: 'mina' }, active: true, act: 'coloca', at: 0.32 }, come: { s: { weapon: 'bocata' }, active: true, act: 'come', at: 0.4 }, salta: { s: { state: 'aire', onGround: false, vel: { x: 0, y: 3, z: 0 } } }, cae: { s: { state: 'aire', onGround: false, vel: { x: 0, y: -9, z: 0 } } },
    vuela: { s: { state: 'volando', onGround: false, vel: { x: 0, y: 3, z: -6 } }, T: 0.7 }, nada: { s: { state: 'nadando', onGround: false } }, paracaidas: { s: { state: 'paracaidas', onGround: false } }, duerme: { s: { sleep: 2 } }, panico: { s: { panic: 1 }, run: 6 }, veneno: { s: { poison: 2 } }, muriendo: { s: { dying: true, hp: 0 } },
    saluda: { s: { dying: true, hp: 0 }, act: 'saluda', at: 0.6 }, celebra: { s: { weapon: 'pasar' }, act: 'celebra', at: 0.65 }, risa: { s: { weapon: 'pasar' }, act: 'risa', at: 0.5 }, llora: { s: { weapon: 'pasar' }, act: 'llora', at: 1 }, oculto: { s: { hidden: true } }, preso: { s: { captive: true } }, mochila: { s: { state: 'aire', jet: 2, onGround: false, vel: { x: 0, y: 4, z: 0 } }, active: true }, trufa: { s: { carry: true }, run: 5 }, cabezon: { s: { bigHead: true } },
  };
  const names = q.get('poses') === 'todas' ? Object.keys(POSES) : q.get('poses')!.split(',');
  const [n, cl] = (q.get('quien') ?? 'espana:recluta').split(':') as [NationId, ClassId];
  sheet(names.map((nm) => ({ name: nm, make: () => {
    const p = POSES[nm]!, a = new PigActor(n, cl, 3), st = base(p.s), T = p.T ?? 1.2, h = 1 / 60;
    let acted = false;
    for (let t = 0; t < T; t += h) {
      if (p.run) { st.pos.z -= p.run * h; st.speed = p.run; }
      if (p.act && !acted && t >= T - (p.at ?? 0.3)) { a.play(p.act); acted = true; }
      a.update(st, { dt: h, time: t, active: p.active ?? false, charge: p.charge ?? 0, charging: p.charge !== undefined });
    }
    const g = new THREE.Group(); a.group.position.set(0, 0, 0); g.add(a.group); g.updateMatrixWorld(true);
    return g;
  } })), num('cols', 8), new THREE.Box3(new THREE.Vector3(-0.6, -0.1, -0.8), new THREE.Vector3(0.6, 1.7, 0.5)));
  requestAnimationFrame(() => requestAnimationFrame(done));
} else if (q.has('pigs')) {
  // ?pigs=espana:recluta,britania:artillero
  const t0 = performance.now();
  const items = q.get('pigs')!.split(',').map((s) => {
    const [n, c] = s.split(':') as [NationId, ClassId];
    const geo = pigGeometry(n, c);
    return {
      name: `${s} · ${(geo.index!.count / 3) | 0}`,
      make: () => {
        const rig = makeRig(), m = new THREE.SkinnedMesh(geo, pigMaterial(pigUniforms()));
        m.add(rig.bones[0]!); m.bind(rig.skeleton, new THREE.Matrix4());
        rig.bones[30]!.scale.setScalar(q.has('venda') ? 1 : 0.0001);
        rig.bones[12]!.rotation.x = rig.bones[13]!.rotation.x = num('lid', 0.95);
        const g = new THREE.Group(); g.add(m); g.updateMatrixWorld(true);
        return g;
      },
    };
  });
  console.log(`marranos ${(performance.now() - t0) | 0} ms`);
  sheet(items, num('cols', 4), new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.45), new THREE.Vector3(0.5, 1.6, 0.45)));
  requestAnimationFrame(() => requestAnimationFrame(done));
} else if (q.has('armas') || q.has('cosas')) {
  const W = q.has('armas');
  const ids = W ? (WEAPON_IDS.filter((w) => weaponItem(w)) as string[]) : OBJECT_IDS;
  const from = num('desde', 0);
  sheet(ids.slice(from, from + num('n', 36)).map((id) => { const it = W ? weaponItem(id as WeaponId)! : objectItem(id); return { name: `${id} · ${(it.geo.index!.count / 3) | 0}`, make: () => { const g = new THREE.Group(); g.add(itemMesh(it)); return g; } }; }), num('cols', 6));
  requestAnimationFrame(() => requestAnimationFrame(done));
} else if (q.has('props')) {
  const list = (q.get('props') === 'todos' ? Object.keys(PROPS) : q.get('props')!.split(',')) as PropId[];
  const from = num('desde', 0), items = list.slice(from, from + num('n', 99)).flatMap((id) => Array.from({ length: q.has('var') ? variants(id) : 1 }, (_, v) => ({
    name: `${id}${v ? ` ${v}` : ''} · ${(propModel(id, v).geo.index!.count / 3) | 0}`,
    make: () => {
      const g = new THREE.Group(), m = propModel(id, v);
      g.add(new THREE.Mesh(m.geo, propMaterial()));
      if (m.spin) { const s = new THREE.Mesh(m.spin.geo, propMaterial()); s.position.set(m.spin.x, m.spin.y, m.spin.z); g.add(s); }
      return g;
    },
  })));
  sheet(items, num('cols', 6));
  requestAnimationFrame(() => requestAnimationFrame(done));
} else {
  const s = decodeMap(q.get('code') ?? '') ?? {
    seed: num('seed', 7), size: num('size', 1), biome: num('biome', 0), land: num('land', 3), relief: num('relief', 2), mines: 0, build: num('build', 1), sky: num('sky', 0), vehicles: false, mirror: false,
  };
  const map = generateMap(s);
  const biome = BIOMES[map.biome as BiomeId];
  const battle = new Battle(map, [], { seed: 1, mode: 'supervivencia', turnTime: 45, crateRate: 0 });
  stage.setSky(q.get('cielo') ?? map.sky, map.terrain.edge === 'vacio');
  G_UNI.uWind.value.set(1.6, 0.8);
  const t0 = performance.now();
  const tv = new TerrainView(map.terrain, biome, biome.water.shallow, map.waterKind === 'lava');
  const t1 = performance.now();
  const pv = new PropsView(battle.structures, tv);
  const t2 = performance.now();
  const gv = new GrassView(map.terrain, map.biome, biome, battle.structures, stage.q.grass, 46);
  const t3 = performance.now();
  console.log(`terreno ${(t1 - t0) | 0} ms, objetos ${(t2 - t1) | 0} ms, hierba ${(t3 - t2) | 0} ms`);
  stage.scene.add(tv.group, pv.group, gv.group);
  const wv = new WaterView(map.terrain, biome, map.waterKind, tv.tHeight, stage.sky);
  stage.scene.add(wv.group);
  const x = num('x', 0), z = num('z', 0), yaw = num('yaw', 0.6), pitch = num('pitch', 0.5), dist = num('dist', 60);
  const y = map.terrain.heightAt(x, z) + num('up', 1);
  stage.camera.position.set(x + Math.sin(yaw) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, z + Math.cos(yaw) * Math.cos(pitch) * dist);
  const cy = map.terrain.heightAt(stage.camera.position.x, stage.camera.position.z) + 0.6;
  if (stage.camera.position.y < cy) stage.camera.position.y = cy;
  stage.camera.lookAt(x, y, z);
  if (q.has('tilt')) stage.post.final.uniforms.uTilt!.value = num('tilt', 1);
  let n = 0;
  const loop = (): void => {
    wv.update(1 / 60); pv.update(1 / 60, stage.time); gv.update(stage.camera.position);
    stage.render(1 / 60);
    if (++n === 3) { done(); console.log('info', JSON.stringify(stage.renderer.info.render)); }
    if (n < 5) requestAnimationFrame(loop);
  };
  stage.time = num('t', 10);
  requestAnimationFrame(loop);
}
