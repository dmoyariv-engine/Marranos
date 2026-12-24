import { NATIONS, type NationId } from '../../data/nations';
import type { App } from '../../game/app';
import type { Page } from '../../game/menus';
import { ink, tableau, type Tableau } from '../../render/tableau';
import { badge } from '../badges';
import { h, type Kid } from '../dom';

export interface TeamRow { nation: NationId; name: string; kills: number; dmg: number; left: string; note: string }
export interface PigRow { name: string; role: string; kills: number; dmg: number; healed: number; dead: boolean; star: boolean }
export interface News {
  nation: NationId; title: string; sub: string; story: string;
  photo: Tableau; caption: string; date: string; price: string;
  teams: TeamRow[]; pigs: PigRow[];
  obits: { name: string; role: string; text: string }[];
  /** Título de la sección de caídos, si no son esquelas. */
  obitsHead?: string;
  ad: { t: string; d: string };
  /** Recuadro propio: medallas, desafío o resultado del día. */
  box?: Kid;
  buttons: { t: string; cls?: string; go: () => void }[];
  won: boolean;
}

/** El parte de la batalla, tal como lo cuenta la prensa de cada país. */
export function newsPage(app: App, n: News): Page {
  const cv = ink(tableau(app.studio, n.photo, 720, 460), 'prensa', n.photo.seed ?? 1), d = NATIONS[n.nation];
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', n.caption);
  const buttons = n.buttons.map((b) => h('button', { class: `btn ${b.cls ?? ''}`, onclick: () => { app.sound.click(); b.go(); } }, b.t));
  const last = n.buttons[n.buttons.length - 1]!;
  const el = h('main', { class: 'pagina prensa' }, h('article', { class: 'periodico', lang: 'es' },
    h('header', null, h('p', { class: 'mancheta' }, d.paper), h('p', { class: 'fecha' }, h('span', null, n.date), h('span', null, `Precio: ${n.price}`))),
    h('h1', null, n.title), h('p', { class: 'entradilla' }, n.sub),
    h('div', { class: 'plana' },
      h('figure', null, cv, h('figcaption', null, n.caption)),
      h('div', { class: 'lado' }, n.box ? h('div', { class: 'recuadro' }, n.box) : null, h('p', { class: 'texto' }, n.story),
        h('table', { class: 'parte' }, h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Bando'), h('th', { scope: 'col' }, 'Bajas'), h('th', { scope: 'col' }, 'Daño'), h('th', { scope: 'col' }, 'En pie'))),
          h('tbody', null, ...n.teams.map((t) => h('tr', null, h('th', { scope: 'row' }, badge(t.nation), h('span', null, t.name, t.note ? h('small', null, t.note) : null)), h('td', null, String(t.kills)), h('td', null, String(t.dmg)), h('td', null, t.left))))))),
    h('div', { class: 'faldon' },
      h('section', null, h('h2', null, 'Hoja de servicios'), h('table', { class: 'parte' }, h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Marrano'), h('th', { scope: 'col' }, 'Bajas'), h('th', { scope: 'col' }, 'Daño'), h('th', { scope: 'col' }, 'Cura'))),
        h('tbody', null, ...n.pigs.map((p) => h('tr', { class: p.dead ? 'caido' : '' }, h('th', { scope: 'row' }, h('span', null, p.name, h('small', null, p.star ? `${p.role}. El mejor del día` : p.role))), h('td', null, String(p.kills)), h('td', null, String(p.dmg)), h('td', null, String(p.healed))))))),
      h('section', { class: 'esquelas' }, h('h2', null, n.obits.length ? n.obitsHead ?? 'Esquelas' : 'Ecos de sociedad'), ...(n.obits.length ? n.obits.slice(0, 5).map((o) => h('p', null, h('b', null, o.name), `, ${o.role}. ${o.text}`)) : [h('p', null, n.won ? 'Hoy no hay esquelas. El redactor de esta sección pide trabajo.' : 'Sin esquelas que publicar, de momento.')])),
      h('aside', { class: 'anuncio' }, h('b', null, n.ad.t), h('p', null, n.ad.d)))),
  h('div', { class: 'botones prensa-botones' }, ...buttons));
  return { el, back: last.go, focus: buttons[0]!, music: n.won ? `victoria:${n.nation}` : 'derrota' };
}
