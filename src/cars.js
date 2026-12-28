// The supplied cars: decoding, one palette material, LODs, wheel/caliper/steering placement, lamps, contact shadow.
import * as THREE from 'three';
import { MeshoptDecoder as D } from 'meshoptimizer';
import { asset, inflate, release } from './core/assets.js';
import { U, lit, blendKeepAlpha, LIGHT } from './core/shared.js';
import { CARS, byId } from './cars_data.js';
const LAYERS = ['plates', 'screens', 'side', 'side_normal', 'treadSport', 'treadSport_normal', 'carbon', 'carbon_normal', 'hex', 'trim_normal'];
const TX = { uTex: { value: null } };
async function textures() {
  const b = await asset('cartex.bin'), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), S = 512, all = new Uint8Array(S * S * 4 * LAYERS.length), c = new OffscreenCanvas(S, S), g = c.getContext('2d', { willReadFrequently: true });
  for (const [name, o, l, type] of h) { const im = await createImageBitmap(new Blob([new Uint8Array(b, 4 + n + o, l)], { type }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); g.clearRect(0, 0, S, S); g.drawImage(im, 0, 0, S, S); all.set(g.getImageData(0, 0, S, S).data, LAYERS.indexOf(name) * S * S * 4); im.close(); }
  const t = new THREE.DataArrayTexture(all, S, S, LAYERS.length); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; TX.uTex.value = t;
}
const VDECL = `attribute vec4 aMA;uniform vec3 uLo,uSz;uniform highp sampler2D uPal;flat varying vec4 vA;flat varying vec4 vB;varying float vAO;varying vec3 vL;`;
const VERT = `p=uLo+position*uSz;float q_=floor(aMA.w*65535.+.5);float mi=mod(q_,256.);vAO=floor(q_/256.)/255.;vA=texelFetch(uPal,ivec2(int(mi),0),0);vB=texelFetch(uPal,ivec2(int(mi),1),0);
vec2 o_=normal.xy;vec3 nn=vec3(o_,1.-abs(o_.x)-abs(o_.y));float t_=max(-nn.z,0.);nn.xy+=vec2(nn.x>=0.?-t_:t_,nn.y>=0.?-t_:t_);n=normalize(nn);vL=p;`;
const FDECL = `uniform highp sampler2DArray uTex;uniform vec4 uPaint,uCarL,uIn;uniform vec3 uLamp;flat varying vec4 vA;flat varying vec4 vB;varying float vAO;varying vec3 vL;
uniform sampler2D uCol,uMask;vec2 dUx,dUy;vec3 tex_(float l){vec3 c=textureGrad(uTex,vec3(vUv,l),dUx,dUy).rgb;return c*c;}
vec3 dWx,dWy;vec3 bump(vec3 n,float l,float k){vec3 dp1=dWx,dp2=dWy;vec2 d1=dUx,d2=dUy;vec3 a=cross(dp2,n),b=cross(n,dp1);vec3 T=a*d1.x+b*d2.x,B=a*d1.y+b*d2.y;float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));vec3 t=textureGrad(uTex,vec3(vUv,l),d1,d2).xyz*2.-1.;return normalize(n+k*(T*t.x+B*t.y)*m);}
// uCarL: tail 0..1, brake 0..1, head lamps, amber.  uIn: tunnel 0..1, lamp glow colour strength.. ; uLamp: direction to the nearest tunnel lamp * strength
float coatR=.03;   // blur of the clear coat's reflections
vec3 carShade(Surf s,vec3 w){vec3 v=normalize(uCam-w),n=s.n;float nv=max(dot(n,v),.02);float sun=1.-uIn.x;float sh=shadowAt(w,n)*sun;float nl=max(dot(n,uSunDir),0.);
 vec3 amb=ambient(n)*mix(1.,.10,uIn.x)+vec3(1.,.62,.30)*uIn.y*(.35+max(dot(n,uLamp),0.)*1.6);vec3 L=uSunCol*nl*sh+amb*mix(s.ao,.5+.5*s.ao,uIn.z)+pointLights(w,n);
 vec3 f0=mix(vec3(.04),s.albedo,s.metal);vec2 b=envBRDF(s.rough,nv);vec3 r=reflect(-v,n);float gap=smoothstep(.05,.32,s.ao)*smoothstep(-.12,.06,dot(n,v)),occ=clamp(s.ao*1.5-.12+.2*r.y,0.,1.)*gap;nl*=.15+.85*gap;
 vec3 e=envMap(r,s.rough);if(uIn.y>0.)e+=vec3(1.,.62,.30)*uIn.y*7.*pow(max(dot(r,uLamp),0.),mix(90.,6.,s.rough));
 vec3 c=s.albedo*(1.-s.metal)*L+e*(f0*b.x+b.y)*occ+uSunCol*f0*25.*ggx(n,v,uSunDir,max(s.rough,.12),.04)*nl*sh;
 if(s.coat>0.){float F=.04+.96*pow(1.-nv,5.);F*=s.coat*occ;vec3 ce=envMap(r,coatR);if(uIn.y>0.)ce+=vec3(1.,.62,.30)*uIn.y*16.*smoothstep(.93,.99,dot(r,uLamp));c=c*(1.-F)+ce*F+uSunCol*ggx(n,v,uSunDir,max(.13,coatR),.04)*nl*sh*s.coat;}
 return c+s.emit;}`;
