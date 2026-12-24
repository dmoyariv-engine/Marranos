export type NationId =
  | 'espana' | 'britania' | 'francia' | 'alemania' | 'usa' | 'rusia' | 'italia' | 'mexico' | 'lobos';

export type HatId =
  | 'morrion' | 'bearskin' | 'kepis' | 'pickelhaube' | 'stetson' | 'ushanka' | 'bersagliere' | 'sombrero' | 'chistera';

export interface NationDef {
  /** Nombre del ejército. */
  name: string;
  short: string;
  /** Cómo se nombra en una frase, con su artículo. */
  the: string;
  country: string;
  demonym: string;
  hat: HatId;
  /** Uniforme, detalle y tercer color. */
  coat: string; trim: string; accent: string;
  /** Color de equipo en la interfaz: bien distinto entre bandos. */
  ui: string;
  /** Símbolo para quien no distingue colores. */
  glyph: string;
  /** Idioma de la voz del navegador que lee el español con acento. */
  voice: string;
  motto: string;
  paper: string;
  /** Titular genérico del periódico. */
  names: string[];
  nick: string[];
  desc: string;
}

export const NATIONS: Record<NationId, NationDef> = {
  espana: {
    name: 'Tercio Ibérico', short: 'Tercio', the: 'el Tercio', country: 'España', demonym: 'ibérico', hat: 'morrion',
    coat: '#c8932b', trim: '#a3261f', accent: '#5a2a1c', ui: '#e0a526', glyph: '★', voice: 'es-ES',
    motto: 'Mañana, sin falta.',
    paper: 'El Porcino Mundo',
    desc: 'Cinco siglos de tradición, cuatro horas de siesta y ningún plan. Funciona.',
    names: [
      'Paco Chorizo', 'Manolo Panceta', 'Loli Torrezno', 'Pepe Secreto', 'Charo Morcilla', 'Antonio Lomo', 'Conchi Butifarra',
      'Curro Papada', 'Maripili Presa', 'Ramón Codillo', 'Fermín Longaniza', 'Puri Chicharra', 'Jacinto Salchichón',
      'Encarna Pluma', 'Eusebio Tocino', 'Remedios Careta',
    ],
    nick: ['el Bellota', 'el Siestas', 'la Brava', 'el Cuñao'],
  },
  britania: {
    name: 'Los Bacons de Su Majestad', short: 'Bacons', the: 'los Bacons', country: 'Reino Unido', demonym: 'británico', hat: 'bearskin',
    coat: '#b3282d', trim: '#f2ead6', accent: '#1d2f4f', ui: '#3f8f5b', glyph: '◆', voice: 'en-GB',
    motto: 'Perdone que le bombardee.',
    paper: 'The Daily Oink',
    desc: 'Hacen cola hasta para atacar. A las cinco se para la guerra.',
    names: [
      'Sir Francis Bacon', 'Winston Porkchill', 'Lady Hamilton', 'Nigel Sausage', 'Oliver Trot', 'Harold Hogmanay',
      'Beatrix Trotter', 'William Shakespig', 'Lord Crackling', 'Agatha Crispie', 'Reginald Rasher', 'Penelope Pigott',
      'Barnaby Banger', 'Ham Solow', 'Dorothy Snout', 'Percy Pudding',
    ],
    nick: ['the Kettle', 'the Polite', 'the Soggy', 'the Third'],
  },
  francia: {
    name: 'Légion Jambon', short: 'Légion', the: 'la Légion', country: 'Francia', demonym: 'francés', hat: 'kepis',
    coat: '#2f4f8f', trim: '#c23a3a', accent: '#efe7d2', ui: '#4a86d8', glyph: '▲', voice: 'fr-FR',
    motto: 'Primero el postre.',
    paper: 'Le Cochon Déchaîné',
    desc: 'Se rinden solo ante un buen queso. Y no siempre.',
    names: [
      'Jean-Claude Jambon', 'Napoleón Bonapork', 'Brigitte Bardeau', 'Pierre Pâté', 'Edith Pig', 'Gaston Rillette',
      'Amélie Andouille', 'François Cochon', 'Cyrano de Tocinac', 'Colette Cassoulet', 'Marcel Boudin', 'Juana de Lard',
      'Antoine Saucisson', 'Odette Croquette', 'Luis XIV Quilos', 'Fifi Lardon',
    ],
    nick: ['le Fromage', 'le Grand', 'la Terrible', 'le Dodu'],
  },
  alemania: {
    name: 'Bratwurst Korps', short: 'Korps', the: 'el Korps', country: 'Alemania', demonym: 'alemán', hat: 'pickelhaube',
    coat: '#6a7074', trim: '#1f2326', accent: '#d1a02d', ui: '#9aa3a8', glyph: '■', voice: 'de-DE',
    motto: 'La guerra empieza a las 8:00. A las 8:01 es tarde.',
    paper: 'Frankfurter Allgemeine Schweinerei',
    desc: 'Tienen un formulario para cada explosión. Por triplicado.',
    names: [
      'Otto von Bismarrano', 'Hans Wurst', 'Helga Speck', 'Klaus Kotelett', 'Ludwig van Bratwurst', 'Ingrid Eisbein',
      'Fritz Schinken', 'Gretel Knackwurst', 'Dieter Schwarte', 'Johann Sebastian Bacon', 'Ursula Schmalz', 'Wolfgang Mettbrötchen',
      'Heidi Leberkäse', 'Karl Haxe', 'Brunilda Rippchen', 'Sigmund Freiduría',
    ],
    nick: ['der Puntual', 'der Eiserne', 'die Strenge', 'der Doble'],
  },
  usa: {
    name: 'Barbacoa Boys', short: 'BBQ', the: 'la Barbacoa', country: 'Estados Unidos', demonym: 'yanqui', hat: 'stetson',
    coat: '#b5722e', trim: '#26406e', accent: '#d8d0ba', ui: '#e8752c', glyph: '✚', voice: 'en-US',
    motto: 'Más grande. Más salsa.',
    paper: 'The New Pork Times',
    desc: 'Llegan tarde, con mucho ruido y con aire acondicionado.',
    names: [
      'Buffalo Pig', 'Hammy Davis Jr.', 'Peggy Sue Ribs', 'John Swayne', 'Elvis Pigsley', 'Billy the Pig', 'Calamity Pork',
      'Abraham Lechón', 'Marilyn Monpork', 'Duke Brisket', 'Betty Bacon', 'Hank Hogan', 'Dolly Porton', 'Chuck Porris',
      'Tex Costilla', 'Daisy Crackling',
    ],
    nick: ['el Rápido', 'Doble Queso', 'XXL', 'Junior'],
  },
  rusia: {
    name: 'Ejército Cerdoviético', short: 'Cerdovié.', the: 'el Ejército Cerdoviético', country: 'Rusia', demonym: 'cerdoviético', hat: 'ushanka',
    coat: '#7d2a22', trim: '#c8a23a', accent: '#4a3b2a', ui: '#d63a31', glyph: '●', voice: 'ru-RU',
    motto: 'Todo es de todos. Menos el tocino.',
    paper: 'Porkavda',
    desc: 'El frío no les molesta. Nada les molesta. Da un poco de miedo.',
    names: [
      'Iván el Tocinible', 'Boris Panceteff', 'Olga Salóvich', 'Igor Chuletov', 'Natasha Jamonova', 'Lev Trotinsky',
      'Svetlana Gorrinova', 'Dimitri Beiconov', 'Ana Karenina de Cerdo', 'Yuri Gargarrín', 'Vladimir Lomo', 'Katiusha Costillova',
      'Rasputocino', 'Masha Morcillova', 'Fiódor Marranoyevski', 'Olenka Salami',
    ],
    nick: ['el Oso', 'la Estepa', 'el Mudo', 'Tres Mantas'],
  },
  italia: {
    name: 'Reggimento Porchetta', short: 'Porchetta', the: 'el Reggimento', country: 'Italia', demonym: 'italiano', hat: 'bersagliere',
    coat: '#3f7f5c', trim: '#e9e2cc', accent: '#b0312b', ui: '#43b3c4', glyph: '♥', voice: 'it-IT',
    motto: 'Nunca con el estómago vacío.',
    paper: 'La Gazzetta dello Speck',
    desc: 'Discuten con las manos. También disparando, y se nota.',
    names: [
      'Luigi Mortadella', 'Giovanna Pancetta', 'Marco Porco', 'Sofia Lardo', 'Leonardo da Trufi', 'Enzo Prosciutto',
      'Carmela Salame', 'Giuseppe Guanciale', 'Julio Cerdar', 'Bianca Bresaola', 'Tonino Cotechino', 'Lucrecia Porcia',
      'Dante Asadieri', 'Gina Porchetta', 'Vito Coppa', 'Rosalía Ventricina',
    ],
    nick: ['il Bello', 'la Nonna', 'il Magnifico', 'Mano Larga'],
  },
  mexico: {
    name: 'División Carnitas', short: 'Carnitas', the: 'la División Carnitas', country: 'México', demonym: 'mexicano', hat: 'sombrero',
    coat: '#8c6b3a', trim: '#2f7d4a', accent: '#c1326f', ui: '#e2559a', glyph: '✿', voice: 'es-MX',
    motto: 'Pica, pero sabroso.',
    paper: 'El Chicharrón Universal',
    desc: 'Traen música, chile y una paciencia que se acaba de golpe.',
    names: [
      'Cochinita Pibil', 'Pancho Chicharrón', 'Lupita Carnitas', 'Emiliano Zampota', 'Frida Jaló', 'Chucho Pastor',
      'Adelita Buche', 'Porfirio Manteca', 'Doña Trompa', 'Ramiro Cuerito', 'Xóchitl Tocino', 'Nacho Maciza', 'Chela Costilla',
      'Güero Longaniza', 'Juanita Birria', 'Don Pozole',
    ],
    nick: ['el Habanero', 'la Catrina', 'el Compadre', 'Dos Salsas'],
  },
  lobos: {
    name: 'Lobo Feroz, S. A.', short: 'Lobos', the: 'la jauría de Lobo Feroz', country: 'Paraíso fiscal', demonym: 'corporativo', hat: 'chistera',
    coat: '#2a2630', trim: '#7a4fb0', accent: '#d9d4e4', ui: '#9a63e0', glyph: '✖', voice: 'es-ES',
    motto: 'Soplamos por usted.',
    paper: 'La Hoja Parroquial del Inversor',
    desc: 'Venden bombas a los ocho bandos. Y tiritas. Y ataúdes.',
    names: [
      'Colmillo Dividendo', 'Aullador Bonus', 'Loba Plusvalía', 'Garras Subcontrata', 'Hocico Offshore', 'Fauces Consulting',
      'Zarpas Holding', 'Doña Usura', 'Licántropo Pérez', 'Feroz Junior', 'Lupa Auditora', 'Rabo Fusión', 'Lomo Plateado',
      'Mandíbula Leasing', 'Luna Llena', 'Vulpes Becario',
    ],
    nick: ['el Socio', 'la Letra Pequeña', 'el Becario', 'Sin Alma'],
  },
};

export const NATION_IDS = Object.keys(NATIONS) as NationId[];
export const PLAYABLE_NATIONS = NATION_IDS.filter((n) => n !== 'lobos');
