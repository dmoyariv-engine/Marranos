import { TAU } from '../core/math';
import { MapBuilder } from '../maps/builder';
import { Surf } from '../sim/terrain';
import { army, drop, facing, foe, look, say, type MissionDef } from './kit';

// ── 16 · Sed de barro ────────────────────────────────────────────────────────

const oasis = () => {
  const m = new MapBuilder({ id: 'c16', name: 'Oasis del Chapoteo', size: 104, biome: 'desierto', sky: 'mediodia', wind: 2 });
  m.base(4).hills(2.6, 24).hill(-36, -8, 14, 3.4).hill(37, 2, 14, 3.4).hill(2, -40, 13, 3.6).flat(0, 0, 13, 1.6, 9).lake(0, 0, 7.5, 1.3, 0.2)
    .flat(0, 40, 8, 3.2).flat(-33, -30, 7, 3.6).flat(33, -30, 7, 3.6);
  m.finish().paint(Surf.Barro, (x, z) => Math.hypot(x, z) < 9 + m.noise.at(x * 0.2, z * 0.2) * 2);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.3, r = 10.6 + (i % 3); m.put('palmera', Math.sin(a) * r, Math.cos(a) * r); }
  return m.put('jaima', -5, 45, 0.2).put('jaima', 7, 45, -0.2).put('sacos', -3, 34.6, 0).put('sacos', 4, 34.4, 0).put('cajas', 2, 46)
    .put('jaima', -38, -33, 0.8).put('jaima', -32, -38, 0.4).put('sacos', -28.6, -26, 0.8).put('jaima', 38, -33, -0.8).put('jaima', 32, -38, -0.4).put('sacos', 28.6, -26, -0.8)
    .put('ruina', -13, 13, 0.6).put('ruina', 14, 12, -0.5).put('columna', -11, 16).put('columna_rota', 16.4, 9).put('ruina', 1, -15, 0.1).put('roca_l', -19, -4).put('roca_l', 20, -3).put('roca_m', -8, 24).put('roca_m', 10, 25).put('pozo', -24, 15).put('barril', 12, 14).put('barril', -14.4, 10.6)
    .crate('arma', 0, 12, { weapon: 'lanzallamas', amount: 2 }).crate('comida', -11, -6, { amount: 75 }).crate('comida', 11, -5, { amount: 75 }).crate('arma', -36, 6, { weapon: 'precision', amount: 3 }).crate('arma', 38, 12, { weapon: 'bombardeo', amount: 1 }).crate('medalla', 2, -43)
    .squad(0, 0, 40, 5, 4, [0, 0]).nature(22, 0, 26).build();
};

// ── 17 · El tanque en el pajar ───────────────────────────────────────────────

const pajar = () => {
  const m = new MapBuilder({ id: 'c17', name: 'El Pajar', size: 104, biome: 'desierto', sky: 'tarde', wind: 2.4 });
  m.base(3).hills(2.2, 26).hill(-34, -28, 14, 3).hill(34, 26, 13, 3).flat(-14, 20, 13, 3.2, 6).flat(14, -24, 9, 3.4).flat(-20, -22, 6, 3.6).flat(-22, 42, 6, 3);
  m.put('granero', -26, 21, 1.57);
  // Laberinto de balas de paja alrededor del tanque
  const maze = ['##..####', '#......#', '#.####..', '..#TT#.#', '#.#TT#.#', '#.....#.', '####..##'];
  maze.forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') m.put('fardo', -19 + i * 1.9, 14 + j * 1.9, m.rng.range(-0.1, 0.1)); }));
  return m.vehicle('tanque', -12.4, 20.6, 0.4, 'nuestro').vehicle('tanque', 10, -25, 2.8, 'suyo').vehicle('tanque', 22, -22, 2.6, 'suyo')
    .put('casa_blanca', 16, -33, 0.2).put('casa_blanca', 6, -34, -0.1).put('jaima', -20, -26, 0.6).put('pozo', 10.4, -28.6).put('sacos', 8, -18.6, 0.1).put('sacos', 15, -18.4, -0.1).put('sacos', 24, -16, -0.3)
    .put('ruina', 4, 2, 0.4).put('ruina', -8, -4, 1.3).put('ruina', 20, 5, 0.9).put('erizo', 0, -10).put('erizo', 7, -11).put('erizo', -7, -12).put('roca_l', 28, -4).put('roca_l', -26, 0).put('roca_l', 8, 14).put('barril', 13, -27).put('barril', 24.6, -26).put('carro', -4, 28, 1)
    .crate('arma', -5, 0, { weapon: 'lanzacohetes', amount: 2 }).crate('arma', 23, 8, { weapon: 'bazuca', amount: 3 }).crate('arma', -30, -6, { weapon: 'tnt', amount: 1 }).crate('comida', 5, 5, { amount: 75 }).crate('medalla', -36, -30)
    .minefield(4, -8, 16, 3, 8).squad(0, -22, 42, 5, 3.6, [-12, 20]).nature(18, 0, 22).build();
};

