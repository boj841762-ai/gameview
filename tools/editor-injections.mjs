import { PAINT_STATE } from './editor-shader.mjs';

export const EDITOR_FILES = new Set(['/src/oilpaint/common.js', '/src/oilpaint/dabs.js', '/src/oilpaint/ground.js', '/src/oilpaint/finish.js', '/src/world/forest.js', '/src/world/land.js', '/src/night/land.js', '/src/world/sky.js', '/src/night/paint.js', '/src/night/sky.js', '/src/figure/figure.js', '/src/main.js', '/src/night/main.js']);

export function editorSource(file, source) {
  let code = source;
  const patch = (from, to) => {
    if (!code.includes(from)) throw Error(`Editor anchor in ${file}: ${from.slice(0, 100)}`);
    code = code.replace(from, to);
  };
  if (file === '/src/oilpaint/common.js') {
    patch('uHarmony: { value: 0 },', `tStudioPaint: { value: new THREE.DataTexture(new Float32Array(8 * 32 * 4), 8, 32, THREE.RGBAFormat, THREE.FloatType) },
    uStudioActive: { value: 0 }, uStudioShadows: { value: 1 }, uStudioPenumbra: { value: 1 }, uStudioRelief: { value: 0.5 },
    uStudioFast: { value: globalThis.__oilSoftwareGPU ? 1 : 0 },
    uStudioLush: { value: 1 }, uStudioDensity: { value: new Float32Array(32).fill(1) },
    uHarmony: { value: 0 },`);
    patch('uniform float uHarmony;', `${PAINT_STATE}\nuniform float uHarmony;`);
    patch('float sunAt(vec3 world) { return min(woodSunAt(world), figSunAt(world)); }', 'float sunAt(vec3 world) { return mix(1.0, min(woodSunAt(world), figSunAt(world)), uStudioShadows); }');
    patch('  vec3 p = P + Nn * off;', '  vec3 p = P + Nn * off;\n  if (uStudioFast > 0.5) return mix(woodSunAt(p), woodSunAt(p + vec3(0.25, 0.0, 0.18) * uStudioPenumbra), 0.36);');
    patch('  float r = 0.5 + 0.9 * (1.0 - clamp(uSunDir.y, 0.0, 1.0));', '  float r = (0.5 + 0.9 * (1.0 - clamp(uSunDir.y, 0.0, 1.0))) * uStudioPenumbra;');
    patch('float woodSunAt(vec3 world) {', 'float woodSunAt(vec3 world) {\n  if (uStudioShadows < 0.001) return 1.0;');
  }

  if (file === '/src/oilpaint/ground.js') {
    patch('  const groundDetail = Math.sqrt(config.ground);', `  const fast = globalThis.__oilSoftwareGPU ? 0.51 : 1.0;
  const groundDetail = Math.sqrt(config.ground) * fast;`);
  }
  if (file === '/src/oilpaint/finish.js') {
    patch('{ samples = 4 }', '{ samples = globalThis.__oilSoftwareGPU ? 1 : 4 }');
    patch('float hgt = exp(-max(p.y - 0.5, 0.0) / 15.0);', 'float hgt = exp(-max(p.y - uFocus.y - 0.5, 0.0) / 15.0);');
  }

  if (file === '/src/oilpaint/dabs.js') {
    patch('uniform vec2 uCells;', 'uniform float uStudioFamily;\nflat out int vStudioFamily;\nuniform vec2 uCells;');
    patch('  float glaze;', '  float studioFamily;\n  float studioObject;\n  float glaze;');
    patch('  makeDab(d);', `  d.studioFamily = -1.0; d.studioObject = -1.0;
  makeDab(d);
  if (d.alive < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  #ifdef STUDIO_PREVIEW
  vec4 probe = viewMatrix * vec4(d.pos, 1.0);
  vec4 clipP = projectionMatrix * probe;
  float safeEdge = d.size.x + d.size.y + 1.15;
  if (probe.z > safeEdge || abs(clipP.x) > clipP.w + safeEdge * 2.8 || abs(clipP.y) > clipP.w + safeEdge * 2.8) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return;
  }
  #endif
  float family = d.studioFamily < 0.0 ? uStudioFamily : d.studioFamily;
  float density = studioDensity(family);
  if (density < 0.999 && studioNoise(d.seed * 0.09) > density) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float objectKey = d.studioObject >= 0.0 ? d.studioObject : dot(floor(d.pos.xz / 4.5), vec2(11.33, 37.45));
  vStudioFamily = studioResolve(family, objectKey);
  vec4 editShape = vStudioFamily < 0 ? vec4(1.0, 1.0, -1.0, -1.0) : studioGet(vStudioFamily, 4);
  if (vStudioFamily >= 0) {
    float coverDensity = studioGet(vStudioFamily, 7).x;
    if (coverDensity < 0.999 && studioNoise(d.seed * 0.123 + 1.2) > coverDensity) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return;
    }
    d.size *= 1.0 + max(0.0, coverDensity - 1.0) * 0.26;
    d.c1 = studioTint(d.c1, vStudioFamily, objectKey); d.c2 = studioTint(d.c2, vStudioFamily, objectKey + 0.17);
  }
  d.size *= (1.0 + max(0.0, density - 1.0) * 0.34) * editShape.xy;
  if (family == 3.0 || family == 4.0 || family == 7.0) d.size *= uStudioLush;`);
    patch('void brushStyle(float seed, float type, vec3 pos, vec3 nrm, out float wMul, out float eMul, out float dynTwist)', 'void brushStyle(float seed, float type, vec3 pos, vec3 nrm, vec2 choose, out float wMul, out float eMul, out float dynTwist)');
    patch('  int s = int(shapeF);\n  float motionF = floor(rd.y * 8.0);', '  if (choose.x >= 0.0) shapeF = choose.x;\n  int s = int(shapeF);\n  float motionF = choose.y >= 0.0 ? choose.y : floor(rd.y * 8.0);');
    patch('brushStyle(d.seed, cellPick, d.pos, d.nrm, wMul, eMul, dynTwist);', 'brushStyle(d.seed, cellPick, d.pos, d.nrm, editShape.zw, wMul, eMul, dynTwist);');
    patch('in vec4 vGlaze;', 'in vec4 vGlaze;\nflat in int vStudioFamily;');
    patch('  if (s == 8) dryAmt', '  if (vStudioFamily >= 0) dryAmt = min(0.93, dryAmt * studioGet(vStudioFamily, 5).x * 2.0);\n  if (s == 8) dryAmt');
    patch('  if (uWatercolor > 0.5) {\n    // Watercolor layer:', `  if (vStudioFamily >= 0 && uWatercolor < 0.5) {
    col = studioWash(col, vStudioFamily, bristle, smoothstep(-0.28, -0.02, sd), 1.0);
  }
  if (uWatercolor > 0.5) {
    if (vStudioFamily >= 0) {
      vec4 liquid = studioGet(vStudioFamily, 5), paintPaper = studioGet(vStudioFamily, 6);
      float wetEdge = (1.0 - liquid.w) * paintPaper.y * smoothstep(-0.30, 0.0, sd);
      float load = liquid.z * paintPaper.z * (1.0 + wetEdge) * mix(1.0, 0.58, liquid.w) * alpha;
      outC = vec4(exp(log(clamp(col, 0.035, 0.995)) * load), 1.0);
      return;
    }
    // Watercolor layer:`);
    patch('  col *= 1.0 + rake * 1.32 * body;', `  if (vStudioFamily >= 0) body *= studioGet(vStudioFamily, 5).y * (studioGet(vStudioFamily, 2).a == 1.0 ? 0.23 : 1.0);
  col *= 1.0 + rake * 1.32 * body;`);
    patch('      uDryGain: { value: 1 },', '      uStudioFamily: { value: -1 },\n      uDryGain: { value: 1 },');
    patch('    glslVersion: THREE.GLSL3,', '    glslVersion: THREE.GLSL3,\n    defines: globalThis.__oilSoftwareGPU ? { STUDIO_PREVIEW: 1 } : {},');
    patch('  vec2 e = vec2(0.05, 0.0);', `  #ifdef STUDIO_PREVIEW
  vec2 g = clamp(vec2(dFdx(h), dFdy(h)) * 0.63, -0.24, 0.24);
  #else
  vec2 e = vec2(0.05, 0.0);`);
    patch('  vec2 g = vAxis.xy * hx + vAxis.zw * hy;', '  vec2 g = vAxis.xy * hx + vAxis.zw * hy;\n  #endif');
    patch('  float alpha = smoothstep(0.14, -0.07, sd);', '  float alpha = 1.0 - smoothstep(-0.07, 0.14, sd);');
    patch('  vec3 T = pow(p, vec3(load * (1.0 + ring)));\n  return mix(vec3(1.0), T, cover);', '  return pow(p, vec3(load * (1.0 + ring) * cover));');
    patch('  const SIDES = 8;', `  if (globalThis.__oilSoftwareGPU) {
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0], 3));
    g.setIndex([0,1,2,0,2,3]);
  } else {
  const SIDES = 8;`);
    patch('  g.setIndex(fan);', '  g.setIndex(fan);\n  }');
  }

  if (file === '/src/world/forest.js') {
    // Surplus branch cards were the detached red shards: shade the real tapered tubes instead.
    const lo = code.indexOf('        // dark strokes for the limb');
    const hi = code.indexOf('        for (const u of t.hero', lo);
    if (lo < 0 || hi < 0) throw Error('Missing branch paint source');
    code = code.slice(0, lo) + `        for (let fork = 0; fork < (t.hero ? 4 : 2); fork++) {
          const j = 2 + fork % 3, q = lp[j], tip = lp[j + 1];
          const spreadSide = fork % 2 ? -1 : 1;
          const reach = (t.type === BIRCH ? 0.8 : 1.4) * (1 - fork * 0.08);
          const mid = q.clone().lerp(tip, 0.82).addScaledVector(new THREE.Vector3(-out.z, 0.32, out.x), reach * spreadSide * 0.40);
          const end = mid.clone().addScaledVector(new THREE.Vector3(-out.z * spreadSide, 0.40, out.x * spreadSide), reach * 0.65).addScaledVector(out, 0.18);
          tube(wood, [q, mid, end], [lr[j] * 0.6, lr[j] * 0.35, 0.014], 5, t.type, t.seed);
        }
` + code.slice(hi);
    patch('tube(wood, lp, lr, 6, t.type, t.seed + i);', 'tube(wood, lp, lr, 7, t.type, t.seed);');
    patch('t.type === BIRCH ? 0.35 : 0.45 + rand() * 0.45', 't.type === BIRCH ? 0.58 + rand() * 0.20 : 0.45 + rand() * 0.45');
    patch('    uniforms: shared,\n    vertexShader:', '    uniforms: { ...shared, uStudioWoodVisible: { value: new THREE.Vector2(1, 1) } },\n    vertexShader:');
    patch('      layout(location = 0) out vec4 outC;', '      uniform vec2 uStudioWoodVisible;\n      layout(location = 0) out vec4 outC;');
    patch('vec3 c = bark(int(vData.x + 0.5), vWorld, Nn, grain, vData.z) * (0.74 + 0.26 * grain + (ridge - 0.5) * 0.22);', `int kind = int(vData.x + 0.5);
        if ((kind == 1 ? uStudioWoodVisible.y : uStudioWoodVisible.x) < 0.5) discard;
        int edit = studioResolve(kind == 1 ? 2.0 : 1.0, vData.y);
        vec3 c = bark(kind, vWorld, Nn, grain, vData.z) * (0.79 + 0.21 * grain + (ridge - 0.5) * 0.16);
        vec2 flow = vec2(ang * 0.55 + vData.y * 0.07, vData.z * (kind == 1 ? 1.75 : 0.24));
        vec4 brush = edit < 0 ? vec4(1.0, 1.0, -1.0, -1.0) : studioGet(edit, 4);
        flow /= brush.xy;
        float profile = max(0.0, brush.z);
        if (brush.w > 0.5) flow.x += sin(uTime * 0.44 + flow.y * 1.9 + brush.w) * (0.014 + brush.w * 0.002);
        flow.y += sin(flow.x * (2.8 + profile * .12)) * profile * .041;
        float fiber = texture(tNoise, flow).g;
        float load = edit < 0 ? 1.0 : studioGet(edit, 7).x;
        float dry = edit < 0 ? 0.48 : studioGet(edit, 5).x;
        float relief = edit < 0 ? 1.0 : studioGet(edit, 5).y;
        float chisel = smoothstep(0.42 + profile * .008, 0.60 + profile * .006, fiber);
        if (kind == 1) {
          float seam = smoothstep(0.68, 0.83, texture(tNoise, flow * vec2(0.72 + profile * .022, 4.9)).b);
          c *= mix(vec3(0.86, 0.84, 0.79), vec3(1.09, 1.06, 0.97), chisel * min(1.0, load));
          c *= 1.0 - (0.27 + 0.28 * dry) * seam * min(1.0, load);
        } else {
          c *= 0.87 + fiber * 0.25 * min(load, 1.4);
        }
        c *= 1.0 + (chisel - 0.44) * relief * 0.13;
        c = studioTint(c, edit, vData.y);
        c = studioWash(c, edit, fiber, 0.18, 1.0);`);
    // A coherent birch palette lives on the tube rather than the oversized surrounding cards.
    const oldDab = '        bool isTrunk = aData.y > 0.105;';
    patch(oldDab, `        if (k == 1) { d.alive = 0.0; return; }
        bool isTrunk = aData.y > 0.105;
        if (isTrunk && dot(Nn, cameraPosition - aPos) < 0.08 * distance(cameraPosition, aPos)) { d.alive = 0.0; return; }`);
    patch('d.size = vec2(aData.y, aData.w);\n        d.c1', 'd.size = vec2(aData.y * 0.46, aData.w * 0.68);\n        d.c1');
    patch('    minPx: [3, 9], maxPx: [110, 420], cells: [0, 4],', '    minPx: [1.8, 3], maxPx: [24, 100], cells: [0, 4],');
    patch('  group.add(woodMesh, barkMesh, leafMesh);', `  woodMesh.name = 'studio-wood'; barkMesh.name = 'studio-bark'; leafMesh.name = 'studio-leaves';
  group.add(woodMesh, barkMesh, leafMesh);`);
    patch('* config.foliage * Math.sqrt(config.lushness));', '* config.foliage * Math.sqrt(config.lushness) * (globalThis.__oilSoftwareGPU ? (full ? 0.61 : 0.32) : 1));');
  }

  if (file === '/src/world/land.js' || file === '/src/night/land.js') {
    const family = file.includes('/night/') ? 6 : 0;
    code = code.replace(/outC = vec4\(hazed\(([^,\n]+), vWorld\), 1\.0\);/, `int earth = studioResolve(${family}.0, dot(floor(vWorld.xz / 5.0), vec2(3.1,17.4)));
        float earthFiber = texture(tNoise, vWorld.xz * vec2(0.38, 0.77)).g;
        vec3 surfaceC = studioWash(studioTint($1, earth, 0.65), earth, earthFiber, 0.25, 1.0);
        if (uStudioRelief > 0.005) surfaceC *= 1.0 + (earthFiber - 0.5) * uStudioRelief * 0.32;
        outC = vec4(hazed(surfaceC, vWorld), 1.0);`);
  }

  if (file === '/src/world/sky.js') {
    patch('  return c;\n}', `  int edit = studioResolve(12.0, dot(floor(v * 11.0), vec3(7.21, 10.96, 32.21)));
  return studioWash(studioTint(c, edit, v.y * 9.0), edit, texture(tNoise, v.xz * 0.25).b, 0.04, 0.95);
}`);
  }
  if (file === '/src/night/paint.js') {
    patch('  return mix(airColour(v), c, smoothstep(0.0, 0.06, v.y));', `  int edit = studioResolve(12.0, dot(floor(v * 10.0), vec3(7.21, 10.96, 32.21)));
  c = studioWash(studioTint(c, edit, v.y * 9.0), edit, 0.52 + v.x * 0.08, 0.04, 0.95);
  return mix(airColour(v), c, smoothstep(0.0, 0.06, v.y));`);
  }
  if (file === '/src/night/sky.js') {
    patch('  group.add(glow);', "  glow.name = 'studio-aurora';\n  group.add(glow);");
  }
  if (file === '/src/figure/figure.js') {
    patch('  outC = vec4(hazed(c, vWorld), 1.0);', `  int edit = studioResolve(9.0, 329.0);
  c = studioWash(studioTint(c, edit, 329.0), edit, streak, weave * 0.28, 1.0);
  outC = vec4(hazed(c, vWorld), 1.0);`);
  }

  if (file === '/src/main.js' || file === '/src/night/main.js') {
    const night = file.includes('/night/');
    patch('useSoftwarePreview(softwareGPU);', 'globalThis.__oilSoftwareGPU = !!softwareGPU;\nuseSoftwarePreview(softwareGPU);');
    patch('renderer.debug.checkShaderErrors = false;', 'renderer.debug.checkShaderErrors = true;');
    patch('scene, worldLife, syncLiveUniforms, softwareGPU, THREE,', `scene, worldLife, syncLiveUniforms, softwareGPU, THREE, physics, RAPIER,
  editorParts: { ${night ? 'snow: snow.group, pine: pines.group, sky: sky.group, water: far.group, cabin: cabin.group, terrain: land.mesh, drift: drift, tracks: tracks.mesh' : 'forest: forest.group, terrain: land.mesh, grass: floor.group, sky: sky.group, drift: leaves.mesh, tracks: kick.mesh'} },
  ${night ? 'editorPath: Array.from({length: 160}, (_,i) => [crestX(296 - i * 2.35), 296 - i * 2.35]),' : 'editorPath: way,'}
  `);
    if (!night) patch('  frame.uniforms.uShafts.value = q.has(\'shafts\') ? +q.get(\'shafts\') : low ? 0 : 1;', '  frame.uniforms.uShafts.value = q.has(\'shafts\') ? +q.get(\'shafts\') : low ? 0 : 0.80;');
    if (night) patch('  man.object.visible = figure.cloakMesh.visible = figure.dabs.visible = fp < 0.5;', '  man.object.visible = figure.cloakMesh.visible = figure.dabs.visible = fp < 0.5 && !window.lab?.studio?.isHidden(\'character\');');
    patch('  const speed = ', '  const speed = shared.uWind.value.z * (');
    code = code.replace(/const speed = shared\.uWind\.value\.z \* \(([^;]+);/, 'const speed = shared.uWind.value.z * ($1);');
  }
  return code === source ? null : code;
}