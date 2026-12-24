import { smoothstep } from '../core/math';
import { MapBuilder } from '../maps/builder';
import { Surf } from '../sim/terrain';
import { army, drop, facing, foe, health, look, say, slain, type MissionDef } from './kit';

// ── 6 · Desembarco en Playa Panceta ──────────────────────────────────────────

const playa = () => {
  const m = new MapBuilder({ id: 'c06', name: 'Playa Panceta', size: 96, biome: 'costa', sky: 'manana', edge: 'mar', wind: 2.2 });
  m.base(7).hills(1.6, 26).each((h, x, z) => {
    // Dos barrancos suben de la arena al acantilado.
    const g = Math.max(Math.exp(-(((x + 25) / 4.5) ** 2)), Math.exp(-(((x - 21) / 4.5) ** 2))), wob = m.noise.at(x * 0.11, 3) * 2.4;
    const beach = z < 26 ? 1.9 * (1 - (z - 3) / 23) : -(z - 26) * 0.17, k = smoothstep(-5 - 13 * g + wob, 1 + 3 * g + wob, z);
    const v = h + (Math.max(beach, -3.6) - h) * k, side = smoothstep(37, 47, Math.max(Math.abs(x) + m.noise.at(z * 0.1, 9) * 3, -z));
    return v + (-4.2 - v) * side;
  });
  m.flat(0, -13, 6, 7.2, 3).flat(12, -8.5, 3.4, 7, 2).flat(-14, -26, 7, 7.4).flat(20, -28, 6, 7.4);
  m.finish().paint(Surf.Arena, (x, z, h) => z > -1 && h < 2.6 && Math.abs(x) < 48);
  return m.road([[-25, 4], [-25, -12], [-14, -22], [4, -24], [21, -14], [21, 4]], 1.7)
    .put('bunker', 0, -12.5, 0).vehicle('nido', 12, -8.4, Math.PI, 'nido')
    .put('barca', -14, 25.5, 0.5).put('barca', -4, 26.5, 1.2).put('barca', 7, 25.6, 1.9).put('barca', 18, 26.4, 0.9)
    .put('erizo', -18, 17).put('erizo', -11, 15.5).put('erizo', -4, 17.6).put('erizo', 3, 15).put('erizo', 10, 17).put('erizo', 16, 15.2).put('erizo', 24, 17)
    .row('alambrada', -20, 8.4, -10, 8).row('alambrada', -5, 8.6, 6, 8.2).row('alambrada', 10, 8, 16, 8.6)
    .put('sacos', -4, -7.4, 0).put('sacos', 4, -7.4, 0).put('sacos', -23, -7, 0.3).put('sacos', 19.6, -7, -0.3).put('barril', 3.6, -13).put('barril', 15.2, -9).put('cajas', -3.8, -13.4)
    .put('casa_blanca', -15, -29, 0.2).put('casa_blanca', 22, -30, -0.3).put('tienda_medica', -9, -20, 0.4).put('ermita', 6, -34, 0).put('bandera', 5.4, -10)
    .put('roca_l', -34, 12).put('roca_l', 32, 13).put('roca_m', 14, 21).put('roca_m', -9, 21.5)
    .crate('arma', 8, 23.4, { weapon: 'bazuca', amount: 2 }).crate('comida', -19, 21, { amount: 50 }).crate('arma', 27, -19, { weapon: 'mortero', amount: 3 }).crate('medalla', 34, -2)
    .spawn(0, [[-4, 23], [1.5, 23.6], [11, 23.4], [-11, 23], [-16.4, 22]], [0, -12])
    .minefield(0, 5, 18, 2.4, 11).forest('palmera', -32, 5, 8, 5, 4).forest('palmera', 33, 4, 8, 4, 4).nature(22, 18, 10, (_x, z) => z < -4).build();
};

// ── 7 · El faro del fin del mundo ────────────────────────────────────────────

