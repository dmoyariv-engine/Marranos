import { hash01, Rng } from '../core/rng';

/** El archipiélago de Trufalia: una isla con forma de marrano, cortada como en la carnicería, y la trufa delante del hocico. */
const NS = 'http://www.w3.org/2000/svg';
export const MAP_W = 1080, MAP_H = 570;
type P = readonly [number, number];
type Curve = readonly number[];

// Contorno: punto de partida y tramos cúbicos de seis números.
const PIG: Curve = [116, 214,
  126, 140, 226, 100, 326, 94, 420, 88, 498, 98, 560, 112, 592, 98, 618, 80, 640, 48, 652, 32, 668, 36, 674, 54, 680, 72, 680, 90, 676, 106, 706, 108, 730, 120, 748, 138, 762, 114, 784, 94, 806, 90, 822, 88, 826, 102, 820, 120, 814, 144, 800, 164, 788, 178,
  806, 202, 822, 224, 850, 234, 872, 240, 890, 242, 902, 252, 918, 266, 920, 302, 906, 322, 894, 338, 868, 340, 842, 338, 822, 354, 796, 368, 764, 376, 740, 394, 706, 404, 680, 404, 678, 432, 680, 464, 686, 494, 690, 512, 680, 522, 660, 522, 640, 523, 626, 523, 610, 522,
  592, 520, 588, 508, 590, 494, 594, 466, 592, 440, 584, 420, 520, 436, 440, 440, 356, 426, 344, 450, 338, 474, 340, 496, 340, 514, 330, 522, 312, 522, 280, 523, 250, 523, 216, 522, 196, 520, 190, 510, 190, 494, 190, 452, 168, 420, 142, 390, 102, 344, 98, 276, 116, 214];
const TRUFFLE: Curve = [922, 198, 918, 158, 946, 136, 984, 134, 1024, 132, 1056, 158, 1058, 192, 1060, 232, 1028, 256, 988, 256, 948, 256, 926, 234, 922, 198];
/** El rabo: una península en caracolillo. */
const TAIL = 'M112 224C92 196 62 190 52 208 43 226 66 240 74 224 81 208 58 196 34 206';
/** Islotes de la bahía: cada uno con su radio. */
const ISLETS: readonly (readonly [number, number, number])[] = [[408, 470, 9], [452, 470, 7], [410, 504, 7], [456, 502, 10], [432, 518, 5]];

/** Sigue la curva y le da temblor de costa. */
function coast(c: Curve, seed: number, amp: number, step = 9): P[] {
  const out: P[] = []; let x = c[0]!, y = c[1]!, n = 0;
  for (let i = 2; i < c.length; i += 6) {
    const [x1, y1, x2, y2, x3, y3] = c.slice(i, i + 6) as [number, number, number, number, number, number], len = Math.hypot(x1 - x, y1 - y) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2), k = Math.max(3, Math.round(len / step));
    for (let j = 1; j <= k; j++) {
      const t = j / k, u = 1 - t, px = u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, py = u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3, a = (hash01(seed + n * 1.7) - 0.5) * 2 * amp, b = (hash01(seed + 90 + n * 2.3) - 0.5) * 2 * amp; n++;
      out.push([px + a, py + b]);
    }
    x = x3; y = y3;
  }
  return out;
}
const line = (l: readonly P[], close = true): string => `M${l.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}${close ? 'Z' : ''}`;

