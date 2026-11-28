// A growing set of dabs. Everything in the picture is one of these: a touch of a brush pinned to a point of the
// world, turned to lie along a direction, with its own palette colour. Stored as five vec4 attributes per instance.
import * as THREE from 'three';
import type { V3 } from './util';

export const F = {
  LIE: 1, // lies flat on its surface (nrm) instead of facing the eye
  BASE: 2, // pinned by its foot (a blade, a ray)
  SKY: 4, // follows the eye (the dome)
  EMIT: 8, // not shaded: light
  FOLIAGE: 16, // sways, is lit through its own lobe
  GRASS: 32, // bends in the wind
  LEG_A: 64,
  LEG_B: 128,
  CLOAK: 256,
  SHAFT: 512, // stands only where the sun gets through
  MIST: 1024, // fades near the eye
};

export class DabSet {
  n = 0;
  private cap: number;
  A: Float32Array;
  B: Float32Array;
  C: Float32Array;
  D: Float32Array;
  E: Float32Array;
  private seedCounter: number;
  constructor(cap = 1024, seedBase = 0) {
    this.cap = cap;
    this.A = new Float32Array(cap * 4);
    this.B = new Float32Array(cap * 4);
    this.C = new Float32Array(cap * 4);
    this.D = new Float32Array(cap * 4);
    this.E = new Float32Array(cap * 4);
    this.seedCounter = seedBase;
  }
  private grow() {
    this.cap *= 2;
    for (const k of ['A', 'B', 'C', 'D', 'E'] as const) {
      const a = new Float32Array(this.cap * 4);
      a.set(this[k]);
      this[k] = a;
    }
  }
  /**
   * @param ao 0..1 how open to the sky it is; @param extra: foliage: how far beyond its lobe the sun is asked; emissive: boost; falling: speed
   * @param seed any number; the shader turns it into every random choice of this stroke
   */
  add(
    pos: V3, dir: V3, nrm: V3, w: number, l: number, brush: number, col: V3, accent = 0, flags = 0, ao = 1, extra = 0, seed?: number,
  ) {
    if (this.n >= this.cap) this.grow();
    const i = this.n * 4;
    this.n++;
    const s = seed ?? ((this.seedCounter++ * 0.6180339887 + 0.137) % 1) * 997.0 + Math.random() * 3;
    this.A[i] = pos[0]; this.A[i + 1] = pos[1]; this.A[i + 2] = pos[2]; this.A[i + 3] = s;
    this.B[i] = dir[0]; this.B[i + 1] = dir[1]; this.B[i + 2] = dir[2]; this.B[i + 3] = brush;
    this.C[i] = nrm[0]; this.C[i + 1] = nrm[1]; this.C[i + 2] = nrm[2]; this.C[i + 3] = ao;
    this.D[i] = w; this.D[i + 1] = l; this.D[i + 2] = flags; this.D[i + 3] = extra;
    this.E[i] = col[0]; this.E[i + 1] = col[1]; this.E[i + 2] = col[2]; this.E[i + 3] = accent;
  }
  geometry(dynamic = false) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = (name: string, arr: Float32Array) => {
      const a = new THREE.InstancedBufferAttribute(arr.subarray(0, this.n * 4), 4);
      if (dynamic) a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
    };
    mk('aA', this.A); mk('aB', this.B); mk('aC', this.C); mk('aD', this.D); mk('aE', this.E);
    g.instanceCount = this.n;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    return g;
  }
  mesh(material: THREE.Material, order = 0, dynamic = false) {
    const m = new THREE.Mesh(this.geometry(dynamic), material);
    m.frustumCulled = false;
    m.renderOrder = order;
    return m;
  }
}
