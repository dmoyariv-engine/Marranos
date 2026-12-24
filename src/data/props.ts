import type { Top } from '../sim/solids';

/** Material: decide sonidos, escombros y cuánto le afectan el fuego y las balas. */
export type Mat = 'madera' | 'paja' | 'ladrillo' | 'piedra' | 'metal' | 'tela' | 'planta' | 'hielo' | 'saco';

export interface SolidSpec {
  k: 'caja' | 'cil';
  x: number; y: number; z: number;
  hx: number; hz: number; h: number;
  rise?: number; top?: Top; yaw?: number;
  pass?: boolean; shootThrough?: boolean;
}

export interface PropDef {
  name: string;
  /** 0: indestructible. */
  hp: number;
  mat: Mat;
  solids: SolidSpec[];
  /** Radio aproximado en planta, para colocar cosas sin solaparlas. */
  r: number;
  /** Explota al romperse. */
  boom?: 'explosivo' | 'veneno' | 'gordo';
  /** Cura a los marranos cercanos al empezar el turno. */
  heals?: number;
  /** No baja con el terreno (puentes, muelles). */
  fixed?: boolean;
  /** El suelo bajo él no se rompe. */
  anchor?: boolean;
  /** Arde con facilidad. */
  burns?: boolean;
  /** Se considera edificio en los textos y objetivos. */
  building?: boolean;
}

const box = (hx: number, hz: number, h: number, o: Partial<SolidSpec> = {}): SolidSpec =>
  ({ k: 'caja', x: 0, y: 0, z: 0, hx, hz, h, ...o });
const cyl = (r: number, h: number, o: Partial<SolidSpec> = {}): SolidSpec =>
  ({ k: 'cil', x: 0, y: 0, z: 0, hx: r, hz: r, h, ...o });
const def = (
  name: string, hp: number, mat: Mat, r: number, solids: SolidSpec[], o: Partial<PropDef> = {},
): PropDef => ({ name, hp, mat, r, solids, ...o });
const tree = (name: string, hp: number, r: number, h: number, o: Partial<PropDef> = {}): PropDef =>
  def(name, hp, 'planta', 1.6, [cyl(r, h)], { burns: true, ...o });
const roof = (hx: number, hz: number, h: number, rise: number): SolidSpec =>
  box(hx, hz, h, { rise, top: 'tejado' });

