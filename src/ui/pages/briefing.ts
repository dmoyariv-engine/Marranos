import { fill, goalsOf, MISSIONS, REGIONS, type MissionDef } from '../../campaign';
import { CLASSES, TRAITS } from '../../data/classes';
import { NATIONS } from '../../data/nations';
import { de, num } from '../../data/press';
import { prop } from '../../data/props';
import type { App } from '../../game/app';
import { castOf, lifeOf, medalsOf, suggest, type Recruit } from '../../game/career';
import type { Page } from '../../game/menus';
import type { War } from '../../game/war';
import { badge, insignia } from '../badges';
import { h, icon } from '../dom';
import { paintMap } from '../mapPaint';
import { pageHead } from '../widgets';

/** Telegrama del general, plano de la zona y quién va. */
export function briefPage(app: App, war: War, m: MissionDef, picked?: number[], note = ''): Page {
  const c = war.c!, cast = castOf(c, m.region), rec = c.done[m.id], foes = m.foes(cast), chosen = new Set<number>();
  // Repiten los de la última vez; los huecos se cubren con lo mejor que quede.
  for (const p of [...(picked ?? []).map((id) => c.pigs.find((q) => q.id === id)).filter((q): q is Recruit => !!q), ...suggest(c, c.pigs.length)]) if (chosen.size < m.deploy) chosen.add(p.id);
  let alive = true;
  const go = h('button', { class: 'btn gordo', onclick: () => { app.sound.click('sello'); app.sound.hushVoices(); war.fight(m, c.pigs.filter((p) => chosen.has(p.id))); } }, '¡Al frente!'), count = h('p', { class: 'cupo', role: 'status' });
  const cards = c.pigs.map((p) => {
    const d = CLASSES[p.cls], el = h('button', { class: `quinto${p.rest ? ' herido' : ''}`, 'aria-label': `${p.name}, ${d.name}`, onclick: () => {
      if (chosen.has(p.id)) { chosen.delete(p.id); app.sound.click('cierra'); } else if (chosen.size >= m.deploy) {
        // Con el cupo lleno, el que se toca entra por el último elegido.
        const l = [...chosen]; chosen.delete(l[l.length - 1]!); chosen.add(p.id); app.sound.click('pasa');
      } else { chosen.add(p.id); app.sound.click('pasa'); }
      paint();
    } }, h('img', { src: app.studio.pig(c.nation, p.cls, p.id), alt: '', width: 76, height: 76 }), h('span', null, h('b', null, p.name), h('span', { class: 'clase' }, insignia(p.cls), d.name), h('small', { title: TRAITS[p.trait].desc }, p.rest ? `Curándose: solo ${lifeOf(p)} de vida` : `${lifeOf(p)} de vida. ${TRAITS[p.trait].name}`)), h('i', null, icon('ok')));
    return { p, el };
  });
  const paint = (): void => {
    for (const { p, el } of cards) { const on = chosen.has(p.id); el.classList.toggle('si', on); el.setAttribute('aria-pressed', String(on)); }
    count.textContent = chosen.size === m.deploy ? `Van ${num(m.deploy)}.` : `Van ${chosen.size} de ${m.deploy}.`; go.disabled = !chosen.size;
  };
  paint();
  const cv = h('canvas', { class: 'vista', role: 'img', 'aria-label': `Plano de ${m.place}`, width: 260, height: 260 });
  // Levantar el mapa cuesta: se hace cuando la página ya se ve.
  const timer = setTimeout(() => {
    if (!alive) return;
    const t = m.map(); paintMap(cv, t.terrain, t.biome, t.waterKind, t.props.map((p) => ({ x: p.x, z: p.z, yaw: p.yaw, scale: p.scale, hp: prop(p.prop).hp || 0 }))); cv.classList.add('lista');
    app.sound.narrate(fill(m.brief.join(' '), cast), 'cochinillo');
  }, 520);
  const back = (): void => { app.sound.click('cierra'); war.map(m.region); }, i = MISSIONS.indexOf(m) + 1, got = [['Victoria', !!rec], ['Volver todos', !!rec?.clean], [m.challenge.text, !!rec?.challenge]] as const;
  const el = h('main', { class: 'pagina orden' }, pageHead(m.title, back, h('span', { class: 'cuenta chica' }, `Misión ${i}, ${REGIONS[m.region - 1]!.name}`)),
    note ? h('p', { class: 'baja', role: 'status' }, note) : null,
    !note && !Object.keys(c.done).length && !app.feats.has('instruccion') ? h('div', { class: 'baja novato' }, h('img', { src: app.studio.pig('espana', 'comando', 2), alt: '', width: 58, height: 58 }), h('p', null, '¿Primera vez con el casco puesto? El sargento Morcón te enseña los mandos en cinco minutos.'), h('button', { class: 'btn peq mostaza', onclick: () => { app.sound.click('pulsa'); app.training(() => war.brief(m.id, [...chosen])); } }, 'Ir a la instrucción')) : null,
    h('div', { class: 'mesa' },
      h('section', { class: 'papelico' }, h('header', null, h('img', { src: app.studio.pig('espana', 'heroe', 5, { px: 200 }), alt: '', width: 96, height: 96 }), h('div', null, h('h2', null, 'Telegrama del general'), h('p', null, `Para ${c.squad}, en ${m.place}`))),
        h('div', { class: 'cable' }, ...m.brief.map((t) => h('p', null, fill(t, cast)))),
        h('div', { class: 'plano' }, cv, h('div', null, h('h3', null, 'Qué hay que hacer'), h('ul', { class: 'encargos' }, ...goalsOf(m, cast).filter((g) => !g.later).map((g) => h('li', null, g.text))),
          h('h3', null, 'Quién espera'), h('ul', { class: 'rivales' }, ...foes.map((f) => h('li', null, badge(f.nation), h('span', null, `${num(f.pigs.length).replace(/^./, (q) => q.toUpperCase())} ${de(NATIONS[f.nation].the)}`)))))),
        h('div', { class: 'premios' }, h('h3', null, rec ? `Medallas: ${medalsOf(rec)}` : 'Medallas'), h('ul', null, ...got.map(([t, ok]) => h('li', { class: ok ? 'si' : '' }, icon('medalla'), h('span', null, t)))))),
      h('section', { class: 'papel hueco leva' }, h('h2', null, m.deploy === 5 ? 'Elige a cinco' : `Elige a ${num(m.deploy)}`), h('div', { class: 'quintos' }, ...cards.map((k) => k.el)), h('div', { class: 'salir' }, count, go))));
  return { el, back, focus: go, music: 'cantina', dispose: () => { alive = false; clearTimeout(timer); app.sound.hushVoices(); } };
}