const faro = () => new MapBuilder({ id: 'c07', name: 'Punta Careta', size: 88, biome: 'costa', sky: 'tarde', edge: 'mar', wind: 3 })
  .base(3).hills(1.4, 22).hill(0, 0, 24, 4.6).island(31, 8, 0.2)
  .flat(0, 0, 6, 7.4, 4).flat(-13, 10, 4).flat(14, 9, 4)
  .road([[0, 5], [-6, 12], [-14, 15], [-22, 14]], 1.6).road([[4, 3], [12, 8], [20, 10]], 1.6)
  .put('faro', 0, 0, 0, { tag: 'faro' }).put('casa_blanca', -7.4, -4.4, 0.3).put('casa_madera', 7.8, -3.6, -0.4).put('pozo', 4.6, 5.4)
  .put('sacos', -4.4, 5.8, 0.6).put('sacos', 1.2, 7.4, 0).put('sacos', 9, 3, -1.2).put('sacos', -9.6, 1.6, 1.3).put('sacos', 0, -8, 0).row('muro', -16, 3, -14, -5).row('muro', 13, -6, 9, -12)
  .put('casa_blanca', -14, 10, 0.8).put('barca', -27, 14.5, 0.6).put('barca', 21, 14, 2).put('barril', 11.4, 1).put('barril', -11.4, 5.4)
  .crate('arma', -4.4, 2.8, { weapon: 'mina', amount: 5 }).crate('arma', 2, -4.6, { weapon: 'sacos', amount: 6 }).crate('arma', 9.4, 8, { weapon: 'mortero', amount: 3 }).crate('comida', -10, -7, { amount: 50 }).crate('comida', 13.6, 5, { amount: 50 })
  .spawn(0, [[-3, 4.4], [3.4, 4], [5, -2], [-4.8, -1.4], [0, -5]], [0, 40])
  .forest('pino', -10, -17, 8, 9, 3).nature(12, 16, 14).build();

// ── 8 · Tres islas y un percebe ──────────────────────────────────────────────

const islas = () => {
  const m = new MapBuilder({ id: 'c08', name: 'Los Percebes', size: 112, biome: 'costa', sky: 'mediodia', edge: 'mar', wind: 2.4 });
  m.base(2.7).hills(1.8, 22).hill(4, -36, 12, 4).hill(38, 10, 10, 3).islands([[-32, 32, 15], [-36, -10, 11], [5, -35, 15], [37, 8, 13], [1, 2, 6.5], [20, 38, 6]], 7);
  m.flat(-32, 32, 6, 2.6).flat(-36, -10, 4, 2.6).flat(5, -30, 5, 3.4).flat(37, 6, 5, 3.2);
  return m.bridge(-34, 18.4, -36, 0.4, 'muelle').bridge(-26, -14.4, -8.8, -30, 'muelle').bridge(7.4, 3.6, 25.4, 6.6, 'muelle').bridge(-19.6, 25.6, -11, 20, 'muelle')
    .put('casa_blanca', -38, 36, 0.4).put('barca', -22, 40, 0.4).put('tienda_medica', -28, 36, 1).put('sacos', -34, 25, 0).put('sacos', -29, 25.6, 0.2)
    .put('ruina', -40, -13, 0.4).put('sacos', -33.4, -7, 0.2).put('sacos', -38, -5.6, -0.2)
    .put('bodega', 7, -41, 0.1).put('casa_blanca', -3, -38, 1.4).put('sacos', 2.4, -26, 0).put('sacos', 8, -26.4, 0).put('barril', 12, -34).put('barril', 12.8, -33)
    .put('faro', 41, 13, 0).put('sacos', 31.4, 4.6, 1.5).put('sacos', 34, 11, 0.8).put('cajas', 40, 3).put('columna_rota', 0, 0).put('columna', 3, 4).put('columna_rota', -2, 4)
    .vehicle('anfibio', -22, 32, -1.2, 'nuestro').vehicle('anfibio', 16, -30, 2.6, 'suyo', { hp: 100 })
    .crate('objetivo', -39, -9, { tag: 'percebes1' }).crate('objetivo', 5, -36, { tag: 'percebes2' }).crate('objetivo', 40, 6.6, { tag: 'percebes3' })
    .crate('arma', 0.6, 2.6, { weapon: 'lanzacohetes', amount: 2 }).crate('comida', -31, -12, { amount: 50 }).crate('medalla', 20, 38).crate('comida', 34, 3, { amount: 50 })
    .squad(0, -32, 31, 5, 3.6, [0, 0]).nature(26, 20, 12).build();
};

// ── 9 · Regata de tanques ────────────────────────────────────────────────────

