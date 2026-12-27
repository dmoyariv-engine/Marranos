import { clamp, damp, type Vec3 } from '../core/math';
import { prop } from '../data/props';
import type { BattleView } from '../render/battleView';
import type { Mark } from '../sim/director';
import { h, icon } from './dom';

const ICON: Record<Mark['kind'], string> = { romper: 'mira', proteger: 'corazon', rescatar: 'gente', recoger: 'estrella', llegar: 'bandera', eliminar: 'calavera' };
const MAX = 5;
interface Pin { el: HTMLElement; needle: HTMLElement; pic: HTMLElement; text: HTMLElement; kind: string; seen: number; on: boolean }

/** Banderines de los objetivos: encima del sitio si se ve; en el borde de la pantalla, señalando hacia dónde queda, si no. */
export class Waypoints {
  readonly el = h('div', { class: 'rumbos', 'aria-hidden': 'true' });
  private readonly pins: Pin[] = [];
  private readonly out = { x: 0, y: 0, d: 0, on: false, a: 0 };

  private pin(i: number): Pin {
    let p = this.pins[i];
    if (!p) {
      const needle = h('u'), pic = h('i'), text = h('b');
      p = { el: h('div', { class: 'rumbo' }, h('div', null, needle, pic, text)), needle, pic, text, kind: '', seen: 0, on: true };
      this.pins[i] = p; this.el.append(p.el);
    }
    return p;
  }

  /** `from` es desde donde se mide; `left`, lo que tapa un panel a la izquierda; `k`, la escala de la interfaz. */
  update(dt: number, marks: readonly Mark[], view: BattleView, from: Vec3, show: boolean, left: number, k: number, touch: boolean): void {
    const { w, h: H } = view.size, small = w < 700, m: [number, number, number, number] = small ? (touch ? [262, 36, 286, 36] : [150, 34, 190, 34]) : touch && w < 1000 ? [104, 168, 128, 140] : [104, 44, 132, Math.max(44, w > 900 ? left * k : 0)];
    const d2 = (q: Mark): number => (q.x - from.x) ** 2 + (q.z - from.z) ** 2;
    const l = show ? (marks.length > MAX ? [...marks].sort((a, b) => d2(a) - d2(b)).slice(0, MAX) : marks) : [];
    for (let i = 0; i < Math.max(l.length, this.pins.length); i++) {
      const q = l[i], p = this.pin(i), far = q ? Math.sqrt(d2(q)) : 0;
      let want = 0;
      if (q) {
        const o = view.edge(q.x, q.y + (q.what === 'estructura' ? this.tall(view, q.id) + 0.7 : q.what === 'vehiculo' ? 3.4 : q.what === 'cerdo' ? 2.7 : q.what === 'caja' ? 1.7 : 2.9), q.z, m, this.out);
        const near = far < q.r + (q.kind === 'llegar' ? 0.4 : 1.6), mid = Math.hypot(o.x - w / 2, o.y - H * 0.46);
        want = near ? 0 : o.on ? clamp((mid - 30) / 60, 0.22, 1) : 1;
        if (p.kind !== q.kind) { p.kind = q.kind; p.el.className = `rumbo ${q.kind}`; p.pic.replaceChildren(icon(ICON[q.kind])); }
        p.el.style.transform = `translate(${(o.x / k).toFixed(1)}px, ${(o.y / k).toFixed(1)}px)`;
        p.el.classList.toggle('borde', !o.on); p.needle.style.transform = `rotate(${(o.on ? 0 : o.a).toFixed(3)}rad)`;
        const t = `${q.label ? `${q.label}, ` : ''}${Math.round(far)} m`; if (p.text.textContent !== t) p.text.textContent = t;
      }
      p.seen = damp(p.seen, want, 9, dt);
      const on = p.seen > 0.02; if (on !== p.on) { p.on = on; p.el.style.display = on ? '' : 'none'; }
      if (on) p.el.style.opacity = p.seen.toFixed(2);
    }
  }

  private readonly heights = new Map<number, number>();
  private tall(view: BattleView, id: number): number {
    let v = this.heights.get(id);
    if (v === undefined) { const s = view.b.structures[id]!; v = Math.max(...prop(s.prop).solids.map((q) => q.y + q.h + (q.rise ?? 0))) * s.scale; this.heights.set(id, v); }
    return v;
  }
}
