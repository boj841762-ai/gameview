// Spine-based growth. An object is a path plus a profile, not a model plus a transform:
//   - a spine: a curve of points grown by a few forces (start direction, wind, light, personal curl)
//   - a profile: radius along the spine (flare at the root, taper to the tip)
//   - torsion: the cross-section turns along the curve, so bark strokes spiral
//   - branches: child spines that leave a parent at a point, with divergence that grows with height
//   - paint: bark dabs laid along the spine tangent, lenticels, and crown clusters hung on branch ends
// Everything is generated once from a seed and never re-randomised. The same spine feeds the picture,
// and (as capsules) could feed collision.
import * as THREE from "three";

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);

/** Grows one spine from `base` in direction `upDir`. Returns [{p, tan, r, t, twist}] from root to tip. */
export function growSpine(rng, base, upDir, o) {
  const N = o.segments || 22;
  const seg = o.height / N;
  const out = [];
  const p = new THREE.Vector3().copy(base);
  const dir = new THREE.Vector3().copy(upDir).normalize();
  // the start direction carries its own deviation from the slope normal
  dir.x += (rng() - 0.5) * o.lean;
  dir.z += (rng() - 0.5) * o.lean;
  dir.normalize();
  let twist = rng() * Math.PI * 2;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    // forces grow with height: the root is nearly straight, the upper part accumulates the bend
    const force = (0.1 + 0.9 * t * t) * o.character;
    dir.addScaledVector(o.wind, force * seg * 0.07);   // a region-wide push: the same for the whole ridge
    dir.addScaledVector(o.light, force * seg * 0.09);  // lean toward the open sky of the clearing
    dir.x += Math.sin(i * 0.61 + o.seed) * force * seg * 0.05;   // personal curl, per tree
    dir.z += Math.cos(i * 0.53 + o.seed * 1.7) * force * seg * 0.05;
    dir.normalize();
    twist += o.torsion * seg * (0.6 + t);
    const flare = Math.exp(-t * 14) * 0.6;              // root flare
    const r = o.radius * (1 - 0.8 * Math.pow(t, 0.85) + flare);
    out.push({ p: p.clone(), tan: dir.clone(), r: Math.max(0.018, r), t, twist });
    if (i < N) p.addScaledVector(dir, seg);
  }
  return out;
}

function perpendicular(tan, azim) {
  const ref = Math.abs(tan.y) > 0.9 ? X : Y;
  const u = new THREE.Vector3().crossVectors(tan, ref).normalize();
  const w = new THREE.Vector3().crossVectors(tan, u).normalize();
  return u.multiplyScalar(Math.cos(azim)).addScaledVector(w, Math.sin(azim));
}

/** Grows branches off a spine, recursively. Each child inherits the parent's direction at its leaving point. */
export function growBranches(rng, spine, o, depth = 0, out = []) {
  if (depth >= o.maxDepth) return out;
  const start = Math.round(spine.length * 0.38);
  for (let i = start; i < spine.length - 2; i++) {
    const s = spine[i];
    const chance = o.branchChance * (depth === 0 ? 1 : 0.7);
    if (rng() > chance) continue;
    const t = s.t;
    // divergence grows with height, and varies from branch to branch
    const spread = (0.32 + 0.85 * t) * (0.75 + 0.5 * rng());
    const side = perpendicular(s.tan, rng() * Math.PI * 2);
    const dir = new THREE.Vector3().copy(s.tan).multiplyScalar(Math.cos(spread)).addScaledVector(side, Math.sin(spread)).normalize();
    const len = o.height * (0.22 + 0.3 * (1 - t)) * (0.6 + 0.6 * rng()) * (depth === 0 ? 1 : 0.55);
    const child = growSpine(rng, s.p, dir, {
      ...o,
      height: len,
      radius: Math.max(0.02, s.r * 0.6),
      segments: depth === 0 ? 12 : 7,
      character: o.character * 0.85,
      lean: 0.08,
    });
    out.push({ depth, pts: child });
    growBranches(rng, child, { ...o, branchChance: o.branchChance * 0.8 }, depth + 1, out);
  }
  return out;
}

export function appendSpineTube({ pos, nrm, data, index }, points, sides, seed, limb) {
  const first = pos.length / 3;
  let run = 0;
  const axis = perpendicular(points[0].tan, points[0].twist);
  const side = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < points.length; i++) {
    const { p, tan, r } = points[i];
    if (i > 0) run += p.distanceTo(points[i - 1].p);
    axis.addScaledVector(tan, -axis.dot(tan)).normalize();
    side.crossVectors(tan, axis);
    const radius = limb && i === points.length - 1 ? r * 0.62 : r;
    for (let s = 0; s < sides; s++) {
      const a = s * Math.PI * 2 / sides;
      n.copy(axis).multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
      pos.push(p.x + n.x * radius, p.y + n.y * radius, p.z + n.z * radius);
      nrm.push(n.x, n.y, n.z);
      data.push(seed, run, limb);
      if (i === points.length - 1) continue;
      const lo = first + i * sides, v = lo + s, w = lo + (s + 1) % sides;
      index.push(v, w, v + sides, w, w + sides, v + sides);
    }
  }
  const tip = first + (points.length - 1) * sides;
  for (let s = 1; s < sides - 1; s++) index.push(tip, tip + s, tip + s + 1);
}

