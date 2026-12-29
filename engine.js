// Globe renderer + route timeline. Everything is a pure function of time, so preview and export match frame for frame.
const KM = 6371, RAD = Math.PI / 180, HALF = 0.3; // HALF = tan(half field of view) across the short side
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = t => (t = clamp(t, 0, 1), t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => mul(a, 1 / (Math.hypot(...a) || 1));
const toVec = (lng, lat) => { const c = Math.cos(lat * RAD); return [c * Math.cos(lng * RAD), c * Math.sin(lng * RAD), Math.sin(lat * RAD)]; };
const toLL = v => [Math.atan2(v[1], v[0]) / RAD, Math.asin(clamp(v[2] / Math.hypot(...v), -1, 1)) / RAD];
const angle = (a, b) => Math.atan2(Math.hypot(...cross(a, b)), dot(a, b));
const slerp = (a, b, t) => { const w = angle(a, b); if (w < 1e-7) return a; const s = Math.sin(w); return add(mul(a, Math.sin((1 - t) * w) / s), b, Math.sin(t * w) / s); };
const PALETTE = ['#4aa3ff', '#ff7a45', '#7bd84f', '#ff5c93', '#33c9d6', '#ffd23f', '#a78bff', '#ff9ecb', '#58e0a9', '#f4f4f4'];

function decodeRing(s, p = 1000) {
  const out = []; let i = 0, x = 0, y = 0;
  const next = () => { let r = 0, k = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << k; k += 5; } while (b >= 32); return r & 1 ? ~(r >> 1) : r >> 1; };
  while (i < s.length) { x += next(); y += next(); out.push([x / p, y / p]); }
  return out;
}

/* ---------- map tiles ---------- */
class TileSet {
  // spec: {size, max, load(z,x,y) -> Promise<ImageBitmap|null>, has(z,x,y)}
  constructor(gl, spec) { this.gl = gl; this.s = spec; this.tex = new Map(); this.wait = new Map(); this.dead = new Set(); this.miss = {}; this.tick = 0; this.onload = () => { }; }
  key(z, x, y) { return z + '/' + x + '/' + y; }
  request(z, x, y) {
    const k = this.key(z, x, y);
    if (this.tex.has(k) || this.dead.has(k)) return null;
    if (this.wait.has(k)) return this.wait.get(k);
    const p = this.s.load(z, x, y).then(async bmp => {
      if (!bmp) { this.dead.add(k); return; }
      if (this.gate) await this.gate(this.s.size); // preview spreads uploads over frames
      const gl = this.gl, t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, bmp);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso, 8);
      bmp.close?.();
      this.tex.set(k, { t, used: this.tick, keep: z < 2 });
      this.trim(); this.onload();
    }, () => { const n = this.miss[k] = (this.miss[k] || 0) + 1; if (n > 2) this.dead.add(k); }).finally(() => this.wait.delete(k));
    this.wait.set(k, p); return p;
  }
  trim() {
    if (this.tex.size <= this.s.cap) return;
    const old = [...this.tex].filter(e => !e[1].keep && e[1].used < this.tick - 1).sort((a, b) => a[1].used - b[1].used);
    for (const [k, v] of old.slice(0, this.tex.size - this.s.cap)) { this.gl.deleteTexture(v.t); this.tex.delete(k); }
  }
  // deepest tile that really exists at or above z/x/y
  real(z, x, y) { while (z > 0 && !this.s.has(z, x, y)) { z--; x >>= 1; y >>= 1; } return [z, x, y]; }
  best(z, x, y) {
    let k = 0, Z = z, X = x, Y = y;
    while (Z >= 0) { const e = this.tex.get(this.key(Z, X, Y)); if (e) { e.used = this.tick; const n = 2 ** k; return { t: e.t, uv: [1 / n, (x - X * n) / n, (y - Y * n) / n] }; } Z--; X >>= 1; Y >>= 1; k++; }
    return null;
  }
}

