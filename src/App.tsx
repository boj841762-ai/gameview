import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BRUSHES } from './game/brushes';
import { Engine, Hud } from './game/engine';
import { DEFAULTS, PRESETS, Settings } from './game/settings';

const STORE = 'oilpaint-settings-v2';

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return { ...DEFAULTS };
}

type NumKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings];

interface SliderDef { key: NumKey; label: string; min: number; max: number; step: number; hint?: string }

const GRADE: SliderDef[] = [
  { key: 'exposure', label: 'Экспозиция', min: -2, max: 2, step: 0.02, hint: 'EV' },
  { key: 'brightness', label: 'Яркость', min: -1, max: 1, step: 0.01 },
  { key: 'contrast', label: 'Контраст', min: 0.5, max: 1.8, step: 0.01 },
  { key: 'highlights', label: 'Выделение (света)', min: -1, max: 1, step: 0.01 },
  { key: 'shadows', label: 'Тени', min: -1, max: 1, step: 0.01 },
  { key: 'saturation', label: 'Насыщенность', min: 0, max: 2, step: 0.01 },
  { key: 'vibrance', label: 'Сочность', min: -1, max: 1, step: 0.01 },
  { key: 'warmth', label: 'Тепло', min: -1, max: 1, step: 0.01 },
  { key: 'tint', label: 'Оттенок (зел. ↔ пурп.)', min: -1, max: 1, step: 0.01 },
  { key: 'hue', label: 'Сдвиг тона', min: -90, max: 90, step: 1, hint: '°' },
  { key: 'gamma', label: 'Гамма', min: 0.6, max: 1.6, step: 0.01 },
  { key: 'coolShadows', label: 'Холодные тени', min: 0, max: 1, step: 0.01 },
  { key: 'warmLights', label: 'Тёплые света', min: 0, max: 1, step: 0.01 },
];
const LIGHT: SliderDef[] = [
  { key: 'shadowStrength', label: 'Сила теней', min: 0, max: 1, step: 0.01 },
  { key: 'shadowSoft', label: 'Мягкость теней', min: 0.4, max: 5, step: 0.05 },
  { key: 'sunSize', label: 'Размер солнца', min: 0.004, max: 0.06, step: 0.001 },
  { key: 'rays', label: 'Лучи сквозь стволы', min: 0, max: 2.5, step: 0.02 },
  { key: 'fog', label: 'Плотность дымки', min: 0, max: 3, step: 0.02 },
  { key: 'aerial', label: 'Воздушная перспектива', min: 0, max: 1.6, step: 0.02 },
  { key: 'fgDark', label: 'Тёмный передний план', min: 0.3, max: 1, step: 0.01 },
  { key: 'wind', label: 'Ветер', min: 0, max: 3, step: 0.05 },
];
const PAINT: SliderDef[] = [
  { key: 'impasto', label: 'Импасто (рельеф мазка)', min: 0, max: 2, step: 0.02 },
  { key: 'dabScale', label: 'Размер мазков', min: 0.5, max: 1.8, step: 0.02 },
  { key: 'density', label: 'Плотность мазков', min: 0.15, max: 1, step: 0.01 },
];
const FINISH: SliderDef[] = [
  { key: 'bloom', label: 'Bloom', min: 0, max: 2.5, step: 0.02 },
  { key: 'bloomThreshold', label: 'Порог bloom', min: 0.3, max: 1.6, step: 0.01 },
  { key: 'bloomRadius', label: 'Радиус bloom', min: 0.4, max: 2.5, step: 0.02 },
  { key: 'canvas', label: 'Холст / бумага', min: 0, max: 1.2, step: 0.01 },
  { key: 'grain', label: 'Зерно', min: 0, max: 0.3, step: 0.005 },
  { key: 'vignette', label: 'Виньетка', min: 0, max: 1.2, step: 0.01 },
  { key: 'renderScale', label: 'Разрешение рендера', min: 0.4, max: 1, step: 0.05 },
];
const COLOURS: { key: 'hazeCol' | 'hazeSunCol' | 'skyTop' | 'skyHor' | 'sunCol'; label: string }[] = [
  { key: 'hazeCol', label: 'Дымка' },
  { key: 'hazeSunCol', label: 'Дымка у солнца' },
  { key: 'skyTop', label: 'Зенит' },
  { key: 'skyHor', label: 'Горизонт' },
  { key: 'sunCol', label: 'Солнце' },
];

