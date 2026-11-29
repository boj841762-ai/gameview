import { dabGeometry } from "__DABS_PATH__";

const query = new URLSearchParams(location.search);
const number = (key, fallback, min, max) => {
  const value = Number(query.get(key) ?? fallback);
  return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
};
const choice = (key, allowed, fallback) => {
  const v = query.get(key);
  return v && allowed.includes(v) ? v : fallback;
};

const isAutumn = query.get("scene") === "autumn";

// Quality of every stroke, 3D paint layers, world life, day/night, weather & grade.
export const config = {
  // Brush & paint
  harmony: number("harmony", 0.68, 0, 1),
  clarity: number("clarity", 0.78, 0, 1),
  impasto: number("impasto", 1.18, 0.7, 1.6),
  ground: number("ground", 1.32, 1, 1.55),
  life: number("life", 62, 0, 100),
  contain: number("contain", 92, 0, 100),
  colorVariety: number("colorVariety", 68, 0, 100),

  // 3D multi-layer shading (1..3 layers driven by light on each object)
  paintLayers: number("paintLayers", 3, 1, 3),
  shadowLayer: number("shadowLayer", 64, 0, 100),
  midLayer: number("midLayer", 72, 0, 100),
  rimLayer: number("rimLayer", 66, 0, 100),

  // Asset & world detail
  foliage: number("foliage", 1.75, 1, 2.6),
  grass: number("grass", 1.75, 1, 2.4),
  birch: number("birch", 1.8, 1, 2.4),
  snow: number("snow", 1.65, 1, 2.4),
  lushness: number("lushness", 1.3, 1, 2),
  relief: number("relief", 1.32, 1, 2),
  character: number("character", 1.5, 1, 2),
  decor: number("decor", 1.35, 0, 2),
  wildlife: number("wildlife", 1.35, 0, 2),

  // Time of day & weather
  timeOfDay: number("timeOfDay", isAutumn ? 15.6 : 23.0, 0, 24),
  dayCycle: query.get("dayCycle") === "1" || query.get("dayCycle") === "true",
  weather: choice("weather", ["clear", "mist", "overcast", "rain", "storm"], isAutumn ? "clear" : "clear"),

  // Atmosphere & post
  volumetric: number("volumetric", 0.65, 0, 1),
  atmosphere: number("atmosphere", 1.2, 1, 2.2),
  softness: number("softness", 0.42, 0, 1),
  depth: number("depth", 52, 0, 100),
  bloom: number("bloom", 26, 0, 100),
  grain: number("grain", 20, 0, 100),
  vignette: number("vignette", 28, 0, 100),
  split: number("split", 44, 0, 100),

  // Full color grade (50 = neutral)
  exposure: number("exposure", 52, 0, 100),
  bright: number("bright", 51, 0, 100),
  contrast: number("contrast", 55, 0, 100),
  sat: number("sat", 58, 0, 100),
  warm: number("warm", 56, 0, 100),
  tint: number("tint", 50, 0, 100),
  shadows: number("shadows", 53, 0, 100),
  highs: number("highs", 55, 0, 100),
};

export const detailGeometry = dabGeometry;

export function useSoftwarePreview(enabled) {
  if (!enabled) return;
  // CPU WebGL only: keep the brush engine, 3D layers, fog, wildlife & grade,
  // but ease heavy per-frame polygon counts so headless checks stay fast.
  config.ground = 1;
  config.foliage = 1;
  config.grass = 1;
  config.birch = 1;
  config.snow = 1;
  config.lushness = 1;
  config.character = 1.1;
  config.decor = Math.min(config.decor, 0.75);
  config.wildlife = Math.min(config.wildlife, 0.75);
  config.bloom = 0;
  config.grain = Math.min(config.grain, 12);
}

/** Applies every real-time shader uniform from config (or incoming live studio params). */
export function syncLiveUniforms(shared, c, softwareGPU = false) {
  if (!shared) return;
  if (shared.uHarmony) shared.uHarmony.value = c.harmony;
  if (shared.uClarity) shared.uClarity.value = c.clarity;
  if (shared.uImpastoGain) shared.uImpastoGain.value = c.impasto;
  if (shared.uLife) shared.uLife.value = c.life / 100;
  if (shared.uContainStrength) shared.uContainStrength.value = c.contain / 100;
  if (shared.uColorVariety) shared.uColorVariety.value = c.colorVariety / 100;
  if (shared.uPaintLayers) shared.uPaintLayers.value = c.paintLayers;
  if (shared.uShadowLayer) shared.uShadowLayer.value = c.shadowLayer / 100;
  if (shared.uMidLayer) shared.uMidLayer.value = c.midLayer / 100;
  if (shared.uRimLayer) shared.uRimLayer.value = c.rimLayer / 100;
  if (shared.uFoliage) shared.uFoliage.value = softwareGPU ? 1 : c.foliage;
  if (shared.uGrass) shared.uGrass.value = softwareGPU ? 1 : c.grass;
  if (shared.uBirch) shared.uBirch.value = softwareGPU ? 1 : c.birch;
  if (shared.uAtmosphere) shared.uAtmosphere.value = c.atmosphere;
  if (shared.uSoftness) shared.uSoftness.value = c.softness;
  if (shared.uVolumetric) shared.uVolumetric.value = softwareGPU ? Math.min(c.volumetric, 0.5) : c.volumetric;
  if (shared.uBloomIntensity) shared.uBloomIntensity.value = softwareGPU ? 0 : c.bloom / 100;
  if (shared.uDepthGrade) shared.uDepthGrade.value = c.depth / 100;
  if (shared.uGrainAmt) shared.uGrainAmt.value = (softwareGPU ? Math.min(c.grain, 12) : c.grain) / 100;
  if (shared.uVignette) shared.uVignette.value = c.vignette / 100;
  if (shared.uSplitTone) shared.uSplitTone.value = c.split / 100;
  if (shared.uExposure) shared.uExposure.value = (c.exposure - 50) / 100;
  if (shared.uBrightness) shared.uBrightness.value = (c.bright - 50) / 500;
  if (shared.uContrast) shared.uContrast.value = 0.75 + c.contrast / 200;
  if (shared.uSaturation) shared.uSaturation.value = 0.6 + (c.sat / 100) * 0.9;
  if (shared.uWarmth) shared.uWarmth.value = (c.warm - 50) / 50;
  if (shared.uTint) shared.uTint.value = (c.tint - 50) / 50;
  if (shared.uShadows) shared.uShadows.value = (c.shadows - 50) / 400;
  if (shared.uHighlights) shared.uHighlights.value = (c.highs - 50) / 400;
}
