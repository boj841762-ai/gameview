// The game: renderer, one picture of the still world's shade, the wanderer, the camera, the leaves to find.
import * as THREE from 'three';
import { buildFigure } from './figure';
import { Post } from './post';
import { DEFAULTS, Settings } from './settings';
import { createShared, Shared, SUN_DIR } from './shaders';
import { PATH, POND, SPAWN } from './terrain';
import { buildWorld, World } from './world';

THREE.ColorManagement.enabled = false;

export interface Hud {
  fps: number;
  frameMs: number;
  collected: number;
  total: number;
  dabs: number;
  mode: 'third' | 'first';
  locked: boolean;
  won: boolean;
  toast: string;
  scale: number;
}

const hexVec = (s: string) => {
  const n = parseInt(s.replace('#', ''), 16);
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

export class Engine {
  canvas: HTMLCanvasElement;
  renderer!: THREE.WebGLRenderer;
  shared!: Shared;
  post!: Post;
  camera = new THREE.PerspectiveCamera(58, 1, 0.1, 2000);
  sunCam = new THREE.OrthographicCamera(-105, 105, 105, -105, 1, 700);
  shadowRT!: THREE.WebGLRenderTarget;
  mainScene = new THREE.Scene();
  skyScene = new THREE.Scene();
  world!: World;
  figure!: ReturnType<typeof buildFigure>;
  settings: Settings = { ...DEFAULTS };
  worldSeed = 7;
  onHud: (h: Hud) => void;
  onStatus: (s: string) => void;
  onAdapt: (scale: number) => void = () => {};
  private raf = 0;
  private last = 0;
  private time = 0;
  private reveal = 0;
  private disposed = false;
  private building = false;
  private depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
  private keys = new Set<string>();
  // player
  p = { x: SPAWN.x, z: SPAWN.z, y: 0, vy: 0, vx: 0, vz: 0, face: Math.PI, move: 0, walk: 0, ground: true };
  cam = { yaw: 0.05, pitch: 0.16, dist: 5.2, first: false };
  private dragging = false;
  private locked = false;
  private collected = 0;
  private toast = '';
  private toastT = 0;
  private won = false;
  private winT = 0;
  private fpsAcc = 0;
  private fpsN = 0;
  private hudT = 0;
  private slowT = 0;
  private adaptCount = 0;
  private shot: ((b: Blob | null) => void) | null = null;
  private colCache = new Map<string, THREE.Vector3>();

  constructor(canvas: HTMLCanvasElement, onHud: (h: Hud) => void, onStatus: (s: string) => void) {
    this.canvas = canvas;
    this.onHud = onHud;
    this.onStatus = onStatus;
  }

  private col(s: string) {
    let v = this.colCache.get(s);
    if (!v) { v = hexVec(s); this.colCache.set(s, v); }
    return v;
  }

  async init() {
    const q = new URLSearchParams(location.search);
    if (q.get('density')) this.settings.density = +q.get('density')!;
    if (q.get('scale')) { this.settings.renderScale = +q.get('scale')!; this.lastScale = this.settings.renderScale; }
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.autoClear = false;
    this.renderer.setPixelRatio(1);
    this.shared = createShared();
    const SM = 2048;
    const depth = new THREE.DepthTexture(SM, SM);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = THREE.LinearFilter;
    depth.magFilter = THREE.LinearFilter;
    this.shadowRT = new THREE.WebGLRenderTarget(SM, SM, { depthBuffer: true, depthTexture: depth, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.shared.tShadow.value = depth;
    this.shared.uShadowRes.value = SM;
    this.post = new Post(this.renderer, this.shared);
    this.bind();
    this.resize();
    await this.build(this.worldSeed);
    this.last = performance.now();
    const loop = (t: number) => {
      if (this.disposed) return;
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (t - this.last) / 1000);
      this.last = t;
      this.frame(dt);
    };
    this.raf = requestAnimationFrame(loop);
  }

  /** build (or rebuild) the world from a seed */
  async build(seed: number) {
    if (this.building) return;
    this.building = true;
    this.worldSeed = seed;
    this.onStatus('Грунтуем холст…');
    await new Promise((r) => setTimeout(r, 30));
    if (this.world) {
      this.mainScene.remove(this.world.group);
      this.skyScene.remove(this.world.skyGroup);
      this.world.dispose();
    }
    const t0 = performance.now();
    const w = buildWorld(this.shared, seed, +(new URLSearchParams(location.search).get('quality') ?? 1), (s) => this.onStatus(s));
    this.world = w;
    this.mainScene.add(w.group);
    this.skyScene.add(w.skyGroup);
    if (!this.figure) {
      this.figure = buildFigure(this.shared);
    }
    this.mainScene.add(this.figure.group, this.figure.shadow);
    this.renderShade();
    // place the wanderer
    this.p.x = SPAWN.x; this.p.z = SPAWN.z; this.p.vy = 0; this.p.face = Math.PI;
    this.p.y = w.terrain.height(this.p.x, this.p.z);
    this.cam.yaw = 0.05; this.cam.pitch = 0.16;
    this.collected = 0; this.won = false; this.winT = 0;
    this.reveal = 0;
    this.building = false;
    this.onStatus('');
    console.log(`world built in ${(performance.now() - t0).toFixed(0)} ms, ${w.dabs} dabs, ${w.terrain.height(0, 0).toFixed(1)}`);
  }

  replay() { this.reveal = 0; }

  /** the still world's shade: drawn once from the sun */
  private renderShade() {
    const c = new THREE.Vector3(0, 8, 10);
    this.sunCam.position.copy(c).addScaledVector(SUN_DIR, 330);
    this.sunCam.lookAt(c);
    this.sunCam.updateMatrixWorld(true);
    this.sunCam.updateProjectionMatrix();
    const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.shared.uShadowMat.value.copy(bias).multiply(this.sunCam.projectionMatrix).multiply(this.sunCam.matrixWorldInverse);
    const r = this.renderer;
    this.world.shadowScene.overrideMaterial = this.depthMat;
    r.setRenderTarget(this.shadowRT);
    r.setClearColor(0xffffff, 1);
    r.clear(true, true, false);
    r.render(this.world.shadowScene, this.sunCam);
    r.setRenderTarget(null);
  }

  // ------------------------------------------------------------------ input
  private bind() {
    const kd = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range' || t.tagName === 'TEXTAREA')) return;
      this.keys.add(e.code);
      if (e.code === 'KeyV' && !e.repeat) this.cam.first = !this.cam.first;
      if (e.code === 'Space' && t === document.body) e.preventDefault();
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && t.tagName !== 'INPUT') e.preventDefault();
    };
    const ku = (e: KeyboardEvent) => this.keys.delete(e.code);
    const mm = (e: MouseEvent) => {
      if (this.locked || this.dragging) {
        this.cam.yaw -= e.movementX * 0.0026;
        this.cam.pitch = Math.max(-0.7, Math.min(1.25, this.cam.pitch - e.movementY * 0.0026));
      }
    };
    const md = () => { this.dragging = true; };
    const mu = () => { this.dragging = false; };
    const wh = (e: WheelEvent) => {
      if (e.target !== this.canvas) return;
      this.cam.dist = Math.max(1.6, Math.min(16, this.cam.dist * (1 + Math.sign(e.deltaY) * 0.1)));
      e.preventDefault();
    };
    const click = () => {
      if (!this.locked && document.pointerLockElement !== this.canvas) this.canvas.requestPointerLock?.();
    };
    const plc = () => { this.locked = document.pointerLockElement === this.canvas; };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    window.addEventListener('mousemove', mm);
    this.canvas.addEventListener('mousedown', md);
    window.addEventListener('mouseup', mu);
    this.canvas.addEventListener('wheel', wh, { passive: false });
    this.canvas.addEventListener('click', click);
    document.addEventListener('pointerlockchange', plc);
    window.addEventListener('blur', () => this.keys.clear());
    // touch: drag to look
    let tx = 0, ty = 0;
    this.canvas.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; });
    this.canvas.addEventListener('touchmove', (e) => {
      const t = e.touches[0];
      this.cam.yaw -= (t.clientX - tx) * 0.005;
      this.cam.pitch = Math.max(-0.7, Math.min(1.25, this.cam.pitch - (t.clientY - ty) * 0.005));
      tx = t.clientX; ty = t.clientY;
      e.preventDefault();
    }, { passive: false });
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(this.canvas);
    this.cleanup = () => {
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      window.removeEventListener('mousemove', mm);
      window.removeEventListener('mouseup', mu);
      document.removeEventListener('pointerlockchange', plc);
      ro.disconnect();
    };
  }
  private cleanup = () => {};

  resize() {
    const cw = this.canvas.clientWidth || window.innerWidth, ch = this.canvas.clientHeight || window.innerHeight;
    const k = Math.min(window.devicePixelRatio || 1, 1.5) * this.settings.renderScale;
    const w = Math.max(64, Math.floor(cw * k)), h = Math.max(64, Math.floor(ch * k));
    this.renderer.setSize(w, h, false);
    this.post.resize(w, h);
    this.camera.aspect = cw / ch;
    this.camera.updateProjectionMatrix();
    this.shared.uPixel.value = (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2)) / h;
  }

  private lastScale = 1;
  setSettings(s: Settings) {
    this.settings = s;
    if (s.renderScale !== this.lastScale) {
      this.lastScale = s.renderScale;
      if (this.renderer) this.resize();
    }
  }

  // ------------------------------------------------------------------ frame
  private applySettings() {
    const s = this.settings, u = this.shared;
    u.uShadowStrength.value = s.shadowStrength;
    u.uShadowSoft.value = s.shadowSoft;
    u.uSunSize.value = s.sunSize;
    u.uHazeDensity.value = 0.0105 * s.fog;
    u.uAerial.value = s.aerial;
    u.uFgDark.value = s.fgDark;
    u.uWind.value.z = s.wind;
    u.uImpasto.value = s.impasto;
    u.uDensity.value = s.density;
    u.uDabScale.value = s.dabScale;
    u.uSeed.value = s.seed;
    u.uHaze.value.copy(this.col(s.hazeCol));
    u.uHazeSun.value.copy(this.col(s.hazeSunCol));
    u.uSkyTop.value.copy(this.col(s.skyTop));
    u.uSkyHor.value.copy(this.col(s.skyHor));
    u.uSunCol.value.copy(this.col(s.sunCol));
    // the colour of shade follows the palette's cool shadows
    const cs = s.coolShadows;
    u.uShadeMul.value.set(0.46 - 0.06 * cs, 0.4 - 0.03 * cs, 0.5 + 0.12 * cs);
    u.uShadeAdd.value.set(0.02 - 0.008 * cs, 0.016, 0.03 + 0.05 * cs);
  }

  private frame(dt: number) {
    if (this.building || !this.world) return;
    if (location.search.includes('debug')) console.log('frame', dt.toFixed(3));
    this.time += dt;
    this.applySettings();
    this.updatePlayer(dt);
    this.updateCamera(dt);
    this.updatePickups(dt);
    const u = this.shared;
    u.uTime.value = this.time;
    if (this.reveal < 9) {
      this.reveal += dt * 0.42;
      if (this.reveal >= 3.4) this.reveal = 10;
    }
    u.uReveal.value = this.reveal;
    // win: a gust of leaves
    if (this.won) {
      this.winT += dt;
      this.world.winLeaves.visible = true;
      u.uWind.value.z = this.settings.wind * (1.0 + 1.5 * Math.min(1, this.winT * 0.5));
    }

    const r = this.renderer;
    // 1. the sky, then the world, into the canvas of paint
    r.setRenderTarget(this.post.scene);
    r.setClearColor(0xe9d9a8, 1);
    r.clear(true, true, true);
    r.render(this.skyScene, this.camera);
    r.render(this.mainScene, this.camera);

    // 2. the finish
    const f = new THREE.Vector3();
    this.camera.getWorldDirection(f);
    const sun = new THREE.Vector3().copy(this.camera.position).addScaledVector(SUN_DIR, 200).project(this.camera);
    const vis = THREE.MathUtils.smoothstep(f.dot(SUN_DIR), -0.05, 0.35);
    this.post.finish(this.settings, this.time, new THREE.Vector3(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5, vis), u.uSunCol.value);
    if (this.shot) {
      const cb = this.shot;
      this.shot = null;
      this.canvas.toBlob(cb, 'image/png');
    }

    // numbers for the hud, and a way down in resolution if the machine is slow
    this.fpsAcc += dt; this.fpsN++;
    this.hudT += dt;
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.toast = ''; }
    if (this.hudT > 0.4) {
      const ms = (this.fpsAcc / this.fpsN) * 1000;
      this.onHud({
        fps: Math.round(1000 / ms), frameMs: ms, collected: this.collected, total: this.world.pickups.length, dabs: this.world.dabs,
        mode: this.cam.first ? 'first' : 'third', locked: this.locked, won: this.won, toast: this.toast, scale: this.settings.renderScale,
      });
      if (this.time > 4 && this.adaptCount < 6) {
        if (ms > 36 && this.settings.renderScale > 0.5) this.slowT += this.hudT; else this.slowT = Math.max(0, this.slowT - this.hudT);
        if (this.slowT > 2.4) {
          this.slowT = 0; this.adaptCount++;
          this.onAdapt(Math.max(0.5, +(this.settings.renderScale - 0.15).toFixed(2)));
        }
      }
      this.fpsAcc = 0; this.fpsN = 0; this.hudT = 0;
    }
  }

  private updatePlayer(dt: number) {
    const T = this.world.terrain, k = this.keys, p = this.p;
    let fx = 0, fz = 0;
    const yaw = this.cam.yaw;
    const fwd = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
    const rgt = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    fx = -Math.sin(yaw) * fwd + Math.cos(yaw) * rgt;
    fz = -Math.cos(yaw) * fwd - Math.sin(yaw) * rgt;
    if (k.has('ArrowLeft')) this.cam.yaw += dt * 1.8;
    if (k.has('ArrowRight')) this.cam.yaw -= dt * 1.8;
    if (k.has('ArrowUp')) this.cam.pitch = Math.min(1.25, this.cam.pitch + dt * 1.2);
    if (k.has('ArrowDown')) this.cam.pitch = Math.max(-0.7, this.cam.pitch - dt * 1.2);
    const l = Math.hypot(fx, fz);
    const sprint = k.has('ShiftLeft') || k.has('ShiftRight');
    const speed = (sprint ? 7.6 : 3.7) * (T.depth(p.x, p.z) > 0.15 ? 0.55 : 1);
    const tvx = l > 0 ? (fx / l) * speed : 0, tvz = l > 0 ? (fz / l) * speed : 0;
    const a = 1 - Math.exp(-dt * (l > 0 ? 9 : 12));
    p.vx += (tvx - p.vx) * a;
    p.vz += (tvz - p.vz) * a;
    let nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
    // the land is not walked through: trees, rocks, the house, deep water, the edge of the wood
    for (const c of this.world.colliders) {
      const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), r = c.r + 0.32;
      if (d < r && d > 1e-4) { nx = c.x + (dx / d) * r; nz = c.z + (dz / d) * r; }
    }
    if (T.depth(nx, nz) > 0.95) { nx = p.x; nz = p.z; p.vx = p.vz = 0; }
    const rr = Math.hypot(nx, nz * 0.9);
    if (nz > 71) nz = 71;
    if (rr > 92) { nx *= 92 / rr; nz *= 92 / rr; }
    p.x = nx; p.z = nz;
    const gy = Math.max(T.height(p.x, p.z), T.waterY - 0.7);
    if (p.ground && k.has('Space')) { p.vy = 5.6; p.ground = false; }
    p.vy -= 15 * dt;
    p.y += p.vy * dt;
    if (p.y <= gy) { p.y = gy; p.vy = 0; p.ground = true; } else if (p.y > gy + 0.08) p.ground = false;
    const sp = Math.hypot(p.vx, p.vz);
    p.move += ((Math.min(1, sp / 5)) - p.move) * (1 - Math.exp(-dt * 8));
    p.walk += dt * sp * 2.4;
    if (sp > 0.4) {
      const target = Math.atan2(p.vx, p.vz);
      let d = target - p.face;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      p.face += d * (1 - Math.exp(-dt * 12));
    }
    const u = this.shared;
    u.uWalk.value = p.walk;
    u.uMove.value = p.move;
    u.uFocus.value.set(p.x, p.y, p.z);
    const g = this.figure.group;
    g.visible = !this.cam.first;
    g.position.set(p.x, p.y + Math.abs(Math.sin(p.walk)) * 0.05 * p.move, p.z);
    g.rotation.set(p.move * 0.08, p.face, 0, 'YXZ');
    g.updateMatrixWorld(true);
    const sh = this.figure.shadow;
    sh.visible = !this.cam.first;
    const sd = Math.hypot(SUN_DIR.x, SUN_DIR.z);
    sh.position.set(p.x - (SUN_DIR.x / sd) * 0.9, p.y, p.z - (SUN_DIR.z / sd) * 0.9);
    sh.rotation.y = Math.atan2(-SUN_DIR.x, -SUN_DIR.z);
    // a lantern lights what is near it
    const lp = this.figure.lantern.clone().applyMatrix4(g.matrixWorld);
    u.uLamp.value.set(lp.x, lp.y, lp.z, 0.5);
  }

  private updateCamera(dt: number) {
    const T = this.world.terrain, c = this.cam, p = this.p;
    const cp = Math.cos(c.pitch);
    const look = new THREE.Vector3(-Math.sin(c.yaw) * cp, Math.sin(c.pitch), -Math.cos(c.yaw) * cp);
    const target = new THREE.Vector3(p.x, p.y + (c.first ? 1.62 : 1.5), p.z);
    if (c.first) this.camera.position.copy(target);
    else {
      const pos = target.clone().addScaledVector(look, -c.dist);
      const ground = T.height(pos.x, pos.z) + 0.55;
      if (pos.y < ground) pos.y = ground;
      this.camera.position.lerp(pos, 1 - Math.exp(-dt * 16));
      if (this.time < 0.1) this.camera.position.copy(pos);
    }
    if (c.first) this.camera.lookAt(this.camera.position.clone().add(look));
    else {
      // look at a point ahead of the wanderer so he sits low in the frame and the way is seen
      this.camera.lookAt(target.clone().addScaledVector(look, 8).add(new THREE.Vector3(0, -0.6, 0)));
    }
    this.camera.updateMatrixWorld(true);
  }

  private updatePickups(dt: number) {
    const w = this.world, p = this.p;
    for (const k of w.pickups) {
      if (k.taken) {
        const t = (k.phase += dt);
        if (t > 0.5) k.mesh.visible = false;
        else { k.mesh.scale.setScalar(1 + (t - 0) * 5); k.mesh.position.y += dt * 2.5; }
        continue;
      }
      k.phase += dt;
      k.mesh.position.y = k.y + Math.sin(k.phase * 1.8) * 0.18;
      if (Math.hypot(p.x - k.x, p.z - k.z) < 1.9 && Math.abs(p.y + 1 - k.y) < 3) {
        k.taken = true; k.phase = 0;
        this.collected++;
        this.toast = this.collected >= w.pickups.length ? 'Все золотые листья собраны!' : `Золотой лист ${this.collected} из ${w.pickups.length}`;
        this.toastT = 2.4;
        if (this.collected >= w.pickups.length) { this.won = true; this.winT = 0; }
      }
    }
  }

  /** compass: where is the nearest golden leaf (for a hint) */
  nearestLeaf() {
    let best = 1e9, bx = 0, bz = 0;
    for (const k of this.world.pickups) if (!k.taken) { const d = Math.hypot(k.x - this.p.x, k.z - this.p.z); if (d < best) { best = d; bx = k.x; bz = k.z; } }
    return { d: best, x: bx, z: bz };
  }

  screenshot(): Promise<Blob | null> {
    return new Promise((res) => { this.shot = res; });
  }
  /** for tests: put the eye somewhere */
  debugView(x: number, z: number, yaw: number, pitch: number, dist = 5.2, first = false) {
    this.p.x = x; this.p.z = z; this.p.vx = this.p.vz = 0;
    this.p.y = this.world.terrain.height(x, z);
    this.cam.yaw = yaw; this.cam.pitch = pitch; this.cam.dist = dist; this.cam.first = first;
    this.time = 0;
  }
  skipReveal() { this.reveal = 10; }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.cleanup();
    this.renderer?.dispose();
  }
}
// quick references so the unused-code checks stay quiet about helpers kept for the demo
export const WORLD_INFO = { PATH, POND };
