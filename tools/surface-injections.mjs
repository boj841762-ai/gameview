// Wire the remixed scene materials to the receiving geometry without forking vendor/oilpaint.
export const SURFACE_FILES = new Set([
  '/src/night/main.js', '/src/world/land.js', '/src/night/land.js', '/src/night/snow.js', '/src/night/tracks.js',
  '/src/night/pines.js', '/src/night/far.js', '/src/night/kit.js', '/src/night/cabin.js', '/src/figure/figure.js',
]);

export function surfaceSource(file, source) {
  if (!SURFACE_FILES.has(file)) return source;
  let code = source;
  const patch = (from, to) => {
    if (!code.includes(from)) throw Error(`Surface anchor in ${file}: ${from.slice(0, 100)}`);
    code = code.replace(from, to);
  };
  const use = names => { code = `import { ${names} } from 'remix:support';\n${code}`; };

  if (file === '/src/night/main.js') {
    use('supportFigure, boundFreeBrush');
    patch('const frame = createFrame(renderer, shared);', `supportFigure(figure);
for (const layer of [sky.group, cabin.group, far.group, drift, lantern.glow]) {
  layer.traverse(object => boundFreeBrush(object.material));
}
const frame = createFrame(renderer, shared, { stencil: true });`);
  }
  if (file === '/src/night/land.js') {
    use('paintReceiver, RECEIVER');
    patch('  const mesh = new THREE.Mesh(geometry, material);', '  paintReceiver(material, RECEIVER.terrain);\n  const mesh = new THREE.Mesh(geometry, material);');
  }
  if (file === '/src/night/land.js' || file === '/src/world/land.js') {
    code = `import { tileGrid } from 'remix:batches';\n${code}`;
    patch('  const mesh = new THREE.Mesh(geometry, material);\n  mesh.frustumCulled = false;', '  const mesh = tileGrid(geometry, material, seg);');
  }
  if (file === '/src/night/snow.js') {
    use('paintOn, RECEIVER');
    code = `import { batchDabs } from 'remix:batches';\n${code}`;
    patch('const rings = groundRings(shared, { head: NIGHT, body: near,', `const support = material => paintOn(material, RECEIVER.terrain, { terrain: true });
  const rings = groundRings(shared, { head: NIGHT, body: near, setupMaterial: support,`);
    patch('  const group = new THREE.Group();', '  support(scattered.material);\n  const group = new THREE.Group();');
    patch('  group.add(rings.group, scattered);', '  group.add(rings.group, batchDabs(scattered, shared, { tile: 48, padding: 14, heightAt }));');
    patch('smoothstep(0.97, 0.8, Nn.y)', '1.0 - smoothstep(0.8, 0.97, Nn.y)');
    patch('  float dist = distance(P, cameraPosition);\n  float x = moonSoftAt(P, Nn);', `  float dist = distance(P, cameraPosition);
  d.alive = aData.y > 0.5 ? smoothstep(10.0, 34.0, dist) : smoothstep(120.0, 240.0, dist);
  if (d.alive < 0.004) return;
  float x = moonSoftAt(P, Nn);`);
    patch('    d.alive = smoothstep(10.0, 34.0, dist);\n    if (d.alive <= 0.0) return;\n', '');
    patch('    d.alive = smoothstep(120.0, 240.0, dist);\n    if (d.alive <= 0.0) return;\n', '');
  }
  if (file === '/src/night/tracks.js') {
    use('paintOn, RECEIVER');
    patch('  let next = 0,', '  paintOn(mesh.material, RECEIVER.terrain, { terrain: true });\n  let next = 0,');
  }
  if (file === '/src/night/pines.js') {
    use('paintReceiver, paintOn, RECEIVER, pineEnvelope, pineSurfaceAt');
    code = `import { batchDabs } from 'remix:batches';\n${code}`;
    patch('      out vec3 vWorld;\n      void main() { vWorld = position;', '      out vec3 vWorld, vN;\n      void main() { vWorld = position; vN = normal;');
    patch('      in vec3 vWorld;', '      ${NIGHT}\n      in vec3 vWorld, vN;');
    patch('      void main() { outC = vec4(hazed(vec3(0.012, 0.03, 0.045), vWorld), 1.0); }', `      void main() {
        vec3 n = normalize(vN);
        float light = moonOn(vWorld, n);
        float streak = texture(tNoise, vec2((vWorld.x + vWorld.z) * 1.4, vWorld.y * 0.45)).g;
        float frost = smoothstep(0.44, 0.84, streak + max(0.0, n.y) * 0.28);
        float cavity = 0.70 + 0.30 * clamp(n.y * 0.6 + 0.6, 0.0, 1.0);
        vec3 needles = mix(vec3(0.018, 0.044, 0.066), vec3(0.044, 0.105, 0.125), light) * cavity;
        vec3 crust = snowPaint(max(0.24, light), streak, 0.52 * auroraOn(vWorld.xz, n), 0.30);
        float ang = atan(n.x, n.z);
        float shelf = smoothstep(0.25, 0.85, sin(vWorld.y * 6.2 + sin(ang * 5.0) * 1.25) * 0.5 + 0.5);
        needles *= 0.74 + 0.38 * shelf;
        frost *= 0.55 + 0.65 * shelf * clamp(n.y * 0.7 + 0.45, 0.0, 1.0);
        vec3 c = lampOn(mix(needles, crust, frost * 0.34), mix(vec3(0.15, 0.21, 0.11), vec3(0.82), frost), vWorld, n);
        outC = vec4(hazed(c, vWorld), 1.0);
      }`);
    patch('  const pos = [], dir = [], nrm = [], data = [];', `  const pos = [], dir = [], nrm = [], plane = [], data = [];
  const surface = new THREE.Vector3(), normal = new THREE.Vector3();`);
    patch('nrm.push(...nn); data.push(rand()', 'nrm.push(...nn); plane.push(normal.x, normal.y, normal.z); data.push(rand()');
    patch('    for (let i = 0; i < tiers; i++) {', `    t.lean = lean; t.curl = curl;
    for (let i = 0; i < tiers; i++) {`);
    patch('      const cx = t.x + t.h * (lean[0] * up + curl[0] * up * up * up), cz = t.z + t.h * (lean[1] * up + curl[1] * up * up * up);\n', '');
    patch('        put([cx + ox * rad * 0.55, y - rad * droop * 0.45, cz + oz * rad * 0.55],', `        const needleY = y - rad * droop * 0.45;
        pineSurfaceAt(t, needleY, a, surface, normal);
        put(surface.toArray(),`);
    patch('        put([cx + ox * rad * 0.6, y - rad * droop * 0.22 + 0.06, cz + oz * rad * 0.6],', `        const snowY = y - rad * droop * 0.22 + 0.06;
        pineSurfaceAt(t, snowY, a, surface, normal);
        put(surface.toArray(),`);
    patch('    put([tx, t.y + t.h * 0.99, tz],', '    normal.set(0, 1, 0);\n    put([tx, t.y + t.h * 0.99, tz],');
    patch('  const count = data.length / 4;', `  // Volumetric snow pillows and needle fans distributed over the branch skeleton:
  // they sit on the same scalloped envelope, so crowns read as layered boughs, not a cone.
  for (const t of trees) {
    const clusters = t.full ? 26 : 7;
    for (let ci = 0; ci < clusters; ci++) {
      const upC = 0.18 + 0.78 * Math.pow(rand(), 0.8);
      const yy = t.y + t.h * upC;
      const aa = rand() * TAU;
      pineSurfaceAt(t, yy, aa, surface, normal);
      const radC = t.r * Math.pow(1 - upC, 0.8) + 0.12;
      const snowAmt = 0.35 + 0.65 * upC;
      if (rand() < 0.88) put(surface.toArray(), [Math.cos(aa), -0.18, Math.sin(aa)], normal.toArray(), 1, radC * (0.55 + 0.35 * rand()) * (0.7 + snowAmt * 0.5), radC * (0.75 + 0.45 * rand()));
      if (rand() < 0.75) put(surface.toArray(), [Math.cos(aa + 0.5), -0.55, Math.sin(aa + 0.5)], normal.toArray(), 0, radC * (0.62 + 0.3 * rand()), radC * (0.95 + 0.4 * rand()));
    }
  }
  const count = data.length / 4;`);
    patch('aNrm: [new Float32Array(nrm), 3], aData:', 'aNrm: [new Float32Array(nrm), 3], aPlane: [new Float32Array(plane), 3], aData:');
    patch('in vec3 aNrm; in vec4 aData;', 'in vec3 aNrm; in vec3 aPlane; in vec4 aData;');
    patch('        d.nrm = Nn;\n        d.lie = 1.0;', '        vec3 outN = normalize(aPlane);\n        d.nrm = outN;\n        d.lie = 1.0;\n        d.height = snow ? (0.065 + 0.025 * r.z) : (0.025 + 0.020 * r.z);\n        d.cell = snow ? (r.z < 0.65 ? 17.0 : 16.0) : (r.z < 0.72 ? 19.0 : 10.0);');
    patch('  const group = new THREE.Group();', `  cones.geometry = pineEnvelope(trees);
  cones.material.polygonOffset = true;
  cones.material.polygonOffsetFactor = 2;
  cones.material.polygonOffsetUnits = 2;
  paintReceiver(cones.material, RECEIVER.pine);
  paintOn(strokes.material, RECEIVER.pine);
  const group = new THREE.Group();`);
    patch('  group.add(cones, strokes);', `  group.add(cones, batchDabs(strokes, shared, {
    tile: 32, padding: i => 0.2 + 1.10 * Math.max(data[4 * i + 2], data[4 * i + 3]),
  }));`);
  }
  if (file === '/src/night/far.js') {
    use('paintReceiver, paintOn, RECEIVER');
    patch('    bands.forEach(([inner, outer], b) => {', '    bands.forEach(([inner, outer], b) => {\n      const id = RECEIVER.water + b;');
    patch('      lay(new THREE.Mesh(new THREE.RingGeometry(inner, outer, 128, 1).rotateX(-Math.PI / 2), wash()), order);', `      const base = lay(new THREE.Mesh(new THREE.RingGeometry(inner, outer, 128, 1).rotateX(-Math.PI / 2), wash()), order);
      paintReceiver(base.material, id);`);
    patch(`      if (mine.length) lay(dabMesh(dabGeometry(mine.length, { aW: [new Float32Array(mine.flat()), 4] }), strokes()), order + 0.1);`, `      if (mine.length) {
        const paint = lay(dabMesh(dabGeometry(mine.length, { aW: [new Float32Array(mine.flat()), 4] }), strokes()), order + 0.1);
        paintOn(paint.material, id, { keepGrazing: true });
      }`);
    patch('    lay(new THREE.Mesh(wall, new THREE.ShaderMaterial({', '    const base = lay(new THREE.Mesh(wall, new THREE.ShaderMaterial({');
    patch('    })), order);', '    })), order);\n    paintReceiver(base.material, RECEIVER.range + k);');
    patch('    lay(dabMesh(dabGeometry(o.count,', '    const paint = lay(dabMesh(dabGeometry(o.count,');
    patch('    })), order + 0.1);', '    })), order + 0.1);\n    paintOn(paint.material, RECEIVER.range + k);');
    patch('        size.y *= 1.0 + 0.3 * cos(swell);', `        size.y *= 1.0 + 0.3 * cos(swell);
        if (!brushVisible(P, 0.92 * max(size.x, size.y) + 0.5, 3.0)) { d.alive = 0.0; return; }`);
    patch('          vec3 Nn = normalize(aNrm);', `          if (!brushVisible(aPos, 0.037 * aData.w, 0.0)) { d.alive = 0.0; return; }
          vec3 Nn = normalize(aNrm);`);
  }
  if (file === '/src/night/cabin.js') {
    use('RECEIVER');
    patch('origin, seed: 811, haze: true, order: 3, head: NIGHT,', 'origin, seed: 811, haze: true, order: 3, head: NIGHT, receiver: RECEIVER.cabin,');
    patch('origin, seed, order: 3, head: NIGHT,', 'origin, seed, order: 3, head: NIGHT, receiver: seed === 77 ? RECEIVER.cabinCeiling : RECEIVER.cabinInside,');
  }
  if (file === '/src/night/kit.js') {
    use('paintReceiver, paintOn');
    patch('haze = false, order = 3 })', 'haze = false, order = 3, receiver })');
    patch('    group.add(under, strokes);', `    if (receiver !== undefined) {
      paintReceiver(under.material, receiver);
      paintOn(strokes.material, receiver);
    }
    group.add(under, strokes);`);
  }
  if (file === '/src/figure/figure.js') {
    patch('    dabs.add(mesh);', "    mesh.userData.paintSurface = 'hat';\n    dabs.add(mesh);");
    patch('  dabs.add(cloakDabs);', "  cloakDabs.userData.paintSurface = 'cloak';\n  dabs.add(cloakDabs);");
    patch('  dabs.add(bodyDabs.mesh);', "  bodyDabs.mesh.userData.paintSurface = 'body';\n  dabs.add(bodyDabs.mesh);");
  }
  return code;
}