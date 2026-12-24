import './ui/style.css';
import { App } from './game/app';
import { generateMap, randomSettings } from './maps/generator';
import { Rng } from './core/rng';

const app = new App(document.querySelector('#lienzo')!, document.querySelector('#ui')!);
(window as unknown as { app: App }).app = app;
const q = new URLSearchParams(location.search);
const rng = new Rng(Number(q.get('seed') ?? 5));
app.battle({ title: 'La dehesa de la Encarna', sub: 'Escaramuza de prueba', quitText: 'Retirada', make: () => {
  const set = { ...randomSettings(rng), seed: Number(q.get('seed') ?? 5), size: 0, biome: Number(q.get('biome') ?? 0), land: 0, sky: 0, vehicles: q.has('veh') };
  return { map: generateMap(set, 2), teams: [{ nation: 'espana', control: 'humano', side: 0, pigs: [{ cls: 'heroe' }, { cls: 'artillero' }, { cls: 'francotirador' }] }, { nation: 'britania', control: 'ia', difficulty: 1, side: 1, pigs: [{ cls: 'recluta' }, { cls: 'bombardero' }, { cls: 'medico' }] }], opt: { seed: 5, mode: 'supervivencia', turnTime: 45, crateRate: 0.5, grace: 1e9 } };
} }, () => location.reload(), () => location.reload());
