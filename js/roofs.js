/* Delovi krova: pravougaoni krov koji se crta gde treba (nad garažom, tremom, terasom, parkingom),
   izbor krova nad tremom i terasom, i uklapanje tih delova sa glavnim krovom kuće. */
window.PD = window.PD || {};

PD.roofs = (function () {
  const G = PD.geo;

  /* vrste koje deo krova može da ima, redom kojim se nude */
  const TYPES = {
    jednovodni: 'Jednovodni (kosi)', dvovodni: 'Dvovodni', cetvorovodni: 'Četvorovodni', ravan: 'Ravan (šljunak)', zeleni: 'Ravan zeleni krov',
    prohodni: 'Ravan - terasa sa ogradom', pergola: 'Pergola (drvene grede)', staklo: 'Staklena nadstrešnica', sator: 'Šatorasti (piramida)',
    asimetricni: 'Dvovodni asimetrični', poluvalm: 'Poluvalmovani', lomljeni: 'Lomljeni (ambarski)', mansardni: 'Mansardni', leptir: 'Leptir krov',
  };
  const GABLES = { fasada: 'Kao fasada', drvo: 'Drvene daske', bez: 'Otvoreno' };
  const FALL = { dole: ['x', false], gore: ['x', true], desno: ['y', false], levo: ['y', true] };
  const FALL_NAMES = { dole: 'Dole na crtežu', gore: 'Gore na crtežu', desno: 'Desno', levo: 'Levo' };
  const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]]; /* gore, desno, dole, levo (u sopstvenim koordinatama) */
  const OPEN = { pergola: true, staklo: true }; /* bez neprozirnog pokrivača */

  const PO = () => PD.porch;
  const X = () => PD.ext;
  const has = (list, key) => Object.prototype.hasOwnProperty.call(list, key);
  const num = (v, d, min, max) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.max(min, Math.min(max, +v)) : d);
  const tenth = v => Math.round(v * 10) / 10;

  function sanitize(list) {
    return list.filter(s => s && typeof s === 'object').slice(0, 100).map(s => ({
      id: (typeof s.id === 'string' && s.id.slice(0, 40)) || PD.model.uid(),
      x: num(s.x, 0, -1e6, 1e6), y: num(s.y, 0, -1e6, 1e6), w: num(s.w, 300, 60, 5000), h: num(s.h, 300, 60, 5000), rot: num(s.rot, 0, -360, 360),
      type: has(TYPES, s.type) ? s.type : 'ravan', pitch: num(s.pitch, 15, 3, 55), over: num(s.over, 30, 0, 200),
      ridge: ['auto', 'x', 'y'].includes(s.ridge) ? s.ridge : 'auto', flip: !!s.flip,
      cover: has(X().COVERS, s.cover) ? s.cover : '', color: /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : '',
      eave: s.eave ? num(s.eave, 0, 150, 1500) : 0, gable: has(GABLES, s.gable) ? s.gable : 'fasada',
      deck: typeof s.deck === 'string' ? s.deck.slice(0, 40) : '', name: typeof s.name === 'string' ? s.name.slice(0, 40) : '',
    }));
  }

  const list = (project, i) => (project.floors[i] && project.floors[i].roofs) || [];
  const all = project => project.floors.flatMap((f, i) => list(project, i).map(s => ({ s, i })));
  const outline = s => PO().outline(s);
  const topFloor = project => project.floors.reduce((n, f, i) => (f.walls.length ? i : n), -1);
  const outlinesOf = (project, i) => (project.floors[i] && project.floors[i].walls.length ? PD.model.analysis(project.floors[i]).outlines : []);
  const indoors = (project, i, p) => outlinesOf(project, i).some(o => G.pointInPolygon(p, o));

  function find(project, id) {
    return all(project).find(e => e.s.id === id) || null;
  }
  const linked = (project, i, deck) => list(project, i).find(s => s.deck === deck.id) || null;

  /* Koje stranice pravougaonika su naslonjene na zgradu (sa spoljne strane stranice je unutrašnjost). */
  function attachedSides(project, i, s) {
    return SIDES.map(([a, b]) => {
      let same = 0, above = 0;
      for (let j = 0; j < 7; j++) {
        const t = (j + 0.5) / 7 - 0.5;
        const p = PO().world(s, a ? a * (s.w / 2 + 35) : t * s.w, b ? b * (s.h / 2 + 35) : t * s.h);
        if (indoors(project, i + 1, p)) above++;
        else if (indoors(project, i, p)) same++;
      }
      return above >= 4 ? 'iznad' : same + above >= 4 ? 'uz' : '';
    });
  }
  /* Koliko ivica dela krova ulazi u etažu iznad (npr. krov garaže prepisan preko zida kuće):
     taj deo se odseca da krov ne bi ušao u sobe na spratu. */
  function penetration(project, i, s, a, b) {
    const hw = s.w / 2, hh = s.h / 2, top = topFloor(project);
    if (i >= top) return 0;
    let depth = 0;
    for (let d = 4; d <= (a ? s.w : s.h) / 2; d += 4) {
      let inside = 0;
      for (let j = 0; j < 7; j++) {
        const t = (j + 0.5) / 7 - 0.5;
        const p = PO().world(s, a ? a * (hw - d) : t * s.w, b ? b * (hh - d) : t * s.h);
        for (let k = i + 1; k <= top; k++) if (indoors(project, k, p)) { inside++; break; }
      }
      if (inside < 4) break;
      depth = d;
    }
    return depth ? depth + 4 : 0;
  }
  /* da li deo krova leži nad zidovima svoje etaže */
  const overWalls = (project, i, s) => indoors(project, i, { x: s.x, y: s.y });

  const rise = s => (s.type === 'jednovodni' ? (s.ridge === 'y' ? s.w : s.ridge === 'x' ? s.h : Math.min(s.w, s.h)) * Math.tan(s.pitch * Math.PI / 180) : 0);

  /* Visina donje ivice krova iznad poda etaže. */
  function eave(project, i, s) {
    if (s.eave) return s.eave;
    const H = project.house.wallH;
    /* na nižoj etaži kosina leži na ploči koja pokriva njene zidove */
    if (overWalls(project, i, s)) return i < topFloor(project) && !OPEN[s.type] && !X().isFlat(s.type) ? H + X().SLAB : H;
    const sides = attachedSides(project, i, s);
    if (sides.includes('uz') && !sides.includes('iznad')) {
      /* uz prizemni zid: kosina se spušta od zida, da ne probije glavni krov */
      if (s.type === 'jednovodni') return Math.round(Math.max(215, Math.min(H - 20, H - rise(s) - 10)));
      return H - PO().CANOPY;
    }
    return H;
  }

  /* smer u kom pada voda kod jednovodnog krova */
  const fallOf = s => {
    const ridge = s.ridge === 'auto' ? (s.w >= s.h ? 'x' : 'y') : s.ridge;
    return Object.keys(FALL).find(k => FALL[k][0] === ridge && FALL[k][1] === s.flip);
  };
  function setFall(s, dir) {
    if (!FALL[dir]) return;
    s.ridge = FALL[dir][0]; s.flip = FALL[dir][1];
  }

  /* ---------- novi deo krova ---------- */
  /* Etaža kojoj pripada deo krova nacrtan sa središtem u tački p: najviša sa zidovima ili terasom na tom mestu. */
  function floorFor(project, p) {
    for (let i = project.floors.length - 1; i >= 0; i--) {
      if (indoors(project, i, p) || PO().decks(project, i).some(d => G.pointInPolygon(p, PO().outline(d)))) return i;
    }
    return 0;
  }

  /* Podešava vrstu, nagib i prepust prema tome gde deo krova stoji. */
  function suggest(project, i, s) {
    const house = project.house, over = overWalls(project, i, s), sides = attachedSides(project, i, s);
    const lean = sides.includes('iznad') ? sides.indexOf('iznad') : sides.indexOf('uz');
    const flatHouse = X().isFlat(house.roof);
    if (flatHouse && over) s.type = house.roof;
    else if (lean >= 0) s.type = 'jednovodni';
    else if (over) s.type = has(TYPES, house.roof) ? house.roof : 'dvovodni';
    else s.type = flatHouse ? 'ravan' : 'dvovodni';
    s.over = over ? Math.min(house.overhang, 40) : 30;
    s.gable = over ? 'fasada' : 'drvo';
    s.pitch = house.pitch;
    if (s.type === 'jednovodni') {
      /* voda pada od zgrade */
      setFall(s, lean >= 0 ? ['dole', 'levo', 'gore', 'desno'][lean] : s.w >= s.h ? 'dole' : 'desno');
      const span = s.ridge === 'x' ? s.h : s.w;
      s.pitch = Math.round(Math.max(5, Math.min(15, Math.atan((over ? 90 : 60) / span) * 180 / Math.PI)));
    } else if (lean >= 0) s.ridge = lean % 2 === 0 ? 'y' : 'x';
    return s;
  }

  function create(project, i, rect, patch) {
    const s = suggest(project, i, Object.assign({ id: PD.model.uid(), rot: 0, ridge: 'auto', flip: false, cover: '', color: '', eave: 0, deck: '', name: '' }, rect));
    return Object.assign(s, patch);
  }

  function add(project, i, s) {
    const floor = project.floors[i];
    (floor.roofs || (floor.roofs = [])).push(s);
    return s;
  }

  function title(project, i, s) {
    if (s.name) return s.name;
    if (s.deck) return `Krov nad ${PO().isPorch(project, i) ? 'tremom' : 'terasom'}`;
    const n = all(project).filter(e => !e.s.deck && !e.s.name).findIndex(e => e.s === s) + 1;
    return `Deo krova ${n || ''}`.trim();
  }

  /* ---------- stubovi pod krovom ---------- */
  const tagOf = s => 'r:' + (s.deck || s.id);
  const postsOf = (project, i, tag) => PO().columns(project, i).filter(c => c.auto === tag);

  /* Stubovi na slobodnim uglovima i ivicama pravougaonika na etaži i. Vraća broj dodatih. */
  function placePosts(project, i, rect, tag, style) {
    const floor = project.floors[i];
    const old = postsOf(project, i, tag);
    const look = old[0] || style || PO().newColumn('cetvrtast', 0, 0, { w: 14, d: 14, mat: 'drvo', color: PO().MATERIALS.drvo.color });
    const rest = PO().columns(project, i).filter(c => c.auto !== tag);
    const spec = { x: rect.x, y: rect.y, w: rect.w, h: rect.h, rot: rect.rot, span: rect.span || PO().SPAN };
    const made = PO().layout(project, i, spec, look, i)
      .filter(p => !rest.some(c => G.dist(c, p) < PO().half(c) + PO().half(look) + 25))
      .map(p => Object.assign(PO().newColumn(look.shape, p.x, p.y, PO().copyStyle(look)), { auto: tag, rot: ((rect.rot % 90) + 90) % 90 }));
    floor.columns = rest.concat(made);
    return made.length;
  }
  function dropPosts(project, i, tag) {
    const floor = project.floors[i];
    if (floor.columns) floor.columns = floor.columns.filter(c => c.auto !== tag);
  }

  /* Visina stuba koji drži deo krova (null: ne stoji pod delom krova). */
  function columnTop(project, i, c) {
    if (!list(project, i).length || indoors(project, i, c)) return null;
    const own = list(project, i).find(s => c.auto === tagOf(s));
    const s = own || list(project, i).slice().reverse().find(q => G.pointInPolygon(c, outline(q)));
    return s ? eave(project, i, s) - (s.type === 'pergola' ? 14 : 0) : null;
  }

  /* Pomeranje i promena mera dela krova: njegovi stubovi ga prate. */
  function change(project, i, s, patch) {
    const own = postsOf(project, i, tagOf(s)).map(c => ({ c, at: PO().local(s, c) }));
    const was = { w: s.w, h: s.h, rot: s.rot };
    Object.assign(s, patch);
    if (['x', 'y', 'w', 'h', 'rot'].every(k => patch[k] === undefined)) return;
    for (const { c, at } of own) {
      const r = PO().half(c), sx = was.w / 2 - r > 1 ? Math.max(0, s.w / 2 - r) / (was.w / 2 - r) : 1, sy = was.h / 2 - r > 1 ? Math.max(0, s.h / 2 - r) / (was.h / 2 - r) : 1;
      const p = PO().world(s, at.x * sx, at.y * sy);
      c.x = Math.round(p.x * 100) / 100; c.y = Math.round(p.y * 100) / 100;
      c.rot = (c.rot + s.rot - was.rot + 360) % 360;
    }
  }

  /* Briše deo krova i stubove koje je dobio. Vraća broj obrisanih stubova. */
  function remove(project, i, s) {
    const n = postsOf(project, i, tagOf(s)).length;
    dropPosts(project, i, tagOf(s));
    const floor = project.floors[i];
    floor.roofs = list(project, i).filter(q => q !== s);
    return n;
  }

  /* ---------- krov nad tremom i terasom ---------- */
  const DECK_COVERS = { nema: 'Bez krova', nadstresnica: 'Ravna nadstrešnica', poseban: 'Poseban krov (kosi, pergola, staklo…)', glavni: 'Produžen glavni krov kuće' };
  /* glavni krov može da pređe samo preko trema ili terase na najvišoj etaži kuće */
  const canMain = (project, i) => project.type === 'kuca' && project.house.roof !== 'nema' && i === topFloor(project);

  function deckCover(project, i, deck) {
    if (linked(project, i, deck)) return 'poseban';
    if (deck.main) return canMain(project, i) ? 'glavni' : 'nema';
    return deck.roof && project.type === 'kuca' ? 'nadstresnica' : 'nema';
  }

  /* Postavlja izbor krova; vraća broj dodatih stubova. */
  function setDeckCover(project, i, deck, value, style) {
    if (!has(DECK_COVERS, value) || value === deckCover(project, i, deck)) return 0;
    const old = linked(project, i, deck);
    if (old) project.floors[i].roofs = list(project, i).filter(s => s !== old);
    deck.roof = value === 'nadstresnica';
    if (value === 'glavni') deck.main = true; else delete deck.main;
    if (value === 'nema') { dropPosts(project, i, 'r:' + deck.id); return 0; }
    if (value === 'poseban') add(project, i, create(project, i, { x: deck.x, y: deck.y, w: deck.w, h: deck.h, rot: deck.rot }, { deck: deck.id }));
    /* porch ima svoje stubove: ako ih već ima, ne dodaju se novi */
    if (PO().isPorch(project, i) && PO().tagged(project, i, deck).some(c => c.auto === deck.id)) return 0;
    return placePosts(project, i, deck, 'r:' + deck.id, style);
  }

  /* ---------- pravougaonici koje delovi i glavni krov zajedno pokrivaju ---------- */
  const uniq = (values, tol = 1.5) => values.sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1] > tol);
  const snapTo = (v, marks, tol) => marks.reduce((best, m) => (Math.abs(m - v) <= tol && (best === null || Math.abs(m - v) < Math.abs(best - v)) ? m : best), null);
  /* temena dodatog pravougaonika se privlače uz linije obrisa, da ne ostanu uske trake */
  function snapped(poly, base, tol = 30) {
    const xs = base.flat().map(p => p.x), ys = base.flat().map(p => p.y);
    return poly.map(p => {
      const x = snapTo(p.x, xs, tol), y = snapTo(p.y, ys, tol);
      return { x: x === null ? p.x : x, y: y === null ? p.y : y };
    });
  }
  /* mreža nad svim temenima i funkcija koja kaže da li je polje pokriveno */
  function grid(include, exclude) {
    const polys = include.concat(exclude);
    const xs = uniq(polys.flat().map(p => p.x)), ys = uniq(polys.flat().map(p => p.y));
    const nx = xs.length - 1, ny = ys.length - 1, on = [];
    for (let i = 0; i < nx; i++) {
      on.push([]);
      for (let j = 0; j < ny; j++) {
        const p = { x: (xs[i] + xs[i + 1]) / 2, y: (ys[j] + ys[j + 1]) / 2 };
        on[i].push(include.some(q => G.pointInPolygon(p, q)) && !exclude.some(q => G.pointInPolygon(p, q)));
      }
    }
    return { xs, ys, on, inside: (i, j) => i >= 0 && j >= 0 && i < nx && j < ny && on[i][j] };
  }
  /* Spoljne konture pokrivenih polja (rupe se preskaču). */
  function trace(g) {
    const from = new Map(), key = (i, j) => i + ',' + j;
    const edge = (a, b) => { const k = key(...a); if (!from.has(k)) from.set(k, []); from.get(k).push({ a, b, used: false }); };
    for (let i = 0; i < g.xs.length - 1; i++) for (let j = 0; j < g.ys.length - 1; j++) {
      if (!g.inside(i, j)) continue;
      if (!g.inside(i, j - 1)) edge([i, j], [i + 1, j]);
      if (!g.inside(i + 1, j)) edge([i + 1, j], [i + 1, j + 1]);
      if (!g.inside(i, j + 1)) edge([i + 1, j + 1], [i, j + 1]);
      if (!g.inside(i - 1, j)) edge([i, j + 1], [i, j]);
    }
    const loops = [];
    for (const edges of from.values()) for (const first of edges) {
      if (first.used) continue;
      const pts = [];
      let e = first;
      while (e && !e.used) {
        e.used = true;
        pts.push({ x: g.xs[e.a[0]], y: g.ys[e.a[1]] });
        const dx = Math.sign(e.b[0] - e.a[0]), dy = Math.sign(e.b[1] - e.a[1]);
        const next = (from.get(key(...e.b)) || []).filter(q => !q.used);
        /* u dodirnoj tački dva polja skreće se udesno, da konture ostanu odvojene */
        const turn = (x, y) => next.find(q => Math.sign(q.b[0] - q.a[0]) === x && Math.sign(q.b[1] - q.a[1]) === y);
        e = turn(-dy, dx) || turn(dx, dy) || turn(dy, -dx) || null;
      }
      const clean = pts.filter((p, k) => {
        const a = pts[(k + pts.length - 1) % pts.length], b = pts[(k + 1) % pts.length];
        return Math.abs((p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x)) > 0.01;
      });
      if (clean.length >= 3) loops.push(clean);
    }
    if (loops.length < 2) return loops;
    const sign = Math.sign(G.area(loops.reduce((a, b) => (Math.abs(G.area(b)) > Math.abs(G.area(a)) ? b : a))));
    return loops.filter(l => Math.sign(G.area(l)) === sign);
  }

  const square = s => Math.abs(s.rot % 90) < 0.01;

  /* Obris glavnog krova kada ga delovi krova ili tremovi menjaju (null: ostaje obris zidova). */
  function mainShape(project, top, outlines) {
    const decks = PO().decks(project, top).filter(d => deckCover(project, top, d) === 'glavni' && !PO().covered(project, top, d));
    const cuts = list(project, top).filter(s => square(s) && !s.deck && outlines.some(o => [[0, 0], [-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4]]
      .some(([a, b]) => G.pointInPolygon(PO().world(s, a * s.w, b * s.h), o))));
    if (!decks.length && !cuts.length) return null;
    const straight = outlines.every(o => X().rectilinear(o));
    const plain = decks.filter(d => !straight || !square(d)).map(outline);
    if (!straight) return { outlines: outlines.concat(plain), rects: [], cuts: [], straight };
    const include = outlines.slice();
    for (const d of decks.filter(square)) include.push(snapped(outline(d), outlines));
    const exclude = cuts.map(s => snapped(outline(s), include));
    const g = grid(include, exclude);
    const rects = X().rectsFrom(g.xs, g.ys, g.inside).filter(r => r.w > 30 && r.h > 30);
    return { outlines: trace(g).concat(plain), rects, cuts: exclude, straight };
  }

  /* Delovi nižih etaža nad kojima nema ničega (ni etaže, ni terase, ni krova). */
  function uncovered(project) {
    const out = [];
    if (project.type !== 'kuca') return out;
    const top = topFloor(project);
    for (let i = 0; i < top; i++) {
      const include = outlinesOf(project, i).filter(o => X().rectilinear(o));
      if (!include.length) continue;
      const exclude = [];
      for (let k = i + 1; k <= top; k++) exclude.push(...outlinesOf(project, k));
      exclude.push(...PO().decks(project, i + 1).map(outline), ...list(project, i).map(outline));
      const g = grid(include, exclude.map(q => snapped(q, include)));
      /* najveći pravougaonik, pa najveći među preostalima... */
      for (let guard = 0; guard < 20; guard++) {
        const found = X().rectsFrom(g.xs, g.ys, g.inside).filter(r => r.w >= 80 && r.h >= 80);
        if (!found.length) break;
        const r = found[0];
        out.push({ i, x: tenth((r.x1 + r.x2) / 2), y: tenth((r.y1 + r.y2) / 2), w: tenth(r.w), h: tenth(r.h) });
        for (let a = r.i1; a <= r.i2; a++) for (let b = r.j1; b <= r.j2; b++) g.on[a][b] = false;
      }
    }
    return out;
  }
  function coverLower(project, patch) {
    const made = [];
    for (const r of uncovered(project)) {
      const s = create(project, r.i, { x: r.x, y: r.y, w: r.w, h: r.h }, patch);
      made.push({ s: add(project, r.i, s), i: r.i });
    }
    return made;
  }

  /* ---------- plohe ---------- */
  /* Odseca deo mnogougla (u prostoru) koji prelazi liniju a*x + b*y <= c. */
  function clip(pts, a, b, c) {
    const out = [], over = p => a * p.x + b * p.y - c;
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length], d = over(p), e = over(q);
      if (d <= 0.01) out.push(p);
      if ((d < -0.01 && e > 0.01) || (d > 0.01 && e < -0.01)) {
        const t = d / (d - e);
        out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t });
      }
    });
    return out;
  }

  /* Plohe svih delova krova; dodaju se u rezultat koji pravi PD.ext.roof. */
  function faces(project, result) {
    const house = project.house;
    let count = 0;
    for (const { s, i } of all(project)) {
      const base = X().floorBase(project, i) + eave(project, i, s);
      const hw = s.w / 2, hh = s.h / 2, lift = 0.12 * (++count);
      const info = {
        part: s.id, floor: i, type: s.type, cover: s.cover || house.cover, color: s.color || house.roofColor,
        gable: s.gable, indoor: overWalls(project, i, s), spec: s,
      };
      const attached = attachedSides(project, i, s);
      let made;
      if (OPEN[s.type] || X().isFlat(s.type)) {
        const o = s.type === 'prohodni' ? Math.min(s.over, 20) : s.over;
        const [t, r, b, l] = attached.map(a => (a ? 0 : o));
        const z = base + (OPEN[s.type] ? 8 : info.indoor ? X().SLAB : 14) + lift;
        const pts = [[-hw - l, -hh - t], [hw + r, -hh - t], [hw + r, hh + b], [-hw - l, hh + b]].map(([x, y]) => ({ x, y, z }));
        made = [{ kind: s.type === 'pergola' ? 'pergola' : s.type === 'staklo' ? 'glass' : 'flat', pts, bottom: base }];
      } else {
        const spec = { type: s.type, pitch: s.pitch, overhang: s.over, ridge: s.ridge, flip: s.flip };
        made = X().rectFaces(spec, { x1: -hw, y1: -hh, x2: hw, y2: hh }, base, lift);
        /* strana uz zgradu nema prepust */
        attached.forEach((on, k) => {
          const [a, b] = SIDES[k], pen = penetration(project, i, s, a, b);
          if (!on && !pen) return;
          const limit = (a ? hw : hh) + (on ? 0.5 : 0) - pen;
          made = made.map(f => (f.kind === 'gable' && !pen ? f : Object.assign(f, { pts: clip(f.pts, a, b, limit) }))).filter(f => f.pts.length >= 3);
        });
      }
      for (const f0 of made) {
        f0.pts = f0.pts.map(p => { const q = PO().world(s, p.x, p.y); return { x: q.x, y: q.y, z: p.z }; });
        for (const f of underDecks(project, i, f0, base, s.over || 0)) result.faces.push(Object.assign(f, info, { base }));
      }
    }
  }

  /* Krov nižeg dela ne sme da prolazi kroz terasu iznad: odseca se deo ispod terase,
     a na liniji reza dodaje se zabat da krov ne ostane otvoren. */
  function underDecks(project, i, face, base, over) {
    const decks = [];
    for (let k = i + 1; k < project.floors.length; k++) decks.push(...PO().decks(project, k).map(d => PO().outline(d)));
    let pieces = [face];
    for (const poly of decks) {
      if (poly.length < 3) continue;
      const cx = poly.reduce((a, p) => a + p.x, 0) / poly.length, cy = poly.reduce((a, p) => a + p.y, 0) / poly.length;
      const next = [];
      for (let piece of pieces) {
        let rest = piece.pts;
        const added = [];
        for (let e = 0; e < poly.length && rest.length >= 3; e++) {
          const A = poly[e], B = poly[(e + 1) % poly.length];
          let nx = B.y - A.y, ny = -(B.x - A.x);
          const len = Math.hypot(nx, ny) || 1; nx /= len; ny /= len;
          if (nx * (cx - A.x) + ny * (cy - A.y) > 0) { nx = -nx; ny = -ny; }
          const c = nx * A.x + ny * A.y + Math.min(over, 40);
          const out = clip(rest, -nx, -ny, -c);
          if (out.length >= 3 && Math.abs(G.area(out)) > 1 || (out.length >= 3 && piece.kind === 'gable')) {
            added.push(Object.assign({}, piece, { pts: out }));
            if (piece.kind === 'roof') {
              const on = out.filter(p => Math.abs(nx * p.x + ny * p.y - c) < 0.5);
              if (on.length >= 2) {
                const p = on[0], q = on[on.length - 1];
                if (G.dist(p, q) > 5 && Math.max(p.z, q.z) - base > 2) added.push({ kind: 'gable', pts: [p, q, { x: q.x, y: q.y, z: base }, { x: p.x, y: p.y, z: base }] });
              }
            }
          }
          rest = clip(rest, nx, ny, c);
        }
        if (rest.length < 3 || !decks.length) added.push(...[]);
        next.push(...added);
      }
      pieces = next;
    }
    return pieces.filter(p => p.pts.length >= 3);
  }

  /* ---------- crtanje odozgo ---------- */
  function drawFace(c, project, f, px) {
    const trace2 = () => { c.beginPath(); f.pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p.x, p.y)); c.closePath(); };
    const edge = PD.shade(f.color, -0.4);
    trace2();
    if (f.kind === 'pergola' || f.kind === 'glass') {
      const s = f.spec, b = G.bounds(f.pts.map(p => PO().local(s, p)));
      const along = s.w >= s.h; /* letve preko kraće strane */
      c.save();
      c.fillStyle = f.kind === 'glass' ? 'rgba(165,208,235,0.55)' : 'rgba(255,250,240,0.35)';
      c.fill();
      const step = f.kind === 'glass' ? 100 : 40;
      c.beginPath();
      for (let v = (along ? b.x1 : b.y1) + step / 2; v < (along ? b.x2 : b.y2); v += step) {
        const p = PO().world(s, along ? v : b.x1, along ? b.y1 : v), q = PO().world(s, along ? v : b.x2, along ? b.y2 : v);
        c.moveTo(p.x, p.y); c.lineTo(q.x, q.y);
      }
      c.strokeStyle = f.kind === 'glass' ? '#6f98b4' : '#9a6b43';
      c.lineWidth = f.kind === 'glass' ? Math.max(3, px(1)) : 9;
      c.stroke();
      trace2(); c.strokeStyle = f.kind === 'glass' ? '#55788f' : '#7a5230'; c.lineWidth = Math.max(8, px(1.6)); c.stroke();
      c.restore();
      return;
    }
    const n = X().normalOf(f.pts);
    if (f.kind !== 'flat') {
      const cover = (X().COVERS[f.cover] || X().COVERS.crep)[1];
      /* senčenje po nagibu: plohe ka gore-levo su svetlije */
      const shade = -(n.x + n.y) * 0.55;
      c.fillStyle = PD.pattern(c, cover, PD.shade(f.color, Math.max(-0.3, Math.min(0.3, shade))), Math.round(Math.atan2(n.y, n.x) * 180 / Math.PI) - 90);
    } else c.fillStyle = f.type === 'zeleni' ? PD.pattern(c, 'grass', '#8ab063') : f.type === 'prohodni' ? PD.pattern(c, 'deck', '#b4835a') : PD.pattern(c, 'noise', '#b6b3ac');
    c.fill(); c.strokeStyle = edge; c.lineWidth = px(1.4); c.stroke();
  }

  const planeOf = f => {
    const n = X().normalOf(f.pts), p = f.pts[0], z = Math.max(n.z, 1e-3);
    const a = -n.x / z, b = -n.y / z;
    return { a, b, c: p.z - a * p.x - b * p.y };
  };
  const solid = f => f.kind === 'roof' || f.kind === 'flat';

  /* sve plohe od najniže ka najvišoj; kod ploha istog krova koje se preklapaju vidi se samo gornja,
     pa se na crtežu pojavljuju i uvale */
  function drawFaces(c, project, data, px) {
    const mean = f => f.pts.reduce((s, p) => s + p.z, 0) / f.pts.length;
    data.faces.filter(f => f.kind !== 'gable').sort((a, b) => mean(a) - mean(b)).forEach(f => {
      c.save();
      if (solid(f)) {
        const own = planeOf(f);
        for (const g of data.faces) {
          if (g === f || !solid(g) || g.part !== f.part) continue;
          const o = planeOf(g);
          const higher = clip(g.pts, own.a - o.a, own.b - o.b, o.c - own.c - 0.05);
          if (higher.length < 3 || Math.abs(G.area(higher)) < 1) continue;
          c.beginPath();
          c.rect(-1e6, -1e6, 2e6, 2e6);
          higher.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p.x, p.y));
          c.closePath();
          c.clip('evenodd');
        }
      }
      drawFace(c, project, f, px);
      c.restore();
    });
  }

  /* mesto za strelicu na vidljivom delu plohe (null ako je gotovo cela skrivena) */
  function shownPoint(data, f) {
    const plane = planeOf(f);
    const shown = p => {
      const z = X().heightAt(data, p.x, p.y);
      return z == null || z <= plane.a * p.x + plane.b * p.y + plane.c + 1;
    };
    const first = G.labelPoint(f.pts);
    if (shown(first)) return first;
    const b = G.bounds(f.pts), free = [];
    for (let x = b.x1 + 10; x < b.x2; x += 20) for (let y = b.y1 + 10; y < b.y2; y += 20) {
      const p = { x, y };
      if (G.pointInPolygon(p, f.pts) && shown(p)) free.push(p);
    }
    if (free.length < 50) return null; /* manje od 2 m² */
    const mx = free.reduce((s, p) => s + p.x, 0) / free.length, my = free.reduce((s, p) => s + p.y, 0) / free.length;
    return free.reduce((best, p) => (Math.hypot(p.x - mx, p.y - my) < Math.hypot(best.x - mx, best.y - my) ? p : best));
  }

  /* strelice niz vodu: tačka na plohi i smer (jedinični vektor na crtežu) */
  function slopes(data) {
    return data.faces.filter(f => f.kind === 'roof').map(f => {
      const n = X().normalOf(f.pts), l = Math.hypot(n.x, n.y);
      if (l < 0.05 || Math.abs(G.area(f.pts)) < 20000) return null;
      const at = shownPoint(data, f);
      return at && { at, dir: { x: n.x / l, y: n.y / l }, pitch: Math.atan2(l, n.z) * 180 / Math.PI };
    }).filter(Boolean);
  }

  /* površina ploha (m²) po stvarnoj kosini */
  function surface(pts) {
    let x = 0, y = 0, z = 0;
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; x += p.y * q.z - p.z * q.y; y += p.z * q.x - p.x * q.z; z += p.x * q.y - p.y * q.x; });
    return Math.hypot(x, y, z) / 2 / 10000;
  }
  /* Stvarno vidljiva površina svake plohe (m²). Plohe jednog krova mogu da se preklapaju (razuđena osnova,
     produžetak preko trema), pa se broji samo ona koja je gore: ide se po uskim trakama kroz osnovu. */
  const seen = new WeakMap();
  function visible(data) {
    if (seen.has(data)) return seen.get(data);
    const out = new Map(), groups = new Map();
    for (const f of data.faces) if (f.kind !== 'gable') groups.set(f.part || null, (groups.get(f.part || null) || []).concat(f));
    for (const faces of groups.values()) {
      const planes = faces.map(f => {
        const n = X().normalOf(f.pts), p = f.pts[0], z = Math.max(n.z, 1e-3);
        const a = -n.x / z, b = -n.y / z;
        return { f, a, b, c: p.z - a * p.x - b * p.y, k: Math.hypot(a, b, 1), area: 0 };
      });
      const box = G.bounds(faces.flatMap(f => f.pts));
      const rows = Math.max(1, Math.ceil(box.h / 2)), dy = box.h / rows;
      for (let r = 0; r < rows; r++) {
        const y = box.y1 + (r + 0.5) * dy, cuts = [], spans = [];
        for (const q of planes) {
          const xs = [];
          q.f.pts.forEach((s, i) => {
            const e = q.f.pts[(i + 1) % q.f.pts.length];
            if ((s.y <= y) !== (e.y <= y)) xs.push(s.x + (e.x - s.x) * (y - s.y) / (e.y - s.y));
          });
          xs.sort((m, n) => m - n);
          spans.push(xs); cuts.push(...xs);
        }
        /* mesta na kojima se dve plohe seku */
        for (let i = 0; i < planes.length; i++) for (let j = i + 1; j < planes.length; j++) {
          const da = planes[i].a - planes[j].a;
          if (Math.abs(da) > 1e-9) cuts.push(((planes[j].b - planes[i].b) * y + planes[j].c - planes[i].c) / da);
        }
        cuts.sort((m, n) => m - n);
        for (let k = 0; k + 1 < cuts.length; k++) {
          const w = cuts[k + 1] - cuts[k], x = cuts[k] + w / 2;
          if (w < 1e-6) continue;
          let best = null, top = -Infinity;
          planes.forEach((q, i) => {
            const xs = spans[i];
            let inside = false;
            for (let j = 0; j + 1 < xs.length; j += 2) if (x > xs[j] && x < xs[j + 1]) { inside = true; break; }
            const z = q.a * x + q.b * y + q.c;
            if (inside && z > top + 1e-6) { top = z; best = q; }
          });
          if (best) best.area += w * dy * best.k;
        }
      }
      for (const q of planes) out.set(q.f, q.area / 10000);
    }
    seen.set(data, out);
    return out;
  }
  const areaOf = (data, part) => {
    const all = visible(data);
    return data.faces.filter(f => f.kind !== 'gable' && (f.part || null) === part).reduce((s, f) => s + all.get(f), 0);
  };

  const between = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t });
  /* Donje ivice kosih krovova na kojima stoje oluci. Delovi skriveni ispod druge plohe se preskaču,
     a ivice koje se preklapaju spajaju se u jednu. */
  function gutterLines(data) {
    const sloped = data.faces.filter(f => f.kind === 'roof');
    const bottoms = new Map(), lines = new Map();
    for (const f of sloped) bottoms.set(f.part, Math.min(bottoms.has(f.part) ? bottoms.get(f.part) : Infinity, ...f.pts.map(p => p.z)));
    const put = (p, q, off) => {
      const L = G.dist(p, q);
      if (L < 1) return;
      let ux = (q.x - p.x) / L, uy = (q.y - p.y) / L;
      if (ux < -1e-6 || (Math.abs(ux) <= 1e-6 && uy < 0)) { ux = -ux; uy = -uy; }
      const angle = Math.atan2(uy, ux), across = p.y * ux - p.x * uy;
      const key = `${Math.round(angle * 200)}|${Math.round(across / 2)}|${Math.round((p.z + q.z) / 6)}`;
      if (!lines.has(key)) lines.set(key, { ux, uy, across, z: (p.z + q.z) / 2, spans: [] });
      const n = Math.max(1, Math.ceil(L / 10));
      for (let i = 0; i < n; i++) {
        const a = between(p, q, i / n), b = between(p, q, (i + 1) / n), mid = between(a, b, 0.5);
        const z = X().heightAt(data, mid.x + off.x, mid.y + off.y);
        if (z != null && z > off.limit) continue;
        const line = lines.get(key), s = a.x * line.ux + a.y * line.uy, e = b.x * line.ux + b.y * line.uy;
        line.spans.push([Math.min(s, e), Math.max(s, e)]);
      }
    };
    for (const f of sloped) {
      const low = Math.min(...f.pts.map(p => p.z));
      const mono = !f.part && f.type === 'jednovodni', n = X().normalOf(f.pts), l = Math.hypot(n.x, n.y) || 1;
      if (!mono && low > bottoms.get(f.part) + 60) continue;
      f.pts.forEach((p, i) => {
        const q = f.pts[(i + 1) % f.pts.length];
        if (mono) {
          /* jedna ravan: oluk ide duž svake vodoravne ivice sa koje voda otiče napolje */
          const off = { x: n.x / l * 6, y: n.y / l * 6, limit: p.z - 15 };
          if (Math.abs(p.z - q.z) < 1 && !G.pointInPolygon({ x: (p.x + q.x) / 2 + off.x, y: (p.y + q.y) / 2 + off.y }, f.pts)) put(p, q, off);
        } else if (Math.abs(p.z - low) <= 1 && Math.abs(q.z - low) <= 1) put(p, q, { x: 0, y: 0, limit: low + 15 });
      });
    }
    const out = [];
    for (const line of lines.values()) {
      line.spans.sort((a, b) => a[0] - b[0]);
      const joined = [];
      for (const s of line.spans) {
        const last = joined[joined.length - 1];
        if (last && s[0] <= last[1] + 1) last[1] = Math.max(last[1], s[1]); else joined.push(s.slice());
      }
      const at = s => ({ x: line.ux * s - line.uy * line.across, y: line.uy * s + line.ux * line.across, z: line.z });
      for (const [s, e] of joined) out.push({ p: at(s), q: at(e) });
    }
    return out;
  }

  /* ---------- slivnici (vertikalne oluk-cevi) ---------- */
  /* Najbliža tačka na oluku; vraća i visinu oluka i stranu na koju pipa „izlazi“. */
  function onGutter(project, data, pt) {
    const lines = gutterLines(data);
    let best = null;
    for (const { p, q } of lines) {
      const pr = G.projectOnSegment(pt, p, q);
      if (!best || pr.d < best.d) {
        const L = G.dist(p, q) || 1;
        best = { d: pr.d, x: pr.x, y: pr.y, z: p.z + (q.z - p.z) * pr.t, ux: (q.x - p.x) / L, uy: (q.y - p.y) / L };
      }
    }
    if (!best) return null;
    /* napolje je strana na kojoj nema krovne plohe */
    const faces = data.faces.filter(f => f.kind === 'roof').map(f => f.pts);
    const inside = (x, y) => faces.some(pts => G.pointInPolygon({ x, y }, pts));
    let nx = -best.uy, ny = best.ux;
    if (inside(best.x + nx * 12, best.y + ny * 12)) { nx = -nx; ny = -ny; }
    return Object.assign(best, { nx, ny });
  }
  /* Mesta slivnika: ručna (house.spouts) ili automatska na krajevima oluka i na svakih ~10 m. */
  function spouts(project, data) {
    const house = project.house;
    if (!house.gutters || !data.faces.some(f => f.kind === 'roof')) return [];
    const make = (gx, gy) => {
      const n = onGutter(project, data, { x: gx, y: gy });
      if (!n) return null;
      /* cev se spušta uz zid: najbliža tačka na zidu ispod oluka (ako zida nema blizu, stoji ispod oluka) */
      let wall = null;
      for (const o of data.outlines) o.forEach((a, i) => {
        const pr = G.projectOnSegment(n, a, o[(i + 1) % o.length]);
        if (!wall || pr.d < wall.d) wall = pr;
      });
      const at = wall && wall.d < 160 ? wall : n;
      const dx = n.x - at.x, dy = n.y - at.y, L = Math.hypot(dx, dy);
      const ox = L > 1 ? dx / L : n.nx, oy = L > 1 ? dy / L : n.ny;
      return { gx: n.x, gy: n.y, x: at.x + ox * 6, y: at.y + oy * 6, z: n.z };
    };
    if (Array.isArray(house.spouts)) return house.spouts.map(s => make(s.x, s.y)).filter(Boolean);
    const out = [], near = (p, r, z) => out.some(s => Math.hypot(s.gx - p.x, s.gy - p.y) < r && Math.abs(s.z - z) < 60);
    const lines = gutterLines(data).sort((a, b) => G.dist(b.p, b.q) - G.dist(a.p, a.q));
    for (const { p, q } of lines) {
      const L = G.dist(p, q), ux = (q.x - p.x) / L, uy = (q.y - p.y) / L, pts = [];
      const a = { x: p.x + ux * 4, y: p.y + uy * 4 }, b = { x: q.x - ux * 4, y: q.y - uy * 4 };
      if (L < 450 && (near(p, 80, p.z) || near(q, 80, q.z))) continue;
      pts.push(a);
      if (L >= 450 || !near(q, 80, q.z)) pts.push(b);
      const extra = Math.ceil(L / 1000) - 1;
      for (let k = 1; k <= extra; k++) pts.push({ x: p.x + ux * L * k / (extra + 1), y: p.y + uy * L * k / (extra + 1) });
      for (const pt of pts) if (!near(pt, 60, p.z)) { const s = make(pt.x, pt.y); if (s) out.push(s); }
    }
    return out;
  }

  return {
    onGutter, spouts, TYPES, GABLES, FALL_NAMES, DECK_COVERS, OPEN, sanitize, list, all, outline, topFloor, find, linked, attachedSides, overWalls,
    eave, fallOf, setFall, floorFor, suggest, create, add, title, tagOf, postsOf, placePosts, dropPosts, columnTop, change, remove,
    canMain, deckCover, setDeckCover, mainShape, uncovered, coverLower, clip, faces, drawFace, drawFaces, slopes, surface, visible, areaOf, gutterLines,
  };
})();