/** Cortes de carnicero: separan las regiones. */
const CUTS = ['M300 84C262 190 296 312 358 436', 'M283 268C380 306 480 300 607 262', 'M566 104C604 190 606 316 684 412', 'M598 214C680 240 760 230 822 206'];
interface Land { id: number; fill: string; shade: string; area: string; label: P; name: string; size: number }
/** Las zonas se pintan de atrás adelante y el contorno de la isla recorta lo que sobra. */
export const LANDS: readonly Land[] = [
  { id: 3, fill: '#a99b84', shade: '#8a7c67', area: 'M280 60H604V262C480 300 380 306 283 268C274 200 282 140 300 84Z', label: [446, 194], name: 'Jamonegro', size: 25 },
  { id: 2, fill: '#edcb8e', shade: '#d2a565', area: 'M283 268C380 306 480 300 607 262C632 320 660 366 700 412V560H330L358 436C318 380 296 320 283 268Z', label: [474, 350], name: 'Cerdeña', size: 27 },
  { id: 1, fill: '#a7b568', shade: '#7f9147', area: 'M80 60H306C262 190 296 312 358 436L380 560H60V60Z', label: [200, 256], name: 'Bellotania', size: 25 },
  { id: 4, fill: '#eebf62', shade: '#cc9239', area: 'M598 214C680 240 760 230 822 206L960 180V430H700L684 412C634 360 612 290 598 214Z', label: [764, 304], name: 'El Sahocico', size: 23 },
  { id: 5, fill: '#eaf0f1', shade: '#bccdd6', area: 'M566 104L560 20H860V190L822 206C760 230 680 240 598 214C594 170 584 140 566 104Z', label: [700, 212], name: 'Puercoslovaquia', size: 17 },
  { id: 6, fill: '#6a4f47', shade: '#4a332f', area: 'M896 110H1080V280H920V240Z', label: [976, 116], name: 'Isla de la Gran Trufa', size: 16 },
];

