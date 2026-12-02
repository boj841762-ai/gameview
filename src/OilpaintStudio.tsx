import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Bird, Box, Brush, Camera, Check,
  ChevronDown, ChevronRight, CircleHelp, Clock, CloudRain, Command, Cpu,
  Expand, ExternalLink, Eye, Code2 as Github, Layers3, Leaf, Maximize2,
  Monitor, MoonStar, Mouse, Mountain, MoveUpRight, Paintbrush, Pause, Play,
  RotateCcw, ShieldCheck, SlidersHorizontal, Sparkles, SplitSquareHorizontal,
  Sun, TreePine, WandSparkles, Wind, X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";

type Scene = "aurora" | "autumn";
type Weather = "clear" | "mist" | "overcast" | "rain" | "storm";
type Settings = {
  harmony: number; clarity: number; impasto: number; ground: number; life: number;
  contain: number; colorVariety: number;
  paintLayers: number; shadowLayer: number; midLayer: number; rimLayer: number;
  foliage: number; grass: number; birch: number; snow: number; lushness: number;
  relief: number; character: number; decor: number; wildlife: number;
  timeOfDay: number; dayCycle: boolean; weather: Weather;
  volumetric: number; atmosphere: number; softness: number; depth: number; bloom: number;
  exposure: number; bright: number; contrast: number; sat: number; warm: number; tint: number;
  shadows: number; highs: number; split: number; grain: number; vignette: number;
  formVariety: number; gapFill: number; ssaoStrength: number; masterShader: number;
  bodycamEnabled: boolean; bodycamFisheye: number; bodycamNoise: number;
  adaptive: boolean; target: number;
};
type Stats = { fps: number; ms: number; width: number; height: number; scale: number; strokes: number };

const WEATHER_OPTIONS: { value: Weather; label: string }[] = [
  { value: "clear", label: "Ясно" },
  { value: "mist", label: "Густой туман" },
  { value: "overcast", label: "Пасмурно" },
  { value: "rain", label: "Дождь / Снег" },
  { value: "storm", label: "Гроза / Буря" },
];

const DEFAULT: Settings = {
  harmony: 68, clarity: 78, impasto: 118, ground: 132, life: 62,
  contain: 92, colorVariety: 68,
  paintLayers: 3, shadowLayer: 64, midLayer: 72, rimLayer: 66,
  foliage: 175, grass: 175, birch: 180, snow: 165, lushness: 130,
  relief: 132, character: 150, decor: 135, wildlife: 135,
  timeOfDay: 23, dayCycle: false, weather: "clear",
  volumetric: 65, atmosphere: 120, softness: 42, depth: 52, bloom: 26,
  exposure: 52, bright: 51, contrast: 55, sat: 58, warm: 56, tint: 50,
  shadows: 53, highs: 55, split: 44, grain: 20, vignette: 28,
  formVariety: 78, gapFill: 84, ssaoStrength: 62, masterShader: 85,
  bodycamEnabled: false, bodycamFisheye: 55, bodycamNoise: 42,
  adaptive: false, target: 60,
};

const NEUTRAL_GRADE = { exposure: 50, bright: 50, contrast: 50, sat: 50, warm: 50, tint: 50, shadows: 50, highs: 50 };

const KITS: { name: string; note: string; v: Partial<Settings> }[] = [
  { name: "Ember", note: "тлеющий лес, белое ядро света", v: { harmony: 60, clarity: 82, impasto: 120, life: 70, contain: 92, colorVariety: 72, paintLayers: 3, shadowLayer: 72, midLayer: 78, rimLayer: 78, lushness: 140, atmosphere: 145, volumetric: 80, softness: 55, depth: 70, bloom: 38, split: 62, grain: 26, vignette: 44, exposure: 51, contrast: 62, sat: 62, warm: 72, tint: 56, shadows: 48, highs: 59 } },
  { name: "Honey", note: "янтарный монохром, мягкий импасто", v: { harmony: 82, clarity: 58, impasto: 96, life: 42, contain: 90, colorVariety: 58, paintLayers: 3, shadowLayer: 52, midLayer: 74, rimLayer: 72, atmosphere: 130, volumetric: 55, softness: 38, depth: 46, bloom: 30, split: 34, grain: 20, vignette: 26, exposure: 55, contrast: 48, sat: 44, warm: 76, tint: 52, shadows: 56, highs: 57 } },
  { name: "Frost", note: "лунная ночь, холодный кант", v: { harmony: 72, clarity: 80, impasto: 112, life: 52, contain: 92, colorVariety: 66, paintLayers: 3, shadowLayer: 70, midLayer: 68, rimLayer: 74, atmosphere: 120, volumetric: 65, softness: 42, depth: 54, bloom: 22, split: 55, grain: 18, vignette: 32, exposure: 47, contrast: 60, sat: 48, warm: 34, tint: 46, shadows: 46, highs: 58 } },
  { name: "Gouache", note: "матовая гуашь, плакатный край", v: { harmony: 86, clarity: 96, impasto: 76, life: 24, contain: 98, colorVariety: 64, paintLayers: 2, shadowLayer: 56, midLayer: 66, rimLayer: 38, atmosphere: 112, volumetric: 30, softness: 18, depth: 36, bloom: 6, split: 18, grain: 14, vignette: 20, exposure: 56, contrast: 56, sat: 52, warm: 52, tint: 50, shadows: 55, highs: 55 } },
  { name: "Knife", note: "мастихин: широкие плиты", v: { harmony: 54, clarity: 92, impasto: 142, life: 88, contain: 94, colorVariety: 76, paintLayers: 3, shadowLayer: 68, midLayer: 82, rimLayer: 70, atmosphere: 115, volumetric: 40, softness: 26, depth: 62, bloom: 16, split: 40, grain: 16, vignette: 30, exposure: 52, contrast: 66, sat: 58, warm: 54, tint: 50, shadows: 48, highs: 58 } },
  { name: "Dry brush", note: "сухая кисть, бумага сквозь краску", v: { harmony: 58, clarity: 88, impasto: 88, life: 96, contain: 88, colorVariety: 74, paintLayers: 3, shadowLayer: 62, midLayer: 70, rimLayer: 58, atmosphere: 125, volumetric: 45, softness: 30, depth: 52, bloom: 10, split: 28, grain: 44, vignette: 26, exposure: 53, contrast: 58, sat: 46, warm: 54, tint: 50, shadows: 53, highs: 53 } },
  { name: "Ink wash", note: "почти монохром, ценность и акцент", v: { harmony: 90, clarity: 62, impasto: 70, life: 64, contain: 92, colorVariety: 35, paintLayers: 2, shadowLayer: 74, midLayer: 52, rimLayer: 42, atmosphere: 135, volumetric: 58, softness: 55, depth: 44, bloom: 14, split: 30, grain: 26, vignette: 34, exposure: 52, contrast: 62, sat: 22, warm: 50, tint: 50, shadows: 48, highs: 56 } },
  { name: "Nocturne", note: "сине-зеленая ночь, лампы", v: { harmony: 74, clarity: 74, impasto: 118, life: 48, contain: 92, colorVariety: 66, paintLayers: 3, shadowLayer: 78, midLayer: 72, rimLayer: 70, atmosphere: 130, volumetric: 72, softness: 46, depth: 60, bloom: 34, split: 68, grain: 20, vignette: 40, exposure: 46, contrast: 64, sat: 54, warm: 38, tint: 44, shadows: 45, highs: 58 } },
  { name: "Salt marsh", note: "оливковый туман, горизонтальный мазок", v: { harmony: 80, clarity: 54, impasto: 92, life: 36, contain: 90, colorVariety: 54, paintLayers: 3, shadowLayer: 58, midLayer: 62, rimLayer: 50, atmosphere: 165, volumetric: 90, softness: 66, depth: 68, bloom: 10, split: 36, grain: 22, vignette: 30, exposure: 54, contrast: 45, sat: 36, warm: 48, tint: 52, shadows: 58, highs: 54 } },
  { name: "Vermilion", note: "праздничный красный, холодная тень", v: { harmony: 62, clarity: 90, impasto: 126, life: 78, contain: 92, colorVariety: 86, paintLayers: 3, shadowLayer: 72, midLayer: 84, rimLayer: 76, lushness: 135, atmosphere: 118, volumetric: 52, softness: 36, depth: 58, bloom: 30, split: 58, grain: 20, vignette: 36, exposure: 51, contrast: 68, sat: 74, warm: 68, tint: 58, shadows: 46, highs: 57 } },
];