const bahia = () => {
  const m = new MapBuilder({ id: 'c09', name: 'Bahía del Tocino', size: 112, biome: 'costa', sky: 'manana', edge: 'mar', wind: 2.6 });
  m.base(2.4).hills(1.4, 22).islands([[-14, 42, 13], [8, 43, 13], [-8, -43, 13], [15, -42, 13], [0, 0, 8.5], [-40, 4, 9], [40, -4, 9], [-22, -14, 4.5], [22, 14, 4.5]], 6);
  m.flat(-2, 40, 9, 2.4).flat(2, -40, 9, 2.4).flat(0, 0, 4, 2.4);
  return m.put('faro', 0, 0, 0).put('casa_blanca', -16, 45, 0.2).put('casa_blanca', 12, 46, -0.3).put('casa_blanca', -12, -46, 0).put('casa_blanca', 18, -45, 0.2)
    .put('sacos', -8, 34, 0).put('sacos', 5, 34.4, 0).put('sacos', -4, -34.4, 0).put('sacos', 9, -34, 0).put('cartel', -1, 32.6, 0).put('bandera', -20, 36).put('bandera', 20, 36).put('bandera', -20, -36).put('bandera', 22, -36)
    .bridge(-9, 33, -9, 27, 'muelle').bridge(11, 33, 11, 27, 'muelle').bridge(-9, -33, -9, -27, 'muelle').bridge(13, -33, 13, -27, 'muelle')
    .vehicle('anfibio', -14, 33.4, 0, 'nuestro').vehicle('anfibio', 7, 33.4, 0, 'nuestro').vehicle('anfibio', -4, -33.6, Math.PI, 'suyo').vehicle('anfibio', 18, -33.4, Math.PI, 'suyo')
    .crate('arma', -40, 4, { weapon: 'paloma', amount: 1 }).crate('arma', 40, -4, { weapon: 'lanzacohetes', amount: 2 }).crate('comida', 3.4, 2, { amount: 75 }).crate('arma', -22, -14, { weapon: 'bombardeo', amount: 1 }).crate('medalla', 22, 14)
    .spawn(0, [[-12, 39], [9, 39], [-5, 41], [2, 41], [-2, 46]], [0, 0]).nature(24, 20, 10).build();
};

// ── 10 · El zepelín de la mortadela ──────────────────────────────────────────

const mesa = () => new MapBuilder({ id: 'c10', name: 'Punta Tocino', size: 96, biome: 'costa', sky: 'tarde', wind: 2 })
  .base(3).hills(2, 28).plateau(6, -12, 15, 10.5, 8).hill(-30, -26, 14, 4).lake(-24, 0, 8, 2.2)
  .flat(-20, 32, 7, 3).flat(29, 20, 5, 3)
  .road([[-48, 36], [-20, 31], [4, 24], [25, 12], [27, -4], [18, -8], [8, -10]], 2)
  .put('zepelin', 5, -13, 0.4, { tag: 'zepelin', y: 18.5 }).put('antena', 11, -16.4, 0).put('tienda', -1.6, -18, 0.6).put('cajas', 1.6, -15.6).put('cajas', 3.2, -16.2, 0.6).put('cajas', 2.4, -10, 0.2).put('barril', 9, -8.6).put('contenedor', -3.6, -8, 1.2)
  .put('sacos', 3, 0.4, 0).put('sacos', 9.6, 0.6, -0.1).put('sacos', 18, -4.6, -1).put('sacos', 23.4, 5, -0.6).put('torre_vigia', -6, -21, 0.3)
  .put('casa_blanca', 30, 21, 0.4).put('casa_blanca', -31, 14, 0.2).put('ruina', -4, 18, 0.2).put('ruina', 14, 27, 1.2).row('muro', -14, 16, -10, 9).put('roca_l', 1, 10).put('roca_l', -14, -6)
  .crate('arma', -31, 8, { weapon: 'lanzacohetes', amount: 2 }).crate('arma', 34, 14, { weapon: 'bazuca', amount: 2 }).crate('comida', 0, 25, { amount: 50 }).crate('medalla', -33, -28).crate('arma', 30, -24, { weapon: 'precision', amount: 2 })
  .minefield(25, 0, 4, 5, 5).squad(0, -20, 32, 5, 4, [6, -12]).forest(['pino', 'cipres'], 32, -26, 9, 10, 3).nature(26, 22, 14).build();

