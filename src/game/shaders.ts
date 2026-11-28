// Shared uniforms and every GLSL program of the painter: the dab (stroke) shader, the underpainting, the sun.
import * as THREE from 'three';
import { brushGLSL } from './brushes';
import { noiseSheet } from './textures';

export const SUN_DIR = new THREE.Vector3(-0.5, 0.36, -0.78).normalize(); // low autumn sun ahead and to the left

export type Shared = ReturnType<typeof createShared>;

export function createShared() {
  const blankShadow = new THREE.DepthTexture(4, 4);
  return {
    uTime: { value: 0 },
    uPixel: { value: 0.001 },
    uSeed: { value: 0 },
    uDensity: { value: 1 },
    uDabScale: { value: 1 },
    uReveal: { value: 0 },
    uImpasto: { value: 1 },
    uLight2D: { value: new THREE.Vector2(-0.55, 0.83).normalize() },
    uSunDir: { value: SUN_DIR.clone() },
    uSunCol: { value: new THREE.Vector3(1, 0.85, 0.55) },
    uSunSize: { value: 0.02 },
    uFocus: { value: new THREE.Vector3() },
    tNoise: { value: noiseSheet() },
    tShadow: { value: blankShadow as THREE.Texture },
    uShadowMat: { value: new THREE.Matrix4() },
    uShadowRes: { value: 2048 },
    uShadowStrength: { value: 0.9 },
    uShadowSoft: { value: 1.6 },
    uShadowBias: { value: 0.0007 },
    uNormalBias: { value: 0.22 },
    uHaze: { value: new THREE.Vector3(0.62, 0.6, 0.8) },
    uHazeSun: { value: new THREE.Vector3(1.0, 0.86, 0.5) },
    uHazeDensity: { value: 0.0105 },
    uAerial: { value: 1 },
    uFgDark: { value: 0.66 },
    uHalfMul: { value: new THREE.Vector3(0.78, 0.64, 0.62) },
    uShadeMul: { value: new THREE.Vector3(0.42, 0.37, 0.56) },
    uShadeAdd: { value: new THREE.Vector3(0.02, 0.018, 0.06) },
    uToneJit: { value: 0.22 },
    uWind: { value: new THREE.Vector3(0.8, 0.6, 1) },
    uSkyTop: { value: new THREE.Vector3(0.55, 0.57, 0.86) },
    uSkyHor: { value: new THREE.Vector3(0.95, 0.85, 0.62) },
    uWalk: { value: 0 },
    uMove: { value: 0 },
    uLamp: { value: new THREE.Vector4(0, 0, 0, 0) },
    uLampCol: { value: new THREE.Vector3(1, 0.65, 0.28) },
    uFallBox: { value: new THREE.Vector3(46, 24, 0) },
  };
}

const UNI = /* glsl */ `
precision highp float;
precision highp sampler2DShadow;
#define TAU 6.28318530718
#define HALFPI 1.57079632679
uniform float uTime;
uniform float uPixel;
uniform float uSeed;
uniform float uDensity;
uniform float uDabScale;
uniform float uReveal;
uniform float uImpasto;
uniform vec2 uLight2D;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uFocus;
uniform sampler2D tNoise;
uniform sampler2DShadow tShadow;
uniform mat4 uShadowMat;
uniform float uShadowRes;
uniform float uShadowStrength;
uniform float uShadowSoft;
uniform float uShadowBias;
uniform float uNormalBias;
uniform vec3 uHaze;
uniform vec3 uHazeSun;
uniform float uHazeDensity;
uniform float uAerial;
uniform float uFgDark;
uniform vec3 uHalfMul;
uniform vec3 uShadeMul;
uniform vec3 uShadeAdd;
uniform float uToneJit;
uniform vec3 uWind;
uniform vec3 uSkyTop;
uniform vec3 uSkyHor;
uniform float uWalk;
uniform float uMove;
uniform vec4 uLamp;
uniform vec3 uLampCol;
uniform vec3 uFallBox;

vec4 hash4(float n) {
  vec4 q = fract(vec4(n) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
  q += dot(q, q.wzxy + 33.33);
  return fract((q.xxyz + q.yzzw) * q.zywx);
}
// Box-Muller: two uniforms in, two normally distributed numbers out
vec2 bm(vec2 u) {
  float r = sqrt(-2.0 * log(max(u.x, 1e-5)));
  return r * vec2(cos(TAU * u.y), sin(TAU * u.y));
}
`;

