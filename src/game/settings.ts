import type { AimHelp } from '../render/aimGuide';
import type { QualityId } from '../render/gfx';
import { load, save } from './storage';

export interface Settings {
  quality: QualityId;
  /** Resolución que se ajusta sola. */
  adaptive: boolean;
  shake: number;
  fov: number;
  master: number; music: number; fx: number; voice: number;
  /** Los marranos leen sus frases con la voz del navegador. */
  speech: boolean;
  subtitles: boolean;
  sens: number; invertY: boolean;
  aimHelp: AimHelp;
  followShots: boolean;
  aiSpeed: 1 | 2 | 3;
  /** Símbolos además de colores para distinguir los bandos. */
  glyphs: boolean;
  names: boolean;
  bigHeads: boolean;
  uiScale: number;
  hints: boolean;
}

/** Los móviles y tabletas empiezan en calidad baja. */
export const isTouch = (): boolean => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

const defaults = (): Settings => ({
  quality: isTouch() ? 'baja' : 'media', adaptive: true, shake: 1, fov: 58,
  master: 0.8, music: 0.55, fx: 0.9, voice: 0.9, speech: true, subtitles: true,
  sens: 1, invertY: false, aimHelp: 'parcial', followShots: true, aiSpeed: 1,
  glyphs: true, names: true, bigHeads: false, uiScale: 1, hints: true,
});

export const settings: Settings = { ...defaults(), ...load<Partial<Settings>>('opciones', () => ({})) };

const subs = new Set<(k: keyof Settings) => void>();
export const onSetting = (f: (k: keyof Settings) => void): (() => void) => { subs.add(f); return () => subs.delete(f); };
export function setSetting<K extends keyof Settings>(k: K, v: Settings[K]): void {
  if (settings[k] === v) return;
  settings[k] = v; save('opciones', settings);
  for (const f of subs) f(k);
}
export const resetSettings = (): void => { const d = defaults(); for (const k of Object.keys(d) as (keyof Settings)[]) setSetting(k, d[k] as never); };

/** Vuelve a leer lo guardado, por si ha llegado de otro dispositivo. */
export function reloadSettings(): void {
  const l = load<Partial<Settings>>('opciones', () => ({}));
  // La calidad gráfica depende del aparato, no de la persona.
  for (const k of Object.keys(settings) as (keyof Settings)[]) if (k !== 'quality' && l[k] !== undefined && l[k] !== settings[k]) { settings[k] = l[k] as never; for (const f of subs) f(k); }
}
