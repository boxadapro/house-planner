/* Mali WebGL2 prikazivač (bez spoljnih biblioteka): trouglovi, teksture, sunce i senke.
   Koordinate: plan (x, y) u cm i visina z u cm  →  3D (x, visina, y) u metrima. */
window.PD = window.PD || {};

PD.gl = (function () {
  const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

  /* ---------- sakupljanje geometrije ---------- */
  function builder() {
    const groups = new Map();
    const mats = new Map();
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];

    function color(hex, alpha = 1) {
      const key = hex + alpha;
      let m = mats.get(key);
      if (!m) { m = { c: rgb(/^#[0-9a-f]{6}$/i.test(hex) ? hex : '#cccccc'), alpha, key: 'c' + (alpha < 1 ? alpha : '') }; mats.set(key, m); }
      return m;
    }
    function texture(kind, hex, scale = 1, rot = 0) {
      const key = kind + hex + scale + '/' + rot;
      let m = mats.get(key);
      if (!m) {
        const canvas = PD.tile(kind, hex);
        m = { c: [1, 1, 1], alpha: 1, key: 't' + kind + hex, canvas, size: [canvas.width / 2 * scale, canvas.height / 2 * scale], rot: rot * Math.PI / 180 };
        mats.set(key, m);
      }
      return m;
    }

    /* tag: opis dela scene (zid, pod, element...) za izbor klikom u 3D prikazu */
    const b = { color, texture, tf: null, tag: null, groups, min, max };

    /* trougao u (x, y, z) cm */
    b.tri = function (p, q, r, mat) {
      if (b.tf) { p = b.tf(p); q = b.tf(q); r = b.tf(r); }
      const A = [p[0] / 100, p[2] / 100, p[1] / 100], B = [q[0] / 100, q[2] / 100, q[1] / 100], C = [r[0] / 100, r[2] / 100, r[1] / 100];
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const L = Math.hypot(nx, ny, nz);
      if (L < 1e-9) return;
      nx /= L; ny /= L; nz /= L;
      let g = groups.get(mat.key);
      if (!g) { g = { mat, data: [], tags: [] }; groups.set(mat.key, g); }
      g.tags.push(b.tag);
      /* ose teksture leže u ravni plohe */
      let tx = -nz, tz = nx;
      const tl = Math.hypot(tx, tz);
      if (tl < 1e-3) { tx = 1; tz = 0; } else { tx /= tl; tz /= tl; }
      let bx = ny * tz, by = nz * tx - nx * tz, bz = -ny * tx;
      if (by > 1e-3 || (Math.abs(by) <= 1e-3 && bz < 0)) { bx = -bx; by = -by; bz = -bz; }
      for (const V of [A, B, C]) {
        let u = 0, v = 0;
        if (mat.size) {
          let s = (V[0] * tx + V[2] * tz) * 100, t = (V[0] * bx + V[1] * by + V[2] * bz) * 100;
          if (mat.rot) [s, t] = [s * Math.cos(mat.rot) + t * Math.sin(mat.rot), t * Math.cos(mat.rot) - s * Math.sin(mat.rot)];
          u = s / mat.size[0];
          v = t / mat.size[1];
        }
        g.data.push(V[0], V[1], V[2], nx, ny, nz, mat.c[0], mat.c[1], mat.c[2], u, v);
        for (let i = 0; i < 3; i++) { if (V[i] < min[i]) min[i] = V[i]; if (V[i] > max[i]) max[i] = V[i]; }
      }
    };
    b.quad = (p, q, r, s, mat) => { b.tri(p, q, r, mat); b.tri(p, r, s, mat); };

    /* Ravan poligon (tačke [x,y,z]) - podela na trouglove "odsecanjem ušiju". */
    b.poly = function (pts, mat) {
      if (pts.length < 3) return;
      /* projekcija na ravan u kojoj je poligon najveći */
      let nx = 0, ny = 0, nz = 0;
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length];
        nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]);
      });
      const drop = Math.abs(nz) >= Math.abs(nx) && Math.abs(nz) >= Math.abs(ny) ? 2 : Math.abs(nx) >= Math.abs(ny) ? 0 : 1;
      const flat = pts.map(p => p.filter((_, i) => i !== drop));
      let area = 0;
      flat.forEach((p, i) => { const q = flat[(i + 1) % flat.length]; area += p[0] * q[1] - q[0] * p[1]; });
      const sign = area >= 0 ? 1 : -1;
      const cross = (a, c, d) => (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]);
      const idx = pts.map((_, i) => i);
      let guard = 0;
      while (idx.length > 3 && guard++ < 2000) {
        let cut = false;
        for (let i = 0; i < idx.length; i++) {
          const a = idx[(i - 1 + idx.length) % idx.length], c = idx[i], d = idx[(i + 1) % idx.length];
          const turn = cross(flat[a], flat[c], flat[d]) * sign;
          if (turn < -1e-6) continue;
          if (turn > 1e-6 && idx.some(j => j !== a && j !== c && j !== d &&
            /* teme na novoj dijagonali takođe zabranjuje odsecanje, inače ostaje rupa */
            cross(flat[a], flat[c], flat[j]) * sign > 1e-6 && cross(flat[c], flat[d], flat[j]) * sign > 1e-6 && cross(flat[d], flat[a], flat[j]) * sign > -1e-6)) continue;
          if (turn > 1e-6) b.tri(pts[a], pts[c], pts[d], mat);
          idx.splice(i, 1);
          cut = true;
          break;
        }
        if (!cut) idx.splice(0, 1);
      }
      if (idx.length === 3) b.tri(pts[idx[0]], pts[idx[1]], pts[idx[2]], mat);
    };

    /* Uspravna prizma nad poligonom {x,y} od z0 do z1. */
    b.prism = function (poly, z0, z1, side, top, bottom) {
      poly.forEach((p, i) => {
        const q = poly[(i + 1) % poly.length];
        b.quad([p.x, p.y, z0], [q.x, q.y, z0], [q.x, q.y, z1], [p.x, p.y, z1], side);
      });
      if (top !== null) b.poly(poly.map(p => [p.x, p.y, z1]), top || side);
      if (bottom) b.poly(poly.map(p => [p.x, p.y, z0]), bottom);
    };

    b.box = function (x0, y0, z0, x1, y1, z1, mat) {
      if (x1 - x0 < 0.01 || y1 - y0 < 0.01 || z1 - z0 < 0.01) return;
      const q = b.quad;
      q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], mat);
      q([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], mat);
      q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], mat);
      q([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], mat);
      q([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], mat);
      q([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], mat);
    };
    /* kvadar zadat centrom i dimenzijama osnove */
    b.block = (cx, cy, z0, w, d, h, mat) => b.box(cx - w / 2, cy - d / 2, z0, cx + w / 2, cy + d / 2, z0 + h, mat);

    /* uspravan valjak / kupa */
    b.cyl = function (cx, cy, z0, z1, r0, r1, mat, seg = 14, squash = 1) {
      const ring = (r, z, i) => { const a = i / seg * Math.PI * 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * squash, z]; };
      for (let i = 0; i < seg; i++) {
        if (r1 > 0.01) { b.quad(ring(r0, z0, i), ring(r0, z0, i + 1), ring(r1, z1, i + 1), ring(r1, z1, i), mat); b.tri([cx, cy, z1], ring(r1, z1, i), ring(r1, z1, i + 1), mat); }
        else b.tri(ring(r0, z0, i), ring(r0, z0, i + 1), [cx, cy, z1], mat);
        if (r0 > 0.01) b.tri([cx, cy, z0], ring(r0, z0, i + 1), ring(r0, z0, i), mat);
      }
    };
    b.ball = function (cx, cy, cz, rx, ry, rz, mat, seg = 10, rings = 6) {
      const at = (i, j) => {
        const a = i / seg * Math.PI * 2, e = j / rings * Math.PI - Math.PI / 2;
        return [cx + Math.cos(a) * Math.cos(e) * rx, cy + Math.sin(a) * Math.cos(e) * ry, cz + Math.sin(e) * rz];
      };
      for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
        if (j > 0) b.tri(at(i, j), at(i + 1, j), at(i + 1, j + 1), mat);
        if (j < rings - 1) b.tri(at(i, j), at(i + 1, j + 1), at(i, j + 1), mat);
      }
    };
    /* točak: valjak sa osom duž x */
    b.wheel = function (cx, cy, cz, r, width, mat, seg = 14) {
      const at = (x, i) => { const a = i / seg * Math.PI * 2; return [x, cy + Math.cos(a) * r, cz + Math.sin(a) * r]; };
      const x0 = cx - width / 2, x1 = cx + width / 2;
      for (let i = 0; i < seg; i++) {
        b.quad(at(x0, i), at(x0, i + 1), at(x1, i + 1), at(x1, i), mat);
        b.tri([x0, cy, cz], at(x0, i), at(x0, i + 1), mat);
        b.tri([x1, cy, cz], at(x1, i + 1), at(x1, i), mat);
      }
    };
    return b;
  }

  /* ---------- matrice (po kolonama) ---------- */
  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  };
  const norm = v => { const L = Math.hypot(...v) || 1; return v.map(x => x / L); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function lookAt(eye, target) {
    const z = norm([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
    const x = norm(cross(Math.abs(z[1]) > 0.999 ? [0, 0, -1] : [0, 1, 0], z));
    const y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
  }
  const perspective = (fov, aspect, near, far) => {
    const f = 1 / Math.tan(fov / 2);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
  };
  const ortho = (r, near, far) => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]);

  const VS = `#version 300 es
  layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec3 col; layout(location=3) in vec2 uv;
  uniform mat4 viewProj, lightViewProj;
  out vec3 vPos, vNor, vCol; out vec2 vUv; out vec4 vLight;
  void main() { vPos = pos; vNor = nor; vCol = col; vUv = uv; vLight = lightViewProj * vec4(pos, 1.0); gl_Position = viewProj * vec4(pos, 1.0); }`;
  const FS = `#version 300 es
  precision highp float; precision highp sampler2DShadow;
  in vec3 vPos, vNor, vCol; in vec2 vUv; in vec4 vLight;
  uniform sampler2D map; uniform sampler2DShadow shadowMap;
  uniform bool useMap, useShadow; uniform float alpha, ambient, strength, fogFar;
  uniform vec3 sunDir, sunColor, eye, sky;
  out vec4 frag;
  void main() {
    vec3 n = normalize(vNor);
    if (dot(n, eye - vPos) < 0.0) n = -n;
    vec3 base = useMap ? texture(map, vUv).rgb : vCol;
    float sun = max(dot(n, sunDir), 0.0);
    if (useShadow && sun > 0.0) {
      vec3 p = vLight.xyz / vLight.w * 0.5 + 0.5;
      if (p.x > 0.0 && p.x < 1.0 && p.y > 0.0 && p.y < 1.0 && p.z < 1.0) {
        float bias = 0.0006 + 0.0022 * (1.0 - sun);
        vec2 texel = 1.0 / vec2(textureSize(shadowMap, 0));
        float lit = 0.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) lit += texture(shadowMap, vec3(p.xy + vec2(x, y) * texel, p.z - bias));
        sun *= lit / 9.0;
      }
    }
    vec3 hemi = mix(vec3(0.78, 0.74, 0.70), vec3(0.94, 0.97, 1.0), n.y * 0.5 + 0.5);
    if (n.y < -0.9) hemi = vec3(1.08);
    float side = 0.09 * max(dot(n, normalize(vec3(0.7, 0.15, 0.45))), 0.0);
    vec3 c = base * (hemi * (ambient + side) + sunColor * sun * strength);
    float fog = clamp((distance(eye, vPos) - fogFar * 0.5) / (fogFar * 0.5), 0.0, 1.0);
    frag = vec4(mix(c, sky, fog), alpha);
  }`;
  const DVS = `#version 300 es
  layout(location=0) in vec3 pos; uniform mat4 lightViewProj; void main() { gl_Position = lightViewProj * vec4(pos, 1.0); }`;
  const DFS = `#version 300 es
  precision mediump float; void main() {}`;

  /* nebo: blagi prelaz od horizonta naviše i nekoliko mekih oblaka; boja horizonta je ista kao boja izmaglice */
  const SVS = `#version 300 es
  uniform vec3 right, up, forward; out vec3 ray;
  void main() {
    vec2 p = vec2(float((gl_VertexID & 1) << 2) - 1.0, float((gl_VertexID & 2) << 1) - 1.0);
    ray = forward + right * p.x + up * p.y;
    gl_Position = vec4(p, 0.0, 1.0);
  }`;
  const SFS = `#version 300 es
  precision highp float;
  in vec3 ray; uniform vec3 sky; out vec4 frag;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  void main() {
    vec3 d = normalize(ray);
    float h = clamp(d.y, 0.0, 1.0);
    vec3 c = mix(sky, sky * vec3(0.62, 0.80, 0.98), smoothstep(0.0, 0.55, h));
    vec2 q = d.xz / (h + 0.12) * 1.3;
    float n = noise(q) * 0.55 + noise(q * 2.3 + 7.0) * 0.3 + noise(q * 5.1 + 3.0) * 0.15;
    float cloud = smoothstep(0.52, 0.8, n) * smoothstep(0.015, 0.16, h);
    frag = vec4(mix(c, min(sky + 0.2, vec3(1.0)), cloud * 0.85), 1.0);
  }`;

  function renderer(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true });
    if (!gl) return null;
    const program = (vs, fs) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
      return { p, u };
    };
    const main = program(VS, FS), depth = program(DVS, DFS), heaven = program(SVS, SFS);
    const empty = gl.createVertexArray();
    const textures = new Map();
    let meshes = [], center = [0, 0, 0], radius = 10;

    const SIZE = Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    const shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SIZE, SIZE, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    function textureFor(mat) {
      let t = textures.get(mat.key);
      if (!t) {
        t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mat.canvas);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        const ext = gl.getExtension('EXT_texture_filter_anisotropic');
        if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        textures.set(mat.key, t);
      }
      return t;
    }

    function upload(b, focus) {
      for (const m of meshes) { gl.deleteBuffer(m.buffer); gl.deleteVertexArray(m.vao); }
      meshes = [];
      for (const g of b.groups.values()) {
        const vao = gl.createVertexArray(), buffer = gl.createBuffer();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.data), gl.STATIC_DRAW);
        [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 2, 36]].forEach(([loc, n, off]) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 44, off); });
        meshes.push({ vao, buffer, count: g.data.length / 11, mat: g.mat });
      }
      gl.bindVertexArray(null);
      /* oblast koju pokrivaju senke */
      const f = focus || { min: b.min, max: b.max };
      center = [0, 1, 2].map(i => (f.min[i] + f.max[i]) / 2);
      radius = Math.max(4, Math.hypot(f.max[0] - f.min[0], f.max[1] - f.min[1], f.max[2] - f.min[2]) / 2);
    }

    /* o: { eye, target, fov, near, sun:[x,y,z], sunColor, strength, ambient, sky, shadows } */
    function render(o) {
      const w = canvas.width, h = canvas.height;
      const sun = norm(o.sun);
      const lightEye = center.map((c, i) => c + sun[i] * radius * 2.5);
      const lightVP = mul(ortho(radius * 1.05, radius * 0.3, radius * 4.7), lookAt(lightEye, center));
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      if (o.shadows) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.viewport(0, 0, SIZE, SIZE);
        gl.depthMask(true);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.useProgram(depth.p);
        gl.uniformMatrix4fv(depth.u.lightViewProj, false, lightVP);
        for (const m of meshes) if (m.mat.alpha >= 1) { gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.count); }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      const dist = Math.hypot(o.eye[0] - o.target[0], o.eye[1] - o.target[1], o.eye[2] - o.target[2]);
      const far = Math.max(600, dist * 8);
      gl.viewport(0, 0, w, h);
      gl.clearColor(o.sky[0], o.sky[1], o.sky[2], 1);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      {
        const f = norm([o.target[0] - o.eye[0], o.target[1] - o.eye[1], o.target[2] - o.eye[2]]);
        const r = norm(cross(f, Math.abs(f[1]) > 0.999 ? [0, 0, -1] : [0, 1, 0]));
        const t = Math.tan(o.fov / 2);
        gl.disable(gl.DEPTH_TEST);
        gl.useProgram(heaven.p);
        gl.uniform3fv(heaven.u.forward, f);
        gl.uniform3fv(heaven.u.right, r.map(v => v * t * w / h));
        gl.uniform3fv(heaven.u.up, cross(r, f).map(v => v * t));
        gl.uniform3fv(heaven.u.sky, o.sky);
        gl.bindVertexArray(empty);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.enable(gl.DEPTH_TEST);
      }
      gl.useProgram(main.p);
      gl.uniformMatrix4fv(main.u.viewProj, false, mul(perspective(o.fov, w / h, o.near, far), lookAt(o.eye, o.target)));
      gl.uniformMatrix4fv(main.u.lightViewProj, false, lightVP);
      gl.uniform3fv(main.u.sunDir, sun);
      gl.uniform3fv(main.u.sunColor, o.sunColor);
      gl.uniform3fv(main.u.eye, o.eye);
      gl.uniform3fv(main.u.sky, o.sky);
      gl.uniform1f(main.u.ambient, o.ambient);
      gl.uniform1f(main.u.strength, o.strength);
      gl.uniform1f(main.u.fogFar, Math.max(220, dist * 5));
      gl.uniform1i(main.u.useShadow, o.shadows ? 1 : 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, shadowTex);
      gl.uniform1i(main.u.shadowMap, 1);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(main.u.map, 0);
      /* prvo neprozirno, pa staklo i voda */
      for (const transparent of [false, true]) {
        if (transparent) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
        for (const m of meshes) {
          if ((m.mat.alpha < 1) !== transparent) continue;
          gl.uniform1i(main.u.useMap, m.mat.canvas ? 1 : 0);
          if (m.mat.canvas) gl.bindTexture(gl.TEXTURE_2D, textureFor(m.mat));
          gl.uniform1f(main.u.alpha, m.mat.alpha);
          gl.bindVertexArray(m.vao);
          gl.drawArrays(gl.TRIANGLES, 0, m.count);
        }
      }
      gl.depthMask(true);
      gl.bindVertexArray(null);
    }

    const dispose = () => { const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); };
    return { upload, render, dispose };
  }

  /* Najbliži neprozirni trougao koji seče zrak (u metrima); vraća njegovu oznaku. */
  function pick(b, origin, dir) {
    let best = Infinity, tag = null;
    for (const g of b.groups.values()) {
      if (g.mat.alpha < 1) continue;
      const d = g.data;
      for (let i = 0, k = 0; i < d.length; i += 33, k++) {
        const ax = d[i], ay = d[i + 1], az = d[i + 2];
        const e1x = d[i + 11] - ax, e1y = d[i + 12] - ay, e1z = d[i + 13] - az, e2x = d[i + 22] - ax, e2y = d[i + 23] - ay, e2z = d[i + 24] - az;
        const px = dir[1] * e2z - dir[2] * e2y, py = dir[2] * e2x - dir[0] * e2z, pz = dir[0] * e2y - dir[1] * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-10) continue;
        const tx = origin[0] - ax, ty = origin[1] - ay, tz = origin[2] - az;
        const u = (tx * px + ty * py + tz * pz) / det;
        if (u < -1e-6 || u > 1 + 1e-6) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
        const v = (dir[0] * qx + dir[1] * qy + dir[2] * qz) / det;
        if (v < -1e-6 || u + v > 1 + 1e-6) continue;
        const t = (e2x * qx + e2y * qy + e2z * qz) / det;
        if (t > 0.02 && t < best) { best = t; tag = g.tags[k]; }
      }
    }
    return tag;
  }

  return { builder, renderer, pick };
})();
