import { Rng } from './rng';

/** Ruido de gradiente 2D con semilla y sus combinaciones habituales. */
export class Noise2 {
  private readonly perm = new Uint8Array(512);
  private readonly gx = new Float32Array(256);
  private readonly gy = new Float32Array(256);

  constructor(seed: number | string) {
    const rng = new Rng(seed);
    const p = Array.from({ length: 256 }, (_, i) => i);
    rng.shuffle(p);
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255]!;
    for (let i = 0; i < 256; i++) {
      const a = (i / 256) * Math.PI * 2;
      this.gx[i] = Math.cos(a); this.gy[i] = Math.sin(a);
    }
  }

  /** Aproximadamente en [-1, 1]. */
  at(x: number, y: number): number {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const X = xi & 255, Y = yi & 255;
    const p = this.perm;
    const aa = p[p[X]! + Y]!, ba = p[p[X + 1]! + Y]!;
    const ab = p[p[X]! + Y + 1]!, bb = p[p[X + 1]! + Y + 1]!;
    const n00 = this.gx[aa]! * xf + this.gy[aa]! * yf;
    const n10 = this.gx[ba]! * (xf - 1) + this.gy[ba]! * yf;
    const n01 = this.gx[ab]! * xf + this.gy[ab]! * (yf - 1);
    const n11 = this.gx[bb]! * (xf - 1) + this.gy[bb]! * (yf - 1);
    const a = n00 + (n10 - n00) * u, b = n01 + (n11 - n01) * u;
    return (a + (b - a) * v) * 1.5;
  }

  fbm(x: number, y: number, oct = 4, lac = 2.03, gain = 0.5): number {
    let a = 1, f = 1, s = 0, n = 0;
    for (let i = 0; i < oct; i++) {
      s += this.at(x * f + i * 17.3, y * f - i * 9.1) * a;
      n += a; a *= gain; f *= lac;
    }
    return s / n;
  }

  /** Crestas afiladas en [0, 1]: montañas. */
  ridged(x: number, y: number, oct = 4): number {
    let a = 0.5, f = 1, s = 0, n = 0, prev = 1;
    for (let i = 0; i < oct; i++) {
      let v = 1 - Math.abs(this.at(x * f + i * 31.7, y * f + i * 11.9));
      v *= v;
      s += v * a * prev; n += a; prev = v;
      a *= 0.5; f *= 2.1;
    }
    return s / n;
  }
}
