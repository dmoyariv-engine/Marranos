import { BRANCH_INFO, CLASSES, type ClassId } from '../data/classes';
import { NATIONS, type NationId } from '../data/nations';
import { h } from './dom';

const NS = 'http://www.w3.org/2000/svg';
/** Símbolo de cada ejército: se distingue sin mirar el color. */
export const GLYPH: Record<NationId, string> = {
  espana: 'M12 1l3.300 7.200 7.700.9-5.700 5.300 1.500 7.600L12 18.200 5.200 22l1.500-7.600L1 9.100l7.700-.9z', britania: 'M12 1l10 11-10 11L2 12z', francia: 'M12 2l11 20H1z', alemania: 'M3 3h18v18H3z',
  usa: 'M8.500 2h7v6.500H22v7h-6.500V22h-7v-6.500H2v-7h6.500z', rusia: 'M12 1.500a10.500 10.500 0 1 0 0 21 10.500 10.500 0 0 0 0-21z', italia: 'M12 22C4 15.500 1.500 12 1.500 7.500A5.700 5.700 0 0 1 12 4.500a5.700 5.700 0 0 1 10.500 3C22.500 12 20 15.500 12 22z',
  mexico: 'M12 1.500a4.700 4.700 0 0 1 4.600 5.900 4.700 4.700 0 0 1 1.900 8.700 4.700 4.700 0 0 1-6.500 5 4.700 4.700 0 0 1-6.500-5 4.700 4.700 0 0 1 1.900-8.700A4.700 4.700 0 0 1 12 1.500zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', lobos: 'M6 1.500L12 7.500l6-6L22.500 6l-6 6 6 6-4.500 4.500-6-6-6 6L1.500 18l6-6-6-6z',
};

export function glyphSvg(n: NationId): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24');
  const p = document.createElementNS(NS, 'path'); p.setAttribute('d', GLYPH[n]); p.setAttribute('fill-rule', 'evenodd'); s.append(p);
  return s;
}
export const badge = (n: NationId): HTMLElement => h('span', { class: 'bandera', style: `--eq:${NATIONS[n].ui}` }, glyphSvg(n));

/** Escudo del cuerpo con los galones del rango. */
export function insignia(cls: ClassId): SVGSVGElement {
  const d = CLASSES[cls], b = BRANCH_INFO[d.branch], s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 26 28'); s.setAttribute('class', 'insignia');
  const add = (path: string, fill: string, stroke = 'none', w = 0): void => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', path); p.setAttribute('fill', fill); p.setAttribute('stroke', stroke); p.setAttribute('stroke-width', String(w)); p.setAttribute('stroke-linejoin', 'round'); s.append(p); };
  add('M3 2.500h20v11C23 20 18.500 24 13 26 7.500 24 3 20 3 13.500z', b.color, '#2b1a1e', 2.2);
  const n = d.branch === 'oficial' ? 0 : d.rank;
  for (let i = 0; i < n; i++) { const y = 17.5 - i * 5; add(`M7 ${y}l6-4 6 4`, 'none', '#fff4e4', 2.6); }
  if (d.branch === 'oficial' || d.rank > 3) add('M13 5l2.500 5.200 5.700.6-4.200 3.900 1.100 5.600-5.100-2.800-5.100 2.800 1.100-5.600-4.200-3.900 5.700-.6z', '#fff4e4');
  if (d.rank === 0) add('M13 9.500a3.400 3.400 0 1 0 0 6.800 3.400 3.400 0 0 0 0-6.800z', '#fff4e4');
  return s;
}
