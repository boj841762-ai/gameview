// Every knob of the picture: the colour grade (the game's palette), light and air, the paint, the finish.
export interface Settings {
  // palette / gamma
  exposure: number;
  brightness: number;
  contrast: number;
  highlights: number;
  shadows: number;
  saturation: number;
  vibrance: number;
  warmth: number;
  tint: number;
  hue: number;
  gamma: number;
  coolShadows: number;
  warmLights: number;
  // light and air
  shadowStrength: number;
  shadowSoft: number;
  sunSize: number;
  rays: number;
  fog: number;
  aerial: number;
  fgDark: number;
  wind: number;
  // paint
  impasto: number;
  density: number;
  dabScale: number;
  seed: number;
  // finish
  bloom: number;
  bloomThreshold: number;
  bloomRadius: number;
  grain: number;
  canvas: number;
  vignette: number;
  renderScale: number;
  // mood colours
  hazeCol: string;
  hazeSunCol: string;
  skyTop: string;
  skyHor: string;
  sunCol: string;
}

export const DEFAULTS: Settings = {
  exposure: -0.12, brightness: 0, contrast: 1.12, highlights: -0.25, shadows: 0.15, saturation: 1.12, vibrance: 0.2,
  warmth: 0.1, tint: 0, hue: 0, gamma: 1.0, coolShadows: 0.55, warmLights: 0.5,
  shadowStrength: 0.9, shadowSoft: 1.8, sunSize: 0.016, rays: 0.6, fog: 1.0, aerial: 1.0, fgDark: 0.66, wind: 1.0,
  impasto: 1.0, density: 1.0, dabScale: 1.0, seed: 0,
  bloom: 0.5, bloomThreshold: 0.92, bloomRadius: 1.0, grain: 0.05, canvas: 0.7, vignette: 0.45, renderScale: 1,
  hazeCol: '#9a95d0', hazeSunCol: '#f6c870', skyTop: '#7d84d0', skyHor: '#e9cf8e', sunCol: '#ffd98a',
};

export interface Preset { id: string; name: string; note: string; values: Partial<Settings> }

export const PRESETS: Preset[] = [
  { id: 'gold', name: 'Золотой лес', note: 'баланс трёх референсов', values: { ...DEFAULTS } },
  {
    id: 'birch', name: 'Берёзовый жар', note: 'раскалённая оранжевая роща',
    values: {
      exposure: 0.0, contrast: 1.16, saturation: 1.38, vibrance: 0.35, warmth: 0.34, tint: 0.06, coolShadows: 0.35, warmLights: 0.75,
      highlights: -0.05, shadows: 0.2, bloom: 0.8, fog: 1.25, aerial: 1.0, fgDark: 0.72, vignette: 0.4,
      hazeCol: '#ff9a55', hazeSunCol: '#ffcf5e', skyTop: '#ffae66', skyHor: '#ffd37a', sunCol: '#ffc65a',
    },
  },
  {
    id: 'amber', name: 'Янтарный туман', note: 'жёлтый контражур, силуэты',
    values: {
      exposure: 0.05, contrast: 1.0, saturation: 1.18, vibrance: 0.1, warmth: 0.3, coolShadows: 0.2, warmLights: 0.8,
      highlights: -0.3, shadows: 0.25, bloom: 1.0, bloomThreshold: 0.85, rays: 1.1, fog: 1.9, aerial: 1.25, fgDark: 0.5, vignette: 0.5,
      hazeCol: '#f1c25c', hazeSunCol: '#ffe58a', skyTop: '#efc870', skyHor: '#fbe39a', sunCol: '#ffe9a0',
    },
  },
  {
    id: 'lilac', name: 'Сиреневая дымка', note: 'прохладный воздух, тёплая листва',
    values: {
      exposure: -0.1, contrast: 1.12, saturation: 1.02, vibrance: 0.25, warmth: -0.06, tint: -0.03, coolShadows: 0.85, warmLights: 0.55,
      shadows: 0.1, bloom: 0.45, fog: 1.2, aerial: 1.1, fgDark: 0.62, vignette: 0.5,
      hazeCol: '#aaa8dc', hazeSunCol: '#ffe2a6', skyTop: '#7d86d2', skyHor: '#d7d0f0', sunCol: '#ffe0a0',
    },
  },
  {
    id: 'neutral', name: 'Нейтрально', note: 'без цветокоррекции',
    values: {
      exposure: 0, brightness: 0, contrast: 1, highlights: 0, shadows: 0, saturation: 1, vibrance: 0, warmth: 0, tint: 0, hue: 0, gamma: 1,
      coolShadows: 0, warmLights: 0, bloom: 0.4, grain: 0.02, canvas: 0.35, vignette: 0.15,
    },
  },
];
