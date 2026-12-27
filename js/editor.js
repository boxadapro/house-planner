/* Rad mišem i tastaturom po crtežu. */
window.PD = window.PD || {};

PD.editor = (function () {
  const G = PD.geo, M = PD.model, R = PD.render;
  const state = {
    mode: 'raspored', floorIndex: 0, tool: 'select', itemType: null, openingType: 'vrata', surfaceType: 'staza',
    wallT: 12, grid: 5, snap: true,
    show: { grid: true, dims: true, wallDims: false, furniture: true, labels: true, yard: true, roof: false, under: true, heating: true, struja: true, voda: true },
    pointType: 'uticnica', stairType: 'prava', columnShape: 'cetvrtast', columnStyle: null,
    selection: null, preview: null, view: { scale: 0.6, ox: 100, oy: 100 },
    /* crtanje zida: ukucana dužina i ugao, i pravac prethodnog zida */
    draw: { len: '', angle: '', field: 'len', refKey: null, flip: false, back: null, info: null },
    /* uređivanje izabranog zida: fiksni kraj, zid od kog se meri ugao, da li spojeni prate */
    wallEdit: { id: null, anchor: null, refKey: null, follow: false },
  };
  let canvas, ctx, dpr = 1, drag = null, chain = null, poly = null, pointer = { x: 0, y: 0 }, spaceDown = false, clipboard = null, queued = false, ghostRot = 0;
  const hooks = { select: () => {}, tool: () => {}, status: () => {}, toast: () => {}, view3d: () => {}, wallbar: () => {} };

  const P = () => M.project;
  const outdoor = () => state.mode === 'plac' || state.mode === 'dvoriste';
  const roofing = () => state.mode === 'krov';
  const RF = () => PD.roofs;
  const floor = () => P().floors[outdoor() ? 0 : state.floorIndex];
  const itemList = () => (state.mode === 'dvoriste' ? P().yard.items : floor().items);
  const px = v => v * dpr / state.view.scale;
  const copy = o => JSON.parse(JSON.stringify(o));

  function redraw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!P()) return;
      if (state.mode === '3d') return hooks.view3d();
      if (state.mode === 'predmer') return;
      R.draw(ctx, { view: state.view, width: canvas.width, height: canvas.height, k: dpr, project: P(), floorIndex: state.floorIndex, mode: state.mode, show: state.show, selection: state.selection, preview: state.preview, wallEdit: state.wallEdit });
      hooks.status(pointer, state.view.scale / dpr);
    });
  }

  function resize() {
    const r = canvas.parentElement.getBoundingClientRect();
    const old = dpr;
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    canvas.style.width = r.width + 'px';
    canvas.style.height = r.height + 'px';
    if (old !== dpr) { state.view.scale *= dpr / old; state.view.ox *= dpr / old; state.view.oy *= dpr / old; }
    redraw();
  }

  function fit() {
    const b = R.contentBounds(P(), state.floorIndex, state.mode);
    /* u koraku „Krov“ ostaje više mesta oko kuće, da se delovi krova imaju gde nacrtati */
    const pad = state.mode === 'krov' ? Math.min(150 * dpr, canvas.width * 0.18, canvas.height * 0.2) : 80 * dpr;
    const scale = Math.max(0.02, Math.min((canvas.width - pad * 2) / Math.max(b.w, 100), (canvas.height - pad * 2) / Math.max(b.h, 100), 4 * dpr));
    state.view = { scale, ox: canvas.width / 2 - (b.x1 + b.w / 2) * scale, oy: canvas.height / 2 - (b.y1 + b.h / 2) * scale };
    redraw();
  }

  function zoom(factor, at) {
    at = at || { x: canvas.width / 2, y: canvas.height / 2 };
    const v = state.view;
    const s = Math.max(0.02, Math.min(12, v.scale * factor));
    v.ox = at.x - (at.x - v.ox) * s / v.scale;
    v.oy = at.y - (at.y - v.oy) * s / v.scale;
    v.scale = s;
    redraw();
  }

  const screenPos = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr }; };
  const toWorld = s => ({ x: (s.x - state.view.ox) / state.view.scale, y: (s.y - state.view.oy) / state.view.scale });
  const round = v => (state.snap ? Math.round(v / state.grid) * state.grid : Math.round(v * 10) / 10);

  /* Hvatanje tačke: kraj zida / teme > linija zida > mreža. */
  function snapPoint(p, opt = {}) {
    if (!state.snap) return { x: p.x, y: p.y };
    const reach = px(11);
    let best = null, bd = reach;
    const consider = q => { const d = G.dist(p, q); if (d < bd) { bd = d; best = { x: q.x, y: q.y, hit: true }; } };
    if (opt.walls) for (const w of floor().walls) { if (w !== opt.skip) { consider(w.a); consider(w.b); } }
    if (opt.polys) for (const list of opt.polys) list.forEach(consider);
    if (best) return best;
    if (opt.walls) {
      for (const w of floor().walls) {
        if (w === opt.skip) continue;
        const pr = G.projectOnSegment(p, w.a, w.b);
        if (pr.d < bd) {
          bd = pr.d;
          const horiz = Math.abs(w.a.y - w.b.y) < 0.5, vert = Math.abs(w.a.x - w.b.x) < 0.5;
          best = { x: vert ? w.a.x : horiz ? round(pr.x) : pr.x, y: horiz ? w.a.y : vert ? round(pr.y) : pr.y, hit: true };
        }
      }
      if (best) return best;
    }
    const q = { x: round(p.x), y: round(p.y) };
    /* poravnanje sa krajevima drugih zidova */
    if (opt.walls) {
      let ax = px(8), ay = px(8);
      for (const w of floor().walls) {
        if (w === opt.skip) continue;
        for (const e of [w.a, w.b]) {
          if (Math.abs(e.x - p.x) < ax) { ax = Math.abs(e.x - p.x); q.x = e.x; }
          if (Math.abs(e.y - p.y) < ay) { ay = Math.abs(e.y - p.y); q.y = e.y; }
        }
      }
    }
    return q;
  }

  function wallPoint(p, free, ref) {
    const start = chain;
    const s = snapPoint(p, { walls: true });
    if (!start || free || !state.snap) return s;
    const dx = p.x - start.x, dy = p.y - start.y;
    const a = Math.atan2(dy, dx), step = Math.PI / 4;
    const off = v => Math.abs(Math.atan2(Math.sin(a - v), Math.cos(a - v)));
    let q = Math.round(a / step) * step;
    /* kosi prethodni zid: hvataju se i uglovi od 45 i 90 stepeni u odnosu na njega */
    if (ref && ref.wall) {
      const base = Math.atan2(ref.y, ref.x), rel = base + Math.round((a - base) / step) * step;
      if (off(rel) < off(q) - 1e-6) q = rel;
    }
    if (off(q) > 0.12) return s;
    /* zaključavanje ugla na 0/45/90 stepeni */
    const ux = Math.cos(q), uy = Math.sin(q);
    const base = s.hit || Math.abs((s.x - start.x) * -uy + (s.y - start.y) * ux) < px(8) ? s : p;
    let len = (base.x - start.x) * ux + (base.y - start.y) * uy;
    /* dužina se zaokružuje na korak mreže, osim kada se kraj poravnava sa drugim zidom */
    const aligned = floor().walls.some(w => [w.a, w.b].some(e => (Math.abs(ux) > 0.01 && Math.abs(e.x - base.x) < 0.01 && Math.abs(e.x - start.x) > 1) || (Math.abs(uy) > 0.01 && Math.abs(e.y - base.y) < 0.01 && Math.abs(e.y - start.y) > 1)));
    if (!base.hit && !aligned) len = round(len);
    if (s.hit && Math.abs((s.x - start.x) * -uy + (s.y - start.y) * ux) > 2) return s;
    return { x: start.x + ux * len, y: start.y + uy * len, hit: s.hit };
  }

  /* ---------- crtanje zida: dužina i ugao prema prethodnom ---------- */
  const typedNumber = s => parseFloat(String(s).replace(',', '.'));
  function resetDraw(back = null) {
    Object.assign(state.draw, { len: '', angle: '', field: 'len', refKey: null, flip: false, back, info: null });
  }
  /* Gde bi se završio zid za trenutni položaj miša i ukucane vrednosti. */
  function drawTarget(p, free) {
    const D = state.draw, start = chain;
    if (!start) return { q: snapPoint(p, { walls: true }) };
    const refs = PD.walls.references(floor(), start);
    const away = G.dist(start, p);
    const raw = away > 0.5 ? { x: (p.x - start.x) / away, y: (p.y - start.y) / away } : { x: 1, y: 0 };
    /* podrazumevano se meri od upravo nacrtanog zida */
    const last = D.back && refs.find(r => r.x * D.back.x + r.y * D.back.y > 0.9999);
    const ref = PD.walls.pickReference(refs, raw, D.refKey || (last && last.key));
    const angle = typedNumber(D.angle), length = typedNumber(D.len) * 100;
    let q = wallPoint(p, free, ref), d, len;
    if (Number.isFinite(angle)) {
      const side = PD.walls.measure(ref, raw).side * (D.flip ? -1 : 1);
      d = PD.walls.direction(ref, angle, side);
      len = Math.max(0, (p.x - start.x) * d.x + (p.y - start.y) * d.y);
      if (state.snap) {
        len = round(len);
        /* kraj se hvata za zid na koji pravac nailazi */
        const far = { x: start.x + d.x * 1e5, y: start.y + d.y * 1e5 };
        for (const w of floor().walls) {
          const x = G.segIntersection(start, far, w.a, w.b);
          const at = x ? G.dist(start, x) : [w.a, w.b].map(e => (G.projectOnSegment(e, start, far).d < 1.5 ? G.dist(start, e) : -1)).find(v => v > 1);
          if (at > 1 && Math.abs(at - len) < px(11)) len = at;
        }
      }
    } else {
      const L = G.dist(start, q);
      d = L > 0.01 ? { x: (q.x - start.x) / L, y: (q.y - start.y) / L } : raw;
      len = L;
    }
    if (length > 0) len = length;
    if (length > 0 || Number.isFinite(angle)) q = { x: start.x + d.x * len, y: start.y + d.y * len };
    const m = PD.walls.measure(ref, d);
    return { q, ref, refs, len, d, deg: m.deg, side: m.side };
  }
  function wallPreview(p, free) {
    const t = drawTarget(p, free), D = state.draw;
    D.info = chain ? t : null;
    state.preview = { type: 'wall', a: chain, b: t.q, t: newT(), typed: D.len, angle: chain ? { ref: t.ref, d: t.d, deg: t.deg, typed: D.angle !== '' } : null };
    hooks.wallbar();
  }
  /* Unos iz trake ili sa tastature. */
  function setDraw(field, value) {
    const D = state.draw;
    const text = String(value).replace('.', ',').replace(/[^0-9,]/g, '').replace(/,(?=.*,)/g, '').slice(0, 7);
    if (field === 'angle' && D.angle === '' && text !== '' && D.info) D.refKey = D.info.ref.key;
    D[field] = text; D.field = field;
    wallPreview(pointer); redraw();
  }
  function cycleReference() {
    const t = state.draw.info;
    if (!t || t.refs.length < 2) return;
    const i = t.refs.findIndex(r => r.key === t.ref.key);
    state.draw.refKey = t.refs[(i + 1) % t.refs.length].key;
    wallPreview(pointer); redraw();
  }
  function flipSide() { state.draw.flip = !state.draw.flip; wallPreview(pointer); redraw(); }
  /* Postavlja zid prema ukucanim vrednostima. */
  function commitDraw(free) {
    if (!chain) return;
    const t = drawTarget(pointer, free);
    if (t.len >= 5) { addSegment(t.q); redraw(); }
    else hooks.toast('Pomeri miš u pravcu zida ili ukucaj dužinu (u metrima).');
  }

  function wallAt(p, extra) {
    let best = null, bd = Infinity;
    for (const w of floor().walls) {
      const pr = G.projectOnSegment(p, w.a, w.b);
      if (pr.d <= w.t / 2 + px(extra) && pr.d < bd) { bd = pr.d; best = { wall: w, pos: pr.t * G.dist(w.a, w.b) }; }
    }
    return best;
  }

  function openingFor(p) {
    const hit = wallAt(p, 18);
    if (!hit) return null;
    const w = hit.wall, L = G.dist(w.a, w.b);
    const width = Math.min(PD.OPENINGS[state.openingType].w, L);
    const pos = Math.max(width / 2, Math.min(L - width / 2, round(hit.pos - width / 2) + width / 2));
    /* vrata se otvaraju na stranu na kojoj je miš */
    const cross = (w.b.x - w.a.x) * (p.y - w.a.y) - (w.b.y - w.a.y) * (p.x - w.a.x);
    return { id: 'pregled', wall: w.id, type: state.openingType, pos, w: width, hinge: hit.pos > pos, side: cross < 0 };
  }

  function newItem(type, p) {
    const d = PD.ITEMS[type];
    return { id: M.uid(), type, x: round(p.x), y: round(p.y), w: d.w, h: d.h, rot: ghostRot, color: d.color, flip: false };
  }

  /* Elementi koji stoje uza zid sami se prislanjaju i okreću. */
  function snapItemToWall(it) {
    const def = PD.ITEMS[it.type];
    if (!state.snap || def.out || !def.wall) return false;
    let best = null, bd = Infinity;
    for (const w of floor().walls) {
      const pr = G.projectOnSegment(it, w.a, w.b);
      if (pr.t <= 0 || pr.t >= 1) continue;
      const gap = pr.d - w.t / 2 - it.h / 2;
      if (Math.abs(gap) < Math.max(18, px(12)) && Math.abs(gap) < bd) { bd = Math.abs(gap); best = { w, pr }; }
    }
    if (!best) return false;
    const { w, pr } = best;
    const L = pr.d || 1;
    let nx = (it.x - pr.x) / L, ny = (it.y - pr.y) / L;
    if (pr.d < 0.5) { const l = G.dist(w.a, w.b); nx = -(w.b.y - w.a.y) / l; ny = (w.b.x - w.a.x) / l; }
    it.rot = Math.round(((Math.atan2(ny, nx) * 180 / Math.PI) - 90 + 360) % 360 * 10) / 10;
    const k = w.t / 2 + it.h / 2;
    it.x = pr.x + nx * k;
    it.y = pr.y + ny * k;
    return true;
  }

  const inItem = (p, it) => {
    const a = -it.rot * Math.PI / 180, dx = p.x - it.x, dy = p.y - it.y;
    const x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a);
    return Math.abs(x) <= Math.max(it.w / 2, px(6)) && Math.abs(y) <= Math.max(it.h / 2, px(6));
  };
  const itemAt = (p, list) => list.slice().sort((a, b) => PD.ITEMS[b.type].layer - PD.ITEMS[a.type].layer || list.indexOf(b) - list.indexOf(a)).find(it => inItem(p, it));

  function select(sel) {
    const edit = state.wallEdit;
    if (sel && sel.kind === 'wall' && (edit.id !== sel.obj.id || !state.selection)) {
      /* fiksni kraj se bira jednom, da se ne promeni sam posle izmene */
      Object.assign(edit, { id: sel.obj.id, anchor: PD.walls.anchorOf(floor(), sel.obj), refKey: null, follow: false });
    }
    state.selection = sel;
    hooks.select();
    redraw();
  }

  /* Više izabranih elemenata odjednom. Jedan element postaje obična selekcija. */
  function selectMany(items, surfaces) {
    const n = items.length + surfaces.length;
    if (n === 0) select(null);
    else if (n === 1) select(items.length ? { kind: 'item', obj: items[0] } : { kind: 'surface', obj: surfaces[0] });
    else select({ kind: 'multi', items, surfaces });
  }
  function members() {
    const s = state.selection;
    if (!s) return { items: [], surfaces: [] };
    if (s.kind === 'multi') return { items: s.items.slice(), surfaces: s.surfaces.slice() };
    return { items: s.kind === 'item' ? [s.obj] : [], surfaces: s.kind === 'surface' ? [s.obj] : [] };
  }
  function toggleMember(item, surface) {
    const m = members();
    const list = item ? m.items : m.surfaces, obj = item || surface;
    const i = list.indexOf(obj);
    if (i < 0) list.push(obj); else list.splice(i, 1);
    selectMany(m.items, m.surfaces);
  }
  function groupBounds(m) {
    const pts = m.surfaces.flatMap(s => s.points);
    for (const it of m.items) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push(R.local(it, a * it.w / 2, b * it.h / 2));
    return G.bounds(pts);
  }
  const groupDrag = (m, p) => ({ type: 'group', start: p, items: m.items.map(o => ({ o, x: o.x, y: o.y })), surfaces: m.surfaces.map(o => ({ o, points: copy(o.points) })) });
  function selectAll() {
    if (state.mode === 'enterijer') selectMany(itemList().slice(), []);
    else if (state.mode === 'dvoriste') selectMany(itemList().slice(), P().yard.surfaces.slice());
  }

  /* Poravnavanje izabranih elemenata. */
  function align(how) {
    const m = members();
    if (m.items.length < 2) return;
    const boxes = m.items.map(it => ({ it, b: groupBounds({ items: [it], surfaces: [] }) }));
    const all = groupBounds({ items: m.items, surfaces: [] });
    if (how === 'spreadX' || how === 'spreadY') {
      const k = how === 'spreadX' ? 'x' : 'y';
      boxes.sort((a, b) => a.it[k] - b.it[k]);
      const first = boxes[0].it[k], step = (boxes[boxes.length - 1].it[k] - first) / (boxes.length - 1);
      boxes.forEach((q, i) => { q.it[k] = first + step * i; });
    } else {
      for (const { it, b } of boxes) {
        if (how === 'left') it.x += all.x1 - b.x1;
        if (how === 'right') it.x += all.x2 - b.x2;
        if (how === 'top') it.y += all.y1 - b.y1;
        if (how === 'bottom') it.y += all.y2 - b.y2;
        if (how === 'centerX') it.x = all.x1 + all.w / 2;
        if (how === 'centerY') it.y = all.y1 + all.h / 2;
      }
    }
    M.commit();
  }

  /* Operacije nad celom sobom (iz desnog panela). */
  function roomAction(action) {
    const s = state.selection;
    if (!s || s.kind !== 'room') return;
    const f = floor();
    let meta = null;
    if (action === 'remove') PD.rooms.remove(f, s.obj);
    else meta = PD.rooms[action](f, s.obj);
    state.selection = null;
    M.commit({ keep: action === 'remove' ? 'edit' : 'move' });
    if (meta) selectRoomByMeta(meta);
    if (action === 'duplicate') { fit(); hooks.toast('Kopija sobe je desno od crteža. Prevuci je gde želiš.'); }
  }
  function selectRoomByMeta(meta) {
    const room = M.analysis(floor()).rooms.find(r => r.meta === meta);
    if (room) select({ kind: 'room', obj: room });
  }

  /* Posle undo/redo selekcija mora da pokazuje na nove objekte. */
  /* debljina novog zida: kada se zidovi računaju sami, počinje kao pregradni */
  const newT = () => (P().build.auto ? PD.build.thickness(P().build.walls.pregradni) : state.wallT);

  function refreshSelection() {
    if (!P()) return;
    if (state.floorIndex >= P().floors.length) state.floorIndex = P().floors.length - 1;
    const s = state.selection;
    if (!s) return;
    if (s.kind === 'multi') {
      const find = (list, old) => old.map(o => list.find(i => i.id === o.id)).filter(Boolean);
      const items = find(itemList(), s.items), surfaces = find(P().yard.surfaces, s.surfaces);
      const n = items.length + surfaces.length;
      state.selection = n > 1 ? { kind: 'multi', items, surfaces } : n ? { kind: items.length ? 'item' : 'surface', obj: items[0] || surfaces[0] } : null;
      return;
    }
    let obj = null;
    if (s.kind === 'item') obj = itemList().find(i => i.id === s.obj.id);
    else if (s.kind === 'wall') obj = floor().walls.find(i => i.id === s.obj.id);
    else if (s.kind === 'opening') obj = floor().openings.find(i => i.id === s.obj.id);
    else if (s.kind === 'surface') obj = P().yard.surfaces.find(i => i.id === s.obj.id);
    else if (s.kind === 'room') obj = M.analysis(floor()).rooms.find(r => G.pointInPolygon(s.obj.label, r.poly));
    else if (s.kind === 'plot') obj = P().plot;
    else if (s.kind === 'front') obj = P().front;
    else if (s.kind === 'house') obj = floor().walls.length ? floor() : null;
    else if (s.kind === 'point') obj = (floor().points || []).find(i => i.id === s.obj.id);
    else if (s.kind === 'stair') obj = ST().list(P(), s.floor).find(i => i.id === s.obj.id);
    else if (s.kind === 'column') obj = PO().columns(P(), s.floor).find(i => i.id === s.obj.id);
    else if (s.kind === 'deck') obj = PO().decks(P(), s.floor).find(i => i.id === s.obj.id);
    else if (s.kind === 'spout') obj = Array.isArray(P().house.spouts) && P().house.spouts[s.obj.idx] ? s.obj : null;
    else if (s.kind === 'roof') {
      const found = RF().find(P(), s.obj.id);
      if (found) { obj = found.s; s.floor = found.i; }
    }
    state.selection = obj ? Object.assign({}, s, { obj }) : null;
    if (state.selection && s.vertex != null && s.vertex >= (obj.points || []).length) state.selection.vertex = null;
  }

  /* ---------- početak prevlačenja ---------- */
  function polyHit(p, pts) {
    const vi = pts.findIndex(q => G.dist(p, q) < px(10));
    if (vi >= 0) return { vertex: vi };
    for (let i = 0; i < pts.length; i++) if (G.projectOnSegment(p, pts[i], pts[(i + 1) % pts.length]).d < px(7)) return { edge: i };
    return null;
  }

  function startWallDrag(w, p, end, alone) {
    const f = floor();
    const near = (a, b) => G.dist(a, b) < 2;
    const moved = [];
    if (end) {
      const origin = copy(w[end]);
      /* Alt: pomera se samo kraj ovog zida, spojeni zidovi ostaju */
      for (const o of f.walls) for (const e of ['a', 'b']) if (near(o[e], origin) && (!alone || (o === w && e === end))) moved.push({ wall: o, end: e, from: copy(o[e]) });
    } else {
      /* zidovi koji se nastavljaju u istoj liniji pomeraju se zajedno */
      const L = G.dist(w.a, w.b) || 1, ux = (w.b.x - w.a.x) / L, uy = (w.b.y - w.a.y) / L;
      const inLine = q => Math.abs((q.x - w.a.x) * -uy + (q.y - w.a.y) * ux) < 2;
      const line = [w];
      for (let i = 0; i < line.length; i++) {
        for (const o of f.walls) {
          if (line.includes(o) || !inLine(o.a) || !inLine(o.b)) continue;
          if ([o.a, o.b].some(q => near(q, line[i].a) || near(q, line[i].b))) line.push(o);
        }
      }
      for (const o of f.walls) for (const e of ['a', 'b']) if (line.some(l => G.projectOnSegment(o[e], l.a, l.b).d < 2)) moved.push({ wall: o, end: e, from: copy(o[e]) });
    }
    /* vrata i prozori na susednim zidovima ostaju na svom mestu */
    const keep = [];
    for (const op of f.openings) {
      const o = moved.find(x => x.wall.id === op.wall);
      if (!o || op.wall === w.id || moved.filter(x => x.wall === o.wall).length === 2) continue;
      const wl = o.wall, L = G.dist(wl.a, wl.b) || 1;
      keep.push({ op, wall: wl, at: { x: wl.a.x + (wl.b.x - wl.a.x) / L * op.pos, y: wl.a.y + (wl.b.y - wl.a.y) / L * op.pos } });
    }
    return { type: end ? 'wallEnd' : 'wall', wall: w, end, start: p, list: moved, keep };
  }

  /* ---------- stepeništa ---------- */
  const ST = () => PD.stairs;
  /* Stepenište pod mišem: sa ove etaže, ili otvor stepeništa sa etaže ispod. */
  function stairAt(p) {
    for (const i of [state.floorIndex, state.floorIndex - 1]) {
      const hit = ST().list(P(), i).slice().reverse().find(s => G.pointInPolygon(p, ST().geometry(P(), s).outline));
      if (hit) return { stair: hit, floor: i };
    }
    return null;
  }
  /* Poravnavanje ivica stepeništa sa licima zidova. */
  function snapStair(s) {
    if (!state.snap) return;
    const b = G.bounds(ST().geometry(P(), s).outline), reach = Math.max(18, px(12));
    let dx = null, dy = null;
    for (const w of floor().walls) {
      const h = w.t / 2;
      if (Math.abs(w.a.x - w.b.x) < 0.5 && Math.max(w.a.y, w.b.y) > b.y1 && Math.min(w.a.y, w.b.y) < b.y2) {
        for (const d of [w.a.x + h - b.x1, w.a.x - h - b.x2]) if (Math.abs(d) < reach && (dx === null || Math.abs(d) < Math.abs(dx))) dx = d;
      }
      if (Math.abs(w.a.y - w.b.y) < 0.5 && Math.max(w.a.x, w.b.x) > b.x1 && Math.min(w.a.x, w.b.x) < b.x2) {
        for (const d of [w.a.y + h - b.y1, w.a.y - h - b.y2]) if (Math.abs(d) < reach && (dy === null || Math.abs(d) < Math.abs(dy))) dy = d;
      }
    }
    s.x += dx || 0; s.y += dy || 0;
  }
  function newStair(p) {
    const s = ST().create(state.stairType, round(p.x), round(p.y), ghostRot);
    snapStair(s);
    return s;
  }
  function placeStair(p, again) {
    const index = state.floorIndex;
    let added = null;
    if (index + 1 >= P().floors.length) {
      if (!confirm(`Iznad etaže „${floor().name}“ nema druge etaže. Dodati je i povezati stepeništem?`)) return;
      added = M.addFloor();
    }
    const s = newStair(p), f = floor();
    s.id = M.uid();
    (f.stairs || (f.stairs = [])).push(s);
    state.preview = null;
    M.commit(added ? { keep: 'edit' } : null);
    if (again) setTool('stair');
    else { setTool('select'); select({ kind: 'stair', obj: s, floor: index }); }
    const wall = ST().blocked(P(), index, s);
    if (wall.length) hooks.toast(`Preko stepeništa prolazi zid (${wall.join(', ')}). Pomeri stepenište ili zid.`);
    else if (added) hooks.toast(`Dodata je etaža „${added.name}“ sa spoljnim zidovima. Otvor u ploči je napravljen.`);
    else hooks.toast(`Stepenište vodi na etažu „${P().floors[index + 1].name}“. Otvor u ploči je napravljen.`);
  }

  /* ---------- stubovi, trem i terase ---------- */
  const PO = () => PD.porch;
  const tenth = v => Math.round(v * 10) / 10;
  function columnAt(p) {
    return PO().columns(P(), state.floorIndex).slice().reverse().find(s => G.pointInPolygon(p, PO().columnOutline(s, px(4)))) || null;
  }
  const deckAt = p => PO().decks(P(), state.floorIndex).slice().reverse().find(d => G.pointInPolygon(p, PO().outline(d))) || null;

  /* Uspravne (x) i vodoravne (y) linije uz koje se nešto poravnava: lica zidova i ivice ploča. */
  function guideLines(skipDeck) {
    const x = [], y = [];
    const keys = roofing() ? P().floors.map((f, k) => k) : [state.floorIndex, state.floorIndex - 1, state.floorIndex + 1];
    if (roofing()) for (const { s } of RF().all(P())) {
      if (s === skipDeck || s.rot % 90) continue;
      const b = G.bounds(RF().outline(s));
      x.push({ at: b.x1, from: b.y1, to: b.y2, side: -1 }, { at: b.x2, from: b.y1, to: b.y2, side: 1 });
      y.push({ at: b.y1, from: b.x1, to: b.x2, side: -1 }, { at: b.y2, from: b.x1, to: b.x2, side: 1 });
    }
    for (const k of keys) {
      const f = P().floors[k];
      if (!f) continue;
      if (roofing() || k !== state.floorIndex + 1) for (const w of f.walls) {
        const h = w.t / 2;
        if (Math.abs(w.a.x - w.b.x) < 0.5) for (const s of [-1, 1]) x.push({ at: w.a.x + s * h, from: Math.min(w.a.y, w.b.y) - h, to: Math.max(w.a.y, w.b.y) + h, side: s, wall: true });
        if (Math.abs(w.a.y - w.b.y) < 0.5) for (const s of [-1, 1]) y.push({ at: w.a.y + s * h, from: Math.min(w.a.x, w.b.x) - h, to: Math.max(w.a.x, w.b.x) + h, side: s, wall: true });
      }
      for (const d of PO().decks(P(), k)) {
        if (d === skipDeck || d.rot % 90 || (skipDeck && (d.under === skipDeck.id || skipDeck.under === d.id))) continue;
        const b = G.bounds(PO().outline(d));
        x.push({ at: b.x1, from: b.y1, to: b.y2, side: -1 }, { at: b.x2, from: b.y1, to: b.y2, side: 1 });
        y.push({ at: b.y1, from: b.x1, to: b.x2, side: -1 }, { at: b.y2, from: b.x1, to: b.x2, side: 1 });
      }
    }
    return { x, y };
  }
  const closest = (list, reach) => list.reduce((best, d) => (Math.abs(d) < reach && (best === null || Math.abs(d) < Math.abs(best)) ? d : best), null);

  /* Stub se poravnava sa zidovima, ivicama trema/terase i drugim stubovima. */
  function snapColumn(s) {
    if (!state.snap) return;
    const reach = Math.max(14, px(10)), lines = guideLines();
    const b = G.bounds(PO().columnOutline(s));
    const others = [state.floorIndex, state.floorIndex - 1, state.floorIndex + 1].flatMap(k => PO().columns(P(), k)).filter(o => o !== s && o.id !== s.id);
    for (const [axis, cross] of [['x', 'y'], ['y', 'x']]) {
      const lo = b[axis + '1'], hi = b[axis + '2'], deltas = others.map(o => o[axis] - s[axis]);
      for (const l of lines[axis]) {
        if (l.to < b[cross + '1'] - reach || l.from > b[cross + '2'] + reach) continue;
        /* uz zid spolja, a unutar ivice trema */
        deltas.push(l.wall ? (l.side > 0 ? l.at - lo : l.at - hi) : (l.side > 0 ? l.at - hi : l.at - lo));
      }
      const d = closest(deltas, reach);
      if (d !== null) s[axis] = tenth(s[axis] + d);
    }
  }
  function snapDeckPoint(p, skip) {
    if (!state.snap) return { x: p.x, y: p.y };
    const reach = Math.max(18, px(12)), lines = guideLines(skip), out = {};
    for (const [axis, cross] of [['x', 'y'], ['y', 'x']]) {
      const d = closest(lines[axis].filter(l => p[cross] > l.from - reach && p[cross] < l.to + reach).map(l => l.at - p[axis]), reach);
      out[axis] = d !== null ? tenth(p[axis] + d) : round(p[axis]);
    }
    return out;
  }
  /* pomeraj ploče pri kom se neka njena ivica poravnava sa zidom ili drugom pločom */
  function snapDeckMove(deck, x, y) {
    if (!state.snap) return { x, y };
    const reach = Math.max(18, px(12)), lines = guideLines(deck);
    const b = G.bounds(PO().outline(Object.assign({}, deck, { x, y }))), out = { x, y };
    for (const [axis, cross] of [['x', 'y'], ['y', 'x']]) {
      const deltas = [];
      for (const l of lines[axis]) {
        if (l.to < b[cross + '1'] || l.from > b[cross + '2']) continue;
        deltas.push(l.at - b[axis + '1'], l.at - b[axis + '2']);
      }
      const d = closest(deltas, reach);
      if (d !== null) out[axis] = tenth(out[axis] + d);
    }
    return out;
  }
  function newColumn(p) {
    const style = state.columnStyle && state.columnStyle.shape === state.columnShape ? state.columnStyle.style : state.columnStyle && { mat: state.columnStyle.style.mat, color: state.columnStyle.style.color, trim: state.columnStyle.style.trim };
    const s = PO().newColumn(state.columnShape, round(p.x), round(p.y), style);
    s.rot = ghostRot % 360;
    snapColumn(s);
    return s;
  }
  function placeColumn(p, again) {
    const s = newColumn(p), f = floor();
    (f.columns || (f.columns = [])).push(s);
    state.preview = null;
    M.commit();
    if (again) setTool('column');
    else { setTool('select'); select({ kind: 'column', obj: s, floor: state.floorIndex }); }
  }
  function placeDeck(a, b) {
    const w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
    if (w < 60 || h < 60) { hooks.toast(`Prevuci pravougaonik veličine bar 0,60 × 0,60 m.`); return; }
    const deck = PO().newDeck(P(), state.floorIndex, tenth((a.x + b.x) / 2), tenth((a.y + b.y) / 2), tenth(w), tenth(h));
    const f = floor();
    (f.decks || (f.decks = [])).push(deck);
    M.commit();
    setTool('select');
    select({ kind: 'deck', obj: deck, floor: state.floorIndex });
    hooks.toast(PO().isPorch(P(), state.floorIndex) ? 'Trem je dodat. Desno dodaj stubove, nadstrešnicu ili terasu iznad.' : 'Terasa je dodata. Desno postavi stubove koji je nose.');
  }
  /* sredine ivica izabrane ploče: za promenu mera */
  const deckHandles = d => [[0, -d.h / 2], [d.w / 2, 0], [0, d.h / 2], [-d.w / 2, 0]].map(([u, v]) => PO().world(d, u, v));
  function resizeDeck(drag, p) {
    const d0 = drag.from, side = drag.side;
    const q = d0.rot % 90 ? p : snapDeckPoint(p, drag.deck || drag.roof);
    const at = PO().local(d0, q);
    let w = d0.w, h = d0.h, u = 0, v = 0;
    if (side === 1 || side === 3) { const k = side === 1 ? 1 : -1; w = Math.max(60, tenth(at.x * k + d0.w / 2)); u = k * (w - d0.w) / 2; }
    else { const k = side === 2 ? 1 : -1; h = Math.max(60, tenth(at.y * k + d0.h / 2)); v = k * (h - d0.h) / 2; }
    const c = PO().world(d0, u, v), patch = { x: tenth(c.x), y: tenth(c.y), w, h };
    if (drag.roof) RF().change(P(), drag.floor, drag.roof, patch);
    else PO().change(P(), state.floorIndex, drag.deck, patch);
  }

  /* ---------- delovi krova ---------- */
  function placeRoof(a, b) {
    const w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
    if (w < 60 || h < 60) { hooks.toast('Prevuci pravougaonik veličine bar 0,60 × 0,60 m.'); return; }
    const rect = { x: tenth((a.x + b.x) / 2), y: tenth((a.y + b.y) / 2), w: tenth(w), h: tenth(h) };
    const i = RF().floorFor(P(), rect);
    const s = RF().add(P(), i, RF().create(P(), i, rect));
    const posts = RF().placePosts(P(), i, s, RF().tagOf(s));
    M.commit();
    setTool('select');
    select({ kind: 'roof', obj: s, floor: i });
    hooks.toast(`Dodat je deo krova (${RF().TYPES[s.type].toLowerCase()}) na etaži „${P().floors[i].name}“${posts ? `, sa stubovima: ${posts}` : ''}. Vrstu i nagib menjaš desno.`);
  }
  /* posle prevlačenja deo krova prelazi na etažu nad kojom se našao, a stubovi prate to da li ispod ima zidova */
  function settleRoof(s, from, wasOver) {
    if (s.deck) return;
    const to = s.eave ? from : RF().floorFor(P(), s);
    const had = RF().postsOf(P(), from, RF().tagOf(s)).length;
    const over = RF().overWalls(P(), to, s);
    const said = [];
    if (to !== from) {
      RF().remove(P(), from, s);
      RF().add(P(), to, s);
      if (state.selection && state.selection.obj === s) state.selection.floor = to;
      said.push(`Deo krova je sada na etaži „${P().floors[to].name}“.`);
    }
    if (over && !wasOver && had) {
      RF().dropPosts(P(), to, RF().tagOf(s));
      said.push('Stubovi su uklonjeni jer krov sada drže zidovi.');
    } else if (!over && (to !== from ? had || wasOver : wasOver && !had)) {
      const n = RF().placePosts(P(), to, s, RF().tagOf(s));
      if (n && !had) said.push(`Dodati su stubovi: ${n}.`);
    }
    if (said.length) hooks.toast(said.join(' '));
  }
  function beginRoof(p) {
    const sel = state.selection;
    if (P().house && P().house.gutters) {
      const data = PD.ext.roof(P()), sp = RF().spouts(P(), data), reach = Math.max(px(10), 14);
      const idx = sp.findIndex(s => G.dist(p, s) < reach);
      if (idx >= 0) { select({ kind: 'spout', obj: { idx } }); return { type: 'spout', idx, data, sp }; }
    }
    if (sel && sel.kind === 'roof') {
      const side = deckHandles(sel.obj).findIndex(q => G.dist(p, q) < px(10));
      if (side >= 0) return { type: 'roofSize', roof: sel.obj, floor: sel.floor, side, from: copy(sel.obj) };
    }
    const floors = P().floors.map((f, i) => i).reverse();
    for (const i of floors) {
      const post = PO().columns(P(), i).slice().reverse().find(c => G.pointInPolygon(p, PO().columnOutline(c, px(5))));
      if (post) { select({ kind: 'column', obj: post, floor: i }); return { type: 'column', column: post, dx: post.x - p.x, dy: post.y - p.y }; }
    }
    for (const i of floors) {
      const s = RF().list(P(), i).slice().reverse().find(q => G.pointInPolygon(p, RF().outline(q)));
      if (s) { select({ kind: 'roof', obj: s, floor: i }); return { type: 'roof', roof: s, floor: i, over: RF().overWalls(P(), i, s), dx: s.x - p.x, dy: s.y - p.y }; }
    }
    for (const i of floors) {
      const deck = PO().decks(P(), i).slice().reverse().find(d => G.pointInPolygon(p, PO().outline(d)));
      if (deck) { select({ kind: 'deck', obj: deck, floor: i }); return { type: 'pan', soft: true }; }
    }
    select(null);
    return { type: 'pan' };
  }

  /* ---------- tačke instalacija ---------- */
  const pointRadius = () => R.pointRadius(state.view.scale, dpr);
  function pointAt(p) {
    const r = pointRadius(), reach = Math.max(r * 1.6, px(9));
    let best = null, bd = reach;
    for (const q of floor().points || []) {
      if (!state.show[PD.install.def(q.type).group]) continue;
      const d = G.dist(p, PD.install.center(q, r));
      if (d <= bd) { bd = d; best = q; }
    }
    return best;
  }
  /* Postavlja tačku na lice zida (zidne) ili na mrežu (plafon i pod). */
  function placed(type, p) {
    const reach = Math.max(35, px(16));
    const free = PD.install.def(type).mount !== 'zid';
    const at = PD.install.snap(floor(), free ? { x: round(p.x), y: round(p.y) } : p, type, reach);
    return Object.assign({ type }, at);
  }
  function movePoint(point, p) {
    Object.assign(point, placed(point.type, p));
    delete point.auto;
  }

  function beginSelect(p, shift, alt) {
    const sel = state.selection, f = floor();
    if (roofing()) return beginRoof(p);
    if (state.mode === 'instalacije') {
      const point = pointAt(p);
      if (point) { select({ kind: 'point', obj: point }); return { type: 'point', point, start: p }; }
      const room = M.analysis(f).rooms.find(r => G.pointInPolygon(p, r.poly) && !r.holes.some(h => G.pointInPolygon(p, h)));
      if (room) { select({ kind: 'room', obj: room }); return { type: 'pan', soft: true }; }
      select(null);
      return { type: 'pan' };
    }
    if (state.mode === 'enterijer' || state.mode === 'dvoriste') {
      const yard = state.mode === 'dvoriste';
      const it = yard || state.show.furniture ? itemAt(p, itemList()) : null;
      const surface = !it && yard ? P().yard.surfaces.slice().reverse().find(x => G.pointInPolygon(p, x.points)) : null;
      if (shift) {
        /* Shift: dodavanje u izbor ili izbor pravougaonikom */
        if (it) { toggleMember(it, null); return { type: 'none' }; }
        return { type: 'box', a: p, surface };
      }
      if (sel && sel.kind === 'multi' && (sel.items.includes(it) || sel.surfaces.includes(surface))) return groupDrag(members(), p);
    }
    if (sel && sel.kind === 'item') {
      const it = sel.obj;
      if (G.dist(p, R.local(it, 0, -it.h / 2 - px(24))) < px(11)) return { type: 'rotate', item: it };
      if (G.dist(p, R.local(it, it.w / 2, it.h / 2)) < px(11)) return { type: 'resize', item: it, anchor: R.local(it, -it.w / 2, -it.h / 2) };
    }
    if (sel && sel.kind === 'stair' && state.mode === 'raspored') {
      const s = sel.obj, size = ST().geometry(P(), s).size;
      if (G.dist(p, R.local(s, 0, -size.h / 2 - px(24))) < px(11)) return { type: 'rotate', item: s };
    }
    if (sel && sel.kind === 'wall' && state.mode === 'raspored') {
      for (const e of ['a', 'b']) if (G.dist(p, sel.obj[e]) < px(10)) return startWallDrag(sel.obj, p, e, alt);
    }
    if (sel && sel.kind === 'deck' && state.mode === 'raspored') {
      const side = deckHandles(sel.obj).findIndex(q => G.dist(p, q) < px(10));
      if (side >= 0) return { type: 'deckSize', deck: sel.obj, side, from: copy(sel.obj) };
    }
    if (sel && sel.kind === 'opening') {
      const op = sel.obj, w = f.walls.find(x => x.id === op.wall);
      if (w) {
        const L = G.dist(w.a, w.b), at = d => ({ x: w.a.x + (w.b.x - w.a.x) * d / L, y: w.a.y + (w.b.y - w.a.y) * d / L });
        for (const s of [-1, 1]) if (G.dist(p, at(op.pos + s * op.w / 2)) < px(10)) return { type: 'openingSize', op, wall: w, fixed: op.pos - s * op.w / 2, sign: s };
      }
    }
    if (sel && sel.kind === 'surface') {
      const vi = sel.obj.points.findIndex(q => G.dist(p, q) < px(10));
      if (vi >= 0) { select({ kind: 'surface', obj: sel.obj, vertex: vi }); return { type: 'vertex', points: sel.obj.points, index: vi }; }
    }

    if (state.mode === 'enterijer' || state.mode === 'dvoriste') {
      if (state.mode === 'dvoriste' || state.show.furniture) {
        const it = itemAt(p, itemList());
        if (it) { select({ kind: 'item', obj: it }); return { type: 'item', item: it, dx: it.x - p.x, dy: it.y - p.y, start: p }; }
      }
    }
    if (state.mode === 'raspored') {
      const post = columnAt(p);
      if (post) {
        select({ kind: 'column', obj: post, floor: state.floorIndex });
        return { type: 'column', column: post, dx: post.x - p.x, dy: post.y - p.y };
      }
      for (const op of f.openings) {
        const w = f.walls.find(x => x.id === op.wall);
        if (!w) continue;
        const L = G.dist(w.a, w.b);
        const pr = G.projectOnSegment(p, w.a, w.b);
        if (pr.d <= w.t / 2 + px(5) && Math.abs(pr.t * L - op.pos) <= op.w / 2) { select({ kind: 'opening', obj: op }); return { type: 'opening', op, off: pr.t * L - op.pos, start: p }; }
      }
      const hit = wallAt(p, 5);
      if (hit) { select({ kind: 'wall', obj: hit.wall }); return startWallDrag(hit.wall, p); }
      const found = stairAt(p);
      if (found) {
        select({ kind: 'stair', obj: found.stair, floor: found.floor });
        return { type: 'stair', stair: found.stair, dx: found.stair.x - p.x, dy: found.stair.y - p.y };
      }
      const deck = deckAt(p);
      if (deck) {
        select({ kind: 'deck', obj: deck, floor: state.floorIndex });
        return { type: 'deck', deck, dx: deck.x - p.x, dy: deck.y - p.y };
      }
    }
    if (state.mode === 'raspored' || state.mode === 'enterijer') {
      const room = M.analysis(f).rooms.find(r => G.pointInPolygon(p, r.poly) && !r.holes.some(h => G.pointInPolygon(p, h)));
      if (room) {
        /* već izabrana soba se prevlači, ostale se samo biraju */
        if (state.mode === 'raspored' && sel && sel.kind === 'room' && sel.obj.label.x === room.label.x && sel.obj.label.y === room.label.y) return { type: 'roomDrag', room, start: p };
        select({ kind: 'room', obj: room });
        return { type: 'pan', soft: true };
      }
    }
    if (state.mode === 'zidovi' || state.mode === 'konstrukcija') {
      const hit = wallAt(p, 6);
      if (hit) { select({ kind: 'wall', obj: hit.wall }); return { type: 'none' }; }
    }
    if (state.mode === 'grejanje' && PD.heat.used(P())) {
      const hr = PD.heat.compute(P());
      const indoor = [];
      hr.floors[state.floorIndex] && hr.floors[state.floorIndex].rooms.forEach(r => r.elements.forEach(e => { if (e.key && e.wall) indoor.push(Object.assign({ floor: state.floorIndex }, e)); }));
      const unit = hr.outdoor.concat(indoor).find(u => {
        if (u.floor !== state.floorIndex || !u.key) return false;
        const a = -u.rot * Math.PI / 180, dx = p.x - u.x, dy = p.y - u.y, m = px(8);
        return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= u.w / 2 + m && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= Math.max(u.h, 16) / 2 + m;
      });
      if (unit) { return { type: 'outunit', key: unit.key }; }
    }
    if (state.mode === 'grejanje') {
      const room = M.analysis(f).rooms.find(r => G.pointInPolygon(p, r.poly) && !r.holes.some(h => G.pointInPolygon(p, h)));
      if (room) { select({ kind: 'room', obj: room }); return { type: 'pan', soft: true }; }
    }
    if (state.mode === 'plac') {
      const plot = P().plot, front = P().front;
      const frontVertex = () => (front ? front.points.findIndex(q => G.dist(p, q) < px(11)) : -1);
      const grabFront = i => { select({ kind: 'front', obj: front, vertex: i }); return { type: 'vertex', points: front.points, index: i }; };
      /* izabrani prostor ispred placa ima prednost, jer deli temena sa placem */
      if (sel && sel.kind === 'front' && frontVertex() >= 0) return grabFront(frontVertex());
      if (plot) {
        const vi = plot.points.findIndex(q => G.dist(p, q) < px(11));
        if (vi >= 0) {
          select({ kind: 'plot', obj: plot, vertex: vi });
          /* tačke prostora ispred placa koje leže na ovom uglu pomeraju se s njim */
          const linked = front ? front.points.filter(q => G.dist(q, plot.points[vi]) < 3) : [];
          /* pravougaoni prostor (kakav pravi program) ponovo se računa dok se plac menja */
          let auto = null;
          if (front && PD.ext.streetEdge(plot)) {
            const size = PD.ext.frontSize(M.project), same = PD.ext.makeFront(plot, size.depth, size.left, size.right);
            if (same && same.points.length === front.points.length && same.points.every((q, i) => G.dist(q, front.points[i]) < 3)) auto = size;
          }
          return { type: 'vertex', points: plot.points, index: vi, linked, auto };
        }
      }
      if (M.analysis(f).outlines.some(o => G.pointInPolygon(p, o))) { select({ kind: 'house', obj: f }); return { type: 'house', start: p, done: { x: 0, y: 0 } }; }
      if (plot && (polyHit(p, plot.points) || G.pointInPolygon(p, plot.points))) { select({ kind: 'plot', obj: plot }); return { type: 'pan', soft: true }; }
      if (front) {
        if (frontVertex() >= 0) return grabFront(frontVertex());
        if (polyHit(p, front.points) || G.pointInPolygon(p, front.points)) { select({ kind: 'front', obj: front }); return { type: 'pan', soft: true }; }
      }
    }
    if (state.mode === 'dvoriste') {
      const s = P().yard.surfaces.slice().reverse().find(x => G.pointInPolygon(p, x.points));
      if (s) { select({ kind: 'surface', obj: s }); return { type: 'surface', surface: s, start: p, from: copy(s.points) }; }
    }
    select(null);
    return { type: 'pan' };
  }

  /* ---------- miš ---------- */
  function down(e) {
    if (!P()) return;
    e.preventDefault(); /* da prevlačenje ne obeležava tekst na stranici */
    window.getSelection().removeAllRanges();
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    const s = screenPos(e), p = toWorld(s);
    pointer = p;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* nije bitno */ }
    if (e.button === 1 || e.button === 2 || spaceDown) {
      drag = { type: 'pan', last: s, button: e.button, moved: false };
      return;
    }
    const t = state.tool;
    if (t === 'select') {
      drag = beginSelect(p, e.shiftKey, e.altKey);
      drag.last = s; drag.origin = s;
    } else if (t === 'wall') {
      if (!chain) { chain = snapPoint(p, { walls: true }); resetDraw(); wallPreview(p, e.shiftKey); }
      else {
        const q = drawTarget(p, e.shiftKey).q;
        if (G.dist(chain, q) >= 5) addSegment(q);
        else finishChain();
      }
    } else if (t === 'room' || t === 'surfaceRect' || t === 'measure') {
      const a = t === 'room' ? snapPoint(p, { walls: true }) : t === 'measure' ? snapPoint(p, { walls: !outdoor(), polys: outdoor() ? allPolys() : null }) : snapPoint(p, { polys: allPolys() });
      drag = { type: t, a, last: s };
    } else if (t === 'opening') {
      const op = openingFor(p);
      if (op) {
        op.id = M.uid();
        floor().openings.push(op);
        state.preview = null;
        M.commit();
        setTool('select');
        select({ kind: 'opening', obj: op });
      } else hooks.toast('Klikni na zid da postaviš vrata ili prozor.');
    } else if (t === 'stair') {
      placeStair(p, e.shiftKey);
    } else if (t === 'column') {
      placeColumn(p, e.shiftKey);
    } else if (t === 'deck' || t === 'roof') {
      const a = snapDeckPoint(p);
      drag = { type: t + 'New', a, b: a };
    } else if (t === 'point') {
      const point = Object.assign({ id: M.uid() }, placed(state.pointType, p));
      const f = floor();
      (f.points || (f.points = [])).push(point);
      M.commit();
    } else if (t === 'item') {
      const it = newItem(state.itemType, p);
      snapItemToWall(it);
      itemList().push(it);
      state.preview = null;
      M.commit();
      if (e.shiftKey) setTool('item');
      else { setTool('select'); select({ kind: 'item', obj: it }); }
    } else if (t === 'surfacePoly' || t === 'plotPoly') {
      const q = snapPoint(p, { polys: allPolys() });
      if (!poly) poly = [q];
      else if (poly.length >= 3 && G.dist(q, poly[0]) < px(12)) finishPoly();
      else if (G.dist(q, poly[poly.length - 1]) > px(4)) poly.push(q);
      if (poly) state.preview = { type: 'poly', points: poly, cursor: q };
    }
    redraw();
  }

  function allPolys() {
    const list = P().yard.surfaces.map(s => s.points);
    if (P().plot && state.tool !== 'plotPoly') list.push(P().plot.points);
    if (P().front && state.tool !== 'plotPoly') list.push(P().front.points);
    if (outdoor()) list.push(...M.analysis(floor()).outlines);
    return list;
  }

  function move(e) {
    if (!P()) return;
    const s = screenPos(e), p = toWorld(s);
    pointer = p;
    if (!drag) { hover(p, e); redraw(); return; }
    if (drag.type === 'pan') {
      if (drag.origin && !drag.moved && Math.hypot(s.x - drag.origin.x, s.y - drag.origin.y) < 4 * dpr) return;
      state.view.ox += s.x - drag.last.x; state.view.oy += s.y - drag.last.y;
      drag.last = s; drag.moved = true;
      redraw(); return;
    }
    if (drag.type === 'room' || drag.type === 'surfaceRect' || drag.type === 'measure') {
      const b = drag.type === 'room' ? snapPoint(p, { walls: true }) : snapPoint(p, { walls: drag.type === 'measure' && !outdoor(), polys: allPolys() });
      drag.b = b;
      state.preview = drag.type === 'measure' ? { type: 'measure', a: drag.a, b } : { type: 'rect', a: drag.a, b, t: drag.type === 'room' ? newT() : 0 };
      redraw(); return;
    }
    if (drag.type === 'deckNew' || drag.type === 'roofNew') {
      drag.b = snapDeckPoint(p);
      state.preview = { type: 'rect', a: drag.a, b: drag.b, t: 0 };
      redraw(); return;
    }
    if (!drag.moved && drag.origin && Math.hypot(s.x - drag.origin.x, s.y - drag.origin.y) < 3 * dpr) return;
    drag.moved = true;
    const f = floor();
    if (drag.type === 'none') return;
    if (drag.type === 'point') { movePoint(drag.point, p); redraw(); return; }
    if (drag.type === 'stair') {
      drag.stair.x = round(p.x + drag.dx); drag.stair.y = round(p.y + drag.dy);
      if (!e.altKey) snapStair(drag.stair);
      redraw(); return;
    }
    if (drag.type === 'spout') {
      const H = P().house, n = RF().onGutter(P(), drag.data, p);
      if (!Array.isArray(H.spouts)) H.spouts = drag.sp.map(s => ({ x: round(s.gx), y: round(s.gy) }));
      if (n) { H.spouts[drag.idx] = { x: round(n.x), y: round(n.y) }; drag.moved = true; }
      redraw(); return;
    }
    if (drag.type === 'column') {
      drag.column.x = round(p.x + drag.dx); drag.column.y = round(p.y + drag.dy);
      if (!e.altKey) snapColumn(drag.column);
      delete drag.column.auto; /* ručno pomeren stub više ne prati trem ili terasu */
      redraw(); return;
    }
    if (drag.type === 'deck') {
      let at = { x: round(p.x + drag.dx), y: round(p.y + drag.dy) };
      if (!e.altKey) at = snapDeckMove(drag.deck, at.x, at.y);
      PO().change(P(), state.floorIndex, drag.deck, at);
      redraw(); return;
    }
    if (drag.type === 'deckSize') { resizeDeck(drag, p); redraw(); return; }
    if (drag.type === 'roof') {
      let at = { x: round(p.x + drag.dx), y: round(p.y + drag.dy) };
      if (!e.altKey) at = snapDeckMove(drag.roof, at.x, at.y);
      RF().change(P(), drag.floor, drag.roof, at);
      redraw(); return;
    }
    if (drag.type === 'roofSize') { resizeDeck(drag, p); redraw(); return; }
    if (drag.type === 'box') {
      drag.b = p;
      state.preview = { type: 'box', a: drag.a, b: p };
    } else if (drag.type === 'group') {
      const dx = round(p.x - drag.start.x), dy = round(p.y - drag.start.y);
      for (const g of drag.items) { g.o.x = g.x + dx; g.o.y = g.y + dy; }
      for (const g of drag.surfaces) g.o.points.forEach((q, i) => { q.x = g.points[i].x + dx; q.y = g.points[i].y + dy; });
    } else if (drag.type === 'roomDrag') {
      if (!drag.data) {
        drag.data = PD.rooms.detach(f, drag.room);
        state.selection = null;
        hooks.select();
      }
      const d = drag.data;
      let dx = round(p.x - drag.start.x), dy = round(p.y - drag.start.y);
      if (state.snap) {
        /* privlačenje uz zidove koji ostaju na mestu */
        const mine = new Set(d.walls.map(w => w.id));
        let ax = null, ay = null;
        for (const o of f.walls) {
          if (mine.has(o.id)) continue;
          for (const from of d.from) for (const q of [from.a, from.b]) for (const t of [o.a, o.b]) {
            const ex = t.x - q.x - dx, ey = t.y - q.y - dy;
            if (Math.abs(ex) < px(14) && (ax === null || Math.abs(ex) < Math.abs(ax))) ax = ex;
            if (Math.abs(ey) < px(14) && (ay === null || Math.abs(ey) < Math.abs(ay))) ay = ey;
          }
        }
        dx += ax || 0; dy += ay || 0;
      }
      PD.rooms.place(d, dx, dy);
      state.preview = { type: 'roomMove', walls: d.walls };
    } else if (drag.type === 'outunit') {
      const H = P().heating;
      (H.outPos = H.outPos || {})[drag.key] = { x: round(p.x), y: round(p.y) };
      drag.moved = true;
    } else if (drag.type === 'item') {
      const it = drag.item;
      it.x = round(p.x + drag.dx); it.y = round(p.y + drag.dy);
      if (!e.altKey) snapItemToWall(it);
    } else if (drag.type === 'rotate') {
      let a = Math.atan2(p.y - drag.item.y, p.x - drag.item.x) * 180 / Math.PI + 90;
      if (!e.shiftKey) a = Math.round(a / 15) * 15;
      drag.item.rot = ((Math.round(a * 10) / 10) % 360 + 360) % 360;
    } else if (drag.type === 'resize') {
      const it = drag.item, a = -it.rot * Math.PI / 180, dx = p.x - drag.anchor.x, dy = p.y - drag.anchor.y;
      it.w = Math.max(10, round(dx * Math.cos(a) - dy * Math.sin(a)));
      it.h = Math.max(10, round(dx * Math.sin(a) + dy * Math.cos(a)));
      const q = -a, hx = it.w / 2, hy = it.h / 2;
      it.x = drag.anchor.x + hx * Math.cos(q) - hy * Math.sin(q);
      it.y = drag.anchor.y + hx * Math.sin(q) + hy * Math.cos(q);
    } else if (drag.type === 'wall' || drag.type === 'wallEnd') {
      let dx, dy;
      if (drag.type === 'wallEnd') {
        let target = snapPoint(p, { walls: false }), bd = px(11);
        const movedWalls = new Set(drag.list.map(x => x.wall));
        for (const w of f.walls) {
          if (movedWalls.has(w)) continue;
          for (const end of [w.a, w.b]) if (G.dist(p, end) < bd) { bd = G.dist(p, end); target = end; }
        }
        const base = drag.list[0].from;
        dx = target.x - base.x; dy = target.y - base.y;
      } else {
        const w = drag.list.find(m => m.wall === drag.wall && m.end === 'a'), w2 = drag.list.find(m => m.wall === drag.wall && m.end === 'b');
        const L = G.dist(w.from, w2.from) || 1, nx = -(w2.from.y - w.from.y) / L, ny = (w2.from.x - w.from.x) / L;
        const d = round((p.x - drag.start.x) * nx + (p.y - drag.start.y) * ny);
        if (e.shiftKey) { dx = round(p.x - drag.start.x); dy = round(p.y - drag.start.y); } else { dx = nx * d; dy = ny * d; }
      }
      for (const m of drag.list) m.wall[m.end] = { x: m.from.x + dx, y: m.from.y + dy };
      for (const k of drag.keep) {
        const w = k.wall, L = G.dist(w.a, w.b) || 1;
        k.op.pos = ((k.at.x - w.a.x) * (w.b.x - w.a.x) + (k.at.y - w.a.y) * (w.b.y - w.a.y)) / L;
      }
      M.invalidate();
    } else if (drag.type === 'opening') {
      const hit = wallAt(p, 25);
      if (hit) {
        const op = drag.op, L = G.dist(hit.wall.a, hit.wall.b);
        if (hit.wall.id !== op.wall) { op.wall = hit.wall.id; drag.off = 0; }
        op.w = Math.min(op.w, L);
        op.pos = Math.max(op.w / 2, Math.min(L - op.w / 2, round(hit.pos - drag.off - op.w / 2) + op.w / 2));
      }
    } else if (drag.type === 'openingSize') {
      const w = drag.wall, L = G.dist(w.a, w.b);
      const pos = G.projectOnSegment(p, w.a, w.b).t * L;
      const width = Math.max(30, Math.min(drag.sign > 0 ? L - drag.fixed : drag.fixed, round((pos - drag.fixed) * drag.sign)));
      drag.op.w = width; drag.op.pos = drag.fixed + drag.sign * width / 2;
    } else if (drag.type === 'vertex') {
      const q = snapPoint(p, { polys: allPolys().filter(list => list !== drag.points) });
      drag.points[drag.index] = { x: q.x, y: q.y };
      if (drag.auto) {
        const made = PD.ext.makeFront(M.project.plot, drag.auto.depth, drag.auto.left, drag.auto.right);
        if (made) M.project.front.points = made.points;
      } else for (const other of drag.linked || []) { other.x = q.x; other.y = q.y; }
    } else if (drag.type === 'surface') {
      const dx = round(p.x - drag.start.x), dy = round(p.y - drag.start.y);
      drag.surface.points.forEach((q, i) => { q.x = drag.from[i].x + dx; q.y = drag.from[i].y + dy; });
    } else if (drag.type === 'house') {
      const dx = round(p.x - drag.start.x), dy = round(p.y - drag.start.y);
      moveHouse(dx - drag.done.x, dy - drag.done.y);
      drag.done = { x: dx, y: dy };
    }
    redraw();
  }

  function moveHouse(dx, dy) {
    for (const f of P().floors) {
      for (const w of f.walls) { w.a = { x: w.a.x + dx, y: w.a.y + dy }; w.b = { x: w.b.x + dx, y: w.b.y + dy }; }
      for (const o of f.items.concat(f.rooms, f.stairs || [], f.columns || [], f.decks || [], f.roofs || [])) { o.x += dx; o.y += dy; }
    }
    M.invalidate();
  }

  function rotateHouse() {
    const b = R.contentBounds(P(), 0, 'raspored');
    const cx = Math.round(b.x1 + b.w / 2), cy = Math.round(b.y1 + b.h / 2);
    const rot = q => ({ x: cx - (q.y - cy), y: cy + (q.x - cx) });
    for (const f of P().floors) {
      for (const w of f.walls) { w.a = rot(w.a); w.b = rot(w.b); }
      for (const o of f.items.concat(f.rooms, f.stairs || [], f.columns || [], f.decks || [], f.roofs || [])) { Object.assign(o, rot(o)); if ('rot' in o) o.rot = (o.rot + 90) % 360; }
    }
    M.commit();
  }

  function up(e) {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.type === 'pan') {
      if (d.button === 2 && !d.moved) cancel();
      return;
    }
    if (d.type === 'measure' || d.type === 'none') return;
    if (d.type === 'box') {
      state.preview = null;
      if (!d.moved) {
        if (d.surface) toggleMember(null, d.surface);
        redraw(); return;
      }
      const x1 = Math.min(d.a.x, d.b.x), x2 = Math.max(d.a.x, d.b.x), y1 = Math.min(d.a.y, d.b.y), y2 = Math.max(d.a.y, d.b.y);
      const within = q => q.x >= x1 && q.x <= x2 && q.y >= y1 && q.y <= y2;
      const m = members();
      if (state.mode === 'dvoriste' || state.show.furniture) for (const it of itemList()) if (within(it) && !m.items.includes(it)) m.items.push(it);
      if (state.mode === 'dvoriste') for (const sf of P().yard.surfaces) if (sf.points.every(within) && !m.surfaces.includes(sf)) m.surfaces.push(sf);
      selectMany(m.items, m.surfaces);
      return;
    }
    if (d.type === 'roomDrag') {
      state.preview = null;
      if (d.data) {
        PD.rooms.drop(d.data);
        M.commit({ keep: 'move' });
        selectRoomByMeta(d.data.meta);
      }
      redraw(); return;
    }
    if (d.type === 'room' || d.type === 'surfaceRect') {
      state.preview = null;
      if (d.b && Math.abs(d.b.x - d.a.x) >= 40 && Math.abs(d.b.y - d.a.y) >= 40) {
        const x = Math.min(d.a.x, d.b.x), y = Math.min(d.a.y, d.b.y), w = Math.abs(d.b.x - d.a.x), h = Math.abs(d.b.y - d.a.y);
        if (d.type === 'room') {
          const held = PD.build.remember(P(), floor());
          M.addRectRoom(floor(), x, y, w, h, newT());
          M.commit();
          if (held()) hooks.toast(HELD);
        } else {
          const surf = { id: M.uid(), type: state.surfaceType, points: M.rectPoints(x, y, w, h) };
          P().yard.surfaces.push(surf);
          M.commit(); setTool('select'); select({ kind: 'surface', obj: surf });
        }
      }
      redraw(); return;
    }
    if (d.type === 'deckNew') { state.preview = null; placeDeck(d.a, d.b); redraw(); return; }
    if (d.type === 'roofNew') { state.preview = null; placeRoof(d.a, d.b); redraw(); return; }
    if (d.type === 'spout') { if (d.moved) M.commit(); return; }
    if (d.moved && d.type === 'roof') { settleRoof(d.roof, d.floor, d.over); M.commit(); return; }
    if (d.moved && d.type === 'stair') {
      M.commit();
      const where = state.selection && state.selection.kind === 'stair' ? ST().blocked(P(), state.selection.floor, d.stair) : [];
      if (where.length) hooks.toast(`Preko stepeništa prolazi zid (${where.join(', ')}).`);
      return;
    }
    if (d.moved) {
      const walls = d.type === 'wall' || d.type === 'wallEnd';
      if (walls) {
        floor().walls = floor().walls.filter(w => G.dist(w.a, w.b) >= 5);
        M.clampOpenings(floor());
      }
      M.commit(walls ? { keep: 'edit' } : null);
    }
  }

  function hover(p, e) {
    const t = state.tool;
    if (t === 'wall') wallPreview(p, e && e.shiftKey);
    else if (t === 'opening') { const op = openingFor(p); state.preview = op ? { type: 'opening', opening: op } : null; }
    else if (t === 'item') { const it = newItem(state.itemType, p); snapItemToWall(it); state.preview = { type: 'item', item: it }; }
    else if (t === 'point') state.preview = { type: 'point', point: placed(state.pointType, p) };
    else if (t === 'stair') state.preview = { type: 'stair', stair: Object.assign(newStair(p), { id: 'pregled' }) };
    else if (t === 'column') state.preview = { type: 'column', column: Object.assign(newColumn(p), { id: 'pregled' }) };
    else if ((t === 'surfacePoly' || t === 'plotPoly') && poly) state.preview = { type: 'poly', points: poly, cursor: snapPoint(p, { polys: allPolys() }) };
  }

  function addSegment(q) {
    /* niz zidova se završava kada se nasloni na postojeći zid */
    const touches = floor().walls.some(w => G.projectOnSegment(q, w.a, w.b).d < 1.5);
    const L = G.dist(chain, q), back = { x: (chain.x - q.x) / L, y: (chain.y - q.y) / L };
    const held = PD.build.remember(P(), floor());
    M.addWall(floor(), chain, q, newT());
    /* ose ostaju tačno gde su nacrtane: ni novi ni postojeći zidovi se ne razmiču */
    M.commit({ keep: 'move' });
    if (held()) hooks.toast(HELD);
    chain = touches ? null : { x: q.x, y: q.y };
    resetDraw(touches ? null : back);
    state.preview = null;
    hooks.wallbar();
  }
  const HELD = 'Zid koji je postao unutrašnji zadržao je debljinu, pa postojeća soba ostaje iste veličine. Sastav mu menjaš u koraku „Zidovi“.';
  function finishChain() { chain = null; resetDraw(); state.preview = null; hooks.wallbar(); redraw(); }

  function finishPoly() {
    if (!poly || poly.length < 3) return;
    const points = poly.map(q => ({ x: q.x, y: q.y }));
    poly = null; state.preview = null;
    if (state.tool === 'plotPoly') {
      P().plot = { points, street: -1 };
      P().fence.skip = [];
      M.commit(); setTool('select'); select({ kind: 'plot', obj: P().plot });
    } else {
      const surf = { id: M.uid(), type: state.surfaceType, points };
      P().yard.surfaces.push(surf);
      M.commit(); setTool('select'); select({ kind: 'surface', obj: surf });
    }
  }

  function dblclick(e) {
    const p = toWorld(screenPos(e));
    if (state.tool === 'wall') return finishChain();
    if (state.tool === 'surfacePoly' || state.tool === 'plotPoly') return finishPoly();
    if (state.tool !== 'select') return;
    /* dvoklik na ivicu placa ili površine dodaje novu tačku */
    const sel = state.selection;
    const target = sel && ['surface', 'plot', 'front'].includes(sel.kind) ? sel.obj : state.mode === 'plac' ? P().plot : null;
    if (!target) return;
    const hit = polyHit(p, target.points);
    if (!hit || hit.edge == null) return;
    const q = G.projectOnSegment(p, target.points[hit.edge], target.points[(hit.edge + 1) % target.points.length]);
    target.points.splice(hit.edge + 1, 0, { x: round(q.x), y: round(q.y) });
    if (target === P().plot) {
      if (target.street > hit.edge) target.street++;
      const skip = P().fence.skip, open = skip.includes(hit.edge);
      P().fence.skip = skip.map(i => (i > hit.edge ? i + 1 : i));
      if (open) P().fence.skip.push(hit.edge + 1);
    }
    M.commit();
    select({ kind: target === P().plot ? 'plot' : target === P().front ? 'front' : 'surface', obj: target, vertex: hit.edge + 1 });
  }

  /* ---------- komande ---------- */
  function setTool(tool, arg) {
    state.tool = tool;
    if (tool === 'item' && arg) { state.itemType = arg; ghostRot = 0; }
    if (tool === 'point' && arg) { state.pointType = arg; state.show[PD.install.def(arg).group] = true; }
    if (tool === 'opening' && arg) state.openingType = arg;
    if (tool === 'stair') { if (arg) state.stairType = arg; ghostRot = 0; }
    if (tool === 'column') { if (arg) state.columnShape = arg; ghostRot = 0; }
    if ((tool === 'surfaceRect' || tool === 'surfacePoly') && arg) state.surfaceType = arg;
    chain = null; poly = null; resetDraw(); drag = null; state.preview = null;
    if (tool !== 'select') state.selection = null;
    canvas.style.cursor = tool === 'select' ? 'default' : 'crosshair';
    hooks.tool(); hooks.select(); hooks.wallbar(); redraw();
  }

  function setMode(mode) {
    state.mode = mode;
    state.selection = null;
    setTool('select');
    if (mode !== '3d' && mode !== 'predmer') fit();
  }

  function cancel() {
    if (chain) finishChain();
    else if (poly) { poly.length >= 3 ? finishPoly() : setTool('select'); }
    else if (state.tool !== 'select') setTool('select');
    else { state.preview = null; select(null); }
  }

  function remove() {
    const s = state.selection;
    if (!s) return;
    const f = floor(), y = P().yard;
    if (s.kind === 'multi') {
      const list = itemList();
      for (const it of s.items) list.splice(list.indexOf(it), 1);
      y.surfaces = y.surfaces.filter(x => !s.surfaces.includes(x));
    } else if (s.kind === 'item') { const list = itemList(); list.splice(list.indexOf(s.obj), 1); }
    else if (s.kind === 'point') f.points = f.points.filter(q => q !== s.obj);
    else if (s.kind === 'stair') {
      if (state.mode !== 'raspored') { hooks.toast('Stepenište možeš da obrišeš u koraku „Raspored“.'); return; }
      const owner = P().floors[s.floor];
      owner.stairs = owner.stairs.filter(q => q !== s.obj);
    }
    else if (s.kind === 'spout') {
      const H = P().house;
      if (!Array.isArray(H.spouts)) H.spouts = RF().spouts(P(), PD.ext.roof(P())).map(q => ({ x: round(q.gx), y: round(q.gy) }));
      H.spouts.splice(s.obj.idx, 1);
    }
    else if (s.kind === 'roof') {
      if (RF().remove(P(), s.floor, s.obj)) hooks.toast('Obrisani su i stubovi tog dela krova (Ctrl+Z vraća).');
    }
    else if (s.kind === 'column' || s.kind === 'deck') {
      if (state.mode !== 'raspored' && !(s.kind === 'column' && roofing())) { hooks.toast('Stubove, trem i terasu možeš da obrišeš u koraku „Raspored“.'); return; }
      if (s.kind === 'column') P().floors[s.floor].columns = PO().columns(P(), s.floor).filter(q => q !== s.obj);
      else if (PO().removeDeck(P(), s.floor, s.obj)) hooks.toast('Obrisani su i stubovi koji su je nosili (Ctrl+Z vraća).');
    }
    else if (s.kind === 'wall') {
      if (state.mode !== 'raspored') { hooks.toast('Zid možeš da obrišeš u koraku „Raspored“.'); return; }
      f.walls = f.walls.filter(w => w !== s.obj); M.invalidate(); M.clampOpenings(f);
    } else if (s.kind === 'front') {
      if (s.vertex != null && s.obj.points.length > 3) s.obj.points.splice(s.vertex, 1);
      else P().front = null;
    }
    else if (s.kind === 'opening') f.openings = f.openings.filter(o => o !== s.obj);
    else if (s.kind === 'surface') {
      if (s.vertex != null && s.obj.points.length > 3) s.obj.points.splice(s.vertex, 1);
      else y.surfaces = y.surfaces.filter(x => x !== s.obj);
    } else if (s.kind === 'plot') {
      if (s.vertex != null && s.obj.points.length > 3) {
        s.obj.points.splice(s.vertex, 1);
        if (s.obj.street >= s.vertex) s.obj.street--;
        P().fence.skip = P().fence.skip.filter(i => i !== s.vertex).map(i => (i > s.vertex ? i - 1 : i));
      }
      else { hooks.toast('Plac mora imati bar 3 tačke. Izaberi tačku koju brišeš.'); return; }
    } else if (s.kind === 'room') {
      if (state.mode === 'raspored') return roomAction('remove');
      if (state.mode === 'grejanje' || state.mode === 'instalacije') return;
      hooks.toast('Sobu možeš da obrišeš u koraku „Raspored“.'); return;
    }
    else return;
    state.selection = null;
    M.commit(s.kind === 'wall' ? { keep: 'edit' } : null);
    hooks.select();
  }

  function pasteGroup(data, at) {
    const items = data.items.map(o => Object.assign(copy(o), { id: M.uid() }));
    const surfaces = data.surfaces.map(o => Object.assign(copy(o), { id: M.uid() }));
    const b = groupBounds({ items, surfaces });
    const dx = at ? round(at.x - b.x1 - b.w / 2) : 40, dy = at ? round(at.y - b.y1 - b.h / 2) : 40;
    for (const it of items) { it.x += dx; it.y += dy; }
    for (const s of surfaces) for (const q of s.points) { q.x += dx; q.y += dy; }
    itemList().push(...items);
    P().yard.surfaces.push(...surfaces);
    M.commit();
    selectMany(items, surfaces);
  }

  function duplicate(source, at) {
    const sel = state.selection;
    if (!source && sel && sel.kind === 'multi') return pasteGroup(sel);
    if (!source && sel && sel.kind === 'room' && state.mode === 'raspored') return roomAction('duplicate');
    if (!source && sel && sel.kind === 'roof') {
      const clone = Object.assign(copy(sel.obj), { id: M.uid(), deck: '', name: '' }), b = G.bounds(RF().outline(clone));
      clone.x += b.w + 50;
      const i = RF().floorFor(P(), clone);
      RF().add(P(), i, clone);
      RF().placePosts(P(), i, clone, RF().tagOf(clone), RF().postsOf(P(), sel.floor, RF().tagOf(sel.obj))[0]);
      M.commit(); select({ kind: 'roof', obj: clone, floor: i });
      return;
    }
    if (!source && sel && (sel.kind === 'column' || sel.kind === 'deck') && !roofing()) {
      const f = P().floors[sel.floor], clone = Object.assign(copy(sel.obj), { id: M.uid() });
      if (sel.kind === 'column') { delete clone.auto; clone.x += clone.w + 100; f.columns.push(clone); }
      else { clone.under = ''; const b = G.bounds(PO().outline(clone)); clone.x += b.w + 50; f.decks.push(clone); }
      M.commit(); select({ kind: sel.kind, obj: clone, floor: sel.floor });
      return;
    }
    if (sel && (sel.kind === 'point' || sel.kind === 'stair' || sel.kind === 'column' || sel.kind === 'deck')) return;
    const s = source || (sel && { kind: sel.kind, data: sel.obj });
    if (!s) return;
    if (s.kind === 'item') {
      const it = Object.assign(copy(s.data), { id: M.uid() });
      if (at) { it.x = round(at.x); it.y = round(at.y); } else { it.x += 30; it.y += 30; }
      itemList().push(it); M.commit(); select({ kind: 'item', obj: it });
    } else if (s.kind === 'surface') {
      const surf = Object.assign(copy(s.data), { id: M.uid() });
      surf.points.forEach(q => { q.x += 60; q.y += 60; });
      P().yard.surfaces.push(surf); M.commit(); select({ kind: 'surface', obj: surf });
    }
  }

  function rotate(deg) {
    if (state.tool === 'item' || state.tool === 'stair' || state.tool === 'column') { ghostRot = (ghostRot + deg + 360) % 360; hover(pointer); redraw(); return; }
    const s = state.selection;
    if (s && s.kind === 'item') { s.obj.rot = (s.obj.rot + deg + 360) % 360; M.commit(); }
    else if (s && s.kind === 'stair') { ST().reshape(P(), s.floor, s.obj, { rot: (s.obj.rot + deg + 360) % 360 }); M.commit(); }
    else if (s && s.kind === 'column') { s.obj.rot = (s.obj.rot + deg + 360) % 360; M.commit(); }
    else if (s && s.kind === 'deck' && !roofing()) { PO().change(P(), s.floor, s.obj, { rot: (s.obj.rot + deg + 360) % 360 }); M.commit(); }
    else if (s && s.kind === 'roof') { RF().change(P(), s.floor, s.obj, { rot: (s.obj.rot + deg + 360) % 360 }); M.commit(); }
    else if (s && s.kind === 'multi') {
      const b = groupBounds(s), cx = b.x1 + b.w / 2, cy = b.y1 + b.h / 2, a = deg * Math.PI / 180;
      const turn = q => {
        const x = q.x - cx, y = q.y - cy;
        q.x = Math.round((cx + x * Math.cos(a) - y * Math.sin(a)) * 10) / 10;
        q.y = Math.round((cy + x * Math.sin(a) + y * Math.cos(a)) * 10) / 10;
      };
      for (const it of s.items) { turn(it); it.rot = (it.rot + deg + 360) % 360; }
      for (const sf of s.surfaces) sf.points.forEach(turn);
      M.commit();
    } else if (s && s.kind === 'room' && state.mode === 'raspored') roomAction('rotate');
  }

  function key(e) {
    if (!P() || document.querySelector('dialog[open]')) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
    if (state.mode === '3d' || state.mode === 'predmer') {
      if (ctrl && (k === 'z' || k === 'y')) { e.preventDefault(); k === 'y' || e.shiftKey ? M.redo() : M.undo(); }
      return;
    }
    if (drag) return;
    if (ctrl && k === 'a') { e.preventDefault(); return selectAll(); }
    if (e.code === 'Space') { if (tag !== 'button' && tag !== 'summary') { spaceDown = true; e.preventDefault(); } return; }
    if (state.tool === 'wall' && chain && !ctrl) {
      const D = state.draw;
      if (/^[0-9]$/.test(e.key) || e.key === ',' || e.key === '.') return setDraw(D.field, D[D.field] + e.key);
      if (e.key === 'Backspace' && D[D.field]) { e.preventDefault(); return setDraw(D.field, D[D.field].slice(0, -1)); }
      if (e.key === 'Tab' && tag !== 'button') { e.preventDefault(); D.field = D.field === 'len' ? 'angle' : 'len'; hooks.wallbar(); return; }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (D.len !== '' || D.angle !== '') commitDraw(e.shiftKey); else finishChain();
        return;
      }
    }
    if (e.key === 'Enter' && poly) return finishPoly();
    if (e.key === 'Escape') return cancel();
    if (ctrl && k === 'z') { e.preventDefault(); if (chain) finishChain(); e.shiftKey ? M.redo() : M.undo(); return; }
    if (ctrl && k === 'y') { e.preventDefault(); M.redo(); return; }
    if (ctrl && k === 'd') { e.preventDefault(); duplicate(); return; }
    if (ctrl && k === 'c' && state.selection) {
      const sel = state.selection;
      if (sel.kind === 'multi') clipboard = { kind: 'multi', data: copy({ items: sel.items, surfaces: sel.surfaces }) };
      else if (sel.kind === 'item' || sel.kind === 'surface') clipboard = { kind: sel.kind, data: copy(sel.obj) };
      return;
    }
    if (ctrl && k === 'v' && clipboard) {
      if (clipboard.kind === 'multi') {
        const yardGroup = clipboard.data.surfaces.length || clipboard.data.items.some(i => PD.ITEMS[i.type].out);
        if (state.mode === (yardGroup ? 'dvoriste' : 'enterijer')) pasteGroup(clipboard.data, pointer);
        return;
      }
      if ((clipboard.kind === 'item') && (state.mode === 'enterijer' || state.mode === 'dvoriste')) duplicate(clipboard, pointer);
      else if (clipboard.kind === 'surface' && state.mode === 'dvoriste') duplicate(clipboard);
      return;
    }
    if (ctrl) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return remove(); }
    if (e.key.startsWith('Arrow') && state.selection) {
      e.preventDefault();
      const d = e.shiftKey ? 10 : 1;
      const dx = k === 'arrowleft' ? -d : k === 'arrowright' ? d : 0, dy = k === 'arrowup' ? -d : k === 'arrowdown' ? d : 0;
      const s = state.selection;
      if (s.kind === 'item') { s.obj.x += dx; s.obj.y += dy; }
      else if (s.kind === 'surface') s.obj.points.forEach(q => { q.x += dx; q.y += dy; });
      else if (s.kind === 'point') { s.obj.x += dx; s.obj.y += dy; delete s.obj.auto; }
      else if (s.kind === 'stair') { s.obj.x += dx; s.obj.y += dy; }
      else if (s.kind === 'column') { s.obj.x += dx; s.obj.y += dy; delete s.obj.auto; }
      else if (s.kind === 'deck' && !roofing()) PO().change(P(), s.floor, s.obj, { x: s.obj.x + dx, y: s.obj.y + dy });
      else if (s.kind === 'roof') RF().change(P(), s.floor, s.obj, { x: s.obj.x + dx, y: s.obj.y + dy });
      else if (s.kind === 'house') moveHouse(dx, dy);
      else if (s.kind === 'multi') {
        s.items.forEach(q => { q.x += dx; q.y += dy; });
        s.surfaces.forEach(sf => sf.points.forEach(q => { q.x += dx; q.y += dy; }));
      }
      else return;
      M.commit(); return;
    }
    if (k === 'r') return rotate(e.shiftKey ? 15 : 90);
    if (k === 'f') return fit();
    if (k === 'v') return setTool('select');
    if (k === 'm') return setTool('measure');
    if (roofing() && k === 'k') return setTool('roof');
    if (state.mode === 'raspored') {
      if (k === 'z') return setTool('wall');
      if (k === 's') return setTool('room');
      if (k === 'd') return setTool('opening', 'vrata');
      if (k === 'p') return setTool('opening', 'prozor');
    }
  }

  function init(el) {
    canvas = el; ctx = el.getContext('2d');
    /* dva prsta: zum i pomeranje crteža */
    const fingers = new Map();
    let pinch = null;
    const mid = () => { const [a, b] = [...fingers.values()], r = canvas.getBoundingClientRect(); return { x: ((a.x + b.x) / 2 - r.left) * dpr, y: ((a.y + b.y) / 2 - r.top) * dpr, d: Math.hypot(a.x - b.x, a.y - b.y) * dpr }; };
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch') return;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size < 2) return;
      drag = null; state.preview = null;
      if (fingers.size === 2) pinch = mid();
      e.stopImmediatePropagation(); e.preventDefault(); redraw();
    }, true);
    canvas.addEventListener('pointermove', e => {
      if (!fingers.has(e.pointerId)) return;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size < 2 || !pinch) return;
      const now = mid();
      state.view.ox += now.x - pinch.x; state.view.oy += now.y - pinch.y;
      if (pinch.d > 8 * dpr) zoom(now.d / pinch.d, { x: now.x, y: now.y });
      pinch = now;
      e.stopImmediatePropagation(); e.preventDefault();
    }, true);
    const lift = e => {
      if (!fingers.delete(e.pointerId)) return;
      if (pinch) { if (fingers.size < 2) pinch = null; e.stopImmediatePropagation(); }
    };
    canvas.addEventListener('pointerup', lift, true);
    canvas.addEventListener('pointercancel', lift, true);
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', () => { if (!drag && state.tool !== 'select' && state.tool !== 'measure' && !chain) { state.preview = null; redraw(); } });
    canvas.addEventListener('dblclick', dblclick);
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('dragover', e => e.preventDefault());
    canvas.addEventListener('drop', e => {
      const type = e.dataTransfer.getData('text/planer-item');
      if (!PD.ITEMS[type]) return;
      e.preventDefault();
      ghostRot = 0;
      const it = newItem(type, toWorld(screenPos(e)));
      snapItemToWall(it);
      itemList().push(it);
      setTool('select');
      M.commit();
      select({ kind: 'item', obj: it });
    });
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-Math.max(-300, Math.min(300, e.deltaY)) * 0.0015), screenPos(e)); }, { passive: false });
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', e => { if (e.code === 'Space') spaceDown = false; });
    new ResizeObserver(resize).observe(canvas.parentElement);
    window.addEventListener('resize', resize);
    resize();
  }

  const drawing = () => state.tool === 'wall' && !!chain;

  return { state, hooks, init, drawing, setDraw, cycleReference, flipSide, commitDraw, finishChain, redraw, resize, fit, zoom, setTool, setMode, select, selectMany, selectAll, align, roomAction, refreshSelection, remove, duplicate, rotate, moveHouse, rotateHouse, floor, outdoor, cancel };
})();
