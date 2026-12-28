// Lit volumetric-looking puffs: one instanced draw of camera-facing octagons with the ray-marched atlas (coverage, normal, height). Fire is emission from a heat value, smoke is lit by sun, sky and the blast light.
import * as THREE from 'three';
import { LIGHT, U, blendKeepAlpha } from '../core/shared.js';
export function createPuffs(R, tex, max, name, order = 940) {
  const S = 12, buf = new Float32Array(max * S), g = new THREE.InstancedBufferGeometry(), v = [], id = []; for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4; v.push(Math.cos(a) * 1.083, Math.sin(a) * 1.083, 0); if (i > 1) id.push(0, i - 1, i); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(id); const ib = new THREE.InstancedInterleavedBuffer(buf, S, 1); ib.setUsage(THREE.DynamicDrawUsage); ['iA', 'iB', 'iD'].forEach((n, k) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, k * 4))); g.instanceCount = 0;
  const m = blendKeepAlpha(new THREE.ShaderMaterial({ name, uniforms: { ...U, uPf: { value: tex.puff }, uNz: { value: tex.noise } }, depthWrite: false, vertexShader: `// iA: centre, radius  iB: rotation, tile (fraction = blend to the next one), heat, opacity  iD: seed, sunlight 0..1, albedo, squash
attribute vec4 iA,iB,iD;varying vec2 q;varying vec4 vT,vF,vK;varying vec3 vX,vY,vZ,vS,vA,vL;
${LIGHT}
void main(){vec3 c=iA.xyz,z=uCam-c;float d=length(z);z/=d;vec3 x=normalize(cross(vec3(0.,1.,0.),z)),y=cross(z,x);float cs=cos(iB.x),sn=sin(iB.x);q=position.xy;
vec2 p=mat2(cs,sn,-sn,cs)*q;vec3 w=c+(x*p.x+y*p.y*iD.w)*iA.w;float nr=smoothstep(iA.w*.35+.4,iA.w*1.15+2.,d);
vX=x*cs+y*sn;vY=-x*sn+y*cs;vZ=z;vK=vec4(iB.z,iB.w*nr,iD.x,iD.z);float t=floor(iB.y),b=t<8.?0.:t<12.?8.:t<14.?12.:t,n=t<8.?8.:t<12.?4.:t<14.?2.:1.;float t2=b+mod(t-b+1.,n);vT=vec4(mod(t,4.),floor(t/4.),mod(t2,4.),floor(t2/4.));
vec3 F0=applyFog(vec3(0.),c);vF=vec4(F0,applyFog(vec3(1.),c).x-F0.x);vS=uSunCol*iD.y;vA=vec3(iB.y-t,iA.w,0.);vec3 l=uFlashPos-c;float dd=dot(l,l);vL=l/sqrt(dd+1.);vA.z=1./(1.+dd*.0035);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `uniform sampler2D uPf,uNz;varying vec2 q;varying vec4 vT,vF,vK;varying vec3 vX,vY,vZ,vS,vA,vL;uniform vec3 uSunDir,uAmbSky,uAmbHor,uAmbGnd,uFlashCol;uniform float uTime;
vec4 tl(vec2 t,vec2 p){return texture2D(uPf,(t+.5+clamp(p,-1.03,1.03)*.4717)*.25);}
void main(){vec2 n1=texture2D(uNz,q*.17+vK.z).rg-.5;vec2 p=q*(1.+.10*n1.x)+(n1.yx)*.16*(1.-dot(q,q)*.7);float f=smoothstep(0.,1.,vA.x);vec4 t=mix(tl(vT.xy,p),tl(vT.zw,p),f);float dt=texture2D(uNz,p*.42+vK.z*3.1).g;
float e=.30*(dt-.5),wk=smoothstep(.55,.25,vK.x);float a=smoothstep(.04,mix(.62,1.02,wk),t.r+e*(1.-t.r))*vK.y;if(a<.004)discard;
vec2 nn=(t.gb*2.-1.)/max(t.r,.35)*mix(1.,.72,wk)+q*.35*wk;nn=clamp(nn,-1.,1.);vec3 n=normalize(vX*nn.x+vY*nn.y+vZ*sqrt(max(.06,1.-dot(nn,nn))));float cr=t.a+.35*(dt-.5);
float hot=vK.x*(.34+.86*smoothstep(.12,.80,cr)+.30*(dt-.5))-.20*vK.x*(1.-smoothstep(.0,.55,t.r));float fl=smoothstep(.20,.46,hot);float h=max(hot,0.),h2=h*h;vec3 em=11.5*h2*h2*vec3(1.,.50*pow(h,1.15),.125*pow(h,2.9));
float ao=mix(.38,1.1,smoothstep(0.,.8,cr));float sl=max(dot(n,uSunDir)*.62+.38,0.);sl*=sl*1.5;float bk=pow(max(dot(-vZ,uSunDir),0.),5.)*(1.-t.r);
vec3 amb=n.y>0.?mix(uAmbHor,uAmbSky,n.y):mix(uAmbHor,uAmbGnd,-n.y);vec3 sm=mix(vec3(.80,.92,1.06),vec3(1.,.93,.87),smoothstep(.08,.28,vK.w))*vK.w*(vS*(sl+bk*1.4)*mix(.35,1.,ao)+amb*ao*.95+uFlashCol*vA.z*(max(dot(n,vL)*.7+.3,0.)*mix(1.2,.6,cr)));
vec3 c=mix(sm,em,fl)+em*(1.-fl)*.6;c=min(c,vec3(80.))*vF.a+vF.rgb;gl_FragColor=vec4(c*a,a);}` }));
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = order; o.name = name; R.scene.add(o);
  // sorting without allocations: insertion sort over an index list that stays almost sorted
  const P = new Float32Array(max * S), D = new Float32Array(max), I = new Int16Array(max).map((_, i) => i); let n = 0;
  return { mesh: o, max, begin() { n = 0; }, get n() { return n; }, P,
    /** world position, radius, rotation, tile, heat, opacity, seed, sun, albedo, squash */
    push(x, y, z, r, rot, tile, heat, op, seed, sun, alb, sq = 1) { if (n >= max || op < .004 || r < .01) return; const i = n++ * S; P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = r; P[i + 4] = rot; P[i + 5] = tile; P[i + 6] = heat; P[i + 7] = op; P[i + 8] = seed; P[i + 9] = sun; P[i + 10] = alb; P[i + 11] = sq; },
    /** sunlight that reaches each puff through the others */
    occlude(L, k = .55) { for (let i = 0; i < n; i++) { const a = i * S; let o = 0; for (let j = 0; j < n; j++) { if (j === i) continue; const b = j * S, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], t = x * L.x + y * L.y + z * L.z; if (t <= 0) continue; const r = P[b + 3], q = (x * x + y * y + z * z - t * t) / (r * r); if (q < 1) o += (1 - q) * P[b + 7] * Math.min(1, t / r); } P[a + 9] *= Math.exp(-o * k); } },
    end(cam) { for (let i = 0; i < n; i++) { const a = i * S; D[i] = (P[a] - cam.x) ** 2 + (P[a + 1] - cam.y) ** 2 + (P[a + 2] - cam.z) ** 2; } let m = 0; for (let i = 0; i < max; i++) if (I[i] < n) { const t = I[i]; I[i] = I[m]; I[m++] = t; } if (m !== n) { for (let i = 0; i < max; i++) I[i] = i; }
      for (let i = 1; i < n; i++) { const k = I[i], d = D[k]; let j = i - 1; while (j >= 0 && D[I[j]] < d) { I[j + 1] = I[j]; j--; } I[j + 1] = k; } for (let i = 0; i < n; i++) { const a = I[i] * S, b = i * S; for (let k = 0; k < S; k++) buf[b + k] = P[a + k]; } g.instanceCount = n; o.visible = n > 0; if (n) { ib.clearUpdateRanges(); ib.addUpdateRange(0, n * S); ib.needsUpdate = true; } } };
}
