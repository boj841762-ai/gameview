import{k as se,j as J,i as j,g as G,h as H,l as Ce,p as Se,r as qe,W as Ae,u as Le,s as me,c as _e,m as Ee,o as Ie,q as Re,a as Ne,N as A,A as Be,S as R,t as w,P as We,F as Fe,I as Oe,e as je,f as Ge,w as Y,v as ge,x as He,T as Ue,n as re}from"./ground-CGHPlhvV.js";import{c as pe,M as Ke,m as Ve,S as Xe,C as ne,n as Ye,G as $e,L as Qe,j as Je,l as Ze,P as et,V as L,W as ce,b as $,h as tt}from"./common-g9PPJXDm.js";const le=`
const vec3 LIT_L[6] = vec3[6](vec3(0.97, 0.71, 0.2), vec3(0.94, 0.5, 0.13), vec3(0.8, 0.25, 0.11), vec3(0.64, 0.45, 0.28), vec3(0.56, 0.62, 0.2), vec3(0.74, 0.58, 0.42));
const vec3 LIT_M[6] = vec3[6](vec3(0.74, 0.47, 0.15), vec3(0.7, 0.33, 0.11), vec3(0.58, 0.18, 0.11), vec3(0.45, 0.3, 0.21), vec3(0.34, 0.42, 0.15), vec3(0.5, 0.38, 0.3));
const vec3 LIT_S[6] = vec3[6](vec3(0.43, 0.25, 0.2), vec3(0.4, 0.19, 0.18), vec3(0.33, 0.12, 0.17), vec3(0.25, 0.18, 0.22), vec3(0.16, 0.25, 0.2), vec3(0.27, 0.22, 0.27));
// r is this dab's own chance; v drifts slowly over the ground, so leaves of a kind lie together
int litterKind(float r, float v, float moss, float way) {
  if (r < way * 0.62) return 5;
  if (fract(r * 7.31) < moss * 0.1) return 4;
  return v < 0.42 ? 0 : v < 0.7 ? 1 : v < 0.84 ? 2 : 3;
}
vec3 litter(int k, float lit, float r) { return paint3(LIT_L[k], LIT_M[k], LIT_S[k], lit, r); }
`,at=`
void makeDab(inout Dab d) {
  vec2 cell; float sub;
  if (!ringCell(0.0, true, cell, sub)) { d.alive = 0.0; return; }
  vec4 r = hash4(cell, sub * 3.0 + 1.0);
  vec4 q = hash4(cell + 31.7, sub + 11.0);
  vec2 xz = (cell + r.xy) * uCell0;
  float lod;
  d.alive = ringGrow(distance(xz, cameraPosition.xz), lod);
  if (d.alive <= 0.0) return;
  vec3 P = vec3(xz.x, heightAt(xz), xz.y);
  if (!brushVisible(P, 6.0 * uCell0 * lod + 0.28, 4.0)) { d.alive = 0.0; return; }
  vec3 Nn = normalAt(xz);
  vec4 m = texture(tLand, landUv(xz));
  float lit = woodSunAt(P + vec3(0.0, 0.2, 0.0)) * clamp(dot(Nn, uSunDir) * 2.4, 0.0, 1.0);
  float patch_ = texture(tNoise, xz / 13.0).r * 1.9 + texture(tNoise, xz / 3.7).g * 0.5;
  int kind = litterKind(q.x, fract(patch_ + (q.z - 0.5) * 0.3), m.b, m.r);
  vec3 c1 = litter(kind, lit, q.y);
  int other = litterKind(q.z, fract(patch_ + 0.2 + (q.w - 0.5) * 0.5), m.b, m.r * 0.5);
  vec3 c2 = litter(other, lit, q.w);
  // the open ground of the clearing is grass gone to gold
  vec3 gl = paint3(vec3(0.95, 0.8, 0.36), vec3(0.62, 0.52, 0.2), vec3(0.2, 0.2, 0.2), lit, q.y);
  float grassy = step(r.z, m.g * 0.8);
  c1 = mix(c1, gl, grassy);
  // here and there a wet leaf in the shade gives back the sky
  if (lit < 0.2 && q.w > 0.93) c1 = mix(vec3(0.34, 0.36, 0.52), vec3(0.2, 0.17, 0.26), q.z);
  c1 = jitter(c1, r.wzy, 0.5);
  c2 = jitter(c2, q.wzy, 0.5);
  // leaves lie any way round, though those that fell together lie much alike
  float a = (texture(tNoise, xz / 6.3).a * 1.2 + q.y * 0.8) * TAU;
  d.dir = vec3(cos(a), 0.0, sin(a));
  d.pos = P;
  d.size = uCell0 * vec2(1.28 + 0.55 * r.z, 1.98 + 0.95 * r.w) * lod;
  d.cell = q.x < 0.34 ? 10.0 : q.x < 0.68 ? 16.0 : q.x < 0.88 ? 19.0 : 0.0;
  d.c1 = hazed(c1, P);
  d.c2 = hazed(c2, P);
  d.seed = dot(cell, vec2(1.0, 57.0)) + sub * 0.37;
  d.turnabout = 1.0;
  d.lie = 1.0;
  d.nrm = Nn;
  d.height = (0.03 + 0.07 * q.z) * pow(lod, 0.35);
  d.glaze = 1.0;
}
`,ot=`
void makeDab(inout Dab d) {
  vec2 cell; float sub;
  if (!ringCell(40.0, false, cell, sub)) { d.alive = 0.0; return; }
  vec4 r = hash4(cell, 40.0);
  vec4 q = hash4(cell + 17.3, 51.0);
  vec4 f = hash4(cell + sub * 7.7 + 3.1, sub * 13.0 + 3.0);
  vec2 foot = (cell + r.xy) * uCell0;
  float lod;
  d.alive = ringGrow(distance(foot, cameraPosition.xz), lod);
  if (d.alive <= 0.0) return;
  vec4 m = texture(tLand, landUv(foot));
  // it grows in drifts, keeps off the way, and fills the clearing
  float drift = smoothstep(0.46, 0.7, texture(tNoise, foot / 37.0).a);
  float chance = max(0.05 + 0.8 * drift, m.g) * (1.0 - m.r);
  if (q.x > chance) { d.alive = 0.0; return; }
  float grass = step(q.z, max(m.g * 1.1, 0.22));           // a tuft of grass rather than a fern
  float kind = fract(q.y * 3.7 + floor(texture(tNoise, foot / 14.0).r * 3.0) * 0.33);
  float big = min(pow(lod, 0.6), 2.2);
  float a = (sub + f.x) / 6.0 * TAU + r.z * TAU;
  vec2 fan = vec2(cos(a), sin(a));
  vec2 xz = foot + fan * mix(0.1, 0.03, grass) * big;
  vec3 P = vec3(xz.x, heightAt(xz), xz.y);
  if (!brushVisible(P, 13.0, 17.0)) { d.alive = 0.0; return; }
  float gust = gustAt(xz);
  float lit = sunSoftAt(P, vec3(0.0, 1.0, 0.0), 0.3);
  vec3 c;
  if (grass > 0.5) c = paint3(vec3(1.0, 0.88, 0.46), vec3(0.76, 0.6, 0.24), vec3(0.3, 0.27, 0.2), lit, f.w);
  else if (kind < 0.45) c = paint3(vec3(0.98, 0.58, 0.16), vec3(0.68, 0.36, 0.13), vec3(0.34, 0.18, 0.16), lit, f.w);   // bracken turned rust
  else if (kind < 0.75) c = paint3(vec3(1.0, 0.82, 0.26), vec3(0.72, 0.54, 0.15), vec3(0.34, 0.26, 0.16), lit, f.w);    // fern gone yellow
  else c = paint3(vec3(0.66, 0.74, 0.25), vec3(0.34, 0.45, 0.16), vec3(0.13, 0.23, 0.17), lit, f.w);                     // still green
  c = jitter(c, f.zwx, 0.55);
  float sway = sin(uTime * (1.6 + f.z) + f.w * 40.0) * (0.04 + 0.1 * gust);
  vec2 lean = fan * mix(0.9 + 1.3 * f.y, 0.12 + 0.4 * f.y, grass) + uWind.xy * (0.08 + 0.6 * gust + sway);
  d.dir = normalize(vec3(lean.x, 1.0, lean.y));
  d.pos = P - vec3(0.0, 0.02, 0.0);
  float tall = mix(0.45, 0.85, f.z) * mix(1.0, 1.3, m.g) * mix(0.72, 1.0, grass);
  // a frond is a broad curved stroke that arches over; a blade of grass a thin straight one
  d.size = vec2(mix(0.17, 0.04, grass) * big * (0.8 + 0.5 * f.x) * mix(1.0, 0.78, uClarity) / mix(1.0, uGrass, 0.45), tall);
  d.cell = grass > 0.5 ? floor(f.y * 2.99) : (f.x > 0.5 ? 3.0 : 7.0);
  d.c1 = hazed(c, P);
  d.c2 = hazed(jitter(c * 1.2, f.xzy, 0.8), P);
  d.seed = dot(cell, vec2(1.0, 57.0)) + sub * 0.37 + 0.5;
  d.base = 1.0;
  d.lift = 0.25;
}
`;function it(e){const a=se(e,{head:le,body:at,per:3,n:192,cell0:.14,levels:7,minPx:[5,9],maxPx:[4e3,4e3],cells:[0,8],uniforms:{uDryGain:{value:.34}}}),o=se(e,{head:le,body:ot,per:Math.round(6*J.grass),n:128,cell0:.34,levels:5,minPx:[1.4,6],maxPx:[60,420],cells:[0,4]}),s=new pe;return s.add(a.group,o.group),{group:s,follow(i,l){a.follow(i,l),o.follow(i,l)}}}const de=`
vec3 skyColour(vec3 v) {
  float sunward = max(dot(v, uSunDir), 0.0);
  vec3 low = airColour(v);
  vec3 dayHigh = mix(vec3(0.56, 0.68, 0.84), vec3(0.82, 0.84, 0.80), sunward * sunward);
  vec3 nightHigh = vec3(0.015, 0.032, 0.088);
  vec3 high = mix(dayHigh, nightHigh, uNightMix);
  vec3 c = mix(low, high, smoothstep(0.0, 0.72, v.y));
  float cloud = smoothstep(0.46, 0.80, texture(tNoise, v.xz / max(0.18, abs(v.y) + 0.16) * 0.14 + vec2(uTime * 0.002, 0.0)).g);
  vec3 cloudCol = mix(mix(vec3(0.88, 0.84, 0.80), vec3(1.0, 0.93, 0.76), sunward), vec3(0.05, 0.08, 0.16), uNightMix);
  c = mix(c, cloudCol, cloud * smoothstep(0.04, 0.36, v.y) * (1.0 - smoothstep(0.45, 0.95, v.y)) * 0.42);
  float az = atan(v.x, -v.z);
  float ridgeA = 0.035 + 0.030 * sin(az * 3.0 + 0.4) + 0.015 * sin(az * 7.0 - 1.1);
  float ridgeB = 0.018 + 0.022 * cos(az * 4.0 - 0.8) + 0.011 * sin(az * 9.0 + 2.0);
  float hillA = smoothstep(ridgeA + 0.010, ridgeA - 0.006, v.y);
  float hillB = smoothstep(ridgeB + 0.008, ridgeB - 0.005, v.y);
  vec3 farHillCol = mix(vec3(0.48, 0.42, 0.50), vec3(0.82, 0.66, 0.48), sunward * 0.75) * mix(1.0, 0.25, uNightMix);
  vec3 nearHillCol = mix(vec3(0.42, 0.32, 0.34), vec3(0.76, 0.52, 0.30), sunward * 0.75) * mix(1.0, 0.22, uNightMix);
  c = mix(c, farHillCol, hillA * 0.48 * clamp(uFarDetail, 0.4, 1.5));
  c = mix(c, nearHillCol, hillB * 0.58 * clamp(uFarDetail, 0.4, 1.5));
  vec3 disc = mix(vec3(1.0, 0.95, 0.78), vec3(0.75, 0.84, 0.95), uNightMix);
  c = mix(c, disc, pow(sunward, 46.0) * mix(0.85, 0.32, uNightMix));
  int edit = studioResolve(12.0, dot(floor(v * 11.0), vec3(7.21, 10.96, 32.21)));
  return studioWash(studioTint(c, edit, v.y * 9.0), edit, texture(tNoise, v.xz * 0.25).b, 0.04, 0.95);
}
`;function st(e){const a=new pe,o=new Ke(new Ve(900,24,16),new Xe({glslVersion:$e,uniforms:e,side:Ye,depthTest:!1,depthWrite:!1,vertexShader:`
      ${ne}
      out vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }`,fragmentShader:`
      ${ne}
      ${de}
      in vec3 vDir;
      layout(location = 0) out vec4 outC;
      void main() { outC = vec4(skyColour(normalize(vDir)) * 0.97, 1.0); }`}));o.frustumCulled=!1,o.renderOrder=-10,a.add(o);const s=2600,i=Ce(515),l=new Float32Array(s*4);for(let h=0;h<s;h++){const p=i()*Math.PI*2,d=-.08+Math.pow(i(),1.4)*1.08,C=Math.sqrt(Math.max(0,1-d*d));l.set([Math.cos(p)*C,d,Math.sin(p)*C,i()*1e3],h*4)}const f=j(H(s,{aDir:[l,4]}),G(e,{head:de+"in vec4 aDir;",body:`
      void makeDab(inout Dab d) {
        vec4 r = hash4(aDir.w);
        vec3 v = normalize(aDir.xyz);
        d.pos = cameraPosition + v * 800.0;
        // strokes lie level, tipping a little, and swing round the sun
        vec3 level = normalize(cross(vec3(0.0, 1.0, 0.0), v));
        vec3 ring = normalize(cross(uSunDir, v) + 1e-4);
        d.dir = normalize(mix(level, ring, 0.45) + vec3(0.0, (r.x - 0.5) * 0.5, 0.0));
        d.size = vec2(42.0 + 36.0 * r.y, 120.0 + 110.0 * r.z);
        d.cell = r.w < 0.45 ? 17.0 : r.w < 0.78 ? 22.0 : 16.0;
        vec3 c = skyColour(v);
        d.c1 = jitter(c, r.yzw, 0.22);
        d.c2 = jitter(c * 1.05, r.wxy, 0.3);
        d.seed = aDir.w;
        d.lift = 0.0;
      }`,uniforms:{uDryGain:{value:.14},uEmissive:{value:1}},minPx:[10,20],maxPx:[900,1800],cells:[0,8],depthTest:!1,depthWrite:!1}),-9);return a.add(f),{group:a}}function rt(e,a=2400){return{mesh:j(H(a),G(e,{body:`
      const vec3 BOX = vec3(64.0, 26.0, 64.0);
      void makeDab(inout Dab d) {
        float id = float(gl_InstanceID);
        vec4 r = hash4(id * 1.13 + 3.0);
        vec4 q = hash4(id * 2.71 + 19.0);
        float fall = 0.9 + 1.3 * r.w;
        vec3 p = r.xyz * BOX;
        p.y -= uTime * fall;
        p.xz += uWind.xy * uTime * (0.6 + 1.6 * q.x) + vec2(sin(uTime * (0.7 + q.y) + q.z * 20.0), cos(uTime * (0.9 + q.w) + q.x * 20.0)) * 0.6;
        vec3 origin = vec3(cameraPosition.x, uFocus.y + 11.0, cameraPosition.z);
        p = mod(p - origin + BOX * 0.5, BOX) - BOX * 0.5 + origin;
        float ground = heightAt(p.xz);
        float gust = gustAt(p.xz);
        // most hang on until a gust; all vanish into the carpet
        d.alive = smoothstep(q.z * 0.75 - 0.08, q.z * 0.75 + 0.05, gust + 0.2) * smoothstep(ground, ground + 0.5, p.y) * (1.0 - smoothstep(BOX.x * 0.38, BOX.x * 0.5, distance(p.xz, cameraPosition.xz)));
        if (d.alive <= 0.0) return;
        float sun = sunAt(p);
        float turnOver = sin(uTime * (2.0 + 3.0 * q.y) + q.w * 30.0);
        vec3 c = q.x < 0.5 ? vec3(1.0, 0.76, 0.2) : q.x < 0.8 ? vec3(0.98, 0.5, 0.12) : vec3(0.86, 0.22, 0.1);
        c = mix(c * vec3(0.36, 0.3, 0.36), c, sun * (0.72 + 0.28 * turnOver));
        d.pos = p;
        d.dir = normalize(vec3(sin(uTime * 1.3 + q.z * 9.0), turnOver, cos(uTime * 1.7 + q.x * 9.0)));
        d.size = vec2(0.085, 0.13) * (0.7 + 0.7 * r.x) * (0.55 + 0.45 * abs(turnOver)) * mix(1.0, 0.8, uClarity);
        d.c1 = hazed(jitter(c, r.zxy, 0.4), p);
        d.c2 = d.c1 * 1.12;
        d.seed = id;
        d.lift = 0.0;
      }`,minPx:[2.5,3.5],maxPx:[24,36],cells:[4,2]}),6)}}function nt(e,a=260){const o=new Float32Array(a*3),s=new Float32Array(a*4),i=new Float32Array(a*3);for(let d=0;d<a;d++)s[d*4]=Math.random()*1e3;const l=H(a,{aPos:[o,3],aData:[s,4]},!0),f=j(l,G(e,{head:"in vec3 aPos; in vec4 aData;",body:`
      void makeDab(inout Dab d) {
        d.alive = smoothstep(0.0, 0.25, aData.y);
        if (d.alive <= 0.0) return;
        vec4 r = hash4(aData.x);
        float sun = sunAt(aPos + vec3(0.0, 0.1, 0.0));
        float turnOver = sin(uTime * (5.0 + 6.0 * r.y) + r.w * 30.0) * aData.z;
        vec3 c = r.x < 0.5 ? vec3(1.0, 0.76, 0.2) : r.x < 0.8 ? vec3(0.98, 0.5, 0.12) : vec3(0.86, 0.22, 0.1);
        c = mix(c * vec3(0.42, 0.3, 0.34), c, sun * (0.75 + 0.25 * turnOver));
        d.pos = aPos;
        d.dir = normalize(vec3(sin(uTime * 4.0 * aData.z + r.z * 9.0), 0.4 + turnOver, cos(uTime * 3.0 * aData.z + r.x * 9.0)));
        d.size = vec2(0.09, 0.14) * (0.7 + 0.6 * r.z) * (0.6 + 0.4 * abs(turnOver));
        d.c1 = hazed(jitter(c, r.zxy, 0.4), aPos);
        d.c2 = d.c1 * 1.12;
        d.seed = aData.x;
        d.lift = 0.0;
      }`,minPx:[2.5,3.5],maxPx:[30,44],cells:[4,2]}),6);let h=0,p=0;return{mesh:f,update(d,C,x,W,De,Te){for(p+=De&&W>2.4?d*W*5.5:0;p>=1;){p-=1;const u=h;h=(h+1)%a;const r=(Math.random()-.5)*2;o[u*3]=C.x-x.x*.25-x.z*r*.28,o[u*3+1]=C.y+.05,o[u*3+2]=C.z-x.z*.25+x.x*r*.28;const F=1+Math.random()*2.4,I=-.4+Math.random()*1.6;i[u*3]=x.x*(W*.45-I)-x.z*r*1.7,i[u*3+1]=F,i[u*3+2]=x.z*(W*.45-I)+x.x*r*1.7,s[u*4+1]=1,s[u*4+2]=1}for(let u=0;u<a;u++){if(s[u*4+1]<=0)continue;const r=u*3,F=Math.exp(-2.2*d);i[r]*=F,i[r+2]*=F,i[r+1]=Math.max(i[r+1]-6.5*d,-1.3),i[r]+=Math.sin(s[u*4]+o[r+1]*9)*d*2,o[r]+=i[r]*d,o[r+1]+=i[r+1]*d,o[r+2]+=i[r+2]*d;const I=Te(o[r],o[r+2])+.04;o[r+1]<=I?(o[r+1]=I,i[r]=i[r+2]=0,s[u*4+2]=0,s[u*4+1]-=d*1.6):s[u*4+1]-=d*.35}l.attributes.aPos.needsUpdate=!0,l.attributes.aData.needsUpdate=!0}}}const g=new URLSearchParams(location.search),y=g.has("capture"),ct=()=>(g.get("quality")??window.patch?.quality??"high")==="low";let xe=!0,we=!1;const U=Se({...qe.block,onSet(){},onTrigger(){},onVisible(e){xe=e,we&&Me()}});U.progress(.03,"Laying the ground");const Z={};let ue=performance.now();const z=e=>{const a=performance.now();Z[e]=Math.round(a-ue),ue=a},n=new Ae({antialias:!1,powerPreference:"high-performance"}),ve=n.getContext().getExtension("WEBGL_debug_renderer_info"),_=ve&&/swiftshader|llvmpipe|software/i.test(n.getContext().getParameter(ve.UNMASKED_RENDERER_WEBGL));globalThis.__oilSoftwareGPU=!!_;Le(_);n.setPixelRatio(y?1:Math.min(devicePixelRatio,_?.65:1));n.setSize(innerWidth,innerHeight);n.autoClear=!1;n.outputColorSpace=Qe;document.getElementById("view").appendChild(n.domElement);const v=Je();me(v,J,_);g.has("impasto")&&(v.uImpasto.value=+g.get("impasto"));const M=new Ze,m=new et(46,innerWidth/innerHeight,.2,2e3);let ye=()=>{};function ze(){n.setSize(innerWidth,innerHeight),m.aspect=innerWidth/innerHeight,m.updateProjectionMatrix(),ye()}addEventListener("resize",ze);z("start");let V=0;const T=(e,a)=>{V=Math.max(V,e),U.progress(V,a)},lt=_e(v,e=>T(.05+.55*e,"Fetching the wanderer")),K=()=>new Promise(e=>setTimeout(e,0));await Ee(e=>(T(.03+.07*e,"Laying the ground"),K()));const ee=Ie(v);z("land");T(.1,"Growing the wood");await K();const N=Re(v);z("forest");const te=it(v),be=st(v),ae=rt(v,2400),dt=Ne(n,v,N.shade);z("shade");T(.25,"Fetching the wanderer");await K();const oe=nt(v);M.add(be.group,ee.mesh,N.group,te.group,ae.mesh,oe.mesh);await A.init();const D=new A.World({x:0,y:-9.81,z:0});{const e=ee.heightField();D.createCollider(A.ColliderDesc.heightfield(e.cells,e.cells,e.heights,{x:2*e.half,y:1,z:2*e.half}));for(const a of N.colliders)D.createCollider(A.ColliderDesc.cylinder(5,a.r).setTranslation(a.x,a.y+4.5,a.z))}z("physics");const B=await lt,{man:P}=B;M.add(P.object,B.cloakMesh,B.dabs);const c=new Be(P),b=new L(R.x,w(R.x,R.z),R.z),t=new We({RAPIER:A,world:D,man:P,animator:c,spawn:b,yaw:Math.PI}),k=new Fe(m);k.yaw=Math.PI;const Q=new Oe(n.domElement,{pads:!y&&!g.has("nopad")});D.step();z("figure");const E=je(n,v),ie=Ge({shared:v,dabMaterial:G,dabGeometry:H,dabMesh:j,sceneName:g.get("scene")==="emberholm"?"emberholm":"autumn",heightAt:w,way:Y,wayDist:ge,clearingAt:He,START:R,config:J,softwareGPU:_,frame:E});M.add(ie.group);ye=()=>E.resize();E.uniforms.uCanvas.value=g.has("canvas")?+g.get("canvas"):1;function Pe(){const e=ct();E.uniforms.uShafts.value=g.has("shafts")?+g.get("shafts"):e?0:.8,ae.mesh.geometry.instanceCount=e?900:2400}Pe();window.patch?.addEventListener?.("qualitychange",Pe);const S={x:ce.x,z:ce.y};let q=0;function ut(e,a,o,s){const i=e*S.x+o*S.z,l=-e*S.z+o*S.x,f=$.clamp(.5+.8*re((i-q*4)/40,l/90)+.3*re((i-q*6.5)/11,l/17),0,1),h=v.uWind.value.z*(.4+3.2*f*f);return s.set(S.x*h,.25*Math.sin(q*2.3+e)*f,S.z*h)}function ke(){const e=t.halfHeight();t.body.setTranslation({x:b.x,y:b.y+t.t.radius+e+.05,z:b.z},!0),D.propagateModifiedBodyPositionsToColliders(),t.vel.set(0,0,0),t.speed=0,t.mode="move",t.feet.copy(b),t.prevFeet.copy(b),t.visualY=b.y,t.grounded=!0,c.lock=null,c.lockOff=null,c.enter(c.locoState({strafe:!1}),.1)}const he=new tt,vt=new L,ht=new L,ft=new L(0,1,0);function O(e){e=Math.min(e,1/20),q+=e;const a=Q.read(e);t.update(e,a,k.yaw),(t.feet.y<w(t.feet.x,t.feet.z)-6||ge(t.feet.x,t.feet.z)>78)&&ke();const o=t.visualRoot(e);P.object.position.copy(o),P.object.rotation.set(0,t.yaw,0),P.object.updateMatrixWorld(!0);const s=vt.copy(t.vel).applyAxisAngle(ft,-t.yaw);c.update(e,{speed:t.mode==="move"?t.speed:Math.hypot(s.x,s.z),moveAngle:t.moveAngle,grounded:t.grounded}),c.relaxHands(t.speed),c.uprightTrunk(e,t.speed,t.grounded&&t.mode!=="jump"&&t.mode!=="air"?1:.3);const i=t.mode==="move"||t.mode==="idleExtra"?$.clamp(1-(t.speed-1.5)/2,0,1):0;c.lookToward(e,m.getWorldDirection(ht),i),c.armClearance(e),t.mode==="move"&&!t.strafe?c.leanInto(e,t.turnRate,t.speed,t.accelF):c.leanInto(e,0,0,0);const l=t.grounded&&t.mode!=="jump"&&t.mode!=="air";c.placeFeet(e,(f,h,p)=>t.ground(f,h,p,1.4),o.y,l?1:0),P.object.updateMatrixWorld(!0),B.updateCloak(e,ut,w),oe.update(e,o,{x:Math.sin(t.yaw),z:Math.cos(t.yaw)},t.speed,l,w),k.update(e,o,a.look,a.zoom,(f,h,p)=>t.castRay(f,h,p),w),m.updateMatrixWorld(!0),n.getDrawingBufferSize(he),v.uTime.value=q,v.uPixel.value=2*Math.tan($.degToRad(m.fov)/2)/he.y,v.uFocus.value.copy(o),ie.update(e,q,o),te.follow(m.position.x,m.position.z),dt.update(M,o),E.render(M,m)}window.lab={scene:M,worldLife:ie,syncLiveUniforms:me,softwareGPU:_,THREE:Ue,physics:D,RAPIER:A,editorParts:{forest:N.group,terrain:ee.mesh,grass:te.group,sky:be.group,drift:ae.mesh,tracks:oe.mesh},editorPath:Y,player:t,follow:k,camera:m,input:Q,animator:c,figure:B,shared:v,frame:E,renderer:n,timings:Z,counts:N.counts,heightAt:w,respawn:ke,way:Y,step(e=1/60,a=1){for(let o=0;o<a;o++)O(e)},setInput(e){Q.override=e},teleport(e,a,o,s){const i=w(e,a),l=t.halfHeight();t.body.setTranslation({x:e,y:i+t.t.radius+l+.05,z:a},!0),D.propagateModifiedBodyPositionsToColliders(),t.feet.set(e,i,a),t.prevFeet.copy(t.feet),t.visualY=i,t.vel.set(0,0,0),t.speed=0,t.mode="move",t.grounded=!0,t.yaw=t.lastYaw=Math.atan2(o-e,s-a),k.yaw=t.yaw,k.pivot.set(0,0,0),c.lock=null,c.lockOff=null,c.enter(c.locoState({strafe:!1}),.05),O(1/60)},view(e,a){k.free=e?{position:new L(...e),target:new L(...a)}:null}};T(.68,"Mixing paint");function mt(){const e=n.getContext(),a=e.fenceSync(e.SYNC_GPU_COMMANDS_COMPLETE,0);return e.flush(),new Promise(o=>{const s=()=>{if(e.clientWaitSync(a,0,0)===e.TIMEOUT_EXPIRED)return void setTimeout(s,4);e.deleteSync(a),o()};s()})}y||(n.debug.checkShaderErrors=!0,n.extensions.has("KHR_parallel_shader_compile")&&await n.compileAsync(M,m),z("shaders"),T(.86,"Mixing paint"));for(let e=0;e<(y?1:5)&&(O(1/60),!(y||!n.extensions.has("KHR_parallel_shader_compile")));e++)await mt(),T(.88+.025*e,"First strokes"),await K();z("first frame");let fe=!1,X=0;function Me(){const e=xe&&!y;e!==fe&&(fe=e,X=performance.now(),n.setAnimationLoop(e?()=>{const a=performance.now();O((a-X)/1e3),X=a}:null))}if(!y){const e=document.getElementById("hint");addEventListener("keydown",a=>{a.code==="KeyH"&&e.classList.toggle("off")}),setTimeout(()=>e.classList.add("faded"),9e3)}ze();we=!0;Me();document.getElementById("loading")?.remove();(g.has("clean")||y)&&document.getElementById("hint")?.remove();U.ready();window.lab.ready=!0;window.__block={ready:!0,block:U,timings:Z,set(){}};
