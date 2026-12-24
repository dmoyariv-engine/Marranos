import { Rng } from '../../core/rng';
import { NATIONS, PLAYABLE_NATIONS, type NationId } from '../../data/nations';
import { prop } from '../../data/props';
import type { App } from '../../game/app';
import type { Page } from '../../game/menus';
import { DIFF_NAMES, loadSkirmish, MODES, saveSkirmish, squadText, TEMPLATE_IDS, TEMPLATES, type SkirmishMode, type SkirmishTeam } from '../../game/skirmish';
import { decodeMap, encodeMap, generateMap, GEN_LANDS, randomSettings, type GenSettings } from '../../maps/generator';
import type { Difficulty } from '../../sim/types';
import { badge } from '../badges';
import { add, clear, h, icon } from '../dom';
import { paintMap } from '../mapPaint';
import { copyText, pageHead, toggle, wheel } from '../widgets';

const BIOME = ['Dehesa', 'Costa', 'Montaña', 'Desierto', 'Nieve', 'Volcán', 'Pantano'], SIZE = ['Pequeño', 'Mediano', 'Grande'], SKY = ['Mañana', 'Mediodía', 'Tarde', 'Noche', 'Nublado', 'Tormenta'];
const LAND: Record<(typeof GEN_LANDS)[number], string> = { continente: 'Tierra firme', isla: 'Isla', archipielago: 'Archipiélago', rio: 'Río' };
const nums = (l: readonly string[]): (readonly [number, string])[] => l.map((t, i) => [i, t] as const);

/** Vista aérea del mapa elegido. */
export function preview(set: GenSettings, teams: { nation: NationId }[], mode: SkirmishMode, cv: HTMLCanvasElement): string {
  const m = generateMap(set, teams.length, mode);
  cv.width = cv.height = 220;
  paintMap(cv, m.terrain, m.biome, m.waterKind, m.props.map((p) => ({ x: p.x, z: p.z, yaw: p.yaw, scale: p.scale, hp: prop(p.prop).hp || 0 })));
  const g = cv.getContext('2d')!, k = 220 / m.size, half = m.size / 2;
  m.spawns.forEach((s, i) => {
    if (!teams[i] || !s.length) return;
    const x = s.reduce((a, q) => a + q.x, 0) / s.length, z = s.reduce((a, q) => a + q.z, 0) / s.length;
    g.fillStyle = NATIONS[teams[i]!.nation].ui; g.strokeStyle = '#2b1a1e'; g.lineWidth = 3; g.beginPath(); g.arc((x + half) * k, (z + half) * k, 9, 0, 7); g.fill(); g.stroke();
  });
  for (const z of m.zones) { g.strokeStyle = '#ffd75a'; g.lineWidth = 3; g.beginPath(); g.arc((z.x + half) * k, (z.z + half) * k, z.r * k, 0, 7); g.stroke(); }
  return m.name;
}

