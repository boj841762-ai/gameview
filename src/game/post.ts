// The finish: scene -> bright pass -> downsample chain with blur -> additive bloom, sun rays, then one pass that
// grades the colour (cool shadows, warm lights), multiplies the canvas and paper over it, adds grain and a vignette.
import * as THREE from 'three';
import type { Settings } from './settings';
import type { Shared } from './shaders';

const VS = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FS_PRE = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uThr;
in vec2 vUv;
layout(location = 0) out vec4 outC;
void main() {
  vec3 c = texture(tSrc, vUv + uTexel * vec2(-0.5, -0.5)).rgb + texture(tSrc, vUv + uTexel * vec2(0.5, -0.5)).rgb
         + texture(tSrc, vUv + uTexel * vec2(-0.5, 0.5)).rgb + texture(tSrc, vUv + uTexel * vec2(0.5, 0.5)).rgb;
  c *= 0.25;
  float br = max(c.r, max(c.g, c.b));
  float knee = 0.25;
  float soft = clamp(br - uThr + knee, 0.0, 2.0 * knee);
  soft = soft * soft / (4.0 * knee + 1e-4);
  float k = max(soft, br - uThr) / max(br, 1e-4);
  outC = vec4(min(c * k, vec3(12.0)), 1.0);
}`;

const FS_DOWN = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uTexel;
in vec2 vUv;
layout(location = 0) out vec4 outC;
void main() {
  vec3 c = texture(tSrc, vUv).rgb * 4.0;
  c += texture(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb
     + texture(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  outC = vec4(c / 8.0, 1.0);
}`;

const FS_BLUR = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uDir;
in vec2 vUv;
layout(location = 0) out vec4 outC;
void main() {
  const float w[5] = float[5](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
  vec3 c = texture(tSrc, vUv).rgb * w[0];
  for (int i = 1; i < 5; i++) {
    c += texture(tSrc, vUv + uDir * float(i)).rgb * w[i];
    c += texture(tSrc, vUv - uDir * float(i)).rgb * w[i];
  }
  outC = vec4(c, 1.0);
}`;

const FS_FINAL = /* glsl */ `
precision highp float;
uniform sampler2D tScene;
uniform sampler2D tB0; uniform sampler2D tB1; uniform sampler2D tB2; uniform sampler2D tB3; uniform sampler2D tB4;
uniform sampler2D tNoise;
uniform vec2 uRes;
uniform float uTime;
uniform float uBloom;
uniform vec3 uSun;      // sun on the canvas: uv, visibility
uniform vec3 uSunCol;
uniform float uRays;
uniform float uExposure, uBrightness, uContrast, uHighlights, uShadows, uSaturation, uVibrance, uWarmth, uTint, uHue, uGamma;
uniform float uCool, uWarm;
uniform float uGrain, uCanvas, uVignette;
in vec2 vUv;
layout(location = 0) out vec4 outC;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec3 hueRot(vec3 c, float a) {
  const mat3 toYIQ = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312);
  const mat3 toRGB = mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703);
  vec3 y = toYIQ * c;
  float cs = cos(a), sn = sin(a);
  y.yz = vec2(y.y * cs - y.z * sn, y.y * sn + y.z * cs);
  return toRGB * y;
}

