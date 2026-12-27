import type { Rng } from '../core/rng';
import type { DeathCause } from '../sim/types';

// ── Gramática de redacción ───────────────────────────────────────────────────

/** «de el» → «del», «a el» → «al». */
export const de = (the: string): string => (the.startsWith('el ') ? `del ${the.slice(3)}` : `de ${the}`);
export const al = (the: string): string => (the.startsWith('el ') ? `al ${the.slice(3)}` : `a ${the}`);
const NUM = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte'];
/** Los números pequeños, con letra. */
export const num = (n: number): string => NUM[n] ?? String(n);
const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const MASC = new Set(['Cerro', 'Barranco', 'Charco', 'Páramo']), FEM = new Set(['Vega', 'Loma', 'Solana', 'Hoya', 'Peña', 'Dehesa', 'Cala', 'Umbría']);
/** Nombre de un lugar con su artículo: «la Vega del Tocino». */
export function placeOf(name: string): string { const w = name.split(' ')[0]!; return MASC.has(w) ? `el ${name}` : FEM.has(w) ? `la ${name}` : name; }

/** Lo que el redactor sabe de la batalla. */
export interface Facts {
  won: boolean; draw: boolean;
  army: string; foe: string; place: string;
  rounds: number; mine: number; losses: number; kills: number; friendly: number; drowned: number;
  wrecked: string[]; bestShot: number; bestTurn: number;
  star: string; alone: string | null; sleepers: number;
}

type Rule = [(f: Facts) => boolean, (f: Facts) => [string, string]];
const n = (k: number, one: string, many: string): string => (k === 1 ? `un ${one}` : `${num(k)} ${many}`);

/** Titulares de victoria: primero los que cuentan algo concreto. */
const WIN: Rule[] = [
  [(f) => f.bestShot >= 3, (f) => [`Tres de un tiro en ${f.place}`, `${f.star} asegura que apuntaba a otra cosa.`]],
  [(f) => f.bestShot === 2, (f) => ['Dos por el precio de uno', `Un solo disparo deja sin merienda a dos rivales en ${f.place}.`]],
  [(f) => f.alone !== null && f.mine > 2, (f) => ['Por los pelos del rabo', `${f.alone} vuelve solo y pide que alguien le haga la cena.`]],
  [(f) => f.losses === 0 && f.rounds <= 4, () => ['Visto y no visto', 'El enemigo no tuvo tiempo ni de sentarse. Todos los nuestros vuelven a comer.']],
  [(f) => f.losses === 0, () => ['Ni un rasguño', 'La tropa vuelve al completo y el cocinero, que contaba con menos, se echa a llorar.']],
  [(f) => f.drowned >= 2, (f) => ['Al agua, patos', `${cap(num(f.drowned))} rivales descubren en plena batalla que no saben nadar.`]],
  [(f) => f.friendly >= 2, () => ['Ganamos, a pesar de nosotros', 'El mando investiga por qué la mitad de los disparos iban hacia atrás.']],
  [(f) => f.friendly === 1, () => ['Victoria con daños colaterales', 'El compañero de tienda del tirador pide el traslado. Desde la enfermería.']],
  [(f) => f.wrecked.length >= 4, (f) => ['Salvamos el pueblo; lo que queda', `Caen ${num(f.wrecked.length)} edificios. Los vecinos agradecen las vistas nuevas.`]],
  [(f) => f.wrecked.length >= 1, (f) => ['La guerra llega al barrio', `${art(f.wrecked[0]!)} queda para tirar. El arquitecto dice que ya venía así.`]],
  [(f) => f.rounds >= 12, (f) => ['La batalla que no se acababa', `${cap(num(f.rounds))} rondas en ${f.place}. Hubo quien aprovechó para echar la siesta.`]],
  [(f) => f.bestTurn >= 2, (f) => [`${f.star} se desayuna al enemigo`, 'Dos bajas en un turno y ni se despeina. No tiene pelo.']],
];
const WIN_ANY: ((f: Facts) => [string, string])[] = [
  (f) => [`Celebraciones en ${f.place}`, 'El enemigo se retira con el rabo desenroscado.'],
  () => ['Ganamos y sabemos por qué', 'El otro bando lo hizo peor, según fuentes muy bien informadas.'],
  () => ['Esta noche hay postre', 'La victoria trae ración doble y un discurso del general. Lo segundo se podía evitar.'],
  (f) => ['El enemigo pide la hora', `En ${f.place} ya solo se oye masticar.`],
  (f) => [`Medalla de hojalata para ${f.star}`, 'El héroe del día la ha cambiado ya por un bocadillo.'],
  (f) => ['Victoria aplastante, literalmente', `Un vecino de ${f.place} reclama su huerto.`],
];
const LOSE: Rule[] = [
  [(f) => f.friendly >= 2, () => ['Nos bastamos solos', 'El enemigo manda una nota de agradecimiento a nuestros tiradores.']],
  [(f) => f.rounds <= 3, (f) => ['Derrota exprés', `La tropa cayó en ${f.place} antes de que saliera el café.`]],
  [(f) => f.kills === 0, () => ['El enemigo, sin despeinarse', 'Preguntan si aquello era la batalla o el ensayo.']],
  [(f) => f.kills >= 3, () => ['Perdimos, pero qué entierro', 'Los nuestros cayeron con mucha dignidad y con bastante ruido.']],
];
const LOSE_ANY: ((f: Facts) => [string, string])[] = [
  () => ['Retirada estratégica hacia la charca', 'El mando insiste en que era el plan y busca a quien lo escribió.'],
  (f) => [`Nos atragantamos en ${f.place}`, 'El general lo considera «una victoria con margen de mejora».'],
  (f) => ['Mañana será otro día', `El de hoy ha sido ${de(f.foe)}.`],
  () => ['No era nuestro día', 'Tampoco nuestra guerra, según el sargento. Ha sido arrestado.'],
  (f) => ['Barro hasta las orejas', `${f.star} fue el último en caer y el primero en quejarse.`],
];
const DRAW: [string, string][] = [['Empate a nada', 'Los dos bandos pierden. El único que gana es el que vende los ataúdes.'], ['Nadie gana, todos manchados', 'El campo de batalla queda libre. Se admiten ofertas.']];