export const REGION2: MissionDef[] = [
  {
    id: 'panceta', region: 2, title: 'Desembarco en Playa Panceta', place: 'Playa Panceta', deploy: 5, at: [378, 394],
    hook: 'Minas, alambre, un búnker y aguas cristalinas.',
    brief: ['A las seis cero cero desembarcáis en Playa Panceta. Según el folleto hay aguas cristalinas. Según el vigía, minas, alambre y un búnker.', 'Subid al acantilado por cualquiera de los dos barrancos y echad a las tropas {de}. Las toallas se quedan en el barco.'],
    map: playa,
    foes: (c) => [army(c.foe, 1, c, facing(0, 24, [
      foe('recluta', 12, -8.4, { inVehicle: 'nido', ai: 'guardia' }), foe('artillero', -4, -9.4, { ai: 'guardia' }), foe('recluta', 4.4, -9.4, { ai: 'guardia' }), foe('zapador', -22, -10, { ai: 'normal' }), foe('sanitario', -9, -16.6, { ai: 'guardia' }),
    ]))],
    goals: [{ id: 'todos', kind: 'eliminar', text: 'Toma el acantilado: que no quede nadie.' }],
    challenge: { text: 'Tumba a uno con su propio nido de ametralladoras.', ok: (l) => slain(l, 'nido_ametralladora') > 0 },
    talk: [['cochinillo', 'Ese nido de la derecha barre toda la arena. Si no podéis con él, usadlo vosotros.'], ['cochinillo', 'Entre el alambre y el acantilado hay minas. Escuchad los pitidos.']],
    news: ['Verano movido en Playa Panceta', 'Los bañistas se quejan del ruido, de la metralla y del precio de las hamacas.'],
  },
  {
    id: 'faro', region: 2, title: 'El faro del fin del mundo', place: 'Punta Careta', deploy: 5, at: [470, 406],
    hook: 'Que no se apague la luz en seis rondas.',
    brief: ['El faro de Punta Careta es lo único que evita que nuestros barcos acaben en las rocas. El enemigo quiere apagarlo a cañonazos, que es como apagan ellos las cosas.', 'Aguantad seis rondas. Os he dejado minas, sacos y un mortero. Llegarán por mar y por aire.'],
    map: faro, crates: 0.3,
    foes: (c) => [army(c.foe, 1, c, facing(0, 0, [foe('artillero', -24, 10, { ai: 'asalto' }), foe('recluta', -21, 17, { ai: 'asalto' }), foe('paracaidista', 19, 12, { ai: 'asalto' })]))],
    goals: [{ id: 'aguanta', kind: 'resistir', rounds: 6, text: 'Aguanta 6 rondas.' }, { id: 'faro', kind: 'proteger', tag: 'faro', text: 'Que el faro siga en pie.' }],
    triggers: () => [
      { when: { on: 'ronda', n: 3 }, run: [say('cochinillo', 'Paracaidistas por el norte. Saludad con lo que tengáis a mano.'), { do: 'refuerzos', team: 1, pigs: drop([['artillero', -8, -19], ['explorador', 10, -18]]) }, look(0, -18)] },
      { when: { on: 'ronda', n: 5 }, run: [say('cochinillo', 'Últimos invitados. Dos más y cerramos.'), { do: 'refuerzos', team: 1, pigs: drop([['bombardero', 18, 2], ['paracaidista', -20, -2]]) }, look(18, 2)] },
    ],
    challenge: { text: 'Que el faro acabe con al menos la mitad de la piedra.', ok: (l) => health(l, 'faro') >= 0.5 },
    talk: [['cochinillo', 'Coged las cajas antes de que se acerquen: hay minas para los caminos y sacos para lo demás.']],
    news: ['El faro sigue dando la lata', 'Los vecinos llevan cien años sin dormir por culpa de la luz. Hoy brindan por ella.'],
  },
  {
    id: 'percebes', region: 2, title: 'Tres islas y un percebe', place: 'el archipiélago de los Percebes', deploy: 5, at: [430, 486],
    hook: 'El almirante cumple años y quiere marisco.',
    brief: ['El almirante cumple años y quiere percebes. No es broma. Ojalá lo fuera.', 'Hay tres cajas repartidas por los islotes y un muelle que no llega a todas partes. Tenéis un tanque que flota. El enemigo tiene otro, y también hambre.'],
    map: islas, crates: 0.2,
    foes: (c) => [army(c.foe, 1, c, [
      foe('recluta', 16, -30, { inVehicle: 'suyo', ai: 'guardia' }), foe('zapador', -36, -7, { ai: 'guardia' }), foe('explorador', -40, -10, { ai: 'guardia' }), foe('artillero', 4, -29, { ai: 'guardia' }), foe('sanitario', 38, 9, { ai: 'guardia' }),
    ])],
    goals: [{ id: 'cajas', kind: 'recoger', n: 3, text: 'Recoge las 3 cajas de percebes.' }],
    triggers: () => [
      { when: { on: 'caja', tag: 'percebes2' }, run: [say('cochinillo', 'Esa caja huele a marea baja de la semana pasada. Perfecto, son esos.')] },
      { when: { on: 'si', fn: (b) => b.crates.filter((c) => c.kind === 'objetivo' && c.dead).length >= 2 }, run: [say('cochinillo', 'Se han dado cuenta de que falta marisco. Ojo, que su tanque arranca.'), { do: 'fn', fn: (b) => { for (const p of b.pigs) if (p.team === 1 && p.vehicle >= 0) p.ai = 'normal'; } }] },
    ],
    challenge: { text: 'Que ninguno de los tuyos se caiga al agua.', ok: (l) => ![...l.soaked].some((i) => l.b.teams[l.b.pigs[i]!.team]!.side === 0) },
    talk: [['cochinillo', 'El anfibio está en la orilla este. Con él se llega a cualquier isla sin mojarse las pezuñas.']],
    news: ['Feliz cumpleaños, mi almirante', 'El homenajeado sopla las velas y pide un deseo: más percebes.'],
  },
  {
    id: 'regata', region: 2, title: 'Regata de tanques', place: 'la bahía del Tocino', deploy: 5, at: [532, 484],
    hook: 'Dos anfibios contra dos anfibios. Gana el que flote.',
    brief: ['Cada verano se corre la regata de la bahía. Este año se inscriben dos anfibios {de} contra dos nuestros, y la organización ha decidido que se puede disparar.', 'Que no quede ninguno enfrente. Hay premio, pero me lo he quedado yo.'],
    map: bahia, crates: 0.25,
    foes: (c) => [army(c.foe, 1, c, facing(0, 0, [foe('artillero', -4, -33.6, { inVehicle: 'suyo' }), foe('zapador', 18, -33.4, { inVehicle: 'suyo' }), foe('recluta', -2, -38, { ai: 'guardia' }), foe('paracaidista', 6, -39)]))],
    goals: [{ id: 'todos', kind: 'eliminar', text: 'Que no quede ningún rival.' }],
    challenge: { text: 'Hunde sus dos anfibios.', ok: (l) => l.b.vehicles.filter((v) => v.tag === 'suyo' && v.dead).length >= 2 },
    talk: [['cochinillo', 'Subíos a los tanques de la orilla. En el agua no hay dónde esconderse, así que disparad primero.']],
    news: ['Medalla de oro y de plomo en la regata', 'El jurado descalifica al rival por hundirse antes de la meta.'],
  },
  {
    id: 'zepelin', region: 2, title: 'El zepelín de la mortadela', place: 'Punta Tocino', deploy: 5, at: [638, 484],
    hook: 'Nueve toneladas de mortadela a punto de zarpar.',
    brief: ['Un zepelín cargado de mortadela de contrabando está amarrado en lo alto de Punta Tocino. Con lo que lleva dentro, el enemigo come hasta Navidad.', 'Zarpa en cuanto terminen de cargar. Derribadlo antes. Arde que da gusto, así que procurad no estar debajo.'],
    map: mesa,
    foes: (c) => [army(c.foe, 1, c, facing(-10, 24, [
      foe('bombardero', 4, -11, { ai: 'guardia' }), foe('explorador', 3, -1.4, { ai: 'guardia' }), foe('zapador', 9.4, -1.6, { ai: 'guardia' }), foe('sanitario', 6.6, -15, { ai: 'quieto' }), foe('artillero', 21, 7, { ai: 'normal' }), foe('paracaidista', 0, -14, { ai: 'normal' }),
    ]))],
    goals: [{ id: 'zepelin', kind: 'destruir', tag: 'zepelin', text: 'Derriba el zepelín.' }, { id: 'hora', kind: 'tiempo', rounds: 10, text: 'Que no zarpe: tienes {n} rondas.' }],
    triggers: (c) => [{ when: { on: 'ronda', n: 8 + c.slack }, run: [say('cochinillo', 'Están soltando amarras. O lo tiráis ya, o nos despedimos de la mortadela.'), look(5, -13)] }],
    challenge: { text: 'Que el zepelín pille debajo a algún enemigo.', ok: (l) => { const z = l.wrecked.find((w) => w.tag === 'zepelin'); return !!z && l.kills(0).some((f) => f.turn === z.turn && f.cause === 'explosion'); } },
    talk: [['cochinillo', 'Se ve desde la playa: es lo gordo que flota. Las bazucas suben bien, el mortero también.']],
    news: ['Llueve mortadela en Punta Tocino', 'Los vecinos salen a la calle con pan. El ayuntamiento decreta fiesta local.'],
  },
];
