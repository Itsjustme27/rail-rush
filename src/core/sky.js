// Sky dome + the three light presets. The sky is also rendered into the reflection probes.
import * as THREE from 'three';
import { U } from './shared.js';
const dir = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; };
export const PRESETS = {
  golden: { uk: 'Золота година', en: 'Golden Hour', sun: dir(-128, 15), sunCol: [5.6, 3.35, 1.75], sky: [.62, .82, 1.22], hor: [.86, .74, .70], gnd: [.22, .21, .19], fog: [.60, .66, .80], fogSun: [1.75, 1.10, .66], fogK: [.00021, .016, -48, .955], wet: 1, night: 0, rain: 0, exposure: .92,
    zen: [.10, .23, .52], mid: [.44, .56, .78], low: [1.10, .78, .56], glow: [3.0, 1.45, .55], disc: 260, cloud: [1.7, 1.02, .72], cloudD: [.34, .37, .50], cover: .52 },
  storm: { uk: 'Гроза', en: 'Storm', sun: dir(-128, 32), sunCol: [.75, .82, .92], sky: [.52, .60, .72], hor: [.44, .50, .58], gnd: [.14, .15, .16], fog: [.40, .46, .53], fogSun: [.50, .55, .60], fogK: [.00062, .014, -48, .985], wet: 1, night: .35, rain: 1, exposure: 1.10,
    zen: [.19, .23, .29], mid: [.32, .37, .43], low: [.50, .55, .60], glow: [.22, .24, .26], disc: 0, cloud: [.52, .56, .62], cloudD: [.13, .155, .19], cover: .95 },
  night: { uk: 'Ніч', en: 'Night', sun: dir(-118, 34), sunCol: [.30, .42, .68], sky: [.055, .085, .16], hor: [.060, .078, .125], gnd: [.018, .02, .028], fog: [.036, .050, .085], fogSun: [.075, .10, .16], fogK: [.00024, .016, -48, .95], wet: 1, night: 1, rain: 0, exposure: 1.75,
    zen: [.008, .015, .040], mid: [.022, .036, .075], low: [.070, .082, .120], glow: [.10, .13, .20], disc: 26, cloud: [.12, .15, .23], cloudD: [.018, .024, .042], cover: .42 },
  // Neon Tokyo
  neon: { sun: dir(-60, 40), sunCol: [.14, .17, .30], sky: [.105, .085, .20], hor: [.20, .095, .24], gnd: [.10, .045, .12], fog: [.105, .060, .165], fogSun: [.16, .085, .20], fogK: [.00052, .010, -6, .96], wet: 1, night: 1, rain: .55, exposure: 1.42,
    zen: [.018, .014, .045], mid: [.060, .036, .115], low: [.27, .110, .30], glow: [.03, .03, .05], disc: 0, cloud: [.21, .10, .26], cloudD: [.030, .020, .055], cover: .80 },
  neonnight: { sun: dir(-60, 40), sunCol: [.22, .27, .44], sky: [.070, .085, .20], hor: [.10, .090, .22], gnd: [.055, .035, .09], fog: [.044, .046, .115], fogSun: [.07, .07, .15], fogK: [.00022, .011, -6, .94], wet: .75, night: 1, rain: 0, exposure: 1.50,
    zen: [.006, .009, .030], mid: [.026, .028, .080], low: [.16, .085, .23], glow: [.12, .14, .22], disc: 22, cloud: [.12, .08, .19], cloudD: [.018, .016, .040], cover: .36 },
  // Alpine Pass
  sunrise: { sun: dir(58, 17), sunCol: [6.0, 3.65, 2.05], sky: [.50, .70, 1.12], hor: [.74, .66, .70], gnd: [.34, .33, .36], fog: [.66, .66, .80], fogSun: [2.0, 1.22, .74], fogK: [.00016, .010, -112, .93], wet: .30, night: 0, rain: 0, exposure: .86,
    zen: [.09, .22, .54], mid: [.42, .54, .80], low: [1.25, .82, .58], glow: [3.4, 1.7, .72], disc: 260, cloud: [1.8, 1.12, .84], cloudD: [.42, .42, .56], cover: .44 },
  snowfall: { sun: dir(58, 30), sunCol: [1.25, 1.20, 1.20], sky: [.62, .70, .84], hor: [.58, .63, .72], gnd: [.34, .36, .40], fog: [.60, .65, .74], fogSun: [.80, .78, .80], fogK: [.00105, .007, -112, .985], wet: .55, night: .18, rain: 0, exposure: .94,
    zen: [.38, .43, .52], mid: [.50, .55, .64], low: [.68, .71, .78], glow: [.35, .32, .30], disc: 0, cloud: [.70, .74, .82], cloudD: [.36, .40, .48], cover: .95 },
  // Desert Highway
  sunset: { sun: dir(50, 9.5), sunCol: [7.4, 3.35, 1.30], sky: [.50, .52, .82], hor: [.98, .58, .42], gnd: [.42, .24, .14], fog: [.78, .50, .42], fogSun: [2.7, 1.20, .46], fogK: [.000105, .011, -4, .90], wet: 0, night: 0, rain: 0, exposure: .82,
    zen: [.10, .15, .40], mid: [.62, .38, .44], low: [2.0, .82, .32], glow: [4.6, 1.75, .52], disc: 300, cloud: [2.5, 1.02, .52], cloudD: [.42, .22, .30], cover: .46 },
  sandstorm: { sun: dir(50, 20), sunCol: [2.5, 1.45, .70], sky: [.66, .48, .32], hor: [.86, .56, .34], gnd: [.38, .24, .14], fog: [.74, .46, .26], fogSun: [1.45, .84, .42], fogK: [.00115, .006, -4, .985], wet: 0, night: .12, rain: 0, exposure: .90,
    zen: [.40, .27, .18], mid: [.62, .40, .24], low: [.88, .55, .30], glow: [1.1, .62, .28], disc: 6, cloud: [.92, .60, .36], cloudD: [.42, .28, .18], cover: .88 },
};
export const SKYU = { uZen: { value: new THREE.Vector3() }, uMid: { value: new THREE.Vector3() }, uLow: { value: new THREE.Vector3() }, uGlow: { value: new THREE.Vector3() }, uCl: { value: new THREE.Vector3() }, uClD: { value: new THREE.Vector3() }, uSk: { value: new THREE.Vector4() } };
export let current = null;
export function setPreset(id) {
  const p = PRESETS[id] || PRESETS.golden, s = (u, a) => u.value.fromArray(a); current = { id, ...p };
  s(U.uSunDir, p.sun); U.uSunDir.value.normalize(); s(U.uSunCol, p.sunCol); s(U.uAmbSky, p.sky); s(U.uAmbHor, p.hor); s(U.uAmbGnd, p.gnd); s(U.uFogCol, p.fog); s(U.uFogSun, p.fogSun); s(U.uFog, p.fogK); U.uWet.value = p.wet; U.uNight.value = p.night; U.uRain.value = p.rain;
  s(SKYU.uZen, p.zen); s(SKYU.uMid, p.mid); s(SKYU.uLow, p.low); s(SKYU.uGlow, p.glow); s(SKYU.uCl, p.cloud); s(SKYU.uClD, p.cloudD); SKYU.uSk.value.set(p.disc, p.cover, p.night, 0); return p;
}
export function createSky() {
  const m = new THREE.ShaderMaterial({
    name: 'sky', side: THREE.BackSide, depthWrite: false, uniforms: { ...U, ...SKYU },
    vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.);gl_Position=p.xyww;}`,
    fragmentShader: `varying vec3 vD;uniform vec3 uSunDir,uZen,uMid,uLow,uGlow,uCl,uClD,uFogCol,uFogSun,uFlashCol;uniform vec4 uSk;uniform float uTime;
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
void main(){vec3 d=normalize(vD);float y=max(d.y,0.),sd=max(dot(d,uSunDir),0.);vec2 hd=normalize(d.xz+1e-5),hs=normalize(uSunDir.xz);float az=dot(hd,hs)*.5+.5;
vec3 c=mix(uMid,uZen,1.-exp(-y*3.2));c=mix(mix(uMid,uLow,.25+.75*az*az),c,1.-exp(-y*7.5));c+=uGlow*(pow(sd,8.)*.20+pow(sd,60.)*.55);
if(uSk.z>.5){vec2 q=vec2(atan(d.x,d.z)*60.,d.y*75.);vec2 i=floor(q);float r=h21(i);vec2 o=fract(q)-.5-(vec2(h21(i+7.),h21(i+3.))-.5)*.6;c+=step(.965,r)*exp(-dot(o,o)*90.)*vec3(.7,.8,1.)*(.2+2.2*fract(r*97.))*smoothstep(.02,.25,y);}
c+=uSk.x*smoothstep(.99955,.99985,sd)*vec3(1.,.82,.6);
if(d.y>.012){vec2 p=d.xz/(d.y+.16);p=mat2(.82,.57,-.57,.82)*p;p.x*=.55;float n=fb(p*1.35+uTime*.0035),n2=fb(p*1.35+hs*.16+uTime*.0035);float cv=mix(.66,.30,uSk.y);float a=smoothstep(cv,cv+.24,n)*smoothstep(.012,.13,d.y);float lit=clamp(.55+(n-n2)*5.,0.,1.);
c=mix(c,mix(uClD,uCl*(.75+.9*pow(sd,4.)),lit),a*mix(.80,.96,uSk.y));}
vec3 fg=mix(uFogCol,uFogSun,pow(sd,6.));c=mix(c,fg,exp(-max(d.y+.004,0.)*26.)*.85);c=mix(c,fg*.8,smoothstep(0.,-.06,d.y));
gl_FragColor=vec4(c,1.);}` });
  const s = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), m); s.frustumCulled = false; s.renderOrder = 900; s.name = 'sky'; m.depthFunc = THREE.LessEqualDepth; return s;
}
