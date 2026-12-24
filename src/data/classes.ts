import { INF, type Inventory } from './weapons';

export type Branch = 'recluta' | 'artilleria' | 'ingenieros' | 'inteligencia' | 'sanidad' | 'asalto' | 'oficial';

export type ClassId =
  | 'recluta'
  | 'artillero' | 'bombardero' | 'pirotecnico'
  | 'zapador' | 'ingeniero' | 'dinamitero'
  | 'explorador' | 'francotirador' | 'espia'
  | 'sanitario' | 'medico' | 'cirujano'
  | 'paracaidista' | 'asaltante' | 'husar'
  | 'comando' | 'heroe' | 'pata_negra'
  | 'jefe';

export interface ClassDef {
  name: string;
  short: string;
  branch: Branch;
  /** 0 recluta, 1-3 rama, 4-6 oficial. */
  rank: number;
  hp: number;
  kit: Inventory;
  desc: string;
  /** Ascensos posibles. */
  next: ClassId[];
  /** Medallas que cuesta llegar a este rango desde el anterior. */
  cost: number;
  speed?: number;
  /** Ve las minas enemigas cercanas. */
  sapper?: boolean;
  /** No sale en el radar enemigo. */
  stealth?: boolean;
  /** Nada sin cansarse. */
  swimmer?: boolean;
  /** No sufre daño por caídas. */
  soft?: boolean;
}

export const BRANCH_INFO: Record<Branch, { name: string; color: string; desc: string }> = {
  recluta: { name: 'Recluta', color: '#b9a27a', desc: 'Todo marrano empieza aquí.' },
  artilleria: { name: 'Artillería', color: '#c8452f', desc: 'Explosivos a distancia.' },
  ingenieros: { name: 'Ingenieros', color: '#d99a2b', desc: 'Minas, TNT y chapuzas. Ven las minas enemigas.' },
  inteligencia: { name: 'Inteligencia', color: '#4c6a92', desc: 'Sigilo, puntería y bolsillos ajenos.' },
  sanidad: { name: 'Sanidad', color: '#4f9a7a', desc: 'Curan, duermen y envenenan.' },
  asalto: { name: 'Asalto', color: '#8a4f9e', desc: 'Llegan antes, pegan de cerca y caen de pie.' },
  oficial: { name: 'Oficial', color: '#c9a227', desc: 'Saben de todo y cobran más.' },
};

const base: Inventory = { pasar: INF };

