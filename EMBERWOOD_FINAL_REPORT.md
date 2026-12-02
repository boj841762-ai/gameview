# Emberwood final report

Run `run-20261128T131143Z`. This session continued a paint remix of the MIT/CC0
Patch block `blendi/oil-paint` (GitHub mirror, baseline `372ddfb…`). It did **not**
produce the full open-world game described in the brief. What follows is exactly
what exists, what was verified, and what does not.

## What was built

- A new stroke rendering engine inside the original painter: every dab is an
  irregular 7-point polygon, drawn via a noise-warped SDF silhouette with
  gaussian-sampled per-brush-type parameters (tip, bend, grain, dryness, fade),
  dry-brush bristle gaps, procedural impasto height and stable seeded colour.
- Eight brush types replace the eight atlas cells; sky and snow use a wet gain.
- Soft per-object shade reads (four taps) for leaves, bark, grass, pines and snow;
  a smaller, tighter autumn sun.
- A full canvas pass: far-only depth softness, sun shafts, 16-step sight-line
  volumetric fog lit by the sun/moon, quarter-res bloom, canvas weave, highlight
  roll-off, varnish, colour grade (exposure, brightness, contrast, saturation,
  warmth, tint, shadows, highlights, split toning), depth layers, film grain and
  vignette.
- Land relief and extended ground LOD; finer and farther-reaching foliage.
- Studio UI: 3 presets, a 10-kit selector (Ember, Honey, Frost, Gouache, Knife,
  Dry brush, Ink wash, Nocturne, Salt marsh, Vermilion), and grouped controls for
  brush, foliage, air/depth, colour/light and performance.

## What works (verified)

- `npm run build` succeeds and ships 11 MB including the character models.
- Both original scenes boot through the production build: aurora 37 shader
  programs, autumn 19, no browser errors, character loads, walking and jumping work.
- Studio UI suite passes (presets, sliders, apply/persist, pause/resume, comparison,
  scene switch, dialogs, immersive mode, reset, mobile controls, no overflow).
- Fog and depth-of-field effects measured: far band +19.3 brightness, far contrast
  ×0.78 vs near ×0.96, i.e. blur is distance-selective.

## What is partial or missing

- Ten kits are parameter+grade kits sharing one brush sheet; per-kit sheets and
  stroke grammars are not built.
- No new locales, trail network, settlements, boat, swimming, climbing, wildlife,
  weather, day/night, console, gallery, map, activities, save/load, photo mode or
  audio.
- No `art/reference/` folder; no hero reproductions and no reference images seen.
- No FACET bench and no `tools/coverage.mjs`.
- No `?base=1` runtime bypass; the pristine upstream files remain on disk.
- The visual review of the newest pass could not be completed: image viewing was
  unavailable and software-WebGL captures of heavy profiles are extremely slow.

## Known bugs / constraints

- Model GLBs disappear from this environment between sessions; they are now copied
  to `tools/models/` and restored by the build.
- `tools/build-game.mjs` throws if any original code anchor changes, by design.
- Headless Chromium needs `npx playwright install-deps chromium` after a rebuild of
  the cache; without it, every suite fails to launch.
- The Patch API/git hosts were unavailable, the block recipe declares zero controls,
  and none were invented.

## Controls

Studio and game controls are listed in DEVELOPMENT.md.

## Metrics

## EMBERWOOD Browser Session Metrics
Project: browser three.js WebGL2 painterly remix of blendi/oil-paint
Run/session identifier: run-20261128T131143Z
Working-directory full path: /home/user/sandbox (the prompt's Windows path was not present)
Baseline commit and manifest digest (re-verified): commit unavailable (no Git repo); 78 files / 7,553,316 bytes / `b3bc8959ca0e39e16c35203c44e348b429a6bdea9ca6ccb234d26a13b2d7df96` — MISMATCH vs prompt baseline `0206130f…`
Start timestamp and timezone: 2026-11-28T13:14:31Z UTC
End timestamp and timezone: 2026-11-28T13:14:31Z UTC (recorded file; session work continued afterward)
Elapsed wall-clock time (HH:MM:SS): unavailable — timestamps were written together and later work is not instrumented
Elapsed minutes: unavailable
Known pauses / resumed segments: multiple dependency/browser reinstall pauses; not individually instrumented
Requested model: not exposed to this agent
Actual model identifier(s): unavailable from the accessible runtime
Input tokens (state whether uncached or inclusive): unavailable
Cache-read tokens: unavailable
Cache-write tokens: unavailable
Output tokens: unavailable
Thinking/reasoning tokens (included / separate / unavailable): unavailable
Deduplicated total tokens: unavailable
Usage source and observation cutoff: Exact token usage unavailable from the accessible runtime
Unmeasured work / limitations: entire session; no host usage metadata or permitted local usage log was accessible
Token-only API-equivalent cost (USD): unavailable
Official pricing source, verification date and tier: not applied — usage and model identity unavailable
Rates and formula used: none
Measured / estimated / unavailable, with reasons: unavailable; no token counters or model identity were exposed
Runtime verified: node v20.20.2 / npm 10.8.2 / vite 7.3.7 / three 0.186.1 / playwright-core 1.65.1
GPU string reported by WEBGL_debug_renderer_info: software rasterizer (SwiftShader), not a hardware GPU
Measured frame time and FPS per locale (1080p, high and low): unavailable on hardware; software captures are not representative
Locales shipped / kits shipped / trail kilometres authored: 2 original locales / 10 partial kits / 0 new km of authored trail
Dist build size (MB) and cold time-to-first-stroke: 11 MB; cold timing not measured
Blockers still open (Patch host status, headless capture, audio, etc.): Patch API 402 / git 502, no reference art, no hardware GPU, no headless visual review of the latest pass

## Honest conclusion

The paint engine work is real and verified; the open-world game, kits-with-sheets,
wildlife, water/boat, console, activities, FACET bench and the required coverage
proof are not delivered in this session.
