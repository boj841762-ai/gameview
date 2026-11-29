import{n as B,g as Wt,c as p0,d as e0,a as t0,l as qt,r as pe,b as o0,p as It,k as Ct,W as _t,u as Lt,e as Ft,s as gt,f as Rt,h as Et,N as j0,A as Gt,P as Vt,F as jt,I as Ot,i as $t,j as Ht,T as Bt}from"./camera-wR118EuR.js";import{V as k,j as Ke,k as Ut,l as Xt,m as Yt,n as Qe,P as Zt,S as oe,C as _0,G as ae,M as m0,e as me,D as Ae,p as yt,b as B0,s as Q0,t as Kt,A as J0,R as Qt,B as ve,w as Be,g as Je,x as Ee,y as we,T as bt,z as xe,F as ge,r as f0,Q as Ne,H as Jt,J as ee,L as eo,u as to,v as oo,W as et,a as Ge,h as ao}from"./common-CjLv0k71.js";const J=`
uniform vec3 uGlow; // x: how strongly the aurora burns just now (about 0.6..1.3)
uniform vec4 uWarm[3]; // the cabin's lit openings: where each is, and how strong (+ it looks south, - north)
uniform vec4 uRoom; // the cabin's floor: its middle (x, z) and half its width and depth

// Indoors: no snow lies there and none blows through.
bool inRoom(vec2 xz) { return abs(xz.x - uRoom.x) < uRoom.z && abs(xz.y - uRoom.y) < uRoom.w; }
// The light of the cabin's windows and door on what is outside them: a wedge that widens away from each opening.
float warmAt(vec3 P, vec3 Nn) {
  float sum = 0.0;
  for (int i = 0; i < 3; i++) {
    vec3 to = uWarm[i].xyz - P;
    float front = sign(uWarm[i].w) * (P.z - uWarm[i].z);
    float d2 = dot(to, to);
    float wedge = smoothstep(0.0, 0.8, front) * smoothstep(0.35, 1.3, front / (abs(to.x) + 0.4));
    sum += abs(uWarm[i].w) * wedge * clamp(dot(Nn, to) * inversesqrt(d2 + 1e-4) * 0.6 + 0.5, 0.0, 1.0) / (1.0 + d2 * 0.3);
  }
  return sum;
}

// How lit a spot is by the moon, for paint3: flat snow is in the light, ground turned from the moon in half-tone,
// and whatever the horns' shadow covers in shade.
float moonOn(vec3 P, vec3 Nn) {
  return woodSunAt(P + Nn * 0.6 + vec3(0.0, 0.3, 0.0)) * clamp(dot(Nn, uSunDir) * 1.4 + 0.06, 0.0, 1.0);
}
float moonSoftAt(vec3 P, vec3 Nn) {
  vec3 p = P + Nn * 0.6 + vec3(0.0, 0.3, 0.0);
  float s = woodSunAt(p) + woodSunAt(p + vec3(0.5, 0.0, 0.3)) + woodSunAt(p + vec3(-0.45, 0.0, 0.4)) + woodSunAt(p + vec3(0.15, 0.0, -0.5));
  return s * 0.25 * clamp(dot(Nn, uSunDir) * 1.4 + 0.06, 0.0, 1.0);
}
// The aurora's light comes down in slow patches that wander over the land; only what faces the sky takes it.
float auroraOn(vec2 xz, vec3 Nn) {
  float patch_ = texture(tNoise, xz / 900.0 + vec2(uTime * 0.009, -uTime * 0.0055)).r;
  return clamp(uGlow.x * smoothstep(0.2, 0.75, patch_) * max(Nn.y, 0.0), 0.0, 0.85);
}
// Snow: a blue white under the moon, mint where the aurora is on it. kind drifts slowly over the ground:
// packed snow, wind crust (greyer), and now and then blue ice.
vec3 snowPaint(float x, float r, float a, float kind) {
  vec3 L = mix(vec3(0.42, 0.6, 0.74), vec3(0.3, 0.68, 0.64), a);
  vec3 M = mix(vec3(0.16, 0.29, 0.46), vec3(0.1, 0.36, 0.42), a);
  vec3 S = mix(vec3(0.05, 0.1, 0.25), vec3(0.035, 0.13, 0.23), a);
  float crust = smoothstep(0.52, 0.66, kind), ice = smoothstep(0.8, 0.9, kind);
  L = mix(L, L * vec3(0.84, 0.9, 0.9), crust); M = mix(M, M * vec3(0.9, 0.96, 0.92), crust);
  L = mix(L, vec3(0.26, 0.58, 0.72), ice); M = mix(M, vec3(0.07, 0.28, 0.44), ice);
  return paint3(L, M, S, x, r);
}
// Rock: nearly black, blue in the shade, a grey green where the moon finds it; kind moves it between a cold
// slate and a warmer, browner stone.
vec3 rockPaint(float x, float r, float kind) {
  vec3 L = mix(vec3(0.12, 0.2, 0.28), vec3(0.16, 0.17, 0.27), smoothstep(0.45, 0.7, kind));
  vec3 M = mix(vec3(0.04, 0.07, 0.12), vec3(0.06, 0.06, 0.115), smoothstep(0.45, 0.7, kind));
  vec3 S = vec3(0.012, 0.024, 0.055);
  return paint3(L, M, S, x, r);
}

// Paint in the lantern's light is a warm colour of its own, not the night's colour with orange added (that only
// greys it): the nearer the lamp, the more wholly a thing is its own colour in that light.
vec3 lampOn(vec3 c, vec3 own, vec3 P, vec3 Nn) {
  float k = clamp((lampAt(P, Nn) + warmAt(P, Nn)) * 1.55, 0.0, 1.0);
  float whole = pow(k, 1.1);
  vec3 warm = own * vec3(1.0, 0.72, 0.38);
  // (the second part keeps the edge of the pool a warm light on the snow, where a plain mix of blue shade and
  // orange would go to mud)
  return mix(c, warm, whole) + warm * 0.4 * k * (1.0 - whole);
}

// The sky with nothing in it: deep above, a green teal low down where the aurora's light hangs in the air, and a
// pale ring round the moon.
vec3 nightSky(vec3 v) {
  if (v.y < 0.0) return airColour(v);
  float up = pow(clamp(v.y, 0.0, 1.0), 0.5);
  vec3 c = mix(vec3(0.04, 0.15, 0.2), vec3(0.01, 0.036, 0.09), up);
  float north = max(-v.z, 0.0) / max(length(v.xz), 1e-4);
  c += vec3(0.015, 0.11, 0.08) * north * north * exp(-pow((v.y - 0.24) / 0.3, 2.0)) * uGlow.x;
  float moon = max(dot(v, uSunDir), 0.0);
  c += vec3(0.1, 0.14, 0.18) * pow(moon, 30.0) + vec3(0.25, 0.3, 0.32) * pow(moon, 600.0);
  vec3 polarDay = mix(vec3(0.52, 0.62, 0.72), vec3(0.24, 0.40, 0.62), up);
  c = mix(polarDay, c, clamp(uNightMix * 1.15, 0.0, 1.0));
  int edit = studioResolve(12.0, dot(floor(v * 10.0), vec3(7.21, 10.96, 32.21)));
  c = studioWash(studioTint(c, edit, v.y * 9.0), edit, 0.52 + v.x * 0.08, 0.04, 0.95);
  return mix(airColour(v), c, smoothstep(0.0, 0.06, v.y));
}
// Where the aurora is, roughly, for things that only catch its glow (water).
vec3 auroraSoft(vec3 v) {
  float az = atan(v.x, -v.z);
  float band = exp(-pow((v.y - 0.3 - 0.05 * sin(az * 3.0 + uTime * 0.02)) / 0.13, 2.0));
  float low = 0.55 * exp(-pow((v.y - 0.17) / 0.06, 2.0));
  return vec3(0.08, 0.6, 0.38) * (band + low) * smoothstep(1.7, 0.4, abs(az)) * uGlow.x;
}
`,s0=512,zt=new k(-.78,.44,.3).normalize(),b0=(e,o,n)=>{const i=Math.min(1,Math.max(0,(n-e)/(o-e)));return i*i*(3-2*i)},We=(e,o,n)=>{const i=Math.max(0,Math.min(1,.5+.5*(o-e)/n));return o+(e-o)*i-n*i*(1-i)},v0=e=>30*Math.sin(e/140)+12*Math.sin(e/47+1),no=e=>222+28*Math.exp(-(((e-150)/80)**2)),V0={x:v0(300),z:300},Z={x:v0(-64)-.5,y:226.6,z:-64},tt=[{x:v0(-175)+4,z:-175,top:378,fall:1.52,sx:.94,sz:-.34,sheer:3,turn:.2},{x:v0(-175)-96,z:-226,top:318,fall:1.5,sx:-.9,sz:-.44,sheer:1.8,turn:1.9}];function ot(e,o,n){let i=e-n.x,d=o-n.z;const h=i*n.sx+d*n.sz;h>0&&(i+=n.sx*h*(n.sheer-1),d+=n.sz*h*(n.sheer-1));const z=Math.hypot(i,d),v=1-Math.abs(Math.cos(1.5*(Math.atan2(d,i)-n.turn))),c=z*(1+.5*v*b0(0,30,z)+.26*B(e/52+n.x,o/52)+.09*B(e/19,o/19+n.z));return n.top-n.fall*100*Math.pow(c/100,.76)}function ro(e,o,n){const i=e-v0(o),d=Math.abs(i),h=i<0?.95:.72,z=15+16*Math.exp(-(((o-150)/60)**2));let v=no(o)-h*(Math.sqrt(i*i+z*z)-z);v+=16*B(e/190+2.3,o/190-1.1)*b0(15,120,d),v+=5*B(e/55,o/55+7)*b0(8,60,d);const c=1-Math.abs(B(o/44+.5*B(e/90,o/90),e/420+3));v-=15*c*c*c*b0(30,150,d),v+=.9*B(e/17+3,o/17)*b0(3,25,d)+.3*B(e/9,o/9+2);const t=-We(-ot(e,o,tt[0]),-ot(e,o,tt[1]),10),b=b0(-6,30,t-v),a=Math.max(0,B(e/27+11,o/27-4)-.4);v+=24*Math.pow(a,1.15)*b0(8,26,d)*(1-b),v=-We(-v,-t,14);const r=Math.max(b,.4*b0(60,150,d),b0(.05,.3,a)*(1-b)),l=v+.42*e+.2*o+9*B(e/90,o/90),u=b0(-.25,.3,B(e/33+5,o/33-2));v+=r*(1.6*u*Math.sin(l*.571)+2.6*b*Math.sin(l*.17+1.3));const w=s0-Math.pow(e*e*e*e+o*o*o*o,.25);v=We(v,1.25*(w-18),22);const p=Math.hypot(e-Z.x,o-Z.z);return p<27&&(v+=(Z.y-v)*b0(27,9,p)),n[0]=v,n[1]=b,v}const _=Ut,k0=new Float32Array(_*_),C0=new Uint8Array(_*_*4),ye=e=>-s0+e/(_-1)*2*s0;async function so(e){const o=[0,0];for(let n=0;n<_;n++){e&&n%24===0&&await e(.8*n/_);const i=ye(n);for(let d=0;d<_;d++)k0[d+n*_]=ro(ye(d),i,o),C0[(d+n*_)*4+1]=Math.round(255*o[1])}for(let n=0;n<_;n++){e&&n%64===0&&await e(.8+.2*n/_);for(let i=0;i<_;i++){const d=Math.max(0,i-1),h=Math.min(_-1,i+1),z=Math.max(0,n-1),v=Math.min(_-1,n+1),c=(k0[h+n*_]-k0[d+n*_])/(h-d),t=(k0[i+v*_]-k0[i+z*_])/(v-z),b=1/Math.sqrt(1+c*c+t*t),a=(i+n*_)*4,r=ye(i),l=ye(n),u=.64+.05*(C0[a+1]/255);C0[a]=Math.round(255*b0(u+.05,u-.05,b+.07*B(r/9,l/9)+.14*Math.max(0,B(r/41+8,l/41)))),C0[a+2]=Math.round(255*b),C0[a+3]=255}}}function c0(e,o){const n=Math.min(_-1.001,Math.max(0,(e+s0)/(2*s0)*(_-1))),i=Math.min(_-1.001,Math.max(0,(o+s0)/(2*s0)*(_-1))),d=Math.floor(n),h=Math.floor(i),z=n-d,v=i-h,c=k0[d+h*_],t=k0[d+1+h*_],b=k0[d+(h+1)*_],a=k0[d+1+(h+1)*_];return(c+(t-c)*z)*(1-v)+(b+(a-b)*z)*v}function Ve(e,o){const n=Math.min(_-1,Math.max(0,Math.round((e+s0)/(2*s0)*(_-1)))),i=Math.min(_-1,Math.max(0,Math.round((o+s0)/(2*s0)*(_-1)))),d=(n+i*_)*4;return[C0[d]/255,C0[d+1]/255]}function je(e,o,n=new k){return n.set(c0(e-1.2,o)-c0(e+1.2,o),2*1.2,c0(e,o-1.2)-c0(e,o+1.2)).normalize()}function io(e){const o=new Ke(k0,_,_,Xt,Yt);o.minFilter=o.magFilter=Qe,o.needsUpdate=!0;const n=new Ke(C0,_,_);n.minFilter=n.magFilter=Qe,n.needsUpdate=!0,e.tHeight.value=o,e.tLand.value=n,e.uExtent.value=s0;const i=512,d=new Zt(2*s0,2*s0,i,i);d.rotateX(-Math.PI/2);const h=d.attributes.position;for(let a=0;a<h.count;a++)h.setY(a,c0(h.getX(a),h.getZ(a))-.06);const z=new oe({glslVersion:ae,uniforms:e,vertexShader:`
      ${_0}
      out vec3 vWorld;
      void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,fragmentShader:`
      ${_0}
      ${J}
      in vec3 vWorld;
      layout(location = 0) out vec4 outC;
      void main() {
        if (vWorld.y < -3.0) discard;
        vec4 m = texture(tLand, landUv(vWorld.xz));
        vec3 Nn = normalAt(vWorld.xz);
        // near the eye it is asked square by ragged square, so that it is in touches; far off, point by point
        float near = 1.0 - smoothstep(25.0, 110.0, distance(vWorld, cameraPosition));
        vec4 n = texture(tNoise, vWorld.xz / 3.1);
        vec2 sq = mix(vWorld.xz, floor(vWorld.xz / 0.7 + (n.rg - 0.5) * 1.8) * 0.7, near);
        vec3 P = vec3(sq.x, vWorld.y, sq.y);
        float x = moonOn(P, Nn);
        float wide = texture(tNoise, vWorld.xz / 37.0).b;
        vec3 snow = snowPaint(x, wide, auroraOn(vWorld.xz, Nn), wide) * 0.9;
        vec3 rock = rockPaint(x, n.b, wide) * 0.85;
        vec3 c = mix(snow, rock, step(0.5, m.r + (n.a - 0.5) * 0.3));
        c = lampOn(c, mix(vec3(0.8), vec3(0.4), m.r), vWorld, Nn);
        int earth = studioResolve(6.0, dot(floor(vWorld.xz / 5.0), vec2(3.1,17.4)));
        float earthFiber = texture(tNoise, vWorld.xz * vec2(0.38, 0.77)).g;
        vec3 surfaceC = studioWash(studioTint(c, earth, 0.65), earth, earthFiber, 0.25, 1.0);
        if (uStudioRelief > 0.005) surfaceC *= 1.0 + (earthFiber - 0.5) * uStudioRelief * 0.32;
        outC = vec4(hazed(surfaceC, vWorld), 1.0);
      }`}),v=new m0(d,z);v.frustumCulled=!1;const c=new m0(d,new me({side:Ae}));c.frustumCulled=!1;const t=new yt;t.add(c);function b(a=512,r=s0){const l=new Float32Array((a+1)*(a+1));for(let u=0;u<=a;u++)for(let w=0;w<=a;w++)l[w+u*(a+1)]=c0(-r+u/a*2*r,-r+w/a*2*r);return{heights:l,cells:a,half:r}}return{mesh:v,shade:t,heightField:b}}const co=`
void makeDab(inout Dab d) {
  vec2 cell; float sub;
  if (!ringCell(0.0, true, cell, sub)) { d.alive = 0.0; return; }
  vec4 r = hash4(cell, sub * 3.0 + 1.0);
  vec4 q = hash4(cell + 31.7, sub + 11.0);
  vec2 xz = (cell + r.xy) * uCell0;
  float lod;
  float dist = distance(xz, cameraPosition.xz);
  d.alive = ringGrow(dist, lod);
  if (d.alive <= 0.0) return;
  float h = heightAt(xz);
  if (h < 0.5 || max(abs(xz.x), abs(xz.y)) > uExtent || inRoom(xz)) { d.alive = 0.0; return; }
  vec3 P = vec3(xz.x, h, xz.y);
  vec3 Nn = normalAt(xz);
  vec4 m = texture(tLand, landUv(xz));
  float x = moonSoftAt(P, Nn);
  vec3 contour = normalize(cross(Nn, vec3(0.0, 1.0, 0.0)) + vec3(1e-4, 0.0, 0.0));
  vec3 c1, c2, own;
  if (m.r + (q.x - 0.5) * 0.35 > 0.5) {
    // rock underfoot; further off the scattered strokes have it
    d.alive *= 1.0 - smoothstep(70.0, 130.0, dist);
    float kind = texture(tNoise, xz / 41.0).g;
    c1 = rockPaint(x, q.y, kind);
    c2 = rockPaint(x + 0.1, q.w, kind + 0.2) * 1.3;
    d.dir = normalize(mix(cross(contour, Nn), contour, step(0.7, r.z)) + (q.xyz - 0.5) * 0.5);
    d.size = uCell0 * vec2(1.0 + 0.6 * r.z, 1.9 + 1.2 * r.w) * lod;
    own = vec3(0.45, 0.42, 0.42);
  } else {
    float a = auroraOn(xz, Nn);
    float kind = texture(tNoise, xz / 23.0).r + (q.z - 0.5) * 0.25;
    c1 = snowPaint(x, q.y, a, kind);
    c2 = snowPaint(x + 0.14, q.w, a, kind + 0.12);
    // here and there the crust throws the moon straight back
    if (q.w > 0.955 && x > 0.6) c2 = vec3(0.72, 0.9, 0.9);
    // the wind has cut the snow into long low waves; where the ground turns, the strokes follow its form
    float wa = (texture(tNoise, xz / 31.0).a - 0.5) * 1.7 + (q.y - 0.5) * 0.5;
    vec3 along = vec3(uWind.x * cos(wa) - uWind.y * sin(wa), 0.0, uWind.x * sin(wa) + uWind.y * cos(wa));
    d.dir = normalize(mix(along, contour, smoothstep(0.97, 0.8, Nn.y)));
    d.size = uCell0 * vec2(0.9 + 0.5 * r.z, 2.4 + 1.6 * r.w) * lod;
    own = vec3(0.95);
  }
  d.pos = P;
  d.c1 = hazed(lampOn(jitter(c1, r.wzy, 0.3), own, P, Nn), P);
  d.c2 = hazed(lampOn(jitter(c2, q.wzy, 0.3), own * 1.12, P, Nn), P);
  d.seed = dot(cell, vec2(1.0, 57.0)) + sub * 0.37;
  d.turnabout = 1.0;
  d.lie = 1.0;
  d.nrm = Nn;
  d.height = (0.03 + 0.07 * q.z) * pow(lod, 0.35);
  d.glaze = 1.0;
}
`,lo=`
void makeDab(inout Dab d) {
  vec4 r = hash4(aData.x);
  vec4 q = hash4(aData.x * 1.7 + 41.0);
  vec3 P = aPos, Nn = normalize(aNrm);
  float dist = distance(P, cameraPosition);
  float x = moonSoftAt(P, Nn);
  vec3 contour = normalize(cross(Nn, vec3(0.0, 1.0, 0.0)) + vec3(1e-4, 0.0, 0.0));
  vec3 down = cross(contour, Nn);
  vec3 c, own;
  if (aData.y > 0.5) {
    // close to, the strokes lying on the rock have it
    d.alive = smoothstep(10.0, 34.0, dist);
    if (d.alive <= 0.0) return;
    float kind = texture(tNoise, P.xz / 41.0).g + (q.x - 0.5) * 0.2;
    c = rockPaint(x, q.y, kind);
    // most strokes run down the rock; some lie along its beds, and those on a ledge are the snow caught there
    bool bed = r.z > 0.8 && aData.z < 0.97;
    d.dir = normalize((bed ? contour : down) + (q.xyz - 0.5) * 0.45);
    if (bed && Nn.y > 0.42 && q.w > 0.35) c = snowPaint(x + 0.1, q.y, 0.5 * auroraOn(P.xz, Nn), 0.3);
    // the sky's green finds the upper edges of things
    c += vec3(0.0, 0.05, 0.035) * max(Nn.y, 0.0) * uGlow.x;
    d.size = vec2(1.3, 3.8) * (0.65 + 0.9 * r.y) * aData.w;
    own = vec3(0.45, 0.42, 0.42);
  } else {
    d.alive = smoothstep(120.0, 240.0, dist);
    if (d.alive <= 0.0) return;
    float kind = texture(tNoise, P.xz / 23.0).r + (q.z - 0.5) * 0.25;
    c = snowPaint(x, q.y, 0.6 * auroraOn(P.xz, Nn), kind);
    // on open slopes the strokes follow the form round; on the horns snow lies in streaks down the rock
    d.dir = normalize(mix(contour, down, mix(0.25 + 0.5 * q.x, 0.9, aData.z)) + (q.yzw - 0.5) * 0.25);
    d.size = vec2(2.6, 7.5) * (0.7 + 0.8 * r.y) * aData.w;
    own = vec3(0.95);
  }
  // seen edge on, at the skyline, a stroke is kept small: the outline of a mountain is drawn, not feathered
  d.size *= mix(0.45, 1.0, smoothstep(0.05, 0.5, abs(dot(Nn, normalize(cameraPosition - P)))));
  c = lampOn(jitter(c, r.wzy, 0.32), own, P, Nn);
  d.pos = P + Nn * 0.12; d.nrm = Nn;
  d.c1 = hazed(c, P);
  d.c2 = hazed(c * 1.3 + vec3(0.0, 0.01, 0.015), P);
  d.seed = aData.x;
  d.turnabout = 1.0;
  d.lift = 0.15;
}
`;function uo(e){const o=Wt(e,{head:J,body:co,per:2,n:192,cell0:.4,levels:5,minPx:[5,9],maxPx:[4e3,4e3],cells:[0,8],uniforms:{}}),n=pe(4141),i=[],d=new k;let h=0,z=0;for(let l=0;l<Math.round(26e5*p0.snow)&&h<Math.round(26e4*p0.snow);l++){const u=(n()*2-1)*s0,w=(n()*2-1)*s0,p=c0(u,w);if(p<1.5)continue;const[m,y]=Ve(u,w),D=m>.5;n()>(D?.5:.07+.5*y)||(je(u,w,d),i.push([u,p,w,d.x,d.y,d.z,n()*1e3,D?1:0,y,D?1.2+.5*y:1+.2*y]),D?h++:z++)}i.sort((l,u)=>l[2]-u[2]);const v=i.length,c=new Float32Array(v*3),t=new Float32Array(v*3),b=new Float32Array(v*4);i.forEach((l,u)=>{c.set(l.slice(0,3),u*3),t.set(l.slice(3,6),u*3),b.set(l.slice(6),u*4)});const a=e0(qt(v,{aPos:[c,3],aNrm:[t,3],aData:[b,4]}),t0(e,{head:J+"in vec3 aPos; in vec3 aNrm; in vec4 aData;",body:lo,uniforms:{uContain:{value:.72}},minPx:[6,14],maxPx:[150,380],cells:[0,8],depthWrite:!1}),3),r=new B0;return r.add(o.group,a),{group:r,follow:o.follow,counts:{rock:h,snow:z}}}const at=11e3,nt=`
// Where the foot of curtain k is at u (-1 west .. 1 east), in metres from the eye.
vec3 foot(float u, float k) {
  float t = uTime;
  if (k < 0.5) {
    float ph = u * 8.0 - t * 0.05; // the great folds travel east
    return vec3(11000.0 * u + 1500.0 * sin(ph),
      2300.0 + 260.0 * sin(u * 5.0 + t * 0.05) + 90.0 * sin(u * 31.0 - t * 0.7),
      -9200.0 + 2300.0 * cos(ph * 0.83 + 0.5) + 800.0 * sin(u * 19.0 + t * 0.33) + 260.0 * sin(u * 47.0 - t * 0.65));
  }
  if (k < 1.5) return vec3(16000.0 * u + 800.0 * sin(u * 6.0 + t * 0.04), 2700.0 + 120.0 * sin(u * 23.0 + t * 0.5),
    -17500.0 + 1600.0 * sin(u * 5.0 + 1.3 + t * 0.03) + 500.0 * sin(u * 29.0 - t * 0.4));
  // The third is seen along its length: a river of it that comes up out of the north behind the horn, climbs,
  // and passes overhead. u is the angle it is seen at from straight above, so that its strokes are as thick on
  // the canvas far off as near.
  float z = 2600.0 * tan(mix(-1.46, 1.15, u * 0.5 + 0.5));
  return vec3(1900.0 + 1500.0 * sin(z / 2600.0 + t * 0.05) + 420.0 * sin(z / 700.0 - t * 0.33), 2600.0 + 120.0 * sin(z / 500.0 + t * 0.6), z);
}
// One stroke of a curtain. Every stroke is planted: it starts at a height on the curtain (s0, a share of the
// curtain's height above its foot) and runs from there, so the loaded end of the brush is where it starts and the
// dry, broken end is where it leaves off. The curtain's lower edge is nothing but the feet of its rays.
struct Hang { vec3 P; float u; float s; float I; float len; float edge; float surge; };
Hang hang(vec4 aC, float s0) {
  Hang h;
  float k = aC.w;
  // carried along the curtain: east on the near ones, west on the far one
  float u = fract(aC.x + uTime * (k > 0.5 && k < 1.5 ? -0.002 : 0.0032)) * 2.0 - 1.0;
  h.u = u;
  // where along the curtain the light is: broad reaches of it, the rays within them going with the strokes, and
  // a finer shimmer running against them
  float reach = smoothstep(0.3, 0.7, texture(tNoise, vec2(u * 0.33 + uTime * 0.004 + k * 0.31, 0.21 + k * 0.17)).r);
  // (the river is seen from close under it, where its rays must be finer or they are lumps; and it never quite
  // goes out, or overhead it would be a string of beads)
  float near = step(1.5, k);
  reach = max(reach, 0.5 * near);
  float ray = mix(1.0, 0.45, near) * texture(tNoise, vec2(u * mix(5.0, 17.0, near) - uTime * 0.028, 0.63 + k * 0.29)).g + 0.33 * near;
  float fine = texture(tNoise, vec2(u * mix(21.0, 55.0, near) + uTime * 0.07, 0.11 + k * 0.4)).b;
  // and now and then a surge: one wave of brightness that travels the whole length of the curtain, through its
  // dark reaches too, with the rays leaping up as it passes
  h.surge = exp(-pow((fract(u * 0.5 + 0.5 - uTime * 0.035 + k * 0.37) - 0.5) / 0.07, 2.0));
  h.I = max(reach, 0.55 * h.surge) * (0.3 + 0.7 * smoothstep(0.3, 0.75, ray)) * (0.55 + 0.9 * fine) * (1.0 + 1.5 * h.surge);
  h.len = (k > 0.5 && k < 1.5 ? 2000.0 : 2600.0) * (0.5 + 0.9 * texture(tNoise, vec2(u * 1.1 - uTime * 0.003, 0.77)).a) * (1.0 + 0.45 * h.surge);
  h.s = s0;
  h.P = foot(u, k) + vec3(0.0, s0 * h.len, 0.0);
  h.edge = smoothstep(1.0, 0.8, abs(u)) * uGlow.x;
  return h;
}
// The rays are not of a height: here and there one stands far above its neighbours (0..1, squared when used).
float spire(Hang h, float k) { return texture(tNoise, vec2(h.u * (k > 1.5 ? 83.0 : 37.0) - uTime * 0.02, 0.37 + k * 0.2)).a; }
// How strongly the curtain burns at height s: most at its foot, dying upward; over its brightest reaches a second,
// fainter light stands high above, and that one is violet. The light climbs the rays in pulses.
float burn(Hang h, float s) {
  float crown = 0.24 * smoothstep(0.4, 0.75, s) * smoothstep(0.4, 0.85, h.I);
  return h.I * (exp(-s * 2.3) + crown) * (0.8 + 0.3 * sin(s * 7.0 - uTime * 1.7 + h.u * 55.0)) * h.edge;
}
// Yellow green where it burns hardest at the foot, emerald above that, then teal, then violet going to rose.
vec3 curtainColour(float s, float I) {
  vec3 c = mix(vec3(0.05, 0.92, 0.45), vec3(0.03, 0.55, 0.62), smoothstep(0.18, 0.5, s));
  c = mix(c, vec3(0.5, 0.2, 0.82), smoothstep(0.45, 0.8, s));
  c = mix(c, vec3(0.78, 0.2, 0.55), smoothstep(0.8, 1.1, s));
  return mix(c, vec3(0.38, 1.0, 0.36), (1.0 - smoothstep(0.0, 0.16, s)) * smoothstep(0.3, 0.85, I));
}
// Pins a stroke of the curtain to the sky by its foot: its place, the way it runs on the canvas (with the
// leaning-together that distance gives things overhead) and its size as seen from here.
void pin(inout Dab d, Hang h, vec3 run, vec2 size) {
  float dist = length(h.P);
  vec3 v = h.P / dist;
  vec3 vp = mat3(viewMatrix) * v, vd = mat3(viewMatrix) * run;
  vec2 on = vd.xy * (-vp.z) + vp.xy * vd.z;
  d.dir = dot(on, on) > 1e-8 ? transpose(mat3(viewMatrix)) * vec3(on, 0.0) : run;
  size.y *= max(length(run - v * dot(run, v)), 0.15); // a ray pointed at the eye is seen end on
  d.pos = cameraPosition + v * ${at}.0;
  d.size = size * ${at}.0 / dist;
  d.lift = 0.0;
  d.base = 1.0;
}
`;function ho(e){const o=new B0,n=new m0(new Q0(900,24,16),new oe({glslVersion:ae,uniforms:e,side:Kt,depthTest:!1,depthWrite:!1,vertexShader:`
      ${_0}
      out vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }`,fragmentShader:`
      ${_0}
      ${J}
      in vec3 vDir;
      layout(location = 0) out vec4 outC;
      void main() { outC = vec4(nightSky(normalize(vDir)) * 0.96, 1.0); }`}));n.frustumCulled=!1,n.renderOrder=-10,o.add(n);const i=pe(909);{const t=new Float32Array(10400);for(let b=0;b<2600;b++){const a=i()*Math.PI*2,r=.02+Math.pow(i(),1.4)*.98,l=Math.sqrt(Math.max(0,1-r*r));t.set([Math.cos(a)*l,r,Math.sin(a)*l,i()*1e3],b*4)}o.add(e0(o0(2600,{aDir:[t,4]}),t0(e,{head:J+"in vec4 aDir;",body:`
        void makeDab(inout Dab d) {
          vec4 r = hash4(aDir.w);
          vec3 v = normalize(aDir.xyz);
          d.pos = cameraPosition + v * 800.0;
          // strokes lie level, tipping a little
          vec3 level = normalize(cross(vec3(0.0, 1.0, 0.0), v));
          d.dir = normalize(level + vec3(0.0, (r.x - 0.5) * 0.7, 0.0));
          d.size = vec2(46.0 + 40.0 * r.y, 150.0 + 130.0 * r.z);
          vec3 c = nightSky(v);
          d.c1 = jitter(c, r.yzw, 0.13);
          d.c2 = jitter(c * 1.06 + vec3(0.0, 0.004, 0.005), r.wxy, 0.18);
          d.seed = aDir.w;
          d.lift = 0.0;
        }`,uniforms:{uImpasto:{value:.55},uDryGain:{value:.18},uEmissive:{value:1}},minPx:[10,20],maxPx:[900,1800],cells:[0,8],depthTest:!1,depthWrite:!1}),-9))}{const t=new Float32Array(12e3);for(let b=0;b<3e3;b++){const a=i()*Math.PI*2,r=.03+i()*.97,l=Math.sqrt(Math.max(0,1-r*r));t.set([Math.cos(a)*l,r,Math.sin(a)*l,i()*1e3],b*4)}o.add(e0(o0(3e3,{aDir:[t,4]}),t0(e,{head:J+"in vec4 aDir;",body:`
        void makeDab(inout Dab d) {
          vec4 r = hash4(aDir.w);
          bool moon = gl_InstanceID == 0;
          vec3 v = moon ? uSunDir : normalize(aDir.xyz);
          float big = r.x * r.x * r.x;
          d.pos = cameraPosition + v * 800.0;
          d.dir = vec3(0.0, 1.0, 0.0);
          d.spin = r.z * TAU;
          d.size = moon ? vec2(30.0) : vec2(800.0 * (0.0016 + 0.0042 * big));
          // a star wavers; the low ones are drowned in the glow
          float waver = 0.8 + 0.2 * sin(uTime * (1.5 + 4.0 * r.y) + r.w * 60.0);
          vec3 c = mix(vec3(0.7, 0.84, 1.0), vec3(1.0, 0.9, 0.72), step(0.8, r.w)) * (0.4 + 0.75 * big) * waver * smoothstep(0.03, 0.2, v.y);
          d.c1 = moon ? vec3(0.9, 0.93, 0.86) : max(c, nightSky(v));
          d.c2 = d.c1;
          d.seed = aDir.w;
          d.lift = 0.0;
        }`,uniforms:{uImpasto:{value:.2},uDryGain:{value:.08},uEmissive:{value:1}},minPx:[2.2,2.2],maxPx:[60,60],cells:[4,2],depthTest:!1,depthWrite:!1}),-8))}const d=c=>{const t=[];return c.forEach((b,a)=>{for(let r=0;r<b;r++){const l=i();t.push(i(),l*l,i()*1e3,a)}}),new Float32Array(t)},h=d([5200,0,4200]);o.add(e0(o0(h.length/4,{aC:[h,4]}),t0(e,{head:J+nt+"in vec4 aC;",body:`
      void makeDab(inout Dab d) {
        vec4 r = hash4(aC.z + 7.7);
        Hang h = hang(aC, r.x < 0.6 ? (r.w - 0.35) * 0.05 : aC.y * 0.45);
        float tall = 0.16 + 0.2 * r.z, mid = h.s + tall * 0.5;
        float tone = clamp(burn(h, mid) * 2.0, 0.0, 1.0);
        d.alive = smoothstep(0.2, 0.55, tone + (r.y - 0.5) * 0.2);
        if (d.alive <= 0.0) return;
        vec3 c = curtainColour(mid, h.I);
        pin(d, h, normalize(vec3((r.w - 0.5) * 0.16, 1.0, 0.0)), vec2(150.0 + 130.0 * r.y, h.len * tall));
        vec3 sky = nightSky(normalize(h.P));
        float body = smoothstep(0.15, 0.75, tone);
        d.c1 = mix(sky, jitter(c, r.yzx, 0.35) * (0.12 + 0.32 * tone), body);
        d.c2 = mix(sky, mix(c, vec3(0.6, 1.0, 0.8), 0.3) * (0.16 + 0.4 * tone), body);
        d.seed = aC.z;
      }`,uniforms:{uImpasto:{value:.9},uDryGain:{value:.45},uEmissive:{value:1}},minPx:[4,10],maxPx:[500,1600],cells:[0,3],depthTest:!1,depthWrite:!1}),-7.9));{const t=new Float32Array(1680);for(let a=0;a<420;a++){const r=(i()-.5)*Math.PI*1.7,l=.12+.8*i(),u=Math.sqrt(1-l*l);t.set([Math.sin(r)*u,l,-Math.cos(r)*u,i()*1e3],a*4)}const b=e0(o0(420,{aDir:[t,4]}),t0(e,{head:J+"in vec4 aDir;",body:`
        void makeDab(inout Dab d) {
          vec4 r = hash4(aDir.w);
          vec3 v = normalize(aDir.xyz);
          float az = atan(v.x, -v.z);
          float patch_ = texture(tNoise, vec2(az * 0.3 + uTime * 0.004, v.y * 0.8 - uTime * 0.003)).r;
          float beat = 0.7 + 0.3 * sin(uTime * (0.7 + 0.6 * r.x) + r.y * TAU);
          float power = smoothstep(0.42, 0.75, patch_) * beat * uGlow.x;
          d.alive = smoothstep(0.0, 0.3, power);
          if (d.alive <= 0.0) return;
          d.pos = cameraPosition + v * 800.0;
          d.dir = normalize(cross(vec3(0.0, 1.0, 0.0), v) + vec3(0.0, (r.z - 0.5) * 0.5, 0.0));
          d.size = vec2(110.0 + 90.0 * r.y, 300.0 + 240.0 * r.w);
          d.c1 = jitter(mix(vec3(0.05, 0.5, 0.3), vec3(0.04, 0.36, 0.42), r.z), r.yzx, 0.3) * power * 0.085;
          d.c2 = d.c1 * 1.3;
          d.seed = aDir.w;
          d.lift = 0.0;
        }`,uniforms:{uImpasto:{value:.4},uDryGain:{value:.15},uEmissive:{value:1}},minPx:[10,20],maxPx:[900,1800],cells:[0,8],depthTest:!1,depthWrite:!1}),-7.85);b.material.blending=J0,b.material.alphaToCoverage=!1,b.name="veil",o.add(b)}const z=d([14e3,4e3,11e3]),v=e0(o0(z.length/4,{aC:[z,4]}),t0(e,{head:J+nt+"in vec4 aC; uniform float uGain;",body:`
      void makeDab(inout Dab d) {
        vec4 r = hash4(aC.z);
        float kind = r.w < 0.52 ? 0.0 : r.w < 0.78 ? 1.0 : r.w < 0.93 ? 2.0 : 3.0;
        vec4 q = hash4(aC.z * 1.7 + 3.0);
        // (the feet of the rays are not all on one line: the edge is ragged, as a brush leaves it)
        Hang h = hang(aC, kind < 0.5 ? (r.x < 0.5 ? (q.y - 0.35) * 0.05 : aC.y * 0.8) : kind < 1.5 ? aC.y * 0.6 : (q.y - 0.5) * 0.03);
        vec3 run = vec3(0.0, 1.0, 0.0), c;
        vec2 size;
        float power;
        if (kind < 0.5) {
          float sp = spire(h, aC.w);
          float tall = (0.2 + 0.3 * r.z) * (0.65 + 1.7 * sp * sp), mid = h.s + (0.2 + 0.3 * r.z) * 0.4;
          // no two rays are loaded alike, and one in eight is a broad bold one: they are what reads as brushwork
          bool bold = q.x > 0.875;
          power = burn(h, mid) * (0.5 + 1.0 * q.z * q.z) * (bold ? 1.25 : 1.0);
          c = curtainColour(mid, h.I);
          size = vec2((95.0 + 110.0 * r.y) * (bold ? 2.3 : 1.0), h.len * tall);
        } else if (kind < 1.5) {
          float tall = 0.22 + 0.22 * r.z, mid = h.s + tall * 0.5;
          power = burn(h, mid) * 0.42;
          c = curtainColour(mid, h.I);
          size = vec2(520.0 + 160.0 * r.y, h.len * tall);
        } else if (kind < 2.5) {
          power = smoothstep(0.28, 0.8, h.I) * 0.85 * h.edge;
          c = mix(vec3(0.38, 1.0, 0.36), vec3(0.8, 1.0, 0.78), 0.35 + 0.4 * r.x);
          size = vec2(130.0 + 130.0 * r.y, h.len * (0.05 + 0.07 * r.z));
        } else {
          power = smoothstep(0.45, 0.9, h.I) * (0.45 + 0.5 * h.surge) * h.edge;
          c = mix(vec3(1.0, 0.25, 0.5), vec3(0.85, 0.2, 0.75), r.x);
          run = vec3(0.0, -1.0, 0.0);
          size = vec2(80.0 + 80.0 * r.y, h.len * (0.07 + 0.09 * r.z));
        }
        power = min(power, 0.75); // where strokes stand behind each other it adds up by itself
        d.alive = smoothstep(0.03, 0.14, power);
        if (d.alive <= 0.0) return;
        pin(d, h, run, size);
        d.c1 = jitter(c, r.yzx, 0.3) * power * uGain;
        d.c2 = d.c1 * 1.4;
        d.seed = aC.z;
      }`,uniforms:{uGain:{value:.075},uImpasto:{value:.3},uDryGain:{value:.3},uEmissive:{value:1}},minPx:[3,8],maxPx:[500,1600],cells:[0,3],depthTest:!1,depthWrite:!1}),-7.8);return v.material.blending=J0,v.material.alphaToCoverage=!1,v.name="studio-aurora",o.add(v),{group:o}}const rt=`
// The fjord gives back the sky it faces, darker, and nearly black where the eye looks down into it.
vec3 waterPaint(vec3 P, vec3 wobble) {
  vec3 v = normalize(P - cameraPosition);
  vec3 up = normalize(vec3(v.x, -v.y, v.z) + wobble);
  up.y = abs(up.y);
  vec3 sky = nightSky(up) * 1.5 + auroraSoft(up) * 0.75;
  // moving water draws a light out into a long column: it gives back the aurora from far above where a mirror would
  sky += auroraSoft(normalize(vec3(up.x, up.y * 2.6 + 0.13, up.z))) * 0.5;
  float graze = pow(1.0 - clamp(-v.y, 0.0, 1.0), 3.0);
  return mix(vec3(0.012, 0.06, 0.09), sky, 0.35 + 0.65 * graze);
}
`,Oe=[{r:2300,top:620,seed:3.1,open:[0,.3,1],count:Math.round(52e3*p0.snow)},{r:4300,top:1e3,seed:11.7,open:[.35,.12,.6],count:Math.round(46e3*p0.snow)},{r:7600,top:1500,seed:23.9,open:[0,0,0],count:Math.round(4e4*p0.snow)}],fo=(e,o,n)=>{const i=Math.min(1,Math.max(0,(n-e)/(o-e)));return i*i*(3-2*i)};function Z0(e,o,n=!1){const i=Oe[e],d=Math.cos(o),h=Math.sin(o);let z=.45+.55*B(d*2.2+i.seed,h*2.2)+.28*B(d*6.5,h*6.5+i.seed);n||(z+=.12*B(d*17+i.seed,h*17)+.05*B(d*41,h*41+i.seed));const v=Math.abs((o-i.open[0]+Math.PI*3)%(Math.PI*2)-Math.PI),c=i.open[2]>0?.1+.9*fo(i.open[1],i.open[2],v):1;return i.top*c*Math.min(1.4,Math.max(.1,z))}function mo(e){const o=new B0,n=pe(7373),i=(c,t)=>(c.material.depthTest=!1,c.material.depthWrite=!1,c.renderOrder=t,c.frustumCulled=!1,o.add(c),c),d=[[60,2200],[2200,4200],[4200,7500],[7500,15500]],h=()=>new oe({glslVersion:ae,uniforms:e,vertexShader:`
      out vec3 vWorld;
      void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,fragmentShader:`
      ${_0}
      ${J}
      ${rt}
      in vec3 vWorld;
      layout(location = 0) out vec4 outC;
      void main() { outC = vec4(hazed(waterPaint(vWorld, vec3(0.0)) * 0.9, vWorld), 1.0); }`}),z=()=>t0(e,{head:J+rt+"in vec4 aW;",body:`
      void makeDab(inout Dab d) {
        vec4 r = hash4(aW.z);
        float rad = aW.y;
        vec3 P = vec3(sin(aW.x) * rad, 0.0, -cos(aW.x) * rad);
        if (heightAt(P.xz) > -0.5 && max(abs(P.x), abs(P.z)) < uExtent) { d.alive = 0.0; return; }
        vec2 q = normalize(P.xz - cameraPosition.xz);
        vec3 along = vec3(-q.y, 0.0, q.x);
        vec2 size = rad * vec2(0.035 + 0.04 * r.y, 0.045 + 0.06 * r.w);
        // the swell: it comes up the fjord from the south-west, and each stroke slides along its own length with
        // it and back, lengthening on the crest
        float swell = (dot(P.xz, vec2(0.6, -0.8)) / 240.0 - uTime * 0.21 + r.z * 0.35) * TAU;
        P += along * sin(swell) * size.y * 0.4;
        size.y *= 1.0 + 0.3 * cos(swell);
        // each stroke takes its piece of sky a little wrong, and wrong a different way as the swell passes: that
        // is what breaks the reflection up and keeps it alive
        vec3 c = waterPaint(P, (vec3(r.x - 0.5, (r.y - 0.5) * 0.5, r.z - 0.5) + 0.5 * vec3(sin(swell + r.x * 9.0), 0.0, cos(swell * 0.7 + r.y * 9.0))) * 0.16);
        // a few catch the light whole, on the face of the swell that is turned to it
        if (aW.w > 0.84) {
          float flash = pow(0.5 + 0.5 * sin(swell * 2.0 + r.y * TAU), 3.0);
          c += (auroraSoft(normalize(vec3(P.x - cameraPosition.x, 0.3 * length(P.xz - cameraPosition.xz), P.z - cameraPosition.z))) * 0.45 + vec3(0.01, 0.045, 0.05)) * (0.25 + 1.5 * flash);
        }
        // and no two are loaded alike: some dark, a few bright
        c *= 0.55 + 1.1 * r.x * r.x;
        d.dir = along;
        d.pos = P;
        d.size = size;
        d.c1 = hazed(jitter(c, r.yzw, 0.3), P);
        d.c2 = hazed(c * 1.4 + vec3(0.0, 0.012, 0.01), P);
        d.seed = aW.z;
        d.lie = 1.0;
        d.nrm = vec3(0.0, 1.0, 0.0);
        d.height = 0.5;
      }`,minPx:[4,9],maxPx:[4e3,4e3],cells:[0,3]});{const c=[];for(let t=0;t<Math.round(52e3*p0.snow);t++)c.push([n()*Math.PI*2,330*Math.exp(n()*Math.log(15e3/330)),n()*1e3,n()]);d.forEach(([t,b],a)=>{const r=-6.4-.4*a;i(new m0(new Qt(t,b,128,1).rotateX(-Math.PI/2),h()),r);const l=c.filter(u=>u[1]>=t&&u[1]<b).sort((u,w)=>w[1]-u[1]);l.length&&i(e0(o0(l.length,{aW:[new Float32Array(l.flat()),4]}),z()),r+.1)})}const v=720;Oe.forEach((c,t)=>{const b=-6.6-.4*t,a=new ve,r=new Float32Array((v+1)*2*3),l=[];for(let m=0;m<=v;m++){const y=m/v*Math.PI*2,D=Math.sin(y)*c.r,V=-Math.cos(y)*c.r;r.set([D,-20,V,D,Z0(t,y),V],m*6),m<v&&l.push(m*2,m*2+1,m*2+2,m*2+1,m*2+3,m*2+2)}a.setAttribute("position",new Be(r,3)),a.setIndex(l),i(new m0(a,new oe({glslVersion:ae,uniforms:e,side:Ae,vertexShader:`
        out vec3 vWorld;
        void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,fragmentShader:`
        ${_0}
        ${J}
        in vec3 vWorld;
        layout(location = 0) out vec4 outC;
        void main() { outC = vec4(hazed(mix(vec3(0.03, 0.05, 0.08), vec3(0.1, 0.2, 0.3), smoothstep(40.0, 420.0, vWorld.y)), vWorld), 1.0); }`})),b);const u=new Float32Array(c.count*3),w=new Float32Array(c.count*3),p=new Float32Array(c.count*4);for(let m=0;m<c.count;m++){const y=n()*Math.PI*2,D=Z0(t,y),V=Math.pow(n(),.8),R=.012,f=y+(1-V)*.04*B(y*9+t*5,.5),P=(Z0(t,f+R)-Z0(t,f-R))/(2*R*c.r),M=(Z0(t,f+3*R,!0)-Z0(t,f-3*R,!0))/(6*R*c.r),W=M+(P-M)*V,j=Math.sin(y),$=-Math.cos(y),l0=Math.cos(y),O=Math.sin(y),i0=W*1.7+.2*B(y*38+t*9,V*3.5)+(n()-.5)*.12,X=c.r-40-60*n();u.set([j*X,V*D,$*X],m*3);const q=Math.hypot(.75,i0,.55);w.set([(-j*.75-l0*i0)/q,.55/q,(-$*.75-O*i0)/q],m*3),p.set([n()*1e3,V,D,c.r],m*4)}i(e0(o0(c.count,{aPos:[u,3],aNrm:[w,3],aData:[p,4]}),t0(e,{head:J+"in vec3 aPos; in vec3 aNrm; in vec4 aData;",body:`
        void makeDab(inout Dab d) {
          vec4 r = hash4(aData.x);
          vec3 Nn = normalize(aNrm);
          float x = clamp(dot(Nn, uSunDir) * 1.5 + 0.25, 0.0, 1.0);
          // rock shows in bands and along the shore; the rest is snow
          float band = texture(tNoise, vec2(aPos.x + aPos.z, aPos.y * 2.0) / 2600.0).g;
          bool stone = aData.y < 0.07 || band + (r.x - 0.5) * 0.08 > 0.6;
          vec3 c = stone ? rockPaint(x, r.y, r.z) : snowPaint(x, r.y, clamp(uGlow.x * 0.6 * Nn.y, 0.0, 1.0), r.z * 0.6);
          vec3 side = normalize(cross(Nn, vec3(0.0, 1.0, 0.0)));
          d.dir = normalize(cross(side, Nn) * 0.6 + side * (Nn.x * side.z - Nn.z * side.x > 0.0 ? 1.0 : -1.0) + vec3(0.0, (r.w - 0.5) * 0.4, 0.0));
          d.pos = aPos;
          d.size = aData.w * vec2(0.008 + 0.006 * r.z, 0.02 + 0.02 * r.w);
          d.c1 = hazed(jitter(c, r.yzw, 0.18) * 0.82, aPos);
          d.c2 = hazed(c * 0.92, aPos);
          d.seed = aData.x;
          d.turnabout = 1.0;
          d.lift = 0.0;
        }`,uniforms:{uImpasto:{value:.45}},minPx:[4,8],maxPx:[200,500],cells:[0,8]})),b+.1)});{const c=[];for(const[b,a]of[[.86,16],[-1.12,9],[2.3,7]])for(let r=0;r<a;r++){const l=b+(n()-.5)*.09,u=Oe[0].r-110-n()*50;c.push(Math.sin(l)*u,4+n()*16,-Math.cos(l)*u,n()*1e3)}const t=c.length/4;i(e0(o0(t*4,{aL:[new Float32Array([...c,...c,...c,...c]),4]}),t0(e,{head:"in vec4 aL;",body:`
        void makeDab(inout Dab d) {
          vec4 r = hash4(aL.w);
          float glint = floor(float(gl_InstanceID) / ${t}.0); // 0: the lamp itself
          bool onWater = glint > 0.5;
          vec3 run = vec3(0.0, 1.0, 0.0);
          vec3 P = aL.xyz;
          vec3 c = mix(vec3(1.0, 0.7, 0.32), vec3(1.0, 0.86, 0.6), r.x) * (0.75 + 0.25 * sin(uTime * (1.0 + r.y) + r.z * 40.0));
          if (onWater) {
            // its light on the water: short level touches below it, each dimmer and shorter than the last, that the
            // water keeps breaking and mending
            vec4 g = hash4(aL.w + glint * 13.7);
            vec2 toEye = normalize(cameraPosition.xz - P.xz);
            float reach = 130.0 + 75.0 * glint + 40.0 * g.x;
            P = vec3(P.x + toEye.x * reach + toEye.y * (g.y - 0.5) * 14.0, 1.5, P.z + toEye.y * reach - toEye.x * (g.y - 0.5) * 14.0);
            c *= (0.5 - 0.11 * glint) * (0.6 + 0.4 * sin(uTime * (1.1 + g.z) + g.w * 30.0));
            run = vec3(-toEye.y, 0.0, toEye.x);
            d.size = vec2(3.5, (30.0 - 6.0 * glint) * (0.7 + 0.6 * g.z));
          } else d.size = vec2(7.0 + 6.0 * r.y);
          d.pos = P;
          d.dir = run;
          d.c1 = hazed(c, P);
          d.c2 = d.c1 * 1.2;
          d.seed = aL.w;
          d.lift = 0.0;
        }`,uniforms:{uImpasto:{value:.2}},minPx:[2.4,2.4],maxPx:[40,200],cells:[4,2]})),-6.2)}return{group:o}}function vo(e,o=900){const n=new Float32Array(o*2*3),i=new Float32Array(o*2*4),d=o0(o*2,{aPos:[n,3],aData:[i,4]},!0),h=e0(d,t0(e,{head:J+"in vec3 aPos; in vec4 aData;",body:`
      void makeDab(inout Dab d) {
        if (aData.y < 0.5) { d.alive = 0.0; return; }
        vec4 r = hash4(aData.z);
        vec3 Nn = normalAt(aPos.xz);
        if (texture(tLand, landUv(aPos.xz)).r > 0.5) { d.alive = 0.0; return; } // rock keeps no prints
        vec3 P = vec3(aPos.x, heightAt(aPos.xz), aPos.z);
        float x = moonOn(P, Nn);
        vec3 ahead = vec3(sin(aData.x), 0.0, cos(aData.x));
        vec3 c;
        if (aData.w < 0.5) {
          c = mix(vec3(0.05, 0.1, 0.27), vec3(0.13, 0.26, 0.47), x * 0.7 + (r.x - 0.5) * 0.2);
          d.dir = ahead;
          d.size = vec2(0.17, 0.37) * (0.9 + 0.2 * r.y);
          d.height = 0.2;
        } else {
          vec3 away = normalize(vec3(-uSunDir.x, 0.0, -uSunDir.z));
          P += away * 0.1;
          c = snowPaint(x + 0.25, r.x, auroraOn(P.xz, Nn), 0.2) * 1.08;
          d.dir = cross(vec3(0.0, 1.0, 0.0), away) + ahead * 0.4;
          d.size = vec2(0.06, 0.3);
          d.height = 0.23;
        }
        c = lampOn(c, aData.w < 0.5 ? vec3(0.5, 0.42, 0.5) : vec3(0.95), P, Nn);
        d.pos = P;
        d.c1 = hazed(c, P);
        d.c2 = hazed(c * 1.15, P);
        d.seed = aData.z;
        d.lie = 1.0;
        d.nrm = Nn;
        d.glaze = 1.0;
        d.cell = aData.w < 0.5 ? 4.0 + step(0.5, r.z) : floor(r.z * 2.99);
      }`,minPx:[1.5,3],maxPx:[4e3,4e3],cells:[0,8]}),4);let z=0,v=0,c=!1,t=null,b=0;function a(r,l,u){for(const w of[0,1]){const p=z*2+w;n.set([r,0,l],p*3),i.set([u,1,(z*7.31+w*3.7)%1e3,w],p*4)}z=(z+1)%o,d.attributes.aPos.needsUpdate=!0,d.attributes.aData.needsUpdate=!0}return{mesh:h,update(r,l,u,w){if(t==null){t=r.x,b=r.z;return}const p=Math.hypot(r.x-t,r.z-b);if(t=r.x,b=r.z,!w||p>3)return;v+=p;const m=.62+.09*Math.min(u,6);if(v<m)return;v=0,c=!c;const y=c?.1:-.1;a(r.x+Math.cos(l)*y,r.z-Math.sin(l)*y,l)},lay(r,l,u){const w=Math.sign(u-l);for(let p=l;(u-p)*w>0;p+=w*.72){const m=r(p),y=Math.atan2(r(p+w)-m,w);c=!c;const D=(c?.1:-.1)+Math.sin(p*12.9898)*.03;a(m+Math.cos(y)*D,p-Math.sin(y)*D,y)}}}}const qe=.18;function wo(e){const o=new B0;o.rotation.order="YXZ";const n=new me({color:new Je(.05,.045,.05)}),i=new me({color:new Je(1,.8,.42)}),d=new m0(new Ee(.05,.058,.15,6),i),h=new m0(new we(.075,.06,6),n);h.position.y=.105;const z=new m0(new Ee(.066,.066,.025,6),n);z.position.y=-.085;const v=new m0(new bt(.062,.008,5,12,Math.PI),n);v.position.y=.115,o.add(d,h,z,v);for(const w of[-.062,.062]){const p=new m0(new xe(.018,.055,.018),n);p.position.set(w,.095,0),o.add(p)}for(let w=0;w<3;w++){const p=new m0(new xe(.008,.16,.008),n);p.position.set(Math.cos(w*2.094)*.058,0,Math.sin(w*2.094)*.058),o.add(p)}const t=e0(o0(22),t0(e,{body:`
      void makeDab(inout Dab d) {
        float id = float(gl_InstanceID);
        vec4 r = hash4(id * 7.3 + 2.0);
        float a = r.x * TAU + uTime * 0.2 * (r.w - 0.5);
        vec3 out_ = normalize(vec3(cos(a), (r.y - 0.45) * 1.6, sin(a)));
        bool flame = id < 3.5;
        float flicker = 0.85 + 0.15 * sin(uTime * (7.0 + 9.0 * r.z) + r.w * 30.0);
        d.pos = uLamp.xyz + (flame ? vec3(0.0) : out_ * (0.1 + 0.3 * r.z));
        d.dir = flame ? vec3(0.0, 1.0, 0.0) : out_;
        d.size = flame ? vec2(0.11, 0.17) : vec2(0.14, 0.34) * (0.6 + 0.9 * r.w);
        d.c1 = (flame ? vec3(1.0, 0.9, 0.62) * 0.55 : uLampCol * 0.13 / (1.0 + 3.0 * r.z)) * flicker * uLamp.w;
        d.c2 = d.c1 * 1.3;
        d.seed = id;
        d.lift = 0.0;
      }`,uniforms:{uImpasto:{value:.2},uDryGain:{value:.1},uEmissive:{value:1}},minPx:[3,5],maxPx:[300,600],cells:[0,6]}),21),b=t.material;b.transparent=!0,b.blending=J0,b.alphaToCoverage=!1,b.depthWrite=!1;let a=0,r=0,l=null,u=0;return{object:o,glow:t,update(w,p,m){l==null&&(l=p.x,u=p.z);const y=(p.x-l)/Math.max(w,.001),D=(p.z-u)/Math.max(w,.001);l=p.x,u=p.z;const V=Math.max(-6,Math.min(6,y*Math.sin(m)+D*Math.cos(m)));r+=(-a*30-r*3.5-V*.9)*w,a=Math.max(-.6,Math.min(.6,a+r*w)),o.position.set(p.x+Math.sin(m)*Math.sin(a)*qe,p.y-Math.cos(a)*qe,p.z+Math.cos(m)*Math.sin(a)*qe),o.rotation.set(-a,m,0),e.uLamp.value.set(o.position.x,o.position.y+.02,o.position.z,1)}}}function xo(e,o=2400){return e0(o0(o),t0(e,{head:J,body:`
      const vec3 BOX = vec3(56.0, 14.0, 56.0);
      void makeDab(inout Dab d) {
        float id = float(gl_InstanceID);
        vec4 r = hash4(id * 1.13 + 3.0);
        vec4 q = hash4(id * 2.71 + 19.0);
        bool flake = q.x > 0.7;
        vec3 p = r.xyz * BOX;
        p.xz += uWind.xy * uTime * (flake ? 1.2 + 1.5 * q.y : 5.0 + 6.0 * q.y);
        if (flake) {
          p.y -= uTime * (0.35 + 0.4 * r.w);
          p.xz += vec2(sin(uTime * (0.7 + q.z) + q.w * 20.0), cos(uTime * (0.9 + q.w) + q.z * 20.0)) * 0.5;
        }
        vec3 origin = vec3(cameraPosition.x, uFocus.y + 5.0, cameraPosition.z);
        p = mod(p - origin + BOX * 0.5, BOX) - BOX * 0.5 + origin;
        float ground = heightAt(p.xz);
        float edge = 1.0 - smoothstep(BOX.x * 0.36, BOX.x * 0.5, distance(p.xz, cameraPosition.xz));
        if (flake) {
          d.alive = smoothstep(ground, ground + 0.4, p.y) * edge;
          d.size = vec2(0.028 + 0.02 * q.z);
          d.cell = 4.0;
        } else {
          float gust = gustAt(p.xz);
          p.y = ground + 0.05 + 0.5 * r.y * r.y + 0.12 * sin(uTime * 3.0 + q.z * 30.0) * gust;
          d.alive = smoothstep(0.35, 0.7, gust + (q.w - 0.5) * 0.4) * edge;
          d.dir = normalize(vec3(uWind.x, 0.12 * sin(uTime * 2.0 + q.w * 9.0), uWind.y));
          d.size = vec2(0.035, 0.5 + 0.7 * q.z);
        }
        if (d.alive <= 0.0 || inRoom(p.xz)) { d.alive = 0.0; return; }
        vec3 c = mix(vec3(0.28, 0.46, 0.56), vec3(0.46, 0.68, 0.72), q.z) * (flake ? 0.8 : 1.0) * (0.45 + 0.55 * woodSunAt(p));
        c = mix(c, vec3(0.95, 0.74, 0.46), clamp(lampAt(p, normalize(uLamp.xyz - p)) * 1.3, 0.0, 0.75));
        d.pos = p;
        d.c1 = hazed(c, p);
        d.c2 = d.c1 * 1.15;
        d.seed = id;
        d.lift = 0.0;
      }`,uniforms:{uImpasto:{value:.3}},minPx:[1.6,2.4],maxPx:[6,160],cells:[0,3]}),6)}const be=Math.PI*2,ce=(e,o,n)=>{const i=Math.min(1,Math.max(0,(n-e)/(o-e)));return i*i*(3-2*i)};function po(e){const o=pe(31337),n=[],i=new k,d=(f,P,M)=>n.every(W=>Math.hypot(W.x-f,W.z-P)>M),h=(f,P,M,W)=>{const j=c0(f,P);n.push({x:f,y:j-.25,z:P,h:M,r:M*(.13+.07*o())+.25,full:W})};for(let f=172;f<350;f+=3.6)for(let P=-96;P<=96;P+=3.6){const M=v0(f)+P+(o()-.5)*3,W=f+(o()-.5)*3,j=Math.abs(M-v0(W)),$=.5+.5*B(M/23+4,W/23-9),l0=ce(176,250,W)*(.2+.8*$)*(1-.5*ce(40,96,j));if(o()>l0||j<2.7||c0(M,W)<12||Ve(M,W)[0]>.4||je(M,W,i).y<.66)continue;const i0=(3+8.5*Math.pow(o(),1.4))*(.55+.45*ce(180,240,W))*(.7+.3*ce(2.7,7,j));d(M,W,1.6+i0*.16)&&h(M,W,i0,!0)}for(const[f,P,M]of[[-7.5,143,5.6],[12.5,137,4.1],[-11,122,3.3],[8.5,104,2.7],[-6,166,4.6],[15,171,6.2]])h(v0(P)+f,P,M,!0);for(let f=0;f<9e3;f++){const P=(o()*2-1)*440,M=-330+o()*780,W=c0(P,M);W<10||W>150+70*ce(100,250,M)||Math.abs(P-v0(M))<100&&M>165||B(P/37+1,M/37+6)<.12||Ve(P,M)[0]>.4||je(P,M,i).y<.7||d(P,M,3)&&h(P,M,3+6*o(),!1)}n.sort((f,P)=>f.z-P.z);const z=7,v=new Float32Array(n.length*z*9);n.forEach((f,P)=>{for(let M=0;M<z;M++){const W=M/z*be,j=(M+1)/z*be,$=f.r*.72;v.set([f.x,f.y+f.h*.98,f.z,f.x+Math.cos(j)*$,f.y,f.z+Math.sin(j)*$,f.x+Math.cos(W)*$,f.y,f.z+Math.sin(W)*$],(P*z+M)*9)}});const c=new ve;c.setAttribute("position",new Be(v,3));const t=new m0(c,new oe({glslVersion:ae,uniforms:e,vertexShader:`
      out vec3 vWorld;
      void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,fragmentShader:`
      ${_0}
      in vec3 vWorld;
      layout(location = 0) out vec4 outC;
      void main() { outC = vec4(hazed(vec3(0.012, 0.03, 0.045), vWorld), 1.0); }`}));t.frustumCulled=!1;const b=new m0(c,new me({side:Ae}));b.frustumCulled=!1;const a=[],r=[],l=[],u=[],w=(f,P,M,W,j,$)=>{a.push(...f),r.push(...P),l.push(...M),u.push(o()*1e3,W,j,$)};for(const f of n){const P=Math.round((f.full?Math.round(5+f.h*.95):4)*Math.sqrt(p0.snow*p0.lushness)),M=[(o()-.5)*.07,(o()-.5)*.07],W=[(o()-.5)*.2,(o()-.5)*.2];for(let l0=0;l0<P;l0++){const O=(l0+.4)/P,i0=f.y+f.h*(.12+.86*O),X=f.r*Math.pow(1-O,.8)+.1,q=f.x+f.h*(M[0]*O+W[0]*O*O*O),s=f.z+f.h*(M[1]*O+W[1]*O*O*O),x=Math.round((f.full?Math.max(3,Math.round(3+X*4.2)):3)*Math.sqrt(p0.snow*p0.lushness)),g=o()*be,N=.35+.55*(1-O);for(let A=0;A<x;A++){const L=g+(A+o()*.5)/x*be,C=Math.cos(L),I=Math.sin(L);w([q+C*X*.55,i0-X*N*.45,s+I*X*.55],[C,-N,I],[C,-.25,I],0,X*(.85-.3*O),X*(1.35-.4*O)),w([q+C*X*.6,i0-X*N*.22+.06,s+I*X*.6],[C,-N*.7,I],[C*.6,1,I*.6],1,X*(.62+.3*O),X*(.95+.25*O))}}const j=f.x+f.h*(M[0]+W[0]),$=f.z+f.h*(M[1]+W[1]);w([j,f.y+f.h*.99,$],[W[0]*2,1,W[1]*2],[0,1,0],1,.2+f.h*.02,.45+f.h*.04)}const p=u.length/4,m=e0(o0(p,{aPos:[new Float32Array(a),3],aDir:[new Float32Array(r),3],aNrm:[new Float32Array(l),3],aData:[new Float32Array(u),4]}),t0(e,{head:J+"in vec3 aPos; in vec3 aDir; in vec3 aNrm; in vec4 aData;",body:`
      void makeDab(inout Dab d) {
        vec4 r = hash4(aData.x);
        vec3 P = aPos, Nn = normalize(aNrm);
        bool snow = aData.y > 0.5;
        // a breath of wind in the boughs
        P.xz += uWind.xy * gustAt(P.xz) * 0.035 * sin(uTime * (1.3 + r.x) + r.y * 30.0) * smoothstep(0.0, 4.0, P.y - heightAt(P.xz));
        float x = moonSoftAt(P, Nn);
        vec3 c, own;
        if (snow) {
          c = snowPaint(x, r.y, 0.7 * auroraOn(P.xz, Nn), 0.25 + 0.25 * r.z);
          own = vec3(0.95);
        } else {
          c = paint3(vec3(0.085, 0.2, 0.19), vec3(0.035, 0.085, 0.1), vec3(0.012, 0.03, 0.055), x * 0.8, r.y);
          c += vec3(0.0, 0.028, 0.02) * max(Nn.y + 0.4, 0.0) * uGlow.x;
          own = vec3(0.15, 0.2, 0.09);
        }
        c = lampOn(jitter(c, r.wzy, snow ? 0.25 : 0.4), own, P, Nn);
        d.pos = P;
        d.dir = aDir;
        d.nrm = Nn;
        d.size = aData.zw * (0.85 + 0.3 * r.x);
        d.c1 = hazed(c, P);
        d.c2 = hazed(c * (snow ? 1.25 : 1.5) + vec3(0.0, 0.006, 0.01), P);
        d.seed = aData.x;
        d.lift = snow ? 0.55 : 0.25;
        d.turnabout = snow ? 1.0 : 0.0;
      }`,uniforms:{uContain:{value:.78},uDryGain:{value:.35}},minPx:[3,6],maxPx:[100,210],cells:[0,8]}),3),y=new B0;y.add(t,m);const D=n.filter(f=>f.full&&Math.abs(f.x-v0(f.z))<40).map(f=>({x:f.x,y:f.y,z:f.z,r:f.r*.45})),V=n.filter(f=>f.full);function R(f,P,M){let W=null;const j=P.x*P.x+P.z*P.z;if(j<1e-6)return null;for(const $ of V){const l0=f.x-$.x,O=f.z-$.z;if(Math.abs(l0)>M+3||Math.abs(O)>M+3)continue;const i0=$.r*.8,X=2*(l0*P.x+O*P.z),q=l0*l0+O*O-i0*i0,s=X*X-4*j*q;if(s<=0||q<0)continue;const x=Math.max(0,(-X-Math.sqrt(s))/(2*j));if(x>=M||(-X+Math.sqrt(s))/(2*j)<0)continue;const g=(f.y+P.y*x-$.y)/$.h;g<0||g>.8||(W==null||x<W)&&(W=x)}return W}return{group:y,caster:b,colliders:D,block:R,counts:{trees:n.length,strokes:p}}}function st(e,{palettes:o,head:n="",light:i,origin:d=[0,0,0],seed:h=1,haze:z=!1,order:v=3}){const c=pe(h),t=Object.keys(o),b=q=>{const s=t.indexOf(q);if(s<0)throw new Error(`no palette ${q}`);return s},a=new k(...d),r={pos:[],nrm:[],pal:[],tone:[]},l={pos:[],nrm:[],dir:[],data:[],more:[]},u=new k,w=new k,p=new k,m=new k,y=new k,D=new k,V=new k,R=new k;function f(q,s,x,g,N,A,L=1,C=0){l.pos.push(q.x+a.x,q.y+a.y,q.z+a.z),l.nrm.push(s.x,s.y,s.z),l.dir.push(x.x,x.y,x.z),l.data.push(c()*1e3,g,N,b(A)),l.more.push(L,C)}function P(q,s,x,g,N,A,L,C){for(const[I,a0]of[[q,g],[s,N],[x,A]])r.pos.push(I.x+a.x,I.y+a.y,I.z+a.z),r.nrm.push(a0.x,a0.y,a0.z),r.pal.push(b(L)),r.tone.push(C)}function M(q,s,x,g,N,A,L,{grain:C=null,stroke:I=[.07,.2],density:a0=1,tone:T0=1,free:Y=!1,lift:w0=0}){m.subVectors(s,q),y.subVectors(x,q),D.crossVectors(m,y);const se=D.length()/2;D.normalize();const h0=new k().copy(C??m);h0.addScaledVector(D,-h0.dot(D)),h0.lengthSq()<1e-8&&h0.copy(m),h0.normalize();const M0=new k().crossVectors(D,h0),x0=new k().subVectors(y,m),ie=Math.max(Math.abs(m.dot(h0)),Math.abs(y.dot(h0)),Math.abs(x0.dot(h0))),W0=Math.max(Math.abs(m.dot(M0)),Math.abs(y.dot(M0)),Math.abs(x0.dot(M0)));Y||(I=[Math.max(.012,Math.min(I[0],W0*1.05)),Math.max(.02,Math.min(I[1],ie*1.05))]);const F0=new k().copy(q).add(s).add(x).divideScalar(3),q0=Y?0:.7*Math.min(1,Math.max(I[0]/Math.max(W0,1e-4),I[1]/Math.max(ie,1e-4))),D0=se/(I[0]*I[1])*2.6*a0*Math.sqrt(p0.lushness),E=Math.min(3e3,Math.floor(D0+c()));for(let K=0;K<E;K++){let F=c(),H=c();F+H>1&&(F=1-F,H=1-H),V.copy(q).addScaledVector(m,F).addScaledVector(y,H).lerp(F0,q0);const U=new k().copy(g).multiplyScalar(1-F-H).addScaledVector(N,F).addScaledVector(A,H).normalize();R.copy(C??m),R.addScaledVector(U,-R.dot(U)),R.lengthSq()<1e-6&&R.copy(m),R.normalize().addScaledVector(new k().crossVectors(U,R),(c()-.5)*.35),f(V,U,R,I[0]*(.8+.4*c()),I[1]*(.75+.5*c()),L,T0*(.88+.24*c()),w0*(.4+1.2*c()))}}function W(q,s,x,g={}){const N=q.index?q.toNonIndexed():q,A=N.attributes.position,L=N.attributes.normal,C=new Jt().getNormalMatrix(s);for(let I=0;I<A.count;I+=3){u.fromBufferAttribute(A,I).applyMatrix4(s),w.fromBufferAttribute(A,I+1).applyMatrix4(s),p.fromBufferAttribute(A,I+2).applyMatrix4(s);const a0=new k().crossVectors(m.subVectors(w,u),y.subVectors(p,u)).normalize(),T0=g.smooth?new k().fromBufferAttribute(L,I).applyMatrix3(C).normalize():a0,Y=g.smooth?new k().fromBufferAttribute(L,I+1).applyMatrix3(C).normalize():a0,w0=g.smooth?new k().fromBufferAttribute(L,I+2).applyMatrix3(C).normalize():a0;P(u,w,p,T0,Y,w0,x,g.tone??1),M(u.clone(),w.clone(),p.clone(),T0,Y,w0,x,g)}}const j=(q,s,x,g=0,N=[1,1,1])=>new f0().compose(new k(q,s,x),new Ne().setFromAxisAngle(new k(0,1,0),g),new k(...N));function $(q,s,x,g,N,A,L,C={}){const I=C.grain?new k(C.grain==="x"?1:0,C.grain==="y"?1:0,C.grain==="z"?1:0):null;I&&C.rotY&&I.applyAxisAngle(new k(0,1,0),C.rotY),W(new xe(g,N,A),j(q,s,x,C.rotY??0),L,{...C,grain:I})}function l0(q,s,x,g,N,A,L={}){W(new Ee(L.top??g,g,N,L.sides??9),j(q,s,x,0).multiply(L.turn??new f0),A,{smooth:!0,grain:L.grain??new k(0,1,0),...L})}function O(q,s,x,g,{grain:N="u",stroke:A=[.07,.2],density:L=1,rows:C=0,holes:I=[],tone:a0=1,detail:T0=!1}={}){q=new k(...q),s=new k(...s),x=new k(...x);const Y=new k().crossVectors(s,x).normalize(),w0=(E,K)=>new k().copy(q).addScaledVector(s,E).addScaledVector(x,K),se=(E,K)=>I.some(F=>E>F[0]&&E<F[1]&&K>F[2]&&K<F[3]),h0=[];let M0=0;for(const E of[...I].sort((K,F)=>K[0]-F[0]))E[0]>M0&&h0.push([M0,E[0],0,1]),E[2]>0&&h0.push([E[0],E[1],0,E[2]]),E[3]<1&&h0.push([E[0],E[1],E[3],1]),M0=E[1];M0<1&&h0.push([M0,1,0,1]);const x0=s.length(),ie=x.length();for(const[E,K,F,H]of h0){const U=w0(E,F),y0=w0(K,F),I0=w0(K,H),R0=w0(E,H);if(P(U,y0,I0,Y,Y,Y,g,a0),P(U,I0,R0,Y,Y,Y,g,a0),C)continue;const Ze={grain:N==="u"?s:x,stroke:A,density:L,tone:a0};M(U,y0,I0,Y,Y,Y,g,Ze),M(U,I0,R0,Y,Y,Y,g,Ze)}if(!C)return;const W0=s.clone().normalize(),F0=(E,K,F)=>E>.01&&E<.99&&!se(E,K)&&!se(E-F/2/x0,K)&&!se(E+F/2/x0,K),q0=Math.max(1,Math.round(ie/C)),D0=ie/q0;for(let E=0;E<q0;E++){const K=a0*(.78+.44*c());for(let F=0;F<2;F++)for(let H=-c()*A[1];H<x0;){const U=A[1]*(.7+.7*c()),y0=(H+U/2)/x0,I0=(E+.5+(F?(c()-.5)*.3:0))/q0;let R0=Math.min(U*1.15,x0);F0(y0,I0,R0)||(R0=U*.35),F0(y0,I0,R0)&&f(w0(y0,I0),Y,W0,D0*1.12,R0,g,K*(.9+.2*c()),F*.002),H+=U*.9}if(T0){for(let F=c()*A[1];F<x0;){const H=A[1]*(.35+.6*c()),U=(F+H/2)/x0,y0=(E+.66+.16*c())/q0;F0(U,y0,H)&&c()<.7&&f(w0(U,y0),Y,W0,D0*.16,H,g,K*1.3,.008),F+=H*(1.1+c())}for(let F=c()*1.6;F<x0;F+=.9+2.4*c()){const H=F/x0,U=(E+.3+.4*c())/q0;F0(H,U,.14)&&(f(w0(H,U),Y,W0,D0*.34,D0*.52,g,K*.5,.009),f(w0(H,U),Y,W0,D0*.14,D0*.2,g,K*.28,.011))}}if(E>0)for(let F=0;F<x0;){const H=A[1]*(.6+.6*c()),U=(F+H/2)/x0,y0=E/q0;F0(U,y0,H)&&c()<.85&&f(w0(U,y0),Y,W0,D0*.2,H,g,a0*.32,.006),F+=H*.95}}}function i0(q,s,x,g,N={}){u.set(...q),w.set(...s),p.set(...x);const A=new k().crossVectors(m.subVectors(w,u),y.subVectors(p,u)).normalize();P(u,w,p,A,A,A,g,N.tone??1),M(u.clone(),w.clone(),p.clone(),A,A,A,g,{...N,grain:N.grain?new k(...N.grain):null})}function X(){const q=(C,I)=>t.map(a0=>`vec3(${(o[a0][C]??o[a0][I]).map(T0=>T0.toFixed(3))})`).join(", "),s=t.length,x=`
      const vec3 PAL_L[${s}] = vec3[${s}](${q("l","l")});
      const vec3 PAL_M[${s}] = vec3[${s}](${q("m","l")});
      const vec3 PAL_S[${s}] = vec3[${s}](${q("s","l")});
      const vec3 PAL_O[${s}] = vec3[${s}](${q("own","l")});
      const float PAL_G[${s}] = float[${s}](${t.map(C=>o[C].glow===2?"2.0":o[C].glow?"1.0":"0.0").join(", ")});
      ${n}
      ${i}`,g=new ve;g.setAttribute("position",new ge(r.pos,3)),g.setAttribute("normal",new ge(r.nrm,3)),g.setAttribute("aPal",new ge(r.pal,1)),g.setAttribute("aTone",new ge(r.tone,1));const N=new m0(g,new oe({glslVersion:ae,uniforms:e,vertexShader:`
        in float aPal; in float aTone;
        out vec3 vWorld; out vec3 vN; out float vPal; out float vTone;
        void main() { vWorld = position; vN = normal; vPal = aPal; vTone = aTone; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,fragmentShader:`
        ${_0}
        ${x}
        in vec3 vWorld; in vec3 vN; in float vPal; in float vTone;
        layout(location = 0) out vec4 outC;
        void main() {
          float r = texture(tNoise, (vWorld.xz + vWorld.y) * 0.9).r;
          vec3 c = kitPaint(vWorld, normalize(vN), int(vPal + 0.5), vTone, r) * 0.82;
          outC = vec4(${z?"hazed(c, vWorld)":"c"}, 1.0);
        }`}));N.frustumCulled=!1;const A=e0(o0(l.data.length/4,{aPos:[new Float32Array(l.pos),3],aNrm:[new Float32Array(l.nrm),3],aDir:[new Float32Array(l.dir),3],aData:[new Float32Array(l.data),4],aMore:[new Float32Array(l.more),2]}),t0(e,{head:"in vec3 aPos; in vec3 aNrm; in vec3 aDir; in vec4 aData; in vec2 aMore;"+x,body:`
        void makeDab(inout Dab d) {
          vec3 Nn = normalize(aNrm);
          // seen from its outer side only
          if (dot(Nn, cameraPosition - aPos) < 0.0) { d.alive = 0.0; return; }
          vec4 r = hash4(aData.x);
          int k = int(aData.w + 0.5);
          vec3 c = kitPaint(aPos, Nn, k, aMore.x, r.y);
          float wild = PAL_G[k] > 0.5 ? 0.12 : 0.3;
          vec3 c1 = jitter(c, r.wzy, wild), c2 = c * 1.22 + vec3(0.012, 0.008, 0.004);
          d.pos = aPos;
          d.dir = aDir;
          d.size = aData.yz;
          d.c1 = ${z?"hazed(c1, aPos)":"c1"};
          d.c2 = ${z?"hazed(c2, aPos)":"c2"};
          d.seed = aData.x;
          d.turnabout = 1.0;
          d.lie = 1.0;
          d.nrm = Nn;
          d.height = 0.004 + aMore.y + 0.01 * r.z;
        }`,uniforms:{uContain:{value:.9},uDryGain:{value:.28}},minPx:[1.5,3],maxPx:[4e3,4e3],cells:[0,8]}),v),L=new B0;return L.add(N,A),{group:L,under:N,strokes:A,count:l.data.length/4}}return{stroke:f,add:W,box:$,round:l0,quad:O,tri:i0,place:j,build:X,rand:c}}const S=(e,o,n)=>new k(e,o,n);function go(e,o){const n=e.rand,i=(a,r,l,u,w,p,m)=>e.quad([a-l/2,w,r+u/2],[l,0,0],[0,0,-u],p,m),d=(a,r,l,u,w,p={})=>{const m=S(...r),y=S(...l),D=new f0().lookAt(m,y,S(.01,1,.02));D.setPosition(m.clone().add(y).multiplyScalar(.5)),a.add(new xe(u,u,m.distanceTo(y)),D,w,{grain:y.clone().sub(m).normalize(),stroke:[u*1.1,.16],...p})},h=(a,r,l,u,w,p={})=>e.add(new Q0(u,7,5),e.place(a,r,l),w,{smooth:!0,stroke:[u*.7,u*1.1],...p}),z=(a,r,l,u,w=.035)=>e.stroke(S(a,r,l),S(...u).normalize(),S(.2,1,.1),w*.55,w,"glint",1,.014),v=(a,r,l,u,w,p,m,y,D=1)=>e.stroke(S(a,r,l),u,w,p,m,y,D,.006),c=(a,r,l,u)=>i(a,r,l,u,.027,"umbra",{stroke:[.09,.24],density:1.7});c(1.2,.62,1.55,.92),c(1.2,1.42,.5,.36),c(.2,.98,.5,.36),c(-1.16,-1.05,.72,.6),c(1.95,-1.3,2,.2),c(.62,-1.33,.56,.16),c(-2.4,1.72,.2,1.2),c(-1.5,-1.62,.4,.34);{const a=S(.07,.029,1.72),r=S(1.1,0,0),l=S(1.6,0,-.62);for(const u of[0,1])for(const w of[0,1]){const p=a.clone().addScaledVector(r,u*.53).addScaledVector(l,w*.53);e.quad(p.toArray(),r.clone().multiplyScalar(.47).toArray(),l.clone().multiplyScalar(.47).toArray(),"moon",{grain:"v",stroke:[.1,.26],density:2.2})}}i(.9,.6,1.3,.24,.794,"crimson",{stroke:[.05,.14]}),i(.9,.735,1.3,.03,.796,"ochre",{stroke:[.025,.1]}),i(.9,.465,1.3,.03,.796,"ochre",{stroke:[.025,.1]}),h(1.11,.9,.7,.045,"crimson"),h(1.19,.9,.76,.045,"green"),h(1.16,.905,.66,.04,"crimson"),z(1.1,.94,.72,[-.6,.7,-.2],.025),z(1.18,.94,.76,[-.6,.7,-.2],.025),e.round(.5,.8,.33,.11,.012,"cream",{stroke:[.04,.07]}),e.box(.5,.835,.33,.09,.05,.06,"ochre",{stroke:[.03,.05],rotY:.5}),d(e,[.34,.8,.27],[.56,.8,.2],.012,"iron"),e.round(1.4,.89,.8,.06,.2,"cream",{top:.042,stroke:[.04,.08]});for(let a=0;a<7;a++){const r=a/7*Math.PI*2;e.stroke(S(1.4+Math.cos(r)*.058,.88,.8+Math.sin(r)*.058),S(Math.cos(r),0,Math.sin(r)),S(-Math.sin(r),0,Math.cos(r)),.018,.045,"blue",1,.006)}z(1.36,.93,.76,[-.7,.4,-.5]),z(1.29,.86,.4,[-.8,.4,-.2],.025);for(let a=0;a<16;a++)v(-2.598,1.21+.22*n(),-.55+1.1*n(),S(1,0,0),S(0,1,(n()-.5)*.5),.07,.17,"soot",.8+.5*n());e.round(-2.74,.62,0,.11,.16,"iron",{top:.14,stroke:[.05,.09]}),d(e,[-2.74,.72,0],[-2.74,1.19,0],.014,"iron"),z(-2.63,.66,.04,[1,.3,.2]),d(e,[-2.06,.09,-.86],[-2.5,1.02,-.74],.018,"iron"),d(e,[-2,.09,-.74],[-2.46,.95,-.68],.018,"iron"),e.box(-2.03,.1,-.74,.12,.02,.1,"iron",{stroke:[.04,.06]}),z(-2.14,.3,.74,[.4,.7,-.6]),z(-2.59,1.71,-.72,[1,.4,.2]),z(-2.62,1.67,-.48,[1,.4,.2],.025),z(-2.6,1.74,.28,[1,.4,-.2]),z(-2.93,1.67,-1.3,[1,.1,.3],.05),z(-2.93,1.47,-1.71,[1,.1,.3],.04);for(const a of[-.9,.9])o.box(a,2.44,0,.16,.16,4.8,"wood",{grain:"z",stroke:[.14,.6],tone:.72});const t=new f0().makeRotationX(Math.PI);for(const[a,r]of[[-1.5,"green"],[-1.12,"ochre"],[-.74,"green"],[1.9,"ochre"]])e.add(new we(.09,.34,6),e.place(-.9,2.14,a).multiply(t),r,{stroke:[.03,.1],grain:S(0,1,0),tone:.85}),d(e,[-.9,2.3,a],[-.9,2.37,a],.012,"wood");for(let a=0;a<6;a++)h(.9+(a%2?.035:-.035),2.3-a*.075,-1.6,.045,a%3?"cream":"ochre");d(e,[.9,2.36,.6],[.9,2.08,.6],.012,"iron"),e.round(.9,2.06,.6,.085,.03,"iron",{top:.03,stroke:[.04,.05]}),e.round(.9,1.985,.6,.045,.11,"flame",{stroke:[.03,.06]}),e.round(.9,1.92,.6,.06,.025,"iron",{stroke:[.04,.05]});const b=(a,r,l,u,w)=>{for(const[p,m]of[[0,0],[.5,0],[0,.5],[.5,.5]])for(const[y,D]of[[0,0],[1,0],[0,1],[1,1]])for(let V=0;V<(D?2:4);V++){const R=y?-1:1,f=D?-1:1,P=(.1+.8*n())*Math.PI/2,M=.05+.09*n(),W=Math.cos(P)*R,j=Math.sin(P)*f,$=S(...a).addScaledVector(r,(p+y*.5)*l+R*.035+W*M/2).add(S(0,(m+D*.5)*u+f*.03+j*M/2,0));e.stroke($,w,S(0,j,0).addScaledVector(r,W),.024,M,"frost",.7+.5*n(),.002)}};b([-.9,1,-2.385],S(1,0,0),1.2,.9,S(0,0,1)),b([-1.7,1,2.385],S(1,0,0),1.1,.9,S(0,0,-1)),b([2.985,1,.1],S(0,0,1),1.2,.9,S(-1,0,0)),e.round(-1.45,1.05,2.3,.055,.1,"crimson",{top:.07,stroke:[.04,.07]}),e.add(new we(.1,.24,6),e.place(-1.45,1.22,2.3),"green",{stroke:[.03,.09],grain:S(0,1,0)}),e.box(2.9,1.02,1.06,.14,.04,.2,"blue",{stroke:[.04,.1]}),e.box(2.9,1.06,1.05,.13,.035,.18,"crimson",{stroke:[.04,.1],rotY:.2});for(let a=1;a<5;a++)for(let r=-2.33;r<-1.37;r+=.085)e.stroke(S(.95+.28*a,.542,r),S(0,1,0),S(0,0,1),.012,.05,"cream",1,.004);for(let a=1;a<3;a++)for(let r=.98;r<2.34;r+=.085)e.stroke(S(r,.542,-2.36+.333*a),S(0,1,0),S(1,0,0),.012,.05,"cream",1,.004);e.box(2.42,.66,-1.62,.3,.1,.32,"teal",{stroke:[.06,.12],rotY:.3});for(let a=0;a<9;a++){const r=a/9*Math.PI*2;e.stroke(S(2.6+Math.cos(r)*.12,.688,-1.86+Math.sin(r)*.2),S(0,1,0),S(-Math.sin(r),0,Math.cos(r)),.02,.05,a%2?"crimson":"blue",1,.004)}e.box(2.88,1.6,-1.75,.2,.035,1,"wood",{grain:"z"}),["crimson","ochre","crimson","green","ochre"].forEach((a,r)=>{const l=-2.15+r*.2;e.round(2.88,1.69,l,.055,.14,a,{stroke:[.035,.07]}),e.round(2.88,1.77,l,.058,.025,"cream",{stroke:[.03,.05]}),z(2.83,1.71,l+.02,[-1,.3,.3],.03)});for(const a of[1.25,1.75])for(let r=0;r<9;r++)v(-2.6+n()*(a>1.5?.8:1.15),a+.1+.1*n(),-2.188,S(0,0,1),S(1,0,0),.012,.035,"ochre",1.3);["teal","cream","crimson","ochre"].forEach((a,r)=>e.round(-2.5+r*.27,1.13,-2.3,.04,.08,a,{stroke:[.03,.05]}));{const a=S(.98,-.2,0),r=S(.2,.98,0),l=S(0,0,1);for(const u of[1.33,1.71])for(const w of[1.33,1.61,1.89,2.17])for(let p=0;p<9;p++){const m=p/9*Math.PI*2,y=S(-2.69,u,w).addScaledVector(a,.016);e.stroke(y.addScaledVector(r,Math.sin(m)*.085).addScaledVector(l,Math.cos(m)*.085),a,r.clone().multiplyScalar(Math.cos(m)).addScaledVector(l,-Math.sin(m)),.016,.034,"blue",1,.004)}}for(const a of[-1.6,-.95,-.3])for(const[r,l,u]of[[.2,.058,"ochre"],[.1,.062,"blue"]])e.quad([a,l,.1+r],[r,0,-r],[-r,0,-r],u,{stroke:[.05,.1]});for(let a=-.68;a<.9;a+=.055)e.stroke(S(.25,.031,a),S(0,1,0),S(1,0,(n()-.5)*.4),.018,.1,"cream",.8+.3*n(),.002);i(1.75,2.05,.9,.5,.03,"ochre",{stroke:[.05,.14],tone:.8}),i(1.75,2.17,.9,.05,.034,"crimson",{stroke:[.03,.1]}),i(1.75,1.93,.9,.05,.034,"crimson",{stroke:[.03,.1]}),i(2.6,1.85,.6,.5,.028,"teal",{stroke:[.06,.14],tone:.55,density:.7});for(const a of[1.78,1.94])e.box(2.62,.14,a,.1,.26,.11,"soot",{stroke:[.05,.1],tone:1.6}),e.box(2.56,.05,a,.22,.08,.11,"soot",{stroke:[.05,.1],tone:1.6});d(e,[2.8,.03,2.12],[2.9,1.95,2.3],.07,"crimson",{stroke:[.05,.3]}),d(e,[2.68,.03,2.2],[2.8,1.92,2.32],.07,"crimson",{stroke:[.05,.3]}),d(e,[2.58,.03,2.28],[2.62,1.5,2.34],.02,"wood");for(const a of[-.22,.14]){e.add(new bt(.16,.016,4,12),e.place(a,1.5,2.36,0,[.62,1.5,1]),"wood",{stroke:[.02,.08]});for(const r of[-.08,.02,.12])d(e,[a-.09,1.5+r,2.36],[a+.09,1.5+r,2.36],.01,"cream")}e.box(-1.45,.475,-1,.44,.05,.44,"teal",{stroke:[.06,.12]});{const a=S(-1,0,0),r=S(0,1,0),l=2.95;e.box(2.975,1.5,-.6,.03,.54,.68,"wood",{tone:.65}),e.quad([2.957,1.27,-.9],[0,0,.6],[0,.46,0],"ochre",{stroke:[.05,.09],tone:.95});for(let u=0;u<9;u++)v(l,1.29+.05*n(),-.88+.56*n(),a,S(0,.1,1),.03,.09,"fur",.7+.5*n());for(const u of[-.84,-.71,-.47,-.38])v(l,1.5,u,a,r,.022+.012*n(),.34,"soot",1.4);for(let u=0;u<16;u++)v(l,1.56+.14*n(),-.88+.56*n(),a,S(0,n()-.5,1),.04,.07,u%3?"crimson":"fur",.9+.3*n());v(l-.002,1.5,-.6,a,S(0,1,.5),.018,.2,"glint",.75),v(l-.003,1.365,-.6,a,r,.026,.06,"blue",1.2),v(l-.004,1.402,-.6,a,S(0,0,1),.012,.036,"glint",.9)}}const A0=(e,o,n)=>new k(e,o,n),yo=.654,it=e=>4.25-yo*Math.abs(e),Ie=(e,o)=>.22+.12*B(e*.8+3,o*.9)+.05*B(e*2.3,o*2.1+5)+.07*Math.exp(-((o/.5)**2));function bo(e){const{rand:o}=e,n={grain:"v",stroke:[.14,.6]};e.quad([-3.55,2.138,3],[0,1.962,-3],[7.1,0,0],"frame",n),e.quad([3.55,2.138,-3],[0,1.962,3],[-7.1,0,0],"frame",n),e.quad([-3.55,2.138,3],[7.1,0,0],[0,.15,0],"frame",{stroke:[.12,.6]}),e.quad([3.55,2.138,-3],[-7.1,0,0],[0,.15,0],"frame",{stroke:[.12,.6]});const i={stroke:[.12,.6]};e.quad([-3.55,2.138,3],[0,.15,0],[0,1.962,-3],"frame",{...i,grain:"v"}),e.quad([-3.55,2.138,-3],[0,1.962,3],[0,.15,0],"frame",i),e.quad([3.55,2.138,3],[0,1.962,-3],[0,.15,0],"frame",i),e.quad([3.55,2.138,-3],[0,.15,0],[0,1.962,3],"frame",{...i,grain:"v"});const d=[-3.58,-3.68,-3.48],h=[.04,.6,1];for(let t=-3.2;t<3.21;t+=.4)d.push(t),h.push(1);d.push(3.48,3.68,3.58),h.push(1,.6,.04);const z=[2.86,2.5,2.14,1.78,1.42,1.06,.7,.35,0],v=d.length,c=3+z.length;for(const t of[1,-1]){const b=new Float32Array(v*c*3);for(let m=0;m<c;m++)for(let y=0;y<v;y++){const D=d[y],V=h[y],R=.05*B(D*1.1,7.3+t);let f,P;m===0?(f=3.03,P=2.25):m===1?(f=3.13+R,P=2.25+.1*V):m===2?(f=3.09+R,P=2.25+.25*V):(f=z[m-3],P=it(f)+Ie(D,f*t)*V),b.set([D,P,f*t],(y+m*v)*3)}const a=[],r=[];for(let m=0;m<c-1;m++)for(let y=0;y<v-1;y++){const D=y+m*v,V=D+1,R=V+v,f=D+v;(m<2?a:r).push(...t>0?[D,V,R,D,R,f]:[D,R,V,D,f,R])}const l=new ve;l.setAttribute("position",new Be(b,3)),l.setIndex([...a,...r]),l.computeVertexNormals();const u=m=>{const y=new ve;return y.setAttribute("position",l.attributes.position),y.setAttribute("normal",l.attributes.normal),y.setIndex(m),y},w=new f0;e.add(u(r),w,"snow",{smooth:!0,free:!0,lift:.02,grain:A0(0,-.55,t*.84),stroke:[.3,.62],density:2.1}),e.add(u(a),w,"snow",{smooth:!0,grain:A0(1,0,0),stroke:[.15,.32],density:1.7});const p=A0(0,.84,t*.55);for(let m=0;m<260;m++){const y=-3.3+6.6*o(),D=(.15+2.6*o())*t,V=Ie(y,D)-.22,R=A0(y,it(D)+Ie(y,D)+.05,D),f=A0(1,(o()-.5)*.3,(o()-.5)*.5);V>.05?e.stroke(R,p,f,.07,.24+.2*o(),"ice",1,.01):V<-.06&&m%2&&e.stroke(R,p,A0(.3,-.55,t*.84),.2,.45+.3*o(),"snow",.72,.01)}for(let m=0;m<26;m++){const y=-3.4+6.8*o(),D=.14+.45*o()*o();e.stroke(A0(y,2.26-D/2,t*3.07),A0(0,0,t),A0(0,1,0),.045,D,"ice",1,.01)}}}const n0=(e,o,n)=>new k(e,o,n);function zo(e){const o=[Z.x,Z.y,Z.z],n=(s,x,g)=>n0(Z.x+s,Z.y+x,Z.z+g),i=n(-2.4,.6,0),d=n(.6,1.03,.5);e.uFire={value:new ee(i.x,i.y,i.z,1)},e.uCandle={value:new ee(d.x,d.y,d.z,.5)},e.uPane={value:n(-.3,1.45,-2.4)},e.uWarm.value[0].set(...n(-1.15,1.3,2.75).toArray(),.75),e.uWarm.value[1].set(...n(1.75,1.1,2.75).toArray(),1.1),e.uWarm.value[2].set(...n(-.3,1.3,-2.75).toArray(),-.7),e.uRoom.value.set(Z.x,Z.z,3.15,2.55);const h=st(e,{origin:o,seed:811,haze:!0,order:3,head:J,palettes:{log:{l:[.2,.19,.2],m:[.085,.075,.09],s:[.028,.026,.045],own:[.55,.36,.2]},snow:{l:[.42,.6,.74],own:[.95,.95,.95]},stone:{l:[.22,.26,.3],m:[.09,.11,.14],s:[.03,.04,.06],own:[.5,.45,.4]},frame:{l:[.13,.12,.13],m:[.06,.055,.065],s:[.022,.02,.035],own:[.4,.26,.15]},door:{l:[.2,.17,.17],m:[.09,.075,.08],s:[.03,.026,.04],own:[.62,.36,.18]},ice:{l:[.5,.75,.85],m:[.25,.45,.6],s:[.1,.2,.35],own:[1,.9,.7]},pane:{l:[1,.7,.28],glow:!0}},light:`
      vec3 kitPaint(vec3 P, vec3 Nn, int k, float tone, float r) {
        float x = moonOn(P, Nn);
        // snow is never one white: it is packed here and crusted there, and a stroke of it may be laid darker
        vec3 c = k == 1 ? snowPaint(x, r, 0.7 * auroraOn(P.xz, Nn), 0.15 + 0.6 * texture(tNoise, P.xz / 2.7 + P.y * 0.3).r) * mix(1.0, tone, 0.75) : paint3(PAL_L[k], PAL_M[k], PAL_S[k], x, r) * tone;
        c = lampOn(c, PAL_O[k], P, Nn);
        vec3 lit = PAL_L[k] * tone * (0.82 + 0.18 * sin(uTime * 6.0 + P.x * 7.0 + P.y * 5.0));
        return PAL_G[k] > 0.5 ? lit : c;
      }`}),z={rows:.27,stroke:[.27,1.1],detail:!0};h.quad([-3.2,0,2.6],[6.4,0,0],[0,2.4,0],"log",{...z,holes:[[.234,.406,.417,.792],[.695,.852,0,.833]]}),h.quad([3.2,0,-2.6],[-6.4,0,0],[0,2.4,0],"log",{...z,holes:[[.453,.641,.417,.792]]}),h.quad([-3.2,0,-2.6],[0,0,5.2],[0,2.4,0],"log",z),h.quad([3.2,0,2.6],[0,0,-5.2],[0,2.4,0],"log",{...z,holes:[[.25,.481,.417,.792]]}),h.quad([3.16,1,1.3],[0,0,-1.2],[0,.9,0],"pane",{stroke:[.14,.22],density:1.3}),h.box(3.21,1.45,.7,.05,.9,.045,"frame"),h.box(3.21,1.45,.7,.05,.045,1.2,"frame"),h.box(3.21,.97,.7,.12,.07,1.34,"frame"),h.box(3.21,1.93,.7,.1,.07,1.34,"frame"),h.box(3.21,1.45,1.335,.1,.96,.07,"frame"),h.box(3.21,1.45,.065,.1,.96,.07,"frame"),h.box(3.3,2,.7,.2,.09,1.4,"snow",{stroke:[.1,.3]}),h.tri([-3.2,2.4,-2.6],[-3.2,2.4,2.6],[-3.2,4.1,0],"log",{stroke:[.24,.8],grain:[0,0,1]}),h.tri([3.2,2.4,2.6],[3.2,2.4,-2.6],[3.2,4.1,0],"log",{stroke:[.24,.8],grain:[0,0,1]}),bo(h),h.box(-3.65,2.45,0,.9,4.9,1,"stone",{stroke:[.17,.26]}),h.box(-3.65,4.99,0,1.02,.18,1.12,"snow",{stroke:[.2,.4]});for(const[s,x,g]of[[-1.7,2.56,1],[.3,-2.56,-1]]){h.quad([s,1,x],[1.1*g,0,0],[0,.9,0],"pane",{stroke:[.14,.22],density:1.3});const N=s+.55*g,A=x+.05*g;h.box(N,1.45,A,.045,.9,.05,"frame"),h.box(N,1.45,A,1.1,.045,.05,"frame"),h.box(N,.97,A,1.24,.07,.12,"frame"),h.box(N,1.93,A,1.24,.07,.1,"frame"),h.box(s-.035*g,1.45,A,.07,.96,.1,"frame"),h.box(s+1.135*g,1.45,A,.07,.96,.1,"frame"),h.box(N,2,x+.1*g,1.3,.09,.2,"snow",{stroke:[.1,.3]})}h.box(1.2,1,2.62,.1,2,.14,"frame"),h.box(2.3,1,2.62,.1,2,.14,"frame"),h.box(1.75,2.05,2.62,1.2,.1,.14,"frame"),h.box(2.42,1,3.12,.07,1.96,1,"door",{grain:"y",stroke:[.16,.7]}),h.box(1.75,.03,3,1.5,.06,.7,"stone",{stroke:[.16,.3]}),h.box(-2.6,.45,2.85,1.1,.9,.45,"door",{stroke:[.13,.16],density:1.4}),h.box(-2.6,.95,2.87,1.2,.14,.55,"snow",{stroke:[.2,.4]}),h.box(-.3,1.04,-2.68,1.24,.09,.15,"snow",{stroke:[.1,.3]}),h.box(-1.15,1.04,2.68,1.24,.09,.15,"snow",{stroke:[.1,.3]}),h.box(3.28,1.04,.7,.15,.09,1.3,"snow",{stroke:[.1,.3]});const v=h.build(),c=s=>st(e,{origin:o,seed:s,order:3,head:J,palettes:{wall:{l:[.8,.46,.2],m:[.42,.2,.11],s:[.13,.062,.065]},floor:{l:[.72,.43,.2],m:[.37,.2,.11],s:[.11,.06,.06]},stone:{l:[.74,.62,.5],m:[.38,.3,.27],s:[.12,.1,.12]},soot:{l:[.2,.1,.07],m:[.08,.045,.04],s:[.03,.02,.03]},wood:{l:[.62,.35,.16],m:[.31,.16,.09],s:[.09,.05,.05]},iron:{l:[.32,.27,.26],m:[.12,.1,.12],s:[.04,.035,.05]},crimson:{l:[.86,.17,.12],m:[.5,.07,.09],s:[.18,.03,.07]},ochre:{l:[.96,.7,.25],m:[.6,.4,.14],s:[.2,.13,.08]},teal:{l:[.2,.56,.55],m:[.1,.3,.34],s:[.04,.11,.16]},blue:{l:[.28,.4,.76],m:[.14,.2,.45],s:[.05,.07,.2]},green:{l:[.32,.6,.3],m:[.14,.32,.17],s:[.05,.12,.09]},cream:{l:[.98,.9,.72],m:[.66,.56,.45],s:[.24,.2,.22]},fur:{l:[.92,.56,.24],m:[.52,.28,.14],s:[.17,.09,.07]},ember:{l:[1,.42,.07],glow:!0},flame:{l:[1,.86,.5],glow:!0},umbra:{l:[.26,.13,.1],m:[.13,.065,.065],s:[.05,.028,.045]},glint:{l:[1,.93,.7],glow:2},frost:{l:[.5,.72,.82],glow:2},moon:{l:[.36,.44,.46],glow:2}},light:`
      uniform vec4 uFire; uniform vec4 uCandle; uniform vec3 uPane;
      // How lit a spot of the room is: by the fire, the candle, and the lantern he brings in.
      float roomLight(vec3 P, vec3 Nn) {
        vec3 to = uFire.xyz - P;
        float d2 = dot(to, to);
        float f = uFire.w * clamp(dot(Nn, to) * inversesqrt(d2 + 1e-4) * 0.75 + 0.38, 0.0, 1.0) / (0.5 + d2 * 0.17);
        to = uCandle.xyz - P; d2 = dot(to, to);
        f += uCandle.w * clamp(dot(Nn, to) * inversesqrt(d2 + 1e-4) * 0.7 + 0.4, 0.0, 1.0) / (0.2 + d2 * 1.2);
        return clamp(0.06 + f + lampAt(P, Nn) * 0.7, 0.0, 1.0);
      }
      vec3 kitPaint(vec3 P, vec3 Nn, int k, float tone, float r) {
        vec3 lit = PAL_L[k] * tone * (PAL_G[k] > 1.5 ? 1.0 : 0.8 + 0.2 * sin(uTime * 9.0 + P.z * 23.0 + P.y * 17.0));
        float x = roomLight(P, Nn);
        vec3 c = paint3(PAL_L[k], PAL_M[k], PAL_S[k], x, r) * tone;
        // the night comes in at the north window, green and cool, where the fire does not reach
        vec3 to = uPane - P;
        float night = clamp(dot(Nn, to) * 0.5 + 0.5, 0.0, 1.0) / (1.0 + dot(to, to) * 0.5);
        c += vec3(0.01, 0.085, 0.07) * night * (1.0 - x) * uGlow.x;
        return PAL_G[k] > 0.5 ? lit : c;
      }`}),t=c(4127),b=c(77),a={rows:.2,stroke:[.2,1.2],detail:!0},r={rows:.27,stroke:[.27,1.1],detail:!0};t.quad([-3,.02,2.4],[6,0,0],[0,0,-4.8],"floor",a),t.quad([-3,0,-2.4],[6,0,0],[0,2.4,0],"wall",{...r,holes:[[.35,.55,.417,.792]]}),t.quad([3,0,2.4],[-6,0,0],[0,2.4,0],"wall",{...r,holes:[[.125,.292,0,.833],[.6,.783,.417,.792]]}),t.quad([-3,0,2.4],[0,0,-4.8],[0,2.4,0],"wall",r),t.quad([3,0,-2.4],[0,0,4.8],[0,2.4,0],"wall",{...r,holes:[[.521,.771,.417,.792]]}),t.box(2.96,1.45,.7,.05,.9,.04,"wood"),t.box(2.96,1.45,.7,.05,.04,1.2,"wood"),t.box(2.92,.97,.7,.2,.06,1.36,"wood",{grain:"z"}),t.box(2.96,1.93,.7,.08,.07,1.32,"wood"),t.box(2.96,1.45,.07,.08,.96,.07,"wood"),t.box(2.96,1.45,1.33,.08,.96,.07,"wood"),t.box(2.91,2.04,.7,.035,.035,1.9,"iron");for(const s of[-.26,1.3])t.quad([2.94,.86,s],[0,0,.36],[0,1.17,0],"crimson",{grain:"v",stroke:[.06,.4]});t.round(2.88,1.07,.38,.022,.14,"cream",{stroke:[.03,.06]}),t.stroke(n0(2.88,1.19,.38),n0(-.9,.2,.3).normalize(),n0(0,1,0),.045,.09,"flame",1,.01),t.tri([-3,2.4,2.4],[-3,2.4,-2.4],[-3,3.95,0],"wall",{stroke:[.24,.8],grain:[0,0,1]}),t.tri([3,2.4,-2.4],[3,2.4,2.4],[3,3.95,0],"wall",{stroke:[.24,.8],grain:[0,0,1]}),b.quad([3,2.4,2.4],[-6,0,0],[0,1.55,-2.4],"wood",{...a,tone:.7}),b.quad([-3,2.4,-2.4],[6,0,0],[0,1.55,2.4],"wood",{...a,tone:.7});const l={stroke:[.15,.22]};t.box(-2.8,.6,-.78,.4,1.2,.34,"stone",l),t.box(-2.8,.6,.78,.4,1.2,.34,"stone",l),t.box(-2.8,1.36,0,.4,.32,1.9,"stone",l),t.box(-2.86,2,0,.28,.96,1.5,"stone",l),t.box(-2.5,.04,0,1,.08,2,"stone",{stroke:[.2,.3]}),t.quad([-2.97,.08,.61],[0,0,-1.22],[0,1.12,0],"soot",{stroke:[.14,.24]});const u=new f0().makeRotationX(Math.PI/2);t.round(-2.74,.17,-.05,.065,.62,"soot",{turn:u,grain:n0(0,0,1),stroke:[.06,.2]}),t.round(-2.66,.2,.08,.055,.55,"ember",{turn:new f0().makeRotationX(Math.PI/2).premultiply(new f0().makeRotationY(.5)),grain:n0(0,0,1),stroke:[.05,.12]}),t.box(-2.7,.1,0,.34,.04,.6,"ember",{stroke:[.05,.08],density:1.5}),t.box(-2.68,1.55,0,.6,.06,2.06,"wood",{grain:"z",stroke:[.1,.5]}),t.round(-2.66,1.67,-.72,.075,.18,"teal",{stroke:[.05,.1]}),t.round(-2.68,1.65,-.48,.055,.14,"ochre",{stroke:[.04,.08]}),t.round(-2.66,1.7,.28,.06,.24,"blue",{stroke:[.04,.1],top:.03}),t.round(-2.66,1.68,.7,.024,.2,"cream",{stroke:[.03,.08]}),t.stroke(n0(-2.66,1.83,.7),n0(1,0,0),n0(0,1,0),.05,.1,"flame",1,.01),t.add(new Q0(.15,9,7),t.place(-2.22,.22,.78,0,[1,.85,1]),"iron",{smooth:!0,stroke:[.06,.1]}),t.round(-2.22,.37,.78,.05,.04,"iron",{stroke:[.04,.05]});for(let s=0;s<9;s++){const x=s<4?0:s<7?1:2,g=s<4?s:s<7?s-4:s-7;t.round(-2.72,.09+x*.15,-1.3-g*.17-x*.085,.078,.5,s%3?"wood":"ochre",{turn:new f0().makeRotationZ(Math.PI/2),grain:n0(1,0,0),stroke:[.06,.2],tone:.8+.3*t.rand()})}t.round(-2.955,1.6,-1.35,.15,.03,"iron",{turn:new f0().makeRotationZ(Math.PI/2),stroke:[.05,.1]}),t.round(-2.955,1.42,-1.75,.11,.03,"iron",{turn:new f0().makeRotationZ(Math.PI/2),stroke:[.05,.1]});const w=(s,x,g,N,A,L,C)=>t.quad([s-g/2,A,x+N/2],[g,0,0],[0,0,-N],L,C),p={stroke:[.06,.15]};w(-.95,.1,2.3,1.6,.03,"ochre",p),w(-.95,.1,2.1,1.4,.036,"teal",p),w(-.95,.1,1.86,1.16,.042,"crimson",p),w(-.95,.1,.8,.44,.048,"ochre",p),w(-.95,.1,.5,.2,.054,"blue",p),t.add(new Q0(1,10,7),t.place(-1.55,.16,.42,.5,[.3,.13,.2]),"fur",{smooth:!0,stroke:[.05,.1],grain:n0(1,0,.4)}),t.add(new Q0(.085,8,6),t.place(-1.33,.17,.57),"fur",{smooth:!0,stroke:[.04,.06]});for(const s of[-.045,.045])t.add(new we(.03,.06,5),t.place(-1.32,.26,.57+s),"fur",{stroke:[.02,.04]});t.box(-1.45,.42,-1,.5,.06,.5,"wood",{grain:"x"}),t.box(-1.2,.83,-1,.06,.82,.5,"wood",{grain:"y"});for(const[s,x]of[[-.21,-.21],[-.21,.21],[.21,-.21],[.21,.21]])t.box(-1.45+s,.2,-1+x,.05,.4,.05,"wood",{grain:"y"});t.box(-1.2,1,-1,.1,.5,.54,"crimson",{stroke:[.07,.16]}),t.box(-1.2,.86,-1,.105,.07,.545,"ochre",{stroke:[.05,.12]}),t.box(.9,.76,.6,1.3,.06,.8,"wood",{grain:"x",stroke:[.1,.5]});for(const[s,x]of[[-.57,-.32],[-.57,.32],[.57,-.32],[.57,.32]])t.box(.9+s,.365,.6+x,.07,.73,.07,"wood",{grain:"y"});t.round(.6,.89,.5,.024,.2,"cream",{stroke:[.03,.08]}),t.stroke(n0(.6,1.04,.5),n0(.6,.3,.7).normalize(),n0(0,1,0),.05,.1,"flame",1,.01),t.round(1.15,.825,.72,.13,.07,"teal",{top:.15,stroke:[.05,.09]}),t.box(.95,.845,.38,.28,.11,.15,"ochre",{stroke:[.05,.09],rotY:.4}),t.round(1.32,.84,.42,.045,.1,"crimson",{stroke:[.03,.06]}),w(.47,.82,.17,.24,.795,"cream",{stroke:[.04,.08]}),w(.66,.82,.17,.24,.797,"cream",{stroke:[.04,.08],tone:.9}),t.round(.95,.225,1.38,.17,.45,"wood",{stroke:[.07,.2]}),t.round(-.05,.225,.95,.17,.45,"wood",{stroke:[.07,.2]}),t.box(1.95,.26,-1.86,2,.52,1,"wood",{grain:"x",stroke:[.1,.5]}),t.box(2.94,.62,-1.86,.08,1.24,1,"wood",{grain:"z"}),t.box(2.6,.61,-1.86,.5,.15,.76,"cream",{stroke:[.08,.16]});const m=["crimson","ochre","teal","cream","blue","green","crimson","blue","ochre","green","cream","teal","ochre","crimson","blue"];for(let s=0;s<5;s++){for(let x=0;x<3;x++)w(1.09+s*.28,-2.19+x*.333,.28,.333,.535+.002*((s+x)%2),m[s*3+x],{stroke:[.06,.12]});t.quad([.95+s*.28,.2,-1.355],[.28,0,0],[0,.335,0],m[(s*3+7)%15],{stroke:[.06,.12]})}for(const s of[1.25,1.75]){t.box(-1.97,s,-2.28,1.46,.04,.22,"wood",{grain:"x"});const x=["crimson","blue","green","ochre","cream","teal"];for(let g=-2.64,N=0;g<(s>1.5?-1.75:-1.4);N++){const A=.045+.035*t.rand(),L=.2+.09*t.rand();t.box(g+A/2,s+.02+L/2,-2.27,A,L,.16,x[Math.floor(t.rand()*6)],{grain:"y",stroke:[.04,.12]}),g+=A+.004}}t.round(-1.55,1.87,-2.27,.07,.2,"teal",{stroke:[.04,.09]}),t.round(-1.37,1.84,-2.27,.055,.14,"ochre",{stroke:[.04,.08]});for(const[s,x,g]of[[-.3,-2.36,1],[-1.15,2.36,-1]]){t.box(s,1.45,x,.04,.9,.05,"wood"),t.box(s,1.45,x,1.2,.04,.05,"wood"),t.box(s,.97,x+.04*g,1.36,.06,.2,"wood",{grain:"x"}),t.box(s,1.93,x,1.32,.07,.08,"wood"),t.box(s-.63,1.45,x,.07,.96,.08,"wood"),t.box(s+.63,1.45,x,.07,.96,.08,"wood"),t.box(s,2.04,x+.05*g,1.9,.035,.035,"iron");for(const N of[-1,1]){const A=Math.min(s+N*.6,s+N*.96),L=g>0?A:A+.36;t.quad([L,.86,x+.06*g],[.36*g,0,0],[0,1.17,0],"crimson",{grain:"v",stroke:[.06,.4]})}}for(const s of[-.72,.1])t.round(s,1.07,-2.26,.022,.14,"cream",{stroke:[.03,.06]}),t.stroke(n0(s,1.19,-2.26),n0(.3,.2,.9).normalize(),n0(0,1,0),.045,.09,"flame",1,.01);t.box(-2.74,.45,1.75,.5,.9,1.15,"wood",{grain:"z",stroke:[.1,.4]}),t.box(-2.86,1.4,1.75,.26,1,1.15,"wood",{grain:"y",stroke:[.1,.4],tone:.8});for(const s of[1.18,1.56]){t.box(-2.72,s,1.75,.3,.035,1.12,"wood",{grain:"z"});for(const x of[1.33,1.61,1.89,2.17])t.round(-2.69,s+.15,x,.115,.025,t.rand()<.3?"teal":"cream",{turn:new f0().makeRotationZ(Math.PI/2-.2),stroke:[.05,.08]})}t.round(-2.76,2,1.4,.08,.2,"green",{stroke:[.04,.09]}),t.round(-2.76,1.97,1.72,.065,.14,"crimson",{stroke:[.04,.08]}),t.round(-2.76,2.02,2.05,.07,.24,"ochre",{stroke:[.04,.1],top:.035}),t.round(-2.71,2.05,0,.19,.03,"cream",{turn:new f0().makeRotationZ(Math.PI/2),stroke:[.05,.08]}),t.round(-2.715,2.05,0,.215,.022,"wood",{turn:new f0().makeRotationZ(Math.PI/2),stroke:[.03,.08],tone:.7});for(const[s,x]of[[-.95,"green"],[.93,"ochre"],[1.02,"green"]])t.add(new we(.07,.3,6),t.place(-2.5,1.36,s).multiply(new f0().makeRotationX(Math.PI)),x,{stroke:[.03,.1],grain:n0(0,1,0)});const y=(s,x,g,N,A,L)=>{t.box(s,x,-2.375,g,N,.03,"wood",{tone:.75}),t.quad([s-g/2+.04,x-N/2+.04,-2.355],[g-.08,0,0],[0,N-.08,0],A,{stroke:[.04,.08]}),t.quad([s-g/4,x-N/4,-2.35],[g/2,0,0],[0,N/3,0],L,{stroke:[.04,.07]})};y(1.35,1.72,.5,.4,"blue","cream"),y(1.95,1.8,.34,.44,"ochre","crimson"),t.box(2.55,1.86,-2.36,.5,.05,.05,"wood"),t.quad([2.36,1.02,-2.33],[.2,0,0],[0,.84,0],"blue",{grain:"v",stroke:[.07,.3]}),t.quad([2.62,1.2,-2.33],[.12,0,0],[0,.66,0],"crimson",{grain:"v",stroke:[.05,.25]}),t.box(.62,.24,-1.86,.5,.48,.9,"teal",{grain:"z",stroke:[.08,.3]}),t.box(.62,.5,-1.86,.54,.05,.94,"wood",{grain:"z"}),t.box(.62,.57,-1.8,.4,.1,.5,"ochre",{stroke:[.06,.14]}),t.box(.62,.65,-1.8,.36,.06,.46,"crimson",{stroke:[.06,.14]}),w(1.9,-.95,1.5,.62,.03,"blue",p),w(1.9,-.95,1.3,.42,.036,"cream",p),w(1.9,-.95,1.1,.24,.042,"blue",p),t.round(-1.75,.13,-1.55,.2,.26,"ochre",{top:.24,stroke:[.05,.1],tone:.8});for(const[s,x,g]of[[-.07,.03,"crimson"],[.08,-.04,"cream"],[0,.09,"teal"]])t.add(new Q0(.085,7,5),t.place(-1.75+s,.3,-1.55+x),g,{smooth:!0,stroke:[.04,.06]});go(t,b);const D=t.build();v.group.add(b.build().group);const V=e0(o0(58),t0(e,{head:"uniform vec4 uFire;",body:`
      void makeDab(inout Dab d) {
        float id = float(gl_InstanceID);
        vec4 r = hash4(id * 5.3 + 1.0);
        float life = fract(r.x + uTime * (0.8 + 0.7 * r.y));
        vec3 P = uFire.xyz + vec3(-0.3 + (r.z - 0.5) * 0.12, -0.42 + life * 0.72, (r.w - 0.5) * 0.66 * (1.0 - life * 0.65));
        P.z += sin(uTime * 6.0 + r.y * 30.0) * 0.05 * life;
        d.pos = P;
        d.dir = vec3(0.0, 1.0, 0.35 * sin(uTime * 5.0 + r.z * 20.0));
        d.size = vec2(0.15, 0.36) * (1.0 - life * 0.72);
        d.c1 = mix(vec3(1.0, 0.82, 0.4), vec3(1.0, 0.3, 0.04), life) * (1.0 - life) * 0.55 * uFire.w;
        if (id > 39.5) {
          // sparks: they go up with the draught, and a few come out into the room
          life = fract(r.x + uTime * (0.22 + 0.2 * r.y));
          d.pos = uFire.xyz + vec3(-0.3 + life * 0.5 * r.z + 0.04 * sin(uTime * 3.0 + r.w * 40.0), -0.3 + life * (0.5 + 0.6 * r.w), (r.w - 0.5) * 0.5 + 0.06 * sin(uTime * 2.3 + r.z * 40.0));
          d.size = vec2(0.02, 0.035);
          d.c1 = vec3(1.0, 0.6, 0.2) * (1.0 - life) * 0.9;
        }
        d.c2 = d.c1 * 1.3;
        d.seed = id;
        d.lift = 0.0;
      }`,uniforms:{uImpasto:{value:.25},uDryGain:{value:.15},uEmissive:{value:1}},minPx:[3,5],maxPx:[300,600],cells:[0,6],depthWrite:!1}),21);V.material.transparent=!0,V.material.blending=J0,V.material.alphaToCoverage=!1;const R=n(-3.65,5.15,0),f=e0(o0(54),t0(e,{head:J,body:`
      void makeDab(inout Dab d) {
        float id = float(gl_InstanceID);
        vec4 r = hash4(id * 3.1 + 9.0);
        float life = fract(r.x + uTime * (0.07 + 0.05 * r.y));
        vec3 P = vec3(${R.x.toFixed(2)}, ${R.y.toFixed(2)}, ${R.z.toFixed(2)});
        P.y += life * (5.0 + 3.0 * r.z);
        P.xz += uWind.xy * life * life * (7.0 + 5.0 * r.w) + vec2(sin(uTime * 0.6 + r.z * 20.0), cos(uTime * 0.5 + r.w * 20.0)) * 0.5 * life;
        d.alive = smoothstep(0.0, 0.12, life) * (1.0 - smoothstep(0.55, 1.0, life));
        d.pos = P;
        d.dir = normalize(vec3(uWind.x * life, 1.0, uWind.y * life));
        d.size = vec2(0.35, 0.7) * (0.6 + 2.6 * life);
        vec3 c = mix(vec3(0.24, 0.3, 0.36), vec3(0.14, 0.2, 0.27), r.y) * (0.7 + 0.5 * woodSunAt(P));
        c = mix(c, nightSky(normalize(P - cameraPosition)), smoothstep(0.3, 1.0, life) * 0.7);
        d.c1 = hazed(c, P);
        d.c2 = d.c1 * 1.2;
        d.seed = id;
        d.lift = 0.0;
      }`,minPx:[3,5],maxPx:[200,400],cells:[0,8]}),6),P=e0(o0(14),t0(e,{head:J,body:`
      void makeDab(inout Dab d) {
        float id = float(gl_InstanceID);
        vec4 r = hash4(id * 7.7 + 4.0);
        vec4 w = uWarm[gl_InstanceID % 3];
        float out_ = sign(w.w);
        if ((cameraPosition.z - w.z) * out_ < 0.5) { d.alive = 0.0; return; } // only from in front of it
        d.pos = w.xyz + vec3((r.x - 0.5) * 0.8, (r.y - 0.5) * 0.7, 0.2 * out_);
        d.dir = normalize(vec3(r.z - 0.5, r.w - 0.5, 0.0) + vec3(0.0, 0.2, 0.0));
        // from far off it is one spark, and is kept bright enough to be found
        float far = clamp(distance(cameraPosition, w.xyz) / 60.0, 0.0, 4.0);
        d.size = vec2(0.5, 1.1) * (0.7 + 1.2 * r.z) * (1.0 + 0.35 * far);
        d.c1 = vec3(1.0, 0.6, 0.22) * 0.07 * (1.0 + 1.2 * far) * abs(w.w) * (0.85 + 0.15 * sin(uTime * 5.0 + r.x * 30.0));
        d.c2 = d.c1 * 1.3;
        d.seed = id;
        d.lift = 0.0;
      }`,uniforms:{uImpasto:{value:.15},uDryGain:{value:.12},uEmissive:{value:1}},minPx:[5,8],maxPx:[300,600],cells:[0,6],depthWrite:!1}),22);P.material.transparent=!0,P.material.blending=J0,P.material.alphaToCoverage=!1;const M=s=>(s.material.transparent=!0,s.material.blending=J0,s.material.alphaToCoverage=!1,s),W=[];for(const s of[[-2.66,1.83,.7],[.6,1.04,.5],[-.72,1.19,-2.26],[.1,1.19,-2.26],[2.88,1.19,.38],[.9,1.985,.6]])for(let x=0;x<3;x++)W.push(...n(...s).toArray(),h.rand()*1e3);const j=M(e0(o0(W.length/4,{aH:[new Float32Array(W),4]}),t0(e,{head:"in vec4 aH;",body:`
      void makeDab(inout Dab d) {
        vec4 r = hash4(aH.w);
        d.pos = aH.xyz + (r.xyz - 0.5) * 0.05;
        d.dir = normalize(r.yzx - 0.5 + vec3(0.0, 0.3, 0.0));
        d.size = vec2(0.16, 0.26) * (0.7 + 0.8 * r.w);
        d.c1 = vec3(1.0, 0.62, 0.24) * 0.075 * (0.8 + 0.2 * sin(uTime * (5.0 + 6.0 * r.x) + r.y * 40.0));
        d.c2 = d.c1 * 1.3;
        d.seed = aH.w;
        d.lift = 0.0;
      }`,uniforms:{uImpasto:{value:.15},uDryGain:{value:.12},uEmissive:{value:1}},minPx:[3,5],maxPx:[300,600],cells:[0,6],depthWrite:!1}),22)),$=n(-2.22,.42,.78),l0=M(e0(o0(9),t0(e,{body:`
      void makeDab(inout Dab d) {
        float id = float(gl_InstanceID);
        vec4 r = hash4(id * 4.7 + 6.0);
        float life = fract(r.x + uTime * (0.16 + 0.1 * r.y));
        d.pos = vec3(${$.x.toFixed(3)}, ${$.y.toFixed(3)}, ${$.z.toFixed(3)}) + vec3(0.1 * life * (r.z - 0.3) + 0.03 * sin(uTime * 1.3 + r.w * 20.0), life * 0.7, 0.08 * life * (r.w - 0.5));
        d.dir = vec3(0.3 * sin(uTime + r.z * 9.0), 1.0, 0.0);
        d.size = vec2(0.05, 0.14) * (0.6 + 1.6 * life);
        d.c1 = vec3(0.6, 0.5, 0.42) * 0.09 * sin(life * 3.14159);
        d.c2 = d.c1 * 1.3;
        d.seed = id;
        d.lift = 0.0;
      }`,uniforms:{uImpasto:{value:.15},uDryGain:{value:.12},uEmissive:{value:1}},minPx:[3,5],maxPx:[200,400],cells:[0,6],depthWrite:!1}),22)),O=new B0;O.add(v.group,D.group,V,f,P,j,l0);const i0=new m0(new xe(6.6,3.3,5.6).translate(Z.x,Z.y+1.65,Z.z),new me({side:Ae}));i0.frustumCulled=!1;const X=[[0,1.2,-2.5,3.2,1.2,.1],[-3.1,1.2,0,.1,1.2,2.6],[3.1,1.2,0,.1,1.2,2.6],[-.975,1.2,2.5,2.225,1.2,.1],[2.725,1.2,2.5,.475,1.2,.1],[-2.72,.7,0,.3,.7,1],[.9,.4,.6,.62,.4,.38],[1.95,.3,-1.86,1,.3,.5],[-1.4,.4,-1,.28,.4,.28],[-2.74,.8,1.75,.27,.8,.58],[.62,.25,-1.86,.26,.25,.46],[-3.65,1.2,0,.45,1.2,.5],[-2.6,.45,2.85,.55,.45,.25]].map(([s,x,g,N,A,L])=>({x:Z.x+s,y:Z.y+x,z:Z.z+g,hx:N,hy:A,hz:L})),q=s=>Math.abs(s.x-Z.x)<3&&Math.abs(s.z-Z.z)<2.45;return{group:O,caster:i0,solid:X,shell:v.group,counts:{outside:v.count,inside:D.count},inside:q,threshold:s=>q(s)||Math.abs(s.x-Z.x-1.75)<.9&&s.z-Z.z>=2.45&&s.z-Z.z<4.3,update(s){e.uFire.value.w=.92+.1*Math.sin(s*9)+.06*Math.sin(s*23+1)+.05*Math.sin(s*3.7)}}}const P0=new URLSearchParams(location.search),S0=P0.has("capture");let kt=!0,Pt=!1;const Se=It({...Ct.block,onSet(){},onTrigger(){},onVisible(e){kt=e,Pt&&Tt()}});Se.progress(.03,"Laying the ground");const Ue={};let ct=performance.now();const L0=e=>{const o=performance.now();Ue[e]=Math.round(o-ct),ct=o},Q=new _t({antialias:!1,powerPreference:"high-performance"}),lt=Q.getContext().getExtension("WEBGL_debug_renderer_info"),U0=lt&&/swiftshader|llvmpipe|software/i.test(Q.getContext().getParameter(lt.UNMASKED_RENDERER_WEBGL));globalThis.__oilSoftwareGPU=!!U0;Lt(U0);Q.setPixelRatio(S0?1:Math.min(devicePixelRatio,U0?.65:1));Q.setSize(innerWidth,innerHeight);Q.autoClear=!1;Q.outputColorSpace=eo;document.getElementById("view").appendChild(Q.domElement);const G=to();G.tBrush.value=Ft();gt(G,p0,U0);G.uSunDir.value.copy(zt);G.uHaze.value.setRGB(.035,.12,.17);G.uHazeSun.value.setRGB(.06,.16,.2);G.uHazeGlow.value.setRGB(.03,.045,.05);G.uHazeDensity.value=46e-5;G.uShadeBias.value=4e-4;G.uBounce.value.setRGB(.015,.06,.07);G.uLampCol.value.setRGB(1,.6,.24);G.uGlazeMul.value.setRGB(.3,.38,.62);G.uGlazeAdd.value.setRGB(0,.008,.03);G.uGlow={value:new k(1,0,0)};G.uWarm={value:[new ee,new ee,new ee]};G.uRoom={value:new ee(0,0,-1,-1)};P0.has("impasto")&&(G.uImpasto.value=+P0.get("impasto"));const H0=new yt,r0=new oo(46,innerWidth/innerHeight,.3,16e3);let Mt=()=>{};function Dt(){Q.setSize(innerWidth,innerHeight),r0.aspect=innerWidth/innerHeight,r0.updateProjectionMatrix(),Mt()}addEventListener("resize",Dt);L0("start");const ko={CLOAK:[[.2,.42,.6],[.07,.17,.32],[.025,.06,.15],[.16,.3,.5]],HAT:[[.4,.46,.44],[.17,.2,.22],[.06,.075,.1],[.85,.72,.42]],SHIRT:[[.38,.45,.5],[.15,.2,.27],[.055,.08,.13],[.8,.72,.56]],TROUSERS:[[.26,.28,.3],[.12,.13,.17],[.05,.055,.09],[.45,.32,.2]],SKIN:[[.6,.53,.5],[.3,.25,.27],[.12,.1,.14],[.85,.62,.46]],BOOTS:[[.2,.18,.17],[.09,.08,.09],[.04,.035,.05],[.35,.22,.14]],HAIR:[[.18,.15,.14],[.09,.07,.08],[.04,.035,.05],[.3,.2,.13]],EYES:[[.1,.09,.09],[.06,.05,.06],[.03,.03,.04],[.15,.1,.08]]};let Ce=0;const X0=(e,o)=>{Ce=Math.max(Ce,e),Se.progress(Ce,o)},Po=Rt(G,e=>X0(.05+.55*e,"Fetching the wanderer"),ko),Te=()=>new Promise(e=>setTimeout(e,0));await so(e=>(X0(.03+.09*e,"Laying the ground"),Te()));const re=io(G);L0("land");X0(.12,"Laying the snow");await Te();const ke=uo(G),ne=po(G);re.shade.add(ne.caster);const N0=zo(G);re.shade.add(N0.caster);L0("snow");const Pe=ho(G),At=mo(G),te=vo(G),Xe=xo(G),fe=wo(G),Mo=Et(Q,G,re.shade,{sun:zt,size:[4096,3072],box:[740,560],centre:[0,150,0],back:1600,near:700,far:2500});L0("shade");X0(.25,"Fetching the wanderer");await Te();H0.add(Pe.group,At.group,re.mesh,ke.group,ne.group,N0.group,te.mesh,fe.object,fe.glow,Xe);await j0.init();const O0=new j0.World({x:0,y:-9.81,z:0});{const e=re.heightField();O0.createCollider(j0.ColliderDesc.heightfield(e.cells,e.cells,e.heights,{x:2*e.half,y:1,z:2*e.half}));for(const o of ne.colliders)O0.createCollider(j0.ColliderDesc.cylinder(4,o.r).setTranslation(o.x,o.y+4,o.z));for(const o of N0.solid)O0.createCollider(j0.ColliderDesc.cuboid(o.hx,o.hy,o.hz).setTranslation(o.x,o.y,o.z))}L0("physics");const $0=await Po,{man:g0}=$0;H0.add(g0.object,$0.cloakMesh,$0.dabs);const d0=new Gt(g0),$e=new k(V0.x,c0(V0.x,V0.z),V0.z),T=new Vt({RAPIER:j0,world:O0,man:g0,animator:d0,spawn:$e,yaw:Math.PI}),u0=new jt(r0);u0.yaw=Math.PI;u0.pitch=-.07;u0.lift=1.5;u0.sink=.7;const He=new Ot(Q.domElement,{pads:!S0&&!P0.has("nopad")});O0.step();te.lay(v0,V0.z+16,V0.z+.4);L0("figure");const Y0=$t(Q,G),Ye=Ht({shared:G,dabMaterial:t0,dabGeometry:o0,dabMesh:e0,sceneName:"aurora",heightAt:c0,crestX:v0,CABIN:Z,START:V0,config:p0,softwareGPU:U0,frame:Y0});H0.add(Ye.group);Mt=()=>Y0.resize();Y0.uniforms.uCanvas.value=P0.has("canvas")?+P0.get("canvas"):1;Y0.uniforms.uShafts.value=0;function Nt(){const e=(P0.get("quality")??window.patch?.quality??"high")==="low";Q.setPixelRatio(S0?1:Math.min(devicePixelRatio,U0?.65:1)),Q.setSize(innerWidth,innerHeight),Y0.resize();const o=Pe.group.getObjectByName("veil");o&&(o.visible=!e),Xe.geometry.instanceCount=e?900:Math.min(4800,Math.round(2400*p0.snow))}Nt();window.patch?.addEventListener?.("qualitychange",Nt);const K0={x:et.x,z:et.y};let z0=0;function Do(e,o,n,i){const d=e*K0.x+n*K0.z,h=-e*K0.z+n*K0.x,z=Ge.clamp(.5+.8*B((d-z0*4)/40,h/90)+.3*B((d-z0*6.5)/11,h/17),0,1),v=G.uWind.value.z*(.6+3.6*z*z);return i.set(K0.x*v,.25*Math.sin(z0*2.3+e)*z,K0.z*v)}function St(e,o,n){const i=c0(e,o),d=T.halfHeight();T.body.setTranslation({x:e,y:i+T.t.radius+d+.05,z:o},!0),O0.propagateModifiedBodyPositionsToColliders(),T.feet.set(e,i,o),T.prevFeet.copy(T.feet),T.visualY=i,T.vel.set(0,0,0),T.speed=0,T.mode="move",T.grounded=!0,T.yaw=T.lastYaw=n,d0.lock=null,d0.lockOff=null,d0.enter(d0.locoState({strafe:!1}),.05)}const Ao=[["upperarm_r","lowerarm_r",new k(-.72,-.52,.42).normalize()],["lowerarm_r","hand_r",new k(-.42,.16,.86).normalize()]],dt=new k,_e=new k,ut=new Ne,ht=new Ne,ft=new Ne,ze=new k,E0=new k,le=new k,de=new k,Le=new k,ue=new k,mt=new k(0,1,0),G0=(e,o)=>o.setFromMatrixPosition(g0.bones[e].matrixWorld),No=P0.has("hand")?+P0.get("hand"):0;function So(){for(const[o,n,i]of Ao){const d=g0.bones[o];dt.setFromMatrixPosition(g0.bones[n].matrixWorld).sub(_e.setFromMatrixPosition(d.matrixWorld)).normalize(),_e.copy(i).applyQuaternion(g0.object.quaternion),ut.setFromUnitVectors(dt,_e),d.parent.getWorldQuaternion(ht),d.getWorldQuaternion(ft),d.quaternion.copy(ht.invert().multiply(ut.multiply(ft))),d.updateMatrixWorld(!0)}const e=g0.bones.hand_r;E0.copy(G0("hand_r",de)).sub(G0("lowerarm_r",Le)).normalize(),G0("middle_01_r",de).sub(G0("hand_r",ue)),G0("index_01_r",Le).sub(G0("pinky_01_r",ue)),le.crossVectors(de,Le),le.addScaledVector(E0,-le.dot(E0)).normalize(),ue.copy(mt).addScaledVector(E0,-mt.dot(E0)).normalize(),d0.rotateWorld(e,E0,Math.atan2(E0.dot(de.crossVectors(le,ue)),le.dot(ue))+No);for(const o of d0.fingerPoses??[])o.bone.name.endsWith("_r")&&o.bone.quaternion.slerpQuaternions(o.flat,o.fist,o.thumb?.75:1);e.updateMatrixWorld(!0),ze.set(0,0,0);for(const o of["index_01_r","ring_01_r","index_02_r","ring_02_r"])ze.add(G0(o,de));ze.multiplyScalar(.25)}const vt=new ao;let he=0,Me=!1;const wt=new k,Fe=new k,xt=new k;addEventListener("keydown",e=>{e.code==="KeyV"&&(Me=!Me)});function De(e){e=Math.min(e,1/20),z0+=e;const o=He.read(e),n=N0.inside(T.feet);he+=((Me||N0.threshold(T.feet)?1:0)-he)*(1-Math.exp(-6*e));const i=he*he*(3-2*he);N0.update(z0),T.update(e,o,u0.yaw),(T.feet.y<1.5||Math.max(Math.abs(T.feet.x),Math.abs(T.feet.z))>s0-30)&&St($e.x,$e.z,Math.PI);const d=T.visualRoot(e);g0.object.position.copy(d),g0.object.rotation.set(0,T.yaw,0),g0.object.updateMatrixWorld(!0);const h=T.vel.clone().applyAxisAngle(new k(0,1,0),-T.yaw);d0.update(e,{speed:T.mode==="move"?T.speed:Math.hypot(h.x,h.z),moveAngle:T.moveAngle,grounded:T.grounded}),d0.relaxHands(T.speed),d0.uprightTrunk(e,T.speed,T.grounded&&T.mode!=="jump"&&T.mode!=="air"?1:.3);const z=T.mode==="move"||T.mode==="idleExtra"?Ge.clamp(1-(T.speed-1.5)/2,0,1):0;d0.lookToward(e,r0.getWorldDirection(new k),z),d0.armClearance(e),T.mode==="move"&&!T.strafe?d0.leanInto(e,T.turnRate,T.speed,T.accelF):d0.leanInto(e,0,0,0);const v=T.grounded&&T.mode!=="jump"&&T.mode!=="air";if(d0.placeFeet(e,(c,t,b)=>T.ground(c,t,b,1.4),d.y,v?1:0),g0.object.updateMatrixWorld(!0),So(),$0.updateCloak(e,Do,c0),fe.update(e,ze,T.yaw),n||te.update(d,T.yaw,T.speed,v),u0.update(e,d,o.look,o.zoom,(c,t,b)=>{let a=T.castRay(c,t,b);a!=null&&c.y+t.y*a-c0(c.x+t.x*a,c.z+t.z*a)<.5&&(a=null);const r=ne.block(c,t,b);return r!=null&&(a==null||r<a)?r:a},(c,t)=>c0(c,t)+.55),i>.002){const c=Math.cos(u0.pitch),t=Math.sin(u0.pitch);xt.set(Math.sin(u0.yaw)*c,-t,Math.cos(u0.yaw)*c),Fe.set(d.x+Math.sin(u0.yaw)*.08,d.y+1.66,d.z+Math.cos(u0.yaw)*.08),r0.getWorldDirection(wt).multiplyScalar(6).add(r0.position),r0.position.lerp(Fe,i),r0.lookAt(wt.lerp(Fe.addScaledVector(xt,6),i))}fe.object.visible=fe.glow.visible=i<.5,r0.fov=46+18*i,r0.near=.3-.2*i,r0.updateProjectionMatrix(),g0.object.visible=$0.cloakMesh.visible=$0.dabs.visible=i<.5&&!window.lab?.studio?.isHidden("character"),r0.updateMatrixWorld(!0),Q.getDrawingBufferSize(vt),G.uTime.value=z0,G.uPixel.value=2*Math.tan(Ge.degToRad(r0.fov)/2)/vt.y,G.uFocus.value.copy(d),G.uGlow.value.x=1+.2*Math.sin(z0*.11)+.1*Math.sin(z0*.37+1)+.07*Math.sin(z0*1.1+2),Ye.update(e,z0,d),ke.follow(r0.position.x,r0.position.z),Mo.update(H0,d),Y0.render(H0,r0)}window.lab={scene:H0,worldLife:Ye,syncLiveUniforms:gt,softwareGPU:U0,THREE:Bt,physics:O0,RAPIER:j0,editorParts:{snow:ke.group,pine:ne.group,sky:Pe.group,water:At.group,cabin:N0.group,terrain:re.mesh,drift:Xe,tracks:te.mesh},editorPath:Array.from({length:160},(e,o)=>[v0(296-o*2.35),296-o*2.35]),player:T,follow:u0,camera:r0,input:He,animator:d0,figure:$0,shared:G,frame:Y0,renderer:Q,timings:Ue,counts:{...ke.counts,...ne.counts,...N0.counts},cabin:N0,heightAt:c0,crestX:v0,tracks:te,sky:Pe,step(e=1/60,o=1){for(let n=0;n<o;n++)De(e)},setInput(e){He.override=e},teleport(e,o,n,i){St(e,o,Math.atan2(n-e,i-o)),u0.yaw=T.yaw,u0.pivot.set(0,0,0),De(1/60)},view(e,o){u0.free=e?{position:new k(...e),target:new k(...o)}:null},wait(e){z0+=e},first(e){Me=e},trail(e,o){te.lay(v0,e,o)}};X0(.68,"Mixing paint");function To(){const e=Q.getContext(),o=e.fenceSync(e.SYNC_GPU_COMMANDS_COMPLETE,0);return e.flush(),new Promise(n=>{const i=()=>{if(e.clientWaitSync(o,0,0)===e.TIMEOUT_EXPIRED)return void setTimeout(i,4);e.deleteSync(o),n()};i()})}S0||(Q.debug.checkShaderErrors=!0,Q.extensions.has("KHR_parallel_shader_compile")&&await Q.compileAsync(H0,r0),L0("shaders"),X0(.86,"Mixing paint"));for(let e=0;e<(S0?1:5)&&(De(1/60),!(S0||!Q.extensions.has("KHR_parallel_shader_compile")));e++)await To(),X0(.88+.025*e,"First strokes"),await Te();L0("first frame");let pt=!1,Re=0;function Tt(){const e=kt&&!S0;e!==pt&&(pt=e,Re=performance.now(),Q.setAnimationLoop(e?()=>{const o=performance.now();De((o-Re)/1e3),Re=o}:null))}if(!S0){const e=document.getElementById("hint");e.textContent="Click to look · WASD move · Shift sprint · Space jump · V first person",addEventListener("keydown",o=>{o.code==="KeyH"&&e.classList.toggle("off")}),setTimeout(()=>e.classList.add("faded"),9e3)}Dt();Pt=!0;Tt();document.getElementById("loading")?.remove();(P0.has("clean")||S0)&&document.getElementById("hint")?.remove();Se.ready();window.lab.ready=!0;window.__block={ready:!0,block:Se,timings:Ue,set(){}};
