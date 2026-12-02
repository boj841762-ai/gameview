# Feature matrix

Only WORKING means verified in this session. Evidence is a script/capture path or a
measured number. Nothing decorative is listed as working.

| Feature | Status | Evidence | Notes |
| --- | --- | --- | --- |
| Original aurora scene boots and is walkable | WORKING | `node tools/check-engine.mjs` → PASS aurora, 37 programs, 0 errors | Physics move 3.3 m/60 ticks, jump +0.75 m |
| Original autumn scene boots and is walkable | WORKING | same → PASS autumn, 19 programs | Character 7 meshes |
| Production build | WORKING | `npm run build`, `dist/` 11 MB, index 272.87 kB gz 84.16 kB | Models copied by build script |
| Studio UI, presets, grade sliders, pause, comparison, mobile | WORKING | `tools/check-ui.mjs` PASS | Runs against `npm run preview` |
| New polygon/SDF brush engine | WORKING | `tools/brush-glsl.js` + build patch; shader compile clean in both scenes | 7-gon, gaussian per-type params, dry brush, grain |
| Per-object soft shadows | PARTIAL | 4-tap `sunSoftAt`/`moonSoftAt` in build patch; shader compiles | Not visually reviewed (headless only) |
| Volumetric fog / far softness / depth layers | WORKING (measured) | `tools/verify-fog.mjs`: far +19.3, far contrast ×0.78, near ×0.96 | Software GPU |
| Bloom / grain / vignette | PARTIAL | Implemented in `tools/finish-remix.js`, no crash | Not visually reviewed; disabled on CPU fallback |
| Full colour grade panel | WORKING | UI test asserts exposure/sliders ship to iframe | Software render |
| 10 kits selectable | PARTIAL | `KITS` in studio, selects parameters+grade | Shared brush sheet; not 10 distinct brush sheets |
| World relief + lushness + extended ground LOD | WORKING (code) | Build anchors green, scenes boot | Visual pass not reviewed by eye |
| Hero A / Hero B photo spots | NOT IMPLEMENTED | — | No `art/reference/` available |
| Locales ×5, ≥5 km trails, 2 km route | NOT IMPLEMENTED | — | Only original two scenes |
| Swimming, rowboat, climbing | NOT IMPLEMENTED | — | Walk/run/jump only |
| Wildlife and ambient life | NOT IMPLEMENTED | — | Existing leaves/drift only |
| Day/night cycle, weather with traction | NOT IMPLEMENTED | — | Two fixed moods |
| Console / gallery / benchmark (Section 8) | NOT IMPLEMENTED | — | Studio UI only |
| Activities, minimap, save/load, photo mode | NOT IMPLEMENTED | — | — |
| FACET bench + `tools/coverage.mjs` | NOT IMPLEMENTED | — | Sub-project 19 not started |
| `?base=1` / `?look=0` pristine fallback | NOT IMPLEMENTED | — | Pristine files remain in `vendor/`, but no runtime switch |
| Audio | NOT IMPLEMENTED | — | — |
| Context-loss recovery / soak test | NOT IMPLEMENTED | — | Existing error message only |

## Watercolor, spine growth and living-world upgrade (see WATERCOLOR_SUBSTRATE.md)

| Feature | Status | Evidence | Notes |
| --- | --- | --- | --- |
| Beer–Lambert multiply compositing (watercolor layer model) | WORKING | `tools/check-life.mjs` GPU readback: yellow over blue = [51,115,51] | Blend model only; visual look not reviewed |
| Watercolor on animals and birds | WORKING | check-life: MultiplyBlending layers present on both scenes | Other objects still opaque oil |
| Watercolor on forest, land, props | NOT IMPLEMENTED | — | Next migration step |
| Paper grain fixed to screen | WORKING (code) | check-life: paper uniform set; finish pass compiles | Not visually reviewed |
| Wetness states (wet/damp/dry) | PARTIAL | `setWatercolor`/`getWatercolor`, drying over ~2 min | Global, not per object |
| Per-object watercolor buffers | NOT IMPLEMENTED | — | — |
| Spine-grown trees (curve + profile + branches) | PARTIAL | check-life: 4 trees, 65 branches, 2650 bark, 1350 crown dabs | Extra trail birches; forest still old trunks |
| Collision capsules from spines | PARTIAL | check-life: 88 capsules generated | Not wired into Rapier |
| Birch bark: lenticels and peeled bands | PARTIAL | paint-refine anchor OK; engine suite PASS | Not visually reviewed |
| Animal gait (walk / trot / gallop, per-leg phase) | WORKING | check-life: gallop lift 0.15 m, reach 0.35 m; gallop > walk | Stroke templates, no skeleton/IK |
| Per-part animal brushes and size variation | PARTIAL | check-engine: animals present, 0 errors | Not visually reviewed |
| Detailed birds | NOT IMPLEMENTED | — | Same five-stroke shape; only the material changed |
| Penumbra widening with low sun | PARTIAL | build anchor OK; shader compiles | No distance-based penumbra |

## World Studio Editor

| Feature | Status | Evidence | Notes |
| --- | --- | --- | --- |
| Real-time editor on autumn and aurora | WORKING | `node tools/check-editor.mjs http://127.0.0.1:4173/` | Live game framebuffer, not a substitute renderer |
| Fly camera, asset placement and playable set dressing | WORKING | Editor test measures camera movement, viewport ray placement and Rapier collider activation | Colliders for selected solid asset classes |
| Family palettes, brush parameters, wash and weather | WORKING | Editor suite checks actual material lookup values and fog, time and weather uniforms | Pigment absorption in shader; not fluid simulation |
| Deterministic scene scatter and history | WORKING | Editor suite compares placements after undo and redo | 160 active generated instances, 150 manual placements, 80 history entries |
| Export and restore project | WORKING | Real JSON download and both scenes restored after reload | Local storage and explicit JSON import/export |
| Procedural equivalents inspired by supplied references | WORKING | Editor test creates all 13 mesh assets | Source folder contains JPEGs only |
| Branch silhouette fix | WORKING | `tools/editor-injections.mjs`; autumn render in `artifacts/editor-live.jpg` | Connected tapered geometry replaces overlong free branch cards |
| Hardware frame-rate verification | NOT IMPLEMENTED | No RTX device available | SwiftShader QA is functional only |
