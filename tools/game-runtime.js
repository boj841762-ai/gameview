import { createStudio } from 'remix:editor';

const channel = "oilpaint-studio";
const send = (type, data = {}) =>
  parent.postMessage({ channel, type, ...data }, location.origin);
let lab;
let paused = false;
let adaptive = new URLSearchParams(location.search).get("adaptive") !== "false";
let target = Number(new URLSearchParams(location.search).get("target") || 60);
let samples = 0;
let lastSample = performance.now();
let stable = 0;
let studio = null;
let scaleLimit = 1;
let wantedScale = 1;
let repaint = () => {};
let exporting = false;
const setVisible = visible => window.dispatchEvent(new MessageEvent('message', {
  data: { channel: 'patch-block', type: 'visible', visible }, source: parent, origin: location.origin,
}));

addEventListener("error", (event) => send("error", { message: event.message }));
addEventListener("unhandledrejection", (event) =>
  send("error", { message: String(event.reason?.message || event.reason) }),
);
addEventListener("keydown", (event) => {
  if (event.key === "Escape") send("escape");
});
const poll = setInterval(() => {
  if (!window.lab?.ready) return;
  clearInterval(poll);
  lab = window.lab;
  const gl = lab.renderer.getContext();
  const gpuInfo = gl.getExtension("WEBGL_debug_renderer_info");
  const software =
    gpuInfo &&
    /swiftshader|llvmpipe|software/i.test(
      gl.getParameter(gpuInfo.UNMASKED_RENDERER_WEBGL),
    );
  const isCapture = new URLSearchParams(location.search).has("capture");
  let pendingFrame = null;
  // The original loop stays intact. This wrapper only measures completed frames.
  const originalRender = lab.frame.render.bind(lab.frame);
  if (new URLSearchParams(location.search).has('editor')) studio = createStudio(lab, send);
  lab.studio = studio;
  repaint = (output = null) => originalRender(lab.scene, lab.camera, output);
  scaleLimit = software ? .65 : Math.min(devicePixelRatio, 1.5);
  lab.frame.render = (...args) => {
    studio?.frame();
    if (exporting) return;
    if (software && !isCapture && pendingFrame) {
      if (gl.clientWaitSync(pendingFrame, 0, 0) === gl.TIMEOUT_EXPIRED) return;
      gl.deleteSync(pendingFrame);
      pendingFrame = null;
    }
    originalRender(...args);
    // Keep the interface responsive while a software GPU finishes its last frame.
    if (software && !isCapture) {
      pendingFrame = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
    }
    samples++;
  };
  samples = 0;
  lastSample = performance.now();
  let total = 0;
  const geometries = new Set();
  lab.scene.traverse((object) => {
    const g = object.geometry;
    if (g?.isInstancedBufferGeometry && !geometries.has(g)) {
      geometries.add(g);
      total += g.instanceCount;
    }
  });
  lab.renderer.domElement.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    send("error", { message: "WebGL context lost" });
  });
  send("ready", { strokes: total, webgl: 2, software: !!software });
  sendStats(0);
  setInterval(() => {
    if (paused || document.hidden) {
      samples = 0;
      lastSample = performance.now();
      return;
    }
    const now = performance.now();
    const fps = (samples * 1000) / (now - lastSample);
    samples = 0;
    lastSample = now;
    if (adaptive && fps > 0 && !software) {
      const ratio = lab.renderer.getPixelRatio();
      let next = ratio;
      if (fps < target * 0.88) {
        stable = 0;
        next = Math.max(0.6, ratio - 0.08);
      } else if (fps >= target * 0.985 && ++stable > 6) {
        stable = 0;
        next = Math.min(scaleLimit * wantedScale, ratio + 0.04);
      }
      if (Math.abs(next - ratio) > 0.01) {
        lab.renderer.setPixelRatio(next);
        lab.frame.resize();
      }
    }
    sendStats(fps);
  }, 1400);
  function sendStats(fps) {
    const canvas = lab.renderer.domElement;
    send("stats", {
      fps: fps >= 10 ? Math.round(fps) : Math.round(fps * 10) / 10,
      ms: fps ? +(1000 / fps).toFixed(1) : 0,
      width: canvas.width,
      height: canvas.height,
      scale: lab.renderer.getPixelRatio(),
      strokes: total,
    });
  }
}, 100);

