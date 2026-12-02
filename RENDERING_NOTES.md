# Paint Rendering

The game is built from `vendor/oilpaint` by `tools/build-game.mjs`. The fixes live in the remix layer, so the upstream source and original models remain available for comparison. `npm run dev` rebuilds the iframe game before starting the editor; `npm run build` produces the editor and game in `dist/`.

## Autumn

- Main forest limbs use the opaque, depth-writing bark geometry with a separate reflected-light term for the branches. Bark and branches no longer depend on the depth of a camera-facing card.
- The extra procedural birches use the same tapered paths for their bark surfaces and their crown placement. Their default oil-rendered foliage writes depth; the editor's material treatments still work on the bark and foliage.

## Aurora

- Snow and tracks follow the terrain height field. Pine paint is pinned to the same tiered mesh that supplies its outline. Cabin surfaces, the character, log decor, water bands and distant ranges also have explicit paint receivers.
- Underpaint writes a receiver ID to the stencil buffer in the existing scene pass. A supported dab tests that ID and still obeys depth for solid geometry. The far scenery keeps its original fixed order and uses distinct IDs for its bands and ranges.
- Width, length, density and brush motion are applied before checking the final physical footprint. Grazing-angle widening is kept on water, where the stencil still clips it to the water band. Snow in the air, smoke and aurora are free effects rather than paint on a solid. They keep their own authored footprints and are not clipped to objects.
- **Volumetric snow.** Ground strokes carry per-cell height variation from a drift-noise field, so the surface reads as layered pillows rather than a flat texture; a view-dependent moon glint is baked into the second pigment, and the post pass adds animated frost sparkle on up-facing snow (Aurora only). Snow load on pines is distributed as extra soft pillows and needle fans over the branch skeleton.
- **Branch-skeleton pines.** The pine receiver is no longer a smooth cone: its radius is modulated by whorled branch shelves, azimuthal lobes and a wind-pressed side, and the underpainting shades horizontal branch shelves with snow only on their tops. Extra volumetric snow/needle clusters are scattered over the same scalloped envelope.
- **Far plane.** Distant ranges are three-step sloped foothill walls with elevation-banded underpainting; crest strokes brighten toward the skyline and gullies darken, with free-form mineral/puff shapes at distance-scaled sizes.

## Object Lab (Hello Neighbor style)

Placed assets support per-object proportion height, pitch and roll, material tint, collision/physics toggle, behaviour (static, spin, bob, sway, glowing pulse) and self-glow intensity. Behaviours animate in both editor and play modes; collision choices feed the Rapier colliders in play mode.

## Emberholm (new scene)

`?scene=emberholm` — a storybook timber house with a crimson gable roof, glowing windows, chimney, fence, flower boxes and a stepping-stone path in the golden-hour forest, on the same full-size trail world as Autumn. It is selectable in the editor's scene switcher alongside Autumn and Aurora.

## Performance

- Static stroke tiles and terrain tiles outside the camera are not submitted. Bounds are expanded for wind, live brush edits and minimum projected stroke size where applicable.
- Ground rings do not submit cells that can never contribute to their active disk. Surviving cells retain their IDs, seeds, spacing and LOD transitions. Convex brush hulls retain their outline with two fewer triangles each in the normal-quality path.
- Offscreen and empty strokes skip unnecessary lighting or fragment work. The unused brush atlas is no longer generated in the remix. Full-resolution canvas, MSAA, fog sampling and paint layers are not reduced by these optimizations.
- Adaptive rendering is opt-in for new projects. Previously saved settings and the separate software-WebGL preview mode are respected.

## Checks

```sh
npm run build
npx tsc --noEmit
node tools/check-paint-bounds.mjs
node tools/verify-fix.mjs final dist/game preview
```

The browser check captures matched views, exercises close and distant cameras, maximum-width knife and blade profiles, tests walk and wheel inputs, and checks stencil/depth behavior with 1 and 4 samples in WebGL2. For before/after measurements, build the original revision separately and pass its `public/game` directory to `tools/verify-fix.mjs before`. Set `PAINT_VIEWS` to a comma-separated subset and `PAINT_SIZE` to `widthxheight` to shorten a run. Capture images and draw statistics are written to `artifacts/paint-regression/`.

SwiftShader timings are useful for regression checks but do not predict FPS on a physical GPU. Compare submitted triangle counts at the same view, render size and preview mode, and profile production FPS on the target device.

At 480 x 270 with the same software preview settings, the final build submitted 23.0% fewer triangles for the Autumn canopy, 23.9% fewer on the Autumn path, and 25.1%, 28.1%, and 38.4% fewer in Aurora's pines, ridge and cabin views respectively. Tiling trades more draw calls for less submitted geometry. These figures measure geometric work, not frame rate.