import { h, icon, type Kid } from './dom';

/** Selector con flechas: se maneja igual con ratón, dedo, teclado o mando. */
export function wheel<T>(label: string, options: readonly (readonly [T, Kid])[], value: T, change: (v: T) => void, sound: () => void = () => undefined): HTMLElement & { set: (v: T) => void } {
  let i = Math.max(0, options.findIndex((o) => Object.is(o[0], value)));
  const out = h('span', { class: 'valor', 'aria-live': 'polite' });
  const draw = (): void => { out.replaceChildren(); const v = options[i]![1]; out.append(v instanceof Node ? v : String(v)); };
  const go = (d: number) => (): void => { i = (i + d + options.length) % options.length; draw(); sound(); change(options[i]![0]); };
  const el = h('div', { class: 'rueda', role: 'group', 'aria-label': label }, h('span', { class: 'tag' }, label), h('div', null, h('button', { 'aria-label': `${label}: anterior`, onclick: go(-1) }, icon('atras')), out, h('button', { class: 'der', 'aria-label': `${label}: siguiente`, onclick: go(1) }, icon('atras'))));
  draw();
  return Object.assign(el, { set: (v: T) => { const k = options.findIndex((o) => Object.is(o[0], v)); if (k >= 0) { i = k; draw(); } } });
}

/** Interruptor con texto. */
export function toggle(label: string, value: boolean, change: (v: boolean) => void, note = ''): HTMLElement {
  const id = `in-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return h('div', { class: 'opcion' }, h('label', { for: id }, label, note ? h('small', null, note) : null), h('input', { id, type: 'checkbox', class: 'llave', checked: value, onchange: (e: Event) => change((e.target as HTMLInputElement).checked) }));
}

/** Copia al portapapeles y lo cuenta; si el navegador no deja, selecciona el texto. */
export async function copyText(text: string, field?: HTMLInputElement): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* sin permiso */ }
  if (field) { field.focus(); field.select(); try { return document.execCommand('copy'); } catch { /* nada */ } }
  return false;
}

/** Cabecera de página: volver, título y lo que haga falta a la derecha. */
export function pageHead(title: string, back: () => void, ...right: Kid[]): HTMLElement {
  return h('header', { class: 'tope' }, h('button', { class: 'btn claro peq vuelve', onclick: back }, icon('atras'), 'Volver'), h('h1', null, title), h('div', { class: 'derecha' }, right));
}
