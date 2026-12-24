import { fill, mission, missionSpec, REGIONS, type MissionDef } from '../campaign';
import { FINALE, reelFor } from '../campaign/newsreels';
import { Rng } from '../core/rng';
import { CLASSES } from '../data/classes';
import type { NationId } from '../data/nations';
import { h, icon } from '../ui/dom';
import { barracksPage } from '../ui/pages/barracks';
import { briefPage } from '../ui/pages/briefing';
import { cellarPage } from '../ui/pages/cellar';
import { enlistPage } from '../ui/pages/enlist';
import { newsPage } from '../ui/pages/newspaper';
import { reelPage } from '../ui/pages/newsreel';
import { warMapPage } from '../ui/pages/warmap';
import type { App } from './app';
import { canPromote, castOf, currentCareer, earned, finished, frontier, medals, nextMission, reckon, regionDone, saveCareer, settle, squadSetup, summary, type Career, type Outcome, type Recruit } from './career';
import type { Chronicle } from './chronicle';
import { battleNews } from './report';

/** Dirige la campaña: qué página toca después de cada cosa. */
export class War {
  c: Career | null = currentCareer();
  constructor(private readonly app: App) {}

  get nation(): NationId { return this.c?.nation ?? 'espana'; }
  get note(): { note: string } | null { return this.c ? { note: summary(this.c) } : null; }
  /** Vuelve a leer lo guardado, por si ha llegado de la nube o de un código. */
  reload(): void { this.c = currentCareer(); }
  save(): void { if (this.c) saveCareer(this.c); }
  use(c: Career): void { this.c = c; saveCareer(c); this.map(); }

  /** Entrada desde la portada: a la guerra que haya en marcha, o a alistarse. */
  enter(): void {
    if (!this.c) { this.enlist(); return; }
    if (this.c.limbo.length) { const t = this.settleLimbo(); this.map(undefined, t); } else this.map();
  }
  enlist(): void { this.app.open(() => enlistPage(this.app, this)); }

  /** Mapa de Trufalia. La primera vez que se pisa una región, antes pasa el noticiario. */
  map(region?: number, note = ''): void {
    const c = this.c!, at = frontier(c);
    if (!finished(c) && !c.reels.includes(at)) { this.reel(at, () => this.map(region, note)); return; }
    this.app.open(() => warMapPage(this.app, this, region ?? at, note));
  }
  brief(id: string, picked?: number[], note = ''): void { this.app.open(() => briefPage(this.app, this, mission(id), picked, note)); }
  barracks(back: () => void = () => this.map(), pig?: number): void { this.app.open(() => barracksPage(this.app, this, back, pig)); }
  cellar(): void { this.app.open(() => cellarPage(this.app, this)); }

  reel(n: number, then: () => void): void {
    const c = this.c!, r = reelFor(n, c, castOf(c, Math.min(n, REGIONS.length)));
    if (!c.reels.includes(n)) { c.reels.push(n); this.save(); }
    this.app.open(() => reelPage(this.app, r, n, then));
  }
  ending(): void { this.reel(FINALE, () => this.app.credits()); }

  // ── Batalla ────────────────────────────────────────────────────────────────

  fight(m: MissionDef, squad: readonly Recruit[]): void {
    const c = this.c!, ids = squad.map((p) => p.id), spec = missionSpec(m, castOf(c, m.region), squadSetup(squad)), again = (): void => { this.app.sound.hushVoices(); this.brief(m.id, ids, this.settleLimbo()); };
    this.app.battle({
      ...spec,
      ...(c.iron ? {
        lose: 'Se pierde lo que llevas de batalla. Los que ya han caído no vuelven.', again,
        watch: (e, log) => { if (e.t !== 'muere') return; const p = log.b.pigs[e.pig]; if (p?.ref) { c.limbo.push({ id: Number(p.ref), mission: m.id, cause: e.cause, kills: p.stats.kills }); this.save(); } },
      } : {}),
    }, (log) => this.after(m, ids, log), again);
  }