const mercLat = v => Math.atan(Math.sinh(Math.PI * (1 - 2 * v))) / RAD;
class Globe {
  constructor(sources) {
    this.cv = document.createElement('canvas');
    const gl = this.gl = this.cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) throw new Error('webgl');
    const mk = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
    this.map = mk(`layout(location=0) in vec3 a;layout(location=1) in vec2 g;uniform mat4 m;uniform vec3 off,ctr,uv;out vec2 q;out vec3 n;
      void main(){n=a+ctr;q=g*uv.x+uv.yz;gl_Position=m*vec4(a+off,1.);}`,
      `in vec2 q;in vec3 n;uniform sampler2D s;uniform vec3 eye;uniform vec4 grade;uniform float alpha;out vec4 o;
      void main(){vec3 c=texture(s,q).rgb;c=pow(c,vec3(grade.x))*grade.y;float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,grade.z);
      vec3 N=normalize(n);float f=1.-max(dot(N,normalize(eye-n)),0.);c=mix(c,vec3(.42,.68,1.),pow(f,3.5)*.62*grade.w);o=vec4(c,1.)*alpha;}`);
    this.solid = mk(`layout(location=0) in vec3 a;layout(location=1) in vec3 b;layout(location=2) in vec3 c;uniform mat4 m;uniform mat3 r;uniform vec3 off;out vec3 n,k,w;
      void main(){w=r*a+off;n=r*b;k=c;gl_Position=m*vec4(w,1.);}`,
      `in vec3 n,k,w;uniform vec3 sun;uniform float dark;out vec4 o;
      void main(){vec3 N=normalize(n),V=normalize(-w);if(dot(N,V)<0.)N=-N;float d=max(dot(N,sun),0.);vec3 h=normalize(sun+V);
      vec3 c=k*(.5+.62*d)+pow(max(dot(N,h),0.),40.)*.25;o=dark>0.?vec4(0.,0.,0.,dark):vec4(c,1.);}`);
    const ext = gl.getExtension('EXT_texture_filter_anisotropic');
    this.sets = {};
    for (const k in sources) { const t = this.sets[k] = new TileSet(gl, sources[k]); t.aniso = ext && ext.TEXTURE_MAX_ANISOTROPY_EXT; }
    this.meshes = new Map(); this.idx = {}; this.models = {}; this.lite = this.fast = false; // phone preview: lite skips the largest base sheets, fast also uses coarser tiles while playing
  }
  size(w, h) { if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } }
  geom(z, x, y) {
    const k = z + '/' + x + '/' + y; let m = this.meshes.get(k); if (m) return m;
    const gl = this.gl, N = z < 3 ? 40 : z < 6 ? 20 : 8, n = 2 ** z, c = toVec((x + .5) / n * 360 - 180, mercLat((y + .5) / n)), d = [], S = [];
    let rad = 0, ang = 0;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      // the first and last rows reach the poles so the sphere is closed
      let lat = mercLat((y + j / N) / n); if (y === 0 && j === 0) lat = 90; if (y === n - 1 && j === N) lat = -90;
      const p = toVec((x + i / N) / n * 360 - 180, lat), r = add(p, c, -1);
      d.push(...r, i / N, j / N); rad = Math.max(rad, Math.hypot(...r)); ang = Math.max(ang, angle(p, c));
    }
    if (!this.idx[N]) { const a = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const p = j * (N + 1) + i; a.push(p, p + N + 1, p + 1, p + 1, p + N + 1, p + N + 2); } const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(a), gl.STATIC_DRAW); this.idx[N] = { b, n: a.length }; }
    const vao = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idx[N].b); gl.bindVertexArray(null);
    m = { vao, vb, n: this.idx[N].n, c, rad, ang, edge: 2 * Math.PI / n * Math.cos(clamp(toLL(c)[1], -85, 85) * RAD) };
    if (this.meshes.size > 900) { for (const [q, v] of [...this.meshes].slice(0, 300)) { gl.deleteVertexArray(v.vao); gl.deleteBuffer(v.vb); this.meshes.delete(q); } }
    this.meshes.set(k, m); return m;
  }
  leaves(cam, set) {
    const out = [], s = set.s, max = this.lite ? Math.min(s.max, s.liteMax ?? s.max) : s.max, bias = this.fast ? 2 : 1.35, hz = Math.acos(1 / Math.hypot(...cam.eye)), ed = norm(cam.eye), sx = cam.W / 2 / cam.F, sy = cam.H / 2 / cam.F, kx = Math.hypot(1, sx), ky = Math.hypot(1, sy);
    const go = (z, x, y) => {
      const m = this.geom(z, x, y);
      if (z > 1) {
        if (angle(ed, m.c) > hz + m.ang) return;
        const r = add(m.c, cam.eye, -1), X = dot(r, cam.r), Y = dot(r, cam.u), Z = dot(r, cam.f);
        if (Z < -m.rad || (Math.abs(X) - Z * sx) / kx > m.rad || (Math.abs(Y) - Z * sy) / ky > m.rad) return;
      }
      const near = Math.max(Math.hypot(...add(m.c, cam.eye, -1)) - m.rad * .7, cam.d * .6), px = m.edge / near * cam.F;
      if (z < max && (z < 1 || px > s.size * bias)) { for (let i = 0; i < 4; i++) go(z + 1, x * 2 + (i & 1), y * 2 + (i >> 1)); return; }
      out.push([z, x, y]);
    };
    go(0, 0, 0); return out;
  }
  needed(cam, sat) {
    const ps = [];
    for (const k in this.sets) { if (k === 'sat' && sat <= 0) continue; const s = this.sets[k]; for (const l of this.leaves(cam, s)) { const p = s.request(...s.real(...l)); if (p) ps.push(p); } }
    return ps;
  }
  draw(cam, sat) {
    const gl = this.gl; this.size(cam.W, cam.H); gl.viewport(0, 0, cam.W, cam.H); gl.clearColor(0, 0, 0, 0); gl.clear(16640);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.map.p); const u = this.map.u; gl.uniformMatrix4fv(u.m, false, cam.m); gl.uniform3fv(u.eye, cam.eye); gl.uniform1i(u.s, 0); gl.activeTexture(gl.TEXTURE0);
    for (const k in this.sets) {
      if (k === 'sat' && sat <= 0) continue; const s = this.sets[k]; s.tick++;
      gl.uniform1f(u.alpha, k === 'sat' ? sat : 1); gl.uniform4fv(u.grade, s.s.grade);
      for (const l of this.leaves(cam, s)) {
        const r = s.real(...l); s.request(...r); const b = s.best(...l); if (!b) continue;
        const g = this.geom(...l); gl.bindTexture(gl.TEXTURE_2D, b.t); gl.uniform3fv(u.uv, b.uv); gl.uniform3fv(u.off, add(g.c, cam.eye, -1)); gl.uniform3fv(u.ctr, g.c);
        gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0);
      }
    }
    gl.bindVertexArray(null);
  }
  model(name) {
    if (this.models[name]) return this.models[name];
    const gl = this.gl, d = buildModel(name), vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); } gl.bindVertexArray(null);
    return this.models[name] = { vao, n: d.length / 9 };
  }
  vehicle(cam, name, pos, fwd, unit, flat, box) { // draws on a cleared canvas; the caller composites it
    const gl = this.gl, m = this.model(name), up = norm(pos), lf = norm(cross(up, fwd)), f = flat ? norm(cross(lf, up)) : fwd, u2 = cross(f, lf), P = this.solid;
    gl.enable(gl.SCISSOR_TEST); gl.scissor(box[0], cam.H - box[1] - box[3], box[2], box[3]); gl.clearColor(0, 0, 0, 0); gl.clear(16640); gl.useProgram(P.p); gl.bindVertexArray(m.vao); gl.disable(gl.CULL_FACE); gl.uniformMatrix4fv(P.u.m, false, cam.m);
    const sun = norm(add(add(up, cam.r, -.55), cam.u, .35)); gl.uniform3fv(P.u.sun, sun);
    const mat = (a, b, c) => new Float32Array([...a, ...b, ...c]);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const ground = add(add(mul(up, 1.0002), cam.r, unit * .22), cam.u, -unit * .28);
    gl.uniform1f(P.u.dark, .3); gl.uniformMatrix3fv(P.u.r, false, mat(mul(f, unit), mul(lf, unit), [0, 0, 0])); gl.uniform3fv(P.u.off, add(ground, cam.eye, -1)); gl.drawArrays(gl.TRIANGLES, 0, m.n);
    gl.enable(gl.DEPTH_TEST); gl.uniform1f(P.u.dark, 0); gl.uniformMatrix3fv(P.u.r, false, mat(mul(f, unit), mul(lf, unit), mul(u2, unit))); gl.uniform3fv(P.u.off, add(add(pos, up, flat ? unit * .2 : 0), cam.eye, -1)); gl.drawArrays(gl.TRIANGLES, 0, m.n);
    gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST);
  }
}

