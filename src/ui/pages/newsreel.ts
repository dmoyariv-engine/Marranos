import { FINALE, type Reel } from '../../campaign/newsreels';
import type { App } from '../../game/app';
import type { Page } from '../../game/menus';
import { ink, tableau } from '../../render/tableau';
import { clear, h, icon } from '../dom';

const W = 960, H = 600;
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Sala de cine: cuenta atrás, rótulo y las escenas del noticiario, una detrás de otra. */
export function reelPage(app: App, reel: Reel, n: number, then: () => void): Page {
  const film = h('div', { class: 'pelicula' }), text = h('p', { class: 'locucion', 'aria-hidden': 'true' }), said = h('p', { class: 'oculto-visual', 'aria-live': 'polite' }), next = h('button', { class: 'btn', onclick: () => step() }, 'Siguiente'), shots = new Map<number, HTMLCanvasElement>();
  let i = -2, alive = true, typing = 0, full = '', timer = 0;
  const shot = (k: number): HTMLCanvasElement => { let c = shots.get(k); if (!c) { const s = reel.slides[k]!; c = ink(tableau(app.studio, s.scene, W, H), 'cine', s.scene.seed ?? k + 1); c.setAttribute('role', 'img'); c.setAttribute('aria-label', s.text); shots.set(k, c); } return c; };
  const later = (f: () => void, ms: number): void => { clearTimeout(timer); timer = window.setTimeout(() => { if (alive) f(); }, ms); };
  /** El texto sale a máquina, al paso de la voz. */
  const type = (t: string): void => {
    clearInterval(typing); full = t; said.textContent = t; let k = 0; const ghost = h('span', { class: 'resto', 'aria-hidden': 'true' }, t), live = document.createTextNode('');
    if (calm()) { text.textContent = t; full = ''; return; }
    clear(text); text.append(live, ghost);
    typing = window.setInterval(() => { k += 1; live.data = t.slice(0, k); ghost.textContent = t.slice(k); if (k >= t.length) { clearInterval(typing); full = ''; } }, 34);
  };
  const finish = (): void => { alive = false; clearTimeout(timer); clearInterval(typing); app.sound.hushVoices(); app.sound.ambient = null; then(); };
  const skip = (): void => { app.sound.click('cierra'); finish(); };
  const step = (): void => {
    // La primera pulsación completa el texto; la segunda pasa de escena.
    if (full && i >= 0) { clearInterval(typing); text.textContent = full; full = ''; return; }
    if (i + 1 >= reel.slides.length) { app.sound.click('sello'); finish(); return; }
    if (i >= 0) app.sound.click('pasa'); i = Math.max(i + 1, 0); show();
  };
  const show = (): void => {
    const s = reel.slides[i]!, c = shot(i); clear(film); film.append(h('div', { class: `toma t${i % 3}` }, c)); film.classList.remove('corte'); void film.offsetWidth; film.classList.add('corte');
    type(s.text); app.sound.hushVoices(); app.sound.narrate(s.text, 'locutor'); next.classList.remove('sin'); next.textContent = i + 1 < reel.slides.length ? 'Siguiente' : n === FINALE ? 'Fin' : 'A la guerra';
    if (i + 1 < reel.slides.length) later(() => shot(i + 1), 500);
  };
  const card = (): void => {
    i = -1; clear(film); film.append(h('div', { class: 'cartela' }, h('p', { class: 'cerdo' }, 'CER-DO'), h('p', null, 'Noticiario para todos los hocicos'), h('hr'), h('h1', null, reel.title), h('p', { class: 'numero' }, n === FINALE ? 'Edición extraordinaria' : `Número ${n}`)));
    next.classList.remove('sin'); app.sound.click('pasa'); later(() => { shot(0); later(() => { if (i === -1) step(); }, 3600); }, 60);
  };
  const lead = (k: number): void => { if (!k) { card(); return; } clear(film); film.append(h('div', { class: 'cola' }, h('i'), h('b', null, String(k)))); app.sound.tap('tic', 0.8, 0.7 + k * 0.1); later(() => lead(k - 1), 620); };
  next.classList.add('sin');
  const el = h('main', { class: 'pagina cine' }, h('button', { class: 'btn claro peq salta', onclick: skip }, 'Saltar', icon('rapido')), h('div', { class: 'sala' }, h('div', { class: 'pantalla', onclick: () => { if (i >= 0 || i === -1) step(); } }, film, h('div', { class: 'rayas', 'aria-hidden': 'true' })), h('div', { class: 'subtitulo' }, text, said, next)));
  app.sound.ambient = 'b_proyector';
  later(() => (calm() ? card() : lead(3)), 250);
  return { el, back: skip, focus: next, music: n === FINALE ? 'final' : 'noticiario', dispose: () => { alive = false; clearTimeout(timer); clearInterval(typing); app.sound.hushVoices(); app.sound.ambient = null; } };
}
