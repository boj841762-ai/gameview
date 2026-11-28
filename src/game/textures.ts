// Noise sheet: four unrelated tiling Perlin fbm fields in R,G,B,A, rank-equalised so every channel is uniformly
// distributed (a threshold of 0.3 then means exactly 30% of the area). Brushes read it for edges, bristles, tooth.
import * as THREE from 'three';
import { mulberry32 } from './util';

function perlinChannel(size: number, octaves: [number, number][], seed: number) {
  const rnd = mulberry32(seed);
  const out = new Float32Array(size * size);
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  for (const [cells, amp] of octaves) {
    const gx = new Float32Array(cells * cells), gy = new Float32Array(cells * cells);
    for (let i = 0; i < cells * cells; i++) {
      const a = rnd() * Math.PI * 2;
      gx[i] = Math.cos(a);
      gy[i] = Math.sin(a);
    }
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * cells, y0 = Math.floor(fy), ty = fy - y0, v = fade(ty);
      const y0i = y0 % cells, y1i = (y0 + 1) % cells;
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * cells, x0 = Math.floor(fx), tx = fx - x0, u = fade(tx);
        const x0i = x0 % cells, x1i = (x0 + 1) % cells;
        const i00 = y0i * cells + x0i, i10 = y0i * cells + x1i, i01 = y1i * cells + x0i, i11 = y1i * cells + x1i;
        const d00 = gx[i00] * tx + gy[i00] * ty;
        const d10 = gx[i10] * (tx - 1) + gy[i10] * ty;
        const d01 = gx[i01] * tx + gy[i01] * (ty - 1);
        const d11 = gx[i11] * (tx - 1) + gy[i11] * (ty - 1);
        const a = d00 + (d10 - d00) * u, b = d01 + (d11 - d01) * u;
        out[y * size + x] += (a + (b - a) * v) * amp;
      }
    }
  }
  // rank equalise
  const idx = new Uint32Array(size * size);
  for (let i = 0; i < idx.length; i++) idx[i] = i;
  idx.sort((a, b) => out[a] - out[b]);
  const res = new Uint8Array(size * size);
  for (let r = 0; r < idx.length; r++) res[idx[r]] = Math.round((r / (idx.length - 1)) * 255);
  return res;
}

export function noiseSheet(size = 256) {
  const chans = [
    perlinChannel(size, [[4, 1], [8, 0.55], [16, 0.3], [32, 0.15]], 11),
    perlinChannel(size, [[6, 1], [12, 0.5], [24, 0.28], [48, 0.12]], 23),
    perlinChannel(size, [[3, 1], [6, 0.6], [12, 0.35], [24, 0.2]], 37),
    perlinChannel(size, [[16, 1], [32, 0.7], [64, 0.45], [128, 0.3]], 51),
  ];
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) for (let c = 0; c < 4; c++) data[i * 4 + c] = chans[c][i];
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}