// ── 18 · La maldición de Tutankerdón ─────────────────────────────────────────

const templo = () => {
  const m = new MapBuilder({ id: 'c18', name: 'Valle de los Jamones', size: 112, biome: 'desierto', sky: 'manana', wind: 1.8 });
  m.base(3.6).hills(2.4, 26).hill(-42, 12, 13, 4).hill(42, 8, 13, 4).flat(0, -34, 13, 4, 6).flatBox(0, 6, 5.5, 26, 0, 3.4, 5).flat(24, -8, 5, 3.6).flat(-25, -10, 6, 3.6).flat(0, 45, 6, 3.4)
    // Excavación
    .flat(-26, 22, 4, 0.8, 5);
  m.finish().paint(Surf.Camino, (x, z) => Math.abs(x) < 3.4 && z > -22 && z < 40).paint(Surf.Tierra, (x, z) => Math.hypot(x + 26, z - 22) < 8);
  m.put('piramide', 0, -35, 0).put('esfinge', -9.6, -15, -1.57).put('esfinge', 9.6, -15, -1.57).put('piramide', 34, -36, 0, { scale: 0.55 });
  for (let k = 0; k < 5; k++) { const z = 30 - k * 9; m.put(k % 2 ? 'obelisco' : 'columna', -6.4, z, 0).put(k === 3 ? 'columna_rota' : k % 2 ? 'obelisco' : 'columna', 6.4, z, 0); }
  return m.put('columna', 21, -11, 0).put('columna', 27, -11, 0).put('columna_rota', 21, -5, 0).put('columna', 27, -5, 0).put('arco', 24, -1.4, 0)
    .put('jaima', -29, -13, 0.4).put('jaima', -21, -14, -0.3).put('cajas', -25, -7).put('sacos', -21.6, -5.6, 0.3).put('vagoneta', -23, 25, 0.4).put('carro', -21, 18, 1).put('tienda', -33, 20, 1).put('roca_l', 17, 14).put('roca_l', -15, 6).put('roca_l', 28, 22).put('barril', -19.4, -11.4)
    .crate('objetivo', 0, -35, { tag: 'r1' }).crate('objetivo', -26, 22, { tag: 'r2' }).crate('objetivo', 24, -8, { tag: 'r3' }).crate('objetivo', 0, 4, { tag: 'avenida' })
    .crate('trampa', 3, 13, { tag: 't1' }).crate('trampa', -27.4, 25, { tag: 't2' }).crate('trampa', 26, -9.4, { tag: 't3' }).crate('trampa', -2, -20, { tag: 't4' })
    .crate('arma', 14, 26, { weapon: 'mochila', amount: 2 }).crate('comida', -12, 30, { amount: 75 }).crate('arma', -34, 24, { weapon: 'tnt', amount: 1 }).crate('medalla', 34, -36)
    .squad(0, 0, 45, 5, 3.6, [0, 0]).nature(18, 0, 26, (x, z) => Math.abs(x) > 9 || z > 40).build();
};

