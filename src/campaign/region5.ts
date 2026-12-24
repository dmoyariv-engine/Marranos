import { MapBuilder } from '../maps/builder';
import { Surf } from '../sim/terrain';
import { army, drop, facing, foe, health, look, say, type MissionDef } from './kit';

// ── 21 · Hielo fino ──────────────────────────────────────────────────────────

const lago = () => {
  const m = new MapBuilder({ id: 'c21', name: 'Lago Berza', size: 96, biome: 'nieve', sky: 'manana', wind: 1.6 });
  m.base(2.6).hills(1.8, 24).hill(-36, -30, 13, 4).hill(36, 26, 13, 3.6).ice(0, -4, 22, 2.8);
  m.finish();
  const y = 0.12;
  return m.put('tienda', -8, -12, 0.5, { y }).put('tienda', 7, -14, -0.6, { y }).put('tienda', 0, -17, 0.1, { y }).put('cajas', -3, -8, 0.3, { y }).put('cajas', 4, -7, 0.8, { y }).put('barril', -5.6, -14.6, 0, { y }).put('barril', 4.6, -10.6, 0, { y }).put('barril', 9.4, -3, 0, { y }).put('barril', -11, -2, 0, { y }).put('sacos', -4.4, -1.6, 0.2, { y }).put('sacos', 5, -0.6, -0.2, { y }).put('muneco_nieve', 0, -12, 0, { y }).put('muneco_nieve', 12, 5, 1, { y })
    .put('iglu', -26, 14, 0.4).put('iglu', 27, 10, 2).put('casa_madera', 30, -20, 0.4).put('barca', 20, -20, 0.8).put('barca', -21, 10, 0.4).put('roca_l', -14, 25).put('roca_l', 13, 26).row('muro', -6, 27, 2, 28)
    .crate('arma', -25, 19, { weapon: 'petardazo', amount: 1 }).crate('arma', 23, 15, { weapon: 'tnt', amount: 2 }).crate('arma', -32, -14, { weapon: 'fabada', amount: 1 }).crate('comida', 0, 24, { amount: 75 }).crate('comida', 27, -14, { amount: 75 }).crate('medalla', 0, -3.4)
    .squad(0, 0, 37, 5, 4, [0, 0]).forest('abeto', -30, 32, 12, 18, 2.8).forest('abeto', 28, 36, 10, 12, 2.8).nature(34, 0, 14).build();
};

// ── 22 · Cinco nidos y un trineo ─────────────────────────────────────────────

const puerto = () => new MapBuilder({ id: 'c22', name: 'Puerto del Sabañón', size: 112, biome: 'nieve', sky: 'nublado', weather: 'nieve', wind: 2.4 })
  .base(3).hills(1.6, 24).each((h, x, z) => h + 8 * Math.max(0, Math.min(1, (22 - z) / 60)) + (Math.abs(x) > 34 ? (Math.abs(x) - 34) * 0.32 : 0))
  .ridges(5, 26, 44).flat(-20, 8, 4, undefined, 4).flat(18, 2, 4, undefined, 4).flat(-4, -12, 4, undefined, 4).flat(-26, -24, 4, undefined, 4).flat(20, -28, 4, undefined, 4).flat(2, 44, 6, 3)
  .road([[2, 56], [2, 42], [-8, 26], [-2, 12], [10, -2], [6, -18], [-6, -28], [-2, -56]], 2)
  .vehicle('nido', -20, 8, Math.PI, 'nido').vehicle('nido', 18, 2, Math.PI, 'nido').vehicle('nido', -4, -12, Math.PI, 'nido').vehicle('nido', -26, -24, Math.PI, 'nido').vehicle('nido', 20, -28, Math.PI, 'nido')
  .put('carro', 22, 26, 1.2).put('sacos', 24, 23, 0.6).put('cajas', 19.6, 27.6).put('casa_madera', 10, -33, 0.1).put('casa_madera', -14, -34, -0.1).put('torre_vigia', -2, -36, 0).put('muneco_nieve', 6, 36).put('iglu', -30, 26, 0.6)
  .put('roca_l', -12, 16).put('roca_l', 8, 12).put('roca_l', -14, -4).put('roca_l', 12, -12).put('roca_l', -16, -18).put('ruina', 26, -10, 0.4).put('ruina', -30, -6, 1.1).put('erizo', 2, 2).put('erizo', 0, -22).row('alambrada', -8, 6, 2, 8).row('alambrada', 6, -20, 14, -22)
  .crate('arma', 24, 28, { weapon: 'tnt', amount: 2 }).crate('arma', 18, 30, { weapon: 'lanzacohetes', amount: 3 }).crate('arma', 26, 31, { weapon: 'petardazo', amount: 1 }).crate('arma', 20.6, 24, { weapon: 'metralla', amount: 2 }).crate('comida', 15, 26, { amount: 75 }).crate('arma', -29, -3, { weapon: 'bombardeo', amount: 1 }).crate('medalla', 28, -12)
  .squad(0, 2, 44, 5, 3.6, [0, 0]).nature(56, 0, 22).build();

