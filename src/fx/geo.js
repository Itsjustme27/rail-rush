// Small mesh builder for everything in fx/. Vertex data: position, normal, uv (metres), color = (albedo tint rgb, material id), optional piece index.
import * as THREE from 'three';
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const V = new THREE.Vector3(), Nm = new THREE.Matrix3();
export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.q = []; this.col = [.5, .5, .5]; this.id = 0; this.M = null; this.piece = 0; }
  set(col, id = this.id) { this.col = col; this.id = id; return this; }
  at(m, f) { const o = this.M; this.M = o ? o.clone().multiply(m) : m; Nm.setFromMatrix4(this.M); f(this); this.M = o; if (o) Nm.setFromMatrix4(o); return this; }
  mv(x, y, z, f, ry = 0) { return this.at(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), f); }
  v(x, y, z, nx, ny, nz, u = 0, w = 0) { if (this.M) { V.set(x, y, z).applyMatrix4(this.M); x = V.x; y = V.y; z = V.z; V.set(nx, ny, nz).applyMatrix3(Nm).normalize(); nx = V.x; ny = V.y; nz = V.z; } this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, w); this.c.push(this.col[0], this.col[1], this.col[2], this.id); this.q.push(this.piece); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  /** flat quad, counter-clockwise seen from outside. uv in metres along the edges unless given as [[u,v]x4] */
  quad(a, b, c, d, uv) { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], x = c[0] - a[0], y = c[1] - a[1], z = c[2] - a[2]; let n = [e[1] * z - e[2] * y + (y * f[2] - z * f[1]), e[2] * x - e[0] * z + (z * f[0] - x * f[2]), e[0] * y - e[1] * x + (x * f[1] - y * f[0])]; const l = Math.hypot(...n) || 1; n = n.map(q => q / l);
    if (!uv) { const L = Math.hypot(...e), H = Math.hypot(...f); uv = [[0, 0], [L, 0], [L, H], [0, H]]; } const i = [a, b, c, d].map((q, k) => this.v(q[0], q[1], q[2], ...n, uv[k][0], uv[k][1])); this.i.push(i[0], i[1], i[2], i[0], i[2], i[3]); return this; }
  /** box; faces: string of the ones to draw out of 'lrbtfk' (x-,x+,y-,y+,z-(front),z+(back)). uv = metres measured from the box centre (x) and bottom (y) */
  box(x0, x1, y0, y1, z0, z1, faces = 'lrbtfk') { const h = y1 - y0, a = (x1 - x0) / 2, c = (z1 - z0) / 2;
    if (faces.includes('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [[-c, 0], [c, 0], [c, h], [-c, h]]); if (faces.includes('r')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [[-c, 0], [c, 0], [c, h], [-c, h]]);
    if (faces.includes('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [[-a, c], [a, c], [a, -c], [-a, -c]]); if (faces.includes('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [[-a, -c], [a, -c], [a, c], [-a, c]]);
    if (faces.includes('k')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [[-a, 0], [a, 0], [a, h], [-a, h]]); if (faces.includes('f')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [[-a, 0], [a, 0], [a, h], [-a, h]]); return this; }
  /** beam with square section between two points */
  bar(a, b, w = .06, h = w) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), m = new THREE.Matrix4().lookAt(B, A, Math.abs(B.y - A.y) > .98 * L ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).setPosition(A); return this.at(m, () => this.box(-w / 2, w / 2, -h / 2, h / 2, 0, L)); }
  /** lathe around an axis through c: profile [[radius, along], ...] with `along` increasing for an outward surface */
  lathe(axis, c, prof, seg = 12) { const [ox, oy, oz] = c, P = (r, a, t) => { const k = r * Math.cos(t), s = r * Math.sin(t); return axis === 'x' ? [ox + a, oy + k, oz + s] : axis === 'y' ? [ox + s, oy + a, oz + k] : [ox + k, oy + s, oz + a]; };
    for (let j = 0; j < prof.length - 1; j++) { const [r0, a0] = prof[j], [r1, a1] = prof[j + 1], dr = r1 - r0, da = a1 - a0, l = Math.hypot(dr, da) || 1, nr = da / l, na = -dr / l, id = [];
      for (let i = 0; i <= seg; i++) { const t = i / seg * Math.PI * 2, n = P(1, 0, t).map((q, k) => (q - c[k]) * nr); n[axis === 'x' ? 0 : axis === 'y' ? 1 : 2] += na; const p = P(r0, a0, t), q = P(r1, a1, t), rm = Math.max(r0, r1); id.push([this.v(...p, ...n, t * rm, a0), this.v(...q, ...n, t * rm, a1)]); }
      for (let i = 0; i < seg; i++) { const [a, b] = id[i], [d, e] = id[i + 1]; if (r0 > 1e-5) this.i.push(a, d, r1 > 1e-5 ? e : b); if (r1 > 1e-5) this.i.push(a, e, b); } } return this; }
  cyl(axis, c, r, h, seg = 10, caps = true) { return this.lathe(axis, c, caps ? [[0, 0], [r, 0], [r, h], [0, h]] : [[r, 0], [r, h]], seg); }
  /** smooth surface from a function (i/nu, j/nv) -> [x,y,z]; normals by differences */
  grid(nu, nv, f, uv = (a, b) => [a, b], flip = false) { const b0 = this.p.length / 3, e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu, b = j / nv, p = f(a, b), q = f(Math.min(1, a + e), b), q0 = f(Math.max(0, a - e), b), r = f(a, Math.min(1, b + e)), r0 = f(a, Math.max(0, b - e)), x = [0, 1, 2].map(k => q[k] - q0[k]), y = [0, 1, 2].map(k => r[k] - r0[k]); let n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; const l = (Math.hypot(...n) || 1) * (flip ? -1 : 1); n = n.map(k => k / l); this.v(...p, ...n, ...uv(a, b, p)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b0 + j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = c - 1; flip ? this.i.push(a, c, b, a, d, c) : this.i.push(a, b, c, a, c, d); } return this; }
  get tris() { return this.i.length / 3; }
  build(piece = false) { const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('uv', F(this.u, 2)); g.setAttribute('color', F(this.c, 4)); if (piece) g.setAttribute('piece', F(this.q, 1));
    g.setIndex(new THREE.BufferAttribute(this.p.length / 3 > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}
/** static mesh in a parent frame, no per-frame matrix work */
export function mesh(g, m, parent, name) { const o = new THREE.Mesh(g, m); o.name = name || ''; o.matrixAutoUpdate = false; if (parent) parent.add(o); return o; }
/** One draw call for many rigid pieces: a data texture holds a 4x4 matrix per piece. */
export class Pieces {
  constructor(max) { this.max = max; this.a = new Float32Array(max * 16); this.tex = new THREE.DataTexture(this.a, 4, max, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; this.dirty = true; this.u = { uPc: { value: this.tex } }; }
  /** column-major matrix4 array */
  set(i, e) { const a = this.a; let d = 0; for (let k = 0, o = i * 16; k < 16; k++) if (a[o + k] !== e[k]) { a[o + k] = e[k]; d = 1; } if (d) this.dirty = true; }
  hide(i) { const o = i * 16, a = this.a; if (a[o + 15] !== 1 || a[o + 13] !== -500) { a.fill(0, o, o + 16); a[o + 13] = -500; a[o + 15] = 1; this.dirty = true; } }
  commit() { if (this.dirty) { this.tex.needsUpdate = true; this.dirty = false; } }
}
export const PIECE = { vdecl: 'attribute float piece;uniform highp sampler2D uPc;', vert: 'int pi_=int(piece+.5);mat4 PM=mat4(texelFetch(uPc,ivec2(0,pi_),0),texelFetch(uPc,ivec2(1,pi_),0),texelFetch(uPc,ivec2(2,pi_),0),texelFetch(uPc,ivec2(3,pi_),0));p=(PM*vec4(p,1.)).xyz;n=mat3(PM)*n;' };
