import type { NationId } from '../data/nations';
import type { BattleView } from '../render/battleView';
import type { GameEvent } from '../sim/types';

export type ClickKind = 'pulsa' | 'pasa' | 'abre' | 'cierra' | 'error' | 'premio' | 'sello';

/** Todo lo que suena. */
export class Sound {
  unlock(): void { /* pendiente */ }
  click(_k: ClickKind = 'pulsa'): void { /* pendiente */ }
  event(_e: GameEvent, _v: BattleView): void { /* pendiente */ }
  frame(_dt: number, _v: BattleView | null): void { /* pendiente */ }
  music(_id: string | null): void { /* pendiente */ }
  say(_text: string, _nation: NationId, _seed: number): void { /* pendiente */ }
}
