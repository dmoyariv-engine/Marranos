import { TAU } from '../core/math';
import { MapBuilder, type Pt } from '../maps/builder';
import { Surf } from '../sim/terrain';
import { army, drop, facing, foe, look, say, type MissionDef } from './kit';

// ── 11 · Sin novedad en la pocilga ───────────────────────────────────────────

const zigzag = (z: number, amp: number): Pt[] => Array.from({ length: 13 }, (_, i) => [-48 + i * 8, z + (i % 2 ? amp : -amp)] as const);
const NUESTRA = zigzag(27, 1.8), SUYA = zigzag(-20, 1.8);
const trincheras = () => {
  const m = new MapBuilder({ id: 'c11', name: 'Tierra de Nadie', size: 104, biome: 'montana', sky: 'nublado', weather: 'lluvia', wind: 2 });
  m.base(3.4).hills(0.9, 20).hill(-34, -40, 16, 3).hill(30, -42, 17, 3.4)
    .trench(NUESTRA, 1.6, 1.7).trench(SUYA, 1.6, 1.7).trench([[-16, 28], [-14, 38], [-4, 42]], 1.4, 1.6).trench([[16, -21], [13, -31], [2, -36]], 1.4, 1.6);
  // Rampas: de una trinchera hay que poder salir.
  for (const [x, z] of [[-36, 27], [-20, 27], [-4, 27], [12, 27], [28, 27], [-36, -20], [-20, -20], [-4, -20], [12, -20], [28, -20]] as const) m.flat(x, z, 0.8, m.t.heightAt(x, z + (z > 0 ? -5 : 5)), 4.2);
  for (let i = 0; i < 26; i++) { const a = m.rng.range(-46, 46), z = m.rng.range(-12, 20); m.scar(a, z, m.rng.range(1.8, 3.6)); }
  m.finish().paint(Surf.Barro, (x, z) => z > -15 && z < 22 && m.noise.fbm(x * 0.07, z * 0.07, 3) > -0.12);
  m.put('bunker', 2, -29, 0).put('tienda', -10, -33, 0.3).put('tienda', 14, -36, -0.4).put('cajas', 6.4, -30).put('tienda', -9, 38, 0.2).put('tienda_medica', 6, 38, 0.1).put('cajas', -2, 36).put('bandera', 2, -34).put('bandera', -13, 42)
    .row('alambrada', -44, 15, -22, 13.6, { skip: [4] }).row('alambrada', -10, 14, 12, 15, { skip: [5] }).row('alambrada', 22, 14, 44, 15.4, { skip: [3] })
    .row('alambrada', -42, -11, -18, -10, { skip: [3] }).row('alambrada', -6, -10.4, 16, -11, { skip: [6] }).row('alambrada', 24, -11, 44, -10, { skip: [2] })
    .put('sacos', -8, 23.4, 0).put('sacos', 8, 23.8, 0).put('sacos', 24, 23.6, 0).put('sacos', -24, 23.6, 0).put('sacos', -8, -16.4, 0).put('sacos', 8, -16.2, 0).put('sacos', 24, -16.6, 0).put('sacos', -24, -16.6, 0)
    .put('ruina', -22, 2, 0.4).put('ruina', 26, -1, 1.2).put('erizo', -4, 5).put('erizo', 9, 1).put('erizo', -34, 6).put('erizo', 38, 7).put('carro', 14, 7, 0.9);
  for (const [x, z] of [[-38, 0], [-29, 9], [-14, -4], [-1, 11], [4, -5], [18, 10], [33, -6], [42, 2], [-44, 12], [30, 11]] as const) m.put('arbol_quemado', x, z);
  return m.vehicle('nido', -16, -17.4, Math.PI, 'nido')
    .crate('arma', -22, 5, { weapon: 'mortero', amount: 3 }).crate('arma', 27.6, 1.6, { weapon: 'racimo', amount: 3 }).crate('comida', -10, 41, { amount: 50 }).crate('arma', 1, 3, { weapon: 'petardazo' }).crate('medalla', 3, -40)
    .minefield(0, 2, 44, 7, 15)
    .spawn(0, [[-16, 25.4], [0, 25.4], [16, 25.4], [-8, 28.6], [8, 28.6]], [0, -20]).nature(20, 10, 12, (_x, z) => z > 32 || z < -30).build();
};

// ── 12 · El paso del Codillo ─────────────────────────────────────────────────

