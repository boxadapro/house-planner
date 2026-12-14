/* Stubovi, trem i terase. Stub pripada etaži na kojoj stoji (floor.columns), a trem odnosno
   terasa etaži čiji pod čini (floor.decks). Terasu na spratu drže stubovi sa etaže ispod. */
window.PD = window.PD || {};

PD.porch = (function () {
  const G = PD.geo;
  const SHAPES = {
    cetvrtast: { name: 'Četvrtasti stub', short: 'Četvrtast', icon: '■', w: 25 },
    okrugli: { name: 'Okrugli stub', short: 'Okrugli', icon: '●', w: 30 },
  };
  const MATERIALS = {
    beton: { name: 'Beton, malterisan', color: '#e8e4da', kind: null },
    cigla: { name: 'Fasadna cigla', color: '#a8553c', kind: 'brick' },
    kamen: { name: 'Kamena obloga', color: '#b4a794', kind: 'stone' },
    drvo: { name: 'Drvo', color: '#9a6b43', kind: null },
    metal: { name: 'Čelik', color: '#4a5056', kind: null },
  };
  const RAILS = { nema: 'Bez ograde', metal: 'Metalna (šipke)', staklo: 'Staklena', drvo: 'Drvena', zidana: 'Zidana (parapet)' };
  const FLOORS = ['deking', 'terakota', 'granit', 'kamenploce', 'travertin', 'plocsive', 'antracit', 'beton', 'drvoplocice', 'cigle', 'vestacka', 'bez'];
  const RAIL_H = 100;      /* visina ograde */
  const CANOPY = 34;       /* donja ivica nadstrešnice je ovoliko ispod vrha zida, da stane ispod strehe */
  const SPAN = 450;        /* najveći razmak stubova pri automatskom postavljanju */

  /* ---------- podaci ---------- */
  const has = (list, key) => Object.prototype.hasOwnProperty.call(list, key);
  function newColumn(shape, x, y, style) {
    const s = SHAPES[shape] || SHAPES.cetvrtast;
    const out = Object.assign({ w: s.w, d: s.w, h: 0, mat: 'beton', color: MATERIALS.beton.color, trim: false }, style, { id: PD.model.uid(), shape: SHAPES[shape] ? shape : 'cetvrtast', x, y, rot: 0 });
    delete out.auto;
    if (out.shape === 'okrugli') out.d = out.w;
    return out;
  }
  /* trem: prizemlje kuće; sve ostalo je terasa (ploča sa ogradom) */
  const isPorch = (project, i) => project.type === 'kuca' && i === 0;
  const kindName = (project, i) => (isPorch(project, i) ? 'Trem' : 'Terasa');
  function newDeck(project, i, x, y, w, h) {
    const porch = isPorch(project, i);
    return { id: PD.model.uid(), x, y, w, h, rot: 0, floor: porch ? 'deking' : 'terakota', color: '', rail: porch ? 'nema' : 'metal', railColor: '#3f464d', roof: false, span: SPAN, under: '' };
  }

  const num = (v, d, min, max) => (Number.isFinite(+v) && v !== null ? Math.max(min, Math.min(max, +v)) : d);
  const col = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d);
  const text = v => (typeof v === 'string' ? v.slice(0, 40) : '');
  function sanitizeColumns(list) {
    return list.filter(s => s && typeof s === 'object').slice(0, 300).map(s => {
      const shape = has(SHAPES, s.shape) ? s.shape : 'cetvrtast', mat = has(MATERIALS, s.mat) ? s.mat : 'beton';
      const w = num(s.w, SHAPES[shape].w, 5, 150);
      const out = {
        id: text(s.id) || PD.model.uid(), shape, x: num(s.x, 0, -1e6, 1e6), y: num(s.y, 0, -1e6, 1e6), rot: num(s.rot, 0, -360, 360),
        w, d: shape === 'okrugli' ? w : num(s.d, w, 5, 150), h: num(s.h, 0, 0, 1500), mat, color: col(s.color, MATERIALS[mat].color), trim: !!s.trim,
      };
      if (text(s.auto)) out.auto = text(s.auto);
      return out;
    });
  }
  function sanitizeDecks(list) {
    return list.filter(s => s && typeof s === 'object').slice(0, 100).map(s => ({
      id: text(s.id) || PD.model.uid(), x: num(s.x, 0, -1e6, 1e6), y: num(s.y, 0, -1e6, 1e6),
      w: num(s.w, 300, 40, 5000), h: num(s.h, 200, 40, 5000), rot: num(s.rot, 0, -360, 360),
      floor: has(PD.FLOORS, s.floor) ? s.floor : 'terakota', color: col(s.color, ''), rail: has(RAILS, s.rail) ? s.rail : 'metal',
      railColor: col(s.railColor, '#3f464d'), roof: !!s.roof, span: num(s.span, SPAN, 100, 1000), under: text(s.under),
      ...(s.main ? { main: true } : {}),
    }));
  }

  const columns = (project, i) => (project.floors[i] && project.floors[i].columns) || [];
  const decks = (project, i) => (project.floors[i] && project.floors[i].decks) || [];
  const any = (project, i) => columns(project, i).length + decks(project, i).length > 0;

  /* ---------- geometrija ---------- */
  /* tačka u sopstvenim koordinatama predmeta (x, y, rot) <-> tačka na crtežu */
  function world(o, u, v) {
    const a = o.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return { x: o.x + u * c - v * s, y: o.y + u * s + v * c };
  }
  function local(o, p) {
    const a = o.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), x = p.x - o.x, y = p.y - o.y;
    return { x: x * c + y * s, y: -x * s + y * c };
  }
  const rect = (o, w, h) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => world(o, a * w / 2, b * h / 2));
  const outline = d => rect(d, d.w, d.h);
  const columnOutline = (s, grow = 0) => (s.shape === 'okrugli'
    ? Array.from({ length: 20 }, (_, i) => ({ x: s.x + Math.cos(i / 20 * Math.PI * 2) * (s.w / 2 + grow), y: s.y + Math.sin(i / 20 * Math.PI * 2) * (s.w / 2 + grow) }))
    : rect(s, s.w + 2 * grow, s.d + 2 * grow));
  const half = s => Math.max(s.w, s.d) / 2;

  /* koliko je tačka daleko od najbližeg lica zida (negativno: u zidu) */
  const wallGap = (floor, p) => (floor ? floor.walls.reduce((m, w) => Math.min(m, G.projectOnSegment(p, w.a, w.b).d - w.t / 2), Infinity) : Infinity);
  const indoors = (floor, p) => !!floor && floor.walls.length > 0 && PD.model.analysis(floor).outlines.some(o => G.pointInPolygon(p, o));

  /* etaža na kojoj stoje stubovi koji nose ploču etaže i (trem nose stubovi pored njega) */
  const support = i => Math.max(0, i - 1);

  function find(project, id) {
    for (let i = 0; i < project.floors.length; i++) {
      const deck = decks(project, i).find(d => d.id === id);
      if (deck) return { i, deck };
    }
    return null;
  }
  /* par: trem i terasa iznad njega koji se pomeraju zajedno */
  function partner(project, i, deck) {
    if (deck.under) { const p = find(project, deck.under); if (p && p.i === i - 1) return p; }
    const above = decks(project, i + 1).find(d => d.under === deck.id);
    return above ? { i: i + 1, deck: above } : null;
  }
  /* da li je iznad trema terasa koja ga pokriva */
  const covered = (project, i, deck) => decks(project, i + 1).some(d => G.pointInPolygon({ x: deck.x, y: deck.y }, outline(d)));
  const hasCanopy = (project, i, deck) => deck.roof && project.type === 'kuca' && !covered(project, i, deck);

  function columnHeight(project, i, s) {
    if (s.h) return s.h;
    const H = project.house.wallH;
    /* stub koji nosi ploču iznad ide do nje */
    if (decks(project, i + 1).some(d => G.pointInPolygon(s, outline(d)))) return H;
    const roof = PD.roofs.columnTop(project, i, s);
    if (roof !== null) return roof;
    const under = decks(project, i).some(d => hasCanopy(project, i, d) && G.pointInPolygon(s, outline(d)));
    return under ? H - CANOPY : H;
  }

  /* Ivice ploče redom: gornja, desna, donja, leva (u sopstvenim koordinatama). */
  function edges(d) {
    const c = outline(d);
    return c.map((a, k) => ({ a, b: c[(k + 1) % 4], k }));
  }
  const along = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

  /* Delovi ivica koji nisu uza zid niti uz susednu ploču: tu stoji ograda. */
  function openEdges(project, i, deck) {
    const floor = project.floors[i], others = decks(project, i).filter(d => d !== deck).map(outline), out = [];
    for (const e of edges(deck)) {
      const L = G.dist(e.a, e.b), n = Math.max(1, Math.ceil(L / 4));
      const nx = (e.b.y - e.a.y) / L, ny = -(e.b.x - e.a.x) / L; /* ka spolja */
      let from = null;
      for (let j = 0; j <= n; j++) {
        const p = along(e.a, e.b, j / n), q = { x: p.x + nx * 4, y: p.y + ny * 4 };
        const free = wallGap(floor, p) > 6 && !others.some(o => G.pointInPolygon(q, o));
        if (free && from === null) from = j;
        if (from !== null && (!free || j === n)) {
          const to = free ? j : j - 1;
          if ((to - from) / n * L > 8) out.push({ a: along(e.a, e.b, from / n), b: along(e.a, e.b, to / n), n: { x: nx, y: ny } });
          from = null;
        }
      }
    }
    return out;
  }

  /* Ivica je naslonjena na kuću ako je veći deo uza zid. */
  function attached(project, i, e, k = support(i)) {
    let hit = 0;
    for (let j = 0; j < 9; j++) {
      const p = along(e.a, e.b, (j + 0.5) / 9);
      if (Math.min(wallGap(project.floors[k], p), wallGap(project.floors[i], p)) < 30) hit++;
    }
    return hit >= 6;
  }

  /* ---------- automatski stubovi ---------- */
  /* Mesta za stubove: uglovi i ravnomerni razmaci na slobodnim ivicama. Gde već nosi zid, stub ne treba. */
  function layout(project, i, deck, style, k = support(i)) {
    const r = half(style), hw = Math.max(0, deck.w / 2 - r), hh = Math.max(0, deck.h / 2 - r);
    const corners = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
    const floor = project.floors[k], out = [];
    for (const e of edges(deck)) {
      if (attached(project, i, e, k)) continue;
      const a = corners[e.k], b = corners[(e.k + 1) % 4];
      const parts = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / deck.span - 0.02));
      for (let j = 0; j <= parts; j++) {
        const p = world(deck, a[0] + (b[0] - a[0]) * j / parts, a[1] + (b[1] - a[1]) * j / parts);
        if (wallGap(floor, p) < r + 15 || indoors(floor, p) || out.some(q => G.dist(p, q) < r * 2)) continue;
        out.push({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 });
      }
    }
    return out;
  }
  /* stubovi koje je program postavio za tu ploču (na tremu i oni pod njegovim krovom) */
  const tagged = (project, i, deck) => columns(project, support(i)).filter(s => s.auto === deck.id || (i === support(i) && s.auto === 'r:' + deck.id));

  /* Postavlja (ponovo) stubove za datu ploču; ručno postavljeni stubovi ostaju. */
  function placeColumns(project, i, deck, style) {
    const k = support(i), floor = project.floors[k];
    const old = tagged(project, i, deck);
    const look = old[0] || style || newColumn('cetvrtast', 0, 0);
    const rest = columns(project, k).filter(s => !old.includes(s));
    const made = layout(project, i, deck, look)
      .filter(p => !rest.some(s => G.dist(s, p) < half(s) + half(look)))
      .map(p => Object.assign(newColumn(look.shape, p.x, p.y, copyStyle(look)), { auto: deck.id, rot: deck.rot % 90 }));
    floor.columns = rest.concat(made);
    return made.length;
  }
  const copyStyle = s => ({ w: s.w, d: s.d, h: s.h, mat: s.mat, color: s.color, trim: s.trim });

  /* Pomeranje, rotiranje i promena mera ploče: njeni stubovi i par prate je. */
  function change(project, i, deck, patch) {
    const pair = partner(project, i, deck);
    const both = [[i, deck]].concat(pair ? [[pair.i, pair.deck]] : []);
    const before = both.map(([, d]) => ({ x: d.x, y: d.y, w: d.w, h: d.h, rot: d.rot }));
    const apply = (k, d) => {
      /* uz ploču idu njeni stubovi, stubovi krova nad njom i taj krov */
      const posts = new Set(tagged(project, k, d).concat(columns(project, k).filter(s => s.auto === 'r:' + d.id)));
      const own = [...posts].map(s => ({ s, at: local(d, s) }));
      const was = { w: d.w, h: d.h, rot: d.rot };
      for (const key of ['x', 'y', 'w', 'h', 'rot']) if (patch[key] !== undefined) d[key] = patch[key];
      for (const { s, at } of own) {
        const r = half(s), sx = was.w / 2 - r > 1 ? Math.max(0, d.w / 2 - r) / (was.w / 2 - r) : 1, sy = was.h / 2 - r > 1 ? Math.max(0, d.h / 2 - r) / (was.h / 2 - r) : 1;
        const p = world(d, at.x * sx, at.y * sy);
        s.x = Math.round(p.x * 100) / 100; s.y = Math.round(p.y * 100) / 100;
        s.rot = (s.rot + d.rot - was.rot + 360) % 360;
      }
    };
    apply(i, deck);
    if (pair) apply(pair.i, pair.deck);
    Object.assign(deck, patch);
    if (pair) for (const key of Object.keys(patch)) if (['x', 'y', 'w', 'h', 'rot'].includes(key)) pair.deck[key] = patch[key];
    /* krov nad pločom prati je; njegov prepust i naknadne izmene mera ostaju */
    both.forEach(([k, d], n) => {
      const roof = PD.roofs.linked(project, k, d), was = before[n];
      if (!roof) return;
      if (was.rot !== d.rot) Object.assign(roof, { x: d.x, y: d.y, w: d.w, h: d.h, rot: d.rot });
      else Object.assign(roof, { x: roof.x + d.x - was.x, y: roof.y + d.y - was.y, w: Math.max(60, roof.w + d.w - was.w), h: Math.max(60, roof.h + d.h - was.h) });
    });
  }

  /* Terasa na etaži iznad trema, istih mera; stubovi koji su stajali uz trem sada je nose. */
  function terraceAbove(project, i, porch, style) {
    const floor = project.floors[i + 1];
    const deck = Object.assign(newDeck(project, i + 1, porch.x, porch.y, porch.w, porch.h), { rot: porch.rot, span: porch.span, under: porch.id });
    (floor.decks || (floor.decks = [])).push(deck);
    /* terasa preuzima ulogu krova nad tremom */
    const roof = PD.roofs.linked(project, i, porch);
    if (roof) PD.roofs.list(project, i).splice(PD.roofs.list(project, i).indexOf(roof), 1);
    porch.roof = false;
    delete porch.main;
    const own = tagged(project, i, porch);
    if (own.length) for (const s of own) s.auto = deck.id;
    else placeColumns(project, i + 1, deck, style);
    return deck;
  }

  /* Briše ploču. Njeni stubovi nestaju sa njom, osim ako ih preuzima par. Vraća broj obrisanih stubova. */
  function removeDeck(project, i, deck) {
    const roof = PD.roofs.linked(project, i, deck);
    const floor = project.floors[i];
    if (roof) floor.roofs = floor.roofs.filter(q => q !== roof);
    /* stubovi krova nad terasom na spratu stoje na njoj */
    if (i !== support(i)) PD.roofs.dropPosts(project, i, 'r:' + deck.id);
    const pair = partner(project, i, deck), own = tagged(project, i, deck);
    floor.decks = floor.decks.filter(d => d !== deck);
    if (pair && pair.deck.under === deck.id) pair.deck.under = '';
    if (!own.length) return 0;
    if (pair && support(pair.i) === support(i)) { for (const s of own) s.auto = pair.deck.id; return 0; }
    const ground = project.floors[support(i)];
    ground.columns = ground.columns.filter(s => !own.includes(s));
    return own.length;
  }

  /* ---------- provere ---------- */
  /* Da li spoljne ivice imaju oslonac. state: 'ok' | 'konzola' | 'nema' | 'razmak' */
  function supportCheck(project, i, deck) {
    const k = support(i), floor = project.floors[k], posts = columns(project, k);
    const held = (p, e) => wallGap(floor, p) < 45 || indoors(floor, p) || posts.some(s => G.dist(s, p) < half(s) * 1.5 + 30);
    const loose = [];
    let gap = 0;
    for (const e of edges(deck)) {
      if (attached(project, i, e)) continue;
      const L = G.dist(e.a, e.b), n = Math.max(1, Math.ceil(L / 10));
      for (const p of [e.a, e.b]) if (!held(p, e) && !loose.some(q => G.dist(p, q) < 1)) loose.push(p);
      let run = 0;
      for (let j = 0; j <= n; j++) {
        run = held(along(e.a, e.b, j / n), e) ? 0 : run + L / n;
        gap = Math.max(gap, run);
      }
    }
    if (loose.length) {
      const shallow = loose.every(p => wallGap(floor, p) <= 150);
      return { state: shallow ? 'konzola' : 'nema', count: loose.length };
    }
    return gap > 520 ? { state: 'razmak', gap } : { state: 'ok' };
  }
  const DOORLESS = ['prozor', 'veliki', 'balkonski'];
  function hasDoor(project, i, deck) {
    const floor = project.floors[i], shape = outline(deck);
    return floor.openings.some(o => {
      if (DOORLESS.includes(o.type)) return false;
      const w = floor.walls.find(q => q.id === o.wall);
      if (!w) return false;
      const p = along(w.a, w.b, o.pos / (G.dist(w.a, w.b) || 1));
      return G.pointInPolygon(p, shape) || G.distToEdges(p, shape) <= w.t / 2 + 15;
    });
  }

  /* ---------- šetnja ---------- */
  /* Odgurne šetača od stubova i ograda. */
  function collide(project, i, walker, R) {
    const push = (q, reach) => {
      const d = G.dist(walker, q);
      if (d >= reach || d < 0.01) return;
      walker.x = q.x + (walker.x - q.x) / d * reach;
      walker.y = q.y + (walker.y - q.y) / d * reach;
    };
    for (const s of columns(project, i)) push(s, half(s) + R);
    for (const deck of decks(project, i)) {
      /* sa terase na spratu ne može da se zakorači u prazno */
      if (isPorch(project, i) && deck.rail === 'nema') continue;
      for (const e of openEdges(project, i, deck)) push(G.projectOnSegment(walker, e.a, e.b), R + 4);
    }
  }

  /* ---------- 2D ---------- */
  const trace = (c, pts) => { c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p.x, p.y)); c.closePath(); };
  function drawDeck(c, project, i, deck, o) {
    const px = o.px, def = PD.FLOORS[deck.floor] || PD.FLOORS.bez;
    c.save();
    trace(c, outline(deck));
    c.fillStyle = o.plain ? '#f3f1ea' : def.kind === 'plain' ? deck.color || '#e9e4d8' : PD.pattern(c, def.kind, deck.color || def.color, deck.rot);
    c.fill();
    c.strokeStyle = '#6c757d'; c.lineWidth = px(1); c.stroke();
    if (deck.rail !== 'nema') {
      c.lineCap = 'butt';
      for (const e of openEdges(project, i, deck)) {
        const wide = deck.rail === 'zidana' ? 14 : 6;
        const off = p => ({ x: p.x - e.n.x * wide / 2, y: p.y - e.n.y * wide / 2 });
        const a = off(e.a), b = off(e.b);
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y);
        c.strokeStyle = deck.rail === 'staklo' ? '#4f9fc9' : deck.rail === 'zidana' ? '#7d858c' : deck.rail === 'drvo' ? '#8a5a33' : deck.railColor;
        c.lineWidth = Math.max(wide, px(2)); c.stroke();
        if (deck.rail === 'metal' || deck.rail === 'drvo') {
          const n = Math.max(1, Math.round(G.dist(a, b) / 100));
          c.fillStyle = '#2f353a';
          for (let j = 0; j <= n; j++) { const q = along(a, b, j / n); c.fillRect(q.x - 5, q.y - 5, 10, 10); }
        }
      }
    }
    c.restore();
  }
  /* obris onoga što je na drugoj etaži: isprekidana linija */
  function drawGhost(c, pts, px, color) {
    c.save();
    trace(c, pts);
    c.strokeStyle = color || '#5b6f86'; c.lineWidth = Math.max(1.5, px(1.4)); c.setLineDash([px(8), px(5)]); c.stroke();
    c.restore();
  }
  function drawColumn(c, s, o) {
    const px = o.px;
    c.save();
    trace(c, columnOutline(s));
    c.fillStyle = PD.shade(s.color, -0.35); c.fill();
    c.strokeStyle = o.selected ? '#0f8b7e' : '#2c333a'; c.lineWidth = o.selected ? Math.max(3, px(2.6)) : Math.max(1.5, px(1.2)); c.stroke();
    const r = half(s) * 0.45;
    c.beginPath();
    for (const [a, b] of [[-1, -1], [-1, 1]]) { const p = world(s, a * r, b * r), q = world(s, -a * r, -b * r); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); }
    c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = Math.max(1, px(0.9)); c.stroke();
    c.restore();
  }

  /* ---------- 3D ---------- */
  /* o: { base: visina poda etaže, cut: visina spuštenih zidova ili 0, house: boje kuće } */
  function build3d(b, project, i, o) {
    const house = project.house, base = o.base, SLAB = PD.ext.SLAB;
    for (const s of columns(project, i)) {
      const def = MATERIALS[s.mat] || MATERIALS.beton;
      const mat = def.kind ? b.texture(def.kind, s.color) : b.color(s.color);
      const z0 = i === 0 && project.type === 'kuca' ? 0 : base;
      let z1 = base + columnHeight(project, i, s);
      if (o.cut) z1 = Math.min(z1, base + o.cut);
      const solid = (grow, from, to, m) => {
        if (s.shape === 'okrugli') b.cyl(s.x, s.y, from, to, s.w / 2 + grow, s.w / 2 + grow, m, 20);
        else b.prism(columnOutline(s, grow), from, to, m, m, m);
      };
      solid(0, z0, z1, mat);
      if (s.trim) {
        const edge = b.color(PD.shade(s.color, -0.22));
        const foot = i === 0 && decks(project, 0).some(d => G.pointInPolygon(s, outline(d))) ? base : z0;
        solid(5, foot, foot + 14, edge);
        if (!o.cut) solid(6, z1 - 12, z1 - 0.1, edge);
      }
    }
    for (const deck of decks(project, i)) {
      const def = PD.FLOORS[deck.floor] || PD.FLOORS.bez;
      const top = def.kind === 'plain' ? b.color(deck.color || '#e9e4d8') : b.texture(def.kind, deck.color || def.color, 1, deck.rot);
      const shape = outline(deck), porch = isPorch(project, i);
      const side = b.color(porch ? '#b3ada2' : PD.shade(house.facade, -0.12));
      /* malo iznad ploče kuće, da se površine ne preklapaju */
      const drop = porch && project.type === 'kuca' ? PD.ext.deckDrop(project) : 0;
      b.prism(shape, porch ? 0 : base - SLAB + 0.1, base - drop + 0.35, side, top, porch ? null : b.color('#eeebe4'));
      for (const e of openEdges(project, i, deck)) rail(b, deck, e, base - drop + 0.35);
      if (!o.cut && o.roof !== false && hasCanopy(project, i, deck)) {
        const z = base + house.wallH - CANOPY;
        const over = rect(deck, deck.w + 16, deck.h + 16);
        const cover = PD.ext.COVERS[house.cover] || PD.ext.COVERS.crep;
        b.prism(over, z + 0.1, z + 12, b.color(PD.shade(house.roofColor, -0.35)), b.texture(cover[1], house.roofColor), b.color('#e6ddcd'));
      }
    }
  }
  function rail(b, deck, e, z) {
    if (deck.rail === 'nema') return;
    const L = G.dist(e.a, e.b), cos = (e.b.x - e.a.x) / L, sin = (e.b.y - e.a.y) / L;
    /* lokalno: x duž ivice, y ka unutrašnjosti ploče */
    b.tf = p => [e.a.x + p[0] * cos - e.n.x * p[1], e.a.y + p[0] * sin - e.n.y * p[1], p[2]];
    const posts = (gap, w, h, mat) => { const n = Math.max(1, Math.ceil(L / gap)); for (let j = 0; j <= n; j++) { const x = Math.max(w / 2, Math.min(L - w / 2, L * j / n)); b.box(x - w / 2, 6 - w / 2, z, x + w / 2, 6 + w / 2, z + h, mat); } };
    if (deck.rail === 'zidana') {
      b.box(0, 0.2, z, L, 15, z + RAIL_H - 6, b.color('#e4dfd4'));
      b.box(0, -2, z + RAIL_H - 6, L, 18, z + RAIL_H, b.color('#8f969c'));
    } else if (deck.rail === 'staklo') {
      const metal = b.color('#8d969e');
      posts(150, 5, RAIL_H, metal);
      b.quad([0, 6, z + 10], [L, 6, z + 10], [L, 6, z + RAIL_H - 6], [0, 6, z + RAIL_H - 6], b.color('#a8d4ea', 0.34));
      b.box(0, 3, z + RAIL_H - 5, L, 9, z + RAIL_H, metal);
    } else {
      const wood = deck.rail === 'drvo', mat = b.color(wood ? '#8a5a33' : deck.railColor);
      posts(150, wood ? 9 : 5, RAIL_H, mat);
      b.box(0, wood ? 1 : 3, z + RAIL_H - 6, L, wood ? 11 : 9, z + RAIL_H, mat);
      b.box(0, 4, z + 10, L, 8, z + 14, mat);
      const gap = wood ? 14 : 12, w = wood ? 5 : 1.8;
      for (let x = gap; x < L - w; x += gap) b.box(x, 6 - w / 2, z + 14, x + w, 6 + w / 2, z + RAIL_H - 6, mat);
    }
    b.tf = null;
  }

  /* ---------- količine ---------- */
  const columnName = s => `${s.shape === 'okrugli' ? 'Okrugli stub Ø' + Math.round(s.w) : `Stub ${Math.round(s.w)} × ${Math.round(s.d)}`} cm, ${MATERIALS[s.mat].name.toLowerCase()}`;
  const area = d => d.w * d.h; /* cm² */
  const railLength = (project, i, d) => (d.rail === 'nema' ? 0 : openEdges(project, i, d).reduce((s, e) => s + G.dist(e.a, e.b), 0)); /* cm */

  return {
    SHAPES, MATERIALS, RAILS, FLOORS, SPAN, newColumn, newDeck, copyStyle, sanitizeColumns, sanitizeDecks, columns, decks, any,
    isPorch, kindName, world, local, outline, columnOutline, half, support, find, partner, covered, hasCanopy, columnHeight,
    openEdges, attached, layout, tagged, placeColumns, change, terraceAbove, removeDeck, supportCheck, hasDoor, collide,
    drawDeck, drawGhost, drawColumn, build3d, columnName, area, railLength,
  };
})();
