/**
 * Arsenal completo. Todo el equilibrio del juego vive en esta tabla: la simulación, la IA y la interfaz la leen,
 * nadie más guarda números de armas.
 */

export type StatusKind = 'veneno' | 'sueno' | 'locura' | 'fuego';

export interface ExplosionDef {
  dmg: number;
  /** Radio de daño en metros. */
  r: number;
  /** Velocidad de empuje en el centro (m/s). */
  knock: number;
  /** Radio del cráter; 0 no rompe el suelo. */
  crater?: number;
  kind?: 'normal' | 'fuego' | 'gas' | 'choque' | 'embutido';
  status?: StatusKind;
  /** Multiplicador contra edificios y vehículos. */
  vsBuild?: number;
}

export interface ProjectileDef {
  model: string;
  /** Velocidad de salida a plena potencia (m/s). */
  speed: number;
  grav?: number;
  wind?: number;
  radius?: number;
  /** Rebote (0-1). Sin rebote, explota al tocar. */
  bounce?: number;
  friction?: number;
  /** Segundos hasta explotar. */
  fuse?: number;
  /** Rueda por el suelo hasta que se agota la mecha. */
  roll?: boolean;
  /** Explota al tocar a un marrano aunque rebote. */
  touchy?: boolean;
  boom?: ExplosionDef;
  /** Se divide al explotar. */
  split?: { n: number; def: ProjectileDef; up: number; spread: number };
  /** Se abre en el aire al bajar a esta altura sobre el suelo y suelta la carga. */
  burstAt?: number;
  /** El jugador lo pilota estos segundos. */
  pilot?: number;
  /** Persigue al objetivo fijado. */
  seek?: number;
  trail?: 'humo' | 'fuego' | 'chispa' | 'gas' | 'nada';
  /** Cura en vez de dañar. */
  heal?: { hp: number; r: number };
}

export type WeaponUse =
  | { kind: 'melee'; range: number; arc: number; dmg: number; knock: number; up: number; shock?: boolean }
  | {
      kind: 'gun'; dmg: number; range: number; pellets?: number; spread: number; rounds?: number; interval?: number;
      knock?: number; /** Daño por perdigón extra. */ extra?: number; max?: number; scope?: number;
      status?: StatusKind; heal?: number; armor?: number; free?: boolean;
    }
  | { kind: 'flame'; flames: number; interval: number; range: number; dmg: number; max: number }
  | { kind: 'throw'; proj: ProjectileDef }
  | { kind: 'launch'; proj: ProjectileDef; minPitch?: number; maxPitch?: number; fixed?: boolean }
  | { kind: 'place'; item: 'mina' | 'saltarina' | 'tnt' | 'fabada' | 'sacos' }
  | { kind: 'strike'; strike: 'bombas' | 'barbacoa' | 'jamon' | 'estampida' }
  | { kind: 'self'; effect: 'reventon' | 'cuesco' | 'bocata' | 'camuflaje' }
  | { kind: 'touch'; effect: 'curar' | 'robar'; range: number; hp?: number }
  | { kind: 'jet'; time: number }
  | { kind: 'warp' }
  | { kind: 'dig'; r: number; depth: number }
  | { kind: 'skip' };

export type WeaponCat = 'cuerpo' | 'fuego' | 'lanzable' | 'pesada' | 'trampa' | 'aire' | 'apoyo' | 'obus';

export interface WeaponDef {
  name: string;
  desc: string;
  cat: WeaponCat;
  use: WeaponUse;
  /** Cómo se sujeta en pantalla. */
  hold: 'mano' | 'dos' | 'hombro' | 'lanzar' | 'nada';
  /** No termina el turno. */
  free?: boolean;
  /** Rareza en cajas: 0 nunca aparece, 3 común. */
  crate?: number;
  /** Munición que trae una caja. */
  crateAmmo?: number;
  /** Interés para la IA. */
  ai?: number;
}

