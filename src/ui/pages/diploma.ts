import { LESSONS, type Grade } from '../../campaign/training';
import { NATIONS } from '../../data/nations';
import { num } from '../../data/press';
import type { App } from '../../game/app';
import type { Page } from '../../game/menus';
import { badge } from '../badges';
import { h } from '../dom';

const NS = 'http://www.w3.org/2000/svg';

/** Sello de caucho con la nota y la huella del sargento. */
function stamp(text: string, ok: boolean): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 200 200'); s.setAttribute('class', `caucho${ok ? '' : ' mal'}`); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `Sello: ${text}`);
  const add = (tag: string, a: Record<string, string | number>, t = ''): void => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); e.textContent = t; s.append(e); };
  add('circle', { cx: 100, cy: 100, r: 92, fill: 'none', 'stroke-width': 7 }); add('circle', { cx: 100, cy: 100, r: 80, fill: 'none', 'stroke-width': 2.5 });
  // Hocico
  add('ellipse', { cx: 100, cy: 60, rx: 27, ry: 20, class: 'lleno' }); add('ellipse', { cx: 91, cy: 60, rx: 5, ry: 8, class: 'hueco' }); add('ellipse', { cx: 109, cy: 60, rx: 5, ry: 8, class: 'hueco' });
  add('text', { x: 100, y: 122, 'text-anchor': 'middle', class: 'nota', ...(text.length > 6 ? { textLength: 136, lengthAdjust: 'spacingAndGlyphs' } : {}) }, text); add('text', { x: 100, y: 150, 'text-anchor': 'middle', class: 'pie' }, 'Campo de la Pocilga');
  return s;
}

const time = (s: number): string => { const m = Math.floor(s / 60), r = Math.round(s % 60); return m ? `${m} min ${r} s` : `${r} s`; };

/** Fin de la instrucción: diploma si se aprueba, papeleta si no. */
export function diplomaPage(app: App, g: Grade, ok: boolean, buttons: { t: string; cls?: string; go: () => void }[]): Page {
  const d = NATIONS[app.nation], done = LESSONS.length - 1 - g.from - g.skipped;
  const mark = !ok ? 'No apto' : g.from || g.skipped > 3 ? 'Apto por los pelos' : g.lost === 0 && g.skipped === 0 && g.shots <= 12 ? 'Matrícula de honor' : g.lost === 0 ? 'Sobresaliente' : 'Aprobado con agujetas';
  const lines = !ok ? ['Dos cocineros disfrazados han podido con él. Uno llevaba el mandil puesto.', 'Se recomienda repetir el examen, esta vez con los ojos abiertos.']
    : ['Sabe andar, saltar, apuntar y esconderse, y casi siempre en el orden correcto.', g.lost ? `Para llegar hasta aquí se han gastado ${g.lost === 1 ? 'un recluta' : `${num(g.lost)} reclutas`}, que constan en el inventario como material fungible.` : 'Ha salido del campo con el mismo número de patas con el que entró.'];
  const row = (t: string, v: string): HTMLElement => h('li', null, h('span', null, t), h('b', null, v));
  const btns = buttons.map((b) => h('button', { class: `btn ${b.cls ?? ''}`, onclick: () => { app.sound.click(); b.go(); } }, b.t)), last = buttons[buttons.length - 1]!;
  const el = h('main', { class: 'pagina titulada' }, h('article', { class: `diploma${ok ? '' : ' mal'}`, style: `--eq:${d.ui}` },
    h('header', null, badge(app.nation), h('div', null, h('p', null, 'Escuela de Reclutas de Trufalia'), h('h1', null, ok ? 'Diploma de instrucción' : 'Papeleta de suspenso'))),
    h('div', { class: 'cuerpo-diploma' },
      h('img', { class: 'orla', src: app.studio.pig(app.nation, 'recluta', 0, { act: ok ? 'celebra' : 'llora', px: 260 }), alt: '', width: 200, height: 200 }),
      h('div', null, h('p', { class: 'certifico' }, ok ? 'El sargento Morcón certifica que ' : 'El sargento Morcón comunica, sin sorpresa, que ', h('b', null, g.name), ok ? `, de ${d.country}, ha terminado la instrucción.` : `, de ${d.country}, no ha pasado el examen.`), ...lines.map((t) => h('p', null, t)),
        h('ul', { class: 'notas-diploma' }, row('Nota', mark), row('Ejercicios', `${Math.max(0, done)} de ${LESSONS.length - 1}`), row('Disparos', String(g.shots)), row('Tiempo', time(g.time))))),
    h('footer', null, h('div', { class: 'firma' }, h('i', null, 'Morcón'), h('span', null, 'Sargento instructor')), stamp(ok ? 'APTO' : 'NO APTO', ok), h('div', { class: 'firma' }, h('i', null, 'Gral. Cochinillo'), h('span', null, 'Firmado sin leer')))),
  h('div', { class: 'botones' }, ...btns));
  return { el, back: last.go, focus: btns[0]!, music: ok ? `victoria:${app.nation}` : 'cantina' };
}
