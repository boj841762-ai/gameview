import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { resolve } from 'node:path';

const files = {
  'starter-man.glb': '450089ce3fd70c1a30e775cb1454a987cbaf3ff71ca53cf8581e74f9163e637e',
  'starter-man-clips.glb': 'c8ff99c52785e1e1d12f3d3687726a0b300e9bada7a7517ff83471ee2125ae78',
};
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

export async function ensureFigures(root = resolve('vendor/oilpaint')) {
  const dir = resolve(root,'public/figure'); mkdirSync(dir,{ recursive:true });
  for (const [name, expected] of Object.entries(files)) {
    const file = resolve(dir,name);
    if (existsSync(file) && hash(readFileSync(file)) === expected) continue;
    const archive = resolve('tools/models', `${name}.gz.b64`);
    if (!existsSync(archive)) throw Error(`Missing local CC0 backup: ${name}.gz.b64`);
    const data = gunzipSync(Buffer.from(readFileSync(archive,'utf8'),'base64'));
    if (hash(data) !== expected) throw Error(`Unexpected source digest for ${name}`);
    writeFileSync(file,data);
  }
}

if (process.argv[2] === '--pack' && process.argv[3]) {
  mkdirSync('tools/models',{recursive:true});
  for (const [name,expected] of Object.entries(files)) {
    const b=readFileSync(resolve(process.argv[3],name));
    if (hash(b)!==expected) throw Error(`Source mismatch: ${name}`);
    writeFileSync(resolve('tools/models',`${name}.gz.b64`),gzipSync(b,{level:9}).toString('base64').match(/.{1,100}/g).join('\n')+'\n');
  }
}