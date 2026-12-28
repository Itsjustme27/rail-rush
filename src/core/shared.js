// Uniforms shared by every material + the lighting GLSL. One look for the whole game.
import * as THREE from 'three';
const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }), v4 = (x = 0, y = 0, z = 0, w = 0) => ({ value: new THREE.Vector4(x, y, z, w) }), f = (x = 0) => ({ value: x });
export const U = {
  uTime: f(), uSunDir: v3(0, 1, 0), uSunCol: v3(1, 1, 1), uAmbSky: v3(), uAmbHor: v3(), uAmbGnd: v3(),
  uFogCol: v3(), uFogSun: v3(), uFog: v4(.00016, .012, -60, .97),      // distance density, height falloff, base height, max opacity
  uWet: f(1), uNight: f(0), uRain: f(0),
  uShadow: { value: null }, uShM: { value: [new THREE.Matrix4(), new THREE.Matrix4()] }, uShI: v4(1 / 1536, 1, 0, 0),   // texel, enabled, far fade
  uHeadPos: v3(), uHeadDir: v3(0, 0, 1), uHeadCol: v3(),               // the player's headlights (one merged beam)
  uBrake: v4(),                                                        // brake light: xyz position, w strength
  uFlashPos: v3(), uFlashCol: v3(),                                    // explosion point light
  uEnvA: { value: null }, uEnvB: { value: null }, uEnvK: f(0),         // two nearest reflection probes and the blend between them
  uCam: v3(),
};
export const LIGHT = /* glsl */`
uniform float uTime,uWet,uNight,uRain,uEnvK;uniform vec3 uSunDir,uSunCol,uAmbSky,uAmbHor,uAmbGnd,uFogCol,uFogSun,uHeadPos,uHeadDir,uHeadCol,uFlashPos,uFlashCol,uCam;
uniform vec4 uFog,uShI,uBrake;uniform highp sampler2DShadow uShadow;uniform mat4 uShM[2];uniform samplerCube uEnvA,uEnvB;
struct Surf{vec3 albedo;float rough;float metal;vec3 n;vec3 emit;float ao;float coat;float refl;float sun;float sky;float back;};
float hash21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vnoise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
float shadowAt(vec3 w,vec3 n){
  if(uShI.y<.5)return 1.;
  vec3 p=(uShM[0]*vec4(w+n*.035,1.)).xyz;float o=0.;bool nr=all(lessThan(abs(p.xy-.5),vec2(.488)))&&p.z<1.;
  if(!nr){p=(uShM[1]*vec4(w+n*.30,1.)).xyz;if(any(greaterThan(abs(p.xy-.5),vec2(.488)))||p.z>1.)return 1.;o=.5;}
  float e=uShI.x;vec2 q=vec2(p.x*.5+o,p.y);
#ifdef SOFT_SHADOW
  float s=0.;for(int i=0;i<4;i++)s+=texture(uShadow,vec3(q+vec2(i<2?-.5:.5,(i&1)==0?-.5:.5)*vec2(e*.5,e)*1.7,p.z));s*=.25;
#else
  float s=texture(uShadow,vec3(q,p.z));
#endif
  vec2 d=abs(p.xy-.5);if(!nr)s=mix(s,1.,smoothstep(.40,.485,max(d.x,d.y)));return s;}
vec3 ambient(vec3 n){return n.y>0.?mix(uAmbHor,uAmbSky,n.y):mix(uAmbHor,uAmbGnd,-n.y);}
vec3 envMap(vec3 r,float rough){float l=rough*5.5;return mix(textureLod(uEnvA,r,l),textureLod(uEnvB,r,l),uEnvK).rgb;}
vec2 envBRDF(float r,float nv){vec4 c=r*vec4(-1,-.0275,-.572,.022)+vec4(1,.0425,1.04,-.04);float a=min(c.x*c.x,exp2(-9.28*nv))*c.x+c.y;return vec2(-1.04,1.04)*a+c.zw;}
float ggx(vec3 n,vec3 v,vec3 l,float r,float f0){vec3 h=normalize(v+l);float a=max(r*r,.004),d=max(dot(n,h),0.);d=d*d*(a*a-1.)+1.;float D=a*a/(3.1416*d*d),k=max(dot(l,h),.1);return min(D/(4.*k*k*(r+.5))*(f0+(1.-f0)*pow(1.-k,5.))*3.1416,60.);}
vec3 headLight(vec3 w,vec3 n){vec3 l=uHeadPos-w;float d=length(l);l/=d;float c=dot(-l,uHeadDir),s=(smoothstep(.80,.985,c)+.22*smoothstep(.45,.95,c))*(1.-smoothstep(25.,140.,d))/(1.+d*d*.0021);return uHeadCol*s*max(dot(n,l)*.85+.15,0.);}
vec3 pointLights(vec3 w,vec3 n){vec3 l=uFlashPos-w;float d=dot(l,l);vec3 r=uFlashCol*max(dot(n,l)/sqrt(d)*.7+.3,0.)/(1.+d*.0035);if(uBrake.w>.01){l=uBrake.xyz-w;d=dot(l,l);r+=vec3(1.,.03,.015)*uBrake.w*max(dot(n,l)/sqrt(d),0.)/(1.+d*1.3);}return r;}
vec3 applyFog(vec3 c,vec3 w){vec3 d=w-uCam;float L=length(d);d/=L;float h=uFog.y,dy=d.y*L*h;float hf=exp(-clamp((uCam.y-uFog.z)*h,-2.,20.))*(abs(dy)>1e-3?(1.-exp(-dy))/dy:1.);
  float k=min(1.-exp(-L*uFog.x*(1.+hf*3.)),uFog.w);float g=pow(max(dot(d,uSunDir),0.),6.);return mix(c,mix(uFogCol,uFogSun,g),k);}
vec3 shade(Surf s,vec3 w){
  vec3 v=normalize(uCam-w),n=s.n;float nv=max(dot(n,v),.02);float sh=s.sun>0.?shadowAt(w,n)*s.sun:0.;float nl=dot(n,uSunDir);
  vec3 dif=uSunCol*(max(nl,0.)+s.back*max(-nl*.6+.25,0.))*sh+ambient(n)*s.ao*s.sky+headLight(w,n)+pointLights(w,n);
  vec3 f0=mix(vec3(.04),s.albedo,s.metal);vec3 c=s.albedo*(1.-s.metal)*dif;
#ifdef SPEC
  vec2 b=envBRDF(s.rough,nv);vec3 r=reflect(-v,n);
  c+=envMap(r,s.rough)*(f0*b.x+b.y)*s.ao*s.sky;c+=uSunCol*f0/.04*ggx(n,v,uSunDir,s.rough,.04)*max(nl,0.)*sh;
#endif
  return c+s.emit;}
`;
let uid = 0;
/**
 * The one lit material. All arguments are GLSL snippets.
 *  decl      extra uniforms/varyings/functions for both stages      vdecl / fdecl  only for one stage
 *  vert      statements that may change  vec3 p, vec3 n, vec4 col  (local space, before modelMatrix*instanceMatrix) ;  world: statements that may change  vec3 w  (world)
 *  surf      statements that fill  Surf s  (defaults: albedo=vCol.rgb, rough .8, n=normalised vN, ao=1, sun=1, sky=1) ; available: vW vN vUv vCol
 *  cut       statements that may `discard` (alpha test); also used in the shadow pass
 *  spec      true -> environment + sun specular (costs one cube lookup). refl 0..1 -> wet mirror for screen-space reflections (High/Ultra)
 */
