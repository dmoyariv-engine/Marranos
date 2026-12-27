import { TAU } from '../core/math';
import { MapBuilder } from '../maps/builder';
import { Surf } from '../sim/terrain';
import { army, drop, facing, foe, look, say, type MissionDef } from './kit';

// ── 26 · La fábrica de la guerra ─────────────────────────────────────────────

const poligono = () => {
  const m = new MapBuilder({ id: 'c26', name: 'Polígono El Colmillo', size: 112, biome: 'volcan', sky: 'nublado', weather: 'ceniza', waterKind: 'lava', wind: 2 });
  m.base(3.6).hills(2, 26).ridges(6, 26, 42).river([[-62, -6], [-38, 4], [-14, 0], [8, 6], [30, 0], [62, 8]], 4.6, 1.8)
    .flatBox(2, -27, 24, 13, 0, 4.8, 7).flat(-32, -26, 7, 4.6, 5).flat(0, 42, 7, 3.4).flat(-14, 9, 4, 2.6).flat(-14, -9, 4, 2.8).flat(30, 9, 4, 2.6).flat(30, -9, 4, 2.8)
    .road([[0, 56], [0, 42], [-12, 24], [-14, 10]], 2).road([[-14, -9], [-8, -18], [-2, -21]], 2).road([[0, 40], [18, 26], [30, 10]], 1.7).road([[30, -9], [24, -16], [14, -20]], 1.7);
  m.finish().paint(Surf.Camino, (x, z) => Math.abs(x - 2) < 23 && Math.abs(z + 27) < 12 && m.noise.fbm(x * 0.12, z * 0.12, 2) > -0.32);
  return m.bridge(-14, 9.6, -14, -9, 'puente_piedra').bridge(30, 9.4, 30, -8.6, 'puente')
    .put('fabrica', 2, -30, 0, { tag: 'fabrica' }).put('polvorin', -5.4, -28, 0.1).put('polvorin', 9.4, -29, 0.2).put('almacen', -14, -34, 0).put('almacen', 18, -34, 0).put('tanque_caldo', 23, -26, 0)
    .row('tuberia', 19.6, -26, 11, -27.4).put('contenedor', -10, -20.4, 0.1).put('contenedor', -15.4, -24, 1.5).put('contenedor', 14, -19.6, 1.6).put('contenedor', 9, -36.4, 0).put('vagoneta', 3, -22.4, 0).put('vagoneta', 5.6, -22.4, 0).put('vagoneta', 8.2, -22.4, 0).put('cajas', -3.4, -23.4).put('cajas', -2, -24.2, 0.4)
    .put('barril', 12.6, -25).put('barril', 18.6, -23.4).put('barril_veneno', 20, -29).put('generador', -9, -33).put('torre_vigia', -19, -16.4, 0.1).put('torre_vigia', 20.4, -16, 0.2)
    .put('sacos', -6, -16.8, 0.1).put('sacos', 2, -17, 0).put('sacos', 10, -16.6, -0.1).put('erizo', -10.4, -13).put('erizo', 25.4, -13.6).put('erizo', 34, -13)
    // Las jaulas de los obreros
    .put('jaula', -33, -29, 0.1).put('jaula', -36, -24, 1.4).put('jaula', -29, -24, -0.6).pen('alambrada', -32, -26, 7, 6.4, { e: [2], s: [2] }).put('tienda', -26, -33.4, 0.4)
    .put('basalto', -24, -2).put('basalto', 6, -8).put('basalto', 42, -4).put('basalto', -6, 14).put('basalto', 17, 13).put('ruina', -24, 18, 0.6).put('ruina', 8, 22, 0.2).put('roca_l', -34, 14).put('roca_l', 38, 20).put('carro', -9, 29, 0.6)
    .vehicle('nido', -3, -18.6, Math.PI, 'nido')
    .crate('arma', -26, 21, { weapon: 'mochila', amount: 3 }).crate('arma', 10, 25, { weapon: 'lanzacohetes', amount: 3 }).crate('arma', 37, 16, { weapon: 'tnt', amount: 2 }).crate('comida', -3, 18, { amount: 75 }).crate('comida', 22, 20, { amount: 75 }).crate('arma', -40, -8, { weapon: 'bombardeo', amount: 1 }).crate('medalla', 44, -34)
    .minefield(-14, -13.4, 3, 1.6, 3).minefield(27, -14, 4, 3, 4).squad(0, 0, 42, 5, 3.8, [0, 0]).nature(26, 0, 24).build();
};

// ── 27 · La Gran Trufa ───────────────────────────────────────────────────────

