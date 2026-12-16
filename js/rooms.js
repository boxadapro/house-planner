/* Operacije nad zidovima i celim sobama: deljenje, spajanje, pomeranje, dupliranje, brisanje. */
window.PD = window.PD || {};

PD.rooms = (function () {
  const G = PD.geo, M = PD.model;
  const copy = o => JSON.parse(JSON.stringify(o));
  const along = (w, d) => {
    const L = G.dist(w.a, w.b) || 1;
    return { x: w.a.x + (w.b.x - w.a.x) * d / L, y: w.a.y + (w.b.y - w.a.y) * d / L };
  };
  const opPoint = (floor, op) => {
    const w = floor.walls.find(x => x.id === op.wall);
    return w ? along(w, op.pos) : null;
  };

  /* Pre sečenja pamti od kog zida potiče svaki deo, da se posle vraćanja sobe zid ponovo sastavi. */
  const mark = floor => { for (const w of floor.walls) w.run = w.run || w.id; };
  const runOf = w => (w.run ? { run: w.run } : {});

  /* Deli jedan zid na zadatim rastojanjima od početka; vrata i prozori prelaze na odgovarajući deo. */
  function splitWall(floor, wall, cuts) {
    const L = G.dist(wall.a, wall.b);
    const ops = floor.openings.filter(o => o.wall === wall.id);
    /* ne seče se kroz vrata ili prozor */
    const list = cuts.filter(d => d > 3 && d < L - 3 && !ops.some(o => Math.abs(o.pos - d) < o.w / 2 - 1)).sort((a, b) => a - b)
      .filter((d, i, l) => !i || d - l[i - 1] > 3);
    if (!list.length) return [wall];
    const edges = [0, ...list, L];
    const pieces = [];
    for (let i = 0; i < edges.length - 1; i++) {
      pieces.push(Object.assign(PD.build.props(wall), { id: i ? M.uid() : wall.id, a: along(wall, edges[i]), b: along(wall, edges[i + 1]), t: wall.t }, runOf(wall), wall._src && { _src: wall._src }, wall._was && { _was: wall._was }));
    }
    for (const o of ops) {
      let i = 0;
      while (i < pieces.length - 1 && o.pos > edges[i + 1]) i++;
      o.wall = pieces[i].id;
      o.pos -= edges[i];
    }
    floor.walls.splice(floor.walls.indexOf(wall), 1, ...pieces);
    return pieces;
  }

  /* Deli sve zidove na mestima gde se spajaju sa drugim zidovima. */
  function splitAll(floor) {
    const snapshot = floor.walls.slice();
    const cuts = snapshot.map(w => {
      const L = G.dist(w.a, w.b), list = [];
      for (const o of snapshot) {
        if (o === w) continue;
        for (const p of [o.a, o.b]) {
          const pr = G.projectOnSegment(p, w.a, w.b);
          if (pr.d < 1.5) list.push(pr.t * L);
        }
        const x = G.segIntersection(w.a, w.b, o.a, o.b);
        if (x) list.push(G.projectOnSegment(x, w.a, w.b).t * L);
      }
      return list;
    });
    snapshot.forEach((w, i) => splitWall(floor, w, cuts[i]));
    M.invalidate();
  }

  /* Spaja delove zida iste debljine koji se nastavljaju u istoj liniji (obrnuto od deljenja).
     Spajaju se samo delovi nekada istog zida, pa svaki zid koji je korisnik posebno nacrtao
     ostaje poseban i može posebno da se menja.
     same: koji parovi su delovi istog zida. */
  const sameRun = (w, o) => !!w.run && w.run === o.run;
  const kindOf = w => JSON.stringify(PD.build.props(w));
  function merge(floor, same = sameRun) {
    const near = (p, q) => G.dist(p, q) < 1.5;
    for (let again = true; again;) {
      again = false;
      outer: for (const w of floor.walls) {
        for (const end of ['a', 'b']) {
          const joint = w[end], far = end === 'a' ? w.b : w.a;
          for (const o of floor.walls) {
            if (o === w || o.t !== w.t || !(near(o.a, joint) || near(o.b, joint)) || kindOf(o) !== kindOf(w)) continue;
            const other = near(o.a, joint) ? o.b : o.a;
            const L = G.dist(far, other);
            if (Math.abs(L - G.dist(far, joint) - G.dist(joint, other)) > 0.05) continue;
            if (!same(w, o)) continue;
            const ops = floor.openings.filter(q => q.wall === w.id || q.wall === o.id).map(q => ({ q, p: opPoint(floor, q) }));
            const na = { ...(end === 'a' ? other : far) }, nb = { ...(end === 'a' ? far : other) };
            w.a = na; w.b = nb;
            for (const { q, p } of ops) { q.wall = w.id; q.pos = G.projectOnSegment(p, na, nb).t * L; }
            floor.walls.splice(floor.walls.indexOf(o), 1);
            again = true;
            break outer;
          }
        }
      }
    }
    M.invalidate();
  }

  const onBoundary = (wall, poly) => {
    const mid = { x: (wall.a.x + wall.b.x) / 2, y: (wall.a.y + wall.b.y) / 2 };
    return poly.some((p, i) => G.projectOnSegment(mid, p, poly[(i + 1) % poly.length]).d < 2);
  };

  /* Da li je sa druge strane zida neka druga prostorija. */
  function shared(wall, room, rooms) {
    const L = G.dist(wall.a, wall.b) || 1;
    const mx = (wall.a.x + wall.b.x) / 2, my = (wall.a.y + wall.b.y) / 2;
    const nx = -(wall.b.y - wall.a.y) / L, ny = (wall.b.x - wall.a.x) / L;
    return [1, -1].some(s => {
      const p = { x: mx + nx * (wall.t / 2 + 4) * s, y: my + ny * (wall.t / 2 + 4) * s };
      return !G.pointInPolygon(p, room.center) && rooms.some(r => r !== room && G.pointInPolygon(p, r.poly));
    });
  }

  const inRoom = (p, room) => G.pointInPolygon(p, room.poly) && !room.holes.some(h => G.pointInPolygon(p, h));

  /* Priprema sobu za pomeranje: zajednički zidovi ostaju susedima, a soba dobija svoju kopiju. */
  function detach(floor, room) {
    const meta = M.roomMeta(floor, room);
    mark(floor);
    splitAll(floor);
    const rooms = M.analysis(floor).rooms;
    const target = rooms.find(r => inRoom(room.label, r)) || room;
    const walls = [], openings = [];
    for (const w of floor.walls.slice()) {
      if (!onBoundary(w, target.center)) continue;
      const ops = floor.openings.filter(o => o.wall === w.id);
      if (shared(w, target, rooms)) {
        const clone = Object.assign(PD.build.props(w), runOf(w), { id: M.uid(), a: { ...w.a }, b: { ...w.b }, t: w.t });
        floor.walls.push(clone);
        walls.push(clone);
        for (const o of ops) {
          const c = Object.assign(copy(o), { id: M.uid(), wall: clone.id });
          floor.openings.push(c);
          openings.push(c);
        }
      } else walls.push(w);
    }
    const items = floor.items.filter(i => inRoom(i, target));
    const size = G.bounds(target.poly);
    /* stepeništa, stubovi i delovi krova nad ovom sobom */
    const roofs = (floor.roofs || []).filter(s => s.w <= size.w + 150 && s.h <= size.h + 150);
    const stairs = (floor.stairs || []).concat(floor.columns || [], roofs).filter(i => inRoom(i, target));
    return { floor, meta, walls, openings, items, stairs, from: walls.map(w => ({ a: { ...w.a }, b: { ...w.b } })), done: { x: 0, y: 0 } };
  }

  /* Postavlja odvojenu sobu na pomeraj (dx, dy) od polazne tačke. */
  function place(d, dx, dy) {
    d.walls.forEach((w, i) => {
      w.a = { x: d.from[i].a.x + dx, y: d.from[i].a.y + dy };
      w.b = { x: d.from[i].b.x + dx, y: d.from[i].b.y + dy };
    });
    for (const it of d.items.concat(d.stairs, d.meta)) { it.x += dx - d.done.x; it.y += dy - d.done.y; }
    d.done = { x: dx, y: dy };
    M.invalidate();
  }

  /* Spušta sobu: preklopljeni zidovi se spajaju u jedan, bez duplih vrata. */
  function drop(d) {
    const floor = d.floor;
    const ids = new Set(d.walls.map(w => w.id));
    const moved = floor.walls.filter(w => ids.has(w.id));
    floor.walls = floor.walls.filter(w => !ids.has(w.id));
    const orphans = [];
    for (const w of moved) {
      for (const o of floor.openings.filter(q => q.wall === w.id)) { orphans.push({ o, p: along(w, o.pos) }); o.wall = ''; }
      for (const piece of M.addWall(floor, w.a, w.b, w.t)) Object.assign(piece, PD.build.props(w), runOf(w));
    }
    for (const { o, p } of orphans) {
      let best = null, bd = 3;
      for (const w of floor.walls) {
        const pr = G.projectOnSegment(p, w.a, w.b);
        if (pr.d < bd) { bd = pr.d; best = { w, pos: pr.t * G.dist(w.a, w.b) }; }
      }
      const clash = best && floor.openings.some(q => q !== o && q.wall === best.w.id && Math.abs(q.pos - best.pos) < (q.w + o.w) / 2 - 5);
      if (best && !clash) { o.wall = best.w.id; o.pos = best.pos; }
    }
    M.clampOpenings(floor);
    merge(floor);
  }

  function remove(floor, room) {
    mark(floor);
    splitAll(floor);
    const rooms = M.analysis(floor).rooms;
    const target = rooms.find(r => inRoom(room.label, r));
    if (!target) return;
    floor.items = floor.items.filter(i => !inRoom(i, target));
    floor.rooms = floor.rooms.filter(m => m !== target.meta);
    floor.walls = floor.walls.filter(w => !onBoundary(w, target.center) || shared(w, target, rooms));
    M.clampOpenings(floor);
    merge(floor);
  }

  /* Kopija sobe sa nameštajem, desno od postojećeg crteža. */
  function duplicate(floor, room) {
    const d = detach(floor, room);
    const walls = d.walls.map(w => Object.assign(PD.build.props(w), { id: M.uid(), a: { ...w.a }, b: { ...w.b }, t: w.t }));
    const ops = [];
    d.walls.forEach((w, i) => floor.openings.filter(o => o.wall === w.id).forEach(o => ops.push(Object.assign(copy(o), { id: M.uid(), wall: walls[i].id }))));
    const items = d.items.map(i => Object.assign(copy(i), { id: M.uid() }));
    const meta = copy(d.meta);
    drop(d); /* original se vraća na isto mesto */
    const all = G.bounds(floor.walls.flatMap(w => [w.a, w.b]));
    const own = G.bounds(walls.flatMap(w => [w.a, w.b]));
    const dx = all.x2 - own.x1 + 100, dy = 0;
    for (const w of walls) { w.a.x += dx; w.b.x += dx; w.a.y += dy; w.b.y += dy; }
    for (const o of items.concat(meta)) { o.x += dx; o.y += dy; }
    floor.walls.push(...walls);
    floor.openings.push(...ops);
    floor.items.push(...items);
    floor.rooms.push(meta);
    M.invalidate();
    return meta;
  }

  /* Rotacija sobe za 90° oko njene sredine. */
  function rotate(floor, room) {
    const b = G.bounds(room.center);
    const cx = Math.round(b.x1 + b.w / 2), cy = Math.round(b.y1 + b.h / 2);
    const d = detach(floor, room);
    const turn = p => ({ x: cx - (p.y - cy), y: cy + (p.x - cx) });
    for (const w of d.walls) { w.a = turn(w.a); w.b = turn(w.b); }
    for (const it of d.items.concat(d.stairs, d.meta)) { Object.assign(it, turn(it)); if ('rot' in it) it.rot = (it.rot + 90) % 360; }
    PD.decor.rotate(d.meta, 90);
    if (d.meta.floorRot || PD.FLOORS[d.meta.floor].kind !== 'plain') d.meta.floorRot = ((d.meta.floorRot || 0) + 90) % 180 || undefined;
    M.invalidate();
    drop(d);
    return d.meta;
  }

  return { splitWall, splitAll, sameRun, merge, detach, place, drop, remove, duplicate, rotate };
})();
