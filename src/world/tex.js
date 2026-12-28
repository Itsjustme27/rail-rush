// Tileable detail textures baked on the GPU at load (512^2, mip-mapped). detail textures: RG = normal.xy, B and A = two free channels; noise: 4 independent noises.
import * as THREE from 'three';
const TN = /* glsl */`
float H(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 H2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float W(vec2 a,float per){return H(mod(a,per)+per*.37);}
float N(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(W(i,per),W(i+vec2(1,0),per),f.x),mix(W(i+vec2(0,1),per),W(i+1.,per),f.x),f.y);}
float F(vec2 u,float per,int oct){float a=.5,s=0.,m=0.;for(int k=0;k<9;k++){if(k>=oct)break;s+=a*N(u*per,per);m+=a;per*=2.;a*=.5;u+=.5;}return s/m;}
float Rd(vec2 u,float per,int oct){float a=.5,s=0.,m=0.,w=1.;for(int k=0;k<9;k++){if(k>=oct)break;float n=1.-abs(2.*N(u*per,per)-1.);n*=n*w;w=clamp(n*1.6,0.,1.);s+=a*n;m+=a;per*=2.;a*=.5;u+=.37;}return s/m;}
vec3 Wo(vec2 u,vec2 per){vec2 p=u*per,i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,per);vec2 r=g+.12+.76*H2(c+per)-f;float d=dot(r,r);if(d<a){b=a;a=d;id=H(c*1.7+3.1);}else if(d<b)b=d;}return vec3(sqrt(a),sqrt(b),id);}
// chiselled facets: every cell is a tilted plane. x height, y distance to the cell edge, z id
vec4 Fc(vec2 u,vec2 per){vec3 w=Wo(u,per);vec2 p=u*per,i=floor(p),f=fract(p);float a=9.;vec2 br=vec2(0.),bc=vec2(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,per);vec2 r=g+.12+.76*H2(c+per)-f;float d=dot(r,r);if(d<a){a=d;br=r;bc=c;}}vec2 t=H2(bc*3.7+5.)*2.-1.;return vec4(clamp(.5+dot(t,br)*.75+(w.z-.5)*.5,0.,1.),w.y-w.x,w.z,0.);}
`;
// snippets set h (height 0..1), p and q (channels B, A). n = normal strength, s = size
const SRC = {
  noise: { s: 256, raw: 1, c: `gl_FragColor=vec4(smoothstep(.22,.78,F(u,4.,6)),smoothstep(.22,.78,F(u+.31,11.,5)),smoothstep(.2,.8,F(u+.63,29.,3)),N(u*128.,128.)*.6+.4*H(floor(u*256.)));return;` },
  // rock face: bedding, blocky joints, chips. p = cavity/height, q = tint per block
  rock: { s: 512, n: 6, c: `vec2 w=u+.045*vec2(F(u,5.,3)-.5,F(u+.4,5.,3)-.5);vec4 a=Fc(w,vec2(4.,5.)),b=Fc(w+.03*F(u,9.,2),vec2(9.,13.)),c2=Fc(w+.02,vec2(23.,31.));float f=F(w+.2,18.,5),g=F(u+.6,5.,4);
    h=.30*a.x+.22*b.x+.12*c2.x+.16*f+.16*g+.05*smoothstep(0.,.10,a.y)+.05*smoothstep(0.,.14,b.y);p=h;q=mix(a.z,b.z,.5)*.65+.35*f;` },
  // turf + gravel. p = blade luminance, q = pebble height
  ground: { s: 512, n: 4, c: `float g=0.;for(int k=0;k<3;k++){float A=float(k)*1.1+.3;vec2 v=k==0?u:k==1?u.yx:u+u.yx;g=max(g,N(vec2(v.x*150.,v.y*30.+float(k)*7.),30.*5.)*(.7+.3*N(v*40.,40.)));}float a=F(u,7.,5),b=F(u+.3,34.,4);vec3 w=Wo(u+.012*F(u,20.,3),vec2(38.)),w2=Wo(u+.4,vec2(21.));float e=smoothstep(.03,.32,w.y-w.x)*(.4+.6*w.z);e=max(e,smoothstep(.05,.3,w2.y-w2.x)*step(.72,w2.z));
    p=clamp(.30*g+.45*b+.42*a,0.,1.);q=e;h=.55*p+.35*b+.07*e;` },
  // 2.4 m of asphalt: p = stones, q = crack + wear
  asph: { s: 512, n: 1.7, c: `vec3 a=Wo(u,vec2(124.)),b=Wo(u+.31,vec2(190.));float k=smoothstep(.62,.14,a.x)*(.45+.55*a.z);float f=F(u,5.,6);h=.6*k+.2*smoothstep(.6,.1,b.x)*b.z+.25*f;p=k*a.z;q=f;` },
  // 4.8 x 4.8 m coursed ashlar, 10 courses: p = stone luminance, q = 1 - joint
  ashlar: { s: 512, n: 5, c: `float R=10.;float row=floor(u.y*R);float off=H(vec2(row,7.));float n=4.+floor(H(vec2(row,3.))*2.);float x=u.x*n+off,col=floor(x),fx=fract(x),jl=(H(vec2(mod(col,n),row))-.5)*.35,jr=(H(vec2(mod(col+1.,n),row))-.5)*.35;if(fx<jl)col-=1.;else if(fx>1.+jr)col+=1.;
    float a=x-col-(H(vec2(mod(col,n),row))-.5)*.35,b=col+1.+(H(vec2(mod(col+1.,n),row))-.5)*.35-x;vec2 e=vec2(min(a,b)*4.8/n,min(fract(u.y*R),1.-fract(u.y*R))*.48)+(F(u,24.,4)-.5)*.05;float d=min(e.x,e.y),id=H(vec2(mod(col,n)+.5,row+.5)),m=smoothstep(.008,.036,d),rn=F(u+id,20.,5);
    h=m*(.5+.2*id+.3*rn)*smoothstep(-.02,.08,d)+.1;p=mix(.30,.35+.45*id+.45*(rn-.5),m);q=m;` },
  // 1.6 m of stone setts in rows
  setts: { s: 512, n: 1.5, c: `float R=12.;vec2 v=vec2(u.x*9.,u.y*R);float row=floor(v.y);v.x+=.5*mod(row,2.)+.3*(H(vec2(row,2.))-.5);vec2 f=fract(v),e=min(f,1.-f)*vec2(1.6/9.,1.6/R)+(F(u,20.,3)-.5)*.014;float id=H(vec2(mod(floor(v.x),9.),row)),d=min(e.x,e.y),m=smoothstep(.003,.017,d);float rn=F(u+id,26.,4);h=m*(.55+.25*id)+.35*m*smoothstep(0.,.055,d)+.12*rn;p=mix(.18,.40+.40*id+.35*(rn-.5),m);q=m;` },
  // 2.4 m ballast: p = stone luminance, q = ao
  ballast: { s: 512, n: 8, c: `vec2 w=u+.012*vec2(F(u,20.,3)-.5,F(u+.5,20.,3)-.5);vec3 a=Wo(w,vec2(27.)),b=Wo(w+.37,vec2(40.));float e=smoothstep(0.,.30,a.y-a.x),fc=dot(H2(vec2(a.z,1.))-.5,fract(w*27.)-.5);h=max(e*(.52+.35*a.z+.35*fc)+.12*F(u,60.,3),smoothstep(0.,.3,b.y-b.x)*(.3+.2*b.z));p=.25+.6*a.z;q=e;` },
  // water ripples (animated by scrolling two copies)
  wave: { s: 256, n: 3.0, c: `h=.55*F(u,5.,5)+.45*(1.-Rd(u+.2,6.,4));p=h;q=F(u,40.,3);` },
};
export function bakeTextures(gl) {
  const scene = new THREE.Scene(), cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); quad.frustumCulled = false; scene.add(quad);
  const vs = 'varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', out = {}, an = Math.min(8, gl.capabilities.getMaxAnisotropy()), mk = (fs, uniforms = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 vU;' + fs, uniforms, depthTest: false, depthWrite: false });
  const run = (m, t) => { quad.material = m; gl.setRenderTarget(t); gl.render(scene, cam); m.dispose(); }, W = THREE.RepeatWrapping;
  const fin = s => new THREE.WebGLRenderTarget(s, s, { depthBuffer: false, wrapS: W, wrapT: W, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: an });
  for (const [k, d] of Object.entries(SRC)) {
    const fs = `${TN}void main(){vec2 u=vU;float h=.5,p=.5,q=.5;${d.c}gl_FragColor=vec4(h,p,q,1.);}`, o = fin(d.s); if (d.raw) { run(mk(fs), o); out[k] = o.texture; continue; }
    const t = new THREE.WebGLRenderTarget(d.s, d.s, { depthBuffer: false, type: THREE.HalfFloatType, wrapS: W, wrapT: W, minFilter: THREE.LinearFilter }); run(mk(fs), t);
    run(mk(`uniform sampler2D t;void main(){vec2 e=vec2(${(1 / d.s).toFixed(8)});vec4 c=texture2D(t,vU);vec2 n=vec2(texture2D(t,vU-vec2(e.x,0)).r-texture2D(t,vU+vec2(e.x,0)).r,texture2D(t,vU-vec2(0,e.y)).r-texture2D(t,vU+vec2(0,e.y)).r)*${d.n.toFixed(2)};n/=sqrt(1.+dot(n,n));gl_FragColor=vec4(n*.5+.5,c.gb);}`, { t: { value: t.texture } }), o); t.dispose(); out[k] = o.texture;
  }
  gl.setRenderTarget(null); return out;
}
