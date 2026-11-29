import { chromium, expect } from "@playwright/test";

// Test the host UI independently of a software GPU's multi-second render times.
const baseUrl = process.argv[2] || "http://localhost:5173/";
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
await page.route("**/game/index.html*", (route) =>
  route.fulfill({
    contentType: "text/html",
    body: `<!doctype html><html><body><script>
window.__liveCount = 0;
const send=(type,data={})=>parent.postMessage({channel:'oilpaint-studio',type,...data},location.origin);
setTimeout(()=>{send('ready',{software:false});send('stats',{fps:60,ms:16.7,width:960,height:540,scale:1,strokes:1900000})},80);
addEventListener('message',e=>{
  if(e.data?.channel!=='oilpaint-studio')return;
  if(e.data.type==='pause')send('paused',{value:e.data.value});
  if(e.data.type==='live-params')window.__liveCount++;
});
</script></body></html>`,
  }),
);
try {
  await page.goto(baseUrl);
  await expect(page.locator(".game-frame")).toHaveClass(/loaded/);
  await page.getByRole("button", { name: "Масло", exact: true }).click();
  await expect(page.getByLabel("Ясность мазка", { exact: true })).toHaveValue("90");
  await expect(page.getByLabel("Рельеф краски", { exact: true })).toHaveValue("132");
  await expect(page.getByLabel("3D слои краски", { exact: true })).toHaveValue("3");
  await expect(page.getByLabel("Контур объекта", { exact: true })).toHaveValue("95");
  await expect(page.getByLabel("Персонаж", { exact: true })).toHaveValue("185");
  await expect(page.getByLabel("Декорации", { exact: true })).toHaveValue("170");
  await expect(page.getByLabel("Живность", { exact: true })).toHaveValue("165");

  // Time of Day quick chips, Day/Night cycle toggle, Weather selector
  await page.getByRole("button", { name: "Закат", exact: true }).click();
  await page.getByRole("switch", { name: "Смена дня и ночи" }).click();
  await expect(page.getByRole("switch", { name: "Смена дня и ночи" })).toHaveAttribute("aria-checked", "true");
  await page.getByLabel("Погода").selectOption("rain");

  // Keyboard slider navigation
  await page.getByLabel("Гармония цвета", { exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByLabel("Гармония цвета", { exact: true })).toHaveValue("55");
  await page.keyboard.press("ArrowLeft");

  await page.getByRole("switch", { name: "Адаптивное разрешение" }).click();
  await expect(page.getByRole("switch", { name: "Адаптивное разрешение" })).toHaveAttribute("aria-checked", "false");
  await page.getByLabel("Целевая частота кадров").selectOption("90");

  // Verify live-params postMessage was delivered before clicking Apply
  const gameFrame = page.frames().find((f) => f.url().includes("/game/"));
  const liveCount = await gameFrame.evaluate(() => window.__liveCount);
  expect(liveCount).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Применить изменения" }).click();
  await expect(page.locator("iframe")).toHaveAttribute(
    "src",
    /harmony=0\.54&clarity=0\.9&impasto=1\.32.*contain=95.*paintLayers=3.*character=1\.85&decor=1\.7&wildlife=1\.65&timeOfDay=18\.2&dayCycle=1&weather=rain.*adaptive=false&target=90/,
  );
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("oilpaint-settings")));
  expect(saved.clarity).toBe(90);
  expect(saved.weather).toBe("rain");

  // Pause / resume
  await expect(page.locator(".game-frame")).toHaveClass(/loaded/);
  await page.getByRole("button", { name: "Пауза", exact: true }).click();
  await expect(page.getByRole("button", { name: "Продолжить игру" })).toBeVisible();
  await page.getByRole("button", { name: "Продолжить игру" }).click();
  await expect(page.getByRole("button", { name: "Пауза", exact: true })).toBeEnabled();

  // Comparison mode & scene switch
  await page.getByRole("tab", { name: "Сравнение" }).click();
  await page.locator(".comparison-control").getByRole("button", { name: /Оригинал/ }).click();
  await expect(page.locator("iframe")).toHaveAttribute("src", /harmony=0&clarity=0&impasto=1&ground=1/);
  await page.getByRole("tab", { name: "Холст" }).click();
  await page.locator(".scene-option").filter({ hasText: "Осенний лес" }).click();
  await expect(page.locator("iframe")).toHaveAttribute("src", /scene=autumn/);

  // Dialogs, immersive mode & reset
  await page.getByRole("button", { name: "О проекте" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Войти в мир" }).click();
  await expect(page.locator(".app")).toHaveClass(/is-immersive/);
  await page.getByRole("button", { name: "В мастерскую" }).click();
  await expect(page.locator(".app")).not.toHaveClass(/is-immersive/);
  await page.getByRole("button", { name: "Сбросить настройки" }).click();
  await expect(page.getByLabel("Гармония цвета", { exact: true })).toHaveValue("68");

  // Mobile layout & overflow
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator(".mobile-control-button").click();
  await expect(page.getByRole("button", { name: "Вперед", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
  console.log(
    "PASS: presets, 3D layers, day/night, weather, live-sync, apply, persistence, pause/resume, comparison, scenes, dialogs, immersive mode, reset, mobile controls and zero overflow.",
  );
} finally {
  await browser.close();
}