const PASO: Pt[] = [[-12, 60], [-14, 42], [-22, 24], [-6, 10], [12, 2], [14, -14], [-4, -24], [-10, -38], [2, -60]];
const paso = () => {
  const m = new MapBuilder({ id: 'c12', name: 'Paso del Codillo', size: 112, biome: 'montana', sky: 'manana', wind: 2.4 });
  m.base(13).hills(3, 24).ridges(6, 26).valley(PASO, 5.4, 2.4, 6.4, 2.3)
    // Cornisas de los tiradores
    .flat(-31, 8, 3, 12.5, 3).flat(22, 14, 3, 11.8, 3).flat(1, -12, 2.6, 12.4, 2.4).flat(9, -32, 3, 13, 3);
  m.finish().paint(Surf.Barro, (x, z) => MapBuilder.away(PASO, x, z) < 3.4 && m.noise.fbm(x * 0.09, z * 0.09, 2) > -0.05);
  return m.put('sacos', -29, 9.6, -0.6).put('sacos', 20.4, 12.2, 0.6).put('sacos', 2.8, -10.4, 0.7).put('sacos', 7, -30.4, -0.6)
    .row('alambrada', -20, 29, -12.4, 32, { skip: [1] }).row('alambrada', -4, 14.6, -8, 6, { skip: [2] }).row('alambrada', 10, -9.6, 19, -8, { skip: [0] }).put('erizo', -17, 36).put('erizo', 3, 5).put('erizo', 13, -4).put('erizo', -7, -29)
    .put('carro', -18, 20, 0.7).put('carro', 11, -16, 2).put('roca_l', -24, 21).put('roca_m', -9, 11).put('roca_m', 5, 7).put('roca_l', 15, 4).put('roca_m', 15, -13).put('roca_l', 5, -21).put('roca_m', -8, -25).put('fardo', -14, 26).put('cajas', 9, 0.6).put('barril', 1, 7).put('barril', 8, -20)
    .put('casa_madera', -8, -45, 0.3).put('bandera', 0, -48).put('cartel', -9, 44, 0)
    .zone('salida', -2, -47, 5.5, 'La salida').zone('desfiladero', 14, -8, 8, '', false)
    .crate('comida', -23, 26, { amount: 50 }).crate('arma', 16, -10, { weapon: 'mochila', amount: 2 }).crate('arma', -9, 7, { weapon: 'camuflaje', amount: 2 }).crate('medalla', -31, 8)
    .minefield(-17, 27, 4, 7, 5).minefield(13, -8, 4, 6, 5).minefield(-7, -32, 3, 5, 3)
    .squad(0, -13, 47, 5, 2.8, [-22, 24]).nature(34, 14, 12, (x, z) => MapBuilder.away(PASO, x, z) > 8).build();
};

// ── 13 · Ocho días de barro ──────────────────────────────────────────────────

const fortin = () => {
  const m = new MapBuilder({ id: 'c13', name: 'Fortín Chapoteo', size: 92, biome: 'montana', sky: 'tormenta', weather: 'lluvia', wind: 3 });
  m.base(2.2).hills(1.4, 22).plateau(0, 0, 11, 5.4, 8).ridges(4, 24, 30).lake(-21, 13, 5, 1.2).lake(20, -14, 5.4, 1.2).lake(16, 21, 4, 1.1);
  m.finish().paint(Surf.Barro, (x, z, h) => h < 4.6 && Math.hypot(x, z) < 34 && m.noise.fbm(x * 0.06, z * 0.06, 3) > -0.2);
  // Anillo de sacos con cuatro entradas
  for (let i = 0; i < 24; i++) { if (i % 6 === 0) continue; const a = (i / 24) * TAU, r = 9.4; m.put('sacos', Math.sin(a) * r, Math.cos(a) * r, a); }
  return m.put('bunker', 0, 0, 0.3).put('tienda_medica', -5, 3.4, 1).put('cajas', 4.4, 3).put('cajas', 5, -3, 0.5).put('bandera', 1.4, 3.6).put('barril', -3, -6.4)
    .vehicle('nido', 5.8, -6, -0.6, 'nuestro')
    .row('alambrada', -8, -17, 6, -18).row('alambrada', -9, 18, 5, 17.4).row('alambrada', 18, -6, 18, 6).put('erizo', -17, -4).put('erizo', -16, 4).put('erizo', 14, 13)
    .put('ruina', -24, -12, 0.6).put('ruina', 24, 8, 1.9).put('ruina', 4, 28, 0.2).put('carro', -12, -24, 1).put('roca_l', 13, -27).put('roca_l', -28, 24).put('casa_madera', 30, -26, 0.4)
    .crate('arma', 3, -4.6, { weapon: 'mina', amount: 4 }).crate('arma', -5.6, -3, { weapon: 'mina_saltarina', amount: 3 }).crate('arma', 3, 5.4, { weapon: 'pala', amount: 6 }).crate('comida', -1.6, 5.8, { amount: 75 }).crate('arma', -26, -10, { weapon: 'lluvia', amount: 1 }).crate('medalla', 27, 10)
    .spawn(0, [[-4, -3], [3.4, 1], [0, 4.6], [-6.4, 0.4], [2, -6.6]], [0, -40]).nature(22, 16, 14, (x, z) => Math.hypot(x, z) > 19).build();
};

