import type { Sound } from '../audio/sound';
import type { Stage } from '../render/stage';
import type { Studio } from '../render/studio';
import type { Feats } from './feats';
import type { Input } from './input';

/** Una pantalla del juego. */
export interface Scene {
  frame(dt: number): void;
  dispose(): void;
}

/** Lo que comparten todas las pantallas. */
export interface Ctx {
  readonly stage: Stage;
  readonly input: Input;
  readonly studio: Studio;
  readonly ui: HTMLElement;
  readonly sound: Sound;
  readonly feats: Feats;
}
