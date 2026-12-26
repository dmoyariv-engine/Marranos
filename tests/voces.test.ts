import { existsSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import index from '../src/audio/voces/indice.json';
import { COMMON, OWN, speech } from '../src/data/lines';
import type { NationId } from '../src/data/nations';
import type { SpeechCat } from '../src/sim/types';

const CATS = Object.keys(COMMON) as SpeechCat[];
it.each(Object.entries(index) as [NationId, Record<string, string>][])('%s: cada frase grabada existe, tiene archivo y no deja ninguna situación muda', (n, lines) => {
  const all = new Set(CATS.flatMap((c) => [...COMMON[c], ...(OWN[n]?.[c] ?? [])]));
  for (const [t, id] of Object.entries(lines)) { expect(all.has(t), t).toBe(true); expect(existsSync(`src/audio/voces/${n}/${id}.mp3`), t).toBe(true); }
  expect(readdirSync(`src/audio/voces/${n}`)).toHaveLength(Object.keys(lines).length);
  for (const c of CATS) for (let i = 0; i < 12; i++) expect(lines[speech(n, c)], c).toBeDefined();
});