// ── 14 · Operación Croqueta ──────────────────────────────────────────────────

const base = () => new MapBuilder({ id: 'c14', name: 'Estación Croqueta', size: 96, biome: 'montana', sky: 'noche', wind: 1.4 })
  .base(3).hills(2, 26).ridges(6, 28, 32).plateau(20, -22, 7, 9, 7).flatBox(-6, -14, 15, 11, 0, 4, 5).flat(-26, 34, 6, 3)
  .road([[-40, 48], [-26, 34], [-14, 18], [-7, 2], [-6, -10]], 1.8).road([[2, -12], [10, -10], [16, -16], [20, -21]], 1.6)
  .pen('alambrada', -6, -14, 15, 11, { s: [5], e: [4], o: [7] })
  .put('antena', 20, -23, 0, { tag: 'antena' }).put('sacos', 17, -18.4, 0.5).put('sacos', 23.4, -19, -0.6).put('barril', 22.4, -25)
  .put('almacen', -13, -19, 0).put('generador', -15.4, -13.6, 1.57, { tag: 'generador' }).put('barril', -17.8, -14).put('casa_madera', 0, -20.6, 0).put('tienda', 4.4, -14, 1.2).put('tienda', 5, -9, 1.4).put('cajas', -8, -9, 0.2).put('cajas', -9.4, -8.4, 0.6).put('torre_vigia', -18, -5.6, 0).put('torre_vigia', 6.6, -22.4, 0)
  .put('carro', -5, 8, 0.6).put('roca_l', -20, 9).put('roca_l', 12, 6).put('ruina', -30, -4, 0.8)
  .crate('arma', -30, 27, { weapon: 'tnt', amount: 2 }).crate('arma', -20, 26, { weapon: 'camuflaje', amount: 3 }).crate('comida', 13, 2, { amount: 50 }).crate('arma', -32, -7, { weapon: 'dardo_siesta', amount: 2 }).crate('medalla', 2, -24)
  .spawn(0, [[-26, 34], [-29, 36], [-24, 37.4]], [-6, -14]).forest('pino', -24, 14, 12, 18, 3).forest('pino', 16, 18, 13, 18, 3).forest('pino', -36, -20, 8, 9, 3).nature(24, 20, 12).build();

// ── 15 · La Gorda ────────────────────────────────────────────────────────────