/* ---------- vehicles: x forward, y left, z up, about 2 units long ---------- */
function buildModel(name) {
  const out = [], hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
  const tri = (a, b, c, k, na, nb, nc) => { const n = norm(cross(add(b, a, -1), add(c, a, -1))); for (const [p, m] of [[a, na], [b, nb], [c, nc]]) out.push(...p, ...(m || n), ...k); };
  const quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
  // loft through superellipse sections [x, halfWidth, halfHeight, zCentre]
  const loft = (S, col, e = 2, y0 = 0, N = 28) => {
    const k = hex(col), pt = (s, i) => { const a = i / N * 2 * Math.PI, c = Math.cos(a), q = Math.sin(a), p = 2 / e; return [s[0], y0 + s[1] * Math.sign(c) * Math.abs(c) ** p, s[3] + s[2] * Math.sign(q) * Math.abs(q) ** p]; };
    const nr = (s, i) => { const p = pt(s, i); return norm([0, (p[1] - y0) / ((s[1] || .01) ** 2), (p[2] - s[3]) / ((s[2] || .01) ** 2)]); };
    for (let j = 0; j < S.length - 1; j++) for (let i = 0; i < N; i++) { const a = pt(S[j], i), b = pt(S[j], i + 1), c = pt(S[j + 1], i + 1), d = pt(S[j + 1], i); if (e > 2.5) quad(a, b, c, d, k); else { const A = nr(S[j], i), B = nr(S[j], i + 1), C = nr(S[j + 1], i + 1), D = nr(S[j + 1], i); tri(a, b, c, k, A, B, C); tri(a, c, d, k, A, C, D); } }
    for (const s of [S[0], S[S.length - 1]]) for (let i = 0; i < N; i++) tri([s[0], y0, s[3]], pt(s, i), pt(s, i + 1), k);
  };
  const slab = (poly, z0, z1, col) => { const k = hex(col), n = poly.length, z = p => p[2] || 0; for (let i = 1; i < n - 1; i++) for (const h of [z0, z1]) tri(...[poly[0], poly[i], poly[i + 1]].map(p => [p[0], p[1], h + z(p)]), k); for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; quad([a[0], a[1], z0 + z(a)], [b[0], b[1], z0 + z(b)], [b[0], b[1], z1 + z(b)], [a[0], a[1], z1 + z(a)], k); } };
  const fin = (poly, w, col) => { const k = hex(col), n = poly.length; for (let i = 1; i < n - 1; i++) for (const y of [-w, w]) tri(...[poly[0], poly[i], poly[i + 1]].map(p => [p[0], y, p[1]]), k); for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; quad([a[0], -w, a[1]], [b[0], -w, b[1]], [b[0], w, b[1]], [a[0], w, a[1]], k); } };
  const wheel = (x, y, r, w) => { const k = hex('#17181b'), g = hex('#a9adb3'); for (let i = 0; i < 20; i++) { const a = i / 10 * Math.PI, b = (i + 1) / 10 * Math.PI, p = (t, q, h = r) => [x + Math.cos(t) * h, q, r + Math.sin(t) * h]; quad(p(a, y - w), p(b, y - w), p(b, y + w), p(a, y + w), k); for (const q of [y - w, y + w]) { tri([x, q, r], p(a, q), p(b, q), k); tri([x, q * 1.004, r], p(a, q * 1.004, r * .62), p(b, q * 1.004, r * .62), g); } } };
  if (name === 'plane') {
    loft([[-1, .012, .02, .07], [-.8, .05, .06, .045], [-.5, .095, .1, .01], [-.2, .112, .115, 0], [.55, .112, .115, 0], [.75, .1, .1, -.005], [.9, .066, .066, -.018], [.97, .035, .035, -.026], [1, .006, .006, -.03]], '#fbfbfd');
    for (const s of [1, -1]) {
      slab([[.3, .08 * s], [-.24, 1.02 * s, .09], [-.36, 1.02 * s, .09], [-.2, .08 * s]], -.05, -.025, '#e3e7ee');
      slab([[-.24, 1.0 * s, .09], [-.35, 1.0 * s, .09], [-.41, 1.05 * s, .2], [-.34, 1.05 * s, .2]], -.05, -.03, '#3f7fe0');
      slab([[-.72, .03 * s], [-.93, .4 * s, .02], [-1.02, .4 * s, .02], [-.95, .03 * s]], .06, .08, '#e3e7ee');
      loft([[-.08, .04, .04, -.1], [.02, .058, .058, -.1], [.2, .062, .062, -.1], [.25, .054, .054, -.1]], '#c3c9d4', 2, .36 * s, 16); loft([[.24, .044, .044, -.1], [.256, .044, .044, -.1]], '#2a2f3a', 2, .36 * s, 16);
      for (let i = 0; i < 17; i++) { const x = .62 - i * .066; slab([[x, .1135 * s], [x - .03, .1135 * s], [x - .03, .104 * s], [x, .104 * s]], .02, .052, '#33435f'); }
    }
    fin([[-.66, .09], [-.93, .4], [-1.05, .4], [-.97, .07]], .013, '#3f7fe0'); slab([[.9, .045], [.9, -.045], [.82, -.075], [.82, .075]], .042, .06, '#26324a');
  } else if (name === 'car') {
    loft([[-.98, .36, .1, .3], [-.9, .42, .145, .29], [-.55, .45, .165, .28], [0, .44, .155, .26], [.5, .45, .15, .25], [.85, .41, .11, .23], [.98, .33, .07, .21]], '#f6f7f9', 5);
    loft([[-.72, .3, .02, .43], [-.45, .335, .13, .47], [-.1, .34, .16, .47], [.12, .335, .13, .46], [.42, .33, .015, .4]], '#1c222c', 4.5);
    loft([[-.42, .29, .035, .6], [-.1, .3, .04, .61], [.06, .285, .03, .59]], '#f6f7f9', 5);
    for (const s of [1, -1]) { wheel(.58, .41 * s, .17, .06); wheel(-.58, .42 * s, .175, .065); slab([[.96, .3 * s], [.86, .41 * s], [.78, .4 * s], [.9, .24 * s]], .27, .33, '#cfe6ff'); slab([[-.97, .16 * s], [-.92, .4 * s], [-.88, .4 * s], [-.93, .16 * s]], .33, .385, '#e5252a'); }
    slab([[-.98, .4], [-.98, -.4], [-.86, -.4], [-.86, .4]], .47, .495, '#1c222c');
  } else if (name === 'train') {
    for (let c = 0; c < 3; c++) {
      const x = .98 - c * .7, a = c === 0;
      loft(a ? [[x - .66, .2, .19, .24], [x - .3, .2, .19, .24], [x - .14, .185, .155, .21], [x - .04, .13, .1, .15], [x, .05, .04, .11]] : [[x - .66, .2, .19, .24], [x, .2, .19, .24]], '#f7f8fa', 4);
      for (const s of [1, -1]) { slab([[x - (a ? .2 : .04), .204 * s], [x - .63, .204 * s], [x - .63, .19 * s], [x - (a ? .2 : .04), .19 * s]], .27, .34, '#22304a'); slab([[x - (a ? .14 : .01), .204 * s], [x - .66, .204 * s], [x - .66, .19 * s], [x - (a ? .14 : .01), .19 * s]], .14, .175, '#2f7de1'); }
      if (a) slab([[x - .13, .09], [x - .13, -.09], [x - .26, -.12], [x - .26, .12]], .31, .395, '#22304a');
    }
  } else if (name === 'ship') {
    loft([[-.98, .24, .1, .12], [-.6, .28, .12, .12], [.3, .28, .12, .12], [.7, .18, .13, .13], [.98, .015, .13, .16]], '#1d3f73', 4);
    loft([[-.94, .22, .03, .25], [.3, .26, .03, .25], [.68, .16, .03, .26]], '#ffffff', 5);
    for (const [a, b, w, z] of [[-.85, .36, .21, .34], [-.8, .24, .18, .44], [-.72, .1, .15, .54]]) loft([[a, w, .05, z], [b, w, .05, z]], '#ffffff', 6);
    for (const [a, b, w, z] of [[-.82, .37, .214, .34], [-.77, .25, .184, .44]]) loft([[a, w, .015, z], [b, w, .015, z]], '#38506f', 6);
    loft([[-.52, .07, .12, .66], [-.32, .07, .12, .66]], '#ff6242', 3);
  }
  return out;
}

