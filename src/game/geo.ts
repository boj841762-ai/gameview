// Geometry kit: curved tubes (trunks, branches, logs) and a mesh accumulator for the underpainting and the shadow
// proxies. Everything is merged into a few big meshes.
import * as THREE from 'three';
import { clamp, cross, norm, V3 } from './util';

export class Tube {
  pts: V3[];
  rad: number[];
  T: V3[] = [];
  N: V3[] = [];
  B: V3[] = [];
  len: number[] = [0];
  constructor(pts: V3[], radFn: (t: number) => number) {
    this.pts = pts;
    const n = pts.length;
    this.rad = pts.map((_, i) => radFn(i / (n - 1)));
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      this.T.push(norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]));
      if (i > 0) this.len.push(this.len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
    }
    let N: V3 = norm(cross(this.T[0], Math.abs(this.T[0][1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    for (let i = 0; i < n; i++) {
      const T = this.T[i];
      const d = N[0] * T[0] + N[1] * T[1] + N[2] * T[2];
      N = norm([N[0] - T[0] * d, N[1] - T[1] * d, N[2] - T[2] * d]);
      this.N.push(N);
      this.B.push(cross(T, N));
    }
  }
  get length() {
    return this.len[this.len.length - 1];
  }
  /** a point on the surface at t (0..1 along) and angle theta, with its outward normal and the way along */
  at(t: number, theta: number, inflate = 1) {
    const n = this.pts.length - 1;
    const f = clamp(t, 0, 1) * n;
    const i = Math.min(n - 1, Math.floor(f)), k = f - i;
    const lp = (a: V3, b: V3): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    const p = lp(this.pts[i], this.pts[i + 1]);
    const N = norm(lp(this.N[i], this.N[i + 1])), B = norm(lp(this.B[i], this.B[i + 1])), T = norm(lp(this.T[i], this.T[i + 1]));
    const r = (this.rad[i] + (this.rad[i + 1] - this.rad[i]) * k) * inflate;
    const c = Math.cos(theta), s = Math.sin(theta);
    const nrm: V3 = [N[0] * c + B[0] * s, N[1] * c + B[1] * s, N[2] * c + B[2] * s];
    return { pos: [p[0] + nrm[0] * r, p[1] + nrm[1] * r, p[2] + nrm[2] * r] as V3, nrm, T, r, s: this.len[i] + (this.len[i + 1] - this.len[i]) * k, c: p };
  }
}

export class GeoBuilder {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  vertex(p: V3, n: V3, c: V3, u = 0, v = 0) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.col.push(c[0], c[1], c[2]);
    this.uv.push(u, v);
    return this.pos.length / 3 - 1;
  }
  /** a convex flat polygon of one colour */
  poly(pts: V3[], n: V3, c: V3) {
    const base = this.pos.length / 3;
    pts.forEach((p) => this.vertex(p, n, c, p[0] * 0.5 + p[2] * 0.5, p[1]));
    for (let i = 1; i < pts.length - 1; i++) this.idx.push(base, base + i, base + i + 1);
  }
  tube(tube: Tube, sides: number, colour: (t: number) => V3, uvScale = 1) {
    const n = tube.pts.length, base = this.pos.length / 3;
    for (let i = 0; i < n; i++) {
      for (let s = 0; s <= sides; s++) {
        const th = (s / sides) * Math.PI * 2;
        const a = tube.at(i / (n - 1), th);
        this.vertex(a.pos, a.nrm, colour(i / (n - 1)), (s / sides) * 8 * uvScale, tube.len[i] * uvScale);
      }
    }
    const row = sides + 1;
    for (let i = 0; i < n - 1; i++) {
      for (let s = 0; s < sides; s++) {
        const a = base + i * row + s, b = a + 1, c = a + row, d = c + 1;
        this.idx.push(a, c, b, b, c, d);
      }
    }
  }
  /** a three.js geometry, transformed, flat shaded (faces keep their own normals) */
  mesh(g: THREE.BufferGeometry, m: THREE.Matrix4, colour: V3 | ((n: V3, y: number) => V3)) {
    const geo = g.index ? g.toNonIndexed() : g;
    const p = geo.getAttribute('position');
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i + 2 < p.count; i += 3) {
      a.fromBufferAttribute(p, i).applyMatrix4(m);
      b.fromBufferAttribute(p, i + 1).applyMatrix4(m);
      c.fromBufferAttribute(p, i + 2).applyMatrix4(m);
      const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
      const nn: V3 = [n.x, n.y, n.z];
      const col = typeof colour === 'function' ? colour(nn, (a.y + b.y + c.y) / 3) : colour;
      const base = this.pos.length / 3;
      this.vertex([a.x, a.y, a.z], nn, col);
      this.vertex([b.x, b.y, b.z], nn, col);
      this.vertex([c.x, c.y, c.z], nn, col);
      this.idx.push(base, base + 1, base + 2);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    return g;
  }
}