/** Van justas de munición: solo proyectil corriente y un par de caprichos. */
const GORDA = { hp: 100, inv: { obus_largo: 3, obus_media: 0, obus_fuego: 0, obus_choque: 0 } };
const cresta = () => new MapBuilder({ id: 'c15', name: 'Valle de la Gorda', size: 112, biome: 'montana', sky: 'mediodia', wind: 2.2 })
  .base(3).hills(1.8, 26).each((h, x, z) => h + 9 * Math.max(0, Math.min(1, (-z - 12) / 18)) + (z < -34 ? (-z - 34) * 0.25 : 0) + 0.8 * Math.sin(x * 0.2))
  .flat(-26, -31, 5, 12.4, 5).flat(2, -34, 5, 13, 5).flat(29, -30, 5, 12.2, 5).flatBox(-2, 15, 20, 8, 0, 3.2, 6).flat(0, 44, 6, 3)
  .road([[0, 56], [0, 42], [-2, 24], [-2, 8], [-14, -6], [-22, -20], [-26, -27]], 2).road([[-2, 10], [14, -4], [26, -16], [29, -26]], 1.8)
  .put('casa_madera', -14, 19, 0.1, { tag: 'pueblo' }).put('casa_ladrillo', 8, 20, -0.1, { tag: 'pueblo' }).put('granero', 17, 11, 1.5, { tag: 'pueblo' }).put('casa_madera', -15, 9, 1.6, { tag: 'pueblo' }).put('ermita', 24, 22, 0.2).put('pozo', -3.4, 14.4).put('carro', 4, 12, 0.7).put('fardo', 12, 15).put('fardo', 13.4, 15.6).put('huerto', -20.4, 15, 0)
  .vehicle('artilleria', -26, -31, Math.PI, 'gorda', GORDA).vehicle('artilleria', 2, -34, Math.PI, 'gorda', GORDA).vehicle('artilleria', 29, -30, Math.PI, 'gorda', GORDA)
  .put('sacos', -28.4, -27.6, 0).put('sacos', -23.6, -27.4, 0).put('sacos', -0.6, -30.4, 0).put('sacos', 4.8, -30.4, 0).put('sacos', 26.6, -26.6, 0).put('sacos', 31.6, -26.8, 0).put('cajas', -30.6, -33).put('cajas', 6.4, -36).put('cajas', 33, -32).put('barril', -22, -34).put('barril', -2, -37.6).put('barril', 25, -33)
  .put('roca_l', -14, -13).put('roca_l', 8, -14).put('roca_l', 20, -11).put('ruina', -4, -12, 0.1).put('ruina', 34, -8, 0.9).row('muro', -34, -8, -26, -10).put('erizo', -20, -14).put('erizo', 16, -18)
  .crate('arma', -34, -4, { weapon: 'precision', amount: 3 }).crate('arma', 36, -4, { weapon: 'mochila', amount: 2 }).crate('comida', 21, 17, { amount: 75 }).crate('comida', -18, 12, { amount: 50 }).crate('medalla', 2, -48)
  .minefield(-20, -17, 5, 4, 4).minefield(26, -17, 4, 4, 4)
  .squad(0, 0, 44, 5, 3.4, [0, 0]).forest('pino', -36, 20, 10, 13, 3).forest('pino', 40, 4, 9, 11, 3).nature(40, 26, 20).build();

