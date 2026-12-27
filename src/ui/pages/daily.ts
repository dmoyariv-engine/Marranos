import { NATIONS } from '../../data/nations';
import type { App } from '../../game/app';
import type { Page } from '../../game/menus';
import { dateText } from '../../game/report';
import { dailySetup, loadDaily, squadText, streak, today, type DailyRecord } from '../../game/skirmish';
import { badge } from '../badges';
import { h, icon } from '../dom';
import { pageHead } from '../widgets';
import { preview } from './skirmish';

const fromKey = (k: string): Date => { const [y, m, d] = k.split('-').map(Number); return new Date(y!, m! - 1, d!); };

/** Texto para presumir por ahí. */
export function shareText(r: DailyRecord, of: number): string {
  const d = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long' }).format(fromKey(r.day)), n = streak();
  return `Marranos, batalla del ${d}\n${r.won ? `Victoria en ${r.rounds} ${r.rounds === 1 ? 'ronda' : 'rondas'}` : 'Derrota con honor'} · en pie ${'●'.repeat(r.left)}${'○'.repeat(Math.max(0, of - r.left))}${r.won && n > 1 ? `\nRacha: ${n} días` : ''}`;
}

/** La misma batalla para todos durante un día. */
export function dailyPage(app: App): Page {
  const day = today(), { setup } = dailySetup(day), recs = loadDaily(), now = recs.find((r) => r.day === day), cv = h('canvas', { class: 'vista', 'aria-label': 'Vista del mapa' }), name = preview(setup.map, setup.teams, setup.mode, cv), n = streak(recs);
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); const k = today(d), r = recs.find((q) => q.day === k); return h('li', { class: r ? (r.won ? 'gana' : 'pierde') : '', title: `${dateText(d)}: ${r ? (r.won ? 'victoria' : 'derrota') : 'sin jugar'}` }, r ? icon(r.won ? 'ok' : 'cruz') : String(d.getDate())); });
  const back = (): void => { app.sound.click('cierra'); app.title(); }, go = h('button', { class: 'btn gordo', onclick: () => { app.sound.click('sello'); app.playDaily(); } }, now ? 'Intentarlo otra vez' : '¡Al barro!');
  return { back, focus: go, el: h('main', { class: 'pagina' }, pageHead('Batalla del día', back), h('div', { class: 'papel hueco diaria' },
    h('div', { class: 'marco' }, cv, h('h3', null, name)),
    h('div', { class: 'datos' }, h('h2', null, dateText()), h('p', null, 'Mismo mapa, mismas tropas y mismo viento para todo el mundo. Cambia a medianoche.'),
      h('ul', { class: 'rivales' }, ...setup.teams.map((t, i) => h('li', { style: `--eq:${NATIONS[t.nation].ui}` }, badge(t.nation), h('span', null, h('b', null, i ? NATIONS[t.nation].name : `${NATIONS[t.nation].name} (tú)`), h('small', null, squadText(t.squad, setup.pigs)))))),
      now ? h('p', { class: 'hoy' }, now.won ? `Hoy ya has ganado: ${now.rounds} ${now.rounds === 1 ? 'ronda' : 'rondas'} y ${now.left} en pie. Solo cuenta tu mejor intento.` : 'Hoy has perdido. Todavía se puede arreglar.') : null,
      go, h('h3', null, n ? `Racha: ${n} ${n === 1 ? 'día' : 'días'}` : 'Últimos catorce días'), h('ol', { class: 'dias' }, ...days)))) };
}
