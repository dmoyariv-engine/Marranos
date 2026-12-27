import { existsSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { LESSONS } from '../src/campaign/training';
import index from '../src/audio/voces/indice.json';
import { COMMON, OWN, speech } from '../src/data/lines';
import { NATIONS, type NationId } from '../src/data/nations';
import type { SpeechCat } from '../src/sim/types';

const CATS = Object.keys(COMMON) as SpeechCat[];
const ALL = Object.entries(index) as [string, Record<string, string>][], ARMIES = ALL.filter(([w]) => w in NATIONS) as [NationId, Record<string, string>][];
it.each(ARMIES)('%s: cada frase grabada existe, tiene archivo y no deja ninguna situación muda', (n, lines) => {
  const all = new Set(CATS.flatMap((c) => [...COMMON[c], ...(OWN[n]?.[c] ?? [])]));
  for (const [t, id] of Object.entries(lines)) { expect(all.has(t), t).toBe(true); expect(existsSync(`src/audio/voces/${n}/${id}.mp3`), t).toBe(true); }
  expect(readdirSync(`src/audio/voces/${n}`)).toHaveLength(Object.keys(lines).length);
  for (const c of CATS) for (let i = 0; i < 12; i++) expect(lines[speech(n, c)], c).toBeDefined();
});
it('el sargento tiene grabada cada lección, con el texto tal cual sale en pantalla', () => {
  const said = Object.fromEntries(ALL)['morcon'] ?? {};
  for (const t of [...LESSONS.map((l) => l.say), 'El siguiente. El anterior era muy valiente y muy torpe.']) expect(existsSync(`src/audio/voces/morcon/${said[t]}.mp3`), t).toBe(true);
});
