// The canvas, remixed. The world is painted into a picture with a depth beside it; this pass then:
//   1. loosens far paint with a gentle depth focus,
//   2. walks the sight line through the sun's shafts and through volumetric fog lit step by step,
//   3. blooms the brightest paint (downsample, blur, additive),
//   4. lays the weave of the canvas, rolls off the lights and varnishes,
//   5. grades the colour (exposure, contrast, shadows/highlights, warmth, split toning, depth layers),
//   6. finishes with film grain and a quiet vignette.
import * as THREE from 'three';
import { COMMON } from './common.js';

export function createFrame(renderer, shared, { samples = 4 } = {}) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { samples, depthBuffer: true, generateMipmaps: false });
  target.depthTexture = new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType);
  target.texture.minFilter = target.texture.magFilter = THREE.LinearFilter;

  const bloomOpts = { depthBuffer: false, generateMipmaps: false };
  const bloomA = new THREE.WebGLRenderTarget(Math.max(1, size.x >> 2), Math.max(1, size.y >> 2), bloomOpts);
  const bloomB = new THREE.WebGLRenderTarget(Math.max(1, size.x >> 2), Math.max(1, size.y >> 2), bloomOpts);
  bloomA.texture.minFilter = bloomA.texture.magFilter = THREE.LinearFilter;
  bloomB.texture.minFilter = bloomB.texture.magFilter = THREE.LinearFilter;

  const quadVert = /* glsl */ `
    out vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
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
    tBloom: { value: bloomA.texture },
    uInvViewProj: { value: new THREE.Matrix4() },
    uEye: { value: new THREE.Vector3() },
    uShafts: { value: 1 },
    uSteps: { value: 22 },
    uCanvas: { value: 1 },
    uSize: { value: size.clone() },
    uPaper: { value: 0.6 },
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
      uniform sampler2D tBloom;
      uniform mat4 uInvViewProj;
      uniform vec3 uEye;
      uniform float uShafts;
      uniform float uSteps;
      uniform float uCanvas;
      uniform vec2 uSize;
      uniform float uPaper;
      in vec2 vUv;
      layout(location = 0) out vec4 outC;

      float weave(vec2 p) {
        // warp and weft of a medium linen, each thread a little uneven
        vec2 q = p / 2.6;
        float n = texture(tNoise, p / 310.0).r;
        float a = sin(q.x * 3.14159) * sin(q.y * 3.14159 + floor(q.x) * 3.14159);
        return a * (0.3 + 1.4 * n * n);
      }

      void main() {
        vec3 col = texture(tColor, vUv).rgb;
        float depth = texture(tDepth, vUv).r;
        vec4 h = uInvViewProj * vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
        vec3 world = h.xyz / h.w;
        vec3 ray = world - uEye;
        float far = length(ray);
        ray /= far;

        // a quiet focus: far paint loosens just enough to recede, never a visible blur
        {
          float blurPx = uSoftness * 2.4 * smoothstep(11.0, 80.0, far);
          if (blurPx > 0.04) {
            vec2 px = blurPx / uSize;
            const vec2 DISC[8] = vec2[8](vec2(0.7, 0.0), vec2(-0.7, 0.0), vec2(0.0, 0.7), vec2(0.0, -0.7), vec2(0.5, 0.5), vec2(-0.5, 0.5), vec2(0.5, -0.5), vec2(-0.5, -0.5));
            vec3 acc = col;
            for (int i = 0; i < 8; i++) acc += texture(tColor, vUv + DISC[i] * px).rgb;
            col = acc / 9.0;
          }
        }

        // sun in the mist: walk the line of sight and count how much of the air along it stands in the light
        if (uShafts > 0.0) {
          float reach = min(far, 85.0);
          float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          float lit = 0.0, weight = 0.0;
          for (float i = 0.0; i < uSteps; i++) {
            float t = (i + jit) / uSteps;
            float w = exp(-t * reach * 0.022);
            lit += sunAt(uEye + ray * (t * reach)) * w;
            weight += w;
          }
          lit /= max(weight, 1e-3);
          float sunward = max(dot(ray, uSunDir), 0.0);
          float thick = 1.0 - exp(-reach * 0.03);
          float streak = 0.75 + 0.5 * texture(tNoise, vec2(dot(world.xz, vec2(uSunDir.z, -uSunDir.x)) * 0.11, world.y * 0.02)).g;
          vec3 glow = vec3(1.0, 0.86, 0.56) * (0.16 + 0.95 * pow(sunward, 2.5));
          col += glow * (lit - 0.34) * thick * streak * uShafts * 0.8;
        }

        // volumetric air: fog that lies low, drifts slowly, and takes the light's warmth step by step
        if (uVolumetric > 0.001) {
          float span = min(far, 340.0);
          float stepLen = span / 16.0;
          float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          float trans = 1.0;
          vec3 glow = vec3(0.0);
          float sunward = max(dot(ray, uSunDir), 0.0);
          for (float i = 0.0; i < 16.0; i++) {
            float t = (i + jit) / 16.0;
            vec3 p = uEye + ray * (t * span);
            float hgt = exp(-max(p.y - 0.5, 0.0) / 15.0);
            float swirl = texture(tNoise, p.xz / 46.0 + uTime * vec2(0.0045, 0.0028)).g;
            float dens = 0.006 * uAtmosphere * uVolumetric * (0.3 + 0.7 * hgt) * (0.7 + 0.6 * swirl) * mix(1.0, 0.2, smoothstep(0.0, 340.0, t * span));
            float lit = sunAt(p);
            vec3 air = airColour(ray);
            float extinct = 1.0 - exp(-dens * stepLen);
            // lit air glows well above the haze tone; shade pools stay deep
            glow += trans * extinct * air * (1.2 + 2.4 * lit + 0.9 * pow(sunward, 3.0));
            trans *= 1.0 - extinct;
            if (trans < 0.02) break;
          }
          col = col * max(trans, 0.06) + glow * 1.5;
        }

        // bloom: the brightest paint rolls over into its neighbours
        col += texture(tBloom, vUv).rgb * uBloomIntensity * 1.4;

        if (uCanvas > 0.0) {
          vec2 px = vUv * uSize;
          float w = weave(px);
          float dx = weave(px + vec2(1.0, 0.0)) - w, dy = weave(px + vec2(0.0, 1.0)) - w;
          col *= 1.0 + (0.6 * dx - 0.8 * dy) * 0.022 * uCanvas + w * 0.006 * uCanvas;
        }
        // Paper: fibres and tooth pressed into the sheet. Sampled from screen pixels, so the paper stays
        // still on the screen while the pigment (world-anchored dabs) moves beneath it.
        {
          vec2 pp = gl_FragCoord.xy;
          float fib = texture(tNoise, pp / 210.0).r * 0.65 + texture(tNoise, pp / 37.0).g * 0.35;
          float tooth = texture(tNoise, pp / 9.0).b;
          col *= 1.0 + ((fib - 0.5) * 0.10 + (tooth - 0.5) * 0.07) * uPaper;
        }
        // the brightest passages roll off toward the white of the paint and never past it
        vec3 over = max(col - 0.8, 0.0);
        col = min(col, 0.8) + over / (1.0 + over * 5.0);
        // varnish: a little more depth in the darks, the lights left alone
        col = mix(col, col * col * (3.0 - 2.0 * col), 0.22);

        // --- the grade ---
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
        // split toning: cold shadows, warm lights
        col = mix(col, col * vec3(0.9, 0.96, 1.08), uSplitTone * shW * 0.5);
        col = mix(col, col * vec3(1.07, 1.01, 0.93), uSplitTone * hiW * 0.5);
        // depth layers: the foreground sits darker and punchier, the distance lifts and flattens
        float depthW = smoothstep(18.0, 150.0, far) * uDepthGrade;
        col = mix(col * 1.035, col * 0.9 + vec3(0.045), depthW);

        // film grain, finer in the lights
        float gr = fract(sin(dot(gl_FragCoord.xy + vec2(uTime * 61.0, uTime * 47.0), vec2(12.9898, 78.233))) * 43758.5453);
        col += (gr - 0.5) * uGrainAmt * 0.05 * (0.4 + 0.6 * (1.0 - lum));
        // a quiet vignette
        float vig = length((vUv - 0.5) * vec2(1.12, 1.0));
        col *= 1.0 - uVignette * 0.34 * smoothstep(0.52, 1.02, vig);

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
      bloomA.setSize(Math.max(1, size.x >> 2), Math.max(1, size.y >> 2));
      bloomB.setSize(Math.max(1, size.x >> 2), Math.max(1, size.y >> 2));
      uniforms.uSize.value.copy(size);
    },
    render(world, camera, output = null) {
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(world, camera);
      if (uniforms.uBloomIntensity.value > 0.003) {
        quad.material = brightMat;
        brightMat.uniforms.tSrc.value = target.texture;
        renderer.setRenderTarget(bloomA);
        renderer.clear();
        renderer.render(scene, flat);
        quad.material = blurMat;
        blurMat.uniforms.tSrc.value = bloomA.texture;
        blurMat.uniforms.uDir.value.set(1.3 / bloomA.width, 0);
        renderer.setRenderTarget(bloomB);
        renderer.clear();
        renderer.render(scene, flat);
        blurMat.uniforms.tSrc.value = bloomB.texture;
        blurMat.uniforms.uDir.value.set(0, 1.3 / bloomA.height);
        renderer.setRenderTarget(bloomA);
        renderer.clear();
        renderer.render(scene, flat);
      }
      quad.material = material;
      renderer.setRenderTarget(output);
      viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      uniforms.uInvViewProj.value.copy(viewProj).invert();
      uniforms.uEye.value.copy(camera.position);
      renderer.render(scene, flat);
    },
  };
}