export function lit(o = {}) {
  const defs = { ...(o.defines || {}) }; if (o.spec) defs.SPEC = 1; if (o.car) defs.CAR = 1;
  const V = `varying vec3 vW;varying vec3 vN;varying vec2 vUv;varying vec4 vCol;`;
  const vs = `${o.color === false ? '' : 'attribute vec4 color;'}\n#define UV_ ${o.uv === false ? 'vec2(0.)' : 'uv'}\nuniform float uTime,uWet,uNight;\n${V}\n${o.decl || ''}\n${o.vdecl || ''}
void main(){vec3 p=position;vec3 n=normal;vec4 col=${o.color === false ? 'vec4(1.)' : 'color'};vUv=UV_;
${o.vert || ''}
mat4 M=modelMatrix;
#ifdef USE_INSTANCING
M=M*instanceMatrix;
#endif
vec3 w=(M*vec4(p,1.)).xyz;
${o.world || ''}
vW=w;vN=mat3(M)*n;vCol=col;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
  const fs = `${LIGHT}\n${V}\n${o.decl || ''}\n${o.fdecl || ''}
void main(){${o.cut || ''}
#ifdef DEPTH_ONLY
gl_FragColor=vec4(1.);
#else
Surf s;s.albedo=vCol.rgb;s.rough=.8;s.metal=0.;s.n=normalize(vN);${o.side === THREE.DoubleSide ? 'if(!gl_FrontFacing)s.n=-s.n;' : ''}s.emit=vec3(0.);s.ao=1.;s.coat=0.;s.refl=0.;s.sun=1.;s.sky=1.;s.back=0.;
${o.surf || ''}
vec3 c=${o.shade || 'shade(s,vW)'};c=applyFog(c,vW);
gl_FragColor=vec4(min(c,vec3(900.)),${o.alpha || (o.car ? '2.' : '1.-s.refl')});
#endif
}`;
  const mk = (extra, d) => { const m = new THREE.ShaderMaterial({ name: (o.name || 'lit' + uid++) + (extra.sfx || ''), vertexShader: vs, fragmentShader: fs, uniforms: { ...U, ...(o.uniforms || {}) }, defines: { ...defs, ...d }, side: o.side ?? THREE.FrontSide, precision: 'highp' });
    if (o.transparent && !extra.sfx) { m.transparent = true; m.depthWrite = !!o.depthWrite; blendKeepAlpha(m, o.additive); } if (o.polygonOffset) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = o.polygonOffset; } return m; };
  const m = mk({}, {}); let sm = null;
  m.userData.shadow = () => sm || (sm = Object.assign(mk({ sfx: '_sh' }, { DEPTH_ONLY: 1 }), { colorWrite: false, side: o.shadowSide ?? THREE.DoubleSide })); return m;
}
/** transparent layers must leave the alpha channel (reflection / car mask) alone. Colours are premultiplied: out = src.rgb + dst*(1-src.a); additive -> src.a = 0 */
export function blendKeepAlpha(m, additive) {
  m.transparent = true; m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.OneFactor; m.blendDst = additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; m.premultipliedAlpha = true; return m;
}
