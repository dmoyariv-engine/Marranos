import { clamp, clamp01 } from '../core/math';
import { hashString, Rng } from '../core/rng';
import { NATIONS, type NationId } from '../data/nations';
import { prop } from '../data/props';
import { weapon, type WeaponId } from '../data/weapons';
import { onSetting, settings } from '../game/settings';
import type { BattleView } from '../render/battleView';
import { Surf } from '../sim/terrain';
import type { GameEvent } from '../sim/types';
import { FX, FX_IDS, type FxDef, type FxId } from './fx';
import { Music, renderSeg, segSeconds } from './music';
import { SONGS } from './songs';
import { impulse, level, Synth } from './synth';
import { babble } from './voice';

export type ClickKind = 'pulsa' | 'pasa' | 'abre' | 'cierra' | 'error' | 'premio' | 'sello';
export const FX_RATE = 32000;

interface Spot { x: number; y: number; z: number }
interface Loop { id: FxId; src: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode; tone: BiquadFilterNode; seen: number; vol: number }

/** Fabrica un efecto en un contexto sin conexión. */
export async function renderFx(id: FxId, i: number): Promise<AudioBuffer> {
  const d: FxDef = FX[id], secs = d.d + (d.loop ? 0.06 : 0.04), ctx = new OfflineAudioContext(1, Math.ceil(secs * FX_RATE), FX_RATE), g = ctx.createGain(); g.gain.value = 0.5; g.connect(ctx.destination);
  d.make(new Synth(ctx, g, new Rng(hashString(id) + i * 7919)), i);
  const b = await ctx.startRendering();
  if (d.loop) return level(seam(b, d.d), { peak: d.peak ?? 0.7 });
  const c = b.getChannelData(0), m = Math.min(c.length, 256); for (let k = 0; k < m; k++) c[c.length - 1 - k] = c[c.length - 1 - k]! * (k / m);
  return level(b, { peak: d.peak ?? 0.7 });
}
/** Cose la cola sobrante de un bucle con su principio. */
function seam(b: AudioBuffer, secs: number): AudioBuffer {
  const n = Math.floor(secs * b.sampleRate), s = b.getChannelData(0), o = new AudioBuffer({ length: n, sampleRate: b.sampleRate, numberOfChannels: 1 }), d = o.getChannelData(0), m = Math.min(b.length - n, Math.floor(0.04 * b.sampleRate));
  for (let i = 0; i < n; i++) d[i] = s[i]!;
  for (let i = 0; i < m; i++) { const k = i / m; d[i] = d[i]! * Math.sqrt(k) + s[n + i]! * Math.sqrt(1 - k); }
  return o;
}

/** Qué suena al disparar cada arma. Lo que no esté aquí, silba como un lanzamiento. */
const SHOT: Partial<Record<WeaponId, FxId>> = {
  pistola: 'pistola', fusil: 'fusil', rafaga: 'rafaga', ametralladora: 'rafaga', ametralladora_pesada: 'rafaga', nido_ametralladora: 'rafaga', escopeta: 'escopeta', trabuco: 'escopeta', precision: 'largo', dardo_siesta: 'soplo', dardo_medico: 'soplo',
  lanzacohetes: 'cohete', bazuca: 'cohete', hucha: 'cohete', paloma: 'cohete', mortero: 'mortero', lluvia: 'mortero', superlluvia: 'mortero', lanzagranadas: 'mortero',
  obus_largo: 'canon', obus_minas: 'canon', obus_mostaza: 'canon', obus_fuego: 'canon', obus_media: 'canon', obus_choque: 'canon', canon_tanque: 'canon',
  sable: 'tajo', bayoneta: 'tajo', cuchillo: 'tajo', picana: 'chispazo', pezunazo: 'lanza', lanzallamas: 'soplo', carterista: 'lanza', cura: 'lanza', cuesco: 'cuesco', reventon: 'infla', bocata: 'caja_abre',
};
const STEP: Partial<Record<Surf, FxId>> = { [Surf.Hierba]: 'paso_hierba', [Surf.Seca]: 'paso_hierba', [Surf.Tierra]: 'paso_tierra', [Surf.Arena]: 'paso_arena', [Surf.Roca]: 'paso_piedra', [Surf.Nieve]: 'paso_nieve', [Surf.Hielo]: 'paso_piedra', [Surf.Barro]: 'paso_barro', [Surf.Camino]: 'paso_tierra', [Surf.Ceniza]: 'paso_arena' };
const HISS = new Set(['cohete', 'hucha', 'paloma']), WHINE = new Set(['mortero', 'obus', 'obus_gordo', 'bomba', 'jamonazo']), FUSE = new Set(['petardo', 'tnt', 'fabada']);
/** Música de cada tierra. */
const LAND: Record<string, string> = { dehesa: 'campo', costa: 'mar', montana: 'monte', desierto: 'arena', nieve: 'nieve', volcan: 'fuego', pantano: 'monte' };
/** Bichos que se oyen de fondo en cada sitio, de día y de noche. */
const FAUNA: Record<string, [day: FxId[], night: FxId[]]> = { dehesa: [['pajaro', 'pajaro', 'pajaro', 'cuervo'], ['grillo', 'grillo', 'buho']], costa: [['gaviota', 'gaviota', 'pajaro'], ['grillo', 'gaviota']], montana: [['pajaro', 'cuervo', 'cuervo'], ['buho', 'grillo']], desierto: [['cuervo'], ['grillo', 'grillo']], nieve: [['cuervo'], ['buho']], volcan: [[], []], pantano: [['rana', 'rana', 'pajaro', 'cuervo'], ['rana', 'rana', 'grillo', 'buho']] };

