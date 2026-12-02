import * as THREE from 'three';
import { COMMON } from 'remix:common';
import catalog from '../src/editor/catalog.json';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const clamp = THREE.MathUtils.clamp;
const tau = Math.PI * 2;
export function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

// Surfaces carry pigment coordinates, so silhouette and paint cannot separate.
function sculpt(seed) {
  const r = seeded(seed), pos = [], normal = [], color = [], local = [], style = [];
  const u = V(0, 0, 0), v = V(0, 0, 0), n = V(0, 0, 0);
  function face(a, b, c, paint, motif = 0, grain = 0) {
    n.crossVectors(u.subVectors(b, a), v.subVectors(c, a)).normalize();
    if (n.lengthSq() < 0.1) return;
    for (const p of [a, b, c]) {
      pos.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z); color.push(...paint);
      local.push(p.x, p.y, p.z); style.push(motif, grain);
    }
  }
  function tube(points, radii, paint, sides = 8, motif = 1) {
    const rows = [];
    for (let i = 0; i < points.length; i++) {
      const p = points[i], theAxis = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(0, i - 1)]).normalize();
      const a = V(0, 0, 0).crossVectors(theAxis, Math.abs(theAxis.y) < .91 ? UP : V(1, 0, 0)).normalize();
      const b = V(0, 0, 0).crossVectors(theAxis, a).normalize();
      rows.push(Array.from({ length: sides }, (_, j) => {
        const theta = j / sides * tau;
        const rad = radii[i] * (1 + .06 * Math.sin(j * 2.3 + seed) + .025 * Math.sin(i * 3.1 + j));
        return p.clone().addScaledVector(a, Math.cos(theta) * rad).addScaledVector(b, Math.sin(theta) * rad);
      }));
    }
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides, a = rows[i], b = rows[i + 1], s = (j % 3) * .05;
      face(a[j], a[k], b[j], paint, motif, s); face(a[k], b[k], b[j], paint, motif, s);
    }
    for (const end of [0, rows.length - 1]) for (let j = 0; j < sides; j++) {
      const next = (j + 1) % sides, a = rows[end], stub = motif === 1 || motif === 2;
      face(points[end], a[end === 0 ? next : j], a[end === 0 ? j : next], stub ? [.62, .40, .23] : paint, stub ? 5 : motif, points[end].z);
    }
  }
  function pebble(x, y, z, w, h, d, paint, moss = 0) {
    const rays = 8, rows = [], offsets = Array.from({ length: rays }, () => .82 + r() * .28);
    for (const [alt, scale] of [[-.35, .64], [0, 1], [.46, .85], [.69, .43]]) {
      rows.push(Array.from({ length: rays }, (_, i) => {
        const a = i * tau / rays + alt * .45;
        return V(x + Math.cos(a) * w * scale * offsets[i], y + (alt + (r() - .5) * .20) * h, z + Math.sin(a) * d * scale * offsets[i]);
      }));
    }
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < rays; i++) {
      const a = rows[j], b = rows[j + 1], k = (i + 1) % rays;
      const c = j >= 1 && r() < moss * (j / 2) ? [.31, .39, .20] : paint;
      face(a[i], b[i], a[k], c, 0, r() * .22); face(a[k], b[i], b[k], c, 0, r() * .22);
    }
    for (let i = 0; i < rays; i++) face(rows[3][i], V(x, y + .7 * h, z), rows[3][(i + 1) % rays], moss ? [.39, .46, .24] : paint);
  }
  function leaf(a, b, width, paint, twist = 0.18) {
    const along = b.clone().sub(a), sid = V(-along.z, twist, along.x).normalize().multiplyScalar(width);
    const mid = a.clone().lerp(b, .45), fold = mid.clone().add(V(0, width * .31, 0));
    face(a, mid.clone().add(sid), fold, paint, 3); face(mid.clone().add(sid), b, fold, paint, 3);
    const other = paint.map(c => c * .81);
    face(fold, b, mid.clone().sub(sid), other, 3); face(fold, mid.clone().sub(sid), a, other, 3);
  }
  function box(x, y, z, w, h, d, paint, tilt = 0) {
    const p = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(([a, b, c]) => V(x + a * w / 2, y + b * h / 2 + a * tilt, z + c * d / 2));
    for (const [a,b,c,e] of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[5,1,2,6],[3,7,6,2],[0,1,5,4]]) {
      face(p[a], p[b], p[c], paint, 2); face(p[a], p[c], p[e], paint, 2);
    }
  }
  function mushroom(x, z, h, w, c) {
    tube([V(x, 0, z), V(x-.04, h*.62, z), V(x+.02, h, z)], [w*.21, w*.14, w*.17], [.76,.64,.47], 7);
    const a = V(x+.02, h, z), tip = a.clone().add(V(.015, h*.31, .015));
    for (let i = 0; i < 11; i++) {
      const th = i * tau / 11, th2 = (i + 1) * tau / 11;
      const p = V(a.x + Math.cos(th)*w, h - .043, z + Math.sin(th)*w), q = V(a.x + Math.cos(th2)*w, h - .043, z + Math.sin(th2)*w);
      const p2 = p.clone().lerp(tip, .44), q2 = q.clone().lerp(tip, .44);
      face(p, p2, q, c, 4, r()*.26); face(p2, q2, q, c, 4, r()*.26); face(p2, tip, q2, c, 4, r()*.26);
      face(a, p, q, [.67,.51,.29], 3, i / 11);
    }
  }
  function fern(isGrass) {
    const num = isGrass ? 22 : 10;
    for (let i = 0; i < num; i++) {
      const angle = i * 2.39996 + r() * .48, dx = Math.cos(angle), dz = Math.sin(angle);
      const reach = .34 + r() * .46, tall = .26 + r() * .50;
      const pt = t => V(dx * t * reach, tall * (Math.sin(t * 2) * .64 + t * .25), dz * t * reach);
      const c = isGrass ? [.53 + r()*.19,.43+r()*.18,.19] : [.25+r()*.18,.38+r()*.21,.13+r()*.07];
      if (isGrass) { leaf(pt(0), pt(1.08), .023 + r() * .024, c, .04); continue; }
      tube([pt(0), pt(.33), pt(.66), pt(1)], [.016,.013,.008,.002], [.30,.34,.14], 4, 1);
      for (let j = 1; j < 9; j++) for (const side of [-1, 1]) {
        const t = j / 9, p = pt(t), q = pt(t + .096), spread = Math.sin(t * Math.PI) * .22 * side;
        q.add(V(-dz * spread, .016, dx * spread)); leaf(p, q, .038 * Math.sin(Math.PI * t) + .007, c);
      }
    }
  }
  function tree(snow) {
    const tall = snow ? 3.4 + r()*.55 : 4.0 + r()*.70;
    const trunk = [V(0,0,0), V(-.11, tall*.27, .03), V(-.05, tall*.52, .09), V(.22, tall*.78, .13), V(.44, tall, .05)];
    const white = [.75,.69,.55], dark = [.29,.22,.16];
    tube(trunk, [.19,.15,.112,.066,.009], snow ? dark : white, 10, snow ? 1 : 6);
    const tiers = snow ? 8 : 6;
    for (let i = 0; i < tiers; i++) {
      const t = .32 + i / tiers * .63, k = Math.min(3, Math.floor(t*4)), at = trunk[k].clone().lerp(trunk[k+1], t*4-k);
      let n = snow ? 7 : 3;
      for (let j = 0; j < n; j++) {
        const a = j * tau / n + i * 2.2 + r()*.34, dx=Math.cos(a), dz=Math.sin(a), w=(1.16-t)*(.93+r()*.32);
        const tip = at.clone().add(V(dx*w, snow ? -w*.30 : w*.50, dz*w));
        const mid = at.clone().lerp(tip,.48).add(V(dx*.035, w*.17, dz*.035));
        tube([at, mid, tip], [.066*(1-t)+.01,.036,.006], snow ? dark : white, 5, snow ? 1 : 6);
        for (let j = 0; j < (snow ? 9 : 11); j++) {
          const b = r() * tau, s = .22+r()*.69, p = mid.clone().lerp(tip,s*.8).add(V(Math.cos(b)*w*.27, r()*w*.37, Math.sin(b)*w*.27));
          const tip2 = p.clone().add(V(Math.cos(b)*w*.26,w*.14,Math.sin(b)*w*.26));
          const c = snow ? (j%3 === 0 ? [.71,.80,.79] : [.18,.31,.26]) : [.52+r()*.34,.30+r()*.28,.10+r()*.13];
          leaf(p,tip2,w*(snow?.24:.22),c);
        }
      }
    }
  }
  function implement(id) {
    const bark = [.34,.24,.16], warm = [.62,.40,.23];
    if (id === 'moss-log' || id === 'broken-branch') {
      const big = id === 'moss-log';
      const rr = big ? .32 : .12;
      tube([V(-1.46,rr*.70,-.26),V(-.79,rr*.92,-.05),V(-.18,rr*1.22,.05),V(.65,rr*1.37,.09),V(1.25,rr*1.42,.38)], [rr,rr*.86,rr*.73,rr*.54,rr*.24], bark, 11, 1);
      for (const [i, sign] of [[-.61,-1],[.20,1],[.79,-1]]) tube([V(i,rr,.03),V(i+.25,rr+.22,sign*.34),V(i+.60,rr+.30,sign*.72)], [rr*.43,rr*.27,.019], bark, 7, 1);
      if (big) for (let k=0;k<17;k++) pebble(-1.37+r()*2.36, rr*1.41, (r()-.5)*.47, .11+r()*.12, .061+r()*.065, .08+r()*.07, [.33,.43,.21], .65);
    } else if (id === 'moss-rock' || id === 'stone-cairn') {
      const n = id === 'stone-cairn' ? 5 : 3;
      for(let i=0;i<n;i++) {
        const cairn = id === 'stone-cairn', size = cairn ? .59 - i*.091 : i ? .38 : .96;
        pebble(cairn ? (r()-.5)*.16 : (i ? (i-.9)*.54 : -.19), cairn ? .15 + i*.232 - i*i*.01 : .18, (r()-.5)*.48, size, cairn ? .25-i*.024 : .62, size*.71, [.47,.45,.40], cairn ? .28 : .85);
      }
    } else if (id === 'fern' || id === 'meadow-grass') fern(id !== 'fern');
    else if (id === 'silver-birch' || id === 'snow-spruce') tree(id !== 'silver-birch');
    else if (id === 'shelf-fungi') {
      mushroom(-.20,-.11,.36,.19,[.59,.28,.15]); mushroom(.14,.08,.23,.12,[.70,.37,.20]); mushroom(.28,-.14,.15,.094,[.75,.43,.21]); mushroom(-.32,.20,.13,.085,[.48,.23,.11]);
      pebble(.03,.03,0,.47,.08,.32,[.39,.36,.24],.82);
    } else if (id === 'candles') {
      pebble(0,.082,0,.32,.16,.26,[.36,.31,.25]);
      for (const [x,z,h] of [[-.14,-.04,.47],[.13,.06,.64],[.03,-.14,.34]]) {
        tube([V(x,.12,z),V(x,h-.17,z),V(x+.012,h,z)], [.071,.069,.060],[.89,.72,.47], 9, 4);
        tube([V(x+.057,h-.02,z), V(x+.069,h-.10,z+.007), V(x+.065,h-.19,z+.01)], [.021,.014,.005],[.95,.80,.52], 5, 4);
        tube([V(x,h,z),V(x,h+.047,z)], [.009,.006],[.19,.12,.09], 5, 4);
        tube([V(x,h+.032,z),V(x+.013,h+.077,z),V(x+.030,h+.145,z-.011)], [.009,.034,.001],[1,.62,.17], 7, 7);
      }
    } else if (id === 'berry-shrub') {
      for(let i=0;i<11;i++) {
        const a = r()*tau, p = V(Math.cos(a)*(.28+r()*.52),.36+r()*.57,Math.sin(a)*(.28+r()*.52));
        tube([V(0,0,0),p.clone().multiplyScalar(.61),p], [.028,.019,.007],bark, 4, 1);
        for(let j=0;j<8;j++) {
          const t=.4+r()*.63, stem=p.clone().multiplyScalar(t), e=stem.clone().add(V((r()-.5)*.35,.15,(r()-.5)*.41));
          leaf(stem,e,.062,[.28+r()*.20,.39+r()*.14,.16]);
          if (j%3===0) pebble(e.x,e.y,e.z,.040,.060,.043,[.66,.16,.10]);
        }
      }
    } else if (id === 'trail-sign') {
      tube([V(-.2,-.05,0),V(-.24,.59,.02),V(-.32,1.35,0)], [.095,.078,.061], bark, 7, 1);
      box(.035,1.10,.03,.73,.18,.07,warm,.03); box(.006,.89,.03,.62,.16,.063,[.54,.34,.18],-.01);
      face(V(.4,1.042,.071),V(.53,1.142,.071),V(.4,1.224,.071),warm,2);
      for (const y of [.91,1.13]) for(const x of [-.22,.21]) pebble(x,y,.075,.023,.04,.02,[.20,.15,.12]);
    } else if (id === 'frost-shard') {
      pebble(0,.11,0,.55,.24,.43,[.33,.43,.49]);
      for(let j=0;j<7;j++) {
        const a = j*2.399, t=.20+r()*.36, center=V(Math.cos(a)*t,.02,Math.sin(a)*t), tall=.22+r()*.51;
        const p=center.clone().add(V(Math.cos(a)*.09,tall*.71,Math.sin(a)*.09)), q=p.clone().add(V(.052,tall*.3,-.041));
        tube([center,p,q],[.085,.067,.001],[.46+r()*.21,.72+r()*.12,.80],5,4);
      }
    }
  }
  function geometry() {
    const g = new THREE.BufferGeometry();
    for (const [name, arr, size] of [['position',pos,3], ['normal',normal,3], ['pigment',color,3], ['paintPoint',local,3], ['motif',style,2]]) g.setAttribute(name,new THREE.Float32BufferAttribute(arr,size));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
  return { implement, geometry };
}

