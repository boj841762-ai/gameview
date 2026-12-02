import catalog from './catalog.json';

export type SceneId = 'autumn' | 'aurora' | 'emberholm' | 'foxhollow' | 'facet';
export type Medium = 'oil' | 'wash' | 'mixed';
export type Tool = 'select' | 'move' | 'rotate' | 'scale' | 'stamp' | 'fly';
export type Paint = {
  colors: string[]; enabled: boolean; medium: Medium; shape: number; motion: number;
  width: number; length: number; opacity: number; dryness: number; relief: number;
  pigment: number; wet: number; bloom: number; washEdge: number; reveal: number;
  spread: number; chance: number; seed: number; density: number; paper: number;
  formVariety: number; gapFill: number; edgeSoftness: number; angleSpread: number;
  warp: number; specular: number; subsurface: number;
};
export type ObjectRecord = {
  id: string; asset: string; name: string; x: number; z: number; y: number; yaw: number; scale: number;
  scaleY: number; pitch: number; roll: number; tint: string; collision: boolean;
  action: 'static' | 'spin' | 'bob' | 'sway' | 'glow'; light: number;
};
export type ScatterRule = { asset: string; count: number; seed: number; offset: number; scale: number };
export type WorldSettings = Record<WorldKey, number> & { weather: string; dayCycle: boolean; adaptive: boolean; target: number; bodycamEnabled: boolean; bodycamHud: boolean };
export type Document = { objects: ObjectRecord[]; rules: ScatterRule[]; paint: Record<string, Paint>; hidden: string[]; world: WorldSettings };
export type Project = { version: 1; scene: SceneId; docs: Record<SceneId, Document> };
export const FAMILIES = catalog.families;
export const ASSETS = catalog.assets;
export const ENTRIES = [...FAMILIES, ...ASSETS];
export const SCENE_NAMES = { autumn: 'Осенний лес', aurora: 'Северное сияние', emberholm: 'Эмберхольм — сказочный дом', foxhollow: 'Лисья падь', facet: 'Snow Etude' };
export const STORE_KEY = 'oilpaint.world-editor.v1';
export const EFFECTS = [
  { id: 'fx-fog', name: 'Объёмный туман', icon: 'wind' }, { id: 'fx-drift', name: 'Листья и снег в воздухе', icon: 'leaf' },
  { id: 'fx-motes', name: 'Светлячки и пыльца', icon: 'sparkle' }, { id: 'fx-stars', name: 'Звёзды и сияние', icon: 'sky' },
  { id: 'fx-rain', name: 'Дождь и метель', icon: 'rain' }, { id: 'fx-shadows', name: 'Тени от объектов', icon: 'moon' },
  { id: 'fx-bloom', name: 'Свечение', icon: 'sparkle' }, { id: 'fx-paper', name: 'Зерно бумаги', icon: 'box' },
];

export const SHAPES = [
  'Автовыбор', 'Овал', 'Плоская щетина', 'Мастихин', 'Острая белка', 'Сухая кисть',
  'Серп', 'S-лента', 'Нажимное пятно', 'Веер', 'Рубленый край', 'Миндальный лист',
  'Перо', 'Гребень импасто', 'Тряпка', 'Лезвие', 'Двойной штрих',
  'Органическое пятно', 'Облачный мазок', 'Осколок породы', 'Веерная крона',
  'Вихревой мазок', 'Точечный пуантилизм', 'Мягкая лессировка', 'Сухой гребень',
];
export const MOTIONS = ['По сиду', 'Статично', 'Качание', 'Растяжение', 'Сжатие', 'Порыв', 'Скручивание', 'Трепет', 'Пульсация'];

