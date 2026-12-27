import index from '../audio/voces/indice.json';
import type { SpeechCat } from '../sim/types';
import type { NationId } from './nations';

/** Lo que gritan los marranos. Todas las frases son propias. */
export const COMMON: Record<SpeechCat, string[]> = {
  turno: [
    '¿Me toca? ¿Ya? Estaba desayunando.', 'A ver… ¿por qué lado se dispara esto?', 'Mamá decía que acabaría en una bandeja.', 'Hoy me noto crujiente.', 'Esto en el folleto no venía.',
    'Voy, pero que conste en acta que protesto.', '¿Quién se ha dejado la guerra encendida?', 'Apartad, que mancho.', 'Un paso adelante. O dos atrás, ya veremos.', 'Traigo hambre y mala puntería.',
    'Nadie me ha contado el plan. ¿Hay plan?', 'Firmes. O por lo menos, tiesos.', 'Venga, que se enfría el barro.', 'Me he puesto los calzones de combate.',
  ],
  ataque: [
    '¡Ración doble!', '¡Marchando una de metralla!', '¡Esto va con guarnición!', '¡Que aproveche!', '¡Cuidado, que quema!', '¡Invita la casa!', '¡Por la trufa!', '¡Servicio a domicilio!',
    '¡Agáchate, que voy sin gafas!', '¡Cortesía de la cocina!', '¡Ahí va el postre!', '¡Sin gluten y con metralla!', '¡Abran paso, que llevo prisa!',
  ],
  herido: [
    '¡Ay, mi lomo!', '¡El solomillo no, que es lo caro!', '¡Eso ha dolido!', '¡Me has dejado medio hecho!', '¡Mi panceta!', '¡Mi codillo bueno!', '¡Esto lo paga el seguro!', '¡Me has estropeado el corte!',
    '¡Uy, uy, uy, el jamón de delante!', '¡Que soy de piel sensible!', '¡Ahí tenía yo un lunar!',
  ],
  muerte: [
    'Decidle a mi charca… que la quise.', 'A la barbacoa… no.', 'Veo una luz… ¿es el horno?', 'Repartid mis bellotas.', 'Siempre quise ser… vegetariano.', 'Enterradme… con mostaza.', '¿Queda… postre?',
    'Que ponga en la lápida… «curado en bodega».', 'Adiós… mundo cochino.', 'Con lo bien… que olía yo.', 'Ya veréis… qué croquetas.',
  ],
  baja: [
    '¡Uno menos para la merienda!', '¡Listo para envasar!', '¡El siguiente de la cola!', '¡Y sin hueso!', '¡Loncheado y servido!', '¡Apúntamelo en la cuenta!', '¡A la cámara frigorífica!', '¡Envuélvamelo para regalo!',
  ],
  fallo: [
    'Estaba calibrando.', 'Ha sido el viento. Siempre es el viento.', 'Eso era un aviso.', 'Nadie ha visto nada, ¿verdad?', 'Buscaba la tangente.', 'Esto venía así de fábrica.', 'Tiro artístico.', 'Le he dado al paisaje. En todo el centro.',
  ],
  fuego_amigo: [
    '¡Que soy de los tuyos, merluzo!', '¡Mira el uniforme, alma de cántaro!', '¡Con amigos así…!', '¡Te borro del grupo!', '¡Ya hablaremos en el cuartel!', '¡El enemigo está para el otro lado!',
  ],
  curado: ['¡Como recién salido del corral!', '¡Ay, qué gustito!', '¿Y la piruleta?', 'Ya no se me sale el relleno.', '¡Otra vez como un pimpollo!'],
  agua: ['¡Que soy de secano!', '¡Está helada! ¡Esto es un caldo!', '¡Un flotador, por caridad!', '¡Glu, glu, oink!', '¡Me estoy desalando!'],
  mina: ['¿Qué ha sido ese clic?', 'No os mováis. Bueno, vosotros sí.', 'He pisado algo. Ojalá sea caca.'],
  caja: ['¡Anda, trae regalo!', '¡Paquete para mí!', '¡Y sin gastos de envío!', '¡Que no sea otro jersey!'],
  sueno: ['Cinco minutitos…', 'Croquetas… zzz…', 'Que nadie me despierte…', 'Contad… ovejas… no… cerdos…'],
  veneno: ['Se me revuelven las tripas.', 'Esa mostaza estaba pasada.', 'No me noto muy fresco.', 'Creo que he caducado.'],
  locura: ['¡Que vienen los toros!', '¡Sálvese quien pueda! ¡O sea, yo!', '¡Corred, corred, corred!', '¡Yo no he sido!'],
  rescate: ['¡Por fin! ¡Aquí se comía fatal!', '¡Libre! ¡Y con un hambre…!', '¡Sabía que vendríais! Bueno, no.', '¡Llevo aquí desde la merienda!'],
  victoria: ['¡Ganamos! ¿Qué ganamos?', '¡Esta noche, trufa!', '¡Invita el general!', '¡Al barro, compañeros!', '¡Que alguien avise a mi madre!'],
  burla: ['¿Eso es todo?', 'Mi abuela dispara mejor. Y es un jamón.', '¡Uy, por poco! Mentira.', '¿Te presto las gafas?', '¡Casi le das a algo!'],
};