addEventListener("message", async (event) => {
  if (
    event.source !== parent ||
    event.origin !== location.origin ||
    event.data?.channel !== channel ||
    !lab
  )
    return;
  const { type, value } = event.data;
  if (type === "pause") {
    paused = !!value;
    setVisible(!paused && !exporting);
    if (paused) document.exitPointerLock?.();
    send("paused", { value: paused });
  }
  if (type === "performance") {
    adaptive = value.adaptive;
    target = value.target;
  }
  if (type === 'editor-doc' && studio) {
    studio.apply(value, (nextAdaptive, nextTarget, scale) => {
      adaptive = nextAdaptive; target = nextTarget;
      if (scale !== wantedScale) {
        wantedScale = scale;
        lab.renderer.setPixelRatio(scaleLimit * wantedScale);
        lab.frame.resize();
      }
    });
    if (paused) repaint();
  }
  if (type === 'editor-view' && value) { studio?.view(value); if (paused) repaint(); }
  if (type === 'editor-focus') { studio?.focus(value); if (paused) repaint(); }
  if (type === 'editor-reset-camera') { studio?.resetCamera(); if (paused) repaint(); }
  if (type === 'editor-top-camera') { studio?.topView(); if (paused) repaint(); }
  if (type === "live-params" && value) {
    lab.syncLiveUniforms?.(lab.shared, value, !!lab.softwareGPU);
    lab.worldLife?.setEnv?.({
      timeOfDay: value.timeOfDay,
      dayCycle: value.dayCycle,
      weather: value.weather,
    });
  }
  if (type === "play") {
    document.querySelector("canvas")?.focus();
  }
  if (type === "reset-camera") {
    lab.view(null);
    lab.follow.pitch = -0.07;
    lab.follow.want = lab.follow.distance = 6.4;
    lab.first?.(false);
  }
  if (type === 'capture' && !exporting) {
    exporting = true;
    setVisible(false);
    send('capture-pending');
    const { renderer, THREE } = lab;
    const { width, height } = renderer.domElement;
    const output = new THREE.WebGLRenderTarget(width, height, { depthBuffer:false });
    try {
      const draw = () => repaint(output);
      if (studio) studio.cleanCapture(draw); else draw();
      renderer.setRenderTarget(null);
      const pixels = await renderer.readRenderTargetPixelsAsync(output,0,0,width,height,new Uint8Array(width*height*4));
      const surface = document.createElement('canvas');
      surface.width=width; surface.height=height;
      const ctx=surface.getContext('2d'), image=ctx.createImageData(width,height), step=width*4;
      for (let y=0;y<height;y++) image.data.set(pixels.subarray((height-y-1)*step,(height-y)*step),y*step);
      ctx.putImageData(image,0,0);
      const blob = await new Promise(resolve => surface.toBlob(resolve,'image/png'));
      if (!blob) throw Error('PNG encode failed');
      if (studio) send('capture',{blob});
      else {
        const reader = new FileReader();
        reader.onload = () => send('capture',{url:reader.result});
        reader.readAsDataURL(blob);
      }
    } catch (error) {
      send('capture-error',{message:String(error?.message ?? error)});
    } finally {
      exporting=false;
      renderer.setRenderTarget(null);
      output.dispose();
      setVisible(!paused);
    }
  }
  if (type === "first-person") lab.first?.(!!value);
  if (type === "touch") {
    const state = value;
    lab.setInput(
      state
        ? () => ({
            move: { x: state.x || 0, y: state.y || 0 },
            walk: false,
            sprint: !!state.sprint,
            strafe: false,
            jump: !!state.jump,
            look: { x: 0, y: 0 },
            zoom: 0,
            device: "touch",
          })
        : null,
    );
  }
});
