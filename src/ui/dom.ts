/** Ayudas mínimas para construir la interfaz. El texto entra siempre como texto, nunca como HTML. */
export type Kid = Node | string | number | null | undefined | false | readonly Kid[];
type Props = { class?: string; style?: string; [k: string]: unknown };

function put(el: Element, kids: readonly Kid[]): void {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) put(el, k as readonly Kid[]);
    else el.append(k instanceof Node ? k : String(k));
  }
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className = v as string;
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'htmlFor') (el as unknown as Record<string, unknown>)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  put(el, kids);
  return el;
}

/** Dibujos de línea de la interfaz, en una caja de 24×24. */
const ICONS: Record<string, string> = {
  corazon: 'M12 21C5 15.5 2 12 2 8a5 5 0 0 1 10-1.6A5 5 0 0 1 22 8c0 4-3 7.500-10 13z',
  calavera: 'M12 2a8.500 8.500 0 0 0-5 15.300V21h2.600v-2.300h1.300V21h2.200v-2.300h1.300V21H17v-3.700A8.500 8.500 0 0 0 12 2zM8.700 9a2.100 2.100 0 1 1 0 4.200 2.100 2.100 0 0 1 0-4.200zm6.600 0a2.100 2.100 0 1 1 0 4.200 2.100 2.100 0 0 1 0-4.200zM12 13.600l1.200 2.300h-2.400z',
  estrella: 'M12 1.800l3 6.700 7.200.8-5.400 4.900 1.500 7.200L12 17.700l-6.300 3.700 1.500-7.200L1.800 9.300 9 8.500z',
  medalla: 'M6.500 1.500h4L12 6l1.500-4.500h4L14.300 9.200a6.700 6.700 0 1 1-4.600 0zM12 11.300l-1.300 2.700-3 .4 2.200 2.100-.5 3L12 18l2.600 1.500-.5-3 2.200-2.100-3-.4z',
  mapa: 'M2 5l6.500-2.500 7 2.500L22 2.500v16.500l-6.500 2.500-7-2.500L2 21.500zM8 4.700v12.600l1.200.4V5.100zm6.800 1.600v12.600l1.200.4V6.700z',
  engranaje: 'M10 1.500h4l.6 3 2 1 2.800-1.300 2.500 3.200-1.900 2.400.4 2.200 2.600 1.600-1.200 3.800-3-.2-1.500 1.600.2 3L14 22.500l-1.700-2.500h-2L8.200 22.300l-3.500-1.700.3-3-1.400-1.700-3 .1L-.2 12l2.700-1.500.5-2.200L1.300 5.800 3.900 2.700l2.800 1.400 2-1zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  flecha: 'M12 2l7 9h-4.300v11H9.300V11H5z',
  atras: 'M14.500 3L5.500 12l9 9 3-3-6-6 6-6z',
  ok: 'M9.500 20.500L1.800 12.800l3-3 4.700 4.700L19.300 4.300l3 3z',
  cruz: 'M5.500 2.500L12 9l6.500-6.500 3 3L15 12l6.500 6.500-3 3L12 15l-6.500 6.500-3-3L9 12 2.500 5.500z',
  candado: 'M12 1.500a5.500 5.500 0 0 0-5.500 5.500v3H4.500v12h15V10h-2V7A5.500 5.500 0 0 0 12 1.500zm0 3A2.500 2.500 0 0 1 14.500 7v3h-5V7A2.500 2.500 0 0 1 12 4.500z',
  reloj: 'M12 1.500a10.500 10.500 0 1 0 0 21 10.500 10.500 0 0 0 0-21zm0 3a7.500 7.500 0 1 1 0 15 7.500 7.500 0 0 1 0-15zM10.700 7v5.600l4.400 2.600 1.300-2.200-3.100-1.800V7z',
  rapido: 'M2 4l9 8-9 8zm10 0l9 8-9 8z',
  pausa: 'M5 3h5v18H5zm9 0h5v18h-5z',
  mira: 'M10.700 1h2.600v3.200a8 8 0 0 1 6.500 6.500H23v2.600h-3.200a8 8 0 0 1-6.500 6.500V23h-2.600v-3.200a8 8 0 0 1-6.500-6.500H1v-2.600h3.200a8 8 0 0 1 6.500-6.500zm1.300 5.700a5.300 5.300 0 1 0 0 10.600 5.300 5.300 0 0 0 0-10.600zm0 3.600a1.700 1.700 0 1 1 0 3.400 1.700 1.700 0 0 1 0-3.400z',
  salto: 'M12 2l6.500 7h-4v5h-5V9h-4zM4 17h16v3.500H4z',
  volante: 'M12 1.500a10.500 10.500 0 1 0 0 21 10.500 10.500 0 0 0 0-21zm0 3a7.500 7.500 0 0 1 7.200 5.500H4.800A7.500 7.500 0 0 1 12 4.500zM4.600 13c2.600.3 4.500 2.300 5 5.900A7.500 7.500 0 0 1 4.600 13zm14.800 0a7.500 7.500 0 0 1-5 5.900c.5-3.600 2.400-5.600 5-5.900z',
  mas: 'M10 1.500a8.500 8.500 0 1 0 5.200 15.200l5 5 2.300-2.300-5-5A8.500 8.500 0 0 0 10 1.500zm0 3a5.500 5.500 0 1 1 0 11 5.500 5.500 0 0 1 0-11zM8.700 7v2H6.700v2.500h2v2h2.500v-2h2V9h-2V7z',
  cambio: 'M7 2.500l-5.500 5L7 12.500V9h9.500V6H7zm10 9l5.500 5-5.500 5V18H7.500v-3H17z',
  bandera: 'M4 1.500h2.500v1.300c4-1.600 7.500 1.700 13.500 0v11c-6 1.700-9.500-1.600-13.500 0v8.700H4z',
  nota: 'M8 3.500L21 1v15.300A3.500 3.500 0 1 1 18 12.900V6.300L11 7.700v11.100A3.500 3.500 0 1 1 8 15.400z',
  trofeo: 'M6 2h12v2.500h4.500V8c0 3-2.200 5-4.900 5.200A6 6 0 0 1 13.500 16v2.500H18V22H6v-3.500h4.500V16a6 6 0 0 1-4.100-2.800C3.700 13 1.500 11 1.500 8V4.500H6zM4 7v1c0 1.200.7 2.100 1.900 2.500V7zm16 0h-1.900v3.500C19.300 10.100 20 9.200 20 8z',
  dado: 'M4 2h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm3.500 3.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm9 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-4.500 4.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm9 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  libro: 'M2 3.500c4-1.200 7-.8 10 1 3-1.800 6-2.200 10-1V20c-4-1.200-7-.8-10 1-3-1.800-6-2.200-10-1zM10.700 6.700C8.600 5.800 6.800 5.600 4.500 6v11c2.200-.4 4.100-.2 6.200.7zm2.600 0v11c2.100-.9 4-1.100 6.200-.7V6c-2.300-.4-4.100-.2-6.200.7z',
  cerdo: 'M4 2.500l4.300 2.300a11 11 0 0 1 7.400 0L20 2.500l-.3 5.300A9 9 0 1 1 4.300 7.800zM8.200 9.300a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm7.600 0a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zM12 12.500c-2.700 0-4.500 1.400-4.500 3.300S9.300 19 12 19s4.500-1.300 4.500-3.200-1.800-3.300-4.500-3.300zm-1.600 2.200a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm3.200 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2z',
  copiar: 'M7 1.500h14v16h-3.500V22.500h-14.500V6.500H7zM9.500 4v11h9V4z',
  salir: 'M3 2h10v5h-3V5H6v14h4v-2h3v5H3zm12 4.500l6.500 5.500-6.500 5.500V14H8.500v-4H15z',
  gente: 'M8 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm8.500 1a3.300 3.300 0 1 1 0 6.600 3.300 3.300 0 0 1 0-6.600zM1 20.500C1 15.500 4 13 8 13s7 2.500 7 7.500zm15.500 0c0-2.900-.8-5.200-2.300-6.900 4.500-1.500 8.800 1 8.800 6.900z',
};

