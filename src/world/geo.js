// Compact mesh builder: growable arrays, local frame, metre uvs. color = rgb + a, aux = (horizon, ao, lamp, surface code), both Uint8 normalised.
import * as THREE from 'three';
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export class MB {
  constructor(n = 512) { this.cap = n; this.n = 0; this.P = new Float32Array(n * 3); this.N = new Float32Array(n * 3); this.U = new Float32Array(n * 2); this.C = new Uint8Array(n * 4); this.A = new Uint8Array(n * 4); this.I = []; this.id(); this.col(.5, .5, .5); this.sun = 0; this.ao = 1; this.lamp = 0; this.w = .4; this.fy = null; }
  grow() { const n = this.cap *= 2; for (const k of 'PNUCA') { const o = this[k], a = new o.constructor(o.length * 2); a.set(o); this[k] = a; } return n; }
  id() { this.o = [0, 0, 0]; this.X = [1, 0, 0]; this.Y = [0, 1, 0]; this.Z = [0, 0, 1]; return this; }
  /** frame: origin + axes (x = left, y = up, z = forward) */
  fr(o, X, Y, Z) { this.o = o; this.X = X; this.Y = Y; this.Z = Z; return this; }
  col(r, g, b, a = 0) { this.c0 = Math.min(255, r * 255); this.c1 = Math.min(255, g * 255); this.c2 = Math.min(255, b * 255); this.c3 = a * 255; return this; }
  /** surface: roughness 0..1, metal flag */
  mat(rough, metal = 0) { this.w = Math.min(.498, rough * .5) + (metal ? .502 : 0); return this; }
  env(sun, ao = 1, lamp = 0) { this.sun = sun; this.ao = ao; this.lamp = lamp; return this; }
  v(x, y, z, nx, ny, nz, u = 0, v = 0, ao = 1) {
    let i = this.n++; if (i >= this.cap) this.grow(); const { o, X, Y, Z } = this, k = i * 3, q = i * 4;
    this.P[k] = o[0] + X[0] * x + Y[0] * y + Z[0] * z; this.P[k + 1] = o[1] + X[1] * x + Y[1] * y + Z[1] * z; this.P[k + 2] = o[2] + X[2] * x + Y[2] * y + Z[2] * z;
    this.N[k] = X[0] * nx + Y[0] * ny + Z[0] * nz; this.N[k + 1] = X[1] * nx + Y[1] * ny + Z[1] * nz; this.N[k + 2] = X[2] * nx + Y[2] * ny + Z[2] * nz; this.U[i * 2] = u; this.U[i * 2 + 1] = v;
    this.C[q] = this.c0; this.C[q + 1] = this.c1; this.C[q + 2] = this.c2; this.C[q + 3] = this.c3; this.A[q] = this.sun * 255 / .85; this.A[q + 1] = Math.min(1, this.ao * ao) * 255; this.A[q + 2] = Math.min(1, this.lamp) * 255; this.A[q + 3] = this.w * 255; return i;
  }
  q(a, b, c, d) { this.I.push(a, b, c, a, c, d); }
  /** quad from 4 points (counter-clockwise from outside), uv in metres along ab / ad, ao per corner */
  quad(a, b, c, d, { ao = [1, 1, 1, 1], uv, n } = {}) {
    if (!n) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; n = nrm([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]); if (!uv) { const L = Math.hypot(...u), M = Math.hypot(...w); uv = [[0, 0], [L, 0], [L, M], [0, M]]; } } else { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; if ((u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2] < 0) { [b, d] = [d, b]; ao = [ao[0], ao[3], ao[2], ao[1]]; if (uv) uv = [uv[0], uv[3], uv[2], uv[1]]; } } if (!uv) uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    this.q(this.v(...a, ...n, ...uv[0], ao[0]), this.v(...b, ...n, ...uv[1], ao[1]), this.v(...c, ...n, ...uv[2], ao[2]), this.v(...d, ...n, ...uv[3], ao[3]));
  }
  /** box; skip = string of omitted faces from xXyYzZ. aoB = ao factor at the bottom */
  box(x0, y0, z0, x1, y1, z1, skip = 'y', aoB = 1) {
    const S = skip, B = aoB; if (x0 > x1) [x0, x1] = [x1, x0]; if (z0 > z1) [z0, z1] = [z1, z0]; const Q = (a, b, c, d, n, uv, ao) => this.q(this.v(...a, ...n, ...uv[0], ao[0]), this.v(...b, ...n, ...uv[1], ao[1]), this.v(...c, ...n, ...uv[2], ao[2]), this.v(...d, ...n, ...uv[3], ao[3])), sd = [B, B, 1, 1], on = [1, 1, 1, 1];
    if (!S.includes('X')) Q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [[-z1, y0], [-z0, y0], [-z0, y1], [-z1, y1]], sd); if (!S.includes('x')) Q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [[z0, y0], [z1, y0], [z1, y1], [z0, y1]], sd);
    if (!S.includes('Y')) Q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], on); if (!S.includes('y')) Q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], [B, B, B, B]);
    if (!S.includes('Z')) Q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], sd); if (!S.includes('z')) Q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [[-x1, y0], [-x0, y0], [-x0, y1], [-x1, y1]], sd);
  }
  /** tapered prism between two local points */
  tube(a, b, r0, r1 = r0, n = 6, cap = false) {
    const d = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), h = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], u = nrm([h[1] * d[2] - h[2] * d[1], h[2] * d[0] - h[0] * d[2], h[0] * d[1] - h[1] * d[0]]), w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), ring = [];
    for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), N = [u[0] * c + w[0] * s, u[1] * c + w[1] * s, u[2] * c + w[2] * s]; ring.push([this.v(a[0] + N[0] * r0, a[1] + N[1] * r0, a[2] + N[2] * r0, ...N, i / n * r0 * 6.28, 0), this.v(b[0] + N[0] * r1, b[1] + N[1] * r1, b[2] + N[2] * r1, ...N, i / n * r0 * 6.28, L)]); }
    for (let i = 0; i < n; i++) this.q(ring[i][0], ring[i + 1][0], ring[i + 1][1], ring[i][1]); if (cap) { const c = this.v(...b, ...d); const R = ring.map((_, i) => { const t = i / n * Math.PI * 2, k = Math.cos(t), s = Math.sin(t); return this.v(b[0] + (u[0] * k + w[0] * s) * r1, b[1] + (u[1] * k + w[1] * s) * r1, b[2] + (u[2] * k + w[2] * s) * r1, ...d); }); for (let i = 0; i < n; i++) this.I.push(c, R[i], R[i + 1]); }
  }
  get tris() { return this.I.length / 3; }
  geo() { const g = new THREE.BufferGeometry(), n = this.n; g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3)); const N = new Int8Array(n * 3); for (let i = 0; i < n * 3; i++) N[i] = Math.round(this.N[i] * 127); g.setAttribute('normal', new THREE.BufferAttribute(N, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(this.U.slice(0, n * 2), 2)); g.setAttribute('color', new THREE.BufferAttribute(this.C.slice(0, n * 4), 4, true)); g.setAttribute('aux', new THREE.BufferAttribute(this.A.slice(0, n * 4), 4, true)); g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.I), 1) : new THREE.BufferAttribute(new Uint16Array(this.I), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}
