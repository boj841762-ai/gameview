import * as THREE from 'three';

export const RECEIVER = {
  terrain: 1, pine: 2, cabin: 3, cabinInside: 4, cabinCeiling: 5,
  body: 6, cloak: 7, hat: 8, decor: 9, water: 10, range: 14,
};

export function paintReceiver(material, id) {
  Object.assign(material, {
    stencilWrite: true, stencilRef: id, stencilFunc: THREE.AlwaysStencilFunc,
    stencilZPass: THREE.ReplaceStencilOp,
  });
}

export function paintOn(material, id, { terrain = false, keepGrazing = false } = {}) {
  Object.assign(material, {
    stencilWrite: true, stencilRef: id, stencilWriteMask: 0,
    stencilFunc: THREE.EqualStencilFunc,
  });
  material.defines.PAINT_SURFACE = 1;
  if (terrain) material.defines.PAINT_TERRAIN = 1;
  if (keepGrazing) material.defines.PAINT_GRAZING = 1;
}

export function boundFreeBrush(material) {
  if (material?.uniforms?.uMinPx && !material.defines.PAINT_SURFACE) material.defines.PAINT_FREE = 1;
}

export function supportFigure(figure) {
  const { man, hat, cloakMesh, dabs } = figure;
  for (const mesh of man.meshes) if (mesh.visible) paintReceiver(mesh.material, RECEIVER.body);
  paintReceiver(hat.material, RECEIVER.hat);
  paintReceiver(cloakMesh.material, RECEIVER.cloak);
  dabs.traverse(object => {
    const id = RECEIVER[object.userData.paintSurface];
    if (id !== undefined) paintOn(object.material, id);
  });
}

const PINE_SIDES = 12;
const PINE_STEP = Math.PI * 2 / PINE_SIDES;
const tierCount = tree => tree.full ? 14 : 6;
const tierHeight = (ring, count) => ring === 0 ? 0 : 0.08 + 0.92 * ring / count;
const tierWidth = (r, ring, count) => ring === count ? 0.014
  : r * Math.pow(1 - ring / count, 0.78) * (ring === 0 ? 0.85 : 1.0);
const drift = (h, lean, curl, up) => h * (lean * up + curl * up ** 3);
const pinePhase = tree => {
  const s = Math.sin(tree.x * 12.9898 + tree.z * 78.233) * 43758.5453;
  return (s - Math.floor(s)) * Math.PI * 2;
};
// Branch-skeleton radius: whorled branch shelves, azimuthal lobes, and a wind-pressed side.
// This replaces the smooth cone silhouette with an irregular spruce crown.
function pineRadius(tree, up, angle) {
  const count = tierCount(tree);
  const lo = Math.min(count - 1, Math.max(0, Math.floor(count * (up - 0.08) / 0.92)));
  const hi = lo + 1;
  const low = tierHeight(lo, count), high = tierHeight(hi, count);
  const f = THREE.MathUtils.clamp((up - low) / (high - low), 0, 1);
  const base = THREE.MathUtils.lerp(tierWidth(tree.r, lo, count), tierWidth(tree.r, hi, count), f);
  const phase = pinePhase(tree);
  const ru = up * count;
  const whorlDist = Math.abs(ru - Math.round(ru));
  const whorl = Math.exp(-whorlDist * whorlDist * 7.0) * 0.13;
  const lobe = 0.14 * Math.sin(angle * 5 + phase + up * 7.0)
    + 0.08 * Math.sin(angle * 9 - phase * 1.7 - up * 4.0)
    + 0.05 * Math.sin(angle * 3 - phase + up * 11.0);
  const leanAngle = Math.atan2(tree.lean[1], tree.lean[0]);
  const windPress = 1 - 0.07 * Math.max(0, Math.cos(angle - leanAngle));
  return Math.max(0.02, base * THREE.MathUtils.clamp(1 + whorl + lobe, 0.74, 1.30) * windPress);
}

export function pineSurfaceAt(tree, y, angle, out, normal) {
  const { x, z, h, lean, curl } = tree;
  const count = tierCount(tree);
  const up = THREE.MathUtils.clamp((y - tree.y) / h, 0, 1);
  const lo = Math.min(count - 1, Math.max(0, Math.floor(count * (up - 0.08) / 0.92)));
  const hi = lo + 1;
  const f = THREE.MathUtils.clamp((up - tierHeight(lo, count)) / (tierHeight(hi, count) - tierHeight(lo, count)), 0, 1);
  const mix = THREE.MathUtils.lerp;
  const sector = THREE.MathUtils.euclideanModulo(angle - (x + z) * 0.13, PINE_STEP) - PINE_STEP * 0.5;
  const side = Math.cos(PINE_STEP * 0.5);
  // Interpolate the triangulated receiver's own ring/sector radii so anchors stay on its surface.
  const a0 = angle - (sector + PINE_STEP * 0.5), a1 = a0 + PINE_STEP, sF = (sector + PINE_STEP * 0.5) / PINE_STEP;
  const rLo = THREE.MathUtils.lerp(pineRadius(tree, lo / count, a0), pineRadius(tree, lo / count, a1), sF);
  const rHi = THREE.MathUtils.lerp(pineRadius(tree, hi / count, a0), pineRadius(tree, hi / count, a1), sF);
  const radius = THREE.MathUtils.lerp(rLo, rHi, f) * side / Math.cos(sector);
  const x0 = drift(h, lean[0], curl[0], lo / count), x1 = drift(h, lean[0], curl[0], hi / count);
  const z0 = drift(h, lean[1], curl[1], lo / count), z1 = drift(h, lean[1], curl[1], hi / count);
  if (normal) {
    const nx = Math.cos(angle - sector), nz = Math.sin(angle - sector);
    const slope = ((rHi - rLo) * side + (x1 - x0) * nx + (z1 - z0) * nz) / Math.max(0.001, (tierHeight(hi, count) - tierHeight(lo, count)) * h);
    normal.set(nx, -slope, nz).normalize();
  }
  return out.set(
    x + mix(x0, x1, f) + Math.cos(angle) * radius,
    tree.y + up * h,
    z + mix(z0, z1, f) + Math.sin(angle) * radius,
  );
}

export function pineEnvelope(trees) {
  const sides = PINE_SIDES;
  const position = [], index = [];
  for (const tree of trees) {
    const { x, y, z, h, lean, curl } = tree;
    const count = tierCount(tree);
    const base = position.length / 3;
    const phase = (x + z) * 0.13;
    for (let ring = 0; ring <= count; ring++) {
      const up = ring / count;
      const t = tierHeight(ring, count);
      const cx = x + drift(h, lean[0], curl[0], up);
      const cz = z + drift(h, lean[1], curl[1], up);
      for (let s = 0; s < sides; s++) {
        const a = s * PINE_STEP + phase;
        const wide = pineRadius(tree, up, a);
        position.push(cx + Math.cos(a) * wide, y + h * t, cz + Math.sin(a) * wide);
        if (ring === count) continue;
        const i = base + ring * sides + s;
        const j = base + ring * sides + (s + 1) % sides;
        index.push(i, i + sides, j, j, i + sides, j + sides);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}