import{n as H,y as O0,z as pe,R as w0,k as ye,j as m0,i as t0,g as o0,B as ge,C as we,l as B0,D as C0,h as n0,E as Y0,G as be}from"./ground-CGHPlhvV.js";import{V as T,o as re,p as ze,q as ke,r as Pe,s as se,t as Me,S as I0,C as D0,G as F0,M as d0,f as R0,D as X0,l as De,c as q0,m as W0,n as Ae,A as T0,R as Ne,B as E0,u as ae,a as ie,v as J0,w as _0,T as xe,x as j0,F as H0,y as i0,Q as qe,z as Se,k as ce}from"./common-g9PPJXDm.js";const J=`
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
`,r0=512,_e=new T(-.78,.44,.3).normalize(),h0=(e,o,r)=>{const i=Math.min(1,Math.max(0,(r-e)/(o-e)));return i*i*(3-2*i)},Z0=(e,o,r)=>{const i=Math.max(0,Math.min(1,.5+.5*(o-e)/r));return o+(e-o)*i-r*i*(1-i)},f0=e=>30*Math.sin(e/140)+12*Math.sin(e/47+1),We=e=>222+28*Math.exp(-(((e-150)/80)**2)),je={x:f0(300),z:300},Te=["foxhollow","facet"].includes(new URLSearchParams(location.search).get("scene")),X=Te?{x:f0(112)-.5,y:244.4,z:112}:{x:f0(-64)-.5,y:226.6,z:-64},le=[{x:f0(-175)+4,z:-175,top:378,fall:1.52,sx:.94,sz:-.34,sheer:3,turn:.2},{x:f0(-175)-96,z:-226,top:318,fall:1.5,sx:-.9,sz:-.44,sheer:1.8,turn:1.9}];function de(e,o,r){let i=e-r.x,y=o-r.z;const k=i*r.sx+y*r.sz;k>0&&(i+=r.sx*k*(r.sheer-1),y+=r.sz*k*(r.sheer-1));const u=Math.hypot(i,y),g=1-Math.abs(Math.cos(1.5*(Math.atan2(y,i)-r.turn))),f=u*(1+.5*g*h0(0,30,u)+.26*H(e/52+r.x,o/52)+.09*H(e/19,o/19+r.z));return r.top-r.fall*100*Math.pow(f/100,.76)}function Ce(e,o,r){const i=e-f0(o),y=Math.abs(i),k=i<0?.95:.72,u=15+16*Math.exp(-(((o-150)/60)**2));let g=We(o)-k*(Math.sqrt(i*i+u*u)-u);g+=16*H(e/190+2.3,o/190-1.1)*h0(15,120,y),g+=5*H(e/55,o/55+7)*h0(8,60,y);const f=1-Math.abs(H(o/44+.5*H(e/90,o/90),e/420+3));g-=15*f*f*f*h0(30,150,y),g+=.9*H(e/17+3,o/17)*h0(3,25,y)+.3*H(e/9,o/9+2);const c=-Z0(-de(e,o,le[0]),-de(e,o,le[1]),10),t=h0(-6,30,c-g),a=Math.max(0,H(e/27+11,o/27-4)-.4);g+=24*Math.pow(a,1.15)*h0(8,26,y)*(1-t),g=-Z0(-g,-c,14);const s=Math.max(t,.4*h0(60,150,y),h0(.05,.3,a)*(1-t)),l=g+.42*e+.2*o+9*H(e/90,o/90),d=h0(-.25,.3,H(e/33+5,o/33-2));g+=s*(1.6*d*Math.sin(l*.571)+2.6*t*Math.sin(l*.17+1.3));const v=r0-Math.pow(e*e*e*e+o*o*o*o,.25);g=Z0(g,1.25*(v-18),22);const m=Math.hypot(e-X.x,o-X.z);return m<27&&(g+=(X.y-g)*h0(27,9,m)),r[0]=g,r[1]=t,g}const F=ze,p0=new Float32Array(F*F),M0=new Uint8Array(F*F*4),U0=e=>-r0+e/(F-1)*2*r0;async function Be(e){const o=[0,0];for(let r=0;r<F;r++){e&&r%24===0&&await e(.8*r/F);const i=U0(r);for(let y=0;y<F;y++)p0[y+r*F]=Ce(U0(y),i,o),M0[(y+r*F)*4+1]=Math.round(255*o[1])}for(let r=0;r<F;r++){e&&r%64===0&&await e(.8+.2*r/F);for(let i=0;i<F;i++){const y=Math.max(0,i-1),k=Math.min(F-1,i+1),u=Math.max(0,r-1),g=Math.min(F-1,r+1),f=(p0[k+r*F]-p0[y+r*F])/(k-y),c=(p0[i+g*F]-p0[i+u*F])/(g-u),t=1/Math.sqrt(1+f*f+c*c),a=(i+r*F)*4,s=U0(i),l=U0(r),d=.64+.05*(M0[a+1]/255);M0[a]=Math.round(255*h0(d+.05,d-.05,t+.07*H(s/9,l/9)+.14*Math.max(0,H(s/41+8,l/41)))),M0[a+2]=Math.round(255*t),M0[a+3]=255}}}function v0(e,o){const r=Math.min(F-1.001,Math.max(0,(e+r0)/(2*r0)*(F-1))),i=Math.min(F-1.001,Math.max(0,(o+r0)/(2*r0)*(F-1))),y=Math.floor(r),k=Math.floor(i),u=r-y,g=i-k,f=p0[y+k*F],c=p0[y+1+k*F],t=p0[y+(k+1)*F],a=p0[y+1+(k+1)*F];return(f+(c-f)*u)*(1-g)+(t+(a-t)*u)*g}function ee(e,o){const r=Math.min(F-1,Math.max(0,Math.round((e+r0)/(2*r0)*(F-1)))),i=Math.min(F-1,Math.max(0,Math.round((o+r0)/(2*r0)*(F-1)))),y=(r+i*F)*4;return[M0[y]/255,M0[y+1]/255]}function te(e,o,r=new T){return r.set(v0(e-1.2,o)-v0(e+1.2,o),2*1.2,v0(e,o-1.2)-v0(e,o+1.2)).normalize()}function He(e){const o=new re(p0,F,F,ke,Pe);o.minFilter=o.magFilter=se,o.needsUpdate=!0;const r=new re(M0,F,F);r.minFilter=r.magFilter=se,r.needsUpdate=!0,e.tHeight.value=o,e.tLand.value=r,e.uExtent.value=r0;const i=512,y=new Me(2*r0,2*r0,i,i);y.rotateX(-Math.PI/2);const k=y.attributes.position;for(let a=0;a<k.count;a++)k.setY(a,v0(k.getX(a),k.getZ(a))-.06);const u=new I0({glslVersion:F0,uniforms:e,vertexShader:`
      ${D0}
      out vec3 vWorld;
      void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,fragmentShader:`
      ${D0}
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
      }`});O0(u,w0.terrain);const g=pe(y,u,i),f=new d0(y,new R0({side:X0}));f.frustumCulled=!1;const c=new De;c.add(f);function t(a=512,s=r0){const l=new Float32Array((a+1)*(a+1));for(let d=0;d<=a;d++)for(let v=0;v<=a;v++)l[v+d*(a+1)]=v0(-s+d/a*2*s,-s+v/a*2*s);return{heights:l,cells:a,half:s}}return{mesh:g,shade:c,heightField:t}}const Ie=`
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
    d.size = uCell0 * vec2(1.30 + 0.60 * r.z, 2.10 + 1.15 * r.w) * lod;
    d.cell = r.w < 0.45 ? 18.0 : r.w < 0.75 ? 16.0 : 2.0;
    own = vec3(0.45, 0.42, 0.42);
  } else {
    float a = auroraOn(xz, Nn);
    float kind = texture(tNoise, xz / 23.0).r + (q.z - 0.5) * 0.25;
    c1 = snowPaint(x, q.y, a, kind);
    c2 = snowPaint(x + 0.14, q.w, a, kind + 0.12);
    // here and there the crust throws the moon straight back
    if (q.w > 0.96 && x > 0.6) c2 = mix(c2, vec3(0.68, 0.88, 0.90), 0.55);
    // the wind has cut the snow into long low waves; where the ground turns, the strokes follow its form
    float wa = (texture(tNoise, xz / 31.0).a - 0.5) * 1.7 + (q.y - 0.5) * 0.5;
    vec3 along = vec3(uWind.x * cos(wa) - uWind.y * sin(wa), 0.0, uWind.x * sin(wa) + uWind.y * cos(wa));
    d.dir = normalize(mix(along, contour, 1.0 - smoothstep(0.8, 0.97, Nn.y)));
    d.size = uCell0 * vec2(1.26 + 0.56 * r.z, 2.45 + 1.35 * r.w) * lod;
    d.cell = r.w < 0.42 ? 17.0 : r.w < 0.76 ? 16.0 : 22.0;
    own = vec3(0.95);
  }
  vec3 Vv = normalize(cameraPosition - P);
    float glint = pow(max(dot(reflect(-uSunDir, Nn), Vv), 0.0), 22.0) * step(0.80, q.y);
    c2 += vec3(0.45, 0.62, 0.68) * glint * 0.8;
    d.pos = P;
  d.c1 = hazed(lampOn(jitter(c1, r.wzy, 0.3), own, P, Nn), P);
  d.c2 = hazed(lampOn(jitter(c2, q.wzy, 0.3), own * 1.12, P, Nn), P);
  d.seed = dot(cell, vec2(1.0, 57.0)) + sub * 0.37;
  d.turnabout = 1.0;
  d.lie = 1.0;
  d.nrm = Nn;
  d.height = (0.04 + 0.11 * q.z + 0.06 * texture(tNoise, xz / 7.0).b) * pow(lod, 0.35);
  d.glaze = 1.0;
}
`,Fe=`
void makeDab(inout Dab d) {
  vec4 r = hash4(aData.x);
  vec4 q = hash4(aData.x * 1.7 + 41.0);
  vec3 P = aPos, Nn = normalize(aNrm);
  float dist = distance(P, cameraPosition);
  d.alive = aData.y > 0.5 ? smoothstep(10.0, 34.0, dist) : smoothstep(120.0, 240.0, dist);
  if (d.alive < 0.004) return;
  float x = moonSoftAt(P, Nn);
  vec3 contour = normalize(cross(Nn, vec3(0.0, 1.0, 0.0)) + vec3(1e-4, 0.0, 0.0));
  vec3 down = cross(contour, Nn);
  vec3 c, own;
  if (aData.y > 0.5) {
    // close to, the strokes lying on the rock have it
    float kind = texture(tNoise, P.xz / 41.0).g + (q.x - 0.5) * 0.2;
    c = rockPaint(x, q.y, kind);
    // most strokes run down the rock; some lie along its beds, and those on a ledge are the snow caught there
    bool bed = r.z > 0.8 && aData.z < 0.97;
    d.dir = normalize((bed ? contour : down) + (q.xyz - 0.5) * 0.45);
    if (bed && Nn.y > 0.42 && q.w > 0.35) c = snowPaint(x + 0.1, q.y, 0.5 * auroraOn(P.xz, Nn), 0.3);
    // the sky's green finds the upper edges of things
    c += vec3(0.0, 0.05, 0.035) * max(Nn.y, 0.0) * uGlow.x;
    float dSc = mix(0.48, 0.96, smoothstep(28.0, 240.0, dist)) / max(0.75, uFarDetail);
    d.size = vec2(0.68, 1.55) * (0.65 + 0.50 * r.y) * aData.w * dSc;
    d.cell = r.w < 0.48 ? 18.0 : r.w < 0.78 ? 16.0 : 2.0;
    own = vec3(0.45, 0.42, 0.42);
  } else {
    float kind = texture(tNoise, P.xz / 23.0).r + (q.z - 0.5) * 0.25;
    c = snowPaint(x, q.y, 0.6 * auroraOn(P.xz, Nn), kind);
    // on open slopes the strokes follow the form round; on the horns snow lies in streaks down the rock
    d.dir = normalize(mix(contour, down, mix(0.25 + 0.5 * q.x, 0.9, aData.z)) + (q.yzw - 0.5) * 0.25);
    float dSc = mix(0.48, 0.96, smoothstep(28.0, 240.0, dist)) / max(0.75, uFarDetail);
    d.size = vec2(0.95, 2.15) * (0.65 + 0.50 * r.y) * aData.w * dSc;
    d.cell = r.w < 0.48 ? 17.0 : r.w < 0.80 ? 16.0 : 22.0;
    own = vec3(0.95);
  }
  // seen edge on, at the skyline, a stroke is kept small: the outline of a mountain is drawn, not feathered
  d.size *= mix(0.45, 1.0, smoothstep(0.05, 0.5, abs(dot(Nn, normalize(cameraPosition - P)))));
  c = lampOn(jitter(c, r.wzy, 0.32), own, P, Nn);
  d.pos = P; d.nrm = Nn; d.lie = 1.0; d.height = 0.014 + 0.016 * r.z;
  d.c1 = hazed(c, P);
  d.c2 = hazed(c * 1.3 + vec3(0.0, 0.01, 0.015), P);
  d.seed = aData.x;
  d.turnabout = 1.0;
  d.lift = 0.15;
}
`;function Ue(e){const o=d=>C0(d,w0.terrain,{terrain:!0}),r=ye(e,{head:J,body:Ie,setupMaterial:o,per:2,n:192,cell0:.4,levels:5,minPx:[5,9],maxPx:[4e3,4e3],cells:[0,8],uniforms:{uDryGain:{value:.32}}}),i=B0(4141),y=[],k=new T;let u=0,g=0;for(let d=0;d<Math.round(26e5*m0.snow)&&u<Math.round(26e4*m0.snow);d++){const v=(i()*2-1)*r0,m=(i()*2-1)*r0,x=v0(v,m);if(x<1.5)continue;const[b,A]=ee(v,m),V=b>.5;i()>(V?.5:.07+.5*A)||(te(v,m,k),y.push([v,x,m,k.x,k.y,k.z,i()*1e3,V?1:0,A,V?1.2+.5*A:1+.2*A]),V?u++:g++)}y.sort((d,v)=>d[2]-v[2]);const f=y.length,c=new Float32Array(f*3),t=new Float32Array(f*3),a=new Float32Array(f*4);y.forEach((d,v)=>{c.set(d.slice(0,3),v*3),t.set(d.slice(3,6),v*3),a.set(d.slice(6),v*4)});const s=t0(ge(f,{aPos:[c,3],aNrm:[t,3],aData:[a,4]}),o0(e,{head:J+"in vec3 aPos; in vec3 aNrm; in vec4 aData;",body:Fe,uniforms:{uContain:{value:.86},uDryGain:{value:.28}},minPx:[2.4,5],maxPx:[52,110],cells:[0,8],depthWrite:!0}),3);o(s.material);const l=new q0;return l.add(r.group,we(s,e,{tile:48,padding:14,heightAt:v0})),{group:l,follow:r.follow,counts:{rock:u,snow:g}}}const ue=11e3,he=`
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
  h.edge = smoothstep(1.0, 0.8, abs(u)) * uGlow.x * uAuroraPower;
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
  d.pos = cameraPosition + v * ${ue}.0;
  d.size = size * ${ue}.0 / dist;
  d.lift = 0.0;
  d.base = 1.0;
}
`;function Xe(e){const o=new q0,r=new d0(new W0(900,24,16),new I0({glslVersion:F0,uniforms:e,side:Ae,depthTest:!1,depthWrite:!1,vertexShader:`
      ${D0}
      out vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }`,fragmentShader:`
      ${D0}
      ${J}
      in vec3 vDir;
      layout(location = 0) out vec4 outC;
      void main() { outC = vec4(nightSky(normalize(vDir)) * 0.96, 1.0); }`}));r.frustumCulled=!1,r.renderOrder=-10,o.add(r);const i=B0(909);{const c=new Float32Array(10400);for(let t=0;t<2600;t++){const a=i()*Math.PI*2,s=.02+Math.pow(i(),1.4)*.98,l=Math.sqrt(Math.max(0,1-s*s));c.set([Math.cos(a)*l,s,Math.sin(a)*l,i()*1e3],t*4)}o.add(t0(n0(2600,{aDir:[c,4]}),o0(e,{head:J+"in vec4 aDir;",body:`
        void makeDab(inout Dab d) {
          vec4 r = hash4(aDir.w);
          vec3 v = normalize(aDir.xyz);
          d.pos = cameraPosition + v * 800.0;
          // strokes lie level, tipping a little
          vec3 level = normalize(cross(vec3(0.0, 1.0, 0.0), v));
          d.dir = normalize(level + vec3(0.0, (r.x - 0.5) * 0.7, 0.0));
          d.size = vec2(42.0 + 36.0 * r.y, 130.0 + 110.0 * r.z);
          d.cell = r.w < 0.45 ? 17.0 : r.w < 0.78 ? 22.0 : 16.0;
          vec3 c = nightSky(v);
          d.c1 = jitter(c, r.yzw, 0.13);
          d.c2 = jitter(c * 1.06 + vec3(0.0, 0.004, 0.005), r.wxy, 0.18);
          d.seed = aDir.w;
          d.lift = 0.0;
        }`,uniforms:{uImpasto:{value:.55},uDryGain:{value:.18},uEmissive:{value:1}},minPx:[10,20],maxPx:[900,1800],cells:[0,8],depthTest:!1,depthWrite:!1}),-9))}{const c=new Float32Array(12e3);for(let t=0;t<3e3;t++){const a=i()*Math.PI*2,s=.03+i()*.97,l=Math.sqrt(Math.max(0,1-s*s));c.set([Math.cos(a)*l,s,Math.sin(a)*l,i()*1e3],t*4)}o.add(t0(n0(3e3,{aDir:[c,4]}),o0(e,{head:J+"in vec4 aDir;",body:`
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
        }`,uniforms:{uImpasto:{value:.2},uDryGain:{value:.08},uEmissive:{value:1}},minPx:[2.2,2.2],maxPx:[60,60],cells:[4,2],depthTest:!1,depthWrite:!1}),-8))}const y=f=>{const c=[];return f.forEach((t,a)=>{for(let s=0;s<t;s++){const l=i();c.push(i(),l*l,i()*1e3,a)}}),new Float32Array(c)},k=y([5200,0,4200]);o.add(t0(n0(k.length/4,{aC:[k,4]}),o0(e,{head:J+he+"in vec4 aC;",body:`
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
      }`,uniforms:{uImpasto:{value:.9},uDryGain:{value:.45},uEmissive:{value:1}},minPx:[4,10],maxPx:[500,1600],cells:[0,3],depthTest:!1,depthWrite:!1}),-7.9));{const c=new Float32Array(1680);for(let a=0;a<420;a++){const s=(i()-.5)*Math.PI*1.7,l=.12+.8*i(),d=Math.sqrt(1-l*l);c.set([Math.sin(s)*d,l,-Math.cos(s)*d,i()*1e3],a*4)}const t=t0(n0(420,{aDir:[c,4]}),o0(e,{head:J+"in vec4 aDir;",body:`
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
        }`,uniforms:{uImpasto:{value:.4},uDryGain:{value:.15},uEmissive:{value:1}},minPx:[10,20],maxPx:[900,1800],cells:[0,8],depthTest:!1,depthWrite:!1}),-7.85);t.material.blending=T0,t.material.alphaToCoverage=!1,t.name="veil",o.add(t)}const u=y([14e3,4e3,11e3]),g=t0(n0(u.length/4,{aC:[u,4]}),o0(e,{head:J+he+"in vec4 aC; uniform float uGain;",body:`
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
      }`,uniforms:{uGain:{value:.075},uImpasto:{value:.3},uDryGain:{value:.3},uEmissive:{value:1}},minPx:[3,8],maxPx:[500,1600],cells:[0,3],depthTest:!1,depthWrite:!1}),-7.8);return g.material.blending=T0,g.material.alphaToCoverage=!1,g.name="studio-aurora",o.add(g),{group:o}}const fe=`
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
`,oe=[{r:2300,top:620,seed:3.1,open:[0,.3,1],count:Math.round(52e3*m0.snow)},{r:4300,top:1e3,seed:11.7,open:[.35,.12,.6],count:Math.round(46e3*m0.snow)},{r:7600,top:1500,seed:23.9,open:[0,0,0],count:Math.round(4e4*m0.snow)}],Le=(e,o,r)=>{const i=Math.min(1,Math.max(0,(r-e)/(o-e)));return i*i*(3-2*i)};function S0(e,o,r=!1){const i=oe[e],y=Math.cos(o),k=Math.sin(o);let u=.45+.55*H(y*2.2+i.seed,k*2.2)+.28*H(y*6.5,k*6.5+i.seed);r||(u+=.12*H(y*17+i.seed,k*17)+.05*H(y*41,k*41+i.seed));const g=Math.abs((o-i.open[0]+Math.PI*3)%(Math.PI*2)-Math.PI),f=i.open[2]>0?.1+.9*Le(i.open[1],i.open[2],g):1;return i.top*f*Math.min(1.4,Math.max(.1,u))}function Ye(e){const o=new q0,r=B0(7373),i=(f,c)=>(f.material.depthTest=!1,f.material.depthWrite=!1,f.renderOrder=c,f.frustumCulled=!1,o.add(f),f),y=[[60,2200],[2200,4200],[4200,7500],[7500,15500]],k=()=>new I0({glslVersion:F0,uniforms:e,vertexShader:`
      out vec3 vWorld;
      void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,fragmentShader:`
      ${D0}
      ${J}
      ${fe}
      in vec3 vWorld;
      layout(location = 0) out vec4 outC;
      void main() { outC = vec4(hazed(waterPaint(vWorld, vec3(0.0)) * 0.9, vWorld), 1.0); }`}),u=()=>o0(e,{head:J+fe+"in vec4 aW;",body:`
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
        if (!brushVisible(P, 0.92 * max(size.x, size.y) + 0.5, 3.0)) { d.alive = 0.0; return; }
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
        d.cell = r.w < 0.35 ? 22.0 : r.w < 0.70 ? 6.0 : 11.0;
      }`,minPx:[4,9],maxPx:[4e3,4e3],cells:[0,3]});{const f=[];for(let c=0;c<Math.round(52e3*m0.snow);c++)f.push([r()*Math.PI*2,330*Math.exp(r()*Math.log(15e3/330)),r()*1e3,r()]);y.forEach(([c,t],a)=>{const s=w0.water+a,l=-6.4-.4*a,d=i(new d0(new Ne(c,t,128,1).rotateX(-Math.PI/2),k()),l);O0(d.material,s);const v=f.filter(m=>m[1]>=c&&m[1]<t).sort((m,x)=>x[1]-m[1]);if(v.length){const m=i(t0(n0(v.length,{aW:[new Float32Array(v.flat()),4]}),u()),l+.1);C0(m.material,s,{keepGrazing:!0})}})}const g=720;oe.forEach((f,c)=>{const t=-6.6-.4*c,a=new E0,s=new Float32Array((g+1)*3*3),l=[],d=f.r-220-c*90,v=f.r-95-c*40;for(let I=0;I<=g;I++){const W=I/g*Math.PI*2,E=Math.sin(W),_=-Math.cos(W),h=S0(c,W),D=.44+.14*H(E*5.2+f.seed,_*5.2-f.seed);if(s.set([E*d,-20,_*d,E*v,h*D,_*v,E*f.r,h,_*f.r],I*9),I<g){const z=I*3,N=z+3;l.push(z,z+1,N,z+1,N+1,N,z+1,z+2,N+1,z+2,N+2,N+1)}}a.setAttribute("position",new ae(s,3)),a.setIndex(l),a.computeVertexNormals();const m=i(new d0(a,new I0({glslVersion:F0,uniforms:e,side:X0,vertexShader:`
        out vec3 vWorld;
        void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,fragmentShader:`
        ${D0}
        ${J}
        in vec3 vWorld;
        layout(location = 0) out vec4 outC;
        void main() {
        float band = texture(tNoise, vec2(vWorld.x + vWorld.z, vWorld.y * 2.2) / 2400.0).g;
        vec3 baseCol = mix(vec3(0.025, 0.045, 0.075), vec3(0.12, 0.24, 0.34), smoothstep(35.0, 520.0, vWorld.y));
        baseCol = mix(baseCol, vec3(0.06, 0.14, 0.20), band * 0.45);
        outC = vec4(hazed(baseCol, vWorld), 1.0);
      }`})),t);O0(m.material,w0.range+c);const x=new Float32Array(f.count*3),b=new Float32Array(f.count*3),A=new Float32Array(f.count*4);for(let I=0;I<f.count;I++){const W=r()*Math.PI*2,E=S0(c,W),_=Math.pow(r(),.8),h=.012,D=W+(1-_)*.04*H(W*9+c*5,.5),z=(S0(c,D+h)-S0(c,D-h))/(2*h*f.r),N=(S0(c,D+3*h,!0)-S0(c,D-3*h,!0))/(6*h*f.r),B=N+(z-N)*_,R=Math.sin(W),Y=-Math.cos(W),Q=Math.cos(W),S=Math.sin(W),n=B*1.7+.2*H(W*38+c*9,_*3.5)+(r()-.5)*.12,w=(f.r-220-c*90)*(1-_)+(f.r-20-35*r())*_;x.set([R*w,_*E,Y*w],I*3);const p=Math.hypot(.75,n,.55);b.set([(-R*.75-Q*n)/p,.55/p,(-Y*.75-S*n)/p],I*3),A.set([r()*1e3,_,E,f.r],I*4)}const V=i(t0(n0(f.count,{aPos:[x,3],aNrm:[b,3],aData:[A,4]}),o0(e,{head:J+"in vec3 aPos; in vec3 aNrm; in vec4 aData;",body:`
        void makeDab(inout Dab d) {
          vec4 r = hash4(aData.x);
          if (!brushVisible(aPos, 0.037 * aData.w, 0.0)) { d.alive = 0.0; return; }
          vec3 Nn = normalize(aNrm);
          float x = clamp(dot(Nn, uSunDir) * 1.5 + 0.25, 0.0, 1.0);
          // rock shows in bands and along the shore; the rest is snow
          float band = texture(tNoise, vec2(aPos.x + aPos.z, aPos.y * 2.0) / 2600.0).g;
          bool stone = aData.y < 0.07 || band + (r.x - 0.5) * 0.08 > 0.6;
          vec3 c = stone ? rockPaint(x, r.y, r.z) : snowPaint(x, r.y, clamp(uGlow.x * 0.6 * Nn.y, 0.0, 1.0), r.z * 0.6);
          vec3 side = normalize(cross(Nn, vec3(0.0, 1.0, 0.0)));
          d.dir = normalize(cross(side, Nn) * 0.6 + side * (Nn.x * side.z - Nn.z * side.x > 0.0 ? 1.0 : -1.0) + vec3(0.0, (r.w - 0.5) * 0.4, 0.0));
          d.pos = aPos;
          d.size = aData.w * vec2(0.006 + 0.005 * r.z, 0.014 + 0.015 * r.w) * (1.12 - 0.58 * aData.y) * 0.62 / max(0.75, uFarDetail);
          d.cell = stone ? (r.w < 0.55 ? 18.0 : 16.0) : (r.w < 0.50 ? 17.0 : r.w < 0.82 ? 16.0 : 22.0);
          if (aData.y > 0.78) c = mix(c, vec3(0.52, 0.68, 0.80), 0.38);
          else if (aData.y < 0.18) c *= 0.82;
          d.c1 = hazed(jitter(c, r.yzw, 0.18) * 0.82, aPos);
          d.c2 = hazed(c * 0.92, aPos);
          d.seed = aData.x;
          d.turnabout = 1.0;
          d.lift = 0.0;
        }`,uniforms:{uContain:{value:.82},uDryGain:{value:.28}},minPx:[3,6],maxPx:[120,280],cells:[0,8]})),t+.1);C0(V.material,w0.range+c)});{const f=[];for(const[t,a]of[[.86,16],[-1.12,9],[2.3,7]])for(let s=0;s<a;s++){const l=t+(r()-.5)*.09,d=oe[0].r-110-r()*50;f.push(Math.sin(l)*d,4+r()*16,-Math.cos(l)*d,r()*1e3)}const c=f.length/4;i(t0(n0(c*4,{aL:[new Float32Array([...f,...f,...f,...f]),4]}),o0(e,{head:"in vec4 aL;",body:`
        void makeDab(inout Dab d) {
          vec4 r = hash4(aL.w);
          float glint = floor(float(gl_InstanceID) / ${c}.0); // 0: the lamp itself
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
        }`,uniforms:{uImpasto:{value:.2}},minPx:[2.4,2.4],maxPx:[40,200],cells:[4,2]})),-6.2)}return{group:o}}function Ze(e,o=900){const r=new Float32Array(o*2*3),i=new Float32Array(o*2*4),y=n0(o*2,{aPos:[r,3],aData:[i,4]},!0),k=t0(y,o0(e,{head:J+"in vec3 aPos; in vec4 aData;",body:`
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
      }`,minPx:[1.5,3],maxPx:[4e3,4e3],cells:[0,8]}),4);C0(k.material,w0.terrain,{terrain:!0});let u=0,g=0,f=!1,c=null,t=0;function a(s,l,d){for(const v of[0,1]){const m=u*2+v;r.set([s,0,l],m*3),i.set([d,1,(u*7.31+v*3.7)%1e3,v],m*4)}u=(u+1)%o,y.attributes.aPos.needsUpdate=!0,y.attributes.aData.needsUpdate=!0}return{mesh:k,update(s,l,d,v){if(c==null){c=s.x,t=s.z;return}const m=Math.hypot(s.x-c,s.z-t);if(c=s.x,t=s.z,!v||m>3)return;g+=m;const x=.62+.09*Math.min(d,6);if(g<x)return;g=0,f=!f;const b=f?.1:-.1;a(s.x+Math.cos(l)*b,s.z-Math.sin(l)*b,l)},lay(s,l,d){const v=Math.sign(d-l);for(let m=l;(d-m)*v>0;m+=v*.72){const x=s(m),b=Math.atan2(s(m+v)-x,v);f=!f;const A=(f?.1:-.1)+Math.sin(m*12.9898)*.03;a(x+Math.cos(b)*A,m-Math.sin(b)*A,b)}}}}const Q0=.18;function Qe(e){const o=new q0;o.rotation.order="YXZ";const r=new R0({color:new ie(.05,.045,.05)}),i=new R0({color:new ie(1,.8,.42)}),y=new d0(new J0(.05,.058,.15,6),i),k=new d0(new _0(.075,.06,6),r);k.position.y=.105;const u=new d0(new J0(.066,.066,.025,6),r);u.position.y=-.085;const g=new d0(new xe(.062,.008,5,12,Math.PI),r);g.position.y=.115,o.add(y,k,u,g);for(const v of[-.062,.062]){const m=new d0(new j0(.018,.055,.018),r);m.position.set(v,.095,0),o.add(m)}for(let v=0;v<3;v++){const m=new d0(new j0(.008,.16,.008),r);m.position.set(Math.cos(v*2.094)*.058,0,Math.sin(v*2.094)*.058),o.add(m)}const c=t0(n0(22),o0(e,{body:`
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
      }`,uniforms:{uImpasto:{value:.2},uDryGain:{value:.1},uEmissive:{value:1}},minPx:[3,5],maxPx:[300,600],cells:[0,6]}),21),t=c.material;t.transparent=!0,t.blending=T0,t.alphaToCoverage=!1,t.depthWrite=!1;let a=0,s=0,l=null,d=0;return{object:o,glow:c,update(v,m,x){l==null&&(l=m.x,d=m.z);const b=(m.x-l)/Math.max(v,.001),A=(m.z-d)/Math.max(v,.001);l=m.x,d=m.z;const V=Math.max(-6,Math.min(6,b*Math.sin(x)+A*Math.cos(x)));s+=(-a*30-s*3.5-V*.9)*v,a=Math.max(-.6,Math.min(.6,a+s*v)),o.position.set(m.x+Math.sin(x)*Math.sin(a)*Q0,m.y-Math.cos(a)*Q0,m.z+Math.cos(x)*Math.sin(a)*Q0),o.rotation.set(-a,x,0),e.uLamp.value.set(o.position.x,o.position.y+.02,o.position.z,1)}}}function Ke(e,o=2400){return t0(n0(o),o0(e,{head:J,body:`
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
          d.size = vec2(0.068, 0.26 + 0.26 * q.z);
          d.cell = 22.0;
        }
        if (d.alive <= 0.0 || inRoom(p.xz)) { d.alive = 0.0; return; }
        vec3 c = mix(vec3(0.28, 0.46, 0.56), vec3(0.46, 0.68, 0.72), q.z) * (flake ? 0.8 : 1.0) * (0.45 + 0.55 * woodSunAt(p));
        c = mix(c, vec3(0.95, 0.74, 0.46), clamp(lampAt(p, normalize(uLamp.xyz - p)) * 1.3, 0.0, 0.75));
        d.pos = p;
        d.c1 = hazed(c, p);
        d.c2 = d.c1 * 1.15;
        d.seed = id;
        d.lift = 0.0;
      }`,uniforms:{uImpasto:{value:.3}},minPx:[1.6,2.4],maxPx:[6,160],cells:[0,3]}),6)}const V0=Math.PI*2,$0=(e,o,r)=>{const i=Math.min(1,Math.max(0,(r-e)/(o-e)));return i*i*(3-2*i)};function Je(e){const o=B0(31337),r=[],i=new T,y=(h,D,z)=>r.every(N=>Math.hypot(N.x-h,N.z-D)>z),k=(h,D,z,N)=>{if(Math.hypot(h-X.x,D-X.z)<10.5)return;const B=v0(h,D);r.push({x:h,y:B-.25,z:D,h:z,r:z*(.13+.07*o())+.25,full:N})};for(let h=172;h<350;h+=3.6)for(let D=-96;D<=96;D+=3.6){const z=f0(h)+D+(o()-.5)*3,N=h+(o()-.5)*3,B=Math.abs(z-f0(N)),R=.5+.5*H(z/23+4,N/23-9),Y=$0(176,250,N)*(.2+.8*R)*(1-.5*$0(40,96,B));if(o()>Y||B<2.7||v0(z,N)<12||ee(z,N)[0]>.4||te(z,N,i).y<.66)continue;const S=(3+8.5*Math.pow(o(),1.4))*(.55+.45*$0(180,240,N))*(.7+.3*$0(2.7,7,B));y(z,N,1.6+S*.16)&&k(z,N,S,!0)}for(const[h,D,z]of[[-7.5,143,5.6],[12.5,137,4.1],[-11,122,3.3],[8.5,104,2.7],[-6,166,4.6],[15,171,6.2]])k(f0(D)+h,D,z,!0);for(let h=0;h<9e3;h++){const D=(o()*2-1)*440,z=-330+o()*780,N=v0(D,z);N<10||N>150+70*$0(100,250,z)||Math.abs(D-f0(z))<100&&z>165||H(D/37+1,z/37+6)<.12||ee(D,z)[0]>.4||te(D,z,i).y<.7||y(D,z,3)&&k(D,z,3+6*o(),!1)}r.sort((h,D)=>h.z-D.z);const u=7,g=new Float32Array(r.length*u*9);r.forEach((h,D)=>{for(let z=0;z<u;z++){const N=z/u*V0,B=(z+1)/u*V0,R=h.r*.72;g.set([h.x,h.y+h.h*.98,h.z,h.x+Math.cos(B)*R,h.y,h.z+Math.sin(B)*R,h.x+Math.cos(N)*R,h.y,h.z+Math.sin(N)*R],(D*u+z)*9)}});const f=new E0;f.setAttribute("position",new ae(g,3));const c=new d0(f,new I0({glslVersion:F0,uniforms:e,vertexShader:`
      out vec3 vWorld, vN;
      void main() { vWorld = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,fragmentShader:`
      ${D0}
      ${J}
      in vec3 vWorld, vN;
      layout(location = 0) out vec4 outC;
      void main() {
        vec3 n = normalize(vN);
        float light = moonOn(vWorld, n);
        float streak = texture(tNoise, vec2((vWorld.x + vWorld.z) * 1.4, vWorld.y * 0.45)).g;
        float frost = smoothstep(0.44, 0.84, streak + max(0.0, n.y) * 0.28);
        float cavity = 0.70 + 0.30 * clamp(n.y * 0.6 + 0.6, 0.0, 1.0);
        vec3 needles = mix(vec3(0.018, 0.044, 0.066), vec3(0.044, 0.105, 0.125), light) * cavity;
        vec3 crust = snowPaint(max(0.24, light), streak, 0.52 * auroraOn(vWorld.xz, n), 0.30);
        float ang = atan(n.x, n.z);
        float shelf = smoothstep(0.25, 0.85, sin(vWorld.y * 6.2 + sin(ang * 5.0) * 1.25) * 0.5 + 0.5);
        needles *= 0.74 + 0.38 * shelf;
        frost *= 0.55 + 0.65 * shelf * clamp(n.y * 0.7 + 0.45, 0.0, 1.0);
        vec3 c = lampOn(mix(needles, crust, frost * 0.34), mix(vec3(0.15, 0.21, 0.11), vec3(0.82), frost), vWorld, n);
        outC = vec4(hazed(c, vWorld), 1.0);
      }`}));c.frustumCulled=!1;const t=new d0(f,new R0({side:X0}));t.frustumCulled=!1;const a=[],s=[],l=[],d=[],v=[],m=new T,x=new T,b=(h,D,z,N,B,R)=>{a.push(...h),s.push(...D),l.push(...z),d.push(x.x,x.y,x.z),v.push(o()*1e3,N,B,R)};for(const h of r){const D=Math.round((h.full?Math.round(5+h.h*.95):4)*Math.sqrt(m0.snow*m0.lushness)),z=[(o()-.5)*.07,(o()-.5)*.07],N=[(o()-.5)*.2,(o()-.5)*.2];h.lean=z,h.curl=N;for(let Y=0;Y<D;Y++){const Q=(Y+.4)/D,S=h.y+h.h*(.12+.86*Q),n=h.r*Math.pow(1-Q,.8)+.1,w=Math.round((h.full?Math.max(3,Math.round(3+n*4.2)):3)*Math.sqrt(m0.snow*m0.lushness)),p=o()*V0,M=.35+.55*(1-Q);for(let P=0;P<w;P++){const C=p+(P+o()*.5)/w*V0,$=Math.cos(C),L=Math.sin(C),e0=S-n*M*.45;Y0(h,e0,C,m,x),b(m.toArray(),[$,-M,L],[$,-.25,L],0,n*(.85-.3*Q),n*(1.35-.4*Q));const x0=S-n*M*.22+.06;Y0(h,x0,C,m,x),b(m.toArray(),[$,-M*.7,L],[$*.6,1,L*.6],1,n*(.62+.3*Q),n*(.95+.25*Q))}}const B=h.x+h.h*(z[0]+N[0]),R=h.z+h.h*(z[1]+N[1]);x.set(0,1,0),b([B,h.y+h.h*.99,R],[N[0]*2,1,N[1]*2],[0,1,0],1,.2+h.h*.02,.45+h.h*.04)}for(const h of r){const D=h.full?26:7;for(let z=0;z<D;z++){const N=.18+.78*Math.pow(o(),.8),B=h.y+h.h*N,R=o()*V0;Y0(h,B,R,m,x);const Y=h.r*Math.pow(1-N,.8)+.12,Q=.35+.65*N;o()<.88&&b(m.toArray(),[Math.cos(R),-.18,Math.sin(R)],x.toArray(),1,Y*(.55+.35*o())*(.7+Q*.5),Y*(.75+.45*o())),o()<.75&&b(m.toArray(),[Math.cos(R+.5),-.55,Math.sin(R+.5)],x.toArray(),0,Y*(.62+.3*o()),Y*(.95+.4*o()))}}const A=v.length/4,V=t0(n0(A,{aPos:[new Float32Array(a),3],aDir:[new Float32Array(s),3],aNrm:[new Float32Array(l),3],aPlane:[new Float32Array(d),3],aData:[new Float32Array(v),4]}),o0(e,{head:J+"in vec3 aPos; in vec3 aDir; in vec3 aNrm; in vec3 aPlane; in vec4 aData;",body:`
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
        vec3 outN = normalize(aPlane);
        d.nrm = outN;
        d.lie = 1.0;
        d.height = snow ? (0.065 + 0.025 * r.z) : (0.025 + 0.020 * r.z);
        d.cell = snow ? (r.z < 0.65 ? 17.0 : 16.0) : (r.z < 0.72 ? 19.0 : 10.0);
        d.height = 0.018 + 0.02 * r.z;
        d.size = aData.zw * (0.96 + 0.34 * r.x);
        d.c1 = hazed(c, P);
        d.c2 = hazed(c * (snow ? 1.25 : 1.5) + vec3(0.0, 0.006, 0.01), P);
        d.seed = aData.x;
        d.lift = snow ? 0.55 : 0.25;
        d.turnabout = snow ? 1.0 : 0.0;
      }`,uniforms:{uContain:{value:.82},uDryGain:{value:.28}},minPx:[3,6],maxPx:[220,380],cells:[0,8]}),3);c.geometry=be(r),c.material.polygonOffset=!0,c.material.polygonOffsetFactor=2,c.material.polygonOffsetUnits=2,O0(c.material,w0.pine),C0(V.material,w0.pine);const I=new q0;I.add(c,we(V,e,{tile:32,padding:h=>.2+1.1*Math.max(v[4*h+2],v[4*h+3])}));const W=r.filter(h=>h.full&&Math.abs(h.x-f0(h.z))<40).map(h=>({x:h.x,y:h.y,z:h.z,r:h.r*.45})),E=r.filter(h=>h.full);function _(h,D,z){let N=null;const B=D.x*D.x+D.z*D.z;if(B<1e-6)return null;for(const R of E){const Y=h.x-R.x,Q=h.z-R.z;if(Math.abs(Y)>z+3||Math.abs(Q)>z+3)continue;const S=R.r*.8,n=2*(Y*D.x+Q*D.z),w=Y*Y+Q*Q-S*S,p=n*n-4*B*w;if(p<=0||w<0)continue;const M=Math.max(0,(-n-Math.sqrt(p))/(2*B));if(M>=z||(-n+Math.sqrt(p))/(2*B)<0)continue;const P=(h.y+D.y*M-R.y)/R.h;P<0||P>.8||(N==null||M<N)&&(N=M)}return N}return{group:I,caster:t,colliders:W,block:_,counts:{trees:r.length,strokes:A}}}function me(e,{palettes:o,head:r="",light:i,origin:y=[0,0,0],seed:k=1,haze:u=!1,order:g=3,receiver:f}){const c=B0(k),t=Object.keys(o),a=S=>{const n=t.indexOf(S);if(n<0)throw new Error(`no palette ${S}`);return n},s=new T(...y),l={pos:[],nrm:[],pal:[],tone:[]},d={pos:[],nrm:[],dir:[],data:[],more:[]},v=new T,m=new T,x=new T,b=new T,A=new T,V=new T,I=new T,W=new T;function E(S,n,w,p,M,P,C=1,$=0){d.pos.push(S.x+s.x,S.y+s.y,S.z+s.z),d.nrm.push(n.x,n.y,n.z),d.dir.push(w.x,w.y,w.z),d.data.push(c()*1e3,p,M,a(P)),d.more.push(C,$)}function _(S,n,w,p,M,P,C,$){for(const[L,e0]of[[S,p],[n,M],[w,P]])l.pos.push(L.x+s.x,L.y+s.y,L.z+s.z),l.nrm.push(e0.x,e0.y,e0.z),l.pal.push(a(C)),l.tone.push($)}function h(S,n,w,p,M,P,C,{grain:$=null,stroke:L=[.07,.2],density:e0=1,tone:x0=1,free:Z=!1,lift:c0=0}){b.subVectors(n,S),A.subVectors(w,S),V.crossVectors(b,A);const L0=V.length()/2;V.normalize();const s0=new T().copy($??b);s0.addScaledVector(V,-s0.dot(V)),s0.lengthSq()<1e-8&&s0.copy(b),s0.normalize();const y0=new T().crossVectors(V,s0),l0=new T().subVectors(A,b),G0=Math.max(Math.abs(b.dot(s0)),Math.abs(A.dot(s0)),Math.abs(l0.dot(s0))),z0=Math.max(Math.abs(b.dot(y0)),Math.abs(A.dot(y0)),Math.abs(l0.dot(y0)));Z||(L=[Math.max(.012,Math.min(L[0],z0*1.05)),Math.max(.02,Math.min(L[1],G0*1.05))]);const A0=new T().copy(S).add(n).add(w).divideScalar(3),k0=Z?0:.7*Math.min(1,Math.max(L[0]/Math.max(z0,1e-4),L[1]/Math.max(G0,1e-4))),g0=L0/(L[0]*L[1])*2.6*e0*Math.sqrt(m0.lushness),O=Math.min(3e3,Math.floor(g0+c()));for(let K=0;K<O;K++){let G=c(),j=c();G+j>1&&(G=1-G,j=1-j),I.copy(S).addScaledVector(b,G).addScaledVector(A,j).lerp(A0,k0);const U=new T().copy(p).multiplyScalar(1-G-j).addScaledVector(M,G).addScaledVector(P,j).normalize();W.copy($??b),W.addScaledVector(U,-W.dot(U)),W.lengthSq()<1e-6&&W.copy(b),W.normalize().addScaledVector(new T().crossVectors(U,W),(c()-.5)*.35),E(I,U,W,L[0]*(.8+.4*c()),L[1]*(.75+.5*c()),C,x0*(.88+.24*c()),c0*(.4+1.2*c()))}}function D(S,n,w,p={}){const M=S.index?S.toNonIndexed():S,P=M.attributes.position,C=M.attributes.normal,$=new Se().getNormalMatrix(n);for(let L=0;L<P.count;L+=3){v.fromBufferAttribute(P,L).applyMatrix4(n),m.fromBufferAttribute(P,L+1).applyMatrix4(n),x.fromBufferAttribute(P,L+2).applyMatrix4(n);const e0=new T().crossVectors(b.subVectors(m,v),A.subVectors(x,v)).normalize(),x0=p.smooth?new T().fromBufferAttribute(C,L).applyMatrix3($).normalize():e0,Z=p.smooth?new T().fromBufferAttribute(C,L+1).applyMatrix3($).normalize():e0,c0=p.smooth?new T().fromBufferAttribute(C,L+2).applyMatrix3($).normalize():e0;_(v,m,x,x0,Z,c0,w,p.tone??1),h(v.clone(),m.clone(),x.clone(),x0,Z,c0,w,p)}}const z=(S,n,w,p=0,M=[1,1,1])=>new i0().compose(new T(S,n,w),new qe().setFromAxisAngle(new T(0,1,0),p),new T(...M));function N(S,n,w,p,M,P,C,$={}){const L=$.grain?new T($.grain==="x"?1:0,$.grain==="y"?1:0,$.grain==="z"?1:0):null;L&&$.rotY&&L.applyAxisAngle(new T(0,1,0),$.rotY),D(new j0(p,M,P),z(S,n,w,$.rotY??0),C,{...$,grain:L})}function B(S,n,w,p,M,P,C={}){D(new J0(C.top??p,p,M,C.sides??9),z(S,n,w,0).multiply(C.turn??new i0),P,{smooth:!0,grain:C.grain??new T(0,1,0),...C})}function R(S,n,w,p,{grain:M="u",stroke:P=[.07,.2],density:C=1,rows:$=0,holes:L=[],tone:e0=1,detail:x0=!1}={}){S=new T(...S),n=new T(...n),w=new T(...w);const Z=new T().crossVectors(n,w).normalize(),c0=(O,K)=>new T().copy(S).addScaledVector(n,O).addScaledVector(w,K),L0=(O,K)=>L.some(G=>O>G[0]&&O<G[1]&&K>G[2]&&K<G[3]),s0=[];let y0=0;for(const O of[...L].sort((K,G)=>K[0]-G[0]))O[0]>y0&&s0.push([y0,O[0],0,1]),O[2]>0&&s0.push([O[0],O[1],0,O[2]]),O[3]<1&&s0.push([O[0],O[1],O[3],1]),y0=O[1];y0<1&&s0.push([y0,1,0,1]);const l0=n.length(),G0=w.length();for(const[O,K,G,j]of s0){const U=c0(O,G),u0=c0(K,G),P0=c0(K,j),N0=c0(O,j);if(_(U,u0,P0,Z,Z,Z,p,e0),_(U,P0,N0,Z,Z,Z,p,e0),$)continue;const ne={grain:M==="u"?n:w,stroke:P,density:C,tone:e0};h(U,u0,P0,Z,Z,Z,p,ne),h(U,P0,N0,Z,Z,Z,p,ne)}if(!$)return;const z0=n.clone().normalize(),A0=(O,K,G)=>O>.01&&O<.99&&!L0(O,K)&&!L0(O-G/2/l0,K)&&!L0(O+G/2/l0,K),k0=Math.max(1,Math.round(G0/$)),g0=G0/k0;for(let O=0;O<k0;O++){const K=e0*(.78+.44*c());for(let G=0;G<2;G++)for(let j=-c()*P[1];j<l0;){const U=P[1]*(.7+.7*c()),u0=(j+U/2)/l0,P0=(O+.5+(G?(c()-.5)*.3:0))/k0;let N0=Math.min(U*1.15,l0);A0(u0,P0,N0)||(N0=U*.35),A0(u0,P0,N0)&&E(c0(u0,P0),Z,z0,g0*1.12,N0,p,K*(.9+.2*c()),G*.002),j+=U*.9}if(x0){for(let G=c()*P[1];G<l0;){const j=P[1]*(.35+.6*c()),U=(G+j/2)/l0,u0=(O+.66+.16*c())/k0;A0(U,u0,j)&&c()<.7&&E(c0(U,u0),Z,z0,g0*.16,j,p,K*1.3,.008),G+=j*(1.1+c())}for(let G=c()*1.6;G<l0;G+=.9+2.4*c()){const j=G/l0,U=(O+.3+.4*c())/k0;A0(j,U,.14)&&(E(c0(j,U),Z,z0,g0*.34,g0*.52,p,K*.5,.009),E(c0(j,U),Z,z0,g0*.14,g0*.2,p,K*.28,.011))}}if(O>0)for(let G=0;G<l0;){const j=P[1]*(.6+.6*c()),U=(G+j/2)/l0,u0=O/k0;A0(U,u0,j)&&c()<.85&&E(c0(U,u0),Z,z0,g0*.2,j,p,e0*.32,.006),G+=j*.95}}}function Y(S,n,w,p,M={}){v.set(...S),m.set(...n),x.set(...w);const P=new T().crossVectors(b.subVectors(m,v),A.subVectors(x,v)).normalize();_(v,m,x,P,P,P,p,M.tone??1),h(v.clone(),m.clone(),x.clone(),P,P,P,p,{...M,grain:M.grain?new T(...M.grain):null})}function Q(){const S=($,L)=>t.map(e0=>`vec3(${(o[e0][$]??o[e0][L]).map(x0=>x0.toFixed(3))})`).join(", "),n=t.length,w=`
      const vec3 PAL_L[${n}] = vec3[${n}](${S("l","l")});
      const vec3 PAL_M[${n}] = vec3[${n}](${S("m","l")});
      const vec3 PAL_S[${n}] = vec3[${n}](${S("s","l")});
      const vec3 PAL_O[${n}] = vec3[${n}](${S("own","l")});
      const float PAL_G[${n}] = float[${n}](${t.map($=>o[$].glow===2?"2.0":o[$].glow?"1.0":"0.0").join(", ")});
      ${r}
      ${i}`,p=new E0;p.setAttribute("position",new H0(l.pos,3)),p.setAttribute("normal",new H0(l.nrm,3)),p.setAttribute("aPal",new H0(l.pal,1)),p.setAttribute("aTone",new H0(l.tone,1));const M=new d0(p,new I0({glslVersion:F0,uniforms:e,vertexShader:`
        in float aPal; in float aTone;
        out vec3 vWorld; out vec3 vN; out float vPal; out float vTone;
        void main() { vWorld = position; vN = normal; vPal = aPal; vTone = aTone; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,fragmentShader:`
        ${D0}
        ${w}
        in vec3 vWorld; in vec3 vN; in float vPal; in float vTone;
        layout(location = 0) out vec4 outC;
        void main() {
          float r = texture(tNoise, (vWorld.xz + vWorld.y) * 0.9).r;
          vec3 c = kitPaint(vWorld, normalize(vN), int(vPal + 0.5), vTone, r) * 0.82;
          outC = vec4(${u?"hazed(c, vWorld)":"c"}, 1.0);
        }`}));M.frustumCulled=!1;const P=t0(n0(d.data.length/4,{aPos:[new Float32Array(d.pos),3],aNrm:[new Float32Array(d.nrm),3],aDir:[new Float32Array(d.dir),3],aData:[new Float32Array(d.data),4],aMore:[new Float32Array(d.more),2]}),o0(e,{head:"in vec3 aPos; in vec3 aNrm; in vec3 aDir; in vec4 aData; in vec2 aMore;"+w,body:`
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
          d.c1 = ${u?"hazed(c1, aPos)":"c1"};
          d.c2 = ${u?"hazed(c2, aPos)":"c2"};
          d.seed = aData.x;
          d.turnabout = 1.0;
          d.lie = 1.0;
          d.nrm = Nn;
          d.height = 0.004 + aMore.y + 0.01 * r.z;
        }`,uniforms:{uContain:{value:.9},uDryGain:{value:.28}},minPx:[1.5,3],maxPx:[4e3,4e3],cells:[0,8]}),g),C=new q0;return f!==void 0&&(O0(M.material,f),C0(P.material,f)),C.add(M,P),{group:C,under:M,strokes:P,count:d.data.length/4}}return{stroke:E,add:D,box:N,round:B,quad:R,tri:Y,place:z,build:Q,rand:c}}const q=(e,o,r)=>new T(e,o,r);function Ge(e,o){const r=e.rand,i=(a,s,l,d,v,m,x)=>e.quad([a-l/2,v,s+d/2],[l,0,0],[0,0,-d],m,x),y=(a,s,l,d,v,m={})=>{const x=q(...s),b=q(...l),A=new i0().lookAt(x,b,q(.01,1,.02));A.setPosition(x.clone().add(b).multiplyScalar(.5)),a.add(new j0(d,d,x.distanceTo(b)),A,v,{grain:b.clone().sub(x).normalize(),stroke:[d*1.1,.16],...m})},k=(a,s,l,d,v,m={})=>e.add(new W0(d,7,5),e.place(a,s,l),v,{smooth:!0,stroke:[d*.7,d*1.1],...m}),u=(a,s,l,d,v=.035)=>e.stroke(q(a,s,l),q(...d).normalize(),q(.2,1,.1),v*.55,v,"glint",1,.014),g=(a,s,l,d,v,m,x,b,A=1)=>e.stroke(q(a,s,l),d,v,m,x,b,A,.006),f=(a,s,l,d)=>i(a,s,l,d,.027,"umbra",{stroke:[.09,.24],density:1.7});f(1.2,.62,1.55,.92),f(1.2,1.42,.5,.36),f(.2,.98,.5,.36),f(-1.16,-1.05,.72,.6),f(1.95,-1.3,2,.2),f(.62,-1.33,.56,.16),f(-2.4,1.72,.2,1.2),f(-1.5,-1.62,.4,.34);{const a=q(.07,.029,1.72),s=q(1.1,0,0),l=q(1.6,0,-.62);for(const d of[0,1])for(const v of[0,1]){const m=a.clone().addScaledVector(s,d*.53).addScaledVector(l,v*.53);e.quad(m.toArray(),s.clone().multiplyScalar(.47).toArray(),l.clone().multiplyScalar(.47).toArray(),"moon",{grain:"v",stroke:[.1,.26],density:2.2})}}i(.9,.6,1.3,.24,.794,"crimson",{stroke:[.05,.14]}),i(.9,.735,1.3,.03,.796,"ochre",{stroke:[.025,.1]}),i(.9,.465,1.3,.03,.796,"ochre",{stroke:[.025,.1]}),k(1.11,.9,.7,.045,"crimson"),k(1.19,.9,.76,.045,"green"),k(1.16,.905,.66,.04,"crimson"),u(1.1,.94,.72,[-.6,.7,-.2],.025),u(1.18,.94,.76,[-.6,.7,-.2],.025),e.round(.5,.8,.33,.11,.012,"cream",{stroke:[.04,.07]}),e.box(.5,.835,.33,.09,.05,.06,"ochre",{stroke:[.03,.05],rotY:.5}),y(e,[.34,.8,.27],[.56,.8,.2],.012,"iron"),e.round(1.4,.89,.8,.06,.2,"cream",{top:.042,stroke:[.04,.08]});for(let a=0;a<7;a++){const s=a/7*Math.PI*2;e.stroke(q(1.4+Math.cos(s)*.058,.88,.8+Math.sin(s)*.058),q(Math.cos(s),0,Math.sin(s)),q(-Math.sin(s),0,Math.cos(s)),.018,.045,"blue",1,.006)}u(1.36,.93,.76,[-.7,.4,-.5]),u(1.29,.86,.4,[-.8,.4,-.2],.025);for(let a=0;a<16;a++)g(-2.598,1.21+.22*r(),-.55+1.1*r(),q(1,0,0),q(0,1,(r()-.5)*.5),.07,.17,"soot",.8+.5*r());e.round(-2.74,.62,0,.11,.16,"iron",{top:.14,stroke:[.05,.09]}),y(e,[-2.74,.72,0],[-2.74,1.19,0],.014,"iron"),u(-2.63,.66,.04,[1,.3,.2]),y(e,[-2.06,.09,-.86],[-2.5,1.02,-.74],.018,"iron"),y(e,[-2,.09,-.74],[-2.46,.95,-.68],.018,"iron"),e.box(-2.03,.1,-.74,.12,.02,.1,"iron",{stroke:[.04,.06]}),u(-2.14,.3,.74,[.4,.7,-.6]),u(-2.59,1.71,-.72,[1,.4,.2]),u(-2.62,1.67,-.48,[1,.4,.2],.025),u(-2.6,1.74,.28,[1,.4,-.2]),u(-2.93,1.67,-1.3,[1,.1,.3],.05),u(-2.93,1.47,-1.71,[1,.1,.3],.04);for(const a of[-.9,.9])o.box(a,2.44,0,.16,.16,4.8,"wood",{grain:"z",stroke:[.14,.6],tone:.72});const c=new i0().makeRotationX(Math.PI);for(const[a,s]of[[-1.5,"green"],[-1.12,"ochre"],[-.74,"green"],[1.9,"ochre"]])e.add(new _0(.09,.34,6),e.place(-.9,2.14,a).multiply(c),s,{stroke:[.03,.1],grain:q(0,1,0),tone:.85}),y(e,[-.9,2.3,a],[-.9,2.37,a],.012,"wood");for(let a=0;a<6;a++)k(.9+(a%2?.035:-.035),2.3-a*.075,-1.6,.045,a%3?"cream":"ochre");y(e,[.9,2.36,.6],[.9,2.08,.6],.012,"iron"),e.round(.9,2.06,.6,.085,.03,"iron",{top:.03,stroke:[.04,.05]}),e.round(.9,1.985,.6,.045,.11,"flame",{stroke:[.03,.06]}),e.round(.9,1.92,.6,.06,.025,"iron",{stroke:[.04,.05]});const t=(a,s,l,d,v)=>{for(const[m,x]of[[0,0],[.5,0],[0,.5],[.5,.5]])for(const[b,A]of[[0,0],[1,0],[0,1],[1,1]])for(let V=0;V<(A?2:4);V++){const I=b?-1:1,W=A?-1:1,E=(.1+.8*r())*Math.PI/2,_=.05+.09*r(),h=Math.cos(E)*I,D=Math.sin(E)*W,z=q(...a).addScaledVector(s,(m+b*.5)*l+I*.035+h*_/2).add(q(0,(x+A*.5)*d+W*.03+D*_/2,0));e.stroke(z,v,q(0,D,0).addScaledVector(s,h),.024,_,"frost",.7+.5*r(),.002)}};t([-.9,1,-2.385],q(1,0,0),1.2,.9,q(0,0,1)),t([-1.7,1,2.385],q(1,0,0),1.1,.9,q(0,0,-1)),t([2.985,1,.1],q(0,0,1),1.2,.9,q(-1,0,0)),e.round(-1.45,1.05,2.3,.055,.1,"crimson",{top:.07,stroke:[.04,.07]}),e.add(new _0(.1,.24,6),e.place(-1.45,1.22,2.3),"green",{stroke:[.03,.09],grain:q(0,1,0)}),e.box(2.9,1.02,1.06,.14,.04,.2,"blue",{stroke:[.04,.1]}),e.box(2.9,1.06,1.05,.13,.035,.18,"crimson",{stroke:[.04,.1],rotY:.2});for(let a=1;a<5;a++)for(let s=-2.33;s<-1.37;s+=.085)e.stroke(q(.95+.28*a,.542,s),q(0,1,0),q(0,0,1),.012,.05,"cream",1,.004);for(let a=1;a<3;a++)for(let s=.98;s<2.34;s+=.085)e.stroke(q(s,.542,-2.36+.333*a),q(0,1,0),q(1,0,0),.012,.05,"cream",1,.004);e.box(2.42,.66,-1.62,.3,.1,.32,"teal",{stroke:[.06,.12],rotY:.3});for(let a=0;a<9;a++){const s=a/9*Math.PI*2;e.stroke(q(2.6+Math.cos(s)*.12,.688,-1.86+Math.sin(s)*.2),q(0,1,0),q(-Math.sin(s),0,Math.cos(s)),.02,.05,a%2?"crimson":"blue",1,.004)}e.box(2.88,1.6,-1.75,.2,.035,1,"wood",{grain:"z"}),["crimson","ochre","crimson","green","ochre"].forEach((a,s)=>{const l=-2.15+s*.2;e.round(2.88,1.69,l,.055,.14,a,{stroke:[.035,.07]}),e.round(2.88,1.77,l,.058,.025,"cream",{stroke:[.03,.05]}),u(2.83,1.71,l+.02,[-1,.3,.3],.03)});for(const a of[1.25,1.75])for(let s=0;s<9;s++)g(-2.6+r()*(a>1.5?.8:1.15),a+.1+.1*r(),-2.188,q(0,0,1),q(1,0,0),.012,.035,"ochre",1.3);["teal","cream","crimson","ochre"].forEach((a,s)=>e.round(-2.5+s*.27,1.13,-2.3,.04,.08,a,{stroke:[.03,.05]}));{const a=q(.98,-.2,0),s=q(.2,.98,0),l=q(0,0,1);for(const d of[1.33,1.71])for(const v of[1.33,1.61,1.89,2.17])for(let m=0;m<9;m++){const x=m/9*Math.PI*2,b=q(-2.69,d,v).addScaledVector(a,.016);e.stroke(b.addScaledVector(s,Math.sin(x)*.085).addScaledVector(l,Math.cos(x)*.085),a,s.clone().multiplyScalar(Math.cos(x)).addScaledVector(l,-Math.sin(x)),.016,.034,"blue",1,.004)}}for(const a of[-1.6,-.95,-.3])for(const[s,l,d]of[[.2,.058,"ochre"],[.1,.062,"blue"]])e.quad([a,l,.1+s],[s,0,-s],[-s,0,-s],d,{stroke:[.05,.1]});for(let a=-.68;a<.9;a+=.055)e.stroke(q(.25,.031,a),q(0,1,0),q(1,0,(r()-.5)*.4),.018,.1,"cream",.8+.3*r(),.002);i(1.75,2.05,.9,.5,.03,"ochre",{stroke:[.05,.14],tone:.8}),i(1.75,2.17,.9,.05,.034,"crimson",{stroke:[.03,.1]}),i(1.75,1.93,.9,.05,.034,"crimson",{stroke:[.03,.1]}),i(2.6,1.85,.6,.5,.028,"teal",{stroke:[.06,.14],tone:.55,density:.7});for(const a of[1.78,1.94])e.box(2.62,.14,a,.1,.26,.11,"soot",{stroke:[.05,.1],tone:1.6}),e.box(2.56,.05,a,.22,.08,.11,"soot",{stroke:[.05,.1],tone:1.6});y(e,[2.8,.03,2.12],[2.9,1.95,2.3],.07,"crimson",{stroke:[.05,.3]}),y(e,[2.68,.03,2.2],[2.8,1.92,2.32],.07,"crimson",{stroke:[.05,.3]}),y(e,[2.58,.03,2.28],[2.62,1.5,2.34],.02,"wood");for(const a of[-.22,.14]){e.add(new xe(.16,.016,4,12),e.place(a,1.5,2.36,0,[.62,1.5,1]),"wood",{stroke:[.02,.08]});for(const s of[-.08,.02,.12])y(e,[a-.09,1.5+s,2.36],[a+.09,1.5+s,2.36],.01,"cream")}e.box(-1.45,.475,-1,.44,.05,.44,"teal",{stroke:[.06,.12]});{const a=q(-1,0,0),s=q(0,1,0),l=2.95;e.box(2.975,1.5,-.6,.03,.54,.68,"wood",{tone:.65}),e.quad([2.957,1.27,-.9],[0,0,.6],[0,.46,0],"ochre",{stroke:[.05,.09],tone:.95});for(let d=0;d<9;d++)g(l,1.29+.05*r(),-.88+.56*r(),a,q(0,.1,1),.03,.09,"fur",.7+.5*r());for(const d of[-.84,-.71,-.47,-.38])g(l,1.5,d,a,s,.022+.012*r(),.34,"soot",1.4);for(let d=0;d<16;d++)g(l,1.56+.14*r(),-.88+.56*r(),a,q(0,r()-.5,1),.04,.07,d%3?"crimson":"fur",.9+.3*r());g(l-.002,1.5,-.6,a,q(0,1,.5),.018,.2,"glint",.75),g(l-.003,1.365,-.6,a,s,.026,.06,"blue",1.2),g(l-.004,1.402,-.6,a,q(0,0,1),.012,.036,"glint",.9)}}const b0=(e,o,r)=>new T(e,o,r),Ve=.654,ve=e=>4.25-Ve*Math.abs(e),K0=(e,o)=>.22+.12*H(e*.8+3,o*.9)+.05*H(e*2.3,o*2.1+5)+.07*Math.exp(-((o/.5)**2));function $e(e){const{rand:o}=e,r={grain:"v",stroke:[.14,.6]};e.quad([-3.55,2.138,3],[0,1.962,-3],[7.1,0,0],"frame",r),e.quad([3.55,2.138,-3],[0,1.962,3],[-7.1,0,0],"frame",r),e.quad([-3.55,2.138,3],[7.1,0,0],[0,.15,0],"frame",{stroke:[.12,.6]}),e.quad([3.55,2.138,-3],[-7.1,0,0],[0,.15,0],"frame",{stroke:[.12,.6]});const i={stroke:[.12,.6]};e.quad([-3.55,2.138,3],[0,.15,0],[0,1.962,-3],"frame",{...i,grain:"v"}),e.quad([-3.55,2.138,-3],[0,1.962,3],[0,.15,0],"frame",i),e.quad([3.55,2.138,3],[0,1.962,-3],[0,.15,0],"frame",i),e.quad([3.55,2.138,-3],[0,.15,0],[0,1.962,3],"frame",{...i,grain:"v"});const y=[-3.58,-3.68,-3.48],k=[.04,.6,1];for(let c=-3.2;c<3.21;c+=.4)y.push(c),k.push(1);y.push(3.48,3.68,3.58),k.push(1,.6,.04);const u=[2.86,2.5,2.14,1.78,1.42,1.06,.7,.35,0],g=y.length,f=3+u.length;for(const c of[1,-1]){const t=new Float32Array(g*f*3);for(let x=0;x<f;x++)for(let b=0;b<g;b++){const A=y[b],V=k[b],I=.05*H(A*1.1,7.3+c);let W,E;x===0?(W=3.03,E=2.25):x===1?(W=3.13+I,E=2.25+.1*V):x===2?(W=3.09+I,E=2.25+.25*V):(W=u[x-3],E=ve(W)+K0(A,W*c)*V),t.set([A,E,W*c],(b+x*g)*3)}const a=[],s=[];for(let x=0;x<f-1;x++)for(let b=0;b<g-1;b++){const A=b+x*g,V=A+1,I=V+g,W=A+g;(x<2?a:s).push(...c>0?[A,V,I,A,I,W]:[A,I,V,A,W,I])}const l=new E0;l.setAttribute("position",new ae(t,3)),l.setIndex([...a,...s]),l.computeVertexNormals();const d=x=>{const b=new E0;return b.setAttribute("position",l.attributes.position),b.setAttribute("normal",l.attributes.normal),b.setIndex(x),b},v=new i0;e.add(d(s),v,"snow",{smooth:!0,free:!0,lift:.02,grain:b0(0,-.55,c*.84),stroke:[.3,.62],density:2.1}),e.add(d(a),v,"snow",{smooth:!0,grain:b0(1,0,0),stroke:[.15,.32],density:1.7});const m=b0(0,.84,c*.55);for(let x=0;x<260;x++){const b=-3.3+6.6*o(),A=(.15+2.6*o())*c,V=K0(b,A)-.22,I=b0(b,ve(A)+K0(b,A)+.05,A),W=b0(1,(o()-.5)*.3,(o()-.5)*.5);V>.05?e.stroke(I,m,W,.07,.24+.2*o(),"ice",1,.01):V<-.06&&x%2&&e.stroke(I,m,b0(.3,-.55,c*.84),.2,.45+.3*o(),"snow",.72,.01)}for(let x=0;x<26;x++){const b=-3.4+6.8*o(),A=.14+.45*o()*o();e.stroke(b0(b,2.26-A/2,c*3.07),b0(0,0,c),b0(0,1,0),.045,A,"ice",1,.01)}}}const a0=(e,o,r)=>new T(e,o,r);function et(e){const o=["foxhollow","facet"].includes(new URLSearchParams(location.search).get("scene")),r=[X.x,X.y,X.z],i=(n,w,p)=>a0(X.x+n,X.y+w,X.z+p),y=i(-2.4,.6,0),k=i(.6,1.03,.5);e.uFire={value:new ce(y.x,y.y,y.z,1)},e.uCandle={value:new ce(k.x,k.y,k.z,.5)},e.uPane={value:i(-.3,1.45,-2.4)},e.uWarm.value[0].set(...i(-1.15,1.3,2.75).toArray(),.75),e.uWarm.value[1].set(...i(1.75,1.1,2.75).toArray(),1.1),e.uWarm.value[2].set(...i(-.3,1.3,-2.75).toArray(),-.7),e.uRoom.value.set(X.x,X.z,3.15,2.55);const u=me(e,{origin:r,seed:811,haze:!0,order:3,head:J,receiver:w0.cabin,palettes:{log:{l:o?[.34,.24,.38]:[.2,.19,.2],m:o?[.18,.12,.27]:[.085,.075,.09],s:o?[.065,.045,.14]:[.028,.026,.045],own:[.55,.36,.2]},snow:{l:o?[.78,.8,.98]:[.42,.6,.74],own:[.95,.95,.95]},stone:{l:o?[.48,.43,.61]:[.22,.26,.3],m:o?[.21,.18,.34]:[.09,.11,.14],s:o?[.07,.055,.17]:[.03,.04,.06],own:[.5,.45,.4]},frame:{l:o?[.17,.12,.29]:[.13,.12,.13],m:o?[.08,.055,.16]:[.06,.055,.065],s:o?[.025,.018,.075]:[.022,.02,.035],own:[.4,.26,.15]},door:{l:o?[.55,.29,.43]:[.2,.17,.17],m:o?[.29,.13,.28]:[.09,.075,.08],s:o?[.1,.045,.14]:[.03,.026,.04],own:[.62,.36,.18]},ice:{l:[.5,.75,.85],m:[.25,.45,.6],s:[.1,.2,.35],own:[1,.9,.7]},pane:{l:[1,.7,.28],glow:!0}},light:`
      vec3 kitPaint(vec3 P, vec3 Nn, int k, float tone, float r) {
        float x = moonOn(P, Nn);
        // snow is never one white: it is packed here and crusted there, and a stroke of it may be laid darker
        vec3 c = k == 1 ? snowPaint(x, r, 0.7 * auroraOn(P.xz, Nn), 0.15 + 0.6 * texture(tNoise, P.xz / 2.7 + P.y * 0.3).r) * mix(1.0, tone, 0.75) : paint3(PAL_L[k], PAL_M[k], PAL_S[k], x, r) * tone;
        c = lampOn(c, PAL_O[k], P, Nn);
        vec3 lit = PAL_L[k] * tone * (0.82 + 0.18 * sin(uTime * 6.0 + P.x * 7.0 + P.y * 5.0));
        return PAL_G[k] > 0.5 ? lit : c;
      }`}),g={rows:.27,stroke:[.27,1.1],detail:!0};u.quad([-3.2,0,2.6],[6.4,0,0],[0,2.4,0],"log",{...g,holes:[[.234,.406,.417,.792],[.695,.852,0,.833]]}),u.quad([3.2,0,-2.6],[-6.4,0,0],[0,2.4,0],"log",{...g,holes:[[.453,.641,.417,.792]]}),u.quad([-3.2,0,-2.6],[0,0,5.2],[0,2.4,0],"log",g),u.quad([3.2,0,2.6],[0,0,-5.2],[0,2.4,0],"log",{...g,holes:[[.25,.481,.417,.792]]}),u.quad([3.16,1,1.3],[0,0,-1.2],[0,.9,0],"pane",{stroke:[.14,.22],density:1.3}),u.box(3.21,1.45,.7,.05,.9,.045,"frame"),u.box(3.21,1.45,.7,.05,.045,1.2,"frame"),u.box(3.21,.97,.7,.12,.07,1.34,"frame"),u.box(3.21,1.93,.7,.1,.07,1.34,"frame"),u.box(3.21,1.45,1.335,.1,.96,.07,"frame"),u.box(3.21,1.45,.065,.1,.96,.07,"frame"),u.box(3.3,2,.7,.2,.09,1.4,"snow",{stroke:[.1,.3]}),u.tri([-3.2,2.4,-2.6],[-3.2,2.4,2.6],[-3.2,4.1,0],"log",{stroke:[.24,.8],grain:[0,0,1]}),u.tri([3.2,2.4,2.6],[3.2,2.4,-2.6],[3.2,4.1,0],"log",{stroke:[.24,.8],grain:[0,0,1]}),$e(u),u.box(-3.65,2.45,0,.9,4.9,1,"stone",{stroke:[.17,.26]}),u.box(-3.65,4.99,0,1.02,.18,1.12,"snow",{stroke:[.2,.4]});for(const[n,w,p]of[[-1.7,2.56,1],[.3,-2.56,-1]]){u.quad([n,1,w],[1.1*p,0,0],[0,.9,0],"pane",{stroke:[.14,.22],density:1.3});const M=n+.55*p,P=w+.05*p;u.box(M,1.45,P,.045,.9,.05,"frame"),u.box(M,1.45,P,1.1,.045,.05,"frame"),u.box(M,.97,P,1.24,.07,.12,"frame"),u.box(M,1.93,P,1.24,.07,.1,"frame"),u.box(n-.035*p,1.45,P,.07,.96,.1,"frame"),u.box(n+1.135*p,1.45,P,.07,.96,.1,"frame"),u.box(M,2,w+.1*p,1.3,.09,.2,"snow",{stroke:[.1,.3]})}u.box(1.2,1,2.62,.1,2,.14,"frame"),u.box(2.3,1,2.62,.1,2,.14,"frame"),u.box(1.75,2.05,2.62,1.2,.1,.14,"frame"),o||u.box(2.42,1,3.12,.07,1.96,1,"door",{grain:"y",stroke:[.16,.7]}),u.box(1.75,.03,3,1.5,.06,.7,"stone",{stroke:[.16,.3]}),u.box(-2.6,.45,2.85,1.1,.9,.45,"door",{stroke:[.13,.16],density:1.4}),u.box(-2.6,.95,2.87,1.2,.14,.55,"snow",{stroke:[.2,.4]}),u.box(-.3,1.04,-2.68,1.24,.09,.15,"snow",{stroke:[.1,.3]}),u.box(-1.15,1.04,2.68,1.24,.09,.15,"snow",{stroke:[.1,.3]}),u.box(3.28,1.04,.7,.15,.09,1.3,"snow",{stroke:[.1,.3]});const f=u.build(),c=n=>me(e,{origin:r,seed:n,order:3,head:J,receiver:n===77?w0.cabinCeiling:w0.cabinInside,palettes:{wall:{l:[.8,.46,.2],m:[.42,.2,.11],s:[.13,.062,.065]},floor:{l:[.72,.43,.2],m:[.37,.2,.11],s:[.11,.06,.06]},stone:{l:[.74,.62,.5],m:[.38,.3,.27],s:[.12,.1,.12]},soot:{l:[.2,.1,.07],m:[.08,.045,.04],s:[.03,.02,.03]},wood:{l:[.62,.35,.16],m:[.31,.16,.09],s:[.09,.05,.05]},iron:{l:[.32,.27,.26],m:[.12,.1,.12],s:[.04,.035,.05]},crimson:{l:[.86,.17,.12],m:[.5,.07,.09],s:[.18,.03,.07]},ochre:{l:[.96,.7,.25],m:[.6,.4,.14],s:[.2,.13,.08]},teal:{l:[.2,.56,.55],m:[.1,.3,.34],s:[.04,.11,.16]},blue:{l:[.28,.4,.76],m:[.14,.2,.45],s:[.05,.07,.2]},green:{l:[.32,.6,.3],m:[.14,.32,.17],s:[.05,.12,.09]},cream:{l:[.98,.9,.72],m:[.66,.56,.45],s:[.24,.2,.22]},fur:{l:[.92,.56,.24],m:[.52,.28,.14],s:[.17,.09,.07]},ember:{l:[1,.42,.07],glow:!0},flame:{l:[1,.86,.5],glow:!0},umbra:{l:[.26,.13,.1],m:[.13,.065,.065],s:[.05,.028,.045]},glint:{l:[1,.93,.7],glow:2},frost:{l:[.5,.72,.82],glow:2},moon:{l:[.36,.44,.46],glow:2}},light:`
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
      }`}),t=c(4127),a=c(77),s={rows:.2,stroke:[.2,1.2],detail:!0},l={rows:.27,stroke:[.27,1.1],detail:!0};t.quad([-3,.02,2.4],[6,0,0],[0,0,-4.8],"floor",s),t.quad([-3,0,-2.4],[6,0,0],[0,2.4,0],"wall",{...l,holes:[[.35,.55,.417,.792]]}),t.quad([3,0,2.4],[-6,0,0],[0,2.4,0],"wall",{...l,holes:[[.125,.292,0,.833],[.6,.783,.417,.792]]}),t.quad([-3,0,2.4],[0,0,-4.8],[0,2.4,0],"wall",l),t.quad([3,0,-2.4],[0,0,4.8],[0,2.4,0],"wall",{...l,holes:[[.521,.771,.417,.792]]}),t.box(2.96,1.45,.7,.05,.9,.04,"wood"),t.box(2.96,1.45,.7,.05,.04,1.2,"wood"),t.box(2.92,.97,.7,.2,.06,1.36,"wood",{grain:"z"}),t.box(2.96,1.93,.7,.08,.07,1.32,"wood"),t.box(2.96,1.45,.07,.08,.96,.07,"wood"),t.box(2.96,1.45,1.33,.08,.96,.07,"wood"),t.box(2.91,2.04,.7,.035,.035,1.9,"iron");for(const n of[-.26,1.3])t.quad([2.94,.86,n],[0,0,.36],[0,1.17,0],"crimson",{grain:"v",stroke:[.06,.4]});t.round(2.88,1.07,.38,.022,.14,"cream",{stroke:[.03,.06]}),t.stroke(a0(2.88,1.19,.38),a0(-.9,.2,.3).normalize(),a0(0,1,0),.045,.09,"flame",1,.01),t.tri([-3,2.4,2.4],[-3,2.4,-2.4],[-3,3.95,0],"wall",{stroke:[.24,.8],grain:[0,0,1]}),t.tri([3,2.4,-2.4],[3,2.4,2.4],[3,3.95,0],"wall",{stroke:[.24,.8],grain:[0,0,1]}),a.quad([3,2.4,2.4],[-6,0,0],[0,1.55,-2.4],"wood",{...s,tone:.7}),a.quad([-3,2.4,-2.4],[6,0,0],[0,1.55,2.4],"wood",{...s,tone:.7});const d={stroke:[.15,.22]};t.box(-2.8,.6,-.78,.4,1.2,.34,"stone",d),t.box(-2.8,.6,.78,.4,1.2,.34,"stone",d),t.box(-2.8,1.36,0,.4,.32,1.9,"stone",d),t.box(-2.86,2,0,.28,.96,1.5,"stone",d),t.box(-2.5,.04,0,1,.08,2,"stone",{stroke:[.2,.3]}),t.quad([-2.97,.08,.61],[0,0,-1.22],[0,1.12,0],"soot",{stroke:[.14,.24]});const v=new i0().makeRotationX(Math.PI/2);t.round(-2.74,.17,-.05,.065,.62,"soot",{turn:v,grain:a0(0,0,1),stroke:[.06,.2]}),t.round(-2.66,.2,.08,.055,.55,"ember",{turn:new i0().makeRotationX(Math.PI/2).premultiply(new i0().makeRotationY(.5)),grain:a0(0,0,1),stroke:[.05,.12]}),t.box(-2.7,.1,0,.34,.04,.6,"ember",{stroke:[.05,.08],density:1.5}),t.box(-2.68,1.55,0,.6,.06,2.06,"wood",{grain:"z",stroke:[.1,.5]}),t.round(-2.66,1.67,-.72,.075,.18,"teal",{stroke:[.05,.1]}),t.round(-2.68,1.65,-.48,.055,.14,"ochre",{stroke:[.04,.08]}),t.round(-2.66,1.7,.28,.06,.24,"blue",{stroke:[.04,.1],top:.03}),t.round(-2.66,1.68,.7,.024,.2,"cream",{stroke:[.03,.08]}),t.stroke(a0(-2.66,1.83,.7),a0(1,0,0),a0(0,1,0),.05,.1,"flame",1,.01),t.add(new W0(.15,9,7),t.place(-2.22,.22,.78,0,[1,.85,1]),"iron",{smooth:!0,stroke:[.06,.1]}),t.round(-2.22,.37,.78,.05,.04,"iron",{stroke:[.04,.05]});for(let n=0;n<9;n++){const w=n<4?0:n<7?1:2,p=n<4?n:n<7?n-4:n-7;t.round(-2.72,.09+w*.15,-1.3-p*.17-w*.085,.078,.5,n%3?"wood":"ochre",{turn:new i0().makeRotationZ(Math.PI/2),grain:a0(1,0,0),stroke:[.06,.2],tone:.8+.3*t.rand()})}t.round(-2.955,1.6,-1.35,.15,.03,"iron",{turn:new i0().makeRotationZ(Math.PI/2),stroke:[.05,.1]}),t.round(-2.955,1.42,-1.75,.11,.03,"iron",{turn:new i0().makeRotationZ(Math.PI/2),stroke:[.05,.1]});const m=(n,w,p,M,P,C,$)=>t.quad([n-p/2,P,w+M/2],[p,0,0],[0,0,-M],C,$),x={stroke:[.06,.15]};m(-.95,.1,2.3,1.6,.03,"ochre",x),m(-.95,.1,2.1,1.4,.036,"teal",x),m(-.95,.1,1.86,1.16,.042,"crimson",x),m(-.95,.1,.8,.44,.048,"ochre",x),m(-.95,.1,.5,.2,.054,"blue",x),t.add(new W0(1,10,7),t.place(-1.55,.16,.42,.5,[.3,.13,.2]),"fur",{smooth:!0,stroke:[.05,.1],grain:a0(1,0,.4)}),t.add(new W0(.085,8,6),t.place(-1.33,.17,.57),"fur",{smooth:!0,stroke:[.04,.06]});for(const n of[-.045,.045])t.add(new _0(.03,.06,5),t.place(-1.32,.26,.57+n),"fur",{stroke:[.02,.04]});t.box(-1.45,.42,-1,.5,.06,.5,"wood",{grain:"x"}),t.box(-1.2,.83,-1,.06,.82,.5,"wood",{grain:"y"});for(const[n,w]of[[-.21,-.21],[-.21,.21],[.21,-.21],[.21,.21]])t.box(-1.45+n,.2,-1+w,.05,.4,.05,"wood",{grain:"y"});t.box(-1.2,1,-1,.1,.5,.54,"crimson",{stroke:[.07,.16]}),t.box(-1.2,.86,-1,.105,.07,.545,"ochre",{stroke:[.05,.12]}),t.box(.9,.76,.6,1.3,.06,.8,"wood",{grain:"x",stroke:[.1,.5]});for(const[n,w]of[[-.57,-.32],[-.57,.32],[.57,-.32],[.57,.32]])t.box(.9+n,.365,.6+w,.07,.73,.07,"wood",{grain:"y"});t.round(.6,.89,.5,.024,.2,"cream",{stroke:[.03,.08]}),t.stroke(a0(.6,1.04,.5),a0(.6,.3,.7).normalize(),a0(0,1,0),.05,.1,"flame",1,.01),t.round(1.15,.825,.72,.13,.07,"teal",{top:.15,stroke:[.05,.09]}),t.box(.95,.845,.38,.28,.11,.15,"ochre",{stroke:[.05,.09],rotY:.4}),t.round(1.32,.84,.42,.045,.1,"crimson",{stroke:[.03,.06]}),m(.47,.82,.17,.24,.795,"cream",{stroke:[.04,.08]}),m(.66,.82,.17,.24,.797,"cream",{stroke:[.04,.08],tone:.9}),t.round(.95,.225,1.38,.17,.45,"wood",{stroke:[.07,.2]}),t.round(-.05,.225,.95,.17,.45,"wood",{stroke:[.07,.2]}),t.box(1.95,.26,-1.86,2,.52,1,"wood",{grain:"x",stroke:[.1,.5]}),t.box(2.94,.62,-1.86,.08,1.24,1,"wood",{grain:"z"}),t.box(2.6,.61,-1.86,.5,.15,.76,"cream",{stroke:[.08,.16]});const b=["crimson","ochre","teal","cream","blue","green","crimson","blue","ochre","green","cream","teal","ochre","crimson","blue"];for(let n=0;n<5;n++){for(let w=0;w<3;w++)m(1.09+n*.28,-2.19+w*.333,.28,.333,.535+.002*((n+w)%2),b[n*3+w],{stroke:[.06,.12]});t.quad([.95+n*.28,.2,-1.355],[.28,0,0],[0,.335,0],b[(n*3+7)%15],{stroke:[.06,.12]})}for(const n of[1.25,1.75]){t.box(-1.97,n,-2.28,1.46,.04,.22,"wood",{grain:"x"});const w=["crimson","blue","green","ochre","cream","teal"];for(let p=-2.64,M=0;p<(n>1.5?-1.75:-1.4);M++){const P=.045+.035*t.rand(),C=.2+.09*t.rand();t.box(p+P/2,n+.02+C/2,-2.27,P,C,.16,w[Math.floor(t.rand()*6)],{grain:"y",stroke:[.04,.12]}),p+=P+.004}}t.round(-1.55,1.87,-2.27,.07,.2,"teal",{stroke:[.04,.09]}),t.round(-1.37,1.84,-2.27,.055,.14,"ochre",{stroke:[.04,.08]});for(const[n,w,p]of[[-.3,-2.36,1],[-1.15,2.36,-1]]){t.box(n,1.45,w,.04,.9,.05,"wood"),t.box(n,1.45,w,1.2,.04,.05,"wood"),t.box(n,.97,w+.04*p,1.36,.06,.2,"wood",{grain:"x"}),t.box(n,1.93,w,1.32,.07,.08,"wood"),t.box(n-.63,1.45,w,.07,.96,.08,"wood"),t.box(n+.63,1.45,w,.07,.96,.08,"wood"),t.box(n,2.04,w+.05*p,1.9,.035,.035,"iron");for(const M of[-1,1]){const P=Math.min(n+M*.6,n+M*.96),C=p>0?P:P+.36;t.quad([C,.86,w+.06*p],[.36*p,0,0],[0,1.17,0],"crimson",{grain:"v",stroke:[.06,.4]})}}for(const n of[-.72,.1])t.round(n,1.07,-2.26,.022,.14,"cream",{stroke:[.03,.06]}),t.stroke(a0(n,1.19,-2.26),a0(.3,.2,.9).normalize(),a0(0,1,0),.045,.09,"flame",1,.01);t.box(-2.74,.45,1.75,.5,.9,1.15,"wood",{grain:"z",stroke:[.1,.4]}),t.box(-2.86,1.4,1.75,.26,1,1.15,"wood",{grain:"y",stroke:[.1,.4],tone:.8});for(const n of[1.18,1.56]){t.box(-2.72,n,1.75,.3,.035,1.12,"wood",{grain:"z"});for(const w of[1.33,1.61,1.89,2.17])t.round(-2.69,n+.15,w,.115,.025,t.rand()<.3?"teal":"cream",{turn:new i0().makeRotationZ(Math.PI/2-.2),stroke:[.05,.08]})}t.round(-2.76,2,1.4,.08,.2,"green",{stroke:[.04,.09]}),t.round(-2.76,1.97,1.72,.065,.14,"crimson",{stroke:[.04,.08]}),t.round(-2.76,2.02,2.05,.07,.24,"ochre",{stroke:[.04,.1],top:.035}),t.round(-2.71,2.05,0,.19,.03,"cream",{turn:new i0().makeRotationZ(Math.PI/2),stroke:[.05,.08]}),t.round(-2.715,2.05,0,.215,.022,"wood",{turn:new i0().makeRotationZ(Math.PI/2),stroke:[.03,.08],tone:.7});for(const[n,w]of[[-.95,"green"],[.93,"ochre"],[1.02,"green"]])t.add(new _0(.07,.3,6),t.place(-2.5,1.36,n).multiply(new i0().makeRotationX(Math.PI)),w,{stroke:[.03,.1],grain:a0(0,1,0)});const A=(n,w,p,M,P,C)=>{t.box(n,w,-2.375,p,M,.03,"wood",{tone:.75}),t.quad([n-p/2+.04,w-M/2+.04,-2.355],[p-.08,0,0],[0,M-.08,0],P,{stroke:[.04,.08]}),t.quad([n-p/4,w-M/4,-2.35],[p/2,0,0],[0,M/3,0],C,{stroke:[.04,.07]})};A(1.35,1.72,.5,.4,"blue","cream"),A(1.95,1.8,.34,.44,"ochre","crimson"),t.box(2.55,1.86,-2.36,.5,.05,.05,"wood"),t.quad([2.36,1.02,-2.33],[.2,0,0],[0,.84,0],"blue",{grain:"v",stroke:[.07,.3]}),t.quad([2.62,1.2,-2.33],[.12,0,0],[0,.66,0],"crimson",{grain:"v",stroke:[.05,.25]}),t.box(.62,.24,-1.86,.5,.48,.9,"teal",{grain:"z",stroke:[.08,.3]}),t.box(.62,.5,-1.86,.54,.05,.94,"wood",{grain:"z"}),t.box(.62,.57,-1.8,.4,.1,.5,"ochre",{stroke:[.06,.14]}),t.box(.62,.65,-1.8,.36,.06,.46,"crimson",{stroke:[.06,.14]}),m(1.9,-.95,1.5,.62,.03,"blue",x),m(1.9,-.95,1.3,.42,.036,"cream",x),m(1.9,-.95,1.1,.24,.042,"blue",x),t.round(-1.75,.13,-1.55,.2,.26,"ochre",{top:.24,stroke:[.05,.1],tone:.8});for(const[n,w,p]of[[-.07,.03,"crimson"],[.08,-.04,"cream"],[0,.09,"teal"]])t.add(new W0(.085,7,5),t.place(-1.75+n,.3,-1.55+w),p,{smooth:!0,stroke:[.04,.06]});Ge(t,a);const V=t.build();f.group.add(a.build().group);const I=t0(n0(58),o0(e,{head:"uniform vec4 uFire;",body:`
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
      }`,uniforms:{uImpasto:{value:.25},uDryGain:{value:.15},uEmissive:{value:1}},minPx:[3,5],maxPx:[300,600],cells:[0,6],depthWrite:!1}),21);I.material.transparent=!0,I.material.blending=T0,I.material.alphaToCoverage=!1;const W=i(-3.65,5.15,0),E=t0(n0(54),o0(e,{head:J,body:`
      void makeDab(inout Dab d) {
        float id = float(gl_InstanceID);
        vec4 r = hash4(id * 3.1 + 9.0);
        float life = fract(r.x + uTime * (0.07 + 0.05 * r.y));
        vec3 P = vec3(${W.x.toFixed(2)}, ${W.y.toFixed(2)}, ${W.z.toFixed(2)});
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
      }`,minPx:[3,5],maxPx:[200,400],cells:[0,8]}),6),_=t0(n0(14),o0(e,{head:J,body:`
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
      }`,uniforms:{uImpasto:{value:.15},uDryGain:{value:.12},uEmissive:{value:1}},minPx:[5,8],maxPx:[300,600],cells:[0,6],depthWrite:!1}),22);_.material.transparent=!0,_.material.blending=T0,_.material.alphaToCoverage=!1;const h=n=>(n.material.transparent=!0,n.material.blending=T0,n.material.alphaToCoverage=!1,n),D=[];for(const n of[[-2.66,1.83,.7],[.6,1.04,.5],[-.72,1.19,-2.26],[.1,1.19,-2.26],[2.88,1.19,.38],[.9,1.985,.6]])for(let w=0;w<3;w++)D.push(...i(...n).toArray(),u.rand()*1e3);const z=h(t0(n0(D.length/4,{aH:[new Float32Array(D),4]}),o0(e,{head:"in vec4 aH;",body:`
      void makeDab(inout Dab d) {
        vec4 r = hash4(aH.w);
        d.pos = aH.xyz + (r.xyz - 0.5) * 0.05;
        d.dir = normalize(r.yzx - 0.5 + vec3(0.0, 0.3, 0.0));
        d.size = vec2(0.16, 0.26) * (0.7 + 0.8 * r.w);
        d.c1 = vec3(1.0, 0.62, 0.24) * 0.075 * (0.8 + 0.2 * sin(uTime * (5.0 + 6.0 * r.x) + r.y * 40.0));
        d.c2 = d.c1 * 1.3;
        d.seed = aH.w;
        d.lift = 0.0;
      }`,uniforms:{uImpasto:{value:.15},uDryGain:{value:.12},uEmissive:{value:1}},minPx:[3,5],maxPx:[300,600],cells:[0,6],depthWrite:!1}),22)),N=i(-2.22,.42,.78),B=h(t0(n0(9),o0(e,{body:`
      void makeDab(inout Dab d) {
        float id = float(gl_InstanceID);
        vec4 r = hash4(id * 4.7 + 6.0);
        float life = fract(r.x + uTime * (0.16 + 0.1 * r.y));
        d.pos = vec3(${N.x.toFixed(3)}, ${N.y.toFixed(3)}, ${N.z.toFixed(3)}) + vec3(0.1 * life * (r.z - 0.3) + 0.03 * sin(uTime * 1.3 + r.w * 20.0), life * 0.7, 0.08 * life * (r.w - 0.5));
        d.dir = vec3(0.3 * sin(uTime + r.z * 9.0), 1.0, 0.0);
        d.size = vec2(0.05, 0.14) * (0.6 + 1.6 * life);
        d.c1 = vec3(0.6, 0.5, 0.42) * 0.09 * sin(life * 3.14159);
        d.c2 = d.c1 * 1.3;
        d.seed = id;
        d.lift = 0.0;
      }`,uniforms:{uImpasto:{value:.15},uDryGain:{value:.12},uEmissive:{value:1}},minPx:[3,5],maxPx:[200,400],cells:[0,6],depthWrite:!1}),22)),R=new q0;R.add(f.group,V.group,I,E,_,z,B);const Y=new d0(new j0(6.6,3.3,5.6).translate(X.x,X.y+1.65,X.z),new R0({side:X0}));Y.frustumCulled=!1;const Q=[[0,1.2,-2.5,3.2,1.2,.1],[-3.1,1.2,0,.1,1.2,2.6],[3.1,1.2,0,.1,1.2,2.6],[-.975,1.2,2.5,2.225,1.2,.1],[2.725,1.2,2.5,.475,1.2,.1],[-2.72,.7,0,.3,.7,1],[.9,.4,.6,.62,.4,.38],[1.95,.3,-1.86,1,.3,.5],[-1.4,.4,-1,.28,.4,.28],[-2.74,.8,1.75,.27,.8,.58],[.62,.25,-1.86,.26,.25,.46],[-3.65,1.2,0,.45,1.2,.5],[-2.6,.45,2.85,.55,.45,.25]].map(([n,w,p,M,P,C])=>({x:X.x+n,y:X.y+w,z:X.z+p,hx:M,hy:P,hz:C})),S=n=>Math.abs(n.x-X.x)<3&&Math.abs(n.z-X.z)<2.45;return{group:R,caster:Y,solid:Q,shell:f.group,counts:{outside:f.count,inside:V.count},inside:S,threshold:n=>S(n)||Math.abs(n.x-X.x-1.75)<.9&&n.z-X.z>=2.45&&n.z-X.z<4.3,update(n){e.uFire.value.w=.92+.1*Math.sin(n*9)+.06*Math.sin(n*23+1)+.05*Math.sin(n*3.7)}}}export{X as C,r0 as E,_e as M,je as S,Ue as a,Je as b,He as c,et as d,Xe as e,Ye as f,Ze as g,Ke as h,Qe as i,v0 as j,f0 as k,Be as p};
