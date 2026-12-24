import { clamp } from '../core/math';
import { settings } from './settings';

export type Action =
  | 'arma+' | 'arma-' | 'menu' | 'mapa' | 'vehiculo' | 'cambia' | 'cambia-' | 'fin' | 'rapido' | 'pausa' | 'centrar' | 'aceptar' | 'cancelar' | 'ayuda'
  | 'ranura1' | 'ranura2' | 'ranura3' | 'ranura4' | 'ranura5' | 'ranura6' | 'ranura7' | 'gira+' | 'gira-';
export type Device = 'raton' | 'mando' | 'tactil';

const KEYS: Record<string, Action> = {
  KeyQ: 'menu', Tab: 'menu', KeyM: 'mapa', KeyV: 'mapa', KeyE: 'vehiculo', KeyC: 'cambia', KeyX: 'cambia-', KeyF: 'rapido', KeyR: 'centrar', KeyP: 'pausa', Escape: 'pausa',
  Enter: 'fin', NumpadEnter: 'fin', KeyH: 'ayuda', Comma: 'gira-', Period: 'gira+',
  Digit1: 'ranura1', Digit2: 'ranura2', Digit3: 'ranura3', Digit4: 'ranura4', Digit5: 'ranura5', Digit6: 'ranura6', Digit7: 'ranura7',
};
/** Botones del mando estándar. */
const PAD: Record<number, Action> = { 1: 'cancelar', 2: 'vehiculo', 3: 'menu', 4: 'arma-', 5: 'arma+', 8: 'fin', 9: 'pausa', 11: 'centrar', 12: 'mapa', 13: 'cambia', 14: 'gira-', 15: 'gira+' };

/** Teclado, ratón, mando y pantalla táctil reducidos a lo mismo: mover, mirar, disparar y acciones. */
export class Input {
  /** Movimiento respecto a la cámara: x a la derecha, y adelante. */
  readonly move = { x: 0, y: 0 };
  fire = false; jump = false; aim = false; slow = false;
  device: Device = 'raton';
  /** Solo en batalla y con el turno del jugador se captura el ratón. */
  capture = false;
  /** El juego atiende a los controles de acción. */
  active = false;
  onAction: (a: Action) => void = () => undefined;
  onDevice: (d: Device) => void = () => undefined;
  /** Posición del cursor en la pantalla, de −1 a 1. */
  readonly cursor = { x: 0, y: 0 };
  /** Botón izquierdo pulsado en el mapa. */
  onPoint: (kind: 'baja' | 'mueve' | 'sube', x: number, y: number, button: number) => void = () => undefined;
  /** Rueda en crudo, para el mapa. */
  onWheel: ((d: number) => boolean) | null = null;

  private readonly keys = new Set<string>();
  private lx = 0; private ly = 0;
  private lockRefused = false; private wantUnlock = false;
  private mouseFire = false; private padFire = false; private padAim = false; private mouseAim = false; private readonly pad = { x: 0, y: 0, lx: 0, ly: 0, jump: false };
  private readonly was = new Map<number, boolean>();
  private readonly touch = { x: 0, y: 0, fire: false, jump: false, aim: false };
  private stick: { id: number; x: number; y: number } | null = null; private drag: { id: number; x: number; y: number } | null = null;
  private inside = false; private wheelAcc = 0;
  onStick: (on: boolean, x: number, y: number, dx: number, dy: number) => void = () => undefined;