const LIGHT = /* glsl */ `
const vec2 POISSON[8] = vec2[8](vec2(-0.942, -0.399), vec2(0.946, -0.769), vec2(-0.094, -0.929), vec2(0.345, 0.294),
  vec2(-0.916, 0.458), vec2(-0.815, -0.879), vec2(-0.382, 0.277), vec2(0.975, 0.756));

// the still world's shade, read soft: nine looks round the spot, turned by the seed so an edge breaks into dabs
float shadowAt(vec3 wp, vec3 n, float rot, float soft) {
  vec3 s = (uShadowMat * vec4(wp + n * uNormalBias, 1.0)).xyz;
  if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0 || s.z > 1.0) return 1.0;
  float a = rot * TAU;
  float ca = cos(a), sa = sin(a);
  mat2 R = mat2(ca, -sa, sa, ca);
  float rad = soft / uShadowRes;
  float z = s.z - uShadowBias;
  float sum = texture(tShadow, vec3(s.xy, z));
  for (int i = 0; i < 8; i++) sum += texture(tShadow, vec3(s.xy + R * POISSON[i] * rad, z));
  return sum / 9.0;
}

// The painter's three mixes of one colour: light, half-tone, shade. Half and shade are derived by the palette ramp
// (warm half-tones, cool violet shade), and x (how lit the spot is) picks between them with a ragged edge.
vec3 tone(vec3 L, float x, float r) {
  vec3 M = L * uHalfMul;
  vec3 S = L * uShadeMul + uShadeAdd;
  x += (r - 0.5) * uToneJit;
  vec3 c = mix(S, M, smoothstep(0.2, 0.4, x));
  return mix(c, L, smoothstep(0.52, 0.74, x));
}
// the second colour loaded on the brush: toward warm/light (a>0) or cool (a<0)
vec3 shiftTone(vec3 c, float a) {
  vec3 warm = c * vec3(1.12, 1.0, 0.76) + vec3(0.03, 0.02, 0.0);
  vec3 cool = c * vec3(0.8, 0.92, 1.12);
  vec3 r = a > 0.0 ? mix(c, warm, a) : mix(c, cool, -a);
  return r * (1.0 + 0.1 * a);
}
// broken colour: every dab is mixed a little differently on the palette
vec3 jitterCol(vec3 c, vec3 r, float amount) {
  float a = (r.y - 0.5) * 0.7 * amount;
  vec3 k = vec3(0.57735);
  c = c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - cos(a));
  float g = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(vec3(g), c, 1.0 + (r.z - 0.5) * 0.6 * amount);
  return max(c * (1.0 + (r.x - 0.5) * 0.45 * amount), 0.0);
}

float gustAt(vec2 xz) {
  vec2 w = uWind.xy;
  vec2 q = vec2(dot(xz, w), dot(xz, vec2(-w.y, w.x)));
  float a = texture(tNoise, vec2(q.x - uTime * 4.0, q.y * 0.45) / 95.0).r;
  float b = texture(tNoise, vec2(q.x - uTime * 6.5, q.y * 0.6) / 23.0 + 0.37).g;
  return clamp(smoothstep(0.36, 0.74, a) * 0.8 + (b - 0.5) * 0.6, 0.0, 1.0) * uWind.z;
}

// Mist: takes the sun's colour toward the sun and a grey violet away from it, and puts distance between rows
vec3 airColour(vec3 v) {
  float sw = max(dot(v, uSunDir), 0.0);
  vec3 air = mix(uHaze, uHazeSun, sw * sw);
  return air + uHazeSun * 0.22 * pow(sw, 14.0);
}
float mistBetween(vec3 world) {
  vec3 d = world - cameraPosition;
  float dist = length(d);
  float sw = max(dot(d / max(dist, 1e-3), uSunDir), 0.0);
  float up = clamp((0.5 * (world.y + cameraPosition.y) - uFocus.y - 1.5) / 22.0, 0.0, 1.0);
  return 1.0 - exp(-dist * uHazeDensity * mix(1.25, 0.45, up) * (1.0 + 0.9 * sw * sw));
}
// depth in paint: far layers go lighter and flatter toward the air's colour, the foreground goes darker
vec3 hazeGrade(vec3 c, vec3 wp) {
  vec3 dv = wp - cameraPosition;
  float dist = length(dv);
  vec3 d = dv / max(dist, 1e-3);
  float m = clamp(mistBetween(wp) * uAerial, 0.0, 0.97);
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(c, vec3(l) * 1.04 + 0.04, m * 0.4);
  c = mix(c, airColour(d), m);
  float fg = 1.0 - smoothstep(1.2, 17.0, dist);
  c *= mix(1.0, uFgDark, fg);
  c = mix(c, c * vec3(0.9, 0.94, 1.1), fg * 0.45);
  return c;
}
vec3 skyColour(vec3 v) {
  float e = clamp(v.y, -0.2, 1.0);
  float sw = max(dot(v, uSunDir), 0.0);
  vec3 c = mix(uSkyHor, uSkyTop, smoothstep(0.0, 0.9, e));
  c = mix(c, uHazeSun, pow(sw, 3.0) * 0.6);
  c += uSunCol * 0.4 * pow(sw, 26.0);
  return c;
}
float lampAt(vec3 world, vec3 n) {
  vec3 to = uLamp.xyz - world;
  float d2 = dot(to, to);
  float face = clamp(dot(n, to) * inversesqrt(d2 + 1e-4) * 0.7 + 0.4, 0.0, 1.0);
  return uLamp.w * face / (1.0 + d2 * 0.25);
}
`;

