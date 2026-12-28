// Terrain meshes: a ribbon that follows the road exactly, a static restricted quadtree (8 m cells by the road .. 128 m on the far ranges), lake and rivers.
import * as THREE from 'three';
import * as T from '../track.js';
import * as H from './height.js';
const { clamp, mix, sst } = H; export const RO = 33, NEARR = 480, STRIP = 560;       // outer radius of the ribbon
const SURF = /* glsl */`
vec3 q=vW;float d=length(uCam-q);vec4 m=texture2D(tM,q.xz*uMap.x+uMap.yz);vec2 e2=m.xy*2.-1.;vec3 N=vec3(e2.x,sqrt(max(.02,1.-dot(e2,e2))),e2.y);N=normalize(mix(N,s.n,vCol.a));
vec2 qa=q.xz+q.y*vec2(.71,-.57),qb=q.zx+q.y*vec2(-.63,.77);vec4 na=texture2D(tNo,qa/211.),nb=texture2D(tNo,qb/37.+.3);float st=1.-N.y,f0=1.-smoothstep(25.,150.,d),fo=m.z;
float rk=smoothstep(.20,.33,st+(nb.r-.5)*.15+(na.g-.5)*.11-fo*.05);vec3 n=N;vec3 alb;float ao=1.;
// soft ground: meadow, forest floor / distant canopy, scree
vec4 g1=texture2D(tGr,qa/5.3),g2=texture2D(tGr,qb/29.+.4);float dry=smoothstep(.30,.75,na.r*.55+nb.g*.45);
vec3 gr=mix(vec3(.060,.104,.026),vec3(.150,.140,.046),dry)*(.62+.75*mix(g2.b,g1.b*1.05,.35+.4*f0));
{float v=smoothstep(3740.,3830.,q.z)*(1.-smoothstep(500.,900.,d));if(v>0.){vec2 w=vec2(q.x*.831-q.z*.556,q.x*.556+q.z*.831)+(nb.rg-.5)*3.;vec2 c=floor(w/vec2(47.,83.));float h=hash21(c+7.);float t=fract(w.x/5.6);gr=mix(gr,gr*mix(vec3(1.05,1.22,.80),vec3(1.75,1.42,.95),h*h)*(.93+.14*smoothstep(.46,.54,t)),v*.8*step(.25,h));}}
float can=smoothstep(110.,330.,d);vec3 flr=mix(vec3(.050,.046,.022),vec3(.042,.062,.020),nb.g)*(.55+g1.b);vec3 cp=mix(vec3(.013,.022,.012),vec3(.040,.056,.024),smoothstep(.25,.80,na.b*.7+.3*g2.b))*mix(vec3(1.),vec3(2.5,1.40,.55),smoothstep(.74,.88,na.r)*smoothstep(.4,.7,nb.g)*.7);
float fk=smoothstep(.12,.5,fo+(nb.g-.5)*.3);gr=mix(gr,mix(flr,cp,can),fk);
float sc=smoothstep(.14,.25,st+(nb.g-.5)*.16+m.w*.08)*(1.-fk);sc=max(sc,smoothstep(.55,.95,m.w+(nb.r-.5)*.5)*.7*(1.-fk));vec3 scr=vec3(.200,.190,.176)*(.45+.45*mix(g2.a,g1.a,f0)+.35*nb.r);gr=mix(gr,scr,sc*.85);
vec2 gn=(g1.xy-.5)*f0*(1.1-.4*fk)+(g2.xy-.5)*mix(.7,1.2,fk*can)*(1.-.7*smoothstep(300.,900.,d))+(vec2(na.b,nb.r)-.5)*1.1*fk*can*(1.-.6*smoothstep(900.,2600.,d));n=normalize(N+vec3(gn.x,0.,gn.y));
alb=gr;
if(rk>.004){vec3 a=abs(N);vec2 bw=pow(a.xz,vec2(3.))+1e-3;bw/=bw.x+bw.y;vec2 dx=dFdx(q.xz)/52.,dy=dFdy(q.xz)/52.;vec4 r1=texture2D(tRo,q.zy/vec2(52.,41.)),r2=texture2D(tRo,q.xy/vec2(52.,41.)+.37);vec4 r=r1*bw.x+r2*bw.y;float fr=smoothstep(450.,1500.,d);if(fr>.01){vec4 R1=texture2D(tRo,q.zy/vec2(270.,215.)+.2),R2=texture2D(tRo,q.xy/vec2(270.,215.)+.6);r=mix(r,R1*bw.x+R2*bw.y,fr*.8);}
 vec2 pf=bw.x>bw.y?q.zy:q.xy;vec4 rf=textureGrad(tRo,pf/9.7,(bw.x>bw.y?dFdx(q.zy):dFdx(q.xy))/9.7,(bw.x>bw.y?dFdy(q.zy):dFdy(q.xy))/9.7);float ff=1.-smoothstep(60.,260.,d);
 float hgt=mix(r.b,r.b*.55+rf.b*.45,ff);vec3 rc=mix(vec3(.110,.112,.118),vec3(.262,.250,.232),smoothstep(.18,.62,hgt)*.8+.2*r.a);rc*=.78+.44*nb.g;rc=mix(rc,vec3(.185,.140,.095),smoothstep(.60,.85,na.g*.5+r.a*.5)*.5);
 float strk=texture2D(tNo,vec2(pf.x/23.,q.y/170.)).g;rc*=1.-.45*smoothstep(.55,.85,strk);rc=mix(rc,vec3(.075,.085,.034),smoothstep(.62,.9,nb.r+(N.y-.55)*.9)*.55);
 rc*=mix(1.,.45+.9*hgt,.75);vec2 b2=(r.xy-.5)*1.9+(rf.xy-.5)*1.5*ff;vec3 rn=normalize(N+vec3(b2.x*bw.y,b2.y*.85,b2.x*bw.x));
 float k=smoothstep(.30,.62,rk+(hgt-.45)*.55);alb=mix(alb,rc,k);n=normalize(mix(n,rn,k));}
float sl=q.y+(nb.r-.5)*mix(60.,18.,smoothstep(300.,1200.,d))+(na.g-.5)*190.-st*90.;float sn=smoothstep(uSnow.x,uSnow.y,sl)*smoothstep(.54,.26,st-.16*smoothstep(uSnow.y,uSnow.y+600.,q.y)+(nb.g-.5)*mix(.16,.05,smoothstep(300.,1200.,d)));
alb*=mix(1.,.76,uWet*(1.-.5*rk));alb=mix(alb,vec3(.70,.735,.79)*(.88+.16*nb.g),sn);n=normalize(mix(n,N,sn*.6));
s.albedo=alb;s.n=n;s.ao=mix(vCol.r,1.,sn*.4);s.sky=mix(.55,1.,vCol.r);s.sun=smoothstep(-.035,.035,uSunDir.y-vCol.b*.85)*mix(1.,.55+.45*vCol.r,.8);
s.emit=alb*vCol.g*uLampC*3.;`;
export async function buildTerrain(W, tick) {
  const { tex, lit, uni } = W, dt = g => { const t = new THREE.DataTexture(g.tx, g.n, g.m, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return { value: t }; };
  const mk = (g, name) => lit({ name, uv: false, decl: '', fdecl: 'uniform sampler2D tM,tNo,tGr,tRo;uniform vec3 uMap,uLampC;uniform vec2 uSnow;', surf: `{${SURF}}`, uniforms: { tM: dt(g), tNo: { value: tex.noise }, tGr: { value: tex.ground }, tRo: { value: tex.rock }, uMap: { value: new THREE.Vector3(1 / (g.n * g.d), (.5 - g.x0 / g.d) / g.n, (.5 - g.z0 / g.d) / g.m) }, uLampC: uni.uLampC, uSnow: uni.uSnow } });
  // uMap.x is the same scale for both axes only if n == m, so give the shader a square one
  const near = mk(H.G1, 'terrain'), far = mk(H.G0, 'far'); for (const [mt, g] of [[near, H.G1], [far, H.G0]]) { for (const k of ['fragmentShader']) mt[k] = mt[k].replace('q.xz*uMap.x+uMap.yz', `q.xz*uMap.x*vec2(1.,${(g.n / g.m).toFixed(8)})+uMap.yz`); }
  const ribs = [];
  const geo = (P, C, N, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', N ? new THREE.Float32BufferAttribute(N, 3) : new THREE.BufferAttribute(new Int8Array(P.length).map((_, i) => i % 3 === 1 ? 127 : 0), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(C), 4, true)); g.setIndex(I); g.computeBoundingSphere(); return g; };
  const add = (g, m, name, cb) => { const o = new THREE.Mesh(g, m); o.name = name; W.add(o, 0); cb?.(o); return o; };
  // ---- ribbon ----
  const EO = [-.3, .40, .50, 1.1, 2.4, 4.4, 7.4], full = [-RO, -27, -20, -13.5, -8, 0, 8, 13.5, 20, 27, RO], isFull = s => (s > H.TA && s < H.TB) || (s > H.V1a && s < H.V2b) || (s > H.BRa + 3 && s < H.BRb - 3), cuts = [0, H.TA, H.TB, 1398, H.V1a, H.V2b, 2700, H.HOOD_B, H.BRa + 3, H.BRb - 3, T.LEN - 1.02], q = {};
  for (let c = 0; c < cuts.length - 1; c++) {
    const a = cuts[c] + (c ? .02 : 0), b = cuts[c + 1] - .02, fl = isFull((a + b) / 2), step = fl ? 8 : 4, nCh = Math.max(1, Math.round((b - a) / 170));
    for (let ch = 0; ch < nCh; ch++) { const s0 = a + (b - a) * ch / nCh, s1 = a + (b - a) * (ch + 1) / nCh, n = Math.max(1, Math.round((s1 - s0) / step)), P = [], C = [], I = [];
      for (const sd of fl ? [0] : [1, -1]) {
        const cols = fl ? full.length : EO.length + 3, b0 = P.length / 3;
        for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, r = T.at(s), hw = r.hw + 1.2; const fe = sd > 0 ? H.formEdge(s) : 0;
          for (let k = 0; k < cols; k++) { let d; if (fl) d = full[k]; else { const e0 = fe && s < 2716 ? fe : hw, e7 = hw + EO[EO.length - 1]; d = k < 1 ? hw + EO[0] : k < EO.length ? (fe ? (k === 1 ? hw + .34 : k === 2 ? hw + .45 : e0 + [0, 0, 0, .5, 1.6, 3.2, 5.6][k]) : hw + EO[k]) : 0; if (k >= EO.length) { const l = fe ? e0 + 5.6 : e7; d = l + (RO - l) * (k - EO.length + 1) / 3; } d *= sd; }
            const x = r.x + r.lx * d, z = r.z + r.lz * d; q.s = s; q.d = d; q.over = 0; let y = H.terrainHeight(x, z, q); if (Math.abs(d) > RO - .1) y -= 1.6; const wt = Math.abs(d) > RO - 7 ? 0 : 1, lamp = W.lampAt(s, d);
            P.push(x, y, z); C.push(255 * H.aoAt(x, z) * (fl ? 1 : clamp(.75 + .06 * Math.abs(Math.abs(d) - hw))), 255 * clamp(lamp), 255 * clamp(H.hzAt(x, z) / .85), 255 * wt); } }
        for (let i = 0; i < n; i++) for (let k = 0; k < cols - 1; k++) { const u = b0 + i * cols + k, v = u + cols; if (sd >= 0) I.push(u, v, u + 1, u + 1, v, v + 1); else I.push(u, u + 1, v, u + 1, v + 1, v); }
      }
      const g = geo(P, C, null, I); g.deleteAttribute('normal'); g.computeVertexNormals(); W.stats.ribbon = (W.stats.ribbon || 0) + I.length / 3; add(g, near, 'ribbon', o => ribs.push(o)); }
    if (c % 2) await tick();
  }
  // ---- quadtree ----
  const zA = T.Z[0], zB = T.Z[T.N - 1], memo = new Map(), dist = (x, z) => { const dx = Math.max(0, H.xMin(z) - x, x - H.xMax(z)), dz = Math.max(0, zA - z, z - zB); return Math.hypot(dx, dz); };
  const want = D => D < 80 ? 8 : D < 240 ? 16 : D < 560 ? 32 : D < 1700 ? 64 : 128, split = (x, z, w) => { if (w > 256) return true; if (w <= 8) return false; const k = (x + 9000) * 40000 + (z + 9000) * 2 + (w > 100 ? .5 : w > 50 ? .25 : w > 20 ? .125 : 0) + (w > 200 ? 1 : 0); let v = memo.get(k); if (v === undefined) { v = w > want(Math.max(0, dist(x + w / 2, z + w / 2) - w * .75)); memo.set(k, v); } return v; };
  const sizeAt = (x, z) => { let w = 2048, X = Math.floor(x / w) * w, Z = Math.floor(z / w) * w; while (split(X, Z, w)) { w /= 2; if (x >= X + w) X += w; if (z >= Z + w) Z += w; } return w; };
  const tiles = new Map(), hc = new Map(), LIM = 7600, inRib = (x, z) => { const r = H.route(x, z); return r.d < 9e3 && !r.over && Math.abs(r.d) < RO - 1 && r.s < T.LEN - 2 && r.s > .01 ? RO - Math.abs(r.d) : 0; };
  const HV = (x, z) => { const k = (x + 9000) * 20000 + z + 9000; let h = hc.get(k); if (h === undefined) { h = H.terrainHeight(x, z); const r = inRib(x, z); if (r > 3) h -= 1.7 * sst(3, 9, r); hc.set(k, h); } return h; };
  H.buildVis(); let hid = 0; const top = (x, z, w) => Math.max(HV(x, z), HV(x + w, z), HV(x, z + w), HV(x + w, z + w));
  const emit = (x, z, w) => {
    const cx = x + w / 2, cz = z + w / 2; if (Math.abs(cx) > LIM || cz < -5500 || cz > 9600) return; if (w === 8 && inRib(x, z) && inRib(x + w, z) && inRib(x, z + w) && inRib(x + w, z + w) && inRib(cx, cz)) return; if (w >= 32 && !H.seen(cx, cz, w, top(x, z, w) + (w < 100 ? 6 : 14))) { hid += 2; return; }
    const near1 = H.inG1(x, z) && H.inG1(x + w, z + w) && H.inG1(x, z + w), S = w <= 16 ? STRIP : 4096, key = (near1 ? 'n' : 'f') + S + '|' + (S === STRIP ? 0 : Math.floor(cx / S)) + '|' + Math.floor(cz / S); let t = tiles.get(key); if (!t) tiles.set(key, t = { P: [], C: [], I: [], V: new Map(), near: near1, S, x0: 1e9, x1: -1e9 }); t.x0 = Math.min(t.x0, x); t.x1 = Math.max(t.x1, x + w);
    const V = (X, Z, y) => { const k = (X + 9000) * 20000 + Z + 9000; let i = t.V.get(k); if (i === undefined) { i = t.P.length / 3; t.V.set(k, i); t.P.push(X, y ?? HV(X, Z), Z); t.C.push(255 * H.aoAt(X, Z), 0, 255 * clamp(H.hzAt(X, Z) / .85), 0); } return i; };
    const a = V(x, z), b = V(x + w, z), c = V(x, z + w), d = V(x + w, z + w), h = w / 2, e = .25 * w, mid = [w > 8 && sizeAt(x + e, z - .1) < w, w > 8 && sizeAt(x + w + .1, z + e) < w, w > 8 && sizeAt(x + e, z + w + .1) < w, w > 8 && sizeAt(x - .1, z + e) < w];
    if (mid[0] || mid[1] || mid[2] || mid[3]) { const o = V(cx, cz), ring = [a]; if (mid[3]) ring.push(V(x, cz)); ring.push(c); if (mid[2]) ring.push(V(cx, z + w)); ring.push(d); if (mid[1]) ring.push(V(x + w, cz)); ring.push(b); if (mid[0]) ring.push(V(cx, z)); for (let i = 0; i < ring.length; i++) t.I.push(o, ring[i], ring[(i + 1) % ring.length]); }
    else if (Math.abs(HV(x, z) - HV(x + w, z + w)) < Math.abs(HV(x + w, z) - HV(x, z + w))) t.I.push(a, c, d, a, d, b); else t.I.push(a, c, b, b, c, d);
  };
  const walk = (x, z, w) => { if (split(x, z, w)) { const h = w / 2; walk(x, z, h); walk(x + h, z, h); walk(x, z + h, h); walk(x + h, z + h, h); } else emit(x, z, w); };
  let c = 0; for (let x = -8192; x < 8192; x += 2048) { for (let z = -6144; z < 10240; z += 2048) walk(x, z, 2048); if (++c % 2 === 0) await tick(); }
  // strips of fine cells (400 m of z) get a coarse stand-in (32 m cells with skirts, also covering the ribbon) for distances beyond NEARR
  let tris = 0, ct = 0; const strips = []; for (const [k, t] of tiles) { if (!t.I.length) continue; const g = geo(t.P, t.C, null, t.I); tris += t.I.length / 3; add(g, t.near ? near : far, 'terrain ' + k, o => { if (t.S === STRIP) strips.push({ o, j: +k.split('|')[2], t }); }); }
  for (const q of strips) { const Z0 = Math.floor(q.j * STRIP / 32) * 32, Z1 = Math.ceil((q.j + 1) * STRIP / 32) * 32, X0 = Math.floor(q.t.x0 / 32) * 32 - 64, nx = Math.ceil((q.t.x1 - X0) / 32) + 2, nz = (Z1 - Z0) / 32, P = [], C = [], I = [], V = new Map(), v = (x, z, sk) => { const k = x * 40000 + z + (sk ? .5 : 0); let i = V.get(k); if (i === undefined) { i = P.length / 3; V.set(k, i); P.push(x, HV(x, z) - (sk ? 12 : 0), z); C.push(255 * H.aoAt(x, z), 0, 255 * clamp(H.hzAt(x, z) / .85), 0); } return i; };
    const on = (x, z) => { const cz = z + 16; if (cz < Math.max(q.j * STRIP, Z0) || Math.floor(cz / STRIP) !== q.j) return false; return split(x, z, 32) === true; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X0 + i * 32, z = Z0 + j * 32; if (!on(x, z)) continue; const a = v(x, z), b = v(x + 32, z), c = v(x, z + 32), d = v(x + 32, z + 32); I.push(a, c, b, b, c, d); if (!on(x - 32, z)) I.push(a, v(x, z, 1), c, c, v(x, z, 1), v(x, z + 32, 1)); if (!on(x + 32, z)) I.push(b, d, v(x + 32, z, 1), d, v(x + 32, z + 32, 1), v(x + 32, z, 1)); if (!on(x, z - 32)) I.push(a, b, v(x, z, 1), b, v(x + 32, z, 1), v(x, z, 1)); if (!on(x, z + 32)) I.push(c, v(x, z + 32, 1), d, d, v(x, z + 32, 1), v(x + 32, z + 32, 1)); }
    if (!I.length) continue; ct += I.length / 3; add(geo(P, C, null, I), near, 'coarse ' + q.j, c => W.lod.push({ o: q.o, alt: c, box: new THREE.Box3(new THREE.Vector3(q.t.x0, -140, q.j * STRIP), new THREE.Vector3(q.t.x1, 160, q.j * STRIP + STRIP)), far: NEARR })); }
  // a ribbon chunk is drawn whenever one of the fine strips it lies in is
  for (const o of ribs) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; W.lod.push({ o, any: W.lod.filter(l => l.alt && l.box.min.z < b.max.z + 9 && l.box.max.z > b.min.z - 9) }); }
  W.stats.terrain = Math.round(tris); W.stats.coarse = ct; W.stats.hidden = hid;
  // ---- water ----
  const wm = W.mats.water, wp = [], wn = [], wc = [], wi = []; const rib = (fx, fz, fy, fw, u0, u1, st, foam) => { let p = -1; for (let u = u0; u <= u1; u += st) { const x = fx(u), z = fz(u), X = fx(u + 1) - x, Z = fz(u + 1) - z, l = Math.hypot(X, Z), w = fw(u), y = fy(u), i = wp.length / 3, fm = 255 * clamp(foam(u)); for (const k of [-1, 1]) { wp.push(x + Z / l * w * k, y, z - X / l * w * k); wn.push(0, 1, 0); wc.push(255 * clamp(H.hzAt(x, z) / .85), fm, 0, 255); } if (p >= 0) wi.push(p, i, p + 1, p + 1, i, i + 1); p = i; } };
  const N = x => x, fg = u => clamp((H.brookY(u) - H.brookY(u - 6)) * .5);
  const lake = () => { const x0 = -1000, z0 = 3330, i = wp.length / 3, nx = 12, nz = 17; for (let b = 0; b <= nz; b++) for (let a = 0; a <= nx; a++) { const x = x0 + a * 70, z = z0 + b * 100; wp.push(x, H.LAKE, z); wn.push(0, 1, 0); wc.push(255 * clamp(H.hzAt(x, z) / .85), 0, 0, 255); if (a && b) { const k = i + b * (nx + 1) + a; wi.push(k - nx - 2, k - 1, k - nx - 1, k - nx - 1, k - 1, k); } } };
  lake(); const flush = nm => { const g = geo(wp, wc, wn, wi.slice()); wp.length = wc.length = wn.length = wi.length = 0; add(g, wm, nm); };
  rib(N, H.brookZ, x => H.brookY(x) + .02, x => mix(34, 8, sst(-215, -130, x)), -215, 620, 5, fg); flush('lake');
  rib(N, H.riverZ, H.riverY, () => 13, -900, 900, 12, u => .15 + .2 * Math.sin(u * .09)); rib(z => H.outletX(z), N, H.outletY, () => 13, 2040, 3390, 14, u => .2); flush('river');
}
