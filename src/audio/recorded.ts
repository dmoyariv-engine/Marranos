import type { NationId } from '../data/nations';
import index from './voces/indice.json';

/** Frases grabadas por actores: de cada bando, qué archivo guarda cada frase. */
const INDEX = index as Partial<Record<NationId, Record<string, string>>>;
export const recorded = (nation: NationId, text: string): boolean => INDEX[nation]?.[text] !== undefined;

/** Los archivos van dentro del propio juego, que así sigue siendo una sola página y funciona sin red. */
const FILES = import.meta.glob<string>('./voces/*/*.mp3', { query: '?inline', import: 'default', eager: true });
/** Audio de una frase, o nada si no está grabada. */
export async function clip(ctx: BaseAudioContext, nation: NationId, text: string): Promise<AudioBuffer | null> {
  const id = INDEX[nation]?.[text], url = id && FILES[`./voces/${nation}/${id}.mp3`]; if (!url) return null;
  const raw = atob(url.slice(url.indexOf(',') + 1)), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return ctx.decodeAudioData(bytes.buffer);
}
