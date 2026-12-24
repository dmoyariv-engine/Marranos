import type { Ctx } from '../game/ctx';
import type { Device } from '../game/input';
import { TIPS } from '../data/lines';
import { h, icon, sausage } from './dom';
import { openOptions } from './options';

/** Pantalla de carga: una ristra que se va llenando y un consejo de cuartel. */
export class Loading {
  readonly el: HTMLElement;
  private readonly bar = sausage(9); private readonly what = h('p', { class: 'faena' });
  constructor(host: HTMLElement, title: string, sub = '') {
    this.bar.set(0);
    this.el = h('div', { class: 'carga' }, h('div', null, h('h2', null, title), sub ? h('p', { class: 'lugar' }, sub) : null, this.bar.el, this.what, h('p', { class: 'consejo' }, TIPS[Math.floor(Math.random() * TIPS.length)]!)));
    host.append(this.el);
  }
  set(k: number, what?: string): void { this.bar.set(k, false); if (what) this.what.textContent = `${what}…`; }
  done(): void { this.el.classList.add('fuera'); setTimeout(() => this.el.remove(), 420); }
}

const KEYS: Record<Device, [string, string[]][]> = {
  raton: [['Moverse', ['W', 'A', 'S', 'D']], ['Apuntar', ['Ratón']], ['Atacar (mantén para cargar)', ['Clic izq.']], ['Mirar de cerca', ['Clic der.']], ['Saltar', ['Espacio']], ['Andar y apuntar despacio', ['Mayús']], ['Macuto de armas', ['Q']], ['Cambiar de arma', ['Rueda']], ['Armas por secciones', ['1', '…', '7']], ['Otro marrano', ['C', 'X']], ['Subir o bajar de un vehículo', ['E']], ['Mapa', ['M']], ['Acabar el turno', ['Intro']], ['Avance rápido', ['F']], ['Recolocar la cámara', ['R']], ['Pausa', ['Esc']]],
  mando: [['Moverse', ['Palanca izq.']], ['Apuntar', ['Palanca der.']], ['Atacar (mantén para cargar)', ['RT']], ['Mirar de cerca', ['LT']], ['Saltar', ['A']], ['Macuto de armas', ['Y']], ['Cambiar de arma', ['LB', 'RB']], ['Otro marrano', ['Cruceta abajo']], ['Vehículos', ['X']], ['Mapa', ['Cruceta arriba']], ['Acabar el turno', ['Select']], ['Pausa', ['Start']]],
  tactil: [['Moverse', ['Arrastra a la izquierda']], ['Apuntar', ['Arrastra a la derecha']], ['Atacar', ['Botón rojo']], ['Macuto de armas', ['Toca el arma']], ['Mapa', ['Toca el radar']]],
};

export function helpTable(d: Device): HTMLElement { return h('ul', { class: 'teclas' }, ...KEYS[d].map(([t, k]) => h('li', null, h('span', null, t), h('span', null, ...k.map((q) => (q === '…' ? q : h('kbd', null, q))))))); }

/** Ventana de papel con título, contenido y botones. */
export function sheet(ctx: Ctx, title: string, body: (HTMLElement | null)[], buttons: { t: string; cls?: string; go: (close: () => void) => void }[], onBack?: () => void, cls = ''): () => void {
  const close = (): void => { end(); root.remove(); };
  const back = onBack ? (): void => { close(); ctx.sound.click('cierra'); onBack(); } : close;
  const root = h('div', { class: 'velo encima' }, h('div', { class: `papel hoja ${cls}`, role: 'dialog', 'aria-label': title }, h('div', { class: 'cabecera' }, h('h2', null, title)), ...body, h('div', { class: 'botones' }, ...buttons.map((b) => h('button', { class: `btn ${b.cls ?? ''}`, onclick: () => { ctx.sound.click(); b.go(close); } }, b.t)))));
  ctx.ui.append(root);
  const end = ctx.input.menu(root, back);
  const bs = root.querySelectorAll<HTMLElement>('.botones .btn'); (bs[bs.length - 1])?.focus({ preventScroll: true });
  return close;
}

export function openHelp(ctx: Ctx, onClose: () => void): void { sheet(ctx, 'Controles', [helpTable(ctx.input.device)], [{ t: 'Entendido', go: (c) => { c(); onClose(); } }], onClose); }

/** Menú de pausa. */
export function openPause(ctx: Ctx, title: string, o: { resume: () => void; restart: () => void; quit: () => void; quitText: string; lose?: string; extra?: { t: string; go: () => void } }): () => void {
  const lose = o.lose ?? 'Se pierde lo que llevas de batalla.';
  const close = (): void => { end(); root.remove(); }, go = (f: () => void) => (): void => { ctx.sound.click(); close(); f(); };
  const ask = (t: string, text: string, yes: string, f: () => void) => (): void => { ctx.sound.click(); sheet(ctx, t, [h('p', null, text)], [{ t: yes, cls: '', go: (c) => { c(); close(); f(); } }, { t: 'Mejor no', cls: 'claro', go: (c) => c() }], () => undefined, 'chica'); };
  const root = h('div', { class: 'velo' }, h('div', { class: 'papel hoja chica', role: 'dialog', 'aria-label': 'Pausa' }, h('div', { class: 'cabecera' }, h('h2', null, 'Pausa para el bocata')), h('p', null, title), h('div', { class: 'columna' },
    h('button', { class: 'btn', onclick: go(o.resume) }, 'Seguir'), o.extra ? h('button', { class: 'btn verde', onclick: go(o.extra.go) }, o.extra.t) : null, h('button', { class: 'btn claro', onclick: () => { ctx.sound.click('abre'); openHelp(ctx, () => undefined); } }, 'Controles'), h('button', { class: 'btn claro', onclick: () => { ctx.sound.click('abre'); openOptions(ctx); } }, icon('engranaje'), 'Opciones'),
    h('button', { class: 'btn claro', onclick: ask('¿Empezar de nuevo?', lose, 'Empezar de nuevo', o.restart) }, 'Empezar de nuevo'), h('button', { class: 'btn claro', onclick: ask('¿Retirada?', lose, o.quitText, o.quit) }, icon('salir'), o.quitText))));
  ctx.ui.append(root);
  const end = ctx.input.menu(root, go(o.resume));
  (root.querySelector('.btn') as HTMLElement).focus({ preventScroll: true });
  return close;
}
