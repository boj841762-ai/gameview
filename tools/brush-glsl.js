// Custom painterly brush & surface-lighting engine injected into src/oilpaint/dabs.js at build time.
// - 192 procedural brush variants: 24 shape archetypes (including organic polar blobs, multi-lobed
//   clusters, mineral rock facets, foliage fans, swirl impasto, pointillist tufts & soft glazes)
//   x 8 dynamic 3D motion/texture modes, with 2D domain warping and angular freedom so strokes never
//   look like repetitive width x length boxes.
// - Smart gap-fill coverage + silhouette containment (uContain / stencil) for seamless, lush brushwork.
// - Custom AAA lighting per dab: tangent-space impasto normal lighting, GGX-style oil/varnish sheen,
//   backlit subsurface scattering (leaves & snow), hemispheric sky/ground bounce & shadow temperature.

export const STYLE_VERT = /* glsl */ `
uniform float uDryGain;
uniform float uContain;
uniform float uEmissive;
out vec4 vStyle;   // x: tip, y: dry, z: curve, w: grainScale
out vec4 vStyle2;  // x: fade, y: shapeId (0..23), z: motionId (0..7), w: variantHash
out vec4 vLayer;   // x: lit3D, y: rimFresnel, z: heightBias, w: containFactor
out vec4 vCustom;  // x: edgeSoftness, y: warp, z: specular, w: subsurface
out vec2 vSeedW;

bool brushVisible(vec3 p, float radius, float pixelPad) {
  vec4 eye = viewMatrix * vec4(p, 1.0);
  vec4 clip = projectionMatrix * eye;
  radius += length(eye.xyz) * uPixel * pixelPad;
  vec2 pad = radius * sqrt(vec2(1.0) + vec2(projectionMatrix[0][0] * projectionMatrix[0][0],
                                            projectionMatrix[1][1] * projectionMatrix[1][1]));
  return clip.w + radius > 0.1 && all(lessThanEqual(abs(clip.xy), vec2(clip.w) + pad));
}

float gaussR(vec2 r) {
  float g = sqrt(-2.0 * log(max(r.x, 1e-4))) * cos(6.28318530718 * r.y);
  return clamp(g, -2.0, 2.0);
}

// 24 distinct brush shape archetypes:
//  0 filbert, 1 chiseled flat, 2 palette knife, 3 tapered sable,
//  4 dry scumble, 5 hooked crescent, 6 S-ribbon, 7 stipple press,
//  8 forked fan, 9 beveled block, 10 almond leaf, 11 feather flick,
// 12 impasto ridge, 13 rag wash, 14 spear blade, 15 cross-hatch twin,
// 16 organic blob, 17 cloud/snow puff, 18 mineral facet, 19 foliage fan cluster,
// 20 swirl impasto, 21 pointillist cluster, 22 soft glaze wash, 23 dry scumble ridge
const float TIP24[24]   = float[24](0.46, 0.68, 0.74, 0.14, 0.38, 0.20, 0.28, 0.64, 0.54, 0.72, 0.12, 0.16, 0.66, 0.62, 0.08, 0.46, 0.70, 0.78, 0.58, 0.68, 0.52, 0.75, 0.74, 0.44);
const float DRY24[24]   = float[24](0.10, 0.14, 0.05, 0.09, 0.56, 0.18, 0.12, 0.07, 0.46, 0.06, 0.09, 0.26, 0.08, 0.34, 0.15, 0.22, 0.08, 0.09, 0.14, 0.15, 0.12, 0.06, 0.16, 0.52);
const float CUR24[24]   = float[24](0.18, 0.10, 0.08, 0.24, 0.26, 0.52, 0.44, 0.10, 0.22, 0.06, 0.18, 0.40, 0.12, 0.16, 0.28, 0.20, 0.24, 0.20, 0.16, 0.26, 0.48, 0.14, 0.18, 0.26);
const float FADE24[24]  = float[24](0.24, 0.14, 0.08, 0.36, 0.46, 0.30, 0.32, 0.14, 0.40, 0.10, 0.22, 0.44, 0.16, 0.28, 0.36, 0.24, 0.20, 0.18, 0.18, 0.24, 0.24, 0.16, 0.34, 0.42);
const float GRAIN24[24] = float[24](0.95, 1.08, 0.68, 0.88, 1.40, 1.05, 0.92, 0.78, 1.32, 0.74, 0.90, 1.18, 0.84, 1.24, 1.02, 1.20, 0.90, 0.82, 0.98, 1.08, 1.04, 0.76, 0.72, 1.38);
const float ELONG24[24] = float[24](1.02, 0.94, 1.00, 1.14, 1.10, 1.10, 1.18, 0.88, 0.98, 0.90, 1.06, 1.16, 1.04, 0.94, 1.20, 1.00, 0.92, 0.90, 0.96, 0.94, 1.02, 0.88, 0.96, 1.08);

// Organic & varied brush mix for automatic painter selection (avoids flat rectangular bricks)
const float AUTO_SHAPES[16] = float[16](0.0, 16.0, 17.0, 19.0, 10.0, 5.0, 6.0, 20.0, 7.0, 18.0, 22.0, 11.0, 21.0, 13.0, 3.0, 23.0);

void brushStyle(float seed, float type, vec3 pos, vec3 nrm, out float wMul, out float eMul, out float dynTwist) {
  vec4 ra = hash4(seed * 1.61 + 9.2);
  vec4 rb = hash4(seed * 2.17 + 4.7);
  vec4 rc = hash4(seed * 3.31 + 1.7);
  vec4 rd = hash4(seed * 5.03 + 13.1);

  float formVar = uFormVariety;
  float gapFill = uGapFill;
  float edgeSoft = uEdgeSoftness;
  float angSpread = uAngleSpread;
  float warpAmt = uStrokeWarp;
  float specAmt = uSpecularSheen;
  float sssAmt = uSubsurface;

  int autoIdx = int(mod(floor(type * 3.0) + floor(rd.x * 16.0), 16.0));
  float shapeAuto = mix(mod(floor(type * 2.0) + floor(rd.x * 16.0), 16.0), AUTO_SHAPES[autoIdx], smoothstep(0.15, 0.75, formVar));
  float shapeF = floor(clamp(shapeAuto, 0.0, 23.0) + 0.5);
  int s = int(shapeF);
  float motionF = floor(rd.y * 8.0);
  int m = int(motionF);

  float life = 0.25 + 0.75 * uLife;
  float contain = uContain * uContainStrength;

  // Organic aspect variation: strokes can morph into broader blobs/clusters OR sleek flicks
  float fillBoost = 1.0 + 0.28 * gapFill * (1.0 - 0.35 * contain);
  float morph = (rc.w - 0.5) * 0.44 * formVar;
  float rawW = (0.98 + morph) * fillBoost * (1.0 + 0.16 * life * gaussR(ra.xy));
  float rawE = (ELONG24[s] - morph * 0.55) * fillBoost * (1.0 + 0.17 * life * gaussR(ra.zw));
  wMul = clamp(mix(rawW, clamp(rawW, 0.80, 1.24), contain * 0.55), 0.68, 1.38);
  eMul = clamp(mix(rawE, clamp(rawE, 0.80, 1.24), contain * 0.55), 0.68, 1.38);

  // 8 dynamic 3D motion modes + angular scatter
  float mob = (1.0 - 0.86 * contain) * (0.25 + 0.75 * uLife) * (0.65 + 0.55 * uWind.z);
  float ph = uTime * (1.1 + 1.4 * rd.z) + seed * 0.37;
  dynTwist = (rd.w - 0.5) * 0.95 * angSpread * (1.0 - 0.52 * contain);
  if (m == 1) { dynTwist += sin(ph) * 0.09 * mob; }
  else if (m == 2) { eMul *= 1.0 + 0.07 * sin(ph * 1.3) * mob; }
  else if (m == 3) { wMul *= 1.0 + 0.05 * cos(ph * 0.9) * mob; }
  else if (m == 4) { dynTwist += sin(ph * 0.7 + pos.x * 0.4) * 0.12 * mob; }
  else if (m == 5) { eMul *= 1.0 + 0.05 * sin(ph * 1.8) * mob; dynTwist += cos(ph) * 0.05 * mob; }
  else if (m == 6) { dynTwist += sin(ph * 1.5 + pos.z * 0.3) * 0.08 * mob; }
  else if (m == 7) { eMul *= 1.0 + 0.06 * cos(ph * 1.1) * mob; }

  // Silhouette containment: smoothly compress dabs at grazing angles so they never spike out
  vec3 Nn = dot(nrm, nrm) > 1e-6 ? normalize(nrm) : vec3(0.0, 1.0, 0.0);
  vec3 V = normalize(cameraPosition - pos);
  float ndv = abs(dot(Nn, V));
  if (contain > 0.05) {
    float graze = mix(0.58, 1.0, smoothstep(0.08, 0.55, ndv));
    wMul *= mix(1.0, graze, contain * 0.70);
    eMul *= mix(1.0, mix(0.76, 1.0, smoothstep(0.06, 0.48, ndv)), contain * 0.60);
  }

  vStyle.x = clamp(TIP24[s] + 0.10 * life * gaussR(rb.xy), 0.05, 0.90);
  vStyle.y = clamp(DRY24[s] + 0.12 * life * gaussR(rb.zw), 0.0, 0.85) * (1.0 - 0.45 * gapFill);
  vStyle.z = clamp(CUR24[s] * gaussR(rc.xy) * (0.45 + 0.75 * life) * (0.55 + 0.9 * warpAmt), -0.55, 0.55) * (1.0 - 0.38 * contain);
  vStyle.w = GRAIN24[s] * (0.85 + 0.30 * rc.z);

  vStyle2.x = FADE24[s] * (1.0 - 0.55 * contain) * (1.0 - 0.35 * gapFill);
  vStyle2.y = shapeF;
  vStyle2.z = motionF;
  vStyle2.w = rd.w;

  // 3D Lighting layers payload
  float lit3D = clamp(dot(Nn, uSunDir) * 0.55 + 0.45, 0.0, 1.0);
  float sunBack = max(dot(-V, uSunDir), 0.0);
  float rimFresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.15) * (0.42 + 0.78 * sunBack);
  vLayer = vec4(lit3D, rimFresnel, clamp(pos.y * 0.04, 0.0, 1.0), contain);
  vCustom = vec4(edgeSoft, warpAmt, specAmt, sssAmt);
  vSeedW = vec2(fract(seed * 0.618034), fract(seed * 0.381966)) * 7.31;
}
`;

