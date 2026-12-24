/** Banco de pruebas visual: solo se usa en desarrollo (`/dev.html?...`). */
import * as THREE from 'three';
import { BIOMES, type BiomeId } from '../data/biomes';
import { PROPS, type PropId } from '../data/props';
import { decodeMap, generateMap } from '../maps/generator';
import { Battle } from '../sim/battle';
import { GrassView } from '../render/grass';
import { G_UNI, type QualityId } from '../render/gfx';
import { propMaterial } from '../render/kit';
import type { ClassId } from '../data/classes';
import type { NationId } from '../data/nations';
import { WEAPON_IDS, type WeaponId } from '../data/weapons';
import { itemMesh, objectItem, OBJECT_IDS, weaponItem } from '../render/items';
import { pigGeometry } from '../render/pig/body';
import { pigMaterial, pigUniforms } from '../render/pig/material';
import { makeRig } from '../render/pig/rig';
import { propModel, variants } from '../render/propModels';
import { PropsView } from '../render/propsView';
import { Stage } from '../render/stage';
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

if (q.has('pigs')) {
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