  constructor(private readonly canvas: HTMLElement) {
    addEventListener('keydown', (e) => this.key(e, true));
    addEventListener('keyup', (e) => this.key(e, false));
    addEventListener('blur', () => this.reset());
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.reset(); if (this.active) this.onAction('pausa'); } });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    addEventListener('pointermove', (e) => this.moved(e));
    addEventListener('pointerup', (e) => this.up(e));
    addEventListener('pointercancel', (e) => this.up(e));
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); const d = Math.sign(e.deltaY); if (this.onWheel?.(e.deltaY)) return; if (!this.active) return; this.wheelAcc += Math.abs(e.deltaY); if (this.wheelAcc > 36) { this.wheelAcc = 0; this.onAction(d > 0 ? 'arma+' : 'arma-'); } }, { passive: false });
    document.addEventListener('mouseleave', () => { this.inside = false; });
    document.addEventListener('pointerlockchange', () => { if (!this.locked && !this.wantUnlock && this.active) this.onAction('pausa'); this.wantUnlock = false; });
    document.addEventListener('pointerlockerror', () => { this.lockRefused = true; });
  }

  get locked(): boolean { return document.pointerLockElement === this.canvas; }
  private use(d: Device): void { if (d !== this.device) { this.device = d; this.onDevice(d); } }

  reset(): void {
    this.keys.clear(); this.mouseFire = this.mouseAim = false; this.lx = this.ly = 0;
    Object.assign(this.touch, { x: 0, y: 0, fire: false, jump: false, aim: false }); this.stick = this.drag = null; this.onStick(false, 0, 0, 0, 0);
  }

  /** Pide el ratón; si el navegador no deja, se sigue jugando con el cursor a la vista. */
  lock(): void {
    if (this.locked || this.lockRefused || this.device === 'tactil') return;
    try {
      const r = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      r?.catch?.(() => { this.lockRefused = true; });
    } catch { this.lockRefused = true; }
  }
  unlock(): void { if (this.locked) { this.wantUnlock = true; document.exitPointerLock(); } }

  private key(e: KeyboardEvent, on: boolean): void {
    const el = e.target as HTMLElement | null;
    if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (this.active && (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Enter')) e.preventDefault();
    if (on) {
      if (e.repeat) return;
      this.use('raton');
      this.keys.add(e.code);
      const a = KEYS[e.code];
      if (a && (this.active || a === 'pausa')) this.onAction(a);
    } else this.keys.delete(e.code);
  }

  private down(e: PointerEvent): void {
    if (e.pointerType === 'touch') { this.use('tactil'); this.touchDown(e); return; }
    this.use('raton');
    this.place(e);
    this.onPoint('baja', this.cursor.x, this.cursor.y, e.button);
    if (!this.active) return;
    if (this.capture && !this.locked && !this.lockRefused) { this.lock(); return; }
    if (e.button === 0) this.mouseFire = true;
    if (e.button === 2) this.mouseAim = true;
  }
  private place(e: PointerEvent): void { const r = this.canvas.getBoundingClientRect(); this.cursor.x = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); this.cursor.y = clamp(1 - ((e.clientY - r.top) / r.height) * 2, -1, 1); this.inside = true; }

  private moved(e: PointerEvent): void {
    if (e.pointerType === 'touch') { this.touchMove(e); return; }
    if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) this.use('raton');
    if (this.locked) { this.lx += e.movementX; this.ly += e.movementY; return; }
    this.place(e);
    this.onPoint('mueve', this.cursor.x, this.cursor.y, -1);
    if (this.active && this.capture && this.lockRefused) { this.lx += e.movementX; this.ly += e.movementY; }
  }
  private up(e: PointerEvent): void {
    if (e.pointerType === 'touch') { this.touchUp(e); return; }
    if (e.button === 0) this.mouseFire = false;
    if (e.button === 2) this.mouseAim = false;
    this.onPoint('sube', this.cursor.x, this.cursor.y, e.button);
  }

  // ── Pantalla táctil ────────────────────────────────────────────────────────

  private touchDown(e: PointerEvent): void {
    this.place(e);
    this.onPoint('baja', this.cursor.x, this.cursor.y, 0);
    if (e.clientX < innerWidth * 0.42 && !this.stick && this.capture) { this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; this.onStick(true, e.clientX, e.clientY, 0, 0); } else if (!this.drag) this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }
  private touchMove(e: PointerEvent): void {
    if (this.stick?.id === e.pointerId) {
      let dx = (e.clientX - this.stick.x) / 52, dy = (e.clientY - this.stick.y) / 52; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      this.touch.x = dx; this.touch.y = -dy; this.onStick(true, this.stick.x, this.stick.y, dx, dy);
    } else if (this.drag?.id === e.pointerId) {
      const k = 1.9; this.lx += (e.clientX - this.drag.x) * k; this.ly += (e.clientY - this.drag.y) * k; this.drag.x = e.clientX; this.drag.y = e.clientY;
      this.place(e); this.onPoint('mueve', this.cursor.x, this.cursor.y, 0);
    }
  }
  private touchUp(e: PointerEvent): void {
    if (this.stick?.id === e.pointerId) { this.stick = null; this.touch.x = this.touch.y = 0; this.onStick(false, 0, 0, 0, 0); }
    if (this.drag?.id === e.pointerId) { this.drag = null; this.place(e); this.onPoint('sube', this.cursor.x, this.cursor.y, 0); }
  }
  /** Botones dibujados en la pantalla. */
  hold(b: 'fire' | 'jump' | 'aim', on: boolean): void { this.touch[b] = on; }

  // ── Cada fotograma ─────────────────────────────────────────────────────────

  update(dt: number): void {
    const k = this.keys, on = (...c: string[]): boolean => c.some((q) => k.has(q));
    this.gamepad(dt);
    let x = (on('KeyD', 'ArrowRight') ? 1 : 0) - (on('KeyA', 'ArrowLeft') ? 1 : 0) + this.touch.x + this.pad.x;
    let y = (on('KeyW', 'ArrowUp') ? 1 : 0) - (on('KeyS', 'ArrowDown') ? 1 : 0) + this.touch.y + this.pad.y;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    this.slow = on('ShiftLeft', 'ShiftRight');
    const s = this.slow ? 0.42 : 1;
    this.move.x = x * s; this.move.y = y * s;
    this.jump = on('Space') || this.touch.jump || this.pad.jump;
    this.fire = this.mouseFire || this.padFire || this.touch.fire || on('KeyJ');
    this.aim = this.mouseAim || this.padAim || this.touch.aim || on('KeyK');
    // Sin captura del ratón, los bordes de la pantalla siguen girando la vista.
    if (this.active && this.capture && this.lockRefused && this.inside && this.device === 'raton' && !this.locked) {
      const e = (v: number): number => (Math.abs(v) > 0.9 ? Math.sign(v) * (Math.abs(v) - 0.9) * 10 : 0);
      this.lx += e(this.cursor.x) * 780 * dt; this.ly -= e(this.cursor.y) * 420 * dt;
    }
  }

  /** Giro acumulado desde la última consulta, en radianes. */
  look(gain = 1): { yaw: number; pitch: number } {
    const s = 0.0022 * settings.sens * gain * (this.slow ? 0.4 : 1), r = { yaw: -this.lx * s, pitch: -this.ly * s * (settings.invertY ? -1 : 1) };
    this.lx = this.ly = 0;
    return r;
  }

  private gamepad(dt: number): void {
    const g = typeof navigator.getGamepads === 'function' ? [...navigator.getGamepads()].find((p) => p?.connected) : null, P = this.pad;
    if (!g) { P.x = P.y = 0; P.jump = this.padFire = this.padAim = false; return; }
    const dead = (v: number): number => (Math.abs(v) < 0.16 ? 0 : Math.sign(v) * (Math.abs(v) - 0.16) / 0.84);
    P.x = dead(g.axes[0] ?? 0); P.y = -dead(g.axes[1] ?? 0);
    const cx = dead(g.axes[2] ?? 0), cy = dead(g.axes[3] ?? 0);
    if (P.x || P.y || cx || cy || g.buttons.some((b) => b.pressed)) this.use('mando');
    // Curva suave: fino cerca del centro.
    this.lx += cx * Math.abs(cx) * 1250 * dt; this.ly += cy * Math.abs(cy) * 760 * dt;
    P.jump = g.buttons[0]?.pressed ?? false; this.padFire = (g.buttons[7]?.value ?? 0) > 0.35; this.padAim = (g.buttons[6]?.value ?? 0) > 0.35;
    g.buttons.forEach((b, i) => { const w = this.was.get(i) ?? false; if (b.pressed && !w) { if (i === 0) this.onAction('aceptar'); const a = PAD[i]; if (a) this.onAction(a); } this.was.set(i, b.pressed); });
  }
}
