// The land: a height field with a valley, a pond, hills and terraced rock walls around, a worn way through the wood
// to the cottage's clearing. Sampled from a grid so dabs can lie on it and the underpainting mesh is the same land.
import * as THREE from 'three';
import { clamp, fbm, hex, lerp, sstep, vnoise, V3 } from './util';

export const EXTENT = 150; // land covers -EXTENT..EXTENT both ways
export const GRID = 301; // vertices per side: one metre apart

export const PATH: [number, number][] = [
  [2, 62], [1, 50], [-3, 41], [-8, 31], [-6, 20], [1, 10], [8, 1], [9, -9], [4, -19], [6, -26], [11, -31],
];
export const COTTAGE = { x: 15, z: -33, yaw: 0.55 };
export const POND = { x: -27, z: -2, r: 12.5 };
export const SPAWN = { x: 2.5, z: 63 };

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return { d: Math.hypot(px - (ax + dx * t), pz - (az + dz * t)), t, dx, dz };
}

/** distance to the way, its parameter, and its direction there */
export function pathInfo(x: number, z: number) {
  let best = 1e9, bi = 0, bt = 0, bdx = 0, bdz = 1;
  for (let i = 0; i < PATH.length - 1; i++) {
    const s = segDist(x, z, PATH[i][0], PATH[i][1], PATH[i + 1][0], PATH[i + 1][1]);
    if (s.d < best) {
      best = s.d; bi = i; bt = s.t; bdx = s.dx; bdz = s.dz;
    }
  }
  const l = Math.hypot(bdx, bdz) || 1;
  return { d: best, s: bi + bt, dx: bdx / l, dz: bdz / l };
}

