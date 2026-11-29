# Oilpaint Studio Remix — 128 Brush Variants, 3D Paint Layers & Living World

The complete original repository is preserved untouched in `vendor/oilpaint`
(source commit `372ddfb96374bdd5f9289e190a3e05c5fec71199`, Patch block `blendi/oil-paint` v1.1.3).
The Patch git host and API were unavailable, and the block's checked-in recipe declares zero controls;
no undocumented Patch controls are invented.

## What was built in this upgrade

### 1. 128-Variant Procedural Brush Engine & Zero-Spike Silhouette Containment (`tools/brush-glsl.js`, `dabs.js`)
- **128 procedural stroke variants** (`16 shape archetypes × 8 dynamic 3D motion/texture modes`):
  filbert, chiseled flat, palette knife, tapered sable, dry scumble, hooked crescent, S-ribbon,
  stippled press, forked fan, beveled block, almond leaf, feather flick, impasto ridge, rag wash,
  spear blade, cross-hatched double stroke — each paired with 8 motion/shimmer behaviors.
- **Zero hedgehog spikes (`uContain`)**: clamped Gaussian size distributions (`[-2, 2]`),
  clean 8-vertex hull, surface-tangent lying (`d.lie = 1.0`) on structured surfaces, grazing-angle
  silhouette compression, and reduced lift so strokes never poke past an object's 3D silhouette.

### 2. Configurable 3D Multi-Layer Paint Shading
- **Layer 1 (Shadow Under-Glaze)**: deep cool chromatic glaze in crevices and shaded undersides.
- **Layer 2 (Sculptural Body Midtone)**: rich chroma enhancement and warm/cool shift across the light terminator.
- **Layer 3 (Impasto Highlight & 3D Rim Light)**: thick sunlit/moonlit impasto ridges + Fresnel rim light.
- **Multi-pigment color variety**: third chromatic pigment glaze per stroke + weather & time-of-day harmony tint.

### 3. Character Sculpting Overhaul (`figure.js`, `pins.js`)
- **No more clay/soap underpainting**: `PAINT_FRAG` upgraded with directional oil-weave texture,
  impasto micro-ridges, 3D rim light, and multi-layer shading.
- **Gapless Hat**: ~1,575 surface-hugging strokes (`d.lie = 1.0`) sampled directly along every
  segment of the exact `LatheGeometry` profile (crown, woven burgundy/leather hatband, full brim & underside).
- **Woven Cloak**: 4× denser 2×2 bilinearly-interpolated surface-hugging strokes (`936` dabs) with
  tailored hem border embroidery — ripples naturally with the physics cloth without spiky edges.
- **Body/Clothes/Boots/Hair**: ~2,865 barycentric-interior surface-hugging pins (`d.lie = 1.0`).

### 4. Living World, Trailside Decorations & Unusual Structures (`tools/world-life.js`)
Present on **both** Autumn wood and Aurora ridge:
- **4 Trailside Log Archways** spanning overhead along trail bends, with hanging moss/snow and warm glowing lanterns.
- **Fallen Mossy / Snow-Draped Logs** with broken branch stubs and mushroom/frost clusters.
- **Scattered Fallen Branches, Stone Cairns, Waypost Lanterns & Lush 3-Layer Berry Bushes**.
- **Articulated Animated Wildlife**: roaming grazing/alert/trotting forest deer (Autumn) and
  arctic foxes (Aurora), plus flocking animated birds overhead.
- **Micro-Particles & Starry Skies**: drifting fireflies / golden pollen, Autumn 2,200-star night sky
  with moon, and live weather rain/snow streaks.

### 5. Real-Time Day/Night Cycle & Weather Palettes
- Live 00:00–24:00 Time of Day slider + quick Dawn/Day/Sunset/Night buttons + automatic Day/Night cycle.
- Live Weather selector (`clear`, `mist`, `overcast`, `rain`, `storm`) updating lighting, palette tint,
  wet impasto sheen, wind speed, volumetric fog, and precipitation without reloading the iframe.

## Build & Verification
- `npx tsc --noEmit` — typecheck
- `npm run build` — builds `public/game` (via `tools/build-game.mjs`) and production `dist/`
- `node tools/check-ui.mjs http://127.0.0.1:4173/` — studio UI, live sync, presets, mobile layout
- `node tools/check-engine.mjs http://127.0.0.1:4173` — both scenes, WebGL2 shader compilation,
  character dab counts, decorations, wildlife, day/night transitions, and walk/jump physics.

Hardware 60 FPS on RTX 2060 Super still requires testing on that GPU (this sandbox runs software SwiftShader).