// ── 23 · El último tren ──────────────────────────────────────────────────────

const estacion = () => {
  const m = new MapBuilder({ id: 'c23', name: 'Estación de Rabo Frío', size: 104, biome: 'nieve', sky: 'nublado', weather: 'nieve', wind: 2.6 });
  m.base(3).hills(1.8, 24).flatBox(0, 0, 60, 6, 0, 3, 7).hill(-30, -34, 14, 5).hill(28, 34, 14, 4.6).flat(-4, 11, 7, 3, 4);
  m.finish().paint(Surf.Camino, (x, z) => Math.abs(z) < 2.6 && Math.abs(x) < 54).paint(Surf.Tierra, (_x, z) => Math.abs(Math.abs(z) - 0.8) < 0.3);
  for (let i = 0; i < 4; i++) m.put('vagoneta', -14 + i * 2.6, 0, Math.PI / 2 * 0 + 0, { scale: 1.1 });
  return m.put('contenedor', 0, 0, 0, { tag: 'tren', hp: 420 }).put('vagoneta', 5, 0, 0, { scale: 1.2 }).put('vagoneta', 7.8, 0, 0, { scale: 1.2 })
    .put('almacen', -8, 11, 0).put('casa_madera', 4, 12, 0.05).put('cartel', -1.6, 5.4, 0).put('bandera', 8.4, 8).put('cajas', -3, 7.4, 0.3).put('cajas', 1, 7.4, 0.8).put('tienda_medica', 13, 10, 0.2)
    .put('sacos', -8, -5.4, 0).put('sacos', -1, -5.6, 0).put('sacos', 6, -5.4, 0).put('sacos', 13, -2, 1.57).put('sacos', -18, -1, 1.57).put('sacos', 0, 17, 0).put('sacos', -13, 17, 0)
    .put('ruina', -20, -16, 0.4).put('ruina', 17, -18, 1.2).put('roca_l', -4, -20).put('roca_l', 28, -6).put('roca_l', -28, 8).put('iglu', 24, 20, 1).put('casa_madera', -26, 24, 0.7).put('muneco_nieve', 10, 5).put('barril', -21, -13).put('barril', 19, -15)
    .vehicle('nido', 3, -9, 0, 'nuestro')
    .crate('arma', -5, 4.6, { weapon: 'mina', amount: 4 }).crate('arma', 4.4, 4.6, { weapon: 'sacos', amount: 6 }).crate('arma', -14, 8, { weapon: 'mortero', amount: 4 }).crate('comida', 9, 11, { amount: 75 }).crate('arma', 17.6, -14.6, { weapon: 'bombardeo', amount: 1 }).crate('medalla', -30, -36)
    .spawn(0, [[-9, -2.8], [-2.4, -3], [4, -3], [-6, 4], [7, 4]], [0, -40]).nature(46, 0, 18, (_x, z) => Math.abs(z) > 9).build();
};

// ── 24 · Operación Sabañón ───────────────────────────────────────────────────