export function icon(name: keyof typeof ICONS | string, cls = ''): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', `ic ${cls}`); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', ICONS[name] ?? ICONS.cerdo!); p.setAttribute('fill-rule', 'evenodd');
  s.append(p);
  return s;
}

/** Barra de vida con forma de ristra de chorizo. */
export function sausage(links: number): { el: HTMLElement; set: (k: number, low?: boolean) => void } {
  const i = h('i'), g = h('b'), el = h('div', { class: 'ristra', style: `--n:${links}` }, g, i);
  let last = -1, ghost = 1;
  return { el, set: (k, low = k < 0.3) => { if (k === last) return; if (last >= 0) ghost = last; last = k; i.style.width = `${k * 100}%`; g.style.width = `${Math.max(k, ghost) * 100}%`; el.classList.toggle('poca', low); setTimeout(() => { if (last === k) g.style.width = `${k * 100}%`; }, 650); } };
}

export const clear = (el: Element): void => { el.replaceChildren(); };
/** Añade hijos saltándose los vacíos. */
export const add = (el: Element, ...kids: Kid[]): void => put(el, kids);
/** Espera a que el navegador pinte. */
export const nextFrame = (): Promise<number> => new Promise((r) => requestAnimationFrame(r));
export const wait = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });

const small = typeof matchMedia === 'function' ? matchMedia('(max-height: 500px), (max-width: 620px)') : null;
/** Pantalla de móvil: los letreros se pliegan solos para dejar ver la batalla. */
export const cramped = (): boolean => small?.matches ?? false;