export const OWN: Partial<Record<NationId, Partial<Record<SpeechCat, string[]>>>> = {
  espana: {
    turno: ['Rapidito, que he quedado a las dos.', 'Un cafelito y os arreglo la guerra.', 'En mi pueblo esto se hace de otra manera.', 'Lo dejamos para después de comer, ¿no?', 'Tranquilos, que mi cuñado sabe de esto.'],
    ataque: ['¡Ahí va eso, sin factura!', '¡Olé tu lomo!', '¡Ponle una de bravas!', '¡Este va con palillo!'], muerte: ['Guardadme… la siesta.', 'Al final… era de cebo.', 'La cuenta… que la pague otro.'],
    baja: ['¡Y de tapa, otro!', '¡Hala, a la fresquera!', '¡Otra ronda por aquí!'], fallo: ['Eso lo arregla mi cuñado.', 'Mañana le doy. Mañana.'], victoria: ['¡A los bares!', '¡Que salga la charanga!'],
  },
  britania: {
    turno: ['Disculpen, creo que es mi turno.', 'Qué tiempo tan espantoso. Perfecto.', 'Un segundo, que hierve el agua.', '¿Alguien ha pedido una invasión educada?'],
    ataque: ['Con su permiso: ¡fuego!', 'Lamento muchísimo esto.', '¡Sírvase usted mismo!'], muerte: ['Qué… inconveniente.', 'El té… se enfría.', 'Avisen… a mi mayordomo.'],
    baja: ['No, por favor, no se levante.', 'Ha sido un placer.', 'Siguiente en la cola, si es tan amable.'], fallo: ['Ejem. Muy impropio.', 'Finjamos que no ha ocurrido.'], herido: ['¡Oh, cielos, mi corbata!', '¡Eso no es nada deportivo!'], victoria: ['Moderadamente satisfactorio.', '¡Hurra! Perdón, me he exaltado.'],
  },
  francia: {
    turno: ['Oh là là, qué barro más vulgar.', 'Primero el postre, después la guerra.', 'Combato con hambre, pero con estilo.', 'Este campo pide un buen queso.'],
    ataque: ['¡Voilà, con su salsa!', '¡Flambeado a la minute!', '¡Con mantequilla!'], muerte: ['Adieu… queso cruel.', 'Que el pan… no se ponga duro.', 'Muero… al punto.'],
    baja: ['¡Al punto, como debe ser!', '¡Et voilà, terrina!'], fallo: ['Bof.', 'Era una crítica al enemigo.'], victoria: ['¡Champán! ¡Y del bueno!', '¡Naturalmente!'],
  },
  alemania: {
    turno: ['Son las ocho en punto. Procedo.', 'Solicito permiso. Concedido. Gracias.', 'He calculado esto en tres decimales.', 'La guerra va con cuatro segundos de retraso.'],
    ataque: ['¡Disparo reglamentario!', '¡Achtung, va salchicha!', '¡Según el manual, página doce!'], muerte: ['Esto… no estaba… en el horario.', 'Rellenad… el formulario… por mí.'],
    baja: ['Eficiente. Siguiente.', 'Marcado como completado.'], fallo: ['Inaceptable. Pediré explicaciones al cañón.', 'Error de redondeo.'], victoria: ['Victoria a la hora prevista.', 'Permitida una sonrisa. Una.'],
  },
  usa: {
    turno: ['¡Yihaaa! ¡Hora de la barbacoa!', '¡En mi rancho esto sería más grande!', 'Señoras, señores: el espectáculo soy yo.', '¿Dónde se aparca aquí?'],
    ataque: ['¡Con extra de queso!', '¡Tamaño gigante!', '¡Tú eres el menú infantil!'], muerte: ['No vendáis… mi camioneta.', 'La secuela… será mejor.'],
    baja: ['¡Next!', '¡Para llevar!', '¡Gracias por su visita!'], fallo: ['¡Eso era un anuncio!', '¡El otro cañón apunta mejor!'], victoria: ['¡Que suene el banjo!', '¡Fuegos artificiales! ¡Más!'],
  },
  rusia: {
    turno: ['Hace fresco. Treinta bajo cero. Fresco.', 'La última vez que atacamos en verano nos resfriamos.', 'El oso me ha dado ánimos.', 'Primero, sopa. Después, historia.'],
    ataque: ['¡Toma remolacha!', '¡Con cariño, desde muy lejos!', '¡Servido bien frío!'], muerte: ['Por fin… hace calor.', 'Dadle… mi gorro… al oso.'],
    baja: ['Se acabó la sopa.', 'Al fondo hay sitio. Y nieve.'], fallo: ['El oso me ha distraído.', 'Ha rebotado en el invierno.'], victoria: ['Bien. Ahora, sopa.', '¡Que baile el oso!'],
  },
  italia: {
    turno: ['¡Mamma mia, qué desorden!', 'Un momento, que me peino.', 'Con esta luz combato divinamente.', 'La guerra es como el tomate: a fuego lento.'],
    ataque: ['¡Al dente!', '¡Toma mortadela!', '¡Con albahaca, no me seas bruto!'], muerte: ['Decidle a mamma… que he comido.', 'Que nadie parta… los espaguetis.'],
    baja: ['¡Al horno de leña!', '¡Bellissimo!'], fallo: ['¡Pero con qué estilo!', '¡Me ha dado el sol en el flequillo!'], victoria: ['¡Que canten todos!', '¡Una foto! ¡De este perfil!'],
  },
  mexico: {
    turno: ['¡Ándele, que se enfrían las carnitas!', 'Ahorita mismo. Bueno, ahorita.', 'Mi abuelita pega más fuerte que ustedes.', '¿Quién pidió pleito con todo?'],
    ataque: ['¡Con todo y picante!', '¡Ahí les va la salsa!', '¡Agárrense los sombreros!'], muerte: ['Qué pena… con ustedes.', 'Póngame… en el altar… con pan.'],
    baja: ['¡Bien doradito!', '¡Pásele, pásele!'], fallo: ['Me entró salsa en el ojo.', 'Ese fue de cariño.'], victoria: ['¡Que toque el mariachi!', '¡Tacos para todos!'],
  },
  lobos: {
    turno: ['Soplaré, y soplaré, y facturaré.', 'La junta quiere resultados.', 'Huelo a beneficio.', 'Cerditos, cerditos… abrid la cuenta.'],
    ataque: ['¡Una oferta que no podréis rechazar!', '¡Dividendos para todos!', '¡Con intereses!'], muerte: ['Vended… mis acciones.', 'Esto… lo hereda… el bufete.'],
    baja: ['Recorte de personal.', 'Despido procedente.'], fallo: ['Que lo cubra el seguro.', 'Pérdidas asumibles.'], herido: ['¡Mi abrigo de cerdo sintético!', '¡Eso es competencia desleal!'], victoria: ['El trimestre pinta bien.', 'Brindemos. Vosotros pagáis.'], burla: ['¡Abrid la puerta, cerditos!'],
  },
};