function art(name: string): string { return /^(el|la|los|las) /i.test(name) ? name : /a$/.test(name.split(' ')[0]!) ? `La ${name.toLowerCase()}` : `El ${name.toLowerCase()}`; }

export function headline(f: Facts, rng: Rng): { title: string; sub: string } {
  const rules = (f.won ? WIN : LOSE).filter(([ok]) => ok(f)), any = f.won ? WIN_ANY : LOSE_ANY;
  const [title, sub] = f.draw ? rng.pick(DRAW) : rules.length && rng.chance(0.85) ? rng.pick(rules.slice(0, 2))[1](f) : rng.pick(any)(f);
  return { title, sub };
}

/** Un párrafo con los hechos, para que el periódico informe de algo. */
export function article(f: Facts, rng: Rng): string {
  const a: string[] = [];
  a.push(rng.pick([`Los hechos ocurrieron en ${f.place}, donde ${n(f.mine, 'marrano nuestro', 'marranos nuestros')} se ${f.mine === 1 ? 'vio' : 'vieron'} las caras con ${f.foe}.`, `Todo empezó en ${f.place} cuando alguien ${de(f.foe)} dijo que nuestro rancho olía mal.`, `Amaneció un día tranquilo en ${f.place}. Duró poco.`]));
  a.push(f.rounds === 1 ? 'Bastó una ronda.' : `Hicieron falta ${num(f.rounds)} rondas.`);
  if (f.kills) a.push(rng.pick([`El enemigo deja ${n(f.kills, 'marrano', 'marranos')} en la despensa.`, `El recuento enemigo: ${f.kills === 1 ? 'una baja' : `${num(f.kills)} bajas`} y mucho enfado.`]));
  a.push(f.losses ? rng.pick([`Por nuestra parte, ${f.losses === 1 ? 'falta uno a la mesa' : `faltan ${num(f.losses)} a la mesa`}.`, `Los nuestros sufrieron ${f.losses === 1 ? 'una baja' : `${num(f.losses)} bajas`}, que se conservarán en sitio fresco.`]) : 'Por nuestra parte, solo hay que lamentar un par de uñas rotas.');
  if (f.wrecked.length) a.push(f.wrecked.length === 1 ? 'También cayó un edificio que no estaba asegurado.' : `También cayeron ${num(f.wrecked.length)} edificios, ninguno asegurado.`);
  if (f.star) a.push(rng.pick([`Los testigos destacan a ${f.star}, que no quiso hacer declaraciones porque tenía la boca llena.`, `Se habló mucho de ${f.star}. Bien, en general.`, `${f.star} fue lo mejor del encuentro.`]));
  return a.join(' ');
}