export class Terrain {
  h = new Float32Array(GRID * GRID);
  seed: number;
  cottageY = 0;
  waterY = -3.1;
  col = new Float32Array(GRID * GRID * 3);
  openA = new Float32Array(GRID * GRID);
  pathA = new Float32Array(GRID * GRID);
  wetA = new Float32Array(GRID * GRID);
  constructor(seed: number) {
    this.seed = seed;
    // the clearing's level is the land's own, so find it first
    this.cottageY = this.raw(COTTAGE.x, COTTAGE.z, false) + 0.1;
    const step = (2 * EXTENT) / (GRID - 1);
    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) this.h[j * GRID + i] = this.raw(-EXTENT + i * step, -EXTENT + j * step, true);
    }
    // what lies where: ground colour, open sky, the worn way, wet ground
    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) {
        const k = j * GRID + i, x = -EXTENT + i * step, z = -EXTENT + j * step;
        const n = this.normal(x, z);
        this.openA[k] = this.open(x, z);
        this.pathA[k] = this.pathW(x, z);
        this.wetA[k] = clamp(this.depth(x, z) * 1.5 + (1 - sstep(0.0, 1.1, this.h[k] - this.waterY)) * 0.9, 0, 1);
        const c = groundBase(this, x, z, n, this.openA[k], this.pathA[k], this.wetA[k]);
        this.col[k * 3] = c[0]; this.col[k * 3 + 1] = c[1]; this.col[k * 3 + 2] = c[2];
      }
    }
  }

  private grid(a: Float32Array, x: number, z: number, ch = 1, c = 0) {
    const step = (2 * EXTENT) / (GRID - 1);
    const fx = clamp((x + EXTENT) / step, 0, GRID - 1.001), fz = clamp((z + EXTENT) / step, 0, GRID - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    const g = (ii: number, jj: number) => a[(jj * GRID + ii) * ch + c];
    return (g(i, j) * (1 - tx) + g(i + 1, j) * tx) * (1 - tz) + (g(i, j + 1) * (1 - tx) + g(i + 1, j + 1) * tx) * tz;
  }
  openAt(x: number, z: number) { return this.grid(this.openA, x, z); }
  pathAt(x: number, z: number) { return this.grid(this.pathA, x, z); }
  wetAt(x: number, z: number) { return this.grid(this.wetA, x, z); }
  colorAt(x: number, z: number): V3 {
    return [this.grid(this.col, x, z, 3, 0), this.grid(this.col, x, z, 3, 1), this.grid(this.col, x, z, 3, 2)];
  }

  private lowH(x: number, z: number) {
    const s = this.seed;
    const r = Math.hypot(x, z);
    let h = (fbm(x * 0.011 + 10, z * 0.011, s, 4) - 0.5) * 15;
    h += (fbm(x * 0.034, z * 0.034, s + 1, 3) - 0.5) * 3.4;
    // the wood sits in a bowl; hills and ridges rise round it
    const wall = sstep(66, 150, r);
    h += wall * (22 + 40 * fbm(x * 0.02, z * 0.02, s + 5, 3));
    // a terraced rock wall running down the north-west: cliffs in steps, with soft lips
    const u = (-x - z) * 0.7071;
    const band = sstep(34, 125, u + (fbm(x * 0.03, z * 0.03, s + 9, 3) - 0.5) * 40);
    const tq = band * 7.0 + fbm(x * 0.05, z * 0.05, s + 11, 2) * 0.8;
    h += (Math.floor(tq) + sstep(0.55, 0.95, tq - Math.floor(tq))) * 2.6;
    return h;
  }

  raw(x: number, z: number, withClearing: boolean) {
    const s = this.seed;
    let h = this.lowH(x, z);
    h += (fbm(x * 0.11, z * 0.11, s + 2, 3) - 0.5) * 1.1;
    h += (fbm(x * 0.4, z * 0.4, s + 3, 2) - 0.5) * 0.25;
    // pond basin
    const dp = Math.hypot(x - POND.x, z - POND.z) / POND.r;
    if (dp < 1.6) {
      const t = 1 - sstep(0.55, 1.6, dp);
      const target = this.waterY - 1.6 * (1 - sstep(0, 0.9, dp));
      h = lerp(h, Math.min(h, target + 2.8 * (1 - t * t)), t);
    }
    // the way is worn flat and a little low
    const pi = pathInfo(x, z);
    const pw = 1 - sstep(1.2, 4.2, pi.d);
    if (pw > 0) h = lerp(h, this.lowH(x, z) - 0.14, pw * 0.82);
    // a dry bed of a stream
    if (withClearing) {
      const dc = Math.hypot(x - COTTAGE.x, z - COTTAGE.z);
      const cw = 1 - sstep(10, 22, dc);
      h = lerp(h, this.cottageY - Math.max(0, (z - COTTAGE.z) * 0.02) + (fbm(x * 0.2, z * 0.2, s) - 0.5) * 0.3, cw);
    }
    return h;
  }

  height(x: number, z: number) {
    const step = (2 * EXTENT) / (GRID - 1);
    const fx = clamp((x + EXTENT) / step, 0, GRID - 1.001), fz = clamp((z + EXTENT) / step, 0, GRID - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    const a = this.h[j * GRID + i], b = this.h[j * GRID + i + 1], c = this.h[(j + 1) * GRID + i], d = this.h[(j + 1) * GRID + i + 1];
    return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
  }
  normal(x: number, z: number): V3 {
    const e = 0.8;
    const hx = this.height(x + e, z) - this.height(x - e, z);
    const hz = this.height(x, z + e) - this.height(x, z - e);
    const l = Math.hypot(hx, 2 * e, hz);
    return [-hx / l, (2 * e) / l, -hz / l];
  }
  slope(x: number, z: number) {
    return 1 - this.normal(x, z)[1];
  }
  /** how deep under the pond's surface the land is here (0: dry) */
  depth(x: number, z: number) {
    return Math.max(0, this.waterY - this.height(x, z));
  }
  /** 1 on the worn way, 0 off it */
  pathW(x: number, z: number) {
    return 1 - sstep(1.4, 3.4, pathInfo(x, z).d + (vnoise(x * 0.5, z * 0.5, 4) - 0.5) * 1.2);
  }
  /** 1 in the open (clearing, glades), 0 under the trees */
  open(x: number, z: number) {
    const dc = Math.hypot(x - COTTAGE.x, z - COTTAGE.z);
    const clear = 1 - sstep(13, 24, dc);
    const glades = sstep(0.6, 0.72, fbm(x * 0.045 + 3, z * 0.045 + 8, this.seed + 21, 3));
    return Math.max(clear, glades * 0.9);
  }

  /** the underpainting mesh and the colour laid first */
  mesh() {
    const pos = new Float32Array(GRID * GRID * 3), col = new Float32Array(GRID * GRID * 3), nor = new Float32Array(GRID * GRID * 3), uv = new Float32Array(GRID * GRID * 2);
    const step = (2 * EXTENT) / (GRID - 1);
    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) {
        const k = j * GRID + i, x = -EXTENT + i * step, z = -EXTENT + j * step;
        pos[k * 3] = x; pos[k * 3 + 1] = this.h[k]; pos[k * 3 + 2] = z;
        const n = this.normal(x, z);
        nor[k * 3] = n[0]; nor[k * 3 + 1] = n[1]; nor[k * 3 + 2] = n[2];
        col[k * 3] = this.col[k * 3]; col[k * 3 + 1] = this.col[k * 3 + 1]; col[k * 3 + 2] = this.col[k * 3 + 2];
        uv[k * 2] = x; uv[k * 2 + 1] = z;
      }
    }
    const idx = new Uint32Array((GRID - 1) * (GRID - 1) * 6);
    let q = 0;
    for (let j = 0; j < GRID - 1; j++) {
      for (let i = 0; i < GRID - 1; i++) {
        const a = j * GRID + i, b = a + 1, c = a + GRID, d = c + 1;
        idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    return g;
  }
}

export const PAL = {
  litter: [hex(0xe58a2d), hex(0xd2691f), hex(0xf0b13e), hex(0xc4501f), hex(0xe9a03a)],
  litterRed: [hex(0xc23a1a), hex(0xd8501e), hex(0xa8321c)],
  grass: [hex(0xd8c648), hex(0xb9b83c), hex(0xe8d85a), hex(0xa8b43a)],
  moss: [hex(0x8c9a3a), hex(0x6f8a35), hex(0x9aa648)],
  path: [hex(0xcaa468), hex(0xb78c55), hex(0xd8b878)],
  mud: [hex(0x7a4a2a), hex(0x6a4a30), hex(0x8a5a35)],
  rock: [hex(0xa6a9b8), hex(0x8c90a4), hex(0xb6b4bc)],
  dirt: [hex(0x9a5a2a), hex(0x8a4f26)],
};

/** the mean ground colour of a spot (light mix; the palette ramp makes the half-tone and the shade) */
export function groundBase(t: Terrain, x: number, z: number, n: V3, open: number, pw: number, wet: number): V3 {
  const slope = clamp((1 - n[1]) * 3.2, 0, 1);
  const patch = fbm(x * 0.12, z * 0.12, t.seed + 4, 3);
  const base = PAL.litter[0];
  const lit2 = PAL.litter[3];
  let c: V3 = [lerp(base[0], lit2[0], patch), lerp(base[1], lit2[1], patch), lerp(base[2], lit2[2], patch)];
  const gr = PAL.grass[0], mo = PAL.moss[0];
  const grassW = open * 0.9;
  c = [lerp(c[0], gr[0], grassW), lerp(c[1], gr[1], grassW), lerp(c[2], gr[2], grassW)];
  const mossW = sstep(0.55, 0.8, fbm(x * 0.07 + 40, z * 0.07, t.seed + 30, 3)) * 0.55 * (1 - open);
  c = [lerp(c[0], mo[0], mossW), lerp(c[1], mo[1], mossW), lerp(c[2], mo[2], mossW)];
  const p = PAL.path[0];
  c = [lerp(c[0], p[0], pw * 0.9), lerp(c[1], p[1], pw * 0.9), lerp(c[2], p[2], pw * 0.9)];
  const ro = PAL.rock[0];
  const rw = sstep(0.25, 0.7, slope);
  c = [lerp(c[0], ro[0], rw), lerp(c[1], ro[1], rw), lerp(c[2], ro[2], rw)];
  const mu = PAL.mud[0];
  c = [lerp(c[0], mu[0], wet * 0.85), lerp(c[1], mu[1], wet * 0.85), lerp(c[2], mu[2], wet * 0.85)];
  return c;
}