export const WORLD = {
  timeOfDay: [0, 24, .25, 'Время суток', 15.6], wind: [0, 3, .05, 'Сила ветра', 1], volumetric: [0, 100, 1, 'Объёмный туман', 44], atmosphere: [50, 220, 1, 'Дальний воздух', 114],
  sunElevation: [-40, 60, 1, 'Высота солнца / луны', 0], sunAzimuth: [-180, 180, 2, 'Азимут света', 0],
  sunIntensity: [20, 200, 1, 'Сила прямого света', 105], ambientIntensity: [20, 200, 1, 'Рассеянный свет неба', 100],
  shadowStrength: [0, 200, 1, 'Глубина теней', 100], shadowSoftness: [0, 100, 1, 'Мягкость теней', 68], shadowWarmth: [0, 100, 1, 'Температура теней', 46],
  lanternPower: [0, 250, 1, 'Свет фонаря / очага', 100], auroraPower: [0, 250, 1, 'Яркость сияния', 100],
  masterShader: [0, 100, 1, 'Кастомный шейдер', 85], ssaoStrength: [0, 150, 1, 'Глубинное затенение (SSAO)', 62],
  specularSheen: [0, 100, 1, 'Масляный лак и блик', 58], subsurface: [0, 100, 1, 'Просвечивание света (SSS)', 65],
  bounceLight: [0, 100, 1, 'Отражённый свет (GI)', 62], toneMap: [0, 100, 1, 'Тонемаппинг (ACES)', 68],
  sharpen: [0, 100, 1, 'Чёткость деталей', 36], farDetail: [50, 200, 1, 'Детали дальнего плана', 115],
  softness: [0, 100, 1, 'Размытие дали', 38], depth: [0, 100, 1, 'Слои глубины', 48], bloom: [0, 100, 1, 'Свечение красок', 18], grain: [0, 100, 1, 'Зерно плёнки', 15], vignette: [0, 100, 1, 'Виньетка', 24], split: [0, 100, 1, 'Тонирование', 44], paper: [0, 100, 1, 'Фактура бумаги', 56],
  harmony: [0, 100, 1, 'Гармония цвета', 72], clarity: [0, 100, 1, 'Ясность мазка', 76], impasto: [40, 160, 1, 'Рельеф краски', 113], life: [0, 100, 1, 'Живость кисти', 54], contain: [0, 100, 1, 'Удержание контура', 95], colorVariety: [0, 100, 1, 'Разнообразие пигмента', 68],
  formVariety: [0, 100, 1, 'Свобода формы мазка', 78], gapFill: [0, 100, 1, 'Заполнение пробелов', 84], edgeSoftness: [0, 100, 1, 'Мягкость края кисти', 48], angleSpread: [0, 100, 1, 'Разброс направлений', 55], strokeWarp: [0, 100, 1, 'Пластичность мазка', 52],
  paintLayers: [1, 3, 1, '3D-слои света', 3], shadowLayer: [0, 100, 1, 'Подмалёвок теней', 62], midLayer: [0, 100, 1, 'Глубина полутона', 72], rimLayer: [0, 100, 1, 'Контурный свет', 60],
  exposure: [0, 100, 1, 'Экспозиция', 49], bright: [0, 100, 1, 'Яркость', 48], contrast: [0, 100, 1, 'Контраст', 54], sat: [0, 100, 1, 'Насыщенность', 58], warm: [0, 100, 1, 'Тепло', 55], tint: [0, 100, 1, 'Оттенок', 50], shadows: [0, 100, 1, 'Тени', 49], highs: [0, 100, 1, 'Света', 48],
  ground: [60, 155, 1, 'Плотность мазков земли', 100], foliage: [40, 180, 1, 'Плотность листвы', 100], grass: [30, 180, 1, 'Плотность травы', 100], birch: [40, 180, 1, 'Детали коры', 100], snow: [40, 180, 1, 'Плотность снега', 100], lushness: [55, 150, 1, 'Пышность крон', 100], relief: [0, 100, 1, 'Микрорельеф земли', 50], character: [45, 180, 1, 'Детали путника', 100], decor: [0, 100, 1, 'Количество декора', 100], wildlife: [0, 100, 1, 'Количество живности', 100], renderScale: [55, 125, 5, 'Масштаб рендера', 100],
  bodycamFisheye: [0, 100, 1, 'Линза (Рыбий глаз)', 55], bodycamChroma: [0, 100, 1, 'Хроматическая аберрация', 52], bodycamNoise: [0, 100, 1, 'Шум матрицы CMOS', 42], bodycamScanlines: [0, 100, 1, 'Строки развёртки / помехи', 38], bodycamShake: [0, 100, 1, 'Тряска нагрудной камеры', 48], bodycamSharpness: [0, 100, 1, 'Цифровая резкость', 65], bodycamVignette: [0, 100, 1, 'Рамка объектива', 62], bodycamContrast: [0, 100, 1, 'Контраст / автоэкспозиция', 58],
} as const;
export type WorldKey = keyof typeof WORLD;

