import type { App } from '../../game/app';
import type { Page } from '../../game/menus';
import { h } from '../dom';
import { pageHead } from '../widgets';
import { logo } from './title';

/** Quién ha hecho qué y de dónde viene la idea. */
export function creditsPage(app: App): Page {
  const back = (): void => { app.sound.click('cierra'); app.title(); };
  return { back, el: h('main', { class: 'pagina' }, pageHead('Créditos', back), h('div', { class: 'papel hueco creditos' }, logo('p'),
    h('p', null, 'Un homenaje a los juegos de táctica por turnos con cerdos de finales de los noventa. Los personajes, textos, mapas, modelos, sonidos y la mayor parte de la música son originales y están hechos con código. No tiene relación con ninguna marca ni estudio.'),
    h('h2', null, 'Música'), h('p', null, 'La marcha de Trufalia es propia. Los motivos de cada ejército son arreglos de melodías de dominio público de Bizet, Rouget de Lisle, Verdi, Grieg y de canciones populares.'),
    h('h2', null, 'Herramientas'), h('p', null, 'Gráficos con Three.js (licencia MIT). Letras Alfa Slab One, Barlow, Bangers (licencia OFL) y Special Elite (licencia Apache 2.0).'),
    h('h2', null, 'Reparto'), h('p', null, 'General Cochinillo, el sargento Morcón y ciento cuarenta y cuatro marranos con nombre y apellidos. Ningún animal ha sufrido daños. Alguna bellota, sí.'))) };
}
