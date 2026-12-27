import { BRANCH_INFO, CLASSES, TRAITS, type Branch, type ClassId } from '../../data/classes';
import { weapon, type WeaponId } from '../../data/weapons';
import type { App } from '../../game/app';
import { canPromote, demote, lifeOf, medals, promote, refund, type Recruit } from '../../game/career';
import type { Page } from '../../game/menus';
import type { War } from '../../game/war';
import { insignia } from '../badges';
import { add, clear, h, icon } from '../dom';
import { sheet } from '../overlays';
import { ammoText } from '../weaponInfo';
import { pageHead } from '../widgets';

const BRANCHES: readonly Branch[] = ['artilleria', 'ingenieros', 'inteligencia', 'sanidad', 'asalto', 'oficial'];
const ofBranch = (b: Branch): ClassId[] => (Object.keys(CLASSES) as ClassId[]).filter((k) => CLASSES[k].branch === b && k !== 'jefe').sort((p, q) => CLASSES[p].rank - CLASSES[q].rank);
const parent = (k: ClassId): ClassId | undefined => (Object.keys(CLASSES) as ClassId[]).find((q) => CLASSES[q].next.includes(k));
/** Clases por las que ha pasado, sin contar la actual. La rama anterior a comando no se recuerda. */
const past = (k: ClassId): Set<ClassId> => { const s = new Set<ClassId>(); let at = parent(k); while (at && CLASSES[at].branch === CLASSES[k].branch) { s.add(at); at = parent(at); } return s; };
const medalText = (n: number): string => (n === 1 ? 'una medalla' : `${n} medallas`);
const perks = (id: ClassId): string[] => { const d = CLASSES[id]; return [d.sapper && 'Ve las minas', d.stealth && 'No sale en el radar', d.swimmer && 'Nada sin cansarse', d.soft && 'Cae de pie', (d.speed ?? 1) > 1.03 && 'Corre más'].filter(Boolean) as string[]; };

