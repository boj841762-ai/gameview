// Remixed brush engine injected into src/oilpaint/dabs.js at build time.
// - 128 procedural brush variants: 16 distinct shape archetypes x 8 dynamic 3D motion/texture modes.
// - Clamped gaussian sampling + silhouette containment (uContain) so strokes hug 3D objects cleanly
//   instead of poking outward like hedgehog spikes.
// - 3 configurable 3D paint layers per object based on surface lighting, normal curvature & Fresnel rim:
//   Layer 1: Deep chromatic shadow under-glaze
//   Layer 2: Sculptural midtone chroma & warm/cool terminator shift
//   Layer 3: Impasto highlight crest & backlit 3D rim glow

export const STYLE_VERT = /* glsl */ `
uniform float uDryGain;
uniform float uContain;
uniform float uEmissive;
out vec4 vStyle;   // x: tip, y: dry, z: curve, w: grainScale
out vec4 vStyle2;  // x: fade, y: shapeId (0..15), z: motionId (0..7), w: variantHash
out vec4 vLayer;   // x: lit3D, y: rimFresnel, z: heightBias, w: containFactor
out vec2 vSeedW;

float gaussR(vec2 r) {
  float g = sqrt(-2.0 * log(max(r.x, 1e-4))) * cos(6.28318530718 * r.y);
  return clamp(g, -2.0, 2.0);
}

// 16 distinct brush shape archetypes:
//  0 filbert, 1 chiseled flat, 2 palette knife, 3 tapered sable,
//  4 dry scumble, 5 hooked crescent, 6 S-ribbon, 7 stipple press,
//  8 forked fan, 9 beveled block, 10 almond leaf, 11 feather flick,
//  12 impasto ridge, 13 rag wash, 14 spear blade, 15 cross-hatch twin
const float TIP16[16]   = float[16](0.42, 0.84, 0.92, 0.10, 0.36, 0.18, 0.24, 0.72, 0.56, 0.94, 0.08, 0.14, 0.80, 0.68, 0.05, 0.48);
const float DRY16[16]   = float[16](0.12, 0.16, 0.04, 0.10, 0.68, 0.22, 0.14, 0.08, 0.58, 0.06, 0.10, 0.32, 0.08, 0.42, 0.18, 0.26);
const float CUR16[16]   = float[16](0.16, 0.06, 0.04, 0.22, 0.24, 0.48, 0.36, 0.08, 0.18, 0.03, 0.14, 0.38, 0.08, 0.12, 0.26, 0.18);
const float FADE16[16]  = float[16](0.26, 0.12, 0.06, 0.42, 0.56, 0.34, 0.38, 0.12, 0.48, 0.08, 0.22, 0.52, 0.14, 0.32, 0.44, 0.28);
const float GRAIN16[16] = float[16](0.95, 1.10, 0.65, 0.85, 1.45, 1.05, 0.90, 0.75, 1.35, 0.70, 0.88, 1.18, 0.82, 1.28, 1.02, 1.22);
const float ELONG16[16] = float[16](1.06, 0.94, 1.04, 1.18, 1.14, 1.12, 1.24, 0.84, 1.00, 0.88, 1.10, 1.22, 1.08, 0.92, 1.28, 1.02);

void brushStyle(float seed, float type, vec3 pos, vec3 nrm, out float wMul, out float eMul, out float dynTwist) {
  vec4 ra = hash4(seed * 1.61 + 9.2);
  vec4 rb = hash4(seed * 2.17 + 4.7);
  vec4 rc = hash4(seed * 3.31 + 1.7);
  vec4 rd = hash4(seed * 5.03 + 13.1);

  // 16 shape archetypes x 8 dynamic motion modes = 128 procedural variants
  float shapeF = mod(floor(type * 2.0) + floor(rd.x * 16.0), 16.0);
  int s = int(shapeF);
  float motionF = floor(rd.y * 8.0);
  int m = int(motionF);

  float life = 0.25 + 0.75 * uLife;
  float contain = uContain * uContainStrength;

  // Clamped gaussian size variation: lively organic mix without runaway spikes
  float rawW = 0.94 * (1.0 + 0.17 * life * gaussR(ra.xy));
  float rawE = ELONG16[s] * (1.0 + 0.18 * life * gaussR(ra.zw));
  wMul = clamp(mix(rawW, clamp(rawW, 0.82, 1.12), contain * 0.7), 0.70, 1.24);
  eMul = clamp(mix(rawE, clamp(rawE, 0.82, 1.14), contain * 0.7), 0.72, 1.28);

  // 8 dynamic 3D motion modes (calm on structured surfaces, expressive on foliage/air)
  float mob = (1.0 - 0.86 * contain) * (0.25 + 0.75 * uLife) * (0.65 + 0.55 * uWind.z);
  float ph = uTime * (1.1 + 1.4 * rd.z) + seed * 0.37;
  dynTwist = 0.0;
  if (m == 1) { dynTwist = sin(ph) * 0.09 * mob; }
  else if (m == 2) { eMul *= 1.0 + 0.07 * sin(ph * 1.3) * mob; }
  else if (m == 3) { wMul *= 1.0 + 0.05 * cos(ph * 0.9) * mob; }
  else if (m == 4) { dynTwist = sin(ph * 0.7 + pos.x * 0.4) * 0.12 * mob; }
  else if (m == 5) { eMul *= 1.0 + 0.05 * sin(ph * 1.8) * mob; dynTwist = cos(ph) * 0.05 * mob; }
  else if (m == 6) { dynTwist = sin(ph * 1.5 + pos.z * 0.3) * 0.08 * mob; }
  else if (m == 7) { eMul *= 1.0 + 0.06 * cos(ph * 1.1) * mob; }

  // Silhouette containment: smoothly compress dabs at grazing angles so they never spike out
  vec3 Nn = dot(nrm, nrm) > 1e-6 ? normalize(nrm) : vec3(0.0, 1.0, 0.0);
  vec3 V = normalize(cameraPosition - pos);
  float ndv = abs(dot(Nn, V));
  if (contain > 0.05) {
    float graze = mix(0.54, 1.0, smoothstep(0.08, 0.55, ndv));
    wMul *= mix(1.0, graze, contain * 0.75);
    eMul *= mix(1.0, mix(0.74, 1.0, smoothstep(0.06, 0.48, ndv)), contain * 0.65);
  }

  vStyle.x = clamp(TIP16[s] + 0.10 * life * gaussR(rb.xy), 0.04, 0.95);
  vStyle.y = clamp(DRY16[s] + 0.14 * life * gaussR(rb.zw), 0.0, 0.92);
  vStyle.z = clamp(CUR16[s] * gaussR(rc.xy) * (0.4 + 0.6 * life), -0.45, 0.45) * (1.0 - 0.45 * contain);
  vStyle.w = GRAIN16[s] * (0.85 + 0.30 * rc.z);

  vStyle2.x = FADE16[s] * (1.0 - 0.55 * contain);
  vStyle2.y = shapeF;
  vStyle2.z = motionF;
  vStyle2.w = rd.w;

  // 3D Lighting layers payload
  float lit3D = clamp(dot(Nn, uSunDir) * 0.55 + 0.45, 0.0, 1.0);
  float sunBack = max(dot(-V, uSunDir), 0.0);
  float rimFresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.15) * (0.42 + 0.78 * sunBack);
  vLayer = vec4(lit3D, rimFresnel, clamp(pos.y * 0.04, 0.0, 1.0), contain);
  vSeedW = vec2(fract(seed * 0.618034), fract(seed * 0.381966)) * 7.31;
}
`;