// ---------------------------------------------------------------------------------------------------------------
// The dab
// ---------------------------------------------------------------------------------------------------------------
const MARGIN = '1.3';

const DAB_VERT = () => /* glsl */ `
${UNI}
${LIGHT}
${brushGLSL()}
uniform vec2 uMinPx;
uniform vec2 uMaxPx;
uniform vec4 uLod; // x: furthest drawn, y..z: thinning range, w: share left at the end of it
in vec4 aA; // pos.xyz, seed
in vec4 aB; // dir.xyz (the way the stroke runs), brush
in vec4 aC; // normal.xyz, ao
in vec4 aD; // width, length, flags, ao / push
in vec4 aE; // light colour rgb, accent
flat out vec3 vC1;
flat out vec3 vC2;
out vec2 vP;
out vec4 vAxis;
flat out vec4 vBr0;
flat out vec4 vBr1;
flat out vec4 vBr2;
flat out vec4 vMisc;
flat out vec4 vV0;
flat out vec4 vV1;
flat out vec4 vV2;
flat out vec4 vV3;

void cull() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }

void main() {
  float seed = aA.w + uSeed * 13.37;
  int flags = int(aD.z + 0.5);
  vec3 pos = aA.xyz;
  vec3 dir = aB.xyz;
  vec3 nrm = aC.xyz;
  vec4 r = hash4(seed * 1.37 + 5.1);
  vec4 r2 = hash4(seed * 3.77 + 1.3);
  vec4 r3 = hash4(seed * 7.13 + 2.2);
  vec4 r4 = hash4(seed * 5.31 + 9.7);
  vec4 r5 = hash4(seed * 9.91 + 3.3);
  Brush b = brushOf(int(aB.w + 0.5));
  bool sky = (flags & 4) != 0;
  vec3 wp;
  float alive = 1.0;
#ifdef FALL
  {
    // falling leaves, motes: placed in a box that follows the eye; the stroke runs the way it falls
    vec3 box = uFallBox;
    vec3 vel = vec3(uWind.x * 1.1 + (r.x - 0.5) * 0.8, -(0.45 + r.y * 0.85), uWind.y * 1.1 + (r.z - 0.5) * 0.8) * aD.w;
    vec3 org = uFocus - box * vec3(0.5, 0.18, 0.5);
    vec3 pp = pos * box + vel * uTime;
    wp = org + mod(pp - org, box);
    float sw = uTime * (1.4 + r.w) + seed;
    wp.x += sin(sw) * 0.55;
    wp.z += cos(sw * 0.83) * 0.55;
    dir = normalize(vel + vec3(cos(sw * 1.7) * 0.9, sin(sw * 2.3) * 0.5, sin(sw * 1.3) * 0.9));
    nrm = vec3(0.0, 1.0, 0.0);
    float edge = min(min(wp.y - org.y, org.y + box.y - wp.y), 3.0) / 3.0;
    alive = clamp(edge, 0.0, 1.0);
  }
#else
  if ((flags & 192) != 0) {
    // the wanderer's legs swing from the hip
    float s = sin(uWalk) * 0.62 * uMove * ((flags & 64) != 0 ? 1.0 : -1.0);
    float cs = cos(s), sn = sin(s);
    vec2 yz = pos.yz - vec2(0.88, 0.0);
    pos.yz = vec2(0.88, 0.0) + vec2(cs * yz.x - sn * yz.y, sn * yz.x + cs * yz.y);
    dir.yz = vec2(cs * dir.y - sn * dir.z, sn * dir.y + cs * dir.z);
    nrm.yz = vec2(cs * nrm.y - sn * nrm.z, sn * nrm.y + cs * nrm.z);
  }
  if ((flags & 256) != 0) {
    // the cloak: it trails when he runs and breathes when he stands
    float h = clamp(1.0 - pos.y / 1.4, 0.0, 1.0);
    pos.z -= uMove * 0.2 * h * h + sin(uTime * 2.1 + pos.y * 3.0 + seed) * 0.012 * h;
    pos.x += sin(uTime * 1.7 + pos.y * 2.0 + seed) * 0.02 * h * (0.5 + uMove);
  }
  wp = (modelMatrix * vec4(pos, 1.0)).xyz;
  dir = mat3(modelMatrix) * dir;
  nrm = mat3(modelMatrix) * nrm;
  if (sky) wp = cameraPosition + pos;
  if ((flags & 16) != 0) {
    float g = gustAt(wp.xz);
    wp += vec3(sin(uTime * 1.1 + wp.x * 0.21 + seed) * 0.05 + uWind.x * g * 0.2, cos(uTime * 0.9 + wp.z * 0.17 + seed) * 0.03,
      sin(uTime * 0.8 + wp.z * 0.19) * 0.05 + uWind.y * g * 0.2);
  }
  if ((flags & 32) != 0) {
    float g = gustAt(wp.xz);
    dir = normalize(dir + vec3(uWind.x, 0.0, uWind.y) * (0.2 + g * 0.8) * 0.5 + vec3(sin(uTime * 2.0 + seed) * 0.08, 0.0, cos(uTime * 1.7 + seed) * 0.08));
  }
#endif

  vec4 vc = viewMatrix * vec4(wp, 1.0);
  float dist = -vc.z;
  if (dist < 0.12 && !sky) { cull(); return; }
  if (dist > uLod.x && !sky) { cull(); return; }

  // distance simplifies: far dabs thin out, the ones that stay grow to stand for their neighbours
  float keep = mix(1.0, uLod.w, smoothstep(uLod.y, uLod.z, dist)) * uDensity;
  if (sky) keep = 1.0;
  if (r5.w > keep) { cull(); return; }
  float comp = inversesqrt(clamp(keep, 0.05, 1.0));

  // painting-in: dabs are laid near-first, and every one grows along its own trajectory
  float grow = 1.0;
#ifndef FALL
  float delay = (sky ? 0.15 : distance(wp, uFocus) * 0.0105) + r5.z * 0.45;
  grow = clamp((uReveal - delay) / 0.6, 0.0, 1.0);
  grow = grow * grow * (3.0 - 2.0 * grow);
  if (grow < 0.004) { cull(); return; }
#endif
  float growV = mix(-1.32, 1.32, grow);

  // normal distribution: mostly average strokes, rare outliers
  vec2 g01 = bm(r4.xy), g23 = bm(r4.zw), g45 = bm(r5.xy);
  float wMul = clamp(1.0 + b.sw * g01.x, 0.4, 2.4);
  float lMul = clamp(1.0 + b.sl * g01.y, 0.45, 2.6);
  float tip = clamp(b.tip + b.sTip * g23.x, 0.0, 1.0);
  float bend = b.bend * g23.y;
  vec2 sz = vec2(aD.x * wMul, aD.y * lMul) * comp * uDabScale;
  float aspect = clamp(sz.y / max(sz.x, 1e-4), 0.4, 8.0);

  // colour: lit by the sun and the wood's shade, broken, then taken into the air
  vec3 L = aE.rgb;
  float acc = aE.a;
  vec3 c1, c2;
  float opaMul = alive;
  vec3 N = normalize(nrm + vec3(1e-5));
  if ((flags & 8) != 0) {
    c1 = L;
    c2 = shiftTone(L, acc);
  } else {
    float ndl = dot(N, uSunDir);
    float lit;
    if ((flags & 16) != 0) {
      // foliage: it is looked at through its own lobe, so ask the shade from beyond it
      float sh = mix(1.0, shadowAt(wp + uSunDir * aD.w, vec3(0.0), r.w, uShadowSoft * 1.6), uShadowStrength);
      float form = smoothstep(-0.55, 0.55, ndl);
      float trans = 0.55 * smoothstep(-0.8, 0.2, -ndl);
      lit = max(form, trans) * sh;
      lit *= mix(0.78, 1.0, smoothstep(-0.6, 0.8, N.y)) * aC.w;
      lit = clamp(lit + 0.08, 0.0, 1.1);
    } else {
      float sh = mix(1.0, shadowAt(wp, N, r.w, uShadowSoft), uShadowStrength);
      float form = smoothstep(-0.22, 0.6, ndl);
      lit = form * sh * aC.w;
      // light from behind the thing edges it
      vec3 V = normalize(wp - cameraPosition);
      float fres = pow(1.0 - abs(dot(N, V)), 3.0);
      lit = max(lit, fres * smoothstep(0.1, 0.9, dot(V, uSunDir)) * sh * 0.85);
    }
    c1 = tone(L, lit, r.x);
    c2 = tone(shiftTone(L, acc), lit, r.x);
    float lamp = lampAt(wp, N);
    c1 += uLampCol * L * lamp;
    c2 += uLampCol * L * lamp;
    c1 = jitterCol(c1, r2.xyz, 0.55);
    c2 = jitterCol(c2, r2.wzy, 0.55);
  }
  if (sky) {
    vec3 sc = skyColour(normalize(pos));
    c1 = sc * L;
    c2 = sc * shiftTone(L, acc);
  } else {
    c1 = hazeGrade(c1, wp);
    c2 = hazeGrade(c2, wp);
  }
  if ((flags & 8) != 0) { c1 *= 1.0 + aD.w; c2 *= 1.0 + aD.w; }
  if ((flags & 512) != 0) {
    // a shaft of light only stands where the wood lets the sun through
    float open = shadowAt(wp + vec3(0.0, -4.0, 0.0), vec3(0.0), r.w, uShadowSoft * 2.0);
    opaMul *= open * smoothstep(1.5, 9.0, dist);
  }
  if ((flags & 1024) != 0) opaMul *= smoothstep(2.0, 11.0, dist);

  // ---- placing the card
  vec2 along, across;
  vec2 half_;
  float px = dist * uPixel;
  float M = ${MARGIN};
  vec2 p = position.xy * M;
  float baseShift = ((flags & 2) != 0) ? 1.0 : 0.0;
  float gw = mix(0.55, 1.0, grow);
  if ((flags & 1) != 0) {
    vec3 Nn = N;
    vec3 A = dir - Nn * dot(dir, Nn);
    A = dot(A, A) > 1e-8 ? normalize(A) : normalize(cross(Nn, vec3(1.0, 0.0, 0.0)));
    vec3 B = cross(Nn, A);
    half_ = clamp(sz, uMinPx * px, uMaxPx * px) * 0.5 * vec2(gw, 1.0) * alive;
    vec3 a = mat3(viewMatrix) * A * half_.y;
    vec3 bb = mat3(viewMatrix) * B * half_.x;
    // on the canvas the patch is a slanted box; if its thin way is under the least size, stand it up to that
    float la = length(a.xy), lb = length(bb.xy);
    float thin = abs(a.x * bb.y - a.y * bb.x) / max(max(la, lb), 1e-6);
    float need = uMinPx.x * 0.5 * px;
    if (thin < need) {
      if (la > lb) {
        vec2 perp = vec2(-a.y, a.x) / max(la, 1e-6);
        bb.xy += perp * (dot(bb.xy, perp) < 0.0 ? -1.0 : 1.0) * (need - thin);
      } else {
        vec2 perp = vec2(-bb.y, bb.x) / max(lb, 1e-6);
        a.xy += perp * (dot(a.xy, perp) < 0.0 ? -1.0 : 1.0) * (need - thin);
      }
    }
    vc.xyz += a * p.y + bb * p.x;
    along = normalize(a.xy + vec2(1e-6));
    across = normalize(bb.xy + vec2(1e-6));
  } else {
    vec3 vd = mat3(viewMatrix) * normalize(dir);
    float flatness = length(vd.xy);
    float a0 = r.x * TAU;
    along = flatness > 1e-4 ? vd.xy / flatness : vec2(0.0, 1.0);
    // a stroke that points at the eye has no direction on the canvas: give it its own
    along = normalize(mix(vec2(cos(a0), sin(a0)), along, smoothstep(0.08, 0.4, flatness)));
    across = vec2(along.y, -along.x);
    half_ = clamp(sz, uMinPx * px, uMaxPx * px) * 0.5 * vec2(gw, 1.0) * alive;
    if (!sky) {
      float lift = 0.6 * max(half_.x, half_.y) * (0.6 + 0.8 * r2.w);
      float lf = min(lift / dist, 0.3);
      vc.xyz *= 1.0 - lf;
      half_ *= 1.0 - lf;
    }
    vc.xy += across * p.x * half_.x + along * (p.y + baseShift) * half_.y;
  }
  vec4 clip = projectionMatrix * vc;
  // outside the picture: not drawn
  float rad = max(half_.x, half_.y) * M * projectionMatrix[1][1] / max(dist, 0.1);
  vec3 ndc = clip.xyz / max(clip.w, 1e-4);
  if (!sky && (clip.w <= 0.0 || abs(ndc.x) > 1.0 + rad * 1.5 || abs(ndc.y) > 1.0 + rad * 1.5)) { cull(); return; }
  gl_Position = clip;
  vP = p;
  vAxis = vec4(across, along);
  vC1 = c1;
  vC2 = c2;

  // ---- the stroke itself: a polygon of 4..7 vertices, every one moved at random
  int nv = 4 + int(clamp(b.n + b.sn * g45.x, 0.0, 3.0) + 0.5);
  float angOff = HALFPI + b.blunt * 3.14159265 / float(nv);
  vec2 V[7];
  for (int i = 0; i < 7; i++) {
    int ii = min(i, nv - 1);
    vec4 h = hash4(seed * 11.3 + float(ii) * 1.713);
    vec2 n1 = bm(h.xy), n2 = bm(h.zw);
    float ang = angOff + TAU * (float(ii) + 0.3 * n1.x) / float(nv);
    vec2 c = vec2(cos(ang), sin(ang));
    float rr = pow(pow(abs(c.x), b.square) + pow(abs(c.y), b.square), -1.0 / b.square);
    vec2 pt = c * rr;
    float hv = max(pt.y, 0.0), tv = max(-pt.y, 0.0);
    pt.x *= (1.0 - tip * smoothstep(0.0, 1.0, hv)) * (1.0 - b.tail * smoothstep(0.0, 1.0, tv));
    pt += vec2(n1.y, n2.x) * b.jit;
    V[i] = clamp(pt, vec2(-1.12), vec2(1.12));
  }
  vV0 = vec4(V[0], V[1]);
  vV1 = vec4(V[2], V[3]);
  vV2 = vec4(V[4], V[5]);
  vV3 = vec4(V[6], b.warp, b.spec);

  vBr0 = vec4(b.dry, b.bf, b.streak, b.impasto);
  vBr1 = vec4(b.edgeAmp, b.edgeFreq, b.rim, b.soft);
  float fadeAmt = clamp(b.fade * (0.4 + 1.2 * r3.x), 0.0, 1.0);
  vBr2 = vec4(b.speck, (r3.y > 0.5 ? 1.0 : -1.0) * fadeAmt, mix(b.opaLo, b.opaHi, r3.z) * opaMul, aspect);
  vMisc = vec4(growV, r.z * 40.0, r.w * 40.0, bend);
}
`;

