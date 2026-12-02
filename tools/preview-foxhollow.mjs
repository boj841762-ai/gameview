// Preview capture for the Foxhollow winter scene.
// Usage: node tools/preview-foxhollow.mjs [output.png]
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';

const out = resolve(process.argv[2] ?? 'artifacts/paint-regression/preview-foxhollow.png');
const root = resolve('dist/game');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary' };
const server = createServer((req, res) => {
  const file = resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
  if (!file.startsWith(root + sep) || !existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?capture&nopad&editor=1&adaptive=false&scene=foxhollow`);
  await page.waitForFunction(() => window.lab?.studio, null, { timeout: 180000 });
  const stats = await page.evaluate(() => {
    const L = window.lab;
    const eyeX = L.crestX(150), eyeZ = 150;
    const cabinX = L.crestX(112) - 0.5, cabinZ = 112;
    L.teleport(eyeX, eyeZ, cabinX, cabinZ);
    L.view([eyeX, L.heightAt(eyeX, eyeZ) + 4.2, eyeZ], [cabinX, 247.5, cabinZ]);
    L.step(1 / 60, 4);
    const gl = L.renderer.getContext();
    gl.finish();
    const image = L.renderer.domElement.toDataURL('image/png');
    return { image, glError: gl.getError(), width: L.renderer.domElement.width, height: L.renderer.domElement.height };
  });
  if (stats.glError !== 0) throw new Error(`WebGL error ${stats.glError}`);
  if (errors.length) throw new Error(errors.join(' | '));
  mkdirSync(resolve(out, '..'), { recursive: true });
  writeFileSync(out, Buffer.from(stats.image.split(',')[1], 'base64'));
  console.log(`Foxhollow preview: ${out} (${stats.width}x${stats.height})`);
} finally {
  await browser.close();
  server.close();
}