/** Turns a grown tree into paint records. Each record: {p, n, dir, across, along, kind}. */
export function treeDabs(rng, trunk, branches, o) {
  const bark = [], lenticels = [], crown = [];
  const ringDabs = (pts, scale, list) => {
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      const r = pt.r * scale;
      const count = Math.max(3, Math.round((2 * Math.PI * r) / o.dabSpacing));
      const off = rng() * Math.PI * 2;
      const ref = Math.abs(pt.tan.y) > 0.9 ? X : Y;
      const u = new THREE.Vector3().crossVectors(pt.tan, ref).normalize();
      const w = new THREE.Vector3().crossVectors(pt.tan, u).normalize();
      const nb = pts[Math.min(pts.length - 1, i + 1)].p.distanceTo(pt.p) || 0.1;
      for (let k = 0; k < count; k++) {
        const a = off + (k / count) * Math.PI * 2;
        const n = new THREE.Vector3().copy(u).multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
        const p = new THREE.Vector3().copy(pt.p).addScaledVector(n, r);
        // a turned cross-section: bark strokes follow the spiral, not the straight trunk
        const turn = Math.sin(pt.twist + a) * 0.25;
        const dir = new THREE.Vector3().copy(pt.tan).addScaledVector(w, turn).normalize();
        list.push({ p, n, dir, across: ((2 * Math.PI * r) / count) * 1.25, along: nb * 1.3 });
      }
    }
  };
  ringDabs(trunk, 1.0, bark);
  for (const b of branches) ringDabs(b.pts, 1.0, bark);

  // lenticels: short dark dashes that run round the trunk, only on some cross-sections
  for (const pt of trunk) {
    if (rng() > o.lenticelChance) continue;
    const ref = Math.abs(pt.tan.y) > 0.9 ? X : Y;
    const u = new THREE.Vector3().crossVectors(pt.tan, ref).normalize();
    const w = new THREE.Vector3().crossVectors(pt.tan, u).normalize();
    for (let k = 0; k < 3; k++) {
      const a = rng() * Math.PI * 2;
      const n = new THREE.Vector3().copy(u).multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
      const p = new THREE.Vector3().copy(pt.p).addScaledVector(n, pt.r * 1.01);
      const around = new THREE.Vector3().crossVectors(pt.tan, n).normalize();
      lenticels.push({ p, n, dir: around, across: 0.05 + 0.03 * rng(), along: 0.028 + 0.02 * rng() });
    }
  }

  // crown: clusters of soft pigment masses hung on the branch ends and their middles
  const ends = [];
  for (const b of branches) {
    const last = b.pts[b.pts.length - 1];
    ends.push({ c: last.p, r: o.crownRadius * (b.depth === 0 ? 1 : 0.7) });
    const mid = b.pts[Math.floor(b.pts.length / 2)];
    ends.push({ c: mid.p, r: o.crownRadius * 0.6 * (b.depth === 0 ? 1 : 0.6) });
  }
  const top = trunk[trunk.length - 1];
  ends.push({ c: top.p, r: o.crownRadius * 1.2 });
  for (const e of ends) {
    const n = Math.round(o.crownDabs * (0.6 + 0.8 * rng()));
    for (let k = 0; k < n; k++) {
      const off = new THREE.Vector3((rng() - 0.5) * 2, (rng() - 0.3) * 1.4, (rng() - 0.5) * 2).multiplyScalar(e.r);
      const p = new THREE.Vector3().copy(e.c).add(off);
      const nrm = new THREE.Vector3(off.x, Math.abs(off.y) + 0.4 * e.r, off.z).normalize();
      const dir = new THREE.Vector3(-nrm.z, 0, nrm.x).normalize();
      crown.push({
        p, n: nrm, dir,
        across: e.r * (0.35 + 0.35 * rng()),
        along: e.r * (0.55 + 0.6 * rng()),
        pal: o.crownPal[Math.floor(rng() * o.crownPal.length)],
      });
    }
  }
  return { bark, lenticels, crown };
}

/** Collision capsules along a spine: a chain of spheres of the local radius, not one cylinder. */
export function capsulesFromSpine(pts) {
  const caps = [];
  for (let i = 0; i < pts.length - 1; i++) {
    caps.push({ a: pts[i].p.clone(), b: pts[i + 1].p.clone(), r: 0.5 * (pts[i].r + pts[i + 1].r) });
  }
  return caps;
}