const worldKeys = Object.keys(WORLD) as WorldKey[];
const ids = new Set(ENTRIES.map(item => item.id));
const props = new Set(ASSETS.map(item => item.id));
const visibilityIds = new Set([...ids, ...EFFECTS.map(item => item.id)]);
const colorPattern = /^#[0-9a-f]{6}$/i;
export const clamp = (v: unknown, lo: number, hi: number, fallback: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
export function cleanName(value: unknown, fallback: string) {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, 44) : fallback;
}

export function defaultPaint(id: string): Paint {
  return {
    colors: [...(ENTRIES.find(e => e.id === id) ?? FAMILIES[2]).colors],
    enabled: false, medium: 'oil', shape: -1, motion: -1,
    width: 100, length: 100, opacity: 75, dryness: 48, relief: 100,
    pigment: 77, wet: 26, bloom: 35, washEdge: 40, reveal: 100,
    spread: 42, chance: 100, seed: 128, density: 100, paper: 42,
    formVariety: 78, gapFill: 84, edgeSoftness: 48, angleSpread: 55,
    warp: 52, specular: 58, subsurface: 65,
  };
}

export function defaultDoc(scene: SceneId): Document {
  const world = Object.fromEntries(worldKeys.map(key => [key, WORLD[key][4]])) as Record<WorldKey, number>;
  return { objects: [], rules: [], paint: {}, hidden: [], world: { ...world, timeOfDay: scene === 'autumn' ? 15.6 : scene === 'emberholm' ? 17.6 : (scene === 'foxhollow' || scene === 'facet') ? 7.4 : 23, dayCycle: false, weather: 'clear', adaptive: false, target: 60, bodycamEnabled: false, bodycamHud: true } };
}