export const CLASSES: Record<ClassId, ClassDef> = {
  recluta: {
    name: 'Recluta', short: 'Rec.', branch: 'recluta', rank: 0, hp: 50, cost: 0,
    desc: 'Casco prestado, botas de otro y mucha ilusión.',
    kit: { ...base, bayoneta: INF, fusil: INF, granada: 3 },
    next: ['artillero', 'zapador', 'explorador', 'sanitario', 'paracaidista'],
  },

  artillero: {
    name: 'Artillero', short: 'Art.', branch: 'artilleria', rank: 1, hp: 75, cost: 1,
    desc: 'Bazuca sin fondo y cejas chamuscadas.',
    kit: { ...base, pezunazo: INF, pistola: INF, bazuca: INF, granada: 2 }, next: ['bombardero'],
  },
  bombardero: {
    name: 'Bombardero', short: 'Bom.', branch: 'artilleria', rank: 2, hp: 95, cost: 1,
    desc: 'Le gustan las parábolas. Las que explotan.',
    kit: { ...base, pezunazo: INF, pistola: INF, bazuca: INF, mortero: 3, lanzagranadas: 2 }, next: ['pirotecnico'],
  },
  pirotecnico: {
    name: 'Pirotécnico', short: 'Pir.', branch: 'artilleria', rank: 3, hp: 120, cost: 2,
    desc: 'Las fiestas del pueblo ya no lo contratan.',
    kit: { ...base, pezunazo: INF, bazuca: INF, mortero: 4, lanzallamas: 3, lluvia: 1, petardazo: 1 },
    next: ['comando'],
  },

  zapador: {
    name: 'Zapador', short: 'Zap.', branch: 'ingenieros', rank: 1, hp: 80, cost: 1, sapper: true,
    desc: 'Pisa donde él pise.',
    kit: { ...base, pezunazo: INF, escopeta: INF, mina: 3, tnt: 1, pala: 6, sacos: 2 }, next: ['ingeniero'],
  },
  ingeniero: {
    name: 'Ingeniero', short: 'Ing.', branch: 'ingenieros', rank: 2, hp: 100, cost: 1, sapper: true,
    desc: 'Tiene un plano para todo. También para esto.',
    kit: { ...base, pezunazo: INF, escopeta: INF, mina: 3, tnt: 2, metralla: 3, pala: 8, sacos: 3 },
    next: ['dinamitero'],
  },
  dinamitero: {
    name: 'Dinamitero', short: 'Din.', branch: 'ingenieros', rank: 3, hp: 120, cost: 2, sapper: true,
    desc: 'Le quedan ocho pezuñas y media.',
    kit: { ...base, trabuco: INF, mina_saltarina: 3, tnt: 3, petardazo: 2, metralla: 3, pala: 8, sacos: 3, reventon: 1 },
    next: ['comando'],
  },

  explorador: {
    name: 'Explorador', short: 'Exp.', branch: 'inteligencia', rank: 1, hp: 75, cost: 1, stealth: true,
    desc: 'No lo has visto. Esa es la idea.',
    kit: { ...base, cuchillo: INF, fusil: INF, mostaza: 1, carterista: 1, camuflaje: 2 }, next: ['francotirador'],
  },
  francotirador: {
    name: 'Francotirador', short: 'Fra.', branch: 'inteligencia', rank: 2, hp: 90, cost: 1, stealth: true,
    desc: 'Saluda desde muy lejos. Una sola vez.',
    kit: { ...base, cuchillo: INF, precision: INF, mostaza: 1, carterista: 2, camuflaje: 3 }, next: ['espia'],
  },
  espia: {
    name: 'Espía', short: 'Esp.', branch: 'inteligencia', rank: 3, hp: 115, cost: 2, stealth: true,
    desc: 'Se llama Gorrino. Jaime Gorrino.',
    kit: { ...base, picana: 3, precision: INF, siesta: 1, sanfermin: 1, tnt: 1, carterista: 3, camuflaje: 4 },
    next: ['comando'],
  },

  sanitario: {
    name: 'Sanitario', short: 'San.', branch: 'sanidad', rank: 1, hp: 65, cost: 1,
    desc: 'Tiritas, alcohol y buenas intenciones. Más de lo segundo.',
    kit: { ...base, cuchillo: INF, fusil: INF, granada: 2, cura: 4 }, next: ['medico'],
  },
  medico: {
    name: 'Médico', short: 'Méd.', branch: 'sanidad', rank: 2, hp: 85, cost: 1,
    desc: 'Letra ilegible, puntería perfecta.',
    kit: { ...base, cuchillo: INF, fusil: INF, cura: 5, dardo_medico: 3, caldo: 1, siesta: 1 }, next: ['cirujano'],
  },
  cirujano: {
    name: 'Cirujano', short: 'Cir.', branch: 'sanidad', rank: 3, hp: 120, cost: 2,
    desc: 'Titulado por correspondencia. Con honores.',
    kit: { ...base, cuchillo: INF, rafaga: INF, cura: 6, dardo_medico: 4, caldo: 2, siesta: 2, dardo_siesta: 2 },
    next: ['comando'],
  },

  paracaidista: {
    name: 'Paracaidista', short: 'Par.', branch: 'asalto', rank: 1, hp: 70, cost: 1, speed: 1.12, soft: true,
    desc: 'Lo empujaron del avión. Le cogió el gusto.',
    kit: { ...base, pezunazo: INF, escopeta: INF, mochila: 2, granada: 2 }, next: ['asaltante'],
  },
  asaltante: {
    name: 'Asaltante', short: 'Asa.', branch: 'asalto', rank: 2, hp: 95, cost: 1, speed: 1.14, soft: true,
    desc: 'Llama a la puerta con la cabeza.',
    kit: { ...base, picana: 2, rafaga: INF, mochila: 3, racimo: 2, siesta: 1 }, next: ['husar'],
  },
  husar: {
    name: 'Húsar', short: 'Hús.', branch: 'asalto', rank: 3, hp: 120, cost: 2, speed: 1.18, soft: true,
    desc: 'Carga de caballería. Sin caballo.',
    kit: { ...base, sable: INF, ametralladora: 2, mochila: 4, picana: 2, cuesco: 1, petardazo: 1 }, next: ['comando'],
  },

  comando: {
    name: 'Comando', short: 'Com.', branch: 'oficial', rank: 4, hp: 135, cost: 2,
    sapper: true, stealth: true, swimmer: true,
    desc: 'Desayuna alambre. Con leche.',
    kit: {
      ...base, cuchillo: INF, rafaga: INF, precision: 3, bazuca: INF, racimo: 2, mostaza: 1, tnt: 1, mochila: 1,
      camuflaje: 1, dardo_medico: 1,
    },
    next: ['heroe'],
  },
  heroe: {
    name: 'Héroe', short: 'Hér.', branch: 'oficial', rank: 5, hp: 155, cost: 3,
    sapper: true, stealth: true, swimmer: true, speed: 1.06,
    desc: 'Tiene una plaza a su nombre. Y dos denuncias.',
    kit: {
      ...base, sable: INF, ametralladora_pesada: 3, bazuca: INF, precision: 3, mortero: 2, tnt: 1, mochila: 2,
      bombardeo: 1, bocata: 1, traslado: 1,
    },
    next: ['pata_negra'],
  },
  pata_negra: {
    name: 'Pata Negra', short: 'P.N.', branch: 'oficial', rank: 6, hp: 200, cost: 4,
    sapper: true, stealth: true, swimmer: true, soft: true, speed: 1.1,
    desc: 'Criado con bellota. Los enemigos piden su autógrafo antes de morir.',
    kit: {
      ...base, sable: INF, ametralladora_pesada: INF, bazuca: INF, precision: INF, superlluvia: 1, paloma: 1, fabada: 1,
      jamonazo: 1, cuesco: 1, mochila: 3, bocata: 2,
    },
    next: [],
  },

  jefe: {
    name: 'Presidente', short: 'Pres.', branch: 'oficial', rank: 7, hp: 380, cost: 99,
    sapper: true, swimmer: true, soft: true, speed: 0.95,
    desc: 'Accionista mayoritario de la guerra.',
    kit: {
      ...base, picana: INF, ametralladora_pesada: INF, lanzacohetes: INF, bombardeo: 2, barbacoa: 2, superlluvia: 2,
      cuesco: 2, paloma: 2,
    },
    next: [],
  },
};

