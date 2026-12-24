/** Guardado local que nunca falla: si el navegador no deja, se queda en memoria. */
const PRE = 'marranos:';
const mem = new Map<string, string>();
let ok: boolean | null = null;

function works(): boolean {
  if (ok !== null) return ok;
  try { const k = `${PRE}prueba`; localStorage.setItem(k, '1'); localStorage.removeItem(k); ok = true; } catch { ok = false; }
  return ok;
}

/** Aviso de cada cambio, para llevarlo a la nube si la hay. */
export let onSave: ((key: string, text: string) => void) | null = null;
export const setOnSave = (f: typeof onSave): void => { onSave = f; };

export function read(key: string): string | null {
  if (works()) { try { return localStorage.getItem(PRE + key); } catch { /* sigue en memoria */ } }
  return mem.get(key) ?? null;
}

export function write(key: string, text: string, quiet = false): void {
  mem.set(key, text);
  if (works()) { try { localStorage.setItem(PRE + key, text); } catch { /* sin sitio: queda en memoria */ } }
  if (!quiet) onSave?.(key, text);
}

export function load<T>(key: string, make: () => T): T {
  const t = read(key);
  if (t) { try { return JSON.parse(t) as T; } catch { /* dañado: se empieza de nuevo */ } }
  return make();
}

export const save = (key: string, v: unknown): void => write(key, JSON.stringify(v));
export const persistent = (): boolean => works();

// ── Códigos para llevarse la partida ─────────────────────────────────────────

const sum = (s: string): string => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };

/** Empaqueta un objeto en un texto que se puede copiar y pegar. */
export function pack(v: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(v));
  let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
  const body = btoa(bin).replace(/=+$/, '');
  return `OINK1.${sum(body)}.${body}`;
}

export function unpack<T>(code: string): T | null {
  const m = /^OINK1\.([a-z0-9]+)\.([A-Za-z0-9+/]+)$/.exec(code.replace(/\s+/g, ''));
  if (!m || sum(m[2]!) !== m[1]) return null;
  try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[2]!), (c) => c.charCodeAt(0)))) as T; } catch { return null; }
}
