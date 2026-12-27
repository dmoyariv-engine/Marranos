import { MISSIONS, REGIONS, type MissionDef } from '../../campaign';
import { CLASSES } from '../../data/classes';
import { NATIONS } from '../../data/nations';
import type { App } from '../../game/app';
import { canPromote, castOf, doneCount, earned, finished, frontier, isOpen, medals, medalsOf, missionsOf, nextMission, regionDone, regionOpen } from '../../game/career';
import type { Page } from '../../game/menus';
import type { War } from '../../game/war';
import { badge, insignia } from '../badges';
import { add, clear, h, icon } from '../dom';
import { MAP_H, MAP_W, route, trufalia } from '../trufalia';
import { pageHead } from '../widgets';

const LEVEL = ['Reclutas de su madre', 'Saben por dónde se dispara', 'Tropa veterana', 'Lo mejor de lo suyo'];

/** El mapa de la guerra: regiones, misiones y lo que queda por hacer. */
export function warMapPage(app: App, war: War, start: number, note = ''): Page {
  const c = war.c!, front = frontier(c), next = nextMission(c), sea = h('div', { class: 'mapa' }), side = h('section', { class: 'papel hueco region', 'aria-live': 'polite' }), tip = h('p', { class: 'aviso-mapa', role: 'status' }, note);
  let r = regionOpen(c, start) ? start : front;
  const why = (m: MissionDef): string => { if (!regionOpen(c, m.region)) return `Antes hay que liberar ${REGIONS[m.region - 2]!.name}`; const l = missionsOf(m.region), i = l.indexOf(m); return i < l.length - 1 ? `Antes hay que ganar «${l[0]!.title}»` : l.length > 2 ? `Antes hay que ganar ${l.length - 2} misiones de la región` : `Antes hay que ganar «${l[0]!.title}»`; };
  const go = (m: MissionDef): void => { if (!isOpen(c, m)) { app.sound.click('error'); tip.textContent = why(m); return; } app.sound.click(); war.brief(m.id); };

  const nodes = MISSIONS.map((m, i) => {
    const done = !!c.done[m.id], open = isOpen(c, m), k = done ? 'hecha' : open ? 'abierta' : 'cerrada';
    return h('button', { class: `nodo ${k}${m === next ? ' toca' : ''}`, style: `left:${(m.at[0] / MAP_W) * 100}%;top:${(m.at[1] / MAP_H) * 100}%`, tabindex: '-1', 'aria-hidden': 'true', title: m.title, onpointerenter: () => { if (m.region !== r && regionOpen(c, m.region)) { r = m.region; draw(); } }, onclick: () => go(m) }, open || done ? String(i + 1) : icon('candado'), done ? h('i', null, ...Array.from({ length: Math.min(4, medalsOf(c.done[m.id])) }, () => h('s'))) : null);
  });
  const paint = (): void => {
    const svg = trufalia((n) => (regionDone(c, n) ? 'libre' : regionOpen(c, n) ? 'guerra' : 'cerrada'), r), names = svg.querySelector('.rotulos')!;
    names.insertAdjacentHTML('beforebegin', route(MISSIONS.map((m) => ({ at: m.at, region: m.region, done: !!c.done[m.id] }))));
    // Tocar una tierra la elige, también en pantallas donde los números no caben.
    svg.querySelectorAll<SVGPathElement>('.tierra').forEach((p) => { p.addEventListener('click', () => pick(Number(p.dataset.r))); });
    sea.replaceChildren(svg, ...nodes);
  };
  const pick = (n: number): void => { if (n === r) return; if (!regionOpen(c, n)) { app.sound.click('error'); tip.textContent = `Antes hay que liberar ${REGIONS[n - 2]!.name}`; return; } r = n; app.sound.click('pasa'); draw(); };
  const step = (d: number): HTMLElement => { const n = r + d, ok = n >= 1 && n <= REGIONS.length && regionOpen(c, n); return h('button', { class: `btn claro peq ${d > 0 ? 'der' : ''}`, disabled: !ok, 'aria-label': d > 0 ? 'Región siguiente' : 'Región anterior', onclick: () => { pick(n); (side.querySelector<HTMLElement>(`[aria-label="Región ${d > 0 ? 'siguiente' : 'anterior'}"]:not([disabled])`) ?? side.querySelector<HTMLElement>('.fila:not([disabled])'))?.focus({ preventScroll: true }); } }, icon('atras')); };

  const draw = (): void => {
    const d = REGIONS[r - 1]!, k = castOf(c, r), l = missionsOf(r), all = l.every((m) => c.done[m.id]);
    paint(); clear(side);
    add(side, h('div', { class: 'titulo' }, step(-1), h('h2', null, `${d.roman}. ${d.name}`), step(1)), h('p', null, d.desc),
      h('p', { class: 'rival' }, badge(k.foe), h('span', null, h('b', null, NATIONS[k.foe].name), h('small', null, LEVEL[k.level]!))),
      h('ul', { class: 'misiones' }, ...l.map((m) => {
        const rec = c.done[m.id], open = isOpen(c, m);
        return h('li', null, h('button', { class: `fila ${rec ? 'hecha' : open ? 'abierta' : 'cerrada'}${m === next ? ' toca' : ''}`, 'aria-disabled': open ? null : 'true', onclick: () => go(m) }, h('span', { class: 'num' }, open ? String(MISSIONS.indexOf(m) + 1) : icon('candado')), h('span', null, h('b', null, m.title), h('small', null, open ? m.hook : why(m))),
          open ? h('span', { class: 'chapas', 'aria-label': `${medalsOf(rec)} medallas` }, ...[!!rec, !!rec?.clean, !!rec?.challenge, ...(rec?.extra ? [true] : [])].map((q) => icon('medalla', q ? 'si' : ''))) : null));
      })),
      h('div', { class: 'pie' }, all ? h('span', { class: 'sello' }, 'Liberada') : null, h('button', { class: 'btn claro peq', onclick: () => { app.sound.click(); war.reel(r, () => war.map(r)); } }, icon('rapido'), 'Noticiario')));
  };
  draw();
  const n = medals(c), back = (): void => { app.sound.click('cierra'); app.title(); }, link = (t: string, ic: string, f: () => void, cls = 'claro'): HTMLElement => h('button', { class: `btn peq ${cls}`, onclick: () => { app.sound.click(); f(); } }, icon(ic), t), rise = c.pigs.some((p) => canPromote(c, p));
  const squad = h('ul', { class: 'formacion', 'aria-label': 'El pelotón' }, ...c.pigs.map((p) => h('li', null, h('button', { class: p.rest ? 'herido' : '', title: `${p.name}, ${CLASSES[p.cls].name}`, onclick: () => { app.sound.click(); war.barracks(undefined, p.id); } }, h('img', { src: app.studio.pig(c.nation, p.cls, p.id), alt: '' }), insignia(p.cls), h('span', null, p.name.split(' ')[0]!), p.rest ? h('small', null, 'Curándose') : null))));
  const el = h('main', { class: 'pagina guerra' }, pageHead(c.squad, back, h('span', { class: 'cuenta', title: `${earned(c)} ganadas en total` }, icon('medalla'), ` ${n}`), link('Cuartel', 'gente', () => war.barracks(), rise ? 'mostaza' : 'claro'), link('Bodega', 'calavera', () => war.cellar()), link('Ejércitos', 'cambio', () => war.enlist())),
    h('div', { class: 'frente' }, h('div', { class: 'tabla-mapa' }, sea, tip, h('p', { class: 'marcha' }, finished(c) ? 'La guerra ha terminado. Puedes volver a por las medallas que falten.' : `${doneCount(c)} de ${MISSIONS.length} misiones ganadas.`), squad), side));
  return { el, back, focus: side.querySelector<HTMLElement>('.fila.toca') ?? side.querySelector<HTMLElement>('.fila:not([aria-disabled])'), music: 'cantina' };
}
