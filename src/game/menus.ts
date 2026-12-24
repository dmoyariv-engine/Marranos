import { Diorama } from '../render/diorama';
import { nextFrame } from '../ui/dom';
import type { App } from './app';
import type { Scene } from './ctx';

/** Una página del menú. */
export interface Page {
  el: HTMLElement;
  back: () => void;
  /** Control que recibe el foco al abrirse. */
  focus?: HTMLElement | null;
  /** Se ve el decorado 3D por detrás. */
  scenic?: boolean;
  music?: string;
  dispose?: () => void;
}

/** Todo lo que no es batalla: páginas de papel, con el decorado detrás cuando toca. */
export class Menus implements Scene {
  private page: Page | null = null;
  private set: Diorama | null = null;
  private off: (() => void) | null = null;

  constructor(private readonly app: App) {}

  /** Monta el decorado a trozos; `tell` recibe cuánto lleva. */
  async prepare(tell: (k: number, what: string) => void = () => undefined): Promise<void> {
    if (this.set) return;
    const d = new Diorama(this.app.stage);
    let n = 0, t = performance.now();
    for (const w of d.build()) { tell(Math.min(1, ++n / 20), w); if (performance.now() - t > 24) { await nextFrame(); t = performance.now(); } }
    this.set = d;
    d.frame(1 / 60);
  }

  show(p: Page): void {
    this.off?.(); this.page?.dispose?.(); this.page?.el.remove();
    this.page = p;
    if (!p.scenic && this.set) { this.set.dispose(); this.set = null; }
    this.app.ui.prepend(p.el);
    this.off = this.app.input.menu(p.el, p.back);
    this.app.sound.music(p.music ?? 'menu');
    // Con el dedo no se resalta nada hasta que se toca.
    if (this.app.input.device !== 'tactil') (p.focus ?? p.el.querySelector<HTMLElement>('button:not([disabled])'))?.focus({ preventScroll: true });
  }

  frame(dt: number): void { this.app.sound.frame(dt, null); this.set?.frame(dt); }

  dispose(): void { this.off?.(); this.page?.dispose?.(); this.page?.el.remove(); this.page = null; this.set?.dispose(); this.set = null; }
}
