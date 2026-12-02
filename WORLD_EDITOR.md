# Oilpaint World Studio

The root preview opens the editor on the current project scene. `?scene=autumn`
or `?scene=aurora` opens a specific scene; `?mode=studio` opens the previous
inspector. The embedded game still uses the upstream walk, camera follow, cloth
and Rapier stack. Files under `vendor/oilpaint/src` are not edited.

## Editing Controls

- Right mouse drag looks around; WASD moves the editor camera, Q/E lowers and
  raises it, Shift accelerates and the wheel changes flight speed. The view
  menu has a top view and a return-to-wanderer option.
- Drag an asset into the view, or double-click it and use the Stamp tool on
  the terrain. Select a placed object by clicking it or in the outliner.
  Translate, rotate and scale are separate tools; the inspector also offers
  scale, yaw, height, object name, focus, duplicate and delete.
- Play enters the original on-foot mode without deleting edits. Solid added
  props use conservative Rapier shapes during play; foliage and small loose
  props are intentionally traversable. Escape returns to editing.
- Ctrl+Z / Ctrl+Shift+Z or the toolbar undo/redo project changes (up to 80
  entries in a session). A slider gesture is coalesced into a history entry.
  Navigation is not an edit.
- The file menu exports/imports validated JSON. The versioned local project
  key stores both scenes separately. The viewport camera icon exports PNG
  without the editor grid, selection or placement cursor.

## Painter And Generation

`src/editor/catalog.json` is the source of truth for editable families and the
placeable asset library. `tools/editor-runtime.js` moves editor objects in the
existing Three scene, uses the game's terrain sampling for mouse placement, and
transfers edited material parameters to a floating-point lookup texture. The
build-time bridge in `tools/editor-injections.mjs` applies them to the existing
brush renderer without replacing the game renderer.

Palette rows control dark/mid/light/accent, strength, seeded spread, incidence,
brush silhouette and motion, width and length, pigment load, wet/dry character,
paper tone, paint relief and watercolor edge. Paint edits affect the selected
family rather than duplicating material instances for every selected object.
Connected birch/wood surfaces use the same seed for trunk and attached limbs.
The chance setting is deterministic until the user changes the seed. Added
objects also have stable per-instance seed data. The shader wash uses spectral
channel absorption (`exp(-absorbance * load)`) inside the material; screen paper
and original multiply glazes are still composed separately. This is not a fluid
simulation or a per-object decal painting tool.

The Generator distributes a chosen asset along the scene's authored paths.
Count, seed, lateral spread and size update a live rule; object ids and picking
remain stable for authored placements. Render limits are 150 manual placements
and 160 active generated placements per scene. Existing world density controls
change stable dab coverage and detail scalars, not the underlying terrain or
every path-mesh parameter. Native mesh or terrain sculpting is not provided.

Loose oversized twig cards caused the splinters seen in the supplied autumn
screenshot. The bridge now builds tapered fork tubes attached to the same
branch path and paints bark patterns on the visible wood surface. The largest
unattached birch cards are omitted; bark wear, lenticels and light are evaluated
on the deformed geometry instead. Existing rendering in both scenes remains
compatible with the old inspector (`?mode=studio`).

## Supplied Reference Folder

Source: `https://github.com/boj841762-ai/gameview/tree/name/ассеты`, commit
`5fc3c13b1ca3e827c10b3b0d38fec9f48667236f`. Inspected file list and contact
sheet: 25 JPEG reference images, no model archives, textures in an editable
source format or ready-to-use 3D meshes. The editor includes 13 independently
authored 3D interpretations inspired by the relevant images (moss logs, fern,
silver birch, fungi, moss rock, candles, snowy spruce, meadow grass, berry shrub,
cairn, broken branch, trail sign and frost shards). Reference images are not
embedded or used as texture maps. Geometry is generated from seed by
`tools/editor-assets.js`; the library previews are original SVG illustrations.

## Verification

Build with `npm run build`; preview with `npm run preview -- --host 0.0.0.0`.
`node tools/check-editor.mjs http://127.0.0.1:4173/` exercises the real WebGL
iframe, not a mocked material connection. Legacy tests use `tools/check-engine.mjs`
and `tools/check-ui.mjs` (the latter at `?mode=studio`). The enclosed setting
state and both GLB files are self-contained. Exact upstream CC0 GLBs are
restored and hash-checked locally by `tools/original-models.mjs` if the original
binary files have been removed. No runtime download is needed.

The live smoke suite passed in SwiftShader: autumn/winter, a paint row's
numerical GPU data, undo/redo, placement, all 13 generated mesh ids, seeded
scatter reproduction, real shader environment toggles, flight controls, play
colliders, mobile width and reload persistence. A small, clean PNG sample is
in `artifacts/editor-clean-sample.png`. The tested production build is about
10.83 MB uncompressed.

SwiftShader uses a lower geometry/pixel budget and a lighter impasto normal
path. This validates functionality, not hardware frame rate. Sustained 60 FPS
on the RTX 2060 Super has not been measured.