/** Montar una partida suelta: bandos, reglas y mapa. */
export function skirmishPage(app: App): Page {
  const s = loadSkirmish(), rng = new Rng((Date.now() ^ (Math.random() * 1e9)) >>> 0), click = (): void => app.sound.click('pasa');
  const teams = h('div', { class: 'bandas' }), map = h('div', { class: 'plano' }), rules = h('div', { class: 'reglas' });
  const cv = h('canvas', { class: 'vista', 'aria-label': 'Vista del mapa' }), name = h('h3', null, ''), code = h('input', { type: 'text', class: 'codigo', 'aria-label': 'Código del mapa', maxlength: '13', autocomplete: 'off', spellcheck: 'false' }), say = h('p', { class: 'dicho', role: 'status' });
  let timer = 0;
  const redraw = (): void => { clearTimeout(timer); code.value = encodeMap(s.map); timer = window.setTimeout(() => { name.textContent = preview(s.map, s.teams, s.mode, cv); }, 60); };
  const save = (): void => saveSkirmish(s);
  const free = (me?: NationId): NationId[] => ([...PLAYABLE_NATIONS, 'lobos'] as NationId[]).filter((n) => n === me || !s.teams.some((t) => t.nation === n));

  const drawTeams = (): void => {
    clear(teams);
    s.teams.forEach((t, i) => {
      const nat = wheel('Ejército', free(t.nation).map((n) => [n, h('span', { class: 'nacion' }, badge(n), NATIONS[n].short)] as const), t.nation, (v) => { t.nation = v; save(); drawTeams(); redraw(); refocus(i, 'Ejército'); }, click);
      const who = t.control === 'humano' ? 4 : t.difficulty;
      const squad = h('small', null, squadText(t.squad, s.pigs));
      teams.append(h('section', { class: 'banda', style: `--eq:${NATIONS[t.nation].ui}`, 'aria-label': NATIONS[t.nation].name },
        h('img', { src: app.studio.pig(t.nation, TEMPLATES[t.squad].pigs[0]!, 3), alt: '', width: 92, height: 92 }),
        h('div', null, nat,
          wheel('Manda', [[4, 'Un jugador'], ...DIFF_NAMES.map((d, k) => [k, `Máquina: ${d.toLowerCase()}`] as const)], who, (v) => { t.control = v === 4 ? 'humano' : 'ia'; if (v < 4) t.difficulty = v as Difficulty; save(); }, click),
          wheel('Pelotón', TEMPLATE_IDS.map((id) => [id, TEMPLATES[id].name] as const), t.squad, (v) => { t.squad = v; squad.textContent = squadText(v, s.pigs); save(); (teams.children[i]!.querySelector('img') as HTMLImageElement).src = app.studio.pig(t.nation, TEMPLATES[v].pigs[0]!, 3); }, click),
          s.teams.length > 2 ? wheel('Alianza', s.teams.map((_, k) => [k, k === i ? 'Por su cuenta' : `Con ${NATIONS[s.teams[k]!.nation].short}`] as const), t.side, (v) => { t.side = v; fixSides(); save(); }, click) : null, squad),
        s.teams.length > 2 ? h('button', { class: 'quita', 'aria-label': `Quitar a ${NATIONS[t.nation].name}`, onclick: () => { s.teams.splice(i, 1); s.teams.forEach((q, k) => { q.side = k; }); save(); app.sound.click('cierra'); drawTeams(); redraw(); } }, icon('cruz')) : null));
    });
    if (s.teams.length < 4) teams.append(h('button', { class: 'suma', onclick: () => { const t: SkirmishTeam = { nation: free()[0]!, control: 'ia', difficulty: 1, squad: 'surtido', side: s.teams.length }; s.teams.push(t); save(); app.sound.click('abre'); drawTeams(); redraw(); } }, 'Añadir otro ejército'));
  };
  /** Una alianza apunta siempre al primero del grupo, sin cadenas. */
  const fixSides = (): void => { s.teams.forEach((t, i) => { if (t.side !== i && s.teams[t.side] && s.teams[t.side]!.side !== t.side) t.side = s.teams[t.side]!.side; }); if (new Set(s.teams.map((t) => t.side)).size < 2) s.teams[s.teams.length - 1]!.side = s.teams.length - 1; };
  const refocus = (i: number, label: string): void => { teams.children[i]?.querySelector<HTMLElement>(`[aria-label="${label}: siguiente"]`)?.focus({ preventScroll: true }); };

  const drawRules = (): void => {
    clear(rules);
    const note = h('small', { class: 'nota' }, MODES[s.mode].desc);
    add(rules, h('h2', null, 'Reglas'),
      wheel('Modo', (Object.keys(MODES) as SkirmishMode[]).map((m) => [m, MODES[m].name] as const), s.mode, (v) => { s.mode = v; save(); drawRules(); redraw(); rules.querySelector<HTMLElement>('button.der')?.focus({ preventScroll: true }); }, click), note,
      wheel('Marranos por bando', [2, 3, 4, 5, 6, 7, 8].map((n) => [n, String(n)] as const), s.pigs, (v) => { s.pigs = v; save(); drawTeams(); }, click),
      wheel('Turno', [15, 30, 45, 60, 90].map((n) => [n, `${n} segundos`] as const), s.turnTime, (v) => { s.turnTime = v; save(); }, click),
      wheel('Cajas', nums(['Ninguna', 'Algunas', 'A espuertas']), s.crates, (v) => { s.crates = v; save(); }, click),
      s.mode === 'supervivencia' ? wheel('Muerte súbita', [[0, 'Nunca'], ...[8, 12, 15, 20].map((n) => [n, `Tras ${n} rondas`] as const)], s.rounds, (v) => { s.rounds = v; save(); }, click)
        : wheel('Puntos para ganar', [3, 5, 8, 12].map((n) => [n, String(n)] as const), s.score, (v) => { s.score = v; save(); }, click),
      s.mode !== 'supervivencia' ? wheel('Límite', [[0, 'Sin límite'], ...[10, 15, 20].map((n) => [n, `${n} rondas`] as const)], s.rounds, (v) => { s.rounds = v; save(); }, click) : null);
  };

  const drawMap = (): void => {
    clear(map);
    const m = s.map, w = (label: string, l: readonly string[], k: 'size' | 'biome' | 'land' | 'relief' | 'mines' | 'build' | 'sky'): HTMLElement => wheel(label, nums(l), m[k], (v) => { m[k] = v; save(); redraw(); }, click);
    map.append(h('h2', null, 'Mapa'), h('div', { class: 'marco' }, cv, name),
      h('div', { class: 'dos' }, h('button', { class: 'btn mostaza peq', onclick: () => { s.map = randomSettings(rng); save(); app.sound.click('sello'); drawMap(); redraw(); map.querySelector<HTMLElement>('.btn')?.focus({ preventScroll: true }); } }, icon('dado'), 'Otro mapa'),
        h('button', { class: 'btn claro peq', onclick: () => { void copyText(encodeMap(s.map), code).then((ok) => { say.textContent = ok ? 'Código copiado.' : 'Copia el código a mano.'; app.sound.click(ok ? 'premio' : 'error'); }); } }, icon('copiar'), 'Copiar código')),
      h('label', { class: 'pega' }, h('span', { class: 'tag' }, 'Código'), code), say,
      h('div', { class: 'ruedas' }, w('Tamaño', SIZE, 'size'), w('Paisaje', BIOME, 'biome'), w('Terreno', GEN_LANDS.map((l) => LAND[l]), 'land'), w('Relieve', ['Llano', 'Ondulado', 'Quebrado', 'De cabras'], 'relief'), w('Edificios', ['Cuatro casas', 'Aldea', 'Pueblo'], 'build'), w('Minas', ['Ninguna', 'Pocas', 'Bastantes', 'Una barbaridad'], 'mines'), w('Cielo', SKY, 'sky')),
      toggle('Vehículos', m.vehicles, (v) => { m.vehicles = v; save(); redraw(); click(); }), toggle('Simétrico', m.mirror, (v) => { m.mirror = v; save(); redraw(); click(); }));
  };
  code.addEventListener('change', () => { const d = decodeMap(code.value); if (d) { s.map = d; save(); say.textContent = 'Mapa cargado.'; app.sound.click('premio'); drawMap(); redraw(); } else { say.textContent = 'Ese código no es de aquí. Son nueve letras y números, como 0F3-K7Q-2MZ.'; app.sound.click('error'); code.value = encodeMap(s.map); } });

  drawTeams(); drawRules(); drawMap(); redraw();
  const back = (): void => { app.sound.click('cierra'); app.title(); }, start = h('button', { class: 'btn gordo', onclick: () => { app.sound.click('sello'); saveSkirmish(s); app.playSkirmish(s); } }, '¡Al barro!');
  return { el: h('main', { class: 'pagina escaramuza' }, pageHead('Escaramuza', back), h('div', { class: 'tablero' }, h('div', { class: 'papel hueco' }, h('h2', null, 'Ejércitos'), teams), h('div', { class: 'papel hueco' }, map), h('div', { class: 'papel hueco' }, rules, h('div', { class: 'salida' }, start)))), back, focus: start, dispose: () => clearTimeout(timer) };
}
