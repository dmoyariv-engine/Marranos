import { MapBuilder } from '../maps/builder';
import type { Battle } from '../sim/battle';
import { army, drop, facing, foe, look, say, type MissionDef } from './kit';

// ── 1 · El aperitivo ─────────────────────────────────────────────────────────

const era = () => new MapBuilder({ id: 'c01', name: 'Era del Tío Cebo', size: 72, biome: 'dehesa', sky: 'manana', wind: 1 })
  .base(2.6).hills(1.5, 30).hill(24, -24, 15, 3.4).hill(-26, 24, 13, 2.2).hill(-24, -20, 12, 1.6)
  .flat(5, -9, 9, 3.1, 5).flat(-13, 19, 7, 2.8).flat(-16, -8, 6, 3).flat(20, 8, 5, 2.7)
  .road([[-36, 27], [-14, 18], [-4, 6], [4, -6], [16, -18], [36, -26]], 2)
  // La merienda
  .put('carro', 9.5, -11, 0.5).put('cajas', 5.2, -9.6, 0.3).put('fardo', 2.6, -12.4, 0.2).put('fardo', 3.9, -13, 1).put('fardo', 7.6, -5.8, 0.6)
  .put('barril', 7.4, -13.6).put('barril', 8.4, -14.1).put('barril', 1, -6.4).put('tienda', 12.6, -16, 0.7)
  // El cortijo
  .put('casa_blanca', -16, -9, 0.15).put('pozo', -10.5, -4).put('huerto', -18.5, -1.5, 0.1).put('huerto', -15, -1.5, 0.1).pen('valla', -17, -1.5, 5, 3, { e: [0] })
  .put('granero', 21, 9, -0.35).put('fardo', 16.5, 11).put('fardo', 17.2, 12.4).put('espantapajaros', 12, 15).put('espantapajaros', 27, 0)
  .row('muro', -9, 13, -1, 16).row('muro', -3, 0, -7, -8).row('muro', 13, 0, 13, -6).put('sacos', 1.5, -1.6, 0.5)
  .crate('arma', -5, -1, { weapon: 'racimo', amount: 2 }).crate('arma', 14.5, 5, { weapon: 'bazuca', amount: 2 }).crate('comida', -10.6, -6.5, { amount: 25 })
  .squad(0, -13, 19, 5, 3.6, [5, -9])
  .nature(34, 22, 14).build();

// ── 2 · El puente de la Morcilla ─────────────────────────────────────────────

const rio = () => new MapBuilder({ id: 'c02', name: 'Río Morcilla', size: 80, biome: 'dehesa', sky: 'manana', wind: 1.4 })
  .base(3).hills(2, 28).hill(27, -22, 15, 4.5).hill(-26, -24, 14, 3).hill(24, 26, 12, 2.4)
  .river([[6, -60], [2, -28], [-3, -10], [0, 2], [5, 16], [-2, 34], [-6, 60]], 4.4, 2.6)
  .flat(-24, 8, 8, 3.2).flat(22, -2, 8, 3.4).flat(13, 20, 5, 3)
  .road([[-40, 12], [-24, 7], [-9, 2], [9, 2], [22, -2], [40, -8]], 2)
  .bridge(-8.6, 2, 8.6, 2, 'puente', 'puente')
  .put('molino', 14.5, 21, 0.4).put('casa_paja', 22, -9.5, 0.1).put('casa_madera', 29, -4, 1.5).put('carro', 17, -5, 0.6)
  .put('sacos', 11.5, 0, 1.57).put('sacos', 11.5, 4.4, 1.57).put('barril', 12.6, -1.6).put('barril', 26, 2).put('fardo', 19, 4).put('fardo', 20.4, 3.4).put('cartel', 9.8, 4.6, -1.57)
  .row('muro', -14, -4, -11, -11).row('muro', -14, 9, -11, 15).put('roca_m', -8.8, -6).put('roca_m', -8.6, 9).put('casa_paja', -30, 0, 0.6).put('pozo', -20, 1)
  .put('torre_vigia', 29, -21, 0.3)
  .crate('arma', -10, -14, { weapon: 'mortero', amount: 2 }).crate('arma', 12, 27, { weapon: 'tnt' }).crate('comida', 24, 6, { amount: 50 }).crate('medalla', 29, -21, { y: 9.5 })
  .squad(0, -24, 8, 5, 4, [10, 2])
  .forest('encina', -27, -19, 10, 14).nature(26, 24, 14).build();

