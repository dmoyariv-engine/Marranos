import { read, setOnSave, write } from './storage';

/** Lo que usamos de la página de claude.ai cuando el juego se abre desde allí. En cualquier otro sitio no existe. */
interface Snap { data(): { k?: unknown; v?: unknown; t?: unknown } | undefined }
interface Doc { set(v: object): Promise<unknown> }
interface Db { collection(p: string): { get(): Promise<{ docs: Snap[]; metadata?: { fromCache?: boolean } }> }; doc(p: string): Doc }
interface User { id(): Promise<string | null> }
interface Claude { use(n: string): Promise<unknown> }

const TIMES = 'nube:fechas', KEY = /^(opciones|escaramuza|diaria|logros|campana:[a-z]+)$/;
const times = (): Record<string, number> => { try { return (JSON.parse(read(TIMES) ?? '{}') as Record<string, number> | null) ?? {}; } catch { return {}; } };
const stamp = (k: string, t: number): void => write(TIMES, JSON.stringify({ ...times(), [k]: t }), true);

/** Guarda una copia de la partida en la cuenta de quien juega. En cada dato manda lo último que se guardó. `idle` dice si se puede cambiar lo que hay en pantalla. */
export async function cloud(idle: () => boolean, changed: () => void): Promise<void> {
  const dirty = new Set<string>();
  let base = '', db: Db | null = null, busy = false, late = 0;
  const flush = async (): Promise<void> => {
    if (!db || busy) return;
    busy = true;
    while (dirty.size) {
      const k = [...dirty][0]!; dirty.delete(k);
      try { await db.doc(`${base}/${k.replace(':', '-')}`).set({ k, v: read(k) ?? '', t: times()[k] ?? 0 }); } catch (e) { console.warn('nube', e); dirty.add(k); if (late++ < 5) setTimeout(() => void flush(), 20000); break; }
    }
    busy = false;
  };
  // Desde el principio se apunta cuándo cambia cada cosa, haya nube o no.
  setOnSave((k) => { if (!KEY.test(k)) return; stamp(k, Date.now()); dirty.add(k); setTimeout(() => void flush(), 1500); });

  const c = (window as unknown as { claude?: Claude }).claude;
  if (!c?.use) return;
  try {
    const [d, u] = await Promise.all([c.use('db') as Promise<Db | null>, c.use('user') as Promise<User | null>]);
    const id = d && u ? await u.id() : null;
    if (!d || !id) return;
    const at = `data/users/${id}`, got = await d.collection(at).get();
    // Una copia vieja no sirve para decidir quién manda.
    if (got.metadata?.fromCache) return;
    // Nada se cambia a mitad de una batalla.
    while (!idle()) await new Promise((r) => setTimeout(r, 1000));
    const mine = times(), seen = new Set<string>(); let news = false;
    for (const s of got.docs) {
      const { k, v, t } = s.data() ?? {};
      if (typeof k !== 'string' || !KEY.test(k) || typeof v !== 'string' || typeof t !== 'number') continue;
      seen.add(k);
      if (t > (mine[k] ?? 0)) { write(k, v, true); stamp(k, t); dirty.delete(k); news = true; } else if (t < (mine[k] ?? 0)) dirty.add(k);
    }
    for (const k of Object.keys(mine)) if (!seen.has(k) && KEY.test(k)) dirty.add(k);
    base = at; db = d;
    if (news) changed();
    await flush();
  } catch (e) { console.warn('nube', e); }
}
