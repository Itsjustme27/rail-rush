// Red alpine express: power car, seven coaches with lit saloons, tail car. Runs on the track beside the route towards smaller s, comes out of its own portal at s = 2716.
import * as THREE from 'three';
import * as T from '../track.js';
import { Geo, mesh, clamp, sst } from './geo.js';
import { ID } from './mat.js';
import { bogie } from './decks.js';
export const PORTAL = 2716; const HOOD = 30, LC = 25.6, NV = 7, LV = T.EXPRESS.len / NV, YR = T.Y_RAIL;   // vehicles of ~27 m
const railD = s => T.railD ? T.railD(s) : T.RAIL_D + 4 * sst(2600, 2715, s);
/** position of the nose along the route, or Infinity before the trigger */
export const expressS = f => { const t = f.t - f.ev.express; return Number.isFinite(f.ev.express) && t >= 0 ? T.EXPRESS.s0 - T.EXPRESS.v * t : Infinity; };
// the rail as a polyline with true arc length; behind the portal it simply continues straight
const A0 = 1300, N = 1700, RX = new Float64Array(N), RZ = new Float64Array(N), RA = new Float64Array(N);
for (let i = 0; i < N; i++) { const s = A0 + i; if (s <= PORTAL + 2) { const a = T.at(s), d = railD(s); RX[i] = a.x + a.lx * d; RZ[i] = a.z + a.lz * d; } else { RX[i] = 2 * RX[i - 1] - RX[i - 2]; RZ[i] = 2 * RZ[i - 1] - RZ[i - 2]; } RA[i] = i ? RA[i - 1] + Math.hypot(RX[i] - RX[i - 1], RZ[i] - RZ[i - 1]) : 0; }
export const railAt = (s, o) => { const u = clamp(s - A0, 0, N - 1.001), i = u | 0, f = u - i; o.x = RX[i] + (RX[i + 1] - RX[i]) * f; o.z = RZ[i] + (RZ[i + 1] - RZ[i]) * f; o.a = RA[i] + (RA[i + 1] - RA[i]) * f; o.tx = RX[i + 1] - RX[i]; o.tz = RZ[i + 1] - RZ[i]; const l = Math.hypot(o.tx, o.tz); o.tx /= l; o.tz /= l; return o; };
const atArc = (a, o) => { let lo = 0, hi = N - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; RA[m] <= a ? lo = m : hi = m - 1; } const f = clamp((a - RA[lo]) / (RA[lo + 1] - RA[lo]), -50, 50); o.x = RX[lo] + (RX[lo + 1] - RX[lo]) * f; o.z = RZ[lo] + (RZ[lo + 1] - RZ[lo]) * f; return o; };
// body section: half width and roof line. y above the rail head
const W = 1.42, SEC = [[1.30, .92], [1.40, 1.06], [W, 1.35], [W, 2.75], [1.375, 3.10], [1.22, 3.45], [.92, 3.70], [.50, 3.82], [0, 3.86]];
const secAt = u => { const n = SEC.length - 1, v = u * n, i = Math.min(n - 1, v | 0), f = v - i; return [SEC[i][0] + (SEC[i + 1][0] - SEC[i][0]) * f, SEC[i][1] + (SEC[i + 1][1] - SEC[i][1]) * f]; };
function body(g, z0, z1, nose) { // v runs over the section from one sill over the roof to the other
  const nz = nose ? 9 : 1, nv = (SEC.length - 1) * 2, zs = u => nose ? z1 - 4.6 * (1 - u) ** 1.0 : z0 + (z1 - z0) * u;
  const P = (u, v) => { const s = v < .5 ? 1 : -1, w = v < .5 ? v * 2 : (1 - v) * 2, [x, y] = secAt(w); if (!nose) return [s * x, y, z0 + (z1 - z0) * u]; const k = u, z = zs(u), q = (z - (z1 - 4.6)) / 4.6, fy = y < 1.3 ? 0 : (y - 1.3) / 2.56, zr = z - Math.pow(q, 1.6) * (Math.pow(fy, 1.35) * 2.9) + 0; void k; return [s * x * (1 - .30 * Math.pow(q, 3.2)), y - .10 * q * q * fy, zr - .55 * Math.pow(q, 5) * (x < 1 ? 0 : 1) * 0]; };
  g.grid(nz, nv, P, (a, b, p) => [p[2], p[1]], true);
  if (nose) { // front face: closes the last ring
    const n = 9, m = 10; g.grid(n, m, (a, b) => { const y0 = .92, y = y0 + (3.76 - y0) * b, f = clamp((y - .92) / 2.94), w = secW(y) * .70, x = (a * 2 - 1) * w, fy = y < 1.3 ? 0 : (y - 1.3) / 2.56, z = z1 - Math.pow(fy, 1.35) * 2.9 + .34 * (1 - (a * 2 - 1) ** 2) * (1 - .3 * f); return [x, y - .10 * fy, z]; }, (a, b, p) => [p[2], p[1]]); }
}
const secW = y => { for (let i = 0; i < SEC.length - 1; i++) if (y <= SEC[i + 1][1]) { const f = (y - SEC[i][1]) / (SEC[i + 1][1] - SEC[i][1]); return SEC[i][0] + (SEC[i + 1][0] - SEC[i][0]) * clamp(f); } return 0; };
const SURF = /* glsl */`{ // vP = vehicle space, vCol.w: 0 body, 1 running gear, 2 roof equipment, 3 lamp glass, 4 gangway   vCol.r: 1 = has a cab at +z
vec3 p=vP;float ax=abs(p.x),fw=max(length(fwidth(p)),1e-4),id=vCol.w,cab=vCol.r,H=${(LC / 2).toFixed(2)};vec4 a=texture2D(uNz,vec2(p.z,p.y+p.x*.6)*.11),b=texture2D(uNz,vec2(p.z+p.x,p.y)*.8);
if(id<.5){float zn=H-p.z;bool side=abs(vLN.x)>.5&&p.y<3.12;float front=cab*step(zn,3.4);
 vec3 red=vec3(.36,.0085,.0095),c=red,gy=vec3(.60,.61,.62);c=mix(c,vec3(.12,.125,.13),smoothstep(3.36-fw,3.36+fw,p.y)*(1.-front));                                // roof
 float up=cab*smoothstep(3.7,3.9,zn+(p.y-1.4)*.6)*smoothstep(5.2,5.0,zn+(p.y-1.4)*.6);c=mix(c,gy,smoothstep(.12+fw,.12-fw,abs(p.y-1.44)));c=mix(c,gy,up*step(p.y,3.36));c=mix(c,vec3(.035,.037,.04),smoothstep(1.12+fw,1.12-fw,p.y));
 s.rough=.20;float gl=0.;
 if(side){float bay=(p.z+H)/1.82,f=fract(bay),k=floor(bay),in_=step(1.9,H-abs(p.z)-1.2-cab*step(0.,p.z)*3.3);vec2 e=vec2(abs(f-.5)*1.82-.74,abs(p.y-2.34)-.46);float win=in_*smoothstep(fw,-fw,max(e.x,e.y)),bd=in_*smoothstep(.62+fw,.62-fw,abs(p.y-2.34));c=mix(c,vec3(.014,.015,.017),bd*.94);
  float dz=abs(abs(p.z)-(H-1.9));if(cab<.5||p.z<0.){float dr=smoothstep(.70+fw,.70-fw,dz)*step(p.y,3.1);c=mix(c,gy*.9,dr);c=mix(c,vec3(.02),dr*smoothstep(.025+fw,.0,abs(dz)-.0));vec2 w2=vec2(abs(dz-.35)-.20,abs(p.y-2.3)-.42);float dw=smoothstep(fw,-fw,max(w2.x,w2.y));win=max(win,dw*.8);c=mix(c,vec3(.01),dw);}
  if(win>.01){ // saloon behind the glass: one ray against ceiling lights, seats and the far wall
   vec3 d=normalize((vW-uCam)*mat3(uBX,vec3(0.,1.,0.),uBZ));float sx=sign(p.x);vec3 q=p+d*min(1.35/max(abs(d.x),.05),6.);float cl=smoothstep(2.62,2.95,q.y),st=step(q.y,2.12+.10*sin(q.z*6.9))*step(.35,fract(q.z/.95)),ps=step(.62,hash21(vec2(floor(q.z/.95),k)))*smoothstep(.17,.11,length(vec2((fract(q.z/.95)-.6)*.95,q.y-2.26)));
   vec3 in3=mix(vec3(.62,.47,.31),vec3(1.5,1.25,.95),cl);in3=mix(in3,vec3(.16,.045,.04),st);in3=mix(in3,vec3(.07,.05,.045),ps);float lt=step(.12,hash21(vec2(k,floor(vCol.g*9.+.5))));s.emit+=in3*vec3(1.,.80,.55)*(.55+.25*lt)*win*mix(.75,.95,uNight);c=mix(c,vec3(.004),win);s.rough=mix(s.rough,.03,win);gl=win;}}
 if(front>.5){vec2 g=vec2(ax,p.y);float ws=smoothstep(fw,-fw,max(abs(p.y-2.66)-.60,ax-(1.24-.22*(p.y-2.1))))*step(zn,3.0);float sp=smoothstep(.035+fw,.035-fw,ax);c=mix(c,vec3(.006,.007,.008),ws*(1.-sp));s.rough=mix(s.rough,.025,ws);s.emit+=vec3(.05,.045,.035)*ws*(1.-sp);
  float bk=smoothstep(fw,-fw,max(abs(p.y-1.62)-.17,abs(ax-.72)-.33))*step(zn,1.6);c=mix(c,vec3(.01),bk);vec2 l0=g-vec2(.56,1.62),l1=g-vec2(.86,1.62);float r=min(length(l0),length(l1)),lm=smoothstep(.115,.095,r)*step(zn,1.8);float ld=smoothstep(.045,.03,length(g-vec2(0.,3.48)))*step(zn,3.6);s.emit+=uLamp*vec3(1.,.90,.74)*(lm*(18.+40.*smoothstep(.07,.02,r))+ld*30.);}
 float gr=smoothstep(.45,.8,a.r*.6+b.g*.25+.35*smoothstep(1.7,.9,p.y))*(1.-gl);c=mix(c,vec3(.060,.050,.040),gr*.55);s.albedo=c*(.92+.12*a.g);s.rough=mix(s.rough,.5,gr*.7);}
else if(id<1.5){s.albedo=mix(vec3(.030,.027,.024),vec3(.08,.06,.045),a.g);s.rough=.7;}
else if(id<2.5){s.albedo=vec3(.055,.057,.06)*(.7+.5*a.g);s.rough=.5;}
else if(id<3.5){s.emit=vec3(1.6,.05,.02)*uLamp;s.albedo=vec3(.1,.01,.01);s.rough=.3;}
else{s.albedo=vec3(.016)*(.5+.8*fract(p.z*7.));s.rough=.8;}}`;
const CUT = 'if(dot(vW-uPor.xyz,uPd)>uPor.w)discard;';
export async function createExpress(ctx, mats, glows, tex) {
  const { R, lit } = ctx, por = railAt(PORTAL, {}), Q = new THREE.Vector3(1, 0, 0), uni = { uNz: { value: tex.noise }, uLamp: { value: 1 }, uPor: { value: new THREE.Vector4(por.x, YR, por.z, HOOD - 2) }, uPd: { value: new THREE.Vector3(por.tx, 0, por.tz) }, uBX: { value: Q.clone() }, uBZ: { value: new THREE.Vector3(0, 0, 1) } };
  const mk = b => lit({ name: 'express', spec: true, uniforms: { ...uni, uBX: { value: new THREE.Vector3() }, uBZ: { value: new THREE.Vector3() } }, decl: 'varying vec3 vP;varying vec3 vLN;', fdecl: 'uniform sampler2D uNz;uniform float uLamp;uniform vec4 uPor;uniform vec3 uPd,uBX,uBZ;' + b, vert: 'vP=p;vLN=n;', cut: CUT, surf: SURF });
  // ---- geometry, vehicle space: +z = direction of travel, y = 0 rail head ----
  const gear = g => { g.set([0, 0, 0], 1); g.box(-1.36, 1.36, .45, .95, -5.4, 5.4, 'lrbfk'); for (const e of [-1, 1]) { const n0 = g.p.length / 3; bogie(g, 0, e * 8.9, 0, 2.5, .46, 8); for (let i = n0; i < g.p.length / 3; i++) { g.c[i * 4] = 0; g.c[i * 4 + 3] = 1; } } };
  const roof = g => { g.set([0, 0, 0], 2); for (const z of [-8, -2.6, 2.6, 8]) g.box(-.75, .75, 3.76, 4.02, z - 1.1, z + 1.1, 'lrtfk'); };
  const gang = (g, z, e) => { g.set([0, 0, 0], 4).box(-.62, .62, 1.1, 3.3, Math.min(z, z + e * .72), Math.max(z, z + e * .72), 'lrtb'); };
  const endcap = (g, z, e, c) => { g.set([c, 0, 0], 4); const P = []; for (let i = 0; i <= 16; i++) { const v = i / 16, s = v < .5 ? 1 : -1, w = v < .5 ? v * 2 : 2 - v * 2, [x, y] = secAt(w); P.push([s * x, y]); } const o = g.v(0, 2.2, z, 0, 0, e, 0, 0), id = P.map(p => g.v(p[0], p[1], z, 0, 0, e, 0, 0)); for (let i = 0; i < 16; i++) e > 0 ? g.tri(o, id[i], id[i + 1]) : g.tri(o, id[i + 1], id[i]); };
  const H = LC / 2, car = (nose) => { const g = new Geo(); g.set([nose ? 1 : 0, 0, 0], 0); if (nose) { body(g, -H, H - 4.6, false); body(g, 0, H, true); endcap(g, -H, -1, 1); gang(g, -H, -1); g.set([0, 0, 0], 1).box(-1.15, 1.15, .22, .95, H - 1.5, H - .12, 'lrbfk'); g.box(-.10, .10, .85, 1.10, H - .3, H + .34); for (const s of [-1, 1]) { g.lathe('z', [s * .86, 1.02, H - .1], [[.10, 0], [.10, .32], [.19, .33], [.19, .40], [0, .43]], 9); } roof(g);
      g.set([0, 0, 0], 2); const pz = -6.2; for (const s of [-1, 1]) { g.bar([s * .5, 4.0, pz], [s * .35, 4.75, pz - 1.0], .05); g.bar([s * .35, 4.75, pz - 1.0], [s * .55, 5.45, pz + .2], .04); } g.box(-.85, .85, 5.44, 5.50, pz + .1, pz + .3); } else { body(g, -H, H, false); endcap(g, -H, -1, 0); endcap(g, H, 1, 0); gang(g, H, 1); gang(g, -H, -1); roof(g); } gear(g); return g; };
  const G1 = car(true), G2 = car(false), g1 = G1.build(), g2 = G2.build(), cast = new Geo().box(-1.4, 1.4, .3, 3.8, -H, H, 'lrtfk').build(), veh = [], grp = new THREE.Group(); grp.matrixAutoUpdate = false; grp.name = 'express'; R.scene.add(grp);
  for (let i = 0; i < NV; i++) { const nose = i === 0 || i === NV - 1, m = mk(''), o = new THREE.Mesh(nose ? g1 : g2, m); if (i) m.fragmentShader = veh[0].o.material.fragmentShader; o.name = 'express' + i; o.matrixAutoUpdate = false; o.visible = false; grp.add(o); R.addCaster(o, { geometry: cast, plain: true }); veh.push({ o, m }); }
  // every vehicle needs its own body axes for the window rays: same program, different uniform values
  const lampW = [glows.add(null, 0, -999, 0, 0, 0, 0, 1), glows.add(null, 0, -999, 0, 0, 0, 0, 1), glows.add(null, 0, -999, 0, 0, 0, 0, 1)];
  // ---- portal and avalanche hood ----
  const pg = new Geo(); { const p = new THREE.Matrix4().makeRotationY(Math.atan2(por.tx, por.tz)).setPosition(por.x, YR, por.z); pg.at(p, () => { const w = 2.45, hs = 4.1, R0 = w, arch = (r, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return [Math.cos(a) * r, hs + Math.sin(a) * r]; }), A = arch(R0), B = arch(R0 + .75);
    const L = HOOD, z0 = 0;                                                    // ring of voussoirs, slightly proud of the wall
      for (let i = 0; i < 10; i++) { const q = i & 1 ? [.56, .5, .5] : [.46, .5, .5]; pg.set(q, ID.stone); const a = A[i], b = A[i + 1], c = B[i + 1], d = B[i]; pg.quad([b[0], b[1], z0 - .18], [a[0], a[1], z0 - .18], [d[0], d[1], z0 - .18], [c[0], c[1], z0 - .18], [[i * .9, .1], [i * .9 + .75, .1], [i * .9 + .75, .5], [i * .9, .5]]); pg.quad([d[0], d[1], z0 - .18], [d[0], d[1], z0], [c[0], c[1], z0], [c[0], c[1], z0 - .18]); }
      // front wall around the opening
      const top = 8.6, X = 4.4; for (const s of [-1, 1]) { const f = (x0, x1, y0, y1) => { const a = Math.min(s * x0, s * x1), b = Math.max(s * x0, s * x1); pg.set([.5, .5, .5], ID.stone).quad([b, y0, z0], [a, y0, z0], [a, y1, z0], [b, y1, z0], [[b, y0], [a, y0], [a, y1], [b, y1]]); }; f(w, X, -3.6, hs); f(w + .75, X, hs, top); for (let i = 0; i < 5; i++) { const a = B[i], b = B[i + 1]; pg.set([.5, .5, .5], ID.stone).quad([s * a[0], a[1], z0], [s * b[0], b[1], z0], [s * b[0], top, z0], [s * a[0], top, z0], [[a[0], a[1]], [b[0], b[1]], [b[0], top], [a[0], top]]); const k = pg.i.length; if (s < 0) { for (let j = k - 6; j < k; j += 3) { const t = pg.i[j + 1]; pg.i[j + 1] = pg.i[j + 2]; pg.i[j + 2] = t; } } const n0 = pg.p.length / 3 - 4; for (let j = 0; j < 4; j++) { const q = new THREE.Vector3(0, 0, -1).transformDirection(p); pg.n[(n0 + j) * 3] = q.x; pg.n[(n0 + j) * 3 + 1] = q.y; pg.n[(n0 + j) * 3 + 2] = q.z; } } }
      pg.set([.5, .5, .5], ID.stone).box(-X - .15, X + .15, top, top + .45, -.25, .8); pg.quad([-X, -3.6, 0], [-X, -3.6, L], [-X, top, L], [-X, top, 0], [[0, 0], [L, 0], [L, top + 3.6], [0, top + 3.6]]); pg.quad([X, -3.6, L], [X, -3.6, 0], [X, top, 0], [X, top, L], [[0, 0], [L, 0], [L, top + 3.6], [0, top + 3.6]]); pg.quad([-X, top, L], [X, top, L], [X, top, 0], [-X, top, 0]);
      for (let k = 0; k < 4; k++) pg.box(-X - .5, -X, -3.6, 6.8, 3 + k * 7.2, 4.2 + k * 7.2, 'lfkt');
    // inside: dark lining, lamps, closed end
    pg.set([0, 0, 0], ID.void); for (let i = 0; i < 10; i++) { const a = A[i], b = A[i + 1]; pg.quad([a[0], a[1], L], [a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], L]); const n = pg.i.length; for (let j = n - 6; j < n; j += 3) { const t = pg.i[j + 1]; pg.i[j + 1] = pg.i[j + 2]; pg.i[j + 2] = t; } } pg.quad([w, -.2, 0], [w, -.2, L], [w, hs, L], [w, hs, 0]).quad([-w, -.2, L], [-w, -.2, 0], [-w, hs, 0], [-w, hs, L]).quad([-w, -.2, L], [w, -.2, L], [w, -.2, 0], [-w, -.2, 0]); pg.quad([w, -.2, L - .1], [-w, -.2, L - .1], [-w, hs + w, L - .1], [w, hs + w, L - .1]);
    for (let k = 0; k < 3; k++) pg.set([5, 2.6, .8], ID.lamp).box(w - .16, w - .02, 3.0, 3.25, 5 + k * 8, 5.5 + k * 8, 'lbt'); pg.set([14, .5, .15], ID.lamp).box(-X + .7, -X + .95, 5.4, 5.65, -.2, -.02); for (const s of [-1, 1]) { pg.set([.10, .06, .04], ID.paint).box(s * .7535 - .035, s * .7535 + .035, -.15, -.005, 0, L, 'lrt'); }
  }); }
  const pm = mesh(pg.build(), mats.gear, R.scene, 'expressPortal'); R.addCaster(pm);
  { const p = new THREE.Vector3(-3.6, 5.5, -.2).applyMatrix4(new THREE.Matrix4().makeRotationY(Math.atan2(por.tx, por.tz)).setPosition(por.x, YR, por.z)); glows.add(null, p.x, p.y, p.z, 1, .06, .02, .9, .2); }
  const a = {}, b = {}, M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(), o0 = {};
  return { tris: { nose: G1.tris, coach: G2.tris, portal: pg.tris }, veh, expressS, railAt,
    update(f) { const s = expressS(f), on = s < 1e9 && s > 1330; for (const v of veh) v.o.visible = on; if (!on) { for (const g of lampW) glows.set(g, 0, -999, 0, 0, 0, 0, 1); return; } const A = railAt(s, o0).a;
      for (let i = 0; i < NV; i++) { const v = veh[i], c = A + H + i * LV, dir = i === NV - 1 ? -1 : 1; atArc(c - 8.9, a); atArc(c + 8.9, b); Z.set(a.x - b.x, 0, a.z - b.z).normalize().multiplyScalar(dir); X.crossVectors(Y, Z); M.makeBasis(X, Y, Z).setPosition((a.x + b.x) / 2, YR, (a.z + b.z) / 2); v.o.matrix.copy(M); v.o.matrixWorldNeedsUpdate = true; v.m.uniforms.uBX.value.copy(X); v.m.uniforms.uBZ.value.copy(Z); const back = (b.x - por.x) * por.tx + (b.z - por.z) * por.tz; v.o.visible = back < HOOD + 14; v.m.uniforms.uLamp.value = i === NV - 1 ? 0 : 1;
        if (!i) { const vis = ((a.x + 13 * Z.x - 4 * Z.x - por.x) * por.tx + (a.z + 9 * Z.z - por.z) * por.tz) < HOOD ? 1 : 0; [[.71, 1.62, H + .25], [-.71, 1.62, H + .25], [0, 3.48, H - 2.3]].forEach((q, k) => { const w = k < 2 ? 1 : .6; glows.set(lampW[k], M.elements[12] + X.x * q[0] + Z.x * q[2], YR + q[1], M.elements[14] + X.z * q[0] + Z.z * q[2], 2.2 * w * vis, 1.95 * w * vis, 1.6 * w * vis, 1.5 * w); }); } } } };
}