export const PROPS = {
  // ── Vegetación ───────────────────────────────────────────────────────────
  encina: tree('Encina', 30, 0.34, 2.4),
  olivo: tree('Olivo', 25, 0.32, 1.9),
  pino: tree('Pino', 25, 0.28, 3.4),
  abeto: tree('Abeto nevado', 25, 0.28, 3.2),
  cipres: tree('Ciprés', 25, 0.34, 4.2),
  palmera: tree('Palmera', 25, 0.24, 4.4),
  cactus: tree('Cactus', 12, 0.3, 2.1),
  arbol_seco: tree('Árbol seco', 15, 0.24, 2.8),
  arbol_quemado: tree('Tronco quemado', 12, 0.24, 2.4),
  tocon: def('Tocón', 0, 'madera', 0.6, [cyl(0.34, 0.42)]),
  arbusto: def('Arbusto', 5, 'planta', 0.8, [cyl(0.6, 0.9, { pass: true, shootThrough: true })], { burns: true }),

  // ── Rocas ────────────────────────────────────────────────────────────────
  roca_s: def('Roca', 0, 'piedra', 0.7, [cyl(0.55, 0.6)]),
  roca_m: def('Roca', 0, 'piedra', 1.3, [cyl(1.05, 1.35)]),
  roca_l: def('Peñasco', 0, 'piedra', 2.3, [cyl(1.95, 2.6)], { anchor: true }),
  basalto: def('Columnas de basalto', 0, 'piedra', 1.5, [cyl(1.2, 3.1)], { anchor: true }),

  // ── Campo ────────────────────────────────────────────────────────────────
  valla: def('Valla', 8, 'madera', 1.3, [box(1.25, 0.08, 0.95, { shootThrough: true })], { burns: true }),
  muro: def('Muro de piedra', 70, 'piedra', 1.6, [box(1.5, 0.26, 1.05)]),
  muro_alto: def('Muro', 110, 'piedra', 1.6, [box(1.5, 0.3, 2.3)]),
  fardo: def('Bala de paja', 14, 'paja', 0.8, [box(0.62, 0.62, 1.15)], { burns: true }),
  carro: def('Carro', 25, 'madera', 1.4, [box(1.15, 0.65, 1)], { burns: true }),
  pozo: def('Pozo', 80, 'piedra', 1, [cyl(0.8, 0.95)]),
  espantapajaros: def('Espantapájaros', 8, 'paja', 0.5, [cyl(0.3, 1.75)], { burns: true }),
  huerto: def('Huerto', 5, 'planta', 1.6, [box(1.5, 1.2, 0.35, { pass: true, shootThrough: true })], { burns: true }),

  // ── Edificios ────────────────────────────────────────────────────────────
  casa_paja: def('Casa de paja', 45, 'paja', 3, [roof(2.3, 2, 1.9, 1.5)], { burns: true, building: true }),
  casa_madera: def('Casa de madera', 100, 'madera', 3.4, [roof(2.7, 2.2, 2.3, 1.5)], { burns: true, building: true }),
  casa_ladrillo: def('Casa de ladrillo', 210, 'ladrillo', 3.8, [roof(3, 2.4, 2.9, 1.5), box(0.35, 0.35, 5, { x: 1.7, z: 0.9 })], { building: true }),
  casa_blanca: def('Casa encalada', 170, 'ladrillo', 3.8, [box(2.8, 2.3, 2.9), box(1.3, 1.2, 1.6, { x: -1.2, z: -0.8, y: 2.9 })], { building: true }),
  granero: def('Granero', 110, 'madera', 4.6, [roof(3.6, 2.7, 3, 2)], { burns: true, building: true }),
  molino: def('Molino', 160, 'piedra', 2.6, [cyl(2, 5.2)], { building: true, anchor: true }),
  ermita: def('Ermita', 240, 'piedra', 5, [roof(3.6, 2.2, 3.2, 1.6), box(1.05, 1.05, 6.2, { x: -4.3 })], { building: true, anchor: true }),
  bodega: def('Bodega', 200, 'piedra', 4.6, [roof(3.8, 2.8, 2.5, 1.2)], { building: true }),
  faro: def('Faro', 260, 'piedra', 2.4, [cyl(1.7, 8.5)], { building: true, anchor: true }),
  torre_vigia: def('Torre de vigía', 70, 'madera', 1.9, [
    cyl(0.14, 4, { x: -1.1, z: -1.1 }), cyl(0.14, 4, { x: 1.1, z: -1.1 }), cyl(0.14, 4, { x: -1.1, z: 1.1 }),
    cyl(0.14, 4, { x: 1.1, z: 1.1 }), box(1.4, 1.4, 0.22, { y: 3.9 }),
  ], { burns: true, building: true }),
  jaima: def('Jaima', 30, 'tela', 2.8, [roof(2.3, 1.9, 1.2, 1.2)], { burns: true, building: true }),
  iglu: def('Iglú', 70, 'hielo', 2, [cyl(1.7, 1.75)], { building: true }),
  castillo_torre: def('Torreón', 320, 'piedra', 2.6, [cyl(2.1, 7)], { building: true, anchor: true }),
  castillo_muro: def('Muralla', 240, 'piedra', 3.2, [box(3, 0.75, 4.2)], { anchor: true }),
  castillo_puerta: def('Puerta de la muralla', 240, 'piedra', 3.2, [
    box(0.9, 0.85, 3.2, { x: -2.1 }), box(0.9, 0.85, 3.2, { x: 2.1 }), box(3, 0.85, 1.5, { y: 3.2 }),
  ], { anchor: true }),
  fabrica: def('Fábrica de Lobo Feroz, S. A.', 320, 'ladrillo', 6.5, [
    box(5, 3.4, 4.2), cyl(0.75, 9, { x: 3.6, z: -2 }), cyl(0.75, 9, { x: 1.5, z: -2 }),
  ], { building: true, anchor: true }),
  almacen: def('Almacén', 140, 'metal', 4.2, [box(3.4, 2.4, 3)], { building: true }),

  // ── Ruinas y monumentos ──────────────────────────────────────────────────
  ruina: def('Ruina', 90, 'piedra', 2, [box(1.9, 0.35, 2.1)]),
  columna: def('Columna', 60, 'piedra', 0.7, [cyl(0.42, 3.6)]),
  columna_rota: def('Columna rota', 60, 'piedra', 0.7, [cyl(0.42, 1.4)]),
  arco: def('Arco', 160, 'piedra', 2.4, [
    box(0.5, 0.6, 3.3, { x: -1.7 }), box(0.5, 0.6, 3.3, { x: 1.7 }), box(2.2, 0.6, 0.9, { y: 3.3 }),
  ]),
  acueducto: def('Acueducto', 260, 'piedra', 3, [
    box(0.6, 0.7, 5.2, { x: -2.4 }), box(0.6, 0.7, 5.2, { x: 2.4 }), box(3, 0.7, 1.1, { y: 5.2 }),
  ], { anchor: true }),
  piramide: def('Pirámide', 0, 'piedra', 9, [
    // Escalones de un metro: se suben saltando.
    ...Array.from({ length: 8 }, (_, i) => box(8 - i, 8 - i, i + 1)),
  ], { anchor: true }),
  esfinge: def('Esfinge de Gorrino', 0, 'piedra', 5.6, [box(4.4, 1.7, 2), box(1.3, 1.3, 4.9, { x: 3 })], { anchor: true }),
  obelisco: def('Obelisco', 120, 'piedra', 1, [box(0.55, 0.55, 5.4)]),
  jamon_gigante: def('Monumento al Jamón', 180, 'piedra', 2.2, [box(1.6, 1.6, 0.9), cyl(1.1, 4.4, { y: 0.9 })], { building: true }),
  gran_trufa: def('La Gran Trufa', 0, 'planta', 8, [cyl(7, 7)], { anchor: true }),

  // ── Militar ──────────────────────────────────────────────────────────────
  tienda: def('Tienda de campaña', 30, 'tela', 2, [roof(1.6, 1.3, 0.55, 1.25)], { burns: true, building: true }),
  tienda_medica: def('Hospital de campaña', 60, 'tela', 2.8, [roof(2.2, 1.7, 1.2, 1.3)], { building: true, heals: 25 }),
  bunker: def('Búnker', 190, 'piedra', 3, [box(2.4, 2, 1.95)], { building: true }),
  sacos: def('Sacos terreros', 45, 'saco', 1.3, [box(1.15, 0.36, 0.95)]),
  alambrada: def('Alambrada', 12, 'metal', 1.3, [box(1.3, 0.35, 0.75, { shootThrough: true })]),
  erizo: def('Erizo antitanque', 60, 'metal', 0.9, [cyl(0.62, 1.05, { shootThrough: true })]),
  barril: def('Barril explosivo', 12, 'metal', 0.5, [cyl(0.38, 1)], { boom: 'explosivo' }),
  barril_veneno: def('Barril de mostaza', 12, 'metal', 0.5, [cyl(0.38, 1)], { boom: 'veneno' }),
  polvorin: def('Polvorín', 40, 'madera', 1.2, [box(0.95, 0.75, 1.25)], { boom: 'gordo', building: true }),
  antena: def('Antena de radio', 70, 'metal', 1, [box(0.55, 0.55, 5.6)], { building: true }),
  generador: def('Generador', 60, 'metal', 1.2, [box(1, 0.65, 1.3)], { boom: 'explosivo', building: true }),
  bandera: def('Bandera', 0, 'tela', 0.4, [cyl(0.08, 3.6)]),
  cartel: def('Cartel', 6, 'madera', 0.6, [box(0.55, 0.07, 1.25)], { burns: true }),
  cajas: def('Cajas', 22, 'madera', 1, [box(0.75, 0.75, 1.3)], { burns: true }),
  contenedor: def('Contenedor', 150, 'metal', 2.8, [box(2.5, 1.05, 2.3)]),
  jaula: def('Jaula', 30, 'metal', 1.2, [
    box(1.05, 0.06, 1.9, { z: -1.05, shootThrough: true }), box(1.05, 0.06, 1.9, { z: 1.05, shootThrough: true }),
    box(0.06, 1.05, 1.9, { x: -1.05, shootThrough: true }), box(0.06, 1.05, 1.9, { x: 1.05, shootThrough: true }),
  ]),
  tanque_caldo: def('Depósito de caldo', 130, 'metal', 2.3, [cyl(1.9, 3.6)], { building: true, boom: 'veneno' }),
  tuberia: def('Tubería', 60, 'metal', 1.8, [box(1.7, 0.36, 0.95)]),
  vagoneta: def('Vagoneta', 60, 'metal', 1, [box(0.85, 0.6, 1.15)]),
  zepelin: def('Zepelín', 90, 'tela', 5, [box(4.6, 1.5, 3)], { boom: 'gordo', fixed: true, building: true }),

  // ── Pasos y costa ────────────────────────────────────────────────────────
  puente: def('Puente de madera', 55, 'madera', 2.2, [box(2, 1.25, 0.28)], { fixed: true, burns: true }),
  puente_piedra: def('Puente de piedra', 260, 'piedra', 2.2, [box(2, 1.6, 0.5)], { fixed: true }),
  rampa: def('Rampa', 60, 'madera', 1.6, [box(1.4, 1.25, 0.02, { rise: 1.2, top: 'rampa' })], { fixed: true }),
  muelle: def('Muelle', 60, 'madera', 2.2, [box(2, 1.1, 0.25)], { fixed: true }),
  barca: def('Barca', 25, 'madera', 1.9, [box(1.6, 0.62, 0.75)], { burns: true }),
  muneco_nieve: def('Muñeco de nieve', 8, 'hielo', 0.6, [cyl(0.45, 1.5)]),
} as const satisfies Record<string, PropDef>;

export type PropId = keyof typeof PROPS;
export const prop = (id: PropId): PropDef => PROPS[id];
