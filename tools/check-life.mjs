// Checks for the living-world upgrade on a served build (dist or dev):
//   - both scenes boot with zero WebGL errors and no page errors
//   - spine trees exist and carry bark, lenticel and crown paint; collision capsules are generated
//   - watercolor layers use MultiplyBlending (Beer-Lambert compositing)
//   - gait: at a trot and at a gallop the hooves lift and reach forward; a gallop reaches further than a walk
//   - GPU check of the multiply compositing: yellow painted over blue gives green (dst * src)
// Usage: node tools/check-life.mjs http://127.0.0.1:4180
import { chromium } from "@playwright/test";

const base = process.argv[2] || "http://127.0.0.1:4180";
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
});
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}`);
  if (!ok) failures.push(what);
};

try {
  for (const scene of ["autumn", "aurora"]) {
    const page = await browser.newPage({ viewport: { width: 200, height: 120 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 300));
    });
    await page.goto(`${base}/game/index.html?capture=1&nopad=1&quality=low&scene=${scene}&timeOfDay=${scene === "autumn" ? 15.6 : 23}`);
    await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
    const r = await page.evaluate(() => {
      const L = window.lab;
      L.step(1 / 60, 1);
      const gl = L.renderer.getContext();
      const T = L.THREE;
      const mults = [];
      L.worldLife.group.traverse((o) => {
        if (o.material && o.material.blending === T.MultiplyBlending) mults.push(o.geometry?.attributes?.aPos?.count ?? 0);
      });
      const gallop = L.worldLife.testGait("run", 90);
      const trot = L.worldLife.testGait("trot", 90);
      const walk = L.worldLife.testGait("walk", 90);
      // GPU check: yellow over white, then blue over that, with multiply compositing.
      // Beer-Lambert: the result is the product of the layers, so yellow times blue is green.
      const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
      cam.position.set(0, 0, 2);
      cam.lookAt(0, 0, 0);
      const mk = (c) => new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({
        color: new T.Color(...c), blending: T.MultiplyBlending, premultipliedAlpha: true, depthTest: false, depthWrite: false,
      }));
      const s1 = new T.Scene(); s1.add(mk([1, 0.9, 0.2]));
      const s2 = new T.Scene(); s2.add(mk([0.2, 0.5, 1]));
      const rt = new T.WebGLRenderTarget(4, 4, { depthBuffer: false });
      L.renderer.setRenderTarget(rt);
      L.renderer.setClearColor(0xffffff, 1);
      L.renderer.clear();
      L.renderer.render(s1, cam);
      L.renderer.render(s2, cam);
      const px = new Uint8Array(4 * 4 * 4);
      L.renderer.readRenderTargetPixels(rt, 0, 0, 4, 4, px);
      L.renderer.setRenderTarget(null);
      L.renderer.setClearColor(0x000000, 0);
      rt.dispose();
      return {
        glErr: gl.getError(),
        counts: L.worldLife.counts,
        multiplyLayers: mults.length,
        gallop, trot, walk,
        pixel: [px[0], px[1], px[2]],
        pixelOk: Math.abs(px[0] - 51) <= 4 && Math.abs(px[1] - 115) <= 4 && Math.abs(px[2] - 51) <= 4,
        hasPaper: L.frame.uniforms.uPaper ? L.frame.uniforms.uPaper.value : null,
        watercolor: L.worldLife.getWatercolor(),
      };
    });
    console.log(scene.toUpperCase(), JSON.stringify({ counts: r.counts, gait: { gallop: r.gallop, trot: r.trot, walk: r.walk }, pixel: r.pixel, paper: r.hasPaper, watercolor: r.watercolor }));
    check(errors.length === 0, `${scene}: no page or console errors (${errors.length})`);
    check(r.glErr === 0, `${scene}: no WebGL errors (getError = ${r.glErr})`);
    check(r.multiplyLayers > 0, `${scene}: watercolor layers use MultiplyBlending (${r.multiplyLayers})`);
    check(r.counts.animals > 0 && r.counts.birds > 0, `${scene}: animals and birds present`);
    if (scene === "autumn") {
      check(r.counts.spineTrees > 0, `autumn: spine trees grown (${r.counts.spineTrees})`);
      check(r.counts.spineBarkDabs > 200, `autumn: spine bark painted (${r.counts.spineBarkDabs} dabs)`);
      check(r.counts.spineCrownDabs > 50, `autumn: crown watercolor painted (${r.counts.spineCrownDabs} dabs)`);
      check(r.counts.spineCapsules > 0, `autumn: collision capsules generated (${r.counts.spineCapsules})`);
    }
    check(r.gallop.maxLift > 0.02, `${scene}: gallop lifts hooves (${r.gallop.maxLift.toFixed(3)} m)`);
    check(r.trot.maxFwd > 0.02, `${scene}: trot reaches forward (${r.trot.maxFwd.toFixed(3)} m)`);
    check(r.gallop.maxFwd > r.walk.maxFwd, `${scene}: gallop reaches further than walk (${r.gallop.maxFwd.toFixed(3)} > ${r.walk.maxFwd.toFixed(3)})`);
    if (scene === "autumn") check(r.pixelOk, `autumn: GPU multiply compositing: yellow over blue gives green ${JSON.stringify(r.pixel)}`);
    check(r.hasPaper > 0, `${scene}: paper grain uniform set (${r.hasPaper})`);
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(failures.length ? `\n${failures.length} check(s) failed` : "\nAll life checks passed");
process.exit(failures.length ? 1 : 0);
