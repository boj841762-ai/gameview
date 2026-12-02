import { chromium } from "@playwright/test";

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
});

async function measure(name, scene, paint) {
  const page = await browser.newPage({ viewport: { width: 320, height: 200 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const query = new URLSearchParams({ capture: "1", nopad: "1", quality: "low", scene, ...paint });
  await page.goto(`http://127.0.0.1:8099/game/index.html?${query}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 150000 });
  const stats = await page.evaluate(() => {
    const L = window.lab;
    L.step(1 / 60, 2);
    const gl = L.renderer.getContext();
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const band = (y0, y1) => {
      let r = 0, g = 0, b = 0, contrast = 0, n = 0;
      for (let y = Math.floor(h * y0); y < Math.floor(h * y1); y++) {
        for (let x = 0; x < w - 1; x++) {
          const i = (y * w + x) * 4;
          r += px[i]; g += px[i + 1]; b += px[i + 2];
          contrast += Math.abs(px[i] - px[i + 4]) + Math.abs(px[i + 1] - px[i + 5]) + Math.abs(px[i + 2] - px[i + 6]);
          n++;
        }
      }
      return { mean: [r / n, g / n, b / n].map((v) => +v.toFixed(1)), contrast: +(contrast / n).toFixed(2) };
    };
    return { far: band(0.3, 0.6), near: band(0.05, 0.25), webglError: gl.getError() };
  });
  console.log(name, JSON.stringify(stats), errors);
  await page.close();
  return stats;
}

const base = { harmony: "0", clarity: "0", impasto: "1", ground: "1", foliage: "1", grass: "1", birch: "1", snow: "1", lushness: "1", life: "0", relief: "1", volumetric: "0", atmosphere: "1", softness: "0", depth: "0", bloom: "0", grain: "0", vignette: "0", split: "0", exposure: "50", bright: "50", contrast: "50", sat: "50", warm: "50", tint: "50", shadows: "50", highs: "50" };
const remix = { ...base, harmony: "0.68", clarity: "0.76", impasto: "1.15", life: "0.55", volumetric: "0.65", atmosphere: "1.2", softness: "0.45", depth: "50", bloom: "0", grain: "0", vignette: "0", split: "0", exposure: "52", contrast: "55" };

const original = await measure("winter-base", "aurora", base);
const painted = await measure("winter-remix", "aurora", remix);

const brighten = (a, c) => (a[0] + a[1] + a[2]) - (c[0] + c[1] + c[2]);
console.log("fog lifts far band by", brighten(painted.far.mean, original.far.mean).toFixed(1));
console.log("far contrast ratio", (painted.far.contrast / original.far.contrast).toFixed(2));
console.log("near contrast ratio", (painted.near.contrast / original.near.contrast).toFixed(2));
console.log("depth blur focuses far more than near:", painted.far.contrast / original.far.contrast < painted.near.contrast / original.near.contrast);
await browser.close();