const PRESETS: (Partial<Settings> & { name: string })[] = [
  { name: "Оригинал", harmony: 0, clarity: 0, impasto: 100, ground: 100, life: 20, contain: 60, colorVariety: 25, paintLayers: 1, shadowLayer: 0, midLayer: 0, rimLayer: 0, foliage: 100, grass: 100, birch: 100, snow: 100, lushness: 100, relief: 100, character: 100, decor: 0, wildlife: 0, volumetric: 0, atmosphere: 100, softness: 0, depth: 0, bloom: 0, split: 0, grain: 0, vignette: 0, ...NEUTRAL_GRADE },
  { name: "Живопись", harmony: 68, clarity: 78, impasto: 118, ground: 132, life: 62, contain: 92, colorVariety: 68, paintLayers: 3, shadowLayer: 64, midLayer: 72, rimLayer: 66, foliage: 175, grass: 175, birch: 180, snow: 165, lushness: 130, relief: 132, character: 150, decor: 135, wildlife: 135, volumetric: 65, atmosphere: 120, softness: 42, depth: 52, bloom: 26, split: 44, grain: 20, vignette: 28, ...NEUTRAL_GRADE, exposure: 52, bright: 51, contrast: 55, sat: 58, warm: 56, shadows: 53, highs: 55 },
  { name: "Масло", harmony: 54, clarity: 90, impasto: 132, ground: 142, life: 75, contain: 95, colorVariety: 82, paintLayers: 3, shadowLayer: 74, midLayer: 84, rimLayer: 78, foliage: 230, grass: 220, birch: 220, snow: 210, lushness: 155, relief: 145, character: 185, decor: 170, wildlife: 165, volumetric: 85, atmosphere: 150, softness: 62, depth: 62, bloom: 38, split: 55, grain: 30, vignette: 42, ...NEUTRAL_GRADE, exposure: 53, bright: 51, contrast: 58, sat: 60, warm: 62, shadows: 55, highs: 56 },
];

const ORIGINAL_OVERRIDE = {
  harmony: 0, clarity: 0, impasto: 100, ground: 100, life: 20, contain: 60, colorVariety: 25,
  paintLayers: 1, shadowLayer: 0, midLayer: 0, rimLayer: 0,
  foliage: 100, grass: 100, birch: 100, snow: 100, lushness: 100, relief: 100, character: 100, decor: 0, wildlife: 0,
  volumetric: 0, atmosphere: 100, softness: 0, depth: 0, bloom: 0, split: 0, grain: 0, vignette: 0,
  ...NEUTRAL_GRADE,
};

const SCENES = {
  aurora: { name: "Северное сияние", subtitle: "Снег, арки, лисы и сияние", image: "/images/aurora.jpg", icon: MoonStar, defaultHour: 23 },
  autumn: { name: "Осенний лес", subtitle: "Олени, брёвна, день и звёзды", image: "/images/autumn.jpg", icon: Leaf, defaultHour: 15.6 },
};

const clampNum = (v: unknown, min: number, max: number, fb: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fb;
};

const formatHour = (h: number) => {
  const wrapped = ((h % 24) + 24) % 24;
  const hh = Math.floor(wrapped);
  const mm = Math.round((wrapped - hh) * 60) % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
};