/** Voz del móvil que presta la app de Android: su navegador interno no trae `speechSynthesis`. */
interface PhoneVoice { habla(text: string, lang: string, volume: number, rate: number, pitch: number): boolean; calla(): void }
type PhoneWindow = Window & { MarranosVoz?: PhoneVoice; marranosCallado?: () => void };
const phoneVoice = (): PhoneVoice | undefined => (window as PhoneWindow).MarranosVoz;

/** Todo lo que suena. */
export class Sound {
  private ctx: AudioContext | null = null; private master!: GainNode; private fxBus!: GainNode; private uiBus!: GainNode; private voiceBus!: GainNode; private musicBus!: GainNode; private duck!: GainNode; private send!: GainNode;
  private box = new Map<string, AudioBuffer>(); private asked = new Map<string, Promise<AudioBuffer>>(); private queue: (() => Promise<unknown>)[] = []; private busy = 0;
  private loops = new Map<string, Loop>(); private last = new Map<string, number>(); private live = 0; private rng = new Rng(4242);
  private ears = { x: 0, y: 0, z: 0, rx: 1, rz: 0 }; private songs: Music | null = null; private want: { id: string | null; first: string | null } | null = null; private quietT = 0; private quietTo = 1;
  private beat = -1; private fauna = 4; private planeT = 0; private flameT = 0; private heard = new Set<string>(); private speaking = 0; private stamp = 0; private motifT = 0;
  private phrases = new Map<string, Promise<AudioBuffer>>(); private crowd = 0;

  constructor() {
    onSetting((k) => { if (k === 'master' || k === 'music' || k === 'fx' || k === 'voice') this.volumes(); });
    // Los efectos se fabrican desde el principio, sin esperar a que toquen la pantalla.
    if (typeof OfflineAudioContext !== 'undefined') for (const id of FX_IDS) if (id.startsWith('ui_')) this.need(id, 0);
  }

