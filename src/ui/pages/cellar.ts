import { mission } from '../../campaign';
import { CLASSES } from '../../data/classes';
import type { App } from '../../game/app';
import type { Page } from '../../game/menus';
import type { War } from '../../game/war';
import { h } from '../dom';
import { pageHead } from '../widgets';

const NS = 'http://www.w3.org/2000/svg';
/** Un jamón con su pezuña, colgado y a medio curar. */
function ham(): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 128 176'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<g stroke-linejoin="round" stroke-linecap="round"><path d="M54 15h20l3 19q-13 6-26 0z" fill="#2b1a1e" stroke="#2b1a1e" stroke-width="4"/><path d="M64 16v18" stroke="#8a6a5a" stroke-width="2.500"/>
    <path d="M51 34c1 18-5 32-17 48-18 24-21 56 0 75 17 14 46 13 61-4 15-19 11-48-6-71-11-15-13-29-12-48q-13 6-26 0z" fill="#d49a5c" stroke="#2b1a1e" stroke-width="5"/>
    <path d="M58 38c1 18-5 31-17 47-16 22-20 47-6 64" fill="none" stroke="#f0c58c" stroke-width="7"/><path d="M84 78c15 22 20 50 6 68-13 15-38 17-53 5" fill="none" stroke="#a8683a" stroke-width="7"/>
    <path d="M67 76c19 9 30 36 22 58-8 18-34 21-45 7-10-15 1-51 23-65z" fill="#a62a20" stroke="#f7e3c4" stroke-width="7"/><path d="M68 90c12 9 17 24 12 38m-27-12c2-9 6-15 11-20m-8 40c7 4 15 3 21-2" fill="none" stroke="#e8a48c" stroke-width="3"/>
    <circle cx="61" cy="126" r="7" fill="#f7e3c4" stroke="#7a1f18" stroke-width="3"/><circle cx="61" cy="126" r="2.500" fill="#c08a5a"/></g>`;
  return s;
}

/** La bodega, donde se curan los que caen. Unos vuelven y otros se quedan colgados. */
export function cellarPage(app: App, war: War): Page {
  const c = war.c!, resting = c.pigs.filter((p) => p.rest), log = [...c.fallen].reverse(), gone = log.filter((f) => f.gone), visits = log.filter((f) => !f.gone);
  const hang = (name: string, sub: string, text: string, small: string, i: number): HTMLElement => h('li', { style: `--i:${i % 5}` }, ham(), h('div', { class: 'etiqueta' }, h('b', null, name), h('span', null, sub), h('p', null, text), small ? h('small', null, small) : null));
  const back = (): void => { app.sound.click('cierra'); war.map(); }, kills = (n: number): string => (n ? `${n} ${n === 1 ? 'baja' : 'bajas'} en su cuenta` : 'Sin estrenarse');
  const el = h('main', { class: 'pagina bodega' }, pageHead('La bodega', back),
    c.iron ? h('div', { class: 'viga' }, h('h2', null, gone.length ? 'Curados para siempre' : 'Aquí no cuelga nadie'), gone.length ? h('ul', { class: 'jamones' }, ...gone.map((f, i) => hang(f.name, `${CLASSES[f.cls].name}. ${mission(f.mission)?.title ?? ''}`, f.text, kills(f.kills), i))) : h('p', { class: 'vacia' }, 'Los ganchos están puestos, por si acaso.'))
      : h('div', { class: 'viga' }, h('h2', null, resting.length ? 'Curándose' : 'Aquí no se cura nadie'),
        resting.length ? h('ul', { class: 'jamones' }, ...resting.map((p, i) => { const f = visits.find((v) => v.name === p.name); return hang(p.name, CLASSES[p.cls].name, f?.text ?? '', 'Vuelve entero después de la próxima victoria. Si va antes, sale con media vida.', i); })) : h('p', { class: 'vacia' }, 'Toda la tropa está entera. Huele a pimentón y a paz.'),
        visits.length ? h('section', { class: 'papel hueco visitas' }, h('h2', null, 'Libro de visitas'), h('ul', null, ...visits.slice(0, 40).map((f) => h('li', null, h('b', null, f.name), h('span', null, `${mission(f.mission)?.title ?? ''}. ${f.text}`))))) : null));
  return { el, back, music: 'cantina' };
}
