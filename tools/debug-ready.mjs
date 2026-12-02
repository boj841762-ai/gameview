import { chromium } from "@playwright/test";

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on("pageerror", (error) => console.log("PAGE", error.message));
page.on("console", (message) => {
  if (message.type() === "error" || message.type() === "warning") console.log(message.type(), message.text().slice(0, 500));
});
await page.goto("http://127.0.0.1:8099/game/index.html?capture=1&nopad=1&scene=autumn&harmony=0&clarity=0&impasto=1&ground=1");
await page.waitForTimeout(8000);
console.log(await page.evaluate(() => ({ ready: !!window.lab?.ready, hasLab: !!window.lab, text: document.body.innerText.slice(0, 200) })));
await browser.close();