export const REGION3: MissionDef[] = [
  {
    id: 'trincheras', region: 3, title: 'Sin novedad en la pocilga', place: 'la tierra de nadie', deploy: 5, at: [556, 246],
    hook: 'Once meses de trinchera y cuarenta centímetros ganados.',
    brief: ['Llevamos once meses en esta trinchera. En todo ese tiempo el frente se ha movido cuarenta centímetros, y fue por un corrimiento de tierras.', 'Hoy se acaba. Cruzad la tierra de nadie, que enseguida veréis por qué no la quiere nadie, y echad a las tropas {de} de la trinchera de enfrente.'],
    map: trincheras,
    foes: (c) => [army(c.foe, 1, c, facing(0, 26, [
      foe('artillero', -16, -17.4, { inVehicle: 'nido', ai: 'guardia' }), foe('recluta', 0, -20.6, { ai: 'guardia' }), foe('francotirador', 16, -20.4, { ai: 'guardia' }), foe('zapador', -8, -21, { ai: 'normal' }), foe('sanitario', 9, -21.6, { ai: 'normal' }), foe('paracaidista', 26, -21, { sleep: 4 }),
    ]))],
    goals: [{ id: 'todos', kind: 'eliminar', text: 'Echa al enemigo de su trinchera.' }],
    triggers: () => [{ when: { on: 'ronda', n: 5 }, run: [say('cochinillo', 'Ha llegado el correo. Son facturas. Seguid atacando.')] }],
    challenge: { text: 'Acaba con dos de los tuyos dentro de la trinchera enemiga.', ok: (l) => l.b.pigs.filter((p) => !p.dead && !p.captive && l.b.teams[p.team]!.side === 0 && MapBuilder.away(SUYA, p.pos.x, p.pos.z) < 2.2).length >= 2 },
    talk: [['cochinillo', 'Agachados en la trinchera no os dan. El problema es salir, claro.'], ['cochinillo', 'En la tierra de nadie hay cajas de la ofensiva anterior. Y minas de la anterior a esa.']],
    news: ['El frente avanza cuarenta y siete metros', 'Es el mayor progreso del siglo. Los mapas nuevos salen el lunes.'],
  },
  {
    id: 'codillo', region: 3, title: 'El paso del Codillo', place: 'el paso del Codillo', deploy: 5, turnTime: 22, at: [456, 254],
    hook: 'Un desfiladero, cuatro tiradores y mucha prisa.',
    brief: ['El paso del Codillo es el único camino al otro valle. Lo vigilan cuatro tiradores que nunca han fallado un blanco, y esta vez el blanco sois vosotros.', 'Que lleguen tres al final del desfiladero. No hace falta ganar a nadie. Hace falta correr.'],
    map: paso, crates: 0,
    foes: (c) => [army(c.foe, 1, c, facing(-10, 30, [foe('francotirador', -31, 8, { ai: 'quieto' }), foe('explorador', 22, 14, { ai: 'quieto' }), foe('francotirador', 1, -12, { ai: 'quieto' }), foe('explorador', 9, -32, { ai: 'quieto' })]))],
    goals: [{ id: 'salida', kind: 'llegar', zone: 'salida', n: 3, text: 'Que lleguen 3 marranos a la salida.' }],
    triggers: () => [{
      when: { on: 'zona', zone: 'desfiladero', side: 0 },
      run: [say('cochinillo', '¡Han dinamitado la ladera! Corred. No, para el otro lado.'), { do: 'explosion', x: 8, z: 3, r: 5, dmg: 25 }, { do: 'explosion', x: 18, z: -2, r: 4.5, dmg: 20 }, { do: 'explosion', x: 6, z: -18, r: 4.5, dmg: 20 }, look(12, -4)],
    }],
    challenge: { text: 'Cruza sin tumbar a ningún enemigo.', ok: (l) => l.kills(0).length === 0 },
    talk: [['cochinillo', 'Turnos cortos, zancadas largas. De roca en roca, y que no os vean dos seguidos.']],
    news: ['Tres marranos y un récord de los mil metros', 'El comité olímpico pregunta si los disparos de salida eran necesarios.'],
  },
  {
    id: 'barro', region: 3, title: 'Ocho días de barro', place: 'el fortín Chapoteo', deploy: 5, at: [352, 218],
    hook: 'Rodeados por todas partes, que es una ventaja.',
    brief: ['Estáis rodeados. Lo bueno de estar rodeado es que se puede disparar en cualquier dirección.', 'El relevo llega en la ronda ocho. Aguantad el fortín hasta entonces. Tenéis minas, una pala y un nido de ametralladoras casi sin estrenar.'],
    map: fortin, crates: 0.35,
    foes: (c) => [army(c.foe, 1, c, facing(0, 0, [foe('artillero', -4, -33, { ai: 'asalto' }), foe('zapador', 6, -34, { ai: 'asalto' }), foe('recluta', -14, -30, { ai: 'asalto' })]))],
    goals: [{ id: 'aguanta', kind: 'resistir', rounds: 7, text: 'Aguanta 7 rondas en el fortín.' }],
    triggers: () => [
      { when: { on: 'ronda', n: 3 }, run: [say('cochinillo', 'Vienen por el este. Lo sé porque el sol no hace ese ruido.'), { do: 'refuerzos', team: 1, pigs: drop([['asaltante', 31, 2], ['artillero', 29, 12]]) }, look(30, 6)] },
      { when: { on: 'ronda', n: 4 }, run: [say('cochinillo', 'Ahora por el sur. Se están turnando, qué organizados.'), { do: 'refuerzos', team: 1, pigs: drop([['bombardero', -4, 32], ['recluta', 6, 33]]) }, look(0, 32)] },
      { when: { on: 'ronda', n: 6 }, run: [say('cochinillo', 'La última oleada. Eso dicen siempre, pero esta vez me lo creo.'), { do: 'refuerzos', team: 1, pigs: drop([['asaltante', -30, 0], ['francotirador', -28, -14], ['zapador', -27, 10]]) }, look(-28, 0)] },
    ],
    challenge: { text: 'No dejes ni uno: acaba con los diez antes de que llegue el relevo.', ok: (l) => l.b.pigs.filter((p) => l.b.teams[p.team]!.side === 1).length >= 10 && l.b.sideAlive(1).length === 0 },
    talk: [['cochinillo', 'Primero las cajas, que estáis en el sitio y son vuestras. Luego, que pasen.']],
    news: ['El fortín aguanta; las botas, no', 'La guarnición sale del barro con honores y sin zapatos.'],
  },
  {
    id: 'croqueta', region: 3, title: 'Operación Croqueta', place: 'la estación Croqueta', deploy: 3, at: [410, 130],
    hook: 'De noche, tres marranos y cero ruido.',
    brief: ['Misión nocturna para tres marranos con buena vista y poca conversación.', 'Volad la antena y el generador. Si la antena sigue en pie en la ronda seis, pedirán refuerzos por radio y se los van a mandar. Sin generador se quedan a oscuras y disparan fatal.'],
    map: base, crates: 0, music: 'batalla:montana',
    foes: (c) => [army(c.foe, 1, c, [
      foe('recluta', -17.8, -5.4, { ai: 'quieto' }), foe('explorador', 20.6, -18.6, { ai: 'guardia' }), foe('zapador', -11.6, -12, { ai: 'guardia' }), foe('artillero', 2, -10, { ai: 'guardia' }), foe('recluta', -4, -16, { sleep: 4 }), foe('sanitario', 3, -17.4, { sleep: 5 }),
    ])],
    goals: [{ id: 'antena', kind: 'destruir', tag: 'antena', text: 'Destruye la antena.' }, { id: 'generador', kind: 'destruir', tag: 'generador', text: 'Destruye el generador.' }],
    triggers: () => [
      { when: { on: 'destruido', tag: 'generador' }, run: [say('cochinillo', 'Se han quedado a oscuras. Alguien pregunta por las velas y nadie contesta.'), { do: 'fn', fn: (b) => { b.teams[1]!.difficulty = 0; } }] },
      { when: { on: 'destruido', tag: 'antena' }, run: [say('cochinillo', 'Antena fuera. A partir de ahora, que llamen a gritos.')] },
      { when: { on: 'si', fn: (b) => b.round >= 6 && b.structures.some((s) => s.tag === 'antena' && !s.dead) }, run: [say('cochinillo', 'Han pedido refuerzos. Y a estos sí les hacen caso.'), { do: 'refuerzos', team: 1, pigs: drop([['asaltante', 4, 10], ['bombardero', -12, 4]], { tag: 'refuerzo' }) }, look(-4, 6)] },
    ],
    challenge: { text: 'Que no les dé tiempo a pedir refuerzos.', ok: (l) => !l.b.pigs.some((p) => p.tag === 'refuerzo') },
    talk: [['cochinillo', 'Dos de los suyos duermen en la caseta. No tengáis la descortesía de despertarlos.']],
    news: ['Apagón general en la estación Croqueta', 'La compañía eléctrica culpa a los pájaros. Los pájaros piden abogado.'],
  },
  {
    id: 'gorda', region: 3, title: 'La Gorda', place: 'el valle de la Gorda', deploy: 5, at: [528, 140],
    hook: 'Tres cañones enormes y un solo mote.',
    brief: ['La Gorda es un cañón. Bueno, son tres, pero el nombre ya estaba puesto.', 'Nos está bombardeando el pueblo desde la cresta. Subid y calladla. Si alguno sabe usarla, que no se corte.'],
    map: cresta, crates: 0.25,
    foes: (c) => [army(c.foe, 1, c, facing(0, 20, [
      foe('artillero', 2, -34, { inVehicle: 'gorda' }), foe('artillero', -26, -31, { inVehicle: 'gorda', sleep: 3 }), foe('artillero', 29, -30, { inVehicle: 'gorda', sleep: 6 }), foe('zapador', -20, -24, { ai: 'guardia' }), foe('recluta', 25, -23, { ai: 'guardia' }), foe('sanitario', -5, -31, { ai: 'guardia' }),
    ]))],
    goals: [{ id: 'gorda', kind: 'destruir', tag: 'gorda', n: 3, text: 'Destruye las 3 piezas de artillería.' }],
    triggers: () => [{ when: { on: 'si', fn: (b) => b.vehicles.filter((v) => v.tag === 'gorda' && v.dead).length >= 2 }, run: [say('cochinillo', 'Dos calladas. La tercera ya no se siente tan gorda.')] }],
    challenge: { text: 'Que no caiga ninguna casa del pueblo.', ok: (l) => l.b.structures.every((s) => s.tag !== 'pueblo' || !s.dead) },
    talk: [['cochinillo', 'Cada pieza llega a todo el valle, pero de cerca no saben qué hacer y van justas de obuses. Subid pegados a las rocas y separaos.']],
    news: ['La Gorda está a dieta', 'El pueblo entero duerme la siesta por primera vez desde marzo.'],
  },
];