export const CLASS_IDS = Object.keys(CLASSES) as ClassId[];

// ── Rasgos de carácter ───────────────────────────────────────────────────────

export type TraitId =
  | 'tragon' | 'ligero' | 'duro' | 'brazo' | 'lince' | 'manitas' | 'suertudo' | 'nadador' | 'cabezon' | 'rencoroso'
  | 'gomoso' | 'bruto';

export const TRAITS: Record<TraitId, { name: string; desc: string }> = {
  tragon: { name: 'Tragón', desc: 'Las cajas de comida le curan un 50 % más.' },
  ligero: { name: 'Pies ligeros', desc: 'Corre un 12 % más.' },
  duro: { name: 'Piel gruesa', desc: 'Recibe un 10 % menos de daño.' },
  brazo: { name: 'Buen brazo', desc: 'Lanza las granadas un 15 % más lejos.' },
  lince: { name: 'Ojo de lince', desc: 'Dispara más recto y hace más daño en la cabeza.' },
  manitas: { name: 'Manitas', desc: 'Hace un 30 % más de daño a edificios y vehículos.' },
  suertudo: { name: 'Suertudo', desc: 'A veces la metralla pasa de largo: 15 % de reducir el daño a la mitad.' },
  nadador: { name: 'Nadador', desc: 'El agua no le hace daño.' },
  cabezon: { name: 'Cabezón', desc: 'Inmune al sueño y a la locura. Tiene la cabeza muy grande.' },
  rencoroso: { name: 'Rencoroso', desc: 'Un 25 % más de daño contra el último que le hirió.' },
  gomoso: { name: 'De goma', desc: 'Las caídas le hacen la mitad y rebota más.' },
  bruto: { name: 'Bruto', desc: 'Empuja un 35 % más en el cuerpo a cuerpo.' },
};
export const TRAIT_IDS = Object.keys(TRAITS) as TraitId[];