/** Esquelas: una frase por causa. */
const EPITAPH: Record<DeathCause, string[]> = {
  explosion: ['Se lo repartieron entre todos.', 'Estaba en el sitio justo. Ese fue el problema.', 'Voló alto. Demasiado.', 'Salió en todas las direcciones.'],
  bala: ['Asomó la cabeza para preguntar.', 'Dijo «a que no me das».', 'Tenía buen perfil. Se lo estropearon.', 'No oyó el aviso. No hubo aviso.'],
  golpe: ['Discutió de cerca.', 'No vio venir la mano, ni lo que llevaba la mano.', 'Quiso darse un abrazo.'],
  agua: ['Dijo que sabía nadar.', 'Se ahogó a dos metros de la orilla. Y de un flotador.', 'Siempre fue de secano.', 'Se fue como un buen caldo.'],
  tiburon: ['Hizo un amigo con muchos dientes.', 'Alguien cenó bien esa noche.', 'Creyó que era un delfín.'],
  vacio: ['Sigue cayendo, que se sepa.', 'Dio un paso atrás para la foto.', 'Se asomó a ver si había fondo.'],
  veneno: ['Le sentó mal la mostaza.', 'Caducó antes de tiempo.', 'Dijo que olía a gloria.'],
  fuego: ['Quedó en su punto.', 'Se ofreció para encender la barbacoa.', 'Olía de maravilla, eso sí.'],
  caida: ['Se tiró desde muy arriba y de muy poca gracia.', 'Confundió el tejado con el suelo.', 'Bajó por el camino corto.'],
  mina: ['Encontró la mina. Con el pie.', 'Dijo «aquí no hay nada».', 'Iba mirando las nubes.'],
  reventon: ['Se fue por todo lo alto, y se llevó a quien pudo.', 'Siempre dijo que saldría por la puerta grande.', 'Tenía mucho dentro y lo compartió.'],
  lava: ['Quiso probar el agua con la pezuña.', 'Pidió la carne muy hecha.', 'Dijo que hacía calor. Tenía razón.'],
  atropello: ['No miró a los dos lados.', 'Cruzó por donde no había paso.', 'Quedó muy fino. Unos dos centímetros.'],
};
export const epitaph = (c: DeathCause, rng: Rng): string => rng.pick(EPITAPH[c]);

/** Anuncios por palabras. */
const ADS: [string, string][] = [
  ['Funeraria El Reposo', 'Curado en bodega. Mínimo, dieciocho meses.'], ['Vendo casco', 'Un solo uso. Agujero de regalo.'], ['Se busca sargento', 'Que grite menos que el actual. Razón: toda la tropa.'],
  ['Academia Tocino', 'Aprenda a nadar en tres turnos. Los supervivientes hablan bien.'], ['Seguros La Bellota', 'Cubrimos todo menos la guerra.'], ['Se alquila trinchera', 'Exterior, muy ventilada. Barro a la vista.'],
  ['Lobo Feroz, S. A.', 'Casas de paja a precios de derribo. Pregunte por nuestros derribos.'], ['Dietas Doctor Codillo', 'Pierda peso sin perder partes.'], ['Perdido bazuca', 'Responde al nombre de Conchita. Se gratificará.'],
  ['Barbería Cerda', 'Afeitado, corte y cuatro bromas de mal gusto.'], ['Curso de paracaidismo', 'Pago por adelantado, por si acaso.'], ['Cambio paloma', 'Muy cariñosa. Explota. Mejor en persona.'],
  ['Mostaza La Fina', 'Ideal para embutidos. No inhalar.'], ['Zapatería Pezuña', 'Botas de cuatro en cuatro. Prohibido preguntar de qué son.'],
];
export const advert = (rng: Rng): { t: string; d: string } => { const [t, d] = rng.pick(ADS); return { t, d }; };
export const PRICES = ['dos bellotas', 'una bellota y media', 'tres bellotas', 'un mendrugo', 'la voluntad'];
