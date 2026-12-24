/** Mueve el foco al control más cercano en una dirección: menús manejables con flechas o mando. */
const SEL = 'button:not([disabled]), input:not([disabled]), select, textarea, [tabindex="0"]';

export function moveFocus(root: ParentNode, dx: number, dy: number): boolean {
  const all = [...root.querySelectorAll<HTMLElement>(SEL)].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed');
  if (!all.length) return false;
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || !all.includes(cur)) { all[0]!.focus(); return true; }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best: HTMLElement | null = null, bs = Infinity;
  for (const e of all) {
    if (e === cur) continue;
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2 - ax, y = r.top + r.height / 2 - ay;
    // Distancia medida desde los bordes, para que las filas largas no se salten.
    const gx = Math.max(0, Math.max(r.left - a.right, a.left - r.right)), gy = Math.max(0, Math.max(r.top - a.bottom, a.top - r.bottom));
    const along = dx ? x * dx : y * dy;
    if (along < 4) continue;
    const s = dx ? gx + gy * 4 + Math.abs(y) * 0.35 : gy + gx * 2.2 + Math.abs(x) * 0.35;
    if (s < bs) { bs = s; best = e; }
  }
  if (!best) return false;
  best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return true;
}
