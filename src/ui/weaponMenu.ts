import { weapon, type WeaponId } from '../data/weapons';
import type { Studio } from '../render/studio';
import type { Battle } from '../sim/battle';
import type { Pig } from '../sim/types';
import { clear, h, icon } from './dom';
import { ammoText, CATS, CAT_NAME, measures } from './weaponInfo';

/** Barras de pupa, alcance y boquete. */
export function measureBars(id: WeaponId): HTMLElement {
  const m = measures(id), row = (t: string, v: number, max: number, unit = ''): HTMLElement | null => (v > 0 ? h('div', null, h('span', null, t), h('span', { class: 'cinto' }, h('i', { style: `--k:${Math.min(1, Math.sqrt(v / max)).toFixed(3)}` }), h('b', null, `${Math.round(v * 10) / 10}${unit}`.replace('.', ',')))) : null);
  return h('div', { class: 'medidas' }, row('Pupa', m.dmg, 150), row('Alcance', m.range, 150, ' m'), row('Boquete', m.r, 9, ' m'));
}

/** El mostrador: todo lo que lleva encima el marrano, ordenado por secciones. */
export class WeaponMenu {
  private el: HTMLElement | null = null;
  private readonly detail = h('aside', { class: 'detalle', 'aria-live': 'polite' });
  constructor(private readonly studio: Studio, private readonly host: HTMLElement) {}
  get open(): boolean { return this.el !== null; }

  private show1(id: WeaponId, n: number, ok: boolean): void {
    const d = weapon(id), m = measures(id);
    clear(this.detail);
    this.detail.append(h('div', { class: 'grande' }, h('img', { src: this.studio.weapon(id), alt: '' })), h('h3', null, d.name), h('p', null, d.desc), measureBars(id), h('ul', { class: 'notas' }, ...m.notes.map((t) => h('li', null, t))), h('span', { class: 'sello' }, n < 0 ? 'Munición sin límite' : n === 1 ? 'Queda una' : `Quedan ${n}`));
    if (!ok) this.detail.append(h('span', { class: 'sello gris' }, d.free ? 'Ya la has usado este turno' : 'Ya has atacado'));
  }

  show(b: Battle, p: Pig, pick: (id: WeaponId) => void, close: () => void): void {
    this.hide();
    const cur = b.weaponOf(p), have = b.weapons(p), list = h('div', { class: 'lista' }, h('div', { class: 'cabecera' }, h('h2', null, p.vehicle >= 0 ? 'Munición del vehículo' : `El macuto de ${p.name}`), h('button', { class: 'btn peq claro', 'aria-label': 'Cerrar', onclick: close }, icon('cruz'))));
    let first: HTMLElement | null = null;
    for (const cat of CATS) {
      const ids = have.filter((w) => weapon(w).cat === cat);
      if (!ids.length) continue;
      const row = h('div');
      for (const id of ids) {
        const n = b.ammo(p, id), ok = b.usable(p, id), look = (): void => this.show1(id, n, ok);
        const el = h('button', { class: `pieza${id === cur ? ' puesta' : ''}${ok ? '' : ' no'}`, 'aria-label': `${weapon(id).name}, ${n < 0 ? 'munición sin límite' : `quedan ${n}`}`, onpointerenter: look, onfocus: look, onclick: () => pick(id) }, h('img', { src: this.studio.weapon(id), alt: '' }), h('small', null, ammoText(n)));
        row.append(el); if (id === cur) first = el;
      }
      list.append(h('section', { class: 'grupo' }, h('h3', null, CAT_NAME[cat]), row));
    }
    this.el = h('div', { class: 'velo', onpointerdown: (e: Event) => { if (e.target === this.el) close(); } }, h('div', { class: 'mostrador papel', role: 'dialog', 'aria-label': 'Elegir arma' }, list, this.detail));
    this.host.append(this.el);
    this.show1(cur, b.ammo(p, cur), b.usable(p, cur));
    (first ?? list.querySelector('.pieza') as HTMLElement | null)?.focus({ preventScroll: true });
  }

  hide(): void { this.el?.remove(); this.el = null; }
}