// ── 3 · La siesta del guarda ─────────────────────────────────────────────────

const cortijo = () => new MapBuilder({ id: 'c03', name: 'Cortijo de Duermevela', size: 96, biome: 'dehesa', sky: 'mediodia', wind: 0.8 })
  .base(3).hills(2.2, 32).hill(-30, -26, 18, 4).hill(34, 10, 14, 3.5)
  .flatBox(4, -26, 16, 12, 0, 4.2, 6).flat(-4, 37, 8, 3).flat(-26, 12, 5)
  .road([[-6, 48], [-4, 36], [6, 22], [-2, 8], [4, -8], [4, -18]], 1.8)
  // El recinto
  .pen('muro', 4, -26, 15, 11, { s: [4, 5], e: [3], o: [6] })
  .put('granero', 5, -31, 0).put('casa_blanca', -5.5, -25, 1.57).put('ermita', 34, -30, 0.5).put('pozo', 5, -22).put('fardo', 13, -20).put('fardo', 14.4, -20.6).put('carro', 13.5, -28, 1.4).put('huerto', 15, -33, 0)
  // Cinco hamacas bien repartidas
  .put('fardo', -8, -15.6, 0.3).put('tienda', 10, -11.5, 0.2).put('sacos', -3, 4, 0.2).put('sacos', 15, 6, -0.4).put('torre_vigia', -16, -8, 0.4)
  .row('alambrada', -16, 13, -6, 12).row('alambrada', 2, 13, 14, 14).row('muro', -26, 6, -20, 3).put('casa_paja', -27, 13, 0.4).put('espantapajaros', 24, 20)
  .minefield(-1, 17, 17, 3.4, 13).minefield(4, -2, 14, 4, 9).minefield(-22, -10, 7, 7, 6).mine(-1, -15.5).mine(7.4, -14.4)
  .crate('arma', -30, 8, { weapon: 'dardo_siesta', amount: 2 }).crate('arma', 27, 2, { weapon: 'mochila', amount: 1 }).crate('medalla', -34, -28)
  .zone('granero', 5, -26, 4.6, 'El granero')
  .squad(0, -4, 37, 5, 4, [4, -26])
  .forest('olivo', 26, 27, 12, 16, 4).forest('encina', -30, 28, 11, 12).nature(24, 20, 12).build();
const wake = (b: Battle): void => { for (const p of b.pigs) if (!p.dead && p.sleep > 0 && b.teams[p.team]!.side !== 0) { p.sleep = 0; b.emit({ t: 'estado', pig: p.id, s: 'despierta' }); } };
const QUIET = new Set(['bayoneta', 'pezunazo', 'cuchillo', 'sable', 'picana', 'dardo_siesta', 'dardo_medico', 'cura', 'pala', 'sacos', 'mochila', 'camuflaje', 'carterista', 'bocata', 'pasar', 'mina', 'mina_saltarina', 'siesta', 'queso', 'caldo']);
const noisy = (b: Battle): boolean => b.mines.some((m) => m.dead) || (!!b.lastShot && !QUIET.has(b.lastShot.weapon)) || b.pigs.some((p) => b.teams[p.team]!.side === 1 && !p.dead && p.sleep === 0);

// ── 4 · Se ha perdido un cocinero ────────────────────────────────────────────