export function createAssetFactory(shared, families) {
  const cache = new Map(), mats = new Map();
  function materialFor(id) {
    if (mats.has(id)) return mats.get(id);
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...shared, uAssetFamily: { value: families.get(id) }, uAssetKey: { value: 0 }, uAssetTint: { value: new THREE.Color(1, 1, 1) }, uAssetGlow: { value: 0 } },
      vertexShader: /* glsl */ `
        in vec3 pigment; in vec3 paintPoint; in vec2 motif;
        out vec3 p; out vec3 norm; out vec3 local; out vec3 raw; flat out vec2 kind;
        void main() { vec4 w = modelMatrix * vec4(position,1.); p=w.xyz; norm=normalize(mat3(modelMatrix)*normal); local=paintPoint; raw=pigment; kind=motif; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: /* glsl */ `${COMMON}
        in vec3 p; in vec3 norm; in vec3 local; in vec3 raw; flat in vec2 kind;
        uniform float uAssetFamily; uniform float uAssetKey;
        uniform vec3 uAssetTint; uniform float uAssetGlow;
        layout(location=0) out vec4 frag;
        float streak(vec3 q,float variant) {
          vec2 uv = vec2(q.x * 3.3 + q.z * 1.36, q.y * 2.2 + q.z * .98);
          if (kind.x == 1.0) uv = vec2(q.z + q.y * .41, q.x + q.y * .68) * vec2(4.5, .91);
          if (kind.x == 2.0) uv = vec2(q.y*4.0, q.x*.7+q.z*.6);
          if (kind.x == 6.0) uv = vec2(q.x*.84+q.z*.92, q.y * 4.8);
          if (variant > -0.5) uv += vec2(variant*.068, sin(variant*.61)*uv.x*.14);
          return texture(tNoise, uv * .43 + kind.y).g;
        }
        void main() {
          vec3 N = normalize(norm); if (!gl_FrontFacing) N = -N;
          float sun = clamp(dot(N, uSunDir) * .59 + .46, 0., 1.);
          float shade = mix(1.0, woodSunAt(p + N * .12), .46 * uStudioShadows);
          int f = studioResolve(uAssetFamily, uAssetKey);
          vec4 edits = f < 0 ? vec4(1.,1.,-1.,-1.) : studioGet(f,4);
          vec3 q = local / vec3(edits.x, edits.y, edits.x);
          if (edits.w > .5) q.y += sin(uTime * .6 + q.x * 1.8 + edits.w) * .015 * edits.w;
          float n = streak(q, edits.z), ed = smoothstep(.43,.54,n);
          float bristle = texture(tNoise, vec2(q.x * 1.9 + q.z * 2.25,q.y * .88)).r;
          float dry = f < 0 ? .4 : studioGet(f,5).x;
          vec3 c = paint3(raw*1.34, raw*.92, raw*vec3(.46,.48,.59), sun * shade, n*.62+.20);
          c *= .82 + .18*ed + (.08 + .18*dry)*bristle;
          if (kind.x==6.0) c *= 1.0 - .51 * smoothstep(.63,.72, n);
          if (kind.x==5.0) c *= .78 + .22 * smoothstep(.11,.25, sin(length(q.yz)*71. + n*3.));
          if (kind.x==7.0) c = raw*(.98+sin(uTime*8. + local.y*16.)*.12);
          c = studioTint(c, f, uAssetKey);
          c = studioWash(c, f, n, abs(n-.5)*1.8, 1.0);
          float thickness = f < 0 ? 1.0 : studioGet(f,5).y;
          c += c*max(0., (ed-.5)*(.22+.08*bristle))*thickness*uImpastoGain;
          c *= uEnvTint;
          c += raw * uLampCol * lampAt(p, N) * .30;
          frag=vec4(hazed(c,p),1.);
        }`,
    });
    mats.set(id,m); return m;
  }
  return {
    mesh(id, key) {
      const variant = Math.abs(Math.floor(key)) % 5;
      const cacheKey = `${id}/${variant}`;
      if (!cache.has(cacheKey)) {
        const author = sculpt(9441 + variant*7919 + catalog.assets.findIndex(a => a.id===id)*31);
        author.implement(id);
        cache.set(cacheKey,author.geometry());
      }
      const m = materialFor(id), mesh = new THREE.Mesh(cache.get(cacheKey),m);
      mesh.name = `painted:${id}`;
      mesh.userData.studioKey = key;
      // Object id selects a stable palette variant while the material and geometry stay shared.
      mesh.onBeforeRender = () => { m.uniforms.uAssetKey.value = mesh.userData.studioKey; m.uniformsNeedUpdate = true; };
      return mesh;
    },
  };
}