# Emberholm bench — status (honest)

Requested: `?scene=emberholm` test bench fusing Reference A (storybook house) and
Reference B (planar gouache), zero coverage gaps, full micro-detail, performance and
lifecycle tests (Section 20).

## What exists now
- Nothing of the bench. `src/emberholm/` does not exist, `src/scenes.js` has no
  `emberholm` entry, `tools/coverage.mjs` does not exist.
- The preview build (`npm run preview`, http://127.0.0.1:4173/) boots, the studio
  loads, the embedded game reports ready, and the checks below pass on it.

## Verified on the preview build
| Check | Result |
| --- | --- |
| `vite build` + Painter anchors | PASS (23 shader files, 11 MB dist) |
| Preview serves studio, game, figure GLB | PASS (200 / 200 / 200) |
| Studio smoke (headless Chromium) | PASS — game frame ready, 0 page errors |
| UI suite `tools/check-ui.mjs` | PASS |
| Engine suite `tools/check-engine.mjs` (aurora, autumn) | PASS — 37 / 19 programs, move + jump |

## Not done (NOT IMPLEMENTED)
- Emberholm scene, house stack, yard, bridge, fence, forest, mist, god rays, fireflies,
  water rings, smoke, portrait wing, bust, hoodie figure, rig/presets, panel, photo mode,
  sound, micro-details.
- `tools/coverage.mjs`, gap_ratio measurements, temporal stability, dab counts,
  frame-time measurements on this bench, close-up captures.
- FACET bench (Section 19) — not started.

Nothing above is marked WORKING. A bench with pinholes or missing detail would fail
the brief, so none was shipped as if it were complete.
