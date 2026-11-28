// The world, built once from a seed: land, wood, rocks, the cottage in its clearing, the pond, crows, the sky and
// the light in the air. Every thing is made of dabs laid over a flat underpainting; shade comes from one picture of
// the still world drawn from the sun.
import * as THREE from 'three';
import { BR } from './brushes';
import { DabSet, F } from './dabs';
import { GeoBuilder, Tube } from './geo';
import { dabMaterial, Shared, SUN_DIR, sunMaterial, underMaterial } from './shaders';
import { COTTAGE, PAL, PATH, pathInfo, POND, Terrain } from './terrain';
import { clamp, cross, hex, jitterColour, lerp, lerp3, norm, Rng, sstep, V3, vnoise } from './util';

export interface Collider { x: number; z: number; r: number }
export interface Pickup { x: number; y: number; z: number; mesh: THREE.Mesh; taken: boolean; phase: number }
export interface World {
  group: THREE.Group;
  skyGroup: THREE.Group;
  shadowScene: THREE.Scene;
  terrain: Terrain;
  colliders: Collider[];
  pickups: Pickup[];
  winLeaves: THREE.Mesh;
  dabs: number;
  materials: THREE.ShaderMaterial[];
  dispose: () => void;
}

const UP: V3 = [0, 1, 0];
const AUT = [hex(0xffe86a), hex(0xffc83a), hex(0xff9d22), hex(0xf2641b), hex(0xc7331c)];
export function autumn(t: number): V3 {
  const f = clamp(t, 0, 0.9999) * 4, i = Math.floor(f), k = f - i;
  return lerp3(AUT[i], AUT[i + 1], k);
}