export const VERT_STYLE_CALL = `  float cellPick = d.cell >= 0.0 ? d.cell : uCells.x + floor(r.z * uCells.y * 0.999);
  float wMul, eMul, dynTwist;
  brushStyle(d.seed, cellPick, d.pos, d.nrm, wMul, eMul, dynTwist);
  d.spin += dynTwist;
  d.lift *= mix(1.0, 0.18, uContain * uContainStrength);
  #if defined(PAINT_SURFACE) || defined(PAINT_FREE)
  // The footprint is measured before any studio sizing or brush motion.
  d.size = min(d.size * vec2(wMul, eMul), paintFootprint * vec2(1.52, 1.68));
  wMul = 1.0;
  eMul = 1.0;
  #ifdef PAINT_SURFACE
  d.lift = 0.0;
  #endif
  #endif
`;

export const VERT_TAIL = `  float flip = r.w > 0.5 ? -1.0 : 1.0;
  float end_ = d.turnabout > 0.5 && fract(r.x * 7.13) > 0.5 ? -1.0 : 1.0;
  vUv = vec2(position.x * flip, position.y * end_);
`;

export const FRAG_HEAD = /* glsl */ `
in vec4 vStyle;
in vec4 vStyle2;
in vec4 vLayer;
in vec4 vCustom;
in vec2 vSeedW;
uniform float uDryGain;
uniform float uContain;
uniform float uEmissive;

float edgeSDF(vec2 L, out float prof, out float lx) {
  int s = int(vStyle2.y + 0.5);
  float warp = vCustom.y;
  vec2 W = L;
  if (warp > 0.02) {
    vec2 wn = texture(tNoise, L * 0.72 + vSeedW * 0.37).rg - 0.5;
    float wAmp = (s >= 16) ? 0.26 * warp : 0.14 * warp;
    W += wn * wAmp;
  }
  if (s == 20) {
    float r2 = dot(W, W);
    float ang = (0.45 + 0.65 * warp) * (1.0 - clamp(r2, 0.0, 1.0)) * (vStyle2.w > 0.5 ? 1.0 : -1.0);
    float cs = cos(ang), sn = sin(ang);
    W = vec2(W.x * cs - W.y * sn, W.x * sn + W.y * cs);
  }

  float ly = W.y;
  float bend = (s == 6) ? sin(ly * 3.14159) * vStyle.z * 0.58 : vStyle.z * (ly * ly * 0.55 - 0.18);
  lx = W.x - bend;

  float tip = vStyle.x;
  float p = mix(1.0, tip, smoothstep(-0.72, 0.96, ly));

  vec2 np = vec2(lx * 2.1, ly * 1.6) * vStyle.w + vSeedW;
  float edgeN = (texture(tNoise, np).g - 0.5) * 0.50 + (texture(tNoise, np * 2.57 + 3.7).b - 0.5) * 0.26;

  if (s == 16) {
    float th = atan(ly, lx);
    float ph = vStyle2.w * 6.28318;
    float rad = 0.82 + 0.15 * sin(3.0 * th + ph) + 0.11 * cos(5.0 * th - ph * 1.3) + 0.07 * sin(2.0 * th + ph * 0.7);
    prof = 0.86;
    return length(vec2(lx, ly * 0.94)) / max(rad, 0.35) - 1.0 + edgeN * 0.30;
  }
  if (s == 17 || s == 22) {
    prof = 0.88;
    float ph = vStyle2.w * 6.28318;
    float d0 = length((vec2(lx, ly) - vec2(0.0, 0.05)) * vec2(1.05, 1.15)) - 0.74;
    float d1 = length((vec2(lx, ly) - vec2(0.30 * cos(ph), 0.24 * sin(ph))) * vec2(1.15, 1.05)) - 0.56;
    float d2 = length((vec2(lx, ly) - vec2(-0.28 * cos(ph + 1.1), -0.22 * sin(ph + 1.1))) * vec2(1.05, 1.15)) - 0.54;
    float d = min(d0, min(d1, d2));
    if (s == 22) d = length(vec2(lx * 0.96, ly * 0.92)) - 0.88;
    return d + edgeN * (s == 22 ? 0.24 : 0.32);
  }
  if (s == 18) {
    float sh = (vStyle2.w - 0.5) * 0.65;
    vec2 q = vec2(lx + ly * sh, ly - lx * sh * 0.45);
    float a = atan(q.y, q.x) + vStyle2.w * 3.14;
    float poly = cos(floor(0.5 + a / 1.2566) * 1.2566 - a) * length(q);
    prof = 0.82;
    return poly / 0.78 - 1.0 + edgeN * 0.24;
  }
  if (s == 19) {
    prof = 0.86;
    float d0 = length(vec2(lx * 1.6, (ly - 0.14) * 1.15)) - 0.62;
    float d1 = length(vec2((lx + 0.32 - ly * 0.28) * 1.55, (ly + 0.05) * 1.25)) - 0.52;
    float d2 = length(vec2((lx - 0.32 + ly * 0.28) * 1.55, (ly + 0.05) * 1.25)) - 0.52;
    return min(d0, min(d1, d2)) + edgeN * 0.28;
  }
  if (s == 21) {
    prof = 0.78;
    float ph = vStyle2.w * 6.283;
    float s0 = length(vec2(lx - 0.28 * cos(ph), ly - 0.30 * sin(ph))) - 0.42;
    float s1 = length(vec2(lx + 0.30 * cos(ph + 1.2), ly - 0.26 * sin(ph + 1.2))) - 0.40;
    float s2 = length(vec2(lx - 0.22 * sin(ph), ly + 0.34 * cos(ph))) - 0.38;
    float s3 = length(vec2(lx, ly)) - 0.46;
    return min(min(s0, s1), min(s2, s3)) + edgeN * 0.22;
  }

  if (s == 0 || s == 7 || s == 13 || s == 20) {
    float oval = sqrt(clamp(1.0 - ly * ly * 0.88, 0.08, 1.0));
    p = mix(p, oval * 0.96, (s == 7) ? 0.88 : 0.68);
  } else if (s == 2 || s == 9 || s == 12) {
    float ch = sqrt(clamp(1.0 - pow(abs(ly), 3.4) * 0.65, 0.14, 1.0));
    p = mix(p, ch * (0.94 - 0.08 * abs(ly)), 0.78);
  } else if (s == 10 || s == 14) {
    float lens = pow(clamp(1.0 - ly * ly, 0.04, 1.0), (s == 14) ? 0.74 : 0.52);
    p = mix(p, lens * 0.98, 0.85);
  } else if (s == 5 || s == 11) {
    p *= mix(1.08, 0.32, smoothstep(-0.2, 0.95, ly));
  } else {
    p *= sqrt(clamp(1.0 - pow(abs(ly), 3.0) * 0.52, 0.16, 1.0));
  }

  p *= 0.92 + 0.16 * texture(tNoise, vec2(ly * 2.0, vStyle2.y * 0.23) + vSeedW).r;
  prof = max(p, 0.08);

  float jagged = (s == 2 || s == 9) ? 0.24 : mix(0.36 + 0.36 * uClarity, 0.28, vLayer.w * 0.50);
  float qx = abs(lx) / prof;
  float qy = abs(ly);
  float superD = pow(pow(qx, 2.8) + pow(qy, 2.8), 1.0 / 2.8) - 1.0;
  return superD + edgeN * jagged;
}

// --- Watercolor substrate (per-dab material model, not a post filter) ---------------------------------
uniform float uWatercolor;
uniform float uReveal;
uniform float uWet;
vec3 waterTransmit(vec3 pig, float cover) {
  vec3 p = clamp(pig, vec3(0.03), vec3(0.995));
  float load = uReveal * mix(1.0, 0.62, uWet);
  float edge = smoothstep(0.35, 0.8, cover) * (1.0 - smoothstep(0.8, 1.0, cover));
  float ring = edge * (1.0 - uWet) * 0.45;
  vec3 T = pow(p, vec3(load * (1.0 + ring)));
  return mix(vec3(1.0), T, cover);
}
float grainH(vec2 L) {
  float m = vStyle2.z;
  float wave = (m > 2.5 && m < 5.5) ? sin(uTime * 1.3 + L.y * 5.0 + vStyle2.w * 12.0) * 0.04 : 0.0;
  return texture(tNoise, (L + vec2(wave, 0.0)) * vec2(7.2, 3.6) * vStyle.w + vSeedW * 1.7).b;
}

float heightCheap(vec2 L, float prof, float lx) {
  float dome = clamp(1.0 - abs(lx) / prof, 0.0, 1.0) * (1.0 - smoothstep(0.55, 1.05, abs(L.y)));
  return dome * (0.48 + 0.52 * grainH(L));
}
float heightCheapG(vec2 L, float prof, float lx, float g) {
  float dome = clamp(1.0 - abs(lx) / prof, 0.0, 1.0) * (1.0 - smoothstep(0.55, 1.05, abs(L.y)));
  return dome * (0.48 + 0.52 * g);
}
`;