const olivar = () => new MapBuilder({ id: 'c04', name: 'Olivar de Pringue', size: 88, biome: 'dehesa', sky: 'nublado', wind: 1.6 })
  .base(2.8).hills(2, 27).hill(0, -4, 21, 3.2).hill(32, 26, 14, 4).hill(-32, -28, 14, 4)
  .flat(0, -4, 8, 6, 5).flat(-28, 27, 8, 3).flat(25, -22, 6)
  .road([[-44, 34], [-28, 26], [-12, 14], [-3, 4]], 1.8).road([[3, -8], [12, -16], [25, -22], [44, -30]], 1.8)
  // El campamento
  .put('jaula', 0, -5, 0.2).put('tienda', -5.6, -8, 0.7).put('tienda', 5.6, -8.6, -0.5).put('cajas', 3.6, -1.6, 0.4).put('barril', 6.6, -2.6).put('barril', -6.6, -3.4).put('fardo', -3.4, -10.6)
  .put('sacos', -4.6, 2.6, 0.5).put('sacos', 3.8, 3, -0.4).put('sacos', 8.6, -6, 1.4).put('bandera', 1.8, -10)
  .put('casa_ladrillo', 26, -23, 0.5).put('carro', 20, -18, 1).put('casa_paja', -30, -8, 0.3).put('pozo', -24, -4)
  .row('muro', -20, 12, -14, 18).row('muro', 14, 10, 20, 5).row('muro', -14, -16, -8, -20)
  .crate('arma', -31, -4, { weapon: 'escopeta', amount: 4 }).crate('arma', 20, 15, { weapon: 'racimo', amount: 2 }).crate('comida', 26, -17, { amount: 50 })
  .minefield(12, -14, 6, 5, 4).squad(0, -28, 27, 5, 4, [0, -4])
  .forest('olivo', -14, 2, 9, 11, 4.4).forest('olivo', 17, 0, 10, 13, 4.4).forest('olivo', 2, 24, 14, 20, 4.4).forest('olivo', -6, -28, 13, 16, 4.4).nature(16, 20, 12).build();

// ── 5 · El polvorín de Don Gorrino ───────────────────────────────────────────

const cerro = () => new MapBuilder({ id: 'c05', name: 'Cerro de la Ermita', size: 88, biome: 'dehesa', sky: 'tarde', wind: 1.8 })
  .base(2.6).hills(2, 30).plateau(6, -12, 17, 7.4, 9).hill(-32, 0, 14, 3).hill(30, 28, 13, 2.6)
  .flat(-24, 30, 7, 3).flat(6, -20, 8, 8, 4).flat(28, -26, 5)
  .road([[-44, 34], [-24, 29], [-8, 20], [0, 8], [4, -4], [5, -14]], 1.9)
  .put('ermita', 7, -21, 0).put('cipres', 0.4, -16.4).put('cipres', 13.6, -16.4).put('cipres', 0.4, -25).put('cipres', 13.6, -25)
  .put('polvorin', -10.5, -10, 0.5, { tag: 'polvorin' }).put('polvorin', 20.5, -8, -0.4, { tag: 'polvorin' }).put('polvorin', 6, 1.5, 0.1, { tag: 'polvorin' })
  .row('sacos', -13, -6.4, -7.6, -6.4).put('sacos', 2.6, 3.4, 0.4).put('sacos', 9.6, 3.2, -0.4).row('sacos', 17.4, -4, 23, -4.6).put('barril', -13.6, -11).put('cajas', 23.4, -10, 0.4)
  .put('casa_blanca', -28, -14, 0.4).put('granero', 27, 14, 0.8).put('fardo', 21, 14).put('fardo', 20, 12.6).row('muro', -20, 12, -14, 9).row('muro', 12, 18, 18, 21).put('roca_l', -4, 12)
  .vehicle('nido', 11, -7.4, Math.PI, 'nido')
  .crate('arma', -29, -7, { weapon: 'bazuca', amount: 2 }).crate('arma', 30, 9, { weapon: 'mortero', amount: 2 }).crate('comida', -18, 6, { amount: 50 }).crate('medalla', 28, -27)
  .minefield(0, 14, 7, 4, 5).squad(0, -24, 30, 5, 4, [6, -8])
  .forest('encina', -34, 18, 8, 9).forest(['encina', 'olivo'], 32, -10, 9, 11).nature(24, 20, 14).build();