function readSaved(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem("oilpaint-settings") || "null");
    if (s && Number.isFinite(s.harmony) && Number.isFinite(s.clarity))
      return {
        harmony: clampNum(s.harmony, 0, 100, DEFAULT.harmony),
        clarity: clampNum(s.clarity, 0, 100, DEFAULT.clarity),
        impasto: clampNum(s.impasto, 70, 160, DEFAULT.impasto),
        ground: clampNum(s.ground, 100, 155, DEFAULT.ground),
        life: clampNum(s.life, 0, 100, DEFAULT.life),
        contain: clampNum(s.contain, 0, 100, DEFAULT.contain),
        colorVariety: clampNum(s.colorVariety, 0, 100, DEFAULT.colorVariety),
        paintLayers: clampNum(s.paintLayers, 1, 3, DEFAULT.paintLayers),
        shadowLayer: clampNum(s.shadowLayer, 0, 100, DEFAULT.shadowLayer),
        midLayer: clampNum(s.midLayer, 0, 100, DEFAULT.midLayer),
        rimLayer: clampNum(s.rimLayer, 0, 100, DEFAULT.rimLayer),
        foliage: clampNum(s.foliage, 100, 260, DEFAULT.foliage),
        grass: clampNum(s.grass, 100, 240, DEFAULT.grass),
        birch: clampNum(s.birch, 100, 240, DEFAULT.birch),
        snow: clampNum(s.snow, 100, 240, DEFAULT.snow),
        lushness: clampNum(s.lushness, 100, 200, DEFAULT.lushness),
        relief: clampNum(s.relief, 100, 200, DEFAULT.relief),
        character: clampNum(s.character, 100, 200, DEFAULT.character),
        decor: clampNum(s.decor, 0, 200, DEFAULT.decor),
        wildlife: clampNum(s.wildlife, 0, 200, DEFAULT.wildlife),
        timeOfDay: clampNum(s.timeOfDay, 0, 24, DEFAULT.timeOfDay),
        dayCycle: !!s.dayCycle,
        weather: WEATHER_OPTIONS.some((w) => w.value === s.weather) ? s.weather : "clear",
        volumetric: clampNum(s.volumetric, 0, 100, DEFAULT.volumetric),
        atmosphere: clampNum(s.atmosphere, 100, 220, DEFAULT.atmosphere),
        softness: clampNum(s.softness, 0, 100, DEFAULT.softness),
        depth: clampNum(s.depth, 0, 100, DEFAULT.depth),
        bloom: clampNum(s.bloom, 0, 100, DEFAULT.bloom),
        exposure: clampNum(s.exposure, 0, 100, DEFAULT.exposure),
        bright: clampNum(s.bright, 0, 100, DEFAULT.bright),
        contrast: clampNum(s.contrast, 0, 100, DEFAULT.contrast),
        sat: clampNum(s.sat, 0, 100, DEFAULT.sat),
        warm: clampNum(s.warm, 0, 100, DEFAULT.warm),
        tint: clampNum(s.tint, 0, 100, DEFAULT.tint),
        shadows: clampNum(s.shadows, 0, 100, DEFAULT.shadows),
        highs: clampNum(s.highs, 0, 100, DEFAULT.highs),
        split: clampNum(s.split, 0, 100, DEFAULT.split),
        grain: clampNum(s.grain, 0, 100, DEFAULT.grain),
        vignette: clampNum(s.vignette, 0, 100, DEFAULT.vignette),
        formVariety: clampNum(s.formVariety, 0, 100, DEFAULT.formVariety),
        gapFill: clampNum(s.gapFill, 0, 100, DEFAULT.gapFill),
        ssaoStrength: clampNum(s.ssaoStrength, 0, 150, DEFAULT.ssaoStrength),
        masterShader: clampNum(s.masterShader, 0, 100, DEFAULT.masterShader),
        bodycamEnabled: !!s.bodycamEnabled,
        bodycamFisheye: clampNum(s.bodycamFisheye, 0, 100, DEFAULT.bodycamFisheye),
        bodycamNoise: clampNum(s.bodycamNoise, 0, 100, DEFAULT.bodycamNoise),
        adaptive: s.adaptive === true,
        target: [60, 90, 120].includes(s.target) ? s.target : 60,
      };
  } catch {
    /* Settings remain usable without persistent storage. */
  }
  return { ...DEFAULT };
}

function IconButton({ icon: Icon, label, onClick, active = false, disabled = false, className = "" }: {
  icon: LucideIcon; label: string; onClick?: () => void; active?: boolean; disabled?: boolean; className?: string;
}) {
  return (
    <button className={`icon-button ${active ? "active" : ""} ${className}`} onClick={onClick} aria-label={label} title={label} disabled={disabled}>
      <Icon size={17} strokeWidth={1.65} />
    </button>
  );
}

