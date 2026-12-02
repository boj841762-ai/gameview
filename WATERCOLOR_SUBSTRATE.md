# Watercolor substrate, spine growth and the living-world upgrade

Scope of this pass, and what is verified. Status words follow the project rules:
WORKING needs evidence (a check, a number, or a reproducing script); PARTIAL means built but not
applied everywhere; NOT IMPLEMENTED means not done.

## 1. Pigment model: Beer–Lambert layers (`tools/brush-glsl.js`) — PARTIAL

A dab can now be a watercolor layer instead of an opaque oil stroke:

- `uWatercolor = 1` makes the dab output transmittance `T = pigment ^ load` and composite with
  `MultiplyBlending`. Stacked layers multiply, so yellow over blue gives green and glazes darken.
- `uReveal` (0..1) is the pigment load: 0 is bare paper, 1 is a full wash. It is a continuous state,
  not sprite alpha.
- `uWet` (0..1): wet pigment spreads (lighter, bloomed); dry pigment leaves a darker rim at the edge.
- Coverage is a mix toward white, so the edge fades into the paper without an alpha hole.

Verified: `tools/check-life.mjs` renders yellow then blue through `MultiplyBlending` on the GPU and
reads back `[51, 115, 51]`, which is the expected green (WORKING for the blend model).

Applied to: animals, birds and spine-tree crowns (the new watercolor materials).
NOT applied yet: the rest of the world (forest trunks and leaves, land, props, cabin). Those remain opaque
oil. Moving them is a material-by-material change and is left as the next step.

## 2. Paper and pigment anchoring (`tools/finish-remix.js`) — WORKING (code), not visually reviewed

- Paper: fibre and tooth noise sampled from `gl_FragCoord`, so the sheet stays still on the screen while
  the world moves underneath it. `uPaper` (default 0.6) controls the amount.
- Pigment: the dabs are world-anchored (unchanged), so the paint does not crawl with the camera.

## 3. Wetness and drying — PARTIAL

One shared state drives every watercolor layer (`setWatercolor({reveal, wet})`, `getWatercolor()`).
Wetness starts damp (0.15 to 0.65) and dries over about two minutes of play. It only decreases.

NOT done: per-object wetness and per-object buffers. The state is global, not per object, and there is no
diffusion simulation.

## 4. Spine growth (`tools/spine.js`) — PARTIAL

An object is a path plus a profile:

- `growSpine`: a curve of points grown by forces (start deviation, a region-wide wind, a lean toward
  the light, a personal curl per tree), with a radius profile (root flare, taper) and torsion.
- `growBranches`: child spines that leave a parent at a point, diverging more with height.
- `treeDabs`: bark dabs laid along the spine tangent (following the torsion), lenticels, and crown
  clusters hung on the branch ends.
- `capsulesFromSpine`: a chain of collision spheres, not one cylinder.

Verified (autumn, `tools/check-life.mjs`): 4 trees grown at boot with 65 branches, 2,650 bark dabs,
1,350 crown dabs and 88 capsules.

NOT done: the original forest (about 3,100 trees) still uses the old instanced trunks. Spine trees are
extra birches on the trail margin. The capsules are generated but not wired into Rapier, so the player can
still pass through them. Forest planting with Poisson-disk spacing and density maps is not done.

## 5. Birch bark (`vendor/oilpaint/src/world/forest.js` via `paint-refine.mjs`) — PARTIAL

Birch (kind 1) bark now has dark horizontal lenticel dashes and warm peeled bands, instead of the old
speckle. The shader is compiled and the bark dabs run (verified by the engine suite). I have not been
able to judge the look by eye in this sandbox.

## 6. Animals — PARTIAL

- Per-part brushes: body strokes are long and loaded, head and neck pressed, legs narrow, hooves stippled,
  antlers dry. Each stroke has its own size variation.
- Gait: a stride cycle with per-leg offsets. Walk is a lateral four-beat sequence, trot pairs the diagonals,
  gallop bounds (front pair, then rear pair). A leg is planted while it moves back, then lifts and reaches
  forward in the swing. The body rises twice per stride. Speed sets the gait.
- Behaviour: a close player makes the deer gallop away; a nearby one trots off.

Verified (`tools/check-life.mjs`): gallop lift 0.15 m and forward reach 0.35 m, trot forward reach 0.35 m,
gallop reaches further than walk (0.35 vs 0.24 m), on both scenes.

NOT done: a real skeleton or IK. The body is still a set of stroke templates, so the neck and head remain
blocky. The painted detail is improved but I have not reviewed it visually.

## 7. Birds — PARTIAL

Birds now use the watercolor layer. A wrong brush index (cell 11, outside the 8-cell atlas) was found and
fixed. The bird shape itself is unchanged: five strokes per bird. This does not meet the request for
detailed birds, and it is recorded as remaining work.

## 8. Shadows — PARTIAL

The penumbra now widens as the sun gets lower: the four shadow taps spread further apart, at the same texture
cost. A penumbra that depends on the distance to the occluder is NOT done.

## Remaining work, in order

1. Watercolor on the forest trunks and leaves, the land and the props (migrate the material calls).
2. Per-object wetness and per-object state buffers, plus the reveal transition for placed objects.
3. Wire the spine capsules into Rapier, and grow the forest from spines (not just the trail birches).
4. Proper articulated animals (skeleton or IK) and a detailed bird silhouette.
5. Visual review of every capture on the GPU, which this sandbox cannot do.

## Verification

- `node tools/check-life.mjs http://127.0.0.1:4180`: both scenes, zero WebGL errors, watercolor
  MultiplyBlending, spine counts, gait, GPU multiply compositing (all PASS).
- `node tools/check-engine.mjs` and `node tools/check-ui.mjs`: PASS (no regression).
- `node tools/preview-smoke.mjs`: studio loads, game frame ready, no console errors.
- The visual result has NOT been judged by eye here. Captures must be reviewed on a real GPU.
