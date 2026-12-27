import { BRANCH_INFO, CLASS_IDS, CLASSES, TRAIT_IDS, TRAITS, type ClassId } from '../../data/classes';
import { NATION_IDS, NATIONS, type NationId } from '../../data/nations';
import { weapon, WEAPON_IDS, type WeaponCat, type WeaponId } from '../../data/weapons';
import type { App } from '../../game/app';
import type { Page } from '../../game/menus';
import { badge, insignia } from '../badges';
import { add, clear, h } from '../dom';
import { ammoText, CAT_NAME, CATS, measures } from '../weaponInfo';
import { measureBars } from '../weaponMenu';
import { pageHead } from '../widgets';

type Tab = 'armas' | 'tropa' | 'paises';

/** Enciclopedia: armas, clases y ejércitos. */
export function arsenalPage(app: App, start: Tab = 'armas'): Page {
  const list = h('div', { class: 'lista' }), detail = h('aside', { class: 'detalle', 'aria-live': 'polite' }), tabs = h('div', { class: 'surtido', role: 'group', 'aria-label': 'Sección' });
  let tab: Tab = start, alive = true, job = 0;
  const showWeapon = (id: WeaponId): void => {
    const d = weapon(id), who = CLASS_IDS.filter((c) => c !== 'jefe' && id in CLASSES[c].kit);
    clear(detail);
    add(detail, h('div', { class: 'grande' }, h('img', { src: app.studio.weapon(id), alt: '' })), h('h3', null, d.name), h('p', null, d.desc), measureBars(id), h('ul', { class: 'notas' }, ...measures(id).notes.map((t) => h('li', null, t))),
      h('p', { class: 'quien' }, who.length ? `La llevan: ${who.map((c) => CLASSES[c].name.toLowerCase()).join(', ')}.` : d.cat === 'obus' ? 'Solo desde un vehículo.' : 'Solo sale en las cajas.'));
  };
  const showClass = (id: ClassId): void => {
    const d = CLASSES[id], b = BRANCH_INFO[d.branch], perks = [d.sapper && 'Ve las minas', d.stealth && 'No sale en el radar', d.swimmer && 'Nada sin cansarse', d.soft && 'Cae de pie', (d.speed ?? 1) > 1.03 && 'Corre más'].filter(Boolean) as string[];
    clear(detail);
    add(detail, h('div', { class: 'cuerpo' }, h('img', { src: app.studio.pig(app.nation, id, 3, { full: true, px: 260, yaw: 0.5 }), alt: '' })), h('h3', null, insignia(id), d.name), h('p', null, d.desc), h('p', { class: 'quien' }, `${b.name}. ${d.hp} de vida.`), perks.length ? h('ul', { class: 'notas' }, ...perks.map((t) => h('li', null, t))) : null,
      h('div', { class: 'macuto' }, ...(Object.entries(d.kit) as [WeaponId, number][]).filter(([w]) => w !== 'pasar').map(([w, n]) => h('span', { title: weapon(w).name }, h('img', { src: app.studio.weapon(w), alt: weapon(w).name }), h('small', null, ammoText(n))))),
      d.next.length ? h('p', { class: 'quien' }, `Asciende a ${d.next.map((c) => CLASSES[c].name.toLowerCase()).join(', ')}.`) : null);
  };
  const showNation = (id: NationId): void => {
    const d = NATIONS[id];
    clear(detail);
    add(detail, h('div', { class: 'cuerpo', style: `--eq:${d.ui}` }, h('img', { src: app.studio.pig(id, 'heroe', 5, { full: true, px: 260, act: 'saluda', at: 0.6 }), alt: '' })), h('h3', null, badge(id), d.name), h('p', null, d.desc), h('p', { class: 'lema' }, `«${d.motto}»`), h('p', { class: 'quien' }, `Lee ${d.paper}.`));
  };
  const piece = (src: () => string, label: string, look: () => void, extra: Node | null = null): HTMLElement => {
    const img = h('img', { alt: '' });
    pending.push(() => { img.src = src(); });
    return h('button', { class: 'pieza', 'aria-label': label, title: label, onpointerenter: look, onfocus: look, onclick: () => { look(); app.sound.click('pasa'); } }, img, extra);
  };
  let pending: (() => void)[] = [];
  /** Los retratos se van revelando sin parar la página. */
  const work = (): void => { const t = performance.now(); while (pending.length && performance.now() - t < 14) pending.shift()!(); if (alive && pending.length) job = requestAnimationFrame(work); };

  const draw = (): void => {
    clear(list); clear(tabs); cancelAnimationFrame(job); pending = [];
    for (const [k, t] of [['armas', 'Armas'], ['tropa', 'Tropa'], ['paises', 'Ejércitos']] as const) tabs.append(h('button', { class: k === tab ? 'si' : '', 'aria-pressed': String(k === tab), onclick: () => { tab = k; app.sound.click(); draw(); tabs.querySelector<HTMLElement>('.si')?.focus({ preventScroll: true }); } }, t));
    if (tab === 'armas') {
      for (const cat of [...CATS, 'obus' as WeaponCat].filter((c, i, a) => a.indexOf(c) === i)) { const ids = WEAPON_IDS.filter((w) => weapon(w).cat === cat && w !== 'pasar'); if (ids.length) list.append(h('section', { class: 'grupo' }, h('h3', null, CAT_NAME[cat]), h('div', null, ...ids.map((w) => piece(() => app.studio.weapon(w), weapon(w).name, () => showWeapon(w)))))); }
      showWeapon('bazuca');
    } else if (tab === 'tropa') {
      for (const br of ['recluta', 'artilleria', 'ingenieros', 'inteligencia', 'sanidad', 'asalto', 'oficial'] as const) { const ids = CLASS_IDS.filter((c) => CLASSES[c].branch === br && c !== 'jefe'); list.append(h('section', { class: 'grupo' }, h('h3', null, BRANCH_INFO[br].name), h('div', null, ...ids.map((c) => piece(() => app.studio.pig(app.nation, c, 3), CLASSES[c].name, () => showClass(c), h('small', null, CLASSES[c].short)))))); }
      list.append(h('section', { class: 'rasgos' }, h('h3', null, 'Rasgos de carácter'), h('dl', null, ...TRAIT_IDS.map((t) => h('div', null, h('dt', null, TRAITS[t].name), h('dd', null, TRAITS[t].desc))))));
      showClass('recluta');
    } else {
      list.append(h('div', { class: 'paises' }, ...NATION_IDS.map((n) => piece(() => app.studio.pig(n, n === 'lobos' ? 'comando' : 'recluta', 4), NATIONS[n].name, () => showNation(n), h('small', null, NATIONS[n].short)))));
      showNation('espana');
    }
    work();
  };
  draw();
  const back = (): void => { app.sound.click('cierra'); app.title(); };
  return { back, el: h('main', { class: 'pagina arsenal' }, pageHead('Arsenal', back, tabs), h('div', { class: 'mostrador papel' }, list, detail)), focus: tabs.querySelector<HTMLElement>('.si'), dispose: () => { alive = false; cancelAnimationFrame(job); } };
}
