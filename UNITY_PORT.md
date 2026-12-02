# Unity / Unreal port — honest delivery record

## Decision

The user requested a full port to **Unity or Unreal Engine**. This delivery chooses **Unity 2022.3 LTS / Built-in Render Pipeline** because it can be expressed as a self-contained C# + ShaderLab source project with no external packages. An Unreal C++ port is **NOT IMPLEMENTED**.

## Delivered

`unity-port/OilpaintUnity/` is a complete Unity **source project** and `public/OilpaintUnity.zip` is its distributable archive. The web app exposes it at `?mode=unity` and links to the download from the editor's project menu.

Included:

- four procedural scenes: Autumn, Aurora, Foxhollow, Facet;
- 24-form SDF brush shader, impasto height, anisotropic oil sheen, notan bands, blue-noise dither, palette-locked variation;
- procedural ground, sky, aurora, distant faceted ranges, curved-spine trees, snowy conifers, cabin, fences, snowman, rocks, stepping stones and water ripples;
- dynamic footprint/ripple decals, wind-driven dabs, snow accumulation by surface normal;
- interactive doors, shutters, lantern, campfire, rowboat, bucket and rope;
- CharacterController movement, first/third person, wheel zoom, interaction raycast;
- Unity `AudioClip` synthesis for wind, water, fire, foliage, birds, seven footstep surfaces, creaks and splashes; global mute;
- custom `OnRenderImage` post pass with CAS-like sharpening, halation, filmic tone mapping, depth fog, colour grade, grain, vignette and Bodycam optics;
- URL query compatibility and an Editor bootstrap generator that creates the build scene, Resources material assets and Always Included Shaders automatically;
- live HUD sliders for brush, lighting, post and Bodycam controls.

## Verification performed in this sandbox

- `npm run build` — PASS for the browser shell and the downloadable archive.
- `npx tsc --noEmit` — PASS for React/TypeScript changes.
- C# / ShaderLab brace and block sanity check — PASS (static check only).
- Archive existence and contents — PASS.
- Browser WebGL runtime — unchanged and still built by `tools/build-game.mjs`.

## Not verified / honest limitations

- Unity Editor is **not installed** in this sandbox. No Unity compilation, Play Mode test, WebGL build, Standalone build, FPS measurement, coverage measurement, silhouette-stability measurement or audio-probe measurement was performed.
- Unreal Engine is **not installed**. No `.uproject`, C++ module, Blueprint or cooked content exists.
- The source port is therefore **WORKING as a source deliverable**, not as a compiled Unity/Unreal binary. A compiled build requires opening `OilpaintUnity` in Unity Hub and using Build Settings.
- Browser-specific features are adapted, not bit-identical: Rapier → CharacterController/colliders, WebGL stencil masks → solid underpainting + depth testing, froxel 3D texture → analytic sight-line fog, planar reflection RT → procedural water dabs, WebAudio graph → AudioClip sources.
- No downloaded textures, models, audio samples or package-store assets were added. The browser project's CC0 GLBs remain the only binary assets in the web build.

## Why no "100× graphics" claim

The custom shaders and procedural lighting are present, but no measured before/after frame or visual metric was collected in Unity. Any subjective "100×" improvement would be an unsupported claim and is deliberately omitted.