const DAB_FRAG = (additive: boolean) => /* glsl */ `
precision highp float;
uniform sampler2D tNoise;
uniform float uImpasto;
uniform vec2 uLight2D;
flat in vec3 vC1;
flat in vec3 vC2;
in vec2 vP;
in vec4 vAxis;
flat in vec4 vBr0;
flat in vec4 vBr1;
flat in vec4 vBr2;
flat in vec4 vMisc;
flat in vec4 vV0;
flat in vec4 vV1;
flat in vec4 vV2;
flat in vec4 vV3;
layout(location = 0) out vec4 outC;

// the outline as a signed distance to a polygon of up to seven vertices (extra vertices repeat the last)
float sdPoly(vec2 p) {
  vec2 V[7];
  V[0] = vV0.xy; V[1] = vV0.zw; V[2] = vV1.xy; V[3] = vV1.zw; V[4] = vV2.xy; V[5] = vV2.zw; V[6] = vV3.xy;
  float d = dot(p - V[0], p - V[0]);
  float s = 1.0;
  for (int i = 0, j = 6; i < 7; j = i, i++) {
    vec2 e = V[j] - V[i];
    vec2 w = p - V[i];
    vec2 bb = w - e * clamp(dot(w, e) / max(dot(e, e), 1e-8), 0.0, 1.0);
    d = min(d, dot(bb, bb));
    bvec3 c = bvec3(p.y >= V[i].y, p.y < V[j].y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s = -s;
  }
  return s * sqrt(d);
}

void main() {
  vec2 p = vP;
  if (p.y > vMisc.x) discard;
  float aspect = vBr2.w;
  vec2 off = vMisc.yz;
  float bend = vMisc.w;
  // the stroke grows along a curved trajectory
  vec2 q = vec2(p.x - bend * (p.y * p.y - 0.4), p.y);
  vec2 nq = q * vec2(1.0, aspect);

  // outline: SDF of the polygon, distorted by a slow warp and bent again by noise, so the edge is ragged
  vec2 wr = vec2(texture(tNoise, nq * 0.21 + off).b, texture(tNoise, nq * 0.21 + off + 0.37).r) - 0.5;
  float d = sdPoly(q + wr * vV3.z * 2.0);
  float en = texture(tNoise, nq * vBr1.y * 0.5 + off * 1.7).g;
  float en2 = texture(tNoise, nq * vBr1.y * 1.9 + off * 0.6 + 0.21).a;
  d += ((en - 0.5) + (en2 - 0.5) * 0.7) * vBr1.x * 2.0;
  float aa = max(fwidth(d) * 0.8, 0.003);
  float s = max(vBr1.w, aa);
  float edge = 1.0 - smoothstep(-s, s, d);
  if (edge < 0.012) discard;

  // layer: bristles along the stroke (stretched noise); they run dry toward the far end
  vec2 bq = vec2(q.x * vBr0.y * 0.011, q.y * aspect * vBr0.y * 0.0011) + off * 3.1;
  float bs = texture(tNoise, bq).a;
  float bsx = texture(tNoise, bq + vec2(0.0035, 0.0)).a;
  float bsy = texture(tNoise, bq + vec2(0.0, 0.0035)).a;
  float fsgn = vBr2.y;
  float fade = abs(fsgn);
  float along = q.y * (fsgn < 0.0 ? -1.0 : 1.0);
  float thr = vBr0.x * (0.25 + 0.75 * smoothstep(-0.7, 1.0, along));
  float dryA = smoothstep(thr - 0.07, thr + 0.07, bs);
  // layer: tooth, holes where the canvas shows
  float sp = texture(tNoise, nq * 3.7 + off * 2.3).r;
  float sk = vBr2.x * 0.8;
  dryA *= smoothstep(sk, sk + 0.1, sp);
  // layer: transparency along the length
  float prof = 1.0 - fade * smoothstep(-0.1, 1.2, along);
  float alpha = edge * dryA * prof * vBr2.z;
  if (alpha < 0.02) discard;

  // layer: the second colour, dragged along the trajectory
  float st = texture(tNoise, vec2(q.x * 0.8, q.y * aspect * 0.12) + off * 2.0).b;
  float tmix = smoothstep(0.45, 0.8, st + (along * 0.5) * 0.35) * vBr0.z;
  vec3 col = mix(vC1, vC2, tmix);
  col *= 0.9 + 0.2 * bs;

  // layer: thickness. Bristle ridges and the pile at the rim, raked by a light from the upper left of the canvas
  vec2 gs = vAxis.xy * (bsx - bs) + vAxis.zw * (bsy - bs);
  float rake = dot(gs, uLight2D) * 1.5 * vBr0.w;
  float rimh = exp(-pow(d / 0.12, 2.0));
  vec2 gd = vec2(dFdx(d), dFdy(d));
  vec2 gdn = gd / max(length(gd), 1e-5);
  rake += dot(gdn, uLight2D) * (-d / 0.12) * rimh * vBr1.z * 1.1;
  rake = clamp(rake, -0.8, 0.8);
  col *= 1.0 + rake * 0.45 * uImpasto;
  col += vec3(1.0, 0.96, 0.86) * pow(max(rake, 0.0), 2.0) * vV3.w * uImpasto * 0.35;
  ${additive ? 'outC = vec4(col * alpha, 1.0);' : 'outC = vec4(col, alpha);'}
}
`;