const cima = () => {
  const m = new MapBuilder({ id: 'c27', name: 'Cráter de la Gran Trufa', size: 112, biome: 'volcan', sky: 'infierno', edge: 'mar', waterKind: 'lava', weather: 'ceniza', wind: 2.2 });
  m.base(3).hills(1.8, 24).island(47, 9, 0.16);
  // La trufa está en un cono bajo rodeado por un foso de lava con tres pasos
  m.plateau(0, -8, 9.5, 4.8, 4.5, 0.08).each((h, x, z) => {
    const d = Math.hypot(x, z + 8), a = Math.atan2(x, z + 8), pass = Math.max(...[0, 2.1, -2.1].map((q) => Math.exp(-((Math.atan2(Math.sin(a - q), Math.cos(a - q)) / 0.24) ** 4))));
    return d < 12.5 || d > 21 ? h : h + (-1.1 - h) * Math.sin(((d - 12.5) / 8.5) * Math.PI) ** 0.7 * (1 - pass);
  });
  m.plateau(-31, -12, 6, 7.4, 7).plateau(31, -14, 6, 7.4, 7).hill(0, -40, 16, 5).flat(0, 36, 6, 3.4);
  m.road([[0, 40], [0, 26], [0, 12]], 2);
  m.put('gran_trufa', 0, -9, 0).put('generador', -31, -13, 1.2, { tag: 'generador' }).put('generador', 31, -15, -1.2, { tag: 'generador' })
    .row('tuberia', -27.6, -12, -17, -9.6).row('tuberia', 27.6, -14, 17, -10).put('antena', -34, -15).put('antena', 34, -18).put('sacos', -28.4, -7.8, 0.6).put('sacos', -33.6, -7.4, -0.3).put('sacos', 28.6, -9.6, -0.6).put('sacos', 33.6, -9.2, 0.3).put('barril', -33.6, -11).put('barril', 33.4, -13).put('barril', -28.4, -16).put('barril', 28.6, -18)
    .put('contenedor', -8, -29, 0.3).put('contenedor', 9, -30, -0.4).put('almacen', 0, -35, 0).put('tienda', -13, -27, 0.4).put('cajas', 5, -27.6).put('bandera', -3, -30).put('bandera', 3, -30)
    .put('basalto', -14, 14).put('basalto', 15, 16).put('basalto', -24, 8).put('basalto', 25, 6).put('basalto', -20, 27).put('basalto', 21, 28).put('basalto', -38, 6).put('basalto', 39, 4).put('ruina', -8, 24, 0.4).put('ruina', 9, 25, -0.4).put('erizo', -4, 19).put('erizo', 4, 19.6).put('roca_l', -29, 18).put('roca_l', 30, 19);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5; m.put('columna_rota', Math.sin(a) * 9.4, -8 + Math.cos(a) * 9.4, 0); }
  return m.vehicle('nido', -26.8, -11, -2.2, 'nido').vehicle('nido', 26.8, -13, 2.2, 'nido')
    .crate('arma', -22, 20, { weapon: 'mochila', amount: 3 }).crate('arma', 23, 20, { weapon: 'lanzacohetes', amount: 3 }).crate('comida', 0, 22, { amount: 75 }).crate('comida', -36, 2, { amount: 75 }).crate('arma', 37, -2, { weapon: 'fabada', amount: 1 }).crate('arma', 12, -34, { weapon: 'jamonazo', amount: 1 }).crate('medalla', 0, -42)
    .squad(0, 0, 36, 5, 3.6, [0, -8]).nature(20, 0, 22, (x, z) => Math.hypot(x, z + 8) > 22).build();
};
/** La lava solo sube: nunca por encima de donde se puede estar a salvo. */
const surge = (n: number) => [say('cochinillo', n === 1 ? 'El volcán se ha despertado. Buscad sitio en alto.' : 'Sigue subiendo. Al que tenga los pies calientes, que los mueva.'), { do: 'agua', level: n * 0.85 } as const];

