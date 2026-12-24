import { nextFrame } from './dom';

const NS = 'http://www.w3.org/2000/svg';
/** Cabeza de cerdo en una caja de unos 100 de lado, centrada en el origen. */
const HEAD: readonly (readonly [string, ...number[]])[] = [
  ['M', -30, -34], ['C', -40, -50, -52, -56, -60, -52], ['C', -60, -34, -54, -18, -46, -8], ['C', -52, 10, -46, 34, -26, 44], ['C', -10, 52, 10, 52, 26, 44], ['C', 46, 34, 52, 10, 46, -8],
  ['C', 54, -18, 60, -34, 60, -52], ['C', 52, -56, 40, -50, 30, -34], ['C', 14, -44, -14, -44, -30, -34], ['Z'],
];
const hole = (k: number): string => HEAD.map(([c, ...n]) => c + n.map((v) => (v * k).toFixed(2)).join(' ')).join('');

/** Telón: la imagen se cierra y se abre por un agujero con forma de cabeza de cerdo. */
export class Curtain {
  private readonly svg = document.createElementNS(NS, 'svg');
  private readonly path = document.createElementNS(NS, 'path');
  private busy: Promise<void> = Promise.resolve();
  private shut = false;

  constructor(host: HTMLElement) {
    this.svg.setAttribute('viewBox', '-100 -100 200 200'); this.svg.setAttribute('preserveAspectRatio', 'xMidYMid slice'); this.svg.setAttribute('class', 'telon'); this.svg.setAttribute('aria-hidden', 'true');
    this.path.setAttribute('fill-rule', 'evenodd'); this.svg.append(this.path); this.svg.style.display = 'none';
    host.append(this.svg);
  }

  private static get calm(): boolean { return matchMedia('(prefers-reduced-motion: reduce)').matches; }

  private async run(from: number, to: number, secs: number): Promise<void> {
    this.svg.style.display = '';
    if (Curtain.calm) { this.path.setAttribute('d', 'M-900-900h1800v1800h-1800z'); this.svg.style.opacity = to < from ? '1' : '0'; } else {
      this.svg.style.opacity = '1';
      const t0 = performance.now();
      for (;;) {
        const u = Math.min(1, (performance.now() - t0) / (secs * 1000)), e = to < from ? u * u * (2.2 * u - 1.2 + (1 - u) * 1.2) : 1 - (1 - u) ** 3;
        this.path.setAttribute('d', `M-900-900h1800v1800h-1800z${hole(Math.max(0, from + (to - from) * e))}`);
        if (u >= 1) break;
        await nextFrame();
      }
    }
    if (to > from) this.svg.style.display = 'none';
  }

  close(): Promise<void> { if (this.shut) return Promise.resolve(); this.shut = true; return this.run(4.6, 0, 0.36); }
  open(): Promise<void> { if (!this.shut) return Promise.resolve(); this.shut = false; return this.run(0, 4.6, 0.5); }

  /** Baja el telón, cambia el decorado y lo vuelve a subir. */
  through(change: () => void | Promise<void>): Promise<void> {
    this.busy = this.busy.then(async () => { await this.close(); try { await change(); await nextFrame(); } finally { await this.open(); } });
    return this.busy;
  }
}