  /** Entierra a los que cayeron en una batalla abandonada y lo cuenta. */
  private settleLimbo(): string {
    const c = this.c!; if (!c.limbo.length) return '';
    const { fell, fresh } = reckon(c, new Rng((Date.now() ^ c.tries) >>> 0)); this.save();
    return `${fell.map((p) => p.name).join(', ')} ${fell.length > 1 ? 'se quedan' : 'se queda'} en la bodega. ${fresh.map((p) => p.name).join(', ')} ${fresh.length > 1 ? 'ocupan su sitio' : 'ocupa su sitio'}.`;
  }

  private after(m: MissionDef, ids: number[], log: Chronicle): void {
    const c = this.c!, app = this.app, seed = log.b.opt.seed, k = c.fallen.length, o = settle(c, m, log, new Rng(seed ^ 0x2f6e)); this.save();
    if (regionDone(c, 1)) app.feats.give('bellotania'); if (regionDone(c, 3)) app.feats.give('medio'); if (earned(c) >= 40) app.feats.give('medallas');
    if (finished(c)) { app.feats.give('final'); if (c.iron) app.feats.give('final_duro'); }
    const back = (): void => this.map(o.region ? undefined : m.region), rise = c.pigs.some((p) => canPromote(c, p)), next = nextMission(c), cast = castOf(c, m.region);
    const buttons = o.finished ? [{ t: 'Ver el noticiario', go: () => this.ending() }]
      : o.won ? [...(rise ? [{ t: 'Ascender a la tropa', cls: 'mostaza', go: () => this.barracks(back) }] : []), { t: o.region && next ? `A por ${REGIONS[frontier(c) - 1]!.name}` : 'Seguir', go: back }]
        : [{ t: 'Volver a intentarlo', go: () => this.brief(m.id, ids) }, { t: 'Al mapa', cls: 'claro', go: back }];
    app.open(() => newsPage(app, battleNews(log, {
      side: 0, place: m.place, seed, box: medalBox(c, m, o), buttons, ...(o.won ? { head: { title: m.news[0], sub: fill(m.news[1], cast) } } : {}),
      ...(o.fell.length ? { obits: c.fallen.slice(k).map((f) => ({ name: f.name, role: CLASSES[f.cls].name.toLowerCase(), text: f.text })) } : {}), ...(c.iron || !o.won || !o.fell.length ? {} : { obitsHead: 'Ingresos en la bodega' }),
    })));
  }
}

/** Recuadro del periódico con las medallas de la misión. */
function medalBox(c: Career, m: MissionDef, o: Outcome): HTMLElement {
  const r = c.done[m.id], n = medals(c), row = (now: boolean, has: boolean, t: string, small = ''): HTMLElement => h('li', { class: now ? 'nueva' : has ? 'ya' : '' }, icon('medalla'), h('span', null, t, small ? h('small', null, small) : null));
  const got = Object.values(o.gains).filter(Boolean).length;
  return h('div', { class: 'medallero' }, h('b', null, !o.won ? 'Hoy no hay medallas' : got ? `${got === 1 ? 'Una medalla' : got === 2 ? 'Dos medallas' : got === 3 ? 'Tres medallas' : 'Cuatro medallas'} para ${c.squad}` : 'Esta vez, sin medallas nuevas'),
    h('ul', null, row(o.gains.win, !!r, 'Victoria'), row(o.gains.clean, !!r?.clean, 'Volver todos'), row(o.gains.challenge, !!r?.challenge, 'Desafío', m.challenge.text), o.gains.extra || r?.extra ? row(o.gains.extra, true, 'La que estaba escondida') : null),
    o.won ? h('small', null, n ? `Hay ${n} sin gastar en el cuartel.` : 'No queda ninguna por gastar.') : h('small', null, c.iron ? 'Los que han caído se quedan en la bodega.' : 'Nadie va a la bodega por una derrota. Se repite y ya está.'));
}