const frag = (dmg: number, r: number, knock: number, model = 'bolita'): ProjectileDef => ({
  model, speed: 9, bounce: 0.35, friction: 0.7, fuse: 1.6, touchy: true, radius: 0.1, trail: 'nada',
  boom: { dmg, r, knock, crater: r * 0.45 },
});

const chorizo: ProjectileDef = {
  model: 'chorizo', speed: 7, grav: 1, trail: 'humo', radius: 0.15,
  boom: { dmg: 20, r: 2.4, knock: 6.5, crater: 1.1, kind: 'embutido' },
};
const ascua: ProjectileDef = {
  model: 'ascua', speed: 8, bounce: 0.1, friction: 0.3, fuse: 1.1, touchy: true, radius: 0.12, trail: 'fuego',
  boom: { dmg: 20, r: 1.9, knock: 3.5, crater: 0.5, kind: 'fuego', status: 'fuego' },
};

export const WEAPONS = {
  // ── Cuerpo a cuerpo ───────────────────────────────────────────────────────
  bayoneta: {
    name: 'Bayoneta', cat: 'cuerpo', hold: 'dos', ai: 0.8,
    desc: 'Un pinchito. Sin aceituna.',
    use: { kind: 'melee', range: 1.7, arc: 0.7, dmg: 10, knock: 5.5, up: 3.2 },
  },
  pezunazo: {
    name: 'Pezuñazo', cat: 'cuerpo', hold: 'mano', ai: 0.9,
    desc: 'Diplomacia de contacto.',
    use: { kind: 'melee', range: 1.5, arc: 0.8, dmg: 15, knock: 9, up: 5 },
  },
  cuchillo: {
    name: 'Cuchillo jamonero', cat: 'cuerpo', hold: 'mano', ai: 0.9,
    desc: 'De mal gusto entre compañeros, la verdad.',
    use: { kind: 'melee', range: 1.5, arc: 0.7, dmg: 18, knock: 4, up: 2.5 },
  },
  sable: {
    name: 'Sable de desfile', cat: 'cuerpo', hold: 'mano', ai: 1,
    desc: 'Iba con el uniforme. Resulta que corta.',
    use: { kind: 'melee', range: 1.9, arc: 1.1, dmg: 28, knock: 7, up: 4 },
  },
  picana: {
    name: 'Picana', cat: 'cuerpo', hold: 'mano', crate: 2, crateAmmo: 2, ai: 1.2,
    desc: '20.000 voltios de motivación. Manda lejos, muy lejos.',
    use: { kind: 'melee', range: 1.7, arc: 0.7, dmg: 25, knock: 16, up: 8.5, shock: true },
  },

  // ── De fuego ─────────────────────────────────────────────────────────────
  pistola: {
    name: 'Pistola', cat: 'fuego', hold: 'mano', ai: 0.8,
    desc: 'Para discutir a media distancia.',
    use: { kind: 'gun', dmg: 20, range: 34, spread: 0.012, knock: 1.6, armor: 0.2 },
  },
  fusil: {
    name: 'Fusil', cat: 'fuego', hold: 'dos', ai: 0.9,
    desc: 'Reglamentario, viejo y con carácter. Como el sargento.',
    use: { kind: 'gun', dmg: 20, range: 60, spread: 0.006, knock: 1.8, armor: 0.2 },
  },
  rafaga: {
    name: 'Fusil de ráfagas', cat: 'fuego', hold: 'dos', crate: 2, crateAmmo: 3, ai: 1,
    desc: 'Tres opiniones seguidas.',
    use: { kind: 'gun', dmg: 15, range: 50, spread: 0.014, rounds: 3, interval: 0.13, knock: 1.4, armor: 0.2 },
  },
  ametralladora: {
    name: 'Ametralladora', cat: 'fuego', hold: 'dos', crate: 2, crateAmmo: 1, ai: 1,
    desc: 'Mantén y barre. Ideal para grupos con poca fe.',
    use: {
      kind: 'gun', dmg: 5, range: 42, spread: 0.035, rounds: 14, interval: 0.085, knock: 0.9, armor: 0.25,
    },
  },
  ametralladora_pesada: {
    name: 'Ametralladora pesada', cat: 'fuego', hold: 'dos', crate: 1, crateAmmo: 1, ai: 1.1,
    desc: 'Pesa más que tú. Y tú pesas.',
    use: { kind: 'gun', dmg: 7, range: 48, spread: 0.035, rounds: 18, interval: 0.075, knock: 1.1, armor: 0.4 },
  },
  escopeta: {
    name: 'Escopeta', cat: 'fuego', hold: 'dos', ai: 1,
    desc: 'De cerca convence a cualquiera.',
    use: {
      kind: 'gun', dmg: 9, range: 19, pellets: 8, spread: 0.085, knock: 1.7, extra: 4, max: 34, armor: 0.3,
    },
  },
  trabuco: {
    name: 'Trabuco del abuelo', cat: 'fuego', hold: 'dos', crate: 2, crateAmmo: 2, ai: 1.1,
    desc: 'Herencia familiar. El retroceso también.',
    use: {
      kind: 'gun', dmg: 9, range: 17, pellets: 9, spread: 0.1, knock: 3.4, extra: 4, max: 36, armor: 0.3,
    },
  },
  precision: {
    name: 'Rifle de precisión', cat: 'fuego', hold: 'dos', crate: 1, crateAmmo: 2, ai: 1.1,
    desc: 'Desde aquí se le ve hasta la conciencia.',
    use: { kind: 'gun', dmg: 40, range: 140, spread: 0.0012, knock: 3, scope: 3.4, armor: 0.2 },
  },
  dardo_siesta: {
    name: 'Dardo de la siesta', cat: 'fuego', hold: 'dos', crate: 2, crateAmmo: 2, ai: 1,
    desc: 'Duerme al más pintado. Pierde el turno y la baba.',
    use: { kind: 'gun', dmg: 15, range: 55, spread: 0.004, knock: 0.5, status: 'sueno', armor: 0 },
  },
  lanzallamas: {
    name: 'Lanzallamas', cat: 'fuego', hold: 'dos', crate: 1, crateAmmo: 1, ai: 1.2,
    desc: 'Vuelta y vuelta. Al punto. Muy hecho.',
    use: { kind: 'flame', flames: 22, interval: 0.07, range: 11, dmg: 6, max: 34 },
  },
  lanzacohetes: {
    name: 'Lanzacohetes', cat: 'pesada', hold: 'hombro', crate: 1, crateAmmo: 1, ai: 1.2,
    desc: 'En línea recta, como las malas decisiones.',
    use: {
      kind: 'launch', fixed: true, minPitch: -0.7, maxPitch: 1,
      proj: {
        model: 'cohete', speed: 40, grav: 0.12, wind: 0.2, trail: 'fuego',
        boom: { dmg: 50, r: 3.4, knock: 10, crater: 2.1, vsBuild: 1.3 },
      },
    },
  },

  // ── Lanzables ────────────────────────────────────────────────────────────
  granada: {
    name: 'Granada', cat: 'lanzable', hold: 'lanzar', crate: 3, crateAmmo: 3, ai: 1,
    desc: 'Quitar anilla. Lanzar. En ese orden.',
    use: {
      kind: 'throw',
      proj: {
        model: 'granada', speed: 21, bounce: 0.42, friction: 0.55, fuse: 3.2, wind: 0.3,
        boom: { dmg: 30, r: 3.4, knock: 9.5, crater: 1.7 },
      },
    },
  },
  racimo: {
    name: 'Granada de racimo', cat: 'lanzable', hold: 'lanzar', crate: 2, crateAmmo: 2, ai: 1,
    desc: 'Viene con amiguitas.',
    use: {
      kind: 'throw',
      proj: {
        model: 'racimo', speed: 21, bounce: 0.35, friction: 0.55, fuse: 3, wind: 0.3,
        boom: { dmg: 25, r: 2.8, knock: 7, crater: 1.2 },
        split: { n: 5, def: frag(15, 2.2, 5.5), up: 8, spread: 4.5 },
      },
    },
  },
  petardazo: {
    name: 'Petardazo', cat: 'lanzable', hold: 'lanzar', crate: 2, crateAmmo: 1, ai: 1.2,
    desc: 'Alto explosivo. Bajo sentido común.',
    use: {
      kind: 'throw',
      proj: {
        model: 'petardo', speed: 18, bounce: 0.25, friction: 0.5, fuse: 3.4, wind: 0.2,
        boom: { dmg: 60, r: 4.6, knock: 13, crater: 2.7, vsBuild: 1.4 },
      },
    },
  },
  metralla: {
    name: 'Bote de metralla', cat: 'lanzable', hold: 'lanzar', crate: 2, crateAmmo: 2, ai: 1,
    desc: 'Clavos, tuercas y un cepillo de dientes.',
    use: {
      kind: 'throw',
      proj: {
        model: 'bote', speed: 20, bounce: 0.3, friction: 0.5, fuse: 2.8, wind: 0.25,
        boom: { dmg: 25, r: 3, knock: 6, crater: 1.1 },
        split: {
          n: 10, up: 6, spread: 9,
          def: {
            model: 'clavo', speed: 9, fuse: 0.9, touchy: true, radius: 0.08, trail: 'chispa',
            boom: { dmg: 9, r: 1.1, knock: 2.2 },
          },
        },
      },
    },
  },
  queso: {
    name: 'Queso de bola', cat: 'lanzable', hold: 'lanzar', crate: 2, crateAmmo: 1, ai: 0.8,
    desc: 'Curado, redondo y a punto de estallar. Busca las cuestas.',
    use: {
      kind: 'throw',
      proj: {
        model: 'queso', speed: 14, bounce: 0.28, friction: 0.05, fuse: 7, roll: true, touchy: true, radius: 0.32,
        wind: 0.1, boom: { dmg: 42, r: 3.8, knock: 11, crater: 2 },
      },
    },
  },
  mostaza: {
    name: 'Gas mostaza de Dijón', cat: 'lanzable', hold: 'lanzar', crate: 2, crateAmmo: 1, ai: 1.1,
    desc: 'A la antigua. Pica en cada turno hasta que te curen.',
    use: {
      kind: 'throw',
      proj: {
        model: 'gas_mostaza', speed: 20, bounce: 0.2, friction: 0.5, fuse: 2.2, wind: 0.2, trail: 'gas',
        boom: { dmg: 12, r: 4.2, knock: 1, kind: 'gas', status: 'veneno' },
      },
    },
  },
  siesta: {
    name: 'Gas de la siesta', cat: 'lanzable', hold: 'lanzar', crate: 2, crateAmmo: 1, ai: 1.2,
    desc: 'Pijama, orinal y un turno menos.',
    use: {
      kind: 'throw',
      proj: {
        model: 'gas_siesta', speed: 20, bounce: 0.2, friction: 0.5, fuse: 2.2, wind: 0.2, trail: 'gas',
        boom: { dmg: 8, r: 4.2, knock: 0.5, kind: 'gas', status: 'sueno' },
      },
    },
  },
  sanfermin: {
    name: 'Gas San Fermín', cat: 'lanzable', hold: 'lanzar', crate: 2, crateAmmo: 1, ai: 1,
    desc: 'Verás toros. Correrás. Con suerte, hacia el mar.',
    use: {
      kind: 'throw',
      proj: {
        model: 'gas_locura', speed: 20, bounce: 0.2, friction: 0.5, fuse: 2.2, wind: 0.2, trail: 'gas',
        boom: { dmg: 12, r: 4, knock: 1, kind: 'gas', status: 'locura' },
      },
    },
  },
  caldo: {
    name: 'Caldo de la abuela', cat: 'apoyo', hold: 'lanzar', crate: 1, crateAmmo: 1, ai: 1,
    desc: 'Resucita a un muerto. Bueno, casi. Cura en grupo.',
    use: {
      kind: 'throw',
      proj: {
        model: 'olla', speed: 17, bounce: 0.1, friction: 0.4, fuse: 1.6, wind: 0.1, touchy: true,
        heal: { hp: 40, r: 4 },
      },
    },
  },

  // ── Pesadas ──────────────────────────────────────────────────────────────
  bazuca: {
    name: 'Bazuca', cat: 'pesada', hold: 'hombro', ai: 1,
    desc: 'El argumento definitivo. Ojo con el viento.',
    use: {
      kind: 'launch', minPitch: -0.6, maxPitch: 1.4,
      proj: {
        model: 'cohete', speed: 34, wind: 1, trail: 'humo',
        boom: { dmg: 40, r: 3.4, knock: 10, crater: 2 },
      },
    },
  },
  mortero: {
    name: 'Mortero', cat: 'pesada', hold: 'hombro', crate: 2, crateAmmo: 2, ai: 1.1,
    desc: 'Sube, sube, sube… y ya no es tu problema.',
    use: {
      kind: 'launch', minPitch: 0.75, maxPitch: 1.5,
      proj: {
        model: 'mortero', speed: 35, wind: 0.8, trail: 'humo',
        boom: { dmg: 45, r: 3.6, knock: 10, crater: 2.3 },
        split: { n: 3, def: frag(15, 2, 5), up: 6, spread: 4 },
      },
    },
  },
  lluvia: {
    name: 'Lluvia de chorizos', cat: 'pesada', hold: 'hombro', crate: 1, crateAmmo: 1, ai: 1.2,
    desc: 'Se abre sobre el enemigo. Previsión: picante.',
    use: {
      kind: 'launch', minPitch: 0.2, maxPitch: 1.4,
      proj: {
        model: 'mortero', speed: 33, wind: 0.7, trail: 'fuego', burstAt: 9,
        boom: { dmg: 20, r: 2.5, knock: 6, crater: 1, kind: 'embutido' },
        split: { n: 6, def: chorizo, up: 1, spread: 4.2 },
      },
    },
  },
  superlluvia: {
    name: 'Matanza del pueblo', cat: 'pesada', hold: 'hombro', ai: 1.3,
    desc: 'Chorizo, morcilla y salchichón. Para todos.',
    use: {
      kind: 'launch', minPitch: 0.2, maxPitch: 1.4,
      proj: {
        model: 'mortero', speed: 34, wind: 0.6, trail: 'fuego', burstAt: 11,
        boom: { dmg: 25, r: 3, knock: 7, crater: 1.4, kind: 'embutido' },
        split: { n: 11, def: chorizo, up: 2, spread: 6.5 },
      },
    },
  },
  lanzagranadas: {
    name: 'Lanzagranadas', cat: 'pesada', hold: 'dos', crate: 2, crateAmmo: 3, ai: 1,
    desc: 'Granadas para gente con mala puntería y poca paciencia.',
    use: {
      kind: 'launch', minPitch: -0.5, maxPitch: 1.35,
      proj: {
        model: 'granada', speed: 27, wind: 0.5, bounce: 0.35, friction: 0.5, fuse: 3, touchy: true, trail: 'humo',
        boom: { dmg: 30, r: 3.2, knock: 9, crater: 1.6 },
      },
    },
  },
  hucha: {
    name: 'Hucha voladora', cat: 'pesada', hold: 'hombro', crate: 1, crateAmmo: 1, ai: 0,
    desc: 'La pilotas tú. Tus ahorros, su problema.',
    use: {
      kind: 'launch', fixed: true, minPitch: -0.3, maxPitch: 1.2,
      proj: {
        model: 'hucha', speed: 15, grav: 0, wind: 0, pilot: 9, trail: 'fuego', radius: 0.3,
        boom: { dmg: 75, r: 4.2, knock: 13, crater: 2.6, vsBuild: 1.3 },
      },
    },
  },
  paloma: {
    name: 'Paloma mensajera', cat: 'pesada', hold: 'hombro', crate: 1, crateAmmo: 1, ai: 1.4,
    desc: 'Apunta a un enemigo y suéltala. El mensaje explota.',
    use: {
      kind: 'launch', fixed: true, minPitch: -0.2, maxPitch: 1.2,
      proj: {
        model: 'paloma', speed: 17, grav: 0, wind: 0, seek: 2.6, fuse: 8, trail: 'chispa', radius: 0.2,
        boom: { dmg: 40, r: 3.2, knock: 9, crater: 1.8 },
      },
    },
  },

  // ── Trampas y cargas ─────────────────────────────────────────────────────
  mina: {
    name: 'Mina', cat: 'trampa', hold: 'nada', crate: 2, crateAmmo: 2, ai: 0.5, free: true,
    desc: 'Plantas una, sigues tu camino y te ríes solo.',
    use: { kind: 'place', item: 'mina' },
  },
  mina_saltarina: {
    name: 'Mina saltarina', cat: 'trampa', hold: 'nada', crate: 1, crateAmmo: 1, ai: 0.5, free: true,
    desc: 'Salta para saludar. Muy educada.',
    use: { kind: 'place', item: 'saltarina' },
  },
  tnt: {
    name: 'TNT', cat: 'trampa', hold: 'mano', crate: 2, crateAmmo: 1, ai: 1.2,
    desc: 'Déjala a sus pies y corre. Sobre todo, corre.',
    use: { kind: 'place', item: 'tnt' },
  },
  fabada: {
    name: 'La Fabada', cat: 'trampa', hold: 'mano', crate: 1, crateAmmo: 1, ai: 1.4,
    desc: 'Una lata. Un abrelatas. Un cráter con vistas.',
    use: { kind: 'place', item: 'fabada' },
  },
  reventon: {
    name: 'Reventón', cat: 'trampa', hold: 'nada', ai: 0.6,
    desc: 'La última palabra. Cuesta un marrano.',
    use: { kind: 'self', effect: 'reventon' },
  },
  cuesco: {
    name: 'Cuesco atómico', cat: 'trampa', hold: 'nada', crate: 1, crateAmmo: 1, ai: 1.2,
    desc: 'Expulsa a todos los que tengas cerca. Y con razón.',
    use: { kind: 'self', effect: 'cuesco' },
  },
  sacos: {
    name: 'Sacos terreros', cat: 'trampa', hold: 'nada', crate: 2, crateAmmo: 2, ai: 0, free: true,
    desc: 'Un parapeto en un periquete.',
    use: { kind: 'place', item: 'sacos' },
  },
  pala: {
    name: 'Pala', cat: 'apoyo', hold: 'dos', ai: 0, free: true,
    desc: 'Cava delante de ti. Trinchera, zanja o piscina.',
    use: { kind: 'dig', r: 1.7, depth: 0.85 },
  },

  // ── Del cielo ────────────────────────────────────────────────────────────
  bombardeo: {
    name: 'Bombardeo', cat: 'aire', hold: 'nada', crate: 1, crateAmmo: 1, ai: 1.4,
    desc: 'Elige sitio en el mapa. El resto lo pone la aviación.',
    use: { kind: 'strike', strike: 'bombas' },
  },
  barbacoa: {
    name: 'Barbacoa aérea', cat: 'aire', hold: 'nada', crate: 1, crateAmmo: 1, ai: 1.4,
    desc: 'Domingo, sol y napalm. Falta el pan.',
    use: { kind: 'strike', strike: 'barbacoa' },
  },
  jamonazo: {
    name: 'El Jamonazo', cat: 'aire', hold: 'nada', crate: 1, crateAmmo: 1, ai: 1.5,
    desc: 'Cae un jamón del tamaño de una ermita. No hay más preguntas.',
    use: { kind: 'strike', strike: 'jamon' },
  },
  estampida: {
    name: 'Estampida de jabalíes', cat: 'aire', hold: 'nada', crate: 1, crateAmmo: 1, ai: 1.2,
    desc: 'Los primos del monte han venido a echar una mano.',
    use: { kind: 'strike', strike: 'estampida' },
  },

  // ── Apoyo ────────────────────────────────────────────────────────────────
  cura: {
    name: 'Tirita milagrosa', cat: 'apoyo', hold: 'nada', crate: 2, crateAmmo: 2, ai: 1, free: true,
    desc: 'Cura 25 a quien tengas delante. No gasta el turno.',
    use: { kind: 'touch', effect: 'curar', range: 1.9, hp: 25 },
  },
  dardo_medico: {
    name: 'Supositorio a distancia', cat: 'apoyo', hold: 'dos', crate: 2, crateAmmo: 2, ai: 1,
    desc: 'Cura 40. La puntería es cosa tuya; la vergüenza, suya.',
    use: { kind: 'gun', dmg: 0, heal: 40, range: 60, spread: 0.004 },
  },
  bocata: {
    name: 'Bocata de campaña', cat: 'apoyo', hold: 'mano', crate: 2, crateAmmo: 1, ai: 1,
    desc: 'Recuperas 50 de vida. De tortilla, no preguntes.',
    use: { kind: 'self', effect: 'bocata' },
  },
  camuflaje: {
    name: 'Camuflaje', cat: 'apoyo', hold: 'nada', crate: 1, crateAmmo: 1, ai: 0.7,
    desc: 'Eres un arbusto. Un arbusto con muy malas ideas.',
    use: { kind: 'self', effect: 'camuflaje' },
  },
  carterista: {
    name: 'Carterista', cat: 'apoyo', hold: 'nada', ai: 0.4, free: true,
    desc: 'Le quitas algo del macuto a quien tengas delante.',
    use: { kind: 'touch', effect: 'robar', range: 1.9 },
  },
  mochila: {
    name: 'Mochila cohete', cat: 'apoyo', hold: 'nada', crate: 2, crateAmmo: 1, ai: 0, free: true,
    desc: 'Salta para despegar. Aterrizar es opcional.',
    use: { kind: 'jet', time: 4.5 },
  },
  traslado: {
    name: 'Traslado urgente', cat: 'apoyo', hold: 'nada', crate: 1, crateAmmo: 1, ai: 0.3,
    desc: 'Te recogen y te sueltan en paracaídas donde digas.',
    use: { kind: 'warp' },
  },
  pasar: {
    name: 'Pasar turno', cat: 'apoyo', hold: 'nada', ai: 0,
    desc: 'La guerra puede esperar.',
    use: { kind: 'skip' },
  },

  // ── Obuses de artillería ─────────────────────────────────────────────────
  obus_largo: {
    name: 'Obús de largo alcance', cat: 'obus', hold: 'nada', ai: 1.2,
    desc: 'Llega hasta el pueblo de al lado.',
    use: {
      kind: 'launch', minPitch: 0, maxPitch: 1.2,
      proj: {
        model: 'obus', speed: 52, wind: 0.5, trail: 'humo',
        boom: { dmg: 60, r: 4.2, knock: 12, crater: 2.6, vsBuild: 1.4 },
      },
    },
  },
  obus_minas: {
    name: 'Siembraminas', cat: 'obus', hold: 'nada', ai: 0.4,
    desc: 'Agricultura de vanguardia.',
    use: {
      kind: 'launch', minPitch: 0, maxPitch: 1.2,
      proj: {
        model: 'obus', speed: 44, wind: 0.4, trail: 'humo', burstAt: 7,
        boom: { dmg: 10, r: 2, knock: 3 },
        split: { n: 6, def: { model: 'mina', speed: 6, radius: 0.2, trail: 'nada' }, up: 1, spread: 6 },
      },
    },
  },
  obus_mostaza: {
    name: 'Obús de mostaza', cat: 'obus', hold: 'nada', ai: 1.1,
    desc: 'Ración familiar.',
    use: {
      kind: 'launch', minPitch: 0, maxPitch: 1.2,
      proj: {
        model: 'obus', speed: 44, wind: 0.4, trail: 'gas',
        boom: { dmg: 18, r: 6, knock: 2, kind: 'gas', status: 'veneno' },
      },
    },
  },
  obus_fuego: {
    name: 'Obús picantón', cat: 'obus', hold: 'nada', ai: 1.2,
    desc: 'Guindilla concentrada en envase metálico.',
    use: {
      kind: 'launch', minPitch: 0, maxPitch: 1.2,
      proj: {
        model: 'obus', speed: 44, wind: 0.4, trail: 'fuego',
        boom: { dmg: 25, r: 3.4, knock: 6, crater: 1.2, kind: 'fuego' },
        split: { n: 8, def: ascua, up: 7, spread: 6 },
      },
    },
  },
  obus_media: {
    name: 'La Media Tonelada', cat: 'obus', hold: 'nada', ai: 1.4,
    desc: 'La otra media la pones tú.',
    use: {
      kind: 'launch', minPitch: 0, maxPitch: 1.2,
      proj: {
        model: 'obus_gordo', speed: 40, wind: 0.2, trail: 'humo',
        boom: { dmg: 100, r: 7, knock: 17, crater: 4.2, vsBuild: 1.5 },
      },
    },
  },
  obus_choque: {
    name: 'Obús de choque', cat: 'obus', hold: 'nada', ai: 0.9,
    desc: 'Poco daño y muchísimo viaje.',
    use: {
      kind: 'launch', minPitch: 0, maxPitch: 1.2,
      proj: {
        model: 'obus', speed: 44, wind: 0.4, trail: 'chispa',
        boom: { dmg: 15, r: 7, knock: 24, kind: 'choque' },
      },
    },
  },
  canon_tanque: {
    name: 'Cañón', cat: 'pesada', hold: 'nada', ai: 1.1,
    desc: 'Cuarenta milímetros de mala educación.',
    use: {
      kind: 'launch', minPitch: -0.18, maxPitch: 0.75,
      proj: {
        model: 'obus', speed: 38, wind: 0.5, trail: 'humo',
        boom: { dmg: 40, r: 3.5, knock: 10, crater: 2.1, vsBuild: 1.2 },
      },
    },
  },
  nido_ametralladora: {
    name: 'Ametralladora del nido', cat: 'fuego', hold: 'nada', ai: 1.2,
    desc: 'Vistas al mar y munición de sobra.',
    use: {
      kind: 'gun', dmg: 7, range: 52, spread: 0.032, rounds: 18, interval: 0.075, knock: 1.2, armor: 0.4,
    },
  },
} as const satisfies Record<string, WeaponDef>;

