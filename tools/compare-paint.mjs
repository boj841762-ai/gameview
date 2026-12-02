import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

mkdirSync("artifacts", { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
});
const original = { harmony: "0", clarity: "0", impasto: "1", ground: "1", foliage: "1", grass: "1", birch: "1", snow: "1", lushness: "1", atmosphere: "1", softness: "0", volumetric: "0" };
// Full defaults; the autumn capture below eases foliage for the CPU rasterizer.
const painted = { harmony: "0.68", clarity: "0.76", impasto: "1.15", ground: "1.28", foliage: "1.75", grass: "1.7", birch: "1.7", snow: "1.6", lushness: "1.25", atmosphere: "1.2", softness: "0.45", volumetric: "0.65" };
const paintedLight = { ...painted, foliage: "1.35", grass: "1.5", birch: "1.5", lushness: "1.1" };
const autumn = () => {
  const L = window.lab;
  L.teleport(0, 78, -2, 50);
  L.follow.pitch = -0.04;
  L.follow.want = L.follow.distance = 6.6;
  L.step(1 / 60, 2);
};
const winter = () => {
  const L = window.lab;
  L.follow.pitch = -0.22;
  L.follow.want = L.follow.distance = 6.8;
  L.step(1 / 60, 2);
};

async function shot(name, scene, paint, place, timeout = 240000) {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const query = new URLSearchParams({ capture: "1", nopad: "1", quality: "low", scene, ...paint });
  const started = Date.now();
  await page.goto(`http://127.0.0.1:8099/game/index.html?${query}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await page.evaluate(place);
  await page.evaluate(() => window.lab.renderer.setAnimationLoop(null));
  await page.screenshot({ path: `artifacts/${name}.png`, timeout });
  console.log(name, `${Date.now() - started}ms`, errors);
  await page.close();
}

await shot("autumn-original", "autumn", original, autumn);
await shot("autumn-painted", "autumn", paintedLight, autumn);
// winter shots skipped on the software rasterizer; verified by tools/check-engine.mjs
await browser.close();
