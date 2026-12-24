import { describe, expect, it } from 'vitest';
import { FX, FX_IDS } from '../src/audio/fx';
import { chords, midi, parse } from '../src/audio/score';
import { SONGS } from '../src/audio/songs';
import { syllables } from '../src/audio/voice';
import { NATION_IDS } from '../src/data/nations';

describe('partituras', () => {
  it('lee notas, acordes, puntillos y ligaduras', () => {
    expect(midi('a4')).toBe(69); expect(midi('c4')).toBe(60); expect(midi('bb3')).toBe(58); expect(midi('f#5')).toBe(78);
    const { notes, len } = parse("c4q. e4+g4e' rq f4q~ | f4h rh", 16);
    expect(len).toBe(32); expect(notes.map((n) => n.d)).toEqual([6, 2, 12]); expect(notes[1]!.p).toEqual([64, 67]); expect(notes[1]!.stac).toBe(true);
    expect(chords('C | F G7', 16).map((c) => [c.root, c.t, c.d])).toEqual([[0, 0, 16], [5, 16, 8], [7, 24, 8]]);
    expect(() => parse('c4q c4q | c4w', 16)).toThrow();
  });
  for (const [id, song] of Object.entries(SONGS)) it(`«${id}» está bien medida`, () => {
    const bar = song.beats * 4; expect(song.order.length).toBeGreaterThan(0);
    for (const k of song.order) expect(song.segs[k], `${id}/${k}`).toBeDefined();
    for (const [k, s] of Object.entries(song.segs)) {
      if (s.chords) expect(chords(s.chords, bar).reduce((a, c) => a + c.d, 0), `${id}/${k} acordes`).toBeCloseTo(s.bars * bar);
      for (const p of s.parts) {
        if (p.notes) expect(parse(p.notes, bar).len, `${id}/${k}/${p.ins}: ${p.notes.slice(0, 40)}`).toBeCloseTo(s.bars * bar);
        if (p.bass || p.comp || p.arp) expect(s.chords, `${id}/${k} acompaña sin acordes`).toBeTruthy();
        for (const pat of [p.comp, p.arp]) for (const b of pat?.split('|') ?? []) expect(b.length, `${id}/${k} ${pat}`).toBe(bar);
      }
      for (const [d, pat] of Object.entries(s.drums ?? {})) for (const b of pat!.split('|')) expect(b.length, `${id}/${k}/${d}: ${b}`).toBe(bar);
    }
  });
  it('cada país tiene himno y sintonía', () => { for (const n of NATION_IDS) { expect(SONGS[`h_${n}`]).toBeDefined(); expect(SONGS[`m_${n}`]).toBeDefined(); } });
  it('los efectos caben en su duración', () => { for (const id of FX_IDS) { expect(FX[id].d).toBeGreaterThan(0.05); expect(FX[id].d).toBeLessThan(10); } });
});

describe('habla', () => {
  it('parte las frases en sílabas', () => {
    expect(syllables('¡Que viene el queso!').map((s) => s.on + s.v)).toEqual(['ke', 'vie', 'ne', 'e', 'ke', 'so']);
    expect(syllables('¿Quién anda ahí?').at(-1)!.end).toBe('?'); expect(syllables('…')).toEqual([]);
  });
});
