import index from './voces/indice.json';

/** Frases grabadas por actores: de cada bando o personaje, qué archivo guarda cada frase. */
const INDEX = index as Partial<Record<string, Record<string, string>>>;
export const recorded = (who: string, text: string): boolean => INDEX[who]?.[text] !== undefined;

/** Los archivos van dentro del propio juego, que así sigue siendo una sola página y funciona sin red. */
const FILES = import.meta.glob<string>('./voces/*/*.mp3', { query: '?inline', import: 'default', eager: true });
/** Audio de una frase grabada. */
export async function clip(ctx: BaseAudioContext, who: string, text: string): Promise<AudioBuffer> {
  const id = INDEX[who]?.[text], url = id && FILES[`./voces/${who}/${id}.mp3`]; if (!url) throw new Error(`Sin grabar: ${text}`);
  const raw = atob(url.slice(url.indexOf(',') + 1)), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return ctx.decodeAudioData(bytes.buffer);
}
