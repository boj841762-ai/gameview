// Custom Master Post-Processing Shader Pipeline:
//   1. Half-resolution unified volumetric sun-shafts & low-lying mist pass + bilateral depth upsample,
//   2. Depth-aware Contact Ambient Occlusion (SSAO) that grounds trees, rocks, snowdrifts & architecture,
//   3. Dual-pass Bloom & warm/aurora Halation,
//   4. Depth softness, Canvas Weave & Paper Tooth, Detail Unsharp Mask,
//   5. Filmic ACES / Painterly Varnish Tone Mapping & Full Color Grade,
//   6. Toggleable Bodycam Test Camera shader (fisheye lens, RGB dispersion, CMOS noise, scanlines & tactical contrast).
import * as THREE from 'three';
import { COMMON } from './common.js';
import { updateDabBounds } from 'remix:batches';

export function createFrame(renderer, shared, { samples = 4, stencil = false } = {}) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {
    samples, depthBuffer: true, stencilBuffer: stencil, resolveStencilBuffer: false, generateMipmaps: false,
  });
  target.depthTexture = new THREE.DepthTexture(size.x, size.y,
    stencil ? THREE.UnsignedInt248Type : THREE.UnsignedIntType,
    undefined, undefined, undefined, undefined, undefined, undefined,
    stencil ? THREE.DepthStencilFormat : THREE.DepthFormat);
  target.texture.minFilter = target.texture.magFilter = THREE.LinearFilter;

  const halfOpts = { depthBuffer: false, generateMipmaps: false };
  const atmoTarget = new THREE.WebGLRenderTarget(Math.max(1, size.x >> 1), Math.max(1, size.y >> 1), halfOpts);
  atmoTarget.texture.minFilter = atmoTarget.texture.magFilter = THREE.LinearFilter;

  const bloomOpts = { depthBuffer: false, generateMipmaps: false };
  const bloomA = new THREE.WebGLRenderTarget(Math.max(1, size.x >> 2), Math.max(1, size.y >> 2), bloomOpts);
  const bloomB = new THREE.WebGLRenderTarget(Math.max(1, size.x >> 2), Math.max(1, size.y >> 2), bloomOpts);
  bloomA.texture.minFilter = bloomA.texture.magFilter = THREE.LinearFilter;
  bloomB.texture.minFilter = bloomB.texture.magFilter = THREE.LinearFilter;

  const quadVert = /* glsl */ `
    out vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

  // Half-resolution unified volumetric fog & sun-shaft raymarcher (4x fewer pixels -> huge GPU win)
  const atmoUniforms = {
    ...shared,
    tDepth: { value: target.depthTexture },
    uInvViewProj: { value: new THREE.Matrix4() },
    uEye: { value: new THREE.Vector3() },
    uShafts: { value: 1 },
    uSteps: { value: 14 },
  };
  const atmoMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: atmoUniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: quadVert,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform sampler2D tDepth;
      uniform mat4 uInvViewProj;
      uniform vec3 uEye;
      uniform float uShafts;
      uniform float uSteps;
      in vec2 vUv;
      layout(location = 0) out vec4 outC;

      void main() {
        float depth = texture(tDepth, vUv).r;
        vec4 h = uInvViewProj * vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
        vec3 world = h.xyz / h.w;
        vec3 ray = world - uEye;
        float far = max(length(ray), 0.1);
        ray /= far;

        float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        vec3 glowTotal = vec3(0.0);
        float trans = 1.0;

        float sunward = max(dot(ray, uSunDir), 0.0);
        vec3 air = airColour(ray);

        if (uShafts > 0.001) {
          float reach = min(far, 90.0);
          float lit = 0.0, weight = 0.0;
          float steps = max(8.0, uSteps);
          float decay = exp(-reach * 0.022 / steps);
          float w = exp(-jit * reach * 0.022 / steps);
          for (float i = 0.0; i < 16.0; i++) {
            if (i >= steps) break;
            float t = (i + jit) / steps;
            float d = t * reach;
            vec3 p = uEye + ray * d;
            float s = d < 10.0 ? sunAt(p) : woodSunAt(p);
            lit += s * w;
            weight += w;
            w *= decay;
          }
          lit /= max(weight, 1e-3);
          float thick = 1.0 - exp(-reach * 0.03);
          float streak = 0.75 + 0.5 * texture(tNoise, vec2(dot(world.xz, vec2(uSunDir.z, -uSunDir.x)) * 0.11, world.y * 0.02)).g;
          vec3 shaftGlow = vec3(1.0, 0.86, 0.56) * (0.16 + 0.95 * pow(sunward, 2.5));
          glowTotal += shaftGlow * (lit - 0.34) * thick * streak * uShafts * 0.82;
        }

        if (uVolumetric > 0.001) {
          float span = min(far, 340.0);
          float vSteps = uStudioFast > 0.5 ? 6.0 : 14.0;
          float stepLen = span / vSteps;
          float sheen = 1.2 + 0.9 * sunward * sunward * sunward;
          vec3 volGlow = vec3(0.0);
          for (float i = 0.0; i < 14.0; i++) {
            if (i >= vSteps) break;
            float t = (i + jit) / vSteps;
            float d = t * span;
            vec3 p = uEye + ray * d;
            float hgt = exp(-max(p.y - uFocus.y - 0.5, 0.0) / 15.0);
            float swirl = texture(tNoise, p.xz / 46.0 + uTime * vec2(0.0045, 0.0028)).g;
            float dens = 0.006 * uAtmosphere * uVolumetric * (0.3 + 0.7 * hgt) * (0.7 + 0.6 * swirl) * mix(1.0, 0.2, smoothstep(0.0, 340.0, d));
            float lit = d < 10.0 ? sunAt(p) : woodSunAt(p);
            float extinct = 1.0 - exp(-dens * stepLen);
            volGlow += trans * extinct * air * (sheen + 2.4 * lit);
            trans *= 1.0 - extinct;
            if (trans < 0.02) break;
          }
          glowTotal += volGlow * 1.5;
        }

        // Encode glow scaled by 0.35 (supports HDR up to ~2.85 in RGBA8) and transmittance in alpha
        outC = vec4(clamp(glowTotal * 0.35 + 0.08, 0.0, 1.0), clamp(trans, 0.0, 1.0));
      }`,
  });

  const brightMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    depthTest: false,
    depthWrite: false,
    uniforms: { tSrc: { value: null }, uThr: { value: 0.55 } },
    vertexShader: quadVert,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D tSrc;
      uniform float uThr;
      in vec2 vUv;
      layout(location = 0) out vec4 outC;
      void main() {
        vec3 c = texture(tSrc, vUv).rgb;
        float l = dot(c, vec3(0.3, 0.59, 0.11));
        outC = vec4(c * smoothstep(uThr, uThr + 0.38, l), 1.0);
      }`,
  });
  const blurMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    depthTest: false,
    depthWrite: false,
    uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } },
    vertexShader: quadVert,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D tSrc;
      uniform vec2 uDir;
      in vec2 vUv;
      layout(location = 0) out vec4 outC;
      void main() {
        vec3 c = texture(tSrc, vUv).rgb * 0.227027;
        c += (texture(tSrc, vUv + uDir * 1.3846).rgb + texture(tSrc, vUv - uDir * 1.3846).rgb) * 0.3162162;
        c += (texture(tSrc, vUv + uDir * 3.2308).rgb + texture(tSrc, vUv - uDir * 3.2308).rgb) * 0.0702703;
        outC = vec4(c, 1.0);
      }`,
  });

  const uniforms = {
    ...shared,
    tColor: { value: target.texture },
    tDepth: { value: target.depthTexture },
    tAtmo: { value: atmoTarget.texture },
    tBloom: { value: bloomA.texture },
    uInvViewProj: { value: new THREE.Matrix4() },
    uEye: { value: new THREE.Vector3() },
    uShafts: { value: 1 },
    uSteps: { value: 14 },
    uCanvas: { value: 1 },
    uSize: { value: size.clone() },
    uPaper: { value: 0.6 },
    uHasAtmo: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: quadVert,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform sampler2D tColor;
      uniform sampler2D tDepth;
      uniform sampler2D tAtmo;
      uniform sampler2D tBloom;
      uniform mat4 uInvViewProj;
      uniform vec3 uEye;
      uniform float uShafts;
      uniform float uSteps;
      uniform float uCanvas;
      uniform vec2 uSize;
      uniform float uPaper;
      uniform float uHasAtmo;
      in vec2 vUv;
      layout(location = 0) out vec4 outC;

      float weave(vec2 p) {
        vec2 q = p / 2.6;
        float n = texture(tNoise, p / 310.0).r;
        float a = sin(q.x * 3.14159) * sin(q.y * 3.14159 + floor(q.x) * 3.14159);
        return a * (0.3 + 1.4 * n * n);
      }

      float linearDist(vec2 uv) {
        float d = texture(tDepth, uv).r;
        vec4 h = uInvViewProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
        return length(h.xyz / h.w - uEye);
      }

      vec3 acesFilm(vec3 x) {
        return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.5);
      }

      void main() {
        vec2 uv = vUv;
        float lensMask = 1.0;

        // --- Bodycam optical barrel distortion (pre-sample UV warp) ---
        if (uBodycam > 0.5) {
          vec2 d = uv - 0.5;
          float aspect = uSize.x / max(uSize.y, 1.0);
          vec2 da = vec2(d.x * aspect, d.y);
          float r2 = dot(da, da);
          float k = 0.08 + 0.42 * uBodycamFisheye;
          uv = 0.5 + d * (1.0 + k * r2) / (1.0 + k * 0.25);
          // Subtle camcorder tracking micro-jitter
          float jLine = step(0.985, fract(sin(floor(uTime * 14.0) * 19.3 + floor(uv.y * 65.0) * 7.1) * 43758.5));
          uv.x += jLine * (0.0025 * uBodycamScanlines);
          // Optical corner lens hood vignette
          float vigR = length(vec2(d.x * aspect * 0.92, d.y * 1.05));
          lensMask = 1.0 - smoothstep(0.68 - 0.22 * uBodycamVignette, 0.92 - 0.18 * uBodycamVignette, vigR);
          if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
            outC = vec4(0.01, 0.01, 0.012, 1.0);
            return;
          }
        }

        vec3 col = texture(tColor, uv).rgb;
        if (uBodycam > 0.5 && uBodycamChroma > 0.01) {
          vec2 off = (uv - 0.5) * (0.003 + 0.014 * uBodycamChroma) * dot(uv - 0.5, uv - 0.5) * 3.2;
          col.r = texture(tColor, clamp(uv + off, 0.001, 0.999)).r;
          col.b = texture(tColor, clamp(uv - off, 0.001, 0.999)).b;
        }

        float depth = texture(tDepth, uv).r;
        vec4 h = uInvViewProj * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
        vec3 world = h.xyz / h.w;
        vec3 ray = world - uEye;
        float far = length(ray);
        ray /= max(far, 1e-4);

        // Gentle depth softness on far paint
        {
          float blurPx = uSoftness * 2.4 * smoothstep(11.0, 80.0, far);
          if (blurPx > 0.04) {
            vec2 px = blurPx / uSize;
            const vec2 DISC[8] = vec2[8](vec2(0.7, 0.0), vec2(-0.7, 0.0), vec2(0.0, 0.7), vec2(0.0, -0.7), vec2(0.5, 0.5), vec2(-0.5, 0.5), vec2(0.5, -0.5), vec2(-0.5, -0.5));
            vec3 acc = col;
            for (int i = 0; i < 8; i++) acc += texture(tColor, clamp(uv + DISC[i] * px, 0.001, 0.999)).rgb;
            col = acc / 9.0;
          }
        }

        // Detail sharpening (makes brushwork & textures crisp, amplified in Bodycam mode)
        float sharpAmt = uSharpen * uMasterShader + (uBodycam > 0.5 ? uBodycamSharpness * 0.95 : 0.0);
        if (sharpAmt > 0.01) {
          vec2 px = 1.0 / uSize;
          vec3 nb = (
            texture(tColor, clamp(uv + vec2(px.x, 0.0), 0.001, 0.999)).rgb +
            texture(tColor, clamp(uv - vec2(px.x, 0.0), 0.001, 0.999)).rgb +
            texture(tColor, clamp(uv + vec2(0.0, px.y), 0.001, 0.999)).rgb +
            texture(tColor, clamp(uv - vec2(0.0, px.y), 0.001, 0.999)).rgb
          ) * 0.25;
          col = max(col + (col - nb) * sharpAmt * 0.85, 0.0);
        }

        // Depth-aware Contact SSAO (grounds trees, rocks, snowdrifts, cabin & character)
        float aoStr = uSsaoStrength * uMasterShader;
        if (uStudioFast < 0.5 && aoStr > 0.01 && depth < 0.9995 && far < 130.0) {
          float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.28318;
          vec2 px = clamp(18.0 / max(far, 2.5), 1.6, 14.0) / uSize;
          float occ = 0.0;
          for (int i = 0; i < 6; i++) {
            float a = spin + float(i) * 1.04719755;
            float r = 0.35 + 0.65 * (float(i) + 0.5) / 6.0;
            vec2 su = clamp(uv + vec2(cos(a), sin(a)) * px * r, 0.001, 0.999);
            float sd = linearDist(su);
            float diff = far - sd;
            float range = smoothstep(3.2, 0.15, abs(diff));
            occ += smoothstep(0.05, 0.85, diff) * range;
          }
          float ao = 1.0 - clamp((occ / 6.0) * 0.72 * aoStr * (1.0 - smoothstep(65.0, 130.0, far)), 0.0, 0.68);
          col *= mix(1.0, ao, 0.88);
        }

        // Bilateral depth-aware upsample of half-res Volumetric Fog + Sun Shafts
        if (uHasAtmo > 0.5) {
          vec2 hPx = 2.0 / uSize;
          vec4 a0 = texture(tAtmo, uv);
          vec4 a1 = texture(tAtmo, clamp(uv + vec2(hPx.x, 0.0), 0.001, 0.999));
          vec4 a2 = texture(tAtmo, clamp(uv - vec2(hPx.x, 0.0), 0.001, 0.999));
          vec4 a3 = texture(tAtmo, clamp(uv + vec2(0.0, hPx.y), 0.001, 0.999));
          vec4 a4 = texture(tAtmo, clamp(uv - vec2(0.0, hPx.y), 0.001, 0.999));
          float d1 = linearDist(clamp(uv + vec2(hPx.x, 0.0), 0.001, 0.999));
          float d2 = linearDist(clamp(uv - vec2(hPx.x, 0.0), 0.001, 0.999));
          float d3 = linearDist(clamp(uv + vec2(0.0, hPx.y), 0.001, 0.999));
          float d4 = linearDist(clamp(uv - vec2(0.0, hPx.y), 0.001, 0.999));
          float thr = max(far * 0.18, 1.5);
          float w0 = 1.0;
          float w1 = exp(-abs(d1 - far) / thr);
          float w2 = exp(-abs(d2 - far) / thr);
          float w3 = exp(-abs(d3 - far) / thr);
          float w4 = exp(-abs(d4 - far) / thr);
          vec4 atmo = (a0 * w0 + a1 * w1 + a2 * w2 + a3 * w3 + a4 * w4) / (w0 + w1 + w2 + w3 + w4);
          vec3 atmoGlow = (atmo.rgb - 0.08) / 0.35;
          float trans = atmo.a;
          if (uVolumetric > 0.001) {
            col = max(col * max(trans, 0.06) + atmoGlow, 0.0);
          } else {
            col = max(col + atmoGlow, 0.0);
          }
        }

        // Frost sparkle: view-dependent micro-glints on up-facing snow (Aurora only)
        if (uNightMix > 0.35 && depth < 0.9995 && far > 0.5 && far < 170.0) {
          vec3 fn = normalize(cross(dFdx(world), dFdy(world)));
          if (fn.y < 0.0) fn = -fn;
          if (fn.y > 0.45) {
            vec3 Vv = normalize(uEye - world);
            float spec = pow(max(dot(reflect(-normalize(uSunDir), fn), Vv), 0.0), 30.0);
            float g1 = texture(tNoise, world.xz * 2.9 + world.y * 1.7).b;
            float g2 = texture(tNoise, world.xz * 11.0 - world.y * 3.0).r;
            float tw = step(0.972, fract(g1 * 7.31 + g2 * 3.17 + floor(uTime * 2.5) * 0.41));
            float sparkle = (0.35 + 0.65 * spec) * tw * fn.y * uMasterShader * (0.35 + 0.65 * uSpecularSheen);
            col += vec3(0.62, 0.82, 1.0) * sparkle * 0.55;
          }
        }

        // Bloom & Halation
        if (uBloomIntensity > 0.0) col += texture(tBloom, uv).rgb * uBloomIntensity * 1.4;

        if (uCanvas > 0.0) {
          vec2 px = uv * uSize;
          float w = weave(px);
          float dx = weave(px + vec2(1.0, 0.0)) - w, dy = weave(px + vec2(0.0, 1.0)) - w;
          col *= 1.0 + (0.6 * dx - 0.8 * dy) * 0.022 * uCanvas + w * 0.006 * uCanvas;
        }
        {
          vec2 pp = gl_FragCoord.xy;
          float fib = texture(tNoise, pp / 210.0).r * 0.65 + texture(tNoise, pp / 37.0).g * 0.35;
          float tooth = texture(tNoise, pp / 9.0).b;
          col *= 1.0 + ((fib - 0.5) * 0.10 + (tooth - 0.5) * 0.07) * uPaper;
        }

        // Painterly varnish roll-off blended with Filmic ACES tone mapping
        vec3 over = max(col - 0.8, 0.0);
        vec3 classicCol = min(col, 0.8) + over / (1.0 + over * 5.0);
        classicCol = mix(classicCol, classicCol * classicCol * (3.0 - 2.0 * classicCol), 0.22);
        vec3 filmicCol = acesFilm(col * 1.08);
        col = mix(classicCol, filmicCol, clamp(uToneMap * uMasterShader, 0.0, 1.0));

        // --- Color Grade ---
        col *= pow(2.0, uExposure);
        col += uBrightness;
        col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.6);
        float lum = dot(col, vec3(0.3, 0.59, 0.11));
        col = mix(vec3(lum), col, uSaturation);
        col *= vec3(1.0 + uWarmth * 0.12, 1.0, 1.0 - uWarmth * 0.10);
        float ta = uTint * 0.18;
        vec3 k = vec3(0.57735);
        col = col * cos(ta) + cross(k, col) * sin(ta) + k * dot(k, col) * (1.0 - cos(ta));
        float shW = 1.0 - smoothstep(0.0, 0.45, lum);
        float hiW = smoothstep(0.55, 1.0, lum);
        col += uShadows * shW * vec3(0.9, 0.95, 1.05);
        col += uHighlights * hiW * vec3(1.05, 1.0, 0.92);
        col = mix(col, col * vec3(0.9, 0.96, 1.08), uSplitTone * shW * 0.5);
        col = mix(col, col * vec3(1.07, 1.01, 0.93), uSplitTone * hiW * 0.5);
        float depthW = smoothstep(18.0, 150.0, far) * uDepthGrade;
        col = mix(col * 1.035, col * 0.9 + vec3(0.045), depthW);

        // Film grain
        float gr = fract(sin(dot(gl_FragCoord.xy + vec2(uTime * 61.0, uTime * 47.0), vec2(12.9898, 78.233))) * 43758.5453);
        col += (gr - 0.5) * uGrainAmt * 0.05 * (0.4 + 0.6 * (1.0 - lum));

        // Quiet vignette
        float vig = length((uv - 0.5) * vec2(1.12, 1.0));
        col *= 1.0 - uVignette * 0.34 * smoothstep(0.52, 1.02, vig);

        // --- Bodycam CMOS Sensor, Scanlines & Tactical Camcorder Response ---
        if (uBodycam > 0.5) {
          float bcLum = dot(col, vec3(0.299, 0.587, 0.114));
          // Tactical camcorder curve: slightly desaturated cold-olive shadows, crisp highlight clip
          vec3 camTint = mix(vec3(0.90, 0.96, 0.94), vec3(1.04, 1.03, 0.98), smoothstep(0.2, 0.8, bcLum));
          col = mix(vec3(bcLum), col, 0.72) * camTint;
          float cGain = 1.0 + 0.55 * uBodycamContrast;
          col = clamp((col - 0.44) * cGain + 0.46, 0.0, 1.25);
          // Low-light IR-style CMOS lift
          col += (1.0 - smoothstep(0.0, 0.25, bcLum)) * vec3(0.015, 0.025, 0.022) * uBodycamNoise;
          // High-ISO sensor noise (stronger in shadows)
          float cmos = fract(sin(dot(gl_FragCoord.xy + vec2(uTime * 113.0, uTime * 71.0), vec2(12.9898, 78.233))) * 43758.5453);
          float iso = (cmos - 0.5) * uBodycamNoise * 0.16 * (0.45 + 0.85 * (1.0 - bcLum));
          col += iso;
          // Analog scanlines + rolling shutter interference band
          float scan = sin(gl_FragCoord.y * 2.6 + uTime * 8.0) * 0.5 + 0.5;
          float roll = exp(-pow(fract(uv.y - uTime * 0.22) - 0.5, 2.0) * 42.0);
          col *= 1.0 - uBodycamScanlines * (0.09 * scan + 0.07 * roll);
          col *= lensMask;
        }

        outC = vec4(col, 1.0);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  const flat = new THREE.Camera();
  const viewProj = new THREE.Matrix4();

  return {
    target,
    uniforms,
    resize() {
      renderer.getDrawingBufferSize(size);
      target.setSize(size.x, size.y);
      atmoTarget.setSize(Math.max(1, size.x >> 1), Math.max(1, size.y >> 1));
      bloomA.setSize(Math.max(1, size.x >> 2), Math.max(1, size.y >> 2));
      bloomB.setSize(Math.max(1, size.x >> 2), Math.max(1, size.y >> 2));
      uniforms.uSize.value.copy(size);
    },
    render(world, camera, output = null) {
      shared.uPixel.value = 2 / (camera.projectionMatrix.elements[5] * size.y);
      updateDabBounds(shared, camera.position);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(world, camera);

      viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      uniforms.uInvViewProj.value.copy(viewProj).invert();
      uniforms.uEye.value.copy(camera.position);

      const needAtmo = uniforms.uShafts.value > 0.001 || (shared.uVolumetric?.value ?? 0) > 0.001;
      uniforms.uHasAtmo.value = needAtmo ? 1 : 0;
      if (needAtmo) {
        atmoUniforms.uInvViewProj.value.copy(uniforms.uInvViewProj.value);
        atmoUniforms.uEye.value.copy(camera.position);
        atmoUniforms.uShafts.value = uniforms.uShafts.value;
        atmoUniforms.uSteps.value = uniforms.uSteps.value;
        quad.material = atmoMat;
        renderer.setRenderTarget(atmoTarget);
        renderer.render(scene, flat);
      }

      if (uniforms.uBloomIntensity.value > 0.003) {
        quad.material = brightMat;
        brightMat.uniforms.tSrc.value = target.texture;
        renderer.setRenderTarget(bloomA);
        renderer.render(scene, flat);
        quad.material = blurMat;
        blurMat.uniforms.tSrc.value = bloomA.texture;
        blurMat.uniforms.uDir.value.set(1.3 / bloomA.width, 0);
        renderer.setRenderTarget(bloomB);
        renderer.render(scene, flat);
        blurMat.uniforms.tSrc.value = bloomB.texture;
        blurMat.uniforms.uDir.value.set(0, 1.3 / bloomA.height);
        renderer.setRenderTarget(bloomA);
        renderer.render(scene, flat);
      }

      quad.material = material;
      renderer.setRenderTarget(output);
      renderer.render(scene, flat);
    },
  };
}