/* ---------- camera ---------- */
function camera(v, W, H) {
  let c = v.c; const ll = toLL(c); if (Math.abs(ll[1]) > 80) c = toVec(ll[0], Math.sign(ll[1]) * 80);
  const F = Math.min(W, H) / 2 / HALF, d = v.w / KM / 2 / HALF, east = norm([-c[1], c[0], 0]), north = cross(c, east), cp = Math.cos(v.p), sp = Math.sin(v.p);
  const eye = add(mul(c, 1 + d * cp), north, -d * sp), f = norm(add(c, eye, -1)), u = add(mul(north, cp), c, sp), r = cross(f, u);
  const n = d * .05, fa = d + 3, X = F / (W / 2), Y = F / (H / 2), A = (fa + n) / (n - fa), B = 2 * fa * n / (n - fa);
  // column-major projection * rotation; positions arrive already relative to the eye
  const m = new Float32Array([X * r[0], Y * u[0], -A * f[0], f[0], X * r[1], Y * u[1], -A * f[1], f[1], X * r[2], Y * u[2], -A * f[2], f[2], 0, 0, B, 0]);
  return { eye, f, u, r, d, F, W, H, m, e2: Math.hypot(...eye) };
}
const pitchFor = w => mix(.62, 0, smooth(Math.log(2600), Math.log(13000), Math.log(w)));
function project(cam, p) { const r = add(p, cam.eye, -1), Z = dot(r, cam.f); return [cam.W / 2 + dot(r, cam.r) / Z * cam.F, cam.H / 2 - dot(r, cam.u) / Z * cam.F, Z]; }
function seen(cam, p) { const r = add(p, cam.eye, -1), q = dot(r, r), t = -dot(cam.eye, r) / q; if (dot(r, cam.f) <= 0) return false; if (t >= 1) return true; return Math.hypot(...add(cam.eye, r, t)) > .99995; }
function unproject(cam, x, y) { const d = norm(add(add(cam.f, cam.r, (x - cam.W / 2) / cam.F), cam.u, -(y - cam.H / 2) / cam.F)), b = dot(cam.eye, d), c = dot(cam.eye, cam.eye) - 1, q = b * b - c; return q < 0 ? null : add(cam.eye, d, -b - Math.sqrt(q)); }

