// The wanderer: a cloaked figure painted in dabs, legs that swing from the hip, a cloak that trails, a lantern.
import * as THREE from 'three';
import { BR } from './brushes';
import { DabSet, F } from './dabs';
import { dabMaterial, Shared } from './shaders';
import { hex, jitterColour, norm, Rng, V3 } from './util';

export function buildFigure(shared: Shared) {
  const rng = new Rng(4242);
  const set = new DabSet(1024, 777);
  const glow = new DabSet(32, 5);
  const UP: V3 = [0, 1, 0];
  const cloakCols = [hex(0x4a7bb4), hex(0x3f6ca2), hex(0x5a8cc4), hex(0x365d92)];
  const acc = () => rng.gr(0.05, 0.3, -0.6, 0.8);

  // the cloak: a cone of long strokes
  for (let i = 0; i < 300; i++) {
    const th = rng.f() * Math.PI * 2, y = 0.14 + Math.pow(rng.f(), 0.9) * 1.2;
    const r = 0.37 - ((y - 0.14) / 1.2) * 0.2 + (y < 0.4 ? 0.04 : 0);
    const n: V3 = norm([Math.cos(th), 0.25, Math.sin(th)]);
    set.add([Math.cos(th) * r, y, Math.sin(th) * r], norm([rng.g() * 0.1, -1, rng.g() * 0.1 - 0.05]), n, 0.13, 0.5, rng.wpick([[0.45, BR.FLAT], [0.3, BR.BROAD], [0.25, BR.DRY]]), jitterColour(rng.pick(cloakCols), rng, 0.1), acc(), F.CLOAK, 1);
  }
  // a hem of warm leaves caught on it
  for (let i = 0; i < 18; i++) {
    const th = rng.f() * Math.PI * 2, y = 0.12 + rng.f() * 0.3, r = 0.43;
    set.add([Math.cos(th) * r, y, Math.sin(th) * r], [rng.g(), rng.g(), rng.g()], norm([Math.cos(th), 0.2, Math.sin(th)]), 0.1, 0.14, BR.LEAF, jitterColour(hex(0xf09030), rng, 0.15), acc(), F.CLOAK, 1);
  }
  // scarf and hood
  for (let i = 0; i < 26; i++) {
    const th = rng.f() * Math.PI * 2;
    set.add([Math.cos(th) * 0.2, 1.33 + rng.g() * 0.03, Math.sin(th) * 0.2], norm([-Math.sin(th), 0, Math.cos(th)]), norm([Math.cos(th), 0.1, Math.sin(th)]), 0.07, 0.3, BR.FLAT, jitterColour(hex(0xf0742a), rng, 0.1), acc(), 0, 1);
  }
  for (let i = 0; i < 70; i++) {
    const d = norm([rng.g(), Math.abs(rng.g()) * 0.9 + 0.1, rng.g()]);
    const p: V3 = [d[0] * 0.19, 1.52 + d[1] * 0.2, d[2] * 0.19];
    set.add(p, norm([d[0] * 0.3, -1, d[2] * 0.3]), d, 0.11, 0.2, rng.wpick([[0.5, BR.BLOT], [0.5, BR.FLAT]]), jitterColour(rng.pick(cloakCols), rng, 0.1), acc(), F.CLOAK & 0, 1);
  }
  set.add([0, 1.8, -0.02], UP, UP, 0.09, 0.3, BR.POINT, hex(0x4a7bb4), 0, 0, 1);
  for (let i = 0; i < 5; i++) set.add([rng.g() * 0.03, 1.5 + rng.g() * 0.03, 0.16], UP, [0, 0, 1], 0.1, 0.12, BR.BLOT, hex(0x2a1d26), 0, 0, 0.6);
  // arm with the lantern
  for (let i = 0; i < 12; i++) {
    const t = rng.f();
    set.add([0.27 + t * 0.12, 1.22 - t * 0.45, t * 0.22], norm([0.1, -1, 0.5]), [1, 0, 0.3], 0.08, 0.3, BR.FLAT, jitterColour(rng.pick(cloakCols), rng, 0.1), acc(), 0, 1);
  }
  // legs
  for (const [flag, sx] of [[F.LEG_A, -0.1], [F.LEG_B, 0.1]] as [number, number][]) {
    for (let i = 0; i < 16; i++) {
      const y = 0.06 + rng.f() * 0.84;
      const boot = y < 0.28;
      set.add([sx + rng.g() * 0.015, y, boot ? 0.04 : 0], boot ? norm([0, -0.4, 1]) : [0, -1, 0], [0, 0, 1], boot ? 0.1 : 0.08, boot ? 0.2 : 0.4, rng.pick([BR.FLAT, BR.BLOT]), jitterColour(boot ? hex(0x4a3224) : hex(0x6e5a44), rng, 0.1), 0, flag, 1);
    }
  }
  // lantern
  const LX = 0.4, LY = 0.72, LZ = 0.22;
  for (let i = 0; i < 6; i++) set.add([LX + rng.g() * 0.015, LY + 0.1 + rng.g() * 0.04, LZ + rng.g() * 0.015], UP, [0, 1, 0], 0.07, 0.16, BR.FLAT, hex(0x3a2a20), 0, 0, 1);
  for (let i = 0; i < 8; i++) set.add([LX + rng.g() * 0.02, LY + rng.g() * 0.03, LZ + rng.g() * 0.02], [rng.g(), 1, rng.g()], [0, 0, 1], 0.09, 0.12, BR.BLOT, [1.0, 0.72, 0.3], 0, F.EMIT, 1, 1.4);
  glow.add([LX, LY, LZ], UP, UP, 0.9, 0.9, BR.GLAZE, [0.4, 0.22, 0.06], 0, F.EMIT, 1, 0.3);
  glow.add([LX, LY, LZ], UP, UP, 2.0, 2.0, BR.GLAZE, [0.18, 0.1, 0.03], 0, F.EMIT, 1, 0.2);

  const mat = dabMaterial(shared, { minPx: [3, 5], maxPx: [200, 300] });
  const glowMat = dabMaterial(shared, { additive: true, minPx: [4, 6], maxPx: [300, 300] });
  const group = new THREE.Group();
  const body = set.mesh(mat, 3);
  const halo = glow.mesh(glowMat, 9);
  group.add(body, halo);

  // the soft glaze of his shadow on the ground
  const sh = new DabSet(8, 3);
  for (let i = 0; i < 4; i++) sh.add([rng.g() * 0.08, 0.1, rng.g() * 0.08], [0, 0, 1], UP, 0.55 + i * 0.12, 1.8 + i * 0.5, BR.GLAZE, [0.2, 0.1, 0.22], 0, F.EMIT | F.LIE, 1, 0);
  const shadowMat = dabMaterial(shared, { blend: true, minPx: [10, 14], maxPx: [900, 900] });
  const shadow = sh.mesh(shadowMat, 7);
  return { group, shadow, materials: [mat, glowMat, shadowMat], lantern: new THREE.Vector3(LX, LY, LZ), body, halo };
}