export interface DabMatOpts {
  fall?: boolean;
  additive?: boolean;
  blend?: boolean; // alpha blended glaze, no depth write
  minPx?: [number, number];
  maxPx?: [number, number];
  lod?: [number, number, number, number];
  sky?: boolean;
}

export function dabMaterial(shared: Shared, o: DabMatOpts = {}) {
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: DAB_VERT(),
    fragmentShader: DAB_FRAG(!!o.additive),
    defines: o.fall ? { FALL: 1 } : {},
    uniforms: {
      ...shared,
      uMinPx: { value: new THREE.Vector2(...(o.minPx ?? [5, 9])) },
      uMaxPx: { value: new THREE.Vector2(...(o.maxPx ?? [600, 900])) },
      uLod: { value: new THREE.Vector4(...(o.lod ?? [1e5, 1e5, 1e5 + 1, 1])) },
    },
    side: THREE.DoubleSide,
    transparent: !!(o.additive || o.blend),
    depthWrite: !(o.additive || o.blend || o.sky),
    depthTest: !o.sky,
    alphaToCoverage: !(o.additive || o.blend),
  });
  if (o.additive) {
    m.blending = THREE.CustomBlending;
    m.blendEquation = THREE.AddEquation;
    m.blendSrc = THREE.OneFactor;
    m.blendDst = THREE.OneFactor;
  } else if (o.blend) {
    m.blending = THREE.NormalBlending;
  }
  return m;
}

