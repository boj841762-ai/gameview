import { chromium, expect } from "@playwright/test";
import { writeFileSync, mkdirSync } from "node:fs";

const baseUrl = process.argv[2] || "http://localhost:5173";
const browser = await chromium.launch({
  headless: true,
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-dev-shm-usage",
  ],
});
mkdirSync("artifacts", { recursive: true });
const results = [];
try {
  for (const scene of ["aurora", "autumn"]) {
    const page = await browser.newPage({
      viewport: { width: 240, height: 150 },
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text().slice(0, 400));
    });
    const start = Date.now();
    await page.goto(
      `${baseUrl}/game/index.html?capture&nopad&scene=${scene}&quality=low&harmony=0.68&clarity=0.78&impasto=1.18&contain=92&paintLayers=3&character=1.5&decor=1.35&wildlife=1.35&timeOfDay=${scene === "autumn" ? "18.4" : "23"}&weather=rain`,
    );
    await page.waitForFunction(() => window.lab?.ready, null, {
      timeout: 120000,
    });
    const result = await page.evaluate(() => {
      const L = window.lab;
      const gl = L.renderer.getContext();
      // Verify live Day/Night + Weather shift before disabling render for physics stepping
      L.worldLife.setEnv({ timeOfDay: 23.0, weather: "storm" });
      L.step(1 / 60, 1);
      const nightMix = L.shared.uNightMix.value;
      L.worldLife.setEnv({ timeOfDay: 13.0, weather: "clear" });
      L.step(1 / 60, 1);
      const dayMix = L.shared.uNightMix.value;
      const glErr = gl.getError();

      let characterDabs = 0;
      L.figure.dabs.traverse((o) => {
        if (o.geometry?.isInstancedBufferGeometry) characterDabs += o.geometry.instanceCount;
      });

      L.frame.render = () => {};
      const p0 = L.player.feet.clone();
      const neutral = {
        move: { x: 0, y: 0 },
        walk: false,
        sprint: false,
        strafe: false,
        jump: false,
        look: { x: 0, y: 0 },
        zoom: 0,
        device: "keyboard",
      };
      L.setInput(() => ({ ...neutral, move: { x: 0, y: 1 } }));
      L.step(1 / 60, 60);
      const moved = L.player.feet.distanceTo(p0);
      L.setInput(() => neutral);
      L.step(1 / 60, 12);
      const groundY = L.player.feet.y;
      L.setInput(() => ({ ...neutral, jump: true }));
      L.step(1 / 60);
      L.setInput(() => neutral);
      L.step(1 / 60, 15);
      return {
        ready: L.ready,
        glErr,
        moved,
        jumped: L.player.feet.y - groundY,
        counts: L.counts,
        lifeCounts: L.worldLife.counts,
        characterDabs,
        nightMix,
        dayMix,
        characterMeshes: L.figure.man.meshes.length,
        shaderPrograms: L.renderer.info.programs.length,
      };
    });
    expect(result.ready).toBe(true);
    expect(result.glErr).toBe(0);
    expect(result.moved).toBeGreaterThan(0.2);
    expect(result.jumped).toBeGreaterThan(0.05);
    expect(result.characterMeshes).toBeGreaterThan(0);
    expect(result.characterDabs).toBeGreaterThan(2500);
    expect(result.lifeCounts.decorDabs).toBeGreaterThan(1000);
    expect(result.lifeCounts.animals).toBeGreaterThan(0);
    expect(result.lifeCounts.birds).toBeGreaterThan(0);
    expect(result.nightMix).toBeGreaterThan(0.8);
    expect(result.dayMix).toBeLessThan(0.2);
    expect(result.shaderPrograms).toBeGreaterThan(10);
    expect(errors).toEqual([]);
    results.push({ scene, elapsed: Date.now() - start, ...result });
    console.log(
      `PASS ${scene}: ${result.characterDabs} character dabs, ${result.lifeCounts.decorDabs} decor dabs, ${result.lifeCounts.animals} animals, ${result.lifeCounts.birds} birds, day/night OK, ${result.shaderPrograms} shader programs, 0 errors.`,
    );
    await page.close();
  }
  writeFileSync(
    "artifacts/engine-checks.json",
    JSON.stringify(results, null, 2),
  );
} finally {
  await browser.close();
}