/** Dibujitos del mapa. Se colocan por su base. */
const DECO: Record<string, string> = {
  encina: '<path d="M0 0v-9" stroke="#5a3b25" stroke-width="4"/><path d="M-13-13a9 9 0 0 1 5-13 10 10 0 0 1 17 1 8 8 0 0 1 3 13q-12 6-25-1z" fill="#5f7a36" stroke="#2b1a1e" stroke-width="1.800"/><path d="M-7-20q5-5 10-1" stroke="#a7b568" stroke-width="1.800" fill="none"/>',
  sombrilla: '<path d="M0 0L-4-19" stroke="#5a3b25" stroke-width="2.200"/><path d="M-19-14Q-12-31 2-27 12-24 12-9q-4-4-8-2-4-5-8-2-4-4-8 0-4-3-7-1z" fill="#c8321f" stroke="#2b1a1e" stroke-width="1.800"/><path d="M-5-27q-5 5-4 14m5-14q7 6 8 16" stroke="#fff4e4" stroke-width="2.600" fill="none"/>',
  palmera: '<path d="M0 0q-1-14 4-25" stroke="#7a5533" stroke-width="3.500" fill="none"/><path d="M4-25q-14-7-19 5 9-4 19-5zm0 0q-6-13-17-8 9 2 17 8zm0 0q2-14 14-11-9 3-14 11zm0 0q14-5 17 7-8-5-17-7zm0 0q-4 6-2 14 5-6 2-14z" fill="#56762f" stroke="#2b1a1e" stroke-width="1.500" stroke-linejoin="round"/>',
  faro: '<path d="M-6 0l2-28h8l2 28z" fill="#fff4e4" stroke="#2b1a1e" stroke-width="1.800"/><path d="M-5.300-9h10.600l.5 6H-5.800zM-4.500-21h9l.5 6h-10z" fill="#c8321f"/><path d="M-5-28h10v-7H-5z" fill="#f0b22e" stroke="#2b1a1e" stroke-width="1.800"/><path d="M-6-35L0-41l6 6z" fill="#c8321f" stroke="#2b1a1e" stroke-width="1.800"/>',
  monte: '<path d="M-26 0L-6-36 4-20 10-29 28 0z" fill="#8a7c67" stroke="#2b1a1e" stroke-width="2" stroke-linejoin="round"/><path d="M-6-36l-6 11 5-2 4 5 4-5 3 3z" fill="#fff4e4"/><path d="M8 0l4-10m-26 10l5-13m8 13l2-9" stroke="#5f5344" stroke-width="2"/>',
  cueva: '<path d="M-20 0Q-20-20 0-22 19-21 20 0z" fill="#8a7c67" stroke="#2b1a1e" stroke-width="2"/><path d="M-7 0q0-12 7-12t7 12z" fill="#2b1a1e"/>',
  piramide: '<path d="M-26 0L0-31 26 0z" fill="#f6dc9a" stroke="#2b1a1e" stroke-width="2" stroke-linejoin="round"/><path d="M0-31L26 0H7z" fill="#cc9239"/><path d="M-17-10H3m-12-9h9" stroke="#b27b2c" stroke-width="1.600"/>',
  cactus: '<path d="M0 0v-21M0-9h-8v-7M0-6h7v-9" stroke="#2b1a1e" stroke-width="7.500" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M0-1v-20M0-9h-8v-7M0-6h7v-9" stroke="#6f8c3c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  duna: '<path d="M-26 0Q-12-13 2-7 14-13 27 0" fill="none" stroke="#b27b2c" stroke-width="2.400" stroke-linecap="round"/>',
  pino: '<path d="M0 0v-6" stroke="#5a3b25" stroke-width="3.500"/><path d="M-10-5L0-20 10-5zM-8-14L0-28 8-14z" fill="#4c6f68" stroke="#2b1a1e" stroke-width="1.700" stroke-linejoin="round"/><path d="M-4-22L0-28l4 6q-4 2-8 0zM-5-12L0-20l5 8q-5 2-10 0z" fill="#fff"/>',
  castillo: '<path d="M-17 0v-22h5v4h4v-4h4v4h8v-4h4v4h4v-4h5V0z" fill="#c9d3d8" stroke="#2b1a1e" stroke-width="2" stroke-linejoin="round"/><path d="M-4 0v-7a4 4 0 0 1 8 0v7z" fill="#2b1a1e"/><path d="M-14.500-22v-12" stroke="#2b1a1e" stroke-width="1.800"/><path d="M-14-34h11l-3 3.500 3 3.500h-11z" fill="#c8321f" stroke="#2b1a1e" stroke-width="1.400"/>',
  volcan: '<path d="M-30 0L-9-34H7L28 0z" fill="#4a332f" stroke="#2b1a1e" stroke-width="2.200" stroke-linejoin="round"/><path d="M-9-34H7l3 6-5 3-1 11-5-9-3 14-3-16-5-2z" fill="#e0553c"/><path d="M-5-38q-8-6-2-12 5-5 0-11m8 22q8-5 3-11-4-5 2-10" stroke="#fff4e4" stroke-width="2.600" fill="none" stroke-linecap="round" opacity=".8"/>',
  fabrica: '<path d="M-20 0v-13l9 5v-5l9 5v-5l9 5V0z" fill="#a5533c" stroke="#2b1a1e" stroke-width="1.900" stroke-linejoin="round"/><path d="M10 0V-27h7V0z" fill="#8e1c13" stroke="#2b1a1e" stroke-width="1.900"/><path d="M13-31q-7-4-1-9 5-4 0-8" stroke="#fff4e4" stroke-width="2.400" fill="none" stroke-linecap="round" opacity=".75"/>',
  barco: '<path d="M-20-6h40l-6 9H-13z" fill="#5a3b25" stroke="#2b1a1e" stroke-width="1.900" stroke-linejoin="round"/><path d="M-1-6v-27" stroke="#2b1a1e" stroke-width="2.200"/><path d="M1-31q15 6 14 21H1zM-3-28q-11 7-10 18h10z" fill="#fff4e4" stroke="#2b1a1e" stroke-width="1.700" stroke-linejoin="round"/>',
  aleta: '<path d="M-10 0Q-5-15 7-17 3-9 8 0z" fill="#4f626b" stroke="#2b1a1e" stroke-width="1.700" stroke-linejoin="round"/><path d="M-19 2q4-3 8 0t8 0 8 0 8 0" stroke="#e6f1ee" stroke-width="2" fill="none"/>',
};
const PLACE: readonly (readonly [keyof typeof DECO, number, number, number?])[] = [
  ['encina', 262, 164], ['encina', 280, 214, 0.8], ['encina', 140, 214], ['encina', 122, 262, 0.8], ['encina', 216, 356], ['encina', 306, 442, 0.9], ['encina', 216, 500, 0.85], ['encina', 300, 384, 0.8], ['encina', 232, 122, 0.8], ['encina', 142, 372, 0.75],
  ['sombrilla', 424, 420, 0.8], ['palmera', 548, 408], ['faro', 512, 426, 0.9], ['palmera', 334, 326, 0.85], ['sombrilla', 604, 512, 0.7], ['palmera', 626, 416, 0.95], ['palmera', 600, 330, 0.75],
  ['monte', 344, 156], ['monte', 470, 134, 0.8], ['monte', 404, 262, 0.75], ['cueva', 506, 262, 0.75], ['monte', 560, 196, 0.8],
  ['cactus', 696, 280, 0.8], ['piramide', 846, 330, 0.72], ['cactus', 752, 366, 0.75], ['duna', 648, 340, 0.7], ['duna', 838, 272, 0.62],
  ['pino', 612, 174, 0.85], ['pino', 622, 122, 0.75], ['pino', 772, 158, 0.8], ['pino', 688, 172, 0.7], ['pino', 690, 116, 0.6], ['pino', 606, 128, 0.6],
  ['volcan', 988, 186, 0.92], ['barco', 372, 548, 0.8], ['aleta', 770, 474], ['aleta', 44, 336, 0.85], ['barco', 938, 430, 0.95], ['aleta', 878, 74, 0.8], ['aleta', 540, 542, 0.7],
];

