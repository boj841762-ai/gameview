// Runs the production editor and its real WebGL iframe; no mocked postMessage endpoints.
import { chromium, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const url = process.argv[2] || 'http://127.0.0.1:4173/';
const browser = await chromium.launch({ args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 820 }, acceptDownloads: true });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' || m.text().includes('INVALID_OPERATION')) errors.push(m.text().slice(0,1000)); });
page.on('response', r => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`); });
mkdirSync('artifacts',{recursive:true});
const test = async (name, fn) => { await fn(); console.log(`PASS ${name}`); };
const iframe = () => page.frames().find(f => f.url().includes('/game/'));
const state = () => iframe().evaluate(() => window.lab.studio.stats());
const ready = () => page.locator('.ed-game.loaded').waitFor({timeout:90000});
try {
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await ready();
  // Drive DOM events directly when checking application state; the WebGL compositor can stall mouse RPCs.
  const press = (role, name) => page.getByRole(role,{name,exact:true}).evaluate(e => e.click());
  const select = (label,value) => page.getByLabel(label,{exact:true}).evaluate((e,v)=>{e.value=v; e.dispatchEvent(new Event('change',{bubbles:true}));},value);
  await test('Autumn editor boots without shader failures', async()=>{
    await expect.poll(async()=>!!(await state()).enabled).toBe(true);
    const code = await iframe().evaluate(()=>window.lab.renderer.getContext().getError()); expect(code).toBe(0);
  });
  await test('Palette, watercolor and undo affect the active frame without navigation', async()=>{
    const link = iframe().url();
    await press('button','Акварель');
    await expect.poll(()=>iframe().evaluate(()=>lab.shared.tStudioPaint.value.image.data[75])).toBe(1);
    await page.getByLabel('Цвет: Тень',{exact:true}).fill('#29415c');
    await expect.poll(async()=>Math.round((await state()).colors[0]*255)).toBe(41);
    await press('button','Отменить (Ctrl+Z)');
    await expect.poll(async()=>Math.round((await state()).colors[0]*255)).not.toBe(41);
    await press('button','Повторить (Ctrl+Shift+Z)');
    await expect.poll(async()=>Math.round((await state()).colors[0]*255)).toBe(41);
    expect(iframe().url()).toBe(link);
  });
  await test('Stamp tool places a procedurally sculpted mushroom in the actual viewport', async()=>{
    await page.getByRole('button',{name:'Ассет: Лесные грибы',exact:true}).dispatchEvent('dblclick');
    await expect.poll(async()=>(await state()).stamping, {timeout:20000}).toBe('shelf-fungi');
    await expect.poll(async()=>(await state()).tool, {timeout:20000}).toBe('stamp');
    // Dispatch into the real canvas. CDP cursor actions can block while SwiftShader paints.
    await iframe().evaluate(() => {
      const canvas=lab.renderer.domElement, b=canvas.getBoundingClientRect();
      canvas.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,clientX:b.left+b.width*.55,clientY:b.top+b.height*.74,pointerId:1}));
    });
    await expect.poll(async()=>(await state()).placed, {timeout:20000}).toBe(1);
    await expect(page.getByLabel('Имя объекта',{exact:true})).toHaveValue('Лесные грибы');
    await press('button','Фокус на объекте');
    expect((await state()).camera.every(Number.isFinite)).toBe(true);
  });
  await test('Scatter rule, undo/redo and persistence', async()=>{
    await press('tab','Генерация');
    await press('button','Сгенерировать на сцене');
    await expect.poll(async()=>(await state()).generated).toBe(14);
    const locations=()=>iframe().evaluate(()=>lab.scene.getObjectByName('World editor objects').children.map(o=>o.position.toArray()));
    const before=await locations();
    await press('button','Отменить (Ctrl+Z)');
    await expect.poll(async()=>(await state()).generated).toBe(0);
    await press('button','Повторить (Ctrl+Shift+Z)');
    await expect.poll(async()=>(await state()).generated).toBe(14);
    expect(await locations()).toEqual(before);
    await press('button','Сохранить');
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('oilpaint.world-editor.v1')).docs.autumn.rules[0].count)).toBe(14);
  });
  await test('Real shader toggles, storm and camera height change', async()=>{
    await press('tab','Мир');
    await press('switch','Объёмный туман');
    await expect.poll(()=>iframe().evaluate(()=>lab.shared.uVolumetric.value)).toBe(0);
    await select('Погода','storm');
    await expect.poll(()=>iframe().evaluate(()=>lab.shared.uWeatherWet.value)).toBe(1);
    await press('button','Ночь');
    await expect.poll(()=>iframe().evaluate(()=>lab.shared.uNightMix.value)).toBeGreaterThan(.8);
    await select('Погода','clear');
    await press('button','День');
    await press('button','Перспектива');
    const old=(await state()).camera[1];
    await press('button','Вид сверху');
    await expect.poll(async()=>(await state()).camera[1]).toBeGreaterThan(old+15);
    await press('button','Вернуть камеру к путнику');
    const height=(await state()).camera[1];
    await iframe().evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',bubbles:true})));
    await expect.poll(async()=>(await state()).camera[1],{timeout:10000}).toBeGreaterThan(height+.1);
    await iframe().evaluate(()=>window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',bubbles:true})));
    await press('button','Вернуть камеру к путнику');
  });
  await test('All thirteen asset ids create model geometry and export is real JSON', async()=>{
    // Place through the same bridge an editor click uses; placement itself is checked above.
    const identifiers=['moss-log','fern','silver-birch','shelf-fungi','moss-rock','candles','snow-spruce','meadow-grass','berry-shrub','stone-cairn','broken-branch','trail-sign','frost-shard'];
    await iframe().evaluate(ids=>ids.forEach((id,i)=>lab.studio.placeAt(id,(i%5)*1.55-3.1,76-Math.floor(i/5)*3)),identifiers);
    await expect.poll(async()=>(await state()).placed).toBe(14);
    await expect.poll(()=>iframe().evaluate(ids=>{
      const shapes=new Set(lab.scene.getObjectByName('World editor objects').children.filter(o=>o.geometry.attributes.position.count>20).map(o=>o.name.slice(8)));
      return ids.every(i=>shapes.has(i));
    },identifiers)).toBe(true);
    await press('button','Импорт и экспорт');
    const dl=page.waitForEvent('download');
    await press('button','Экспорт JSON');
    expect((await dl).suggestedFilename()).toBe('oilpaint-world.json');
    await press('button','Играть');
    await expect.poll(async()=>(await state()).colliders).toBeGreaterThan(0);
    await press('button','В редактор');
    await expect.poll(async()=>(await state()).colliders).toBe(0);
  });
  await test('Switch to winter, return to editing from play mode, and mobile fits', async()=>{
    await select('Выбранная сцена','aurora');
    await ready();
    await expect.poll(async()=>(await state()).placed).toBe(0);
    await press('button','Играть');
    await expect.poll(async()=>(await state()).enabled).toBe(false);
    await press('button','В редактор');
    await expect.poll(async()=>(await state()).enabled).toBe(true);
    await page.setViewportSize({width:390,height:844});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    expect(await iframe().evaluate(()=>lab.renderer.getContext().getError())).toBe(0);
  });
  await test('Reload restores both saved scenes', async()=>{
    await page.evaluate(()=>document.querySelector('.ed-game').contentWindow.postMessage({channel:'oilpaint-studio',type:'pause',value:true},location.origin));
    await page.reload({waitUntil:'commit',timeout:90000});
    await ready();
    await expect(page.getByLabel('Выбранная сцена',{exact:true})).toHaveValue('aurora');
    await select('Выбранная сцена','autumn');
    await ready();
    await expect.poll(async()=>(await state()).placed,{timeout:20000}).toBe(14);
    await expect.poll(async()=>(await state()).generated).toBe(14);
  });
  expect(errors).toEqual([]);
} finally {
  await browser.close();
}