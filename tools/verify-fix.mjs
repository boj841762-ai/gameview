// node tools/verify-fix.mjs [tag] [game directory] [full|preview]
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import assert from 'node:assert/strict';

const [, , tag = 'fixed', directory = 'public/game', quality = 'full'] = process.argv;
const root = resolve(directory);
const output = resolve('artifacts', 'paint-regression');
const [width, height] = (process.env.PAINT_SIZE ?? '480x270').split('x').map(Number);
const selected = process.env.PAINT_VIEWS?.split(',');
mkdirSync(output, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary' };
const server = createServer((req, res) => {
  const file = resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
  if (!file.startsWith(root + sep) || !existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}/index.html?capture&nopad&editor=1&adaptive=false`;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

try {
  const report = [];
  for (const scene of ['autumn', 'aurora']) {
    const views = (scene === 'autumn' ? ['canopy', 'path', 'bodycam'] : ['pines', 'ridge', 'cabin', 'room', 'knife', 'blade'])
      .filter(view => !selected || selected.includes(view));
    if (!views.length) continue;
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    // Keep hardware quality settings in the full run, even on the software test GPU.
    if (quality === 'full') await page.addInitScript(() => {
      const getExtension = WebGL2RenderingContext.prototype.getExtension;
      WebGL2RenderingContext.prototype.getExtension = function (name) {
        return name === 'WEBGL_debug_renderer_info' ? null : getExtension.call(this, name);
      };
    });
    await page.goto(`${base}&scene=${scene}${process.env.PAINT_EXTRA ? '&' + process.env.PAINT_EXTRA : ''}`);
    await page.waitForFunction(() => window.lab?.studio, null, { timeout: 180000 });
    console.log(`${scene} ready (${quality})`);
    if (scene === 'aurora' && tag !== 'before') {
      const masks = await page.evaluate(() => {
        const { THREE: T, frame, renderer, editorParts } = window.lab;
        const gl = renderer.getContext();
        const source = editorParts.pine.children[0].material;
        const brush = editorParts.pine.children[1].children[0].material;
        const foreground = editorParts.terrain.material ?? editorParts.terrain.children[0].material;
        const options = ['stencilWrite', 'stencilWriteMask', 'stencilFunc', 'stencilRef',
          'stencilFuncMask', 'stencilFail', 'stencilZFail', 'stencilZPass'];
        const world = new T.Scene();
        const camera = new T.PerspectiveCamera(46, frame.target.width / frame.target.height, 0.3, 16000);
        camera.position.z = 5;
        const add = (w, h, color, material, x, z, order) => {
          const m = new T.MeshBasicMaterial({ color });
          for (const name of options) m[name] = material[name];
          const o = new T.Mesh(new T.PlaneGeometry(w, h), m);
          o.position.set(x, 0, z);
          o.renderOrder = order;
          world.add(o);
        };
        add(2, 2, new T.Color(0, 0, 0.8), source, 0, 0, 0);
        add(0.5, 1.9, new T.Color(0.8, 0, 0), foreground, 0.5, 0.2, 1);
        // The oversized stroke is deliberately in front of both meshes. Stencil alone must stop it.
        add(8, 8, new T.Color(0, 0.9, 0), brush, 0, 0.5, 2);
        const startSamples = frame.target.samples;
        const results = [];
        try {
          for (const samples of [1, 4]) {
            frame.target.samples = samples;
            frame.target.dispose();
            frame.render(world, camera);
            const rgb = x => {
              const screen = new T.Vector3(x, 0, 0).project(camera);
              const rgba = new Uint8Array(4);
              renderer.readRenderTargetPixels(frame.target, Math.floor((screen.x * 0.5 + 0.5) * frame.target.width),
                Math.floor(frame.target.height / 2), 1, 1, rgba);
              return Array.from(rgba.slice(0, 3));
            };
            results.push({ samples, inside: rgb(-0.5), occluded: rgb(0.5), outside: rgb(1.35), error: gl.getError() });
          }
        } finally {
          frame.target.samples = startSamples;
          frame.target.dispose();
          for (const mesh of world.children) { mesh.material.dispose(); mesh.geometry.dispose(); }
        }
        return results;
      });
      for (const entry of masks) {
        assert.equal(entry.error, 0);
        assert.ok(entry.inside[1] > 200 && entry.inside[0] < 5);
        assert.ok(entry.occluded[0] > 170 && entry.occluded[1] < 5);
        assert.ok(entry.outside.every(v => v < 5));
      }
      console.log('Aurora stencil and depth resolve:', masks);
    }
    for (const view of views) {
      const result = await page.evaluate(async ({ scene, view }) => {
        const L = window.lab;
        const { renderer, frame } = L;
        const gl = renderer.getContext();
        function camera(x, y, z, tx, ty, tz) {
          const render = frame.render;
          frame.render = () => {};
          L.teleport(x, z, tx, tz);
          frame.render = render;
          L.view([x, L.heightAt(x, z) + y, z], [tx, L.heightAt(tx, tz) + ty, tz]);
        }
        if (view === 'canopy') camera(0, 5.1, 75, 1, 16, 47);
        if (view === 'path') camera(0, 2.6, 75, 1, 4, 47);
        if (view === 'bodycam') {
          camera(0, 2.2, 75, 1, 5, 45);
          L.studio.apply({ world: { timeOfDay: 15.6, adaptive: false, bodycamEnabled: true, bodycamHud: true, bodycamFisheye: 62, bodycamChroma: 58, bodycamNoise: 45, bodycamScanlines: 42, bodycamSharpness: 75, bodycamVignette: 66, bodycamContrast: 62 },
            paint: {}, hidden: [], objects: [], rules: [] }, () => {});
        }
        if (view === 'pines') camera(L.crestX(291) + 1.8, 2.9, 291, L.crestX(260) + 4.5, 6, 260);
        if (view === 'ridge') camera(L.crestX(152), 4.8, 152, L.crestX(-65), 17, -65);
        const cabinView = () => camera(L.crestX(-64) + 1.2, 2.2, -55, L.crestX(-64) - 0.5, 2.7, -64);
        if (view === 'cabin' || view === 'knife') cabinView();
        if (view === 'room') {
          const x = L.crestX(-64) - 0.5;
          L.view([x + 1.7, 228.2, -62.7], [x - 2.6, 227.8, -64.1]);
        }
        if (view === 'blade') camera(L.crestX(292) + 2.6, 2.2, 292, L.crestX(280) + 4.5, 5, 280);
        if (view === 'knife' || view === 'blade') {
          const style = { enabled: true, shape: view === 'knife' ? 2 : 14, motion: 4, width: 165, length: 175, density: 180, dryness: 60, relief: 150 };
          const world = { timeOfDay: 23, adaptive: false, snow: 180, contain: 0, clarity: 100, life: 100, wind: 3,
            colorVariety: 68, paintLayers: 3, shadowLayer: 62, midLayer: 72, rimLayer: 66, depth: 48, grain: 20,
            vignette: 28, split: 44, exposure: 52, bright: 51, contrast: 55, sat: 58, warm: 56, tint: 50, shadows: 53, highs: 55 };
          L.studio.apply({ world,
            paint: Object.fromEntries(['snow', 'pine', 'cabin', 'water', 'character'].map(k => [k, style])), hidden: [], objects: [], rules: [] }, () => {});
        }
        gl.finish();
        renderer.info.autoReset = false;
        renderer.info.reset();
        const start = performance.now();
        L.step(1 / 60);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        const elapsed = performance.now() - start;
        const image = renderer.domElement.toDataURL('image/png');
        const result = { scene, view, ms: +elapsed.toFixed(1), ...renderer.info.render, glError: gl.getError(),
          samples: frame.target.samples, pixels: renderer.domElement.width * renderer.domElement.height,
          stencil: frame.target.stencilBuffer, image };
        renderer.info.autoReset = true;
        return result;
      }, { scene, view });
      const { image, ...stats } = result;
      writeFileSync(resolve(output, `${tag}-${view}.png`), Buffer.from(image.split(',')[1], 'base64'));
      report.push(stats);
      console.log(stats);
      assert.equal(stats.glError, 0);
      assert.deepEqual(errors, []);
    }
    if (tag !== 'before') {
      const controls = await page.evaluate(scene => {
        const L = window.lab;
        L.frame.render = () => {};
        const z = scene === 'aurora' ? 300 : 78;
        const x = scene === 'aurora' ? L.crestX(z) : 0;
        L.view(null);
        L.teleport(x, z, x, z - 15);
        const neutral = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' };
        const start = L.player.feet.clone();
        L.setInput(() => ({ ...neutral, move: { x: 0, y: 1 }, zoom: -4 }));
        L.step(1 / 60, 45);
        const moved = L.player.feet.distanceTo(start);
        const nearest = L.follow.want;
        L.setInput(() => ({ ...neutral, zoom: 5 }));
        L.step(1 / 60, 25);
        L.setInput(null);
        return { moved, nearest, farthest: L.follow.want, glError: L.renderer.getContext().getError() };
      }, scene);
      assert.ok(controls.moved > 0.2);
      assert.equal(controls.nearest, 2.8);
      assert.equal(controls.farthest, 13);
      assert.equal(controls.glError, 0);
      assert.deepEqual(errors, []);
      console.log(`${scene} movement and wheel zoom:`, controls);
    }
    await page.close();
  }
  writeFileSync(resolve(output, `${tag}.json`), JSON.stringify(report, null, 2) + '\n');
} finally {
  await browser.close();
  server.close();
}