export const VERT_STYLE_CALL = `  float cellPick = d.cell >= 0.0 ? d.cell : uCells.x + floor(r.z * uCells.y * 0.999);
  float wMul, eMul, dynTwist;
  brushStyle(d.seed, cellPick, d.pos, d.nrm, wMul, eMul, dynTwist);
  d.spin += dynTwist;
  d.lift *= mix(1.0, 0.18, uContain * uContainStrength);
`;

export const VERT_TAIL = `  float flip = r.w > 0.5 ? -1.0 : 1.0;
  float end_ = d.turnabout > 0.5 && fract(r.x * 7.13) > 0.5 ? -1.0 : 1.0;
  vUv = vec2(position.x * flip, position.y * end_);
`;

export const FRAG_HEAD = /* glsl */ `
in vec4 vStyle;
in vec4 vStyle2;
in vec4 vLayer;
in vec2 vSeedW;
uniform float uDryGain;
uniform float uContain;
uniform float uEmissive;

float edgeSDF(vec2 L, out float prof, out float lx) {
  float ly = L.y;
  int s = int(vStyle2.y + 0.5);
  // S-curve ribbon (6) vs parabolic bend (others)
  float bend = (s == 6) ? sin(ly * 3.14159) * vStyle.z * 0.55 : vStyle.z * (ly * ly * 0.55 - 0.18);
  lx = L.x - bend;

  float tip = vStyle.x;
  float p = mix(1.0, tip, smoothstep(-0.72, 0.96, ly));

  // Archetype-specific width profiles (all 16 shapes read uniquely)
  if (s == 0 || s == 7 || s == 13) {
    // Rounded filbert / stipple press / rag wash
    float oval = sqrt(clamp(1.0 - ly * ly * 0.92, 0.06, 1.0));
    p = mix(p, oval * 0.96, (s == 7) ? 0.85 : 0.55);
  } else if (s == 2 || s == 9 || s == 12) {
    // Palette knife / beveled block / impasto ridge — bold chiseled planes
    p = mix(p, 0.96 - 0.06 * abs(ly), 0.72);
  } else if (s == 10 || s == 14) {
    // Almond leaf / grass spear — tapered both ends cleanly
    float lens = pow(clamp(1.0 - ly * ly, 0.04, 1.0), (s == 14) ? 0.78 : 0.52);
    p = mix(p, lens * 0.98, 0.82);
  } else if (s == 5 || s == 11) {
    // Hooked crescent / feather flick — broad loaded foot, calligraphic whip tip
    p *= mix(1.08, 0.35, smoothstep(-0.2, 0.95, ly));
  }

  p *= 0.92 + 0.16 * texture(tNoise, vec2(ly * 2.0, vStyle2.y * 0.23) + vSeedW).r;
  prof = max(p, 0.06);

  vec2 np = vec2(lx * 2.2, ly * 1.5) * vStyle.w + vSeedW;
  float edgeN = (texture(tNoise, np).g - 0.5) * 0.52 + (texture(tNoise, np * 2.57 + 3.7).b - 0.5) * 0.28;
  // Knife & contained strokes keep crisper edges without jagged spikes
  float jagged = (s == 2 || s == 9) ? 0.22 : mix(0.36 + 0.42 * uClarity, 0.26, vLayer.w * 0.55);
  float dA = abs(lx) / prof - 1.0 + edgeN * jagged;
  float dL = abs(ly) - 1.0 + edgeN * 0.18;
  return max(dA, dL * 0.88);
}

// --- Watercolor substrate (per-dab material model, not a post filter) ---------------------------------
// uWatercolor 1: this dab is a transparent pigment layer. It outputs transmittance and is composited with
// MultiplyBlending, so stacked layers obey Beer-Lambert: T = pigment ^ thickness. Yellow over blue
// multiplies to green, and glazes darken like real paint.
// uReveal 0..1: pigment load. 0 = bare paper (invisible), 1 = full wash. Smooth, not sprite alpha.
// uWet 0..1: 1 = wet (pigment spreads, lighter), 0 = dry (coffee-ring rim darker at the edge).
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
`;