/* ---------- timeline ---------- */
function buildTimeline(P, db, hd) {
  const S = P.stops.map(s => ({ ...s, v: toVec(s.lng, s.lat), title: s.label || (P.lang === 'zh' ? s.zh || s.n : s.n) })), k = 1 / ({ fast: 1.5, normal: 1, slow: .7 }[P.speed] || 1), z = P.zoom || 1, segs = [];
  let t = 0; const seg = (type, d, o = {}) => { const s = { type, t0: t, t1: t += d * k, ...o }; segs.push(s); return s; };
  if (!S.length) return { S, segs, legs: [], T: 0 };
  const dist = (a, b) => angle(a.v, b.v) * KM;
  S.forEach((s, i) => {
    const near = [S[i - 1], S[i + 1]].filter(Boolean).map(o => dist(s, o)).filter(d => d > 2), n = near.length ? Math.min(...near) : 500;
    if (s.kind === 'country') { const b = db.get(s.cc)?.b; const e = b ? Math.max((b[3] - b[1]) * 111, (b[2] - b[0]) * 111 * Math.cos(s.lat * RAD)) : 900; s.w = clamp(e * 1.7, hd ? 60 : 240, 9000) / z; }
    else s.w = clamp(n * 2.4, hd ? (s.kind === 'area' ? 20 : 80) : 210, s.kind === 'area' ? 420 : 760) / z;
    s.w = Math.max(s.w, hd ? 8 : 150);
  });
  const count = {}, legs = [];
  for (let i = 1; i < S.length; i++) { const a = S[i - 1], b = S[i], km = dist(a, b), id = [a, b].map(s => s.lng.toFixed(2) + s.lat.toFixed(2)).sort().join('|'), n = count[id] = (count[id] || 0) + 1, mode = b.mode === 'auto' || !b.mode ? (km > 420 ? 'plane' : 'car') : b.mode; legs.push({ a, b, km, mode, n, w: angle(a.v, b.v), color: PALETTE[(i - 1) % PALETTE.length] }); }
  const first = S[0]; first.t0 = 2 * k; seg('intro', 2.8, { s: first });
  first.t1 = (seg('stay', .65, { s: first })).t1;
  legs.forEach((l, i) => { const g = seg('leg', clamp(.62 + .36 * Math.log10(Math.max(l.km, 1)), .8, 2.3), { l, i }); l.t0 = g.t0; l.t1 = g.t1; const s = seg('stay', i === legs.length - 1 ? 1 : .72, { s: l.b, l }); l.b.t0 = g.t1; l.b.t1 = s.t1; });
  const pts = S.map(s => s.v), c = norm(pts.reduce((a, b) => add(a, b), [0, 0, 0])), far = Math.max(...pts.map(p => angle(c, p)));
  const uniq = new Set(S.map(s => s.lng.toFixed(2) + ',' + s.lat.toFixed(2)));
  const [clng, clat] = toLL(c), endW = clamp(2 * KM * Math.sin(Math.min(far, 1.3)) * 1.42, S.length > 1 ? 330 : 2600, 15000);
  const down = P.stats ? endW / KM * .1 / RAD : 0; // lift the route clear of the figures
  seg('outro', P.stats ? 4.4 : 3, { v: { c: toVec(clng, clamp(clat - down, -75, 75)), w: endW } });
  // country highlight windows, merged while the route stays inside one country
  const lit = []; S.forEach(s => { const L = lit[lit.length - 1], a = s.t0 - .45 * k, b = s.t1 + .25 * k; if (!s.cc) return; if (L && L.cc === s.cc && a < L.t1 + 3) L.t1 = b; else lit.push({ cc: s.cc, t0: a, t1: b, s }); });
  return { S, segs, legs, lit, T: t, k, first, uniq: uniq.size, countries: new Set(S.map(s => s.cc).filter(Boolean)).size, km: legs.reduce((a, l) => a + l.km, 0) };
}
function viewAt(TL, t) {
  const g = TL.segs.find(s => t < s.t1) || TL.segs[TL.segs.length - 1], u = clamp((t - g.t0) / (g.t1 - g.t0), 0, 1), drift = .93, V = (c, w) => ({ c, w, p: pitchFor(w) });
  if (g.type === 'intro') { const e = ease(clamp(u * 1.12 - .12, 0, 1)), [a, b] = toLL(g.s.v); return V(toVec(a - 26 * (1 - ease(u)), mix(clamp(b, -35, 35), b, e)), Math.exp(mix(Math.log(16200), Math.log(g.s.w), e))); }
  if (g.type === 'stay') return V(g.s.v, g.s.w * mix(1, drift, u));
  if (g.type === 'leg') { const { a, b, km } = g.l, e = ease(u), base = mix(Math.log(a.w * drift), Math.log(b.w), e), peak = Math.log(clamp(km * 1.3, Math.max(a.w, b.w), 15500)); return V(slerp(a.v, b.v, e), Math.exp(base + Math.max(0, peak - mix(Math.log(a.w), Math.log(b.w), .5)) * Math.pow(Math.sin(Math.PI * u), 1.4))); }
  const L = TL.S[TL.S.length - 1], move = clamp((t - g.t0) / (1.6 * TL.k), 0, 1), e = ease(move); const c = slerp(L.v, g.v.c, e), [x, y] = toLL(c);
  return V(toVec(x + u * u * 2.5 * clamp(g.v.w / 9000, 0, 1), y), Math.exp(mix(Math.log(L.w * drift), Math.log(g.v.w), e)) * mix(1, 1.05, u));
}
function legPoint(l, s) {
  const p = slerp(l.a.v, l.b.v, s), side = norm(cross(l.a.v, l.b.v)), arc = Math.sin(Math.PI * s), flip = l.a.lng > l.b.lng ? -1 : 1;
  // repeat trips on the same pair fan out so each line stays visible
  const bend = (l.n === 1 ? .05 : .05 + (l.n - 1) * .045) * l.w * flip * (l.n % 2 ? 1 : -1), h = l.mode === 'plane' ? .1 * Math.min(l.w, .9) : 0;
  return mul(norm(add(p, side, bend * arc)), 1 + h * arc + .00002);
}