// ── 19 · Espejismos ──────────────────────────────────────────────────────────

const ESPIAS = [[-22, -20], [21, -24], [-4, -8], [27, 6], [-28, 9]] as const;
const ruinas = () => {
  const m = new MapBuilder({ id: 'c19', name: 'Ruinas de Al-Butifar', size: 96, biome: 'desierto', sky: 'noche', wind: 1 });
  m.base(3).hills(2, 24).flat(0, -10, 12, 3.4, 6).flat(-24, -20, 6).flat(22, -22, 6).flat(0, 36, 6, 3);
  for (const [x, z] of [[-6, -16], [6, -16], [-6, -4], [6, -4]] as const) m.put('columna', x, z, 0);
  m.put('arco', 0, -17, 0).put('arco', 0, -3, 0).put('columna_rota', -6, -10, 0).put('columna_rota', 6, -10, 0).put('acueducto', -30, -4, 0.1).put('acueducto', -24, -4, 0.1).put('acueducto', -18, -4, 0.1).put('acueducto', 30, -10, 1.57).put('acueducto', 30, -4, 1.57)
    .put('ruina', -24, -25, 0.2).put('ruina', -28, -18, 1.4).put('ruina', 18, -26, 0.4).put('ruina', 26, -20, 1.8).put('obelisco', 0, -10).put('ruina', 14, 10, 0.5).put('ruina', -12, 12, -0.4).put('jaima', -8, 38, 0.3).put('jaima', 8, 39, -0.4).put('cajas', 0, 40).put('roca_l', 32, 18).put('roca_l', -34, 20).put('barril', 11, -12);
  // Matorrales de verdad entre los de mentira
  for (const [x, z] of [[-17, -23], [15, -19], [3, -7.6], [24, 11], [-23, 13], [-32, 2], [12, 3], [-10, 3], [34, -2], [-14, -14], [8, -26], [-2, 14], [20, 20], [-20, 26], [30, -28]] as const) m.put('arbusto', x, z, undefined, { scale: 1.1 });
  return m.crate('arma', 16, 13, { weapon: 'mostaza', amount: 2 }).crate('arma', -14, 15, { weapon: 'racimo', amount: 3 }).crate('comida', 0, 6, { amount: 75 }).crate('arma', 27, -23, { weapon: 'lanzallamas', amount: 2 }).crate('medalla', -27, -23)
    .squad(0, 0, 35, 5, 3.6, [0, 0]).nature(10, 0, 20).build();
};

// ── 20 · El oleoducto de caldo ───────────────────────────────────────────────

