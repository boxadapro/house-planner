/* Stepeništa koja povezuju etaže: oblik i mere, crtež, 3D, otvor u ploči i penjanje u šetnji.
   Stepenište pripada donjoj etaži (floor.stairs) i vodi na etažu iznad. */
window.PD = window.PD || {};

PD.stairs = (function () {
  const G = PD.geo;
  const TYPES = {
    prava: { name: 'Pravo (jednokrako)', short: 'Pravo', icon: '▤', w: 100 },
    ugaona: { name: 'Ugaono (zaokret 90°)', short: 'Ugaono', icon: '↱', w: 100 },
    dvokraka: { name: 'Dvokrako (zaokret 180°)', short: 'Dvokrako', icon: '⮏', w: 95 },
    zavojna: { name: 'Zavojno (kružno)', short: 'Zavojno', icon: '◎', w: 90 },
  };
  const POLE = 10;   /* poluprečnik središnjeg stuba zavojnih stepenica */
  const GAP = 10;    /* razmak između krakova dvokrakog stepeništa */
  const RAIL = 95;   /* visina ograde */

  const height = project => project.house.wallH + PD.ext.SLAB;
  const autoSteps = H => Math.max(3, Math.round(H / 17.5));

  function create(type, x, y, rot) {
    return { id: PD.model.uid(), type, x, y, rot: rot || 0, w: TYPES[type].w, going: 28, n: 0, mirror: false, rail: true, color: '#b98a58' };
  }
  function sanitize(list) {
    const num = (v, d, min, max) => (Number.isFinite(+v) ? Math.max(min, Math.min(max, +v)) : d);
    return list.filter(s => s && typeof s === 'object').slice(0, 50).map(s => {
      const type = TYPES[s.type] ? s.type : 'prava';
      return {
        id: typeof s.id === 'string' ? s.id.slice(0, 40) : PD.model.uid(), type,
        x: num(s.x, 0, -1e6, 1e6), y: num(s.y, 0, -1e6, 1e6), rot: num(s.rot, 0, -360, 360),
        w: num(s.w, TYPES[type].w, 50, 300), going: num(s.going, 28, 18, 45), n: Math.round(num(s.n, 0, 0, 60)),
        mirror: !!s.mirror, rail: s.rail !== false, color: /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : '#b98a58',
      };
    });
  }

  const P = (x, y, z) => ({ x, y, z: z || 0 });
  const box = (x1, y1, x2, y2) => [P(x1, y1), P(x2, y1), P(x2, y2), P(x1, y2)];

  /* Oblik u sopstvenim koordinatama (sredina u nuli, penje se naviše po crtežu).
     pieces: gazišta i podesti sa visinom; outline: osnova (i otvor na gornjoj etaži);
     path: linija hoda sa visinama; rails: linije ograde; exit: ivice otvora na kojima se silazi sa stepeništa. */
  function shape(s, H) {
    const n = s.n >= 3 ? s.n : autoSteps(H), r = H / n, w = s.w;
    let g = s.going;
    const out = { n, r, g, pieces: [], rails: [], exit: [] };
    const step = (poly, k) => out.pieces.push({ poly, z: k * r, kind: 'step' });
    const landing = (poly, k) => out.pieces.push({ poly, z: k * r, kind: 'landing' });

    if (s.type === 'prava') {
      const L = (n - 1) * g, y0 = L / 2, y1 = -L / 2;
      for (let i = 0; i < n - 1; i++) step(box(-w / 2, y0 - (i + 1) * g, w / 2, y0 - i * g), i + 1);
      out.outline = box(-w / 2, y1, w / 2, y0);
      out.exit = [0];
      out.path = [P(0, y0, 0), P(0, y1, H)];
      out.rails = [-1, 1].map(k => [P(k * w / 2, y0, 0), P(k * w / 2, y1, H)]);
      out.size = { w, h: L };
    } else if (s.type === 'ugaona') {
      const k1 = Math.ceil((n - 2) / 2), k2 = n - 2 - k1, A = k1 * g, B = k2 * g;
      const x0 = -(w + B) / 2, xe = x0 + w + B, top = -(A + w) / 2, turn = top + w, bottom = turn + A, zl = (k1 + 1) * r;
      for (let i = 0; i < k1; i++) step(box(x0, bottom - (i + 1) * g, x0 + w, bottom - i * g), i + 1);
      landing(box(x0, top, x0 + w, turn), k1 + 1);
      for (let j = 0; j < k2; j++) step(box(x0 + w + j * g, top, x0 + w + (j + 1) * g, turn), k1 + 2 + j);
      out.outline = [P(x0, top), P(xe, top), P(xe, turn), P(x0 + w, turn), P(x0 + w, bottom), P(x0, bottom)];
      out.exit = [1];
      const cx = x0 + w / 2, cy = top + w / 2;
      out.path = [P(cx, bottom, 0), P(cx, turn, zl), P(cx, cy, zl), P(x0 + w, cy, zl), P(xe, cy, H)];
      out.rails = [
        [P(x0, bottom, 0), P(x0, turn, zl), P(x0, top, zl), P(x0 + w, top, zl), P(xe, top, H)],
        [P(x0 + w, bottom, 0), P(x0 + w, turn, zl), P(xe, turn, H)],
      ];
      out.size = { w: w + B, h: A + w };
    } else if (s.type === 'dvokraka') {
      const k1 = Math.ceil((n - 2) / 2), k2 = n - 2 - k1, W = 2 * w + GAP, len = w + k1 * g;
      const x0 = -W / 2, x1 = W / 2, top = -len / 2, turn = top + w, end1 = turn + k1 * g, end2 = turn + k2 * g, zl = (k1 + 1) * r;
      for (let i = 0; i < k1; i++) step(box(x0, end1 - (i + 1) * g, x0 + w, end1 - i * g), i + 1);
      landing(box(x0, top, x1, turn), k1 + 1);
      for (let j = 0; j < k2; j++) step(box(x1 - w, turn + j * g, x1, turn + (j + 1) * g), k1 + 2 + j);
      out.outline = end1 - end2 > 0.5 ? [P(x0, top), P(x1, top), P(x1, end2), P(x0 + w, end2), P(x0 + w, end1), P(x0, end1)] : box(x0, top, x1, end1);
      out.exit = [2];
      const c1 = x0 + w / 2, c2 = x1 - w / 2, cy = top + w / 2;
      out.path = [P(c1, end1, 0), P(c1, turn, zl), P(c1, cy, zl), P(c2, cy, zl), P(c2, turn, zl), P(c2, end2, H)];
      out.rails = [
        [P(x0, end1, 0), P(x0, turn, zl), P(x0, top, zl), P(x1, top, zl), P(x1, turn, zl), P(x1, end2, H)],
        [P(x0 + w, end1, 0), P(x0 + w, turn, zl), P(x1 - w, turn, zl), P(x1 - w, end2, H)],
      ];
      out.size = { w: W, h: len };
    } else {
      const R = POLE + w, walkR = POLE + w * 0.65;
      /* ukupan ugao najviše 330°, da ostane mesta za silazak */
      const sweep = Math.min(Math.PI * 11 / 6, (n - 1) * g / walkR), da = sweep / (n - 1), a0 = Math.PI / 2;
      g = da * walkR;
      out.g = g;
      const at = (radius, a, z) => P(Math.cos(a) * radius, Math.sin(a) * radius, z);
      for (let i = 0; i < n - 1; i++) {
        const from = a0 + i * da, poly = [at(POLE, from)];
        for (let k = 0; k <= 3; k++) poly.push(at(R, from + da * k / 3));
        poly.push(at(POLE, from + da));
        step(poly, i + 1);
      }
      const seg = 32, end = a0 + sweep;
      out.outline = Array.from({ length: seg }, (_, i) => at(R, a0 + i * Math.PI * 2 / seg));
      for (let i = 0; i < seg; i++) {
        const mid = (i + 0.5) * Math.PI * 2 / seg, gone = ((sweep - mid) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        if (gone < Math.PI * 0.42 || gone > Math.PI * 1.95) out.exit.push(i);
      }
      const m = Math.max(8, Math.ceil(sweep / 0.25));
      out.path = Array.from({ length: m + 1 }, (_, i) => at(walkR, a0 + sweep * i / m, H * i / m));
      out.rails = [Array.from({ length: m + 1 }, (_, i) => at(R - 2, a0 + (end - a0) * i / m, H * i / m))];
      out.size = { w: 2 * R, h: 2 * R };
      out.pole = true;
      /* otvor u ploči prati stepenike; preostali isečak je podest na kom se silazi */
      const arc = Math.max(12, Math.ceil(sweep / 0.2));
      out.hole = [P(0, 0), ...Array.from({ length: arc + 1 }, (_, i) => at(R, a0 + sweep * i / arc))];
    }
    if (s.mirror) {
      const flip = q => { q.x = -q.x; };
      const seen = new Set();
      for (const list of [out.outline, out.hole || [], out.path, ...out.rails, ...out.pieces.map(p => p.poly)]) for (const q of list) if (!seen.has(q)) { seen.add(q); flip(q); }
    }
    return out;
  }

  /* Isti oblik u koordinatama crteža. */
  function geometry(project, s) {
    const out = shape(s, height(project));
    const a = s.rot * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
    const turn = q => ({ x: s.x + q.x * c - q.y * sn, y: s.y + q.x * sn + q.y * c, z: q.z });
    out.outline = out.outline.map(turn);
    /* hole: otvor u ploči i površina po kojoj se hoda po stepeništu */
    out.hole = out.hole ? out.hole.map(turn) : out.outline;
    out.path = out.path.map(turn);
    out.rails = out.rails.map(l => l.map(turn));
    out.pieces = out.pieces.map(p => ({ poly: p.poly.map(turn), z: p.z, kind: p.kind }));
    out.center = { x: s.x, y: s.y };
    out.H = height(project);
    return out;
  }

  const list = (project, i) => (project.floors[i] && project.floors[i].stairs) || [];
  const connects = (project, i) => i >= 0 && i + 1 < project.floors.length;
  /* Otvori u ploči iznad etaže i. */
  const openings = (project, i) => (connects(project, i) ? list(project, i).map(s => geometry(project, s).hole) : []);

  const near = (floor, p, reach) => floor && floor.walls.some(w => G.projectOnSegment(p, w.a, w.b).d < w.t / 2 + reach);

  /* Nazivi etaža na kojima zid prolazi preko stepeništa. */
  function blocked(project, i, s) {
    const geo = geometry(project, s), out = [];
    for (const k of connects(project, i) ? [i, i + 1] : [i]) {
      const hit = project.floors[k].walls.some(w => {
        const steps = Math.max(2, Math.ceil(G.dist(w.a, w.b) / 8));
        for (let j = 0; j <= steps; j++) {
          const p = { x: w.a.x + (w.b.x - w.a.x) * j / steps, y: w.a.y + (w.b.y - w.a.y) * j / steps };
          if (G.pointInPolygon(p, geo.outline) && G.distToEdges(p, geo.outline) > 4) return true;
        }
        return false;
      });
      if (hit) out.push(project.floors[k].name);
    }
    return out;
  }

  /* Da li su stepenice udobne: dva visinska koraka i gazište treba da daju oko 63 cm. */
  function comfort(geo) {
    const sum = 2 * geo.r + geo.g;
    const issues = [];
    /* zavojne stepenice su po prirodi strmije i uže, pa za njih važe blaže mere */
    if (geo.pole) {
      if (geo.r > 21.05) issues.push('stepenici su previsoki, dodaj broj stepenika');
      if (geo.g < 20) issues.push('gazište je usko, povećaj širinu kraka');
      return { sum, spiral: true, ok: !issues.length, text: issues.join(', ') };
    }
    if (geo.r > 19.05) issues.push('stepenici su previsoki, dodaj broj stepenika');
    else if (geo.r < 14.5) issues.push('stepenici su vrlo niski, smanji broj stepenika');
    if (geo.g < 24.5) issues.push('gazište je usko');
    if (!issues.length && (sum < 58 || sum > 67)) issues.push(sum < 58 ? 'gazište može biti dublje' : 'gazište je duboko za ovu visinu');
    return { sum, ok: !issues.length, text: issues.join(', ') };
  }

  /* Menja oblik, širinu ili ugao tako da ivica koja je bila uza zid i dalje bude uz njega. */
  function reshape(project, i, s, patch) {
    const floor = project.floors[i];
    const before = G.bounds(geometry(project, s).outline);
    const flush = (axis, edge) => floor.walls.some(w => {
      const along = axis === 'x' ? 'y' : 'x';
      if (Math.abs(w.a[axis] - w.b[axis]) > 0.5) return false;
      if (Math.max(w.a[along], w.b[along]) <= before[along + '1'] || Math.min(w.a[along], w.b[along]) >= before[along + '2']) return false;
      const face = w.a[axis] + (edge === 1 ? 1 : -1) * w.t / 2;
      return Math.abs(face - before[axis + edge]) < 1.5;
    });
    const held = {};
    for (const axis of ['x', 'y']) held[axis] = [flush(axis, 1), flush(axis, 2)];
    Object.assign(s, patch);
    const after = G.bounds(geometry(project, s).outline);
    for (const axis of ['x', 'y']) {
      const [low, high] = held[axis];
      if (low !== high) s[axis] += low ? before[axis + 1] - after[axis + 1] : before[axis + 2] - after[axis + 2];
    }
  }

  /* ---------- 2D ---------- */
  const trace = (c, pts) => { c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p.x, p.y)); };

  /* role: 'up' (na etaži sa koje se penje), 'down' (otvor na gornjoj), 'none' (nema etaže iznad) */
  function draw(c, geo, o) {
    const down = o.role === 'down', px = o.px;
    c.save();
    c.lineJoin = 'round'; c.lineCap = 'butt';
    trace(c, geo.outline); c.closePath();
    c.fillStyle = down ? 'rgba(214,222,230,0.92)' : 'rgba(250,247,240,0.95)'; c.fill();
    c.strokeStyle = down ? '#6d7b87' : '#4a5560'; c.lineWidth = Math.max(1, px(1));
    for (const piece of geo.pieces) { trace(c, piece.poly); c.closePath(); c.stroke(); }
    trace(c, geo.outline); c.closePath();
    c.lineWidth = Math.max(2, px(1.8));
    if (down) c.setLineDash([px(7), px(4)]);
    if (o.role === 'none') c.strokeStyle = '#d9480f';
    if (o.selected) { c.strokeStyle = '#0f8b7e'; c.lineWidth = Math.max(3, px(2.6)); }
    c.stroke(); c.setLineDash([]);
    /* strelica od početka ka kraju kretanja */
    const path = down ? geo.path.slice().reverse() : geo.path;
    const from = path[0], to = path[path.length - 1], prev = path[path.length - 2];
    c.strokeStyle = c.fillStyle = down ? '#1c5f99' : '#a8460d';
    c.lineWidth = Math.max(1.5, px(1.5));
    trace(c, path); c.stroke();
    c.beginPath(); c.arc(from.x, from.y, Math.max(4, px(3.5)), 0, 7); c.fill();
    const a = Math.atan2(to.y - prev.y, to.x - prev.x), head = Math.max(12, px(10));
    c.beginPath(); c.moveTo(to.x, to.y);
    c.lineTo(to.x - Math.cos(a - 0.45) * head, to.y - Math.sin(a - 0.45) * head);
    c.lineTo(to.x - Math.cos(a + 0.45) * head, to.y - Math.sin(a + 0.45) * head);
    c.closePath(); c.fill();
    c.restore();
  }
  /* mesto natpisa: pri početku linije hoda */
  function labelPoint(geo, down) {
    const path = down ? geo.path.slice().reverse() : geo.path;
    let left = 55;
    for (let i = 1; i < path.length; i++) {
      const L = G.dist(path[i - 1], path[i]);
      if (L >= left) return { x: path[i - 1].x + (path[i].x - path[i - 1].x) * left / L, y: path[i - 1].y + (path[i].y - path[i - 1].y) * left / L };
      left -= L;
    }
    return path[0];
  }

  /* ---------- količine ---------- */
  /* Deo površine sobe (cm²) koji odnose otvori za stepenište. */
  function cut(poly, holes) {
    if (!holes.length) return 0;
    return Math.max(0, Math.abs(G.area(poly)) - G.subtract(poly, holes).reduce((sum, q) => sum + Math.abs(G.area(q)), 0));
  }
  /* Delovi zida (u cm od početka zida) koji prolaze kroz prostor stepeništa na etaži i
     (stepenice na etaži ili otvor ploče iznad donjih stepenica). */
  function wallCuts(project, i, w, strict) {
    const polys = list(project, i).map(s => geometry(project, s).hole).concat(i > 0 ? openings(project, i - 1) : []);
    const L = G.dist(w.a, w.b), out = [];
    if (!polys.length || L < 1) return out;
    const nx = (w.b.x - w.a.x) / L, ny = (w.b.y - w.a.y) / L;
    const n = Math.max(1, Math.ceil(L / 4));
    let open = null;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, p = { x: w.a.x + (w.b.x - w.a.x) * t, y: w.a.y + (w.b.y - w.a.y) * t };
      /* strogo: obe strane zida moraju biti unutar stepeništa (zid koji samo leži na ivici se ne seče) */
      const inside = q => G.pointInPolygon(p, q) && (!strict || [1, -1].every(sg => G.pointInPolygon({ x: p.x - ny * sg * (w.t / 2 + 1), y: p.y + nx * sg * (w.t / 2 + 1) }, q)));
      if (polys.some(inside)) { if (open == null) open = k; }
      else if (open != null) { out.push([open * L / n, k * L / n]); open = null; }
    }
    if (open != null) out.push([open * L / n, L]);
    return out;
  }
  const wallInside = (project, i, w) => wallCuts(project, i, w).reduce((sum, c) => sum + c[1] - c[0], 0);
  /* Delovi ograde: duž krakova i oko otvora na gornjoj etaži; uza zid ograda nije potrebna. */
  function railParts(project, i, s) {
    const geo = geometry(project, s), lower = project.floors[i], upper = project.floors[i + 1];
    const flights = [], guard = [];
    if (!s.rail) return { geo, flights, guard };
    for (const line of geo.rails) {
      const pts = spread(line, 30);
      for (let k = 1; k < pts.length; k++) {
        const p = pts[k - 1], q = pts[k], z = (p.z + q.z) / 2;
        if (!near(z > geo.H * 0.8 ? upper : lower, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, 9)) flights.push({ p, q, z, last: k === pts.length - 1 });
      }
    }
    geo.outline.forEach((p, k) => {
      if (geo.exit.includes(k)) return;
      const pts = spread([{ x: p.x, y: p.y, z: 0 }, { ...geo.outline[(k + 1) % geo.outline.length], z: 0 }], 28);
      for (let j = 1; j < pts.length; j++) {
        const a = pts[j - 1], c = pts[j];
        if (!near(upper, { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 }, 9)) guard.push({ p: a, q: c });
      }
    });
    return { geo, flights, guard };
  }
  /* dužina ograde u cm: kosi delovi duž krakova i vodoravni oko otvora */
  function railLength(project, i, s) {
    const r = railParts(project, i, s);
    return r.flights.concat(r.guard).reduce((sum, e) => sum + Math.hypot(e.q.x - e.p.x, e.q.y - e.p.y, e.q.z - e.p.z), 0);
  }

  /* ---------- 3D ---------- */
  function beam(b, p, q, half, tall, mat) {
    const L = Math.hypot(q.x - p.x, q.y - p.y);
    if (L < 0.5) return;
    const nx = -(q.y - p.y) / L * half, ny = (q.x - p.x) / L * half;
    const c = (e, s, dz) => [e.x + nx * s, e.y + ny * s, e.z + dz];
    b.quad(c(p, 1, tall), c(q, 1, tall), c(q, -1, tall), c(p, -1, tall), mat);
    b.quad(c(p, 1, 0), c(p, -1, 0), c(q, -1, 0), c(q, 1, 0), mat);
    for (const s of [1, -1]) b.quad(c(p, s, 0), c(q, s, 0), c(q, s, tall), c(p, s, tall), mat);
    for (const e of [p, q]) b.quad(c(e, 1, 0), c(e, -1, 0), c(e, -1, tall), c(e, 1, tall), mat);
  }
  /* tačke duž izlomljene linije na približno jednakim razmacima */
  function spread(line, gap) {
    const out = [line[0]];
    for (let i = 1; i < line.length; i++) {
      const p = line[i - 1], q = line[i], steps = Math.max(1, Math.ceil(G.dist(p, q) / gap));
      for (let j = 1; j <= steps; j++) out.push({ x: p.x + (q.x - p.x) * j / steps, y: p.y + (q.y - p.y) * j / steps, z: p.z + (q.z - p.z) * j / steps });
    }
    return out;
  }
  const posts = (b, p, base, mat) => b.block(p.x, p.y, base, 3.5, 3.5, RAIL, mat);

  /* o: { base: visina poda donje etaže, upperShown: da li se vidi gornja etaža, cut: najveća visina } */
  function build3d(b, project, i, s, o) {
    const geo = geometry(project, s), base = o.base;
    const top = b.texture('wood', s.color, 1, 0), body = b.color('#d9d4ca'), metal = b.color('#4a5056'), wood = b.color(PD.shade(s.color, -0.25));
    const thick = geo.pole ? 6 : geo.r + 7;
    for (const piece of geo.pieces) {
      const z = base + piece.z, low = Math.max(base + 0.6, z - (piece.kind === 'landing' ? geo.r + 14 : thick));
      b.prism(piece.poly, low, z - 3.5, geo.pole ? metal : body, null, geo.pole ? metal : body);
      b.prism(piece.poly, z - 3.5, z + 0.1, wood, top, geo.pole ? null : body);
    }
    if (geo.pole) b.cyl(s.x, s.y, base, base + geo.H + (o.upperShown ? RAIL : 0), POLE, POLE, metal, 14);
    const rails = railParts(project, i, s);
    for (const { p, q, z, last } of rails.flights) {
      if (!o.upperShown && z > o.cut) continue;
      beam(b, { x: p.x, y: p.y, z: base + p.z + RAIL }, { x: q.x, y: q.y, z: base + q.z + RAIL }, 2.6, 4.5, wood);
      posts(b, p, base + p.z, metal);
      if (last) posts(b, q, base + q.z, metal);
    }
    if (!o.upperShown) return;
    /* ograda oko otvora na gornjoj etaži, osim tamo gde se silazi */
    const z = base + geo.H;
    for (const { p, q } of rails.guard) {
      beam(b, { x: p.x, y: p.y, z: z + RAIL }, { x: q.x, y: q.y, z: z + RAIL }, 2.6, 4.5, wood);
      posts(b, p, z, metal);
      posts(b, q, z, metal);
    }
  }

  /* ---------- šetnja ---------- */
  /* Mesto tačke na stepeništu: pređeni put po liniji hoda i visina. hint: prethodni put. */
  function locate(geo, p, hint) {
    let along = 0, best = null;
    for (let i = 1; i < geo.path.length; i++) {
      const a = geo.path[i - 1], c = geo.path[i], L = G.dist(a, c);
      if (L < 0.1) continue;
      const pr = G.projectOnSegment(p, a, c), s = along + pr.t * L;
      const far = hint != null && Math.abs(s - hint) > 140 ? 1e6 : 0;
      if (!best || pr.d + far < best.score) best = { score: pr.d + far, d: pr.d, s, z: a.z + (c.z - a.z) * pr.t, jump: far > 0 };
      along += L;
    }
    best.length = along;
    return best;
  }
  /* Jedan korak šetnje. walker: { floor, on, x, y, z }. Vraća false kada korak nije moguć. */
  function walk(project, walker, to) {
    const H = height(project);
    if (walker.on) {
      const i = walker.on.floor, s = list(project, i).find(q => q.id === walker.on.id);
      if (!s) { walker.on = null; walker.z = 0; return true; }
      const geo = geometry(project, s), here = locate(geo, to, walker.on.s);
      if (G.pointInPolygon(to, geo.hole)) {
        if (here.jump) return false;
        walker.on.s = here.s; walker.z = here.z;
        walker.floor = here.z > H / 2 ? i + 1 : i;
        return true;
      }
      /* sa stepeništa se silazi samo na krajevima */
      const atBottom = walker.on.s < 45, atTop = walker.on.s > here.length - 45;
      if (!atBottom && !atTop) return false;
      walker.floor = atTop ? i + 1 : i;
      walker.on = null; walker.z = 0;
      return true;
    }
    for (const i of [walker.floor, walker.floor - 1]) {
      if (!connects(project, i)) continue;
      for (const s of list(project, i)) {
        const geo = geometry(project, s);
        if (!G.pointInPolygon(to, geo.hole)) continue;
        const up = i === walker.floor;
        const here = locate(geo, to, null);
        /* ispod visokog dela stepeništa (ispod gazišta ima dovoljno visine) može da se prođe, npr. do vrata ispod stepenica */
        if (up && here.z - 22 >= 195) return true;
        /* penje se sa donjeg kraja, silazi sa gornjeg */
        if (up ? here.z > H * 0.22 : here.z < H * 0.78) return false;
        walker.on = { floor: i, id: s.id, s: here.s };
        walker.z = here.z;
        return true;
      }
    }
    return true;
  }

  return { wallCuts, wallInside, TYPES, RAIL, height, autoSteps, create, sanitize, shape, geometry, list, connects, openings, blocked, comfort, reshape, cut, railLength, draw, labelPoint, build3d, locate, walk };
})();
