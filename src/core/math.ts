/** Utilidades matemáticas sin dependencias. La simulación solo usa estas. */

export interface Vec3 { x: number; y: number; z: number }
export interface Vec2 { x: number; z: number }

export const PI = Math.PI;
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const invLerp = (a: number, b: number, v: number): number => clamp01((v - a) / (b - a));
export const smoothstep = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const sign = (v: number): number => (v < 0 ? -1 : v > 0 ? 1 : 0);

/** Aproximación exponencial independiente del paso de tiempo. */
export const damp = (a: number, b: number, lambda: number, dt: number): number =>
  lerp(a, b, 1 - Math.exp(-lambda * dt));

export const v3 = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });
export const copy3 = (out: Vec3, a: Vec3): Vec3 => { out.x = a.x; out.y = a.y; out.z = a.z; return out; };
export const clone3 = (a: Vec3): Vec3 => ({ x: a.x, y: a.y, z: a.z });
export const len3 = (a: Vec3): number => Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
export const dist3 = (a: Vec3, b: Vec3): number =>
  Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
export const dist2 = (ax: number, az: number, bx: number, bz: number): number =>
  Math.sqrt((ax - bx) * (ax - bx) + (az - bz) * (az - bz));

/** Ángulo en (-PI, PI]. */
export const wrapAngle = (a: number): number => {
  a = a % TAU;
  if (a > PI) a -= TAU;
  else if (a <= -PI) a += TAU;
  return a;
};
export const angleDiff = (from: number, to: number): number => wrapAngle(to - from);
export const turnToward = (from: number, to: number, maxStep: number): number =>
  wrapAngle(from + clamp(angleDiff(from, to), -maxStep, maxStep));

/**
 * Convención de giro en todo el juego: yaw = 0 mira hacia -Z y crece en sentido antihorario visto desde arriba.
 * dirección = (-sin yaw, -cos yaw)
 */
export const yawToDir = (yaw: number): Vec2 => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
export const dirToYaw = (dx: number, dz: number): number => Math.atan2(-dx, -dz);

/** Dirección 3D a partir de giro y elevación. */
export const aimDir = (yaw: number, pitch: number, out: Vec3 = v3()): Vec3 => {
  const c = Math.cos(pitch);
  out.x = -Math.sin(yaw) * c;
  out.y = Math.sin(pitch);
  out.z = -Math.cos(yaw) * c;
  return out;
};

/** Distancia de un punto a un segmento en planta, y parámetro t del más cercano. */
export const segDist2 = (
  px: number, pz: number, ax: number, az: number, bx: number, bz: number,
): { d: number; t: number } => {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? clamp01(((px - ax) * dx + (pz - az) * dz) / l2) : 0;
  const qx = ax + dx * t, qz = az + dz * t;
  return { d: dist2(px, pz, qx, qz), t };
};