export type WeaponId = keyof typeof WEAPONS;
export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
export const weapon = (id: WeaponId): WeaponDef => WEAPONS[id];

/** Munición: número de usos o INF. */
export const INF = -1;
export type Inventory = Partial<Record<WeaponId, number>>;

/** Cargas colocadas a mano y bombas del cielo, fuera del arsenal. */
export const TNT_BOOM: ExplosionDef = { dmg: 55, r: 4.6, knock: 13, crater: 2.8, vsBuild: 1.6 };
export const FABADA_BOOM: ExplosionDef = { dmg: 150, r: 9, knock: 20, crater: 5.5, vsBuild: 1.8 };
export const MINA_BOOM: ExplosionDef = { dmg: 25, r: 2.7, knock: 10.5, crater: 1.3 };
export const SALTARINA_BOOM: ExplosionDef = { dmg: 40, r: 4, knock: 11, crater: 0.8 };
export const DEATH_BOOM: ExplosionDef = { dmg: 15, r: 2.4, knock: 6.5, crater: 0.9, kind: 'embutido' };
export const REVENTON_BOOM: ExplosionDef = { dmg: 60, r: 5, knock: 15, crater: 2.8, kind: 'embutido' };
export const CUESCO_BOOM: ExplosionDef = { dmg: 15, r: 7, knock: 21, kind: 'choque' };
export const BOMBA: ProjectileDef = {
  model: 'bomba', speed: 10, trail: 'nada', wind: 0,
  boom: { dmg: 45, r: 4, knock: 11, crater: 2.4, vsBuild: 1.4 },
};
export const JAMON: ProjectileDef = {
  model: 'jamonazo', speed: 10, trail: 'nada', wind: 0, radius: 1.2, grav: 1.4,
  boom: { dmg: 110, r: 7.5, knock: 18, crater: 4.8, vsBuild: 2, kind: 'embutido' },
};
export const ASCUA = ascua;