export function buildWorld(shared: Shared, seed: number, quality = 1, progress?: (s: string) => void): World {
  const rng = new Rng(seed * 7919 + 13);
  const T = new Terrain(seed);
  progress?.('Рельеф готов');
  const colliders: Collider[] = [];
  const trunkB = new GeoBuilder();
  const rockB = new GeoBuilder();
  const houseB = new GeoBuilder();
  const proxyB = new GeoBuilder();
  let seedC = seed * 1000;
  const mk = () => new DabSet(4096, (seedC += 100000));
  const S = {
    gA: mk(), gB: mk(), gC: mk(), gD: mk(), trunks: mk(), leaves: mk(), rocks: mk(), house: mk(), grass: mk(), props: mk(),
    masses: mk(), water: mk(), shafts: mk(), mist: mk(), sky: mk(), glints: mk(), pick: mk(),
  };
  const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul3 = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
  const acc = () => rng.gr(0.1, 0.35, -0.7, 0.9);
  const randUnit = (): V3 => norm([rng.g(), rng.g(), rng.g()]);
  const pathPoint = (sigma: number): [number, number] => {
    const s = rng.r(0, PATH.length - 1.001), i = Math.floor(s), k = s - i;
    return [lerp(PATH[i][0], PATH[i + 1][0], k) + rng.g() * sigma, lerp(PATH[i][1], PATH[i + 1][1], k) + rng.g() * sigma];
  };
  const inWater = (x: number, z: number) => T.depth(x, z) > 0.02;

  // ---------------------------------------------------------------- ground
  function scatterGround(set: DabSet, n: number, sigma: number, kind: 'broad' | 'mid' | 'fine' | 'detail') {
    n = Math.round(n * quality);
    for (let k = 0; k < n; k++) {
      let x: number, z: number;
      if (kind === 'broad') {
        const a = rng.f() * Math.PI * 2, r = 148 * Math.sqrt(rng.f());
        x = Math.cos(a) * r; z = Math.sin(a) * r;
      } else [x, z] = pathPoint(sigma);
      if (Math.abs(x) > 146 || Math.abs(z) > 146) continue;
      if (kind !== 'broad' && inWater(x, z)) continue;
      const y = T.height(x, z), nrm = T.normal(x, z);
      const open = T.openAt(x, z), pw = T.pathAt(x, z), wet = T.wetAt(x, z);
      const base = T.colorAt(x, z);
      let c: V3 = base, brush: number, w: number, l: number;
      const r = rng.f();
      if (kind === 'broad') {
        brush = rng.chance(0.6) ? BR.BROAD : BR.BLOT;
        w = rng.gr(5.2, 1.5, 2.2, 10); l = w * rng.gr(1.4, 0.3, 0.8, 2.4);
        c = jitterColour(base, rng, 0.1);
      } else if (kind === 'mid') {
        brush = rng.wpick([[0.35, BR.FLAT], [0.3, BR.BROAD], [0.2, BR.BLOT], [0.15, BR.DRY]]);
        w = rng.gr(1.3, 0.4, 0.5, 3); l = w * rng.gr(1.8, 0.4, 0.9, 3.2);
        c = r < 0.25 ? rng.pick(PAL.litter) : base;
        c = jitterColour(lerp3(c, base, 0.45), rng, 0.14);
      } else {
        const steep = nrm[1] < 0.8;
        if (steep && rng.chance(0.7)) c = rng.pick(PAL.rock);
        else if (pw > 0.55) c = rng.chance(0.1) ? rng.pick(PAL.rock) : rng.pick(PAL.path);
        else if (wet > 0.5) c = rng.pick(PAL.mud);
        else if (open > 0.45 && r < 0.78) c = rng.pick(PAL.grass);
        else if (r < 0.5) c = rng.pick(PAL.litter);
        else if (r < 0.64) c = rng.pick(PAL.litterRed);
        else if (r < 0.74) c = rng.pick(PAL.moss);
        else c = base;
        c = jitterColour(lerp3(c, base, 0.2), rng, 0.16);
        if (kind === 'fine') {
          brush = open > 0.45 ? rng.wpick([[0.4, BR.POINT], [0.3, BR.DRY], [0.3, BR.FLAT]]) : rng.wpick([[0.3, BR.LEAF], [0.25, BR.BLOT], [0.25, BR.FLAT], [0.2, BR.POINT]]);
          w = rng.gr(0.4, 0.12, 0.15, 1.0); l = w * rng.gr(2.0, 0.5, 1, 3.5);
        } else {
          brush = rng.wpick([[0.5, BR.LEAF], [0.2, BR.BLOT], [0.15, BR.POINT], [0.15, BR.FLAT]]);
          w = rng.gr(0.17, 0.05, 0.07, 0.4); l = w * rng.gr(1.8, 0.4, 1, 3);
          if (pw < 0.4 && !steep && rng.chance(0.6)) c = jitterColour(rng.chance(0.3) ? rng.pick(PAL.litterRed) : autumn(rng.r(0.05, 0.85)), rng, 0.1);
        }
      }
      // the way of the stroke: along the path on the path, down the slope often, otherwise anywhere
      let dir: V3;
      if (pw > 0.35) {
        const pi = pathInfo(x, z);
        const a = rng.g() * 0.35;
        dir = norm([pi.dx * Math.cos(a) - pi.dz * Math.sin(a), 0, pi.dx * Math.sin(a) + pi.dz * Math.cos(a)]);
      } else if (nrm[1] < 0.92 && rng.chance(0.55)) dir = norm([nrm[0], 0, nrm[2]]);
      else { const a = rng.f() * Math.PI * 2; dir = [Math.cos(a), 0, Math.sin(a)]; }
      const lift = 0.06 + rng.f() * 0.14;
      set.add([x + nrm[0] * lift, y + nrm[1] * lift, z + nrm[2] * lift], dir, nrm, w, l, brush, c, acc(), F.LIE, 1);
    }
  }
  scatterGround(S.gA, 7000, 0, 'broad');
  scatterGround(S.gB, 52000, 52, 'mid');
  scatterGround(S.gC, 150000, 30, 'fine');
  scatterGround(S.gD, 70000, 19, 'detail');
  progress?.('Земля прописана');

  // ---------------------------------------------------------------- trees
  const spots: { x: number; z: number; r: number }[] = [];
  const cell = new Map<string, number[]>();
  const key = (x: number, z: number) => `${Math.floor(x / 10)},${Math.floor(z / 10)}`;
  function free(x: number, z: number, r: number) {
    const cx = Math.floor(x / 10), cz = Math.floor(z / 10);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const l = cell.get(`${cx + a},${cz + b}`);
      if (l) for (const i of l) { const s = spots[i]; if (Math.hypot(s.x - x, s.z - z) < s.r + r) return false; }
    }
    return true;
  }
  function reserve(x: number, z: number, r: number) {
    spots.push({ x, z, r });
    const k = key(x, z);
    if (!cell.has(k)) cell.set(k, []);
    cell.get(k)!.push(spots.length - 1);
  }

  const BEECH = [hex(0x9a9878), hex(0x8a8668), hex(0xa7a287), hex(0x7e7d5f)];
  const BEECH_DARK = hex(0x3d3a28);
  const MOSS = hex(0x7a8a38);

  type Kind = 'beech' | 'birch' | 'maple' | 'tall' | 'hero';
  function lobe(cx: number, cy: number, cz: number, R: number, t0: number, detail: number, flat = 0.72) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(cx, cy, cz), new THREE.Quaternion(), new THREE.Vector3(R * 0.84, R * 0.84 * flat, R * 0.84));
    proxyB.mesh(new THREE.IcosahedronGeometry(1, 1), m, [0.5, 0.5, 0.5]);
    const count = Math.round(360 * detail * quality);
    for (let i = 0; i < count; i++) {
      const d = randUnit();
      if (d[1] > 0 && rng.f() < d[1] * 0.6) continue;
      const inner = rng.chance(0.26);
      const rf = inner ? rng.r(0.5, 0.85) : rng.r(0.93, 1.06);
      const p: V3 = [cx + d[0] * R * rf, cy + d[1] * R * flat * rf, cz + d[2] * R * rf];
      const nrm = norm([d[0], d[1] / flat, d[2]]);
      const tang = norm(cross(nrm, randUnit()));
      const dir = norm([tang[0], tang[1] - 0.28, tang[2]]);
      let t = t0 + rng.g() * 0.13 - 0.16 * Math.max(d[1], 0);
      if (rng.chance(0.035)) t = rng.r(-0.2, 0.05);
      let c = t < 0 ? jitterColour(hex(0xc7c63e), rng, 0.1) : autumn(t);
      if (inner) c = [c[0] * 0.72, c[1] * 0.6, c[2] * 0.5];
      const brush = rng.wpick([[0.5, BR.LEAF], [0.2, BR.BLOT], [0.18, BR.FLAT], [0.12, BR.BROAD]]);
      S.leaves.add(p, dir, nrm, R * 0.27, R * 0.34, brush, c, acc(), F.FOLIAGE, inner ? 0.5 : 1, R * 2.1);
    }
    // thin dark twigs breaking out of the crown (silhouette)
    for (let i = 0; i < Math.round(9 * detail); i++) {
      const d = randUnit();
      const p: V3 = [cx + d[0] * R * 0.95, cy + d[1] * R * flat * 0.95, cz + d[2] * R * 0.95];
      S.trunks.add(p, norm([d[0], d[1] + 0.2, d[2]]), norm([-d[0], 0.2, -d[2]]), 0.07, R * 0.55, BR.POINT, hex(0x7a5a3a), 0, 0, 1);
    }
  }

  function addTree(kind: Kind, x: number, z: number, o: { H?: number; r0?: number } = {}) {
    const y0 = T.height(x, z) - 0.4;
    let H = 16, r0 = 0.5, taper = 0.45, lobesN = 3, lobeR = 4.4, lobeY: [number, number] = [0.6, 0.98], spread = 3.2, t0: [number, number] = [0.15, 0.6], flare = 0.7;
    let cols = BEECH, detail = 1, dark = BEECH_DARK;
    switch (kind) {
      case 'beech': H = rng.gr(17, 2.6, 12, 24); r0 = H * rng.r(0.027, 0.036); break;
      case 'birch': H = rng.gr(14.5, 1.8, 11, 19); r0 = H * rng.r(0.012, 0.016); taper = 0.55; lobesN = 3; lobeR = 3.1; lobeY = [0.62, 1.0]; spread = 1.9; t0 = [0.02, 0.4]; cols = [hex(0xf4efe2), hex(0xe9e4d4), hex(0xfaf6ea)]; flare = 0.35; break;
      case 'maple': H = rng.gr(8.5, 1.1, 6, 11); r0 = H * 0.034; taper = 0.4; lobesN = 2; lobeR = 3.5; lobeY = [0.62, 1.0]; spread = 2.0; t0 = [0.5, 0.95]; cols = [hex(0x8c7a64), hex(0x7a6a56)]; break;
      case 'tall': H = rng.gr(33, 4, 26, 42); r0 = H * rng.r(0.011, 0.017); taper = 0.35; lobesN = 2; lobeR = 5.5; lobeY = [0.82, 1.04]; spread = 2.5; t0 = [0.05, 0.4]; cols = [hex(0xa3a4c2), hex(0x9a9bb8), hex(0xaeaecb)]; detail = 0.6; flare = 0.4; break;
      case 'hero': H = o.H ?? 30; r0 = o.r0 ?? 1.1; taper = 0.38; lobesN = 1; lobeR = 6; lobeY = [0.95, 1.05]; spread = 1; t0 = [0.2, 0.55]; cols = [hex(0x6e6c4a), hex(0x5f5d42), hex(0x78744f)]; dark = hex(0x24221a); flare = 1.0; detail = 1.2; break;
    }
    if (o.H) H = o.H;
    if (o.r0) r0 = o.r0;
    const M = Math.max(8, Math.round(H / 2));
    const lean = rng.f() * Math.PI * 2, leanAmt = rng.g() * 0.045 * H, wob = rng.f() * 6;
    const pts: V3[] = [];
    for (let i = 0; i <= M; i++) {
      const t = i / M;
      pts.push([x + Math.cos(lean) * leanAmt * t * t + Math.sin(t * 3.1 + wob) * 0.28 * t, y0 + t * H, z + Math.sin(lean) * leanAmt * t * t + Math.cos(t * 2.7 + wob) * 0.28 * t]);
    }
    const tube = new Tube(pts, (t) => r0 * (1 - taper * Math.pow(t, 1.1)) * (1 + flare * Math.exp(-t * H / (r0 * 3.4))));
    const under = kind === 'birch' ? hex(0xcfc9bb) : cols[0];
    trunkB.tube(tube, 8, (t) => lerp3(under, MOSS, 0.3 * (1 - sstep(0, 0.1, t))));
    colliders.push({ x, z, r: r0 * 1.25 + 0.15 });

    // bark: strokes along the grain
    const area = 2 * Math.PI * r0 * 0.75 * H;
    const dw = clamp(r0 * 0.62, 0.1, 0.55), dl = dw * 3.4;
    const count = Math.round((area * 2.3 * detail * quality) / (0.55 * dw * dl));
    for (let i = 0; i < count; i++) {
      const t = Math.pow(rng.f(), 1.2), th = rng.f() * Math.PI * 2;
      const a = tube.at(t, th, 1.015 + rng.f() * 0.03);
      const dir = norm(add3(a.T, mul3(cross(a.nrm, a.T), rng.g() * 0.16)));
      let c = rng.pick(cols);
      c = lerp3(c, MOSS, 0.5 * (1 - sstep(0, 0.1 + 0.05 * rng.f(), t)));
      const ao = 0.7 + 0.3 * sstep(0, 0.18, t);
      const brush = rng.wpick([[0.4, BR.FLAT], [0.25, BR.DRY], [0.2, BR.BROAD], [0.15, BR.POINT]]);
      S.trunks.add(a.pos, dir, a.nrm, dw, dl, brush, jitterColour(c, rng, 0.1), acc(), 0, ao);
    }
    // smears of shade and lichen
    const smears = Math.round(count * (kind === 'birch' ? 0.0 : 0.4));
    for (let i = 0; i < smears; i++) {
      const t = rng.f() * 0.95, th = rng.f() * Math.PI * 2;
      const a = tube.at(t, th, 1.04);
      const lichen = rng.chance(0.18);
      S.trunks.add(a.pos, a.T, a.nrm, dw * (lichen ? 1.0 : 0.55), dl * (lichen ? 0.6 : 2.0), lichen ? BR.BLOT : rng.pick([BR.DRY, BR.POINT]), lichen ? jitterColour(hex(0xc0c3a0), rng, 0.1) : jitterColour(dark, rng, 0.2), acc(), 0, 0.85);
    }
    if (kind === 'birch') {
      // black marks run across the white bark
      const marks = Math.round(H * 5 * quality);
      for (let i = 0; i < marks; i++) {
        const t = rng.f() * 0.92, th = rng.f() * Math.PI * 2;
        const a = tube.at(t, th, 1.03);
        const around = norm(cross(a.nrm, a.T));
        S.trunks.add(a.pos, around, a.nrm, 0.07 + rng.f() * 0.1, r0 * rng.r(0.9, 2.0), rng.pick([BR.FLAT, BR.BLOT, BR.DRY]), jitterColour(hex(0x2a2630), rng, 0.15), -0.1, 0, 0.9);
      }
    }
    // crown: branches reach lobes of leaves
    const top = pts[M];
    const lobeList: { c: V3; R: number }[] = [];
    for (let j = 0; j < lobesN; j++) {
      const ang = (j / lobesN) * Math.PI * 2 + rng.r(-0.5, 0.5), rad = (lobesN === 1 ? 0 : rng.r(0.35, 1.0)) * spread;
      const R = rng.gr(lobeR, lobeR * 0.14, lobeR * 0.6, lobeR * 1.35);
      const c: V3 = [top[0] + Math.cos(ang) * rad, y0 + H * rng.r(lobeY[0], lobeY[1]), top[2] + Math.sin(ang) * rad];
      lobeList.push({ c, R });
      lobe(c[0], c[1], c[2], R, rng.r(t0[0], t0[1]), detail);
    }
    for (const lb of lobeList) {
      const tb = rng.r(0.42, 0.72) * Math.min(1, (lb.c[1] - y0) / H + 0.1);
      const st = tube.at(tb, 0);
      const s0 = st.c, e: V3 = [lb.c[0], lb.c[1] - lb.R * 0.35, lb.c[2]];
      const mid: V3 = [(s0[0] + e[0]) / 2 + rng.g() * 0.7, (s0[1] + e[1]) / 2 - 0.4, (s0[2] + e[2]) / 2 + rng.g() * 0.7];
      const bp: V3[] = [];
      for (let i = 0; i <= 6; i++) {
        const u = i / 6, a1 = (1 - u) * (1 - u), b1 = 2 * u * (1 - u), c1 = u * u;
        bp.push([a1 * s0[0] + b1 * mid[0] + c1 * e[0], a1 * s0[1] + b1 * mid[1] + c1 * e[1], a1 * s0[2] + b1 * mid[2] + c1 * e[2]]);
      }
      const br = Math.max(0.05, st.r * 0.38);
      const bt = new Tube(bp, (u) => br * (1 - u * 0.85));
      trunkB.tube(bt, 6, () => under);
      const bn = Math.round((2 * Math.PI * br * bt.length * 2.2 * quality) / (0.5 * Math.max(0.1, br * 1.1) * Math.max(0.1, br * 1.1) * 3.2)) + 3;
      for (let i = 0; i < Math.min(bn, 70); i++) {
        const a = bt.at(rng.f(), rng.f() * Math.PI * 2, 1.03);
        S.trunks.add(a.pos, a.T, a.nrm, Math.max(0.08, a.r * 1.1), Math.max(0.2, a.r * 3.5), rng.pick([BR.FLAT, BR.POINT, BR.DRY]), jitterColour(rng.chance(0.3) ? dark : rng.pick(cols), rng, 0.12), acc(), 0, 0.9);
      }
    }
    return { H, r0 };
  }

  // the heroes: dark trunks in the foreground that frame the way in
  addTree('hero', -5.8, 56.0, { H: 30, r0: 1.15 }); reserve(-5.8, 56, 5);
  addTree('hero', -11.5, 46.5, { H: 28, r0: 0.95 }); reserve(-11.5, 46.5, 5);
  addTree('hero', 8.0, 53.0, { H: 28, r0: 0.95 }); reserve(8, 53, 5);
  for (const sp of PATH) reserve(sp[0], sp[1], 2.4);
  reserve(COTTAGE.x, COTTAGE.z, 12);
  reserve(POND.x, POND.z, POND.r * 0.85);

  const tryPlace = (maxN: number, sigma: number, spacing: number, rmax: number, kinds: [number, Kind][], minR = 0) => {
    for (let n = 0, tries = 0; n < maxN && tries < maxN * 14; tries++) {
      const [x, z] = pathPoint(sigma);
      const r = Math.hypot(x, z);
      if (r > rmax || r < minR) continue;
      if (inWater(x, z) || T.height(x, z) < T.waterY + 0.6) continue;
      if (T.slope(x, z) > 0.2) continue;
      if (T.pathAt(x, z) > 0.2) continue;
      const kind = rng.wpick(kinds);
      const sp = spacing * (kind === 'maple' ? 0.7 : kind === 'birch' ? 0.8 : 1);
      if (!free(x, z, sp)) continue;
      addTree(kind, x, z);
      reserve(x, z, sp);
      n++;
    }
  };
  tryPlace(Math.round(95 * quality + 20), 26, 6.2, 100, [[0.4, 'beech'], [0.27, 'birch'], [0.2, 'maple'], [0.13, 'tall']]);
  tryPlace(Math.round(40 * quality + 10), 55, 9, 110, [[0.5, 'beech'], [0.2, 'birch'], [0.3, 'tall']], 45);
  // far slender trunks standing in the mist, and the hills' masses of colour
  for (let n = 0, tries = 0; n < Math.round(70 * quality + 10) && tries < 2000; tries++) {
    const a = rng.f() * Math.PI * 2, r = rng.r(75, 138);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (T.slope(x, z) > 0.4 || !free(x, z, 7)) continue;
    addTree('tall', x, z);
    reserve(x, z, 7);
    n++;
  }
  progress?.('Лес высажен');
  for (let i = 0; i < Math.round(2600 * quality); i++) {
    const a = rng.f() * Math.PI * 2, r = rng.r(70, 148);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const y = T.height(x, z) + rng.r(1, 9);
    const d = norm([Math.cos(a) * 0.3, 0.6, Math.sin(a) * 0.3]);
    const t = clamp(rng.gr(0.38, 0.22, 0, 1), 0, 1);
    let c = autumn(t);
    if (rng.chance(0.25)) c = lerp3(c, hex(0x9a9a4a), 0.5);
    S.masses.add([x, y, z], [rng.g(), 0, rng.g()], [-d[0], d[1], -d[2]], rng.gr(9, 3, 4, 18), rng.gr(10, 3, 4, 18), rng.chance(0.6) ? BR.BLOT : BR.BROAD, c, acc(), 0, 1);
  }

  // ---------------------------------------------------------------- rocks
  function addRock(x: number, z: number, size: number, sy = 0.62) {
    const y = T.height(x, z);
    const yaw = rng.f() * Math.PI * 2;
    const sx = size * rng.r(0.9, 1.5), sz = size * rng.r(0.8, 1.3), syy = size * sy * rng.r(0.8, 1.3);
    const g = new THREE.IcosahedronGeometry(1, 1);
    const pos = g.getAttribute('position');
    const s2 = rng.f() * 100;
    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      const l = Math.hypot(vx, vy, vz);
      vx /= l; vy /= l; vz /= l;
      // boxy: blocks of rock with planes
      const pw = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.62);
      vx = pw(vx); vy = pw(vy); vz = pw(vz);
      const dsp = 1 + (vnoise(vx * 2.1 + s2, vz * 2.1 + vy * 1.7, 5) - 0.5) * 0.5;
      pos.setXYZ(i, vx * dsp, vy * dsp, vz * dsp);
    }
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y + syy * 0.28, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(sx, syy, sz));
    rockB.mesh(g, m, (n, yy) => {
      const top = clamp(n[1] * 0.7 + 0.3, 0, 1);
      return lerp3([0.5, 0.5, 0.6], [0.72, 0.73, 0.8], top * (0.8 + 0.4 * sstep(y, y + syy * 1.4, yy)));
    });
    colliders.push({ x, z, r: Math.max(sx, sz) * 0.95 });
    // faces
    const geo = g.toNonIndexed();
    const p = geo.getAttribute('position');
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i + 2 < p.count; i += 3) {
      a.fromBufferAttribute(p, i).applyMatrix4(m); b.fromBufferAttribute(p, i + 1).applyMatrix4(m); c.fromBufferAttribute(p, i + 2).applyMatrix4(m);
      const e1 = new THREE.Vector3().subVectors(b, a), e2 = new THREE.Vector3().subVectors(c, a);
      const nv = new THREE.Vector3().crossVectors(e1, e2);
      const area = nv.length() * 0.5;
      nv.normalize();
      const n3: V3 = [nv.x, nv.y, nv.z];
      if (n3[1] < -0.3) continue;
      const dw = clamp(Math.sqrt(area) * 0.5, 0.12, 0.8), dl = dw * 1.9;
      const cnt = Math.max(2, Math.round((area * 2.6 * quality) / (0.55 * dw * dl)));
      for (let k = 0; k < cnt; k++) {
        let u = rng.f(), v = rng.f();
        if (u + v > 1) { u = 1 - u; v = 1 - v; }
        const q: V3 = [a.x + e1.x * u + e2.x * v, a.y + e1.y * u + e2.y * v, a.z + e1.z * u + e2.z * v];
        const horiz = norm(cross(n3, UP).map((v2) => v2) as V3);
        const dirv: V3 = n3[1] > 0.7 ? [Math.cos(k), 0, Math.sin(k * 1.7)] : (Math.hypot(horiz[0], horiz[2]) > 0.01 ? horiz : [1, 0, 0]);
        const topW = sstep(0.45, 0.9, n3[1]);
        const mossy = topW * sstep(0.5, 0.75, vnoise(q[0] * 0.9 + 7, q[2] * 0.9, 9)) * 0.7;
        let col: V3 = lerp3(hex(0x8d90a6), hex(0xb9bbc9), topW);
        col = lerp3(col, hex(0x8f9b4a), mossy);
        col = lerp3(col, hex(0xc9a27a), (1 - sstep(y - 0.2, y + 0.5, q[1])) * 0.4);
        S.rocks.add(add3(q, mul3(n3, 0.04 + rng.f() * 0.05)), dirv, n3, dw, dl, rng.wpick([[0.5, BR.FLAT], [0.3, BR.BROAD], [0.2, BR.DRY]]), jitterColour(col, rng, 0.1), acc(), 0, 0.9);
      }
    }
  }
  // foreground boulders by the way in, then rocks wherever the land is steep
  addRock(-2.6, 58.5, 1.3); addRock(5.3, 57.0, 1.0); addRock(-7.2, 49.5, 1.8); addRock(0.4, 36, 0.7); addRock(-12.5, 36.5, 1.5);
  for (let i = 0, tries = 0; i < Math.round(150 * quality + 10) && tries < 4000; tries++) {
    const [x, z] = pathPoint(46);
    if (Math.hypot(x, z) > 118 || inWater(x, z) && T.depth(x, z) > 0.5) continue;
    const sl = T.slope(x, z);
    const near = Math.hypot(x - COTTAGE.x, z - COTTAGE.z) < 8;
    if (near || T.pathAt(x, z) > 0.15) continue;
    if (sl > 0.14 ? rng.chance(0.6) : rng.chance(0.05)) {
      addRock(x, z, rng.gr(0.9, 0.5, 0.35, 3.4) * (1 + sl * 2));
      i++;
    }
  }
  for (let i = 0, tries = 0; i < 18 && tries < 3000; tries++) {
    const a = rng.f() * Math.PI * 2, r = rng.r(60, 130);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (T.slope(x, z) > 0.12) { addRock(x, z, rng.r(3, 6.5), 0.9); i++; }
  }
  // shore stones
  for (let i = 0; i < 16; i++) {
    const a = rng.f() * Math.PI * 2, r = POND.r * rng.r(0.9, 1.25);
    const x = POND.x + Math.cos(a) * r, z = POND.z + Math.sin(a) * r;
    if (!inWater(x, z) || T.depth(x, z) < 0.5) addRock(x, z, rng.gr(0.7, 0.3, 0.3, 1.6));
  }
  progress?.('Камни уложены');

  // ---------------------------------------------------------------- logs, stumps, bushes
  function addLog(x: number, z: number, len: number, r: number, yaw: number) {
    const dx = Math.cos(yaw), dz = Math.sin(yaw);
    const pts: V3[] = [];
    for (let i = 0; i <= 6; i++) {
      const t = (i / 6 - 0.5) * len, px = x + dx * t, pz = z + dz * t;
      pts.push([px, T.height(px, pz) + r * 0.55, pz]);
    }
    const tube = new Tube(pts, (t) => r * (1 - t * 0.2));
    trunkB.tube(tube, 7, () => hex(0x8a8468));
    colliders.push({ x, z, r: r * 1.4 });
    const n = Math.round(len * r * 70 * quality) + 6;
    for (let i = 0; i < n; i++) {
      const a = tube.at(rng.f(), rng.f() * Math.PI * 2, 1.03);
      S.props.add(a.pos, a.T, a.nrm, r * 0.5, r * 1.5, rng.pick([BR.FLAT, BR.DRY, BR.BROAD]), jitterColour(rng.chance(0.25) ? MOSS : rng.pick(BEECH), rng, 0.12), acc(), 0, 0.9);
    }
  }
  for (let i = 0, tries = 0; i < 9 && tries < 400; tries++) {
    const [x, z] = pathPoint(30);
    if (inWater(x, z) || T.pathAt(x, z) > 0.1 || T.slope(x, z) > 0.2 || !free(x, z, 2.5)) continue;
    addLog(x, z, rng.r(3.5, 7), rng.r(0.25, 0.45), rng.f() * Math.PI);
    reserve(x, z, 3);
    i++;
  }
  function addBush(x: number, z: number, R: number, t0: number) {
    const y = T.height(x, z);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y + R * 0.5, z), new THREE.Quaternion(), new THREE.Vector3(R * 0.84, R * 0.55, R * 0.84));
    proxyB.mesh(new THREE.IcosahedronGeometry(1, 1), m, [0.5, 0.5, 0.5]);
    colliders.push({ x, z, r: R * 0.8 });
    const n = Math.round(110 * quality) + 12;
    for (let i = 0; i < n; i++) {
      const d = randUnit();
      if (d[1] < -0.3) continue;
      const p: V3 = [x + d[0] * R, y + R * 0.5 + d[1] * R * 0.65, z + d[2] * R];
      const nrm = norm([d[0], d[1] / 0.65, d[2]]);
      const tang = norm(cross(nrm, randUnit()));
      const t = clamp(t0 + rng.g() * 0.14, 0, 1);
      S.props.add(p, tang, nrm, R * 0.34, R * 0.44, rng.wpick([[0.5, BR.LEAF], [0.3, BR.BLOT], [0.2, BR.FLAT]]), autumn(t), acc(), F.FOLIAGE, 0.9, R * 2.3);
    }
  }
  for (let i = 0, tries = 0; i < Math.round(36 * quality) + 4 && tries < 600; tries++) {
    const [x, z] = pathPoint(22);
    if (inWater(x, z) || T.pathAt(x, z) > 0.1 || T.slope(x, z) > 0.2 || !free(x, z, 2)) continue;
    addBush(x, z, rng.gr(1.25, 0.3, 0.7, 2.2), rng.r(0.35, 0.95));
    reserve(x, z, 2.2);
    i++;
  }

  // ---------------------------------------------------------------- grass and ferns
  const tufts = Math.round(5200 * quality);
  for (let i = 0, tries = 0; i < tufts && tries < tufts * 5; tries++) {
    const [x, z] = pathPoint(30);
    if (Math.abs(x) > 145 || Math.abs(z) > 145 || inWater(x, z)) continue;
    const open = T.openAt(x, z), pw = T.pathAt(x, z);
    if (pw > 0.5 || T.slope(x, z) > 0.28) continue;
    if (rng.f() > 0.18 + open * 0.85) continue;
    i++;
    const y = T.height(x, z);
    const nb = rng.chance(0.2) ? 8 : 5;
    const hgt = rng.gr(0.5 + open * 0.28, 0.14, 0.25, 1.1);
    const fern = open < 0.3 && rng.chance(0.3);
    const baseCol = fern ? hex(0xd9772a) : rng.pick(PAL.grass);
    for (let k = 0; k < nb; k++) {
      const a = rng.f() * Math.PI * 2, tilt = rng.r(0.2, 0.75);
      const dir = norm([Math.cos(a) * tilt, 1, Math.sin(a) * tilt]);
      const c = k % 3 === 0 ? jitterColour(hex(0xf6e86a), rng, 0.1) : jitterColour(baseCol, rng, 0.14);
      S.grass.add([x + rng.g() * 0.12, y, z + rng.g() * 0.12], dir, UP, 0.1, hgt * rng.r(0.7, 1.2), rng.chance(0.75) ? BR.POINT : BR.DRY, c, acc(), F.BASE | F.GRASS, 1);
    }
  }
  // reeds round the pond
  for (let i = 0, tries = 0; i < Math.round(180 * quality) && tries < 2000; tries++) {
    const a = rng.f() * Math.PI * 2, r = POND.r * rng.r(0.75, 1.3);
    const x = POND.x + Math.cos(a) * r, z = POND.z + Math.sin(a) * r;
    const d = T.depth(x, z);
    if (d > 0.5 || T.height(x, z) < T.waterY - 0.6) continue;
    i++;
    const y = T.height(x, z);
    for (let k = 0; k < 6; k++) {
      const aa = rng.f() * Math.PI * 2, tilt = rng.r(0.05, 0.45);
      S.grass.add([x + rng.g() * 0.15, y, z + rng.g() * 0.15], norm([Math.cos(aa) * tilt, 1, Math.sin(aa) * tilt]), UP, 0.09, rng.r(1.0, 1.9), BR.POINT, jitterColour(rng.chance(0.3) ? hex(0xcf9a42) : hex(0xd8c04a), rng, 0.12), acc(), F.BASE | F.GRASS, 1);
    }
  }
  progress?.('Трава проращена');

  // ---------------------------------------------------------------- path stones
  for (let s = 0.2; s < PATH.length - 1.2; s += 0.14) {
    const i = Math.floor(s), k = s - i;
    const px = lerp(PATH[i][0], PATH[i + 1][0], k), pz = lerp(PATH[i][1], PATH[i + 1][1], k);
    const pi = pathInfo(px, pz);
    const side = rng.r(-1, 1);
    const x = px + -pi.dz * side * 0.9, z = pz + pi.dx * side * 0.9;
    if (inWater(x, z)) continue;
    const y = T.height(x, z), n = T.normal(x, z);
    const yaw = Math.atan2(pi.dz, pi.dx) + rng.g() * 0.3;
    const dir: V3 = [Math.cos(yaw), 0, Math.sin(yaw)];
    const col = rng.chance(0.5) ? hex(0xcfcbb8) : hex(0xb9b8ae);
    for (let q = 0; q < 4; q++) {
      const ox = rng.g() * 0.2, oz = rng.g() * 0.2;
      S.props.add([x + ox, y + 0.08 + q * 0.012, z + oz], dir, n, 0.62, 0.95, q === 0 ? BR.FLAT : rng.pick([BR.FLAT, BR.BROAD, BR.LEAF]), jitterColour(col, rng, 0.08), acc(), F.LIE, 1);
    }
  }

  // ---------------------------------------------------------------- the cottage
  {
    const cy = T.cottageY, cs = Math.cos(COTTAGE.yaw), sn = Math.sin(COTTAGE.yaw);
    const W = (p: V3): V3 => [COTTAGE.x + p[0] * cs + p[2] * sn, cy + p[1], COTTAGE.z - p[0] * sn + p[2] * cs];
    const Wn = (n: V3): V3 => [n[0] * cs + n[2] * sn, n[1], -n[0] * sn + n[2] * cs];
    const faceNormal = (pts: V3[]): V3 => norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
    interface FaceOpt { w?: number; l?: number; dir?: V3; brushes?: [number, number][]; cov?: number; emit?: number; under?: V3; flip?: boolean; acc?: number }
    function face(pts: V3[], colour: V3, o: FaceOpt = {}) {
      let n = faceNormal(pts);
      if (o.flip) n = mul3(n, -1);
      const wp = pts.map(W), wn = Wn(n);
      houseB.poly(o.flip ? wp.slice().reverse() : wp, wn, o.under ?? colour);
      // fan areas
      const areas: number[] = [];
      let tot = 0;
      for (let i = 1; i < wp.length - 1; i++) {
        const ar = len3(cross(sub(wp[i], wp[0]), sub(wp[i + 1], wp[0]))) * 0.5;
        areas.push(ar); tot += ar;
      }
      const dw = o.w ?? 0.34, dl = o.l ?? 0.7;
      const cnt = Math.round((tot * (o.cov ?? 2.4) * quality) / (0.55 * dw * dl)) + 2;
      const dirW = Wn(o.dir ?? [1, 0, 0]);
      for (let k = 0; k < cnt; k++) {
        let r = rng.f() * tot, i = 0;
        while (i < areas.length - 1 && r > areas[i]) { r -= areas[i]; i++; }
        let u = rng.f(), v = rng.f();
        if (u + v > 1) { u = 1 - u; v = 1 - v; }
        const a = wp[0], b = wp[i + 1], c = wp[i + 2];
        const q: V3 = [a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v, a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v];
        const pos = add3(q, mul3(wn, 0.03 + rng.f() * 0.04));
        const brush = o.brushes ? rng.wpick(o.brushes) : rng.wpick([[0.5, BR.BROAD], [0.3, BR.FLAT], [0.2, BR.DRY]]);
        const col = jitterColour(colour, rng, 0.07);
        S.house.add(pos, dirW, wn, dw, dl, brush, col, o.acc ?? acc(), o.emit ? F.EMIT : 0, 1, o.emit ?? 0);
      }
    }
    const len3 = (a: V3) => Math.hypot(a[0], a[1], a[2]);
    // walls
    const plaster = hex(0xf3e8cf);
    const zf = 3.2, zb = -3.2;
    const frontPoly: V3[] = [[-2.7, 0, zf], [2.7, 0, zf], [2.7, 3.1, zf], [-0.3, 7.4, zf], [-2.7, 2.2, zf]];
    face(frontPoly, plaster, { w: 0.4, l: 0.8, dir: [1, 0.1, 0] });
    face([[2.7, 0, zb], [-2.7, 0, zb], [-2.7, 2.2, zb], [-0.3, 7.4, zb], [2.7, 3.1, zb]], plaster, { w: 0.4, l: 0.8 });
    face([[2.7, 0, zf], [2.7, 0, zb], [2.7, 3.1, zb], [2.7, 3.1, zf]], hex(0xe9dcc0), { w: 0.4, l: 0.8 });
    // stone base
    face([[-2.7, 0, zf + 0.02], [2.7, 0, zf + 0.02], [2.7, 0.55, zf + 0.02], [-2.7, 0.55, zf + 0.02]], hex(0xa6a3a0), { w: 0.28, l: 0.5, cov: 3, brushes: [[0.6, BR.LEAF], [0.4, BR.FLAT]] });
    // timber band
    face([[-2.7, 2.15, zf + 0.04], [2.7, 2.15, zf + 0.04], [2.7, 2.4, zf + 0.04], [-2.7, 2.4, zf + 0.04]], hex(0xc89a4c), { w: 0.14, l: 0.7, brushes: [[1, BR.FLAT]], cov: 3 });
    // roof: a long slope to the ground on the left, a shorter one on the right
    const roofCol = hex(0xc07c3a);
    const rz = 3.75;
    const left: V3[] = [[-0.3, 7.5, rz], [-0.3, 7.5, -rz], [-3.7, 0.2, -rz], [-3.7, 0.2, rz]];
    const right: V3[] = [[-0.3, 7.5, -rz], [-0.3, 7.5, rz], [3.2, 2.45, rz], [3.2, 2.45, -rz]];
    const ld = norm([-3.4, -7.3, 0]), rd = norm([3.5, -5.05, 0]);
    face(left, roofCol, { w: 0.3, l: 0.95, dir: ld, brushes: [[0.45, BR.FLAT], [0.25, BR.BROAD], [0.2, BR.DRY], [0.1, BR.LEAF]], cov: 3.2 });
    face(right, hex(0xb26f33), { w: 0.3, l: 0.95, dir: rd, brushes: [[0.45, BR.FLAT], [0.25, BR.BROAD], [0.2, BR.DRY], [0.1, BR.LEAF]], cov: 3.2 });
    // leaves on the roof
    for (let i = 0; i < 70 * quality; i++) {
      const sd = rng.chance(0.6);
      const u = rng.f(), v = rng.f();
      const P = sd ? left : right;
      const q: V3 = [lerp(lerp(P[0][0], P[3][0], u), lerp(P[1][0], P[2][0], u), v), lerp(lerp(P[0][1], P[3][1], u), lerp(P[1][1], P[2][1], u), v), lerp(lerp(P[0][2], P[3][2], u), lerp(P[1][2], P[2][2], u), v)];
      const n = faceNormal(sd ? left : right);
      S.house.add(add3(W(q), mul3(Wn(n), 0.06)), Wn(sd ? ld : rd), Wn(n), 0.28, 0.4, BR.LEAF, autumn(rng.r(0.1, 0.7)), acc(), 0, 1);
    }
    // gable roof edge boards, chimney
    face([[-0.3, 7.5, zf + 0.5], [-0.3, 7.5, zf + 0.0], [-3.7, 0.2, zf + 0.0], [-3.7, 0.2, zf + 0.5]].slice(0, 4) as V3[], hex(0x6b4524), { w: 0.14, l: 0.9, dir: ld, cov: 1.2 });
    const chim: V3[][] = [
      [[1.0, 4.2, 0.4], [1.9, 4.2, 0.4], [1.9, 8.3, 0.4], [1.0, 8.3, 0.4]],
      [[1.9, 4.2, 0.4], [1.9, 4.2, -0.5], [1.9, 8.3, -0.5], [1.9, 8.3, 0.4]],
      [[1.0, 4.2, -0.5], [1.0, 4.2, 0.4], [1.0, 8.3, 0.4], [1.0, 8.3, -0.5]],
      [[1.0, 8.3, 0.4], [1.9, 8.3, 0.4], [1.9, 8.3, -0.5], [1.0, 8.3, -0.5]],
    ];
    chim.forEach((p, i) => face(p, i === 3 ? hex(0x4a3a30) : hex(0xb9a58a), { w: 0.22, l: 0.4, brushes: [[0.6, BR.FLAT], [0.4, BR.LEAF]], cov: 3 }));
    // windows (they glow), door
    const glass = hex(0x2d3558);
    const win = (cx: number, cy2: number, w: number, h: number) => {
      face([[cx - w / 2 - 0.06, cy2 - h / 2 - 0.06, zf + 0.05], [cx + w / 2 + 0.06, cy2 - h / 2 - 0.06, zf + 0.05], [cx + w / 2 + 0.06, cy2 + h / 2 + 0.06, zf + 0.05], [cx - w / 2 - 0.06, cy2 + h / 2 + 0.06, zf + 0.05]], hex(0x5a3a22), { w: 0.1, l: 0.3, cov: 2 });
      face([[cx - w / 2, cy2 - h / 2, zf + 0.09], [cx + w / 2, cy2 - h / 2, zf + 0.09], [cx + w / 2, cy2 + h / 2, zf + 0.09], [cx - w / 2, cy2 + h / 2, zf + 0.09]], hex(0xffb455), { w: 0.2, l: 0.3, cov: 3, emit: 0.55, brushes: [[0.6, BR.BROAD], [0.4, BR.FLAT]] });
      face([[cx - w / 2, cy2 + h * 0.1, zf + 0.1], [cx + w / 2, cy2 + h * 0.1, zf + 0.1], [cx + w / 2, cy2 + h / 2, zf + 0.1], [cx - w / 2, cy2 + h / 2, zf + 0.1]], glass, { w: 0.14, l: 0.25, cov: 2.4, brushes: [[1, BR.FLAT]] });
      // a halo of window light
      for (let g = 0; g < 3; g++) S.glints.add(W([cx, cy2, zf + 0.3]), UP, UP, w * 2.4, h * 2.2, BR.GLAZE, [0.22, 0.12, 0.04], 0, F.EMIT, 1, 0.2);
    };
    win(1.35, 1.65, 0.7, 0.9);
    win(-0.2, 1.65, 0.6, 0.9);
    win(0.0, 4.8, 0.62, 1.25);
    face([[-2.35, 0, zf + 0.06], [-1.35, 0, zf + 0.06], [-1.35, 2.0, zf + 0.06], [-2.35, 2.0, zf + 0.06]], hex(0x8a5330), { w: 0.18, l: 0.8, dir: UP, brushes: [[0.6, BR.FLAT], [0.4, BR.DRY]], cov: 3 });
    // doorstep and fence
    face([[-2.6, 0.05, zf + 1.0], [-1.1, 0.05, zf + 1.0], [-1.1, 0.05, zf], [-2.6, 0.05, zf]], hex(0xb5b1a2), { w: 0.4, l: 0.6, flip: true, cov: 3, brushes: [[0.5, BR.FLAT], [0.5, BR.LEAF]] });
    for (let i = 0; i < 11; i++) {
      const lx = 3.2 + i * 1.0 * 0.9, lz = zf + 3.0 - i * 0.2;
      const base = W([lx, 0, lz]);
      base[1] = T.height(base[0], base[2]);
      for (let k = 0; k < 7; k++) S.house.add([base[0] + rng.g() * 0.03, base[1] + 0.2 + k * 0.17, base[2] + rng.g() * 0.03], UP, Wn([0, 0, 1]), 0.11, 0.55, BR.FLAT, jitterColour(hex(0xb28a56), rng, 0.1), acc(), 0, 1);
      if (i < 10) for (let q = 0; q < 2; q++) {
        const nx = W([3.2 + (i + 1) * 0.9, 0, zf + 3.0 - (i + 1) * 0.2]);
        for (let k = 0; k < 5; k++) {
          const t2 = (k + 0.5) / 5;
          S.house.add([lerp(base[0], nx[0], t2), base[1] + 0.45 + q * 0.4, lerp(base[2], nx[2], t2)], norm([nx[0] - base[0], 0, nx[2] - base[2]]), Wn([0, 0, 1]), 0.09, 0.4, BR.FLAT, jitterColour(hex(0xa07a4a), rng, 0.1), acc(), 0, 1);
        }
      }
    }
    colliders.push({ x: W([0, 0, 1.6])[0], z: W([0, 0, 1.6])[2], r: 3.4 }, { x: W([0, 0, -1.2])[0], z: W([0, 0, -1.2])[2], r: 3.4 }, { x: W([0, 0, -3.5])[0], z: W([0, 0, -3.5])[2], r: 3 });
    // stones at the foot, a pile of wood
    for (let i = 0; i < 6; i++) { const p = W([rng.r(-3.5, 3.5), 0, zf + rng.r(-0.2, 0.8)]); addRock(p[0], p[2], rng.r(0.25, 0.45), 0.5); }
    // tree-trimmed shrub: the small orange tree by the door
    addBush(W([3.9, 0, 2.2])[0], W([3.9, 0, 2.2])[2], 1.3, 0.7);
    addBush(W([-3.8, 0, 3.4])[0], W([-3.8, 0, 3.4])[2], 1.1, 0.55);
    // smoke from the chimney: soft strokes rising
    for (let i = 0; i < 14; i++) {
      const t = i / 13;
      S.mist.add(W([1.45 + t * 2.4 + rng.g() * 0.2, 8.6 + t * 6, 0 + rng.g() * 0.2]), [0.3, 1, 0.1], UP, 0.8 + t * 2.2, 1.3 + t * 2.6, BR.GLAZE, [0.92, 0.88, 0.88], 0, F.EMIT, 1, 0.1);
    }
  }
  progress?.('Дом построен');

  // ---------------------------------------------------------------- crows
  function crow(x: number, z: number, yaw: number) {
    const y = T.height(x, z);
    const f: V3 = [Math.cos(yaw), 0, Math.sin(yaw)];
    const side: V3 = [-Math.sin(yaw), 0, Math.cos(yaw)];
    const body = hex(0x4b5494), n = norm([0.2, 1, 0.1]);
    const P = (a: number, b: number, c2: number): V3 => [x + f[0] * a + side[0] * c2, y + b, z + f[2] * a + side[2] * c2];
    const col = (v = 0): V3 => jitterColour(lerp3(body, [0.2, 0.2, 0.35], v), rng, 0.1);
    for (let i = 0; i < 4; i++) S.props.add(P(0, 0.3, rng.g() * 0.02), norm(add3(f, [0, 0.35, 0])), n, 0.2, 0.42, BR.BLOT, col(), acc(), 0, 1);
    for (let i = 0; i < 2; i++) S.props.add(P(0.24, 0.45, 0), norm(add3(f, [0, 0.6, 0])), n, 0.14, 0.2, BR.BLOT, col(), acc(), 0, 1);
    S.props.add(P(0.38, 0.46, 0), f, n, 0.07, 0.2, BR.POINT, hex(0x1b1a22), 0, 0, 1);
    S.props.add(P(-0.3, 0.26, 0), norm(add3(mul3(f, -1), [0, -0.2, 0])), n, 0.1, 0.4, BR.POINT, col(0.4), 0, 0, 1);
    for (const sg of [-1, 1]) S.props.add(P(-0.04, 0.34, sg * 0.1), norm(add3(mul3(f, -1), [0, -0.1, 0])), n, 0.12, 0.38, BR.FLAT, col(0.2), acc(), 0, 1);
    for (const sg of [-1, 1]) S.props.add(P(0.02, 0.1, sg * 0.05), UP, n, 0.025, 0.2, BR.POINT, hex(0x1b1a22), 0, 0, 1);
    colliders.push({ x, z, r: 0.25 });
  }
  crow(-1.6, 47.0, 0.6); crow(0.2, 44.5, 2.3); crow(-0.8, 41.2, -1.1); crow(3.2, 29.0, 3.5); crow(-4.4, 20.5, 0.2);

  // ---------------------------------------------------------------- the pond
  const waterGeo = new THREE.CircleGeometry(POND.r * 1.25, 56);
  waterGeo.rotateX(-Math.PI / 2);
  waterGeo.translate(POND.x, T.waterY, POND.z);
  waterGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Array(waterGeo.getAttribute('position').count * 3).fill(0).map((_, i) => [0.42, 0.4, 0.5][i % 3]), 3));
  const waterReflect = [hex(0x5b3a3a), hex(0x7a4a3a), hex(0xe69a3a), hex(0xf5d77a), hex(0x6b86a8), hex(0x8a6a60), hex(0xf2b457)];
  for (let i = 0; i < Math.round(2600 * quality); i++) {
    const a = rng.f() * Math.PI * 2, r = POND.r * 1.2 * Math.sqrt(rng.f());
    const x = POND.x + Math.cos(a) * r, z = POND.z + Math.sin(a) * r;
    if (T.depth(x, z) < 0.12) continue;
    const mid = 1 - clamp(r / (POND.r * 1.2), 0, 1);
    const pick = rng.wpick<V3>([[0.3, waterReflect[0]], [0.12, waterReflect[1]], [0.18 + mid * 0.1, waterReflect[2]], [0.15 + mid * 0.1, waterReflect[3]], [0.15, waterReflect[4]], [0.1, waterReflect[5]]]);
    S.water.add([x, T.waterY + 0.03 + rng.f() * 0.05, z], [1, 0, rng.g() * 0.08], UP, rng.gr(0.4, 0.12, 0.15, 0.9), rng.gr(2.4, 0.8, 0.8, 5), rng.wpick([[0.5, BR.FLAT], [0.3, BR.BROAD], [0.2, BR.DRY]]), jitterColour(pick, rng, 0.12), acc(), F.LIE, 1);
  }
  for (let i = 0; i < Math.round(240 * quality); i++) {
    const a = rng.f() * Math.PI * 2, r = POND.r * 1.1 * Math.sqrt(rng.f());
    const x = POND.x + Math.cos(a) * r, z = POND.z + Math.sin(a) * r;
    if (T.depth(x, z) < 0.15) continue;
    S.glints.add([x, T.waterY + 0.12, z], [1, 0, rng.g() * 0.1], UP, 0.07, rng.gr(1.3, 0.5, 0.4, 3), BR.FLAT, [1.0, 0.82, 0.45], 0, F.EMIT | F.LIE, 1, 0.55 + rng.f() * 0.7);
  }

  // ---------------------------------------------------------------- sky and light in the air
  for (let i = 0; i < 2600; i++) {
    const a = rng.f() * Math.PI * 2, e = Math.asin(Math.pow(rng.f(), 0.8) * 0.97 - 0.05);
    const d: V3 = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
    const tg = norm(cross(UP, d));
    const k = rng.f();
    S.sky.add(mul3(d, 900), k < 0.18 ? norm(add3(tg, mul3(UP, 0.3))) : tg, d, rng.gr(130, 40, 60, 280), rng.gr(280, 80, 100, 600), rng.wpick([[0.55, BR.GLAZE], [0.3, BR.BROAD], [0.15, BR.DRY]]), jitterColour([1, 1, 1], rng, 0.06), acc(), F.SKY, 1);
  }
  for (let i = 0; i < 7000; i++) {
    const a = rng.f() * Math.PI * 2, e = Math.asin(Math.pow(rng.f(), 0.9) * 0.97 - 0.05);
    const d: V3 = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
    const tg = norm(cross(UP, d));
    S.sky.add(mul3(d, 900), tg, d, rng.gr(55, 18, 22, 120), rng.gr(110, 40, 40, 260), rng.wpick([[0.35, BR.GLAZE], [0.35, BR.BROAD], [0.3, BR.BLOT]]), jitterColour([1, 1, 1], rng, 0.07), acc(), F.SKY, 1);
  }
  // shafts of low sun between the trunks
  const lightDir: V3 = [-SUN_DIR.x, -SUN_DIR.y, -SUN_DIR.z];
  for (let i = 0; i < Math.round(260 * quality); i++) {
    const [x, z] = pathPoint(34);
    const y = T.height(x, z) + rng.r(6, 12);
    S.shafts.add([x, y, z], lightDir, UP, rng.gr(1.6, 0.6, 0.6, 4), rng.gr(24, 6, 12, 40), BR.GLAZE, [0.2, 0.15, 0.06], 0, F.EMIT | F.SHAFT, 1, 1.2);
  }
  // ground mist and haze lying low among the trunks
  for (let i = 0; i < Math.round(480 * quality); i++) {
    const [x, z] = pathPoint(48);
    const y = T.height(x, z) + rng.r(0.4, 4.5);
    S.mist.add([x, y, z], [rng.g(), 0, rng.g()], UP, rng.gr(15, 5, 6, 32), rng.gr(10, 3, 4, 20), BR.GLAZE, jitterColour([0.9, 0.84, 0.9], rng, 0.06), 0, F.EMIT | F.MIST, 1, 0.15);
  }
  progress?.('Свет расставлен');

  // ---------------------------------------------------------------- golden leaves to find
  const pickups: Pickup[] = [];
  const pickMat = dabMaterial(shared, { additive: true, minPx: [3, 5], maxPx: [200, 700] });
  const pickSpots: [number, number][] = [];
  for (const [s, off] of [[0.8, 1.3], [1.9, -1.8], [3.0, 1.5], [4.1, -1.2], [5.1, 1.6], [6.2, -1.5], [7.3, 1.4], [8.6, -1.2]] as [number, number][]) {
    const i = Math.floor(s), k = s - i;
    const px = lerp(PATH[i][0], PATH[i + 1][0], k), pz = lerp(PATH[i][1], PATH[i + 1][1], k);
    const pi = pathInfo(px, pz);
    pickSpots.push([px - pi.dz * off * 2, pz + pi.dx * off * 2]);
  }
  pickSpots.push([POND.x + POND.r * 0.95, POND.z + 4], [COTTAGE.x + 9, COTTAGE.z - 12], [-46, -30], [30, 12]);
  for (const [px, pz] of pickSpots) {
    const set = new DabSet(32, 1);
    const g: V3 = [1.0, 0.78, 0.22];
    set.add([0, 0, 0], UP, UP, 0.5, 0.75, BR.LEAF, g, 0, F.EMIT, 1, 2.4);
    set.add([0, 0, 0], UP, UP, 1.6, 1.6, BR.GLAZE, [0.35, 0.22, 0.05], 0, F.EMIT, 1, 0.6);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      set.add([0, 0, 0], [Math.cos(a), Math.sin(a), 0.2], UP, 0.1, 1.3, BR.POINT, [1.0, 0.85, 0.4], 0, F.EMIT | F.BASE, 1, 1.0);
    }
    set.add([0, 0, 0], UP, UP, 0.7, 12, BR.GLAZE, [0.3, 0.2, 0.05], 0, F.EMIT | F.BASE, 1, 0.3);
    const mesh = set.mesh(pickMat, 5);
    const y = Math.max(T.height(px, pz), T.waterY) + 1.0;
    mesh.position.set(px, y, pz);
    pickups.push({ x: px, y, z: pz, mesh, taken: false, phase: rng.f() * 6 });
  }

  // ---------------------------------------------------------------- falling leaves and motes
  const fallMat = dabMaterial(shared, { fall: true, minPx: [4, 6], maxPx: [200, 300], lod: [70, 30, 66, 0.5] });
  const fallSet = new DabSet(2400, 5);
  for (let i = 0; i < Math.round(1500 * quality); i++) {
    fallSet.add([rng.f(), rng.f(), rng.f()], UP, UP, rng.gr(0.2, 0.05, 0.1, 0.4), rng.gr(0.26, 0.06, 0.12, 0.5), rng.wpick([[0.6, BR.LEAF], [0.2, BR.BLOT], [0.2, BR.POINT]]), jitterColour(autumn(rng.r(0, 0.85)), rng, 0.1), acc(), 0, 1, rng.r(0.6, 1.5));
  }
  const winSet = new DabSet(6000, 9);
  for (let i = 0; i < 4500; i++) winSet.add([rng.f(), rng.f(), rng.f()], UP, UP, rng.gr(0.3, 0.08, 0.15, 0.6), rng.gr(0.4, 0.1, 0.2, 0.8), rng.wpick([[0.7, BR.LEAF], [0.3, BR.BLOT]]), jitterColour(autumn(rng.r(0, 1)), rng, 0.1), acc(), 0, 1, rng.r(0.8, 2.2));
  const winLeaves = winSet.mesh(fallMat, 3);
  winLeaves.visible = false;
  const moteMat = dabMaterial(shared, { fall: true, additive: true, minPx: [2, 3], maxPx: [40, 60], lod: [50, 20, 48, 0.5] });
  const moteSet = new DabSet(1000, 3);
  for (let i = 0; i < Math.round(700 * quality); i++) moteSet.add([rng.f(), rng.f(), rng.f()], UP, UP, 0.07, 0.08, BR.GLAZE, [0.9, 0.7, 0.3], 0, F.EMIT, 1, 0.9, rng.r(0.04, 0.12));
  progress?.('Лист падает');

  // ---------------------------------------------------------------- assemble
  const materials: THREE.ShaderMaterial[] = [];
  const mat = (o: Parameters<typeof dabMaterial>[1]) => { const m = dabMaterial(shared, o); materials.push(m); return m; };
  const group = new THREE.Group();
  const skyGroup = new THREE.Group();
  let total = 0;
  const addSet = (set: DabSet, m: THREE.ShaderMaterial, order: number, target = group) => {
    if (!set.n) return;
    total += set.n;
    const mesh = set.mesh(m, order);
    target.add(mesh);
  };
  addSet(S.sky, mat({ sky: true, minPx: [8, 14], maxPx: [900, 1400] }), -10, skyGroup);
  const sunMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sunMaterial(shared));
  sunMesh.frustumCulled = false;
  sunMesh.renderOrder = -9;
  skyGroup.add(sunMesh);

  // underpainting
  const terrainMesh = new THREE.Mesh(T.mesh(), underMaterial(shared, { uv: [1, 1], albedo: 0.9 }));
  const trunkMesh = new THREE.Mesh(trunkB.build(), underMaterial(shared, { uv: [1, 1], albedo: 0.85 }));
  const rockMesh = new THREE.Mesh(rockB.build(), underMaterial(shared, { uv: [1, 1], albedo: 0.9 }));
  const houseMesh = new THREE.Mesh(houseB.build(), underMaterial(shared, { uv: [1, 1], albedo: 0.95 }));
  const waterMesh = new THREE.Mesh(waterGeo, underMaterial(shared, { water: true, uv: [1, 1], albedo: 1 }));
  for (const m of [terrainMesh, trunkMesh, rockMesh, houseMesh, waterMesh]) { m.frustumCulled = false; group.add(m); }
  for (const m of [terrainMesh, trunkMesh, rockMesh, houseMesh, waterMesh]) materials.push(m.material as THREE.ShaderMaterial);

  const near = (lod: [number, number, number, number], minPx: [number, number], maxPx: [number, number] = [600, 900]) => mat({ lod, minPx, maxPx });
  addSet(S.gA, near([1e5, 1e5, 1e5 + 1, 1], [12, 18], [1500, 1500]), 0);
  addSet(S.gB, near([75, 28, 70, 0.35], [8, 13], [900, 900]), 0);
  addSet(S.gC, near([30, 10, 28, 0.3], [5, 9], [500, 500]), 0);
  addSet(S.gD, near([16, 5, 15, 0.25], [4, 6], [300, 300]), 0);
  addSet(S.masses, near([1e5, 1e5, 1e5 + 1, 1], [14, 16], [900, 900]), 0);
  addSet(S.trunks, near([420, 90, 330, 0.35], [5, 10], [500, 900]), 0);
  addSet(S.leaves, near([340, 60, 280, 0.3], [9, 12], [500, 700]), 0);
  addSet(S.rocks, near([300, 80, 250, 0.4], [5, 8]), 0);
  addSet(S.house, near([1e5, 1e5, 1e5 + 1, 1], [4, 6]), 0);
  addSet(S.props, near([200, 60, 180, 0.4], [4, 6]), 0);
  addSet(S.grass, near([42, 15, 40, 0.22], [3, 8], [200, 400]), 0);
  addSet(S.water, near([240, 120, 230, 0.4], [6, 10], [900, 900]), 1);
  addSet(S.glints, mat({ additive: true, minPx: [3, 6], maxPx: [300, 500] }), 4);
  addSet(S.shafts, mat({ additive: true, minPx: [4, 20], maxPx: [900, 2200] }), 6);
  addSet(S.mist, mat({ blend: true, minPx: [10, 12], maxPx: [2500, 2500] }), 7);
  const fallMesh = fallSet.mesh(fallMat, 2);
  const moteMesh = moteSet.mesh(moteMat, 8);
  total += fallSet.n + moteSet.n;
  group.add(fallMesh, moteMesh, winLeaves);
  materials.push(fallMat, moteMat, pickMat);
  for (const p of pickups) group.add(p.mesh);

  // the shadow scene: only the still, solid world
  const shadowScene = new THREE.Scene();
  const proxyMesh = new THREE.Mesh(proxyB.build());
  for (const m of [terrainMesh, trunkMesh, rockMesh, houseMesh, proxyMesh]) {
    const c = new THREE.Mesh(m.geometry);
    c.frustumCulled = false;
    shadowScene.add(c);
  }
  return {
    group, skyGroup, shadowScene, terrain: T, colliders, pickups, winLeaves, dabs: total, materials,
    dispose() {
      for (const o of [group, skyGroup, shadowScene]) o.traverse((n: any) => { if (n.geometry) n.geometry.dispose(); if (n.material && n.material.dispose && o !== shadowScene) n.material.dispose(); });
    },
  };
}
