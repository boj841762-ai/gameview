// The remix painter. Extends the original Oil paint engine in-place at build time
// while vendor/oilpaint remains untouched on disk.
//
// Upgrades included:
// - 128-variant procedural brush engine (16 shapes x 8 3D dynamic modes) with silhouette containment
// - Configurable 3D multi-layer paint shading (shadow under-glaze, sculptural midtone, impasto/rim)
// - Full character sculpting overhaul (impasto cloth/skin underpainting, gapless surface-hugging
//   hat + dark hatband, 4x denser 2x2 bilinear surface-hugging cloak, 3x denser barycentric pins)
// - Sculpted trunks & pines with zero spiky silhouette poking
// - Living world ecosystem (fallen logs, branches, log arches, stone cairns, waypost lanterns,
//   multi-layer berry bushes, mushrooms, articulated deer/foxes, flocking birds, fireflies,
//   starfield for autumn night, rain/snow weather streaks)
// - Real-time Day/Night cycle & Weather palette controller on both scenes

import { readFileSync } from "node:fs";
import { STYLE_VERT, VERT_STYLE_CALL, VERT_TAIL, FRAG_HEAD, FRAG_MAIN } from "./brush-glsl.js";

const finishRemixSource = readFileSync("tools/finish-remix.js", "utf8");

const replace = (code, from, to, file) => {
  if (!code.includes(from))
    throw new Error(`Missing painter anchor in ${file}: ${JSON.stringify(from.slice(0, 90))}`);
  return code.replace(from, to);
};

