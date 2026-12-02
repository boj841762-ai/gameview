import {
  AlertTriangle, ArrowLeft, Box, Check, Code2, Download, FileArchive, FolderTree,
  Gamepad2, Layers3, Paintbrush, Sun, Volume2,
} from 'lucide-react';
import type { CSSProperties } from 'react';

const shell: CSSProperties = {
  minHeight: '100vh', color: '#eee6d3', background: 'radial-gradient(circle at 20% 0%, #38291d 0%, #1d1b17 44%, #151310 100%)',
  fontFamily: 'Golos, Arial, sans-serif', padding: '28px max(18px, 5vw) 60px', boxSizing: 'border-box',
};
const hero: CSSProperties = { maxWidth: 1120, margin: '0 auto', display: 'grid', gridTemplateColumns: 'minmax(0,1.25fr) minmax(280px,.75fr)', gap: 28, alignItems: 'stretch' };
const card: CSSProperties = { background: '#24211cdd', border: '1px solid #4a3d2d', borderRadius: 12, padding: 24, boxShadow: '0 18px 45px #0e0b0880' };
const grid: CSSProperties = { maxWidth: 1120, margin: '26px auto 0', display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(250px,1fr))', gap: 16 };
const badge: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', color: '#e8b56d', border: '1px solid #6b512f', background: '#3b2f20', borderRadius: 999, padding: '5px 11px' };
const button: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 10, justifyContent: 'center', background: '#e7b577', color: '#2e2115', border: '1px solid #f1c189', borderRadius: 7, padding: '12px 18px', fontWeight: 700, textDecoration: 'none', marginTop: 20 };
const small: CSSProperties = { color: '#b3a790', fontSize: 13, lineHeight: 1.65 };
const code: CSSProperties = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12, color: '#d7c6a4', whiteSpace: 'pre-wrap', lineHeight: 1.65, background: '#181510', border: '1px solid #3c3228', borderRadius: 8, padding: 14 };
const warn: CSSProperties = { ...card, borderColor: '#775239', background: '#34251cdd' };
const row: CSSProperties = { display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 10 };

const features = [
  { icon: Paintbrush, title: 'Живописные шейдеры', text: '24 SDF-формы мазка, импасто-рельеф, анизотропный блеск масла, notan-группировка и синий шум.' },
  { icon: Layers3, title: 'Четыре сцены', text: 'Autumn, Aurora, Foxhollow и Facet с процедурным рельефом, небом, дальними хребтами и снегом.' },
  { icon: Gamepad2, title: 'Игровой цикл', text: 'CharacterController, первое/третье лицо, E-взаимодействие, двери, лодка, костёр, фонарь, ведро и верёвка.' },
  { icon: Volume2, title: 'Синтез звука', text: 'Ветер, вода, огонь, птицы, листва, семь типов шагов и скрипы — только AudioClip в памяти.' },
  { icon: Sun, title: 'Постобработка', text: 'CAS-резкость, галоция, ACES-кривая, глубинный туман, цветокоррекция и оптика Bodycam.' },
  { icon: FolderTree, title: 'Без внешних ассетов', text: 'Все меши, текстуры и звуки генерируются кодом; в манифесте только встроенные модули Unity.' },
];

const tree = `OilpaintUnity/
├── Assets/Oilpaint/Editor/OilpaintProjectSetup.cs
├── Assets/Oilpaint/Scripts/
│   ├── BrushBatch.cs · OilpaintMath.cs · OilpaintSettings.cs
│   ├── ProceduralTextures.cs · OilpaintAudio.cs
│   ├── OilpaintInteractable.cs · OilpaintPlayer.cs
│   ├── OilpaintWorld.cs · OilpaintPost.cs · OilpaintGame.cs
├── Assets/Oilpaint/Shaders/
│   ├── PainterDabs.shader · PainterGround.shader
│   ├── PainterSky.shader · PainterPost.shader
├── Packages/manifest.json · ProjectSettings/ProjectVersion.txt
└── README.md`;