export const FRAG_MAIN = /* glsl */ `
void main() {
  float prof, lx;
  float sd = edgeSDF(vUv, prof, lx);
  float alpha = smoothstep(0.16, -0.07, sd);
  if (alpha < 0.025) discard;

  int s = int(vStyle2.y + 0.5);
  float tail = smoothstep(-0.18, 0.96, vUv.y);
  float bristle = texture(tNoise, vec2(vUv.x * 10.5, vUv.y * 0.85) * vStyle.w + vSeedW * 2.3).r;
  float dryAmt = vStyle.y * uDryGain * (1.0 - 0.65 * vLayer.w);
  if (s == 8 || s == 23) dryAmt = min(0.95, dryAmt + 0.25 * tail);
  alpha *= mix(1.0, 0.26 + 0.74 * smoothstep(0.24, 0.62, bristle + 0.42 * (1.0 - tail)), dryAmt);

  alpha *= 1.0 - vStyle2.x * smoothstep(0.45, 1.0, vUv.y) * 0.80;
  if (alpha < 0.025) discard;
  float soft = clamp(vCustom.x, 0.0, 1.0);
  alpha = mix(smoothstep(0.02, 0.22, alpha), smoothstep(0.02, 0.65, alpha), soft);
  if (alpha < 0.025) discard;

  // Multi-pigment color mixing inside the stroke
  vec3 mate = mix(vC2, vC1 * vec3(1.10, 1.04, 0.94), uHarmony * 0.72);
  float band = smoothstep(0.42, 0.82, texture(tNoise, vec2(vUv.x * 1.15, vUv.y * 2.0) + vSeedW).b);
  vec3 col = mix(vC1, mate, mix(smoothstep(0.50, 0.78, band), band, uClarity * 0.65));

  if (uEmissive < 0.5 && uColorVariety > 0.01) {
    float varSign = (vStyle2.w - 0.5) * 2.0;
    vec3 warmAccent = col * vec3(1.09, 1.02, 0.90) + vec3(0.014, 0.006, 0.0);
    vec3 coolAccent = col * vec3(0.90, 0.98, 1.10) + vec3(0.0, 0.005, 0.014);
    vec3 pig3 = mix(coolAccent, warmAccent, 0.5 + 0.5 * varSign);
    float streak3 = smoothstep(0.55, 0.88, bristle) * (0.35 + 0.65 * (1.0 - tail));
    col = mix(col, pig3, streak3 * uColorVariety * 0.48);
  }

  float ridgeBoost = (s == 2 || s == 12 || s == 20) ? 1.25 : 1.0;
  float gC = grainH(vUv);
  float h = (1.0 - smoothstep(-0.24, 0.16, sd)) * (0.32 + 0.36 * gC + 0.32 * (1.0 - smoothstep(-0.92, 0.38, vUv.y))) * ridgeBoost;

  // --- Configurable Custom 3D Multi-Layer Paint & Physically-Inspired Lighting ---
  if (uEmissive < 0.5) {
    float lit3D = vLayer.x;
    float rimF = vLayer.y;
    float layers = uPaintLayers;
    float master = uMasterShader;
    float sunPow = uSunPower;
    float ambPow = uAmbientPower;
    float shStr = uShadowStrength;
    float shWarm = uShadowWarmth;
    float bnc = uBounceLight;
    float specAmt = vCustom.z * master;
    float sssAmt = vCustom.w * master;

    float effLit = clamp(lit3D * sunPow, 0.0, 1.35);
    col *= mix(0.62 * ambPow + 0.38 * effLit, 1.0, 0.42);

    if (layers >= 0.5) {
      float shadeW = (1.0 - smoothstep(0.08, 0.58, lit3D)) * uShadowLayer * shStr;
      vec3 coolTint = mix(vec3(0.72, 0.80, 1.14), vec3(0.54, 0.70, 1.12), uNightMix);
      vec3 warmTint = vec3(1.02, 0.84, 0.74);
      vec3 shGlaze = mix(coolTint, warmTint, clamp(shWarm * 0.5 + 0.5, 0.0, 1.0));
      float trough = 1.0 - smoothstep(0.25, 0.85, h);
      col = mix(col, col * shGlaze, clamp(shadeW * (0.30 + 0.26 * trough), 0.0, 0.82));
      vec3 skyBounce = mix(vec3(0.08, 0.07, 0.12), vec3(0.02, 0.07, 0.10), uNightMix);
      col += col * skyBounce * bnc * (1.0 - lit3D) * 0.85;
    }

    if (layers >= 1.5) {
      float term = clamp(4.0 * lit3D * (1.0 - lit3D), 0.0, 1.0) * uMidLayer;
      float gL = dot(col, vec3(0.3, 0.59, 0.11));
      vec3 richer = mix(vec3(gL), col, 1.0 + 0.28 * term) * mix(vec3(1.04, 1.01, 0.96), vec3(0.95, 1.02, 1.07), uNightMix);
      col = mix(col, richer, term * 0.58);
    }

    if (layers >= 2.5) {
      float hiW = smoothstep(0.48, 0.95, effLit) * uRimLayer;
      vec3 lightCol = mix(vec3(1.06, 0.96, 0.78), vec3(0.62, 0.92, 0.95), uNightMix);
      col += col * lightCol * hiW * smoothstep(0.42, 0.95, h) * 0.22;
      vec3 rimCol = mix(uHazeSun * 0.45 + vec3(0.16, 0.12, 0.05), vec3(0.08, 0.26, 0.28), uNightMix);
      col += rimCol * rimF * uRimLayer * (0.28 + 0.45 * lit3D);
      vec3 sssCol = mix(vec3(0.98, 0.58, 0.16), vec3(0.22, 0.74, 0.82), uNightMix);
      col += col * sssCol * rimF * sssAmt * (0.34 + 0.40 * h);
    }

    col *= uEnvTint;
    col *= 1.0 - uWeatherWet * 0.14 * (1.0 - lit3D);

    vec2 e = vec2(0.045, 0.0);
    float hC = heightCheapG(vUv, prof, lx, gC);
    float hx = (heightCheap(vUv + e.xy, prof, lx) - hC) * 2.0;
    float hy = (heightCheap(vUv + e.yx, prof, lx) - hC) * 2.0;
    vec2 g = vAxis.xy * hx + vAxis.zw * hy;
    float rake = 0.5 * g.x - 0.7 * g.y;
    float body = uImpasto * uImpastoGain * (1.0 + 0.35 * uWeatherWet);
    col *= 1.0 + rake * 1.28 * body;
    col += vec3(1.0, 0.97, 0.9) * pow(max(rake, 0.0), 2.0) * (1.15 + 0.65 * uWeatherWet) * body;
    float ridgeSpec = pow(max(rake * 0.85 + 0.28 * h, 0.0), 3.6) * (0.35 + 0.65 * lit3D);
    vec3 specTint = mix(vec3(1.0, 0.94, 0.80), vec3(0.68, 0.92, 0.96), uNightMix);
    col += specTint * ridgeSpec * specAmt * (0.55 + 0.75 * uWeatherWet);
  }

  if (vGlaze.w > 0.5) {
    float lit = figSunSoft(vGlaze.xyz + vec3((h - 0.5) * 0.012, vUv.x * 0.012, 0.0));
    col = mix(col * uGlazeMul + uGlazeAdd, col, lit);
  }

  col *= mix(0.94, 1.05, clamp(h * 1.55, 0.0, 1.0));
  if (uWatercolor > 0.5) {
    outC = vec4(waterTransmit(col, alpha), 1.0);
    return;
  }
  if (uEmissive >= 0.5) {
    vec2 e = vec2(0.05, 0.0);
    float hC = heightCheapG(vUv, prof, lx, gC);
    float hx = (heightCheap(vUv + e.xy, prof, lx) - hC) * 2.0;
    float hy = (heightCheap(vUv + e.yx, prof, lx) - hC) * 2.0;
    vec2 g = vAxis.xy * hx + vAxis.zw * hy;
    float rake = 0.5 * g.x - 0.7 * g.y;
    float body = uImpasto * uImpastoGain;
    col *= 1.0 + rake * 0.7 * body;
  }
  outC = vec4(col, alpha);
}
`;