const oleoducto = () => {
  const m = new MapBuilder({ id: 'c20', name: 'Refinería El Puchero', size: 112, biome: 'desierto', sky: 'polvo', wind: 2.6 });
  m.base(3.4).hills(2.4, 26).flat(-32, -20, 8, 4, 5).flat(2, -30, 8, 4, 5).flat(34, -14, 8, 4, 5).flat(-4, 44, 7, 3.2).ridges(4, 28, 42);
  m.put('tanque_caldo', -33, -21, 0, { tag: 'caldo', hp: 100 }).put('tanque_caldo', 2, -31, 0, { tag: 'caldo', hp: 100 }).put('tanque_caldo', 35, -15, 0, { tag: 'caldo', hp: 100 })
    .row('tuberia', -29, -22, -3, -30).row('tuberia', 6, -30, 31, -17).row('tuberia', 1, -26, 3, -2, { skip: [3] }).row('tuberia', 3, -2, 18, 10, { skip: [2] })
    .put('almacen', -9, -36, 0.1).put('almacen', 28, -22, 0.6).put('casa_blanca', -38, -28, 0.4).put('torre_vigia', -25, -13, 0.2).put('torre_vigia', 12, -23, 0.4).put('barril_veneno', -29.6, -17).put('barril_veneno', 5.6, -27.6).put('barril_veneno', 31, -11.4).put('barril_veneno', -4, -26.4)
    .put('sacos', -30, -13.6, 0.1).put('sacos', -36, -14, -0.2).put('sacos', -1.6, -23.6, 0).put('sacos', 6.4, -23.4, 0).put('sacos', 29.6, -7, 0.3).put('sacos', 37, -7.4, -0.1).put('vagoneta', -14, -30.6, 1.2).put('contenedor', 17, -31, 0.4)
    .put('ruina', -18, 4, 0.3).put('ruina', 22, 16, 1.2).put('roca_l', -8, 8).put('roca_l', 10, 20).put('roca_l', -28, 16).put('roca_l', 33, 8).put('jaima', -10, 48, 0.4).put('erizo', -12, -10).put('erizo', 14, -8).put('erizo', 24, -2);
  return m.vehicle('nido', 14, -17, 2.9, 'nido')
    .crate('arma', -20, 8, { weapon: 'mortero', amount: 3 }).crate('arma', 25, 19, { weapon: 'lanzacohetes', amount: 2 }).crate('comida', -30, 20, { amount: 75 }).crate('comida', 12, 14, { amount: 50 }).crate('arma', 37, 12, { weapon: 'caldo', amount: 2 }).crate('medalla', -9, -41)
    .minefield(-30, -8, 6, 3, 5).minefield(34, -2, 6, 3, 4).squad(0, -4, 43, 5, 3.6, [0, 0]).nature(20, 0, 26).build();
};

