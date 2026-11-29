// Living world, trailside structures, decorations, wildlife, starfield, fireflies
// and live Day/Night + Weather atmosphere controller for both Autumn and Aurora scenes.
// Everything is painted with the game's own dabMaterial / dabGeometry / dabMesh engine.
import * as THREE from "three";
import { growSpine, growBranches, treeDabs, capsulesFromSpine } from "remix:spine";

function makeRng(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const sstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function sampleNormal(heightAt, x, z, out = new THREE.Vector3()) {
  const e = 0.6;
  const hx = heightAt(x + e, z) - heightAt(x - e, z);
  const hz = heightAt(x, z + e) - heightAt(x, z - e);
  return out.set(-hx, 2 * e, -hz).normalize();
}

export function createWorldLife({
  shared,
  dabMaterial,
  dabGeometry,
  dabMesh,
  sceneName,
  heightAt,
  way,
  wayDist,
  clearingAt,
  crestX,
  CABIN,
  START,
  config,
  softwareGPU,
  frame,
}) {
  const isAutumn = sceneName === "autumn";
  const group = new THREE.Group();
  const rand = makeRng(isAutumn ? 77319 : 94123);
  const decorScale = Math.max(0, config.decor);
  const lifeScale = Math.max(0, config.wildlife);

  // Save scene defaults so Day/Night & Weather always blend cleanly from authentic anchors
  const baseSun = shared.uSunDir.value.clone();
  const baseHaze = shared.uHaze.value.clone();
  const baseHazeSun = shared.uHazeSun.value.clone();
  const baseHazeGlow = shared.uHazeGlow.value.clone();
  const baseHazeDensity = shared.uHazeDensity.value;
  const baseBounce = shared.uBounce.value.clone();
  const baseGlazeMul = shared.uGlazeMul.value.clone();

  // Dynamic environment state (live updatable without reloading)
  const env = {
    timeOfDay: config.timeOfDay,
    dayCycle: !!config.dayCycle,
    weather: config.weather || "clear", wind: 1,
  };

  // Trail helper: returns point + tangent along the walkable path
  const trailPoint = (t) => {
    if (isAutumn && way && way.length > 2) {
      const idx = clamp01(t) * (way.length - 2);
      const i = Math.floor(idx), f = idx - i;
      const a = way[i], b = way[i + 1];
      const x = lerp(a[0], b[0], f), z = lerp(a[1], b[1], f);
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const len = Math.hypot(dx, dz) || 1;
      return { x, z, tx: dx / len, tz: dz / len, rx: -dz / len, rz: dx / len };
    }
    const z = lerp(290, -25, clamp01(t));
    const x = crestX ? crestX(z) : 0;
    const x2 = crestX ? crestX(z - 2) : 0;
    const dx = x2 - x, dz = -2;
    const len = Math.hypot(dx, dz) || 1;
    return { x, z, tx: dx / len, tz: dz / len, rx: -dz / len, rz: dx / len };
  };

  const validSpot = (x, z, minClear = 2.6) => {
    const h = heightAt(x, z);
    if (!isAutumn) {
      if (h < 180) return false;
      if (CABIN && Math.hypot(x - CABIN.x, z - CABIN.z) < 16) return false;
      if (START && Math.hypot(x - START.x, z - START.z) < 5) return false;
      const dc = Math.abs(x - (crestX ? crestX(z) : 0));
      return dc >= minClear && dc < 26;
    }
    if (START && Math.hypot(x - START.x, z - START.z) < 5) return false;
    const wd = wayDist ? wayDist(x, z) : 10;
    return wd >= minClear && wd < 34;
  };

  // =========================================================================
  // 1. STATIC DECORATIONS & UNUSUAL STRUCTURES (surface-hugging painted dabs)
  // =========================================================================
  // Palettes: [light, half, shade, lampOwn]
  const PROP_PALS = isAutumn
    ? [
        // 0 weathered log bark
        [[0.62, 0.44, 0.28], [0.34, 0.25, 0.19], [0.14, 0.10, 0.13], [0.68, 0.46, 0.26]],
        // 1 lush moss
        [[0.56, 0.68, 0.22], [0.30, 0.44, 0.15], [0.12, 0.20, 0.14], [0.52, 0.64, 0.22]],
        // 2 stone / cairn
        [[0.74, 0.70, 0.64], [0.46, 0.44, 0.46], [0.20, 0.20, 0.27], [0.66, 0.60, 0.54]],
        // 3 crimson berries / amanita / warm bush accent
        [[0.96, 0.30, 0.16], [0.68, 0.16, 0.12], [0.32, 0.08, 0.12], [0.95, 0.32, 0.16]],
        // 4 golden foliage / wildflowers / chanterelles
        [[1.00, 0.82, 0.24], [0.78, 0.54, 0.14], [0.38, 0.24, 0.14], [0.98, 0.78, 0.26]],
        // 5 deep evergreen / bush inner shadow
        [[0.48, 0.58, 0.20], [0.24, 0.34, 0.14], [0.10, 0.16, 0.15], [0.42, 0.52, 0.20]],
        // 6 creamy birch / mushroom stem / bleached wood
        [[0.94, 0.88, 0.74], [0.68, 0.63, 0.58], [0.34, 0.32, 0.40], [0.90, 0.84, 0.70]],
      ]
    : [
        // 0 frost-darkened driftwood / timber
        [[0.22, 0.22, 0.26], [0.09, 0.10, 0.14], [0.03, 0.04, 0.07], [0.58, 0.38, 0.22]],
        // 1 snow cap / drift pillow
        [[0.52, 0.70, 0.82], [0.22, 0.38, 0.54], [0.06, 0.13, 0.28], [0.95, 0.94, 0.90]],
        // 2 dark alpine basalt / cairn stone
        [[0.24, 0.30, 0.38], [0.10, 0.14, 0.21], [0.03, 0.05, 0.11], [0.55, 0.52, 0.48]],
        // 3 aurora-mint ice crystal / winter berry
        [[0.34, 0.86, 0.72], [0.14, 0.48, 0.48], [0.04, 0.18, 0.24], [0.90, 0.46, 0.30]],
        // 4 warm copper / dried alpine grass / lantern wood
        [[0.40, 0.34, 0.28], [0.18, 0.15, 0.16], [0.06, 0.06, 0.09], [0.85, 0.62, 0.34]],
        // 5 winter juniper / dark pine scrub
        [[0.12, 0.26, 0.24], [0.05, 0.12, 0.14], [0.02, 0.05, 0.08], [0.28, 0.38, 0.22]],
        // 6 pale frosted birch / pale stone accent
        [[0.46, 0.56, 0.62], [0.20, 0.27, 0.36], [0.07, 0.10, 0.18], [0.86, 0.78, 0.66]],
      ];

  const dPos = [], dDir = [], dNrm = [], dData = [], dMeta = [];
  // Lantern ember anchors (world x, y, z, strength)
  const lanternPoints = [];

  // Underpainting mesh builder for large solid logs/arches/cairns so zero pinholes ever appear
  const underPos = [], underNrm = [], underPal = [], underIdx = [];
  const pushBoxUnder = (cx, cy, cz, sx, sy, sz, yaw, pitch, palIdx) => {
    const base = underPos.length / 3;
    const g = new THREE.BoxGeometry(sx, sy, sz);
    const m = new THREE.Matrix4()
      .makeTranslation(cx, cy, cz)
      .multiply(new THREE.Matrix4().makeRotationY(yaw))
      .multiply(new THREE.Matrix4().makeRotationX(pitch));
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const p = g.attributes.position, n = g.attributes.normal, idx = g.index;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      underPos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
      underNrm.push(v.x, v.y, v.z);
      underPal.push(palIdx);
    }
    for (let i = 0; i < idx.count; i++) underIdx.push(base + idx.getX(i));
    g.dispose();
  };

  const addDab = (px, py, pz, dx, dy, dz, nx, ny, nz, across, along, pal, lie = 1, cell = -1) => {
    dPos.push(px, py, pz);
    dDir.push(dx, dy, dz);
    dNrm.push(nx, ny, nz);
    dData.push(rand() * 1000, across, along, pal);
    dMeta.push(lie, cell);
  };

  const addPaintedCylinder = (ax, ay, az, bx, by, bz, r0, r1, rings, around, pal, topCapPal = -1) => {
    const axis = new THREE.Vector3(bx - ax, by - ay, bz - az);
    const len = axis.length();
    if (len < 0.05) return;
    const dir = axis.clone().divideScalar(len);
    const ref = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(dir, ref).normalize();
    const w = new THREE.Vector3().crossVectors(dir, u).normalize();

    // Solid underpainting core (zero gaps!)
    const mid = new THREE.Vector3((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
    const yaw = Math.atan2(dir.x, dir.z);
    const pitch = -Math.asin(Math.max(-1, Math.min(1, dir.y)));
    pushBoxUnder(mid.x, mid.y, mid.z, (r0 + r1) * 0.72, (r0 + r1) * 0.72, len * 0.96, yaw, pitch, pal);

    const stepLen = len / Math.max(1, rings);
    for (let i = 0; i <= rings; i++) {
      const t = i / Math.max(1, rings);
      const r = lerp(r0, r1, t);
      const cx = lerp(ax, bx, t), cy = lerp(ay, by, t), cz = lerp(az, bz, t);
      for (let j = 0; j < around; j++) {
        const ang = ((j + (rand() - 0.5) * 0.35) / around) * Math.PI * 2;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const nx = u.x * ca + w.x * sa;
        const ny = u.y * ca + w.y * sa;
        const nz = u.z * ca + w.z * sa;
        const px = cx + nx * r;
        const py = cy + ny * r;
        const pz = cz + nz * r;
        const isTop = topCapPal >= 0 && ny > 0.45 && rand() < 0.65;
        const usePal = isTop ? topCapPal : pal;
        const width = ((Math.PI * 2 * r) / around) * 1.38;
        const length = stepLen * 1.48;
        addDab(px, py, pz, dir.x, dir.y, dir.z, nx, ny, nz, Math.max(0.05, width), Math.max(0.11, length), usePal, 1, -1);
      }
    }
  };

  if (decorScale > 0.05) {
    // --- A1. Four Dramatic Log Archways spanning over the trail! ---
    const archFracs = isAutumn ? [0.15, 0.36, 0.60, 0.82] : [0.12, 0.34, 0.58, 0.78];
    for (let ai = 0; ai < archFracs.length; ai++) {
      const pt = trailPoint(archFracs[ai]);
      const halfSpan = isAutumn ? 2.55 : 2.9;
      const lx = pt.x - pt.rx * halfSpan, lz = pt.z - pt.rz * halfSpan;
      const rx = pt.x + pt.rx * halfSpan, rz = pt.z + pt.rz * halfSpan;
      const ly = heightAt(lx, lz), ry = heightAt(rx, rz);
      const archH = 3.7 + rand() * 0.6;
      const topL = [lx + pt.rx * 0.42, ly + archH, lz + pt.rz * 0.42];
      const topR = [rx - pt.rx * 0.42, ry + archH + (rand() - 0.5) * 0.25, rz - pt.rz * 0.42];
      // Left and right leaning weathered posts
      addPaintedCylinder(lx, ly - 0.3, lz, topL[0], topL[1], topL[2], 0.26, 0.19, 10, 7, 0, 1);
      addPaintedCylinder(rx, ry - 0.3, rz, topR[0], topR[1], topR[2], 0.25, 0.18, 10, 7, 0, 1);
      // Crossbeam log with slight overhang
      const overL = [topL[0] - pt.rx * 0.75, topL[1] - 0.08, topL[2] - pt.rz * 0.75];
      const overR = [topR[0] + pt.rx * 0.75, topR[1] - 0.06, topR[2] + pt.rz * 0.75];
      addPaintedCylinder(overL[0], overL[1], overL[2], overR[0], overR[1], overR[2], 0.20, 0.18, 12, 7, 0, 1);
      // Diagonal knee braces
      addPaintedCylinder(lx + pt.rx * 0.25, ly + archH * 0.65, lz + pt.rz * 0.25, topL[0] + pt.rx * 1.1, topL[1] - 0.06, topL[2] + pt.rz * 1.1, 0.10, 0.09, 5, 5, 0, 1);
      addPaintedCylinder(rx - pt.rx * 0.25, ry + archH * 0.65, rz - pt.rz * 0.25, topR[0] - pt.rx * 1.1, topR[1] - 0.06, topR[2] - pt.rz * 1.1, 0.10, 0.09, 5, 5, 0, 1);
      // Hanging moss/vines (Autumn) or icicle/snow drapes (Aurora) along crossbeam
      for (let k = 0; k < 14; k++) {
        const u = 0.12 + 0.76 * rand();
        const bx = lerp(topL[0], topR[0], u), by = lerp(topL[1], topR[1], u), bz = lerp(topL[2], topR[2], u);
        const drop = 0.25 + rand() * 0.55;
        addDab(bx, by - drop * 0.5, bz, (rand() - 0.5) * 0.2, -1, (rand() - 0.5) * 0.2, pt.tx, 0.1, pt.tz, 0.09, drop, isAutumn ? (rand() < 0.4 ? 4 : 1) : 1, 0, 11);
      }
      // Hanging warm lantern off one side of the arch
      const lanX = lerp(topL[0], topR[0], 0.24), lanY = lerp(topL[1], topR[1], 0.24) - 0.42, lanZ = lerp(topL[2], topR[2], 0.24);
      lanternPoints.push([lanX, lanY, lanZ, 1.0]);
    }

    // --- A2. Fallen Mossy / Snow-Draped Logs along trail shoulders ---
    const logCount = Math.round(18 * decorScale);
    for (let li = 0; li < logCount; li++) {
      const pt = trailPoint(0.05 + 0.9 * rand());
      const side = rand() < 0.5 ? -1 : 1;
      const dist = (isAutumn ? 3.2 : 4.2) + rand() * 14.0;
      const cx = pt.x + pt.rx * side * dist + (rand() - 0.5) * 4;
      const cz = pt.z + pt.rz * side * dist + (rand() - 0.5) * 4;
      if (!validSpot(cx, cz, 2.8)) continue;
      const ang = rand() * Math.PI * 2;
      const len = 3.2 + rand() * 4.4;
      const ax = cx - Math.cos(ang) * len * 0.5, az = cz - Math.sin(ang) * len * 0.5;
      const bx = cx + Math.cos(ang) * len * 0.5, bz = cz + Math.sin(ang) * len * 0.5;
      const r0 = 0.24 + rand() * 0.22, r1 = r0 * (0.58 + rand() * 0.28);
      const ay = heightAt(ax, az) + r0 * 0.62, by = heightAt(bx, bz) + r1 * 0.62;
      const palBark = isAutumn && rand() < 0.24 ? 6 : 0; // occasional fallen silver birch log!
      addPaintedCylinder(ax, ay, az, bx, by, bz, r0, r1, 10, 7, palBark, 1);

      // Broken stub branches sticking naturally out of the log
      const stubs = 2 + Math.floor(rand() * 3);
      for (let sb = 0; sb < stubs; sb++) {
        const u = 0.15 + 0.7 * rand();
        const sx = lerp(ax, bx, u), sy = lerp(ay, by, u), sz = lerp(az, bz, u);
        const sa = ang + (rand() < 0.5 ? 1 : -1) * (0.6 + rand() * 0.8);
        const slen = 0.65 + rand() * 0.95;
        addPaintedCylinder(sx, sy, sz, sx + Math.cos(sa) * slen, sy + 0.25 + rand() * 0.45, sz + Math.sin(sa) * slen, 0.08, 0.03, 4, 5, palBark, 1);
      }

      // Mushroom / shelf fungi / snowberry cluster nestled right along the log base
      const mushCount = 6 + Math.floor(rand() * 7);
      for (let mi = 0; mi < mushCount; mi++) {
        const u = 0.1 + 0.8 * rand();
        const mx = lerp(ax, bx, u) + (rand() - 0.5) * 0.8;
        const mz = lerp(az, bz, u) + (rand() - 0.5) * 0.8;
        const my = heightAt(mx, mz);
        const capPal = isAutumn ? (rand() < 0.55 ? 3 : 4) : 3;
        // Stem + painted mushroom cap
        addDab(mx, my + 0.05, mz, 0, 1, 0, 0, 0.3, 1, 0.032, 0.085, 6, 0, 1);
        addDab(mx, my + 0.105, mz, Math.cos(mi), 0.15, Math.sin(mi), 0, 1, 0, 0.09 + rand() * 0.05, 0.11 + rand() * 0.06, capPal, 1, 7);
      }
    }

    // --- A3. Scattered Fallen Branches & Twigs along the ground ---
    const branchCount = Math.round(130 * decorScale);
    const nTmp = new THREE.Vector3();
    for (let bi = 0; bi < branchCount; bi++) {
      const pt = trailPoint(rand());
      const side = rand() < 0.5 ? -1 : 1;
      const dist = 1.9 + rand() * 14.0;
      const x = pt.x + pt.rx * side * dist + (rand() - 0.5) * 3;
      const z = pt.z + pt.rz * side * dist + (rand() - 0.5) * 3;
      if (!validSpot(x, z, 1.8)) continue;
      const y = heightAt(x, z);
      sampleNormal(heightAt, x, z, nTmp);
      const a = rand() * Math.PI * 2;
      const len = 0.65 + rand() * 1.35;
      const dx = Math.cos(a), dz = Math.sin(a);
      addDab(x, y + 0.04, z, dx, 0, dz, nTmp.x, nTmp.y, nTmp.z, 0.045 + rand() * 0.04, len, rand() < 0.18 ? 6 : 0, 1, 14);
      // Fork twig off the branch
      if (rand() < 0.65) {
        const a2 = a + (rand() < 0.5 ? 0.55 : -0.55);
        addDab(x + dx * len * 0.25, y + 0.045, z + dz * len * 0.25, Math.cos(a2), 0, Math.sin(a2), nTmp.x, nTmp.y, nTmp.z, 0.03, len * 0.55, 0, 1, 14);
      }
    }

    // --- A4. Ancient Stone Cairns, Mossy Boulders & Trailside Waypost Lanterns ---
    const cairnCount = Math.round(16 * decorScale);
    for (let ci = 0; ci < cairnCount; ci++) {
      const pt = trailPoint((ci + 0.4) / cairnCount);
      const side = ci % 2 === 0 ? 1 : -1;
      const dist = (isAutumn ? 2.5 : 3.2) + rand() * 3.2;
      const x = pt.x + pt.rx * side * dist;
      const z = pt.z + pt.rz * side * dist;
      if (!validSpot(x, z, 2.2)) continue;
      const y = heightAt(x, z);

      if (ci % 3 === 0) {
        // Waypost wooden lantern stand beside trail bend
        addPaintedCylinder(x, y - 0.2, z, x + 0.08, y + 2.15, z - 0.05, 0.11, 0.085, 7, 6, 0, 1);
        addPaintedCylinder(x + 0.05, y + 1.95, z, x - pt.rx * side * 0.62, y + 2.02, z - pt.rz * side * 0.62, 0.055, 0.045, 4, 5, 0, 1);
        lanternPoints.push([x - pt.rx * side * 0.55, y + 1.78, z - pt.rz * side * 0.55, 0.9]);
      } else {
        // Sculpted stacked stone cairn + mossy base boulders
        let stackY = y - 0.05;
        const tiers = 4 + Math.floor(rand() * 3);
        for (let st = 0; st < tiers; st++) {
          const rad = (0.42 - st * 0.065) * (0.85 + rand() * 0.3);
          const hgt = rad * 0.65;
          const sx = x + (rand() - 0.5) * 0.08, sz = z + (rand() - 0.5) * 0.08;
          pushBoxUnder(sx, stackY + hgt * 0.5, sz, rad * 1.4, hgt * 0.85, rad * 1.3, rand() * 3, 0, 2);
          for (let k = 0; k < 10; k++) {
            const ka = (k / 10) * Math.PI * 2 + rand() * 0.3;
            const knx = Math.cos(ka) * 0.85, kny = 0.25 + rand() * 0.65, knz = Math.sin(ka) * 0.85;
            const pal = kny > 0.62 && rand() < 0.55 ? 1 : 2;
            addDab(sx + Math.cos(ka) * rad * 0.72, stackY + hgt * (0.3 + rand() * 0.6), sz + Math.sin(ka) * rad * 0.72, -Math.sin(ka), 0.15, Math.cos(ka), knx, kny, knz, rad * 0.65, rad * 1.05, pal, 1, 2);
          }
          stackY += hgt * 0.82;
        }
      }
    }

    // --- A5. Lush Multi-Layer Flowering & Berry Bushes ---
    const bushCount = Math.round(78 * decorScale);
    for (let bi = 0; bi < bushCount; bi++) {
      const pt = trailPoint(rand());
      const side = rand() < 0.5 ? -1 : 1;
      const dist = (isAutumn ? 2.6 : 3.4) + rand() * 16.0;
      const x = pt.x + pt.rx * side * dist + (rand() - 0.5) * 4;
      const z = pt.z + pt.rz * side * dist + (rand() - 0.5) * 4;
      if (!validSpot(x, z, 2.4)) continue;
      if (isAutumn && clearingAt && clearingAt(x, z) > 0.7) continue;
      const y = heightAt(x, z);
      const rad = (isAutumn ? 0.65 : 0.52) + rand() * 0.75;
      const hgt = rad * (0.75 + rand() * 0.45);
      const leafPal = isAutumn ? (rand() < 0.35 ? 3 : rand() < 0.68 ? 4 : 5) : 5;
      // 3-layer bush: inner woody stems + shaded foliage core + sunlit outer leaves & berries
      for (let st = 0; st < 5; st++) {
        const sa = rand() * Math.PI * 2;
        addDab(x + Math.cos(sa) * rad * 0.22, y + hgt * 0.3, z + Math.sin(sa) * rad * 0.22, Math.cos(sa) * 0.5, 1, Math.sin(sa) * 0.5, Math.cos(sa), 0.2, Math.sin(sa), 0.045, hgt * 0.85, 0, 0, 14);
      }
      const dabsPerBush = softwareGPU ? 14 : 26;
      for (let k = 0; k < dabsPerBush; k++) {
        const theta = rand() * Math.PI * 2;
        const phi = rand() * Math.PI * 0.55;
        const rr = rad * (0.45 + 0.65 * Math.pow(rand(), 0.55));
        const ox = Math.cos(theta) * Math.sin(phi) * rr;
        const oy = Math.cos(phi) * hgt * 0.92 + 0.12;
        const oz = Math.sin(theta) * Math.sin(phi) * rr;
        const nx = ox / (rad + 0.01), ny = Math.max(0.1, oy / (hgt + 0.01)), nz = oz / (rad + 0.01);
        const isBerry = rand() < 0.16;
        const usePal = isBerry ? 3 : !isAutumn && ny > 0.62 && rand() < 0.45 ? 1 : rand() < 0.25 ? 5 : leafPal;
        const sz = isBerry ? [0.06, 0.08] : [0.16 + rand() * 0.14, 0.26 + rand() * 0.18];
        addDab(x + ox, y + oy, z + oz, -Math.sin(theta), 0.35 + rand() * 0.4, Math.cos(theta), nx, ny, nz, sz[0], sz[1], usePal, 0, isBerry ? 7 : 10);
      }
    }
  }

  // Build static underpainting mesh + static decoration dab mesh
  const pList = (k) => PROP_PALS.map((p) => `vec3(${p[k].map((x) => x.toFixed(3))})`).join(", ");
  const PN = PROP_PALS.length;

  // Watercolor materials: Beer-Lambert multiply layers (see brush-glsl.js). All of them share one state:
  // reveal (pigment load) and wetness. Wetness starts damp and dries over minutes; reveal is 1 once placed.
  const wcUniforms = { uWatercolor: { value: 1 }, uReveal: { value: 1 }, uWet: { value: 0.15 } };
  let wetClock = 0;
  const wcMaterial = (opts) => {
    const m = dabMaterial(shared, { ...opts, uniforms: { ...(opts.uniforms || {}), ...wcUniforms } });
    m.blending = THREE.MultiplyBlending;
    m.premultipliedAlpha = true;
    m.alphaToCoverage = false;
    m.depthWrite = false;
    return m;
  };

  if (underPos.length > 0) {
    const ug = new THREE.BufferGeometry();
    ug.setAttribute("position", new THREE.Float32BufferAttribute(underPos, 3));
    ug.setAttribute("normal", new THREE.Float32BufferAttribute(underNrm, 3));
    ug.setAttribute("aPal", new THREE.Float32BufferAttribute(underPal, 1));
    ug.setIndex(underIdx);
    const uMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: shared,
      vertexShader: /* glsl */ `
        in float aPal;
        out vec3 vWorld; out vec3 vN; out float vPal;
        void main() {
          vWorld = position; vN = normal; vPal = aPal;
          gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform vec3 uSunDir; uniform vec3 uHaze; uniform vec3 uHazeSun; uniform vec3 uHazeGlow;
        uniform float uHazeDensity; uniform vec3 uFocus; uniform vec3 uEnvTint;
        uniform vec4 uLamp; uniform vec3 uLampCol;
        const vec3 PL[${PN}] = vec3[${PN}](${pList(0)});
        const vec3 PM[${PN}] = vec3[${PN}](${pList(1)});
        const vec3 PS[${PN}] = vec3[${PN}](${pList(2)});
        const vec3 PO[${PN}] = vec3[${PN}](${pList(3)});
        in vec3 vWorld; in vec3 vN; in float vPal;
        layout(location = 0) out vec4 outC;
        void main() {
          int k = int(vPal + 0.5);
          vec3 Nn = normalize(vN);
          float lit = clamp(dot(Nn, uSunDir) * 0.6 + 0.4, 0.0, 1.0);
          vec3 c = mix(PS[k], mix(PM[k], PL[k], smoothstep(0.45, 0.85, lit)), smoothstep(0.15, 0.55, lit));
          vec3 toL = uLamp.xyz - vWorld;
          float d2 = dot(toL, toL);
          float lAt = uLamp.w * clamp(dot(Nn, toL) * inversesqrt(d2 + 1e-4) * 0.7 + 0.4, 0.0, 1.0) / (1.0 + d2 * 0.2);
          c = c * uEnvTint + PO[k] * uLampCol * lAt;
          vec3 vd = vWorld - cameraPosition;
          float dist = length(vd);
          float sw = max(dot(vd / max(dist, 1e-4), uSunDir), 0.0);
          vec3 air = mix(uHaze, uHazeSun, sw * sw) + uHazeGlow * pow(sw, 12.0);
          float mist = 1.0 - exp(-dist * uHazeDensity * (1.0 + 0.7 * sw * sw));
          outC = vec4(mix(c, air, clamp(mist, 0.0, 0.92)), 1.0);
        }`,
    });
    const um = new THREE.Mesh(ug, uMat);
    um.frustumCulled = false;
    um.renderOrder = 2.9;
    group.add(um);
  }

  if (dData.length > 0) {
    const count = dData.length / 4;
    const g = dabGeometry(count, {
      aPos: [new Float32Array(dPos), 3],
      aDir: [new Float32Array(dDir), 3],
      aNrm: [new Float32Array(dNrm), 3],
      aData: [new Float32Array(dData), 4],
      aMeta: [new Float32Array(dMeta), 2],
    });
    const m = dabMesh(g, dabMaterial(shared, {
      head: /* glsl */ `
        in vec3 aPos; in vec3 aDir; in vec3 aNrm; in vec4 aData; in vec2 aMeta;
        const vec3 DP_L[${PN}] = vec3[${PN}](${pList(0)});
        const vec3 DP_M[${PN}] = vec3[${PN}](${pList(1)});
        const vec3 DP_S[${PN}] = vec3[${PN}](${pList(2)});
        const vec3 DP_O[${PN}] = vec3[${PN}](${pList(3)});`,
      body: /* glsl */ `
        void makeDab(inout Dab d) {
          vec4 r = hash4(aData.x);
          int k = int(aData.w + 0.5);
          vec3 Nn = normalize(aNrm);
          vec3 P = aPos;
          float lit = sunSoftAt(P, Nn, 0.25) * clamp(dot(Nn, uSunDir) * 0.85 + 0.35, 0.0, 1.0);
          vec3 c = paint3(DP_L[k], DP_M[k], DP_S[k], lit, r.x);
          c += uBounce * max(-Nn.y, 0.0) * (1.0 - lit);
          c = jitter(c, r.yzw, 0.38);
          c += DP_O[k] * uLampCol * lampAt(P, Nn);
          d.pos = P;
          d.dir = aDir;
          d.nrm = Nn;
          d.lie = aMeta.x;
          d.cell = aMeta.y;
          d.height = aMeta.x > 0.5 ? (0.012 + 0.015 * r.z) : 0.0;
          d.size = aData.yz * (0.85 + 0.3 * r.y);
          d.c1 = hazed(c, P);
          d.c2 = hazed(jitter(c * 1.18 + vec3(0.01, 0.01, 0.02), r.wxy, 0.45), P);
          d.seed = aData.x;
          d.lift = aMeta.x > 0.5 ? 0.0 : 0.22;
          d.turnabout = 1.0;
        }`,
      uniforms: { uContain: { value: 0.72 } },
      minPx: [2.5, 5],
      maxPx: [140, 320],
      cells: [0, 8],
    }), 3.2);
    group.add(m);
  }

  // --- Lantern glowing embers on arches & wayposts ---
  if (lanternPoints.length > 0) {
    const perLantern = 6;
    const ln = lanternPoints.length * perLantern;
    const lPos = new Float32Array(ln * 4);
    for (let i = 0; i < lanternPoints.length; i++) {
      const [lx, ly, lz, st] = lanternPoints[i];
      for (let j = 0; j < perLantern; j++) {
        lPos.set([lx, ly, lz, i * 13 + j * 3.7 + st], (i * perLantern + j) * 4);
      }
    }
    const lg = dabGeometry(ln, { aL: [lPos, 4] });
    const lMat = dabMaterial(shared, {
      head: /* glsl */ `in vec4 aL;`,
      body: /* glsl */ `
        void makeDab(inout Dab d) {
          vec4 r = hash4(aL.w);
          float flick = 0.85 + 0.15 * sin(uTime * (6.0 + 4.0 * r.x) + r.y * 20.0);
          float glowOn = mix(${isAutumn ? "0.28" : "0.85"}, 1.35, uNightMix);
          d.pos = aL.xyz + (r.xyz - 0.5) * 0.14;
          d.dir = vec3(0.0, 1.0, 0.0);
          d.size = vec2(0.18 + 0.24 * r.z) * (0.8 + 0.4 * glowOn);
          vec3 warm = mix(vec3(1.0, 0.62, 0.18), vec3(1.0, 0.92, 0.62), r.w);
          d.c1 = warm * 0.34 * flick * glowOn;
          d.c2 = d.c1 * 1.3;
          d.seed = aL.w;
          d.lift = 0.1;
        }`,
      uniforms: { uImpasto: { value: 0.15 }, uDryGain: { value: 0.15 }, uEmissive: { value: 1.0 } },
      minPx: [3, 3],
      maxPx: [80, 80],
      cells: [4, 2],
      depthWrite: false,
    });
    lMat.blending = THREE.AdditiveBlending;
    lMat.alphaToCoverage = false;
    group.add(dabMesh(lg, lMat, 6.2));
  }

  // =========================================================================
  // 2. AUTUMN STARFIELD & MOON (appears dynamically at twilight / night!)
  // =========================================================================
  if (isAutumn) {
    const starCount = softwareGPU ? 800 : 2200;
    const starDirs = new Float32Array(starCount * 4);
    for (let i = 0; i < starCount; i++) {
      const a = rand() * Math.PI * 2;
      const y = 0.04 + Math.pow(rand(), 0.72) * 0.96;
      const rr = Math.sqrt(Math.max(0, 1 - y * y));
      starDirs.set([Math.cos(a) * rr, y, Math.sin(a) * rr, rand() * 1000], i * 4);
    }
    const sMat = dabMaterial(shared, {
      head: /* glsl */ `in vec4 aDir;`,
      body: /* glsl */ `
        void makeDab(inout Dab d) {
          float nightVis = smoothstep(0.18, 0.85, uNightMix);
          if (nightVis < 0.01) { d.alive = 0.0; return; }
          vec4 r = hash4(aDir.w);
          bool moon = gl_InstanceID == 0;
          vec3 v = moon ? normalize(vec3(-uSunDir.x, max(abs(uSunDir.y), 0.28), -uSunDir.z)) : normalize(aDir.xyz);
          float big = r.x * r.x * r.x;
          d.pos = cameraPosition + v * 820.0;
          d.dir = vec3(0.0, 1.0, 0.0);
          d.spin = r.z * TAU;
          d.size = moon ? vec2(32.0) : vec2(820.0 * (0.0018 + 0.0045 * big));
          float twinkle = 0.72 + 0.28 * sin(uTime * (1.8 + 4.5 * r.y) + r.w * 60.0);
          vec3 col = mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.90, 0.72), step(0.75, r.w)) * (0.45 + 0.85 * big) * twinkle * smoothstep(0.04, 0.22, v.y);
          d.c1 = (moon ? vec3(0.95, 0.94, 0.84) : col) * nightVis;
          d.c2 = d.c1;
          d.seed = aDir.w;
          d.lift = 0.0;
        }`,
      uniforms: { uImpasto: { value: 0.1 }, uDryGain: { value: 0.05 }, uEmissive: { value: 1.0 } },
      minPx: [2.0, 2.0],
      maxPx: [58, 58],
      cells: [4, 2],
      depthTest: false,
      depthWrite: false,
    });
    sMat.blending = THREE.AdditiveBlending;
    sMat.alphaToCoverage = false;
    const starField = dabMesh(dabGeometry(starCount, { aDir: [starDirs, 4] }), sMat, -8.5);
    starField.name = 'studio-stars'; group.add(starField);
  }

  // =========================================================================
  // 3. LIVING ARTICULATED WILDLIFE (Deer in Autumn / Arctic Foxes in Aurora)
  // =========================================================================
  const animals = [];
  const animalCount = lifeScale > 0.05 ? Math.max(2, Math.round((softwareGPU ? 4 : 8) * lifeScale)) : 0;
  // Build anatomical template offsets in animal local space (+Z forward, +Y up)
  const animalTpl = [];
  // Each part of the animal gets its own brush: body strokes long and loaded, head and muzzle pressed, legs
  // narrow and drawn down the limb, hooves stippled, antlers dry. Sizes vary per stroke (no two alike).
  const pushTpl = (x, y, z, dx, dy, dz, nx, ny, nz, w, h, pal, part) => {
    const cell = pal === 3 ? 6 : pal === 2 ? 4 : part === 0 ? 0 : part <= 2 ? 1 : 0;
    const vary = 0.78 + 0.44 * rand();
    animalTpl.push({ x, y, z, dx, dy, dz, nx, ny, nz, w: w * vary, h: h * (0.85 + 0.3 * rand()), pal, part, cell });
  };

  if (isAutumn) {
    // Graceful painted forest deer (pal: 0 russet coat, 1 cream belly/rump, 2 dark hooves/nose/eyes, 3 warm antlers)
    for (let i = 0; i < 24; i++) {
      const t = i / 23;
      const z = lerp(-0.55, 0.55, t);
      const ang = (i * 2.3999) % (Math.PI * 2);
      const rx = 0.22 * (1 - 0.18 * Math.abs(z)), ry = 0.24;
      const ox = Math.cos(ang) * rx, oy = 0.98 + Math.sin(ang) * ry;
      pushTpl(ox, oy, z, 0, 0.1, 1, Math.cos(ang), Math.sin(ang), 0, 0.16, 0.28, oy < 0.85 ? 1 : 0, 0);
    }
    // Neck (part 1)
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const y = lerp(1.12, 1.62, t), z = lerp(0.45, 0.68, t);
      const side = i % 2 === 0 ? 0.09 : -0.09;
      pushTpl(side, y, z, 0, 1, 0.4, side * 5, 0.2, 0.5, 0.12, 0.22, 0, 1);
    }
    // Head, ears, eyes & antlers (part 2)
    pushTpl(0, 1.68, 0.82, 0, -0.2, 1, 0, 0.6, 0.8, 0.14, 0.26, 0, 2);
    pushTpl(0, 1.64, 0.96, 0, 0, 1, 0, 0.2, 1, 0.07, 0.09, 2, 2);
    pushTpl(-0.11, 1.78, 0.74, -0.7, 0.8, -0.2, -0.5, 0.8, 0.2, 0.06, 0.16, 1, 2);
    pushTpl(0.11, 1.78, 0.74, 0.7, 0.8, -0.2, 0.5, 0.8, 0.2, 0.06, 0.16, 1, 2);
    // Branching antlers
    for (const s of [-1, 1]) {
      pushTpl(s * 0.12, 1.94, 0.74, s * 0.45, 1, -0.2, s, 0.5, 0, 0.04, 0.30, 3, 2);
      pushTpl(s * 0.24, 2.12, 0.70, s * 0.3, 1, 0.3, s, 0.5, 0.3, 0.035, 0.26, 3, 2);
      pushTpl(s * 0.19, 2.04, 0.84, s * 0.2, 0.9, 0.6, s, 0.4, 0.6, 0.03, 0.18, 3, 2);
    }
    // Fluffy white tail (part 0)
    pushTpl(0, 1.04, -0.62, 0, -0.6, -0.8, 0, 0.4, -1, 0.10, 0.20, 1, 0);
    // 4 articulated legs (parts 3, 4, 5, 6)
    const legPos = [[-0.14, 0.42, 3], [0.14, 0.42, 4], [-0.14, -0.44, 5], [0.14, -0.44, 6]];
    for (const [lx, lz, part] of legPos) {
      for (let k = 0; k < 5; k++) {
        const y = lerp(0.86, 0.08, k / 4);
        pushTpl(lx, y, lz, 0, -1, 0, lx > 0 ? 1 : -1, 0, 0.3, k === 4 ? 0.055 : 0.072, 0.24, k === 4 ? 2 : 0, part);
      }
    }
  } else {
    // Graceful painted Arctic Foxes on the snowy ridge (pal: 0 snow-white coat, 1 silver-blue back, 2 dark nose/ears/paws, 3 warm amber eyes/tip)
    for (let i = 0; i < 20; i++) {
      const t = i / 19;
      const z = lerp(-0.34, 0.34, t);
      const ang = (i * 2.3999) % (Math.PI * 2);
      const rx = 0.15, ry = 0.14;
      const ox = Math.cos(ang) * rx, oy = 0.42 + Math.sin(ang) * ry;
      pushTpl(ox, oy, z, 0, 0.05, 1, Math.cos(ang), Math.sin(ang), 0, 0.13, 0.22, oy > 0.48 ? 1 : 0, 0);
    }
    // Neck + Head + pointed ears (part 1 & 2)
    pushTpl(0, 0.56, 0.38, 0, 0.6, 0.8, 0, 0.5, 0.8, 0.13, 0.20, 0, 1);
    pushTpl(0, 0.62, 0.54, 0, -0.1, 1, 0, 0.4, 0.9, 0.13, 0.24, 0, 2);
    pushTpl(0, 0.59, 0.68, 0, 0, 1, 0, 0.2, 1, 0.05, 0.07, 2, 2);
    pushTpl(-0.08, 0.74, 0.49, -0.3, 1, 0, -0.5, 0.8, 0.3, 0.055, 0.14, 2, 2);
    pushTpl(0.08, 0.74, 0.49, 0.3, 1, 0, 0.5, 0.8, 0.3, 0.055, 0.14, 2, 2);
    // Big fluffy sweeping fox tail (part 0)
    for (let k = 0; k < 6; k++) {
      const u = k / 5;
      pushTpl(0, 0.42 - u * 0.08, -0.38 - u * 0.42, 0, -0.15, -1, 0, 0.6, -0.8, 0.14 - u * 0.04, 0.22, k === 5 ? 0 : 1, 0);
    }
    // 4 nimble legs (parts 3..6)
    const legPos = [[-0.10, 0.24, 3], [0.10, 0.24, 4], [-0.10, -0.26, 5], [0.10, -0.26, 6]];
    for (const [lx, lz, part] of legPos) {
      for (let k = 0; k < 4; k++) {
        const y = lerp(0.38, 0.05, k / 3);
        pushTpl(lx, y, lz, 0, -1, 0, lx > 0 ? 1 : -1, 0, 0.2, 0.055, 0.15, k === 3 ? 2 : 0, part);
      }
    }
  }

  for (let ai = 0; ai < animalCount; ai++) {
    const pt = trailPoint(0.12 + (ai / Math.max(1, animalCount)) * 0.78);
    const side = ai % 2 === 0 ? 1 : -1;
    const dist = (isAutumn ? 7.5 : 8.5) + rand() * 8.0;
    const x = pt.x + pt.rx * side * dist;
    const z = pt.z + pt.rz * side * dist;
    animals.push({
      x, z, homeX: x, homeZ: z,
      yaw: rand() * Math.PI * 2,
      targetYaw: rand() * Math.PI * 2,
      speed: 0,
      phase: rand() * Math.PI * 2,
      state: "graze",
      cyc: rand(), // gait cycle, 0..1 per stride
      timer: 2 + rand() * 5,
      scale: (isAutumn ? 0.92 : 0.95) + rand() * 0.25,
      stag: isAutumn && ai % 2 === 0,
    });
  }

  const AN_PALS = isAutumn
    ? [
        [[0.76, 0.50, 0.26], [0.52, 0.32, 0.18], [0.24, 0.15, 0.14], [0.78, 0.52, 0.28]],
        [[0.96, 0.90, 0.76], [0.72, 0.66, 0.56], [0.36, 0.32, 0.34], [0.94, 0.88, 0.74]],
        [[0.22, 0.16, 0.14], [0.12, 0.09, 0.10], [0.05, 0.04, 0.06], [0.26, 0.18, 0.14]],
        [[0.84, 0.72, 0.50], [0.58, 0.46, 0.32], [0.28, 0.22, 0.20], [0.84, 0.72, 0.50]],
      ]
    : [
        [[0.68, 0.82, 0.88], [0.34, 0.48, 0.62], [0.12, 0.20, 0.34], [0.96, 0.94, 0.88]],
        [[0.46, 0.66, 0.78], [0.20, 0.34, 0.50], [0.06, 0.12, 0.26], [0.82, 0.82, 0.84]],
        [[0.16, 0.16, 0.20], [0.08, 0.08, 0.12], [0.03, 0.03, 0.06], [0.24, 0.20, 0.18]],
        [[0.88, 0.72, 0.42], [0.52, 0.40, 0.26], [0.20, 0.16, 0.16], [0.95, 0.76, 0.40]],
      ];

  let animalGeo = null;
  let anPos = null, anDir = null, anNrm = null, anData = null;
  if (animals.length > 0) {
    const totalAn = animals.length * animalTpl.length;
    anPos = new Float32Array(totalAn * 3);
    anDir = new Float32Array(totalAn * 3);
    anNrm = new Float32Array(totalAn * 3);
    anData = new Float32Array(totalAn * 4);
    for (let i = 0; i < totalAn; i++) {
      const tpl = animalTpl[i % animalTpl.length];
      // palette index and brush cell share one float: pal + 10 * cell
      anData.set([i * 1.73 + 11.1, tpl.w, tpl.h, tpl.pal + 10 * tpl.cell], i * 4);
    }
    animalGeo = dabGeometry(totalAn, {
      aPos: [anPos, 3],
      aDir: [anDir, 3],
      aNrm: [anNrm, 3],
      aData: [anData, 4],
    }, true);
    const ap = (k) => AN_PALS.map((p) => `vec3(${p[k].map((x) => x.toFixed(3))})`).join(", ");
    const anMesh = dabMesh(animalGeo, wcMaterial({
      head: /* glsl */ `
        in vec3 aPos; in vec3 aDir; in vec3 aNrm; in vec4 aData;
        const vec3 AN_L[4] = vec3[4](${ap(0)});
        const vec3 AN_M[4] = vec3[4](${ap(1)});
        const vec3 AN_S[4] = vec3[4](${ap(2)});
        const vec3 AN_O[4] = vec3[4](${ap(3)});`,
      body: /* glsl */ `
        void makeDab(inout Dab d) {
          if (aData.y <= 0.001) { d.alive = 0.0; return; }
          vec4 r = hash4(aData.x);
          float codeF = aData.w + 0.5;
          int k = int(mod(codeF, 10.0));
          float cellF = floor(codeF / 10.0);
          vec3 Nn = normalize(aNrm);
          float lit = sunSoftAt(aPos, Nn, 0.18) * clamp(dot(Nn, uSunDir) * 0.85 + 0.38, 0.0, 1.0);
          vec3 c = paint3(AN_L[k], AN_M[k], AN_S[k], lit, r.x);
          c += uBounce * max(-Nn.y, 0.0) * (1.0 - lit);
          c = jitter(c, r.yzw, 0.32);
          c += AN_O[k] * uLampCol * lampAt(aPos, Nn);
          d.pos = aPos;
          d.dir = aDir;
          d.nrm = Nn;
          d.size = aData.yz;
          d.cell = cellF;
          d.c1 = hazed(c, aPos);
          d.c2 = hazed(c * 1.16, aPos);
          d.seed = aData.x;
          d.lift = 0.16;
          d.turnabout = 1.0;
        }`,
      uniforms: { uContain: { value: 0.85 } },
      minPx: [2.5, 4],
      maxPx: [95, 160],
      cells: [0, 6],
    }), 4.6);
    anMesh.name = 'studio-wildlife'; group.add(anMesh);
  }

  // =========================================================================
  // 4. FLOCKING PAINTED BIRDS (5 articulated wing/body strokes per bird)
  // =========================================================================
  const birdCount = lifeScale > 0.05 ? Math.max(6, Math.round((softwareGPU ? 12 : 28) * lifeScale)) : 0;
  const birds = [];
  for (let bi = 0; bi < birdCount; bi++) {
    const pt = trailPoint(rand());
    birds.push({
      cx: pt.x + (rand() - 0.5) * 45,
      cz: pt.z + (rand() - 0.5) * 45,
      rx: 12 + rand() * 24,
      rz: 12 + rand() * 26,
      alt: (isAutumn ? 8.5 : 10.5) + rand() * 14,
      speed: (0.28 + rand() * 0.32) * (rand() < 0.5 ? 1 : -1),
      phase: rand() * Math.PI * 2,
      flapSpeed: 7.5 + rand() * 4.5,
      size: 0.8 + rand() * 0.5,
      pal: bi % 3,
    });
  }
  const BIRD_DABS = 5;
  let birdGeo = null, bPos = null, bDir = null, bData = null;
  if (birds.length > 0) {
    const bn = birds.length * BIRD_DABS;
    bPos = new Float32Array(bn * 3);
    bDir = new Float32Array(bn * 3);
    bData = new Float32Array(bn * 4);
    for (let i = 0; i < bn; i++) bData.set([i * 2.13, 0.11, 0.32, Math.floor(i / BIRD_DABS) % 3], i * 4);
    birdGeo = dabGeometry(bn, { aPos: [bPos, 3], aDir: [bDir, 3], aData: [bData, 4] }, true);
    const bMat = wcMaterial({
      head: /* glsl */ `in vec3 aPos; in vec3 aDir; in vec4 aData;`,
      body: /* glsl */ `
        void makeDab(inout Dab d) {
          vec4 r = hash4(aData.x);
          int k = int(aData.w + 0.5);
          vec3 c = ${
            isAutumn
              ? "k == 0 ? vec3(0.95, 0.62, 0.18) : k == 1 ? vec3(0.32, 0.44, 0.68) : vec3(0.84, 0.28, 0.16)"
              : "k == 0 ? vec3(0.76, 0.88, 0.92) : k == 1 ? vec3(0.56, 0.78, 0.84) : vec3(0.42, 0.56, 0.72)"
          };
          float lit = 0.45 + 0.55 * sunAt(aPos);
          c *= lit;
          d.pos = aPos;
          d.dir = aDir;
          d.size = aData.yz;
          d.c1 = hazed(jitter(c, r.yzw, 0.28), aPos);
          d.c2 = hazed(c * 1.25, aPos);
          d.seed = aData.x;
          d.lift = 0.0;
          d.cell = 2.0; // a curved mark: the brush atlas has eight cells (0..7)
        }`,
      uniforms: { uDryGain: { value: 0.25 } },
      minPx: [2.2, 4.5],
      maxPx: [42, 78],
      cells: [0, 4],
    });
    const birdMesh = dabMesh(birdGeo, bMat, 5.5);
    birdMesh.name = 'studio-wildlife'; group.add(birdMesh);
  }

  // =========================================================================
  // 5. FIREFLIES / GOLDEN POLLEN MOTES & DYNAMIC WEATHER STREAKS
  // =========================================================================
  const moteCount = lifeScale > 0.05 ? Math.round((softwareGPU ? 180 : 620) * lifeScale) : 0;
  if (moteCount > 0) {
    const mMat = dabMaterial(shared, {
      body: /* glsl */ `
        const vec3 MBOX = vec3(52.0, 14.0, 52.0);
        void makeDab(inout Dab d) {
          float id = float(gl_InstanceID);
          vec4 r = hash4(id * 1.71 + 9.0);
          vec4 q = hash4(id * 3.17 + 23.0);
          vec3 p = r.xyz * MBOX;
          p.x += sin(uTime * (0.45 + 0.6 * q.x) + r.w * 24.0) * 1.6 + uTime * uWind.x * 0.35;
          p.y += sin(uTime * (0.7 + 0.8 * q.y) + q.z * 31.0) * 0.9;
          p.z += cos(uTime * (0.5 + 0.6 * q.z) + q.w * 22.0) * 1.6 + uTime * uWind.y * 0.35;
          vec3 origin = vec3(cameraPosition.x, uFocus.y + 4.2, cameraPosition.z);
          p = mod(p - origin + MBOX * 0.5, MBOX) - MBOX * 0.5 + origin;
          float g = heightAt(p.xz);
          p.y = max(p.y, g + 0.35 + 1.4 * r.y);
          float fade = 1.0 - smoothstep(MBOX.x * 0.34, MBOX.x * 0.49, distance(p.xz, cameraPosition.xz));
          float pulse = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (1.8 + 2.8 * q.w) + id), 2.0);
          d.alive = fade * pulse;
          if (d.alive < 0.02) return;
          d.pos = p;
          d.dir = vec3(0.0, 1.0, 0.0);
          d.size = vec2(0.055 + 0.065 * q.x) * (0.85 + 0.55 * uNightMix);
          vec3 dayCol = ${isAutumn ? "vec3(1.0, 0.88, 0.42)" : "vec3(0.55, 0.96, 0.82)"};
          vec3 nightCol = ${isAutumn ? "vec3(0.86, 1.0, 0.38)" : "vec3(0.45, 1.0, 0.72)"};
          vec3 c = mix(dayCol, nightCol, uNightMix) * mix(0.48, 1.25, uNightMix);
          d.c1 = c * pulse;
          d.c2 = d.c1 * 1.4;
          d.seed = id;
          d.lift = 0.0;
        }`,
      uniforms: { uImpasto: { value: 0.1 }, uDryGain: { value: 0.05 }, uEmissive: { value: 1.0 } },
      minPx: [2.2, 2.2],
      maxPx: [18, 18],
      cells: [4, 2],
      depthWrite: false,
    });
    mMat.blending = THREE.AdditiveBlending;
    mMat.alphaToCoverage = false;
    const motes = dabMesh(dabGeometry(moteCount), mMat, 6.4);
    motes.name = 'studio-motes'; group.add(motes);
  }

  // Dynamic weather streaks (rain in Autumn / dense squall snow in Aurora / mist wisps)
  const precipCount = softwareGPU ? 450 : 1600;
  {
    const wMat = dabMaterial(shared, {
      body: /* glsl */ `
        const vec3 WBOX = vec3(44.0, 22.0, 44.0);
        void makeDab(inout Dab d) {
          if (uWeatherPrecip < 0.02) { d.alive = 0.0; return; }
          float id = float(gl_InstanceID);
          vec4 r = hash4(id * 2.19 + 7.0);
          vec4 q = hash4(id * 4.31 + 17.0);
          if (r.w > uWeatherPrecip) { d.alive = 0.0; return; }
          float fall = ${isAutumn ? "14.0 + 7.0 * q.x" : "3.8 + 2.6 * q.x"};
          vec3 p = r.xyz * WBOX;
          p.y -= uTime * fall;
          p.xz += uWind.xy * uTime * (uWind.z * ${isAutumn ? "3.2" : "4.2"});
          vec3 origin = vec3(cameraPosition.x, uFocus.y + 8.0, cameraPosition.z);
          p = mod(p - origin + WBOX * 0.5, WBOX) - WBOX * 0.5 + origin;
          float g = heightAt(p.xz);
          d.alive = smoothstep(g, g + 0.6, p.y) * (1.0 - smoothstep(WBOX.x * 0.36, WBOX.x * 0.5, distance(p.xz, cameraPosition.xz)));
          if (d.alive < 0.02) return;
          d.pos = p;
          d.dir = normalize(vec3(uWind.x * uWind.z * 0.35, -1.0, uWind.y * uWind.z * 0.35));
          d.size = ${isAutumn ? "vec2(0.016, 0.52 + 0.32 * q.y)" : "vec2(0.055 + 0.04 * q.y, 0.14 + 0.12 * q.z)"};
          vec3 col = ${isAutumn ? "mix(vec3(0.62, 0.72, 0.84), vec3(0.32, 0.44, 0.60), uNightMix) * 0.42" : "vec3(0.58, 0.76, 0.84) * 0.55"};
          d.c1 = col;
          d.c2 = col * 1.25;
          d.seed = id;
          d.lift = 0.0;
          d.cell = ${isAutumn ? "14.0" : "7.0"};
        }`,
      uniforms: { uImpasto: { value: 0.1 }, uDryGain: { value: 0.1 }, uEmissive: { value: 1.0 } },
      minPx: [1.5, 4.0],
      maxPx: [14, 72],
      cells: [0, 4],
      depthWrite: false,
    });
    wMat.blending = THREE.AdditiveBlending;
    wMat.alphaToCoverage = false;
    const streaks = dabMesh(dabGeometry(precipCount), wMat, 6.5);
    streaks.name = 'studio-weather'; group.add(streaks);
  }

  // =========================================================================
  // 6. PER-FRAME ANIMATION & LIVE DAY/NIGHT + WEATHER ENVIRONMENT UPDATE
  // =========================================================================
  const updateAtmosphere = (dt, playerPos) => {
    if (env.dayCycle) env.timeOfDay = (env.timeOfDay + dt * 0.18) % 24;
    const h = ((env.timeOfDay % 24) + 24) % 24;

    // Smooth sun / moon elevation & night factor (0 = full day, 1 = full night)
    const dayPhase = ((h - 6.0) / 12.0) * Math.PI; // 0 at 6:00, PI/2 at 12:00, PI at 18:00
    const sunElev = Math.sin(dayPhase);
    const nightMix = clamp01(1.0 - sstep(-0.22, 0.28, sunElev));
    shared.uNightMix.value = nightMix;

    // Move sun/moon arc cleanly across the sky
    if (isAutumn) {
      if (nightMix < 0.85) {
        const az = lerp(-1.15, 1.15, clamp01((h - 5.5) / 13.5));
        const el = Math.max(0.14, sunElev * 0.82);
        shared.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
      } else {
        const mn = ((h >= 19 ? h - 19 : h + 5) / 10) * Math.PI;
        shared.uSunDir.value.set(-Math.cos(mn) * 0.72, 0.35 + 0.35 * Math.sin(mn), -0.55).normalize();
      }
    } else {
      // Aurora scene supports twilight/dawn & full aurora night
      const shift = (h - 23.0) * 0.08;
      shared.uSunDir.value.copy(baseSun).applyAxisAngle(new THREE.Vector3(0, 1, 0), shift).normalize();
    }

    // Time-of-day palette keyframe tint
    const dawnW = Math.exp(-Math.pow((h - 6.5) / 1.9, 2));
    const duskW = Math.exp(-Math.pow((h - 18.2) / 1.9, 2));
    const noonW = Math.exp(-Math.pow((h - 12.5) / 3.4, 2));

    let envRgb = [1.0, 1.0, 1.0];
    let hazeRgb = [baseHaze.r, baseHaze.g, baseHaze.b];
    let hazeSunRgb = [baseHazeSun.r, baseHazeSun.g, baseHazeSun.b];
    let hazeGlowRgb = [baseHazeGlow.r, baseHazeGlow.g, baseHazeGlow.b];

    if (isAutumn) {
      envRgb = lerp3([1.0, 1.0, 1.0], [1.04, 1.03, 1.01], noonW);
      envRgb = lerp3(envRgb, [1.08, 0.90, 0.82], dawnW * 0.65);
      envRgb = lerp3(envRgb, [1.12, 0.76, 0.62], duskW * 0.75);
      envRgb = lerp3(envRgb, [0.42, 0.54, 0.82], nightMix * 0.85);

      hazeRgb = lerp3(hazeRgb, [0.76, 0.58, 0.54], dawnW * 0.7);
      hazeRgb = lerp3(hazeRgb, [0.58, 0.36, 0.44], duskW * 0.75);
      hazeRgb = lerp3(hazeRgb, [0.05, 0.09, 0.18], nightMix);

      hazeSunRgb = lerp3(hazeSunRgb, [1.0, 0.76, 0.52], dawnW * 0.6);
      hazeSunRgb = lerp3(hazeSunRgb, [1.0, 0.52, 0.32], duskW * 0.8);
      hazeSunRgb = lerp3(hazeSunRgb, [0.10, 0.18, 0.30], nightMix);

      hazeGlowRgb = lerp3(hazeGlowRgb, [0.02, 0.04, 0.08], nightMix);

      // Turn on warm wanderer lantern glow automatically at dusk & night in Autumn!
      if (playerPos) {
        const lampStrength = smoothNightLamp(nightMix);
        shared.uLamp.value.set(playerPos.x, playerPos.y + 1.35, playerPos.z, lampStrength);
        shared.uLampCol.value.setRGB(1.0, 0.66, 0.28);
      }
      if (frame?.uniforms?.uShafts) {
        const wShaft = env.weather === "storm" || env.weather === "overcast" ? 0.15 : env.weather === "rain" ? 0.35 : 1.0;
        frame.uniforms.uShafts.value = Math.max(0, (1.0 - nightMix * 0.95) * wShaft);
      }
    } else {
      // Aurora ridge: daytime frost / polar twilight / deep aurora night
      const polarDay = 1.0 - nightMix;
      envRgb = lerp3([1.0, 1.0, 1.0], [1.22, 1.24, 1.30], polarDay * 0.65);
      envRgb = lerp3(envRgb, [1.14, 0.94, 0.98], (dawnW + duskW) * 0.55);
      hazeRgb = lerp3(hazeRgb, [0.22, 0.34, 0.46], polarDay * 0.75);
      hazeSunRgb = lerp3(hazeSunRgb, [0.58, 0.52, 0.56], (dawnW + duskW) * 0.65);
      if (shared.uGlow) shared.uGlow.value.x *= lerp(1.0, 0.24, polarDay * 0.85);
    }

    // Weather palette, wind, wetness & precipitation overrides
    let wet = 0, precip = 0, windMul = 1.0, hazeMul = 1.0;
    if (env.weather === "mist") {
      envRgb = lerp3(envRgb, [0.90, 0.96, 1.02], 0.25);
      hazeMul = 1.85;
      windMul = 0.75;
      precip = 0.2;
    } else if (env.weather === "overcast") {
      envRgb = lerp3(envRgb, [0.84, 0.90, 0.98], 0.35);
      hazeRgb = lerp3(hazeRgb, [0.46, 0.50, 0.58], isAutumn ? 0.45 * (1 - nightMix) : 0.2);
      hazeMul = 1.35;
      wet = 0.3;
    } else if (env.weather === "rain") {
      envRgb = lerp3(envRgb, [0.76, 0.86, 0.98], 0.38);
      hazeRgb = lerp3(hazeRgb, [0.30, 0.38, 0.48], isAutumn ? 0.5 * (1 - nightMix) : 0.2);
      hazeMul = 1.6;
      wet = 0.82;
      precip = 0.75;
      windMul = 1.65;
    } else if (env.weather === "storm") {
      envRgb = lerp3(envRgb, [0.64, 0.76, 0.92], 0.48);
      hazeRgb = lerp3(hazeRgb, [0.20, 0.26, 0.36], isAutumn ? 0.6 * (1 - nightMix) : 0.25);
      hazeMul = 2.1;
      wet = 1.0;
      precip = 1.0;
      windMul = 2.4;
    }

    shared.uEnvTint.value.setRGB(envRgb[0], envRgb[1], envRgb[2]);
    shared.uHaze.value.setRGB(hazeRgb[0], hazeRgb[1], hazeRgb[2]);
    shared.uHazeSun.value.setRGB(hazeSunRgb[0], hazeSunRgb[1], hazeSunRgb[2]);
    shared.uHazeGlow.value.setRGB(hazeGlowRgb[0], hazeGlowRgb[1], hazeGlowRgb[2]);
    shared.uHazeDensity.value = baseHazeDensity * hazeMul;
    shared.uWeatherWet.value = wet;
    shared.uWeatherPrecip.value = precip;
    shared.uWind.value.z = windMul * env.wind;
    shared.uBounce.value.copy(baseBounce).multiplyScalar(1.0 - 0.55 * nightMix);
    shared.uGlazeMul.value.copy(baseGlazeMul);
  };

  function smoothNightLamp(nm) {
    return sstep(0.32, 0.85, nm) * 1.45;
  }

  // Gait: each leg has an offset in the stride cycle. Walk is a four-beat (lateral) sequence, trot puts
  // diagonal pairs together, gallop bounds (front pair, then rear pair). Parts 3..6 = front-left, front-right,
  // rear-left, rear-right. A leg moves forward in the stance phase and lifts in the swing phase.
  const GAIT = {
    walk: { off: [0, 0.5, 0.25, 0.75], stride: 0.16, lift: 0.05 },
    trot: { off: [0, 0.5, 0.5, 0], stride: 0.26, lift: 0.10 },
    gallop: { off: [0, 0.04, 0.56, 0.6], stride: 0.38, lift: 0.16 },
  };
  const probe = { feet: [], speed: 0, gait: "" };
  const updateAnimals = (dt, time, playerPos) => {
    if (!animalGeo || !animals.length) return;
    probe.feet.length = 0;
    let idx = 0;
    for (let ai = 0; ai < animals.length; ai++) {
      const a = animals[ai];
      a.timer -= dt;
      const dxP = playerPos ? a.x - playerPos.x : 99;
      const dzP = playerPos ? a.z - playerPos.z : 99;
      const dP = Math.hypot(dxP, dzP);

      if (dP < 6.5) {
        // close: it bolts away from the player at a gallop
        a.state = "run";
        a.targetYaw = Math.atan2(dxP, dzP);
        a.timer = 3.2;
      } else if (dP < 9.5) {
        // nearby: it trots off, away from the player
        a.state = "trot";
        a.targetYaw = Math.atan2(dxP, dzP);
        a.timer = 2.8;
      } else if (dP < 16.5 && a.state === "graze") {
        a.state = "alert";
        a.targetYaw = Math.atan2(-dxP, -dzP);
        a.timer = 2.2;
      } else if (a.timer <= 0) {
        if (a.state === "graze") {
          a.state = "walk";
          const toHomeX = a.homeX - a.x, toHomeZ = a.homeZ - a.z;
          a.targetYaw = Math.hypot(toHomeX, toHomeZ) > 14 ? Math.atan2(toHomeX, toHomeZ) : a.yaw + (Math.sin(time * 0.7 + ai * 3.1)) * 1.4;
          a.timer = 2.5 + (ai % 3) * 1.2;
        } else {
          a.state = "graze";
          a.timer = 3.5 + (ai % 4) * 1.3;
        }
      }

      // Smooth yaw turning & movement
      let dyaw = a.targetYaw - a.yaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      a.yaw += dyaw * Math.min(1, dt * (a.state === "trot" ? 4.5 : 2.2));
      const wantSpd = a.state === "run" ? 5.2 : a.state === "trot" ? 3.4 : a.state === "walk" ? 1.15 : 0;
      a.speed += (wantSpd - a.speed) * Math.min(1, dt * 4.0);
      if (a.speed > 0.02) {
        const nx = a.x + Math.sin(a.yaw) * a.speed * dt;
        const nz = a.z + Math.cos(a.yaw) * a.speed * dt;
        if (validSpot(nx, nz, 2.2)) { a.x = nx; a.z = nz; }
        else a.targetYaw += 1.6;
      }
      a.phase += dt * (1.8 + a.speed * 3.4);
      // stride: one cycle per stride length travelled (deer stride about 1.35 m)
      a.cyc = (a.cyc + (dt * a.speed) / 1.35) % 1;
      a.gaitName = a.speed < 0.2 ? "idle" : a.speed < 1.6 ? "walk" : a.speed < 3.6 ? "trot" : "gallop";
      if (a.gaitName !== "idle") probe.gait = a.gaitName;
      probe.speed = Math.max(probe.speed, a.speed);
      const gy = heightAt(a.x, a.z);
      const sy = Math.sin(a.yaw), cy = Math.cos(a.yaw);
      const grazeDip = a.state === "graze" ? 0.55 + 0.18 * Math.sin(time * 1.6 + ai) : 0;
      // body rises and falls twice per stride (each hind-and-fore impact), and the head nods with it
      const G = GAIT[a.gaitName === "gallop" ? "gallop" : a.gaitName === "trot" ? "trot" : "walk"];
      const cycRad = a.cyc * Math.PI * 2;
      const bob = a.gaitName === "idle" ? 0 : (0.5 - 0.5 * Math.cos(2 * cycRad)) * (0.02 + 0.03 * Math.min(1, a.speed / 3.6));

      for (let ti = 0; ti < animalTpl.length; ti++) {
        const t = animalTpl[ti];
        const hideAntler = isAutumn && !a.stag && t.pal === 3;
        let lx = t.x, ly = t.y + bob, lz = t.z;
        let ldx = t.dx, ldy = t.dy, ldz = t.dz;
        if (t.part === 1 || t.part === 2) {
          // Neck/head pitch down gently while grazing
          const pivotY = isAutumn ? 1.05 : 0.48;
          const pivotZ = isAutumn ? 0.42 : 0.30;
          const relY = ly - pivotY, relZ = lz - pivotZ;
          const ca = Math.cos(grazeDip), sa = Math.sin(grazeDip);
          ly = pivotY + relY * ca - relZ * sa;
          lz = pivotZ + relY * sa + relZ * ca;
        } else if (t.part >= 3) {
          // Gait leg: the hoof travels a loop. In stance it moves back under the body; in swing it lifts and
          // reaches forward. Upper leg moves less than the hoof (u = 0 at the hip, 1 at the hoof).
          const hipY = isAutumn ? 0.92 : 0.40;
          const footY = isAutumn ? 0.05 : 0.02;
          const u = Math.min(1, Math.max(0, (hipY - ly) / (hipY - footY)));
          const th = 2 * Math.PI * (a.cyc + G.off[t.part - 3]);
          const live = a.gaitName === "idle" ? 0 : 1;
          const fwd = live * G.stride * Math.sin(th) * u;
          const lift = live * G.lift * Math.max(0, Math.cos(th)) * Math.pow(u, 1.3);
          lz += fwd;
          ly += lift;
          if (u > 0.9 && ai < 3) probe.feet.push({ ai, part: t.part, fwd, lift, th: th % (2 * Math.PI) });
        }
        const sc = a.scale;
        const wx = a.x + (lx * cy + lz * sy) * sc;
        const wy = gy + ly * sc;
        const wz = a.z + (-lx * sy + lz * cy) * sc;
        const wdx = ldx * cy + ldz * sy;
        const wdz = -ldx * sy + ldz * cy;
        const wnx = t.nx * cy + t.nz * sy;
        const wnz = -t.nx * sy + t.nz * cy;
        const o = idx * 3;
        anPos[o] = wx; anPos[o + 1] = wy; anPos[o + 2] = wz;
        anDir[o] = wdx; anDir[o + 1] = ldy; anDir[o + 2] = wdz;
        anNrm[o] = wnx; anNrm[o + 1] = t.ny; anNrm[o + 2] = wnz;
        anData[idx * 4 + 1] = hideAntler ? 0 : t.w * sc;
        anData[idx * 4 + 2] = hideAntler ? 0 : t.h * sc;
        idx++;
      }
    }
    animalGeo.attributes.aPos.needsUpdate = true;
    animalGeo.attributes.aDir.needsUpdate = true;
    animalGeo.attributes.aNrm.needsUpdate = true;
    animalGeo.attributes.aData.needsUpdate = true;
  };

  const updateBirds = (time) => {
    if (!birdGeo || !birds.length) return;
    let idx = 0;
    for (let bi = 0; bi < birds.length; bi++) {
      const b = birds[bi];
      const a = b.phase + time * b.speed;
      const x = b.cx + Math.cos(a) * b.rx;
      const z = b.cz + Math.sin(a * 1.15) * b.rz;
      const vx = -Math.sin(a) * b.rx * b.speed;
      const vz = Math.cos(a * 1.15) * b.rz * b.speed * 1.15;
      const vl = Math.hypot(vx, vz) || 1;
      const fx = vx / vl, fz = vz / vl;
      const rx = -fz, rz = fx;
      const y = heightAt(x, z) + b.alt + Math.sin(time * 0.9 + bi) * 1.8;
      const flap = Math.sin(time * b.flapSpeed + bi * 2.1) * 0.55;
      const s = b.size;
      const putB = (px, py, pz, dx, dy, dz, w, h) => {
        const o = idx * 3;
        bPos[o] = px; bPos[o + 1] = py; bPos[o + 2] = pz;
        bDir[o] = dx; bDir[o + 1] = dy; bDir[o + 2] = dz;
        bData[idx * 4 + 1] = w * s; bData[idx * 4 + 2] = h * s;
        idx++;
      };
      // Body + Left inner/outer wing + Right inner/outer wing
      putB(x, y, z, fx, 0.05, fz, 0.11, 0.34);
      putB(x - rx * 0.16 * s, y + flap * 0.10 * s, z - rz * 0.16 * s, -rx, flap, -rz, 0.12, 0.32);
      putB(x - rx * 0.34 * s, y + flap * 0.24 * s, z - rz * 0.34 * s, -rx - fx * 0.25, flap * 1.25, -rz - fz * 0.25, 0.09, 0.28);
      putB(x + rx * 0.16 * s, y + flap * 0.10 * s, z + rz * 0.16 * s, rx, flap, rz, 0.12, 0.32);
      putB(x + rx * 0.34 * s, y + flap * 0.24 * s, z + rz * 0.34 * s, rx - fx * 0.25, flap * 1.25, rz - fz * 0.25, 0.09, 0.28);
    }
    birdGeo.attributes.aPos.needsUpdate = true;
    birdGeo.attributes.aDir.needsUpdate = true;
    birdGeo.attributes.aData.needsUpdate = true;
  };

  // =========================================================================
  // 7. SPINE TREES (autumn): birches grown as curves — spine + profile + branches — then painted:
  //    bark along the spine tangent (opaque oil), lenticels, and crowns as watercolor layers.
  // =========================================================================
  const spineStats = { trees: 0, bark: 0, lenticels: 0, crown: 0, branches: 0, capsules: 0 };
  const spineCaps = [];
  if (isAutumn && decorScale > 0.05) {
    const sr = makeRng(20417);
    const treeCount = softwareGPU ? 5 : Math.round(12 * decorScale);
    const sunXZ = new THREE.Vector3(shared.uSunDir.value.x, 0, shared.uSunDir.value.z);
    if (sunXZ.lengthSq() > 1e-6) sunXZ.normalize(); else sunXZ.set(1, 0, 0);
    const windV = new THREE.Vector3(0.8, 0, 0.6).normalize().multiplyScalar(0.9);
    const barkPos = [], barkDir = [], barkNrm = [], barkData = [], barkMeta = [];
    const crownPos = [], crownDir = [], crownNrm = [], crownData = [], crownMeta = [];
    const pushSpineDab = (arr, p, dir, nrm, across, along, pal, cell, lie) => {
      arr.pos.push(p.x, p.y, p.z);
      arr.dir.push(dir.x, dir.y, dir.z);
      arr.nrm.push(nrm.x, nrm.y, nrm.z);
      arr.data.push(sr() * 1000, across, along, pal + 10 * cell);
      arr.meta.push(lie, 0);
    };
    const barkArr = { pos: barkPos, dir: barkDir, nrm: barkNrm, data: barkData, meta: barkMeta };
    const crownArr = { pos: crownPos, dir: crownDir, nrm: crownNrm, data: crownData, meta: crownMeta };
    for (let ti = 0; ti < treeCount; ti++) {
      const pt = trailPoint(sr());
      const side = sr() < 0.5 ? -1 : 1;
      const dist = 5 + sr() * 10;
      const x = pt.x + pt.rx * side * dist, z = pt.z + pt.rz * side * dist;
      if (!validSpot(x, z, 4.5)) continue;
      const base = new THREE.Vector3(x, heightAt(x, z), z);
      const character = 0.35 + sr() * 0.7; // calm -> curved
      const o = {
        segments: 22, height: 11 + sr() * 5, radius: 0.2 + sr() * 0.08,
        lean: 0.2 * character, character,
        wind: windV, light: sunXZ.clone().multiplyScalar(0.6),
        torsion: (sr() - 0.5) * 0.12, seed: sr() * 10,
      };
      const trunk = growSpine(sr, base, new THREE.Vector3(0, 1, 0), o);
      const branches = growBranches(sr, trunk, { ...o, maxDepth: 2, branchChance: 0.5 });
      const dabs = treeDabs(sr, trunk, branches, {
        dabSpacing: 0.15, lenticelChance: 0.35, crownRadius: 1.35,
        crownDabs: softwareGPU ? 10 : 22, crownPal: [1, 3, 4],
      });
      spineStats.trees++;
      spineStats.branches += branches.length;
      for (const c of capsulesFromSpine(trunk)) spineCaps.push(c);
      for (const d of dabs.bark) pushSpineDab(barkArr, d.p, d.dir, d.n, d.across, d.along, 6, 1, 1);
      for (const d of dabs.lenticels) pushSpineDab(barkArr, d.p, d.dir, d.n, d.across, d.along, 2, 4, 1);
      for (const d of dabs.crown) pushSpineDab(crownArr, d.p, d.dir, d.n, d.across, d.along, d.pal, 1, 0);
    }
    spineStats.bark = barkPos.length / 3;
    spineStats.capsules = spineCaps.length;
    if (barkPos.length) {
      const n = barkPos.length / 3;
      const barkGeo = dabGeometry(n, {
        aPos: [new Float32Array(barkPos), 3], aDir: [new Float32Array(barkDir), 3],
        aNrm: [new Float32Array(barkNrm), 3], aData: [new Float32Array(barkData), 4],
        aMeta: [new Float32Array(barkMeta), 2],
      });
      const spineHead = /* glsl */ `
        in vec3 aPos; in vec3 aDir; in vec3 aNrm; in vec4 aData; in vec2 aMeta;
        const vec3 DP_L[${PN}] = vec3[${PN}](${pList(0)});
        const vec3 DP_M[${PN}] = vec3[${PN}](${pList(1)});
        const vec3 DP_S[${PN}] = vec3[${PN}](${pList(2)});
        const vec3 DP_O[${PN}] = vec3[${PN}](${pList(3)});`;
      const spineBody = /* glsl */ `
        void makeDab(inout Dab d) {
          vec4 r = hash4(aData.x);
          float codeF = aData.w + 0.5;
          int k = int(mod(codeF, 10.0));
          float cellF = floor(codeF / 10.0);
          vec3 Nn = normalize(aNrm);
          vec3 P = aPos;
          float lit = sunSoftAt(P, Nn, 0.25) * clamp(dot(Nn, uSunDir) * 0.85 + 0.35, 0.0, 1.0);
          vec3 c = paint3(DP_L[k], DP_M[k], DP_S[k], lit, r.x);
          c += uBounce * max(-Nn.y, 0.0) * (1.0 - lit);
          c = jitter(c, r.yzw, 0.36);
          c += DP_O[k] * uLampCol * lampAt(P, Nn);
          d.pos = P;
          d.dir = aDir;
          d.nrm = Nn;
          d.lie = aMeta.x;
          d.height = 0.01 + 0.012 * r.z;
          d.cell = cellF;
          d.size = aData.yz * (0.85 + 0.3 * r.y);
          d.c1 = hazed(c, P);
          d.c2 = hazed(jitter(c * 1.2 + vec3(0.02, 0.02, 0.04), r.wxy, 0.5), P);
          d.seed = aData.x;
          d.lift = 0.0;
          d.turnabout = 1.0;
        }`;
      const barkMat = dabMaterial(shared, {
        head: spineHead, body: spineBody,
        uniforms: { uContain: { value: 0.92 }, uDryGain: { value: 0.35 } },
        minPx: [2.5, 5], maxPx: [140, 320], cells: [0, 8],
      });
      group.add(dabMesh(barkGeo, barkMat, 3.1));
    }
    if (crownPos.length) {
      const n = crownPos.length / 3;
      spineStats.crown = n;
      const crownGeo = dabGeometry(n, {
        aPos: [new Float32Array(crownPos), 3], aDir: [new Float32Array(crownDir), 3],
        aNrm: [new Float32Array(crownNrm), 3], aData: [new Float32Array(crownData), 4],
        aMeta: [new Float32Array(crownMeta), 2],
      });
      const crownMat = wcMaterial({
        head: /* glsl */ `
          in vec3 aPos; in vec3 aDir; in vec3 aNrm; in vec4 aData; in vec2 aMeta;
          const vec3 DP_L[${PN}] = vec3[${PN}](${pList(0)});
          const vec3 DP_M[${PN}] = vec3[${PN}](${pList(1)});
          const vec3 DP_S[${PN}] = vec3[${PN}](${pList(2)});
          const vec3 DP_O[${PN}] = vec3[${PN}](${pList(3)});`,
        body: /* glsl */ `
          void makeDab(inout Dab d) {
            vec4 r = hash4(aData.x);
            float codeF = aData.w + 0.5;
            int k = int(mod(codeF, 10.0));
            float cellF = floor(codeF / 10.0);
            vec3 Nn = normalize(aNrm);
            float lit = 0.5 + 0.5 * sunSoftAt(aPos, Nn, 0.2);
            // a pigment mass: its own colour as the transmittance; the light decides how deep it reads
            vec3 pig = mix(DP_M[k], DP_L[k], lit);
            d.pos = aPos;
            d.dir = aDir;
            d.nrm = Nn;
            d.lie = 0.0;
            d.size = aData.yz * (0.9 + 0.25 * r.y);
            d.cell = cellF;
            d.c1 = hazed(pig * (1.0 + 0.15 * (r.x - 0.5)), aPos);
            d.c2 = hazed(pig * 0.9, aPos);
            d.seed = aData.x;
            d.lift = 0.0;
            d.turnabout = 1.0;
          }`,
        uniforms: { uContain: { value: 0.6 } },
        minPx: [4, 8], maxPx: [240, 420], cells: [0, 8],
      });
      group.add(dabMesh(crownGeo, crownMat, 3.4));
    }
  }

  // Run initial placement immediately so frame 0 has all animals, birds & atmosphere ready
  updateAtmosphere(0, null);
  updateAnimals(0.016, 0, null);
  updateBirds(0);

  return {
    group,
    setEnv(next = {}) {
      if (Number.isFinite(next.wind)) env.wind = Math.max(0, Math.min(3,next.wind));
      if (Number.isFinite(next.timeOfDay)) env.timeOfDay = next.timeOfDay;
      if (typeof next.dayCycle === "boolean") env.dayCycle = next.dayCycle;
      if (typeof next.weather === "string") env.weather = next.weather;
      updateAtmosphere(0, null);
    },
    getEnv() {
      return { ...env };
    },
    update(dt, time, playerPos) {
      // Drying: the paint starts damp and dries over about two minutes of play (never back to wet).
      wetClock += dt;
      wcUniforms.uWet.value = Math.min(wcUniforms.uWet.value, 0.15 + 0.5 * Math.exp(-wetClock / 45));
      updateAtmosphere(dt, playerPos);
      updateAnimals(dt, time, playerPos);
      updateBirds(time);
    },
    counts: {
      decorDabs: dData.length / 4,
      animals: animals.length,
      birds: birds.length,
      motes: moteCount,
      lanterns: lanternPoints.length,
      spineTrees: spineStats.trees,
      spineBranches: spineStats.branches,
      spineBarkDabs: spineStats.bark,
      spineCrownDabs: spineStats.crown,
      spineCapsules: spineStats.capsules,
      watercolorMaterials: 2 + (spineStats.crown ? 1 : 0),
    },
    /**
     * Test hook: drives every animal in a given state for `steps` frames and reports the hoof motion.
     * Used by tools/check-life.mjs; it does not change anything the player sees in normal play.
     */
    testGait(state = "trot", steps = 120) {
      for (const a of animals) { a.state = state; a.timer = 999; }
      let maxLift = 0, maxFwd = 0, gait = "";
      for (let i = 0; i < steps; i++) {
        updateAnimals(1 / 60, i / 60, null);
        for (const f of probe.feet) {
          maxLift = Math.max(maxLift, f.lift);
          maxFwd = Math.max(maxFwd, Math.abs(f.fwd));
        }
        gait = probe.gait;
      }
      return { gait, maxLift, maxFwd, animals: animals.length, hooves: probe.feet.length };
    },
    /** The last gait sample: hoof lift and forward reach of the swinging legs (for checks). */
    gaitProbe() {
      return { gait: probe.gait, speed: probe.speed, feet: probe.feet.slice(0, 24) };
    },
    /** Watercolor state shared by every watercolor layer. reveal 0 = bare paper, 1 = full wash; wet 1 = wet, 0 = dry. */
    setWatercolor({ reveal, wet } = {}) {
      if (Number.isFinite(reveal)) wcUniforms.uReveal.value = Math.max(0, Math.min(1, reveal));
      if (Number.isFinite(wet)) wcUniforms.uWet.value = Math.max(0, Math.min(1, wet));
    },
    getWatercolor() {
      return { reveal: wcUniforms.uReveal.value, wet: wcUniforms.uWet.value };
    },
  };
}