const recent: string[] = [];
const ACTED = index as Partial<Record<NationId, Record<string, string>>>;
/** Elige una frase sin repetir las últimas. Si el ejército tiene actor, solo dice lo que está grabado. */
export function speech(nation: NationId, cat: SpeechCat, rnd: () => number = Math.random): string {
  const has = ACTED[nation], own = OWN[nation]?.[cat] ?? [], all = [...own, ...COMMON[cat]], said = has ? all.filter((l) => has[l] !== undefined) : [];
  const pool = said.length ? said : own.length && rnd() < 0.55 ? own : COMMON[cat];
  const fresh = pool.filter((l) => !recent.includes(l)), from = fresh.length ? fresh : pool;
  const l = from[Math.floor(rnd() * from.length)] ?? '¡Oink!';
  recent.push(l); if (recent.length > 26) recent.shift();
  return l;
}

/** Onomatopeyas de tebeo. */
export const COMIC = {
  explosion: ['¡PUM!', '¡BUUUM!', '¡PATAPUM!', '¡CATAPUM!', '¡BROOOM!'], golpe: ['¡ZASCA!', '¡PLAF!', '¡TOMA!', '¡CATACROC!', '¡PIMBA!'], agua: ['¡CHOF!', '¡PLASH!', '¡GLUB!'],
  muerte: ['¡PLOF!', '¡CHAS!', '¡PUAJ!'], gas: ['¡PFFFF!', '¡FSSS!'], cabeza: ['¡EN TODA LA JETA!', '¡COCOCHA!', '¡A LA CARETA!'],
} as const;

/** Consejos de la pantalla de carga. */
export const TIPS = [
  'Los barriles rojos explotan. Los barriles rojos junto al enemigo son un plan.', 'El reloj no corre hasta que haces algo. Piensa todo lo que quieras.', 'No se puede jugar dos turnos seguidos con el mismo marrano: reparte a los buenos.',
  'Agua fría y marrano no se llevan bien. Un empujón a tiempo vale más que un bazucazo.', 'Los ingenieros ven las minas del enemigo. Los demás las encuentran con el pie.', 'Con la bazuca, el viento manda. Fíjate en la veleta antes de disparar.',
  'Un disparo en la cabeza duele más. En la careta, por la espalda, ni te cuento.', 'Al morir, un marrano revienta y hace daño alrededor. Mejor lejos.', 'La pala no gasta el ataque: cava un hoyo y dispara desde dentro.',
  'Mantén Mayús para apuntar con pulso fino.', 'Las cajas verdes curan. Las otras traen de todo, incluso sorpresas.', 'Los espías no salen en el radar y roban armas con el Carterista.', 'Después de atacar te quedan unos segundos: úsalos para esconderte.',
  'Un médico cerca vale por medio marrano más.', 'Las casas también se rompen. Con paciencia, también las de ladrillo.', 'Si te gusta una batalla generada, guarda su código y compártelo.', 'La Hucha voladora se pilota. La Paloma mensajera se sabe el camino.',
];