/* ---------- frame painter ---------- */
class Painter {
  constructor(globe, countries, flags) {
    this.g = globe; this.db = new Map(countries.map((c, i) => [c.c, Object.assign(c, { i })])); this.flags = flags; this.soft = 1;
  }
  rings(c) { return c.pts ||= c.r.map(s => { const a = decodeRing(s).map(q => toVec(...q)), m = norm(a.reduce((x, y) => add(x, y), [0, 0, 0])); return { a, m, ang: a.reduce((g, p) => Math.max(g, angle(p, m)), 0), lod: [] }; }); }
  thin(R, k) { // drop points that would land on the same pixel
    if (R.lod[k]) return R.lod[k]; const gap = [0, 2.5, 9][k] / KM, out = []; let l = null; for (const p of R.a) if (!l || Math.hypot(p[0] - l[0], p[1] - l[1], p[2] - l[2]) > gap) { out.push(p); l = p; }
    return R.lod[k] = out.length > 7 ? out : R.a;
  }
  flag(x, cc, X, Y, h) { const c = this.db.get(cc); if (!c) return 0; const w = h * 4 / 3; x.save(); x.beginPath(); x.roundRect(X, Y, w, h, h * .12); x.clip(); x.drawImage(this.flags, c.i % 16 * 96, (c.i / 16 | 0) * 72, 96, 72, X, Y, w, h); x.restore(); return w; }
  country(x, cam, cc, a, trace, S) {
    const c = this.db.get(cc); if (!c || a <= 0) return;
    const hz = Math.acos(1 / cam.e2), ed = norm(cam.eye), h = 1 / cam.e2, rim = Math.sqrt(1 - h * h), near = cam.d * .02, kmpx = cam.d * .7 / cam.F * KM, lod = kmpx > 9 ? 2 : kmpx > 2.5 ? 1 : 0, fill = new Path2D(), line = new Path2D(), head = new Path2D();
    for (const R of this.rings(c)) {
      if (angle(ed, R.m) > hz + R.ang) continue;
      const P = this.thin(R, lod), n = P.length, cut = trace * n, tail = cut - Math.max(4, n * .1); let first = 1, L = null, lx = 1e9, ly = 1e9, pen = 0, hp = 0;
      const cs = p => { const r = add(p, cam.eye, -1); return [dot(r, cam.r), dot(r, cam.u), dot(r, cam.f)]; }, sc = q => [cam.W / 2 + q[0] / q[2] * cam.F, cam.H / 2 - q[1] / q[2] * cam.F];
      const lineTo = q => { const s = sc(q); first ? fill.moveTo(s[0], s[1]) : fill.lineTo(s[0], s[1]); first = 0; };
      for (let i = 0; i <= n; i++) {
        let p = P[i % n]; const vis = dot(p, cam.eye) > 1;
        if (!vis) { const k = dot(p, ed), q = norm(add(p, ed, -k)); p = add(mul(ed, h), q, rim); }
        const q = cs(p);
        if (L && (L[2] > near) !== (q[2] > near)) { const t = (near - L[2]) / (q[2] - L[2]); lineTo([mix(L[0], q[0], t), mix(L[1], q[1], t), near]); }
        L = q;
        if (q[2] <= near) { pen = hp = 0; continue; }
        const s = sc(q); if (i < n && Math.abs(s[0] - lx) + Math.abs(s[1] - ly) < 1.2 && pen) continue; lx = s[0]; ly = s[1]; lineTo(q);
        if (vis && i <= cut) { pen ? line.lineTo(...s) : line.moveTo(...s); pen = 1; if (trace < 1 && i > tail) { hp ? head.lineTo(...s) : head.moveTo(...s); hp = 1; } } else pen = hp = 0;
      }
      if (!first) fill.closePath();
    }
    x.save(); x.lineJoin = x.lineCap = 'round'; x.globalAlpha = a * .3; x.fillStyle = '#5db1ff'; x.fill(fill, 'evenodd');
    x.globalAlpha = a; x.strokeStyle = '#3e97ff'; x.lineWidth = 2.6 * S; x.stroke(line); if (trace < 1) { x.strokeStyle = '#fff'; x.lineWidth = 3.6 * S; x.stroke(head); } x.restore();
  }
  text(x, s, px, wt = 600) { x.font = `${wt} ${px}px Inter,"PingFang SC","Noto Sans SC","Microsoft YaHei",system-ui,sans-serif`; return x.measureText(s).width; }
  measure(x, s, S, k = 1) { const fs = 31 * S * k; return { fs, fw: s.cc && this.db.has(s.cc) ? fs * 1.12 * 4 / 3 * .82 + 11 * S * k : 0, tw: this.text(x, s.title, fs), h: 54 * S * k, pad: 19 * S * k }; }
  pill(x, s, X, Y, color, a, S, m) { // X,Y = centre
    const w = m.tw + m.fw + m.pad * 2; x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(12,16,22,.42)'; x.beginPath(); x.roundRect(X - w / 2, Y - m.h / 2, w, m.h, m.h * .36); x.fill(); x.globalAlpha = a * .42; x.fillStyle = color; x.fill(); x.globalAlpha = a;
    const fh = m.fs * .92; if (m.fw) this.flag(x, s.cc, X - w / 2 + m.pad, Y - fh / 2, fh); this.text(x, s.title, m.fs); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 5 * S * this.soft; x.fillText(s.title, X - w / 2 + m.pad + m.fw, Y + m.fs * .04); x.restore();
  }
  route(x, cam, l, v, S, a = 1) {
    if (v <= 0) return; const N = Math.max(12, Math.min(90, l.w * 120 | 0)) , path = new Path2D(); let pen = 0;
    for (let i = 0; i <= N; i++) { const p = legPoint(l, i / N * v); if (!seen(cam, p)) { pen = 0; continue; } const q = project(cam, p); if (Math.abs(q[0]) > 2e4 || Math.abs(q[1]) > 2e4) { pen = 0; continue; } pen ? path.lineTo(q[0], q[1]) : path.moveTo(q[0], q[1]); pen = 1; }
    x.save(); x.globalAlpha = a; x.lineCap = x.lineJoin = 'round'; if (l.mode === 'walk') x.setLineDash([2 * S, 11 * S]); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 8 * S; x.stroke(path); x.strokeStyle = l.color; x.lineWidth = (l.mode === 'walk' ? 6 : 4.6) * S; x.stroke(path); x.restore();
  }
  dot(x, q, S, a) { x.save(); x.globalAlpha = a; x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(q[0], q[1], 10 * S, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(q[0], q[1], 5.5 * S, 0, 7); x.fill(); x.restore(); }
  frame(x, TL, t, P, W, H, view) {
    const S = Math.min(W, H) / 1080, v = view || viewAt(TL, t), cam = camera(v, W, H), sat = this.g.sets.sat ? 1 - smooth(Math.log(1300), Math.log(2600), Math.log(v.w)) : 0;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = '#17181a'; x.fillRect(0, 0, W, H);
    const o = project(cam, [0, 0, 0]), R = cam.F / Math.sqrt(cam.e2 * cam.e2 - 1);
    if (v.w > 5000) { const g = x.createRadialGradient(o[0], o[1], R * .97, o[0], o[1], R * 1.13); g.addColorStop(0, 'rgba(90,165,255,.5)'); g.addColorStop(.35, 'rgba(70,140,255,.16)'); g.addColorStop(1, 'rgba(60,120,255,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
    this.g.draw(cam, sat); x.drawImage(this.g.cv, 0, 0);
    if (!TL.S.length || view) { if (view) TL.S.forEach((s, i) => { if (seen(cam, s.v)) this.dot(x, project(cam, s.v), S, 1); }); return cam; }
    const K = TL.k, G = TL.segs.find(s => t < s.t1) || TL.segs[TL.segs.length - 1], out = G.type === 'outro', u = clamp((t - G.t0) / (G.t1 - G.t0), 0, 1);
    for (const c of TL.lit) { const a = smooth(c.t0, c.t0 + .3 * K, t) * (1 - smooth(c.t1 - .1 * K, c.t1 + .35 * K, t)) * smooth(25, 75, v.w); if (a > 0) this.country(x, cam, c.cc, a, clamp((t - c.t0) / (1.1 * K), .02, 1), S); }
    for (const l of TL.legs) if (t >= l.t1) this.route(x, cam, l, 1, S);
    const prog = q => ease(clamp((q - .05) / .9, 0, 1));
    if (G.type === 'leg') {
      const l = G.l, s = prog(u); this.route(x, cam, l, s, S);
      if (l.mode !== 'walk') {
        const p = legPoint(l, s), A = legPoint(l, clamp(s - .004, 0, 1)), B = legPoint(l, clamp(s + .004, 0, 1)), fwd = norm(add(B, A, -1));
        if (seen(cam, p)) {
          const pa = project(cam, l.a.v), pb = project(cam, l.b.v), len = Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) || 400, big = l.mode === 'plane' ? 172 : l.mode === 'car' ? 126 : 158;
          const px = clamp(len * .6, big * .52 * S, big * S) * smooth(0, .14, u) * (1 - smooth(.88, 1, u)), Z = project(cam, p)[2];
          if (px > 2) {
            const q = project(cam, p), e = px * 1.1, X = Math.floor(clamp(q[0] - e, 0, W)), Y = Math.floor(clamp(q[1] - e, 0, H)), b = [X, Y, Math.ceil(clamp(q[0] + e, 0, W)) - X, Math.ceil(clamp(q[1] + e, 0, H)) - Y];
            if (b[2] > 0 && b[3] > 0) { this.g.vehicle(cam, l.mode, p, fwd, px / 2 * Z / cam.F, l.mode !== 'plane', b); x.drawImage(this.g.cv, ...b, ...b); }
          }
        }
      }
    }
    // labels
    const L = [], put = (s, a, c) => { if (a > .01 && seen(cam, s.v)) { const q = project(cam, s.v); if (q[0] > -80 && q[0] < W + 80 && q[1] > -40 && q[1] < H + 60) L.push({ s, a, c, q }); } };
    const col = i => PALETTE[(i + 1) % PALETTE.length], idx = s => TL.S.indexOf(s);
    if (G.type === 'intro') put(G.s, smooth(.3, .5, u), col(0));
    else if (G.type === 'stay') put(G.s, 1, col(idx(G.s)));
    else if (G.type === 'leg') { put(G.l.b, smooth(.28, .5, u), col(idx(G.l.b))); put(G.l.a, 1 - smooth(.5, .8, u), col(idx(G.l.a))); }
    else { const done = new Set(), cc = new Set(), order = [...TL.S].sort((a, b) => 0); const f = [], r = []; for (const s of order) { const k = s.lng.toFixed(2) + s.lat.toFixed(2); if (done.has(k)) continue; done.add(k); (cc.has(s.cc) ? r : f).push(s); cc.add(s.cc); } for (const s of [...f, ...r]) put(s, smooth(.16, .34, u), col(idx(s))); }
    for (const s of TL.S) if (t >= s.t0 - .3 * K && seen(cam, s.v)) this.dot(x, project(cam, s.v), S, 1);
    const box = [], statTop = H - (H > W * 1.4 ? 330 : 270) * S, small = out ? .78 : 1;
    for (const o of L) {
      const m = this.measure(x, o.s, S, small), w = m.tw + m.fw + m.pad * 2, dy = m.h / 2 + 24 * S, dx = w / 2 + 24 * S;
      const hit = (X, Y) => box.some(b => Math.abs(b[0] - X) < (b[2] + w) / 2 + 4 * S && Math.abs(b[1] - Y) < (b[3] + m.h) / 2 + 4 * S) || (out && P.stats && Y + m.h / 2 > statTop) || (out && (X - w / 2 < 8 || X + w / 2 > W - 8 || Y < 40 * S));
      const spot = [[0, -dy], [0, dy], [dx, 0], [-dx, 0]].map(([a, b]) => [o.q[0] + a, o.q[1] + b]).find(p => !hit(...p)); if (!spot) { if (out) continue; }
      let [X, Y] = spot || [o.q[0], o.q[1] - dy]; if (!out) X = clamp(X, Math.min(w / 2 + 14 * S, o.q[0]), Math.max(W - w / 2 - 14 * S, o.q[0])); box.push([X, Y, w, m.h]); this.pill(x, o.s, X, Y, o.c, o.a, S, m);
    }
    // arrival ring and distance
    const st = G.type === 'stay' ? G.s : G.type === 'leg' && u < .2 ? G.l.a : null;
    if (st) {
      const q = project(cam, st.v), age = (t - st.t0) / K; if (age > 0 && age < .75) { const r = age / .75; x.save(); x.globalAlpha = 1 - r * r; x.strokeStyle = '#fff'; x.lineWidth = mix(7, 2, r) * S; x.beginPath(); x.arc(q[0], q[1], mix(8, 46, 1 - (1 - r) ** 3) * S, 0, 7); x.stroke(); x.restore(); }
      const l = TL.legs[idx(st) - 1]; if (l && P.km !== false) { const a = smooth(0, .15, age) * (G.type === 'leg' ? 1 - smooth(0, .2, u) : 1), below = box.some(b => b[1] > q[1] && Math.abs(b[0] - q[0]) < b[2] / 2), n = Math.round(l.km).toLocaleString('en-US').replace(/,/g, ' '); x.save(); x.globalAlpha = a; this.text(x, '+' + n + ' km', 27 * S); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 8 * S * this.soft; x.fillText('+' + n + ' km', q[0], q[1] + (below ? 112 : 58) * S); x.restore(); }
    }
    // country title, wiped in from the left
    for (const c of TL.lit) {
      if (c.s.title === (P.lang === 'zh' ? this.db.get(c.cc)?.zh : this.db.get(c.cc)?.n)) continue;
      const i = idx(c.s), a0 = c.s.t0 - (i ? .4 : .75) * K, a1 = a0 + 1.75 * K, r = smooth(a0, a0 + .45 * K, t), q = smooth(a1, a1 + .35 * K, t); if (r <= 0 || q >= 1 || out) continue;
      const d = this.db.get(c.cc); if (!d) continue; const name = P.lang === 'zh' ? d.zh : d.n, fs = 62 * S, tw = this.text(x, name, fs), fh = 42 * S, w = tw + fh * 4 / 3 + 20 * S, X = W / 2 - w / 2, Y = H - (H > W * 1.4 ? 300 : 122) * S;
      x.save(); x.beginPath(); x.rect(X - 20 + (w + 40) * q, Y - fs, (w + 40) * (r - q), fs * 2); x.clip(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 14 * S * this.soft; this.flag(x, c.cc, X, Y - fh / 2, fh); x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(name, X + fh * 4 / 3 + 20 * S, Y + 3 * S); x.restore();
    }
    if (out && P.stats) {
      const a = smooth(.2, .38, u), c = ease(clamp((u - .2) / .4, 0, 1)), zh = P.lang === 'zh', air = TL.legs.length && TL.legs.every(l => l.mode === 'plane');
      const items = [[TL.uniq, zh ? '个地点' : 'PLACES'], [TL.legs.length, zh ? (air ? '趟飞行' : '段路程') : air ? 'FLIGHTS' : 'TRIPS'], [TL.countries, zh ? '个国家' : 'COUNTRIES'], [TL.km, zh ? '公里' : 'KM']], Y = H - (H > W * 1.4 ? 260 : 178) * S;
      const gr = x.createLinearGradient(0, Y - 190 * S, 0, H); gr.addColorStop(0, 'rgba(10,12,16,0)'); gr.addColorStop(.6, `rgba(10,12,16,${.62 * a})`); gr.addColorStop(1, `rgba(10,12,16,${.75 * a})`); x.fillStyle = gr; x.fillRect(0, Y - 190 * S, W, H);
      const span = Math.min(W * .95, 1180 * S), ws = [.21, .22, .26, .31]; let X = (W - span) / 2; x.textAlign = 'center'; x.textBaseline = 'middle';
      items.forEach(([n, w], i) => { const cx = X + span * ws[i] / 2; X += span * ws[i]; x.globalAlpha = a; x.fillStyle = '#fff'; this.text(x, '0', 68 * S, 700); x.fillText(Math.round(n * c).toLocaleString('en-US').replace(/,/g, ' '), cx, Y); this.text(x, w, 24 * S, 600); x.globalAlpha = a * .85; x.fillText(w, cx, Y + 60 * S); }); x.globalAlpha = 1;
    }
    if (P.sign) { x.save(); x.globalAlpha = .82; this.text(x, P.sign, 28 * S, 700); x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 8 * S * this.soft; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.fillText(P.sign, W - 34 * S, H - 34 * S); x.restore(); }
    if (sat > 0 && this.credit) { x.save(); x.globalAlpha = .7 * sat; this.text(x, this.credit, 15 * S, 500); x.fillStyle = '#fff'; x.shadowColor = '#000'; x.shadowBlur = 5 * S * this.soft; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillText(this.credit, 24 * S, H - 14 * S); x.restore(); }
    return cam;
  }
}
