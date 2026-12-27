import { Rng } from '../../core/rng';
import { DIFFICULTIES, MISSIONS, REGIONS } from '../../campaign';
import { NATIONS, PLAYABLE_NATIONS, type NationId } from '../../data/nations';
import type { App } from '../../game/app';
import { doneCount, earned, finished, frontier, loadCareer, newCareer, SQUADS } from '../../game/career';
import type { Page } from '../../game/menus';
import type { War } from '../../game/war';
import { badge } from '../badges';
import { add, clear, h, icon } from '../dom';
import { sheet } from '../overlays';
import { pageHead, toggle } from '../widgets';

/** Elegir ejército y poner nombre al pelotón. Hay una campaña por ejército. */
export function enlistPage(app: App, war: War): Page {
  const rng = new Rng((Date.now() ^ (Math.random() * 1e9)) >>> 0), side = h('section', { class: 'papel hueco recluta', 'aria-live': 'polite' });
  let n: NationId = war.nation, squad = '', diff = war.c?.difficulty ?? 1, iron = false, alive = true, job = 0;
  const pending: (() => void)[] = [], cards = PLAYABLE_NATIONS.map((id) => {
    const c = loadCareer(id), d = NATIONS[id], img = h('img', { alt: '', width: 150, height: 150 });
    pending.push(() => { img.src = app.studio.pig(id, 'recluta', 4, { px: 220 }); });
    return { id, el: h('button', { class: 'lata', style: `--eq:${d.ui}`, onclick: () => { if (n !== id) { n = id; squad = ''; app.sound.click('pasa'); draw(); } } }, img, h('span', null, h('b', null, d.short), h('small', null, c ? (finished(c) ? 'Guerra terminada' : `En ${REGIONS[frontier(c) - 1]!.name}`) : d.country))) };
  });
  const work = (): void => { pending.shift()?.(); if (alive && pending.length) job = requestAnimationFrame(work); };

  const form = (again: boolean): HTMLElement => {
    const name = h('input', { type: 'text', class: 'codigo', id: 'in-peloton', maxlength: '28', autocomplete: 'off', spellcheck: 'false', value: squad || rng.pick(SQUADS[n]), oninput: () => { squad = name.value; } });
    const what = h('small', { class: 'nota' }, DIFFICULTIES[diff]!.desc), hard = h('div', { class: 'surtido', role: 'group', 'aria-label': 'Dificultad' });
    const paint = (): void => { clear(hard); DIFFICULTIES.forEach((d, i) => hard.append(h('button', { class: i === diff ? 'si' : '', 'aria-pressed': String(i === diff), onclick: () => { diff = i; app.sound.click('pasa'); paint(); (hard.children[i] as HTMLElement).focus({ preventScroll: true }); } }, d.name))); what.textContent = DIFFICULTIES[diff]!.desc; };
    paint();
    const start = (): void => { app.sound.click('sello'); war.use(newCareer(n, diff, iron, name.value)); };
    return h('div', { class: 'instancia' },
      h('label', { for: 'in-peloton' }, 'Nombre del pelotón'), h('div', { class: 'conDado' }, name, h('button', { class: 'btn claro peq', 'aria-label': 'Otro nombre', onclick: () => { const l = SQUADS[n].filter((q) => q !== name.value); name.value = squad = rng.pick(l); app.sound.click('pasa'); } }, icon('dado'))),
      h('span', { class: 'rot' }, 'Punto de cocción'), hard, what,
      toggle('Muerte definitiva', iron, (v) => { iron = v; app.sound.click('pasa'); }, 'El que cae no vuelve. Sin ella, pasa una misión curándose en la bodega.'),
      h('button', { class: 'btn gordo', onclick: again ? () => { app.sound.click(); const c = loadCareer(n)!; sheet(app, '¿Empezar de nuevo?', [h('p', null, `Se borra la campaña de ${c.squad}, con sus ${earned(c)} medallas.`)], [{ t: 'Empezar de nuevo', go: (x) => { x(); start(); } }, { t: 'Mejor no', cls: 'claro', go: (x) => x() }], () => undefined, 'chica'); } : start }, 'Alistarse'));
  };
  const draw = (): void => {
    const d = NATIONS[n], c = loadCareer(n);
    for (const k of cards) { k.el.classList.toggle('si', k.id === n); k.el.setAttribute('aria-pressed', String(k.id === n)); }
    clear(side); side.style.setProperty('--eq', d.ui);
    const box = h('div', { class: 'tramite' });
    if (c) {
      const go = h('button', { class: 'btn gordo', onclick: () => { app.sound.click('sello'); war.use(c); } }, finished(c) ? 'Volver al frente' : 'Continuar');
      box.append(h('div', { class: 'enmarcha' }, h('b', null, c.squad), h('p', null, `${doneCount(c)} de ${MISSIONS.length} misiones y ${earned(c)} medallas. ${DIFFICULTIES[c.difficulty]!.name}${c.iron ? ', con muerte definitiva' : ''}.`), h('div', { class: 'dos' }, go, h('button', { class: 'btn claro', onclick: () => { app.sound.click('abre'); clear(box); box.append(form(true)); box.querySelector<HTMLElement>('input')?.focus(); } }, 'Empezar de nuevo'))));
    } else box.append(form(false));
    add(side, h('div', { class: 'estampa' }, h('img', { src: app.studio.pig(n, 'heroe', 5, { full: true, px: 300, act: 'saluda', at: 0.6 }), alt: '', width: 190, height: 190 })), h('div', { class: 'pais' }, h('h2', null, badge(n), d.name), h('p', { class: 'lema' }, `«${d.motto}»`), h('p', null, d.desc)), box);
  };
  draw(); work();
  const back = (): void => { app.sound.click('cierra'); if (war.c) war.map(); else app.title(); };
  return { el: h('main', { class: 'pagina alistar' }, pageHead('Alistamiento', back), h('div', { class: 'oficina' }, h('div', { class: 'latas' }, ...cards.map((k) => k.el)), side)), back, focus: cards.find((k) => k.id === n)?.el ?? null, music: 'cantina', dispose: () => { alive = false; cancelAnimationFrame(job); } };
}
