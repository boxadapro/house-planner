/* Tačna dužina i ugao pojedinačnog zida. Menja se samo zid koji se uređuje, od svog fiksnog kraja. */
window.PD = window.PD || {};

PD.walls = (function () {
  const G = PD.geo;
  const TOUCH = 2;
  const other = end => (end === 'a' ? 'b' : 'a');
  const unit = (p, q) => { const L = G.dist(p, q) || 1; return { x: (q.x - p.x) / L, y: (q.y - p.y) / L }; };

  /* Zidovi koji dodiruju tačku (kraj ili sredina zida). */
  const touching = (floor, point, skip) => floor.walls.filter(w => w !== skip && G.projectOnSegment(point, w.a, w.b).d < TOUCH);

  /* Fiksni kraj: onaj kojim je zid vezan za ostatak crteža; ako su oba ili nijedan, početak zida. */
  function anchorOf(floor, wall, forced) {
    if (forced === 'a' || forced === 'b') return forced;
    const a = touching(floor, wall.a, wall).length, b = touching(floor, wall.b, wall).length;
    return b && !a ? 'b' : 'a';
  }

  /* Kako korisnik vidi kraj zida: levi, desni, gornji ili donji. */
  function endName(wall, end) {
    const p = wall[end], q = wall[other(end)];
    if (Math.abs(p.x - q.x) >= Math.abs(p.y - q.y)) return p.x < q.x ? 'levi' : 'desni';
    return p.y < q.y ? 'gornji' : 'donji';
  }
  const SIDES = ['desno', 'dole desno', 'dole', 'dole levo', 'levo', 'gore levo', 'gore', 'gore desno'];
  const sideName = d => SIDES[((Math.round(Math.atan2(d.y, d.x) / (Math.PI / 4)) % 8) + 8) % 8];

  /* Zidovi od kojih se meri ugao u tački spoja: pravac svakog od te tačke ka njegovom drugom kraju. */
  function references(floor, point, skip) {
    const out = [];
    for (const w of touching(floor, point, skip)) {
      const ends = G.dist(point, w.a) < TOUCH ? [['b', w.b]] : G.dist(point, w.b) < TOUCH ? [['a', w.a]] : [['a', w.a], ['b', w.b]];
      for (const [end, far] of ends) {
        const d = unit(point, far), length = G.dist(point, far);
        if (length < 1) continue;
        out.push({ key: w.id + ':' + end, wall: w, x: d.x, y: d.y, length, name: `zid ${sideName(d)}, ${PD.render.fmt(length / 100)} m` });
      }
    }
    return out;
  }
  /* Kada ugao nema prema čemu da se meri, meri se od vodoravne linije. */
  const HORIZONTAL = { key: '', wall: null, x: 1, y: 0, name: 'vodoravna linija' };

  /* Ugao između referentnog zida i pravca d (0-180) i strana na koju pravac ide. */
  function measure(ref, d) {
    const cross = ref.x * d.y - ref.y * d.x, dot = ref.x * d.x + ref.y * d.y;
    if (!ref.wall) return { deg: ((Math.atan2(-d.y, d.x) * 180 / Math.PI) + 360) % 360, side: 1 };
    return { deg: Math.abs(Math.atan2(cross, dot)) * 180 / Math.PI, side: cross < -1e-6 ? -1 : 1 };
  }
  function direction(ref, deg, side) {
    if (!ref.wall) { const a = -deg * Math.PI / 180; return { x: Math.cos(a), y: Math.sin(a) }; }
    const a = side * deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return { x: ref.x * c - ref.y * s, y: ref.x * s + ref.y * c };
  }
  const clean = v => Math.round(v * 1000) / 1000;

  /* Zid od koga se meri ako korisnik nije izabrao drugi: onaj na koji se najpravije nastavlja. */
  function pickReference(refs, d, key) {
    if (!refs.length) return HORIZONTAL;
    const chosen = refs.find(r => r.key === key);
    if (chosen) return chosen;
    return refs.reduce((a, b) => (measure(b, d).deg > measure(a, d).deg + 0.5 ? b : a));
  }

  /* Pomera krajeve zidova; vrata i prozori na rastegnutim zidovima ostaju na svom mestu. */
  function stretch(floor, wall, fixed, to) {
    const moving = other(fixed), from = { ...wall[moving] };
    const ux = unit(wall[fixed], from);
    /* pomera se ceo kraj: i poprečni zidovi koji su spojeni na njega */
    const pts = [from], cross = [];
    for (let again = true; again;) {
      again = false;
      for (const w of floor.walls) {
        if (w === wall || cross.includes(w)) continue;
        const d = unit(w.a, w.b);
        if (Math.abs(d.x * ux.x + d.y * ux.y) > 0.05) continue;
        if (pts.some(p => G.projectOnSegment(p, w.a, w.b).d < TOUCH)) { cross.push(w); pts.push({ ...w.a }, { ...w.b }); again = true; }
      }
    }
    const targets = [];
    for (const w of floor.walls) for (const end of ['a', 'b']) {
      const q = w[end];
      if (w === wall) continue;
      if (pts.some(p => G.dist(p, q) < TOUCH) || cross.some(c => G.projectOnSegment(q, c.a, c.b).d < TOUCH)) targets.push([w, end]);
    }
    const keep = floor.openings.filter(op => op.wall !== wall.id).map(op => {
      const w = floor.walls.find(x => x.id === op.wall), d = unit(w.a, w.b);
      return { op, w, at: { x: w.a.x + d.x * op.pos, y: w.a.y + d.y * op.pos } };
    });
    const dx = to.x - from.x, dy = to.y - from.y;
    for (const [w, end] of targets) w[end] = { x: w[end].x + dx, y: w[end].y + dy };
    for (const k of keep) {
      const d = unit(k.w.a, k.w.b);
      k.op.pos = (k.at.x - k.w.a.x) * d.x + (k.at.y - k.w.a.y) * d.y;
    }
  }

  /* Zajednički deo izmene dužine i ugla: nova tačka pokretnog kraja.
     o: { anchor, follow }. Vraća šta treba javiti korisniku. */
  function moveEnd(floor, wall, to, o = {}) {
    const fixed = anchorOf(floor, wall, o.anchor), moving = other(fixed);
    const old = { ...wall[moving] }, oldLength = G.dist(wall.a, wall.b);
    const joined = floor.walls.filter(w => w !== wall && (G.projectOnSegment(old, w.a, w.b).d < TOUCH ||
      [w.a, w.b].some(p => { const pr = G.projectOnSegment(p, wall.a, wall.b); return pr.d < TOUCH && pr.t > 0.001; })));
    const ops = floor.openings.filter(op => op.wall === wall.id);
    /* vrata i prozori ostaju na istoj udaljenosti od fiksnog kraja */
    const from = ops.map(op => (fixed === 'a' ? op.pos : oldLength - op.pos));
    if (o.follow) stretch(floor, wall, fixed, to);
    delete wall.run; /* ručno izmenjen zid je od sada samostalan */
    wall[moving] = { x: clean(to.x), y: clean(to.y) };
    const L = G.dist(wall.a, wall.b);
    let squeezed = 0;
    ops.forEach((op, i) => {
      const d = Math.max(op.w / 2, Math.min(L - op.w / 2, from[i]));
      if (Math.abs(d - from[i]) > 0.5 || op.w > L + 0.5) squeezed++;
      op.w = Math.min(op.w, Math.max(20, L));
      op.pos = fixed === 'a' ? d : L - d;
    });
    PD.model.invalidate();
    PD.model.clampOpenings(floor);
    const detached = !o.follow && joined.some(w => G.projectOnSegment(wall[moving], w.a, w.b).d >= TOUCH &&
      ![w.a, w.b].some(p => G.projectOnSegment(p, wall.a, wall.b).d < TOUCH));
    return { fixed, detached, squeezed };
  }

  function setLength(floor, wall, length, o = {}) {
    const fixed = anchorOf(floor, wall, o.anchor);
    const d = unit(wall[fixed], wall[other(fixed)]);
    return moveEnd(floor, wall, { x: wall[fixed].x + d.x * length, y: wall[fixed].y + d.y * length }, Object.assign({}, o, { anchor: fixed }));
  }

  /* Okreće zid oko fiksnog kraja tako da sa referentnim zidom zaklapa zadati ugao; dužina ostaje. */
  function setAngle(floor, wall, ref, deg, side, o = {}) {
    const fixed = anchorOf(floor, wall, o.anchor), L = G.dist(wall.a, wall.b), d = direction(ref, deg, side);
    return moveEnd(floor, wall, { x: wall[fixed].x + d.x * L, y: wall[fixed].y + d.y * L }, Object.assign({}, o, { anchor: fixed }));
  }

  /* Podaci o uglu postojećeg zida na njegovom fiksnom kraju. */
  function angleInfo(floor, wall, anchor, key) {
    const fixed = anchorOf(floor, wall, anchor);
    const d = unit(wall[fixed], wall[other(fixed)]);
    const refs = references(floor, wall[fixed], wall);
    const ref = pickReference(refs, d, key);
    return Object.assign({ fixed, moving: other(fixed), at: wall[fixed], d, refs, ref }, measure(ref, d));
  }

  /* Prozor preko dva sprata: otvor sa jednog sprata nastavlja se u zid iznad ili ispod, ako se tamo zid poklapa. */
  function matchOn(project, i, op, j) {
    const from = project.floors[i], to = project.floors[j];
    const w = from && from.walls.find(x => x.id === op.wall);
    if (!w || !to) return null;
    const L = G.dist(w.a, w.b) || 1, ux = (w.b.x - w.a.x) / L, uy = (w.b.y - w.a.y) / L;
    const c = { x: w.a.x + ux * op.pos, y: w.a.y + uy * op.pos };
    for (const v of to.walls) {
      const l = G.dist(v.a, v.b) || 1;
      if (Math.abs(ux * (v.b.y - v.a.y) / l - uy * (v.b.x - v.a.x) / l) > 0.1) continue;
      const pr = G.projectOnSegment(c, v.a, v.b);
      if (pr.d > Math.max(v.t, w.t) / 2 + 3 || pr.t * l - op.w / 2 < -2 || pr.t * l + op.w / 2 > l + 2) continue;
      return { wall: v.id, pos: pr.t * l };
    }
    return null;
  }
  const spanDir = (project, i, op) => (!op.span ? 0 : matchOn(project, i, op, i + 1) ? 1 : matchOn(project, i, op, i - 1) ? -1 : 0);
  /* apsolutna visina (od zemlje) donje i gornje ivice otvora */
  function openingRange(project, i, op) {
    const X = PD.ext, def = PD.OPENINGS[op.type], H = project.house.wallH, base = X.floorBase(project, i);
    const sill = op.sill != null ? op.sill : def.sill, hgt = op.hgt != null ? op.hgt : def.hgt, dir = spanDir(project, i, op), ext = op.ext != null ? op.ext : 150;
    if (dir > 0) return [base + sill, Math.min(base + H + X.SLAB + ext, base + 2 * H + X.SLAB)];
    if (dir < 0) return [Math.max(base - X.SLAB - ext, base - X.SLAB - H), base + sill + hgt];
    return [base + sill, base + sill + hgt];
  }
  /* Otvori koji dolaze sa susednih spratova (nemaju svoj zapis na ovom spratu). */
  function spans(project, i) {
    const out = [];
    for (const j of [i - 1, i + 1]) {
      const from = project.floors[j];
      if (!from) continue;
      for (const op of from.openings) {
        if (!op.span || spanDir(project, j, op) !== i - j) continue;
        const m = matchOn(project, j, op, i), r = openingRange(project, j, op);
        out.push({ id: op.id, type: op.type, wall: m.wall, pos: m.pos, w: op.w, virtual: true, from: j, zA: r[0], zB: r[1], hinge: false, side: false });
      }
    }
    return out;
  }

  /* Slobodan prostor (bez ploče) ispred prozora preko dva sprata, između etaže i i i+1. */
  function voids(project, i) {
    const out = [];
    [[i, 1], [i + 1, -1]].forEach(([j, dir]) => {
      const f = project.floors[j];
      if (!f || !project.floors[i + 1]) return;
      for (const op of f.openings) {
        if (!op.span || spanDir(project, j, op) !== dir || !(op.depth == null ? 120 : op.depth)) continue;
        const w = f.walls.find(x => x.id === op.wall), L = G.dist(w.a, w.b) || 1, ux = (w.b.x - w.a.x) / L, uy = (w.b.y - w.a.y) / L;
        const d = (op.depth == null ? 120 : op.depth) + w.t / 2, c = { x: w.a.x + ux * op.pos, y: w.a.y + uy * op.pos }, hw = op.w / 2;
        const P = (u, v) => ({ x: c.x + ux * u - uy * v, y: c.y + uy * u + ux * v });
        out.push([P(-hw, -d), P(hw, -d), P(hw, d), P(-hw, d)]);
      }
    });
    return out;
  }

  return { voids, matchOn, spanDir, openingRange, spans, touching, anchorOf, endName, references, measure, direction, pickReference, angleInfo, setLength, setAngle, other, HORIZONTAL };
})();
