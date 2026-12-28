// Textures made at load: tileable 2D noise, a 3D billow volume, the puff atlas (ray-marched once on the GPU), and the canvas with our own container markings.
import * as THREE from 'three';
import { rng } from './geo.js';
/** 256^2 RGBA8, repeat, mipmapped. r: broad fbm, g: fine fbm, b: scratches, a: value noise */
export function noise2D() {
  const N = 256, d = new Uint8Array(N * N * 4), R = rng(11), lat = n => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = R(); return a; };
  const ch = (o, n0, oct, gain) => { const out = new Float32Array(N * N); let amp = 1; for (let k = 0, n = n0; k < oct; k++, n *= 2) { const a = lat(n), s = n / N; for (let y = 0; y < N; y++) { const v = y * s, j = v | 0, g = v - j, gy = g * g * (3 - 2 * g), r0 = j * n, r1 = ((j + 1) % n) * n; for (let x = 0; x < N; x++) { const u = x * s, i = u | 0, f = u - i, fx = f * f * (3 - 2 * f), i1 = (i + 1) % n, p = a[r0 + i] + (a[r0 + i1] - a[r0 + i]) * fx, q = a[r1 + i] + (a[r1 + i1] - a[r1 + i]) * fx; out[y * N + x] += amp * (p + (q - p) * gy); } } amp *= gain; }
    let lo = 9, hi = -9; for (const q of out) { if (q < lo) lo = q; if (q > hi) hi = q; } for (let i = 0; i < N * N; i++) d[i * 4 + o] = (out[i] - lo) / (hi - lo) * 255; };
  ch(0, 4, 6, .52); ch(1, 16, 4, .6); ch(3, 64, 2, .6);
  { const o = new Float32Array(N * N); for (let k = 0; k < 420; k++) { let x = R() * N, y = R() * N, a = R() * 6.28; const l = 8 + R() * 60, w = .3 + R() * .7; for (let i = 0; i < l; i++) { const q = ((y | 0) & 255) * N + ((x | 0) & 255); o[q] = Math.min(1, o[q] + w * Math.sin(i / l * 3.14)); x += Math.cos(a); y += Math.sin(a); a += (R() - .5) * .05; } } for (let i = 0; i < N * N; i++) d[i * 4 + 2] = o[i] * 255; }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** 48^3 RGBA8 tileable billows (1 - distance to the nearest cell point): r all octaves, g coarse, b fine */
