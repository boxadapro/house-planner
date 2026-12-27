/* Crtanje plana na platnu - koristi se i za ekran i za PDF/PNG. */
window.PD = window.PD || {};

PD.render = (function () {
  const G = PD.geo, M = PD.model;
  const ACCENT = '#0f8b7e';

  const fmt = (v, d = 2) => v.toFixed(d).replace('.', ',');
  const m = cm => fmt(cm / 100) + ' m';
  const m2 = cm2 => fmt(cm2 / 10000, 1) + ' m²';
  const DIRS = ['S', 'SI', 'I', 'JI', 'J', 'JZ', 'Z', 'SZ'];

  function path(c, pts, add) {
    if (!add) c.beginPath();
    pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p.x, p.y));
    c.closePath();
  }

  /* Strane sveta na koje gledaju prozori date sobe. */
  function windowSides(project, floor, room) {
    const out = new Set();
    for (const o of floor.openings) {
      if (!['prozor', 'veliki', 'balkonski', 'balkonska'].includes(o.type)) continue;
      const w = floor.walls.find(x => x.id === o.wall);
      if (!w) continue;
      const L = G.dist(w.a, w.b) || 1;
      const ux = (w.b.x - w.a.x) / L, uy = (w.b.y - w.a.y) / L;
      const px = w.a.x + ux * o.pos, py = w.a.y + uy * o.pos;
      for (const s of [1, -1]) {
        const k = (w.t / 2 + 8) * s;
        if (!G.pointInPolygon({ x: px - uy * k, y: py + ux * k }, room.poly)) continue;
        const dx = uy * s, dy = -ux * s; /* smer ka spolja */
        const screen = Math.atan2(dx, -dy) * 180 / Math.PI;
        out.add(DIRS[((Math.round((screen - project.north) / 45) % 8) + 8) % 8]);
      }
    }
    return [...out];
  }

  /* o: { view:{scale,ox,oy}, width, height, k (pikseli po "ekranskoj tački"), project, floorIndex, mode,
          show:{grid,dims,furniture,labels,yard,roof}, grid, selection, preview, export } */
  function draw(c, o) {
    const { view, k, project, mode } = o;
    const roofing = mode === 'krov';
    const outdoor = mode === 'plac' || mode === 'dvoriste' || roofing;
    const roofView = roofing || (outdoor && o.show.roof);
    const floor = project.floors[outdoor ? 0 : o.floorIndex];
    const px = v => v * k / view.scale; /* ekranske tačke -> cm */
    const sx = p => ({ x: p.x * view.scale + view.ox, y: p.y * view.scale + view.oy });
    const world = () => c.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    const screen = () => c.setTransform(1, 0, 0, 1, 0, 0);

    function text(str, x, y, opt = {}) {
      const size = (opt.size || 12) * k;
      c.font = `${opt.bold ? '600 ' : ''}${size}px "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
      c.textAlign = opt.align || 'center';
      c.textBaseline = 'middle';
      c.save();
      c.translate(x, y);
      if (opt.angle) c.rotate(opt.angle);
      if (opt.halo !== false) { c.lineJoin = 'round'; c.lineWidth = 3.5 * k; c.strokeStyle = 'rgba(255,255,255,0.86)'; c.strokeText(str, 0, 0); }
      c.fillStyle = opt.color || '#222a31';
      c.fillText(str, 0, 0);
      c.restore();
    }

    function edgeLabel(a, b, str, offset, color) {
      const A = sx(a), B = sx(b);
      const L = Math.hypot(B.x - A.x, B.y - A.y);
      if (L < 34 * k) return;
      let ang = Math.atan2(B.y - A.y, B.x - A.x);
      const nx = -(B.y - A.y) / L, ny = (B.x - A.x) / L;
      if (ang > Math.PI / 2 + 0.01 || ang < -Math.PI / 2 + 0.01) ang += Math.PI;
      text(str, (A.x + B.x) / 2 + nx * offset * k, (A.y + B.y) / 2 + ny * offset * k, { size: 11, angle: ang, color });
    }

    const indoorHeat = mode === 'grejanje' || (mode === 'enterijer' && o.show.heating !== false);
    const heat = (indoorHeat || (outdoor && !roofing && o.show.furniture)) && PD.heat.used(project) ? PD.heat.compute(project) : null;
    const framing = mode === 'konstrukcija', walling = mode === 'zidovi' || framing, wiring = mode === 'instalacije';

    screen();
    c.fillStyle = project.type === 'kuca' && !o.export ? '#e9ede4' : o.export ? '#ffffff' : '#f4f5f6';
    c.fillRect(0, 0, o.width, o.height);

    /* mreža */
    if (o.show.grid) {
      let step = 100;
      while (step * view.scale < 18 * k) step *= 5;
      c.lineWidth = 1;
      for (const [size, off, total, vert] of [[o.width, view.ox, o.height, true], [o.height, view.oy, o.width, false]]) {
        const first = Math.floor(-off / view.scale / step);
        for (let i = first; i * step * view.scale + off < size; i++) {
          const v = Math.round(i * step * view.scale + off) + 0.5;
          c.strokeStyle = i % 5 === 0 ? 'rgba(60,80,100,0.17)' : 'rgba(60,80,100,0.08)';
          c.beginPath();
          if (vert) { c.moveTo(v, 0); c.lineTo(v, total); } else { c.moveTo(0, v); c.lineTo(total, v); }
          c.stroke();
        }
      }
    }

    /* ---------- plac i dvorište ---------- */
    const isStan = project.type === 'stan';
    const upper = !outdoor && o.floorIndex > 0;
    if (!isStan && o.show.yard) {
      world();
      c.save();
      if (!outdoor) c.globalAlpha = upper ? 0.18 : 0.4;
      else if (roofing) c.globalAlpha = 0.5;
      if (project.plot) {
        path(c, project.plot.points);
        c.fillStyle = PD.pattern(c, 'grass', '#b4d194'); c.fill();
      }
      if (project.front) {
        drawStreet();
        path(c, project.front.points);
        c.fillStyle = PD.pattern(c, 'grass', '#c5d9a6'); c.fill();
      }
      for (const s of project.yard.surfaces) {
        const def = PD.SURFACES[s.type];
        path(c, s.points);
        c.fillStyle = PD.pattern(c, def.kind, def.color); c.fill();
        c.strokeStyle = 'rgba(50,55,50,0.35)'; c.lineWidth = px(1); c.stroke();
      }
      c.restore();
    }
    if (!isStan && project.plot && o.show.yard) {
      world();
      const pts = project.plot.points;
      path(c, pts);
      c.strokeStyle = '#4d6b35'; c.lineWidth = px(2.2); c.setLineDash([px(11), px(5)]); c.stroke(); c.setLineDash([]);
      if (project.front) {
        path(c, project.front.points);
        c.strokeStyle = '#8c7632'; c.lineWidth = px(1.6); c.setLineDash([px(5), px(4)]); c.stroke(); c.setLineDash([]);
      }
      if (!project.front && project.plot.street >= 0 && project.plot.street < pts.length) {
        const a = pts[project.plot.street], b = pts[(project.plot.street + 1) % pts.length];
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y);
        c.strokeStyle = '#55595f'; c.lineWidth = px(5); c.stroke();
      }
    }

    const yardItems = layer => {
      if (isStan || !o.show.yard || !o.show.furniture) return;
      world();
      c.save();
      if (!outdoor) c.globalAlpha = upper ? 0.15 : 0.35;
      else if (roofing) c.globalAlpha = 0.45;
      for (const it of project.yard.items) if (layer(PD.ITEMS[it.type].layer)) PD.drawItem(c, it, px(1));
      c.restore();
    };
    yardItems(l => l < 2);

    /* ---------- sprat ispod, kao senka ---------- */
    if (upper && !o.export) {
      world();
      c.strokeStyle = 'rgba(90,100,115,0.22)'; c.lineCap = 'square';
      for (const w of project.floors[o.floorIndex - 1].walls) { c.lineWidth = w.t; c.beginPath(); c.moveTo(w.a.x, w.a.y); c.lineTo(w.b.x, w.b.y); c.stroke(); }
    }

    /* ---------- sobe ---------- */
    const an = M.analysis(floor);
    world();
    const roofData = roofView && !isStan ? PD.ext.roof(project) : null;
    if (roofView) {
      /* gledano odozgo: etaža po etaža, ploče trema i terasa, pa krovovi od nižeg ka višem */
      project.floors.forEach((f, i) => {
        world();
        if (f.walls.length) for (const outline of M.analysis(f).outlines) { path(c, outline); c.fillStyle = '#d9d4ca'; c.fill(); c.strokeStyle = '#8b847a'; c.lineWidth = px(1); c.stroke(); }
        drawPorchTops(i);
      });
      if (roofData) {
        world();
        PD.roofs.drawFaces(c, project, roofData, px);
        /* paneli, krovni prozori i dimnjaci */
        const extra = PD.ext.extras(project, roofData);
        c.lineWidth = px(1);
        for (const s of extra.windows) { path(c, s.pts(8)); c.fillStyle = '#a9d0e8'; c.fill(); c.strokeStyle = '#48555f'; c.stroke(); }
        for (const s of extra.panels) { path(c, s.pts); c.fillStyle = '#254372'; c.fill(); c.strokeStyle = '#d3dbe2'; c.stroke(); }
        if (roofing && project.house.gutters) {
          const sel = o.selection && o.selection.kind === 'spout' ? o.selection.obj.idx : -1;
          c.strokeStyle = 'rgba(47,111,159,0.55)'; c.lineWidth = px(3);
          for (const { p, q } of PD.roofs.gutterLines(roofData)) { c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke(); }
          PD.roofs.spouts(project, roofData).forEach((s, k) => {
            c.beginPath(); c.arc(s.x, s.y, px(k === sel ? 8 : 6), 0, Math.PI * 2);
            c.fillStyle = k === sel ? '#e0922b' : '#2f6f9f'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = px(1.5); c.stroke();
          });
        }
        for (const q of extra.chimneys) { c.fillStyle = '#8d4a38'; c.fillRect(q.x - 28, q.y - 28, 56, 56); c.strokeStyle = '#2f3438'; c.strokeRect(q.x - 28, q.y - 28, 56, 56); c.fillStyle = '#2f3438'; c.fillRect(q.x - 12, q.y - 12, 24, 24); }
      }
      if (roofing && o.show.under !== false) drawUnder();
    } else {
      for (const room of an.rooms) {
        const meta = room.meta || {};
        const def = PD.FLOORS[meta.floor || 'bez'];
        c.beginPath(); path(c, room.poly, true); room.holes.forEach(h => path(c, h, true));
        const plain = o.show.plain || walling || wiring || mode === 'grejanje';
        c.fillStyle = plain ? '#ffffff' : def.kind === 'plain' ? meta.floorColor || def.color : PD.pattern(c, def.kind, meta.floorColor || def.color, meta.floorRot || 0);
        c.fill('evenodd');
        if (mode === 'grejanje' && heat) {
          /* nijansa prema potrebnoj snazi po kvadratu */
          const entry = heat.floors[o.floorIndex].rooms.find(e => e.room === room || (e.room.label.x === room.label.x && e.room.label.y === room.label.y));
          if (entry && entry.heated) {
            const per = entry.q.total / (room.area / 10000);
            c.fillStyle = per < 50 ? 'rgba(90,170,90,0.16)' : per < 80 ? 'rgba(225,190,50,0.18)' : per < 120 ? 'rgba(235,135,40,0.2)' : 'rgba(215,70,50,0.22)';
            c.fill('evenodd');
          }
        }
        if (PD.decor.decorated(meta) && !plain) {
          c.save(); c.clip('evenodd');
          c.lineCap = 'square'; c.lineWidth = 18;
          for (const face of PD.decor.faceList(room)) {
            const spec = PD.decor.spec(meta, face.key), kind = PD.decor.FINISHES[spec.f].kind;
            c.strokeStyle = kind ? PD.pattern(c, kind, spec.c) : spec.c;
            c.beginPath();
            for (const e of face.edges) { c.moveTo(e.a.x, e.a.y); c.lineTo(e.b.x, e.b.y); }
            c.stroke();
          }
          c.restore();
        }
      }
    }

    const items = layer => {
      if (!o.show.furniture || outdoor || walling) return;
      world();
      c.save();
      if (mode === 'grejanje') c.globalAlpha = 0.35;
      if (wiring) c.globalAlpha = 0.45;
      for (const it of floor.items) if (layer(PD.ITEMS[it.type].layer)) PD.drawItem(c, it, px(1));
      c.restore();
    };
    if (!roofView) drawDecks();
    items(l => l === 0);
    if (heat && indoorHeat) drawLoops();
    if (!outdoor) drawStairs();

    /* ---------- zidovi i otvori ---------- */
    if (!roofView) {
      world();
      c.lineCap = 'butt';
      c.strokeStyle = '#333b44';
      for (const w of floor.walls) {
        const L = G.dist(w.a, w.b) || 1, ux = (w.b.x - w.a.x) / L, uy = (w.b.y - w.a.y) / L;
        /* produžetak popunjava ugao tačno do spoljne ivice susednog zida, i kada se debljine razlikuju */
        const extend = end => {
          let across = 0, any = false;
          for (const q of floor.walls) {
            if (q === w || G.projectOnSegment(end, q.a, q.b).d > 1.5) continue;
            any = true;
            const l = G.dist(q.a, q.b) || 1;
            if (Math.abs(ux * (q.b.y - q.a.y) / l - uy * (q.b.x - q.a.x) / l) >= 0.1) across = Math.max(across, q.t / 2);
          }
          return across || (any ? 0 : w.t / 2);
        };
        const s = extend(w.a), e = extend(w.b);
        c.lineWidth = w.t; c.beginPath(); c.moveTo(w.a.x - ux * s, w.a.y - uy * s); c.lineTo(w.b.x + ux * e, w.b.y + uy * e); c.stroke();
      }
      if (walling) drawLayers();
      if (framing) drawFraming();
      for (const op of floor.openings) drawOpening(c, floor, op, px);
      if (!outdoor && project.type === 'kuca') for (const op of PD.walls.spans(project, o.floorIndex)) drawOpening(c, floor, op, px, '#3a7ca5');
    }
    items(l => l === 1);
    items(l => l === 2);
    if (!isStan && o.show.yard) drawFence();
    yardItems(l => l === 2);
    if (!roofView) { drawPorches(); drawRoofGhosts(); }
    if (heat) drawHeaters();

    if (wiring && PD.install) {
      const r = pointRadius(view.scale, k), chosen = o.selection && o.selection.kind === 'point' ? o.selection.obj : null;
      world();
      for (const p of floor.points || []) {
        if (o.show[PD.install.def(p.type).group] === false) continue;
        PD.install.draw(c, p, r, { selected: p === chosen });
      }
    }

    /* nazivi koje je korisnik sam dao elementima */
    if (o.show.labels) {
      const named = roofing ? [] : outdoor ? (isStan ? [] : project.yard.items) : o.show.furniture ? floor.items : [];
      screen();
      for (const it of named) {
        if (it.name && it.w * view.scale > 30 * k) text(it.name, sx(it).x, sx(it).y, { size: 10.5 });
      }
    }

    function drawFence() {
      const segs = PD.ext.fence(project);
      if (!segs.length) return;
      world();
      c.save();
      if (!outdoor) c.globalAlpha = 0.4;
      const type = project.fence.type, col = PD.ext.fenceColor(project.fence);
      c.strokeStyle = col; c.lineCap = 'butt';
      for (const s of segs) {
        const line = (width, dash) => { c.lineWidth = Math.max(width, px(1.5)); c.setLineDash(dash || []); c.beginPath(); c.moveTo(s.a.x, s.a.y); c.lineTo(s.b.x, s.b.y); c.stroke(); };
        if (type === 'zidana') { line(22); c.strokeStyle = PD.shade(col, -0.3); line(3); c.strokeStyle = col; }
        else if (type === 'ziva') { c.lineCap = 'round'; line(50); c.strokeStyle = PD.shade(col, 0.2); c.lineWidth = 30; c.setLineDash([1, 38]); c.stroke(); c.strokeStyle = col; c.lineCap = 'butt'; }
        else {
          line(type === 'zica' ? 3 : 6);
          const L = G.dist(s.a, s.b), n = Math.max(1, Math.round(L / (type === 'zica' ? 250 : type === 'drvena' ? 40 : 100)));
          c.setLineDash([]); c.fillStyle = PD.shade(col, -0.25);
          for (let i = 0; i <= n; i++) {
            const size = Math.max(type === 'drvena' ? 11 : 13, px(3));
            c.fillRect(s.a.x + (s.b.x - s.a.x) * i / n - size / 2, s.a.y + (s.b.y - s.a.y) * i / n - size / 2, size, size);
          }
        }
      }
      c.restore();
    }

    function drawStreet() {
      const e = PD.ext.streetEdge(project.plot);
      if (!e) return;
      const size = PD.ext.frontSize(project);
      const at = (along, away) => ({ x: e.a.x + e.ux * along + e.nx * away, y: e.a.y + e.uy * along + e.ny * away });
      const from = size.from - 150, to = size.to + 150, d = size.depth + 8;
      path(c, [at(from, d), at(to, d), at(to, d + 250), at(from, d + 250)]);
      c.fillStyle = '#b4b8bc'; c.fill();
      c.beginPath(); c.moveTo(at(from, d + 190).x, at(from, d + 190).y); c.lineTo(at(to, d + 190).x, at(to, d + 190).y);
      c.strokeStyle = '#fff'; c.lineWidth = 8; c.setLineDash([60, 50]); c.stroke(); c.setLineDash([]);
    }

    /* čelična konstrukcija: stubovi u osnovi (presek na pola visine), grede poda ispod ove etaže */
    function drawFraming() {
      const F = PD.frame, fi = o.floorIndex, map = PD.build.info(project, floor);
      const fm = F.floorModel(project, fi);
      world();
      if (fm) {
        c.save(); c.setLineDash([px(7), px(5)]); c.lineCap = 'butt';
        c.strokeStyle = 'rgba(46,96,140,0.75)'; c.lineWidth = px(1.6);
        for (const j of fm.joists) { c.beginPath(); c.moveTo(j.x1, j.y1); c.lineTo(j.x2, j.y2); c.stroke(); }
        c.setLineDash([]); c.strokeStyle = '#d9822b'; c.lineWidth = px(3);
        for (const j of fm.trim) { c.beginPath(); c.moveTo(j.x1, j.y1); c.lineTo(j.x2, j.y2); c.stroke(); }
        c.restore();
      }
      for (const w of floor.walls) {
        const i = map.get(w.id), L = G.dist(w.a, w.b) || 1, ux = (w.b.x - w.a.x) / L, uy = (w.b.y - w.a.y) / L, nx = -uy, ny = ux;
        const model = F.wallAny(project, fi, w, i.comp, i.kind);
        if (!model) continue;
        const half0 = Math.max(w.t * 0.38, 3);
        for (const m of model.items) {
          if (m.role === 'strap' || m.role === 'noggin' || m.role === 'header' || m.role === 'sill' || m.role === 'cripple') continue;
          if (m.role === 'track') { if (m.z1 > 1) continue; }
          const full = m.z2 - m.z1 > 60;
          if (m.role !== 'track' && !full) continue;
          const half = m.role === 'col' ? Math.max(2, Math.min(m.h / 2, w.t / 2 - 1)) : half0;
          const x1 = m.x1, x2 = m.x2;
          const A = { x: w.a.x + ux * x1, y: w.a.y + uy * x1 }, B2 = { x: w.a.x + ux * x2, y: w.a.y + uy * x2 };
          if (m.role === 'track') { c.strokeStyle = 'rgba(93,122,144,0.55)'; c.lineWidth = px(1.2); c.beginPath(); c.moveTo(A.x + nx * half, A.y + ny * half); c.lineTo(B2.x + nx * half, B2.y + ny * half); c.moveTo(A.x - nx * half, A.y - ny * half); c.lineTo(B2.x - nx * half, B2.y - ny * half); c.stroke(); continue; }
          path(c, [{ x: A.x + nx * half, y: A.y + ny * half }, { x: B2.x + nx * half, y: B2.y + ny * half }, { x: B2.x - nx * half, y: B2.y - ny * half }, { x: A.x - nx * half, y: A.y - ny * half }]);
          c.fillStyle = F.COLORS[m.role] || '#7e9bb0'; c.fill();
        }
      }
    }

    /* zidovi po slojevima: blok, izolacija i malter u stvarnom odnosu debljina */
    function drawLayers() {
      const B = PD.build, map = B.info(project, floor);
      const list = floor.walls.map(w => ({ w, i: map.get(w.id) })).sort((p, q) => !!p.i.outward - !!q.i.outward);
      const normal = ({ w, i }) => {
        const L = G.dist(w.a, w.b) || 1;
        return i.outward || { x: -(w.b.y - w.a.y) / L, y: (w.b.x - w.a.x) / L };
      };
      for (const entry of list) {
        const { w, i } = entry, n = normal(entry), layers = B.layers(i.comp), total = B.thickness(i.comp);
        /* kraj sloja: kod ugla dva spoljna zida slojevi se spajaju koso */
        const end = (p, o) => {
          const base = { x: p.x + n.x * o, y: p.y + n.y * o };
          if (!i.outward) return base;
          const other = list.find(q => q.w !== w && q.i.outward && [q.w.a, q.w.b].some(e => G.dist(e, p) < 1.5) && Math.abs(n.x * normal(q).y - n.y * normal(q).x) > 0.2);
          if (!other) return base;
          const m = normal(other), k = o * other.w.t / w.t;
          const det = n.x * m.y - n.y * m.x;
          const r1 = o, r2 = k;
          return { x: p.x + (r1 * m.y - r2 * n.y) / det, y: p.y + (n.x * r2 - m.x * r1) / det };
        };
        let at = -w.t / 2;
        for (const layer of layers) {
          const next = at + layer.d * w.t / total;
          path(c, [end(w.a, at), end(w.b, at), end(w.b, next), end(w.a, next)]);
          c.fillStyle = layer.color; c.fill();
          c.strokeStyle = 'rgba(30,30,30,0.45)'; c.lineWidth = px(0.8); c.stroke();
          at = next;
        }
        if (!i.loose && Math.abs(w.t - total) > 0.05) {
          path(c, [end(w.a, -w.t / 2), end(w.b, -w.t / 2), end(w.b, w.t / 2), end(w.a, w.t / 2)]);
          c.strokeStyle = '#d9480f'; c.lineWidth = px(1.6); c.setLineDash([px(6), px(4)]); c.stroke(); c.setLineDash([]);
        }
      }
    }

    /* trem odnosno terase ove etaže (u planu dvorišta: prizemlje) */
    function drawDecks() {
      const i = outdoor ? 0 : o.floorIndex;
      for (const deck of PD.porch.decks(project, i)) {
        world();
        c.save();
        if (mode === 'grejanje' || wiring) c.globalAlpha = 0.6;
        PD.porch.drawDeck(c, project, i, deck, { px, plain: o.show.plain || walling || wiring || mode === 'grejanje' });
        c.restore();
      }
    }
    /* gledano odozgo (sa krovom) vide se ploče trema, terasa i nadstrešnice */
    function drawPorchTops(k) {
      const PO = PD.porch;
      world();
      for (const deck of PO.decks(project, k)) {
        if (!PO.hasCanopy(project, k, deck)) PO.drawDeck(c, project, k, deck, { px });
        else {
          path(c, PO.outline(deck)); c.fillStyle = PD.pattern(c, (PD.ext.COVERS[project.house.cover] || PD.ext.COVERS.crep)[1], project.house.roofColor, deck.rot); c.fill();
          c.strokeStyle = PD.shade(project.house.roofColor, -0.4); c.lineWidth = px(1.4); c.stroke();
        }
      }
    }
    /* u pogledu krova: zidovi ispod i stubovi, isprekidano */
    function drawUnder() {
      const PO = PD.porch;
      world();
      c.save();
      project.floors.forEach((f, i) => {
        if (f.walls.length) for (const outline of M.analysis(f).outlines) PO.drawGhost(c, outline, px, i ? 'rgba(25,60,110,0.75)' : 'rgba(30,35,40,0.65)');
        for (const q of PO.columns(project, i)) PO.drawGhost(c, PO.columnOutline(q, 2), px, 'rgba(20,25,30,0.85)');
      });
      c.restore();
    }
    /* obris krova koji počinje na ovoj etaži */
    function drawRoofGhosts() {
      const i = outdoor ? 0 : o.floorIndex;
      if (isStan || walling || wiring || mode === 'grejanje') return;
      world();
      for (const s of PD.roofs.list(project, i)) PD.porch.drawGhost(c, PD.roofs.outline(s), px, 'rgba(160,80,50,0.8)');
    }
    /* nazivi, površine i smer pada vode */
    function roofLabels() {
      const R = PD.roofs;
      screen();
      for (const a of R.slopes(roofData)) {
        const p = sx(a.at), L = 17 * k, tip = { x: p.x + a.dir.x * L, y: p.y + a.dir.y * L };
        c.beginPath(); c.moveTo(p.x - a.dir.x * L, p.y - a.dir.y * L); c.lineTo(tip.x, tip.y);
        for (const t of [-0.5, 0.5]) { const cos = Math.cos(t), sin = Math.sin(t); c.moveTo(tip.x, tip.y); c.lineTo(tip.x - (a.dir.x * cos - a.dir.y * sin) * 8 * k, tip.y - (a.dir.x * sin + a.dir.y * cos) * 8 * k); }
        c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 4 * k; c.stroke();
        c.strokeStyle = '#1f2a30'; c.lineWidth = 1.5 * k; c.stroke();
        if (roofing && L * 2 < 60 * k && view.scale * 200 > 60 * k) text(`${Math.round(a.pitch)}°`, p.x - a.dir.x * (L + 11 * k), p.y - a.dir.y * (L + 11 * k), { size: 10 });
      }
      const parts = R.all(project).map(e => ({ at: e.s, name: R.title(project, e.i, e.s), area: R.areaOf(roofData, e.s.id), w: e.s.w, h: e.s.h }));
      const main = roofData.faces.filter(f => !f.part && f.kind !== 'gable');
      if (main.length) {
        const biggest = main.reduce((a, b) => (Math.abs(G.area(b.pts)) > Math.abs(G.area(a.pts)) ? b : a));
        const b = G.bounds(main.flatMap(f => f.pts));
        parts.push({ at: G.labelPoint(biggest.pts), name: 'Glavni krov', area: R.areaOf(roofData, null), w: b.w, h: b.h });
      }
      for (const q of parts) {
        if (Math.min(q.w, q.h) * view.scale < 30 * k || Math.max(q.w, q.h) * view.scale < 80 * k) continue;
        const p = sx(q.at);
        /* natpis se spušta ispod strelice za nagib, ako ima mesta */
        const down = q.h * view.scale > 130 * k ? 36 : 24;
        text(q.name, p.x, p.y + down * k, { size: 11.5, bold: true });
        if (q.h * view.scale > 80 * k) text(`${fmt(q.area, 1)} m²`, p.x, p.y + (down + 14) * k, { size: 10.5 });
      }
    }
    /* stubovi ove etaže, a isprekidano ono što je iznad ili ispod */
    function drawPorches() {
      const i = outdoor ? 0 : o.floorIndex, PO = PD.porch;
      world();
      /* stubovi etaže ispod koji nose nešto na ovoj etaži */
      if (!outdoor && i > 0) {
        const held = PO.decks(project, i).map(d => PO.outline(Object.assign({}, d, { w: d.w + 40, h: d.h + 40 }))).concat(an.outlines);
        for (const s of PO.columns(project, i - 1)) if (held.some(q => G.pointInPolygon(s, q))) PO.drawGhost(c, PO.columnOutline(s), px, 'rgba(70,90,115,0.75)');
      }
      for (const deck of PO.decks(project, i + 1)) PO.drawGhost(c, PO.outline(deck), px, '#5b6f86');
      for (const s of PO.columns(project, i)) PO.drawColumn(c, s, { px, selected: o.selection && o.selection.kind === 'column' && o.selection.obj === s });
    }
    function porchLabels() {
      const i = outdoor ? 0 : o.floorIndex, PO = PD.porch;
      screen();
      for (const deck of PO.decks(project, i)) {
        const b = G.bounds(PO.outline(deck));
        if (b.w * view.scale < 46 * k || b.h * view.scale < 22 * k) continue;
        const p = sx(deck), full = b.h * view.scale > 42 * k;
        const above = PO.covered(project, i, deck);
        text(PO.kindName(project, i), p.x, p.y - (full ? 7 : 0) * k, { size: 12, bold: true });
        if (full) text(m2(PO.area(deck)) + (PO.hasCanopy(project, i, deck) ? ' · nadstrešnica' : above ? ' · terasa iznad' : ''), p.x, p.y + 8 * k, { size: 10.5 });
      }
      if (outdoor) return;
      for (const deck of PO.decks(project, i + 1)) {
        if (PO.decks(project, i).some(d => PD.geo.pointInPolygon(deck, PO.outline(d)))) continue;
        const b = G.bounds(PO.outline(deck));
        if (b.w * view.scale < 80 * k || b.h * view.scale < 22 * k) continue;
        const p = sx({ x: deck.x, y: b.y2 }); text('terasa iznad', p.x, p.y - 10 * k, { size: 10.5, color: '#46596f' });
      }
    }

    /* stepeništa sa ove etaže (gore) i otvori stepeništa sa etaže ispod (dole) */
    function drawStairs() {
      const chosen = o.selection && o.selection.kind === 'stair' ? o.selection.obj : null;
      const list = [];
      if (o.floorIndex > 0) for (const s of PD.stairs.list(project, o.floorIndex - 1)) list.push({ s, role: 'down' });
      for (const s of floor.stairs || []) list.push({ s, role: PD.stairs.connects(project, o.floorIndex) ? 'up' : 'none' });
      for (const { s, role } of list) {
        world();
        c.save();
        if (mode === 'grejanje' || wiring) c.globalAlpha = 0.6;
        PD.stairs.draw(c, PD.stairs.geometry(project, s), { role, px, selected: s === chosen });
        c.restore();
      }
    }
    function stairLabels() {
      const list = [];
      if (o.floorIndex > 0) for (const s of PD.stairs.list(project, o.floorIndex - 1)) list.push({ s, down: true });
      for (const s of floor.stairs || []) list.push({ s, down: false });
      screen();
      for (const { s, down } of list) {
        const geo = PD.stairs.geometry(project, s);
        if (s.w * view.scale < 34 * k) continue;
        const p = sx(PD.stairs.labelPoint(geo, down));
        const top = !down && !PD.stairs.connects(project, o.floorIndex);
        text(down ? 'DOLE' : top ? 'nema etaže iznad' : 'GORE', p.x, p.y, { size: 11, bold: true, color: down ? '#1c5f99' : '#8a3a08' });
        if (!down && !top && o.show.dims && s.w * view.scale > 60 * k) text(`${geo.n} × ${fmt(geo.r, 1)}/${fmt(geo.g, 0)}`, p.x, p.y + 13 * k, { size: 10, color: '#59646e' });
      }
    }

    function drawLoops() {
      world();
      for (const entry of heat.floors[o.floorIndex].rooms) for (const el of entry.elements) {
        if (el.kind !== 'petlje') continue;
        c.save();
        c.globalAlpha = mode === 'grejanje' ? 0.9 : 0.35;
        c.strokeStyle = PD.heat.SYSTEMS[el.electric ? 'elpodno' : 'podno'].color;
        c.lineWidth = Math.max(1.8, px(1.3)); c.lineJoin = 'round';
        if (el.electric) c.setLineDash([9, 5]);
        for (const line of el.paths) { c.beginPath(); line.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p.x, p.y)); c.stroke(); }
        c.restore();
      }
    }

    function drawHeaters() {
      const list = [];
      if (!outdoor) for (const entry of heat.floors[o.floorIndex].rooms) list.push(...entry.elements.filter(e => e.kind !== 'petlje'));
      /* spoljašnje jedinice vide se i na planu dvorišta */
      if (outdoor ? o.show.furniture && !roofView : indoorHeat) list.push(...heat.outdoor.filter(e => outdoor || e.floor === o.floorIndex));
      for (const el of list) {
        world();
        c.save();
        c.translate(el.x, el.y); c.rotate(el.rot * Math.PI / 180);
        PD.drawHeater(c, el, px(1));
        c.restore();
      }
      if (o.show.labels && mode === 'grejanje') {
        screen();
        const names = { kotao: el => (el.source === 'pumpa' ? 'unutr. jedinica' : el.source === 'daljinsko' ? 'podstanica' : 'kotao'), razdelnik: () => 'razdelnik', pumpaSpolja: () => 'toplotna pumpa' };
        for (const el of list) if (names[el.kind]) { const p = sx(el); text(names[el.kind](el), p.x, p.y + 15 * k, { size: 9.5, color: '#7a2d1d' }); }
      }
    }

    /* ---------- natpisi soba ---------- */
    if (o.show.labels && mode === 'grejanje' && heat) {
      screen();
      for (const entry of heat.floors[o.floorIndex].rooms) {
        const b = G.bounds(entry.room.poly), p = sx(entry.room.label);
        if (b.w * view.scale < 40 * k || b.h * view.scale < 30 * k) continue;
        text(entry.name, p.x, p.y - 14 * k, { size: b.w * view.scale < 90 * k ? 10 : 12, bold: true });
        text(entry.heated ? `${entry.ti} °C · ${Math.round(entry.q.total / 10) * 10} W` : 'bez grejanja', p.x, p.y + 1 * k, { size: 10.5 });
        if (entry.system && entry.system !== 'bez' && b.h * view.scale > 56 * k) text(PD.heat.SYSTEMS[entry.system].short, p.x, p.y + 15 * k, { size: 10, color: PD.heat.SYSTEMS[entry.system].color });
      }
    } else if (o.show.labels && !outdoor) {
      screen();
      /* natpis sobe se sklanja sa stepeništa */
      const flights = [o.floorIndex - 1, o.floorIndex].flatMap(i => PD.stairs.list(project, i).map(s => PD.stairs.geometry(project, s).outline));
      const clear = (room, q) => [-55, 0, 55].every(dx => { const at = { x: q.x + dx, y: q.y }; return G.pointInPolygon(at, room.poly) && !flights.some(f => G.pointInPolygon(at, f)); });
      const spot = room => {
        const q = room.label;
        if (!flights.some(f => G.pointInPolygon(q, f))) return q;
        const near = flights.flatMap(f => { const e = G.bounds(f); return [{ x: q.x, y: e.y2 + 55 }, { x: q.x, y: e.y1 - 55 }, { x: e.x2 + 75, y: q.y }, { x: e.x1 - 75, y: q.y }]; });
        return near.filter(c => clear(room, c)).sort((m, n) => G.dist(m, q) - G.dist(n, q))[0] || q;
      };
      for (const room of an.rooms) {
        const b = G.bounds(room.poly);
        const p = sx(spot(room));
        /* u planu instalacija natpis ide ispod plafonskog svetla */
        if (wiring && b.h * view.scale > 90 * k) p.y += 34 * k;
        const wPx = b.w * view.scale, hPx = b.h * view.scale;
        if (wPx < 38 * k || hPx < 26 * k) continue;
        const name = room.meta ? room.meta.name : 'Soba';
        const size = wPx < 90 * k ? 10 : 12.5;
        const full = hPx > 56 * k && wPx > 80 * k;
        text(name, p.x, p.y - (full ? 14 : 7) * k, { size, bold: true });
        text(m2(room.area), p.x, p.y + (full ? 1 : 7) * k, { size: size - 1 });
        const rect = room.poly.length === 4 && Math.abs(Math.abs(G.area(room.poly)) - b.w * b.h) < 200;
        if (full && rect && o.show.dims && !o.show.wallDims && !walling) text(`${fmt(b.w / 100)} × ${fmt(b.h / 100)}`, p.x, p.y + 15 * k, { size: size - 2, color: '#59646e' });
      }
    }
    if (outdoor && !roofView && o.show.labels && an.outlines.length) {
      screen();
      const big = an.outlines.reduce((a, b) => Math.abs(G.area(a)) > Math.abs(G.area(b)) ? a : b);
      const p = sx(G.labelPoint(big));
      text(project.name.length > 28 ? 'Kuća' : project.name, p.x, p.y - 8 * k, { size: 12.5, bold: true });
      text('osnova ' + m2(an.footprint), p.x, p.y + 8 * k, { size: 11 });
    }
    if (outdoor && !roofing && o.show.labels && project.front && !isStan && o.show.yard) {
      const e = PD.ext.streetEdge(project.plot);
      if (e) {
        screen();
        const size = PD.ext.frontSize(project), p = sx({ x: e.a.x + e.ux * e.L * 0.2 + e.nx * (size.depth + 130), y: e.a.y + e.uy * e.L * 0.2 + e.ny * (size.depth + 130) });
        text('Ulica', p.x, p.y, { size: 12, bold: true, color: '#3d444a' });
      }
    }
    if (outdoor && !roofing && o.show.labels) {
      screen();
      for (const s of project.yard.surfaces) {
        const b = G.bounds(s.points);
        if (b.w * view.scale < 80 * k || b.h * view.scale < 34 * k) continue;
        const p = sx(G.labelPoint(s.points));
        text(PD.SURFACES[s.type].name, p.x, p.y, { size: 10.5, color: '#2f3a2c' });
      }
    }

    if (o.show.labels && !outdoor) stairLabels();
    if (o.show.labels && !roofView) porchLabels();
    if (o.show.labels && roofData) roofLabels();

    /* ---------- kote ---------- */
    if (o.show.dims) {
      screen();
      if (roofing && roofData && roofData.faces.length) {
        const b = G.bounds(roofData.faces.flatMap(f => f.pts));
        dimLine(sx({ x: b.x1, y: b.y1 }), sx({ x: b.x2, y: b.y1 }), 0, -24 * k, m(b.w));
        dimLine(sx({ x: b.x1, y: b.y1 }), sx({ x: b.x1, y: b.y2 }), -24 * k, 0, m(b.h));
      }
      if (!isStan && project.plot && outdoor && !roofing && o.show.yard) {
        const pts = project.plot.points, sign = G.area(pts) > 0 ? -1 : 1;
        pts.forEach((a, i) => edgeLabel(a, pts[(i + 1) % pts.length], m(G.dist(a, pts[(i + 1) % pts.length])), 13 * sign, '#3c5a26'));
        if (project.front) {
          const f = project.front.points, fsign = G.area(f) > 0 ? -1 : 1;
          f.forEach((a, i) => {
            const b = f[(i + 1) % f.length], mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            if (G.distToEdges(mid, pts) > 20) edgeLabel(a, b, m(G.dist(a, b)), 13 * fsign, '#7a6424');
          });
        }
      }
      if (!outdoor && floor.walls.length) {
        const all = an.outlines.length ? an.outlines.flat() : [];
        for (const w of floor.walls) all.push(w.a, w.b);
        const b = G.bounds(all);
        dimLine(sx({ x: b.x1, y: b.y1 }), sx({ x: b.x2, y: b.y1 }), 0, -26 * k, m(b.w));
        dimLine(sx({ x: b.x1, y: b.y1 }), sx({ x: b.x1, y: b.y2 }), -26 * k, 0, m(b.h));
      }
      /* unutrašnje mere svake stranice sobe */
      if (walling && o.show.labels) {
        const map = PD.build.info(project, floor);
        const named = new Map(PD.build.sides(project, floor).map(s => [s.longest.id, s.name]));
        for (const w of floor.walls) {
          const out = map.get(w.id).outward, L = G.dist(w.a, w.b) || 1;
          /* spoljna strana dobija jedan natpis, na svom najdužem delu */
          if (out && !named.has(w.id)) continue;
          const side = ((w.b.x - w.a.x) * (out ? out.y : 1) - (w.b.y - w.a.y) * (out ? out.x : 0)) >= 0 ? 1 : -1;
          /* natpis ide na sredinu najdužeg dela zida bez spojeva i otvora */
          const busy = floor.openings.filter(op => op.wall === w.id).map(op => [op.pos - op.w / 2, op.pos + op.w / 2]);
          for (const other of floor.walls) if (other !== w) for (const end of [other.a, other.b]) {
            const pr = G.projectOnSegment(end, w.a, w.b);
            if (pr.d < 1.5) busy.push([pr.t * L - other.t / 2, pr.t * L + other.t / 2]);
          }
          let at = 0, best = [0, 0];
          for (const [from, to] of [...busy.sort((p, q) => p[0] - q[0]), [L, L]]) {
            if (from - at > best[1] - best[0]) best = [at, from];
            at = Math.max(at, to);
          }
          const point = d => ({ x: w.a.x + (w.b.x - w.a.x) * d / L, y: w.a.y + (w.b.y - w.a.y) * d / L });
          const mid = (best[0] + best[1]) / 2, half = Math.max(best[1] - best[0], 60) / 2;
          edgeLabel(point(mid - half), point(mid + half), (named.has(w.id) ? named.get(w.id) + ' · ' : '') + PD.build.cm(w.t) + ' cm', -side * (w.t / 2 * view.scale / k + 10), '#26313a');
        }
      }
      if (o.show.wallDims && !outdoor) for (const room of an.rooms) {
        room.poly.forEach((a, i) => {
          const b = room.poly[(i + 1) % room.poly.length];
          if (G.dist(a, b) >= 60) edgeLabel(a, b, fmt(G.dist(a, b) / 100), 9, '#9a4520');
        });
      }
      if (o.show.openingDims && !outdoor) for (const op of floor.openings) {
        const w = floor.walls.find(x => x.id === op.wall);
        if (!w) continue;
        const L = G.dist(w.a, w.b) || 1, at = d => ({ x: w.a.x + (w.b.x - w.a.x) * d / L, y: w.a.y + (w.b.y - w.a.y) * d / L });
        edgeLabel(at(op.pos - op.w / 2), at(op.pos + op.w / 2), String(Math.round(op.w)), 0, '#1c5f99');
      }
    }

    function dimLine(a, b, dx, dy, label) {
      const A = { x: a.x + dx, y: a.y + dy }, B = { x: b.x + dx, y: b.y + dy };
      c.strokeStyle = '#4c5862'; c.lineWidth = k;
      c.beginPath();
      c.moveTo(a.x + dx * 0.25, a.y + dy * 0.25); c.lineTo(a.x + dx * 1.2, a.y + dy * 1.2);
      c.moveTo(b.x + dx * 0.25, b.y + dy * 0.25); c.lineTo(b.x + dx * 1.2, b.y + dy * 1.2);
      c.moveTo(A.x, A.y); c.lineTo(B.x, B.y);
      for (const p of [A, B]) { c.moveTo(p.x - 4 * k, p.y + 4 * k); c.lineTo(p.x + 4 * k, p.y - 4 * k); }
      c.stroke();
      text(label, (A.x + B.x) / 2, (A.y + B.y) / 2, { size: 11.5, angle: dx ? -Math.PI / 2 : 0 });
    }

    if (!o.export) drawOverlay();
    if (!o.noCompass) compass(c, o.width - 42 * k, 46 * k, 24 * k, project.north);

    /* ---------- selekcija i pregled alata (samo na ekranu) ---------- */
    function handle(p, round, fill) {
      const q = sx(p);
      c.beginPath();
      if (round) c.arc(q.x, q.y, 5.5 * k, 0, 7); else c.rect(q.x - 5 * k, q.y - 5 * k, 10 * k, 10 * k);
      c.fillStyle = fill || '#fff'; c.fill(); c.strokeStyle = ACCENT; c.lineWidth = 1.8 * k; c.stroke();
    }

    /* luk i vrednost ugla između referentnog zida (ili vodoravne linije) i zida sa pravcem d */
    function angleMark(at, ref, d, deg) {
      const p = sx(at), r = 34 * k, a0 = Math.atan2(ref.y, ref.x), a1 = Math.atan2(d.y, d.x);
      let turn = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0));
      if (!ref.wall) turn = -deg * Math.PI / 180;
      screen();
      c.save();
      const reach = ref.wall ? Math.min(ref.length * view.scale, 90 * k) : 60 * k;
      c.strokeStyle = '#c2571a'; c.lineWidth = 1.6 * k; c.setLineDash([5 * k, 3 * k]);
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + ref.x * reach, p.y + ref.y * reach); c.stroke();
      c.setLineDash([]);
      c.beginPath(); c.arc(p.x, p.y, r, a0, a0 + turn, turn < 0); c.stroke();
      c.restore();
      const mid = a0 + turn / 2;
      text(String(Math.round(deg * 10) / 10).replace('.', ',') + '°', p.x + Math.cos(mid) * (r + 17 * k), p.y + Math.sin(mid) * (r + 15 * k), { size: 12, bold: true, color: '#a8460d' });
    }

    function drawOverlay() {
      const sel = o.selection;
      screen();
      if (mode === 'plac' && project.front) project.front.points.forEach((p, i) => handle(p, false, sel && sel.kind === 'front' && sel.vertex === i ? '#8c7632' : '#fdf3d0'));
      if (sel && sel.kind === 'front') { screen(); path(c, sel.obj.points.map(sx)); c.strokeStyle = ACCENT; c.lineWidth = 2 * k; c.stroke(); }
      if (mode === 'plac' && project.plot) {
        project.plot.points.forEach((p, i) => handle(p, true, sel && sel.kind === 'plot' && sel.vertex === i ? ACCENT : '#fff'));
      }
      if (sel) {
        if (sel.kind === 'item') {
          const it = sel.obj;
          const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => local(it, a * it.w / 2, b * it.h / 2));
          screen(); path(c, corners.map(sx)); c.strokeStyle = ACCENT; c.lineWidth = 1.8 * k; c.stroke();
          const top = local(it, 0, -it.h / 2), rh = local(it, 0, -it.h / 2 - px(24));
          c.beginPath(); c.moveTo(sx(top).x, sx(top).y); c.lineTo(sx(rh).x, sx(rh).y); c.stroke();
          handle(rh, true); handle(corners[2]);
          text(`${Math.round(it.w)} × ${Math.round(it.h)} cm`, sx(it).x, Math.max(...corners.map(p => sx(p).y)) + 16 * k, { size: 11, color: ACCENT });
        } else if (sel.kind === 'room' && mode === 'enterijer' && PD.paint && PD.paint.highlighted(sel.obj)) {
          screen();
          c.beginPath();
          for (const e of PD.paint.highlighted(sel.obj).edges) { const a = sx(e.a), b = sx(e.b); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); }
          c.strokeStyle = '#0f8a7a'; c.lineWidth = 6 * k; c.stroke();
        } else if (sel.kind === 'wall' && walling) {
          const side = PD.build.sides(project, floor).find(s => s.walls.includes(sel.obj));
          screen();
          for (const w of side ? side.walls : [sel.obj]) {
            const a = sx(w.a), b = sx(w.b);
            c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y);
            c.strokeStyle = 'rgba(15,138,122,0.45)'; c.lineWidth = Math.max(6 * k, w.t * view.scale + 5 * k); c.stroke();
          }
        } else if (sel.kind === 'wall') {
          const w = sel.obj;
          world(); c.strokeStyle = 'rgba(15,139,126,0.75)'; c.lineWidth = w.t; c.beginPath(); c.moveTo(w.a.x, w.a.y); c.lineTo(w.b.x, w.b.y); c.stroke();
          const edit = o.wallEdit && mode === 'raspored' ? PD.walls.angleInfo(floor, w, o.wallEdit.anchor, o.wallEdit.refKey) : null;
          if (edit && edit.ref.wall) angleMark(edit.at, edit.ref, edit.d, edit.deg);
          screen();
          for (const end of ['a', 'b']) handle(w[end], !edit || end !== edit.fixed, edit && end === edit.fixed ? ACCENT : '#fff');
          if (edit) {
            const p = sx(w[edit.fixed]), q = sx(w[edit.moving]), L = Math.hypot(p.x - q.x, p.y - q.y) || 1;
            text('fiksno', p.x + (p.x - q.x) / L * 30 * k, p.y + (p.y - q.y) / L * 22 * k, { size: 10.5, bold: true, color: ACCENT });
          }
          edgeLabel(w.a, w.b, m(G.dist(w.a, w.b)), w.t / 2 * view.scale / k + 13, ACCENT);
        } else if (sel.kind === 'roof') {
          const pts = PD.roofs.outline(sel.obj);
          screen(); path(c, pts.map(sx)); c.strokeStyle = ACCENT; c.lineWidth = 2.6 * k; c.stroke();
          pts.forEach((a, j) => {
            const b = pts[(j + 1) % 4];
            if (j < 2) edgeLabel(a, b, m(G.dist(a, b)), -15, ACCENT);
            handle({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, false);
          });
        } else if (sel.kind === 'deck' && roofing) {
          screen(); path(c, PD.porch.outline(sel.obj).map(sx)); c.strokeStyle = ACCENT; c.lineWidth = 2.6 * k; c.setLineDash([7 * k, 4 * k]); c.stroke(); c.setLineDash([]);
        } else if (sel.kind === 'column' && roofing) {
          screen(); path(c, PD.porch.columnOutline(sel.obj, 4).map(sx)); c.strokeStyle = ACCENT; c.lineWidth = 2.6 * k; c.stroke();
        } else if (sel.kind === 'column' && mode === 'raspored') {
          const s = sel.obj, q = sx({ x: s.x, y: G.bounds(PD.porch.columnOutline(s)).y2 });
          screen(); text(s.shape === 'okrugli' ? `Ø ${fmt(s.w, 0)} cm` : `${fmt(s.w, 0)} × ${fmt(s.d, 0)} cm`, q.x, q.y + 15 * k, { size: 11, color: ACCENT });
        } else if (sel.kind === 'deck' && mode === 'raspored') {
          const pts = PD.porch.outline(sel.obj);
          screen(); path(c, pts.map(sx)); c.strokeStyle = ACCENT; c.lineWidth = 2.2 * k; c.stroke();
          pts.forEach((a, j) => {
            const b = pts[(j + 1) % 4];
            if (j < 2) edgeLabel(a, b, m(G.dist(a, b)), -15, ACCENT);
            handle({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, false);
          });
        } else if (sel.kind === 'stair' && mode === 'raspored') {
          const s = sel.obj, geo = PD.stairs.geometry(project, s), h = geo.size.h;
          const topPoint = local(s, 0, -h / 2), rh = local(s, 0, -h / 2 - px(24));
          screen(); c.strokeStyle = ACCENT; c.lineWidth = 1.8 * k;
          c.beginPath(); c.moveTo(sx(topPoint).x, sx(topPoint).y); c.lineTo(sx(rh).x, sx(rh).y); c.stroke();
          handle(rh, true);
          const b = G.bounds(geo.outline), q = sx({ x: b.x1 + b.w / 2, y: b.y2 });
          text(`${fmt(geo.size.w / 100)} × ${fmt(geo.size.h / 100)} m`, q.x, q.y + 16 * k, { size: 11, color: ACCENT });
        } else if (sel.kind === 'opening') {
          const w = floor.walls.find(x => x.id === sel.obj.wall);
          if (w) {
            const L = G.dist(w.a, w.b), ux = (w.b.x - w.a.x) / L, uy = (w.b.y - w.a.y) / L;
            const at = d => ({ x: w.a.x + ux * d, y: w.a.y + uy * d });
            const a = at(sel.obj.pos - sel.obj.w / 2), b = at(sel.obj.pos + sel.obj.w / 2);
            c.strokeStyle = ACCENT; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(sx(a).x, sx(a).y); c.lineTo(sx(b).x, sx(b).y); c.stroke();
            handle(a, true); handle(b, true);
            edgeLabel(w.a, a, m(Math.max(0, sel.obj.pos - sel.obj.w / 2)), -22, ACCENT);
            edgeLabel(b, w.b, m(Math.max(0, L - sel.obj.pos - sel.obj.w / 2)), -22, ACCENT);
          }
        } else if (sel.kind === 'room') {
          world(); path(c, sel.obj.poly); c.fillStyle = 'rgba(15,139,126,0.13)'; c.fill(); c.strokeStyle = ACCENT; c.lineWidth = px(2); c.stroke();
        } else if (sel.kind === 'point') {
          const q = sx(PD.install.center(sel.obj, pointRadius(view.scale, k))), z = PD.install.heightOf(project, sel.obj);
          screen(); text(`${PD.install.def(sel.obj.type).name} · h = ${fmt(z, 0)} cm`, q.x, q.y - 26 * k, { size: 11, color: ACCENT });
        } else if (sel.kind === 'surface') {
          const pts = sel.obj.points;
          screen(); path(c, pts.map(sx)); c.strokeStyle = ACCENT; c.lineWidth = 2 * k; c.stroke();
          pts.forEach((p, i) => { handle(p, true, sel.vertex === i ? ACCENT : '#fff'); edgeLabel(p, pts[(i + 1) % pts.length], m(G.dist(p, pts[(i + 1) % pts.length])), G.area(pts) > 0 ? -13 : 13, ACCENT); });
        } else if (sel.kind === 'multi') {
          const all = [];
          for (const it of sel.items) {
            const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => local(it, a * it.w / 2, b * it.h / 2));
            all.push(...corners);
            screen(); path(c, corners.map(sx)); c.strokeStyle = ACCENT; c.lineWidth = 1.8 * k; c.stroke();
          }
          for (const s of sel.surfaces) { all.push(...s.points); screen(); path(c, s.points.map(sx)); c.strokeStyle = ACCENT; c.lineWidth = 2 * k; c.stroke(); }
          const b = G.bounds(all);
          if (b) {
            const A = sx({ x: b.x1, y: b.y1 });
            c.setLineDash([6 * k, 5 * k]); c.lineWidth = k; c.strokeRect(A.x - 6 * k, A.y - 6 * k, b.w * view.scale + 12 * k, b.h * view.scale + 12 * k); c.setLineDash([]);
          }
        } else if (sel.kind === 'house') {
          world(); an.outlines.forEach(p => { path(c, p); c.strokeStyle = ACCENT; c.lineWidth = px(3); c.stroke(); });
        }
      }
      const pv = o.preview;
      if (!pv) return;
      if (pv.type === 'wall') {
        world(); c.strokeStyle = 'rgba(15,139,126,0.6)'; c.lineWidth = pv.t; c.lineCap = 'square';
        if (pv.a) { c.beginPath(); c.moveTo(pv.a.x, pv.a.y); c.lineTo(pv.b.x, pv.b.y); c.stroke(); }
        c.lineCap = 'butt';
        if (pv.angle && pv.a && G.dist(pv.a, pv.b) > 1) angleMark(pv.a, pv.angle.ref, pv.angle.d, pv.angle.deg);
        screen(); handle(pv.b, true);
        if (pv.a) edgeLabel(pv.a, pv.b, pv.typed ? pv.typed + ' m ⏎' : m(G.dist(pv.a, pv.b)), 20, ACCENT);
      } else if (pv.type === 'rect') {
        const pts = M.rectPoints(Math.min(pv.a.x, pv.b.x), Math.min(pv.a.y, pv.b.y), Math.abs(pv.b.x - pv.a.x), Math.abs(pv.b.y - pv.a.y));
        world(); path(c, pts); c.fillStyle = 'rgba(15,139,126,0.14)'; c.fill(); c.strokeStyle = 'rgba(15,139,126,0.8)'; c.lineWidth = pv.t || px(2); c.stroke();
        screen(); edgeLabel(pts[0], pts[1], m(G.dist(pts[0], pts[1])), -16, ACCENT); edgeLabel(pts[1], pts[2], m(G.dist(pts[1], pts[2])), -16, ACCENT);
      } else if (pv.type === 'poly') {
        const pts = pv.points.concat(pv.cursor);
        screen(); c.beginPath(); pts.map(sx).forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p.x, p.y)); c.strokeStyle = ACCENT; c.lineWidth = 2 * k; c.stroke();
        pts.forEach((p, i) => { handle(p, true); if (i) edgeLabel(pts[i - 1], p, m(G.dist(pts[i - 1], p)), 13, ACCENT); });
      } else if (pv.type === 'measure') {
        const A = sx(pv.a), B = sx(pv.b);
        screen(); c.strokeStyle = '#d0452c'; c.lineWidth = 2 * k; c.setLineDash([7 * k, 4 * k]); c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke(); c.setLineDash([]);
        text(m(G.dist(pv.a, pv.b)), (A.x + B.x) / 2, (A.y + B.y) / 2 - 13 * k, { size: 13, bold: true, color: '#b3361f' });
      } else if (pv.type === 'box') {
        const A = sx(pv.a), B = sx(pv.b);
        screen(); c.fillStyle = 'rgba(15,139,126,0.1)'; c.strokeStyle = ACCENT; c.lineWidth = k; c.setLineDash([5 * k, 4 * k]);
        c.fillRect(A.x, A.y, B.x - A.x, B.y - A.y); c.strokeRect(A.x, A.y, B.x - A.x, B.y - A.y); c.setLineDash([]);
      } else if (pv.type === 'roomMove') {
        world(); c.strokeStyle = 'rgba(15,139,126,0.75)'; c.lineCap = 'square';
        for (const w of pv.walls) { c.lineWidth = w.t; c.beginPath(); c.moveTo(w.a.x, w.a.y); c.lineTo(w.b.x, w.b.y); c.stroke(); }
        c.lineCap = 'butt';
      } else if (pv.type === 'column') {
        world(); c.globalAlpha = 0.65; PD.porch.drawColumn(c, pv.column, { px, selected: true }); c.globalAlpha = 1;
      } else if (pv.type === 'stair') {
        world(); c.globalAlpha = 0.7;
        PD.stairs.draw(c, PD.stairs.geometry(project, pv.stair), { role: 'up', px, selected: true });
        c.globalAlpha = 1;
      } else if (pv.type === 'point') {
        world(); c.globalAlpha = 0.65; PD.install.draw(c, pv.point, pointRadius(view.scale, k)); c.globalAlpha = 1;
      } else if (pv.type === 'item') {
        world(); c.globalAlpha = 0.65; PD.drawItem(c, pv.item, px(1)); c.globalAlpha = 1;
      } else if (pv.type === 'opening') {
        world(); drawOpening(c, floor, pv.opening, px, ACCENT);
      }
    }
  }

  function local(it, x, y) {
    const a = it.rot * Math.PI / 180;
    return { x: it.x + x * Math.cos(a) - y * Math.sin(a), y: it.y + x * Math.sin(a) + y * Math.cos(a) };
  }

  function drawOpening(c, floor, op, px, tint) {
    const w = floor.walls.find(x => x.id === op.wall);
    if (!w) return;
    const L = G.dist(w.a, w.b) || 1;
    c.save();
    c.translate(w.a.x, w.a.y);
    c.rotate(Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x));
    const x = op.pos - op.w / 2, W = op.w, t = w.t, h = t / 2;
    c.fillStyle = '#fbfaf6';
    c.fillRect(x, -h - 0.8, W, t + 1.6);
    c.strokeStyle = tint || '#2c343c';
    c.lineWidth = px(1.2);
    const seg = (x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
    seg(x, -h, x, h); seg(x + W, -h, x + W, h);
    const side = op.side ? -1 : 1;
    const swing = (hx, len, dir) => {
      const y = side * h;
      c.save(); c.lineWidth = px(2.4); seg(hx, y, hx, y + side * len); c.restore();
      c.save(); c.setLineDash([px(4), px(3)]);
      c.beginPath();
      const a0 = side * Math.PI / 2, a1 = dir > 0 ? 0 : Math.PI;
      let d = a1 - a0;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      c.arc(hx, y, len, a0, a0 + d, d < 0);
      c.stroke(); c.restore();
    };
    if (op.type === 'vrata' || op.type === 'ulazna' || op.type === 'balkonska') {
      swing(op.hinge ? x + W : x, W, op.hinge ? -1 : 1);
      if (op.type === 'balkonska') { c.fillStyle = '#cfe8f5'; c.fillRect(x, -h * 0.3, W, h * 0.6); c.strokeRect(x, -h * 0.3, W, h * 0.6); }
      if (op.type === 'ulazna') { c.fillStyle = '#8a5a35'; c.fillRect(x, -h * 0.35, W, h * 0.7); }
    } else if (op.type === 'dvokrilna') {
      swing(x, W / 2, 1); swing(x + W, W / 2, -1);
    } else if (op.type === 'klizna') {
      c.lineWidth = px(2.4);
      seg(x, -t * 0.15, x + W * 0.55, -t * 0.15); seg(x + W * 0.45, t * 0.15, x + W, t * 0.15);
    } else if (op.type === 'prozor' || op.type === 'veliki' || op.type === 'balkonski') {
      c.fillStyle = '#cfe8f5'; c.fillRect(x, -h, W, t);
      c.strokeRect(x, -h, W, t); seg(x, 0, x + W, 0);
      const n = Math.max(1, Math.round(W / 80));
      for (let i = 1; i < n; i++) seg(x + W * i / n, -h, x + W * i / n, h);
      if (op.type === 'balkonski') swing(op.hinge ? x + W : x, W / 2, op.hinge ? -1 : 1);
    } else if (op.type === 'garazna') {
      c.setLineDash([px(8), px(4)]); seg(x, 0, x + W, 0);
      c.strokeRect(x, side > 0 ? -h : h - 8, W, 8);
    } else {
      c.setLineDash([px(5), px(5)]); c.strokeStyle = 'rgba(60,70,80,0.4)'; seg(x, -h, x + W, -h); seg(x, h, x + W, h);
    }
    c.restore();
  }

  function compass(c, x, y, r, north) {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.translate(x, y);
    c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = 'rgba(255,255,255,0.94)'; c.fill();
    c.strokeStyle = '#7b8791'; c.lineWidth = r * 0.04; c.stroke();
    c.rotate(north * Math.PI / 180);
    for (const [dir, col] of [[-1, '#c7392b'], [1, '#5d6770']]) {
      c.beginPath(); c.moveTo(0, dir * r * 0.56); c.lineTo(r * 0.2, 0); c.lineTo(-r * 0.2, 0); c.closePath(); c.fillStyle = col; c.fill();
    }
    c.fillStyle = '#222a31'; c.font = `bold ${r * 0.38}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const [label, a] of [['S', 0], ['I', 90], ['J', 180], ['Z', 270]]) {
      const q = a * Math.PI / 180;
      c.save(); c.translate(Math.sin(q) * r * 0.76, -Math.cos(q) * r * 0.76); c.rotate(-north * Math.PI / 180); c.fillText(label, 0, 0); c.restore();
    }
    c.restore();
  }

  /* Granice sadržaja (za "uklopi prikaz" i za izvoz). */
  /* veličina simbola instalacija u cm: čitljiva i kada se crtež umanji */
  function pointRadius(scale, k) { return Math.max(9, Math.min(24, 7 * k / scale)); }

  function contentBounds(project, floorIndex, mode) {
    const outdoor = mode === 'plac' || mode === 'dvoriste';
    const floor = project.floors[outdoor ? 0 : floorIndex];
    const pts = [];
    const addItem = it => [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => pts.push(local(it, a * it.w / 2, b * it.h / 2)));
    for (const w of floor.walls) pts.push({ x: w.a.x - w.t, y: w.a.y - w.t }, { x: w.b.x + w.t, y: w.b.y + w.t }, { x: w.a.x + w.t, y: w.a.y + w.t }, { x: w.b.x - w.t, y: w.b.y - w.t });
    if (outdoor && project.type === 'kuca') {
      if (project.plot) pts.push(...project.plot.points);
      if (project.front) {
        pts.push(...project.front.points);
        const e = PD.ext.streetEdge(project.plot);
        if (e) { const d = PD.ext.frontSize(project).depth + 260; for (const q of [e.a, e.b]) pts.push({ x: q.x + e.nx * d, y: q.y + e.ny * d }); }
      }
      project.yard.surfaces.forEach(s => pts.push(...s.points));
      project.yard.items.forEach(addItem);
      project.floors.forEach((f, i) => PD.porch.decks(project, i).forEach(d => pts.push(...PD.porch.outline(d))));
      PD.porch.columns(project, 0).forEach(s => pts.push(...PD.porch.columnOutline(s)));
      PD.roofs.all(project).forEach(e => pts.push(...PD.roofs.outline(e.s)));
    } else if (mode === 'krov') {
      for (const f of project.floors) for (const w of f.walls) pts.push(w.a, w.b);
      PD.ext.roof(project).faces.forEach(f => pts.push(...f.pts));
      project.floors.forEach((f, i) => PD.porch.decks(project, i).forEach(d => pts.push(...PD.porch.outline(d))));
    } else {
      floor.items.forEach(addItem);
      for (const i of [floorIndex, floorIndex + 1]) PD.porch.decks(project, i).forEach(d => pts.push(...PD.porch.outline(d)));
      for (const i of [floorIndex - 1, floorIndex]) PD.porch.columns(project, i).forEach(s => pts.push(...PD.porch.columnOutline(s)));
      for (const i of [floorIndex - 1, floorIndex]) for (const s of PD.stairs.list(project, i)) pts.push(...PD.stairs.geometry(project, s).outline);
    }
    if (!pts.length && project.plot) pts.push(...project.plot.points);
    return G.bounds(pts) || { x1: 0, y1: 0, x2: 1000, y2: 800, w: 1000, h: 800 };
  }

  return { draw, compass, local, windowSides, contentBounds, pointRadius, fmt, m, m2, DIRS };
})();