void main() {
  vec2 uv = vUv;
  vec3 c = texture(tScene, uv).rgb;

  // bloom: five levels of the blurred bright pass laid on additively
  vec3 bl = texture(tB0, uv).rgb * 0.34 + texture(tB1, uv).rgb * 0.27 + texture(tB2, uv).rgb * 0.2 + texture(tB3, uv).rgb * 0.13 + texture(tB4, uv).rgb * 0.08;
  c += bl * uBloom;

  // sun rays through the trunks: march toward the sun through the blurred bright pass
  if (uRays > 0.001 && uSun.z > 0.0) {
    vec2 d = (uSun.xy - uv);
    float dist = length(d * vec2(uRes.x / uRes.y, 1.0));
    vec2 stp = d / 40.0 * 0.92;
    vec2 p = uv;
    float il = 1.0, sum = 0.0;
    for (int i = 0; i < 40; i++) {
      p += stp;
      vec3 s = texture(tB1, p).rgb;
      sum += max(max(s.r, s.g), s.b) * il;
      il *= 0.955;
    }
    float fall = exp(-dist * 1.1) * uSun.z;
    c += uSunCol * sum * 0.026 * uRays * fall;
  }

  // ---- colour grade
  c *= exp2(uExposure);
  c += uBrightness * 0.25;
  float l = luma(c);
  float sh = 1.0 - smoothstep(0.0, 0.55, l);
  float hi = smoothstep(0.45, 1.3, l);
  c *= 1.0 + uShadows * sh * 0.9;
  c *= 1.0 + uHighlights * hi * 0.7;
  c = (c - 0.46) * uContrast + 0.46;
  c = max(c, 0.0);
  // cool shadows, warm lights
  l = luma(c);
  float sh2 = 1.0 - smoothstep(0.05, 0.5, l);
  float hi2 = smoothstep(0.35, 1.0, l);
  c = mix(c, c * vec3(0.78, 0.9, 1.25) + vec3(0.0, 0.006, 0.03), sh2 * uCool);
  c = mix(c, c * vec3(1.14, 1.0, 0.78), hi2 * uWarm);
  // white balance
  c *= vec3(1.0 + uWarmth * 0.28, 1.0 - uTint * 0.14 + abs(uWarmth) * 0.0, 1.0 - uWarmth * 0.3 + uTint * 0.0);
  c.rb *= 1.0 + uTint * 0.08;
  c = hueRot(c, uHue);
  l = luma(c);
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  float satNow = mx - mn;
  c = mix(vec3(l), c, uSaturation * (1.0 + uVibrance * (1.0 - clamp(satNow * 1.6, 0.0, 1.0))));
  c = pow(max(c, 0.0), vec3(1.0 / uGamma));
  // a soft shoulder keeps hot light from clipping to flat white
  vec3 over = max(c - 0.82, 0.0);
  c = min(c, vec3(0.82)) + 0.2 * (1.0 - exp(-over / 0.2));

  // ---- canvas and paper, multiplied over the paint
  vec2 px = uv * vec2(uRes.x / uRes.y * 1100.0, 1100.0);
  float weave = (0.5 + 0.5 * sin(px.x * 2.1 + texture(tNoise, px / 211.0).g * 3.0)) * (0.5 + 0.5 * sin(px.y * 2.1 + texture(tNoise, px / 197.0 + 0.3).b * 3.0));
  float fib = texture(tNoise, px / 256.0).a * 0.55 + texture(tNoise, px / 83.0 + 0.4).r * 0.45;
  float paper = mix(0.84, 1.0, fib) * mix(0.9, 1.0, weave);
  c *= mix(1.0, paper, uCanvas);
  // grain
  float gr = hash12(gl_FragCoord.xy + floor(uTime * 12.0) * 17.3) - 0.5;
  c += gr * uGrain * (0.5 + 0.8 * (1.0 - abs(luma(c) - 0.5) * 1.4));
  // vignette, a little deep violet at the corners
  vec2 q = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float v = smoothstep(0.38, 1.05, length(q));
  c *= 1.0 - uVignette * v * 0.8;
  c = mix(c, c * vec3(0.82, 0.72, 0.9), v * uVignette * 0.5);

  outC = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

const LEVELS = 5;

export class Post {
  renderer: THREE.WebGLRenderer;
  scene: THREE.WebGLRenderTarget;
  a: THREE.WebGLRenderTarget[] = [];
  b: THREE.WebGLRenderTarget[] = [];
  private quad: THREE.Mesh;
  private qScene = new THREE.Scene();
  private qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mPre: THREE.ShaderMaterial;
  private mDown: THREE.ShaderMaterial;
  private mBlur: THREE.ShaderMaterial;
  private mFinal: THREE.ShaderMaterial;
  w = 1;
  h = 1;

  constructor(renderer: THREE.WebGLRenderer, shared: Shared) {
    this.renderer = renderer;
    this.scene = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const mk = (fs: string, uniforms: any) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
    this.mPre = mk(FS_PRE, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThr: { value: 0.8 } });
    this.mDown = mk(FS_DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.mBlur = mk(FS_BLUR, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.mFinal = mk(FS_FINAL, {
      tScene: { value: null }, tB0: { value: null }, tB1: { value: null }, tB2: { value: null }, tB3: { value: null }, tB4: { value: null },
      tNoise: shared.tNoise, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uBloom: { value: 0.8 },
      uSun: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Vector3(1, 0.85, 0.5) }, uRays: { value: 1 },
      uExposure: { value: 0 }, uBrightness: { value: 0 }, uContrast: { value: 1 }, uHighlights: { value: 0 }, uShadows: { value: 0 },
      uSaturation: { value: 1 }, uVibrance: { value: 0 }, uWarmth: { value: 0 }, uTint: { value: 0 }, uHue: { value: 0 }, uGamma: { value: 1 },
      uCool: { value: 0 }, uWarm: { value: 0 }, uGrain: { value: 0 }, uCanvas: { value: 0 }, uVignette: { value: 0 },
    });
    this.quad = new THREE.Mesh(g, this.mPre);
    this.quad.frustumCulled = false;
    this.qScene.add(this.quad);
    for (let i = 0; i < LEVELS; i++) {
      const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
      this.a.push(new THREE.WebGLRenderTarget(2, 2, o));
      this.b.push(new THREE.WebGLRenderTarget(2, 2, o));
    }
  }

  resize(w: number, h: number) {
    this.w = w; this.h = h;
    this.scene.setSize(w, h);
    for (let i = 0; i < LEVELS; i++) {
      const lw = Math.max(2, Math.floor(w / Math.pow(2, i + 1))), lh = Math.max(2, Math.floor(h / Math.pow(2, i + 1)));
      this.a[i].setSize(lw, lh);
      this.b[i].setSize(lw, lh);
    }
    (this.mFinal.uniforms.uRes.value as THREE.Vector2).set(w, h);
  }

  private pass(m: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.qScene, this.qCam);
  }

  /** the scene has been drawn into this.scene; make the picture */
  finish(s: Settings, time: number, sun: THREE.Vector3, sunCol: THREE.Vector3) {
    const r = this.renderer;
    r.autoClear = true;
    // bright pass and downsample chain
    this.mPre.uniforms.tSrc.value = this.scene.texture;
    (this.mPre.uniforms.uTexel.value as THREE.Vector2).set(1 / this.w, 1 / this.h);
    this.mPre.uniforms.uThr.value = s.bloomThreshold;
    this.pass(this.mPre, this.a[0]);
    for (let i = 0; i < LEVELS; i++) {
      if (i > 0) {
        this.mDown.uniforms.tSrc.value = this.a[i - 1].texture;
        (this.mDown.uniforms.uTexel.value as THREE.Vector2).set(1 / this.a[i - 1].width, 1 / this.a[i - 1].height);
        this.pass(this.mDown, this.a[i]);
      }
      const rad = s.bloomRadius * (1 + i * 0.35);
      this.mBlur.uniforms.tSrc.value = this.a[i].texture;
      (this.mBlur.uniforms.uDir.value as THREE.Vector2).set((1 / this.a[i].width) * rad, 0);
      this.pass(this.mBlur, this.b[i]);
      this.mBlur.uniforms.tSrc.value = this.b[i].texture;
      (this.mBlur.uniforms.uDir.value as THREE.Vector2).set(0, (1 / this.a[i].height) * rad);
      this.pass(this.mBlur, this.a[i]);
    }
    const u = this.mFinal.uniforms;
    u.tScene.value = this.scene.texture;
    u.tB0.value = this.a[0].texture; u.tB1.value = this.a[1].texture; u.tB2.value = this.a[2].texture; u.tB3.value = this.a[3].texture; u.tB4.value = this.a[4].texture;
    u.uTime.value = time;
    u.uBloom.value = s.bloom;
    (u.uSun.value as THREE.Vector3).copy(sun);
    (u.uSunCol.value as THREE.Vector3).copy(sunCol);
    u.uRays.value = s.rays;
    u.uExposure.value = s.exposure; u.uBrightness.value = s.brightness; u.uContrast.value = s.contrast; u.uHighlights.value = s.highlights;
    u.uShadows.value = s.shadows; u.uSaturation.value = s.saturation; u.uVibrance.value = s.vibrance; u.uWarmth.value = s.warmth;
    u.uTint.value = s.tint; u.uHue.value = (s.hue * Math.PI) / 180; u.uGamma.value = s.gamma; u.uCool.value = s.coolShadows;
    u.uWarm.value = s.warmLights; u.uGrain.value = s.grain; u.uCanvas.value = s.canvas; u.uVignette.value = s.vignette;
    this.pass(this.mFinal, null);
  }
}