export default function UnityPort() {
  const zipUrl = new URL('OilpaintUnity.zip', document.baseURI).href;
  return (
    <div style={shell}>
      <div style={{ maxWidth: 1120, margin: '0 auto 22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <a href="./" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#c8b494', textDecoration: 'none', fontSize: 13 }}><ArrowLeft size={16}/> Вернуться в редактор</a>
        <span style={badge}><Box size={13}/> Unity 2022.3 LTS · Built-in RP</span>
      </div>

      <section style={hero}>
        <div style={card}>
          <span style={badge}><Code2 size={13}/> Source port</span>
          <h1 style={{ font: '400 clamp(30px,4.4vw,52px)/1.05 Instrument, Georgia, serif', margin: '18px 0 10px', color: '#f2d6a5' }}>Oilpaint Living World<br/>на Unity</h1>
          <p style={{ ...small, fontSize: 15, marginTop: 0 }}>Перенос браузерной three.js/WebGL игры в самодостаточный проект на C# и ShaderLab. Процедурные сцены, мазки, свет, интерактивные объекты и звук — без скачанных моделей, текстур и сэмплов.</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
            <span style={badge}><Check size={13}/> 4 сцены</span>
            <span style={badge}><Check size={13}/> 4 шейдера</span>
            <span style={badge}><Check size={13}/> 7 поверхностей шагов</span>
            <span style={badge}><Check size={13}/> Bodycam</span>
          </div>
          <a href={zipUrl} download="OilpaintUnity.zip" style={button}><Download size={18}/> Скачать исходный проект Unity</a>
          <p style={{ ...small, marginBottom: 0 }}>Архив также доступен по прямой ссылке <code>OilpaintUnity.zip</code>.</p>
        </div>
        <div style={card}>
          <div style={{ ...row, color: '#e8b56d', fontWeight: 700 }}><FileArchive size={19}/> Что внутри архива</div>
          <pre style={code}>{tree}</pre>
          <p style={{ ...small, marginBottom: 0 }}>Редакторский скрипт при первом импорте сам создаст <code>Assets/Scenes/Oilpaint.unity</code> и добавит сцену в Build Settings.</p>
        </div>
      </section>

      <section style={grid}>
        {features.map(({ icon: Icon, title, text }) => (
          <article key={title} style={card}>
            <div style={{ ...row, color: '#e8b56d', fontWeight: 700 }}><Icon size={19}/>{title}</div>
            <p style={{ ...small, margin: 0 }}>{text}</p>
          </article>
        ))}
      </section>

      <section style={{ ...hero, marginTop: 26, gridTemplateColumns: '1fr 1fr' }}>
        <div style={card}>
          <h2 style={{ color: '#f0d2a4', font: '400 24px Instrument, Georgia, serif', margin: '0 0 12px' }}>Как запустить</h2>
          <ol style={{ ...small, paddingLeft: 20, margin: 0 }}>
            <li>Распакуйте архив и откройте папку <code>OilpaintUnity</code> через Unity Hub.</li>
            <li>Используйте Unity 2022.3 LTS с Built-in Render Pipeline.</li>
            <li>В Player → Active Input Handling выберите <b>Input Manager (Old)</b> или <b>Both</b>.</li>
            <li>Дождитесь авто-создания сцены или вызовите <b>Oilpaint → Regenerate Bootstrap Scene</b>.</li>
            <li>Нажмите Play. WASD, мышь, Shift, Space, V, E, 1–4, M, H.</li>
          </ol>
        </div>
        <div style={warn}>
          <div style={{ ...row, color: '#eeaa7b', fontWeight: 700 }}><AlertTriangle size={19}/> Честный статус сборки</div>
          <p style={{ ...small, margin: 0 }}>В этой браузерной песочнице нет Unity Editor и Unreal Editor. Поэтому здесь подготовлен <b>полный исходный проект Unity</b>, но <b>не скомпилированный билд</b>: не собирались .exe, WebGL, Android и не измерялись FPS, покрытие и аудио-пробы в Unity. Unreal-порт не реализован — выбран один движок, как и допускал запрос. Браузерная версия продолжает работать без изменений.</p>
        </div>
      </section>
    </div>
  );
}