export function billow3D(N = 48) {
  const d = new Uint8Array(N * N * N * 4), oct = [[3, 5], [6, 17], [12, 29]].map(([n, s]) => { const R = rng(s), p = new Float32Array(n * n * n * 3); for (let i = 0; i < p.length; i++) p[i] = .1 + .8 * R(); return { n, p }; });
  const w = ({ n, p }, x, y, z) => { x *= n; y *= n; z *= n; const i = x | 0, j = y | 0, k = z | 0, fx = x - i, fy = y - j, fz = z - k; let m = 9; for (let c = -1; c < 2; c++) { const kk = ((k + c + n) % n) * n; for (let b = -1; b < 2; b++) { const jj = (kk + (j + b + n) % n) * n; for (let a = -1; a < 2; a++) { const q = (jj + (i + a + n) % n) * 3, dx = a + p[q] - fx, dy = b + p[q + 1] - fy, dz = c + p[q + 2] - fz, e = dx * dx + dy * dy + dz * dz; if (e < m) m = e; } } } return Math.max(0, 1 - Math.sqrt(m)); };
  let q = 0; for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, q += 4) { const x = i / N, y = j / N, z = k / N, a = w(oct[0], x, y, z), b = w(oct[1], x, y, z), c = w(oct[2], x, y, z); d[q] = Math.min(255, (a + b * .5 + c * .27) / 1.5 * 255); d[q + 1] = a * 255; d[q + 2] = (b * .6 + c * .4) * 255; d[q + 3] = 255; }
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
// 4x4 tiles: 0-7 dense cauliflower puffs, 8-11 soft wisps, 12-13 water spray, 14 torn flame, 15 dust.   rgba = coverage (thin edges to thick core), normal x, normal y, height (crown 1 .. crease 0)
export const TILE = { puff: 0, soft: 8, spray: 12, flame: 14, dust: 15 };
export function puffAtlas(gl, vol, size = 1024) {
  const t = new THREE.WebGLRenderTarget(size, size, { type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { v: { value: vol } }, vertexShader: 'out vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: /* glsl */`precision highp float;precision highp sampler3D;uniform sampler3D v;in vec2 u;out vec4 o;
float kind,sd;
float S(vec3 p){ // signed distance of the puff, negative inside
  float r=length(p);vec3 q=p*.62+sd*vec3(.37,.61,.83);
  if(kind<.5){vec3 k=vec3(textureLod(v,q*.45+.1,0.).g,textureLod(v,q*.45+.4,0.).g,textureLod(v,q*.45+.7,0.).g)-.5;float a=textureLod(v,q*.95+k*.22,0.).r,b=textureLod(v,q*2.5+k*.5+.3,0.).r;return length(p+k*.34)-.53-(a-.45)*.78-(b-.45)*.30;}
  vec3 w=(vec3(textureLod(v,q*.8+.2,0.).g,textureLod(v,q*.8+.5,0.).g,textureLod(v,q*.8+.8,0.).g)-.5)*.30;q+=w;float a=textureLod(v,q*.9,0.).r,b=textureLod(v,q*1.8+.3,0.).b;
  if(kind<1.5)return r-.60-(a-.5)*.95-(b-.4)*.30;
  if(kind<2.5){vec3 z=vec3(q.x*3.2,q.y*3.2,q.z*1.5);return r-.56-(a-.5)*.9-(textureLod(v,z,0.).b-.4)*.75;}
  if(kind<3.5){p.x*=1.7+.9*p.y;p.x+=(textureLod(v,vec3(.3,p.y*.5+sd,.2),0.).r-.5)*.7;r=length(p*vec3(1.,.86,1.));return r-.56-(a-.5)*.9-(b-.4)*.4;}
  return r-.62-(a-.5)*.95-(b-.4)*.55;}
void main(){vec2 g=u*4.,f=(fract(g)-.5)*2.12;float id=floor(g.x)+4.*floor(g.y);sd=id*.77+.13;kind=id<7.5?0.:id<11.5?1.:id<13.5?2.:id<14.5?3.:4.;
  float ex=length(f);if(ex>1.){o=vec4(0.,.5,.5,0.);return;}
  float T=1.,w=0.,hs=0.;vec3 n=vec3(0.);float z=sqrt(max(0.,1.-ex*ex)),dz=2.*z/34.,soft=kind<.5?.20:.34,dn=kind<.5?15.:kind<1.5?3.2:kind<2.5?2.6:kind<3.5?5.:4.;
  for(int i=0;i<34;i++){vec3 p=vec3(f,z-dz*(float(i)+.5));float s=S(p);if(s>0.){continue;}float d=min(-s/soft,1.),a=1.-exp(-d*dn*dz);
    if(T*a>.012&&w<.9){float e=.05;vec3 G=vec3(S(p+vec3(e,0,0)),S(p+vec3(0,e,0)),S(p+vec3(0,0,e)))-s;n+=normalize(G+1e-5)*T*a;hs+=T*a*clamp((length(p)-.42)*2.1,0.,1.);w+=T*a;}T*=1.-a;if(T<.03)break;}
  if(w>0.){n=normalize(n);hs/=w;}float A=(1.-T)*smoothstep(1.,.86,ex);o=vec4(A,n.xy*.5+.5,hs);}` });
  const q = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), m); q.frustumCulled = false; const sc = new THREE.Scene(), old = gl.getRenderTarget(); sc.add(q); gl.setRenderTarget(t); gl.render(sc, new THREE.Camera()); gl.setRenderTarget(old); m.dispose(); return t.texture;
}
// 1024^2 mask, 8 rows of 128 px. rows 0-5 container lettering, 6 chevrons + tanker codes, 7 tanker name. Names are invented.
export const MARKS = ['VIRNA', 'SOLVARA', 'NORDWALL', 'TERRANOVA', 'KAMENAR', 'OSTERLINE'];
export function markTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.textBaseline = 'middle';
  MARKS.forEach((m, i) => { const y = i * 128 + 64; x.font = '900 92px Arial, Helvetica, sans-serif'; const w = x.measureText(m).width, k = Math.min(1, 560 / w); x.save(); x.translate(108, y + 4); x.scale(k, 1); x.fillText(m, 0, 0); x.restore(); x.lineWidth = 13; x.beginPath(); if (i % 3 === 0) { x.moveTo(20, y + 34); x.lineTo(50, y - 34); x.lineTo(80, y + 34); } else if (i % 3 === 1) x.arc(50, y, 32, .6, 5.6); else { x.rect(20, y - 32, 58, 64); x.moveTo(20, y); x.lineTo(78, y); } x.stroke();
    x.font = '700 30px Consolas, "Courier New", monospace'; x.fillText(`${m.slice(0, 3)}U ${418200 + i * 7919} ${i + 2}`, 704, y - 34); x.font = '700 21px Consolas, "Courier New", monospace'; ['MAX GR  30480 KG', 'TARE     3920 KG', 'CU.CAP   67.7 M3'].forEach((s, k) => x.fillText(s, 704, y + 2 + k * 25)); });
  x.lineWidth = 26; for (let i = 0; i < 3; i++) { const a = 60 + i * 120, y = 832; x.beginPath(); x.moveTo(a, y - 46); x.lineTo(a + 60, y); x.lineTo(a, y + 46); x.stroke(); } x.font = '900 74px Arial, Helvetica, sans-serif'; x.fillText('33 / 1203', 480, 836);
  x.font = '900 84px Arial, Helvetica, sans-serif'; x.fillText('KAMENAR OIL', 30, 964);
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; return t;
}