export const REGION6: MissionDef[] = [
  {
    id: 'fabrica', region: 6, title: 'La fábrica de la guerra', place: 'el polígono El Colmillo', deploy: 5, at: [956, 192],
    hook: 'Todas las balas de esta guerra salen de aquí.',
    brief: ['Hemos seguido las facturas. Nuestros tanques, los del enemigo y los del otro enemigo salen de la misma fábrica, en la misma isla y con la misma garantía de dos años.', 'La lleva Lobo Feroz, S. A., y tiene trabajando a marranos de tres ejércitos. Soltadlos y cerrad la fábrica. Con explosivos, que el papeleo es más lento.'],
    map: poligono, crates: 0.25,
    friends: () => [
      { cls: 'ingeniero', name: 'Capataz Panceta', x: -33, z: -29, yaw: Math.PI / 2, captive: true, tag: 'obrero', hp: 80 }, { cls: 'dinamitero', name: 'Oficial Virutas', x: -36, z: -24, yaw: Math.PI / 2, captive: true, tag: 'obrero', hp: 80 }, { cls: 'cirujano', name: 'Doña Manteca', x: -29, z: -24, yaw: Math.PI / 2, captive: true, tag: 'obrero', hp: 80 },
    ],
    foes: (c) => [army('lobos', 1, c, facing(0, 20, [
      foe('dinamitero', -3, -18.6, { inVehicle: 'nido', ai: 'guardia' }), foe('francotirador', -19, -16.4, { ai: 'quieto' }), foe('espia', 20.4, -16, { ai: 'quieto' }), foe('pirotecnico', 7, -18.4, { ai: 'guardia' }), foe('comando', -7, -23, { ai: 'normal' }), foe('asaltante', -27.6, -20.6, { ai: 'guardia' }), foe('cirujano', 13, -23, { ai: 'guardia' }),
    ]))],
    goals: [{ id: 'obreros', kind: 'rescatar', tag: 'obrero', n: 3, text: 'Libera a los 3 obreros.' }, { id: 'fabrica', kind: 'destruir', tag: 'fabrica', text: 'Destruye la fábrica.' }],
    triggers: () => [
      { when: { on: 'objetivo', id: 'obreros' }, run: [say('lobo', 'Abandono del puesto de trabajo. Eso va directo a su expediente.'), { do: 'refuerzos', team: 1, pigs: drop([['asaltante', -24, -12]]) }, look(-20, -8)] },
    ],
    challenge: { text: 'Que los tres obreros acaben la misión vivos.', ok: (l) => l.b.pigs.filter((p) => p.tag === 'obrero' && !p.dead).length >= 3 },
    talk: [['lobo', 'Bienvenidos a la sede central. ¿Tenían cita?'], ['cochinillo', 'Los obreros están en las jaulas del oeste. La fábrica es la que echa humo, y esos polvorines de al lado me gustan mucho.']],
    news: ['Cierra por explosión la mayor fábrica de armas', 'Los tres obreros piden el finiquito y un bocadillo, por ese orden.'],
  },
  {
    id: 'trufa', region: 6, title: 'La Gran Trufa', place: 'el cráter de la Gran Trufa', deploy: 5, at: [1020, 206],
    hook: 'Todos los ejércitos quieren la trufa. Un lobo ya la tiene.',
    brief: ['Aquí está. La Gran Trufa. Por esto llevamos seis años de guerra, y el presidente de Lobo Feroz piensa cortarla en láminas y vendérnosla.', 'Volad los dos generadores que mueven el rallador y saldrá a protestar. Es grande, es rico y no ha perdido nunca una reunión. Que esta sea la primera.'],
    map: cima, crates: 0.3, music: 'jefe',
    foes: (c) => [army('lobos', 1, c, facing(0, 20, [
      foe('comando', -26.8, -11, { inVehicle: 'nido', ai: 'guardia' }), foe('dinamitero', 26.8, -13, { inVehicle: 'nido', ai: 'guardia' }), foe('francotirador', -32.4, -9.4, { ai: 'guardia' }), foe('pirotecnico', 32, -10.8, { ai: 'guardia' }), foe('espia', 4, 0.6, { ai: 'normal' }), foe('cirujano', 1, -31.4, { ai: 'normal' }),
    ]))],
    goals: [{ id: 'generadores', kind: 'destruir', tag: 'generador', n: 2, text: 'Destruye los 2 generadores.' }, { id: 'jefe', kind: 'eliminar', tag: 'jefe', text: 'Despide al presidente de Lobo Feroz, S. A.', later: true }],
    triggers: () => [
      { when: { on: 'ronda', n: 4 }, run: surge(1) },
      {
        when: { on: 'destruido', tag: 'generador' },
        run: [
          say('lobo', '¿Quién ha apagado la luz? Ese generador lo paga usted, general. Con intereses.'), { do: 'refuerzos', team: 1, pigs: [{ cls: 'jefe', name: 'Don Lobo', x: 0, z: 9, yaw: Math.PI, chute: true, boss: true, tag: 'jefe', trait: null, hp: 270, ai: 'asalto' }, ...drop([['comando', -8, 12]])] },
          { do: 'objetivo', id: 'jefe' }, look(0, 9, 3.4),
        ],
      },
      { when: { on: 'ronda', n: 8 }, run: surge(2) },
      { when: { on: 'vida', tag: 'jefe', below: 0.5 }, run: [say('lobo', 'Llame a mis abogados. Y a los otros, a los que disparan.'), { do: 'refuerzos', team: 1, pigs: drop([['asaltante', 10, 13], ['pirotecnico', -12, 12]]) }] },
      { when: { on: 'ronda', n: 12 }, run: surge(3) },
    ],
    challenge: { text: 'Dale el golpe de gracia al presidente con un jamonazo.', ok: (l) => l.falls.some((f) => l.b.pigs[f.pig]!.tag === 'jefe' && f.weapon === 'jamonazo') },
    talk: [['lobo', 'Seis años de guerra. Los mejores resultados de la historia de la empresa.'], ['cochinillo', 'Los generadores están en las dos mesetas. Y no miréis la trufa, que os distraéis.']],
    news: ['Se acabó la guerra', 'El laboratorio confirma que la Gran Trufa es una patata. Las ocho naciones firman la paz delante de una tortilla.'],
  },
];
