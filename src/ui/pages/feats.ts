import { feat, FEAT_IDS } from '../../data/feats';
import type { App } from '../../game/app';
import type { Page } from '../../game/menus';
import { h, icon } from '../dom';
import { pageHead } from '../widgets';

/** Vitrina de logros. */
export function featsPage(app: App): Page {
  const back = (): void => { app.sound.click('cierra'); app.title(); }, f = app.feats;
  return { back, el: h('main', { class: 'pagina' }, pageHead('Logros', back, h('p', { class: 'cuenta' }, `${f.count} de ${FEAT_IDS.length}`)), h('ul', { class: 'papel hueco vitrina' }, ...FEAT_IDS.map((id) => { const d = feat(id), on = f.has(id); return h('li', { class: on ? 'si' : '' }, icon(on ? 'trofeo' : 'candado'), h('div', null, h('b', null, d.name), h('span', null, d.desc), on ? h('small', null, `Conseguido el ${new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long' }).format(f.when(id))}`) : null)); }))) };
}
