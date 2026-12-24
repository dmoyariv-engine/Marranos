import type { App } from '../../game/app';
import type { Page } from '../../game/menus';
import { h, icon } from '../dom';
import { openOptions } from '../options';

const NS = 'http://www.w3.org/2000/svg';

/** El hocico que hace de «O» en el rótulo. */
function snout(): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 84 84'); s.setAttribute('class', 'hocico'); s.setAttribute('aria-hidden', 'true');
  const add = (tag: string, a: Record<string, string | number>): void => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); s.append(e); };
  add('ellipse', { cx: 42, cy: 43, rx: 39, ry: 36, fill: '#2b1a1e' }); add('ellipse', { cx: 42, cy: 41, rx: 34, ry: 31, fill: '#f29c94' }); add('ellipse', { cx: 42, cy: 37, rx: 29, ry: 23, fill: '#f8b7ad' });
  add('ellipse', { cx: 30, cy: 42, rx: 7, ry: 10.5, fill: '#7a2a31', transform: 'rotate(-8 30 42)' }); add('ellipse', { cx: 54, cy: 42, rx: 7, ry: 10.5, fill: '#7a2a31', transform: 'rotate(8 54 42)' });
  return s;
}

export function logo(tag: 'h1' | 'p' = 'h1'): HTMLElement {
  return h('div', { class: 'rotulo' }, h(tag, { 'aria-label': 'MARRANOS: La Guerra de la Trufa' }, h('span', { 'aria-hidden': 'true' }, 'MARRAN'), snout(), h('span', { 'aria-hidden': 'true' }, 'S')), h('p', { 'aria-hidden': 'true' }, 'La Guerra de la Trufa'));
}

/** Portada: rótulo y menú colgado de ganchos. */
export function titlePage(app: App): Page {
  const go = (f: () => void) => (): void => { app.sound.click(); f(); };
  const sign = (t: string, ic: string, f: () => void, cls = '', note = ''): HTMLElement => h('li', null, h('button', { class: `tabla ${cls}`, onclick: go(f) }, icon(ic), h('span', null, t, note ? h('small', null, note) : null)));
  const c = app.career, main = sign(c ? 'Seguir la campaña' : 'Campaña', 'bandera', () => app.campaign(), 'roja', c ? c.note : '');
  const el = h('main', { class: 'portada' },
    h('div', { class: 'lateral' }, logo(), h('ul', { class: 'cadena' },
      main, sign('Escaramuza', 'gente', () => app.skirmish()), sign('Batalla del día', 'reloj', () => app.daily()), sign('Instrucción', 'medalla', () => app.training()), sign('Arsenal', 'libro', () => app.arsenal()), sign('Logros', 'trofeo', () => app.trophies()))),
    h('div', { class: 'esquina' }, h('button', { class: 'btn claro peq', onclick: () => { app.sound.click('abre'); openOptions(app); } }, icon('engranaje'), 'Opciones'), h('button', { class: 'btn claro peq', onclick: go(() => app.credits()) }, 'Créditos')));
  return { el, back: () => undefined, focus: main.querySelector('button'), scenic: true };
}
