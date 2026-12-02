# Development

Run `run-20261128T131143Z`, start 2026-11-28T13:14:31Z UTC, end recorded in
`.emberwood-runs/run-20261128T131143Z/end_time.txt`.

## Verified environment

- Node v20.20.2, npm 10.8.2 (sandbox Linux; the prompt's Windows host was not present).
- Vite 7.3.7 (the project scaffold pins this; the upstream block's own script
  declares vite 8.3.5 but it is not installed here). Three 0.186.1.
- playwright-core 1.65.1; Chromium was re-installed during the session and needs
  system deps (`npx playwright install-deps chromium`).
- Physics: `src/figure/rapier/rapier.mjs`, inline WASM, verified by booting both scenes.
- Character assets: `vendor/oilpaint/public/figure/*.glb`, mirrored to
  `tools/models/` so builds can restore them; `tools/build-game.mjs` copies them into
  `public/game/figure` after Vite empties the output.

## Baseline

Digest mismatch is documented in RESEARCH_NOTES.md (78 files / 7,553,316 bytes /
`b3bc8959…` vs the prompt's 80 / 11,166,148 / `0206130f…`). Not a Git repo, so no
tag/branch could be created. The pristine upstream copy remains at `vendor/oilpaint`.

## Architecture

- `vendor/oilpaint/**` — untouched upstream game, copy 1:1 from the GitHub mirror.
- `tools/paint-refine.mjs` — the build-time patcher. Vite `transform` injects paintable
  remix code into the original modules; it fails loudly if an anchor is missing or JS
  leaks into GLSL. `?base=1`-style bypass is not implemented; the original files remain
  on disk and `?scene=` still selects both original scenes.
- `tools/brush-glsl.js` — the new brush GLSL (7-gon SDF stroke engine, gaussian
  per-type parameters).
- `tools/finish-remix.js` — replacement canvas pass: depth softness, sun shafts,
  volumetric fog, bloom input, canvas weave, roll-off, varnish, grade, depth layers,
  grain, vignette.
- `tools/game-detail.js` — URL-driven config and software-GPU fallback.
- `src/OilpaintStudio.tsx` — studio UI, 10-kit selector, grade panel, presets.

## Controls

Studio: tabs «Холст/Сравнение», play, pause, first-person (aurora only), capture PNG,
fullscreen. Game: WASD, mouse look (click to lock), Shift sprint, Space jump, wheel zoom,
V first person (aurora), Esc releases the cursor. Panels: `?` opens the controls dialog.

## Measured numbers (software SwiftShader, 320×200, capture mode)

- Both scenes boot; 37 (aurora) and 19 (autumn) shader programs compile; 0 WebGL errors.
- Character loaded (7 skinned meshes), walk 100 ticks → 3.3 m displacement, jump +0.75 m.
- Volumetric fog lifts the far band by +19.3 (sum of RGB) and the depth blur reduces
  far-band contrast ×0.78 while near contrast stays ×0.96.
- Autumn at the default profile: 1,071,260 leaf dabs (software path uses foliage 1.35 for
  captures; hardware default keeps 1.75).
- Production build: `dist/index.html` 272.87 kB (gzip 84.16 kB), total `dist/` 11 MB.

No hardware GPU was available. GPU string from `WEBGL_debug_renderer_info` in this
environment reported a software renderer; no 1080p hardware FPS was measured.

## Known limitations

- Ten kits change stroke life/sharpness, lushness, air and grade; they share one brush
  sheet, so per-kit brush sheets and stroke grammars are **PARTIAL**.
- Not implemented: open-world locales beyond the two originals, trail network, swimming,
  rowboat, climbing, wildlife, weather traction, console/gallery, minimap, activities,
  save/load, photo mode export, FACET bench and coverage tool.
- Headless captures of heavy profiles are extremely slow under SwiftShader; visual review
  of the latest pass could not be completed in-model (image viewing unavailable), so the
  newest look is validated numerically and by shader/asset checks, not by eye.
- `art/reference/` is absent; no reference image was seen.
- Patch hosts unavailable; the block recipe has zero controls and none were invented.

## Build & run

```
npm install
npm run dev        # studio + game, rebuilds the game first
npm run build      # builds public/game + single-file dist/
npm run preview
npx tsc --noEmit
node tools/build-game.mjs
node tools/check-ui.mjs      # expects dist on :4173
node tools/check-engine.mjs  # expects game on :8099 (or dev :5173)
node tools/verify-fog.mjs
```
