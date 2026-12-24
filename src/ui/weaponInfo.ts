import { ASCUA, BOMBA, CUESCO_BOOM, FABADA_BOOM, INF, JAMON, MINA_BOOM, REVENTON_BOOM, SALTARINA_BOOM, TNT_BOOM, weapon, type ProjectileDef, type WeaponCat, type WeaponId } from '../data/weapons';
import { G } from '../sim/battle';

export const CAT_NAME: Record<WeaponCat, string> = { cuerpo: 'Cuerpo a cuerpo', fuego: 'Armas de fuego', lanzable: 'Lanzables', pesada: 'Pesadas', trampa: 'Trampas', aire: 'Apoyo aéreo', apoyo: 'Intendencia', obus: 'Obuses' };
export const CATS: WeaponCat[] = ['cuerpo', 'fuego', 'lanzable', 'pesada', 'trampa', 'aire', 'apoyo', 'obus'];

export interface Measures {
  /** Daño, alcance y radio; 0 si no viene al caso. */
  dmg: number; range: number; r: number;
  notes: string[];
}

const STATUS = { veneno: 'Envenena', sueno: 'Duerme', locura: 'Vuelve loco', fuego: 'Prende fuego' } as const;

/** Datos de un arma en claro, sacados de la misma tabla que usa la simulación. */
export function measures(id: WeaponId): Measures {
  const d = weapon(id), u = d.use, out: Measures = { dmg: 0, range: 0, r: 0, notes: [] }, n = out.notes;
  const shell = (p: ProjectileDef, reach: boolean): void => {
    if (p.boom) { out.dmg = Math.max(out.dmg, p.boom.dmg); out.r = p.boom.r; if (p.boom.status) n.push(STATUS[p.boom.status]); }
    if (p.heal) { out.r = p.heal.r; n.push(`Cura ${p.heal.hp}`); }
    if (p.split) { if (p.split.def.boom) { n.push(`${p.split.n} cargas de ${p.split.def.boom.dmg}`); if (p.split.def.boom.status && p.split.def.boom.status !== p.boom?.status) n.push(STATUS[p.split.def.boom.status]); } else n.push(`Suelta ${p.split.n} minas`); }
    if (reach) out.range = Math.round((p.speed * p.speed) / (G * (p.grav ?? 1)));
    if (p.pilot) { n.push('La pilotas tú'); out.range = Math.round(p.speed * p.pilot); }
    if (p.seek) { n.push('Busca al enemigo sola'); out.range = 75; }
    if (p.fuse && p.fuse > 1.5 && !p.touchy) n.push(`Explota a los ${String(p.fuse).replace('.', ',')} s`);
    if (!p.pilot && !p.seek && (p.wind ?? 1) >= 0.5 && reach && !p.bounce) n.push('Le afecta el viento');
  };
  switch (u.kind) {
    case 'melee': out.dmg = u.dmg; out.range = u.range; if (u.knock > 12) n.push('Manda muy lejos'); break;
    case 'gun': {
      const k = u.rounds ?? 1;
      out.dmg = u.pellets ? (u.max ?? u.dmg) : u.dmg * k; out.range = u.range;
      if (u.heal) n.push(`Cura ${u.heal}`); if (u.status) n.push(STATUS[u.status]); if (u.scope) n.push('Mira telescópica'); if (k > 1) n.push(`${k} balas de ${u.dmg}`);
      break;
    }
    case 'flame': out.dmg = u.max; out.range = u.range; n.push('Prende fuego'); break;
    case 'throw': shell(u.proj, true); break;
    case 'launch': shell(u.proj, true); break;
    case 'place': {
      const b = { mina: MINA_BOOM, saltarina: SALTARINA_BOOM, tnt: TNT_BOOM, fabada: FABADA_BOOM, sacos: null }[u.item];
      if (b) { out.dmg = b.dmg; out.r = b.r; } else n.push('Levanta un parapeto');
      if (u.item === 'mina' || u.item === 'saltarina') n.push('Salta al pisarla'); if (u.item === 'tnt') n.push('Explota a los 5 s'); if (u.item === 'fabada') n.push('Explota a los 5,5 s');
      break;
    }
    case 'strike':
      if (u.strike === 'bombas') { shell(BOMBA, false); n.push('Cinco bombas en fila'); } else if (u.strike === 'barbacoa') { shell(ASCUA, false); n.push('Alfombra de fuego'); } else if (u.strike === 'jamon') shell(JAMON, false); else { out.dmg = 25; n.push('Arrolla todo a su paso'); }
      n.push('En cualquier sitio del mapa'); break;
    case 'self':
      if (u.effect === 'reventon') { out.dmg = REVENTON_BOOM.dmg; out.r = REVENTON_BOOM.r; n.push('No sobrevives'); } else if (u.effect === 'cuesco') { out.dmg = CUESCO_BOOM.dmg; out.r = CUESCO_BOOM.r; n.push('Empuja a todos'); } else if (u.effect === 'bocata') n.push('Te cura 50'); else n.push('Invisible hasta que ataques', 'Termina el turno');
      break;
    case 'touch': out.range = u.range; if (u.effect === 'curar') n.push(`Cura ${u.hp ?? 0}`); else n.push('Roba un arma'); break;
    case 'jet': n.push(`${String(u.time).replace('.', ',')} s de vuelo`); break;
    case 'warp': n.push('En cualquier sitio del mapa', 'Termina el turno'); break;
    case 'dig': n.push('Hoyos y parapetos'); break;
    case 'skip': break;
  }
  if (d.free) n.push('No gasta el ataque');
  return out;
}

export const ammoText = (n: number): string => (n === INF ? '∞' : `×${n}`);
