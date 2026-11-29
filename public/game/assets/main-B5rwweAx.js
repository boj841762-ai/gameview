import{n as W,c as I,g as xt,d as ye,a as we,b as ze,r as Ze,p as jt,W as Ot,e as Ht,s as Nt,f as Ut,h as Kt,N as be,A as Xt,P as $t,F as Yt,I as Qt,i as Zt,j as Jt,T as e0,k as t0,u as o0}from"./camera-wR118EuR.js";import{j as gt,k as a0,l as n0,m as r0,n as yt,P as s0,o as K,S as Je,C as Me,G as et,M as _e,b as tt,V as w,B as i0,F as He,h as Tt,p as Lt,e as c0,D as l0,I as d0,q as u0,r as h0,a as Ee,s as v0,t as f0,L as m0,u as p0,v as x0,W as wt}from"./common-CjLv0k71.js";const Ne=[[2,96],[0,80],[-7,56],[3,32],[10,6],[3,-20],[-5,-44],[4,-68],[10,-90]],Q={x:0,z:78},me={x:11,z:-96,r:21},xe=[];{const e=o=>Ne[Math.max(0,Math.min(Ne.length-1,o))];for(let o=0;o<Ne.length-1;o++){const t=e(o-1),n=e(o),r=e(o+1),l=e(o+2);for(let h=0;h<24;h++){const c=h/24,d=c*c,s=d*c,p=(x,v,z,L)=>.5*(2*v+(-x+z)*c+(2*x-5*v+4*z-L)*d+(-x+3*v-3*z+L)*s);xe.push([p(t[0],n[0],r[0],l[0]),p(t[1],n[1],r[1],l[1])])}}xe.push(Ne[Ne.length-1])}const $e=xe;function ke(e,o){let t=1/0;for(let n=0;n<xe.length-1;n++){const[r,l]=xe[n],[h,c]=xe[n+1],d=h-r,s=c-l,p=Math.max(0,Math.min(1,((e-r)*d+(o-l)*s)/(d*d+s*s))),x=Math.hypot(e-r-d*p,o-l-s*p);x<t&&(t=x)}return t}const Ie=(e,o)=>{const t=Math.hypot(e-me.x,o-me.z)+W(e*.11,o*.11)*3.5;return 1-Math.min(1,Math.max(0,(t-me.r*.72)/(me.r*.5)))},Ct=(e,o,t)=>{const n=Math.min(1,Math.max(0,(t-e)/(o-e)));return n*n*(3-2*n)};function g0(e,o,t){let n=2.8*W(e/74+3.1,o/74-1.7)+1.2*W(e/26,o/26)+.3*W(e/8.3,o/8.3);return n+=5.5*Ct(70,-110,o),n-=.28*Math.exp(-(t*t)/3.2),n+=(I.relief-1)*(1.7*W(e/12.7+7.3,o/12.7-2.1)+.55*W(e/3.4+1.2,o/3.4+9.4)),n}const k=a0,pe=new Float32Array(k*k),Te=new Uint8Array(k*k*4);async function y0(e){for(let o=0;o<k;o++){e&&o%24===0&&await e(o/k);for(let t=0;t<k;t++){const n=-K+t/(k-1)*2*K,r=-K+o/(k-1)*2*K,h=Math.abs(n)<60&&r>-130&&r<110?ke(n,r):99;pe[t+o*k]=g0(n,r,h);const c=(t+o*k)*4,d=W(n*.9,r*.9)*.35+W(n*.23,r*.23)*.5;Te[c]=Math.round(255*(1-Ct(.75,1.9,h+d))),Te[c+1]=Math.round(255*Ie(n,r)),Te[c+2]=Math.round(255*Math.min(1,Math.max(0,.5+.6*W(n/17+9,r/17)+.3*W(n/5,r/5+4)))),Te[c+3]=255}}}function _(e,o){const t=Math.min(k-1.001,Math.max(0,(e+K)/(2*K)*(k-1))),n=Math.min(k-1.001,Math.max(0,(o+K)/(2*K)*(k-1))),r=Math.floor(t),l=Math.floor(n),h=t-r,c=n-l,d=pe[r+l*k],s=pe[r+1+l*k],p=pe[r+(l+1)*k],x=pe[r+1+(l+1)*k];return(d+(s-d)*h)*(1-c)+(p+(x-p)*h)*c}function w0(e){const o=new gt(pe,k,k,n0,r0);o.minFilter=o.magFilter=yt,o.needsUpdate=!0;const t=new gt(Te,k,k);t.minFilter=t.magFilter=yt,t.needsUpdate=!0,e.tHeight.value=o,e.tLand.value=t;const n=512,r=new s0(2*K,2*K,n,n);r.rotateX(-Math.PI/2);const l=r.attributes.position;for(let s=0;s<l.count;s++)l.setY(s,_(l.getX(s),l.getZ(s))-.04);const h=new Je({glslVersion:et,uniforms:e,vertexShader:`
      ${Me}
      out vec3 vWorld;
      void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,fragmentShader:`
      ${Me}
      in vec3 vWorld;
      layout(location = 0) out vec4 outC;
      void main() {
        vec4 m = texture(tLand, landUv(vWorld.xz));
        // laid in broadly first: warm where the sun falls, plum where it doesn't
        // asked square by ragged square, so that what shows between the dabs is itself in touches
        vec2 sq = floor(vWorld.xz / 0.32 + (texture(tNoise, vWorld.xz / 2.3).rg - 0.5) * 1.8) * 0.32;
        float lit = step(0.5, woodSunAt(vec3(sq.x, vWorld.y + 0.2, sq.y)));
        vec3 c = mix(vec3(0.3, 0.16, 0.16), vec3(0.72, 0.44, 0.14), lit);
        c = mix(c, mix(vec3(0.21, 0.17, 0.2), vec3(0.6, 0.47, 0.33), lit), m.r);
        c *= 0.78 + 0.3 * texture(tNoise, vWorld.xz / 9.0).r;
        int earth = studioResolve(0.0, dot(floor(vWorld.xz / 5.0), vec2(3.1,17.4)));
        float earthFiber = texture(tNoise, vWorld.xz * vec2(0.38, 0.77)).g;
        vec3 surfaceC = studioWash(studioTint(c, earth, 0.65), earth, earthFiber, 0.25, 1.0);
        if (uStudioRelief > 0.005) surfaceC *= 1.0 + (earthFiber - 0.5) * uStudioRelief * 0.32;
        outC = vec4(hazed(surfaceC, vWorld), 1.0);
      }`}),c=new _e(r,h);c.frustumCulled=!1;function d(s=384,p=192){const x=new Float32Array((s+1)*(s+1));for(let v=0;v<=s;v++)for(let z=0;z<=s;z++)x[z+v*(s+1)]=_(-p+v/s*2*p,-p+z/s*2*p);return{heights:x,cells:s,half:p}}return{mesh:c,heightField:d}}const zt=`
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
`,z0=`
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
  d.size = uCell0 * vec2(1.05 + 0.5 * r.z, 1.7 + 0.9 * r.w) * lod;
  d.c1 = hazed(c1, P);
  d.c2 = hazed(c2, P);
  d.seed = dot(cell, vec2(1.0, 57.0)) + sub * 0.37;
  d.turnabout = 1.0;
  d.lie = 1.0;
  d.nrm = Nn;
  d.height = (0.03 + 0.07 * q.z) * pow(lod, 0.35);
  d.glaze = 1.0;
}
`,b0=`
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
`;function M0(e){const o=xt(e,{head:zt,body:z0,per:3,n:192,cell0:.14,levels:7,minPx:[5,9],maxPx:[4e3,4e3],cells:[0,8],uniforms:{}}),t=xt(e,{head:zt,body:b0,per:Math.round(6*I.grass),n:128,cell0:.34,levels:5,minPx:[1.4,6],maxPx:[60,420],cells:[0,4]}),n=new tt;return n.add(o.group,t.group),{group:n,follow(r,l){o.follow(r,l),t.follow(r,l)}}}const bt=0,F=1,fe=2,Ye=3,Mt=`
const vec3 BARK_L[4] = vec3[4](vec3(0.88, 0.6, 0.33), vec3(1.0, 0.94, 0.74), vec3(0.84, 0.6, 0.34), vec3(0.86, 0.62, 0.4));
const vec3 BARK_M[4] = vec3[4](vec3(0.37, 0.3, 0.31), vec3(0.76, 0.71, 0.68), vec3(0.3, 0.22, 0.2), vec3(0.33, 0.25, 0.25));
const vec3 BARK_S[4] = vec3[4](vec3(0.15, 0.12, 0.19), vec3(0.4, 0.4, 0.53), vec3(0.12, 0.09, 0.14), vec3(0.14, 0.1, 0.16));
vec3 bark(int k, vec3 P, vec3 Nn, float r, float foot) {
  // a trunk is lit as a round thing by a low sun, and from below by the bright leaves on the ground
  float lit = sunSoftAt(P, Nn, 0.35) * clamp(dot(Nn, uSunDir) * 1.2 + 0.25, 0.0, 1.0);
  vec3 c = paint3(BARK_L[k], BARK_M[k], BARK_S[k], lit, r);
  c += vec3(0.1, 0.045, 0.0) * (1.0 - lit) * exp(-foot * 0.45);
  if (k == 1) {
    // lenticels: short dark dashes that run round the trunk, stretched along the bark's grain
    float ang = atan(Nn.z, Nn.x);
    float lent = smoothstep(0.80, 0.93, texture(tNoise, vec2(ang * 2.6, P.y * 3.4)).b);
    c = mix(c, vec3(0.13, 0.11, 0.15), lent * 0.82);
    // warm horizontal bands where the bark has peeled
    float band = smoothstep(0.62, 0.86, texture(tNoise, vec2(ang * 0.9 + 3.1, P.y * 0.55)).g);
    c = mix(c, c * vec3(1.04, 0.98, 0.9) + vec3(0.04, 0.02, 0.0), band * 0.45);
  }
  return c;
}
`,k0=`
const vec3 LEAF_L[5] = vec3[5](vec3(1.0, 0.8, 0.2), vec3(1.0, 0.57, 0.12), vec3(0.94, 0.26, 0.09), vec3(0.86, 0.82, 0.24), vec3(1.0, 0.9, 0.36));
const vec3 LEAF_M[5] = vec3[5](vec3(0.76, 0.49, 0.11), vec3(0.72, 0.33, 0.09), vec3(0.61, 0.15, 0.08), vec3(0.52, 0.52, 0.14), vec3(0.82, 0.62, 0.17));
const vec3 LEAF_S[5] = vec3[5](vec3(0.46, 0.25, 0.1), vec3(0.42, 0.17, 0.09), vec3(0.34, 0.09, 0.11), vec3(0.24, 0.29, 0.13), vec3(0.5, 0.33, 0.13));
`;function Ue(e,o,t,n,r,l){const h=e.position.length/3,c=new w,d=new w,s=new w,p=new w;let x=new w(1,0,.3).normalize();for(let v=0;v<o.length;v++){c.copy(o[Math.min(v+1,o.length-1)]).sub(o[Math.max(v-1,0)]).normalize(),d.copy(x).addScaledVector(c,-x.dot(c)).normalize(),x=d.clone(),s.crossVectors(c,d);for(let z=0;z<n;z++){const L=z/n*Math.PI*2,y=Math.cos(L),g=Math.sin(L);p.copy(o[v]).addScaledVector(d,y*t[v]).addScaledVector(s,g*t[v]),e.position.push(p.x,p.y,p.z),e.normal.push(d.x*y+s.x*g,d.y*y+s.y*g,d.z*y+s.z*g),e.data.push(r,l,o[v].y-o[0].y)}}for(let v=0;v<o.length-1;v++)for(let z=0;z<n;z++){const L=h+v*n+z,y=h+v*n+(z+1)%n;e.index.push(L,y,L+n,y,y+n,L+n)}}function P0(){const e=Ze(4471),o=[],t=(l,h,c,d,s=1)=>{const p=(c===F?.13+e()*.08:c===fe?.75+e()*.3:.26+e()*e()*.42)*s,x=c===F?15+e()*6:c===fe?19+e()*4:21+e()*8+p*5,v=c===F?4:c===Ye?e()<.75?2:1:c===fe?e()<.5?3:0:[0,0,0,0,0,1,1,1,1,2,3,3][Math.floor(e()*12)];o.push({x:l,z:h,y:_(l,h),type:c,tier:d,r:p,h:x,family:v,seed:e()*1e3,lean:[(e()-.5)*.09,(e()-.5)*.09]})},n=7.2;for(let l=-40;l<=40;l++)for(let h=-40;h<=40;h++){const c=(h+.15+e()*.7)*n,d=(l+.15+e()*.7)*n-8,s=Math.hypot(Math.max(0,Math.abs(c)-10),Math.max(0,Math.abs(d+8)-100));if(s>185||e()>.84||(s<60?ke(c,d):99)<2.7||Ie(c,d)>.25)continue;const x=W(c/46+5,d/46-3),v=W(c/31-7,d/31+2),z=x>.42?F:v>.5?Ye:e()<.04?fe:bt;t(c,d,z,s<40?0:s<92?1:2)}const r={x:me.x+3,z:me.z-2};o.push({...r,y:_(r.x,r.z),type:fe,tier:0,r:1.25,h:23,family:0,seed:77,lean:[.03,-.02],hero:!0});for(const[l,h,c]of[[Q.x-5.5,Q.z-13,1.9],[Q.x+6.2,Q.z-19,1.6]])t(l,h,bt,0,c);return o}function D0(e){const o=P0(),t=Ze(99173),n={position:[],normal:[],data:[],index:[]},r=[],l=[],h=[],c=[],d=new w;for(const a of o){const u=a.tier===0,T=a.tier===1,B=a.h*(a.type===F?.95:.8),ae=u?9:T?5:3,N=[],ne=[];for(let b=0;b<ae;b++){const f=b/(ae-1),m=f*f*.4+f*.6,M=Math.sin(f*2.4+a.seed)*.25*(a.type===F?1.6:1);N.push(new w(a.x+a.lean[0]*m*B+M*a.lean[1]*8,a.y-.3+m*(B+.3),a.z+a.lean[1]*m*B-M*a.lean[0]*8)),ne.push(a.r*(1-.6*m)*(1+.5*Math.exp(-(m*B)/(.35+a.r*.6))))}Ue(n,N,ne,u?9:T?7:5,a.type,a.seed);const qe=(b,f)=>{let m=0;for(;m<ae-2&&N[m+1].y-a.y<b;)m++;const M=Ee.clamp((b-(N[m].y-a.y))/(N[m+1].y-N[m].y),0,1);return f.lerpVectors(N[m],N[m+1],M),ne[m]+(ne[m+1]-ne[m])*M};u&&ke(a.x,a.z)<60&&c.push({x:a.x,z:a.z,y:a.y,r:a.r*1.15});const A=new w(a.x+a.lean[0]*B,a.y+a.h*(a.hero?.66:.8),a.z+a.lean[1]*B),$=a.hero?11.5:a.type===fe?7.5:a.type===F?2.6+t():4+t()*1.8+a.r*2,Z=[];if(u){const b=a.hero?9:a.type===F?Math.round(4*I.lushness):5+Math.floor(t()*3);for(let f=0;f<b;f++){const m=f/b*Math.PI*2+t()*1.2,M=B*(a.hero?.2+.5*(f/b):.48+.45*(f/b)),R=new w,V=qe(M,R),G=a.hero?.9+t()*.5:a.type===F?.58+t()*.2:.45+t()*.45,H=$/Math.sin(G)*(.7+t()*.4)*(1-.35*(f/b)),U=new w(Math.cos(m),0,Math.sin(m)),ue=R.clone().addScaledVector(U,H*Math.sin(G)).add(new w(0,H*Math.cos(G),0)),Ae=R.clone().lerp(ue,.45).add(new w(0,-H*.1,0)).addScaledVector(U,H*.12),J=[],he=[];for(let C=0;C<=5;C++){const q=C/5,j=1-q;J.push(new w().addScaledVector(R,j*j).addScaledVector(Ae,2*j*q).addScaledVector(ue,q*q)),he.push(Math.max(.035,V*(a.hero?.62:.5)*(1-.82*q)))}Ue(n,J,he,7,a.type,a.seed);for(let C=0;C<(a.hero?4:2);C++){const q=2+C%3,j=J[q],Vt=J[q+1],Oe=C%2?-1:1,mt=(a.type===F?.8:1.4)*(1-C*.08),pt=j.clone().lerp(Vt,.82).addScaledVector(new w(-U.z,.32,U.x),mt*Oe*.4),Gt=pt.clone().addScaledVector(new w(-U.z*Oe,.4,U.x*Oe),mt*.65).addScaledVector(U,.18);Ue(n,[j,pt,Gt],[he[q]*.6,he[q]*.35,.014],5,a.type,a.seed)}for(const C of a.hero?[.5,.68,.86,1.02]:[.7,1]){const q=1-C,j=new w().addScaledVector(R,q*q).addScaledVector(Ae,2*q*C).addScaledVector(ue,C*C);j.add(d.set(t()-.5,t()*.9,t()-.5).multiplyScalar(1.6)),Z.push([j.x,j.y,j.z,(a.hero?2.3:1.25)+t()*1+a.r*.6])}}for(let f=0,m=Math.round((a.hero?8:3)*I.lushness);f<m;f++)Z.push([A.x+(t()-.5)*$*.9,a.y+a.h*(a.hero?.92:.96)+(t()-.5)*3,A.z+(t()-.5)*$*.9,1.5+t()*(a.hero?1.6:.9)])}else{const b=T?7:4;for(let f=0;f<b;f++){const m=t()*Math.PI*2,M=Math.sqrt(t())*$;Z.push([A.x+Math.cos(m)*M,A.y+(t()-.45)*a.h*.3,A.z+Math.sin(m)*M,(T?2.3:3.4)+t()*1.2])}}const Fe=Math.round((u?a.hero?150:54:T?20:11)*I.foliage*Math.sqrt(I.lushness)*(globalThis.__oilSoftwareGPU?u?.61:.32:1)),Se=(u?a.hero?.2:.27:.4)*.78;for(const[b,f,m,M]of Z){h.push(b,f,m,M);const R=d.set(b-A.x,f-A.y,m-A.z).normalize().clone();for(let V=0;V<Fe;V++){const G=new w(t()-.5,t()-.5,t()-.5).normalize().addScaledVector(R,.5).add(new w(0,.15,0)).normalize(),H=M*(.72+t()*.4),U=b+G.x*H,ue=f+G.y*H,Ae=m+G.z*H,J=G.multiplyScalar(.6).addScaledVector(d.set(U-A.x,ue-A.y,Ae-A.z).normalize(),.55).normalize(),he=t()<.14?Math.floor(t()*4):a.family;l.push(U,ue,Ae,J.x,J.y,J.z,t()*1e3,M*Se*(1+t()*.6),he,0)}for(let V=0;V<2;V++)l.push(b+(t()-.5)*M*.5,f-M*.15*V,m+(t()-.5)*M*.5,0,-1,0,t()*1e3,M*1.25,a.family,1)}const Y=Math.round((u?Math.round(110+a.r*150):T?36:0)*(a.type===F?I.birch*1.45:1.15));a.type===F&&Z.push(...Array.from({length:Math.round(3*I.birch)},()=>[A.x+(t()-.5)*$,A.y+(t()-.5)*4,A.z+(t()-.5)*$,.9+t()*.7]));const We=Math.min(B,u?14:18);for(let b=0;b<Y;b++){const f=Math.pow(t(),1.3)*We,m=t()*Math.PI*2,M=new w,R=qe(f,M),V=Math.cos(m),G=Math.sin(m),H=Math.min(.5,R*(a.type===F?1.5:.75))*(T?1.5:1);r.push(M.x+V*R,M.y,M.z+G*R,a.lean[0],1,a.lean[1],V,0,G,t()*1e3,H,a.type,(a.type===F?Math.min(.5,R*2.3):1+t()*1.5)*(T?1.6:1))}}for(let a=0;a<620;a++){const u=(t()-.5)*150,T=-125+t()*235,B=ke(u,T);if(B<2.3||B>62||Ie(u,T)>.6)continue;const ae=_(u,T),N=1.1+t()*t()*3.4,ne=t()<.4?3:t()<.6?0:t()<.5?1:2,qe=3+Math.floor(t()*4);for(let A=0;A<qe;A++){const $=u+(t()-.5)*N*.9,Z=ae+N*(.45+t()*.6),Fe=T+(t()-.5)*N*.9,Se=.38+t()*.5;for(let We=0,b=Math.round(12*I.foliage*I.lushness);We<b;We++){const f=new w(t()-.5,t()-.3,t()-.5).normalize();l.push($+f.x*Se,Z+f.y*Se,Fe+f.z*Se,f.x,f.y,f.z,t()*1e3,.22+t()*.2,t()<.2?Math.floor(t()*4):ne,0)}const Y=d.set($-u,Z-ae,Fe-T).normalize();r.push(u+Y.x*N*.3,ae+N*.3,T+Y.z*N*.3,Y.x,Y.y,Y.z,Y.z,0,-Y.x,t()*1e3,.05,Ye,N*.75)}}const s=new i0;s.setAttribute("position",new He(n.position,3)),s.setAttribute("normal",new He(n.normal,3)),s.setAttribute("aData",new He(n.data,3)),s.setIndex(n.index);const p=new Je({glslVersion:et,uniforms:{...e,uStudioWoodVisible:{value:new Tt(1,1)}},vertexShader:`
      ${Me}
      in vec3 aData;
      out vec3 vWorld; out vec3 vN; out vec3 vData;
      void main() { vWorld = position; vN = normal; vData = aData; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,fragmentShader:`
      ${Me}
      ${Mt}
      in vec3 vWorld; in vec3 vN; in vec3 vData;
      uniform vec2 uStudioWoodVisible;
      layout(location = 0) out vec4 outC;
      void main() {
        vec3 Nn = normalize(vN);
        float ang = atan(Nn.z, Nn.x);
        float grain = texture(tNoise, vec2(ang * 1.4 + vData.y, vWorld.y * 0.07)).r;
        float ridge = texture(tNoise, vec2(ang * 4.5 + vData.y, vWorld.y * 0.35)).g;
        int kind = int(vData.x + 0.5);
        if ((kind == 1 ? uStudioWoodVisible.y : uStudioWoodVisible.x) < 0.5) discard;
        int edit = studioResolve(kind == 1 ? 2.0 : 1.0, vData.y);
        vec3 c = bark(kind, vWorld, Nn, grain, vData.z) * (0.79 + 0.21 * grain + (ridge - 0.5) * 0.16);
        vec2 flow = vec2(ang * 0.55 + vData.y * 0.07, vData.z * (kind == 1 ? 1.75 : 0.24));
        vec4 brush = edit < 0 ? vec4(1.0, 1.0, -1.0, -1.0) : studioGet(edit, 4);
        flow /= brush.xy;
        float profile = max(0.0, brush.z);
        if (brush.w > 0.5) flow.x += sin(uTime * 0.44 + flow.y * 1.9 + brush.w) * (0.014 + brush.w * 0.002);
        flow.y += sin(flow.x * (2.8 + profile * .12)) * profile * .041;
        float fiber = texture(tNoise, flow).g;
        float load = edit < 0 ? 1.0 : studioGet(edit, 7).x;
        float dry = edit < 0 ? 0.48 : studioGet(edit, 5).x;
        float relief = edit < 0 ? 1.0 : studioGet(edit, 5).y;
        float chisel = smoothstep(0.42 + profile * .008, 0.60 + profile * .006, fiber);
        if (kind == 1) {
          float seam = smoothstep(0.68, 0.83, texture(tNoise, flow * vec2(0.72 + profile * .022, 4.9)).b);
          c *= mix(vec3(0.86, 0.84, 0.79), vec3(1.09, 1.06, 0.97), chisel * min(1.0, load));
          c *= 1.0 - (0.27 + 0.28 * dry) * seam * min(1.0, load);
        } else {
          c *= 0.87 + fiber * 0.25 * min(load, 1.4);
        }
        c *= 1.0 + (chisel - 0.44) * relief * 0.13;
        c = studioTint(c, edit, vData.y);
        c = studioWash(c, edit, fiber, 0.18, 1.0);
        vec3 V = normalize(cameraPosition - vWorld);
        float rim = pow(1.0 - abs(dot(Nn, V)), 2.2) * max(dot(-V, uSunDir), 0.0);
        c += uHazeSun * rim * uRimLayer * 0.22;
        c *= uEnvTint;
        c += vec3(0.65, 0.45, 0.26) * uLampCol * lampAt(vWorld, Nn);
        outC = vec4(hazed(c, vWorld), 1.0);
      }`}),x=new _e(s,p);x.frustumCulled=!1;const v=r.length/13,z=new Float32Array(v*3),L=new Float32Array(v*3),y=new Float32Array(v*3),g=new Float32Array(v*4);for(let a=0;a<v;a++){for(let u=0;u<3;u++)z[a*3+u]=r[a*13+u],L[a*3+u]=r[a*13+3+u],y[a*3+u]=r[a*13+6+u];for(let u=0;u<4;u++)g[a*4+u]=r[a*13+9+u]}const oe=ye(ze(v,{aPos:[z,3],aDir:[L,3],aNrm:[y,3],aData:[g,4]}),we(e,{head:Mt+"in vec3 aPos; in vec3 aDir; in vec3 aNrm; in vec4 aData;",body:`
      void makeDab(inout Dab d) {
        vec4 r = hash4(aData.x);
        int k = int(aData.z + 0.5);
        vec3 Nn = normalize(aNrm);
        float foot = aPos.y - heightAt(aPos.xz);
        vec3 c = bark(k, aPos, Nn, r.x, foot);
        d.dir = aDir;
        // a birch is banded across; here and there one of its black scars
        if (k == 1) { d.dir = cross(aDir, Nn); if (r.y < 0.16) c = vec3(0.13, 0.11, 0.15); }
        // moss on the cold side, low down
        if (k != 1 && foot < 2.2 && r.z < 0.3 * (1.0 - foot / 2.2) + 0.1 * max(-dot(Nn, uSunDir), 0.0)) c = mix(c, vec3(0.34, 0.4, 0.14) * (0.5 + 0.9 * sunAt(aPos + Nn * 0.3)), 0.8);
        // lichen, and the cold light of the sky on the shaded side
        if (r.w < 0.1) c = mix(c, vec3(0.56, 0.58, 0.4) * (0.45 + 0.6 * dot(c, vec3(0.6))), 0.7);
        else if (r.w > 0.9 && dot(Nn, uSunDir) < 0.0) c = mix(c, vec3(0.3, 0.33, 0.48), 0.6);
        c = jitter(c, r.yzw, 0.7);
        c += vec3(0.75, 0.55, 0.35) * uLampCol * lampAt(aPos, Nn);
        d.turnabout = 1.0;
        d.pos = aPos;
        d.nrm = Nn;
        if (k == 1) { d.alive = 0.0; return; }
        bool isTrunk = aData.y > 0.105;
        if (isTrunk && dot(Nn, cameraPosition - aPos) < 0.08 * distance(cameraPosition, aPos)) { d.alive = 0.0; return; }
        d.lie = isTrunk ? 1.0 : 0.0;
        d.height = isTrunk ? (0.012 + 0.016 * r.z) : 0.0;
        d.size = vec2(aData.y * 0.46, aData.w * 0.68);
        d.c1 = hazed(c, aPos);
        d.c2 = hazed(jitter(c * 1.18 + vec3(0.02, 0.02, 0.05), r.wxy, 0.52), aPos);
        d.seed = aData.x;
        d.lift = isTrunk ? 0.0 : 0.22;
      }`,uniforms:{uContain:{value:.92},uDryGain:{value:.48}},minPx:[1.8,3],maxPx:[24,100],cells:[0,4]}),3),E=l.length/10,ct=new Float32Array(E*3),lt=new Float32Array(E*3),dt=new Float32Array(E*4);for(let a=0;a<E;a++){for(let u=0;u<3;u++)ct[a*3+u]=l[a*10+u],lt[a*3+u]=l[a*10+3+u];for(let u=0;u<4;u++)dt[a*4+u]=l[a*10+6+u]}const ut=ye(ze(E,{aPos:[ct,3],aNrm:[lt,3],aData:[dt,4]}),we(e,{head:k0+"in vec3 aPos; in vec3 aNrm; in vec4 aData;",body:`
      void makeDab(inout Dab d) {
        vec4 r = hash4(aData.x);
        vec4 q = hash4(aData.x + 271.3);
        vec3 toEye = cameraPosition - aPos;
        float dist = length(toEye);
        // far crowns are fewer, larger touches
        float keep = mix(1.0, 0.8, smoothstep(40.0, 260.0, dist));
        // (they leave and come back by growing, never at a stroke)
        d.alive = aData.w > 0.5 ? 1.0 : smoothstep(0.0, 1.0, (keep - q.w) / 0.12);
        if (d.alive <= 0.0) return;
        float gust = gustAt(aPos.xz);
        vec3 P = aPos;
        float high = clamp((P.y - heightAt(P.xz)) / 20.0, 0.1, 1.0);
        P.xz += uWind.xy * (gust * 0.5 + sin(uTime * (1.1 + r.x) + r.y * 30.0) * (0.05 + 0.16 * gust)) * high;
        P.y += sin(uTime * (1.7 + r.z) + r.w * 30.0) * (0.03 + 0.1 * gust) * high;
        vec3 Nn = aNrm;
        vec3 view = -toEye / dist;
        int k = int(aData.z + 0.5);
        vec3 c;
        if (aData.w > 0.5) {
          c = mix(LEAF_S[k] * 0.6, vec3(0.12, 0.1, 0.17), 0.3);
        } else {
          // a crown is never wholly dark: light comes down through all the leaves above it
          float sun = mix(0.5, 1.0, sunSoftAt(P, Nn, 0.9));
          // a leaf with the sun behind it is a lamp: the light comes through it
          float through = pow(max(dot(view, uSunDir), 0.0), 2.0);
          float x = sun * clamp(0.55 + 0.45 * dot(Nn, uSunDir) + 0.6 * through, 0.0, 1.0);
          x *= mix(0.6, 1.0, smoothstep(-0.7, 0.1, Nn.y));
          c = paint3(LEAF_L[k], LEAF_M[k], LEAF_S[k], x, r.x);
          c = mix(c, vec3(0.2, 0.16, 0.25), (1.0 - smoothstep(0.1, 0.4, x)) * 0.14);
          // turned in a gust, the pale back of the leaf
          if (q.x < gust * 0.3) c = mix(c, vec3(1.0, 0.92, 0.6), 0.4 * sun);
        }
        c = jitter(c, r.yzw, aData.w > 0.5 ? 0.3 : 0.55);
        float turn = (q.y - 0.5) * mix(2.0, 0.5, uHarmony) + sin(uTime * 3.0 + r.w * 50.0) * mix(0.5, 0.22, uHarmony) * gust;
        vec3 round_ = cross(Nn, view);
        d.dir = dot(round_, round_) > 1e-4 ? normalize(round_) : vec3(0.0, 1.0, 0.0);
        d.spin = turn;
        d.pos = P; d.nrm = normalize(Nn);
        float s = aData.y / sqrt(aData.w > 0.5 ? 1.0 : keep);
        float drawn = aData.w > 0.5 ? 1.0 : mix(1.0, 1.14, uClarity);
        d.size = vec2(s / mix(1.0, uFoliage, 0.42), s * (aData.w > 0.5 ? 1.2 : 1.44 + 0.36 * q.z) * drawn);
        d.c1 = hazed(c, P);
        d.c2 = hazed(jitter(c * 1.16, q.zxy, 0.7), P);
        d.seed = aData.x;
        d.lift = aData.w > 0.5 ? -0.2 : 0.5;
        d.turnabout = 1.0;
      }`,minPx:[5,8],maxPx:[52,84],cells:[4,2]}),4),Ge=new Lt,ht=new c0({side:l0});Ge.add(new _e(s,ht));const je=new d0(new u0(1,1),ht,h.length/4),vt=new h0;for(let a=0;a<h.length/4;a++){const u=h[a*4+3]*.36;vt.makeScale(u,u*.8,u).setPosition(h[a*4],h[a*4+1],h[a*4+2]),je.setMatrixAt(a,vt)}je.frustumCulled=!1,Ge.add(je);const ft=new tt;return x.name="studio-wood",oe.name="studio-bark",ut.name="studio-leaves",ft.add(x,oe,ut),{group:ft,shade:Ge,colliders:c,trees:o,counts:{trees:o.length,bark:v,leaves:E}}}const kt=`
vec3 skyColour(vec3 v) {
  float sunward = max(dot(v, uSunDir), 0.0);
  vec3 low = airColour(v);
  vec3 dayHigh = mix(vec3(0.56, 0.68, 0.84), vec3(0.82, 0.84, 0.80), sunward * sunward);
  vec3 nightHigh = vec3(0.015, 0.032, 0.088);
  vec3 high = mix(dayHigh, nightHigh, uNightMix);
  vec3 c = mix(low, high, smoothstep(0.0, 0.72, v.y));
  vec3 disc = mix(vec3(1.0, 0.95, 0.78), vec3(0.75, 0.84, 0.95), uNightMix);
  c = mix(c, disc, pow(sunward, 46.0) * mix(0.85, 0.32, uNightMix));
  int edit = studioResolve(12.0, dot(floor(v * 11.0), vec3(7.21, 10.96, 32.21)));
  return studioWash(studioTint(c, edit, v.y * 9.0), edit, texture(tNoise, v.xz * 0.25).b, 0.04, 0.95);
}
`;function S0(e){const o=new tt,t=new _e(new v0(900,24,16),new Je({glslVersion:et,uniforms:e,side:f0,depthTest:!1,depthWrite:!1,vertexShader:`
      ${Me}
      out vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }`,fragmentShader:`
      ${Me}
      ${kt}
      in vec3 vDir;
      layout(location = 0) out vec4 outC;
      void main() { outC = vec4(skyColour(normalize(vDir)) * 0.97, 1.0); }`}));t.frustumCulled=!1,t.renderOrder=-10,o.add(t);const n=2600,r=Ze(515),l=new Float32Array(n*4);for(let c=0;c<n;c++){const d=r()*Math.PI*2,s=-.08+Math.pow(r(),1.4)*1.08,p=Math.sqrt(Math.max(0,1-s*s));l.set([Math.cos(d)*p,s,Math.sin(d)*p,r()*1e3],c*4)}const h=ye(ze(n,{aDir:[l,4]}),we(e,{head:kt+"in vec4 aDir;",body:`
      void makeDab(inout Dab d) {
        vec4 r = hash4(aDir.w);
        vec3 v = normalize(aDir.xyz);
        d.pos = cameraPosition + v * 800.0;
        // strokes lie level, tipping a little, and swing round the sun
        vec3 level = normalize(cross(vec3(0.0, 1.0, 0.0), v));
        vec3 ring = normalize(cross(uSunDir, v) + 1e-4);
        d.dir = normalize(mix(level, ring, 0.45) + vec3(0.0, (r.x - 0.5) * 0.5, 0.0));
        d.size = vec2(46.0 + 40.0 * r.y, 150.0 + 130.0 * r.z);
        vec3 c = skyColour(v);
        d.c1 = jitter(c, r.yzw, 0.22);
        d.c2 = jitter(c * 1.05, r.wxy, 0.3);
        d.seed = aDir.w;
        d.lift = 0.0;
      }`,uniforms:{uDryGain:{value:.14},uEmissive:{value:1}},minPx:[10,20],maxPx:[900,1800],cells:[0,8],depthTest:!1,depthWrite:!1}),-9);return o.add(h),{group:o}}function A0(e,o=2400){return{mesh:ye(ze(o),we(e,{body:`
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
      }`,minPx:[2.5,3.5],maxPx:[24,36],cells:[4,2]}),6)}}function N0(e,o=260){const t=new Float32Array(o*3),n=new Float32Array(o*4),r=new Float32Array(o*3);for(let s=0;s<o;s++)n[s*4]=Math.random()*1e3;const l=ze(o,{aPos:[t,3],aData:[n,4]},!0),h=ye(l,we(e,{head:"in vec3 aPos; in vec4 aData;",body:`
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
      }`,minPx:[2.5,3.5],maxPx:[30,44],cells:[4,2]}),6);let c=0,d=0;return{mesh:h,update(s,p,x,v,z,L){for(d+=z&&v>2.4?s*v*5.5:0;d>=1;){d-=1;const y=c;c=(c+1)%o;const g=(Math.random()-.5)*2;t[y*3]=p.x-x.x*.25-x.z*g*.28,t[y*3+1]=p.y+.05,t[y*3+2]=p.z-x.z*.25+x.x*g*.28;const oe=1+Math.random()*2.4,E=-.4+Math.random()*1.6;r[y*3]=x.x*(v*.45-E)-x.z*g*1.7,r[y*3+1]=oe,r[y*3+2]=x.z*(v*.45-E)+x.x*g*1.7,n[y*4+1]=1,n[y*4+2]=1}for(let y=0;y<o;y++){if(n[y*4+1]<=0)continue;const g=y*3,oe=Math.exp(-2.2*s);r[g]*=oe,r[g+2]*=oe,r[g+1]=Math.max(r[g+1]-6.5*s,-1.3),r[g]+=Math.sin(n[y*4]+t[g+1]*9)*s*2,t[g]+=r[g]*s,t[g+1]+=r[g+1]*s,t[g+2]+=r[g+2]*s;const E=L(t[g],t[g+2])+.04;t[g+1]<=E?(t[g+1]=E,r[g]=r[g+2]=0,n[y*4+2]=0,n[y*4+1]-=s*1.6):n[y*4+1]-=s*.35}l.attributes.aPos.needsUpdate=!0,l.attributes.aData.needsUpdate=!0}}}const X=new URLSearchParams(location.search),ee=X.has("capture"),T0=()=>(X.get("quality")??window.patch?.quality??"high")==="low";let qt=!0,Ft=!1;const Be=jt({...t0.block,onSet(){},onTrigger(){},onVisible(e){qt=e,Ft&&Bt()}});Be.progress(.03,"Laying the ground");const ot={};let Pt=performance.now();const te=e=>{const o=performance.now();ot[e]=Math.round(o-Pt),Pt=o},P=new Ot({antialias:!1,powerPreference:"high-performance"}),Dt=P.getContext().getExtension("WEBGL_debug_renderer_info"),Pe=Dt&&/swiftshader|llvmpipe|software/i.test(P.getContext().getParameter(Dt.UNMASKED_RENDERER_WEBGL));globalThis.__oilSoftwareGPU=!!Pe;o0(Pe);P.setPixelRatio(ee?1:Math.min(devicePixelRatio,Pe?.65:1));P.setSize(innerWidth,innerHeight);P.autoClear=!1;P.outputColorSpace=m0;document.getElementById("view").appendChild(P.domElement);const S=p0();S.tBrush.value=Ht();Nt(S,I,Pe);X.has("impasto")&&(S.uImpasto.value=+X.get("impasto"));const ce=new Lt,O=new x0(46,innerWidth/innerHeight,.2,2e3);let Wt=()=>{};function _t(){P.setSize(innerWidth,innerHeight),O.aspect=innerWidth/innerHeight,O.updateProjectionMatrix(),Wt()}addEventListener("resize",_t);te("start");let Ke=0;const de=(e,o)=>{Ke=Math.max(Ke,e),Be.progress(Ke,o)},L0=Ut(S,e=>de(.05+.55*e,"Fetching the wanderer")),Ve=()=>new Promise(e=>setTimeout(e,0));await y0(e=>(de(.03+.07*e,"Laying the ground"),Ve()));const at=w0(S);te("land");de(.1,"Growing the wood");await Ve();const Le=D0(S);te("forest");const nt=M0(S),Et=S0(S),rt=A0(S,2400),C0=Kt(P,S,Le.shade);te("shade");de(.25,"Fetching the wanderer");await Ve();const st=N0(S);ce.add(Et.group,at.mesh,Le.group,nt.group,rt.mesh,st.mesh);await be.init();const le=new be.World({x:0,y:-9.81,z:0});{const e=at.heightField();le.createCollider(be.ColliderDesc.heightfield(e.cells,e.cells,e.heights,{x:2*e.half,y:1,z:2*e.half}));for(const o of Le.colliders)le.createCollider(be.ColliderDesc.cylinder(5,o.r).setTranslation(o.x,o.y+4.5,o.z))}te("physics");const Ce=await L0,{man:se}=Ce;ce.add(se.object,Ce.cloakMesh,Ce.dabs);const D=new Xt(se),re=new w(Q.x,_(Q.x,Q.z),Q.z),i=new $t({RAPIER:be,world:le,man:se,animator:D,spawn:re,yaw:Math.PI}),ie=new Yt(O);ie.yaw=Math.PI;const Qe=new Qt(P.domElement,{pads:!ee&&!X.has("nopad")});le.step();te("figure");const De=Zt(P,S),it=Jt({shared:S,dabMaterial:we,dabGeometry:ze,dabMesh:ye,sceneName:"autumn",heightAt:_,way:$e,wayDist:ke,clearingAt:Ie,START:Q,config:I,softwareGPU:Pe,frame:De});ce.add(it.group);Wt=()=>De.resize();De.uniforms.uCanvas.value=X.has("canvas")?+X.get("canvas"):1;function Rt(){const e=T0();De.uniforms.uShafts.value=X.has("shafts")?+X.get("shafts"):e?0:.8,rt.mesh.geometry.instanceCount=e?900:2400}Rt();window.patch?.addEventListener?.("qualitychange",Rt);const ve={x:wt.x,z:wt.y};let ge=0;function q0(e,o,t,n){const r=e*ve.x+t*ve.z,l=-e*ve.z+t*ve.x,h=Ee.clamp(.5+.8*W((r-ge*4)/40,l/90)+.3*W((r-ge*6.5)/11,l/17),0,1),c=S.uWind.value.z*(.4+3.2*h*h);return n.set(ve.x*c,.25*Math.sin(ge*2.3+e)*h,ve.z*c)}function It(){const e=i.halfHeight();i.body.setTranslation({x:re.x,y:re.y+i.t.radius+e+.05,z:re.z},!0),le.propagateModifiedBodyPositionsToColliders(),i.vel.set(0,0,0),i.speed=0,i.mode="move",i.feet.copy(re),i.prevFeet.copy(re),i.visualY=re.y,i.grounded=!0,D.lock=null,D.lockOff=null,D.enter(D.locoState({strafe:!1}),.1)}const St=new Tt;function Re(e){e=Math.min(e,1/20),ge+=e;const o=Qe.read(e);i.update(e,o,ie.yaw),(i.feet.y<_(i.feet.x,i.feet.z)-6||ke(i.feet.x,i.feet.z)>78)&&It();const t=i.visualRoot(e);se.object.position.copy(t),se.object.rotation.set(0,i.yaw,0),se.object.updateMatrixWorld(!0);const n=i.vel.clone().applyAxisAngle(new w(0,1,0),-i.yaw);D.update(e,{speed:i.mode==="move"?i.speed:Math.hypot(n.x,n.z),moveAngle:i.moveAngle,grounded:i.grounded}),D.relaxHands(i.speed),D.uprightTrunk(e,i.speed,i.grounded&&i.mode!=="jump"&&i.mode!=="air"?1:.3);const r=i.mode==="move"||i.mode==="idleExtra"?Ee.clamp(1-(i.speed-1.5)/2,0,1):0;D.lookToward(e,O.getWorldDirection(new w),r),D.armClearance(e),i.mode==="move"&&!i.strafe?D.leanInto(e,i.turnRate,i.speed,i.accelF):D.leanInto(e,0,0,0);const l=i.grounded&&i.mode!=="jump"&&i.mode!=="air";D.placeFeet(e,(h,c,d)=>i.ground(h,c,d,1.4),t.y,l?1:0),se.object.updateMatrixWorld(!0),Ce.updateCloak(e,q0,_),st.update(e,t,{x:Math.sin(i.yaw),z:Math.cos(i.yaw)},i.speed,l,_),ie.update(e,t,o.look,o.zoom,(h,c,d)=>i.castRay(h,c,d),_),O.updateMatrixWorld(!0),P.getDrawingBufferSize(St),S.uTime.value=ge,S.uPixel.value=2*Math.tan(Ee.degToRad(O.fov)/2)/St.y,S.uFocus.value.copy(t),it.update(e,ge,t),nt.follow(O.position.x,O.position.z),C0.update(ce,t),De.render(ce,O)}window.lab={scene:ce,worldLife:it,syncLiveUniforms:Nt,softwareGPU:Pe,THREE:e0,physics:le,RAPIER:be,editorParts:{forest:Le.group,terrain:at.mesh,grass:nt.group,sky:Et.group,drift:rt.mesh,tracks:st.mesh},editorPath:$e,player:i,follow:ie,camera:O,input:Qe,animator:D,figure:Ce,shared:S,frame:De,renderer:P,timings:ot,counts:Le.counts,heightAt:_,respawn:It,way:$e,step(e=1/60,o=1){for(let t=0;t<o;t++)Re(e)},setInput(e){Qe.override=e},teleport(e,o,t,n){const r=_(e,o),l=i.halfHeight();i.body.setTranslation({x:e,y:r+i.t.radius+l+.05,z:o},!0),le.propagateModifiedBodyPositionsToColliders(),i.feet.set(e,r,o),i.prevFeet.copy(i.feet),i.visualY=r,i.vel.set(0,0,0),i.speed=0,i.mode="move",i.grounded=!0,i.yaw=i.lastYaw=Math.atan2(t-e,n-o),ie.yaw=i.yaw,ie.pivot.set(0,0,0),D.lock=null,D.lockOff=null,D.enter(D.locoState({strafe:!1}),.05),Re(1/60)},view(e,o){ie.free=e?{position:new w(...e),target:new w(...o)}:null}};de(.68,"Mixing paint");function F0(){const e=P.getContext(),o=e.fenceSync(e.SYNC_GPU_COMMANDS_COMPLETE,0);return e.flush(),new Promise(t=>{const n=()=>{if(e.clientWaitSync(o,0,0)===e.TIMEOUT_EXPIRED)return void setTimeout(n,4);e.deleteSync(o),t()};n()})}ee||(P.debug.checkShaderErrors=!0,P.extensions.has("KHR_parallel_shader_compile")&&await P.compileAsync(ce,O),te("shaders"),de(.86,"Mixing paint"));for(let e=0;e<(ee?1:5)&&(Re(1/60),!(ee||!P.extensions.has("KHR_parallel_shader_compile")));e++)await F0(),de(.88+.025*e,"First strokes"),await Ve();te("first frame");let At=!1,Xe=0;function Bt(){const e=qt&&!ee;e!==At&&(At=e,Xe=performance.now(),P.setAnimationLoop(e?()=>{const o=performance.now();Re((o-Xe)/1e3),Xe=o}:null))}if(!ee){const e=document.getElementById("hint");addEventListener("keydown",o=>{o.code==="KeyH"&&e.classList.toggle("off")}),setTimeout(()=>e.classList.add("faded"),9e3)}_t();Ft=!0;Bt();document.getElementById("loading")?.remove();(X.has("clean")||ee)&&document.getElementById("hint")?.remove();Be.ready();window.lab.ready=!0;window.__block={ready:!0,block:Be,timings:ot,set(){}};
