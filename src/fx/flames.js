// Exhaust flames: a flash of a tenth of a second at the real tailpipes. Every flame is a short chain of camera-facing puffs of fire along the pipe axis, so it looks right from behind and from the side.
// One draw call, fixed pool, no allocations. Halo from glow.js, sparks and the wisp of smoke from tyres.js.
import * as THREE from 'three';
import { LIGHT, U, blendKeepAlpha } from '../core/shared.js';
import { clamp } from './geo.js';
const NF = 20, NB = 6, S = 12, HALO = 6;
export function createFlames(ctx, tex, glows, tyres) {
  const { R } = ctx, buf = new Float32Array(NF * NB * S), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const ib = new THREE.InstancedInterleavedBuffer(buf, S, 1); ib.setUsage(THREE.DynamicDrawUsage); ['iA', 'iB', 'iC'].forEach((n, k) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, k * 4))); g.instanceCount = 0;
  const m = blendKeepAlpha(new THREE.ShaderMaterial({ name: 'flames', uniforms: { ...U, uNz: { value: tex.noise } }, depthWrite: false, vertexShader: `// iA: centre, radius  iB: axis, seed  iC: colour, place along the flame 0..1
attribute vec4 iA,iB,iC;varying vec2 q;varying vec4 c;varying vec2 s;
${LIGHT}
void main(){vec4 v=viewMatrix*vec4(iA.xyz,1.);vec2 a=(viewMatrix*vec4(iB.xyz,0.)).xy;float l=length(a);vec2 d=l>1e-3?a/l:vec2(1.,0.);float st=1.+1.1*l;vec2 p=vec2(position.x*st,position.y)*iA.w;v.xyz*=1.-min(.4,iA.w/max(-v.z,1.));v.xy+=vec2(d.x*p.x-d.y*p.y,d.y*p.x+d.x*p.y);q=position.xy;s=vec2(iB.w,iC.w);float k=applyFog(vec3(1.),iA.xyz).x-applyFog(vec3(0.),iA.xyz).x;c=vec4(iC.rgb*k,k*min(1.,1.6*max(iC.r,iC.b)));gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform sampler2D uNz;varying vec2 q;varying vec4 c;varying vec2 s;void main(){vec2 n=texture2D(uNz,q*vec2(.10,.17)+s.x*vec2(3.7,1.9)+vec2(s.y*.31,0.)).rg-.5;float r=length(q+n*(.35+.75*s.y));float k=1.-smoothstep(.08,.92,r);if(k<.004)discard;gl_FragColor=vec4(c.rgb*(k*k+.7*pow(k,6.)),.62*k*c.a);}` }));      // covers a part of what is behind it, so that it keeps its colour in daylight
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 957; o.name = 'flames'; o.visible = false; R.scene.add(o);
  const F = Array.from({ length: NF }, () => ({ on: false, t: 0, T: 1, k: 0, tip: null, car: null, X: null, seed: 0, x: 0, y: 0, z: 0 })), halo = Array.from({ length: HALO }, () => glows.add(null, 0, -999, 0, 0, 0, 0, 1)), v = new THREE.Vector3(), ax = new THREE.Vector3(); let live = 0, fired = 0;
  const at = f => { const M = f.car.view.body.matrixWorld; v.fromArray(f.tip).applyMatrix4(M); f.x = v.x; f.y = v.y; f.z = v.z; ax.set(0, -.05, -1).transformDirection(M); };
  return { mesh: o, F, get fired() { return fired; },
    /** car: drawn car with .view, X: backfire section of its profile, k: size 0..1.15 (0 = sound only), e: the event */
    fire(car, X, k, e) {
      if (!car?.view?.root.visible || !X.tips.length || k <= 0) return; const cam = R.camera.position; if ((car.x - cam.x) ** 2 + (car.z - cam.z) ** 2 > 140 * 140) return; fired++; const n = X.tips.length, h = n / 2;
      X.tips.forEach((tip, i) => { if (e.tips < 2 && (i < h ? 0 : 1) !== e.tips) return; let f = F[0]; for (const q of F) if (!q.on) { f = q; break; } else if (q.t / q.T > f.t / f.T) f = q; f.on = true; f.t = 0; f.k = k * (.82 + .36 * ((e.seed * 97 + i * .37) % 1)); f.T = X.flame.time * (.7 + .55 * k); f.tip = tip; f.car = car; f.X = X; f.seed = (e.seed * 13 + i * .23) % 1;
        if (i && e.tips < 2) return; at(f); const V = car.speed || 0; if (e.kind === 'bang') { const N = Math.round(X.flame.sparks * k * .6); for (let j = 0; j < N; j++) { const a = (j * .618 + e.seed) % 1, b = (j * .377 + e.seed * 3) % 1, w = 3 + 7 * a; tyres.spark(v.x, v.y, v.z, car.vx + ax.x * w + (b - .5) * 2.4, .3 + 1.8 * b, car.vz + ax.z * w + (a - .5) * 2.4, .14 + .22 * b, car.y); } }
        if (k > .55 && V < 60) tyres.emit(v.x + ax.x * .25, v.y, v.z + ax.z * .25, car.vx * .55 + ax.x * 2, .5, car.vz * .55 + ax.z * 2, .45, .07, .55, .07 * k, 8 + (e.seed * 4 | 0), -.3, .3, car.y); });
    },
    reset() { for (const f of F) f.on = false; live = 0; o.visible = false; for (const h of halo) glows.set(h, 0, -999, 0, 0, 0, 0, 1); },
    update(fr) {
      const dt = Math.abs(fr.dt || 0); let n = 0, h = 0, was = live; live = 0; for (const f of F) {
        if (!f.on) continue; const u = f.t / f.T; f.t += dt; if (u >= 1 || !f.car.view?.root.visible) { f.on = false; continue; } live++; at(f); const X = f.X.flame, grow = Math.min(1, .45 + u * 3.2), fade = (1 - u) ** 1.3, L = X.len * f.k * grow, fl = .85 + .3 * Math.sin(f.seed * 40 + f.t * 210);
        for (let i = 0; i < NB; i++) { const p = i / (NB - 1), q = n++ * S, d = .02 + L * p * (.75 + .25 * fl) + u * .10 * p, wob = Math.sin(f.seed * 70 + i * 2.1 + f.t * 90) * .018 * p, blue = clamp(X.blue * (1.25 - 1.5 * p) + X.blue * (.35 - u)), e = 1.75 * f.k * fade * (1 - .72 * p) * fl; buf[q] = v.x + ax.x * d + ax.z * wob; buf[q + 1] = v.y + ax.y * d + p * u * .06; buf[q + 2] = v.z + ax.z * d - ax.x * wob; buf[q + 3] = X.rad * (.62 + 1.25 * Math.sin(Math.PI * Math.min(1, .16 + p * .84)) * grow) * (.75 + .35 * f.k);
          buf[q + 4] = ax.x; buf[q + 5] = ax.y; buf[q + 6] = ax.z; buf[q + 7] = f.seed + i * .13 + f.t * 1.7; for (let j = 0; j < 3; j++) buf[q + 8 + j] = (X.col[j] * (1 - blue) + X.tip[j] * blue * .8 + (i < 2 ? .07 * (1 - u) : 0)) * e; buf[q + 11] = p; }
        if (h < HALO) { const e = .55 * f.k * fade * fl; glows.set(halo[h++], v.x + ax.x * L * .3, v.y, v.z + ax.z * L * .3, X.col[0] * e, X.col[1] * e, (X.col[2] + X.blue * .25) * e, .34 + .40 * f.k); }
      }
      if (live || was) for (; h < HALO; h++) glows.set(halo[h], 0, -999, 0, 0, 0, 0, 1); g.instanceCount = n; o.visible = n > 0; if (n) { ib.clearUpdateRanges(); ib.addUpdateRange(0, n * S); ib.needsUpdate = true; } } };
}
