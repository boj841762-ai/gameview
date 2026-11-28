// Small helpers shared by the whole painter: seeded random, noise on the CPU, vectors and paint colours.
export type V3 = [number, number, number];

export function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Rng {
  private s: () => number;
  constructor(seed: number) {
    this.s = mulberry32(seed);
  }
  f() {
    return this.s();
  }
  r(a: number, b: number) {
    return a + (b - a) * this.s();
  }
  /** normal distribution (Box-Muller): most values are middling, rare ones are outliers */
  g() {
    let u = 0;
    while (u === 0) u = this.s();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(Math.PI * 2 * this.s());
  }
  gr(mean: number, sd: number, lo = -Infinity, hi = Infinity) {
    return Math.min(hi, Math.max(lo, mean + sd * this.g()));
  }
  i(n: number) {
    return Math.floor(this.s() * n);
  }
  chance(p: number) {
    return this.s() < p;
  }
  pick<T>(a: T[]): T {
    return a[Math.floor(this.s() * a.length)];
  }
  /** weighted pick: items are [weight, value] */
  wpick<T>(a: [number, T][]): T {
    let t = 0;
    for (const x of a) t += x[0];
    let r = this.s() * t;
    for (const x of a) {
      r -= x[0];
      if (r <= 0) return x[1];
    }
    return a[a.length - 1][1];
  }
}

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const sstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function ihash(x: number, y: number, s: number) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function vnoise(x: number, y: number, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = ihash(xi, yi, s), b = ihash(xi + 1, yi, s), c = ihash(xi, yi + 1, s), d = ihash(xi + 1, yi + 1, s);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}
export function fbm(x: number, y: number, s = 0, oct = 4) {
  let a = 0.5, f = 1, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += a * vnoise(x * f, y * f, s + i * 17);
    norm += a;
    f *= 2;
    a *= 0.5;
  }
  return sum / norm;
}

// vectors
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** a colour as it should look on the canvas: sRGB numbers, never colour-managed */
export const hex = (n: number): V3 => [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];

export function tint(c: V3, r: number, g: number, b: number): V3 {
  return [clamp(c[0] * r, 0, 1.4), clamp(c[1] * g, 0, 1.4), clamp(c[2] * b, 0, 1.4)];
}
/** random broken colour: value, hue-ish and saturation wander */
export function jitterColour(c: V3, rng: Rng, amt = 0.1): V3 {
  const v = 1 + rng.g() * amt;
  const h = rng.g() * amt * 0.6;
  const l = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11);
  const s = 1 + rng.g() * amt * 0.7;
  return [
    clamp((l + (c[0] - l) * s) * v * (1 + h), 0, 1.3),
    clamp((l + (c[1] - l) * s) * v, 0, 1.3),
    clamp((l + (c[2] - l) * s) * v * (1 - h), 0, 1.3),
  ];
}
