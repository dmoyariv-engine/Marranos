import { feat, FEAT_IDS, type FeatId } from '../data/feats';
import { h, icon } from '../ui/dom';
import type { Sound } from '../audio/sound';
import type { Chronicle } from './chronicle';
import { load, save } from './storage';

/** Vitrina de logros: los comprueba, los guarda y los celebra. */
export class Feats {
  private got: Partial<Record<FeatId, number>>;
  private readonly queue: FeatId[] = [];
  private box: HTMLElement | null = null;

  constructor(private readonly ui: HTMLElement, private readonly sound: Sound) { this.got = load('logros', () => ({})); }

  has(id: FeatId): boolean { return !!this.got[id]; }
  when(id: FeatId): number { return this.got[id] ?? 0; }
  get count(): number { return FEAT_IDS.filter((i) => this.got[i]).length; }
  /** Vuelve a leer lo guardado, por si ha llegado de la nube o de un código. */
  reload(): void { this.got = load('logros', () => ({})); }

  give(id: FeatId): boolean {
    if (this.got[id]) return false;
    this.got[id] = Date.now(); save('logros', this.got); this.queue.push(id); this.next();
    return true;
  }

  /** Repasa los que dependen de la batalla. */
  check(log: Chronicle, over: boolean, side: number): void {
    for (const id of FEAT_IDS) if (!this.got[id]) { const c = feat(id).check; if (c?.(log, over, side)) this.give(id); }
  }

  private next(): void {
    if (this.box || !this.queue.length) return;
    const d = feat(this.queue.shift()!);
    this.box = h('div', { class: 'logro', role: 'status' }, icon('trofeo'), h('div', null, h('b', null, d.name), h('span', null, d.desc)));
    this.ui.append(this.box); this.sound.click('premio');
    setTimeout(() => { this.box?.classList.add('fuera'); setTimeout(() => { this.box?.remove(); this.box = null; this.next(); }, 400); }, 4200);
  }
}