  /** El navegador solo deja sonar tras el primer toque o tecla. */
  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume().catch(() => undefined); return; }
    if (typeof AudioContext === 'undefined') return;
    try { this.build(new AudioContext({ latencyHint: 'interactive' })); } catch { return; }
    document.addEventListener('visibilitychange', () => { const c = this.ctx!; if (document.hidden) { phoneVoice()?.calla(); try { speechSynthesis?.cancel(); } catch { /* sin voz */ } void c.suspend().catch(() => undefined); } else void c.resume().catch(() => undefined); });
    void this.ctx!.resume().catch(() => undefined);
    if (this.want) { const w = this.want; this.want = null; this.songs!.play(w.id, w.first); }
  }
  private build(ctx: AudioContext): void {
    this.ctx = ctx; const g = (v: number, to: AudioNode): GainNode => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; };
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 9; lim.attack.value = 0.003; lim.release.value = 0.18; lim.connect(ctx.destination);
    this.master = g(1, lim); this.fxBus = g(1, this.master); this.uiBus = g(1, this.master); this.voiceBus = g(1, this.master); this.duck = g(1, this.master); this.musicBus = g(1, this.duck);
    this.send = ctx.createGain(); this.send.gain.value = 0.55;
    if (settings.quality !== 'baja') { const c = ctx.createConvolver(); c.buffer = impulse(ctx, 1.5, 2.8, 0.34, 8); this.send.connect(c); c.connect(this.fxBus); }
    this.songs = new Music(ctx, this.musicBus); this.volumes();
  }
  private volumes(): void { if (!this.ctx) return; const t = this.ctx.currentTime, set = (n: GainNode, v: number): void => { n.gain.setTargetAtTime(v, t, 0.03); }; set(this.master, settings.master ** 1.4); set(this.fxBus, settings.fx ** 1.4); set(this.uiBus, settings.fx ** 1.4 * 0.8); set(this.voiceBus, settings.voice ** 1.4); set(this.musicBus, settings.music ** 1.4 * 1.5); }

  // ── Taller de efectos ──────────────────────────────────────────────────────
  /** Encarga un efecto; se fabrican de tres en tres. */
  private need(id: FxId, i: number): Promise<AudioBuffer> {
    const k = `${id}${i}`; let p = this.asked.get(k);
    if (!p) { p = new Promise((ok, no) => { this.queue.push(() => renderFx(id, i).then((b) => { this.box.set(k, b); ok(b); }, no)); }); p.catch(() => this.asked.delete(k)); this.asked.set(k, p); this.pump(); }
    return p;
  }
  private pump(): void { while (this.busy < 3 && this.queue.length) { this.busy++; const f = this.queue.shift()!; void f().finally(() => { this.busy--; this.pump(); }).catch(() => undefined); } }
  /** Fabrica todo lo que puede sonar en un combate y, de paso, su música. */
  async prepare(biome?: string): Promise<void> {
    if (typeof OfflineAudioContext === 'undefined') return;
    const all = FX_IDS.flatMap((id) => Array.from({ length: (FX[id] as FxDef).n ?? 1 }, (_, i) => this.need(id, i)));
    if (biome) void this.songs?.prepare(LAND[biome] ?? 'campo');
    await Promise.allSettled(all);
  }
  private pick(id: FxId): AudioBuffer | null { const n = (FX[id] as FxDef).n ?? 1, i = this.rng.int(0, n - 1); for (let k = 0; k < n; k++) { const b = this.box.get(`${id}${(i + k) % n}`); if (b) return b; } void this.need(id, i); return null; }

  // ── Reproducción ───────────────────────────────────────────────────────────
  /** Cuánto llega y por qué lado, según dónde esté la cámara. */
  private place(p: Spot, reach: number): { v: number; pan: number; cut: number; d: number } {
    const e = this.ears, dx = p.x - e.x, dy = p.y - e.y, dz = p.z - e.z, d = Math.hypot(dx, dy, dz) || 1, v = reach / (reach + Math.max(0, d - reach * 0.6));
    return { v: v * v * 0.35 + v * 0.65, pan: clamp(((dx * e.rx + dz * e.rz) / d) * Math.min(1, d / 7) * 0.8, -0.85, 0.85), cut: clamp(16000 * Math.exp(-Math.max(0, d - reach) / 45), 700, 16000), d };
  }
  /** Suena una vez. `at` lo coloca en el mundo; sin él, suena en primer plano. */
  play(id: FxId, o: { v?: number; at?: Spot | null; rate?: number; reach?: number; delay?: number; gap?: number; bus?: 'ui' | 'voz' } = {}): void {
    const { ctx } = this; if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime, gap = o.gap ?? 0.035; if (now - (this.last.get(id) ?? -1) < gap) return;
    const b = this.pick(id); if (!b) return;
    const s = o.at ? this.place(o.at, o.reach ?? 12) : null, v = (o.v ?? 1) * (s?.v ?? 1); if (v < 0.012 || (this.live > 30 && v < 0.25)) return;
    this.last.set(id, now); this.shoot(b, now + (o.delay ?? 0) + (s ? Math.min(0.25, s.d / 420) : 0), v, o.rate ?? 1, s, o.bus === 'ui' ? this.uiBus : o.bus === 'voz' ? this.voiceBus : this.fxBus);
  }
  private shoot(b: AudioBuffer, t: number, v: number, rate: number, s: { pan: number; cut: number; d: number } | null, bus: AudioNode): void {
    const ctx = this.ctx!, n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = b; n.playbackRate.value = rate; g.gain.value = v; n.connect(g);
    let tail: AudioNode = g; if (s) { if (s.cut < 14000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = s.cut; tail.connect(f); tail = f; } const p = ctx.createStereoPanner(); p.pan.value = s.pan; tail.connect(p); tail = p; if (s.d > 6) { const w = ctx.createGain(); w.gain.value = clamp01(0.12 + s.d / 110); tail.connect(w); w.connect(this.send); } }
    tail.connect(bus); this.live++; n.onended = () => { this.live--; tail.disconnect(); g.disconnect(); }; n.start(t);
  }
  /** Mantiene vivo un bucle: hay que pedirlo en cada fotograma o se apaga solo. */
  private hum(key: string, id: FxId, v: number, o: { at?: Spot; rate?: number; reach?: number } = {}): void {
    const { ctx } = this; if (!ctx) return; let l = this.loops.get(key);
    if (l && l.id !== id) { this.hush(key, l); l = undefined; }
    if (!l) {
      if (v < 0.01 || this.loops.size > 13) return; const b = this.pick(id); if (!b) return;
      const src = ctx.createBufferSource(), gain = ctx.createGain(), tone = ctx.createBiquadFilter(), pan = ctx.createStereoPanner(); src.buffer = b; src.loop = true; gain.gain.value = 0; tone.type = 'lowpass'; tone.frequency.value = 16000;
      src.connect(tone); tone.connect(gain); gain.connect(pan); pan.connect(this.fxBus); src.start(ctx.currentTime, this.rng.range(0, b.duration * 0.9)); l = { id, src, gain, pan, tone, seen: 0, vol: 0 }; this.loops.set(key, l);
    }
    const s = o.at ? this.place(o.at, o.reach ?? 12) : null, t = ctx.currentTime; l.seen = this.stamp; l.gain.gain.setTargetAtTime(v * (s?.v ?? 1), t, key.startsWith('fondo') ? 0.8 : 0.05); l.src.playbackRate.setTargetAtTime(o.rate ?? 1, t, 0.05);
    if (s) { l.pan.pan.setTargetAtTime(s.pan, t, 0.05); l.tone.frequency.setTargetAtTime(s.cut, t, 0.08); }
  }
  private hush(key: string, l: Loop, k = 0.08): void { const t = this.ctx!.currentTime; this.loops.delete(key); l.gain.gain.cancelScheduledValues(t); l.gain.gain.setTargetAtTime(0, t, k); try { l.src.stop(t + k * 6); } catch { /* ya parado */ } l.src.onended = () => l.pan.disconnect(); }

  click(k: ClickKind = 'pulsa'): void { this.play(`ui_${k}`, { bus: 'ui', gap: 0.02 }); }
  /** Efecto suelto de una pantalla: teclas del telegrama, papel de periódico… */
  tap(id: FxId, v = 1, rate = 1): void { this.play(id, { v, rate, bus: 'ui', gap: 0.02 }); }

  // ── Música ─────────────────────────────────────────────────────────────────
  /** `batalla:nieve`, `victoria:italia`, `derrota` o el nombre de una canción. */
  music(id: string | null): void {
    let song: string | null = id, first: string | null = null;
    if (id) { const [k, a] = id.split(':') as [string, string | undefined]; if (k === 'batalla') song = LAND[a ?? 'dehesa'] ?? 'campo'; else if (k === 'victoria') { song = SONGS[`h_${a}`] ? `h_${a}` : 'menu'; first = 'j_gana'; } else if (k === 'derrota') first = 'j_pierde'; }
    if (song && !SONGS[song]) song = 'menu';
    if (this.songs) this.songs.play(song, first); else this.want = { id: song, first };
  }
  /** Baja la música un momento para que se oiga otra cosa. */
  private hold(to: number, secs: number): void { if (!this.ctx) return; const until = this.ctx.currentTime + secs; if (this.quietT > this.ctx.currentTime && this.quietTo < to) { this.quietT = Math.max(this.quietT, until); return; } this.quietTo = to; this.quietT = Math.max(this.quietT, until); this.duck.gain.setTargetAtTime(to, this.ctx.currentTime, 0.07); }
  /** Sintonía de cada ejército al empezar su turno. */
  private motif(n: NationId): void {
    const { ctx } = this; if (!ctx || ctx.currentTime < this.motifT) return; const id = `m_${n}`, song = SONGS[id]; if (!song) return;
    this.motifT = ctx.currentTime + 6; const secs = segSeconds(song, song.segs.A!); let p = this.phrases.get(id); if (!p) { p = renderSeg(id, 'A'); this.phrases.set(id, p); }
    p.then((b) => { if (ctx.state !== 'running') return; this.hold(0.06, secs + 0.35); const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = 0.95 * settings.music ** 1.4 * 1.5; s.connect(g); g.connect(this.master); s.start(ctx.currentTime + 0.12); s.onended = () => g.disconnect(); }).catch(() => undefined);
  }

  // ── Voces ──────────────────────────────────────────────────────────────────
  private tongue(lang: string): SpeechSynthesisVoice | null {
    if (typeof speechSynthesis === 'undefined') return null; let l: SpeechSynthesisVoice[] = []; try { l = speechSynthesis.getVoices(); } catch { return null; }
    const norm = (v: SpeechSynthesisVoice): string => v.lang.replace('_', '-').toLowerCase(), want = lang.toLowerCase(), base = want.split('-')[0]!, best = (q: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null => q.find((v) => v.localService) ?? q[0] ?? null;
    return best(l.filter((v) => norm(v) === want)) ?? best(l.filter((v) => norm(v).startsWith(base)));
  }
  /** Un marrano habla: con la voz del navegador si la hay, y si no en su propio idioma de gruñidos. */
  say(text: string, nation: NationId, seed: number, at: Spot | null = null): void {
    const { ctx } = this; if (!ctx || ctx.state !== 'running' || settings.voice < 0.02) return;
    const now = ctx.currentTime, app = settings.speech ? phoneVoice() : undefined, v = settings.speech && !app ? this.tongue(NATIONS[nation].voice) : null; if (now < this.speaking) { this.play('oink', { v: 0.5, at, bus: 'voz', rate: 0.9 + ((seed * 0.37) % 1) * 0.3 }); return; }
    if (v) {
      const u = new SpeechSynthesisUtterance(text.replace(/[«»*]/g, '')); u.voice = v; u.lang = v.lang; u.volume = clamp01(settings.voice * settings.master * 1.1); u.rate = 1.12; u.pitch = 0.65 + ((seed * 0.618) % 1) * 1.05;
      const secs = 0.5 + text.length * 0.062; this.speaking = now + secs; this.hold(0.42, secs); this.play('oink', { v: 0.55, at, bus: 'voz' }); u.onend = u.onerror = () => { this.speaking = Math.min(this.speaking, ctx.currentTime + 0.1); };
      try { speechSynthesis.speak(u); return; } catch { this.speaking = 0; }
    }
    if (app?.habla(text.replace(/[«»*]/g, ''), NATIONS[nation].voice, clamp01(settings.voice * settings.master * 1.1), 1.12, 0.65 + ((seed * 0.618) % 1) * 1.05)) {
      const secs = 0.5 + text.length * 0.062; this.speaking = now + secs; this.hold(0.42, secs); this.play('oink', { v: 0.55, at, bus: 'voz' });
      (window as PhoneWindow).marranosCallado = () => { this.speaking = Math.min(this.speaking, ctx.currentTime + 0.1); }; return;
    }
    const key = `${nation}${seed % 97}${text}`; let p = this.phrases.get(key);
    if (!p) { p = this.phrase(text, nation, seed); this.phrases.set(key, p); if (this.phrases.size > 40) for (const k of this.phrases.keys()) if (!k.startsWith('m_')) { this.phrases.delete(k); break; } }
    this.speaking = now + 0.6;
    p.then((b) => { this.speaking = ctx.currentTime + b.duration; this.hold(0.5, b.duration); const s = at ? this.place(at, 24) : null; this.shoot(b, ctx.currentTime, 0.95 * Math.max(0.35, s?.v ?? 1), 1, s && { ...s, cut: Math.max(5000, s.cut) }, this.voiceBus); }).catch(() => undefined);
  }
  private async phrase(text: string, nation: NationId, seed: number): Promise<AudioBuffer> {
    const probe = new OfflineAudioContext(1, 1, FX_RATE), r = new Rng(hashString(text) + seed), secs = babble(new Synth(probe, probe.destination, r), text, nation, seed, true), ctx = new OfflineAudioContext(1, Math.ceil((secs + 0.15) * FX_RATE), FX_RATE), g = ctx.createGain(); g.gain.value = 0.5; g.connect(ctx.destination);
    babble(new Synth(ctx, g, new Rng(hashString(text) + seed)), text, nation, seed); return level(await ctx.startRendering(), { peak: 0.8 });
  }
  /** Locutor o personaje fuera de escena. */
  narrate(text: string, who: string): void { this.say(text, who === 'lobo' ? 'lobos' : 'espana', who === 'morcon' ? 5 : who === 'locutor' ? 2 : 3); }
  /** Sonido de fondo de una página: el proyector del noticiario. */
  ambient: FxId | null = null;
  hushVoices(): void { this.speaking = 0; phoneVoice()?.calla(); try { speechSynthesis?.cancel(); } catch { /* sin voz */ } }

  // ── Combate ────────────────────────────────────────────────────────────────
  event(e: GameEvent, v: BattleView): void {
    if (!this.ctx) return; const { b } = v, at = (id: number): Spot => v.posOf(id), throat = (id: number): number => 0.86 + ((id * 0.618) % 1) * 0.32;
    switch (e.t) {
      case 'turno': { const t = b.teams[e.team]!, key = t.nation; this.beat = -1; if (b.opt.mode !== 'pocilga' && (t.control === 'humano' || !this.heard.has(key))) { this.heard.add(key); this.motif(t.nation); } break; }
      case 'elige': this.play('gruny', { v: 0.5, at: at(e.pig), rate: throat(e.pig), reach: 20 }); break;
      case 'arma': this.play('clic', { v: 0.45, at: at(e.pig), reach: 16 }); break;
      case 'disparo': { const id = SHOT[e.weapon]; this.play(id ?? 'lanza', { at: e, reach: id === 'canon' || id === 'largo' ? 26 : 18, gap: 0.03, rate: e.weapon === 'ametralladora_pesada' || e.weapon === 'nido_ametralladora' ? 0.82 : e.weapon === 'trabuco' ? 0.8 : e.weapon === 'canon_tanque' ? 1.12 : this.rng.range(0.96, 1.04) }); if (weapon(e.weapon).cat === 'lanzable') this.play('esfuerzo', { v: 0.6, at: e, rate: throat(e.pig), reach: 18 }); break; }
      case 'bala': { const p = { x: e.bx, y: e.by, z: e.bz }, mat = e.mat; this.play(e.hit === 'cerdo' ? 'da_carne' : e.hit === 'agua' ? 'gota' : e.hit === 'solido' ? (mat === 'madera' || mat === 'planta' || mat === 'paja' ? 'da_madera' : mat === 'tela' || mat === 'saco' ? 'da_tierra' : 'da_piedra') : 'da_tierra', { v: e.hit === 'nada' ? 0 : 0.8, at: p, reach: 14 }); break; }
      case 'llama': this.flameT = 0.16; break;
      case 'golpe': if (e.hit >= 0) this.play(e.weapon === 'picana' ? 'chispazo' : 'punetazo', { at: at(e.pig), reach: 16, delay: 0.02 }); break;
      case 'rebote': this.play(e.model === 'queso' || e.model === 'olla' ? 'bota_blando' : e.model === 'petardo' ? 'da_madera' : 'bota_metal', { v: clamp01(e.v / 11), at: e, gap: 0.06, reach: 14 }); break;
      case 'explosion': this.blast(e); break;
      case 'chapoteo': this.play(e.big > 0.7 ? 'chapuzon' : 'gota', { v: 0.4 + e.big * 0.5, at: e, reach: 16 }); break;
      case 'dano': if (e.n > 0) { const p = b.pigs[e.pig]!; if (!p.dying && !p.dead) this.play('chilla', { v: 0.45 + clamp01(e.n / 50) * 0.45, at: at(e.pig), rate: throat(e.pig), reach: 22, gap: 0.18, delay: 0.05, bus: 'voz' }); } break;
      case 'cura': if (e.n > 0) this.play('cura', { v: 0.8, at: at(e.pig), reach: 26, gap: 0.3 }); break;
      case 'estado': { const p = at(e.pig); if (e.s === 'veneno') this.play('veneno', { at: p, v: 0.7, reach: 16, gap: 0.3 }); else if (e.s === 'sueno') this.play('ronquido', { at: p, v: 0.8, reach: 18, gap: 0.5 }); else if (e.s === 'locura') this.play('chilla', { at: p, v: 0.7, rate: 1.3, gap: 0.2 }); else if (e.s === 'fuego') { this.play('pum_fuego', { at: p, v: 0.35, rate: 1.5, gap: 0.3 }); this.play('alarido', { at: p, v: 0.55, rate: throat(e.pig), gap: 0.5 }); } else if (e.s === 'oculto') this.play('paso_hierba', { at: p, v: 0.9, rate: 0.8 }); else if (e.s === 'sano') this.play('cura', { at: p, v: 0.5, rate: 1.2, gap: 0.3 }); else if (e.s === 'despierta') this.play('gruny', { at: p, v: 0.7, rate: throat(e.pig) }); break; }
      case 'cae': this.play('aterriza', { v: clamp01(e.v / 13), at: at(e.pig), gap: 0.05 }); if (e.v > 9) this.play('esfuerzo', { v: 0.7, at: at(e.pig), rate: throat(e.pig) * 0.9, gap: 0.2 }); break;
      case 'salto': this.play('salta', { v: 0.7, at: at(e.pig) }); this.play('esfuerzo', { v: 0.5, at: at(e.pig), rate: throat(e.pig) * 1.1, gap: 0.3 }); break;
      case 'paso': { const w = b.terrain.waterDepth(e.x, e.z) > 0.08, hard = e.y > b.terrain.heightAt(e.x, e.z) + 0.3; this.play(w ? 'paso_agua' : hard ? 'paso_madera' : STEP[e.surf as Surf] ?? 'paso_tierra', { v: 0.42, at: e, reach: 9, gap: 0.07, rate: this.rng.range(0.92, 1.1) }); break; }
      case 'agoniza': this.play('infla', { at: at(e.pig), v: 0.8, reach: 24, rate: throat(e.pig) }); break;
      case 'muere': {
        const p = { x: e.x, y: e.y, z: e.z }, wet = e.cause === 'agua' || e.cause === 'tiburon';
        if (e.cause === 'vacio') this.play('alarido', { at: p, v: 0.9, reach: 30, rate: throat(e.pig) }); else if (wet) { this.play('chapuzon', { at: p, v: 0.7, reach: 20 }); this.play('alarido', { at: p, v: 0.45, rate: 1.1, gap: 0.3 }); } else if (e.cause === 'lava') { this.play('pum_fuego', { at: p, reach: 24 }); this.play('alarido', { at: p, v: 0.7 }); } else { this.play('revienta', { at: p, reach: 26 }); this.play('lapida', { at: p, v: 0.7, delay: 1.05, reach: 20 }); }
        break;
      }
      case 'tiburon': this.play('chapuzon', { at: { x: e.x, y: b.terrain.water, z: e.z }, reach: 26, rate: 0.8 }); this.play('punetazo', { at: { x: e.x, y: b.terrain.water, z: e.z }, rate: 0.7, delay: 0.35 }); break;
      case 'estructura': { const s = b.structures[e.id]; if (!s) break; const p = { x: s.x, y: s.y + 1, z: s.z }, m = prop(s.prop).mat, big = prop(s.prop).hp >= 60; if (e.dead) { this.play(big ? 'derrumbe' : 'cruje', { at: p, reach: big ? 26 : 16, gap: 0.09, rate: m === 'piedra' || m === 'ladrillo' ? 0.9 : m === 'metal' ? 1.1 : 1.05 }); if (m === 'metal') this.play('bota_metal', { at: p, rate: 0.5, reach: 22, gap: 0.1 }); if (m === 'hielo') this.play('hielo', { at: p, reach: 22 }); } else this.play('cruje', { at: p, v: 0.55, gap: 0.12 }); break; }
      case 'cruje': { const s = b.structures[e.id]; if (s) this.play('cruje', { at: { x: s.x, y: s.y, z: s.z }, v: 0.7, rate: 0.75, gap: 0.2 }); break; }
      case 'cerca_mina': this.play('pita', { at: e, v: 0.6, rate: 0.8, gap: 0.25, reach: 20 }); break;
      case 'mina': if (e.what === 'pone') this.play('coloca', { at: e, v: 0.8 }); else if (e.what === 'pita') this.play('pita', { at: e, reach: 26, gap: 0.04 }); else this.play('salta', { at: e, rate: 1.4, reach: 20 }); break;
      case 'caja_cae': { const c = b.crates[e.id]; if (c) this.play('tela', { at: { x: c.pos.x, y: c.pos.y, z: c.pos.z }, reach: 34 }); break; }
      case 'caja_suelo': { const c = b.crates[e.id]; if (c) this.play('caja_suelo', { at: { x: c.pos.x, y: c.pos.y, z: c.pos.z }, reach: 22 }); break; }
      case 'caja': this.play(e.kind === 'medalla' ? 'moneda' : e.kind === 'comida' ? 'cura' : e.kind === 'trampa' ? 'pita' : e.kind === 'objetivo' ? 'objetivo' : 'caja_abre', { v: 0.9, at: at(e.pig), reach: 34 }); break;
      case 'roba': this.play(e.weapon ? 'caja_abre' : 'perdido', { v: 0.7, at: at(e.pig), reach: 26 }); break;
      case 'cava': this.play('pala', { at: e, reach: 16 }); break;
      case 'coloca': this.play(e.item === 'sacos' ? 'caja_suelo' : 'coloca', { at: e, reach: 16 }); break;
      case 'avion': if (e.kind === 'estampida') { this.play('jaleo', { v: 0.9 }); this.play('sirena', { v: 0.3, rate: 0.8 }); } else { this.planeT = 5; if (e.kind !== 'traslado') this.play('sirena', { v: 0.5 }); } break;
      case 'vehiculo': { const c = b.vehicles[e.id]; if (!c) break; const p = { x: c.pos.x, y: c.pos.y + 1, z: c.pos.z }; if (e.what === 'dano') this.play('bota_metal', { at: p, rate: 0.6, reach: 20, gap: 0.1 }); else if (e.what !== 'muere') { this.play('bota_metal', { at: p, rate: 0.7, reach: 18 }); this.play('clic', { at: p, delay: 0.12 }); } break; }
      case 'paracaidas': this.play('tela', { at: at(e.pig), reach: 30 }); break;
      case 'mochila': this.play('cohete', { at: at(e.pig), v: 0.5, rate: 1.3 }); break;
      case 'mensaje': this.play('morse', { v: 0.8, bus: 'ui', gap: 1 }); break;
      case 'objetivo': this.play(e.state === 'fallado' ? 'perdido' : 'objetivo', { v: e.state === 'nuevo' ? 0.6 : 1, bus: 'ui', gap: 0.5 }); break;
      case 'medalla': this.play('ui_premio', { bus: 'ui' }); break;
      case 'clima': this.play('trueno', { v: e.weather === 'lluvia' ? this.rng.range(0.5, 0.95) : 0, delay: this.rng.range(0.15, 1.3), gap: 1, rate: this.rng.range(0.85, 1.1) }); break;
      case 'refuerzo': this.play('tela', { v: 0.6, gap: 0.2 }); break;
      case 'rescate': this.play('objetivo', { v: 0.8, bus: 'ui', gap: 0.5 }); this.play('jaleo', { v: 0.6, at: at(e.pig), reach: 26 }); break;
      case 'trufa': this.play(e.what === 'entrega' ? 'objetivo' : e.what === 'coge' ? 'moneda' : 'perdido', { v: 0.8, bus: 'ui' }); break;
      case 'puntos': this.play('punto', { v: 0.8, bus: 'ui', gap: 0.2 }); break;
      default: break;
    }
  }
  private blast(e: GameEvent & { t: 'explosion' }): void {
    const big = clamp((e.r - 1.5) / 5, 0, 1.3), wet = e.water;
    if (e.kind === 'gas') this.play('pum_gas', { at: e, reach: 22, gap: 0.05 });
    else if (e.kind === 'embutido') this.play('revienta', { at: e, reach: 24, gap: 0.04 });
    else { if (e.kind === 'fuego') this.play('pum_fuego', { at: e, reach: 24, gap: 0.05 }); if (e.kind === 'choque') this.play('chispazo', { at: e, reach: 24, gap: 0.05 }); this.play(wet ? 'pum_agua' : big > 0.72 ? 'pum3' : big > 0.28 ? 'pum2' : 'pum1', { v: e.kind === 'fuego' ? 0.55 : 0.7 + big * 0.3, at: e, reach: 24 + big * 26, gap: 0.045, rate: this.rng.range(0.9, 1.08) }); }
    const s = this.place(e, 26); this.hold(1 - s.v * (0.25 + big * 0.4), 0.5 + big * 0.7);
    // La grada: cuando la explosión es gorda, los que miran se alborotan.
    if (big > 0.6 && this.crowd <= 0) { this.crowd = 6; this.play('jaleo', { v: 0.3, delay: 0.9 }); }
  }

  frame(dt: number, v: BattleView | null): void {
    const { ctx } = this; if (!ctx) return; this.stamp++; this.songs!.frame(); const now = ctx.currentTime;
    if (this.quietT && now > this.quietT) { this.quietT = 0; this.quietTo = 1; this.duck.gain.setTargetAtTime(1, now, 0.35); }
    if (v && ctx.state === 'running') this.listen(dt, v); else if (!v) { this.heard.clear(); this.planeT = 0; if (this.ambient && ctx.state === 'running') this.hum('pagina', this.ambient, 0.55); }
    for (const [k, l] of [...this.loops]) if (this.stamp - l.seen > 1) this.hush(k, l, k.startsWith('fondo') ? 0.5 : 0.07);
  }
  private listen(dt: number, v: BattleView): void {
    const { b } = v, cam = v.stage.camera, m = cam.matrixWorld.elements; this.ears.x = m[12]!; this.ears.y = m[13]!; this.ears.z = m[14]!; const l = Math.hypot(m[0]!, m[2]!) || 1; this.ears.rx = m[0]! / l; this.ears.rz = m[2]! / l;
    const { biome, sky, waterKind } = b.map, w = b.weather, night = sky === 'noche'; this.crowd -= dt; this.flameT -= dt; this.planeT -= dt;
    // Fondo: tiempo, agua y bichos.
    const wind = Math.hypot(b.wind.x, b.wind.z), gale = w === 'ventisca' ? 0.75 : w === 'arena' ? 0.65 : w === 'nieve' ? 0.2 : 0.07;
    this.hum('fondo_viento', 'b_viento', gale + wind * 0.045, { rate: w === 'ventisca' ? 1.25 : 0.9 + wind * 0.03 });
    if (w === 'lluvia') this.hum('fondo_lluvia', 'b_lluvia', 0.5);
    if (waterKind === 'lava') this.hum('fondo_lava', 'b_lava', 0.42); else if (waterKind === 'mar' && b.terrain.edge === 'mar') this.hum('fondo_olas', 'b_olas', 0.26);
    if ((biome === 'pantano' || (night && biome !== 'nieve' && biome !== 'volcan') || biome === 'desierto') && w !== 'lluvia' && w !== 'arena') this.hum('fondo_insectos', 'b_insectos', 0.22);
    if ((this.fauna -= dt) < 0) { this.fauna = this.rng.range(3.5, 11); const l2 = (FAUNA[biome] ?? FAUNA.dehesa!)[night ? 1 : 0]; if (l2.length && w !== 'ventisca' && w !== 'arena') { const a = this.rng.range(0, 6.283), d = this.rng.range(18, 45); this.play(this.rng.pick(l2), { v: 0.8, at: { x: this.ears.x + Math.cos(a) * d, y: this.ears.y + 3, z: this.ears.z + Math.sin(a) * d }, reach: 16, rate: this.rng.range(0.92, 1.1) }); } }
    // Lo que vuela.
    for (const p of b.projectiles) {
      if (p.dead || p.delay > 0) continue; const k = p.def.model, sp = Math.hypot(p.vel.x, p.vel.y, p.vel.z);
      if (HISS.has(k)) this.hum(`p${p.id}`, 'b_cohete', 0.8, { at: p.pos, rate: 0.75 + sp / 60, reach: 16 }); else if (WHINE.has(k)) { if (p.age > 0.25 && !p.rest) this.hum(`p${p.id}`, 'b_silba', 0.42, { at: p.pos, rate: clamp(1.15 + p.vel.y / 75, 0.55, 1.5), reach: 20 }); } else if (FUSE.has(k) || (p.def.fuse && p.rest)) this.hum(`p${p.id}`, 'b_mecha', 0.7, { at: p.pos, rate: 1 + Math.max(0, 1.4 - p.fuse) * 0.4, reach: 12 });
    }
    for (const c of b.vehicles) if (!c.dead && c.driver >= 0 && c.kind !== 'nido' && c.kind !== 'artilleria') { const s = Math.abs(c.vel); this.hum(`v${c.id}`, 'b_motor', 0.3 + Math.min(0.4, s * 0.07), { at: c.pos, rate: 0.8 + Math.min(0.9, s * 0.13), reach: 14 }); }
    const a = b.activePig;
    if (a) {
      const p = v.posOf(a.id);
      if (this.flameT > 0) this.hum('lanzallamas', 'b_llama', 0.95, { at: p, reach: 20 });
      if (b.jetting) this.hum('mochila', 'b_cohete', 0.55, { at: p, rate: 1.25, reach: 16 });
      if (b.charging) this.hum('carga', 'b_cuerda', 0.32 + b.charge * 0.5, { rate: 0.7 + b.charge * 0.95 });
    }
    for (const q of b.pigs) if (!q.dead && q.burn > 0) { this.hum(`f${q.id}`, 'b_llama', 0.4, { at: q.pos, rate: 1.3, reach: 9 }); break; }
    if (this.planeT > 0) this.hum('avion', 'b_avion', Math.sin(clamp01((5 - this.planeT) / 5) * Math.PI) * 0.75, { rate: 1.16 - clamp01((5 - this.planeT) / 5) * 0.32 });
    // El reloj aprieta en los últimos diez segundos.
    if (b.clockOn && b.clock <= 10.05 && b.clock > 0 && b.phase === 'control') { const half = b.clock <= 4 ? 2 : 1, n = Math.ceil(b.clock * half); if (n !== this.beat) { this.beat = n; const mine = b.activeTeam?.control === 'humano'; this.play(n % 2 ? 'tic' : 'tac', { v: (mine ? 0.75 : 0.3) * (b.clock <= 4 ? 1.25 : 1), bus: 'ui', gap: 0.05 }); } }
  }
}
