// Smoke test for the built preview: the studio boots, the embedded game reports ready, no page errors.
import { chromium } from "@playwright/test";
const url = process.argv[2] || "http://127.0.0.1:4173/";
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.locator(".game-frame.loaded").waitFor({ timeout: 240000 });
console.log("studio loaded; game frame ready");
console.log("errors:", errors.length ? errors : "none");
await browser.close();
