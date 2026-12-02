import * as THREE from 'three';
import catalog from '../src/editor/catalog.json';
import { createAssetFactory, seeded } from './editor-assets.js';

const ids = new Map([...catalog.families, ...catalog.assets].map((entry, i) => [entry.id, i]));
const assets = new Map(catalog.assets.map(a => [a.id, a]));
const solidAssets = new Set(['moss-log','silver-birch','moss-rock','snow-spruce','stone-cairn','trail-sign']);
const TURNS = Math.PI * 2;
const DEG = Math.PI / 180;
const clamp = THREE.MathUtils.clamp;
const number = (x, fallback, min, max) => Number.isFinite(x) ? clamp(x, min, max) : fallback;
const validHex = (x, fallback) => typeof x === 'string' && /^#[a-f\d]{6}$/i.test(x) ? x : fallback;
const weather = new Set(['clear', 'mist', 'overcast', 'rain', 'storm']);
const idleInput = () => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' });
function hash(text) {
  let value = 2166136261;
  for (const c of text) value = Math.imul(value ^ c.charCodeAt(0), 16777619);
  return value >>> 0;
}

export function createStudio(lab, send) {
  const { camera, scene, shared, renderer, editorParts: parts = {} } = lab;
  if (!shared.tStudioPaint) return null;
  const element = renderer.domElement, factory = createAssetFactory(shared, ids);
  const objectsGroup = new THREE.Group(); objectsGroup.name = 'World editor objects'; scene.add(objectsGroup);
  const objects = new Map(), groups = new Map(), colliders = [], washMaterials = new Map();
  const cameraOffset = new THREE.Vector3(), forward = new THREE.Vector3(), right = new THREE.Vector3(), movement = new THREE.Vector3(), target = new THREE.Vector3(), velocity = new THREE.Vector3();
  const pointer = new THREE.Vector2(), ray = new THREE.Raycaster(), surface = new THREE.Vector3(), hitBox = new THREE.Box3(), hit = new THREE.Vector3();
  const bounds = new THREE.Box3(), outline = new THREE.Box3Helper(bounds, 0xf4b75b);
  outline.material.depthTest = false; outline.material.transparent = true; outline.material.opacity = .74; outline.renderOrder = 200;
  outline.visible = false; scene.add(outline);
  const brushCursor = new THREE.Mesh(new THREE.RingGeometry(.78, .86, 44).rotateX(-Math.PI * .5), new THREE.MeshBasicMaterial({ color: 0xf5bd60, side: THREE.DoubleSide, transparent: true, opacity: .84, depthWrite: false }));
  brushCursor.name = 'editor-circle'; brushCursor.visible = false; brushCursor.renderOrder = 20; scene.add(brushCursor);
  const grid = new THREE.GridHelper(42, 28, 0xe0ae62, 0xaf9b7a); grid.material.transparent = true; grid.material.opacity = .21; grid.material.depthWrite = false; grid.visible = false; scene.add(grid);
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const keys = new Set();
  const color = new THREE.Color();
  let enabled = false, tool = 'select', stamping = '', selected = '', sceneId = new URLSearchParams(location.search).get('scene');
  let shownGrid = false, yaw = 0, pitch = 0, speed = 12, startSpeed = 12, elapsed = performance.now(), rightDrag = null, drag = null;
  let document = null, lastSettings = {}, lastPaint = '', lastObjects = '', lastHidden = '', rules = [], measured = '';
  let hiddenIds = new Set();
  let liveScale = 1, tickSample = 0;
  const useTrack = sceneId !== 'aurora';
  const free = { position: new THREE.Vector3(), target: new THREE.Vector3() };

  function bind(id, o) {
    if (!o) return;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(o);
    if (!ids.has(id)) return;
    o.traverse(child => {
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of materials) if (m?.uniforms?.uStudioFamily) {
        m.uniforms.uStudioFamily.value = ids.get(id);
        if (m.uniforms.uWatercolor?.value > .5) washMaterials.set(m,{ id, blend:m.blending, depth:m.depthWrite, msaa:m.alphaToCoverage });
      }
    });
  }
  bind('forest', parts.forest?.getObjectByName('studio-bark'));
  bind('foliage', parts.forest?.getObjectByName('studio-leaves'));
  bind('terrain', parts.terrain);
  bind('grass', parts.grass);
  if (parts.grass?.children[0]) bind('terrain', parts.grass.children[0]);
  bind('snow', parts.snow); bind('pine', parts.pine); bind('water', parts.water); bind('cabin', parts.cabin);
  bind('sky', parts.sky); bind('fx-drift', parts.drift); bind('fx-drift', parts.tracks);
  bind('character', lab.figure.man.object); bind('character', lab.figure.cloakMesh); bind('character', lab.figure.dabs);
  for (const child of lab.worldLife?.group.children ?? []) {
    if (child.name === 'studio-wildlife') bind('wildlife', child);
    else if (child.name === 'studio-birch-spines' || child.name === 'studio-birch-crowns') {
      bind('decor', child);
      bind(child.name === 'studio-birch-spines' ? 'birch' : 'foliage', child);
    }
    else if (child.name === 'studio-stars') { bind('sky', child); bind('fx-stars', child); }
    else if (child.name === 'studio-motes') bind('fx-motes', child);
    else if (child.name === 'studio-weather') bind('fx-rain', child);
    else bind('decor', child);
  }

  function visibility(hidden = []) {
    const off = hiddenIds = new Set(hidden), shown = new Map();
    for (const [id, entries] of groups) for (const o of entries) shown.set(o, (shown.get(o) ?? true) && !off.has(id));
    for (const [o, on] of shown) o.visible = on;
    const woods = parts.forest?.getObjectByName('studio-wood');
    if (woods?.material.uniforms.uStudioWoodVisible) woods.material.uniforms.uStudioWoodVisible.value.set(off.has('forest') ? 0 : 1, off.has('birch') ? 0 : 1);
    if (parts.sky) for (const o of parts.sky.children) if (o.name === 'veil' || o.name === 'studio-aurora') o.visible = !off.has('fx-stars') && new URLSearchParams(location.search).get('quality') !== 'low';
    for (const item of objects.values()) item.mesh.visible = !off.has(item.asset);
    if (!enabled && document) syncColliders();
  }

  function stateOfPaint(paints) {
    const tex = shared.tStudioPaint.value, data = tex.image.data;
    const tex2 = shared.tStudioPaint2?.value, data2 = tex2?.image.data;
    data.fill(0);
    if (data2) data2.fill(-1);
    shared.uStudioActive.value = 0;
    for (const entry of [...catalog.families, ...catalog.assets]) {
      const style = paints?.[entry.id];
      if (!style || style.enabled === false) continue;
      const i = ids.get(entry.id) * 32;
      shared.uStudioActive.value = 1;
      for (let j = 0; j < 4; j++) {
        // The renderer's paint tones are display-authored linear numbers, like the original painter.
        color.setStyle(validHex(style.colors?.[j], entry.colors[j]), THREE.LinearSRGBColorSpace);
        data.set([color.r, color.g, color.b], i + j * 4);
      }
      const unit = (key, v) => number(style[key], v, 0, 100) / 100;
      const optUnit = (key) => Number.isFinite(style[key]) && style[key] >= 0 ? clamp(style[key], 0, 100) / 100 : -1;
      data[i+3] = unit('opacity',75); data[i+7] = unit('chance',100);
      data[i+11] = style.medium === 'wash' ? 1 : style.medium === 'mixed' ? 2 : 0; data[i+15] = unit('spread',42);
      data.set([number(style.width,100,40,165)/100, number(style.length,100,40,175)/100, Math.floor(number(style.shape,-1,-1,23)), Math.floor(number(style.motion,-1,-1,7))], i+16);
      data.set([unit('dryness',48), number(style.relief,100,0,180)/100, unit('pigment',77), unit('wet',26)], i+20);
      data.set([unit('bloom',35), unit('washEdge',40), unit('reveal',100), unit('paper',42)], i+24);
      data.set([number(style.density,100,35,180)/100, number(style.seed,128,0,999999), 1, 0], i+28);
      if (data2) {
        const j = ids.get(entry.id) * 16;
        data2.set([optUnit('formVariety'), optUnit('gapFill'), optUnit('edgeSoftness'), optUnit('angleSpread')], j);
        data2.set([optUnit('warp'), optUnit('specular'), optUnit('subsurface'), 0], j + 4);
      }
    }
    for (const [m, saved] of washMaterials) {
      const layer = paints?.[saved.id], asOil = layer?.enabled && layer.medium === 'oil';
      const blend = asOil ? THREE.NormalBlending : saved.blend;
      if (m.blending !== blend) {
        m.blending=blend;
        m.uniforms.uWatercolor={ value:asOil ? 0 : 1 };
        m.depthWrite=asOil || saved.depth;
        m.alphaToCoverage=!!asOil || saved.msaa;
        m.needsUpdate = true;
      }
    }
    tex.needsUpdate = true;
    if (tex2) tex2.needsUpdate = true;
  }

  function setWorld(world, hidden, performance) {
    const off = new Set(hidden), num = (key, f = 50) => number(world[key], f, -200, 260);
    const div = (key, f = 50) => num(key, f) / 100;
    lab.syncLiveUniforms(shared, { ...world, harmony: div('harmony'), clarity: div('clarity'), impasto: div('impasto',113), foliage: 1, grass: 1, birch: 1,
      volumetric: off.has('fx-fog') ? 0 : div('volumetric',44), atmosphere: div('atmosphere',110), softness: div('softness',38), bloom: off.has('fx-bloom') ? 0 : num('bloom',18),
      ssaoStrength: off.has('fx-shadows') ? 0 : num('ssaoStrength', 62), bodycamEnabled: world.bodycamEnabled === true }, lab.softwareGPU);
    // Environment changes are diffed so editing an unrelated color does not rewind an automatic clock.
    const next = {};
    if (lastSettings.timeOfDay !== world.timeOfDay) next.timeOfDay = number(world.timeOfDay, 15.6, 0, 24);
    if (lastSettings.dayCycle !== world.dayCycle) next.dayCycle = world.dayCycle === true;
    if (lastSettings.weather !== world.weather) next.weather = weather.has(world.weather) ? world.weather : 'clear';
    if (lastSettings.wind !== world.wind) next.wind = number(world.wind, 1, 0, 3);
    if (lastSettings.sunElevation !== world.sunElevation) next.sunElevation = number(world.sunElevation, 0, -40, 60);
    if (lastSettings.sunAzimuth !== world.sunAzimuth) next.sunAzimuth = number(world.sunAzimuth, 0, -180, 180);
    if (Object.keys(next).length) lab.worldLife?.setEnv(next);
    const u = shared.uStudioDensity.value;
    for (const [key, field] of [['terrain','ground'], ['forest','birch'], ['foliage','foliage'], ['grass','grass'], ['pine','snow'], ['snow','snow'], ['character','character'], ['decor','decor'], ['wildlife','wildlife']]) u[ids.get(key)] = div(field,100);
    u[ids.get('birch')] = div('birch',100);
    shared.uStudioLush.value = div('lushness',100);
    shared.uStudioRelief.value = div('relief');
    shared.uStudioShadows.value = off.has('fx-shadows') ? 0 : 1;
    shared.uStudioPenumbra.value = .22 + div('shadowSoftness',68) * 1.5;
    shared.uVolumetric.value = off.has('fx-fog') ? 0 : div('volumetric',44);
    shared.uBloomIntensity.value = off.has('fx-bloom') ? 0 : div('bloom',18);
    shared.uGrainAmt.value = div('grain',15);
    if (lab.frame.uniforms.uPaper) lab.frame.uniforms.uPaper.value = off.has('fx-paper') ? 0 : div('paper',56);
    if (lab.frame.uniforms.uCanvas) lab.frame.uniforms.uCanvas.value = off.has('fx-paper') ? 0 : div('paper',56);
    liveScale = div('renderScale',100);
    performance(world.adaptive === true, number(world.target,60,30,120), liveScale);
    lastSettings = { ...world };
  }

  function distribute(rule) {
    const path = lab.editorPath, random = seeded(rule.seed + hash(rule.asset)), count = Math.min(rule.count, 70);
    if (!path?.length || !assets.has(rule.asset)) return [];
    const out = [], stride = Math.min(path.length - 2, path.length * .85);
    for (let k = 0; k < count; k++) {
      const t = Math.min(path.length - 2, Math.floor(((k + random()) / count) * stride + path.length*.05)), a = path[t], b = path[t+1];
      const dx=b[0]-a[0], dz=b[1]-a[1], d=Math.hypot(dx,dz)||1;
      const sign = random() > .5 ? 1 : -1, dist = sign * (rule.offset * (.51 + random() * .90) + assets.get(rule.asset).radius);
      const x = a[0] - dz/d * dist, z = a[1] + dx/d * dist;
      out.push({ id: `scatter-${rule.asset}-${k}`, asset: rule.asset, x, z, y: 0, yaw: random() * 360, scale: rule.scale * (.62 + random() * .76), key: random()*7000 + rule.seed });
    }
    return out;
  }
  function moveItem(mesh, o) {
    mesh.position.set(o.x, lab.heightAt(o.x, o.z) + (o.y ?? 0), o.z);
    mesh.rotation.set((o.pitch ?? 0) * DEG, (o.yaw ?? 0) * DEG, (o.roll ?? 0) * DEG);
    mesh.scale.set(o.scale ?? 1, (o.scale ?? 1) * (o.scaleY ?? 1), o.scale ?? 1);
    mesh.userData.baseY = mesh.position.y;
    mesh.userData.tintHex = o.tint || '#ffffff';
    mesh.userData.glowBase = (o.light ?? 0) / 100;
    mesh.userData.action = o.action || 'static';
    mesh.updateMatrixWorld(true);
  }
  let lastAnimT = performance.now();
  function animateObjects(now) {
    const dt = Math.min(0.05, (now - lastAnimT) / 1000); lastAnimT = now;
    const t = now / 1000;
    for (const entry of objects.values()) {
      const mesh = entry.mesh, a = entry.record.action;
      if (!a || a === 'static' || a === 'glow') continue;
      if (a === 'spin') mesh.rotation.y += dt * 0.8;
      else if (a === 'bob') mesh.position.y = (mesh.userData.baseY ?? mesh.position.y) + Math.sin(t * 1.7 + entry.key) * 0.12;
      else if (a === 'sway') mesh.rotation.z = (entry.record.roll ?? 0) * DEG + Math.sin(t * 1.3 + entry.key) * 0.08;
    }
  }
  function syncColliders() {
    const { physics, RAPIER } = lab;
    if (!physics || !RAPIER) return;
    for (const c of colliders) physics.removeCollider(c, false);
    colliders.length = 0;
    if (enabled) return;
    for (const { asset, mesh, record } of objects.values()) {
      if (!mesh.visible || record.collision === false) continue;
      if (!solidAssets.has(asset) && record.collision !== true) continue;
      const tree = ['silver-birch','snow-spruce','trail-sign'].includes(asset), s=record.scale;
      if (tree) {
        const desc=RAPIER.ColliderDesc.cylinder(1.03*s,.13*s).setTranslation(mesh.position.x,mesh.position.y+1.0*s,mesh.position.z);
        colliders.push(physics.createCollider(desc));
      } else {
        mesh.geometry.boundingBox.getCenter(hit); mesh.localToWorld(hit);
        const d=mesh.geometry.boundingBox.getSize(target).multiplyScalar(s*.38);
        const rot={x:0,y:Math.sin(mesh.rotation.y/2),z:0,w:Math.cos(mesh.rotation.y/2)};
        const desc=RAPIER.ColliderDesc.cuboid(Math.max(.05,d.x),Math.max(.05,d.y),Math.max(.05,d.z)).setTranslation(hit.x,hit.y,hit.z).setRotation(rot);
        colliders.push(physics.createCollider(desc));
      }
    }
  }
  function populate(list, generated, hidden) {
    const next = new Set(), placements = [...list.slice(0,150), ...generated.slice(0,160)];
    for (const o of placements) {
      if (!assets.has(o.asset)) continue;
      next.add(o.id);
      let entry = objects.get(o.id);
      const key = o.key ?? hash(o.id) % 99991;
      if (!entry || entry.asset !== o.asset || entry.key !== key) {
        if (entry) objectsGroup.remove(entry.mesh);
        entry = { asset: o.asset, key, mesh: factory.mesh(o.asset, key), record: o };
        entry.mesh.userData.record = o.id;
        objectsGroup.add(entry.mesh); objects.set(o.id,entry);
      }
      entry.record = o; entry.mesh.visible = !hidden.includes(o.asset);
      moveItem(entry.mesh,o);
    }
    for (const [id, entry] of objects) if (!next.has(id)) { objectsGroup.remove(entry.mesh); objects.delete(id); }
    updateOutline();
    syncColliders();
  }

  function updateOutline() {
    const item = objects.get(selected);
    outline.visible = !!item && item.mesh.visible && enabled;
    if (outline.visible) bounds.setFromObject(item.mesh);
  }

  function setMode(value) {
    if (enabled === value) return;
    enabled = value; keys.clear(); velocity.set(0,0,0); rightDrag = null; drag = null;
    lab.worldLife?.setEditing?.(enabled);
    lab.input.lockable = !enabled;
    lab.input.keys.clear(); lab.input.pressed.clear();
    Object.assign(lab.input.mouse, { x:0, y:0, wheel:0, right:false });
    lab.setInput(enabled ? idleInput : null);
    syncColliders();
    if (enabled) {
      if (globalThis.document.pointerLockElement) globalThis.document.exitPointerLock?.();
      free.position.copy(camera.position);
      euler.setFromQuaternion(camera.quaternion, 'YXZ'); yaw = euler.y; pitch = euler.x;
      lab.follow.free = free;
      if (camera.position.y < lab.heightAt(camera.position.x,camera.position.z) + .5) free.position.y += 1;
      syncCamera();
    } else {
      lab.follow.free = null;
      brushCursor.visible = false;
    }
    element.style.cursor = enabled && tool === 'stamp' ? 'crosshair' : 'default';
    updateOutline();
  }
  function syncCamera() {
    euler.set(pitch,yaw,0,'YXZ');
    forward.set(0,0,-1).applyEuler(euler);
    free.target.copy(free.position).add(forward);
    camera.position.copy(free.position); camera.lookAt(free.target);
    camera.updateMatrixWorld(true);
  }
  function frame() {
    const now = performance.now(), dt = clamp((now-elapsed)/1000,0,.05); elapsed = now;
    animateObjects(now);
    if (!enabled) return;
    euler.set(pitch,yaw,0,'YXZ');
    forward.set(0,0,-1).applyEuler(euler); right.set(1,0,0).applyEuler(euler);
    movement.set(0,0,0);
    if (keys.has('KeyW')) movement.add(forward); if (keys.has('KeyS')) movement.sub(forward);
    if (keys.has('KeyD')) movement.add(right); if (keys.has('KeyA')) movement.sub(right);
    if (keys.has('KeyE') || keys.has('Space')) movement.y += 1;
    if (keys.has('KeyQ')) movement.y -= 1;
    if (movement.lengthSq() > .001) movement.normalize().multiplyScalar(speed * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 2.45 : 1));
    velocity.lerp(movement,1-Math.exp(-dt*13));
    free.position.addScaledVector(velocity,dt);
    const extent = useTrack ? 250 : 490;
    free.position.x = clamp(free.position.x,-extent,extent); free.position.z = clamp(free.position.z,-extent,extent);
    const y = lab.heightAt(free.position.x,free.position.z);
    free.position.y = clamp(free.position.y,y + .45,y + 260);
    syncCamera();
    grid.visible = shownGrid;
    if (shownGrid) grid.position.set(Math.round(free.position.x/6)*6,y+.055,Math.round(free.position.z/6)*6);
    if (now - tickSample > 330) {
      tickSample = now;
      const text = `${Math.round(free.position.x)},${Math.round(free.position.y)},${Math.round(free.position.z)},${speed}`;
      if (text !== measured) { measured = text; send('editor-camera', { xyz: free.position.toArray().map(Math.round), speed }); }
    }
  }

  function terrainRay(e) {
    const b = element.getBoundingClientRect();
    pointer.set((e.clientX-b.left)/b.width*2-1, 1-(e.clientY-b.top)/b.height*2);
    ray.setFromCamera(pointer,camera);
    const r = ray.ray, d = r.direction, o = r.origin;
    let previous = .25;
    for (let t = .65; t < 225; t += .6 + t*.038) {
      const x=o.x+d.x*t, z=o.z+d.z*t, y=o.y+d.y*t;
      if (y > lab.heightAt(x,z)) { previous=t; continue; }
      let high=t, low=previous;
      for (let i=0;i<10;i++) {
        const m=(low+high)*.5;
        if (o.y+d.y*m > lab.heightAt(o.x+d.x*m,o.z+d.z*m)) low=m; else high=m;
      }
      r.at(high,surface);
      surface.y=lab.heightAt(surface.x,surface.z);
      return surface;
    }
    return null;
  }
  function pick(max = Infinity) {
    let best = null, near=max;
    for (const [id, item] of objects) {
      if (!item.mesh.visible || id.startsWith('scatter-')) continue;
      hitBox.copy(item.mesh.geometry.boundingBox).applyMatrix4(item.mesh.matrixWorld);
      if (ray.ray.intersectBox(hitBox,hit)) {
        const d = ray.ray.origin.distanceTo(hit);
        if (d < near) { near=d; best=id; }
      }
    }
    return best;
  }
  function placeAt(id, x, z) {
    if (assets.has(id) && Number.isFinite(x) && Number.isFinite(z)) send('editor-placed', { asset: id, x, z });
  }

  element.addEventListener('contextmenu', e => { if (enabled) e.preventDefault(); });
  element.addEventListener('pointerdown', e => {
    if (!enabled) return;
    element.focus({ preventScroll: true });
    if (e.button === 2 || (tool === 'fly' && e.button === 0)) {
      e.preventDefault(); rightDrag = { x: e.clientX, y: e.clientY, pointer: e.pointerId };
      element.setPointerCapture(e.pointerId); element.style.cursor='grabbing'; return;
    }
    if (e.button !== 0) return;
    const p = terrainRay(e);
    if (tool === 'stamp') { if (p) placeAt(stamping,p.x,p.z); return; }
    const id = pick(p ? p.distanceTo(camera.position) + 1 : Infinity);
    if (id) { selected=id; send('editor-select', { id }); updateOutline(); }
    if ((id || selected) && p && ['move','rotate','scale'].includes(tool)) {
      const item=objects.get(id || selected);
      if (item) { drag={ id: id || selected, start:item.record, current:item.record, x:e.clientX, z:e.clientY, surface:p.clone() }; element.setPointerCapture(e.pointerId); }
    } else if (!id && p && tool==='select') send('editor-select', { id: '' });
  });
  element.addEventListener('pointermove', e => {
    if (!enabled) return;
    if (rightDrag) {
      yaw -= (e.clientX-rightDrag.x)*.0037; pitch=clamp(pitch-(e.clientY-rightDrag.y)*.0037,-1.51,1.51);
      rightDrag.x=e.clientX; rightDrag.y=e.clientY; syncCamera(); return;
    }
    const p = terrainRay(e);
    if (drag && p) {
      const r=drag.start, o={ ...r };
      if (tool==='move') { o.x=clamp(r.x+p.x-drag.surface.x,-499,499); o.z=clamp(r.z+p.z-drag.surface.z,-499,499); }
      if (tool==='rotate') o.yaw=((r.yaw+(e.clientX-drag.x)*1.24)%360+360)%360;
      if (tool==='scale') o.scale=clamp(r.scale*Math.exp((drag.z-e.clientY)*.012),.2,5);
      drag.current=o; moveItem(objects.get(drag.id).mesh,o); updateOutline();
    }
    brushCursor.visible=!!p && tool==='stamp' && assets.has(stamping);
    if (brushCursor.visible) { brushCursor.position.copy(p); brushCursor.position.y+=.15; brushCursor.scale.setScalar(assets.get(stamping).radius); }
  });
  function release(commit) {
    if (drag) {
      if (commit && drag.current !== drag.start) send('editor-moved', drag.current);
      else if (objects.has(drag.id)) moveItem(objects.get(drag.id).mesh,drag.start);
      drag=null;
    }
    rightDrag=null;
    element.style.cursor=enabled && tool==='stamp'?'crosshair':'default';
  }
  element.addEventListener('pointerup', () => release(true));
  element.addEventListener('pointercancel', () => release(false));
  element.addEventListener('pointerleave', () => { brushCursor.visible=false; });
  element.addEventListener('dragover', e => {
    if (enabled && e.dataTransfer?.types.includes('application/x-oilpaint-asset')) {
      e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
    }
  });
  element.addEventListener('drop', e => {
    if (!enabled) return;
    const id = e.dataTransfer?.getData('application/x-oilpaint-asset');
    if (!assets.has(id)) return;
    e.preventDefault();
    const p = terrainRay(e);
    if (p) placeAt(id,p.x,p.z);
  });
  element.addEventListener('wheel', e => {
    if (!enabled) return;
    e.preventDefault(); e.stopImmediatePropagation();
    speed=clamp(speed*Math.pow(1.18,-Math.sign(e.deltaY)),1,85);
  }, { capture: true, passive: false });
  window.addEventListener('keydown', e => {
    if (!enabled) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.code==='KeyZ' || e.code==='KeyY') { e.preventDefault(); send('editor-command', { command:e.code==='KeyY'||e.shiftKey?'redo':'undo' }); }
      if (e.code==='KeyS') { e.preventDefault(); send('editor-command',{command:'save'}); }
      return;
    }
    if (['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight','Space'].includes(e.code)) { e.preventDefault(); keys.add(e.code); }
    if (e.code==='Delete' || e.code==='Backspace') { e.preventDefault(); send('editor-command',{command:'delete'}); }
    if (e.code==='KeyF') send('editor-command',{command:selected?'focus':'tool:fly'});
    if (['KeyV','KeyG','KeyR','KeyT','KeyB'].includes(e.code)) send('editor-command',{command:`tool:${{ KeyV:'select',KeyG:'move',KeyR:'rotate',KeyT:'scale',KeyB:'stamp' }[e.code]}`});
  }, true);
  window.addEventListener('keyup', e => { keys.delete(e.code); },true);
  window.addEventListener('blur', () => { keys.clear(); release(false); });
  element.tabIndex=0;

  return {
    frame, setMode, placeAt, isHidden: id => hiddenIds.has(id),
    focus(id) {
      const o=objects.get(id)?.mesh;
      if (!o || !enabled) return;
      const s = o.scale.x;
      target.copy(o.position).add(cameraOffset.set(0,.65*s,0));
      free.position.copy(target).add(cameraOffset.set(3.6*s,1.8*s,5.8*s));
      camera.position.copy(free.position); camera.lookAt(target); euler.setFromQuaternion(camera.quaternion,'YXZ'); yaw=euler.y; pitch=euler.x; syncCamera();
    },
    resetCamera() {
      if (!enabled) return;
      const p=lab.player.feet;
      free.position.set(p.x+2.3,p.y+2.3,p.z+6.3); yaw=.14; pitch=-.08; syncCamera();
    },
    topView() {
      if (!enabled) return;
      free.position.y = lab.heightAt(free.position.x,free.position.z) + 27;
      yaw=0; pitch=-1.50; syncCamera();
    },
    view(value) {
      setMode(value.enabled === true);
      selected=value.selected || ''; stamping=value.asset || ''; tool=value.tool || 'select'; shownGrid=!!value.grid;
      if (enabled && Number.isFinite(value.speed) && value.speed!==startSpeed) speed=startSpeed=number(value.speed,12,1,80);
      brushCursor.visible=false; grid.visible=enabled && shownGrid; updateOutline();
      element.style.cursor=enabled && tool==='stamp'?'crosshair':'default';
    },
    apply(value, performance) {
      if (!value?.world) return;
      document=value;
      const newPaint=JSON.stringify(value.paint);
      if (newPaint!==lastPaint) { lastPaint=newPaint; stateOfPaint(value.paint); }
      const newHidden=JSON.stringify(value.hidden);
      if (newHidden!==lastHidden) { lastHidden=newHidden; visibility(value.hidden); }
      const newObjects=JSON.stringify([value.objects,value.rules]);
      if (newObjects!==lastObjects) {
        lastObjects=newObjects;
        rules=value.rules.flatMap(distribute);
        populate(value.objects,rules,value.hidden);
      }
      setWorld(value.world,value.hidden,performance);
    },
    bodycamShake: () => number(lastSettings.bodycamShake, 48, 0, 100) / 100,
    stats: () => ({ placed: document?.objects.length ?? 0, generated: Math.min(rules.length,160), entries: objects.size, colliders:colliders.length, enabled, tool, stamping, scale:liveScale, camera:camera.position.toArray(), colors:shared.tStudioPaint.value.image.data.slice(64,68), active:shared.uStudioActive.value, hidden:document?.hidden ?? [] }),
    cleanCapture(render) {
      const a=outline.visible, b=grid.visible, c=brushCursor.visible;
      outline.visible=grid.visible=brushCursor.visible=false;
      try { return render(); } finally { outline.visible=a; grid.visible=b; brushCursor.visible=c; }
    },
  };
}