export const REGION4: MissionDef[] = [
  {
    id: 'sed', region: 4, title: 'Sed de barro', place: 'el oasis del Chapoteo', deploy: 5, at: [648, 264],
    hook: 'Un solo charco y tres ejércitos con calor.',
    brief: ['En cien kilómetros a la redonda hay un único charco de barro. Lo queremos nosotros, lo quieren las tropas {de} y lo quieren las tropas {de2}, que tampoco se hablan entre ellas.', 'Quedaos con él. Si los otros dos quieren zurrarse primero, por nosotros no os cortéis: poneos cómodos.'],
    map: oasis, crates: 0.3,
    foes: (c) => [
      army(c.foe, 1, c, facing(0, 0, [foe('bombardero', -33, -30), foe('ingeniero', -29, -28), foe('francotirador', -35, -26, { ai: 'guardia' }), foe('medico', -31, -33)])),
      army(c.foe2, 2, c, facing(0, 0, [foe('asaltante', 33, -30, { ai: 'asalto' }), foe('artillero', 29, -28), foe('espia', 35, -26), foe('zapador', 31, -33)])),
    ],
    goals: [{ id: 'todos', kind: 'eliminar', text: 'Que solo quede un ejército en el oasis: el nuestro.' }],
    challenge: { text: 'Deja que se zurren: que 2 caigan por fuego del otro bando.', ok: (l) => l.falls.filter((f) => { const k = l.b.pigs[f.by], p = l.b.pigs[f.pig]!; const a = k ? l.b.teams[k.team]!.side : 0, d = l.b.teams[p.team]!.side; return a > 0 && d > 0 && a !== d; }).length >= 2 },
    talk: [['cochinillo', 'Dos enemigos para el mismo charco. A veces la mejor maniobra es sentarse a mirar.']],
    news: ['Nos quedamos con el charco', 'Los supervivientes se dan un baño de dos horas. Nadie se atreve a mirar el agua después.'],
  },
  {
    id: 'pajar', region: 4, title: 'El tanque en el pajar', place: 'el pajar del Sahocico', deploy: 5, at: [702, 350],
    hook: 'Lo perdimos hace tres años. Estaba en el pajar.',
    brief: ['Hace tres años perdimos un tanque en un pajar. Ayer lo encontramos. Estaba en el pajar.', 'Las tropas {de} tienen dos, y saben dónde los han aparcado. Coged el nuestro y arreglad cuentas. Se acerca una tormenta de arena: en un rato no veréis nada, pero ellos tampoco.'],
    map: pajar, crates: 0.2,
    foes: (c) => [army(c.foe, 1, c, facing(-10, 20, [
      foe('artillero', 10, -25, { inVehicle: 'suyo' }), foe('bombardero', 22, -22, { inVehicle: 'suyo' }), foe('ingeniero', 12, -20, { ai: 'normal' }), foe('recluta', -18, -21, { ai: 'normal' }), foe('medico', 9, -30, { ai: 'guardia' }),
    ]))],
    goals: [{ id: 'todos', kind: 'eliminar', text: 'Que no quede ni un enemigo, a pie o en tanque.' }],
    triggers: () => [{ when: { on: 'ronda', n: 3 }, run: [{ do: 'clima', weather: 'arena', wind: 4.5 }, say('cochinillo', 'Ahí está la tormenta. Gafas puestas y boca cerrada, que luego os quejáis del bocadillo.')] }],
    challenge: { text: 'Que sus dos tanques acaben hechos chatarra.', ok: (l) => l.b.vehicles.filter((v) => v.tag === 'suyo' && v.dead).length >= 2 },
    talk: [['cochinillo', 'El tanque está dentro del laberinto de paja. Subíos y salid por donde queráis: es paja.']],
    news: ['Aparece el tanque del pajar', 'La aguja sigue sin aparecer. El ministerio pide paciencia.'],
  },
  {
    id: 'tutan', region: 4, title: 'La maldición de Tutankerdón', place: 'el valle de los Jamones', deploy: 5, at: [796, 336],
    hook: 'Cuatro reliquias, muchas trampas y un faraón resentido.',
    brief: ['El museo quiere las cuatro reliquias del faraón Tutankerdón. El enemigo también. El faraón, por lo visto, prefiere que se queden donde están.', 'Traed las cuatro. Las reliquias brillan; las cajas que no brillan muerden. Y si tiembla el suelo, apartaos de la avenida.'],
    map: templo, crates: 0.15,
    foes: (c) => [army(c.foe, 1, c, facing(0, 30, [
      foe('espia', -22, -8, { ai: 'guardia', hidden: true }), foe('ingeniero', -25, -4, { ai: 'normal' }), foe('bombardero', 3, -22, { ai: 'guardia' }), foe('francotirador', 24, -14, { ai: 'guardia' }), foe('medico', -27, -8, { ai: 'guardia' }),
    ]))],
    goals: [{ id: 'reliquias', kind: 'recoger', n: 4, text: 'Recoge las 4 reliquias.' }],
    triggers: () => [
      { when: { on: 'caja', tag: 'avenida' }, run: [say('cochinillo', '¿Eso es un temblor o es mi estómago? ¡Fuera de la avenida!'), { do: 'estampida', x: 0, z: 12, yaw: 0 }, look(0, 6)] },
      { when: { on: 'caja', tag: 'r1' }, run: [say('cochinillo', 'Se ha abierto una puerta en la pirámide. Y no creo que sea la del servicio.'), { do: 'refuerzos', team: 1, pigs: [{ cls: 'husar', name: 'La momia', x: 6, z: -24, chute: false, ai: 'asalto', hp: 90 }] }, look(6, -24)] },
    ],
    challenge: { text: 'No abras ninguna caja trampa.', ok: (l) => !l.loot.some((q) => q.kind === 'trampa' && l.b.teams[l.b.pigs[q.pig]!.team]!.side === 0) },
    talk: [['cochinillo', 'Una en la avenida, otra en la excavación, otra en el templete y otra en lo alto de la pirámide. Los escalones se suben saltando.']],
    news: ['El museo recibe cuatro reliquias y una maldición', 'El director asegura que las tres goteras y el incendio son casualidad.'],
  },
  {
    id: 'espejismos', region: 4, title: 'Espejismos', place: 'las ruinas de Al-Butifar', deploy: 5, at: [872, 292],
    hook: 'Cinco matorrales con botas.',
    brief: ['En las ruinas de Al-Butifar no hay nadie. Eso dicen los tres informes, y los tres los firmó el mismo matorral.', 'Son cinco espías {de} disfrazados de arbusto. Tienen los bolsillos rápidos, así que vigilad los vuestros. Encontradlos.'],
    map: ruinas, crates: 0.2,
    foes: (c) => [army(c.foe, 1, c, facing(0, 20, ESPIAS.map(([x, z], i) => foe(i % 2 ? 'explorador' : 'espia', x, z, { hidden: true, ai: i === 2 ? 'quieto' : 'guardia' }))))],
    goals: [{ id: 'todos', kind: 'eliminar', text: 'Encuentra y elimina a los 5 espías.' }],
    triggers: () => [{ when: { on: 'bajas', side: 1, n: 3 }, run: [say('cochinillo', 'Quedan dos. Si un arbusto estornuda, ya sabéis.')] }],
    challenge: { text: 'Que no te roben ni un arma.', ok: (l) => !l.steals.some((i) => l.b.teams[l.b.pigs[i]!.team]!.side !== 0) },
    talk: [['cochinillo', 'En el desierto crecen pocos matorrales, y ninguno lleva casco. Disparad primero y regad después.']],
    news: ['Podan cinco arbustos sospechosos', 'Los jardineros del regimiento reciben su primera condecoración.'],
  },
  {
    id: 'caldo', region: 4, title: 'El oleoducto de caldo', place: 'la refinería El Puchero', deploy: 5, at: [742, 252],
    hook: 'Su ejército funciona con caldo. Caducado.',
    brief: ['El ejército {de} funciona con caldo. Tres depósitos, once kilómetros de tubería y una cocinera que no duerme desde agosto.', 'Reventad los depósitos. El caldo caducó en primavera, así que cuando salte, no lo respiréis. Si lo respira el enemigo, mejor.'],
    map: oleoducto, crates: 0.2,
    foes: (c) => [army(c.foe, 1, c, facing(0, 20, [
      foe('ingeniero', -31, -15.4, { ai: 'guardia' }), foe('bombardero', 2, -25, { ai: 'guardia' }), foe('artillero', 14, -17, { inVehicle: 'nido', ai: 'guardia' }), foe('asaltante', 33, -9, { ai: 'guardia' }), foe('francotirador', 36.6, -9.6, { ai: 'guardia' }), foe('medico', 7, -21, { ai: 'normal' }),
    ]))],
    goals: [{ id: 'caldo', kind: 'destruir', tag: 'caldo', n: 3, text: 'Revienta los 3 depósitos de caldo.' }],
    triggers: () => [{ when: { on: 'si', fn: (b) => b.structures.filter((s) => s.tag === 'caldo' && s.dead).length >= 2 }, run: [say('cochinillo', 'Queda uno. Ellos también saben contar, y mandan ayuda.'), { do: 'refuerzos', team: 1, pigs: drop([['asaltante', 10, 0], ['ingeniero', -10, -6]], { hp: 90 }) }] }],
    challenge: { text: 'Que el caldo siente mal a tres enemigos.', ok: (l) => new Set(l.ills.filter((i) => i.s === 'veneno' && l.b.teams[l.b.pigs[i.pig]!.team]!.side !== 0).map((i) => i.pig)).size >= 3 },
    talk: [['cochinillo', 'Los depósitos aguantan bastante. Buscad la artillería pesada en las ruinas, o usad los barriles que tienen al lado.']],
    news: ['Tres depósitos menos y un olor nuevo', 'Se recomienda cerrar las ventanas en un radio de treinta kilómetros.'],
  },
];
