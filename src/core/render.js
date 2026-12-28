// Forward HDR renderer for ordinary laptops: 2 shadow cascades in one atlas, static reflection probes, optional SSR, half-res bloom, filmic grade, FXAA + dynamic resolution.
import * as THREE from 'three';
import { U } from './shared.js';
export const TIERS = {   // px = largest internal pixel count, view = far limit for small objects, dens = vegetation density 0..1
  low: { px: 0.92e6, shadow: 1024, shadowEvery: 4, soft: 0, ssr: 0, bloom: 1, mblur: 0, msaa: 0, view: 420, dens: .35, lod: 1.6 },
  medium: { px: 1.45e6, shadow: 1536, shadowEvery: 3, soft: 1, ssr: 0, bloom: 1, mblur: 4, msaa: 2, view: 620, dens: .6, lod: 1.15 },
  high: { px: 2.1e6, shadow: 2048, shadowEvery: 2, soft: 1, ssr: 1, bloom: 1, mblur: 6, msaa: 4, view: 850, dens: .85, lod: 1 },
  ultra: { px: 8.4e6, shadow: 2048, shadowEvery: 1, soft: 1, ssr: 1, bloom: 1, mblur: 8, msaa: 4, view: 1100, dens: 1, lod: .7 } };
const FS = (frag, uniforms, defines) => new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vUv;\n' + frag, uniforms, defines: defines || {}, depthTest: false, depthWrite: false });
export function createRenderer(canvas) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance' });
  gl.autoClear = false; gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.toneMapping = THREE.NoToneMapping; gl.info.autoReset = false; gl.sortObjects = true;
  const ctx = gl.getContext(), dbg = ctx.getExtension('WEBGL_debug_renderer_info'), gpu = dbg ? ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
  const scene = new THREE.Scene(), casters = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 16 / 9, .25, 9000);
  scene.matrixWorldAutoUpdate = casters.matrixWorldAutoUpdate = true;
  const R = { gl, gpu, scene, casters, camera, tier: 'medium', q: { ...TIERS.medium }, scale: 1, exposure: 1, focus: new THREE.Vector3(), blurAmt: 1, bars: 0, fade: 0, flash: 0, desat: 0, look: 0, dof: 0, dofAt: 6, dofRange: .22, msaaMin: 0, W: 0, H: 0, stats: { calls: 0, tris: 0 }, onQuality: [], carMask: true };
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
  const pass = (m, t) => { quad.material = m; gl.setRenderTarget(t); gl.render(qs, qc); };
  // ---- shadows ----
  const lights = [new THREE.OrthographicCamera(), new THREE.OrthographicCamera()]; let sh = null, frame = 0; const fit = [{ r: 17, z: 90 }, { r: 125, z: 420 }];
  lights[0].layers.enableAll(); lights[1].layers.set(0);       // layer 1 = dynamic objects (cars) that only matter in the near cascade
  const plainDepth = new THREE.ShaderMaterial({ vertexShader: 'void main(){vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*p;}', fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', colorWrite: false, side: THREE.DoubleSide });
  R.plainDepth = plainDepth;
  /** let `mesh` cast a shadow. plain=true: ignore its vertex animation (cheaper). dynamic=true: only the near cascade, every frame */
  R.addCaster = (mesh, { plain = false, dynamic = false, geometry } = {}) => { const g = geometry || mesh.geometry, m = plain ? plainDepth : mesh.material.userData.shadow ? mesh.material.userData.shadow() : plainDepth;
    const t = mesh.isInstancedMesh ? new THREE.InstancedMesh(g, m, mesh.instanceMatrix.count) : new THREE.Mesh(g, m); if (mesh.isInstancedMesh) { t.instanceMatrix = mesh.instanceMatrix; Object.defineProperty(t, 'count', { get: () => mesh.count, set() { } }); }
    t.matrixAutoUpdate = false; t.matrixWorldAutoUpdate = false; t.matrixWorld = mesh.matrixWorld; t.frustumCulled = mesh.frustumCulled; if (mesh.isInstancedMesh) t.boundingSphere = mesh.boundingSphere; if (dynamic) t.layers.set(1); t.onBeforeShadow = null; t.userData.src = mesh; casters.add(t); return t; };
  /** forget the shadows of everything under `root` (a map that is thrown away) */
  /** how far towards the low sun the close shadow layer looks for casters: more where hills stand beside the road */
  R.shadowReach = z => { fit[0].z = z || 90; };
  R.dropCasters = root => { for (const t of [...casters.children]) { let p = t.userData.src; while (p && p !== root) p = p.parent; if (p) { casters.remove(t); if (t.isInstancedMesh) t.dispose(); } } };
  const sv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  function shadows() {
    if (!sh || sh.width !== R.q.shadow * 2) { sh?.dispose(); sh = new THREE.WebGLRenderTarget(R.q.shadow * 2, R.q.shadow, { depthBuffer: true, format: THREE.RedFormat, type: THREE.UnsignedByteType }); const d = sh.depthTexture = new THREE.DepthTexture(R.q.shadow * 2, R.q.shadow, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; U.uShadow.value = d; U.uShI.value.x = 1 / R.q.shadow; frame = 0; }
    U.uShI.value.y = 1; const S = R.q.shadow;
    for (const c of casters.children) c.visible = c.userData.src.visible && visibleUp(c.userData.src);
    for (let k = 0; k < 2; k++) {
      if (k === 1 && frame % R.q.shadowEvery && !R.forceShadow) continue; const c = lights[k], F = fit[k], tx = 2 * F.r / S;
      sv.copy(R.focus); if (k) sv.addScaledVector(R.ahead || up, R.ahead ? 78 : 0);
      c.position.set(0, 0, 0); c.up.copy(up); c.lookAt(-U.uSunDir.value.x, -U.uSunDir.value.y, -U.uSunDir.value.z); c.updateMatrixWorld(true);
      sv.applyMatrix4(c.matrixWorldInverse.copy(c.matrixWorld).invert()); sv.x = Math.round(sv.x / tx) * tx; sv.y = Math.round(sv.y / tx) * tx; sv.applyMatrix4(c.matrixWorld);
      c.position.copy(sv).addScaledVector(U.uSunDir.value, F.z * .6); c.left = c.bottom = -F.r; c.right = c.top = F.r; c.near = 0; c.far = F.z; c.updateProjectionMatrix(); c.updateMatrixWorld(true);
      sh.viewport.set(k * S, 0, S, S); sh.scissor.set(k * S, 0, S, S); sh.scissorTest = true; gl.setRenderTarget(sh); gl.clear(false, true, false); gl.render(casters, c);
      U.uShM.value[k].copy(bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    }
    frame++;
  }
  const visibleUp = o => { for (let p = o.parent; p; p = p.parent) if (!p.visible) return false; return true; };
  // ---- reflection probes: captured once after loading / preset change ----
  const probes = []; let pcam = null;
  R.probes = probes;
  R.captureProbe = (pos, opts = {}) => { const n = opts.size || 128, t = opts.target || new THREE.WebGLCubeRenderTarget(n, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: true });
    const cc = new THREE.CubeCamera(.4, 7000, t); cc.position.copy(pos); const s = opts.scene || scene; if (!opts.scene) scene.updateMatrixWorld(); const a = U.uShI.value.y; U.uShI.value.y = opts.shadow ? 1 : 0; const pc = U.uCam.value.clone(); U.uCam.value.copy(pos);
    const e = [U.uEnvA.value, U.uEnvB.value]; if (e.includes(t.texture) || !e[0]) U.uEnvA.value = U.uEnvB.value = black; gl.autoClear = true; cc.update(gl, s); gl.autoClear = false;[U.uEnvA.value, U.uEnvB.value] = e; U.uShI.value.y = a; U.uCam.value.copy(pc); return t; };
  const black = new THREE.CubeTexture(Array.from({ length: 6 }, () => { const c = document.createElement('canvas'); c.width = c.height = 4; return c; })); black.needsUpdate = true; U.uEnvA.value = U.uEnvB.value = black;
  /** probes along the route; list of {s,pos}. blends between neighbours in setProbeAt(s) */
  R.setProbeAt = s => { if (!probes.length) return; let i = 0; while (i < probes.length - 1 && probes[i + 1].s < s) i++; const a = probes[i], b = probes[Math.min(i + 1, probes.length - 1)]; U.uEnvA.value = a.t.texture; U.uEnvB.value = b.t.texture; U.uEnvK.value = b === a ? 0 : THREE.MathUtils.smoothstep(s, a.s, b.s); };
  // ---- targets ----
  let main = null, ldr = null, ssrT = null, bl = []; const HF = THREE.HalfFloatType, rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
  function targets(w, h) {
    if (main && main.width === w && main.height === h && main.samples === Math.max(R.q.msaa, R.msaaMin)) return; main?.depthTexture?.dispose(); main?.dispose(); ldr?.dispose(); ssrT?.dispose(); bl.forEach(b => b.dispose());
    main = rt(w, h, { depthBuffer: true, samples: Math.max(R.q.msaa, R.msaaMin) }); main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); ldr = rt(w, h, { type: THREE.UnsignedByteType }); ssrT = rt(w >> 1, h >> 1); bl = []; let a = w >> 1, b = h >> 1; for (let i = 0; i < 5; i++) { bl.push(rt(a, b)); a >>= 1; b >>= 1; }
    R.W = w; R.H = h;
  }
  const u = v => ({ value: v }), T0 = u(null), D0 = u(null), PX = u(new THREE.Vector2());
  const down = FS(`uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 s=vec3(0.);float W=0.;for(int i=0;i<4;i++){vec2 o=vec2((i&1)==0?-1.:1.,i<2?-1.:1.)*px;vec3 c=min(texture2D(t,vUv+o).rgb,vec3(60.));float w=th>0.?1./(1.+max(c.r,max(c.g,c.b))):1.;s+=c*w;W+=w;}s/=W;if(th>0.){float l=max(s.r,max(s.g,s.b));s*=smoothstep(th*.6,th*2.2,l);}gl_FragColor=vec4(s,1.);}`, { t: T0, px: PX, th: u(0) });
  const upm = FS(`uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 s=texture2D(t,vUv).rgb*4.;for(int i=0;i<4;i++){vec2 o=vec2((i&1)==0?-1.:1.,i<2?-1.:1.);s+=texture2D(t,vUv+o*px).rgb*2.;s+=texture2D(t,vUv+(i<2?vec2(o.x,0.):vec2(0.,o.x))*px*1.4).rgb;}gl_FragColor=vec4(s/16.*k,1.);}`, { t: T0, px: PX, k: u(.8) }); upm.blending = THREE.AdditiveBlending; upm.transparent = true;
  // wet-road reflections: march the depth buffer where the road wrote a mirror mask
  const ssr = FS(`uniform sampler2D t,d;uniform mat4 P,Pi,V;uniform float uTime;
vec3 vp(vec2 u,float z){vec4 q=Pi*vec4(vec3(u,z)*2.-1.,1.);return q.xyz/q.w;}
void main(){float m=1.-texture2D(t,vUv).a;if(m<.03||m>1.){gl_FragColor=vec4(0.);return;}
float z=texture2D(d,vUv).r;vec3 p=vp(vUv,z);vec3 n=normalize((V*vec4(0.,1.,0.,0.)).xyz);vec3 v=normalize(p),r=reflect(v,n);
float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))));float st=.10+(-p.z)*.05;vec3 q=p+n*.02+r*st*j;vec4 c=vec4(0.);
for(int i=0;i<18;i++){q+=r*st;st*=1.22;if(q.z>-.1)break;vec4 h=P*vec4(q,1.);vec2 uv=h.xy/h.w*.5+.5;if(uv.x<0.||uv.x>1.||uv.y>1.||uv.y<0.)break;float dz=vp(uv,texture2D(d,uv).r).z;float th=q.z-dz;
 if(th<0.&&th>-st*1.6-.25){for(int k=0;k<3;k++){st*=.5;q+=r*(q.z<vp(uv,texture2D(d,uv).r).z?-st:st);h=P*vec4(q,1.);uv=h.xy/h.w*.5+.5;}vec4 s=texture2D(t,uv);if(s.a<=1.&&s.a<.97)break;vec2 e=smoothstep(vec2(0.),vec2(.08),uv)*smoothstep(vec2(0.),vec2(.08),1.-uv);c=vec4(min(s.rgb,vec3(30.)),e.x*e.y);break;}}
gl_FragColor=c;}`, { t: T0, d: D0, P: u(null), Pi: u(null), V: u(null), uTime: U.uTime });
  const comp = FS(`uniform sampler2D t,b,d,r;uniform vec4 G,F,uDof;uniform vec2 px;uniform float uTime,uSSR,uBloom,uLook;uniform vec3 uHaze;uniform mat4 Pi,RP,Pj;
float dist(vec2 u){vec4 q=Pi*vec4(vec3(u,texture2D(d,u).r)*2.-1.,1.);return -q.z/q.w;}
float coc(float z){return clamp(abs(1.-uDof.y/z)-uDof.z,0.,1.)*uDof.x;}
#define N_ ${'BLUR'}
vec3 aces(vec3 x){const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
void main(){vec2 U=vUv;
 if(uHaze.x>0.){float z=dist(vUv),k=smoothstep(35.,260.,z)*(1.-smoothstep(.03,.22,abs(vUv.y-uHaze.y)))*uHaze.x;if(k>.002&&texture2D(t,vUv).a<1.5){vec2 q=vec2(vUv.x*46.,vUv.y*120.-uTime*2.6);U+=vec2(sin(q.x+q.y*.7+sin(q.y*1.3+uTime)*1.7),cos(q.x*.8-q.y*1.1+uTime*1.9)*.55)*k*.0021;}}
 vec4 s=texture2D(t,U);vec3 c=s.rgb;
#if BLUR>0
 if(s.a<1.5&&F.x>.001){float z=texture2D(d,vUv).r;vec4 q=RP*vec4(vec3(vUv,z)*2.-1.,1.);vec2 v=(vUv-(q.xy/q.w*.5+.5))*F.x;float l=length(v/px);if(l>1.){v*=min(1.,42./l);float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))));float w=1.;for(int i=0;i<BLUR;i++){vec2 o=v*((float(i)+j)/float(BLUR)-.5);vec4 e=texture2D(t,vUv+o);float k=e.a>1.5?0.:1.;c+=min(e.rgb,vec3(40.))*k;w+=k;}c/=w;}}
#endif
 if(uDof.x>0.){float z=dist(vUv),R=uDof.x,W=1.;for(int i=1;i<56;i++){float a=float(i)*2.39996,q=sqrt(float(i)/56.);vec2 o=vec2(cos(a),sin(a))*q*R*vec2(px.x/px.y,1.);float zz=dist(vUv+o),k=coc(zz);if(zz>z)k=min(k,coc(z));float w=smoothstep(q*R-px.y,q*R+px.y,k);c+=min(texture2D(t,vUv+o).rgb,vec3(30.))*w;W+=w;}c/=W;}
 if(uSSR>.5&&s.a<.97){vec4 e=texture2D(r,vUv);c+=e.rgb*e.a*(1.-s.a);}
 c+=texture2D(b,vUv).rgb*uBloom;
 vec2 p=vUv-.5;float vg=1.-dot(p,p)*.62;c*=G.x*vg;c=aces(c*1.12);c=pow(c,vec3(1./2.2));
 float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,G.y*1.10);c=mix(c,c*c*(3.-2.*c),.22);c=mix(c,vec3(l)*vec3(.92,1.,1.12),G.z);
 if(uLook>.5){float y=dot(c,vec3(.2126,.7152,.0722));if(uLook<1.5){c=mix(vec3(.035,.05,.06),vec3(.98,.955,.90),c);c=mix(vec3(dot(c,vec3(.33))),c,.82);}else if(uLook<2.5)c=mix(c,c*vec3(1.18,.98,.74)+vec3(.05,.012,.0)*(1.-y),.85);else if(uLook<3.5)c=mix(c,mix(vec3(y),c,.7)*vec3(.88,1.02,1.16)+vec3(.0,.012,.03),.9);else if(uLook<4.5)c=vec3(smoothstep(.02,.95,y));else c=mix(c,mix(vec3(.10,.0,.30),vec3(.25,1.05,1.10),smoothstep(0.,.7,y))*.55+c*vec3(1.05,.62,1.12)*.65,.8);c=clamp(c,0.,1.);}
 c+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))+uTime))-.5)/255.;c=mix(c,vec3(1.,.97,.92),F.z);c*=1.-F.y;if(abs(p.y)>.5-F.w)c=vec3(0.);gl_FragColor=vec4(c,1.);}`,
    { t: T0, b: u(null), d: D0, r: u(null), G: u(new THREE.Vector4(1, 1, 0, 0)), F: u(new THREE.Vector4()), px: PX, uTime: U.uTime, uSSR: u(0), uBloom: u(.055), uLook: u(0), uHaze: u(new THREE.Vector3()), uDof: u(new THREE.Vector4(0, 6, .1, 0)), Pi: u(null), RP: u(new THREE.Matrix4()), Pj: u(null) }, { BLUR: 4 });
  const fxaa = FS(`uniform sampler2D t;uniform vec2 px;uniform float sharp;float L(vec3 c){return dot(c,vec3(.3,.59,.11));}
void main(){vec3 m=texture2D(t,vUv).rgb;float a=L(texture2D(t,vUv+vec2(-1,-1)*px).rgb),b=L(texture2D(t,vUv+vec2(1,-1)*px).rgb),c=L(texture2D(t,vUv+vec2(-1,1)*px).rgb),d=L(texture2D(t,vUv+px).rgb),e=L(m);float lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));vec3 o=m;
 if(hi-lo>max(.03,hi*.08)){vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float r=max((a+b+c+d)*.03125,.0078);g=clamp(g/(min(abs(g.x),abs(g.y))+r),-8.,8.)*px;vec3 A=.5*(texture2D(t,vUv+g*(-.16667)).rgb+texture2D(t,vUv+g*.16667).rgb),B=A*.5+.25*(texture2D(t,vUv-g*.5).rgb+texture2D(t,vUv+g*.5).rgb);float l=L(B);o=(l<lo||l>hi)?A:B;}
 else if(sharp>0.){vec3 n=texture2D(t,vUv+vec2(0,px.y)).rgb+texture2D(t,vUv-vec2(0,px.y)).rgb+texture2D(t,vUv+vec2(px.x,0)).rgb+texture2D(t,vUv-vec2(px.x,0)).rgb;o=clamp(m+(m*4.-n)*sharp,0.,1.);}
 gl_FragColor=vec4(o,1.);}`, { t: T0, px: PX, sharp: u(.10) });
  const vpPrev = new THREE.Matrix4(), vpNow = new THREE.Matrix4(), inv = new THREE.Matrix4(); let hasPrev = false; R.cut = () => { hasPrev = false; };
  R.setTier = (name, over) => { R.tier = name; R.q = { ...TIERS[name], ...(over || {}) }; const s = !!R.q.soft; if (s !== !!R._soft) { R._soft = s; const f = o => { if (o.material?.fragmentShader?.includes('SOFT_SHADOW')) { if (s) o.material.defines.SOFT_SHADOW = 1; else delete o.material.defines.SOFT_SHADOW; o.material.needsUpdate = true; } }; scene.traverse(f); } comp.defines.BLUR = R.q.mblur; comp.needsUpdate = true; R.onQuality.forEach(f => f(R.q)); };
  /** drawing size for a canvas: R.resH = lines chosen by the player (may exceed the window, then it is scaled down), 0 = pixel budget of the tier x the automatic scale */
  R.resH = 0; R.internal = (cw, ch, scale) => { const top = gl.capabilities.maxTextureSize, k = Math.min(scale || (R.resH ? R.resH / ch : Math.min(1, Math.sqrt(R.q.px / (cw * ch))) * R.scale), top / cw, top / ch); return [Math.max(16, Math.round(cw * k / 8) * 8), Math.max(16, Math.round(ch * k / 8) * 8)]; };
  R.size = (cssW, cssH, dpr = 1) => { const w = Math.round(cssW * dpr), h = Math.round(cssH * dpr); if (canvas.width !== w || canvas.height !== h) { gl.setPixelRatio(1); gl.setSize(w, h, false); } };
  R.render = (o = {}) => {
    const cw = o.w || canvas.width, chh = o.h || canvas.height, [w, h] = R.internal(cw, chh, o.scale);
    targets(w, h); gl.info.reset(); const cam = o.camera || camera; cam.aspect = cw / chh; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); U.uCam.value.setFromMatrixPosition(cam.matrixWorld);
    const sc = o.scene || scene; sc.updateMatrixWorld(); if (!o.noShadow) shadows(); else U.uShI.value.y = 0; const a = gl.info.render, st = R.stats; st.shCalls = a.calls; st.shTris = a.triangles;
    gl.setRenderTarget(main); gl.setClearColor(0, 1); gl.clear(true, true, false); gl.render(sc, cam); st.calls = a.calls - st.shCalls; st.tris = a.triangles - st.shTris;
    D0.value = main.depthTexture; T0.value = main.texture;
    const useSSR = R.q.ssr && !o.noSSR; if (useSSR) { ssr.uniforms.P.value = cam.projectionMatrix; ssr.uniforms.Pi.value = cam.projectionMatrixInverse; ssr.uniforms.V.value = cam.matrixWorldInverse; pass(ssr, ssrT); }
    let src = main; for (let i = 0; i < bl.length; i++) { T0.value = src.texture; PX.value.set(.5 / src.width * 2, .5 / src.height * 2); down.uniforms.th.value = i ? 0 : 1.0 / R.exposure; pass(down, bl[i]); src = bl[i]; }
    for (let i = bl.length - 1; i > 0; i--) { T0.value = bl[i].texture; PX.value.set(1 / bl[i].width, 1 / bl[i].height); pass(upm, bl[i - 1]); }
    vpNow.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); inv.copy(vpNow).invert(); comp.uniforms.RP.value.multiplyMatrices(hasPrev ? vpPrev : vpNow, inv);
    T0.value = main.texture; PX.value.set(1 / w, 1 / h); const cu = comp.uniforms; cu.b.value = bl[0].texture; cu.r.value = ssrT.texture; cu.uSSR.value = useSSR ? 1 : 0; cu.uBloom.value = .05 * R.q.bloom; cu.G.value.set(R.exposure, 1, R.desat, 0); cu.Pi.value = cam.projectionMatrixInverse; cu.uLook.value = R.look; { const e = cam.matrixWorld.elements, fy = Math.hypot(e[8], e[10]); cu.uHaze.value.set(R.haze || 0, .5 + .5 * (e[9] / Math.max(.2, fy)) * cam.projectionMatrix.elements[5], 0); } cu.uDof.value.set(R.dof, R.dofAt, R.dofRange, 0); cu.F.value.set(hasPrev ? R.blurAmt : 0, R.fade, R.flash, R.bars); pass(comp, ldr);
    if (!o.keepPrev) { vpPrev.copy(vpNow); hasPrev = true; } T0.value = ldr.texture; fxaa.uniforms.sharp.value = main.samples ? 0 : .10; pass(fxaa, o.target || null); st.total = a.calls; st.totalTris = a.triangles; R.w = w; R.h = h;
  };
  /** compile every shader the race can need, in parallel where the driver allows it, so nothing hitches later */
  R.precompile = async tick => {
    if (!main) targets(640, 360); const old = gl.getRenderTarget(), wait = list => new Promise(r => { const t0 = performance.now(), f = () => { let n = 0; for (const m of list) { const p = gl.properties.get(m).currentProgram; if (p && !p.isReady()) n++; } tick?.(1 - n / Math.max(1, list.length)); if (!n || performance.now() - t0 > 25000) r(); else setTimeout(f, 30); }; f(); });
    const list = new Set(); gl.setRenderTarget(main); gl.compile(scene, camera).forEach(m => list.add(m)); if (!sh) shadows(); gl.setRenderTarget(sh); gl.compile(casters, lights[0]).forEach(m => list.add(m)); gl.setRenderTarget(old); await wait([...list]);
  };
  return R;
}