export function cleanDoc(value: unknown, scene: SceneId): Document {
  const doc = defaultDoc(scene);
  if (!value || typeof value !== 'object') return doc;
  const v = value as Partial<Document>;
  for (const k of worldKeys) doc.world[k] = clamp(v.world?.[k], WORLD[k][0], WORLD[k][1], doc.world[k]);
  if (['clear', 'mist', 'overcast', 'rain', 'storm'].includes(v.world?.weather ?? '')) doc.world.weather = v.world!.weather;
  doc.world.dayCycle = v.world?.dayCycle === true;
  doc.world.adaptive = v.world?.adaptive === true;
  doc.world.bodycamEnabled = v.world?.bodycamEnabled === true;
  doc.world.bodycamHud = v.world?.bodycamHud !== false;
  doc.world.target = [30, 60, 90, 120].includes(v.world?.target ?? 0) ? v.world!.target : 60;
  if (Array.isArray(v.hidden)) doc.hidden = [...new Set(v.hidden.filter(x => visibilityIds.has(x)))];
  const seen = new Set();
  if (Array.isArray(v.objects)) for (const o of v.objects.slice(0, 150)) {
    if (!o || !props.has(o.asset) || typeof o.id !== 'string' || !/^[a-z0-9_-]{1,64}$/i.test(o.id) || seen.has(o.id)) continue;
    seen.add(o.id);
    doc.objects.push({
      id: o.id, asset: o.asset, name: cleanName(o.name, ASSETS.find(a => a.id === o.asset)!.name),
      x: clamp(o.x, -500, 500, 0), z: clamp(o.z, -500, 500, 0), y: clamp(o.y, -5, 15, 0),
      yaw: clamp(o.yaw, -360, 360, 0), scale: clamp(o.scale, .2, 5, 1),
      scaleY: clamp(o.scaleY, .2, 5, 1), pitch: clamp(o.pitch, -180, 180, 0), roll: clamp(o.roll, -180, 180, 0),
      tint: colorPattern.test(o.tint ?? '') ? o.tint! : '#ffffff',
      collision: o.collision !== false,
      action: ['static', 'spin', 'bob', 'sway', 'glow'].includes(o.action ?? '') ? o.action! : 'static',
      light: clamp(o.light, 0, 100, 0),
    });
  }
  if (Array.isArray(v.rules)) for (const r of v.rules.slice(0, ASSETS.length)) {
    if (!r || !props.has(r.asset) || doc.rules.some(i => i.asset === r.asset)) continue;
    doc.rules.push({ asset: r.asset, count: Math.round(clamp(r.count, 1, 70, 14)), seed: Math.round(clamp(r.seed, 0, 999999, 128)), offset: clamp(r.offset, 1.5, 22, 6), scale: clamp(r.scale, .3, 3, 1) });
  }
  if (v.paint && typeof v.paint === 'object') for (const id of ids) {
    const p = v.paint[id];
    if (!p || typeof p !== 'object') continue;
    const base = defaultPaint(id);
    for (const [k, lo, hi] of PAINT_RANGES) base[k] = clamp(p[k], lo, hi, base[k]);
    base.shape = Math.round(clamp(p.shape, -1, 23, -1));
    base.motion = Math.round(clamp(p.motion, -1, 7, -1));
    base.enabled = p.enabled !== false;
    base.medium = ['oil', 'wash', 'mixed'].includes(p.medium) ? p.medium : 'oil';
    if (Array.isArray(p.colors)) base.colors = base.colors.map((c, i) => colorPattern.test(p.colors[i] ?? '') ? p.colors[i] : c);
    doc.paint[id] = base;
  }
  return doc;
}

export const PAINT_RANGES = [
  ['width', 40, 165], ['length', 40, 175], ['opacity', 0, 100], ['dryness', 0, 100], ['relief', 0, 180],
  ['pigment', 0, 100], ['wet', 0, 100], ['bloom', 0, 100], ['washEdge', 0, 100], ['reveal', 0, 100],
  ['spread', 0, 100], ['chance', 0, 100], ['seed', 0, 999999], ['density', 35, 180], ['paper', 0, 100],
  ['formVariety', 0, 100], ['gapFill', 0, 100], ['edgeSoftness', 0, 100], ['angleSpread', 0, 100],
  ['warp', 0, 100], ['specular', 0, 100], ['subsurface', 0, 100],
] as const;

export function cleanProject(value?: unknown): Project {
  const p = value as Partial<Project> | null;
  const valid = p?.version === 1;
  const chosen = valid && ['aurora', 'emberholm', 'foxhollow', 'facet'].includes(p.scene ?? '') ? p.scene! : 'autumn';
  return { version: 1, scene: chosen as SceneId, docs: {
    autumn: cleanDoc(valid ? p.docs?.autumn : null, 'autumn'),
    aurora: cleanDoc(valid ? p.docs?.aurora : null, 'aurora'),
    emberholm: cleanDoc(valid ? p.docs?.emberholm : null, 'emberholm'),
    foxhollow: cleanDoc(valid ? p.docs?.foxhollow : null, 'foxhollow'),
    facet: cleanDoc(valid ? p.docs?.facet : null, 'facet'),
  } };
}

export function loadProject(): Project {
  const requested = new URLSearchParams(location.search).get('scene');
  try {
    const loaded = cleanProject(JSON.parse(localStorage.getItem(STORE_KEY) || 'null'));
    return requested && ['aurora', 'autumn', 'emberholm', 'foxhollow', 'facet'].includes(requested) ? { ...loaded, scene: requested as SceneId } : loaded;
  } catch { return cleanProject(); }
}

export function uid() {
  return globalThis.crypto?.randomUUID?.() ?? `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 11)}`;
}