function Slider({ label, value, display, min, max, step = 1, start, end, onChange }: {
  label: string; value: number; display: string; min: number; max: number; step?: number; start: string; end: string; onChange: (value: number) => void;
}) {
  return (
    <div className="slider-control">
      <div className="control-label">
        <label>{label}</label>
        <output>{display}</output>
      </div>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
        style={{ "--range": `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
      />
      <div className="range-extremes">
        <span>{start}</span>
        <span>{end}</span>
      </div>
    </div>
  );
}

const GEOMETRY_KEYS: (keyof Settings)[] = [
  "ground", "foliage", "grass", "birch", "snow", "lushness", "relief", "character", "decor", "wildlife",
];

export default function OilpaintStudio() {
  const [settings, setSettings] = useState<Settings>(readSaved);
  const [applied, setApplied] = useState<Settings>(readSaved);
  const [scene, setScene] = useState<Scene>("aurora");
  const [tab, setTab] = useState<"studio" | "compare">("studio");
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState(3);
  const [paused, setPaused] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);
  const [reload, setReload] = useState(0);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [modal, setModal] = useState<"help" | "about" | null>(null);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [immersive, setImmersive] = useState(false);
  const [firstPerson, setFirstPerson] = useState(false);
  const [mobileControls, setMobileControls] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [softwareMode, setSoftwareMode] = useState(false);
  const [seed] = useState(() => Date.now());
  const frameRef = useRef<HTMLIFrameElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentScene = SCENES[scene];
  const isDirty = JSON.stringify(settings) !== JSON.stringify(applied);
  const needsRebuild = GEOMETRY_KEYS.some((k) => settings[k] !== applied[k]);
  const currentPreset = PRESETS.findIndex((p) =>
    Object.keys(p).every((k) => k === "name" || (p as Record<string, unknown>)[k] === (settings as unknown as Record<string, unknown>)[k]),
  );
  const config = compareOriginal ? { ...applied, ...ORIGINAL_OVERRIDE } : applied;
  const query = new URLSearchParams({
    scene,
    harmony: String(config.harmony / 100),
    clarity: String(config.clarity / 100),
    impasto: String(config.impasto / 100),
    ground: String(config.ground / 100),
    foliage: String(config.foliage / 100),
    grass: String(config.grass / 100),
    birch: String(config.birch / 100),
    snow: String(config.snow / 100),
    lushness: String(config.lushness / 100),
    life: String(config.life),
    contain: String(config.contain),
    colorVariety: String(config.colorVariety),
    paintLayers: String(config.paintLayers),
    shadowLayer: String(config.shadowLayer),
    midLayer: String(config.midLayer),
    rimLayer: String(config.rimLayer),
    relief: String(config.relief / 100),
    character: String(config.character / 100),
    decor: String(config.decor / 100),
    wildlife: String(config.wildlife / 100),
    timeOfDay: String(config.timeOfDay),
    dayCycle: config.dayCycle ? "1" : "0",
    weather: config.weather,
    volumetric: String(config.volumetric / 100),
    atmosphere: String(config.atmosphere / 100),
    softness: String(config.softness / 100),
    depth: String(config.depth),
    bloom: String(config.bloom),
    exposure: String(config.exposure),
    bright: String(config.bright),
    contrast: String(config.contrast),
    sat: String(config.sat),
    warm: String(config.warm),
    tint: String(config.tint),
    shadows: String(config.shadows),
    highs: String(config.highs),
    split: String(config.split),
    grain: String(config.grain),
    vignette: String(config.vignette),
    adaptive: String(config.adaptive),
    target: String(config.target),
    clean: "1",
    nopad: "1",
    v: String(reload),
    session: String(seed),
  });
  const gameUrl = `/game/index.html?${query}`;
  const set = useCallback(<K extends keyof Settings>(key: K, value: Settings[K]) => setSettings((v) => ({ ...v, [key]: value })), []);
  const notify = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3500);
  }, []);
  const send = useCallback((type: string, value?: unknown) => {
    frameRef.current?.contentWindow?.postMessage({ channel: "oilpaint-studio", type, value }, location.origin);
  }, []);

  // Push real-time shader/atmosphere/layer/grade updates live without reloading!
  useEffect(() => {
    if (!ready || compareOriginal) return;
    send("live-params", {
      harmony: settings.harmony / 100,
      clarity: settings.clarity / 100,
      impasto: settings.impasto / 100,
      life: settings.life,
      contain: settings.contain,
      colorVariety: settings.colorVariety,
      paintLayers: settings.paintLayers,
      shadowLayer: settings.shadowLayer,
      midLayer: settings.midLayer,
      rimLayer: settings.rimLayer,
      foliage: settings.foliage / 100,
      grass: settings.grass / 100,
      birch: settings.birch / 100,
      timeOfDay: settings.timeOfDay,
      dayCycle: settings.dayCycle,
      weather: settings.weather,
      volumetric: settings.volumetric / 100,
      atmosphere: settings.atmosphere / 100,
      softness: settings.softness / 100,
      depth: settings.depth,
      bloom: settings.bloom,
      exposure: settings.exposure,
      bright: settings.bright,
      contrast: settings.contrast,
      sat: settings.sat,
      warm: settings.warm,
      tint: settings.tint,
      shadows: settings.shadows,
      highs: settings.highs,
      split: settings.split,
      grain: settings.grain,
      vignette: settings.vignette,
      formVariety: settings.formVariety,
      gapFill: settings.gapFill,
      ssaoStrength: settings.ssaoStrength,
      masterShader: settings.masterShader,
      bodycamEnabled: settings.bodycamEnabled,
      bodycamFisheye: settings.bodycamFisheye,
      bodycamNoise: settings.bodycamNoise,
    });
    send("performance", { adaptive: settings.adaptive, target: settings.target });
  }, [ready, compareOriginal, settings, send]);

  useEffect(() => {
    setReady(false); setProgress(3); setStats(null); setPaused(false); setError(""); setFirstPerson(false);
  }, [gameUrl]);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== frameRef.current?.contentWindow) return;
      const d = event.data;
      if (d?.channel === "patch-block" && d.type === "progress") setProgress(Math.round(d.value * 100));
      if (d?.channel !== "oilpaint-studio") return;
      if (d.type === "ready") {
        setReady(true); setProgress(100); setSoftwareMode(!!d.software);
        if (d.software) notify("Программный WebGL показывает ту же живопись. Полная плотность — на дискретной GPU.");
      }
      if (d.type === "stats") setStats(d);
      if (d.type === "paused") setPaused(d.value);
      if (d.type === "escape") { setImmersive(false); setModal(null); }
      if (d.type === "error") { setError(d.message); setReady(false); }
      if (d.type === "capture") {
        const a = document.createElement("a");
        a.href = d.url; a.download = `oilpaint-${scene}-${Date.now()}.png`; a.click();
        notify("Кадр сохранен. Маленькое произведение искусства.");
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [scene, notify]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setModal(null); setImmersive(false); }
      if (e.key === "?" && !modal) setModal("help");
    };
    const full = () => setIsFullscreen(!!document.fullscreenElement);
    window.addEventListener("keydown", key);
    document.addEventListener("fullscreenchange", full);
    return () => { window.removeEventListener("keydown", key); document.removeEventListener("fullscreenchange", full); };
  }, [modal]);

  useEffect(() => {
    if (!modal) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = document.querySelector<HTMLDivElement>(".modal");
    const focusables = () => [...(dialog?.querySelectorAll<HTMLElement>("button, a[href]") || [])];
    focusables()[0]?.focus();
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const list = focusables();
      const first = list[0], last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", trap);
    return () => { document.removeEventListener("keydown", trap); previous?.focus(); };
  }, [modal]);

  const switchScene = (id: Scene) => {
    if (scene === id) return;
    const nextHour = SCENES[id].defaultHour;
    setScene(id);
    setCompareOriginal(false);
    setSettings((v) => ({ ...v, timeOfDay: nextHour }));
    setApplied((v) => ({ ...v, timeOfDay: nextHour }));
  };

  const apply = () => {
    setApplied({ ...settings });
    setCompareOriginal(false);
    try { localStorage.setItem("oilpaint-settings", JSON.stringify(settings)); } catch { /* Storage is optional. */ }
    if (!isDirty) setReload((v) => v + 1);
    notify("Настройки применены и сохранены на этом устройстве.");
  };

  const reset = () => {
    const next = { ...DEFAULT, timeOfDay: SCENES[scene].defaultHour };
    setSettings(next);
    setApplied(next);
    setCompareOriginal(false);
    try { localStorage.removeItem("oilpaint-settings"); } catch { /* Storage is optional. */ }
    setReload((v) => v + 1);
    notify("Восстановлен профиль «Живопись».");
  };

  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await canvasRef.current?.requestFullscreen();
    } catch { setImmersive((v) => !v); }
  };

  const play = () => {
    setImmersive(true);
    if (paused) send("pause", false);
    frameRef.current?.focus();
    notify("Нажмите на мир, чтобы оглядеться. Esc вернет вас в студию.");
  };

  return (
    <div className={`app ${immersive ? "is-immersive" : ""}`}>
      <header className="topbar">
        <a className="brand" href="/" aria-label="Oilpaint, главная"><span className="brand-symbol"><i /><i /><i /></span><span>oilpaint<span className="brand-period">.</span></span></a>
        <div className="brand-divider" /><span className="studio-wordmark">REMIX STUDIO</span>
        <nav className="main-nav" aria-label="Основная навигация">
          <button className="selected" onClick={() => { setModal(null); setTab("studio"); }}>Мастерская</button>
          <button onClick={() => setModal("about")}>О проекте <ArrowUpRight size={13} /></button>
        </nav>
        <div className="topbar-right">
          <a className="source-link" href="https://github.com/boj841762-ai/oilpaint/" target="_blank" rel="noreferrer"><Github size={16} /> Исходный код <ArrowUpRight size={13} /></a>
          <span className="topbar-rule" />
          <button className="creator-avatar" title="О ремиксе" onClick={() => setModal("about")}>o.</button>
        </div>
      </header>

      <main className="workspace">
        <div className="breadcrumb-row">
          <div className="breadcrumbs"><Box size={14} /><span>Проекты</span><ChevronRight size={12} /><span>Oil paint</span><ChevronRight size={12} /><span className="breadcrumb-current">Живой 3D мазок · 128 кистей</span></div>
          <div className="saved-label"><span className={`save-dot ${isDirty ? "unsaved" : ""}`} />{needsRebuild ? "Перестроить геометрию" : isDirty ? "Применено вживую" : "Сохранено на устройстве"}</div>
        </div>

        <section className="page-heading">
          <div className="heading-copy">
            <div className="title-row"><h1>Oil paint<span>.</span></h1><span className="remix-label"><WandSparkles size={12} /> 128 BRUSHES · 3D LAYERS</span></div>
            <p>Объемные мазки по форме, живой мир, смена дня и ночи.</p>
          </div>
          <button className="enter-button" onClick={play}><Play size={14} fill="currentColor" /> Войти в мир <ArrowUpRight size={17} /></button>
        </section>

        <div className="studio-grid">
          <section className="canvas-column" aria-label="Игровой холст">
            <div className="canvas-panel" ref={canvasRef}>
              <div className="canvas-toolbar">
                <div className="canvas-tabs" role="tablist" aria-label="Режим просмотра">
                  <button role="tab" aria-selected={tab === "studio"} className={tab === "studio" ? "on" : ""} onClick={() => { setTab("studio"); setCompareOriginal(false); }}><Paintbrush size={15} /> Холст</button>
                  <button role="tab" aria-selected={tab === "compare"} className={tab === "compare" ? "on" : ""} onClick={() => setTab("compare")}><SplitSquareHorizontal size={15} /> Сравнение</button>
                </div>
                <div className="canvas-actions">
                  <span className={`live-indicator ${paused ? "is-paused" : ""}`}><span />{paused ? "ПАУЗА" : "LIVE"}</span>
                  <span className="toolbar-rule" />
                  <IconButton icon={paused ? Play : Pause} label={paused ? "Продолжить" : "Пауза"} onClick={() => send("pause", !paused)} disabled={!ready} active={paused} />
                  <IconButton icon={Eye} label="Вид от первого лица" onClick={() => { send("first-person", !firstPerson); setFirstPerson((v) => !v); }} active={firstPerson} disabled={!ready || scene !== "aurora"} className="first-person-button" />
                  <IconButton icon={Camera} label="Сохранить кадр" onClick={() => send("capture")} disabled={!ready} />
                  <IconButton icon={isFullscreen ? Maximize2 : Expand} label="На весь экран" onClick={fullscreen} />
                </div>
              </div>
              <div className="game-stage">
                <img className={`game-poster ${ready ? "hidden" : ""}`} src={currentScene.image} alt={`Оригинальная сцена Oil paint: ${currentScene.name}`} />
                <iframe ref={frameRef} src={gameUrl} title={`Oil paint: ${currentScene.name}`} allow="fullscreen; gamepad" className={`game-frame ${ready ? "loaded" : ""}`} onLoad={() => frameRef.current?.contentWindow?.postMessage({ channel: "patch-block", type: "hello" }, location.origin)} />
                {!ready && <div className={`loading-status ${error ? "loading-error" : ""}`} aria-live="polite"><span className="loading-spinner" />{error ? "Не удалось открыть WebGL" : progress < 25 ? "Собираем мир и живность" : progress < 85 ? "Смешиваем 3D слои краски" : "Последние прикосновения"}<span>{error ? <button onClick={() => setReload((v) => v + 1)}>Повторить</button> : `${progress}%`}</span></div>}
                {tab === "compare" && (
                  <div className="comparison-control">
                    <button className={compareOriginal ? "chosen" : ""} onClick={() => setCompareOriginal(true)}>Оригинал <span>краски как были</span></button>
                    <button className={!compareOriginal ? "chosen" : ""} onClick={() => setCompareOriginal(false)}>Ремикс <span>128 кистей + мир</span></button>
                  </div>
                )}
                {paused && ready && <button className="pause-screen" onClick={() => send("pause", false)} aria-label="Продолжить игру"><span><Play size={23} fill="currentColor" /></span><small>Мир ждет вас</small></button>}
                {immersive && <button className="exit-immersive" onClick={() => setImmersive(false)}><ArrowLeft size={16} /> В мастерскую <kbd>Esc</kbd></button>}
                {mobileControls && (
                  <div className="touch-controls">
                    <div className="touch-directions">
                      {[{ label: "Вперед", x: 0, y: 1, text: "W" }, { label: "Влево", x: -1, y: 0, text: "A" }, { label: "Назад", x: 0, y: -1, text: "S" }, { label: "Вправо", x: 1, y: 0, text: "D" }].map((key) => (
                        <button key={key.text} aria-label={key.label} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); send("touch", key); }} onPointerUp={() => send("touch", null)} onPointerCancel={() => send("touch", null)}>{key.text}</button>
                      ))}
                    </div>
                    <button aria-label="Прыжок" onPointerDown={() => send("touch", { jump: true })} onPointerUp={() => send("touch", null)}>Прыжок</button>
                  </div>
                )}
              </div>
              <div className="canvas-hints">
                <div className="movement-hint"><span className="key-group"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span><span>движение</span><i /><Mouse size={14} /><span>осмотреться</span></div>
                <button className="click-hint" onClick={() => { frameRef.current?.focus(); if (ready) notify("Кликните по изображению: мышь будет управлять камерой."); }}>Нажмите на холст, чтобы играть <MoveUpRight size={13} /></button>
                <button className="mobile-control-button" onClick={() => setMobileControls((v) => !v)}>Управление</button>
              </div>
            </div>

            <div className="scene-strip">
              <div className="scene-strip-label"><span className="section-overline">ВЫБЕРИТЕ МИР</span><span>Два настроения одной кисти</span></div>
              <div className="scene-options">
                {(Object.keys(SCENES) as Scene[]).map((id) => {
                  const item = SCENES[id];
                  return (
                    <button key={id} className={`scene-option ${scene === id ? "chosen" : ""}`} onClick={() => switchScene(id)}>
                      <span className="scene-thumb"><img src={item.image} alt="" /><item.icon size={13} /></span>
                      <span className="scene-name">{item.name}<small>{item.subtitle}</small></span>
                      <span className="scene-radio">{scene === id && <Check size={11} strokeWidth={3} />}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <aside className="inspector" aria-label="Настройки живописи">
            <div className="inspector-heading">
              <div><SlidersHorizontal size={17} /><h2>Живопись</h2></div>
              <IconButton icon={RotateCcw} label="Сбросить настройки" onClick={reset} />
            </div>
            <p className="inspector-intro">128 вариантов кисти, 3D слои света,<br className="desktop-break" /> погода, звёзды и живая природа.</p>
            <div className="preset-label">ПРОФИЛЬ КАРТИНЫ</div>
            <div className="preset-tabs" role="group" aria-label="Профиль живописи">
              {PRESETS.map((preset, i) => (
                <button key={preset.name} className={currentPreset === i ? "selected" : ""} onClick={() => setSettings((v) => ({ ...v, ...preset }))}>
                  {i === 1 && <Sparkles size={11} />}{preset.name}
                </button>
              ))}
            </div>
            <label className="kit-select">
              <span>НАБОР КРАСКИ · 10</span>
              <select aria-label="Набор краски" defaultValue="" onChange={(e) => { const kit = KITS.find((k) => k.name === e.target.value); if (kit) { setSettings((v) => ({ ...v, ...kit.v })); notify(`Набор «${kit.name}»: ${kit.note}`); } e.target.value = ""; }}>
                <option value="" disabled>Выбрать набор…</option>
                {KITS.map((kit) => <option key={kit.name} value={kit.name}>{kit.name} — {kit.note}</option>)}
              </select>
            </label>

            <div className="inspector-scroll">
              <div className="panel-section">
                <div className="subsection-title"><Clock size={15} /><h3>День, ночь и погода</h3></div>
                <div className="sliders">
                  <Slider label="Время суток" display={formatHour(settings.timeOfDay)} value={settings.timeOfDay} min={0} max={24} step={0.25} start="00:00" end="24:00" onChange={(v) => set("timeOfDay", v)} />
                </div>
                <div className="time-chips" role="group" aria-label="Быстрый выбор времени суток">
                  {[["Рассвет", 6.5], ["День", 12.5], ["Закат", 18.2], ["Ночь", 23.0]].map(([lbl, hr]) => (
                    <button key={lbl as string} className={Math.abs(settings.timeOfDay - (hr as number)) < 0.6 ? "on" : ""} onClick={() => set("timeOfDay", hr as number)}>{lbl}</button>
                  ))}
                </div>
                <div className="adaptive-control">
                  <div><label htmlFor="dayCycle">Смена дня и ночи</label><p>Солнце, луна и звёзды в движении.</p></div>
                  <button id="dayCycle" className={`toggle ${settings.dayCycle ? "on" : ""}`} role="switch" aria-checked={settings.dayCycle} aria-label="Смена дня и ночи" onClick={() => set("dayCycle", !settings.dayCycle)}><span /></button>
                </div>
                <div className="target-fps">
                  <span><CloudRain size={12} style={{ display: "inline", marginRight: 5 }} />Погода</span>
                  <div className="select-wrap">
                    <select aria-label="Погода" value={settings.weather} onChange={(e) => set("weather", e.target.value as Weather)}>
                      {WEATHER_OPTIONS.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}
                    </select>
                    <ChevronDown size={12} />
                  </div>
                </div>
              </div>

              <div className="panel-section">
                <div className="subsection-title"><Layers3 size={15} /><h3>3D слои мазка · 128 кистей</h3></div>
                <div className="sliders-tight">
                  <Slider label="3D слои краски" display={`${settings.paintLayers}`} value={settings.paintLayers} min={1} max={3} step={1} start="1 слой" end="3 слоя" onChange={(v) => set("paintLayers", v)} />
                  <Slider label="Контур объекта" display={`${settings.contain}%`} value={settings.contain} min={0} max={100} start="Свободно" end="Без «ежа»" onChange={(v) => set("contain", v)} />
                  <Slider label="Слой теней" display={`${settings.shadowLayer}%`} value={settings.shadowLayer} min={0} max={100} start="Нет" end="Глубоко" onChange={(v) => set("shadowLayer", v)} />
                  <Slider label="Слой полутона" display={`${settings.midLayer}%`} value={settings.midLayer} min={0} max={100} start="Тихо" end="Объемно" onChange={(v) => set("midLayer", v)} />
                  <Slider label="Контурный свет" display={`${settings.rimLayer}%`} value={settings.rimLayer} min={0} max={100} start="Нет" end="Сияние" onChange={(v) => set("rimLayer", v)} />
                  <Slider label="Палитра мазка" display={`${settings.colorVariety}%`} value={settings.colorVariety} min={0} max={100} start="Строго" end="Богато" onChange={(v) => set("colorVariety", v)} />
                </div>
              </div>

              <div className="panel-section">
                <div className="subsection-title"><Brush size={15} /><h3>Кисть и краска</h3></div>
                <div className="sliders">
                  <Slider label="Гармония цвета" display={`${settings.harmony}%`} value={settings.harmony} min={0} max={100} start="Свободно" end="Роднее" onChange={(v) => set("harmony", v)} />
                  <Slider label="Ясность мазка" display={`${settings.clarity}%`} value={settings.clarity} min={0} max={100} start="Мягко" end="Четко" onChange={(v) => set("clarity", v)} />
                  <Slider label="Рельеф краски" display={`${settings.impasto}%`} value={settings.impasto} min={70} max={160} start="Плоско" end="Густо" onChange={(v) => set("impasto", v)} />
                  <Slider label="Живость кисти" display={`${settings.life}%`} value={settings.life} min={0} max={100} start="Ровно" end="Живо" onChange={(v) => set("life", v)} />
                  <Slider label="Ковер земли" display={`${settings.ground}%`} value={settings.ground} min={100} max={155} start="Как было" end="Тоньше" onChange={(v) => set("ground", v)} />
                </div>
              </div>

              <div className="panel-section">
                <div className="subsection-title"><Bird size={15} /><h3>Персонаж, декор и живность</h3></div>
                <div className="sliders-tight">
                  <Slider label="Персонаж" display={`${settings.character}%`} value={settings.character} min={100} max={200} step={5} start="База" end="Тонко" onChange={(v) => set("character", v)} />
                  <Slider label="Декорации" display={`${settings.decor}%`} value={settings.decor} min={0} max={200} step={5} start="Нет" end="Густо" onChange={(v) => set("decor", v)} />
                  <Slider label="Живность" display={`${settings.wildlife}%`} value={settings.wildlife} min={0} max={200} step={5} start="Нет" end="Живо" onChange={(v) => set("wildlife", v)} />
                  <Slider label="Рельеф мира" display={`${settings.relief}%`} value={settings.relief} min={100} max={200} step={5} start="Ровнее" end="Холмы" onChange={(v) => set("relief", v)} />
                </div>
              </div>

              <div className="panel-section">
                <div className="subsection-title"><TreePine size={15} /><h3>Листва, трава и березы</h3></div>
                <div className="sliders-tight">
                  <Slider label="Листва" display={`${settings.foliage}%`} value={settings.foliage} min={100} max={260} step={5} start="Было" end="Мелочь" onChange={(v) => set("foliage", v)} />
                  <Slider label="Трава" display={`${settings.grass}%`} value={settings.grass} min={100} max={240} step={5} start="Было" end="Тоньше" onChange={(v) => set("grass", v)} />
                  <Slider label="Березы" display={`${settings.birch}%`} value={settings.birch} min={100} max={240} step={5} start="Было" end="Тоньше" onChange={(v) => set("birch", v)} />
                  <Slider label="Снег и ели" display={`${settings.snow}%`} value={settings.snow} min={100} max={240} step={5} start="Было" end="Тоньше" onChange={(v) => set("snow", v)} />
                  <Slider label="Пышность мира" display={`${settings.lushness}%`} value={settings.lushness} min={100} max={200} step={5} start="Спокойно" end="Пышно" onChange={(v) => set("lushness", v)} />
                </div>
              </div>

              <div className="panel-section">
                <div className="subsection-title"><Wind size={15} /><h3>Воздух и глубина</h3></div>
                <div className="sliders-tight">
                  <Slider label="Объемный туман" display={`${settings.volumetric}%`} value={settings.volumetric} min={0} max={100} start="Нет" end="Густой" onChange={(v) => set("volumetric", v)} />
                  <Slider label="Дальний воздух" display={`${settings.atmosphere}%`} value={settings.atmosphere} min={100} max={220} step={5} start="Легкий" end="Глубокий" onChange={(v) => set("atmosphere", v)} />
                  <Slider label="Размытие дали" display={`${settings.softness}%`} value={settings.softness} min={0} max={100} start="Резко" end="Плавно" onChange={(v) => set("softness", v)} />
                  <Slider label="Слои глубины" display={`${settings.depth}%`} value={settings.depth} min={0} max={100} start="Плоско" end="Объемно" onChange={(v) => set("depth", v)} />
                  <Slider label="Свечение красок" display={`${settings.bloom}%`} value={settings.bloom} min={0} max={100} start="Нет" end="Ярко" onChange={(v) => set("bloom", v)} />
                </div>
              </div>

              <div className="panel-section">
                <div className="subsection-title"><Sun size={15} /><h3>Цвет и свет</h3></div>
                <div className="sliders-tight">
                  <Slider label="Экспозиция" display={`${settings.exposure - 50 >= 0 ? "+" : ""}${((settings.exposure - 50) / 100).toFixed(2)}`} value={settings.exposure} min={0} max={100} start="Темнее" end="Светлее" onChange={(v) => set("exposure", v)} />
                  <Slider label="Яркость" display={`${settings.bright - 50 >= 0 ? "+" : ""}${((settings.bright - 50) / 5).toFixed(0)}`} value={settings.bright} min={0} max={100} start="Темнее" end="Светлее" onChange={(v) => set("bright", v)} />
                  <Slider label="Контраст" display={`${(0.75 + settings.contrast / 200).toFixed(2)}`} value={settings.contrast} min={0} max={100} start="Мягче" end="Резче" onChange={(v) => set("contrast", v)} />
                  <Slider label="Насыщенность" display={`${(0.6 + (settings.sat / 100) * 0.9).toFixed(2)}`} value={settings.sat} min={0} max={100} start="Блекло" end="Сочно" onChange={(v) => set("sat", v)} />
                  <Slider label="Тепло" display={`${settings.warm - 50 >= 0 ? "+" : ""}${settings.warm - 50}`} value={settings.warm} min={0} max={100} start="Холод" end="Тепло" onChange={(v) => set("warm", v)} />
                  <Slider label="Оттенок" display={`${settings.tint - 50 >= 0 ? "+" : ""}${settings.tint - 50}`} value={settings.tint} min={0} max={100} start="Зелень" end="Пурпур" onChange={(v) => set("tint", v)} />
                  <Slider label="Тени" display={`${settings.shadows - 50 >= 0 ? "+" : ""}${settings.shadows - 50}`} value={settings.shadows} min={0} max={100} start="Глубже" end="Светлее" onChange={(v) => set("shadows", v)} />
                  <Slider label="Света" display={`${settings.highs - 50 >= 0 ? "+" : ""}${settings.highs - 50}`} value={settings.highs} min={0} max={100} start="Тише" end="Ярче" onChange={(v) => set("highs", v)} />
                  <Slider label="Тонирование" display={`${settings.split}%`} value={settings.split} min={0} max={100} start="Нет" end="Холод/тепло" onChange={(v) => set("split", v)} />
                  <Slider label="Зерно пленки" display={`${settings.grain}%`} value={settings.grain} min={0} max={100} start="Нет" end="Заметно" onChange={(v) => set("grain", v)} />
                  <Slider label="Виньетка" display={`${settings.vignette}%`} value={settings.vignette} min={0} max={100} start="Нет" end="Темный край" onChange={(v) => set("vignette", v)} />
                  <Slider label="Свобода форм" display={`${settings.formVariety}%`} value={settings.formVariety} min={0} max={100} start="Строго" end="Живописно" onChange={(v) => set("formVariety", v)} />
                  <Slider label="Заполнение пробелов" display={`${settings.gapFill}%`} value={settings.gapFill} min={0} max={100} start="Сквозной" end="Плотно" onChange={(v) => set("gapFill", v)} />
                  <Slider label="Затенение (SSAO)" display={`${settings.ssaoStrength}%`} value={settings.ssaoStrength} min={0} max={150} start="Нет" end="Глубоко" onChange={(v) => set("ssaoStrength", v)} />
                  <Slider label="Кастомный шейдер" display={`${settings.masterShader}%`} value={settings.masterShader} min={0} max={100} start="База" end="Максимум" onChange={(v) => set("masterShader", v)} />
                  <div className="adaptive-control">
                    <div><label htmlFor="studio-bodycam">Камера Bodycam (тест)</label><p>Широкий объектив, шум CMOS и резкость.</p></div>
                    <button id="studio-bodycam" className={`toggle ${settings.bodycamEnabled ? "on" : ""}`} role="switch" aria-checked={settings.bodycamEnabled} aria-label="Камера Bodycam" onClick={() => set("bodycamEnabled", !settings.bodycamEnabled)}><span /></button>
                  </div>
                </div>
              </div>
            </div>

            <div className="performance-section">
              <div className="subsection-title"><Cpu size={15} /><h3>Производительность</h3><button aria-label="О целевой частоте кадров" onClick={() => notify("60 FPS - цель, а не гарантия. Для RTX 2060 Super нужна проверка на реальном устройстве.")}><CircleHelp size={14} /></button></div>
              <div className="target-fps">
                <span>Целевая частота</span>
                <div className="select-wrap">
                  <select aria-label="Целевая частота кадров" value={settings.target} onChange={(e) => setSettings((v) => ({ ...v, target: +e.target.value }))}>
                    <option value={60}>60 FPS</option><option value={90}>90 FPS</option><option value={120}>120 FPS</option>
                  </select>
                  <ChevronDown size={12} />
                </div>
              </div>
              <div className="adaptive-control">
                <div><label htmlFor="adaptive">Адаптивное разрешение</label><p>Плавность важнее лишнего пикселя.</p></div>
                <button id="adaptive" className={`toggle ${settings.adaptive ? "on" : ""}`} role="switch" aria-checked={settings.adaptive} aria-label="Адаптивное разрешение" onClick={() => setSettings((v) => ({ ...v, adaptive: !v.adaptive }))}><span /></button>
              </div>
              <div className="gpu-note"><Monitor size={13} /><span>Ориентир: RTX 2060 Super</span><span>1080p</span></div>
            </div>

            <div className="inspector-bottom">
              <button className="apply-button" onClick={apply}>
                {isDirty ? "Применить изменения" : "Настройки применены"}
                {isDirty ? <ArrowRight size={16} /> : <Check size={16} />}
              </button>
              <div className="shader-note"><ShieldCheck size={13} /><span>Свет, погода и слои работают вживую</span></div>
            </div>
          </aside>
        </div>

        <div className="under-workspace">
          <div><span className="tiny-paint-mark" /><p>128 вариантов мазка по форме, 3D слои света и живая природа.</p></div>
          <button onClick={() => setModal("about")}>Как это устроено <ArrowUpRight size={13} /></button>
        </div>
      </main>

      <footer className="statusbar">
        <div className="status-left">
          <span className="engine-status"><span />{softwareMode ? "WebGL 2 · CPU" : "WebGL 2"}</span>
          <span className="footer-divider" />
          <a href="https://patch.gg/blendi/oil-paint" target="_blank" rel="noreferrer">blendi / oil-paint <ArrowUpRight size={11} /></a>
          <span className="footer-version">v1.1.3</span>
        </div>
        <div className="render-stats" aria-live="off">
          <span><i className={stats && stats.fps >= applied.target * 0.9 ? "good" : ""} />{ready && stats?.fps ? stats.fps : "--"} <small>FPS</small></span>
          <span>{ready && stats?.ms ? stats.ms.toFixed(1) : "--"} <small>ms</small></span>
          <span className="resolution-stat">{ready && stats ? `${stats.width} × ${stats.height}` : "Подготовка холста"}</span>
          <span className="stroke-stat">{ready && stats ? `${new Intl.NumberFormat("ru-RU", { notation: "compact", maximumFractionDigits: 1 }).format(stats.strokes)} мазков` : ""}</span>
          <button onClick={() => setModal("help")}><Command size={13} /> Управление <kbd>?</kbd></button>
        </div>
      </footer>

      {toast && <div className="toast" role="status"><Check size={15} /><span>{toast}</span><button onClick={() => setToast("")} aria-label="Закрыть уведомление"><X size={14} /></button></div>}

      {modal && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={(e) => e.stopPropagation()}>
            <IconButton icon={X} label="Закрыть окно" onClick={() => setModal(null)} className="modal-close" />
            {modal === "help" ? (
              <>
                <span className="modal-icon"><Command size={23} /></span>
                <span className="section-overline">СНАЧАЛА ОГЛЯДИТЕСЬ</span>
                <h2 id="modal-title">Ваша прогулка по картине.</h2>
                <p>Нажмите на холст. Мышь станет вашим взглядом, а мир оживет вокруг вас.</p>
                <div className="keyboard-guide">
                  {[["W A S D", "Двигаться по миру"], ["Мышь", "Смотреть вокруг"], ["Shift", "Бежать"], ["Space", "Прыгнуть"], ["Колесико", "Приблизить камеру"], ["V", "Вид от первого лица (север)"], ["Esc", "Освободить курсор"]].map(([key, label]) => (
                    <div key={key}><kbd>{key}</kbd><span>{label}</span></div>
                  ))}
                </div>
                <button className="apply-button" onClick={() => { setModal(null); play(); }}>Отправиться на прогулку <ArrowUpRight size={16} /></button>
              </>
            ) : (
              <>
                <span className="modal-icon"><Paintbrush size={23} /></span>
                <span className="section-overline">МАЛЕНЬКОЕ ИССЛЕДОВАНИЕ ЖИВОПИСИ</span>
                <h2 id="modal-title">Объемный мазок.<br />Живой мир вокруг.</h2>
                <p>Мир, персонаж и физика Oil paint от Blendi сохранены и расширены: 128 процедурных вариантов кисти (16 форм × 8 режимов динамики), 3D-слои краски по освещению и контурное удержание мазков без «ежика».</p>
                <div className="about-points">
                  <div><Layers3 size={18} /><span><strong>Персонаж без «глины» и пробелов</strong>Шляпа с лентой, плащ с 2×2 сеткой мазков и одежда прописаны касательными мазками по форме 3D-тела и тканым рельефом подмалевка.</span></div>
                  <div><Bird size={18} /><span><strong>Живность и структуры вдоль дороги</strong>Олени и полярные лисы, стайки птиц, поваленные брёвна с грибами, ветки, пышные кусты, каменные туры, путевые фонари и бревенчатые арки.</span></div>
                  <div><Clock size={18} /><span><strong>День, ночь, звёзды и погода</strong>Плавный цикл суток с появлением звёзд и луны даже в осеннем лесу, светлячки, дождь/снег и изменение цветовой палитры по погоде.</span></div>
                  <div><Mountain size={18} /><span><strong>3D слои света и грейдинг</strong>Теневой подмалевок, корпусный полутон и контурный свет Rim настраиваются вживую вместе с туманом, bloom и полной цветокоррекцией.</span></div>
                </div>
                <p className="recipe-note">Блок Patch 1.1.3. В локальном рецепте нет контролов. Актуальный API Patch сейчас недоступен.</p>
                <a className="apply-button" href="https://github.com/boj841762-ai/oilpaint/" target="_blank" rel="noreferrer"><Github size={16} /> Открыть оригинальный код <ExternalLink size={14} /></a>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
