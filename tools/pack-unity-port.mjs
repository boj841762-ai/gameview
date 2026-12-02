// Regenerates public/OilpaintUnity.zip from the checked-in Unity source project.
// Usage: node tools/pack-unity-port.mjs
import { spawnSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const source = resolve('unity-port/OilpaintUnity');
const output = resolve('public/OilpaintUnity.zip');
mkdirSync(resolve('public'), { recursive: true });

const script = `
import os, zipfile, sys
src, out = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for root, dirs, files in os.walk(src):
        dirs[:] = [d for d in dirs if d not in ('Library','Temp','obj','Logs','UserSettings','.git')]
        for name in sorted(files):
            if name.endswith(('.meta','.csproj','.sln','.user','.pidb','.booproj','.svd','.pdb','.mdb','.opendb','.VC.db')):
                continue
            full = os.path.join(root, name)
            rel = os.path.relpath(full, src)
            info = zipfile.ZipInfo(os.path.join('OilpaintUnity', rel).replace(os.sep, '/'), (2026, 1, 1, 0, 0, 0))
            info.external_attr = 0o644 << 16
            info.compress_type = zipfile.ZIP_DEFLATED
            with open(full, 'rb') as f: z.writestr(info, f.read())
    info = zipfile.ZipInfo('UNITY_PORT.md', (2026, 1, 1, 0, 0, 0))
    info.external_attr = 0o644 << 16
    info.compress_type = zipfile.ZIP_DEFLATED
    with open('UNITY_PORT.md', 'rb') as f: z.writestr(info, f.read())
`;
const result = spawnSync('python3', ['-c', script, source, output], { stdio: 'inherit' });
if (result.status !== 0) process.exit(result.status ?? 1);
console.log(`Unity port archive: ${output} (${(statSync(output).size / 1024).toFixed(1)} KiB)`);
