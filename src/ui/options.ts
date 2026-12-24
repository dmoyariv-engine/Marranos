import type { Ctx } from '../game/ctx';
import { resetSettings, setSetting, settings, type Settings } from '../game/settings';
import { clear, h, icon } from './dom';

type Row = { k: keyof Settings; t: string; note?: string } & ({ kind: 'si' } | { kind: 'barra'; min: number; max: number; step: number; show: (v: number) => string } | { kind: 'lista'; of: [string | number, string][] });
const pct = (v: number): string => `${Math.round(v * 100)} %`;

const SECTIONS: { name: string; rows: Row[] }[] = [
  { name: 'Imagen', rows: [
    { k: 'quality', t: 'Calidad', note: 'Se aplica en la siguiente batalla.', kind: 'lista', of: [['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta']] },
    { k: 'adaptive', t: 'Ajustar resolución sola', note: 'La baja un poco si el equipo se atasca.', kind: 'si' },
    { k: 'fov', t: 'Campo de visión', kind: 'barra', min: 48, max: 75, step: 1, show: (v) => `${v}°` },
    { k: 'shake', t: 'Temblor de cámara', kind: 'barra', min: 0, max: 1, step: 0.1, show: pct },
    { k: 'uiScale', t: 'Tamaño de los letreros', kind: 'barra', min: 0.8, max: 1.3, step: 0.05, show: pct },
  ] },
  { name: 'Sonido', rows: [
    { k: 'master', t: 'General', kind: 'barra', min: 0, max: 1, step: 0.05, show: pct }, { k: 'music', t: 'Música', kind: 'barra', min: 0, max: 1, step: 0.05, show: pct },
    { k: 'fx', t: 'Efectos', kind: 'barra', min: 0, max: 1, step: 0.05, show: pct }, { k: 'voice', t: 'Voces', kind: 'barra', min: 0, max: 1, step: 0.05, show: pct },
    { k: 'speech', t: 'Leer las frases en voz alta', note: 'Usa las voces del navegador, con el acento de cada país.', kind: 'si' }, { k: 'subtitles', t: 'Bocadillos', kind: 'si' },
  ] },
  { name: 'Partida', rows: [
    { k: 'aimHelp', t: 'Ayuda para apuntar', kind: 'lista', of: [['completa', 'Trayectoria entera'], ['parcial', 'Solo el principio'], ['nada', 'Ninguna']] },
    { k: 'followShots', t: 'Seguir mis disparos con la cámara', kind: 'si' }, { k: 'aiSpeed', t: 'Turnos del enemigo', kind: 'lista', of: [[1, 'Normal'], [2, 'Al doble'], [3, 'Al triple']] },
    { k: 'names', t: 'Nombre y vida sobre los marranos', kind: 'si' }, { k: 'glyphs', t: 'Símbolos además de colores', kind: 'si' }, { k: 'hints', t: 'Recordar las teclas', kind: 'si' }, { k: 'bigHeads', t: 'Cabezones', note: 'También cuentan para los tiros a la cabeza.', kind: 'si' },
  ] },
  { name: 'Controles', rows: [{ k: 'sens', t: 'Sensibilidad', kind: 'barra', min: 0.2, max: 3, step: 0.1, show: (v) => v.toFixed(1).replace('.', ',') }, { k: 'invertY', t: 'Invertir el eje vertical', kind: 'si' }] },
];

function control(r: Row, redraw: () => void, ctx: Ctx): HTMLElement {
  const v = settings[r.k], id = `op-${r.k}`, set = (x: unknown): void => setSetting(r.k, x as never);
  const label = h('label', { for: id }, r.t, r.note ? h('small', null, r.note) : null);
  if (r.kind === 'si') return h('div', { class: 'opcion' }, label, h('input', { id, type: 'checkbox', class: 'llave', checked: v as boolean, onchange: (e: Event) => { set((e.target as HTMLInputElement).checked); ctx.sound.click(); } }));
  if (r.kind === 'barra') { const out = h('output', null, r.show(v as number)); return h('div', { class: 'opcion' }, label, h('div', { class: 'tirador' }, h('input', { id, type: 'range', min: r.min, max: r.max, step: r.step, value: String(v), oninput: (e: Event) => { const n = Number((e.target as HTMLInputElement).value); set(n); out.textContent = r.show(n); } }), out)); }
  return h('div', { class: 'opcion' }, h('span', { id }, r.t, r.note ? h('small', null, r.note) : null), h('div', { class: 'surtido', role: 'group', 'aria-labelledby': id }, ...r.of.map(([val, t]) => h('button', { class: val === v ? 'si' : '', 'aria-pressed': String(val === v), onclick: () => { set(val); ctx.sound.click(); redraw(); } }, t))));
}

/** Hoja de opciones, igual en el menú y en plena batalla. */
export function openOptions(ctx: Ctx, onClose: () => void = () => undefined): void {
  const body = h('div', { class: 'opciones' });
  const draw = (): void => {
    const keep = (document.activeElement as HTMLElement | null)?.textContent;
    clear(body);
    for (const s of SECTIONS) body.append(h('section', null, h('h3', null, s.name), ...s.rows.map((r) => control(r, draw, ctx))));
    if (keep) [...body.querySelectorAll('button')].find((b) => b.textContent === keep)?.focus({ preventScroll: true });
  };
  draw();
  const close = (): void => { end(); root.remove(); ctx.sound.click('cierra'); onClose(); };
  const root = h('div', { class: 'velo encima' }, h('div', { class: 'papel hoja', role: 'dialog', 'aria-label': 'Opciones' }, h('div', { class: 'cabecera' }, h('h2', null, 'Opciones'), h('button', { class: 'btn peq claro', 'aria-label': 'Cerrar', onclick: close }, icon('cruz'))), body, h('div', { class: 'botones' }, h('button', { class: 'btn claro', onclick: () => { resetSettings(); draw(); ctx.sound.click(); } }, 'Dejar como venían'), h('button', { class: 'btn', onclick: close }, 'Listo'))));
  ctx.ui.append(root);
  const end = ctx.input.menu(root, close);
  (root.querySelector('.surtido button') as HTMLElement | null)?.focus({ preventScroll: true });
}
