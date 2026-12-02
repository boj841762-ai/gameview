import { build } from "vite";
import { createHash } from "node:crypto";
import { readFileSync, mkdirSync, copyFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { PAINTER_FILES, refineSource } from "./paint-refine.mjs";
import { EDITOR_FILES, editorSource } from './editor-injections.mjs';
import { ensureFigures } from './original-models.mjs';
import { SURFACE_FILES, surfaceSource } from './surface-injections.mjs';

const root = resolve("vendor/oilpaint");
const output = resolve("public/game");
const glsl = (code) =>
  [...code.matchAll(/\/\*\s*glsl\s*\*\/\s*`[\s\S]*?`/g)]
    .map((match) => match[0])
    .join("\n");
let checked = 0;
await ensureFigures(root);

await build({
  configFile: false,
  root,
  base: "./",
  publicDir: resolve(root, "public"),
  resolve: { alias: {
    "patch-block": resolve(root, "lib/patch-block.js"),
    'remix:common': resolve(root, 'src/oilpaint/common.js'),
    'remix:forest': resolve(root, 'src/world/forest.js'),
    'remix:editor': resolve('tools/editor-runtime.js'),
    'remix:support': resolve('tools/paint-support.js'),
    'remix:batches': resolve('tools/paint-batches.js'),
    'remix:audio': resolve('tools/audio-world.js'),
  } },
  plugins: [
    {
      name: "oilpaint-detail-remix",
      resolveId(id) {
        if (id === "remix:detail" || id === "remix:runtime" || id === "remix:life" || id === "remix:spine")
          return `\0${id}`;
      },
      load(id) {
        if (id === "\0remix:detail")
          return readFileSync("tools/game-detail.js", "utf8").replace(
            "__DABS_PATH__",
            resolve(root, "src/oilpaint/dabs.js"),
          );
        if (id === "\0remix:runtime")
          return readFileSync("tools/game-runtime.js", "utf8");
        if (id === "\0remix:life")
          return readFileSync("tools/world-life.js", "utf8");
        if (id === "\0remix:spine")
          return readFileSync("tools/spine.js", "utf8");
      },
      transformIndexHtml: {
        order: "pre",
        handler(html) {
          return html
            .replace(
              "</head>",
              "<style>#scenes,#hint,#loading{display:none!important}body{background:#071e25!important}</style></head>",
            )
            .replace(
              "<body>",
              '<body><script type="module" src="remix:runtime"></script>',
            );
        },
      },
      transform(source, id) {
        if (!id.startsWith(root) || !id.endsWith(".js")) return;
        const file = id.slice(root.length).replaceAll("\\", "/");
        // Foxhollow has its own scene entry but shares the vetted winter-game runtime.
        const patchFile = file === "/src/foxhollow/main.js" ? "/src/night/main.js" : file;
        const refined = refineSource(patchFile, source);
        const edited = editorSource(patchFile, refined ?? source) ?? refined ?? source;
        const code = surfaceSource(patchFile, edited);
        if (glsl(code) !== glsl(source) && !PAINTER_FILES.has(patchFile) && !EDITOR_FILES.has(patchFile) && !SURFACE_FILES.has(patchFile)) {
          throw new Error(`Unexpected painter change in ${patchFile}`);
        }
        if (code && /config\.\w+\s*[;)]/.test(glsl(code))) {
          throw new Error(`JavaScript config leaked into GLSL in ${file}`);
        }
        if (glsl(source)) checked++;
        return code !== source ? { code, map: null } : undefined;
      },
    },
  ],
  build: {
    target: "es2022",
    outDir: output,
    emptyOutDir: true,
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 8000,
    license: { fileName: "THIRD-PARTY-NOTICES.md" },
  },
});

mkdirSync(output, { recursive: true });
copyFileSync(resolve(root, "LICENSE"), resolve(output, "LICENSE.txt"));
copyFileSync(
  resolve(root, "LICENCE-NOTES.md"),
  resolve(output, "LICENCE-NOTES.md"),
);
writeFileSync(
  resolve(output, "provenance.json"),
  JSON.stringify(
    {
      project: "blendi/oil-paint",
      version: "1.1.3",
      source: "https://github.com/boj841762-ai/oilpaint",
      commit: "372ddfb96374bdd5f9289e190a3e05c5fec71199",
      shaderFilesVerified: checked,
      originalDabsSha256: createHash("sha256")
        .update(readFileSync(resolve(root, "src/oilpaint/dabs.js")))
        .digest("hex"),
      recipe: JSON.parse(readFileSync(resolve(root, "recipe.json"), "utf8"))
        .block,
    },
    null,
    2,
  ),
);
console.log(
  `Painter verified across ${checked} shader files. All-asset paint quality, foliage/grass/birch detail and atmospheric depth are enabled.`,
);