export function refineSource(file, source) {
  let code = source;

  // =========================================================================
  // 1. COMMON UNIFORMS, SOFT SHADE & HARMONY
  // =========================================================================
  if (file === "/src/oilpaint/common.js") {
    code = replace(
      code,
      "uImpasto: { value: 1 },",
      `uImpasto: { value: 1 },
    uHarmony: { value: 0 },
    uClarity: { value: 0 },
    uImpastoGain: { value: 1 },
    uLife: { value: 0 },
    uContainStrength: { value: 0.92 },
    uColorVariety: { value: 0.68 },
    uPaintLayers: { value: 3 },
    uShadowLayer: { value: 0.64 },
    uMidLayer: { value: 0.72 },
    uRimLayer: { value: 0.66 },
    uNightMix: { value: 0 },
    uEnvTint: { value: new THREE.Color(1, 1, 1) },
    uWeatherWet: { value: 0 },
    uWeatherPrecip: { value: 0 },
    uFoliage: { value: 1 },
    uGrass: { value: 1 },
    uBirch: { value: 1 },
    uAtmosphere: { value: 1 },
    uSoftness: { value: 0 },
    uVolumetric: { value: 0 },
    uBloomIntensity: { value: 0 },
    uDepthGrade: { value: 0 },
    uGrainAmt: { value: 0 },
    uVignette: { value: 0 },
    uSplitTone: { value: 0 },
    uExposure: { value: 0 },
    uBrightness: { value: 0 },
    uContrast: { value: 1 },
    uSaturation: { value: 1 },
    uWarmth: { value: 0 },
    uTint: { value: 0 },
    uShadows: { value: 0 },
    uHighlights: { value: 0 },
    uFormVariety: { value: 0.78 },
    uGapFill: { value: 0.84 },
    uEdgeSoftness: { value: 0.48 },
    uAngleSpread: { value: 0.55 },
    uStrokeWarp: { value: 0.52 },
    uMasterShader: { value: 0.85 },
    uSpecularSheen: { value: 0.58 },
    uSubsurface: { value: 0.65 },
    uBounceLight: { value: 0.62 },
    uSunPower: { value: 1.05 },
    uAmbientPower: { value: 1.0 },
    uShadowStrength: { value: 1.0 },
    uShadowWarmth: { value: 0.0 },
    uLanternPower: { value: 1.0 },
    uAuroraPower: { value: 1.0 },
    uFarDetail: { value: 1.15 },
    uSsaoStrength: { value: 0.62 },
    uToneMap: { value: 0.68 },
    uSharpen: { value: 0.36 },
    uBodycam: { value: 0 },
    uBodycamFisheye: { value: 0.55 },
    uBodycamChroma: { value: 0.52 },
    uBodycamNoise: { value: 0.42 },
    uBodycamScanlines: { value: 0.38 },
    uBodycamSharpness: { value: 0.65 },
    uBodycamVignette: { value: 0.62 },
    uBodycamContrast: { value: 0.58 },`,
      file,
    );
    code = replace(
      code,
      "uniform vec3 uFocus;",
      `uniform vec3 uFocus;
uniform float uHarmony;
uniform float uClarity;
uniform float uImpastoGain;
uniform float uLife;
uniform float uContainStrength;
uniform float uColorVariety;
uniform float uPaintLayers;
uniform float uShadowLayer;
uniform float uMidLayer;
uniform float uRimLayer;
uniform float uNightMix;
uniform vec3 uEnvTint;
uniform float uWeatherWet;
uniform float uWeatherPrecip;
uniform float uFoliage;
uniform float uGrass;
uniform float uBirch;
uniform float uAtmosphere;
uniform float uSoftness;
uniform float uVolumetric;
uniform float uBloomIntensity;
uniform float uDepthGrade;
uniform float uGrainAmt;
uniform float uVignette;
uniform float uSplitTone;
uniform float uExposure;
uniform float uBrightness;
uniform float uContrast;
uniform float uSaturation;
uniform float uWarmth;
uniform float uTint;
uniform float uShadows;
uniform float uHighlights;
uniform float uFormVariety;
uniform float uGapFill;
uniform float uEdgeSoftness;
uniform float uAngleSpread;
uniform float uStrokeWarp;
uniform float uMasterShader;
uniform float uSpecularSheen;
uniform float uSubsurface;
uniform float uBounceLight;
uniform float uSunPower;
uniform float uAmbientPower;
uniform float uShadowStrength;
uniform float uShadowWarmth;
uniform float uLanternPower;
uniform float uAuroraPower;
uniform float uFarDetail;
uniform float uSsaoStrength;
uniform float uToneMap;
uniform float uSharpen;
uniform float uBodycam;
uniform float uBodycamFisheye;
uniform float uBodycamChroma;
uniform float uBodycamNoise;
uniform float uBodycamScanlines;
uniform float uBodycamSharpness;
uniform float uBodycamVignette;
uniform float uBodycamContrast;`,
      file,
    );
    code = replace(
      code,
      "return uLamp.w * face / (1.0 + d2 * 0.2);",
      "return uLamp.w * uLanternPower * face / (1.0 + d2 * 0.2);",
      file,
    );
    code = replace(
      code,
      "x += (r - 0.5) * 0.2;",
      "x += (r - 0.5) * mix(0.2, 0.07, uHarmony);",
      file,
    );
    code = replace(
      code,
      `vec3 jitter(vec3 c, vec3 r, float amount) {
  float a = (r.y - 0.5) * 0.9 * amount;
  vec3 k = vec3(0.57735);
  c = c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - cos(a));
  float g = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(vec3(g), c, 1.0 + (r.z - 0.5) * 0.7 * amount);
  return max(c * (1.0 + (r.x - 0.5) * 0.5 * amount), 0.0);
}`,
      `vec3 jitter(vec3 c, vec3 r, float amount) {
  // Harmony keeps strokes coherent while Color Variety brings rich warm/cool pigment nuance.
  float spread = mix(1.0, 0.55 + 0.65 * uColorVariety, uHarmony);
  float hue = mix(0.9, 0.34 * spread, uHarmony);
  float sat = mix(0.7, 0.30 * spread, uHarmony);
  float val = mix(0.5, 0.22 * spread, uHarmony);
  float a = (r.y - 0.5) * hue * amount;
  vec3 k = vec3(0.57735);
  c = c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - cos(a));
  float g = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(vec3(g), c, 1.0 + (r.z - 0.5) * sat * amount);
  c = max(c * (1.0 + (r.x - 0.5) * val * amount), 0.0);
  vec3 warm = c * vec3(1.06, 1.015, 0.93);
  vec3 cool = c * vec3(0.92, 0.985, 1.07);
  return mix(c, mix(cool, warm, r.y), uHarmony * (0.45 + 0.45 * uColorVariety));
}`,
      file,
    );
    code = replace(
      code,
      "float sunAt(vec3 world) { return min(woodSunAt(world), figSunAt(world)); }",
      `float sunAt(vec3 world) { return min(woodSunAt(world), figSunAt(world)); }
float sunSoftAt(vec3 P, vec3 Nn, float off) {
  vec3 p = P + Nn * off;
  // Penumbra widens as the light gets lower: the four taps spread further apart, same cost.
  float r = 0.5 + 0.9 * (1.0 - clamp(uSunDir.y, 0.0, 1.0));
  float s = sunAt(p) + sunAt(p + vec3(0.5, 0.0, 0.3) * r) + sunAt(p + vec3(-0.45, 0.0, 0.4) * r) + sunAt(p + vec3(0.15, 0.0, -0.5) * r);
  return s * 0.25;
}`,
      file,
    );
    code = replace(
      code,
      "  return mix(c, airColour(normalize(world - cameraPosition)), mistBetween(world));",
      `  vec3 v = world - cameraPosition;
  float dist = length(v);
  float veil = 1.0 - exp(-max(dist - 7.0, 0.0) * 0.0016 * uAtmosphere);
  float low = exp(-max(world.y - 0.5, 0.0) / 22.0);
  vec3 dir = normalize(v);
  float weight = clamp(veil * (0.62 + 0.28 * low + 0.18 * max(dir.y, 0.0)), 0.0, 0.9);
  vec3 deep = mix(uHaze * 0.8, uHazeSun, max(dot(dir, uSunDir), 0.0) * 0.38);
  float mist = mistBetween(world);
  c = mix(c, deep, max(weight - mist, 0.0));
  return mix(c, airColour(dir), mist);`,
      file,
    );
  }

  // =========================================================================
  // 2. 128-VARIANT BRUSH ENGINE & ZERO-SPIKE POLYGON DAB CORE
  // =========================================================================
  if (file === "/src/oilpaint/dabs.js") {
    code = replace(code, "${head}\nvoid makeDab(inout Dab d);", "${head}\n" + STYLE_VERT + "\nvoid makeDab(inout Dab d);", file);
    code = replace(code, "  vec4 r = hash4(d.seed * 1.37 + 5.1);", "  vec4 r = hash4(d.seed * 1.37 + 5.1);\n" + VERT_STYLE_CALL, file);
    code = replace(
      code,
      "    vec3 a = mat3(viewMatrix) * A * half_.y;\n    vec3 b = mat3(viewMatrix) * B * half_.x;",
      "    vec3 a = mat3(viewMatrix) * A * (half_.y * eMul);\n    vec3 b = mat3(viewMatrix) * B * (half_.x * wMul);",
      file,
    );
    // Keep surface-lying dabs sleek at grazing angles so they don't stand up like needles
    code = replace(
      code,
      "    float need = uMinPx.x * 0.5 * dist * uPixel * d.alive;",
      "    float need = uMinPx.x * mix(0.45, 0.26, uContain * uContainStrength) * dist * uPixel * d.alive;",
      file,
    );
    code = replace(
      code,
      "    vec2 half_ = clamp(d.size, uMinPx * px, uMaxPx * px) * 0.5 * d.alive;",
      "    vec2 half_ = clamp(d.size, uMinPx * px, uMaxPx * px) * 0.5 * d.alive;\n    half_.x *= wMul; half_.y *= eMul;",
      file,
    );
    code = replace(
      code,
      "  float cell = d.cell >= 0.0 ? d.cell : uCells.x + floor(r.z * uCells.y * 0.999);\n  float flip = r.w > 0.5 ? -1.0 : 1.0;\n  float end_ = d.turnabout > 0.5 && fract(r.x * 7.13) > 0.5 ? -1.0 : 1.0;\n  vec2 q = vec2(position.x * flip, position.y * end_) * 0.5 + 0.5;\n  vUv = (vec2(mod(cell, ${BRUSH_COLS}.0), floor(cell / ${BRUSH_COLS}.0)) + q) / vec2(${BRUSH_COLS}.0, ${BRUSH_ROWS}.0);",
      VERT_TAIL,
      file,
    );
    code = replace(code, "in vec4 vGlaze;", "in vec4 vGlaze;\n" + FRAG_HEAD, file);
    code = replace(
      code,
      `void main() {
  vec4 t = texture(tBrush, vUv);
  if (t.g < 0.3) discard;
  vec2 e = vec2(1.5 / 512.0, 0.0);
  float hu = texture(tBrush, vUv + e.xy).r - texture(tBrush, vUv - e.xy).r;
  float hv = texture(tBrush, vUv + e.yx).r - texture(tBrush, vUv - e.yx).r;
  // the paint stands up off the canvas and the room's light, from the upper left, rakes across it
  vec2 g = vAxis.xy * hu + vAxis.zw * hv;
  float rake = 0.5 * g.x - 0.7 * g.y;
  vec3 col = mix(vC1, vC2, smoothstep(0.52, 0.78, t.b));
  if (vGlaze.w > 0.5) {
    // the wanderer's shadow: a soft plum glaze that slides over the paint and follows its streaks a little
    float lit = figSunSoft(vGlaze.xyz + vec3((t.b - 0.5) * 0.012, (t.r - 0.5) * 0.012, 0.0));
    col = mix(col * uGlazeMul + uGlazeAdd, col, lit);
  }
  col *= mix(0.95, 1.04, t.r);
  col *= 1.0 + rake * 1.25 * uImpasto;
  col += vec3(1.0, 0.97, 0.9) * pow(max(rake, 0.0), 2.0) * 1.2 * uImpasto;
  outC = vec4(col, smoothstep(0.3, 0.62, t.g));
}`,
      FRAG_MAIN,
      file,
    );
    // Padded 2-triangle quad hull: 3x fewer primitives than an 8-gon fan while covering
    // warped, swirled, and multi-lobed SDF shapes cleanly without clipping corners.
    code = replace(
      code,
      "  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));\n  g.setIndex([0, 1, 2, 0, 2, 3]);",
      `  const H = 1.24;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-H, -H, 0, H, -H, 0, H, H, 0, -H, H, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);`,
      file,
    );
    code = replace(
      code,
      "      uMinPx: { value: new THREE.Vector2(...minPx) },",
      "      uDryGain: { value: 1 },\n      uContain: { value: 0 },\n      uEmissive: { value: 0 },\n      uMinPx: { value: new THREE.Vector2(...minPx) },",
      file,
    );
  }

  // =========================================================================
  // 3. CANVAS FINISH PASS (Volumetric fog, Depth blur, Bloom, Grade, Grain)
  // =========================================================================
  if (file === "/src/oilpaint/finish.js") {
    code = finishRemixSource;
  }

  // =========================================================================
  // 4. CHARACTER SCULPTING OVERHAUL — ZERO CLAY, ZERO SPIKES, FULL HAT & CLOAK
  // =========================================================================
  if (file === "/src/figure/figure.js") {
    code = `import { config } from 'remix:detail';\n${code}`;
    // 4a. Upgrade character base mesh shader (PAINT_FRAG) from smooth clay to woven impasto brushwork
    code = replace(
      code,
      `  float n = texture(tNoise, vBind.xy * uGrain + vBind.z * 1.7).r;
  float m = texture(tNoise, vBind.yx * uGrain * 0.31 + 0.4).g;
  float lit = sunAt(vWorld + Nn * 0.08) * clamp(dot(Nn, uSunDir) * 0.85 + 0.42, 0.0, 1.0);
  bool lower = vBind.y < uSplit + (n - 0.5) * 0.05;
  vec3 c = lower ? paint3(uL2, uM2, uS2, lit, n) : paint3(uL, uM, uS, lit, n);
  // light thrown up by the ground (warm, off the leaves), cool light from the sky into the shade
  c += uBounce * max(-Nn.y, 0.0) * (1.0 - lit);
  c = mix(c, c * vec3(0.86, 0.92, 1.18), (1.0 - lit) * max(Nn.y, 0.0) * 0.6);
  c *= 0.88 + 0.24 * m;
  if (!gl_FrontFacing) c *= 0.62;
  c += (lower ? uOwn2 : uOwn) * uLampCol * lampAt(vWorld, Nn);
  outC = vec4(hazed(c, vWorld), 1.0);`,
      `  // Layered oil-brush underpainting: anisotropic weave + impasto ridges + 3D rim light (never smooth clay!)
  vec2 st = vec2(vBind.x * uGrain * 2.4 + vBind.z * 2.1, vBind.y * uGrain * 0.9);
  float n = texture(tNoise, st * 0.55).r;
  float streak = texture(tNoise, vec2(st.x * 3.8, st.y * 1.1)).g;
  float weave = texture(tNoise, st * 6.5).b;
  float lit = sunSoftAt(vWorld, Nn, 0.08) * clamp(dot(Nn, uSunDir) * 0.85 + 0.40, 0.0, 1.0);
  bool lower = vBind.y < uSplit + (n - 0.5) * 0.04;
  vec3 c = lower ? paint3(uL2, uM2, uS2, lit, n * 0.6 + streak * 0.4) : paint3(uL, uM, uS, lit, n * 0.6 + streak * 0.4);
  // 3D paint layers on the base cloth & skin
  vec3 V = normalize(cameraPosition - vWorld);
  float rim = pow(1.0 - abs(dot(Nn, V)), 2.2) * (0.35 + 0.65 * max(dot(-V, uSunDir), 0.0));
  if (uPaintLayers >= 0.5) c = mix(c, c * vec3(0.78, 0.84, 1.12), smoothstep(0.55, 0.1, lit) * uShadowLayer * 0.35);
  if (uPaintLayers >= 1.5) c = mix(c, c * vec3(1.06, 1.02, 0.95), clamp(4.0 * lit * (1.0 - lit), 0.0, 1.0) * uMidLayer * 0.32);
  if (uPaintLayers >= 2.5) c += mix(uHazeSun * 0.35 + vec3(0.12, 0.09, 0.04), vec3(0.08, 0.22, 0.25), uNightMix) * rim * uRimLayer * 0.42;
  c += uBounce * max(-Nn.y, 0.0) * (1.0 - lit);
  c = mix(c, c * vec3(0.86, 0.92, 1.18), (1.0 - lit) * max(Nn.y, 0.0) * 0.6);
  // Crisp micro-impasto brush ridges across the fabric
  float ridge = (streak - 0.5) * 0.22 + (weave - 0.5) * 0.14;
  c *= 0.92 + ridge * (0.75 + 0.55 * uImpastoGain);
  c *= uEnvTint;
  if (!gl_FrontFacing) c *= 0.62;
  c += (lower ? uOwn2 : uOwn) * uLampCol * lampAt(vWorld, Nn);
  outC = vec4(hazed(c, vWorld), 1.0);`,
      file,
    );

    // 4b. Hat: 100% gapless surface-hugging strokes across crown, dark hatband, full brim & underside!
    code = replace(
      code,
      `  {
    const n = 460, pos = new Float32Array(n * 3), dir = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = (i * 2.399963) % (Math.PI * 2), brim = i % 3 !== 0;
      const r = brim ? 0.15 + 0.2 * ((i * 0.618) % 1) : 0.03 + 0.085 * ((i * 0.618) % 1);
      const y = brim ? -(r - 0.125) * 0.42 : 0.15 - r * 0.6;
      pos.set([Math.cos(a) * r, y + 0.006, Math.sin(a) * r], i * 3);
      dir.set([-Math.sin(a), 0, Math.cos(a)], i * 3);
      nrm.set(brim ? [Math.cos(a) * 0.45, 1, Math.sin(a) * 0.45] : [Math.cos(a) * 0.7, 0.7, Math.sin(a) * 0.7], i * 3);
    }
    const mesh = dabMesh(dabGeometry(n, { aPos: [pos, 3], aDir: [dir, 3], aNrm: [nrm, 3] }), dabMaterial(shared, {
      head: /* glsl */ \`in vec3 aPos; in vec3 aDir; in vec3 aNrm; uniform mat4 uHat;\`,
      body: /* glsl */ \`
        void makeDab(inout Dab d) {
          vec4 r = hash4(float(gl_InstanceID) * 3.7 + 1.0);
          vec3 P = (uHat * vec4(aPos, 1.0)).xyz;
          vec3 Nn = normalize(mat3(uHat) * aNrm);
          float lit = sunAt(P + Nn * 0.1) * clamp(dot(Nn, uSunDir) * 0.85 + 0.42, 0.0, 1.0);
          vec3 c = jitter(paint3(vec3(\${HAT[0]}), vec3(\${HAT[1]}), vec3(\${HAT[2]}), lit, r.x), r.yzw, 0.4);
          c += \${own(HAT)} * uLampCol * lampAt(P, Nn);
          d.pos = P; d.dir = mat3(uHat) * aDir;
          d.size = vec2(0.065, 0.15) * (0.8 + 0.5 * r.y);
          d.turnabout = 1.0;
          d.c1 = hazed(c, P); d.c2 = hazed(c * 1.25, P);
          d.seed = float(gl_InstanceID); d.lift = 0.4;
        }\`,
      uniforms: { uHat: { value: hat.matrixWorld } },
      minPx: [3, 6], maxPx: [200, 400], cells: [0, 4],
    }), 5);
    dabs.add(mesh);
  }`,
      `  {
    // Sample directly along every segment of the exact hat lathe profile (top + band + rim + underside)
    // so there are ZERO bald bands and ZERO spikes sticking outside the brim!
    const segs = [];
    let totalW = 0;
    for (let s = 0; s < profile.length - 1; s++) {
      const p0 = profile[s], p1 = profile[s + 1];
      const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const midR = Math.max(0.03, (p0.x + p1.x) * 0.5);
      const area = len * midR * 6.283;
      totalW += area;
      segs.push({ p0, p1, sum: totalW, under: false });
      if (s >= 4) {
        totalW += area * 0.55;
        segs.push({ p0, p1, sum: totalW, under: true });
      }
    }
    const n = Math.round(1050 * config.character);
    const pos = new Float32Array(n * 3), dir = new Float32Array(n * 3), nrm = new Float32Array(n * 3), meta = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * totalW;
      let seg = segs[segs.length - 1];
      for (let s = 0; s < segs.length; s++) { if (segs[s].sum >= u) { seg = segs[s]; break; } }
      const f = ((i * 0.6180339887) % 1);
      const a = (i * 2.39996323) % (Math.PI * 2);
      const rRaw = seg.p0.x + (seg.p1.x - seg.p0.x) * f;
      const r = Math.min(rRaw, 0.352);
      const y = seg.p0.y + (seg.p1.y - seg.p0.y) * f;
      const dr = seg.p1.x - seg.p0.x, dy = seg.p1.y - seg.p0.y;
      const nl = Math.hypot(dr, dy) || 1;
      // Outward normal perpendicular to lathe profile
      let nr = -dy / nl, ny = dr / nl;
      if (seg.under) { nr = -nr; ny = -ny; }
      const ca = Math.cos(a), sa = Math.sin(a);
      const nx = ca * nr, nz = sa * nr;
      const isBand = !seg.under && r > 0.112 && r < 0.146;
      const rimEdge = Math.max(0, (r - 0.31) / 0.06);
      const across = (isBand ? 0.028 : r < 0.13 ? 0.036 : 0.042) * (1 - 0.35 * rimEdge);
      const along = (isBand ? 0.064 : r < 0.13 ? 0.070 : 0.084) * (1 - 0.35 * rimEdge);
      pos.set([ca * r, y, sa * r], i * 3);
      dir.set([-sa, 0, ca], i * 3);
      nrm.set([nx, ny, nz], i * 3);
      meta.set([across, along, isBand ? 1 : 0, seg.under ? 1 : 0], i * 4);
    }
    const mesh = dabMesh(dabGeometry(n, { aPos: [pos, 3], aDir: [dir, 3], aNrm: [nrm, 3], aMeta: [meta, 4] }), dabMaterial(shared, {
      head: /* glsl */ \`in vec3 aPos; in vec3 aDir; in vec3 aNrm; in vec4 aMeta; uniform mat4 uHat;\`,
      body: /* glsl */ \`
        void makeDab(inout Dab d) {
          vec4 r = hash4(float(gl_InstanceID) * 3.7 + 1.0);
          vec3 P = (uHat * vec4(aPos, 1.0)).xyz;
          vec3 Nn = normalize(mat3(uHat) * aNrm);
          if (dot(Nn, normalize(cameraPosition - P)) < -0.15) { d.alive = 0.0; return; }
          float lit = sunSoftAt(P, Nn, 0.08) * clamp(dot(Nn, uSunDir) * 0.85 + 0.42, 0.0, 1.0);
          vec3 c = jitter(paint3(vec3(\${HAT[0]}), vec3(\${HAT[1]}), vec3(\${HAT[2]}), lit, r.x), r.yzw, 0.34);
          // Woven dark leather / burgundy hatband right at the base of the crown
          if (aMeta.z > 0.5) c = mix(c * vec3(0.42, 0.24, 0.20), vec3(0.32, 0.14, 0.12) * (0.5 + 0.7 * lit), 0.78);
          if (aMeta.w > 0.5) c *= 0.72;
          c += \${own(HAT)} * uLampCol * lampAt(P, Nn);
          d.pos = P; d.dir = mat3(uHat) * aDir; d.nrm = Nn;
          d.lie = 1.0;
          d.height = 0.004 + 0.005 * r.z + aMeta.z * 0.003;
          d.size = aMeta.xy * (0.86 + 0.28 * r.y);
          d.turnabout = 1.0;
          d.c1 = hazed(c, P); d.c2 = hazed(c * 1.18, P);
          d.seed = float(gl_InstanceID); d.lift = 0.0;
        }\`,
      uniforms: { uHat: { value: hat.matrixWorld }, uContain: { value: 1.0 }, uDryGain: { value: 0.22 } },
      minPx: [2.5, 4.5], maxPx: [140, 240], cells: [0, 4],
    }), 5);
    dabs.add(mesh);
  }`,
      file,
    );

    // 4c. Cloak: 4x denser 2x2 bilinear surface-hugging wool strokes + tailored hem border, zero spikes!
    code = replace(
      code,
      `  // dabs that ride on the cloth: one at every point and one in every square, laid down the fall of it
  const nd = (cols - 1) * (rows - 1);
  const dPos = new Float32Array(nd * 3), dDir = new Float32Array(nd * 3), dNrm = new Float32Array(nd * 3);
  const cloakDabGeometry = dabGeometry(nd, { aPos: [dPos, 3], aDir: [dDir, 3], aNrm: [dNrm, 3] }, true);
  const cloakDabs = dabMesh(cloakDabGeometry, dabMaterial(shared, {
    head: /* glsl */ \`in vec3 aPos; in vec3 aDir; in vec3 aNrm;\`,
    body: /* glsl */ \`
      void makeDab(inout Dab d) {
        vec4 r = hash4(float(gl_InstanceID) * 1.9 + 7.0);
        vec3 Nn = normalize(aNrm);
        if (dot(Nn, cameraPosition - aPos) < 0.0) Nn = -Nn;
        float lit = sunAt(aPos + Nn * 0.1) * clamp(dot(Nn, uSunDir) * 0.85 + 0.42, 0.0, 1.0);
        vec3 c = paint3(vec3(\${CLOAK[0]}), vec3(\${CLOAK[1]}), vec3(\${CLOAK[2]}), lit, r.x);
        c += uBounce * max(-Nn.y, 0.0) * (1.0 - lit);
        c = jitter(c, r.yzw, 0.35);
        c += \${own(CLOAK)} * uLampCol * lampAt(aPos, Nn);
        d.pos = aPos; d.dir = aDir;
        d.size = vec2(0.105, 0.19) * (0.8 + 0.4 * r.y);
        d.turnabout = 1.0;
        d.c1 = hazed(c, aPos); d.c2 = hazed(c * 1.3 + vec3(0.0, 0.02, 0.04), aPos);
        d.seed = float(gl_InstanceID); d.lift = 0.2;
      }\`,
    minPx: [3, 7], maxPx: [200, 500], cells: [0, 4],
  }), 5);`,
      `  // Surface-hugging 2x2 sub-grid of strokes inside every cloak quad: lush woven folds, ZERO spikes!
  const SUB = 2;
  const nd = (cols - 1) * (rows - 1) * SUB * SUB;
  const dPos = new Float32Array(nd * 3), dDir = new Float32Array(nd * 3), dNrm = new Float32Array(nd * 3), dHem = new Float32Array(nd * 2);
  {
    let hIdx = 0;
    for (let j = 0; j < rows - 1; j++)
      for (let i = 0; i < cols - 1; i++)
        for (let sj = 0; sj < SUB; sj++)
          for (let si = 0; si < SUB; si++) {
            const vFrac = (j + (sj + 0.5) / SUB) / (rows - 1);
            const isHem = j === rows - 2 && sj === SUB - 1 ? 1 : j === 0 && sj === 0 ? 0.5 : 0;
            dHem[hIdx * 2] = vFrac; dHem[hIdx * 2 + 1] = isHem; hIdx++;
          }
  }
  const cloakDabGeometry = dabGeometry(nd, { aPos: [dPos, 3], aDir: [dDir, 3], aNrm: [dNrm, 3] }, true);
  cloakDabGeometry.setAttribute('aHem', new THREE.InstancedBufferAttribute(dHem, 2));
  const cloakDabs = dabMesh(cloakDabGeometry, dabMaterial(shared, {
    head: /* glsl */ \`in vec3 aPos; in vec3 aDir; in vec3 aNrm; in vec2 aHem;\`,
    body: /* glsl */ \`
      void makeDab(inout Dab d) {
        vec4 r = hash4(float(gl_InstanceID) * 1.9 + 7.0);
        vec3 Nn = normalize(aNrm);
        if (dot(Nn, cameraPosition - aPos) < 0.0) Nn = -Nn;
        float lit = sunSoftAt(aPos, Nn, 0.08) * clamp(dot(Nn, uSunDir) * 0.85 + 0.42, 0.0, 1.0);
        vec3 c = paint3(vec3(\${CLOAK[0]}), vec3(\${CLOAK[1]}), vec3(\${CLOAK[2]}), lit, r.x);
        // Subtle woven hem embroidery & deeper shoulder folds
        if (aHem.y > 0.75) c = mix(c * 0.65, vec3(0.58, 0.44, 0.24) * (0.45 + 0.75 * lit), 0.38);
        else if (aHem.y > 0.25) c *= 0.88;
        c += uBounce * max(-Nn.y, 0.0) * (1.0 - lit);
        c = jitter(c, r.yzw, 0.30);
        c += \${own(CLOAK)} * uLampCol * lampAt(aPos, Nn);
        d.pos = aPos; d.dir = aDir; d.nrm = Nn;
        d.lie = 1.0;
        d.height = 0.005 + 0.006 * r.z;
        // Tightly tailored to cloth sub-quad so hem & collar never spike out
        float edgeTrim = aHem.y > 0.2 ? 0.78 : 1.0;
        d.size = vec2(0.056, 0.102) * edgeTrim * (0.86 + 0.28 * r.y);
        d.turnabout = 1.0;
        d.c1 = hazed(c, aPos); d.c2 = hazed(c * 1.20 + vec3(0.0, 0.015, 0.03), aPos);
        d.seed = float(gl_InstanceID); d.lift = 0.0;
      }\`,
    uniforms: { uContain: { value: 1.0 }, uDryGain: { value: 0.22 } },
    minPx: [2.2, 5], maxPx: [140, 260], cells: [0, 4],
  }), 5);`,
      file,
    );

    // 4d. Update bilinear sub-quad cloak dab placement every frame
    code = replace(
      code,
      `    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < cols - 1; i++) {
        const a = (i + j * cols) * 3, b = a + 3, c = a + cols * 3, e = c + 3;
        put((p[a] + p[b] + p[c] + p[e]) / 4, (p[a + 1] + p[b + 1] + p[c + 1] + p[e + 1]) / 4, (p[a + 2] + p[b + 2] + p[c + 2] + p[e + 2]) / 4,
          p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2], nrm[a], nrm[a + 1], nrm[a + 2]);
      }
    }`,
      `    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < cols - 1; i++) {
        const a = (i + j * cols) * 3, b = a + 3, c = a + cols * 3, e = c + 3;
        for (let sj = 0; sj < SUB; sj++) {
          const v = (sj + 0.5) / SUB, iv = 1 - v;
          for (let si = 0; si < SUB; si++) {
            const u = (si + 0.5) / SUB, iu = 1 - u;
            const w00 = iu * iv, w10 = u * iv, w01 = iu * v, w11 = u * v;
            const px = p[a] * w00 + p[b] * w10 + p[c] * w01 + p[e] * w11;
            const py = p[a + 1] * w00 + p[b + 1] * w10 + p[c + 1] * w01 + p[e + 1] * w11;
            const pz = p[a + 2] * w00 + p[b + 2] * w10 + p[c + 2] * w01 + p[e + 2] * w11;
            const dx = (p[c] - p[a]) * iu + (p[e] - p[b]) * u;
            const dy = (p[c + 1] - p[a + 1]) * iu + (p[e + 1] - p[b + 1]) * u;
            const dz = (p[c + 2] - p[a + 2]) * iu + (p[e + 2] - p[b + 2]) * u;
            const nx = nrm[a] * w00 + nrm[b] * w10 + nrm[c] * w01 + nrm[e] * w11;
            const ny = nrm[a + 1] * w00 + nrm[b + 1] * w10 + nrm[c + 1] * w01 + nrm[e + 1] * w11;
            const nz = nrm[a + 2] * w00 + nrm[b + 2] * w10 + nrm[c + 2] * w01 + nrm[e + 2] * w11;
            put(px, py, pz, dx, dy, dz, nx, ny, nz);
          }
        }
      }
    }`,
      file,
    );

    // 4e. Increase & tailor body/clothes/boots/hair pin density & sizes
    code = replace(
      code,
      `  if (suit) parts.push({ mesh: suit, count: 520, style: (p) => ({ pal: p.y < 0.98 ? 1 : 0, size: [0.055, 0.12], dir: Math.abs(p.x) > 0.2 && p.y > 1.3 ? OUT : UP }) });
  // skin only where it shows: the head and neck, and the arms past the sleeves
  if (skin) parts.push({
    mesh: skin, count: 230, accept: (p) => p.y > 1.52 || Math.abs(p.x) > 0.37,
    style: (p, n) => (Math.abs(p.x) > 0.37
      ? { pal: 2, size: Math.abs(p.x) > 0.78 ? [0.022, 0.04] : [0.034, 0.08], dir: OUT }
      : { pal: 2, size: [0.028, 0.05], dir: new THREE.Vector3().crossVectors(UP, n).add(new THREE.Vector3(0, 0.3, 0)) }),
  });
  if (shoes) parts.push({ mesh: shoes, count: 70, style: () => ({ pal: 3, size: [0.045, 0.085], dir: FWD }) });
  if (hair) parts.push({ mesh: hair, count: 50, style: () => ({ pal: 4, size: [0.035, 0.07], dir: UP }) });`,
      `  const chD = config.character;
  if (suit) parts.push({ mesh: suit, count: Math.round(1150 * chD), style: (p) => ({ pal: p.y < 0.98 ? 1 : 0, size: [0.034, 0.070], dir: Math.abs(p.x) > 0.2 && p.y > 1.3 ? OUT : UP }) });
  // skin only where it shows: the head and neck, and the arms past the sleeves
  if (skin) parts.push({
    mesh: skin, count: Math.round(420 * chD), accept: (p) => p.y > 1.52 || Math.abs(p.x) > 0.37,
    style: (p, n) => (Math.abs(p.x) > 0.37
      ? { pal: 2, size: Math.abs(p.x) > 0.78 ? [0.017, 0.032] : [0.024, 0.054], dir: OUT }
      : { pal: 2, size: [0.020, 0.038], dir: new THREE.Vector3().crossVectors(UP, n).add(new THREE.Vector3(0, 0.3, 0)) }),
  });
  if (shoes) parts.push({ mesh: shoes, count: Math.round(180 * chD), style: () => ({ pal: 3, size: [0.028, 0.056], dir: FWD }) });
  if (hair) parts.push({ mesh: hair, count: Math.round(160 * chD), style: () => ({ pal: 4, size: [0.024, 0.050], dir: UP }) });`,
      file,
    );
  }

  // 4f. Body pins: interior triangle sampling + surface-hugging tangent alignment (d.lie = 1.0)!
  if (file === "/src/oilpaint/pins.js") {
    code = replace(
      code,
      `      const v = at(lo, Math.floor(rand() * 3));
      const p = new THREE.Vector3().fromBufferAttribute(pos, v), n = new THREE.Vector3().fromBufferAttribute(nrm, v);`,
      `      const k0 = Math.floor(rand() * 3), k1 = (k0 + 1) % 3, k2 = (k0 + 2) % 3;
      const v = at(lo, k0), v1 = at(lo, k1), v2 = at(lo, k2);
      // Sample smoothly inside the triangle while anchoring skin weights at v0
      let u1 = rand() * 0.42, u2 = rand() * (0.42 - u1), u0 = 1 - u1 - u2;
      const p = new THREE.Vector3().fromBufferAttribute(pos, v).multiplyScalar(u0)
        .addScaledVector(a.fromBufferAttribute(pos, v1), u1)
        .addScaledVector(b.fromBufferAttribute(pos, v2), u2);
      const n = new THREE.Vector3().fromBufferAttribute(nrm, v).multiplyScalar(u0)
        .addScaledVector(a.fromBufferAttribute(nrm, v1), u1)
        .addScaledVector(b.fromBufferAttribute(nrm, v2), u2).normalize();`,
      file,
    );
    code = replace(
      code,
      `        d.pos = aPos;
        d.dir = aDir;
        d.size = aData.yz * (0.8 + 0.45 * r.y);
        d.c1 = hazed(c, aPos);
        d.c2 = hazed(jitter(c * 1.22, r.wxy, 0.5), aPos);
        d.seed = aData.x;
        d.lift = 0.3;
        d.turnabout = 1.0;
      }\`,
    minPx: [2.5, 4], maxPx: [200, 400], cells: [0, 6],`,
      `        d.pos = aPos;
        d.dir = aDir;
        d.nrm = Nn;
        d.lie = 1.0;
        d.height = 0.004 + 0.005 * r.z;
        d.size = aData.yz * (0.86 + 0.28 * r.y);
        d.c1 = hazed(c, aPos);
        d.c2 = hazed(jitter(c * 1.18, r.wxy, 0.42), aPos);
        d.seed = aData.x;
        d.lift = 0.0;
        d.turnabout = 1.0;
      }\`,
    uniforms: { uContain: { value: 1.0 }, uDryGain: { value: 0.25 } },
    minPx: [2.0, 3.5], maxPx: [120, 220], cells: [0, 6],`,
      file,
    );
  }

  // =========================================================================
  // 5. GROUND RINGS, FOREST, TRUNKS, FLOOR, LAND, SKY
  // =========================================================================
  if (file === "/src/oilpaint/ground.js") {
    code = `import { config } from 'remix:detail';\nimport { ringQuadrants } from 'remix:batches';\n${code}`;
    code = replace(code, 'const float RN = ${n}.0;', 'in float aRingId;\nconst float RN = ${n}.0;', file);
    code = replace(code, 'float id = float(gl_InstanceID);', 'float id = aRingId;', file);
    code = replace(
      code,
      "export function groundRings(shared, { head = '', body, per, n, cell0, levels, minPx, maxPx, cells }) {",
      "export function groundRings(shared, { head = '', body, per, n, cell0, levels, minPx, maxPx, cells, uniforms = {}, setupMaterial }) {",
      file,
    );
    code = replace(
      code,
      "head: head + RING(n), body, minPx, maxPx, cells,",
      "head: head + RING(n), body, minPx, maxPx, cells, uniforms,",
      file,
    );
    code = replace(
      code,
      `  const group = new THREE.Group();
  const geometry = dabGeometry(n * n * per);
  const list = [];
  for (let k = 0; k < levels; k++) {
    const cell = cell0 * 2 ** k;
    const material = dabMaterial(shared, {
      head: head + RING(n), body, minPx, maxPx, cells, uniforms,
      uniforms: {
        uCell: { value: cell }, uCell0: { value: cell0 }, uOrigin: { value: new THREE.Vector2() }, uLevel: { value: k }, uTop: { value: levels - 1 },
        // a level's grid has to reach as far as its dabs are drawn: twice as far with each level
        uNear: { value: (n * cell0 / 4) * 0.92 },
      },
    });
    const mesh = dabMesh(geometry, material, 2);
    group.add(mesh);
    list.push({ cell, material });
  }
  return {
    group,
    follow(x, z) { for (const l of list) l.material.uniforms.uOrigin.value.set(Math.floor(x / l.cell), Math.floor(z / l.cell)); },
  };`,
      `  const groundDetail = Math.sqrt(config.ground);
  n = Math.ceil(n * groundDetail / 2) * 2;
  cell0 /= groundDetail;
  const group = new THREE.Group();
  const makeQuads = radius => ringQuadrants(n, per, radius).map(q => ({ ...q, geo: dabGeometry(q.ids.length, { aRingId: [q.ids, 1] }) }));
  const innerQuads = makeQuads(n * 0.46);
  const outerQuads = makeQuads(n * 0.50);
  const list = [];
  for (let k = 0; k < levels; k++) {
    const cell = cell0 * 2 ** k;
    const material = dabMaterial(shared, {
      head: head + RING(n), body, minPx, maxPx, cells,
      uniforms: {
        ...uniforms,
        uCell: { value: cell }, uCell0: { value: cell0 }, uOrigin: { value: new THREE.Vector2() }, uLevel: { value: k }, uTop: { value: levels - 1 },
        uNear: { value: (n * cell0 / 4) * 0.92 },
      },
    });
    setupMaterial?.(material);
    const quads = k === levels - 1 ? outerQuads : innerQuads;
    const radius = Math.hypot(n * 0.28 * cell + 3.0 * cell, 220);
    const entries = quads.map(q => {
      const geo = new THREE.InstancedBufferGeometry();
      geo.instanceCount = q.geo.instanceCount;
      geo.setIndex(q.geo.index);
      for (const [attrName, attr] of Object.entries(q.geo.attributes)) geo.setAttribute(attrName, attr);
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius);
      const mesh = dabMesh(geo, material, 2);
      mesh.frustumCulled = true;
      group.add(mesh);
      return { sphere: geo.boundingSphere, sx: q.sx, sz: q.sz };
    });
    list.push({ cell, material, entries });
  }
  return {
    group,
    follow(x, z) {
      const fy = shared.uFocus?.value?.y ?? 0;
      for (const l of list) {
        const ox = Math.floor(x / l.cell), oz = Math.floor(z / l.cell);
        l.material.uniforms.uOrigin.value.set(ox, oz);
        for (const e of l.entries) e.sphere.center.set((ox + e.sx * n * 0.5) * l.cell, fy, (oz + e.sz * n * 0.5) * l.cell);
      }
    },
  };`,
      file,
    );
  }

  if (file === "/src/night/paint.js") {
    code = replace(
      code,
      `float moonOn(vec3 P, vec3 Nn) {
  return woodSunAt(P + Nn * 0.6 + vec3(0.0, 0.3, 0.0)) * clamp(dot(Nn, uSunDir) * 1.4 + 0.06, 0.0, 1.0);
}`,
      `float moonOn(vec3 P, vec3 Nn) {
  return woodSunAt(P + Nn * 0.6 + vec3(0.0, 0.3, 0.0)) * clamp(dot(Nn, uSunDir) * 1.4 + 0.06, 0.0, 1.0);
}
float moonSoftAt(vec3 P, vec3 Nn) {
  vec3 p = P + Nn * 0.6 + vec3(0.0, 0.3, 0.0);
  float s = woodSunAt(p) + woodSunAt(p + vec3(0.5, 0.0, 0.3)) + woodSunAt(p + vec3(-0.45, 0.0, 0.4)) + woodSunAt(p + vec3(0.15, 0.0, -0.5));
  return s * 0.25 * clamp(dot(Nn, uSunDir) * 1.4 + 0.06, 0.0, 1.0);
}`,
      file,
    );
    code = replace(
      code,
      "  return mix(airColour(v), c, smoothstep(0.0, 0.06, v.y));",
      `  vec3 polarDay = mix(vec3(0.52, 0.62, 0.72), vec3(0.24, 0.40, 0.62), up);
  c = mix(polarDay, c, clamp(uNightMix * 1.15, 0.0, 1.0));
  return mix(airColour(v), c, smoothstep(0.0, 0.06, v.y));`,
      file,
    );
  }

  if (file === "/src/world/forest.js") {
    code = `import { config } from 'remix:detail';\nimport { batchDabs } from 'remix:batches';\n${code}`;
    code = replace(
      code,
      "float lit = sunAt(P + Nn * 0.35) * clamp(dot(Nn, uSunDir) * 1.2 + 0.25, 0.0, 1.0);",
      "float lit = sunSoftAt(P, Nn, 0.35) * clamp(dot(Nn, uSunDir) * 1.2 + 0.25, 0.0, 1.0);",
      file,
    );
    // Birch bark (k == 1): horizontal dark lenticel dashes and warm banding, instead of the old speckle.
    code = replace(
      code,
      "  vec3 c = paint3(BARK_L[k], BARK_M[k], BARK_S[k], lit, r);\n  c += vec3(0.1, 0.045, 0.0) * (1.0 - lit) * exp(-foot * 0.45);\n  return c;",
      `  vec3 c = paint3(BARK_L[k], BARK_M[k], BARK_S[k], lit, r);
  c += vec3(0.1, 0.045, 0.0) * (1.0 - lit) * exp(-foot * 0.45);
  if (k == 1) {
    // lenticels: short dark dashes that run round the trunk, stretched along the bark's grain
    float ang = atan(Nn.z, Nn.x);
    float lent = smoothstep(0.80, 0.93, texture(tNoise, vec2(ang * 2.6, P.y * 3.4)).b);
    c = mix(c, vec3(0.13, 0.11, 0.15), lent * 0.82);
    // warm horizontal bands where the bark has peeled
    float band = smoothstep(0.62, 0.86, texture(tNoise, vec2(ang * 0.9 + 3.1, P.y * 0.55)).g);
    c = mix(c, c * vec3(1.04, 0.98, 0.9) + vec3(0.04, 0.02, 0.0), band * 0.45);
  }
  return c;`,
      file,
    );
    // Sculpted impasto bark underpainting on tree trunks so trunks never read as smooth tubes
    code = replace(
      code,
      `        float grain = texture(tNoise, vec2(atan(Nn.z, Nn.x) * 1.3 + vData.y, vWorld.y * 0.07)).r;
        vec3 c = bark(int(vData.x + 0.5), vWorld, Nn, grain, vData.z) * (0.72 + 0.3 * grain);
        outC = vec4(hazed(c, vWorld), 1.0);`,
      `        float ang = atan(Nn.z, Nn.x);
        float grain = texture(tNoise, vec2(ang * 1.4 + vData.y, vWorld.y * 0.07)).r;
        float ridge = texture(tNoise, vec2(ang * 4.5 + vData.y, vWorld.y * 0.35)).g;
        vec3 c = bark(int(vData.x + 0.5), vWorld, Nn, grain, vData.z) * (0.74 + 0.26 * grain + (ridge - 0.5) * 0.22);
        vec3 V = normalize(cameraPosition - vWorld);
        float rim = pow(1.0 - abs(dot(Nn, V)), 2.2) * max(dot(-V, uSunDir), 0.0);
        c += uHazeSun * rim * uRimLayer * 0.22;
        c *= uEnvTint;
        c += vec3(0.65, 0.45, 0.26) * uLampCol * lampAt(vWorld, Nn);
        outC = vec4(hazed(c, vWorld), 1.0);`,
      file,
    );
    code = replace(
      code,
      "const limbs = t.hero ? 9 : t.type === BIRCH ? 4 : 5 + Math.floor(rand() * 3);",
      "const limbs = t.hero ? 9 : t.type === BIRCH ? Math.round(4 * config.lushness) : 5 + Math.floor(rand() * 3);",
      file,
    );
    code = replace(
      code,
      "const perLobe = full ? (t.hero ? 150 : 54) : some ? 20 : 11;",
      "const perLobe = Math.round((full ? (t.hero ? 150 : 54) : some ? 20 : 11) * config.foliage * Math.sqrt(config.lushness));",
      file,
    );
    code = replace(
      code,
      "for (let i = 0; i < (t.hero ? 8 : 3); i++) treeLobes.push(",
      "for (let i = 0, nCrown = Math.round((t.hero ? 8 : 3) * config.lushness); i < nCrown; i++) treeLobes.push(",
      file,
    );
    code = replace(
      code,
      "const touch = full ? (t.hero ? 0.2 : 0.27) : 0.4;",
      "const touch = (full ? (t.hero ? 0.22 : 0.29) : 0.42) * 0.94;",
      file,
    );
    code = replace(
      code,
      "const marks = full ? Math.round(110 + t.r * 150) : some ? 36 : 0;",
      `const marks = Math.round((full ? Math.round(110 + t.r * 150) : some ? 36 : 0) * (t.type === BIRCH ? config.birch * 1.45 : 1.15));
    if (t.type === BIRCH) treeLobes.push(...Array.from({ length: Math.round(3 * config.birch) }, () => [crown.x + (rand() - 0.5) * spread, crown.y + (rand() - 0.5) * 4, crown.z + (rand() - 0.5) * spread, 0.9 + rand() * 0.7]));`,
      file,
    );
    // Bark dabs hug trunk surfaces cleanly (`d.lie = 1.0` on trunks, directional on fine twigs) — zero spiky trunks!
    code = replace(
      code,
      `        d.turnabout = 1.0;
        d.pos = aPos;
        d.size = vec2(aData.y, aData.w);
        d.c1 = hazed(c, aPos);
        d.c2 = hazed(jitter(c * 1.2 + vec3(0.02, 0.02, 0.05), r.wxy, 0.6), aPos);
        d.seed = aData.x;
        d.lift = 0.5;
      }\`,
    minPx: [3, 10], maxPx: [120, 500], cells: [0, 4],`,
      `        c += vec3(0.75, 0.55, 0.35) * uLampCol * lampAt(aPos, Nn);
        d.turnabout = 1.0;
        d.pos = aPos;
        d.nrm = Nn;
        bool isTrunk = aData.y > 0.105;
        d.lie = isTrunk ? 1.0 : 0.0;
        d.height = isTrunk ? (0.012 + 0.016 * r.z) : 0.0;
        d.size = vec2(aData.y, aData.w);
        d.c1 = hazed(c, aPos);
        d.c2 = hazed(jitter(c * 1.18 + vec3(0.02, 0.02, 0.05), r.wxy, 0.52), aPos);
        d.seed = aData.x;
        d.lift = 0.0;
      }\`,
    uniforms: { uContain: { value: 0.92 }, uDryGain: { value: 0.48 } },
    minPx: [3, 9], maxPx: [110, 420], cells: [0, 4],`,
      file,
    );
    // Leaves: soft shade, 3D surface normals for rim & multi-layer paint, fine far detail
    code = replace(
      code,
      "float sun = mix(0.5, 1.0, sunAt(P + Nn * 0.9));",
      "float sun = mix(0.5, 1.0, sunSoftAt(P, Nn, 0.9));",
      file,
    );
    code = replace(
      code,
      "float turn = (q.y - 0.5) * 2.0 + sin(uTime * 3.0 + r.w * 50.0) * 0.5 * gust;",
      "float turn = (q.y - 0.5) * mix(2.0, 0.5, uHarmony) + sin(uTime * 3.0 + r.w * 50.0) * mix(0.5, 0.22, uHarmony) * gust;",
      file,
    );
    code = replace(
      code,
      "d.pos = P;",
      "d.pos = P; d.nrm = normalize(Nn);\n        d.cell = aData.w > 0.5 ? 22.0 : (q.x < 0.38 ? 19.0 : q.x < 0.72 ? 17.0 : 16.0);",
      file,
    );
    code = replace(
      code,
      "d.size = vec2(s, s * (aData.w > 0.5 ? 1.2 : 1.5 + 0.5 * q.z));",
      `float drawn = aData.w > 0.5 ? 1.0 : mix(1.0, 1.14, uClarity);
        float farSoft = mix(1.0, 0.86, smoothstep(35.0, 180.0, dist)) / max(0.75, uFarDetail);
        d.size = vec2(s / mix(1.0, uFoliage, 0.35), s * (aData.w > 0.5 ? 1.25 : 1.38 + 0.32 * q.z) * drawn) * mix(1.0, farSoft, smoothstep(45.0, 180.0, dist));`,
      file,
    );
    code = replace(
      code,
      "float keep = mix(1.0, 0.3, smoothstep(35.0, 130.0, dist));",
      "float keep = mix(1.0, clamp(0.78 * uFarDetail, 0.45, 0.96), smoothstep(40.0, 260.0, dist));",
      file,
    );
    code = replace(code, '        float gust = gustAt(aPos.xz);',
      '        if (!brushVisible(aPos, 2.2, 115.0)) { d.alive = 0.0; return; }\n        float gust = gustAt(aPos.xz);', file);
    code = replace(code, "maxPx: [64, 100], cells: [4, 2],", "maxPx: [56, 86], cells: [4, 2],", file);
    code = replace(
      code,
      "for (let j = 0; j < 12; j++) {",
      "for (let j = 0, nLeaf = Math.round(12 * config.foliage * config.lushness); j < nLeaf; j++) {",
      file,
    );
  }

  if (file === "/src/world/floor.js") {
    code = `import { config } from 'remix:detail';\n${code}`;
    code = replace(
      code,
      "d.size = uCell0 * vec2(1.05 + 0.5 * r.z, 1.7 + 0.9 * r.w) * lod;",
      "d.size = uCell0 * vec2(1.28 + 0.55 * r.z, 1.98 + 0.95 * r.w) * lod;\n  d.cell = q.x < 0.34 ? 10.0 : q.x < 0.68 ? 16.0 : q.x < 0.88 ? 19.0 : 0.0;",
      file,
    );
    code = replace(
      code,
      "const carpetRings = groundRings(shared, { head: LITTER, body: carpet, per: 3, n: 192, cell0: 0.14, levels: 6, minPx: [5, 9], maxPx: [4000, 4000], cells: [0, 8] });",
      "const carpetRings = groundRings(shared, { head: LITTER, body: carpet, per: 3, n: 192, cell0: 0.14, levels: 7, minPx: [5, 9], maxPx: [4000, 4000], cells: [0, 8], uniforms: { uDryGain: { value: 0.34 } } });",
      file,
    );
    code = replace(
      code,
      "const growthRings = groundRings(shared, { head: LITTER, body: growth, per: 6, n: 96, cell0: 0.42, levels: 4, minPx: [2.5, 12], maxPx: [60, 420], cells: [0, 4] });",
      "const growthRings = groundRings(shared, { head: LITTER, body: growth, per: Math.round(6 * config.grass), n: 128, cell0: 0.34, levels: 5, minPx: [1.4, 6], maxPx: [60, 420], cells: [0, 4] });",
      file,
    );
    code = replace(
      code,
      "float lit = sunAt(P + vec3(0.0, 0.3, 0.0));",
      "float lit = sunSoftAt(P, vec3(0.0, 1.0, 0.0), 0.3);",
      file,
    );
    code = replace(
      code,
      "d.size = vec2(mix(0.17, 0.04, grass) * big * (0.8 + 0.5 * f.x), tall);",
      "d.size = vec2(mix(0.17, 0.04, grass) * big * (0.8 + 0.5 * f.x) * mix(1.0, 0.78, uClarity) / mix(1.0, uGrass, 0.45), tall);",
      file,
    );
    code = replace(code, '  vec3 Nn = normalAt(xz);',
      '  if (!brushVisible(P, 6.0 * uCell0 * lod + 0.28, 4.0)) { d.alive = 0.0; return; }\n  vec3 Nn = normalAt(xz);', file);
    code = replace(code, '  float gust = gustAt(xz);',
      '  if (!brushVisible(P, 13.0, 17.0)) { d.alive = 0.0; return; }\n  float gust = gustAt(xz);', file);
  }

  if (file === "/src/world/leaves.js") {
    code = replace(
      code,
      "d.size = vec2(0.085, 0.13) * (0.7 + 0.7 * r.x) * (0.55 + 0.45 * abs(turnOver));",
      "d.size = vec2(0.085, 0.13) * (0.7 + 0.7 * r.x) * (0.55 + 0.45 * abs(turnOver)) * mix(1.0, 0.8, uClarity);",
      file,
    );
  }

  if (file === "/src/world/land.js") {
    code = `import { config } from 'remix:detail';\n${code}`;
    code = replace(
      code,
      "  h -= 0.28 * Math.exp(-(wd * wd) / 3.2); // the way is worn a little into it\n  return h;",
      "  h -= 0.28 * Math.exp(-(wd * wd) / 3.2); // the way is worn a little into it\n  h += (config.relief - 1.0) * (1.7 * noise(x / 12.7 + 7.3, z / 12.7 - 2.1) + 0.55 * noise(x / 3.4 + 1.2, z / 3.4 + 9.4));\n  return h;",
      file,
    );
  }

  if (file === "/src/world/sky.js") {
    // Day -> Sunset -> Starry Deep Night sky + distant rolling autumn hills & painted clouds
    code = replace(
      code,
      `vec3 skyColour(vec3 v) {
  float sunward = max(dot(v, uSunDir), 0.0);
  vec3 low = airColour(v);
  vec3 high = mix(vec3(0.56, 0.68, 0.84), vec3(0.8, 0.84, 0.82), sunward * sunward);
  vec3 c = mix(low, high, smoothstep(0.0, 0.75, v.y));
  c = mix(c, vec3(1.0, 0.95, 0.78), pow(sunward, 24.0) * 0.9);
  return c;
}`,
      `vec3 skyColour(vec3 v) {
  float sunward = max(dot(v, uSunDir), 0.0);
  vec3 low = airColour(v);
  vec3 dayHigh = mix(vec3(0.56, 0.68, 0.84), vec3(0.82, 0.84, 0.80), sunward * sunward);
  vec3 nightHigh = vec3(0.015, 0.032, 0.088);
  vec3 high = mix(dayHigh, nightHigh, uNightMix);
  vec3 c = mix(low, high, smoothstep(0.0, 0.72, v.y));
  float cloud = smoothstep(0.46, 0.80, texture(tNoise, v.xz / max(0.18, abs(v.y) + 0.16) * 0.14 + vec2(uTime * 0.002, 0.0)).g);
  vec3 cloudCol = mix(mix(vec3(0.88, 0.84, 0.80), vec3(1.0, 0.93, 0.76), sunward), vec3(0.05, 0.08, 0.16), uNightMix);
  c = mix(c, cloudCol, cloud * smoothstep(0.04, 0.36, v.y) * (1.0 - smoothstep(0.45, 0.95, v.y)) * 0.42);
  float az = atan(v.x, -v.z);
  float ridgeA = 0.035 + 0.030 * sin(az * 3.0 + 0.4) + 0.015 * sin(az * 7.0 - 1.1);
  float ridgeB = 0.018 + 0.022 * cos(az * 4.0 - 0.8) + 0.011 * sin(az * 9.0 + 2.0);
  float hillA = smoothstep(ridgeA + 0.010, ridgeA - 0.006, v.y);
  float hillB = smoothstep(ridgeB + 0.008, ridgeB - 0.005, v.y);
  vec3 farHillCol = mix(vec3(0.48, 0.42, 0.50), vec3(0.82, 0.66, 0.48), sunward * 0.75) * mix(1.0, 0.25, uNightMix);
  vec3 nearHillCol = mix(vec3(0.42, 0.32, 0.34), vec3(0.76, 0.52, 0.30), sunward * 0.75) * mix(1.0, 0.22, uNightMix);
  c = mix(c, farHillCol, hillA * 0.48 * clamp(uFarDetail, 0.4, 1.5));
  c = mix(c, nearHillCol, hillB * 0.58 * clamp(uFarDetail, 0.4, 1.5));
  vec3 disc = mix(vec3(1.0, 0.95, 0.78), vec3(0.75, 0.84, 0.95), uNightMix);
  c = mix(c, disc, pow(sunward, 46.0) * mix(0.85, 0.32, uNightMix));
  return c;
}`,
      file,
    );
    code = replace(
      code,
      "d.size = vec2(46.0 + 40.0 * r.y, 150.0 + 130.0 * r.z);",
      `d.size = vec2(42.0 + 36.0 * r.y, 120.0 + 110.0 * r.z);
        d.cell = r.w < 0.45 ? 17.0 : r.w < 0.78 ? 22.0 : 16.0;`,
      file,
    );
    code = replace(
      code,
      "minPx: [10, 20], maxPx: [900, 1800], cells: [0, 8], depthTest: false, depthWrite: false,",
      "uniforms: { uDryGain: { value: 0.14 }, uEmissive: { value: 1.0 } },\n      minPx: [10, 20], maxPx: [900, 1800], cells: [0, 8], depthTest: false, depthWrite: false,",
      file,
    );
  }

  // =========================================================================
  // 6. AURORA SKY, LANTERN, CABIN, SNOW, PINES, FAR
  // =========================================================================
  if (file === "/src/night/sky.js") {
    code = replace(code, "h.edge = smoothstep(1.0, 0.8, abs(u)) * uGlow.x;", "h.edge = smoothstep(1.0, 0.8, abs(u)) * uGlow.x * uAuroraPower;", file);
    code = replace(code, "d.size = vec2(46.0 + 40.0 * r.y, 150.0 + 130.0 * r.z);", "d.size = vec2(42.0 + 36.0 * r.y, 130.0 + 110.0 * r.z);\n          d.cell = r.w < 0.45 ? 17.0 : r.w < 0.78 ? 22.0 : 16.0;", file);
    code = replace(code, "uniforms: { uImpasto: { value: 0.55 } },", "uniforms: { uImpasto: { value: 0.55 }, uDryGain: { value: 0.18 }, uEmissive: { value: 1.0 } },", file);
    code = replace(code, "uniforms: { uImpasto: { value: 0.2 } },", "uniforms: { uImpasto: { value: 0.2 }, uDryGain: { value: 0.08 }, uEmissive: { value: 1.0 } },", file);
    code = replace(code, "uniforms: { uImpasto: { value: 0.4 } },", "uniforms: { uImpasto: { value: 0.4 }, uDryGain: { value: 0.15 }, uEmissive: { value: 1.0 } },", file);
    code = replace(code, "uniforms: { uImpasto: { value: 0.9 } },", "uniforms: { uImpasto: { value: 0.9 }, uDryGain: { value: 0.45 }, uEmissive: { value: 1.0 } },", file);
    code = replace(code, "uniforms: { uGain: { value: 0.075 }, uImpasto: { value: 0.3 } },", "uniforms: { uGain: { value: 0.075 }, uImpasto: { value: 0.3 }, uDryGain: { value: 0.3 }, uEmissive: { value: 1.0 } },", file);
  }

  if (file === "/src/night/lantern.js") {
    code = replace(code, "uniforms: { uImpasto: { value: 0.3 } },", "uniforms: { uImpasto: { value: 0.2 }, uDryGain: { value: 0.1 }, uEmissive: { value: 1.0 } },", file);
  }

  if (file === "/src/night/cabin.js") {
    code = replace(code, "uniforms: { uImpasto: { value: 0.4 } },", "uniforms: { uImpasto: { value: 0.25 }, uDryGain: { value: 0.15 }, uEmissive: { value: 1.0 } },", file);
    code = code.replaceAll("uniforms: { uImpasto: { value: 0.2 } },", "uniforms: { uImpasto: { value: 0.15 }, uDryGain: { value: 0.12 }, uEmissive: { value: 1.0 } },");
  }

  if (file === "/src/night/snow.js") {
    code = `import { config, detailGeometry } from 'remix:detail';\n${code}`;
    code = replace(
      code,
      "import { dabMaterial, dabGeometry, dabMesh } from '../oilpaint/dabs.js';",
      "import { dabMaterial, dabMesh } from '../oilpaint/dabs.js';",
      file,
    );
    code = code.replaceAll("dabGeometry(", "detailGeometry(");
    // Near ground snow & rock: generous soft overlap + organic shapes so zero straight white lines or gaps appear
    code = replace(
      code,
      "d.size = uCell0 * vec2(1.0 + 0.6 * r.z, 1.9 + 1.2 * r.w) * lod;",
      "d.size = uCell0 * vec2(1.30 + 0.60 * r.z, 2.10 + 1.15 * r.w) * lod;\n    d.cell = r.w < 0.45 ? 18.0 : r.w < 0.75 ? 16.0 : 2.0;",
      file,
    );
    code = replace(
      code,
      "if (q.w > 0.955 && x > 0.6) c2 = vec3(0.72, 0.9, 0.9);",
      "if (q.w > 0.96 && x > 0.6) c2 = mix(c2, vec3(0.68, 0.88, 0.90), 0.55);",
      file,
    );
    code = replace(
      code,
      "d.size = uCell0 * vec2(0.9 + 0.5 * r.z, 2.4 + 1.6 * r.w) * lod;",
      "d.size = uCell0 * vec2(1.26 + 0.56 * r.z, 2.45 + 1.35 * r.w) * lod;\n    d.cell = r.w < 0.42 ? 17.0 : r.w < 0.76 ? 16.0 : 22.0;",
      file,
    );
    code = replace(
      code,
      "const rings = groundRings(shared, { head: NIGHT, body: near, per: 2, n: 192, cell0: 0.4, levels: 4, minPx: [5, 9], maxPx: [4000, 4000], cells: [0, 8] });",
      "const rings = groundRings(shared, { head: NIGHT, body: near, per: 2, n: 192, cell0: 0.4, levels: 5, minPx: [5, 9], maxPx: [4000, 4000], cells: [0, 8], uniforms: { uDryGain: { value: 0.32 } } });",
      file,
    );
    code = replace(
      code,
      "i < 2600000 && rock < 260000",
      "i < Math.round(2600000 * config.snow) && rock < Math.round(260000 * config.snow)",
      file,
    );
    // Far ridge & horn strokes: finely chiseled distance-scaled multi-shape mineral & puff strokes
    code = replace(
      code,
      "d.size = vec2(1.3, 3.8) * (0.65 + 0.9 * r.y) * aData.w;",
      "float dSc = mix(0.48, 0.96, smoothstep(28.0, 240.0, dist)) / max(0.75, uFarDetail);\n    d.size = vec2(0.68, 1.55) * (0.65 + 0.50 * r.y) * aData.w * dSc;\n    d.cell = r.w < 0.48 ? 18.0 : r.w < 0.78 ? 16.0 : 2.0;",
      file,
    );
    code = replace(
      code,
      "d.size = vec2(2.6, 7.5) * (0.7 + 0.8 * r.y) * aData.w;",
      "float dSc = mix(0.48, 0.96, smoothstep(28.0, 240.0, dist)) / max(0.75, uFarDetail);\n    d.size = vec2(0.95, 2.15) * (0.65 + 0.50 * r.y) * aData.w * dSc;\n    d.cell = r.w < 0.48 ? 17.0 : r.w < 0.80 ? 16.0 : 22.0;",
      file,
    );
    code = replace(
      code,
      "d.pos = P;\n  d.c1 = hazed(lampOn(jitter(c1, r.wzy, 0.3), own, P, Nn), P);",
      `vec3 Vv = normalize(cameraPosition - P);
    float glint = pow(max(dot(reflect(-uSunDir, Nn), Vv), 0.0), 22.0) * step(0.80, q.y);
    c2 += vec3(0.45, 0.62, 0.68) * glint * 0.8;
    d.pos = P;
  d.c1 = hazed(lampOn(jitter(c1, r.wzy, 0.3), own, P, Nn), P);`,
      file,
    );
    code = replace(
      code,
      "d.height = (0.03 + 0.07 * q.z) * pow(lod, 0.35);",
      "d.height = (0.04 + 0.11 * q.z + 0.06 * texture(tNoise, xz / 7.0).b) * pow(lod, 0.35);",
      file,
    );
    code = replace(
      code,
      "d.pos = P + Nn * 0.12;",
      "d.pos = P; d.nrm = Nn; d.lie = 1.0; d.height = 0.014 + 0.016 * r.z;",
      file,
    );
    code = replace(
      code,
      "minPx: [6, 14], maxPx: [150, 380], cells: [0, 8], depthWrite: false,",
      "uniforms: { uContain: { value: 0.86 }, uDryGain: { value: 0.28 } },\n    minPx: [2.4, 5], maxPx: [52, 110], cells: [0, 8], depthWrite: true,",
      file,
    );
    code = code.replaceAll("float x = moonOn(P, Nn);", "float x = moonSoftAt(P, Nn);");
  }

  if (file === "/src/night/drift.js") {
    code = replace(
      code,
      "d.size = vec2(0.035, 0.5 + 0.7 * q.z);",
      "d.size = vec2(0.068, 0.26 + 0.26 * q.z);\n          d.cell = 22.0;",
      file,
    );
  }

  if (file === "/src/night/far.js") {
    code = `import { config } from 'remix:detail';\n${code}`;
    for (const count of [52000, 46000, 40000])
      code = replace(code, `count: ${count}`, `count: Math.round(${count} * config.snow)`, file);
    code = replace(code, "i < 52000;", "i < Math.round(52000 * config.snow);", file);
    // Richer water ripple & wash forms
    code = replace(
      code,
      "d.height = 0.5;\n      }",
      "d.height = 0.5;\n        d.cell = r.w < 0.35 ? 22.0 : r.w < 0.70 ? 6.0 : 11.0;\n      }",
      file,
    );
    // 3D sloped distant mountain foothills + main ridge (instead of flat vertical 2D walls)
    code = replace(
      code,
      `    const p = new Float32Array((SEG + 1) * 2 * 3), index = [];
    for (let i = 0; i <= SEG; i++) {
      const az = (i / SEG) * Math.PI * 2, x = Math.sin(az) * o.r, z = -Math.cos(az) * o.r;
      p.set([x, -20, z, x, crest(k, az), z], i * 6);
      if (i < SEG) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    wall.setAttribute('position', new THREE.BufferAttribute(p, 3));
    wall.setIndex(index);`,
      `    const p = new Float32Array((SEG + 1) * 3 * 3), index = [];
    const baseR = o.r - 220 - k * 90, midR = o.r - 95 - k * 40;
    for (let i = 0; i <= SEG; i++) {
      const az = (i / SEG) * Math.PI * 2, sx = Math.sin(az), cz = -Math.cos(az);
      const topH = crest(k, az);
      const spur = 0.44 + 0.14 * noise(sx * 5.2 + o.seed, cz * 5.2 - o.seed);
      p.set([sx * baseR, -20, cz * baseR, sx * midR, topH * spur, cz * midR, sx * o.r, topH, cz * o.r], i * 9);
      if (i < SEG) {
        const a = i * 3, b = a + 3;
        index.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
      }
    }
    wall.setAttribute('position', new THREE.BufferAttribute(p, 3));
    wall.setIndex(index);
    wall.computeVertexNormals();`,
      file,
    );
    // Rich sculpted underpainting on distant mountains (layered snow & alpine rock)
    code = replace(
      code,
      "void main() { outC = vec4(hazed(mix(vec3(0.03, 0.05, 0.08), vec3(0.1, 0.2, 0.3), smoothstep(40.0, 420.0, vWorld.y)), vWorld), 1.0); }",
      `void main() {
        float band = texture(tNoise, vec2(vWorld.x + vWorld.z, vWorld.y * 2.2) / 2400.0).g;
        vec3 baseCol = mix(vec3(0.025, 0.045, 0.075), vec3(0.12, 0.24, 0.34), smoothstep(35.0, 520.0, vWorld.y));
        baseCol = mix(baseCol, vec3(0.06, 0.14, 0.20), band * 0.45);
        outC = vec4(hazed(baseCol, vWorld), 1.0);
      }`,
      file,
    );
    // Varied free-form multi-scale strokes on distant mountains (zero boxy slabs!)
    code = replace(
      code,
      "const rr = o.r - 40 - 60 * rand();",
      "const rr = (o.r - 220 - k * 90) * (1 - t) + (o.r - 20 - 35 * rand()) * t;",
      file,
    );
    code = replace(
      code,
      "d.size = aData.w * vec2(0.008 + 0.006 * r.z, 0.02 + 0.02 * r.w);",
      `d.size = aData.w * vec2(0.006 + 0.005 * r.z, 0.014 + 0.015 * r.w) * (1.12 - 0.58 * aData.y) * 0.62 / max(0.75, uFarDetail);
          d.cell = stone ? (r.w < 0.55 ? 18.0 : 16.0) : (r.w < 0.50 ? 17.0 : r.w < 0.82 ? 16.0 : 22.0);`,
      file,
    );
    code = replace(
      code,
      "d.c1 = hazed(jitter(c, r.yzw, 0.18) * 0.82, aPos);",
      `if (aData.y > 0.78) c = mix(c, vec3(0.52, 0.68, 0.80), 0.38);
          else if (aData.y < 0.18) c *= 0.82;
          d.c1 = hazed(jitter(c, r.yzw, 0.18) * 0.82, aPos);`,
      file,
    );
    code = replace(
      code,
      "minPx: [4, 8], maxPx: [200, 500], cells: [0, 8],",
      "uniforms: { uContain: { value: 0.82 }, uDryGain: { value: 0.28 } },\n      minPx: [3, 6], maxPx: [120, 280], cells: [0, 8],",
      file,
    );
  }

  if (file === "/src/night/pines.js") {
    code = `import { config } from 'remix:detail';\n${code}`;
    code = replace(
      code,
      "const tiers = t.full ? Math.round(5 + t.h * 0.95) : 4;",
      "const tiers = Math.round((t.full ? Math.round(5 + t.h * 0.95) : 4) * Math.sqrt(config.snow * config.lushness));",
      file,
    );
    code = replace(
      code,
      "const boughs = t.full ? Math.max(3, Math.round(3 + rad * 4.2)) : 3;",
      "const boughs = Math.round((t.full ? Math.max(3, Math.round(3 + rad * 4.2)) : 3) * Math.sqrt(config.snow * config.lushness));",
      file,
    );
    code = replace(
      code,
      "d.pos = P;\n        d.dir = aDir;",
      `d.pos = P;
        d.dir = aDir;
        d.nrm = Nn;
        d.lie = 1.0;
        d.height = 0.018 + 0.02 * r.z;`,
      file,
    );
    code = replace(
      code,
      "d.size = aData.zw * (0.85 + 0.3 * r.x);",
      "d.size = aData.zw * (0.96 + 0.34 * r.x);",
      file,
    );
    code = replace(
      code,
      "minPx: [3, 6], maxPx: [100, 210], cells: [0, 8],",
      "uniforms: { uContain: { value: 0.82 }, uDryGain: { value: 0.28 } },\n    minPx: [3, 6], maxPx: [220, 380], cells: [0, 8],",
      file,
    );
    code = replace(code, "float x = moonOn(P, Nn);", "float x = moonSoftAt(P, Nn);", file);
  }

  if (file === "/src/night/kit.js") {
    code = `import { config } from 'remix:detail';\n${code}`;
    code = replace(code, "2.6 * density;", "2.6 * density * Math.sqrt(config.lushness);", file);
    code = replace(
      code,
      "minPx: [1.5, 3], maxPx: [4000, 4000], cells: [0, 8],",
      "uniforms: { uContain: { value: 0.9 }, uDryGain: { value: 0.28 } },\n      minPx: [1.5, 3], maxPx: [4000, 4000], cells: [0, 8],",
      file,
    );
  }

  // =========================================================================
  // 7. SCENE ENTRY POINTS (Autumn src/main.js & Aurora src/night/main.js)
  // =========================================================================
  if (file === "/src/main.js") {
    code = `import { config, useSoftwarePreview, syncLiveUniforms } from 'remix:detail';\nimport { createWorldLife } from 'remix:life';\nimport { dabMaterial, dabGeometry, dabMesh } from './oilpaint/dabs.js';\nimport { clearingAt } from './world/land.js';\n${code}`;
    code = replace(code, "THREE, player, follow, camera,", "scene, worldLife, syncLiveUniforms, softwareGPU, THREE, player, follow, camera,", file);
    code = replace(
      code,
      "const frame = createFrame(renderer, shared);",
      `const frame = createFrame(renderer, shared);
const worldLife = createWorldLife({
  shared, dabMaterial, dabGeometry, dabMesh, sceneName: q.get('scene') === 'emberholm' ? 'emberholm' : 'autumn',
  heightAt, way, wayDist, clearingAt, START, config, softwareGPU, frame,
});
scene.add(worldLife.group);`,
      file,
    );
    code = replace(
      code,
      "  floor.follow(camera.position.x, camera.position.z);",
      "  worldLife.update(dt, time, root);\n  floor.follow(camera.position.x, camera.position.z);",
      file,
    );
  }

  if (file === "/src/night/main.js") {
    code = `import { config, useSoftwarePreview, syncLiveUniforms } from 'remix:detail';\nimport { createWorldLife } from 'remix:life';\nimport { dabMaterial, dabGeometry, dabMesh } from '../oilpaint/dabs.js';\nimport { CABIN } from './land.js';\n${code}`;
    code = replace(code, "THREE, player, follow, camera,", "scene, worldLife, syncLiveUniforms, softwareGPU, THREE, player, follow, camera,", file);
    code = replace(
      code,
      "drift.geometry.instanceCount = low ? 900 : 2400;",
      "drift.geometry.instanceCount = low ? 900 : Math.min(4800, Math.round(2400 * config.snow));",
      file,
    );
    code = replace(
      code,
      "const frame = createFrame(renderer, shared);",
      `const frame = createFrame(renderer, shared);
const worldLife = createWorldLife({
  shared, dabMaterial, dabGeometry, dabMesh, sceneName: q.get('scene') === 'foxhollow' ? 'foxhollow' : q.get('scene') === 'facet' ? 'facet' : 'aurora', physics, RAPIER,
  heightAt, crestX, CABIN, START, config, softwareGPU, frame,
});
scene.add(worldLife.group);
if (q.get('scene') === 'foxhollow' || q.get('scene') === 'facet') addEventListener('keydown', event => {
  if (event.code === 'KeyE' && !event.repeat && worldLife.interact(camera.position, camera.getWorldDirection(new THREE.Vector3()))) event.preventDefault();
});`,
      file,
    );
    code = replace(
      code,
      "  snow.follow(camera.position.x, camera.position.z);",
      "  worldLife.update(dt, time, root, camera);\n  snow.follow(camera.position.x, camera.position.z);",
      file,
    );
  }

  if (file === "/src/main.js" || file === "/src/night/main.js") {
    code = replace(
      code,
      "const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });",
      `const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
const gpuInfo = renderer.getContext().getExtension('WEBGL_debug_renderer_info');
const softwareGPU = gpuInfo && /swiftshader|llvmpipe|software/i.test(renderer.getContext().getParameter(gpuInfo.UNMASKED_RENDERER_WEBGL));
useSoftwarePreview(softwareGPU);`,
      file,
    );
    code = replace(
      code,
      "shared.tBrush.value = createBrushSheet();",
      'syncLiveUniforms(shared, config, softwareGPU);',
      file,
    );
    code = code.replaceAll("Math.min(devicePixelRatio, 1.5)", "Math.min(devicePixelRatio, softwareGPU ? 0.65 : 1)");
    code = code.replaceAll("Math.min(devicePixelRatio, low ? 1 : 1.5)", "Math.min(devicePixelRatio, softwareGPU ? 0.65 : 1)");
    code = replace(
      code,
      "await renderer.compileAsync(scene, camera);",
      "if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera);",
      file,
    );
    code = replace(code, 'function tick(dt) {', `const localVelocity = new THREE.Vector3(), lookDirection = new THREE.Vector3();
const rotateUp = new THREE.Vector3(0, 1, 0);
function tick(dt) {`, file);
    code = replace(code, 'player.vel.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -player.yaw)', 'localVelocity.copy(player.vel).applyAxisAngle(rotateUp, -player.yaw)', file);
    code = replace(code, 'camera.getWorldDirection(new THREE.Vector3())', 'camera.getWorldDirection(lookDirection)', file);
    code = replace(
      code,
      "if (capture) break;",
      "if (capture || !renderer.extensions.has('KHR_parallel_shader_compile')) break;",
      file,
    );
  }

  return code === source ? null : code;
}

export const PAINTER_FILES = new Set([
  "/src/oilpaint/common.js",
  "/src/oilpaint/dabs.js",
  "/src/oilpaint/brush.js",
  "/src/oilpaint/ground.js",
  "/src/oilpaint/finish.js",
  "/src/oilpaint/pins.js",
  "/src/figure/figure.js",
  "/src/night/paint.js",
  "/src/night/kit.js",
  "/src/night/lantern.js",
  "/src/night/cabin.js",
  "/src/world/forest.js",
  "/src/world/floor.js",
  "/src/world/land.js",
  "/src/world/sky.js",
  "/src/world/leaves.js",
  "/src/night/pines.js",
  "/src/night/sky.js",
  "/src/night/drift.js",
  "/src/main.js",
  "/src/night/main.js",
  "/src/night/snow.js",
  "/src/night/far.js",
]);
