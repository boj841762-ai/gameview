import * as THREE from 'three';

const movingBounds = new WeakMap();

function paletteScale(shared, material) {
  const id = material.uniforms.uStudioFamily.value;
  if (id < 0) return 1;
  const density = 1 + Math.max(0, shared.uStudioDensity.value[id] - 1) * 0.34;
  const data = shared.tStudioPaint.value.image.data;
  const row = id * 32;
  const edit = shared.uStudioActive.value && data[row + 30] > 0.5
    ? Math.max(1, data[row + 16], data[row + 17]) * (1 + Math.max(0, data[row + 28] - 1) * 0.26) : 1;
  return density * edit * ([3, 4, 7].includes(id) ? shared.uStudioLush.value : 1);
}

/** Split opaque, depth-writing dabs only. All their attributes and seeds stay unchanged. */
export function batchDabs(mesh, shared, { tile, padding, pixelPadding = 0, heightAt, footprint }) {
  const geometry = mesh.geometry;
  const { aPos } = geometry.attributes;
  const buckets = new Map();
  const point = new THREE.Vector3();
  for (let i = 0; i < geometry.instanceCount; i++) {
    point.fromBufferAttribute(aPos, i);
    const key = `${Math.floor(point.x / tile)}:${Math.floor(point.z / tile)}`;
    let bucket = buckets.get(key);
    if (!bucket) buckets.set(key, bucket = { indices: [], box: new THREE.Box3(), margin: 0, footprint: 0 });
    bucket.indices.push(i);
    bucket.box.expandByPoint(point);
    bucket.margin = Math.max(bucket.margin, typeof padding === 'function' ? padding(i) : padding);
    if (footprint) bucket.footprint = Math.max(bucket.footprint, footprint(i));
  }
  const group = new THREE.Group();
  group.name = mesh.name;
  const dynamic = movingBounds.get(shared) ?? [];
  if (pixelPadding) movingBounds.set(shared, dynamic);
  const entries = [];
  for (const { indices, box, margin, footprint: metres } of buckets.values()) {
    const g = new THREE.InstancedBufferGeometry();
    g.instanceCount = indices.length;
    g.setIndex(geometry.index);
    for (const [name, attr] of Object.entries(geometry.attributes)) {
      if (!attr.isInstancedBufferAttribute) {
        g.setAttribute(name, attr);
        continue;
      }
      const { array, itemSize, normalized } = attr;
      const packed = new array.constructor(indices.length * itemSize);
      for (let dst = 0; dst < indices.length; dst++) {
        const src = indices[dst] * itemSize;
        for (let k = 0; k < itemSize; k++) packed[dst * itemSize + k] = array[src + k];
      }
      g.setAttribute(name, new THREE.InstancedBufferAttribute(packed, itemSize, normalized));
    }
    box.expandByScalar(margin);
    if (heightAt) {
      // Every bilinear height sample lies between grid heights, including the patch corners.
      for (let z = Math.floor(box.min.z); z <= Math.ceil(box.max.z); z++) {
        for (let x = Math.floor(box.min.x); x <= Math.ceil(box.max.x); x++) {
          const height = heightAt(x, z);
          box.min.y = Math.min(box.min.y, height);
          box.max.y = Math.max(box.max.y, height + 0.3);
        }
      }
    }
    const sphere = g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    if (pixelPadding) entries.push({ sphere, radius: sphere.radius, metres });
    const part = new THREE.Mesh(g, mesh.material);
    part.matrixAutoUpdate = false;
    part.renderOrder = mesh.renderOrder;
    group.add(part);
  }
  if (pixelPadding) dynamic.push({ entries, material: mesh.material, pixelPadding });
  return group;
}

export function updateDabBounds(shared, eye) {
  const batches = movingBounds.get(shared);
  if (!batches) return;
  const px = shared.uPixel.value;
  for (const { entries, material, pixelPadding } of batches) {
    const scale = paletteScale(shared, material);
    for (const { sphere, radius, metres } of entries) {
      sphere.radius = radius + metres * scale + (eye.distanceTo(sphere.center) + radius) * px * pixelPadding;
    }
  }
}

export function tileGrid(geometry, material, segments, tile = 64) {
  const group = new THREE.Group();
  const { position } = geometry.attributes;
  const vertex = new THREE.Vector3();
  const original = geometry.index.array;
  for (let z = 0; z < segments; z += tile) for (let x = 0; x < segments; x += tile) {
    const endX = Math.min(x + tile, segments), endZ = Math.min(z + tile, segments);
    const width = (endX - x) * 6;
    const indices = new original.constructor(width * (endZ - z));
    const bounds = new THREE.Box3();
    for (let row = z; row < endZ; row++) {
      const start = 6 * (row * segments + x);
      indices.set(original.subarray(start, start + width), (row - z) * width);
    }
    for (let row = z; row <= endZ; row++) for (let col = x; col <= endX; col++) {
      bounds.expandByPoint(vertex.fromBufferAttribute(position, row * (segments + 1) + col));
    }
    const part = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(geometry.attributes)) part.setAttribute(name, attr);
    part.setIndex(new THREE.BufferAttribute(indices, 1));
    part.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(part, material);
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  return group;
}

export function ringIds(n, per, radius) {
  const valid = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = Math.max(Math.abs(x - n / 2) - 1, 0);
    const dy = Math.max(Math.abs(y - n / 2) - 1, 0);
    if (dx * dx + dy * dy <= radius * radius) valid.push(y * n + x);
  }
  const ids = new Float32Array(valid.length * per);
  for (let sub = 0; sub < per; sub++) for (let i = 0; i < valid.length; i++) {
    ids[sub * valid.length + i] = sub * n * n + valid[i];
  }
  return ids;
}

export function ringQuadrants(n, per, radius) {
  const half = n / 2;
  const quads = [[], [], [], []];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = Math.max(Math.abs(x - half) - 1, 0);
    const dy = Math.max(Math.abs(y - half) - 1, 0);
    if (dx * dx + dy * dy <= radius * radius) {
      const q = (x >= half ? 1 : 0) + (y >= half ? 2 : 0);
      quads[q].push(y * n + x);
    }
  }
  return quads.map((valid, q) => {
    const ids = new Float32Array(valid.length * per);
    for (let sub = 0; sub < per; sub++) for (let i = 0; i < valid.length; i++) {
      ids[sub * valid.length + i] = sub * n * n + valid[i];
    }
    return {
      ids,
      sx: q & 1 ? 0.5 : -0.5,
      sz: q & 2 ? 0.5 : -0.5,
    };
  });
}