/** El cuartel: la tropa, su historial y el escalafón. */
export function barracksPage(app: App, war: War, leave: () => void, first?: number): Page {
  const c = war.c!, list = h('ul', { class: 'tropa-lista' }), card = h('section', { class: 'papel hueco hoja-servicio' }), ladder = h('section', { class: 'papel hueco escalafon' }), purse = h('span', { class: 'cuenta' });
  let p: Recruit = c.pigs.find((q) => q.id === first) ?? c.pigs.find((q) => canPromote(c, q)) ?? c.pigs[0]!, look: ClassId | null = null, cheer = false;
  const pick = (q: Recruit): void => { p = q; look = CLASSES[p.cls].next.length === 1 && canPromote(c, p) ? CLASSES[p.cls].next[0]! : null; };
  pick(p);

  const drawList = (): void => {
    clear(list);
    for (const q of c.pigs) list.append(h('li', null, h('button', { class: `quinto${q === p ? ' si' : ''}${q.rest ? ' herido' : ''}`, 'aria-pressed': String(q === p), onclick: () => { pick(q); app.sound.click('pasa'); draw(); list.querySelector<HTMLElement>('.si')?.focus({ preventScroll: true }); } },
      h('img', { src: app.studio.pig(c.nation, q.cls, q.id), alt: '', width: 58, height: 58 }), h('span', null, h('b', null, q.name), h('span', { class: 'clase' }, insignia(q.cls), CLASSES[q.cls].name)), canPromote(c, q) ? h('em', { title: 'Puede ascender' }, icon('flecha')) : null)));
  };
  const kit = (id: ClassId, old: ClassId | null): HTMLElement => h('div', { class: 'macuto' }, ...(Object.entries(CLASSES[id].kit) as [WeaponId, number][]).filter(([w]) => w !== 'pasar').map(([w, n]) => h('span', { class: old && !(w in CLASSES[old].kit) ? 'nuevo' : '', title: weapon(w).name }, h('img', { src: app.studio.weapon(w), alt: weapon(w).name }), h('small', null, ammoText(n)))));
  const drawCard = (): void => {
    const id = look ?? p.cls, d = CLASSES[id], can = !!look && CLASSES[p.cls].next.includes(look) && d.cost <= medals(c), T = TRAITS[p.trait];
    const name = h('input', { type: 'text', class: 'codigo', id: 'in-nombre', value: p.name, maxlength: '22', autocomplete: 'off', spellcheck: 'false', onchange: () => { const v = name.value.trim(); if (v) { p.name = v; war.save(); app.sound.click('sello'); drawList(); } else name.value = p.name; } });
    clear(card);
    add(card, h('div', { class: 'retrato' }, h('img', { src: app.studio.pig(c.nation, id, p.id, { full: true, px: 300, yaw: 0.45, ...(cheer ? { act: 'celebra' as const, at: 0.75 } : {}) }), alt: '', width: 220, height: 220 }), h('label', { for: 'in-nombre', class: 'oculto-visual' }, 'Nombre'), name),
      h('div', { class: 'datos' },
        h('h2', null, insignia(id), look ? `De ${CLASSES[p.cls].name.toLowerCase()} a ${d.name.toLowerCase()}` : d.name), h('p', null, d.desc),
        h('p', { class: 'vida-clase' }, look ? `${CLASSES[p.cls].hp} de vida, que pasan a ${d.hp}.` : p.rest ? `${lifeOf(p)} de ${d.hp} de vida: se está curando.` : `${d.hp} de vida.`), perks(id).length ? h('ul', { class: 'notas' }, ...perks(id).map((t) => h('li', null, t))) : null,
        kit(id, look ? p.cls : null),
        look ? h('div', { class: 'dos' }, h('button', { class: 'btn', disabled: !can, onclick: () => { if (!promote(c, p, look!)) return; const top = p.cls === 'pata_negra'; app.sound.click('premio'); war.save(); if (top) app.feats.give('pata_negra'); cheer = true; pick(p); look = null; draw(); cheer = false; (ladder.querySelector<HTMLElement>('.puede') ?? list.querySelector<HTMLElement>('.si'))?.focus({ preventScroll: true }); } }, can ? `Ascender por ${medalText(d.cost)}` : CLASSES[p.cls].next.includes(look) ? `Cuesta ${medalText(d.cost)}` : 'Todavía no'), h('button', { class: 'btn claro', onclick: () => { look = null; app.sound.click('cierra'); draw(); } }, 'Dejarlo como está'))
          : h('dl', { class: 'historial' }, ...([['Batallas', p.battles], ['Bajas', p.kills], ['Daño', p.dmg], ['Vida curada', p.healed], ['Veces en la bodega', p.falls]] as const).map(([t, n]) => h('div', null, h('dt', null, t), h('dd', null, String(n))))),
        look ? null : h('p', { class: 'rasgo' }, h('b', null, T.name), ` ${T.desc}`),
        !look && p.cls !== 'recluta' ? h('button', { class: 'enlace', onclick: () => { app.sound.click(); sheet(app, '¿Volver a recluta?', [h('p', null, `${p.name} pierde el rango y recuperas ${refund(p) ? medalText(refund(p)) : 'nada'}. Una se la queda el papeleo.`)], [{ t: 'Que vuelva a recluta', go: (x) => { x(); demote(c, p); war.save(); app.sound.click('sello'); pick(p); draw(); } }, { t: 'Mejor no', cls: 'claro', go: (x) => x() }], () => undefined, 'chica'); } }, 'Volver a recluta') : null));
  };
  const drawLadder = (): void => {
    const n = medals(c), done = past(p.cls); clear(ladder);
    ladder.append(h('h2', null, 'Escalafón'), h('div', { class: 'ramas' }, ...BRANCHES.map((b) => {
      const info = BRANCH_INFO[b];
      return h('div', { class: 'rama', role: 'group', 'aria-label': info.name, style: `--r:${info.color}` }, h('span', { class: 'cuerpo' }, info.name), ...ofBranch(b).map((k) => {
        const d = CLASSES[k], up = CLASSES[p.cls].next.includes(k), s = k === p.cls ? 'ya' : done.has(k) ? 'hecho' : up ? (d.cost <= n ? 'puede' : 'caro') : 'lejos';
        return h('button', { class: `grado ${s}${look === k ? ' elegido' : ''}`, title: d.name, 'aria-label': `${d.name}${up ? `, cuesta ${medalText(d.cost)}` : ''}`, onclick: () => { look = k === p.cls ? null : k; app.sound.click('pasa'); draw(); ladder.querySelector<HTMLElement>('.elegido, .ya')?.focus({ preventScroll: true }); if (matchMedia('(max-width: 980px)').matches) card.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }, insignia(k), h('span', null, d.name), up ? h('small', null, icon('medalla'), String(d.cost)) : null);
      }));
    })), h('p', { class: 'nota' }, CLASSES[p.cls].next.length ? `Con ${n ? medalText(n) : 'cero medallas'} por gastar.` : 'Más arriba ya solo queda la vitrina.'));
  };
  const draw = (): void => { purse.replaceChildren(icon('medalla'), ` ${medals(c)}`); drawList(); drawCard(); drawLadder(); };
  draw();
  const back = (): void => { app.sound.click('cierra'); leave(); };
  return { el: h('main', { class: 'pagina cuartel' }, pageHead('Cuartel', back, purse), h('div', { class: 'barracon' }, list, card, ladder)), back, focus: list.querySelector<HTMLElement>('.si'), music: 'cantina' };
}