const KIND = `dUx=dFdx(vUv);dUy=dFdy(vUv);dWx=dFdx(vW);dWy=dFdy(vW);float k=vA.w;s.albedo=vA.rgb;s.rough=clamp(vB.x,.04,1.);s.metal=vB.y;s.coat=vB.z;s.ao=vAO;
if(k<.5){}else if(k<1.5){s.albedo=uPaint.rgb;s.metal=uPaint.w;s.rough=.38;s.coat=1.;}
else if(k<4.5){}
else if(k<5.5){s.albedo=vec3(.3,.004,.002);s.emit=vec3(1.,.035,.012)*(.12+uCarL.x*1.3+uCarL.y*7.);}
else if(k<6.5){s.albedo=vec3(.7);s.emit=vec3(.80,.90,1.)*uCarL.z;}
else if(k<7.5){s.emit=vec3(1.,.36,.02)*uCarL.w;}
else if(k<8.5){s.albedo=vec3(.012);}
else if(k<9.5){vec3 t=tex_(6.);s.albedo=t*.55+.003;s.coat=1.;s.rough=.35;}
else if(k<10.5){s.albedo=tex_(0.);}
else if(k<11.5){vec3 t=tex_(1.);s.albedo=vec3(.01);s.emit=t*1.6;}
else if(k<12.5){s.albedo=vec3(.016)+tex_(4.)*.10;s.n=bump(s.n,5.,.8);}
else if(k<13.5){s.albedo=vec3(.010)+tex_(2.)*.55;s.n=bump(s.n,3.,.6);}
else if(k<14.5){s.emit=vec3(.80,.90,1.)*uCarL.z*.6;}
else if(k>19.5){vec3 t=textureGrad(uCol,vUv,dUx,dUy).rgb,q=textureGrad(uMask,vUv,dUx,dUy).rgb;float pa=smoothstep(.15,.85,q.r),gl=smoothstep(.3,.7,q.g),tl=smoothstep(.72,.92,q.b),hd=smoothstep(.25,.45,q.b)*(1.-tl);
 s.albedo=mix(mix(t,vec3(.007,.008,.010),gl),uPaint.rgb*t.g*2.,pa);s.metal=uPaint.w*pa*.45;s.rough=mix(mix(.60,.46,pa),.08,gl);coatR=mix(.17,.05,gl);s.coat=max(pa,max(gl,(tl+hd)*.8));s.emit=vec3(1.,.035,.012)*tl*(.12+uCarL.x*1.3+uCarL.y*7.)+vec3(.80,.90,1.)*hd*t.g*uCarL.z*.55;}
else {s.emit=vec3(.35,.004,.002)*uCarL.y;}`;
function material(kind, u) {
  const base = { car: true, color: false, uniforms: { ...TX, ...u }, vdecl: VDECL, vert: VERT, fdecl: FDECL, shade: 'carShade(s,vW)' };
  if (kind === 'glass') {   // clear covers and windows: reflection over a tint
    const m = lit({ ...base, name: 'car_glass', side: THREE.DoubleSide, transparent: true, alpha: 'ga', surf: `float k=vA.w,ga=k<2.5?(vB.w>.6?.86:.62):k<3.5?.10:.72;s.albedo=vec3(0.);s.rough=.04;s.metal=0.;s.coat=1.;s.ao=1.;if(k>3.5){s.albedo=vec3(.18,.002,.002);s.emit=vec3(1.,.03,.012)*(.05+uCarL.x*.5+uCarL.y*2.6);}if(k>2.5&&k<3.5)s.emit=vec3(.8,.9,1.)*uCarL.z*.05;vec3 gv=normalize(uCam-vW);ga=mix(ga,1.,pow(1.-max(dot(s.n,gv),0.),4.)*.6);` });
    return m; }
  return lit({ ...base, name: 'car_' + kind, surf: KIND, side: THREE.FrontSide, cut: (kind === 'far' ? '' : `if(vA.w>7.5&&vA.w<8.5){if(texture(uTex,vec3(vUv,8.)).a<.5)discard;}`) + 'if(uIn.w>0.&&fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00583))))<uIn.w)discard;' });
}
const half = h => { h &= 0xffff; const e = h >> 10 & 31, m = h & 1023; return (h >> 15 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24); };   // three's 16-bit float attribute needs Float16Array, which is missing in older browsers
// The supplied tailpipes are closed by a flat black disc 1 cm behind the mouth, and the simplified models have ragged edges. x, y: axes, r: inner and R: outer radius, z: mouth, base: front end, deep: where the inside ends (just before the bodywork that crosses the tube), skin: material outside.
const PIPES = { ridgeback: { x: [.40, .53, -.40, -.53], y: .325, r: .0415, R: .050, z: -2.460, base: -2.310, deep: -2.378, skin: 'Chrome' }, valko: { x: [.1, -.1], y: .495, r: .0475, R: .056, z: -2.235, base: -2.085, deep: -2.180, skin: 'Alloy_Black' } }; PIPES.aurel = PIPES.valko;
/** puts smooth open pipes in their place, same size and position. v: vertices (8 x 16 bit), I: indices. Returns both. */
function openPipes(Q, h, g, v, I, seg) {
  const pal = n => h.pal.findIndex(p => p.n === n), skin = pal(Q.skin), gap = pal('Gap'), steel = pal('Exhaust'), chrome = pal('Chrome'), sz = g.hi.map((a, i) => a - g.lo[i]), at = (i, k) => g.lo[k] + v[i * 8 + k] / 65535 * sz[k], n = v.length / 8;
  const old = i => { if (Q.add) return false; const m = v[i * 8 + 3] & 255, z = at(i, 2); return (m === skin || m === gap && Math.abs(z - Q.z - .014) < .003) && z < Q.base + .004 && Q.x.some(x => Math.hypot(at(i, 0) - x, at(i, 1) - Q.y) < Q.R + .002); }, J = [], V = []; for (let t = 0; t < I.length; t += 3) if (!(old(I[t]) && old(I[t + 1]) && old(I[t + 2]))) J.push(I[t], I[t + 1], I[t + 2]);
  const { r, R, z, deep } = Q, B = [[skin, [R, Q.base, 1, 0, .1], [R, z + .008, 1, 0, .8]], [chrome, [R, z + .008, 1, 0, .9], [R - .0012, z + .0025, .85, -.5, 1], [R - .004, z, .1, -1, 1], [r + .002, z + .0008, -.5, -.86, 1], [r, z + .004, -1, -.1, .9]], [steel, [r, z + .004, -1, 0, .85], [r, z + .022, -1, 0, .5], [r, deep, -1, 0, 0]], [gap, [r, deep, 0, -1, 0], [0, deep, 0, -1, 0]]];      // bands from the outside to the inside: radius, z, normal (outwards, z), light that gets there
  for (const x of Q.x) for (const [m, ...P] of B) { const o = n + V.length / 8, w = seg + 1; for (const [q, zz, nr, nz, ao] of P) for (let i = 0; i <= seg; i++) { const a = i / seg * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), N = [c * nr, s * nr, nz], k = 1 / (Math.abs(N[0]) + Math.abs(N[1]) + Math.abs(nz)), sg = t => t >= 0 ? 1 : -1; let ox = N[0] * k, oy = N[1] * k; if (nz < 0) [ox, oy] = [(1 - Math.abs(oy)) * sg(ox), (1 - Math.abs(ox)) * sg(oy)];
      V.push(...[x + c * q, Q.y + s * q, zz].map((p, k) => Math.round((p - g.lo[k]) / sz[k] * 65535)), m | Math.round(ao * 255) << 8, Math.round(ox * 32767) & 65535, Math.round(oy * 32767) & 65535, 0, 0); }
    for (let j = 0; j + 1 < P.length; j++) for (let i = 0; i < seg; i++) { const a = o + j * w + i, b = a + w; J.push(a, b, a + 1, a + 1, b, b + 1); } }
  const w = new Uint16Array(v.length + V.length); w.set(v); w.set(V, v.length); g.nv = w.length / 8; return [w, new Uint32Array(J)];
}
const NONE = new THREE.DataTexture(new Uint8Array(4), 1, 1); NONE.needsUpdate = true;
class Model {
  constructor(id) { this.id = id; }
  async load() {
    const raw = await inflate(await asset(`car_${this.id}.bin`)); release(`car_${this.id}.bin`); await D.ready; const n = new DataView(raw).getUint32(0, true), h = this.h = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))), base = 4 + n; this.skin = { uCol: { value: NONE }, uMask: { value: NONE } };
    if (h.img) (await Promise.all(h.img.map(([o, l]) => createImageBitmap(new Blob([new Uint8Array(raw, base + o, l)], { type: 'image/jpeg' }), { colorSpaceConversion: 'none' })))).forEach((im, i) => { const t = new THREE.Texture(im); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; if (!i) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.onUpdate = () => { im.close(); t.onUpdate = null; }; this.skin[i ? 'uMask' : 'uCol'].value = t; });
    const pal = new Float32Array(64 * 2 * 4); h.pal.forEach((p, i) => { pal.set([...p.c.slice(0, 3), p.k], i * 4); pal.set([p.r, p.m, p.cc, p.c[3]], (64 + i) * 4); });
    this.pal = new THREE.DataTexture(pal, 64, 2, THREE.RGBAFormat, THREE.FloatType); this.pal.needsUpdate = true; const pc = h.pal.find(p => p.k === 1); this.origPaint = [...pc.c.slice(0, 3), pc.m];
    const farPal = pal.slice(); h.pal.forEach((p, i) => { if (p.k === 2) farPal.set([.006, .008, .010, 0], i * 4), farPal.set([.05, .1, 1, 1], (64 + i) * 4); if (p.k === 4) farPal.set([.2, .004, .003, 5], i * 4); if (p.k === 8) farPal.set([.006, .006, .007, 0], i * 4); }); this.palFar = new THREE.DataTexture(farPal, 64, 2, THREE.RGBAFormat, THREE.FloatType); this.palFar.needsUpdate = true;
    this.lods = h.lods.map((L, li) => { const o = {}; for (const [k, g] of Object.entries(L)) { const vb = new Uint8Array(g.nv * 16), ib = new Uint8Array(g.ni * 4); D.decodeVertexBuffer(vb, g.nv, 16, new Uint8Array(raw, base + g.v[0], g.v[1])); D.decodeIndexBuffer(ib, g.ni, 4, new Uint8Array(raw, base + g.i[0], g.i[1]));
      const Q = k === 'body' && li < 2 && (PIPES[this.id] || h.pipes), raw16 = new Uint16Array(vb.buffer), raw32 = new Uint32Array(ib.buffer), [s, I] = Q ? openPipes(Q, h, g, raw16, raw32, li ? 24 : 36) : [raw16, raw32], P = new Uint16Array(g.nv * 4), N = new Int16Array(g.nv * 2), T = new Float32Array(g.nv * 2); for (let i = 0; i < g.nv; i++) { P.set(s.subarray(i * 8, i * 8 + 4), i * 4); N[i * 2] = s[i * 8 + 4]; N[i * 2 + 1] = s[i * 8 + 5]; const pic = h.pal[s[i * 8 + 3] & 255].k === 20; T[i * 2] = pic ? s[i * 8 + 6] / 65535 : half(s[i * 8 + 6]); T[i * 2 + 1] = pic ? s[i * 8 + 7] / 65535 : half(s[i * 8 + 7]); }
      const G = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(P, 4, true); G.setAttribute('position', pa); G.setAttribute('aMA', pa); G.setAttribute('normal', new THREE.BufferAttribute(N, 2, true)); G.setAttribute('uv', new THREE.BufferAttribute(T, 2)); G.setIndex(new THREE.BufferAttribute(g.nv < 65536 ? new Uint16Array(I) : I, 1));
      const c = g.lo.map((a, i) => (a + g.hi[i]) / 2); G.boundingSphere = new THREE.Sphere(new THREE.Vector3(...c), Math.hypot(...g.hi.map((a, i) => a - c[i])) + .05); G.boundingBox = new THREE.Box3(new THREE.Vector3(...g.lo), new THREE.Vector3(...g.hi)); G.userData = { lo: { value: new THREE.Vector3(...g.lo) }, sz: { value: new THREE.Vector3(...g.hi.map((a, i) => a - g.lo[i])) } }; o[k] = G; } return o; });
    this.wheels = h.wheels.map(w => new THREE.Vector3(...w)); this.rF = h.wheels[0][1]; this.rR = h.wheels[2][1]; this.box = h.box; this.steer = h.steer;
    { // highest point of the bonnet seen from the bonnet camera: far-model vertices ahead of the windscreen
      const b = this.lods[3].body, a = b.attributes.position, lo = b.userData.lo.value, sz = b.userData.sz.value, H = []; for (let i = 0; i < a.count; i++) { const x = lo.x + a.getX(i) * sz.x, y = lo.y + a.getY(i) * sz.y, z = lo.z + a.getZ(i) * sz.z; if (Math.abs(x) < .55) { const k = Math.floor(z / .1); H[k + 40] = Math.max(H[k + 40] || 0, y); } } this.hoodY = H; }
    return this;
  }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), FLIP = new THREE.Matrix4().makeRotationY(Math.PI);
