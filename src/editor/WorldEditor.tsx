import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ChangeEvent, ReactNode } from 'react';
import {
  ArrowDownToLine, ArrowLeft, ArrowRight, Bird, Box, Camera, Check, ChevronDown, ChevronRight, CloudRain,
  Compass, Crosshair, Eye, EyeOff, Focus, Grid2X2, HelpCircle, Layers3, Leaf, Maximize,
  Moon, Mountain, Move, MousePointer2, Paintbrush, Play, Plus, Redo2, RotateCw, Save,
  Scaling, Search, Shuffle, SlidersHorizontal, Snowflake, Sparkles, SquarePlus, Sun,
  Trash2, TreePine, Undo2, Upload, Waves, Wind, X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AssetArt } from './AssetArt';
import { useProjectHistory } from './history';
import {
  ASSETS, EFFECTS, FAMILIES, ENTRIES, SCENE_NAMES, SHAPES, MOTIONS, WORLD, STORE_KEY, cleanProject,
  defaultPaint, defaultDoc, loadProject, uid, clamp, cleanName,
} from './project';
import type { SceneId, Tool, Paint, WorldKey, ScatterRule, Document, ObjectRecord } from './project';
import './editor.css';

const ICONS: Record<string, LucideIcon> = { tree: TreePine, birch: TreePine, terrain: Mountain, grass: Leaf, leaf: Leaf, water: Waves, snow: Snowflake, home: Box, person: Compass, bird: Bird, box: Box, sky: Sun, moon: Moon, rain: CloudRain, wind: Wind, sparkle: Sparkles };
const TOOLS: [Tool, LucideIcon, string, string][] = [
  ['select', MousePointer2, 'Выделение', 'V'], ['move', Move, 'Перемещение', 'G'], ['rotate', RotateCw, 'Поворот', 'R'],
  ['scale', Scaling, 'Масштаб', 'T'], ['stamp', Paintbrush, 'Размещение ассета', 'B'], ['fly', Compass, 'Свободный полёт', 'F'],
];
const paintModes = [['oil', 'Масло'], ['wash', 'Акварель'], ['mixed', 'Смешанная']] as const;
const weather = [['clear','Ясно'], ['mist','Туман'], ['overcast','Пасмурно'], ['rain','Осадки'], ['storm','Буря']];
const categories = ['Все', 'Деревья', 'Растения', 'Декор', 'Камни'];
const SHADES = ['Тень', 'Полутон', 'Свет', 'Акцент'];
type Selection = { type: 'family' | 'object' | 'asset'; id: string };
type Tab = 'paint' | 'scatter' | 'world';
type RuntimeEvent = { channel?: string; type: string; label?: string; value?: number; xyz?: number[]; speed?: number; fps?: number; width?: number; height?: number; software?: boolean; message?: string; asset?: string; x?: number; z?: number; id?: string; command?: string; url?: string; blob?: Blob };

function Action({ icon: Icon, name, onClick, active, disabled, className }: { icon: LucideIcon; name: string; onClick: () => void; active?: boolean; disabled?: boolean; className?: string }) {
  return <button type="button" className={`ed-icon ${active ? 'active' : ''} ${className ?? ''}`} title={name} aria-label={name} aria-pressed={active} disabled={disabled} onClick={onClick}><Icon size={17} strokeWidth={1.65} /></button>;
}
function Slider({ name, value, min=0, max=100, step=1, unit='%', onChange, onFinish, format }: { name: string; value: number; min?: number; max?: number; step?: number; unit?: string; onChange: (n: number) => void; onFinish?: () => void; format?: string }) {
  return <label className="ed-slider"><span>{name}<output>{format ?? `${+value.toFixed(2)}${unit}`}</output></span><input aria-label={name} type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} onPointerUp={onFinish} onBlur={onFinish} style={{ '--progress': `${(value-min)/(max-min)*100}%` } as CSSProperties} /></label>;
}
function Toggle({ name, value, onChange }: { name: string; value: boolean; onChange: () => void }) {
  return <button type="button" role="switch" aria-label={name} aria-checked={value} className="ed-toggle-row" onClick={onChange}><span>{name}</span><span className={`ed-toggle ${value ? 'on' : ''}`}><i /></span></button>;
}
function MenuSelect({ name, value, option, onChange }: { name: string; value: string; option: [string, string][]; onChange: (v: string) => void }) {
  return <label className="ed-field"><span>{name}</span><div className="ed-select"><select aria-label={name} value={value} onChange={e=>onChange(e.target.value)}>{option.map(([key,label])=><option value={key} key={key}>{label}</option>)}</select><ChevronDown size={12}/></div></label>;
}
function Fold({ title, children, open=false, tag }: { title: string; children: ReactNode; open?: boolean; tag?: string }) {
  return <details className="ed-fold" open={open || undefined}><summary><ChevronDown size={13}/><strong>{title}</strong>{tag&&<small>{tag}</small>}</summary><div className="ed-fold-body">{children}</div></details>;
}
function timeString(time: number) { const v = Math.round(time * 60) % 1440; return `${Math.floor(v/60).toString().padStart(2,'0')}:${(v%60).toString().padStart(2,'0')}`; }