// ---------------------------------------------------------------------------------------------------------------
// Underpainting: the flat colour laid first on ground, trunks, rock, walls, so no gap shows through the strokes
// ---------------------------------------------------------------------------------------------------------------
const UNDER_VERT = /* glsl */ `
${UNI}
in vec3 color;
uniform vec2 uUvScale;
out vec3 vW;
out vec3 vN;
out vec3 vCol;
out vec2 vUv;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vCol = color;
  vUv = uv * uUvScale;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const UNDER_FRAG = /* glsl */ `
${UNI}
${LIGHT}
uniform float uWater;
uniform float uAlbedo;
in vec3 vW;
in vec3 vN;
in vec3 vCol;
in vec2 vUv;
layout(location = 0) out vec4 outC;
void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  float ndl = dot(N, uSunDir);
  float jr = texture(tNoise, gl_FragCoord.xy / 256.0).a;
  float sh = mix(1.0, shadowAt(vW, N, jr, uShadowSoft * 1.4), uShadowStrength);
  float form = smoothstep(-0.22, 0.6, ndl);
  float lit = form * sh;
  // blotches and drags of the first coat
  float n1 = texture(tNoise, vUv * 0.09).r;
  float n2 = texture(tNoise, vUv * vec2(0.9, 0.12) + 0.3).g;
  vec3 L = vCol * (0.82 + 0.3 * n1) * (0.94 + 0.12 * n2) * uAlbedo;
  vec3 c = tone(L, lit + (n1 - 0.5) * 0.12, jr);
  if (uWater > 0.5) {
    // water: gives the sky back, darker toward the eye, a ripple of warm light
    vec3 V = normalize(vW - cameraPosition);
    float fr = pow(1.0 - clamp(abs(V.y), 0.0, 1.0), 2.5);
    float rip = texture(tNoise, vW.xz * vec2(0.35, 0.9) * 0.2 + vec2(uTime * 0.012, 0.0)).g;
    vec3 sk = skyColour(reflect(V, vec3(0.0, 1.0, 0.0)));
    c = mix(c * 0.7, sk * 0.95, clamp(fr * 1.1 + (rip - 0.5) * 0.25, 0.0, 1.0));
  }
  c = hazeGrade(c, vW);
  outC = vec4(c, 1.0);
}
`;

export function underMaterial(shared: Shared, o: { uv?: [number, number]; water?: boolean; albedo?: number } = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: UNDER_VERT,
    fragmentShader: UNDER_FRAG,
    uniforms: {
      ...shared,
      uUvScale: { value: new THREE.Vector2(...(o.uv ?? [1, 1])) },
      uWater: { value: o.water ? 1 : 0 },
      uAlbedo: { value: o.albedo ?? 0.92 },
    },
    side: THREE.DoubleSide,
  });
}

// ---------------------------------------------------------------------------------------------------------------
// The sun: small, hot, standing in the sky; the glow round it is made by the bloom and the rays
// ---------------------------------------------------------------------------------------------------------------
export function sunMaterial(shared: Shared) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      uniform vec3 uSunDir; uniform float uSunSize;
      out vec2 vQ;
      void main() {
        vec3 f = normalize(uSunDir);
        vec3 rt = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
        vec3 up = cross(rt, f);
        float ext = uSunSize * 26.0;
        vQ = position.xy * 26.0;
        vec3 wp = cameraPosition + (f + (rt * position.x + up * position.y) * ext) * 900.0;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uSunCol;
      in vec2 vQ;
      layout(location = 0) out vec4 outC;
      void main() {
        float r = length(vQ);
        float disc = 1.0 - smoothstep(0.82, 1.0, r);
        float glow = exp(-r * 0.42) * 0.5 + 0.9 / (1.0 + r * r * 0.5) * 0.35;
        vec3 c = uSunCol * (disc * 14.0 + glow) + vec3(1.0, 0.97, 0.9) * disc * 8.0;
        outC = vec4(c, 1.0);
      }`,
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}
