export const PAINT_STATE = /* glsl */ `
uniform sampler2D tStudioPaint;
uniform sampler2D tStudioPaint2;
uniform float uStudioActive;
uniform float uStudioShadows;
uniform float uStudioPenumbra;
uniform float uStudioRelief;
uniform float uStudioLush;
uniform float uStudioFast;
uniform float uStudioDensity[32];

vec4 studioGet(int family, int entry) { return texelFetch(tStudioPaint, ivec2(entry, family), 0); }
vec4 studioGet2(int family, int entry) { return texelFetch(tStudioPaint2, ivec2(entry, family), 0); }
float studioNoise(float x) { return fract(sin(x * 12.9898 + 4.227) * 43758.5453); }
int studioResolve(float family, float objectKey) {
  if (uStudioActive < 0.5 || family < 0.0) return -1;
  int f = int(family);
  vec4 flags = studioGet(f, 7);
  if (flags.z < 0.5) return -1;
  return studioNoise(objectKey * 0.071 + flags.y * 0.0157) <= studioGet(f, 1).a ? f : -1;
}
vec3 studioTint(vec3 c, int f, float key) {
  if (f < 0) return c;
  vec4 dark = studioGet(f, 0), center = studioGet(f, 1), light = studioGet(f, 2), accent = studioGet(f, 3);
  float val = dot(c, vec3(0.30, 0.59, 0.11));
  vec3 mix_ = mix(dark.rgb, center.rgb, smoothstep(0.07, 0.49, val));
  mix_ = mix(mix_, light.rgb, smoothstep(0.43, 0.91, val));
  mix_ = mix(mix_, accent.rgb * (0.66 + val * 0.45), accent.a * smoothstep(0.2, 0.92, studioNoise(key + studioGet(f, 7).y * 0.19)) * 0.82);
  return mix(c, mix_, dark.a);
}
vec3 studioWash(vec3 c, int f, float texture_, float rim, float strength) {
  if (f < 0) return c;
  float medium = studioGet(f, 2).a;
  if (medium < 0.5) return c;
  vec4 liquid = studioGet(f, 5), paper = studioGet(f, 6);
  float wet = liquid.w;
  float load = liquid.z * paper.z * mix(1.27, 0.62, wet);
  float flow = mix(texture_, smoothstep(0.15, 0.88, texture_), paper.x);
  float sediment = 0.65 + 0.44 * flow + rim * paper.y * (1.0 - wet) * 0.64;
  vec3 absorb = -log(clamp(c, vec3(0.035), vec3(0.99)));
  vec3 support = mix(vec3(0.95, 0.91, 0.80), vec3(0.99, 0.97, 0.92), paper.w);
  vec3 wash = support * exp(-absorb * load * sediment * strength);
  return medium > 1.5 ? c * exp(-absorb * load * sediment * 0.36 * strength) : wash;
}
float studioDensity(float family) {
  return family < 0.0 ? 1.0 : uStudioDensity[int(family)];
}
`;
