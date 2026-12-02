# FACET plan (not implemented)

The Section 19 FACET planar-gouache bench was **not built** in this session. There is
no `src/facet/**`, no `?scene=facet`, no `tools/coverage.mjs`, and no coverage
numbers. Any claim of a green coverage run would be false.

## What exists that a future pass can reuse

- `tools/brush-glsl.js` already draws strokes through a noise-warped SDF with
  thresholded alpha — a natural base for hard-edged marks.
- `tools/finish-remix.js` already owns grade, canvas, grain and depth.
- `tools/paint-refine.mjs` is the single build-time patch point, with loud anchor
  failures and a GLSL-vs-JS guard (`config.` leak detection).
- Both palettes' anchor colours are recorded in the brief; no reference art exists
  in the repo, so nothing was copied.

## Porting plan (unstarted)

1. Add `src/facet/{main.js,palettes.js,brush.js,kit.js}` and register
   `?scene=facet` in `src/scenes.js` without touching the default scene.
2. Non-indexed geometry + flat normals for the stage objects; coarse tessellation.
3. Quantized bands in `makeDab`, stable per-plane jitter seeded by plane id.
4. Hard-edge brush variant: no soft falloff, no dry-brush holes, alpha exactly 0/1.
5. Coverage defence: opaque quantized underpainting into the same target, dab spacing
   ≤ 0.6 × size, LOD sizes that still tile, silhouette ×1.15.
6. `tools/coverage.mjs`: sentinel magenta clear, object mask, orbit/dolly/strafe under
   `?capture`, gap ratio per object/distance/frame; acceptance 0.0000 with
   underpainting ON and a separate OFF number.
7. Panel with bands, facet density, jitter, mark shape, overlap, underpainting, ink,
   grain, impasto, palette, light rig, LOD preview, debug view, coverage run, PNG,
   A/B.
8. Only after a green coverage script: mark the kit WORKING, capture
   `shots/facet-graphite.png` and `shots/facet-hoodie.png`.

Do not mark this kit working before the coverage script is green.