function Slider({ d, s, set }: { d: SliderDef; s: Settings; set: (k: NumKey, v: number) => void }) {
  const v = s[d.key] as number;
  const changed = Math.abs(v - (DEFAULTS[d.key] as number)) > 1e-6;
  return (
    <label className="block select-none">
      <div className="flex items-baseline justify-between text-[11px] leading-4 text-amber-100/80">
        <span onDoubleClick={() => set(d.key, DEFAULTS[d.key] as number)} title="двойной клик — сброс" className={changed ? 'text-amber-300' : ''}>{d.label}</span>
        <span className="tabular-nums text-amber-200/60">{v.toFixed(d.step < 0.01 ? 3 : d.step < 1 ? 2 : 0)}{d.hint ?? ''}</span>
      </div>
      <input
        type="range" min={d.min} max={d.max} step={d.step} value={v}
        onChange={(e) => set(d.key, +e.target.value)}
        onPointerUp={(e) => (e.target as HTMLInputElement).blur()}
        className="paint-range w-full"
      />
    </label>
  );
}

function Section({ title, children, open = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group border-b border-amber-100/10 py-2">
      <summary className="flex cursor-pointer list-none items-center justify-between text-[12px] font-semibold uppercase tracking-[0.14em] text-amber-200">
        {title}
        <span className="text-amber-200/50 transition group-open:rotate-90">›</span>
      </summary>
      <div className="mt-2 space-y-1.5">{children}</div>
    </details>
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const [s, setS] = useState<Settings>(loadSettings);
  const sRef = useRef(s);
  const [status, setStatus] = useState('Грунтуем холст…');
  const [hud, setHud] = useState<Hud | null>(null);
  const [panel, setPanel] = useState(false);
  const [ui, setUi] = useState(true);
  const [hint, setHint] = useState(true);
  const [activePreset, setActivePreset] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    sRef.current = s;
    engineRef.current?.setSettings(s);
    try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* ignore */ }
  }, [s]);

  useEffect(() => {
    const e = new Engine(canvasRef.current!, setHud, setStatus);
    e.settings = { ...sRef.current };
    e.onAdapt = (scale) => setS((p) => ({ ...p, renderScale: scale }));
    engineRef.current = e;
    (window as any).__engine = e;
    e.init().then(() => { (window as any).__ready = true; }).catch((err) => {
      console.error(err);
      setError(String(err?.message ?? err));
    });
    return () => e.dispose();
  }, []);

  useEffect(() => {
    const kd = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement;
      if (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range') return;
      if (ev.code === 'KeyG') setPanel((p) => !p);
      if (ev.code === 'KeyH') setHint((p) => !p);
      if (ev.code === 'KeyU') setUi((p) => !p);
    };
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  }, []);

  const setNum = useCallback((k: NumKey, v: number) => { setActivePreset(''); setS((p) => ({ ...p, [k]: v })); }, []);
  const applyPreset = (id: string) => {
    const p = PRESETS.find((x) => x.id === id)!;
    setActivePreset(id);
    setS((cur) => ({ ...DEFAULTS, ...p.values, seed: cur.seed, renderScale: cur.renderScale, density: cur.density }));
  };
  const shot = async () => {
    const b = await engineRef.current?.screenshot();
    if (!b) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = 'oil-paint.png';
    a.click();
  };
  const brushes = useMemo(() => BRUSHES, []);
  const loading = !!status;
  const nearest = hud && engineRef.current && !hud.won ? engineRef.current.nearestLeaf() : null;

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#2a1a14] font-sans text-amber-50">
      <canvas ref={canvasRef} className="block h-full w-full cursor-crosshair" />

      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 p-8 text-center">
          <div className="max-w-md space-y-2">
            <div className="text-xl font-semibold text-amber-300">Не удалось запустить WebGL2</div>
            <div className="text-sm text-amber-100/70">{error}</div>
          </div>
        </div>
      )}

      {loading && !error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-[radial-gradient(ellipse_at_center,#5a3a22,#1e120d)]">
          <div className="relative h-2 w-64 overflow-hidden rounded-full bg-amber-100/10">
            <div className="loader-stroke absolute inset-y-0 w-1/2 rounded-full bg-gradient-to-r from-orange-500 via-amber-300 to-yellow-200" />
          </div>
          <div className="text-sm tracking-[0.25em] text-amber-200 uppercase">{status}</div>
        </div>
      )}

      {!loading && ui && hud && (
        <>
          <div className="pointer-events-none absolute top-4 left-4 space-y-1">
            <div className="font-serif text-2xl tracking-wide text-amber-100 drop-shadow-[0_2px_6px_rgba(60,20,0,0.7)]">Oil&nbsp;Paint</div>
            <div className="text-[11px] tracking-[0.2em] text-amber-200/70 uppercase">осенний лес · мир из мазков</div>
          </div>

          <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 text-center">
            <div className="rounded-full border border-amber-300/30 bg-black/30 px-4 py-1.5 text-sm backdrop-blur-sm">
              <span className="text-amber-300">✦</span> золотые листья{' '}
              <b className="tabular-nums text-amber-200">{hud.collected}</b>
              <span className="text-amber-100/50"> / {hud.total}</span>
              {nearest && nearest.d < 1e8 && <span className="ml-3 text-[11px] text-amber-100/60">ближайший · {Math.round(nearest.d)} м</span>}
            </div>
            {hud.toast && <div className="mt-2 animate-pulse text-sm font-medium text-amber-200 drop-shadow">{hud.toast}</div>}
            {hud.won && <div className="mt-2 text-base font-semibold text-yellow-200 drop-shadow">Осень в полной красе — листья летят!</div>}
          </div>

          <div className="absolute top-4 right-4 flex gap-2">
            <button onClick={() => setPanel((p) => !p)} className="rounded-lg border border-amber-300/30 bg-black/35 px-3 py-1.5 text-sm backdrop-blur-sm transition hover:bg-black/55">
              🎨 Палитра <kbd className="ml-1 rounded bg-white/10 px-1 text-[10px]">G</kbd>
            </button>
          </div>

          {hint && (
            <div className="pointer-events-none absolute bottom-4 left-4 max-w-xs space-y-0.5 rounded-lg bg-black/30 p-3 text-[11px] leading-5 text-amber-50/85 backdrop-blur-sm">
              <div><b className="text-amber-300">WASD</b> — идти · <b className="text-amber-300">Shift</b> — бежать · <b className="text-amber-300">Пробел</b> — прыжок</div>
              <div><b className="text-amber-300">Мышь</b> — смотреть (клик захватывает курсор) · <b className="text-amber-300">колесо</b> — расстояние</div>
              <div><b className="text-amber-300">V</b> — от первого лица · <b className="text-amber-300">G</b> — палитра · <b className="text-amber-300">U</b> — скрыть интерфейс · <b className="text-amber-300">H</b> — скрыть подсказку</div>
              <div className="text-amber-200/70">Найди золотые лучи света на тропе и у воды.</div>
            </div>
          )}
          <div className="pointer-events-none absolute right-4 bottom-4 text-right text-[10px] leading-4 text-amber-100/40">
            {hud.fps} fps · {(hud.dabs / 1000).toFixed(0)}k мазков · {Math.round(hud.scale * 100)}%
          </div>
        </>
      )}

      {!loading && !ui && (
        <button onClick={() => setUi(true)} className="absolute top-3 right-3 rounded bg-black/20 px-2 py-1 text-[10px] text-amber-100/30 hover:text-amber-100">U</button>
      )}

      {/* the palette: colour grade, light, paint, finish, brushes */}
      <aside
        className={`absolute top-0 right-0 bottom-0 z-10 w-[320px] max-w-[92vw] overflow-y-auto border-l border-amber-100/10 bg-[#1b110d]/90 p-4 backdrop-blur-md transition-transform duration-300 ${panel && ui ? 'translate-x-0' : 'translate-x-full'}`}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="font-serif text-lg text-amber-100">Палитра мира</div>
          <button onClick={() => setPanel(false)} className="rounded px-2 text-amber-100/60 hover:text-amber-100">✕</button>
        </div>

        <div className="mb-3 grid grid-cols-2 gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.id} onClick={() => applyPreset(p.id)} title={p.note}
              className={`rounded-md border px-2 py-1.5 text-left text-[11px] leading-4 transition ${activePreset === p.id ? 'border-amber-300 bg-amber-400/20 text-amber-100' : 'border-amber-100/15 bg-white/5 text-amber-100/80 hover:bg-white/10'}`}
            >
              <div className="font-semibold">{p.name}</div>
              <div className="text-[10px] text-amber-100/50">{p.note}</div>
            </button>
          ))}
        </div>

        <Section title="Гамма и цвет" open>
          {GRADE.map((d) => <Slider key={d.key} d={d} s={s} set={setNum} />)}
        </Section>
        <Section title="Свет и воздух">
          {LIGHT.map((d) => <Slider key={d.key} d={d} s={s} set={setNum} />)}
          <div className="grid grid-cols-5 gap-1 pt-1">
            {COLOURS.map((c) => (
              <label key={c.key} className="flex flex-col items-center gap-1 text-center text-[9px] leading-3 text-amber-100/60">
                <input type="color" value={s[c.key]} onChange={(e) => { setActivePreset(''); setS((p) => ({ ...p, [c.key]: e.target.value })); }} className="h-7 w-full cursor-pointer rounded border border-amber-100/20 bg-transparent p-0" />
                {c.label}
              </label>
            ))}
          </div>
        </Section>
        <Section title="Мазок">
          {PAINT.map((d) => <Slider key={d.key} d={d} s={s} set={setNum} />)}
          <div className="flex items-center gap-2 pt-1">
            <span className="text-[11px] text-amber-100/80">Seed кисти</span>
            <input type="number" value={s.seed} onChange={(e) => setS((p) => ({ ...p, seed: +e.target.value || 0 }))} className="w-20 rounded border border-amber-100/20 bg-black/30 px-1.5 py-0.5 text-xs" />
            <button onClick={() => setS((p) => ({ ...p, seed: Math.floor(Math.random() * 9999) }))} className="rounded border border-amber-100/20 px-2 py-0.5 text-xs hover:bg-white/10">🎲</button>
          </div>
          <div className="text-[10px] leading-4 text-amber-100/45">Seed переписывает всё: остроту кончика, изгиб, зернистость, прозрачность по длине — у каждого мазка.</div>
        </Section>
        <Section title="Постобработка">
          {FINISH.map((d) => <Slider key={d.key} d={d} s={s} set={setNum} />)}
        </Section>
        <Section title="Кисти">
          <div className="space-y-2">
            {brushes.map((b, i) => (
              <div key={i} className="rounded-md border border-amber-100/10 bg-white/5 p-2">
                <div className="flex items-baseline justify-between text-[12px]"><b className="text-amber-200">{b.name}</b><span className="text-[10px] text-amber-100/40">№{i}</span></div>
                <div className="text-[10px] leading-4 text-amber-100/60">{b.info}</div>
                <div className="mt-1 flex flex-wrap gap-1 text-[9px] text-amber-100/70">
                  {[
                    ['σ ширины', b.sw], ['σ длины', b.sl], ['кончик', b.tip], ['сухость', b.dry], ['щетина', b.bf], ['край', b.edgeAmp], ['импасто', b.impasto],
                  ].map(([k, v]) => <span key={k as string} className="rounded bg-black/30 px-1.5 py-0.5">{k} {v}</span>)}
                </div>
              </div>
            ))}
            <div className="text-[10px] leading-4 text-amber-100/45">Ширина, вытянутость и острота кончика берутся из нормального распределения: большинство мазков средние, редкие выбросы дают живость. Контур — полигон из 4–7 вершин со случайным смещением каждой, SDF с шумом по краю.</div>
          </div>
        </Section>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button onClick={() => engineRef.current?.replay()} className="rounded-md bg-amber-500/90 px-2 py-2 text-xs font-semibold text-[#2a1408] hover:bg-amber-400">🖌 Перерисовать</button>
          <button onClick={() => { setStatus('Грунтуем холст…'); engineRef.current?.build(Math.floor(Math.random() * 99999) + 1).then(() => {}); }} className="rounded-md bg-orange-600/90 px-2 py-2 text-xs font-semibold hover:bg-orange-500">🍂 Новый лес</button>
          <button onClick={shot} className="rounded-md border border-amber-100/20 px-2 py-2 text-xs hover:bg-white/10">📷 Снимок</button>
          <button onClick={() => { setActivePreset('gold'); setS({ ...DEFAULTS }); }} className="rounded-md border border-amber-100/20 px-2 py-2 text-xs hover:bg-white/10">↺ Сброс</button>
        </div>
      </aside>
    </div>
  );
}