const campo = () => new MapBuilder({ id: 'c24', name: 'Campo de Moncloska', size: 104, biome: 'nieve', sky: 'noche', weather: 'nieve', wind: 1.6 })
  .base(3).hills(2, 24).ridges(5, 26, 38).flatBox(-6, -16, 16, 12, 0, 4.4, 6).flat(-28, 38, 6, 3).plateau(36, 6, 7, 8, 7)
  .road([[-36, 52], [-27, 38], [-16, 20], [-7, 2], [-6, -12]], 1.8).road([[4, -8], [16, -4], [28, 4], [36, 7]], 1.8)
  .pen('alambrada', -6, -16, 16, 12, { s: [6], e: [6], o: [2] })
  .put('jaula', -12, -21, 0.1).put('jaula', 1, -21, -0.1).put('torre_vigia', -19, -7, 0).put('torre_vigia', 7, -25, 0).put('casa_madera', -15, -12, 1.57).put('tienda', 4, -11, 1).put('tienda', 4.4, -15.4, 1.2).put('muneco_nieve', -8, -16).put('muneco_nieve', -4, -18).put('muneco_nieve', -6.4, -21.6).put('cajas', -5, -9.4).put('barril', -10, -8).put('sacos', -9.4, -2.6, 0).put('sacos', -2.6, -2.6, 0)
  .put('roca_l', -20, 10).put('roca_l', 10, 6).put('roca_l', 22, -10).put('ruina', -34, -6, 0.6).put('ruina', 20, 14, 1.2).put('iglu', -34, 22, 0.4).put('bandera', 38.6, 8.4).put('sacos', 32.6, 9, 0.9)
  .zone('avion', 36, 6, 6, 'El avión', false)
  .crate('arma', -31, 26, { weapon: 'camuflaje', amount: 3 }).crate('arma', -34, -9, { weapon: 'dardo_siesta', amount: 3 }).crate('comida', 20, 10, { amount: 75 }).crate('arma', 12, 9, { weapon: 'mochila', amount: 3 }).crate('medalla', -36, -34)
  .minefield(12, -2, 6, 3, 5).spawn(0, [[-28, 38], [-31, 40], [-26, 41]], [-6, -16]).forest('abeto', -26, 16, 12, 20, 2.8).forest('abeto', 14, 24, 13, 18, 2.8).nature(30, 0, 14).build();

// ── 25 · El castillo de Fríoburgo ────────────────────────────────────────────

const castillo = () => {
  const m = new MapBuilder({ id: 'c25', name: 'Fríoburgo', size: 112, biome: 'nieve', sky: 'manana', wind: 2 });
  m.base(3).hills(2, 26).ridges(5, 26, 44).flatBox(0, -20, 19, 16, 0, 5.4, 7).flat(0, 44, 7, 3);
  m.road([[0, 56], [-2, 42], [6, 26], [0, 10], [0, -8]], 2.2);
  const W = 'muralla', x0 = -15, x1 = 15, z0 = -34, z1 = -6;
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]] as const) m.put('castillo_torre', x, z, 0, { tag: W });
  for (const x of [-10, 10]) { m.put('castillo_muro', x, z0, 0, { tag: W }).put('castillo_muro', x * 0.62 + (x < 0 ? -3.4 : 3.4), z1, 0, { tag: W }); }
  m.put('castillo_muro', -3.4, z0, 0, { tag: W }).put('castillo_muro', 3.4, z0, 0, { tag: W });
  for (let i = 0; i < 4; i++) { const z = z0 + 4.6 + i * 6; m.put('castillo_muro', x0, z, Math.PI / 2, { tag: W }).put('castillo_muro', x1, z, Math.PI / 2, { tag: W }); }
  return m.put('castillo_puerta', 0, z1, 0, { tag: W })
    .put('casa_ladrillo', -7, -28.6, 0).put('ermita', 8.4, -28.4, 0).put('pozo', 0, -19).put('tienda', -9.6, -17, 1.4).put('cajas', 10, -14).put('cajas', 11.2, -15, 0.5).put('barril', 10.6, -11.4).put('barril', -11, -11).put('sacos', -3, -13, 0.2).put('sacos', 3.4, -13.2, -0.2).put('bandera', -3.4, -2.6).put('bandera', 3.4, -2.6)
    .vehicle('nido', 6.6, -18.6, Math.PI, 'nido').vehicle('artilleria', -26, 26, -0.8, 'nuestra')
    .put('casa_madera', 26, 18, 0.6).put('granero', -28, 6, 1.2).put('fardo', -23, 9).put('fardo', -22, 7.6).put('ruina', 14, 10, 0.3).put('ruina', -12, 14, 1.5).put('roca_l', 22, 0).put('roca_l', -22, -2).put('roca_l', 8, 18).put('carro', -4, 26, 0.8).row('muro', -10, 30, -4, 32).row('muro', 8, 32, 14, 30)
    .crate('arma', 26, 12, { weapon: 'mochila', amount: 3 }).crate('arma', -26, 1, { weapon: 'tnt', amount: 2 }).crate('arma', 17, 12, { weapon: 'lanzacohetes', amount: 2 }).crate('comida', -14, 17, { amount: 75 }).crate('comida', 0, -23, { amount: 75 }).crate('arma', 24, -30, { weapon: 'traslado', amount: 1 }).crate('medalla', -15, -34, { y: 13 })
    .squad(0, 0, 43, 5, 4, [0, -6]).forest('abeto', 34, 34, 11, 15, 2.8).forest('abeto', -36, 38, 10, 13, 2.8).nature(36, 0, 18).build();
};