/** one drawable car. root = chassis frame on the ground (origin below the car centre), body moves on its suspension inside it */
export class CarView {
  constructor(model, { shadow = null, minLod = 0, shadowLod = 1 } = {}) {
    this.model = model; this.u = { uPaint: { value: new THREE.Vector4(1, 1, 1, 0) }, uCarL: { value: new THREE.Vector4(.4, 0, 2, 0) }, uIn: { value: new THREE.Vector4(0, 0, 0, 0) }, uLamp: { value: new THREE.Vector3(0, 1, 0) } };
    this.root = new THREE.Group(); this.root.name = 'car_' + model.id; this.body = new THREE.Group(); this.root.add(this.body); this.lods = []; this.steerA = 0; this.minLod = minLod;
    model.lods.forEach((L, li) => { if (li < minLod) { this.lods.push(null); return; } const g = new THREE.Group(), b = new THREE.Group(), far = li >= 2, set = { g, b, wh: [] }, pal = { ...model.skin, uPal: { value: far ? model.palFar : model.pal } }, mk = (k, geo) => material(k, { ...this.u, ...pal, uLo: geo.userData.lo, uSz: geo.userData.sz });
      const add = (to, geo, k, inst) => { const m = inst ? new THREE.InstancedMesh(geo, mk(k, geo), inst) : new THREE.Mesh(geo, mk(k, geo)); if (inst) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; } to.add(m); return m; };
      set.body = add(b, L.body, far ? 'far' : 'near'); if (!far) { set.glass = add(b, L.glass, 'glass'); set.glass.renderOrder = 20; set.steer = add(b, L.steer, 'near'); set.steer.position.set(...model.steer.p); set.sq = new THREE.Quaternion(...model.steer.q); set.cal = add(g, L.calF, 'near'); set.cal.frustumCulled = false; }
      set.wF = add(g, L.whF, far ? 'far' : 'near', 2); set.wR = add(g, L.whR, far ? 'far' : 'near', 2); for (const q of ['wF', 'wR']) { const f = this.lods.find(x => x); if (f) set[q].instanceMatrix = f[q].instanceMatrix; } this.body.add(b); this.root.add(g); this.lods.push(set); });   // all LODs share the wheel matrices
    this.setLod(minLod); this.setPaint(0); this.wm = [0, 1, 2, 3].map(() => new THREE.Matrix4());
    if (shadow) { this.shadow = shadow; const a = this.lods[Math.max(shadowLod, minLod)]; for (const m of [a.body, a.wF, a.wR]) { const t = shadow(m, { dynamic: true }); t.userData.src = this.root; (this.sh ||= []).push(t); } }
  }
  setLod(i) { i = Math.max(this.minLod, Math.min(3, i)); if (i === this.lod) return; this.lod = i; this.lods.forEach((s, k) => { if (s) { s.g.visible = s.b.visible = k === i; } }); }
  setPaint(i) { const c = byId(this.model.id), p = c.paints[i] || c.paints[0], a = i ? [...p[2], p[3]] : this.model.origPaint; this.u.uPaint.value.fromArray(a); this.paint = i; }
  /** st: {steer (rad, + left), spin:[4], susp:[4] (wheel up travel), heave, pitch, roll} */
  pose(st) {
    const s = this.lods[this.lod], w = this.model.wheels; this.body.position.y = st.heave || 0; this.body.rotation.set(st.pitch || 0, 0, st.roll || 0, 'YXZ');
    for (let i = 0; i < 4; i++) { const r = i % 2, f = i < 2; _e.set(0, f ? st.steer : 0, 0, 'YXZ'); _q.setFromEuler(_e); _v.copy(w[i]); _v.y += st.susp?.[i] || 0; _m.compose(_v, _q, _s); if (r) _m.multiply(FLIP); if (st.spin) _m.multiply(_r.makeRotationX(r ? -st.spin[i] : st.spin[i])); (f ? s.wF : s.wR).setMatrixAt(r, _m); }
    s.wF.instanceMatrix.needsUpdate = s.wR.instanceMatrix.needsUpdate = true;
    if (s.steer) { _q.setFromAxisAngle(_z, -st.steer * 5); s.steer.quaternion.copy(s.sq).multiply(_q); }
  }
  dispose() { this.root.removeFromParent(); for (const t of this.sh || []) t.removeFromParent(); }
}
const _r = new THREE.Matrix4(), _z = new THREE.Vector3(0, 0, 1);
/** soft contact shadows under all cars and lamp glows, one draw call each */
export function createCarExtras(max = 6) {
  const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const m = blendKeepAlpha(new THREE.ShaderMaterial({ name: 'car_contact', uniforms: {}, vertexShader: 'varying vec2 p;varying float a;attribute float aA;void main(){p=position.xz*vec2(3.2,6.4);a=aA;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p.x,position.y,p.y,1.);}', fragmentShader: 'varying vec2 p;varying float a;void main(){vec2 q=abs(p)-vec2(.62,1.80);float d=length(max(q,0.))+min(max(q.x,q.y),0.);float s=1.-smoothstep(-.35,.62,d);gl_FragColor=vec4(0.,0.,0.,s*s*a);}', depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  const c = new THREE.InstancedMesh(g, m, max), A = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); g.setAttribute('aA', A); c.frustumCulled = false; c.renderOrder = 5; c.count = 0;
  const lg = new THREE.PlaneGeometry(1, 1), lm = blendKeepAlpha(new THREE.ShaderMaterial({ name: 'car_glow', uniforms: { uCam: U.uCam }, vertexShader: 'uniform vec3 uCam;attribute vec4 aP;attribute vec4 aC;attribute vec3 aN;varying vec2 q;varying vec3 c;void main(){q=position.xy*2.;vec3 d=uCam-aP.xyz;float L=length(d);float f=max(dot(d/L,aN),0.);c=aC.rgb*f*f;float s=aP.w*(.6+L*.022);vec4 v=viewMatrix*vec4(aP.xyz+d/L*min(.35,L*.2),1.);v.xy+=position.xy*s;gl_Position=projectionMatrix*v;}', fragmentShader: 'varying vec2 q;varying vec3 c;void main(){float r=dot(q,q);if(r>1.)discard;float g=exp(-r*5.)*.35+exp(-r*42.);gl_FragColor=vec4(c*g*(1.-r),0.);}', depthWrite: false }), true);
  const N = max * 4, ig = new THREE.InstancedBufferGeometry(); ig.index = lg.index; ig.setAttribute('position', lg.attributes.position); const P = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), C = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), Q = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); ig.setAttribute('aP', P); ig.setAttribute('aC', C); ig.setAttribute('aN', Q); ig.instanceCount = 0; const l = new THREE.Mesh(ig, lm); l.frustumCulled = false; l.renderOrder = 60;
  const d = new THREE.Vector3(), w = new THREE.Vector3();
  return { contact: c, glow: l, begin() { c.count = 0; ig.instanceCount = 0; }, end() { c.instanceMatrix.needsUpdate = A.needsUpdate = P.needsUpdate = C.needsUpdate = Q.needsUpdate = true; },
    add(view, { ground, up = 0, night = 0, brake = 0, head = true }) { const i = c.count++; c.setMatrixAt(i, ground); A.array[i] = .82 * Math.max(0, 1 - up / 1.4); const b = view.model.box, e = view.body.matrixWorld, h = b[1][1];
      for (let k = 0; k < 4; k++) { const f = k < 2, j = ig.instanceCount; let L; if (f && !head) continue; L = view.model.h.lamps[f ? 'h' : 't'] || [.72, h * .5, f ? b[1][2] - .2 : b[0][2]]; w.set(k % 2 ? -L[0] : L[0], L[1], L[2] + (f ? .03 : -.03)).applyMatrix4(e); d.set(0, 0, f ? 1 : -1).transformDirection(e); P.setXYZW(j, w.x, w.y, w.z, f ? .9 : .7); const s = f ? 1.2 + night * 5 : .5 * night + brake * 2.6; C.setXYZW(j, (f ? .85 : 1) * s, (f ? .93 : .05) * s, (f ? 1 : .02) * s, 1); Q.setXYZ(j, d.x, d.y, d.z); ig.instanceCount++; } } };
}
/** cars are loaded one by one: need(id) resolves when that car can be drawn */
export function loadCars() { const models = {}, wait = {}; let tex = null; return { models, LIGHT, has: id => !!models[id], files: ids => ['cartex.bin', ...ids.map(id => `car_${id}.bin`)],
  need(id) { if (models[id]) return Promise.resolve(); return wait[id] ||= Promise.all([tex ||= textures().catch(e => { tex = null; throw e; }), new Model(id).load()]).then(r => { models[id] = r[1]; }).finally(() => { delete wait[id]; }); }, create: (id, o) => new CarView(models[id], o) }; }
