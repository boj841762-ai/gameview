# Research notes

Run: `run-20261128T131143Z`. Session start 2026-11-28T13:14:31Z (UTC; sandbox has no
Windows host, so the stated `C:\Users\User\Desktop\oil-paint-remix` path was not
available — work happened in the mounted project folder `/home/user/sandbox`).

## Sources actually consulted

- Hertzmann, "A survey of stroke-based rendering" and the survey hosted at
  Bournemouth eprints, `https://eprints.bournemouth.ac.uk/21093/1/Painterly%20rendering%20techniques.pdf`
  (accessed 2026-11-28). Take-away used here: stroke primitives with per-stroke
  parameters, stroke-level temporal coherence as the hard problem, and
  height-map/bump impasto as a cheap way to light thick paint.
- "Texture Guided Realtime Painterly Rendering of Geometric Models",
  `https://cvit.iiit.ac.in/images/ConferencePapers/2006/shiben06Texture.pdf`
  (accessed 2026-11-28). Take-away: strokes pinned in object space avoid view
  cluttering; large strokes abstract, small strokes carry detail.
- three.js r186 documentation (WebGLRenderTarget `samples`, `DepthTexture`,
  `compileAsync`, GLSL3 materials) — knowledge used directly from the pinned
  `three@0.186.1` sources in `node_modules`, which is more reliable than the web
  docs for exact API shape.
- The project's own code and README (`vendor/oilpaint/README.md`) for the
  painter's contracts: dabs pinned to the world, ground that stays put, distance
  simplification via `minPx/maxPx`, shade baked once from the sun.

## ADOPT / ADAPT / SKIP

| Technique | Decision | Reason |
| --- | --- | --- |
| Per-stroke parameters from a distribution | ADOPT | Cheap; already sampled per instance; gaussian values added in `tools/brush-glsl.js`. |
| Object-space pinned strokes | ADOPT | Already the painter's rule; prevents camera crawling. |
| SDF stroke silhouette with noise-warped edge | ADOPT | Replaces atlas alpha cleanly inside the existing fragment shader; no extra bandwidth. |
| Procedural height + rake lighting | ADOPT | Keeps the original "paint, not PBR" look with zero new textures. |
| Per-plane/paper texture authoring | ADAPT | Code-generated noise instead of texture packs (asset policy). |
| Full 10 independent brush sheets | NOT COMPLETED | Only the shared atlas exists; see FEATURE_MATRIX. |
| Depth-driven fog from depth buffer | ADAPT | Depth 1.0 is sky, so the atmospheric pass uses sight-line length (already available in the finish shader) and excludes sky by construction. |
| Real-time simulation of full wildlife behaviour | SKIP (this session) | Time budget and frame budget; would have been unverified. |
| Post-process bloom | ADOPT | Quarter-res bright pass + two blur passes + additive; optional and gated. |
| DoF via mip/CoC | ADAPT | 8-tap disc blur with depth-weighted radius; far-only, very low cost. |
| 4× photo export | SKIP | Not implemented; reporting it would be dishonest. |
| Full day/night + weather affecting traction | NOT IMPLEMENTED | Only the existing two lighting moods exist. |
| Boat / swimming / climbing | NOT IMPLEMENTED | Existing player stack is walk/run/jump only. |

## Baseline verification

Prompt baseline: 80 files, 11,166,148 bytes, digest
`0206130fc09ca89950d427967e4052b04712f90dfe610ac4af85c828b2890b31`.
Recomputed now over `vendor/oilpaint` (excluding `.git`): **78 files, 7,553,316
bytes, digest `b3bc8959ca0e39e16c35203c44e348b429a6bdea9ca6ccb234d26a13b2d7df96`.**
This is a **mismatch**. Cause: character GLBs had to be re-fetched from the
GitHub mirror (they were absent at session start in this environment) and their
placement/set differs from the prompt's snapshot; `.git` history (and therefore
commit `372ddfb…`) is not present in the mounted folder. The upstream mirror was
cloned twice during the session and its `src/`, `lib/` trees were used to restore
missing assets. No baseline Git tag could be created because the folder is not a
Git repository. This is recorded rather than hidden.

## Honest statement on references and hosts

`art/reference/` is **absent**, so no reference illustration was viewed. Both
hero directions were treated as written specs only. Patch hosts remained
unavailable during this session (previously 402/502); the block's checked-in
recipe has zero controls and no invented controls were added.

## Committed ranked feature list (what this session actually did)

1. New stroke engine (7-gon, SDF, gaussian per-type parameters, dry brush, grain, impasto).
2. Shared soft per-object shade reads (leaves, bark, grass, pines, snow) and a smaller sun.
3. Volumetric sight-line fog, far-only softness, depth lift/darkening, bloom, grain, vignette.
4. Full colour grade panel (exposure, brightness, contrast, saturation, warmth, tint, shadows,
   highlights, split tone) and ten selectable paint kits (PARTIAL: shared brush sheet).
5. World relief, extended ground LOD, far-detail foliage, lushness.
6. Honest documentation and reproducible checks; everything else listed as not implemented.
