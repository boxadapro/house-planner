/* Model projekta: podaci, istorija izmena, automatsko čuvanje, učitavanje. */
window.PD = window.PD || {};

PD.model = (function () {
  const G = PD.geo;
  const KEY = 'planer-doma-projekat';
  const listeners = [];
  let project = null, history = [], hIndex = -1, cache = new Map(), saveTimer = null;

  const uid = () => Math.random().toString(36).slice(2, 9);
  const newFloor = name => ({ id: uid(), name, walls: [], openings: [], items: [], rooms: [] });

  /* Nova etaža na vrhu, sa spoljnim zidovima etaže ispod (bez snimanja izmene). */
  function addFloor() {
    const top = project.floors[project.floors.length - 1];
    const floor = newFloor((project.type === 'stan' ? 'Nivo ' : 'Sprat ') + (project.floors.length + (project.type === 'stan' ? 1 : 0)));
    const outlines = analysis(top).outlines;
    for (const w of top.walls) {
      const mid = { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 };
      if (outlines.some(o => G.distToEdges(mid, o) <= w.t / 2 + 2)) floor.walls.push(Object.assign(PD.build.props(w), { id: uid(), a: { ...w.a }, b: { ...w.b }, t: w.t }));
    }
    project.floors.push(floor);
    return floor;
  }

  function blank(opts) {
    return {
      app: 'planer-doma', version: 1,
      name: opts.name || 'Moj projekat',
      type: opts.type === 'stan' ? 'stan' : 'kuca',
      north: opts.north || 0,
      plot: null,
      floors: [newFloor(opts.type === 'stan' ? 'Stan' : 'Prizemlje')],
      yard: { surfaces: [], items: [] },
      house: PD.ext.defaultHouse(),
      fence: PD.ext.defaultFence(),
      front: null,
      build: PD.build.defaults(),
      heating: PD.heat.defaults(),
      costs: PD.costs.defaults(),
    };
  }

  const rectPoints = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];

  /* Provera i čišćenje učitanog fajla, da neispravni podaci ne sruše program. */
  function sanitize(raw) {
    if (!raw || raw.app !== 'planer-doma' || !Array.isArray(raw.floors) || !raw.floors.length) throw new Error('Fajl ne sadrži projekat iz Planera doma.');
    const num = (v, d, min = -1e6, max = 1e6) => (Number.isFinite(+v) ? Math.max(min, Math.min(max, +v)) : d);
    const str = (v, d) => (typeof v === 'string' ? v.slice(0, 120) : d);
    const color = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d);
    const arr = v => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);
    const pt = p => ({ x: num(p && p.x, 0), y: num(p && p.y, 0) });
    const item = i => {
      const def = PD.ITEMS[i.type] || PD.ITEMS.kutija;
      const out = { id: str(i.id, uid()), type: def.id, x: num(i.x, 0), y: num(i.y, 0), w: num(i.w, def.w, 5, 5000), h: num(i.h, def.h, 5, 5000), rot: num(i.rot, 0), color: color(i.color, def.color), flip: !!i.flip };
      /* neobavezna polja: visina, visina od poda i naziv */
      if (i.hh != null) out.hh = num(i.hh, def.h3, 1, 2000);
      if (i.z != null) out.z = num(i.z, def.z, 0, 1000);
      if (typeof i.name === 'string' && i.name) out.name = i.name.slice(0, 60);
      return out;
    };
    const opening = o => {
      const out = { id: str(o.id, uid()), wall: str(o.wall, ''), type: PD.OPENINGS[o.type] ? o.type : 'vrata', pos: num(o.pos, 50, 0), w: num(o.w, 90, 20, 2000), hinge: !!o.hinge, side: !!o.side };
      if (o.sill != null) out.sill = num(o.sill, 0, 0, 500);
      if (o.hgt != null) out.hgt = num(o.hgt, 210, 20, 800);
      if (o.span) { out.span = true; out.ext = num(o.ext, 150, 20, 250); if (o.depth != null) out.depth = num(o.depth, 120, 0, 400); }
      return out;
    };
    /* projekti iz ranijih verzija nemaju sva ova podešavanja - dobijaju podrazumevana */
    const rf = raw.fence || {}, df = PD.ext.defaultFence();
    const house = PD.ext.sanitizeHouse(raw.house);
    const fence = {
      type: PD.ext.FENCES[rf.type] ? rf.type : df.type, h: num(rf.h, df.h, 40, 400), color: color(rf.color, ''),
      skip: Array.isArray(rf.skip) ? rf.skip.filter(Number.isInteger).slice(0, 500) : [],
    };
    const wall = w => {
      const out = { id: str(w.id, uid()), a: pt(w.a), b: pt(w.b), t: num(w.t, 12, 3, 100) };
      if (PD.build.KINDS[w.kind]) out.kind = w.kind;
      if (w.ik === 'nosivi' || w.ik === 'pregradni') out.ik = w.ik;
      if (['spolja', 'grejano', 'negrejano'].includes(w.env)) out.env = w.env;
      if (w.c && PD.build.BLOCKS[w.c.block]) out.c = PD.build.cleanComp(w.c);
      const iso = PD.build.cleanIso(w.iso);
      if (iso) out.iso = iso;
      const lay = PD.build.cleanLay(w.lay);
      if (lay) out.lay = lay;
      if (typeof w.run === 'string' && w.run) out.run = w.run.slice(0, 40);
      return out;
    };
    const room = r => {
      const out = { x: num(r.x, 0), y: num(r.y, 0), name: str(r.name, 'Soba'), type: PD.ROOM_TYPES[r.type] ? r.type : 'ostalo', floor: PD.FLOORS[r.floor] ? r.floor : 'bez', floorColor: color(r.floorColor, ''), wallColor: color(r.wallColor, '') };
      if (PD.heat.SYSTEMS[r.heat]) out.heat = r.heat;
      if (r.temp != null) out.temp = num(r.temp, 20, 5, 30);
      PD.decor.sanitizeRoom(r, out);
      return out;
    };
    const points = f => (Array.isArray(f.points) ? { points: PD.install.sanitize(f.points) } : {});
    const stairs = f => (Array.isArray(f.stairs) ? { stairs: PD.stairs.sanitize(f.stairs) } : {});
    const porches = f => Object.assign({}, Array.isArray(f.roofs) && { roofs: PD.roofs.sanitize(f.roofs) }, Array.isArray(f.columns) && { columns: PD.porch.sanitizeColumns(f.columns) }, Array.isArray(f.decks) && { decks: PD.porch.sanitizeDecks(f.decks) });
    return {
      app: 'planer-doma', version: 1,
      name: str(raw.name, 'Moj projekat'),
      type: raw.type === 'stan' ? 'stan' : 'kuca',
      north: num(raw.north, 0, -360, 360),
      plot: raw.plot && arr(raw.plot.points).length >= 3 ? { points: arr(raw.plot.points).map(pt), street: num(raw.plot.street, -1) } : null,
      floors: arr(raw.floors).map((f, i) => ({
        id: str(f.id, uid()), name: str(f.name, 'Sprat ' + i),
        walls: arr(f.walls).map(wall),
        openings: arr(f.openings).map(opening),
        items: arr(f.items).map(item),
        rooms: arr(f.rooms).map(room),
        ...(PD.heat.SYSTEMS[f.heat] ? { heat: f.heat } : {}),
        ...points(f),
        ...stairs(f),
        ...porches(f),
      })),
      yard: {
        surfaces: arr(raw.yard && raw.yard.surfaces).filter(s => arr(s.points).length >= 3).map(s => ({ id: str(s.id, uid()), type: PD.SURFACES[s.type] ? s.type : 'travnjak', points: arr(s.points).map(pt) })),
        items: arr(raw.yard && raw.yard.items).map(item),
      },
      house, fence,
      front: raw.front && arr(raw.front.points).length >= 3 ? { points: arr(raw.front.points).map(pt) } : null,
      build: PD.build.sanitize(raw.build),
      heating: PD.heat.sanitize(raw.heating),
      costs: PD.costs.sanitize(raw.costs),
    };
  }

  function emit() { listeners.forEach(f => f()); }

  /* biblioteka projekata u localStorage: indeks + po jedan zapis za svaki projekat */
  const LIB = 'planer-doma-lib', CUR = 'planer-doma-cur', PREFIX = 'planer-doma-p:';
  let libId = null, paused = false, failed = false;
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const readIndex = () => { try { return JSON.parse(localStorage.getItem(LIB)) || {}; } catch (e) { return {}; } };

  function autosave() {
    paused = false;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 300);
  }
  function saveNow() {
    if (!project || paused) return;
    /* prazan projekat se ne upisuje u biblioteku */
    if (!project.floors.some(f => f.walls.length || f.items.length)) {
      /* ipak se pamti kao poslednji, da se posle osvežavanja stranice nastavi odatle */
      try { localStorage.setItem(KEY, JSON.stringify(project)); localStorage.removeItem(CUR); } catch (e) { /* ništa */ }
      return;
    }
    try {
      if (!libId) libId = newId();
      const text = JSON.stringify(project), index = readIndex();
      localStorage.setItem(PREFIX + libId, text);
      index[libId] = { name: project.name, t: Date.now(), kb: Math.round(text.length / 1024), floors: project.floors.length, type: project.type };
      localStorage.setItem(LIB, JSON.stringify(index));
      localStorage.setItem(CUR, libId);
      localStorage.removeItem(KEY);
      failed = false;
    } catch (e) {
      if (!failed) window.dispatchEvent(new Event('pd-save-failed'));
      failed = true;
    }
  }
  const library = {
    list() { const ix = readIndex(); return Object.keys(ix).filter(id => localStorage.getItem(PREFIX + id) != null).map(id => Object.assign({ id }, ix[id])).sort((a, b) => b.t - a.t); },
    read(id) { try { const s = localStorage.getItem(PREFIX + id); return s ? sanitize(JSON.parse(s)) : null; } catch (e) { return null; } },
    use(id) { libId = id; paused = false; try { localStorage.setItem(CUR, id); } catch (e) { /* ništa */ } },
    current: () => libId,
    remove(id) {
      try { localStorage.removeItem(PREFIX + id); const ix = readIndex(); delete ix[id]; localStorage.setItem(LIB, JSON.stringify(ix)); } catch (e) { /* ništa */ }
      if (id === libId) { libId = null; paused = true; try { localStorage.removeItem(CUR); } catch (e) { /* ništa */ } }
    },
    /* snimi trenutno stanje kao novi zapis (kopija) */
    copy() { libId = newId(); paused = false; saveNow(); return libId; },
    /* dodaj projekat u biblioteku kao nov zapis (ne menja otvoreni projekat); vraća id ili null */
    add(p) {
      try {
        const id = newId(), text = JSON.stringify(p), index = readIndex();
        localStorage.setItem(PREFIX + id, text);
        index[id] = { name: p.name, t: Date.now(), kb: Math.round(text.length / 1024), floors: p.floors.length, type: p.type };
        localStorage.setItem(LIB, JSON.stringify(index));
        return id;
      } catch (e) { return null; }
    },
    saveNow,
    usedKb() { let n = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.indexOf('planer-doma') === 0) n += (localStorage.getItem(k) || '').length; } } catch (e) { /* ništa */ } return Math.round(n / 1024); },
  };
  window.addEventListener('beforeunload', saveNow);

  function load(p) {
    project = p;
    libId = null;
    history = [JSON.stringify(p)];
    hIndex = 0;
    cache = new Map();
    autosave();
    emit();
  }

  /* Poziva se posle svake završene izmene. */
  function commit(opts) {
    cache = new Map();
    if (project.build.auto) PD.build.sync(project, opts && opts.keep);
    project.floors.forEach(analysis); /* nazivi soba prate sobe */
    const s = JSON.stringify(project);
    if (s !== history[hIndex]) {
      history = history.slice(0, hIndex + 1);
      history.push(s);
      if (history.length > 150) history.shift();
      hIndex = history.length - 1;
      autosave();
    }
    emit();
  }

  function step(d) {
    const i = hIndex + d;
    if (i < 0 || i >= history.length) return false;
    hIndex = i;
    project = JSON.parse(history[i]);
    cache = new Map();
    autosave();
    emit();
    return true;
  }

  /* Sobe jednog sprata, uparene sa sačuvanim nazivima i podovima. */
  function analysis(floor) {
    let a = cache.get(floor.id);
    if (a) return a;
    a = G.analyzeWalls(floor.walls);
    const used = new Set();
    for (const room of a.rooms) {
      const inRoom = m => G.pointInPolygon(m, room.poly) && !room.holes.some(h => G.pointInPolygon(m, h));
      room.meta = floor.rooms.find(m => !used.has(m) && inRoom(m)) || null;
      if (room.meta) { used.add(room.meta); room.meta.x = room.label.x; room.meta.y = room.label.y; }
    }
    cache.set(floor.id, a);
    return a;
  }
  const invalidate = () => { cache = new Map(); };

  function roomMeta(floor, room) {
    if (!room.meta) {
      room.meta = { x: room.label.x, y: room.label.y, name: 'Soba', type: 'ostalo', floor: 'bez', floorColor: '', wallColor: '' };
      floor.rooms.push(room.meta);
    }
    return room.meta;
  }

  /* Dodaje zid, ali preskače delove koji se poklapaju sa već postojećim zidom. */
  function addWall(floor, a, b, t) {
    const L = G.dist(a, b);
    if (L < 5) return [];
    const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
    let free = [[0, L]];
    for (const w of floor.walls) {
      const off = p => Math.abs((p.x - a.x) * -uy + (p.y - a.y) * ux);
      if (off(w.a) > 1.5 || off(w.b) > 1.5) continue;
      let s = (w.a.x - a.x) * ux + (w.a.y - a.y) * uy;
      let e = (w.b.x - a.x) * ux + (w.b.y - a.y) * uy;
      if (s > e) [s, e] = [e, s];
      free = free.flatMap(([p, q]) => {
        if (e <= p || s >= q) return [[p, q]];
        const out = [];
        if (s > p) out.push([p, s]);
        if (e < q) out.push([e, q]);
        return out;
      });
    }
    const added = [];
    for (const [p, q] of free) {
      if (q - p < 5) continue;
      const wall = { id: uid(), a: { x: a.x + ux * p, y: a.y + uy * p }, b: { x: a.x + ux * q, y: a.y + uy * q }, t };
      floor.walls.push(wall);
      added.push(wall);
    }
    cache.delete(floor.id);
    return added;
  }

  function addRectRoom(floor, x, y, w, h, t) {
    const p = rectPoints(x, y, w, h);
    for (let i = 0; i < 4; i++) addWall(floor, p[i], p[(i + 1) % 4], t);
  }

  function clampOpenings(floor) {
    floor.openings = floor.openings.filter(o => floor.walls.some(w => w.id === o.wall));
    for (const o of floor.openings) {
      const w = floor.walls.find(x => x.id === o.wall);
      const L = G.dist(w.a, w.b);
      o.w = Math.min(o.w, Math.max(20, L));
      o.pos = Math.max(o.w / 2, Math.min(L - o.w / 2, o.pos));
    }
  }

  /* Primer kuće sa placem, da se odmah vidi šta program ume. */
  function example() {
    const p = blank({ type: 'kuca', name: 'Primer - porodična kuća', north: 0 });
    p.plot = { points: [{ x: -600, y: -500 }, { x: 1700, y: -500 }, { x: 1600, y: 1500 }, { x: -600, y: 1500 }], street: 2 };
    const f = p.floors[0];
    const wall = (x1, y1, x2, y2, t) => addWall(f, { x: x1, y: y1 }, { x: x2, y: y2 }, t)[0];
    const top = wall(0, 0, 1000, 0, 25), right = wall(1000, 0, 1000, 800, 25), bottom = wall(1000, 800, 0, 800, 25), left = wall(0, 800, 0, 0, 25);
    const mid = wall(0, 380, 1000, 380, 12), hall = wall(0, 500, 1000, 500, 12);
    const v1 = wall(520, 500, 520, 800, 12), v2 = wall(380, 0, 380, 380, 12), v3 = wall(660, 0, 660, 380, 12);
    const open = (w, type, pos, extra) => f.openings.push(Object.assign({ id: uid(), wall: w.id, type, pos, w: PD.OPENINGS[type].w, hinge: false, side: false }, extra));
    open(right, 'ulazna', 440);
    open(mid, 'vrata', 270, { side: true }); open(mid, 'vrata', 450, { side: true, w: 80 }); open(mid, 'vrata', 740, { side: true });
    open(hall, 'dvokrilna', 280); open(hall, 'prolaz', 760, { w: 140 });
    open(top, 'prozor', 190); open(top, 'prozor', 520, { w: 70 }); open(top, 'prozor', 830, { w: 160 });
    open(bottom, 'veliki', 740); open(bottom, 'prozor', 240, { w: 150 });
    open(left, 'prozor', 150); open(left, 'prozor', 610); open(right, 'prozor', 190);
    const room = (x, y, type, name, wallColor) => f.rooms.push({ x, y, name: name || PD.ROOM_TYPES[type][0], type, floor: PD.ROOM_TYPES[type][1], floorColor: '', wallColor: wallColor || '' });
    room(190, 190, 'spavaca', '', '#8fc1cf'); room(520, 190, 'kupatilo'); room(830, 190, 'decja', '', '#e8cf72');
    room(500, 440, 'hodnik'); room(260, 650, 'dnevna', '', '#d9bd96'); room(760, 650, 'kuhinja', 'Kuhinja i trpezarija');
    const put = (list, type, x, y, rot, extra) => { const d = PD.ITEMS[type]; list.push(Object.assign({ id: uid(), type, x, y, w: d.w, h: d.h, rot: rot || 0, color: d.color, flip: false }, extra)); };
    const I = f.items;
    put(I, 'bracni', 119, 170, 270); put(I, 'nocni', 33, 55, 270); put(I, 'ormar', 344, 130, 90, { w: 200 });
    put(I, 'kada', 520, 52, 0, { w: 240 }); put(I, 'wc', 412, 220, 270); put(I, 'lavabo', 624, 200, 90);
    put(I, 'krevet', 934, 118, 0); put(I, 'radnisto', 705, 150, 270); put(I, 'radnastolica', 762, 150, 90); put(I, 'tepihkrug', 840, 270, 0, { w: 130, h: 130 });
    put(I, 'tepih', 235, 655, 0); put(I, 'trosed', 235, 740, 180); put(I, 'klubsto', 235, 640, 0); put(I, 'tvkomoda', 150, 527, 0, { w: 140 }); put(I, 'fotelja', 65, 640, 270); put(I, 'biljka', 475, 750, 0);
    put(I, 'frizider', 560, 539, 0); put(I, 'sporet', 880, 536, 0); put(I, 'sudopera', 957, 660, 90); put(I, 'element', 940, 536, 0); put(I, 'sto4', 730, 670, 0);
    const surf = (type, x, y, w, h) => p.yard.surfaces.push({ id: uid(), type, points: rectPoints(x, y, w, h) });
    surf('deck', 520, 813, 480, 300); surf('ploce', 1013, 350, 604, 180); surf('asfalt', 1150, 700, 400, 790); surf('basta', -500, -400, 500, 280);
    const Y = p.yard.items;
    put(Y, 'drvo', -430, 950); put(Y, 'vocka', 480, -300); put(Y, 'vocka', 850, -300); put(Y, 'cetinar', 1450, -300);
    put(Y, 'bazen', 130, 1250); put(Y, 'bastsito', 760, 960); put(Y, 'lezaljka', 700, 1230, 90); put(Y, 'suncobran', 720, 1370, 0, { w: 180, h: 180 });
    put(Y, 'auto', 1350, 1130, 0); put(Y, 'cvece', 260, 870); put(Y, 'zivaograda', -560, 300, 90, { w: 900 }); put(Y, 'kapija', 1350, 1490, 0);
    p.fence = { type: 'drvena', h: 140, color: '', skip: [] };
    put(Y, 'kapijamala', 1630, 440, 91.7);
    put(Y, 'saksija', 1060, 330); put(Y, 'lampabasta', 1120, 560);
    /* prostor ispred placa: trotoar, zelenilo i prilaz */
    p.front = PD.ext.makeFront(p.plot, 500, 0, 0);
    surf('ploce', -600, 1830, 2200, 150); surf('asfalt', 1150, 1500, 400, 500); surf('ploce', 590, 1500, 120, 330);
    put(Y, 'drvo', -350, 1670); put(Y, 'cvece', 60, 1580); put(Y, 'cvece', 420, 1580); put(Y, 'lampabasta', 780, 1620); put(Y, 'klupa', 920, 1700, 180);
    /* zidovi dobijaju debljine prema sastavu, a grejanje se raspoređuje samo */
    p.heating.system = 'radijatori';
    PD.build.apply(p, 'out');
    cache = new Map();
    return p;
  }

  return {
    uid, blank, newFloor, addFloor, rectPoints, sanitize, load, commit, analysis, invalidate, roomMeta, addWall, addRectRoom, clampOpenings, example,
    undo: () => step(-1), redo: () => step(1),
    canUndo: () => hIndex > 0, canRedo: () => hIndex < history.length - 1,
    onChange: f => listeners.push(f),
    library,
    stored() {
      try {
        const id = localStorage.getItem(CUR), own = id && library.read(id);
        if (own) return { project: own, id };
        const s = localStorage.getItem(KEY);
        return s ? { project: sanitize(JSON.parse(s)), id: null } : null;
      } catch (e) { return null; }
    },
    get project() { return project; },
  };
})();
