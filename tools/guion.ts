/** Guion de doblaje: reúne todas las frases del juego y las agrupa en tandas por personaje. Uso: npx tsx tools/guion.ts <salida.json> [corto]
 *  «corto» deja una tanda por ejército: sus frases propias y las comunes justas para que ninguna situación se quede muda. */
import { writeFileSync } from 'node:fs';
import { castFor, fill, MISSIONS } from '../src/campaign';
import { FINALE, reelFor } from '../src/campaign/newsreels';
import { LESSONS } from '../src/campaign/training';
import { COMMON, OWN } from '../src/data/lines';
import { PLAYABLE_NATIONS } from '../src/data/nations';
import { newCareer } from '../src/game/career';
import type { SpeechCat } from '../src/sim/types';

const TONE: Record<SpeechCat, string> = {
  turno: '[playful]', ataque: '[shouting]', herido: '[in pain]', muerte: '[dying]', baja: '[gloating]', fallo: '[embarrassed]', fuego_amigo: '[angry]', curado: '[relieved]', agua: '[panicking]',
  mina: '[nervous]', caja: '[delighted]', sueno: '[sleepy]', veneno: '[nauseous]', locura: '[screaming]', rescate: '[joyful]', victoria: '[cheering]', burla: '[mocking]',
};
interface Batch { who: string; lines: string[]; text: string }
const out: Batch[] = [], MAX = 2600;
function pack(who: string, groups: [string, string[]][]): void {
  let lines: string[] = [], text = '';
  const flush = (): void => { if (lines.length) out.push({ who, lines, text }); lines = []; text = ''; };
  for (const [tone, l] of groups) {
    let fresh = true;
    for (const t of l) { if (text.length + t.length > MAX) { flush(); fresh = true; } text += `${text ? '\n\n' : ''}${fresh ? `${tone} ` : ''}${t}`; lines.push(t); fresh = false; }
  }
  flush();
}
const ARMIES = [...PLAYABLE_NATIONS, 'lobos' as const], CATS = Object.keys(COMMON) as SpeechCat[];
/** Cuántas frases distintas necesita como mínimo cada situación; las que más se oyen, más. */
const WANT: Partial<Record<SpeechCat, number>> = { turno: 4, ataque: 3, herido: 4, baja: 2, muerte: 2, fallo: 2 };
function short(): void {
  ARMIES.forEach((n, i) => pack(n, CATS.map((c) => {
    const own = OWN[n]?.[c] ?? [], all = COMMON[c], need = Math.max(0, (WANT[c] ?? 1) - own.length);
    // Cada ejército toma comunes distintas, para que no suenen todos igual.
    return [TONE[c], [...own, ...Array.from({ length: Math.min(need, all.length) }, (_, k) => all[(i * 2 + k) % all.length]!)]];
  })));
}
function long(): void {
for (const n of [...PLAYABLE_NATIONS, 'lobos' as const]) pack(n, (Object.keys(COMMON) as SpeechCat[]).map((c) => [TONE[c], [...(OWN[n]?.[c] ?? []), ...COMMON[c]]]));

const gen = new Set<string>(), wolf = new Set<string>(), news = new Set<string>(), say = (w: string, t: string): void => { (w === 'lobo' ? wolf : gen).add(t); };
for (const mine of PLAYABLE_NATIONS) for (const m of MISSIONS) {
  const c = castFor(mine, m.region, 1);
  for (const t of m.brief) say('cochinillo', fill(t, c)); for (const [w, t] of m.talk) say(w, fill(t, c));
  for (const q of m.triggers?.(c) ?? []) for (const r of q.run) if (r.do === 'mensaje') say(r.who, fill(r.text, c));
}
for (const mine of PLAYABLE_NATIONS) for (const r of [1, 2, 3, 4, 5, 6, FINALE]) for (const s of reelFor(r, newCareer(mine, 1, false, 'X', 1), castFor(mine, Math.min(6, r), 1)).slides) if (!s.text.endsWith('Rogamos silencio.')) news.add(s.text);
// La última diapositiva nombra al héroe de cada partida: se graba una versión sin nombre.
news.add('Y nuestro héroe vuelve a casa con muchísimo sueño. Rogamos silencio.');
pack('cochinillo', [['[pompous old general]', [...gen]]]); pack('lobo', [['[smooth, sinister]', [...wolf]]]); pack('locutor', [['[old newsreel announcer, enthusiastic]', [...news]]]);
pack('morcon', [['[gruff drill sergeant]', [...LESSONS.map((l) => l.say), 'El siguiente. El anterior era muy valiente y muy torpe.']]]);
}
if (process.argv[3] === 'corto') short(); else long();
writeFileSync(process.argv[2]!, JSON.stringify(out, null, 1));
const by: Record<string, [number, number, number]> = {}; for (const b of out) { const q = (by[b.who] ??= [0, 0, 0]); q[0]++; q[1] += b.lines.length; q[2] += b.text.length; }
console.table(by); console.log('total', out.length, 'tandas,', out.reduce((a, b) => a + b.text.length, 0), 'caracteres');