export const REGION5: MissionDef[] = [
  {
    id: 'hielo', region: 5, title: 'Hielo fino', place: 'el lago Berza', deploy: 5, at: [744, 176],
    hook: 'Han acampado encima de un lago helado. En serio.',
    brief: ['El lago Berza está helado y las tropas {de} han montado el campamento justo encima. No os riais todavía.', 'Dejad que la naturaleza haga su trabajo. Y que la dinamita haga el suyo: ese hielo tiene un palmo de grosor.'],
    map: lago, crates: 0.25,
    foes: (c) => [army(c.foe, 1, c, facing(0, 30, [
      foe('dinamitero', -4, -4, { ai: 'normal' }), foe('bombardero', 5, -3, { ai: 'guardia' }), foe('explorador', 9, -9, { ai: 'guardia' }), foe('asaltante', -10, -8, { ai: 'guardia' }), foe('cirujano', 1, -14, { ai: 'guardia' }), foe('artillero', -2, -19, { ai: 'guardia' }), foe('francotirador', 28, -14, { ai: 'guardia', sleep: 2 }),
    ]))],
    goals: [{ id: 'todos', kind: 'eliminar', text: 'Que no quede nadie en el lago.' }],
    challenge: { text: 'Que dos enemigos acaben en el agua.', ok: (l) => [...l.soaked].filter((i) => l.b.teams[l.b.pigs[i]!.team]!.side !== 0).length >= 2 },
    talk: [['cochinillo', 'Vosotros estáis en la orilla. Quedaos en la orilla. Es el único consejo que doy hoy.']],
    news: ['Se rompe el hielo entre los dos ejércitos', 'Y con el hielo, tres tiendas, una cocina y la moral del enemigo.'],
  },
  {
    id: 'nidos', region: 5, title: 'Cinco nidos y un trineo', place: 'el puerto del Sabañón', deploy: 5, at: [652, 156],
    hook: 'Cinco ametralladoras y un trineo volcado.',
    brief: ['Cinco nidos de ametralladoras cubren el puerto. Quien los puso ahí sabía lo que hacía. Quien os manda a quitarlos, no tanto.', 'El trineo de intendencia volcó en la ladera del este con todos los explosivos. Pasad por allí primero.'],
    map: puerto, crates: 0.2,
    foes: (c) => [army(c.foe, 1, c, facing(0, 40, [
      foe('artillero', -20, 8, { inVehicle: 'nido', ai: 'guardia' }), foe('zapador', 18, 2, { inVehicle: 'nido', ai: 'guardia' }), foe('bombardero', -4, -12, { inVehicle: 'nido', ai: 'guardia' }), foe('ingeniero', -26, -24, { inVehicle: 'nido', ai: 'guardia' }), foe('asaltante', 20, -28, { inVehicle: 'nido', ai: 'guardia' }), foe('espia', 4, -8, { ai: 'normal' }), foe('cirujano', 0, -30, { ai: 'guardia' }),
    ]))],
    goals: [{ id: 'nidos', kind: 'destruir', tag: 'nido', n: 5, text: 'Destruye los 5 nidos de ametralladoras.' }],
    triggers: () => [{ when: { on: 'si', fn: (b) => b.vehicles.filter((v) => v.tag === 'nido' && v.dead).length >= 3 }, run: [say('cochinillo', 'Tres menos. Los otros dos ya están llamando a su madre.')] }],
    challenge: { text: 'Gana en 11 rondas o menos.', ok: (l) => l.b.round <= 11 },
    talk: [['cochinillo', 'Un nido no se gira para todos lados igual de rápido. De frente, ni en broma.']],
    news: ['El puerto queda abierto y muy agujereado', 'Los esquiadores estrenan cinco baches nuevos.'],
  },
  {
    id: 'tren', region: 5, title: 'El último tren', place: 'la estación de Rabo Frío', deploy: 5, at: [658, 84],
    hook: 'Nueve toneladas de queso y seis rondas de espera.',
    brief: ['El último tren sale en la ronda siete con nueve toneladas de queso curado. Es toda la reserva nacional.', 'Protegedlo hasta entonces. Si perdemos ese vagón, el invierno va a ser muy largo y muy triste.'],
    map: estacion, crates: 0.35,
    foes: (c) => [army(c.foe, 1, c, facing(0, 0, [foe('bombardero', -8, -33, { ai: 'asalto' }), foe('husar', 8, -34, { ai: 'asalto' }), foe('ingeniero', 0, -36, { ai: 'asalto' }), foe('espia', 20, -30, { ai: 'normal' })]))],
    goals: [{ id: 'aguanta', kind: 'resistir', rounds: 6, text: 'Aguanta 6 rondas, hasta que salga el tren.' }, { id: 'tren', kind: 'proteger', tag: 'tren', text: 'Que no se pierda el vagón del queso.' }],
    triggers: () => [
      { when: { on: 'ronda', n: 3 }, run: [{ do: 'clima', weather: 'ventisca', wind: 4.5 }, say('cochinillo', 'Ventisca. El maquinista dice que así no arranca, y el enemigo dice que así mejor.'), { do: 'refuerzos', team: 1, pigs: drop([['asaltante', 6, 32], ['pirotecnico', -8, 33]]) }, look(0, 32)] },
      { when: { on: 'ronda', n: 5 }, run: [say('cochinillo', 'Vienen por las vías. Sin billete.'), { do: 'refuerzos', team: 1, pigs: drop([['husar', 38, 2], ['dinamitero', -38, 0]]) }, look(36, 0)] },
    ],
    challenge: { text: 'Que el vagón acabe con al menos el 60 % de la chapa.', ok: (l) => health(l, 'tren') >= 0.6 },
    talk: [['cochinillo', 'El vagón del queso es el del centro. Se huele. Tenéis minas y sacos en el andén.']],
    news: ['El queso llega con seis minutos de retraso', 'Es la primera vez que un tren sale con más agujeros que su mercancía.'],
  },
  {
    id: 'sabanon', region: 5, title: 'Operación Sabañón', place: 'el campo de Moncloska', deploy: 3, at: [716, 132],
    hook: 'Dos presos, tres rescatadores y un avión con prisa.',
    brief: ['Dos de los nuestros llevan un mes presos en Moncloska. Los usan de muñecos de nieve para entretener a la guardia.', 'Vais tres. Soltadlos y llevadlos a la loma del este, donde os recogerá un avión. No esperará mucho: tiene otro compromiso.'],
    map: campo, crates: 0,
    friends: () => [
      { cls: 'asaltante', name: 'Cabo Carámbano', x: -12, z: -21, yaw: Math.PI, captive: true, tag: 'preso', hp: 60 }, { cls: 'medico', name: 'Doña Escarcha', x: 1, z: -21, yaw: Math.PI, captive: true, tag: 'preso', hp: 60 },
    ],
    foes: (c) => [army(c.foe, 1, c, facing(-10, 20, [
      foe('francotirador', -19, -7, { ai: 'quieto' }), foe('ingeniero', -7, -4.6, { ai: 'guardia' }), foe('zapador', 6.6, -10, { ai: 'guardia' }), foe('recluta', -9, -18, { sleep: 5 }), foe('sanitario', -13, -14.6, { sleep: 6 }),
    ]))],
    goals: [{ id: 'presos', kind: 'rescatar', tag: 'preso', n: 2, text: 'Libera a los 2 presos.' }, { id: 'avion', kind: 'llegar', zone: 'avion', n: 3, text: 'Que lleguen 3 marranos al avión.', later: true }],
    triggers: () => [{
      when: { on: 'objetivo', id: 'presos' },
      run: [say('cochinillo', '¡Los tenemos! Ahora, a la loma del este. El piloto ya ha arrancado y no sabe frenar.'), { do: 'zona', id: 'avion', show: true }, { do: 'objetivo', id: 'avion' }, { do: 'refuerzos', team: 1, pigs: drop([['recluta', 6, 8], ['explorador', -16, 6]]) }, look(36, 6)],
    }],
    challenge: { text: 'Que vuelvan los cinco.', ok: (l) => l.b.pigs.filter((p) => l.b.teams[p.team]!.side === 0 && !p.dead && !p.captive).length >= 5 },
    talk: [['cochinillo', 'Los presos son los dos que no llevan zanahoria en la nariz.']],
    news: ['Los muñecos de nieve se han fugado', 'La guardia de Moncloska sigue buscando dos zanahorias.'],
  },
  {
    id: 'castillo', region: 5, title: 'El castillo de Fríoburgo', place: 'el castillo de Fríoburgo', deploy: 5, at: [802, 124], crates: 0.25,
    hook: 'Murallas de cuatro metros y un general con calefacción.',
    brief: ['El general {de} se ha encerrado en el castillo de Fríoburgo con calefacción, víveres y un piano. No piensa salir.', 'Entrad y convencedlo. Hay una puerta, hay una muralla y hay una pieza de artillería que se dejaron fuera. Escoged vosotros los modales.'],
    map: castillo, music: 'jefe',
    foes: (c) => [army(c.foe, 1, c, facing(0, 20, [
      foe('heroe', -4, -23.6, { ai: 'quieto', tag: 'general', hp: 130 }), foe('artillero', 6.6, -18.6, { inVehicle: 'nido', ai: 'guardia' }), foe('dinamitero', -3, -10.6, { ai: 'guardia' }), foe('pirotecnico', 4, -11, { ai: 'guardia' }), foe('espia', -11.6, -20, { ai: 'guardia' }), foe('cirujano', 1.6, -25.4, { ai: 'guardia' }),
    ]))],
    goals: [{ id: 'general', kind: 'eliminar', tag: 'general', text: 'Acaba con el general enemigo.' }],
    triggers: () => [{ when: { on: 'vida', tag: 'general', below: 0.55 }, run: [say('cochinillo', 'Ha dejado de tocar el piano. Está pidiendo ayuda.'), { do: 'refuerzos', team: 1, pigs: drop([['recluta', -6, 8], ['zapador', 8, 6]]) }, look(0, 7)] }],
    challenge: { text: 'Que la muralla siga entera.', ok: (l) => !l.wrecked.some((w) => w.tag === 'muralla') },
    talk: [['cochinillo', 'El general está en el patio, detrás del pozo. Con una mochila cohete la muralla es un escalón.']],
    news: ['Cae Fríoburgo; el piano, desafinado', 'El general enemigo se rinde con la condición de que alguien le devuelva las partituras.'],
  },
];
