import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ringIds, tileGrid } from './paint-batches.js';
import { RECEIVER, paintOn, paintReceiver, pineEnvelope, pineSurfaceAt } from './paint-support.js';

for (const n of [98, 192, 222]) for (const radius of [n * 0.46, n * 0.5]) {
  const ids = ringIds(n, 2, radius);
  const included = new Set(ids);
  assert.equal(included.size, ids.length);
  assert.ok(ids.length < n * n * 2);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    // If the seed square and the camera's square can touch the active disk, keep the original ID.
    const squares = new THREE.Box2(new THREE.Vector2(x - n / 2 - 1, z - n / 2 - 1), new THREE.Vector2(x - n / 2 + 1, z - n / 2 + 1));
    if (squares.distanceToPoint(new THREE.Vector2(0, 0)) <= radius) {
      assert.ok(included.has(x + z * n));
      assert.ok(included.has(x + z * n + n * n));
    }
  }
}

for (const full of [true, false]) {
  const tree = { x: 8.2, y: 24, z: -3.6, h: 7.6, r: 1.9, full, lean: [0.02, 0.017], curl: [0.073, -0.089] };
  const geometry = pineEnvelope([tree]);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  const point = new THREE.Vector3(), direction = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  for (let i = 0; i < 52; i++) {
    const angle = i * 2.41;
    pineSurfaceAt(tree, tree.y + tree.h * ((i + 0.37) / 52), angle, point);
    direction.set(Math.cos(angle), 0, Math.sin(angle));
    ray.set(point.clone().addScaledVector(direction, 5), direction.negate());
    const [hit] = ray.intersectObject(mesh);
    assert.ok(hit, 'paint anchor faces the outside of the pine');
    assert.ok(hit.point.distanceTo(point) < 0.12, 'pine paint anchor lies within receiver tolerance');
  }
  geometry.dispose();
  mesh.material.dispose();
}

const base = new THREE.ShaderMaterial();
const brush = new THREE.ShaderMaterial();
const grid = new THREE.PlaneGeometry(20, 20, 13, 13);
const tiles = tileGrid(grid, base, 13, 4);
assert.ok(tiles.children.every(tile => tile.geometry.attributes.position === grid.attributes.position));
const partition = tiles.children.flatMap(tile => Array.from(tile.geometry.index.array));
assert.deepEqual(partition.sort((a, b) => a - b), Array.from(grid.index.array).sort((a, b) => a - b));
paintReceiver(base, RECEIVER.pine);
paintOn(brush, RECEIVER.pine);
assert.equal(base.stencilRef, brush.stencilRef);
assert.equal(base.stencilZPass, THREE.ReplaceStencilOp);
assert.equal(brush.stencilFunc, THREE.EqualStencilFunc);
assert.equal(brush.stencilWriteMask, 0);
assert.equal(brush.depthTest, true);
console.log('PASS conservative ring IDs, exact terrain tiling, pine support geometry and stencil state');