export const FRAG_MAIN = /* glsl */ `
void main() {
  float prof, lx;
  float sd = edgeSDF(vUv, prof, lx);
  float alpha = smoothstep(0.14, -0.07, sd);

  // Forked fan (8) & cross-hatch twin (15) internal bristle channels
  int s = int(vStyle2.y + 0.5);
  float tail = smoothstep(-0.18, 0.96, vUv.y);
  float bristle = texture(tNoise, vec2(vUv.x * 10.5, vUv.y * 0.85) * vStyle.w + vSeedW * 2.3).r;
  float dryAmt = vStyle.y * uDryGain * (1.0 - 0.65 * vLayer.w);
  if (s == 8) dryAmt = min(0.95, dryAmt + 0.25 * tail);
  alpha *= mix(1.0, 0.24 + 0.76 * smoothstep(0.26, 0.64, bristle + 0.42 * (1.0 - tail)), dryAmt);

  // Tapered transparency as brush lifts at end of stroke (minimal on contained clothes/hats so zero holes!)
  alpha *= 1.0 - vStyle2.x * smoothstep(0.45, 1.0, vUv.y) * 0.82;
  if (alpha < 0.025) discard;

  // Multi-pigment color mixing inside the stroke: primary + loaded mate + chromatic third glaze
  vec3 mate = mix(vC2, vC1 * vec3(1.10, 1.04, 0.94), uHarmony * 0.72);
  float band = smoothstep(0.42, 0.82, texture(tNoise, vec2(vUv.x * 1.15, vUv.y * 2.0) + vSeedW).b);
  vec3 col = mix(vC1, mate, mix(smoothstep(0.50, 0.78, band), band, uClarity * 0.65));

  // Rich color diversity: warm/cool pigment split & subtle mineral variation per brush variant
  if (uEmissive < 0.5 && uColorVariety > 0.01) {
    float varSign = (vStyle2.w - 0.5) * 2.0;
    vec3 warmAccent = col * vec3(1.09, 1.02, 0.90) + vec3(0.014, 0.006, 0.0);
    vec3 coolAccent = col * vec3(0.90, 0.98, 1.10) + vec3(0.0, 0.005, 0.014);
    vec3 pig3 = mix(coolAccent, warmAccent, 0.5 + 0.5 * varSign);
    float streak3 = smoothstep(0.55, 0.88, bristle) * (0.35 + 0.65 * (1.0 - tail));
    col = mix(col, pig3, streak3 * uColorVariety * 0.48);
  }

  // Impasto paint thickness height
  float ridgeBoost = (s == 2 || s == 12) ? 1.25 : 1.0;
  float h = smoothstep(0.16, -0.24, sd) * (0.32 + 0.36 * grainH(vUv) + 0.32 * (1.0 - smoothstep(-0.92, 0.38, vUv.y))) * ridgeBoost;

  // --- Configurable 3D Multi-Layer Paint Shading driven by object lighting ---
  if (uEmissive < 0.5) {
    float lit3D = vLayer.x;
    float rimF = vLayer.y;
    float layers = uPaintLayers;

    // Layer 1: Deep chromatic shadow under-glaze in occluded zones & paint troughs
    if (layers >= 0.5) {
      float shadeW = smoothstep(0.58, 0.08, lit3D) * uShadowLayer;
      vec3 coolGlaze = mix(vec3(0.76, 0.82, 1.12), vec3(0.58, 0.72, 1.08), uNightMix);
      float trough = 1.0 - smoothstep(0.25, 0.85, h);
      col = mix(col, col * coolGlaze, shadeW * (0.28 + 0.24 * trough));
    }

    // Layer 2: Sculptural form midtone — rich chromatic boost along the 3D light terminator
    if (layers >= 1.5) {
      float term = clamp(4.0 * lit3D * (1.0 - lit3D), 0.0, 1.0) * uMidLayer;
      float gL = dot(col, vec3(0.3, 0.59, 0.11));
      vec3 richer = mix(vec3(gL), col, 1.0 + 0.28 * term) * mix(vec3(1.04, 1.01, 0.96), vec3(0.95, 1.02, 1.07), uNightMix);
      col = mix(col, richer, term * 0.58);
    }

    // Layer 3: Loaded highlight crest & translucent 3D Fresnel rim light
    if (layers >= 2.5) {
      float hiW = smoothstep(0.52, 0.95, lit3D) * uRimLayer;
      vec3 lightCol = mix(vec3(1.06, 0.96, 0.78), vec3(0.62, 0.92, 0.95), uNightMix);
      col += col * lightCol * hiW * smoothstep(0.45, 0.95, h) * 0.20;
      vec3 rimCol = mix(uHazeSun * 0.45 + vec3(0.16, 0.12, 0.05), vec3(0.08, 0.26, 0.28), uNightMix);
      col += rimCol * rimF * uRimLayer * (0.28 + 0.45 * lit3D);
    }

    // Dynamic Time-of-Day & Weather Palette Tint + Wet Sheen
    col *= uEnvTint;
    col *= 1.0 - uWeatherWet * 0.14 * (1.0 - lit3D);
  }

  if (vGlaze.w > 0.5) {
    // the wanderer's shadow: a soft plum glaze that slides over the paint and follows its streaks a little
    float lit = figSunSoft(vGlaze.xyz + vec3((h - 0.5) * 0.012, vUv.x * 0.012, 0.0));
    col = mix(col * uGlazeMul + uGlazeAdd, col, lit);
  }

  col *= mix(0.94, 1.05, clamp(h * 1.55, 0.0, 1.0));
  if (uWatercolor > 0.5) {
    // Watercolor layer: transmittance only; no impasto highlight, which is an oil-only effect.
    outC = vec4(waterTransmit(col, alpha), 1.0);
    return;
  }
  vec2 e = vec2(0.05, 0.0);
  float hx = heightCheap(vUv + e.xy, prof, lx) - heightCheap(vUv - e.xy, prof, lx);
  float hy = heightCheap(vUv + e.yx, prof, lx) - heightCheap(vUv - e.yx, prof, lx);
  vec2 g = vAxis.xy * hx + vAxis.zw * hy;
  float rake = 0.5 * g.x - 0.7 * g.y;
  float body = uImpasto * uImpastoGain * (1.0 + 0.35 * uWeatherWet);
  col *= 1.0 + rake * 1.32 * body;
  col += vec3(1.0, 0.97, 0.9) * pow(max(rake, 0.0), 2.0) * (1.22 + 0.65 * uWeatherWet) * body;
  outC = vec4(col, alpha);
}
`;
