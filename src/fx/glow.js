// Additive halos around real lamps. One draw call; static entries are added while loading, dynamic slots are rewritten every frame.
import * as THREE from 'three';
import { LIGHT, U, blendKeepAlpha } from '../core/shared.js';
export function createGlows(R, max = 160) {
  const P = new Float32Array(max * 4), C = new Float32Array(max * 4), g = new THREE.InstancedBufferGeometry(), a = (n, d, s) => { const t = new THREE.InstancedBufferAttribute(d, s); g.setAttribute(n, t); return t; }, v = new THREE.Vector3();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const ap = a('iP', P, 4), ac = a('iC', C, 4); g.instanceCount = 0;
  const m = blendKeepAlpha(new THREE.ShaderMaterial({ name: 'glow', uniforms: U, depthWrite: false, vertexShader: `attribute vec4 iP,iC;varying vec2 q;varying vec3 c;
${LIGHT}
void main(){vec4 v=viewMatrix*vec4(iP.xyz,1.);float d=length(v.xyz),s=iP.w*(1.+d*.012);v.xyz*=1.-min(.5,s*.4)/max(d,1.);v.xy+=position.xy*s;q=position.xy;float b=iC.w<0.?1.:.30+.70*smoothstep(-.1,.8,sin(uTime*6.5+iC.w*6.2832));float k=applyFog(vec3(1.),iP.xyz).x-applyFog(vec3(0.),iP.xyz).x;c=iC.rgb*b*k*smoothstep(1.,4.,d)*mix(.75,1.05,uNight);gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec2 q;varying vec3 c;void main(){float r=length(q);if(r>1.)discard;float k=1.-r;gl_FragColor=vec4(c*(k*k*k*.55+exp(-r*r*60.)*4.),0.);}` }), true);
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 960; o.name = 'glows'; R.scene.add(o); let n = 0;
  const put = (i, x, y, z, r, gg, b, size, ph) => { i *= 4; P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = size; C[i] = r; C[i + 1] = gg; C[i + 2] = b; C[i + 3] = ph; };
  return { mesh: o, add(M, x, y, z, r, gg, b, size, ph = -1) { v.set(x, y, z); if (M) v.applyMatrix4(M); put(n, v.x, v.y, v.z, r, gg, b, size, ph); return g.instanceCount = ++n, n - 1; },
    set(i, x, y, z, r, gg, b, size) { put(i, x, y, z, r, gg, b, size, -1); ap.needsUpdate = ac.needsUpdate = true; }, get count() { return n; }, dispose() { R.scene.remove(o); g.dispose(); m.dispose(); } };
}