export default function WorldEditor() {
  const { state, edit, undo, redo, finish } = useProjectHistory(loadProject);
  const project = state.current.doc, scene = project.scene, doc = project.docs[scene];
  const [selection, setSelection] = useState<Selection>({ type: 'family', id: 'birch' });
  const [asset, setAsset] = useState('moss-log');
  const [tool, setTool] = useState<Tool>('select');
  const [tab, setTab] = useState<Tab>('paint');
  const [category, setCategory] = useState('Все');
  const [query, setQuery] = useState('');
  const [treeQuery, setTreeQuery] = useState('');
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [play, setPlay] = useState(false);
  const [grid, setGrid] = useState(false);
  const [speed, setSpeed] = useState(12);
  const [camera, setCamera] = useState<number[]>([]);
  const [stats, setStats] = useState<{ fps?: number; width?: number; height?: number }>({});
  const [software, setSoftware] = useState(false);
  const [saved, setSaved] = useState('Локальный проект');
  const [notice, setNotice] = useState('');
  const [help, setHelp] = useState(false);
  const [projectMenu, setProjectMenu] = useState(false);
  const [cameraMenu, setCameraMenu] = useState(false);
  const [assetsOpen, setAssetsOpen] = useState(true);
  const [worldOpen, setWorldOpen] = useState(true);
  const [scatterDraft, setScatterDraft] = useState<Omit<ScatterRule,'asset'>>({ count: 14, seed: 128, offset: 6, scale: 1 });
  const frameRef = useRef<HTMLIFrameElement>(null), stageRef=useRef<HTMLDivElement>(null), importRef=useRef<HTMLInputElement>(null);
  const shelfRef=useRef<HTMLDivElement>(null), toastTimer=useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapshotRef = useRef(project); snapshotRef.current = project;
  const selectedObject = selection.type === 'object' ? doc.objects.find(o => o.id === selection.id) : undefined;
  const paintId = selection.type === 'object' ? selectedObject?.asset ?? asset : selection.id;
  const target = ENTRIES.find(item=>item.id===paintId) ?? FAMILIES[2];
  const paint = doc.paint[paintId] ?? defaultPaint(paintId);
  const scatterAsset = ASSETS.find(a => a.id===paintId) ?? ASSETS.find(a=>a.id===asset) ?? ASSETS[0];
  const rule = doc.rules.find(r => r.asset===scatterAsset.id), scatter = rule ?? scatterDraft;
  const totalGenerated = Math.min(doc.rules.reduce((sum,item)=>sum+item.count,0),160);
  const sceneFamily = scene === 'autumn' ? ['terrain','forest','birch','foliage','grass','character','wildlife','decor','sky'] : scene === 'emberholm' ? ['terrain','forest','foliage','grass','cabin','decor','character','wildlife','sky'] : scene === 'aurora' ? ['terrain','snow','pine','water','cabin','character','wildlife','decor','sky'] : ['terrain','snow','pine','cabin','character','wildlife','decor','sky'];
  const url = `./game/index.html?scene=${scene}&editor=1&clean=1&v=${reload}`;

  const post = useCallback((type: string, value?: unknown) => frameRef.current?.contentWindow?.postMessage({ channel: 'oilpaint-studio', type, value }, location.origin), []);
  const notify = useCallback((message: string) => {
    setNotice(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current=setTimeout(()=>setNotice(''),2900);
  },[]);
  const changeDoc = (fn: (d: Document) => Document, label: string, gesture?: string) => edit(p=>({ ...p, docs: { ...p.docs, [p.scene]: fn(p.docs[p.scene]) } }),label,gesture);
  const updatePaint = (updates: Partial<Paint>, key: string) => changeDoc(d=>({ ...d, paint: { ...d.paint, [paintId]: { ...(d.paint[paintId] ?? defaultPaint(paintId)), enabled: true, ...updates } } }),`Материал: ${target.name}`,`${paintId}/${key}`);
  const setWorld = (key: string, value: number | string | boolean) => changeDoc(d=>({ ...d, world: { ...d.world, [key]: value } }), `Параметр мира`, `world/${key}`);
  const toggleHidden = (id: string) => changeDoc(d=>({ ...d, hidden: d.hidden.includes(id) ? d.hidden.filter(x=>id!==x) : [...d.hidden,id] }), 'Видимость слоя');
  const isHidden = (id: string) => doc.hidden.includes(id);

  useEffect(() => {
    setReady(false); setError(''); setProgress(0); setCamera([]); setStats({}); setPlay(false);
  },[scene,reload]);
  useEffect(() => { if (ready) post('editor-doc',doc); },[doc,ready,post]);
  useEffect(() => { if(ready) post('editor-view',{ enabled:!play, tool, asset, selected:selection.type==='object'?selection.id:'', grid, speed }); },[ready,play,tool,asset,selection,grid,speed,post]);

  function write(show=false) {
    try { localStorage.setItem(STORE_KEY,JSON.stringify(snapshotRef.current)); setSaved('Сохранено локально'); if(show) notify('Проект сохранён на этом устройстве.'); }
    catch { setSaved('Сохранение недоступно'); if(show) notify('Хранилище недоступно. Экспортируйте файл проекта.'); }
  }
  useEffect(() => {
    setSaved('Автосохранение…');
    const timer=setTimeout(()=>write(),400);
    return ()=>clearTimeout(timer);
    // Project changes trigger one debounced write instead of serializing every slider event.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[project]);
  useEffect(() => {
    const store=()=>{ try { localStorage.setItem(STORE_KEY,JSON.stringify(snapshotRef.current)); } catch { /* optional storage */ } };
    addEventListener('pagehide',store); return ()=>removeEventListener('pagehide',store);
  },[]);

  function place(assetId: string, x: number, z: number) {
    const item=ASSETS.find(a=>a.id===assetId);
    if(!item || !Number.isFinite(x) || !Number.isFinite(z)) return;
    if(doc.objects.length>=150){ notify('Достигнут лимит: 150 вручную размещённых объектов.'); return; }
    const object: ObjectRecord = { id:uid(), name:item.name, asset:assetId, x:clamp(x,-499,499,0), z:clamp(z,-499,499,0), y:0, yaw:0, scale:1, scaleY:1, pitch:0, roll:0, tint:'#ffffff', collision:true, action:'static', light:0 };
    changeDoc(d=>({ ...d, objects:[...d.objects,object] }), `Размещён: ${item.name}`);
    setSelection({ type:'object',id:object.id }); notify(`${item.name} добавлен в сцену.`);
  }
  function transformObject(id: string, updates: Partial<ObjectRecord>, gesture?: string) {
    changeDoc(d=>({ ...d, objects:d.objects.map(o=>o.id===id ? { ...o,...updates } : o) }), 'Изменение объекта',gesture);
  }
  function removeSelected() {
    if(!selectedObject) return;
    changeDoc(d=>({ ...d, objects:d.objects.filter(o=>o.id!==selectedObject.id) }),`Удалён: ${selectedObject.name}`);
    setSelection({type:'asset',id:selectedObject.asset});
  }
  function duplicate() {
    if(!selectedObject || doc.objects.length>=150) return;
    const copy={...selectedObject,id:uid(),x:selectedObject.x+1.3,name:`${selectedObject.name} (копия)`};
    changeDoc(d=>({ ...d, objects:[...d.objects,copy] }), 'Копия объекта'); setSelection({type:'object',id:copy.id});
  }
  function setRule(updates: Partial<ScatterRule>, create=false) {
    if(!rule && !create) { setScatterDraft(d=>({...d,...updates})); return; }
    const next={asset:scatterAsset.id,...scatter,...updates};
    changeDoc(d=>({ ...d, rules:[...d.rules.filter(a=>a.asset!==scatterAsset.id),next] }),create ? `Рассеивание: ${scatterAsset.name}` : 'Настройка рассеивания',create?undefined:`scatter/${scatterAsset.id}`);
  }
  function openAsset(id: string, stamp=false) {
    setAsset(id); setSelection({type:'asset',id}); setTab('paint');
    if(stamp) setTool('stamp');
  }
  function switchScene(id: SceneId) {
    if(id===scene) return;
    edit(p=>({...p,scene:id}),`Сцена: ${SCENE_NAMES[id]}`);
    setSelection({type:'family',id:id==='autumn'?'birch':id==='emberholm'?'cabin':'snow'}); setTool('select'); setTab('paint');
  }
  function exportProject() {
    const a=document.createElement('a'), blob=new Blob([JSON.stringify(project,null,2)],{type:'application/json'});
    const link=URL.createObjectURL(blob); a.href=link; a.download='oilpaint-world.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(link),1000);
    setProjectMenu(false); notify('Файл проекта экспортирован.');
  }
  async function importProject(e:ChangeEvent<HTMLInputElement>) {
    const file=e.currentTarget.files?.[0]; e.currentTarget.value='';
    if(!file) return;
    try {
      if(file.size>3e6) throw Error('large');
      const read=JSON.parse(await file.text());
      if(read?.version!==1 || !read.docs) throw Error('schema');
      edit(()=>cleanProject(read),'Импорт проекта');
      notify('Проект импортирован. Нажмите отмену, чтобы вернуть прежний.');
    } catch { notify('Не удалось открыть файл. Выберите JSON, экспортированный из редактора.'); }
    setProjectMenu(false);
  }
  const onCommandRef=useRef<(cmd:string)=>void>(()=>{});
  onCommandRef.current=(cmd) => {
    if(cmd==='undo') undo(); if(cmd==='redo') redo(); if(cmd==='save') write(true); if(cmd==='delete') removeSelected();
    if(cmd==='focus') { if(selectedObject) post('editor-focus',selectedObject.id); else setTool('fly'); }
    if(cmd.startsWith('tool:')) setTool(cmd.slice(5) as Tool);
  };
  const listener=useRef<(event:MessageEvent)=>void>(()=>{});
  listener.current=(event)=>{
    if(event.origin!==location.origin || event.source!==frameRef.current?.contentWindow) return;
    const d=event.data as RuntimeEvent;
    if(d?.channel==='patch-block'&&d.type==='progress') setProgress(clamp(d.value,0,1,0));
    if(d?.channel!=='oilpaint-studio') return;
    if(d.type==='ready'){ setReady(true); setSoftware(!!d.software); setError(''); }
    if(d.type==='error'){ setError(d.message??'WebGL'); setReady(false); }
    if(d.type==='stats') setStats({fps:d.fps,width:d.width,height:d.height});
    if(d.type==='editor-camera'&&Array.isArray(d.xyz)) setCamera(d.xyz);
    if(d.type==='editor-placed'&&d.asset) place(d.asset,Number(d.x),Number(d.z));
    if(d.type==='editor-select'&&d.id&&doc.objects.some(o=>o.id===d.id)){ setSelection({type:'object',id:d.id}); setTab('paint'); }
    if(d.type==='editor-moved'&&d.id) {
      const o=d as unknown as ObjectRecord;
      transformObject(o.id,{x:o.x,z:o.z,y:o.y,yaw:o.yaw,scale:o.scale});
    }
    if(d.type==='editor-command'&&d.command) onCommandRef.current(d.command);
    if(d.type==='escape') setPlay(false);
    if(d.type==='capture-pending') notify('Подготавливаем кадр без интерфейса.');
    if(d.type==='capture-error') notify('Не удалось сохранить кадр. Попробуйте ещё раз.');
    if(d.type==='capture'&&d.blob instanceof Blob&&d.blob.type==='image/png') {
      const url=URL.createObjectURL(d.blob), a=document.createElement('a'); a.href=url; a.download=`oilpaint-${scene}.png`; a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000); notify('Кадр без интерфейса сохранён.');
    }
    if(d.type==='capture'&&d.url?.startsWith('data:image/png')) {
      const a=document.createElement('a'); a.href=d.url; a.download=`oilpaint-${scene}.png`; a.click(); notify('Кадр без интерфейса сохранён.');
    }
  };
  useEffect(()=>{
    const handle=(e:MessageEvent)=>listener.current(e);
    const key=(e:KeyboardEvent)=>{
      const code=e.code;
      const isText=e.target instanceof HTMLElement&&e.target.matches('input:not([type=range]), textarea, select, [contenteditable]');
      if(e.key==='Escape') { setHelp(false); setProjectMenu(false); setCameraMenu(false); setPlay(false); }
      if(isText) return;
      if(e.key==='?') setHelp(true);
      if(e.ctrlKey||e.metaKey){
        if(code==='KeyZ'||code==='KeyY'){e.preventDefault();onCommandRef.current(code==='KeyY'||e.shiftKey?'redo':'undo');}
        if(code==='KeyS'){e.preventDefault();onCommandRef.current('save');}
      } else if(code==='Delete'){e.preventDefault();onCommandRef.current('delete');}
      else if(code==='KeyF') onCommandRef.current('focus');
      else if(code==='KeyB') onCommandRef.current('tool:stamp');
      else if(code==='KeyV') onCommandRef.current('tool:select');
      else if(code==='KeyG') onCommandRef.current('tool:move');
      else if(code==='KeyR') onCommandRef.current('tool:rotate');
      else if(code==='KeyT') onCommandRef.current('tool:scale');
    };
    addEventListener('message',handle); addEventListener('keydown',key);
    return ()=>{removeEventListener('message',handle);removeEventListener('keydown',key);};
  },[]);

  const numericPaint = (key: keyof Pick<Paint,'width'|'length'|'opacity'|'dryness'|'relief'|'density'|'pigment'|'wet'|'bloom'|'washEdge'|'reveal'|'paper'|'spread'|'chance'|'seed'|'formVariety'|'gapFill'|'edgeSoftness'|'angleSpread'|'warp'|'specular'|'subsurface'>, name: string, min=0,max=100,unit='%') =>
    <Slider key={key} name={name} value={paint[key]} min={min} max={max} unit={unit} onChange={x=>updatePaint({[key]:x},key)} onFinish={finish}/>;
  const worldRange = (key:WorldKey) => { const [min,max,step,name]=WORLD[key]; const unit = ['timeOfDay','wind','paintLayers'].includes(key)?'':['sunElevation','sunAzimuth'].includes(key)?'°':'%'; return <Slider key={key} name={name} min={min} max={max} step={step} value={doc.world[key]} unit={unit} format={key==='timeOfDay'?timeString(doc.world.timeOfDay):undefined} onChange={val=>setWorld(key,val)} onFinish={finish}/>; };
  const visibleAssets=ASSETS.filter(a=>(category==='Все'||a.category===category)&&a.name.toLowerCase().includes(query.trim().toLowerCase()));
  const matchesTree=(s:string)=>s.toLowerCase().includes(treeQuery.trim().toLowerCase());

  return <div className={`world-editor ${play?'ed-playing':''}`}>
    <header className="ed-top">
      <a className="ed-brand" href="./" aria-label="Oilpaint World Studio"><span className="ed-logo"><i/><i/><i/></span><span className="ed-brand-title">Oilpaint<span>.</span></span><span className="ed-brand-type">WORLD STUDIO</span></a>
      <div className="ed-header-scene"><span className="ed-live-dot"/><span>Рабочая сцена</span><ChevronRight size={13}/><strong>{SCENE_NAMES[scene]}</strong></div>
      <div className="ed-top-actions">
        <div className="ed-history"><Action icon={Undo2} name="Отменить (Ctrl+Z)" disabled={!state.previous.length} onClick={undo}/><Action icon={Redo2} name="Повторить (Ctrl+Shift+Z)" disabled={!state.next.length} onClick={redo}/></div>
        <div className="ed-project-wrap"><button type="button" className="ed-secondary ed-save" onClick={()=>write(true)}><Save size={15}/><span>Сохранить</span></button><Action name="Импорт и экспорт" icon={ChevronDown} active={projectMenu} onClick={()=>setProjectMenu(!projectMenu)}/>
          {projectMenu&&<div className="ed-menu"><button onClick={exportProject}><ArrowDownToLine size={15}/> Экспорт JSON</button><button onClick={()=>importRef.current?.click()}><Upload size={15}/> Импорт проекта</button><button onClick={()=>{changeDoc(()=>defaultDoc(scene),'Сброс сцены');setProjectMenu(false);notify('Сцена сброшена. Действие можно отменить.');}}><Undo2 size={15}/> Сбросить сцену</button><a href="?mode=studio"><Paintbrush size={15}/> Старая мастерская</a><a href="?mode=unity"><Box size={15}/> Unity-порт и исходники</a></div>}
        </div>
        <input type="file" ref={importRef} accept=".json,application/json" hidden onChange={importProject}/>
        <button type="button" className="ed-primary ed-play" onClick={()=>{const next=!play;setPlay(next);if(next) frameRef.current?.focus();}} disabled={!ready}>{play?<ArrowLeft size={16}/>:<Play size={15} fill="currentColor"/>}{play?'В редактор':'Играть'}</button>
      </div>
    </header>

    <div className="ed-layout">
      <aside className="ed-hierarchy" aria-label="Сцена">
        <div className="ed-panel-title"><Layers3 size={16}/><h2>Сцена</h2><Action icon={Plus} name="Добавить ассет" onClick={()=>{shelfRef.current?.scrollIntoView({ block:'nearest' });setTool('stamp');notify('Выберите ассет, затем нажмите на землю в сцене.');}}/></div>
        <label className="ed-hsearch"><Search size={14}/><input placeholder="Поиск по сцене" aria-label="Поиск по сцене" value={treeQuery} onChange={e=>setTreeQuery(e.target.value)}/></label>
        <div className="ed-tree-scroll">
          <button className="ed-tree-head" onClick={()=>setWorldOpen(!worldOpen)}><ChevronRight size={13} className={worldOpen?'expanded':''}/>{scene==='autumn'?<Leaf size={15}/>:<Moon size={15}/>}<b>{SCENE_NAMES[scene]}</b></button>
          {worldOpen&&<div className="ed-tree-level">{sceneFamily.map(id=>FAMILIES.find(item=>item.id===id)!).filter(f=>matchesTree(f.name)).map(item=>{ const Icon=ICONS[item.icon]??Box; const active=selection.type==='family'&&selection.id===item.id; return <div key={item.id} className={`ed-tree-row ${active?'active':''} ${isHidden(item.id)?'muted':''}`}><button type="button" onClick={()=>{setSelection({type:'family',id:item.id});setTab('paint');}}><Icon size={15}/><span>{item.name}</span></button><Action name={`${isHidden(item.id)?'Показать':'Скрыть'}: ${item.name}`} icon={isHidden(item.id)?EyeOff:Eye} onClick={()=>toggleHidden(item.id)}/></div>; })}</div>}
          <div className="ed-tree-separator"/>
          <button className="ed-tree-head" onClick={()=>setAssetsOpen(!assetsOpen)}><ChevronRight size={13} className={assetsOpen?'expanded':''}/><Box size={15}/><b>Мои объекты</b><small>{doc.objects.length}</small></button>
          {assetsOpen&&<div className="ed-tree-level">{doc.objects.filter(o=>matchesTree(o.name)).map(o=><div key={o.id} className={`ed-tree-row ${selectedObject?.id===o.id?'active':''}`}><button onClick={()=>{setSelection({type:'object',id:o.id});setTab('paint');}} onDoubleClick={()=>post('editor-focus',o.id)}><Box size={14}/><span>{o.name}</span></button></div>)}{doc.objects.length===0&&<p className="ed-empty">Разместите ассет на холсте.</p>}</div>}
          {!!doc.rules.length&&<><div className="ed-tree-separator"/><div className="ed-tree-head ed-tree-static"><Shuffle size={14}/><b>Генерация</b><small>{totalGenerated}</small></div><div className="ed-tree-level">{doc.rules.map(r=><div className="ed-tree-row" key={r.asset}><button onClick={()=>{openAsset(r.asset);setTab('scatter');}}><span>{ASSETS.find(a=>a.id===r.asset)?.name}</span><small>{r.count}</small></button></div>)}</div></>}
        </div>
        <div className="ed-hierarchy-foot"><button onClick={()=>setHelp(true)}><HelpCircle size={15}/> Как пользоваться <kbd>?</kbd></button></div>
      </aside>

      <main className="ed-workspace">
        <div className="ed-viewport">
          <div className="ed-view-toolbar">
            <div className="ed-tools" aria-label="Инструменты редактора">{TOOLS.map(([t,Icon,n,key])=><Action key={t} icon={Icon} name={`${n} (${key})`} active={tool===t&&!play} onClick={()=>{setPlay(false);setTool(t);if(t==='stamp'&&!selectedObject)notify('Нажмите на землю, чтобы разместить выбранный ассет.');}}/>)}</div>
            <div className="ed-view-tools"><label className="ed-scene-switch"><select aria-label="Выбранная сцена" value={scene} onChange={e=>switchScene(e.target.value as SceneId)}><option value="autumn">Осенний лес</option><option value="aurora">Северное сияние</option><option value="emberholm">Эмберхольм</option><option value="foxhollow">Лисья падь</option><option value="facet">Snow Etude</option></select><ChevronDown size={12}/></label><span className="ed-toolbar-rule"/><Action icon={Grid2X2} name="Сетка поверхности" active={grid} onClick={()=>setGrid(!grid)}/><Action icon={Camera} name="Сохранить кадр PNG" onClick={()=>post('capture')} disabled={!ready}/><Action icon={Maximize} name="Полноэкранный холст" onClick={()=>{if(document.fullscreenElement) void document.exitFullscreen?.(); else void stageRef.current?.requestFullscreen?.().catch(()=>notify('Полноэкранный режим недоступен.'));}}/></div>
          </div>
          <div className="ed-stage" ref={stageRef}>
            <img className="ed-poster" src={`./images/${scene}.jpg`} alt="" />
            <iframe key={`${scene}-${reload}`} ref={frameRef} className={`ed-game ${ready?'loaded':''}`} src={url} title={`Oilpaint: ${SCENE_NAMES[scene]}`} allow="fullscreen; gamepad" onLoad={()=>frameRef.current?.contentWindow?.postMessage({channel:'patch-block',type:'hello'},location.origin)}/>
            <div className="ed-camera-control"><button className="ed-view-label" type="button" disabled={play} aria-expanded={cameraMenu&&!play} onClick={()=>setCameraMenu(!cameraMenu)}><span className="ed-label-dot"/>{play?'Режим игры':'Перспектива'} <ChevronDown size={12}/></button>{cameraMenu&&!play&&<div className="ed-menu ed-cameras"><button onClick={()=>{setTool('fly');setCameraMenu(false);}}><Compass size={14}/> Свободный полёт</button><button onClick={()=>{post('editor-top-camera');setCameraMenu(false);}}><Grid2X2 size={14}/> Вид сверху</button><button onClick={()=>{post('editor-reset-camera');setCameraMenu(false);}}><Crosshair size={14}/> К путнику</button></div>}</div>
            {doc.world.bodycamEnabled&&doc.world.bodycamHud&&ready&&<div className="ed-bodycam-hud" aria-hidden="true"><div className="ed-bc-top"><span><i/>REC</span><span>AXON BODY 3 · {scene.toUpperCase()}</span><span>{timeString(doc.world.timeOfDay)}:18 · {stats.fps?`${stats.fps}FPS`:'60FPS'}</span></div><div className="ed-bc-reticle"/><div className="ed-bc-bot"><span>CAM-04 · 1080P/WIDE</span><span>ISO 3200 · {doc.world.weather.toUpperCase()}</span></div></div>}
            {!play&&<div className="ed-compass" aria-hidden="true"><svg width="42" height="42" viewBox="0 0 42 42"><path d="M21 20V5" stroke="#b3bd78"/><path d="m21 20 13 8" stroke="#e19774"/><path d="m21 20-13 8" stroke="#83a2c7"/><circle r="2.5" cx="21" cy="20" fill="#efe1be"/><text x="19" y="7" fill="#d8d9a2">Y</text><text x="33" y="34" fill="#f6bb98">X</text><text x="3" y="34" fill="#a8c6e4">Z</text></svg></div>}
            {!ready&&<div role="status" className={`ed-load ${error?'ed-error':''}`}>{error?<><span>Не удалось открыть холст</span><button onClick={()=>setReload(v=>v+1)}>Повторить</button></>:<><i/><span>Подготовка сцены{progress>0?` · ${Math.round(progress*100)}%`:''}</span></>}</div>}
            {ready&&!play&&<div className="ed-stage-hint">{tool==='stamp'?<><Paintbrush size={13}/> Нажмите на землю: {ASSETS.find(a=>a.id===asset)?.name}</>:<><kbd>ПКМ</kbd> Обзор <kbd>W A S D</kbd> Полёт <kbd>Q E</kbd> Высота</>}</div>}
          </div>
          <div className="ed-view-footer"><span><Compass size={13}/>{play?'Управление путником':'Камера редактора'}</span><span className="ed-coordinates">{camera.length?`X ${camera[0]}   Y ${camera[1]}   Z ${camera[2]}`:'X 0   Y 0   Z 0'}</span><div><label title="Скорость свободного полёта">Скорость <input type="number" aria-label="Скорость полёта" min={1} max={80} value={speed} onChange={e=>setSpeed(clamp(+e.target.value,1,80,12))}/></label><Action name="Вернуть камеру к путнику" icon={Crosshair} onClick={()=>post('editor-reset-camera')}/></div></div>
        </div>

        <section className="ed-library" ref={shelfRef} aria-label="Библиотека ассетов">
          <div className="ed-library-title"><div><Box size={16}/><h2>Библиотека ассетов</h2><span>{ASSETS.length}</span></div><label className="ed-lib-search"><Search size={14}/><input aria-label="Поиск ассетов" placeholder="Поиск ассетов" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
          <div className="ed-library-cats"><div role="group" aria-label="Категория ассетов">{categories.map(c=><button type="button" key={c} className={category===c?'active':''} onClick={()=>{setCategory(c);shelfRef.current?.querySelector('.ed-shelf')?.scrollTo({left:0});}}>{c}</button>)}</div><div className="ed-arrows"><Action icon={ArrowLeft} name="Предыдущие ассеты" onClick={()=>shelfRef.current?.querySelector('.ed-shelf')?.scrollBy({left:-370,behavior:'smooth'})}/><Action icon={ArrowRight} name="Следующие ассеты" onClick={()=>shelfRef.current?.querySelector('.ed-shelf')?.scrollBy({left:370,behavior:'smooth'})}/></div></div>
          <div className="ed-shelf">{visibleAssets.map(a=><button type="button" key={a.id} aria-label={`Ассет: ${a.name}`} aria-pressed={asset===a.id} draggable={!play} className={`ed-asset ${asset===a.id?'active':''}`} onDragStart={e=>{e.dataTransfer.setData('application/x-oilpaint-asset',a.id);e.dataTransfer.effectAllowed='copy';}} onClick={()=>openAsset(a.id)} onDoubleClick={()=>openAsset(a.id,true)}><div className="ed-asset-thumb"><AssetArt type={a.icon}/>{asset===a.id&&<span className="ed-asset-checked"><Check size={10}/></span>}</div><strong title={a.name}>{a.name}</strong></button>)}{visibleAssets.length===0&&<p className="ed-empty">Ничего не найдено. Попробуйте другое название.</p>}</div>
        </section>
      </main>

      <aside className="ed-inspector" aria-label="Инспектор">
        <div className="ed-panel-title"><SlidersHorizontal size={16}/><h2>Инспектор</h2><Action icon={HelpCircle} name="Справка по редактору" onClick={()=>setHelp(true)}/></div>
        <div className="ed-ins-tabs" role="tablist" aria-label="Инспектор">{([['paint','Краска'],['scatter','Генерация'],['world','Мир']] as const).map(([t,label])=><button type="button" key={t} role="tab" aria-selected={tab===t} onClick={()=>setTab(t)}>{label}</button>)}</div>
        <div className="ed-ins-scroll" key={tab}>
          {tab==='paint'&&<>
            <div className="ed-selected"><span className="ed-selected-icon">{selection.type==='family'?<TreePine size={24}/>:<Box size={24}/>}</span><div><h3>{selectedObject?.name??target.name}</h3><p>{selectedObject?'Размещённый объект':selection.type==='family'?'Слой сцены':'Семейство ассетов'}</p></div>{selectedObject&&<Action icon={Focus} name="Фокус на объекте" onClick={()=>post('editor-focus',selectedObject.id)}/>}</div>
            <div className="ed-setting-section" aria-label="Материал"><div className="ed-section-title"><span>Материал</span><button className="ed-inline-note" aria-label="Включить свой материал" role="switch" aria-checked={paint.enabled} onClick={()=>updatePaint({enabled:!paint.enabled},'enabled')}><i className={paint.enabled?'on':''}/>{paint.enabled?'Свой':'Исходный'}</button></div><div className="ed-pills" role="group" aria-label="Тип краски">{paintModes.map(([v,label])=><button type="button" key={v} className={paint.medium===v?'active':''} aria-pressed={paint.medium===v} onClick={()=>updatePaint({medium:v},'medium')}>{label}</button>)}</div></div>
            <div className="ed-setting-section"><div className="ed-section-title"><span>Палитра</span><Action icon={Undo2} name="Восстановить исходную палитру слоя" onClick={()=>changeDoc(d=>{const next={...d.paint};delete next[paintId];return {...d,paint:next};},`Сброс материала: ${target.name}`)}/></div><div className="ed-swatches">{paint.colors.map((color,i)=><label key={i} className="ed-swatch"><span style={{background:color}}><input type="color" aria-label={`Цвет: ${SHADES[i]}`} value={color} onChange={e=>{const colors=[...paint.colors];colors[i]=e.target.value;updatePaint({colors},`color${i}`);}} onBlur={finish}/></span><small>{SHADES[i]}</small></label>)}</div>{numericPaint('opacity','Сила палитры')}</div>
            <Fold title="Форма мазка" tag="24 формы" open>
              <MenuSelect name="Кисть" value={String(paint.shape)} option={SHAPES.map((n,i)=>[String(i-1),n])} onChange={v=>updatePaint({shape:+v},'shape')}/>
              <div className="ed-control-pair">{numericPaint('width','Ширина',40,165)}{numericPaint('length','Длина',40,175)}</div>
              <MenuSelect name="Движение мазка" value={String(paint.motion)} option={MOTIONS.map((n,i)=>[String(i-1),n])} onChange={v=>updatePaint({motion:+v},'motion')}/>
              <div className="ed-control-pair">{numericPaint('density','Покрытие',35,180)}{numericPaint('dryness','Сухость')}{numericPaint('formVariety','Свобода формы')}{numericPaint('gapFill','Заполнение')}{numericPaint('edgeSoftness','Мягкость края')}{numericPaint('angleSpread','Разброс угла')}{numericPaint('warp','Изгиб / вихрь')}{numericPaint('relief','Рельеф кисти',0,180)}{numericPaint('specular','Лак и блик')}{numericPaint('subsurface','Просвечивание')}</div>
            </Fold>
            <Fold title="Акварель и бумага" tag="Лессировка">
              <div className="ed-control-pair">{numericPaint('pigment','Пигмент')}{numericPaint('wet','Намокание')}{numericPaint('bloom','Растекание')}{numericPaint('washEdge','Осадок края')}{numericPaint('reveal','Проявление')}{numericPaint('paper','Тон бумаги')}</div>
              <button className="ed-secondary ed-wide" onClick={()=>updatePaint({medium:'wash'},'medium')}>Включить акварель</button>
            </Fold>
            <Fold title="Вариации по миру" tag="Seed">
              {numericPaint('chance','Доля перекрашенных объектов')}{numericPaint('spread','Разброс оттенков')}
              <label className="ed-field"><span>Сид палитры</span><input type="number" min={0} max={999999} aria-label="Сид палитры" value={paint.seed} onChange={e=>updatePaint({seed:clamp(+e.target.value,0,999999,128)},'seed')} onBlur={finish}/></label>
              <button className="ed-secondary ed-wide" onClick={()=>updatePaint({seed:Math.floor(Math.random()*900000)+1000},'random')}><Shuffle size={14}/> Новый вариант</button>
            </Fold>
            {selectedObject&&<Fold title="Трансформация" open><label className="ed-field"><span>Имя объекта</span><input aria-label="Имя объекта" value={selectedObject.name} onChange={e=>transformObject(selectedObject.id,{name:e.target.value},'name')} onBlur={e=>{if(!e.target.value.trim())transformObject(selectedObject.id,{name:cleanName(e.target.value,target.name)},'name');finish();}}/></label><div className="ed-control-pair"><Slider name="Поворот" min={-360} max={360} unit="°" value={selectedObject.yaw} onChange={yaw=>transformObject(selectedObject.id,{yaw},'yaw')} onFinish={finish}/><Slider name="Масштаб объекта" min={.2} max={5} step={.05} unit="×" value={selectedObject.scale} onChange={scale=>transformObject(selectedObject.id,{scale},'scale')} onFinish={finish}/><Slider name="Высота пропорций" min={.2} max={5} step={.05} unit="×" value={selectedObject.scaleY} onChange={scaleY=>transformObject(selectedObject.id,{scaleY},'scaleY')} onFinish={finish}/><Slider name="Наклон вперёд" min={-180} max={180} unit="°" value={selectedObject.pitch} onChange={pitch=>transformObject(selectedObject.id,{pitch},'pitch')} onFinish={finish}/><Slider name="Крен вбок" min={-180} max={180} unit="°" value={selectedObject.roll} onChange={roll=>transformObject(selectedObject.id,{roll},'roll')} onFinish={finish}/></div><Slider name="Высота над землёй" min={-2} max={12} step={.05} unit=" м" value={selectedObject.y} onChange={y=>transformObject(selectedObject.id,{y},'y')} onFinish={finish}/><div className="ed-object-actions"><button onClick={duplicate}><SquarePlus size={14}/> Копировать</button><button onClick={removeSelected}><Trash2 size={14}/> Удалить</button></div></Fold>}
            {selectedObject&&<Fold title="Объект: физика и поведение" tag="Hello Neighbor Lab"><label className="ed-swatch" style={{alignItems:'flex-start'}}><span style={{background:selectedObject.tint}}><input type="color" aria-label="Оттенок объекта" value={selectedObject.tint} onChange={e=>transformObject(selectedObject.id,{tint:e.target.value},'tint')} onBlur={finish}/></span><small>Оттенок материала</small></label><Toggle name="Коллизия и физика" value={selectedObject.collision} onChange={()=>transformObject(selectedObject.id,{collision:!selectedObject.collision},'collision')}/><MenuSelect name="Поведение объекта" value={selectedObject.action} option={[['static','Стоит неподвижно'],['spin','Медленно вращается'],['bob','Парит и покачивается'],['sway','Качается на ветру'],['glow','Светится и пульсирует']]} onChange={v=>transformObject(selectedObject.id,{action:v as ObjectRecord['action']},'action')}/><Slider name="Собственное свечение" min={0} max={100} unit="%" value={selectedObject.light} onChange={light=>transformObject(selectedObject.id,{light},'light')} onFinish={finish}/></Fold>}
          </>}
          {tab==='scatter'&&<>
            <div className="ed-selected"><span className="ed-selected-icon"><Shuffle size={21}/></span><div><h3>Генерация по сцене</h3><p>Варианты на обочинах тропы</p></div></div>
            <div className="ed-setting-section"><MenuSelect name="Ассет для генерации" value={scatterAsset.id} option={ASSETS.map(a=>[a.id,a.name])} onChange={v=>{setAsset(v);setSelection({type:'asset',id:v});}}/><Slider name="Количество объектов" value={scatter.count} min={1} max={70} unit="" onChange={count=>setRule({count})} onFinish={finish}/><Slider name="Удаление от тропы" value={scatter.offset} min={1.5} max={22} step={.5} unit=" м" onChange={offset=>setRule({offset})} onFinish={finish}/><Slider name="Размер поколения" value={scatter.scale} min={.3} max={3} step={.1} unit="×" onChange={scale=>setRule({scale})} onFinish={finish}/><label className="ed-field"><span>Сид генерации</span><input type="number" aria-label="Сид генерации" min={0} max={999999} value={scatter.seed} onChange={e=>setRule({seed:clamp(+e.target.value,0,999999,128)})} onBlur={finish}/></label><button className="ed-secondary ed-wide" onClick={()=>setRule({seed:Math.floor(Math.random()*800000)+1000},!!rule)}><Shuffle size={14}/> Новый сид</button></div>
            <p className="ed-description">Сид определяет положение, поворот, размер и варианты строения. Объекты не перемешиваются при движении камеры. Настройки активного правила работают сразу.</p>
            {rule&&<button className="ed-secondary ed-wide ed-danger" onClick={()=>changeDoc(d=>({...d,rules:d.rules.filter(x=>x.asset!==scatterAsset.id)}),'Удалено правило генерации')}><Trash2 size={14}/> Удалить это правило</button>}
          </>}
          {tab==='world'&&<>
            <div className="ed-selected"><span className="ed-selected-icon"><Sun size={25}/></span><div><h3>Свет, шейдер и камера</h3><p>Полный контроль сцены в реальном времени</p></div></div>
            <Fold title="Время и погода" open>{worldRange('timeOfDay')}<div className="ed-pills ed-time">{([['Рассвет',6.5],['День',12.5],['Закат',18.25],['Ночь',23]] as const).map(([x,t])=><button key={x} onClick={()=>setWorld('timeOfDay',t)} className={Math.abs(doc.world.timeOfDay-t)<.26?'active':''}>{x}</button>)}</div><MenuSelect name="Погода" value={doc.world.weather} option={weather as [string,string][]} onChange={v=>setWorld('weather',v)}/><Toggle name="Смена дня и ночи" value={doc.world.dayCycle} onChange={()=>setWorld('dayCycle',!doc.world.dayCycle)}/>{worldRange('wind')}</Fold>
            <Fold title="Свет и тени" tag="Sun / AO" open><div className="ed-control-pair">{(['sunElevation','sunAzimuth','sunIntensity','ambientIntensity','shadowStrength','shadowSoftness','shadowWarmth','lanternPower','auroraPower'] as WorldKey[]).map(worldRange)}</div></Fold>
            <Fold title="Кастомный шейдер" tag="AAA Pipeline" open><div className="ed-control-pair">{(['masterShader','ssaoStrength','specularSheen','subsurface','bounceLight','toneMap','sharpen','farDetail'] as WorldKey[]).map(worldRange)}</div></Fold>
            <Fold title="Тестовая камера: Bodycam" tag="REC"><Toggle name="Включить камеру Bodycam" value={doc.world.bodycamEnabled} onChange={()=>setWorld('bodycamEnabled',!doc.world.bodycamEnabled)}/><Toggle name="Телеметрия REC / HUD" value={doc.world.bodycamHud} onChange={()=>setWorld('bodycamHud',!doc.world.bodycamHud)}/><div className="ed-control-pair">{(['bodycamFisheye','bodycamChroma','bodycamNoise','bodycamScanlines','bodycamShake','bodycamSharpness','bodycamVignette','bodycamContrast'] as WorldKey[]).map(worldRange)}</div></Fold>
            <Fold title="Эффекты и видимость" open>{EFFECTS.map(f=><Toggle key={f.id} name={f.name} value={!isHidden(f.id)} onChange={()=>toggleHidden(f.id)}/>)}</Fold>
            <Fold title="Атмосфера и глубина">{(['volumetric','atmosphere','softness','depth','bloom','grain','vignette','split','paper'] as WorldKey[]).map(worldRange)}</Fold>
            <Fold title="Цветокоррекция"><div className="ed-control-pair">{(['exposure','bright','contrast','sat','warm','tint','shadows','highs'] as WorldKey[]).map(worldRange)}</div></Fold>
            <Fold title="Общие параметры мазка" tag="Кисти"><div className="ed-control-pair">{(['harmony','clarity','impasto','life','contain','colorVariety','formVariety','gapFill','edgeSoftness','angleSpread','strokeWarp','paintLayers','shadowLayer','midLayer','rimLayer'] as WorldKey[]).map(worldRange)}</div></Fold>
            <Fold title="Плотность и детали"><div className="ed-control-pair">{(['ground','foliage','grass','birch','snow','lushness','relief','character','decor','wildlife'] as WorldKey[]).map(worldRange)}</div></Fold>
            <Fold title="Производительность" tag="WebGL2">{worldRange('renderScale')}<Toggle name="Адаптивное разрешение" value={doc.world.adaptive} onChange={()=>setWorld('adaptive',!doc.world.adaptive)}/><MenuSelect name="Цель FPS" value={String(doc.world.target)} option={[30,60,90,120].map(i=>[String(i),`${i} FPS`])} onChange={v=>setWorld('target',+v)}/></Fold>
          </>}
        </div>
        <div className="ed-ins-footer"><button type="button" className="ed-primary ed-apply" onClick={()=>{if(tab==='scatter'){setRule({},true);notify('Правило генерации применено.');}else if(tab==='world'){write(true);}else {setTab('scatter');}}}>{tab==='scatter'?<Shuffle size={15}/>:tab==='world'?<Save size={15}/>:<Shuffle size={15}/>} {tab==='scatter'?'Сгенерировать на сцене':tab==='world'?'Сохранить настройки':'Варианты по сцене'}<ArrowRight size={15}/></button><span><i className="ed-live-dot"/> {tab==='scatter'?'Положение фиксируется сидом':'Изменения в реальном времени'}</span></div>
      </aside>
    </div>

    <footer className="ed-bottom"><span><span className="ed-live-dot"/> {software?'WebGL 2 · CPU preview':'WebGL 2'}</span><span className="ed-bottom-path">OILPAINT / WORLD STUDIO</span><span>{doc.objects.length+totalGenerated} ассетов <i/> {saved}</span><span className="ed-bottom-performance">{stats.width?`${stats.width} × ${stats.height}`:'Подготовка кадра'}<i/>{stats.fps?`${stats.fps} FPS`:'— FPS'}</span><button onClick={()=>setHelp(true)} aria-label="Справка"><HelpCircle size={14}/></button></footer>
    {notice&&<div className="ed-toast" role="status"><Check size={16}/>{notice}<Action icon={X} name="Закрыть уведомление" onClick={()=>setNotice('')}/></div>}
    {help&&<div className="ed-scrim" onClick={()=>setHelp(false)}><div className="ed-help" role="dialog" aria-modal="true" aria-label="Помощь" onClick={e=>e.stopPropagation()}><div><span>WORLD STUDIO / УПРАВЛЕНИЕ</span><Action icon={X} name="Закрыть справку" onClick={()=>setHelp(false)}/></div><h2>Мир как холст</h2><p>Редактор работает на том же живом 3D-холсте, что и игра. Изменения красок, погоды и размещения не перезагружают сцену.</p><dl><dt>ПКМ + мышь</dt><dd>Свободный обзор. В режиме «Полёт» работает и перетаскивание левой кнопкой.</dd><dt>W A S D / Q E</dt><dd>Полёт и высота, Shift ускоряет, колесо меняет скорость.</dd><dt>Кисть</dt><dd>Выберите ассет, включите инструмент «Размещение» и нажмите на землю.</dd><dt>Краска / Генерация</dt><dd>Настройте семейство. Доля покрытия и сид выбирают экземпляры; правило рассеивания расставляет новые объекты вдоль тропы.</dd><dt>Ctrl+Z / Ctrl+Shift+Z</dt><dd>Отмена и повтор. Ctrl+S сохраняет локально.</dd></dl><button className="ed-primary ed-wide" onClick={()=>setHelp(false)}>Вернуться к холсту <ArrowRight size={15}/></button></div></div>}
  </div>;
}