/** El dibujo entero, sin los marcadores de las misiones. `open(n)`: región liberada, en guerra o cerrada. */
export function trufalia(state: (region: number) => 'libre' | 'guerra' | 'cerrada', focus: number): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg'), rng = new Rng(77), pig = line(coast(PIG, 5, 2.4)), nut = line(coast(TRUFFLE, 41, 3)), islets = ISLETS.map(([x, y, r], i) => line(coast([x + r, y, x + r, y + r * 0.7, x + r * 0.6, y + r, x, y + r, x - r * 0.7, y + r, x - r, y + r * 0.6, x - r, y, x - r, y - r * 0.7, x - r * 0.6, y - r, x, y - r, x + r * 0.7, y - r, x + r, y - r * 0.6, x + r, y], 60 + i * 9, 0.9, 4)));
  s.setAttribute('viewBox', `0 0 ${MAP_W} ${MAP_H}`); s.setAttribute('class', 'trufalia'); s.setAttribute('aria-hidden', 'true');
  const waves: string[] = []; for (let i = 0; i < 46; i++) { const x = rng.range(10, MAP_W - 50), y = rng.range(16, MAP_H - 12), k = rng.range(0.7, 1.2); waves.push(`M${x.toFixed(0)} ${y.toFixed(0)}q${(6 * k).toFixed(1)}-${(5 * k).toFixed(1)} ${(12 * k).toFixed(1)} 0t${(12 * k).toFixed(1)} 0`); }
  const shore = `<path d="${pig}${nut}${islets.join('')}" fill="none" stroke-linejoin="round" `, tail = `<path d="${TAIL}" fill="none" stroke-linecap="round" `, hatch: string[] = [];
  for (const l of LANDS) for (let i = 0; i < 26; i++) { const x = l.label[0] + rng.range(-190, 190), y = l.label[1] + rng.range(-150, 150); hatch.push(`<path d="M${x.toFixed(0)} ${y.toFixed(0)}h${rng.range(5, 13).toFixed(0)}" stroke="${l.shade}" clip-path="url(#z${l.id})"/>`); }
  s.innerHTML = `<defs><clipPath id="isla"><path d="${pig}${nut}${islets.join('')}"/></clipPath>${LANDS.map((l) => `<clipPath id="z${l.id}"><path d="${l.area}"/></clipPath>`).join('')}
    <radialGradient id="mar" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#8fbab3"/><stop offset="1" stop-color="#5f918f"/></radialGradient></defs>
    <rect width="${MAP_W}" height="${MAP_H}" fill="url(#mar)"/><path d="${waves.join('')}" fill="none" stroke="#e6f1ee" stroke-opacity=".42" stroke-width="2" stroke-linecap="round"/>
    ${tail}stroke="#a9cfc6" stroke-width="44"/>${shore}stroke="#a9cfc6" stroke-width="40"/>${tail}stroke="#c6e2d8" stroke-width="28"/>${shore}stroke="#c6e2d8" stroke-width="22"/>${tail}stroke="#2b1a1e" stroke-width="17"/>${shore}stroke="#2b1a1e" stroke-width="9" transform="translate(0 4)"/>
    <g clip-path="url(#isla)">${LANDS.map((l) => `<path class="tierra" data-r="${l.id}" d="${l.area}" fill="${l.fill}"/>`).join('')}<path d="M396 456h80v80h-80z" fill="#edcb8e"/><g stroke-width="2.200" stroke-linecap="round">${hatch.join('')}</g>
      <path d="${pig}${nut}" fill="none" stroke="#2b1a1e" stroke-opacity=".18" stroke-width="22"/>
      <ellipse cx="800" cy="238" rx="17" ry="11" fill="#7fb3b0" stroke="#2b1a1e" stroke-width="3.500"/><ellipse cx="805" cy="238" rx="6" ry="7" fill="#2b1a1e"/>
      <path d="M886 272q5-5 8 1m9-2q5-3 7 3" stroke="#2b1a1e" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M918 306q-26 12-54 4-10-4-17-12" stroke="#2b1a1e" stroke-width="4" fill="none" stroke-linecap="round"/></g>
    ${shore}stroke="#2b1a1e" stroke-width="4.500"/>${tail}stroke="#a7b568" stroke-width="9"/>
    <g clip-path="url(#isla)" fill="none" stroke="#2b1a1e" stroke-width="3.200" stroke-dasharray="11 7" stroke-linecap="round">${CUTS.map((d) => `<path d="${d}"/>`).join('')}</g>
    ${PLACE.map(([id, x, y, k]) => `<g transform="translate(${x} ${y})${k ? ` scale(${k})` : ''}" fill="none">${DECO[id]}</g>`).join('')}
    ${LANDS.map((l) => (state(l.id) === 'cerrada' ? `<g clip-path="url(#isla)"><path d="${l.area}" fill="#2b1a1e" fill-opacity=".34"/></g>` : '')).join('')}
    ${LANDS.filter((l) => l.id === focus).map((l) => `<g clip-path="url(#isla)"><path d="${l.area}" fill="none" stroke="#fff4e4" stroke-width="12" stroke-opacity=".85" clip-path="url(#z${l.id})"/></g>`).join('')}
    <g class="rotulos" text-anchor="middle">${LANDS.map((l) => `<text x="${l.label[0]}" y="${l.label[1]}" font-size="${l.size}">${l.name}</text>`).join('')}</g>`;
  return s;
}

/** Ruta entre misiones: ristra de chorizo donde ya se ha ganado, puntos donde falta. */
export function route(nodes: readonly { at: readonly [number, number]; region: number; done: boolean }[]): string {
  let out = '';
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1]!, b = nodes[i]!, [x0, y0] = a.at, [x1, y1] = b.at, dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, k = Math.min(16, l * 0.14) * (i % 2 ? 1 : -1), d = `M${x0} ${y0}Q${((x0 + x1) / 2 - (dy / l) * k).toFixed(1)} ${((y0 + y1) / 2 + (dx / l) * k).toFixed(1)} ${x1} ${y1}`;
    out += a.done && b.done
      ? `<path d="${d}" stroke="#2b1a1e" stroke-width="12"/><path d="${d}" stroke="#c8321f" stroke-width="8" stroke-dasharray="8 12"/><path d="${d}" stroke="#c8321f" stroke-width="3"/>`
      : `<path d="${d}" stroke="#fff4e4" stroke-width="5" stroke-dasharray="0.1 11"/><path d="${d}" stroke="#2b1a1e" stroke-width="3.500" stroke-dasharray="0.1 11"/>`;
  }
  return `<g fill="none" stroke-linecap="round">${out}</g>`;
}
