import type { Chronicle } from '../game/chronicle';

export interface FeatDef {
  name: string; desc: string;
  /** Se comprueba en la batalla: `over` cuando ya ha terminado. Sin función, lo concede la campaña u otra pantalla. */
  check?: (l: Chronicle, over: boolean, side: number) => boolean;
}
const by = (l: Chronicle, side: number, f: (k: Chronicle['falls'][number]) => boolean): boolean => l.kills(side).some((k) => l.mine(k.by) && f(k));

/** Logros del juego, en el orden de la vitrina. */
export const FEATS = {
  primera: { name: 'Bautismo de barro', desc: 'Gana tu primera batalla.', check: (l, over, s) => over && l.won(s) },
  instruccion: { name: 'Graduado en pocilga', desc: 'Termina la instrucción del sargento Morcón.' },
  carambola: { name: 'Carambola', desc: 'Tumba a dos enemigos con el mismo disparo.', check: (l) => [...l.best].some(([t, q]) => q.shot >= 2 && l.b.teams[t]!.control === 'humano') },
  matanza: { name: 'San Martín', desc: 'Tumba a tres enemigos en un solo turno.', check: (l) => [...l.best].some(([t, q]) => q.turn >= 3 && l.b.teams[t]!.control === 'humano') },
  limpio: { name: 'Vuelta al completo', desc: 'Gana sin perder a ningún marrano, llevando al menos cuatro.', check: (l, over, s) => over && l.won(s) && !l.losses(s).length && l.b.pigs.filter((p) => l.b.teams[p.team]!.side === s).length >= 4 },
  pelos: { name: 'Por los pelos del rabo', desc: 'Gana con un solo superviviente.', check: (l, over, s) => over && l.won(s) && l.b.pigs.filter((p) => l.b.teams[p.team]!.side === s && !p.captive).length >= 3 && l.b.pigs.filter((p) => l.b.teams[p.team]!.side === s && !p.dead && !p.captive).length === 1 },
  rapido: { name: 'Comida rápida', desc: 'Gana en tres rondas o menos contra tres enemigos por lo menos.', check: (l, over, s) => over && l.won(s) && l.b.round <= 3 && l.b.pigs.filter((p) => l.b.teams[p.team]!.side !== s).length >= 3 },
  lejos: { name: 'Vista de lince', desc: 'Alcanza a un enemigo a más de 45 metros.', check: (l) => [...l.longest].some(([p, d]) => d >= 45 && l.mine(p)) },
  cuerpo: { name: 'Trato cercano', desc: 'Remata a un enemigo cuerpo a cuerpo.', check: (l, _o, s) => by(l, s, (k) => k.cause === 'golpe') },
  remojo: { name: 'Al remojo', desc: 'Manda a un enemigo a ahogarse.', check: (l, _o, s) => by(l, s, (k) => k.cause === 'agua') },
  tiburon: { name: 'El mejor amigo del marrano', desc: 'Que un tiburón se meriende a un enemigo.', check: (l, _o, s) => l.falls.some((k) => k.cause === 'tiburon' && l.b.teams[l.b.pigs[k.pig]!.team]!.side !== s) },
  vuelo: { name: 'Vuelo sin motor', desc: 'Que un enemigo muera de la caída.', check: (l, _o, s) => by(l, s, (k) => k.cause === 'caida' || k.cause === 'vacio') },
  mina: { name: 'Pisa morena', desc: 'Que un enemigo pise una mina y no lo cuente.', check: (l, _o, s) => l.falls.some((k) => k.cause === 'mina' && l.b.teams[l.b.pigs[k.pig]!.team]!.side !== s) },
  paloma: { name: 'Correo urgente', desc: 'Remata a un enemigo con la paloma mensajera.', check: (l, _o, s) => by(l, s, (k) => k.weapon === 'paloma') },
  atropello: { name: 'Carné por puntos', desc: 'Atropella a un enemigo hasta la despensa.', check: (l, _o, s) => by(l, s, (k) => k.cause === 'atropello') },
  aereo: { name: 'Lluvia de embutido', desc: 'Remata a un enemigo pidiendo apoyo aéreo.', check: (l, _o, s) => by(l, s, (k) => k.weapon === 'bombardeo' || k.weapon === 'barbacoa' || k.weapon === 'jamonazo' || k.weapon === 'lluvia' || k.weapon === 'superlluvia') },
  reventon: { name: 'Se fue por todo lo alto', desc: 'Llévate a un enemigo por delante reventando.', check: (l, _o, s) => by(l, s, (k) => k.weapon === 'reventon') },
  medico: { name: 'Médico de cabecera', desc: 'Cura cien puntos en una batalla con el mismo marrano.', check: (l) => [...l.healed].some(([p, n]) => n >= 100 && l.mine(p)) },
  cartero: { name: 'Día de Reyes', desc: 'Recoge tres cajas con el mismo marrano en una batalla.', check: (l) => [...l.crates].some(([p, n]) => n >= 3 && l.mine(p)) },
  carterista: { name: 'Manos largas', desc: 'Roba un arma a un enemigo.', check: (l) => l.steals.some((p) => l.mine(p)) },
  derribo: { name: 'Plan urbanístico', desc: 'Derriba cuatro edificios en una batalla.', check: (l) => l.wrecked.filter((w) => w.building && l.mine(w.by)).length >= 4 },
  amigo: { name: 'Fuego amigo', desc: 'Tumba a uno de los tuyos. Todos hemos pasado por ahí.', check: (l, _o, s) => l.friendly(s).some((k) => l.mine(k.by)) },
  curtido: { name: 'Muy hecho', desc: 'Gana una escaramuza contra la máquina más dura.' },
  diaria: { name: 'Pan de cada día', desc: 'Gana la batalla del día tres días seguidos.' },
  bellotania: { name: 'Reconquista del desayuno', desc: 'Libera Bellotania.' },
  medio: { name: 'Media ración', desc: 'Libera las tres primeras regiones de Trufalia.' },
  pata_negra: { name: 'Denominación de origen', desc: 'Asciende a un marrano hasta Pata Negra.' },
  medallas: { name: 'Pecho de hojalata', desc: 'Reúne cuarenta medallas en una campaña.' },
  final: { name: 'La Gran Trufa', desc: 'Termina la campaña.' },
  final_duro: { name: 'Curación extrema', desc: 'Termina la campaña con muerte definitiva.' },
} satisfies Record<string, FeatDef>;

export type FeatId = keyof typeof FEATS;
export const FEAT_IDS = Object.keys(FEATS) as FeatId[];
export const feat = (id: FeatId): FeatDef => FEATS[id];