export const REGION1: MissionDef[] = [
  {
    id: 'aperitivo', region: 1, title: 'El aperitivo', place: 'la era del Tío Cebo', deploy: 5, at: [118, 452],
    hook: 'Tres reclutas enemigos meriendan en nuestra era.',
    brief: ['Una patrulla {de} se ha sentado a merendar en la era del Tío Cebo sin pedir permiso.', 'Son tres y llevan una tortilla. Quiero que no quede ninguno en pie. La tortilla, si puede ser, entera.'],
    map: era, crates: 0.1,
    foes: (c) => [army(c.foe, 1, c, facing(-13, 19, [foe('recluta', 6.6, -11.4, { ai: 'quieto', hp: 40 }), foe('recluta', 2.6, -8.6, { ai: 'guardia', hp: 40 }), foe('recluta', 13.4, -10.4, { ai: 'guardia', hp: 45 })]))],
    goals: [{ id: 'todos', kind: 'eliminar', text: 'Que no quede ni un enemigo en pie.' }],
    challenge: { text: 'Gana en 8 rondas o menos.', ok: (l) => l.b.round <= 8 },
    talk: [['cochinillo', 'Los tres están junto al carro. Y junto a esos barriles, que a mí me parecen muy explosivos.']],
    news: ['La era vuelve a ser nuestra', 'La tortilla no ha sobrevivido. Se investiga al alto mando, que llegó antes que nadie.'],
  },
  {
    id: 'puente', region: 1, title: 'El puente de la Morcilla', place: 'el río Morcilla', deploy: 5, at: [172, 404],
    hook: 'Hay que cruzar el río sin romper el único puente.',
    brief: ['El único puente del río Morcilla lo vigilan las tropas {de}. Cobran peaje y encima no dan recibo.', 'Cruzad y echadlas. El puente es de madera y del siglo pasado, así que con las granadas, un poquito de cuidado.'],
    map: rio, crates: 0.15,
    foes: (c) => [army(c.foe, 1, c, facing(-10, 2, [foe('recluta', 14, 2, { ai: 'guardia' }), foe('recluta', 19, -1, { ai: 'normal' }), foe('explorador', 28, -15, { ai: 'guardia' }), foe('recluta', 17, 16, { ai: 'guardia' })]))],
    goals: [{ id: 'todos', kind: 'eliminar', text: 'Echa al enemigo de la otra orilla.' }],
    triggers: () => [{ when: { on: 'destruido', tag: 'puente' }, run: [say('cochinillo', 'Enhorabuena, ya no hay puente. Ahora a nado, y con la ropa puesta.')] }],
    challenge: { text: 'Que el puente siga en pie al acabar.', ok: (l) => l.b.structures.every((s) => s.tag !== 'puente' || !s.dead) },
    talk: [['cochinillo', 'El puente está ahí delante. Más al norte se puede cruzar nadando, pero el agua baja fría y quita salud.']],
    news: ['Se acabó el peaje', 'El puente de la Morcilla vuelve a ser gratis. Los vecinos lo celebran cruzándolo sin necesidad.'],
  },
  {
    id: 'siesta', region: 1, title: 'La siesta del guarda', place: 'el cortijo de Duermevela', deploy: 5, turnTime: 40, at: [146, 334],
    hook: 'Un granero, un campo de minas y cinco guardas durmiendo.',
    brief: ['Son las cuatro de la tarde y el enemigo duerme. No hay mejor momento para invadir a alguien.', 'Meted a tres marranos en el granero. Los guardas se despiertan con un tiro o una explosión, y el campo está minado. La bayoneta, en cambio, es muy discreta.'],
    map: cortijo, crates: 0,
    foes: (c) => [army(c.foe, 1, c, facing(-4, 30, [
      foe('recluta', -3, 2.4, { sleep: 99, hp: 40 }), foe('recluta', 14.4, 4.2, { sleep: 99, hp: 40 }), foe('recluta', -8, -13.6, { sleep: 99, hp: 40 }), foe('recluta', 9.4, -14, { sleep: 99, hp: 40 }), foe('recluta', 0, -20, { sleep: 99, hp: 40 }),
    ]))],
    goals: [{ id: 'granero', kind: 'llegar', zone: 'granero', n: 3, text: 'Mete a 3 marranos en el granero.' }],
    triggers: () => [
      { when: { on: 'si', fn: noisy }, run: [say('cochinillo', '¡Los habéis despertado! Y se han levantado de un humor horrible.'), { do: 'fn', fn: wake }] },
      { when: { on: 'ronda', n: 3 }, run: [say('cochinillo', 'Uno ha roncado raro. Daos prisa, que a las cinco tocan las campanas.')] },
      { when: { on: 'ronda', n: 6 }, run: [say('cochinillo', 'Las cinco. Se acabó la siesta.'), { do: 'fn', fn: wake }] },
    ],
    challenge: { text: 'Entra sin despertar a nadie.', ok: (l) => l.b.pigs.every((p) => l.b.teams[p.team]!.side === 0 || p.dead || p.sleep > 0) },
    talk: [['cochinillo', 'Silencio todo el mundo. Las minas pitan cuando estás cerca: si oyes un pitido, por ahí no.']],
    news: ['Asalto al granero a la hora de la siesta', 'El enemigo no presentará queja: no se ha enterado todavía.'],
  },
  {
    id: 'cocinero', region: 1, title: 'Se ha perdido un cocinero', place: 'el olivar de Pringue', deploy: 5, at: [218, 300],
    hook: 'Rescata a Fermín Cazuela antes de que nadie más cocine.',
    brief: ['El enemigo ha capturado a Fermín Cazuela, nuestro cocinero. La tropa lleva tres días comiendo lo que guisa el sargento.', 'Está en una jaula en mitad del olivar. Con que uno se acerque, lo suelta. Traedlo vivo: nadie más sabe hacer las migas.'],
    map: olivar, crates: 0.15,
    friends: () => [{ cls: 'sanitario', name: 'Fermín Cazuela', x: 0, z: -5, yaw: Math.PI, captive: true, tag: 'cocinero', trait: 'duro', hp: 110, inv: { bocata: 2, queso: 2, fabada: 1 } }],
    foes: (c) => [army(c.foe, 1, c, [foe('recluta', -3.6, 0.4, { ai: 'guardia' }), foe('recluta', 6.6, -5, { ai: 'guardia' }), foe('artillero', 0.4, -12.6, { ai: 'guardia' }), foe('recluta', 24, -17, { ai: 'normal' })])],
    goals: [
      { id: 'cocinero', kind: 'rescatar', tag: 'cocinero', text: 'Suelta al cocinero.' },
      { id: 'vivo', kind: 'proteger', tag: 'cocinero', text: 'Que Fermín siga vivo.' },
      { id: 'limpia', kind: 'eliminar', text: 'Acaba con todos los enemigos.', later: true },
    ],
    triggers: () => [{
      when: { on: 'objetivo', id: 'cocinero' },
      run: [say('cochinillo', '¡Lo tenemos! ¿Y ese avión? No es nuestro. El nuestro se cae más.'), { do: 'refuerzos', team: 1, pigs: drop([['paracaidista', -10, 12], ['recluta', 12, 10]]) }, { do: 'objetivo', id: 'limpia' }, look(0, 12)],
    }],
    challenge: { text: 'Suelta al cocinero antes de la ronda 5.', ok: (l) => (l.freed[0] ?? 99) < 5 },
    talk: [['cochinillo', 'Está en lo alto, dentro de la jaula. No la voléis con él dentro, que os conozco.']],
    news: ['¡Hay migas!', 'Fermín Cazuela regresa a los fogones. La tropa llora de emoción y de cebolla.'],
  },
  {
    id: 'polvorin', region: 1, title: 'El polvorín de Don Gorrino', place: 'el cerro de la ermita', deploy: 5, at: [282, 344],
    hook: 'Tres casetas llenas de pólvora al lado de una ermita.',
    brief: ['Las tropas {de} guardan la pólvora de toda la región en tres casetas, al lado de una ermita del siglo doce.', 'Volad las casetas, pero no os arriméis: lo de dentro es de primera. Y a la ermita ni tocarla, que luego el obispo me llama a mí.'],
    map: cerro, crates: 0.15,
    foes: (c) => [army(c.foe, 1, c, facing(-10, 20, [
      foe('recluta', 11, -7.4, { inVehicle: 'nido', ai: 'guardia' }), foe('recluta', -10, -4.6, { ai: 'guardia' }), foe('zapador', 3.4, 5.6, { ai: 'guardia' }), foe('recluta', 19.6, -2.2, { ai: 'guardia' }), foe('artillero', 6, -14.6, { ai: 'normal' }),
    ]))],
    goals: [{ id: 'polvora', kind: 'destruir', tag: 'polvorin', n: 3, text: 'Vuela los tres polvorines.' }],
    triggers: () => [{ when: { on: 'si', fn: (b) => b.structures.some((s) => s.tag === 'polvorin' && s.dead) }, run: [say('cochinillo', 'Ha temblado el café hasta aquí. Quedan dos.')] }],
    challenge: { text: 'La ermita, sin un rasguño.', ok: (l) => l.b.structures.every((s) => s.prop !== 'ermita' || s.hp >= s.maxHp) },
    talk: [['cochinillo', 'Al fusil también le hacen caso, y desde más lejos. Tomad nota.']],
    news: ['Fuegos artificiales en la ermita', 'El obispo agradece el espectáculo y pregunta quién paga las vidrieras.'],
  },
];
