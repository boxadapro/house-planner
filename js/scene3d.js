/* Pravi 3D scenu iz projekta: teren, ograda, zidovi, otvori, podovi, krov i nameštaj. */
window.PD = window.PD || {};

PD.scene = (function () {
  const G = PD.geo, M = PD.model, X = PD.ext;
  const CUT = 115; /* visina spuštenih zidova u maketi */

  function ground(b, project) {
    const house = project.type === 'kuca';
    const pts = [];
    for (const f of project.floors) for (const w of f.walls) pts.push(w.a, w.b);
    if (house && project.plot) pts.push(...project.plot.points);
    if (house && project.front) pts.push(...project.front.points);
    const bb = G.bounds(pts) || { x1: 0, y1: 0, x2: 1000, y2: 1000, w: 1000, h: 1000 };
    const R = 9000;
    const cx = bb.x1 + bb.w / 2, cy = bb.y1 + bb.h / 2;
    const big = [[cx - R, cy - R, -1.5], [cx + R, cy - R, -1.5], [cx + R, cy + R, -1.5], [cx - R, cy + R, -1.5]];
    b.poly(big, house ? b.texture('grass', '#9bb581', 1.5) : b.color('#cfd3d6'));
    if (!house) return bb;
    if (project.plot) {
      const plot = project.plot.points;
      b.poly(plot.map(p => [p.x, p.y, 0]), b.texture('grass', '#a9cc86'));
      const s = project.plot.street;
      if (s >= 0 && s < plot.length) {
        /* ulica duž izabrane ivice */
        const a = plot[s], c = plot[(s + 1) % plot.length], L = G.dist(a, c) || 1;
        const ux = (c.x - a.x) / L, uy = (c.y - a.y) / L, out = G.area(plot) > 0 ? -1 : 1;
        const P = (along, away, z) => [a.x + ux * along - uy * away * out, a.y + uy * along + ux * away * out, z];
        const size = X.frontSize(project);
        const from = Math.min(0, size.from) - 1500, to = Math.max(L, size.to) + 1500;
        /* kada postoji uređen prostor ispred placa, ulica počinje iza njega */
        const road = project.front ? size.depth + 8 : 180;
        if (!project.front) b.quad(P(from, 30, 0.2), P(to, 30, 0.2), P(to, road, 0.2), P(from, road, 0.2), b.texture('brick', '#bcb7ad'));
        b.quad(P(from, road, 0.1), P(to, road, 0.1), P(to, road + 600, 0.1), P(from, road + 600, 0.1), b.texture('noise', '#5f6368'));
        for (let d = from + 100; d < to - 100; d += 300) b.quad(P(d, road + 292, 0.4), P(d + 150, road + 292, 0.4), P(d + 150, road + 308, 0.4), P(d, road + 308, 0.4), b.color('#e9e9e4'));
      }
    }
    if (project.front) b.poly(project.front.points.map(p => [p.x, p.y, 0.05]), b.texture('grass', '#b6d197'));
    project.yard.surfaces.forEach((s, i) => {
      const def = PD.SURFACES[s.type];
      b.poly(s.points.map(p => [p.x, p.y, 0.8 + Math.min(i, 30) * 0.2]), b.texture(def.kind, def.color));
    });
    return bb;
  }

  /* Drveće i žbunje oko placa, da kuća ne stoji na praznoj ravni. Raspored je uvek isti; ulica ostaje čista. */
  function surroundings(b, project, bb) {
    let seed = 11;
    const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
    const edge = project.plot && X.streetEdge(project.plot), deep = project.front ? X.frontSize(project).depth : 180;
    const kinds = ['drvo', 'drvo', 'cetinar', 'drvo', 'zbun', 'cetinar'];
    const cx = bb.x1 + bb.w / 2, cy = bb.y1 + bb.h / 2, rx = bb.w / 2, ry = bb.h / 2;
    for (let k = 0; k < 64; k++) {
      const a = (k + rnd() * 0.8) / 64 * Math.PI * 2, far = 620 + rnd() * rnd() * 2600;
      /* tačka na ivici pravougaonika placa, pa pomerena napolje */
      const c = Math.cos(a), s = Math.sin(a), t = Math.min(rx / (Math.abs(c) || 1e-6), ry / (Math.abs(s) || 1e-6));
      const x = cx + c * (t + far), y = cy + s * (t + far);
      const type = kinds[Math.floor(rnd() * kinds.length)], def = PD.ITEMS[type], size = 0.75 + rnd() * 0.65;
      if (edge) {
        const out = (x - edge.a.x) * edge.nx + (y - edge.a.y) * edge.ny;
        if (out > -250 && out < deep + 1000) continue;
      }
      PD.models.build(b, { type, x, y, w: def.w * size, h: def.h * size, hh: def.h3 * size, rot: Math.round(rnd() * 360), color: PD.shade(def.color, rnd() * 0.24 - 0.14) }, 0);
    }
  }

  function fence(b, project) {
    const f = project.fence, H = f.h, col = X.fenceColor(f);
    for (const s of X.fence(project)) {
      const L = G.dist(s.a, s.b), a = Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x), cos = Math.cos(a), sin = Math.sin(a);
      b.tf = p => [s.a.x + p[0] * cos - p[1] * sin, s.a.y + p[0] * sin + p[1] * cos, p[2]];
      const m = b.color(col), dark = b.color(PD.shade(col, -0.25));
      const posts = (step, size, h, mat) => { const n = Math.max(1, Math.ceil(L / step)); for (let i = 0; i <= n; i++) b.block(L * i / n, 0, 0, size, size, h, mat); };
      if (f.type === 'zidana') {
        b.box(0, -11, 0, L, 11, H - 6, b.texture('stone', col));
        b.box(-2, -15, H - 6, L + 2, 15, H, dark);
      } else if (f.type === 'ziva') {
        b.box(0, -22, 0, L, 22, H * 0.8, b.color(PD.shade(col, -0.1)));
        const n = Math.max(1, Math.round(L / 55));
        for (let i = 0; i < n; i++) b.ball(L * (i + 0.5) / n, 0, H * 0.75, L / n * 0.75, 30, H * 0.25, b.color(PD.shade(col, i % 2 ? 0.12 : 0)), 8, 5);
      } else if (f.type === 'zica') {
        posts(250, 7, H, dark);
        for (let z = 20; z <= H - 3; z += (H - 23) / 4) b.box(0, -0.7, z, L, 0.7, z + 1.4, m);
        b.quad([0, 0, 12], [L, 0, 12], [L, 0, H - 3], [0, 0, H - 3], b.color(col, 0.18));
      } else {
        const wood = f.type === 'drvena';
        posts(wood ? 200 : 250, wood ? 10 : 8, H + 5, dark);
        for (const z of [H * 0.22, H * 0.78]) b.box(0, wood ? 1 : -2, z, L, wood ? 5 : 2, z + (wood ? 8 : 5), dark);
        const step = wood ? 15 : 13, width = wood ? 10 : 2.5;
        for (let x = 6; x < L - width; x += step) b.box(x, wood ? -2 : -1.2, 8, x + width, wood ? 1 : 1.2, H, m);
      }
    }
    b.tf = null;
  }

  /* Vrata i prozori unutar otvora (lokalno: x duž zida, y preko debljine).
     outside: strana zida ka napolju (+1 / -1), 0 za unutrašnje otvore. */
  function opening(b, w, op, base, top, open, house, outside, range) {
    const def = PD.OPENINGS[op.type], t = w.t;
    const sill = op.sill != null ? op.sill : def.sill, hgt = op.hgt != null ? op.hgt : def.hgt;
    const a = Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x), cos = Math.cos(a), sin = Math.sin(a);
    const frame = () => { b.tf = p => [w.a.x + p[0] * cos - p[1] * sin, w.a.y + p[0] * sin + p[1] * cos, p[2]]; };
    frame();
    const x0 = op.pos - op.w / 2, x1 = op.pos + op.w / 2, W = op.w;
    const z0 = range ? range[0] : base + sill, z1 = range ? range[1] : Math.min(top, z0 + hgt);
    if (sill < 1 && !range) b.box(x0, -t / 2, base - 1, x1, t / 2, base + 0.6, b.color('#cdbfa8')); /* prag */
    if (z1 - z0 < 2) { b.tf = null; return; }
    const joinery = b.color(house.frame), glass = b.color('#a8d4ea', 0.32), metal = b.color('#9aa1a7');
    const full = range || z0 + hgt <= top + 0.1;
    const pane = (px0, px1, y, qz0, qz1, mat) => {
      b.box(px0, y - 3, qz0, px0 + 5, y + 3, qz1, mat); b.box(px1 - 5, y - 3, qz0, px1, y + 3, qz1, mat);
      b.box(px0 + 5, y - 3, qz0, px1 - 5, y + 3, qz0 + 5, mat); b.box(px0 + 5, y - 3, Math.max(qz0 + 5, qz1 - 5), px1 - 5, y + 3, qz1, mat);
      b.quad([px0 + 5, y, qz0 + 5], [px1 - 5, y, qz0 + 5], [px1 - 5, y, qz1 - 5], [px0 + 5, y, qz1 - 5], glass);
      if (house.winStyle === 'precke' && qz1 - qz0 > 40) {
        b.box((px0 + px1) / 2 - 1.2, y - 1.5, qz0 + 5, (px0 + px1) / 2 + 1.2, y + 1.5, qz1 - 5, mat);
        const rows = Math.max(2, Math.round((z1 - qz0) / 55));
        for (let i = 1; i < rows; i++) { const z = qz0 + hgt * i / rows; if (z < qz1 - 6) b.box(px0 + 5, y - 1.5, z - 1.2, px1 - 5, y + 1.5, z + 1.2, mat); }
      }
    };
    if (op.type === 'prozor' || op.type === 'veliki' || op.type === 'balkonski') {
      const n = op.type === 'balkonski' ? Math.max(2, Math.round(W / 80)) : house.winStyle === 'ceo' ? Math.max(1, Math.round(W / 180)) : Math.max(1, Math.round(W / 80));
      for (let i = 0; i < n; i++) pane(x0 + W * i / n, x0 + W * (i + 1) / n, 0, z0, z1, joinery);
      b.box(x0 - 3, -t / 2 - 5, z0 - 3, x1 + 3, t / 2 + 5, z0 + 0.5, b.color('#d9d5cd'));
      if (outside && house.shutters !== 'nema') {
        const paint = b.color(house.shutterColor), dark = b.color(PD.shade(house.shutterColor, -0.25));
        const face = outside * t / 2, out = k => face + outside * k;
        const slab = (xa, xb, za, zb, d0, d1, mat) => b.box(xa, Math.min(out(d0), out(d1)), za, xb, Math.max(out(d0), out(d1)), zb, mat);
        if (house.shutters === 'kapci') {
          /* otvoreni kapci prislonjeni uz fasadu levo i desno od prozora */
          const wide = Math.min(W / 2, 90);
          for (const [xa, xb] of [[x0 - wide - 2, x0 - 2], [x1 + 2, x1 + 2 + wide]]) {
            slab(xa, xb, z0, z1, 0.5, 4, paint);
            for (let z = z0 + 8; z < z1 - 6; z += 9) slab(xa + 5, xb - 5, z, z + 3, 4, 5, dark);
          }
        } else {
          if (full) slab(x0 - 3, x1 + 3, z1, Math.min(top, z1 + 17), 0.5, 13, paint);
          const down = z1 - (z1 - z0) * 0.28;
          for (let z = down; z < z1 - 0.5; z += 6) slab(x0 + 1, x1 - 1, z, Math.min(z1, z + 5), 2, 4, paint);
          for (const x of [x0 - 2, x1 - 1]) slab(x, x + 3, z0, z1, 0.5, 6, dark);
        }
      }
    } else if (op.type === 'balkonska') {
      /* jedno staklom ispunjeno krilo, otvara se kao obična vrata */
      const sd = op.side ? -1 : 1, hx = op.hinge ? x1 - 4 : x0 + 4, dr = op.hinge ? -1 : 1, len = W - 8;
      b.box(x0, -t / 2 - 1, z0, x0 + 4, t / 2 + 1, z1, joinery); b.box(x1 - 4, -t / 2 - 1, z0, x1, t / 2 + 1, z1, joinery);
      if (full) b.box(x0, -t / 2 - 1, z1 - 4, x1, t / 2 + 1, z1, joinery);
      if (open) {
        const edge = sd * t / 2, far = edge + sd * len, xa = Math.min(hx, hx + dr * 4);
        b.box(xa, Math.min(edge, far), z0 + 1, xa + 4, Math.max(edge, far), z1 - 5, joinery);
        b.quad([xa + 2, edge, z0 + 6], [xa + 2, far, z0 + 6], [xa + 2, far, z1 - 10], [xa + 2, edge, z1 - 10], glass);
      } else {
        const y = sd * (t / 2 - 5), xa = Math.min(hx, hx + dr * len);
        pane(xa, xa + len, y, z0 + 1, z1 - 4, joinery);
        b.box(hx + dr * (len - 12) - 2, y - 5, z0 + 100, hx + dr * (len - 12) + 2, y + 5, z0 + 108, metal);
      }
    } else if (op.type === 'klizna') {
      const dark = b.color(house.frame);
      pane(x0, x0 + W * 0.53, -3, z0, z1, dark);
      if (open) pane(x0 + 4, x0 + W * 0.53 + 4, 4, z0, z1, dark); else pane(x1 - W * 0.53, x1, 4, z0, z1, dark);
    } else if (op.type === 'garazna') {
      const m = b.color(house.door), line = b.color(PD.shade(house.door, -0.25));
      if (open) b.box(x0, -4, z1 - 22, x1, 4, z1, m);
      else for (let z = z0; z < z1 - 1; z += 28) { b.box(x0, -3, z, x1, 3, Math.min(z1, z + 26), m); b.box(x0, -2, Math.min(z1, z + 26), x1, 2, Math.min(z1, z + 28), line); }
    } else if (op.type !== 'prolaz') {
      const entrance = op.type === 'ulazna';
      const tone = entrance ? house.door : house.doorIn;
      const leafMat = b.color(tone);
      const casing = b.color(entrance ? PD.shade(tone, -0.25) : PD.shade(tone, 0.45));
      for (const x of [x0, x1 - 4]) b.box(x, -t / 2 - 1, base, x + 4, t / 2 + 1, z1, casing);
      if (full) b.box(x0, -t / 2 - 1, z1 - 4, x1, t / 2 + 1, z1, casing);
      const side = op.side ? -1 : 1;
      const leaves = op.type === 'dvokrilna' ? [[x0 + 4, 1, W / 2 - 4], [x1 - 4, -1, W / 2 - 4]] : [[op.hinge ? x1 - 4 : x0 + 4, op.hinge ? -1 : 1, W - 8]];
      for (const [hx, dir, len] of leaves) {
        if (open) {
          const edge = side * t / 2, far = edge + side * len, xa = Math.min(hx, hx + dir * 4), xb = xa + 4;
          b.box(xa, Math.min(edge, far), base + 1, xb, Math.max(edge, far), z1 - 5, leafMat);
          b.box(xa - 4, far - side * 12 - 2, base + 100, xb + 4, far - side * 12 + 2, base + 103, metal);
        } else {
          const y = side * (t / 2 - 5), xa = Math.min(hx, hx + dir * len), xb = xa + len;
          b.box(xa, y - 2.5, base + 1, xb, y + 2.5, z1 - 4, leafMat);
          const knob = hx + dir * (len - 10);
          b.box(knob - 5, y - 6, base + 100, knob + 5, y + 6, base + 103, metal);
        }
      }
    }
    b.tf = null;
  }

  /* materijal fasade; opis: { mat, color } */
  function facadeMat(b, f) {
    const def = X.FACADES[f.mat] || X.FACADES.malter;
    return def[1] === 'plain' ? b.color(f.color) : b.texture(def[1], f.color);
  }

  const finishMat = (b, spec) => {
    const def = PD.decor.FINISHES[spec.f];
    return def.kind ? b.texture(def.kind, spec.c) : b.color(spec.c);
  };

  function walls(b, project, floor, index, an, base, top, cut, open) {
    const known = new Map();
    const facesOf = room => { if (!known.has(room)) known.set(room, PD.decor.faceList(room)); return known.get(room); };
    const house = project.house;
    const flat = project.type !== 'kuca';
    const wallFacade = n => (flat ? b.color('#d8d5ce') : facadeMat(b, X.facadeFor(house, n, index)));
    const socle = !flat && index === 0 && house.socle.h > 0 ? facadeMat(b, house.socle) : null;
    const cap = b.color(cut ? '#3a434c' : '#c9c4ba');
    const roomAt = p => an.rooms.find(r => G.pointInPolygon(p, r.poly) && !r.holes.some(h => G.pointInPolygon(p, h)));
    const zTop = top;
    const virtual = PD.walls.spans(project, index);
    for (const w of floor.walls) {
      const L = G.dist(w.a, w.b);
      if (L < 2) continue;
      const ux = (w.b.x - w.a.x) / L, uy = (w.b.y - w.a.y) / L, nx = -uy, ny = ux, h = w.t / 2;
      const at = (d, off, z) => [w.a.x + ux * d + nx * off, w.a.y + uy * d + ny * off, z];
      /* produžetak na krajevima popunjava uglove */
      const extend = end => {
        let across = 0, inLine = false, any = false;
        for (const o of floor.walls) {
          if (o === w || G.projectOnSegment(end, o.a, o.b).d > 1.5) continue;
          any = true;
          const l = G.dist(o.a, o.b) || 1;
          if (Math.abs(ux * (o.b.y - o.a.y) / l - uy * (o.b.x - o.a.x) / l) < 0.1) inLine = true;
          else across = Math.max(across, o.t / 2);
        }
        if (across) return Math.max(0, across - 0.3);
        return inLine || any ? 0 : h;
      };
      const start = -extend(w.a), end = L + extend(w.b);
      const cuts = [start, end, 0, L];
      for (const o of floor.walls) {
        if (o === w) continue;
        for (const p of [o.a, o.b]) { const pr = G.projectOnSegment(p, w.a, w.b); if (pr.d < 1.5) cuts.push(pr.t * L); }
        const x = G.segIntersection(w.a, w.b, o.a, o.b);
        if (x) cuts.push(G.projectOnSegment(x, w.a, w.b).t * L);
      }
      const ops = floor.openings.filter(o => o.wall === w.id).concat(virtual.filter(o => o.wall === w.id));
      const zr = o => (o.virtual ? [o.zA, o.zB] : PD.walls.openingRange(project, index, o));
      for (const o of ops) cuts.push(o.pos - o.w / 2, o.pos + o.w / 2);
      /* deo zida koji prolazi kroz stepenice (ili kroz otvor za njih) se ne crta */
      const inStairs = PD.stairs.wallCuts(project, index, w, true);
      for (const c of inStairs) cuts.push(Math.max(0, c[0]), Math.min(L, c[1]));
      cuts.sort((p, q) => p - q);
      for (let i = 0; i < cuts.length - 1; i++) {
        const s = cuts[i], e = cuts[i + 1];
        if (e - s < 0.2) continue;
        const mid = (s + e) / 2, probe = Math.max(0, Math.min(L, mid));
        if (inStairs.some(c => mid > c[0] && mid < c[1])) continue;
        const faces = [1, -1].map(k => {
          const q = at(probe, k * (h + 3), 0);
          const room = roomAt({ x: q[0], y: q[1] });
          if (!room) { const n = { x: nx * k, y: ny * k }; return { outside: k, mat: wallFacade(n), tag: { t: 'facade', floor: index, n, wall: w.id } }; }
          const on = at(probe, k * h, 0), key = PD.decor.faceAt(facesOf(room), { x: on[0], y: on[1] }, { x: -nx * k, y: -ny * k });
          const spec = PD.decor.spec(room.meta, key);
          return { spec, room, mat: finishMat(b, spec), tag: { t: 'wall', floor: index, at: room.label, key } };
        });
        const side = faces.map(f => f.mat);
        /* garaža je na nivou terena: njeni zidovi idu do tla, a otvori na spoljnoj strani se spuštaju */
        const lowRoom = !flat && index === 0 && faces.some(f => f.room && f.room.meta && f.room.meta.type === 'garaza');
        const bot = lowRoom ? 0 : base, drop = lowRoom && faces.some(f => f.outside) ? base - 0.5 : 0;
        /* zidovi koji se preklapaju u uglovima: sitna razlika sprečava treperenje */
        const piece = (z0, z1) => {
          if (z1 - z0 < 0.2) return;
          faces.forEach((f, n) => {
            const off = n ? -h : h;
            const strip = (a, c, mat) => { if (c - a > 0.2) b.quad(at(s, off, a), at(e, off, a), at(e, off, c), at(s, off, c), mat); };
            b.tag = f.tag;
            /* obloga do zadate visine, iznad nje boja */
            const limit = f.spec && f.spec.h ? base + f.spec.h : Infinity;
            if (f.outside && socle) {
              /* sokla: donji pojas fasade u drugom materijalu */
              const line = base + house.socle.h;
              strip(z0, Math.min(z1, line), socle);
              strip(Math.max(z0, line), z1, f.mat);
            } else {
              strip(z0, Math.min(z1, limit), f.mat);
              if (limit < z1) strip(Math.max(z0, limit), z1, b.color(f.spec.u || PD.decor.DEFAULT_PAINT));
            }
            b.tag = null;
          });
          const lift = cut ? (w.t % 7) * 0.03 : -0.2;
          b.quad(at(s, -h, z1 + lift), at(e, -h, z1 + lift), at(e, h, z1 + lift), at(s, h, z1 + lift), cap);
          if (z0 > bot) b.quad(at(s, -h, z0), at(e, -h, z0), at(e, h, z0), at(s, h, z0), side[0]);
          const outer = faces.find(f => f.outside), inner = faces.find(f => !f.outside);
          for (const d of [s, e]) {
            /* čeoni preseci: na spoljnim krajevima zida nastavlja se fasada */
            const mat = outer && (!inner || d < 0.5 || d > L - 0.5) ? outer.mat : (inner || outer).mat;
            b.quad(at(d, -h, z0), at(d, h, z0), at(d, h, z1), at(d, -h, z1), mat);
          }
        };
        const op = ops.find(o => mid > o.pos - o.w / 2 && mid < o.pos + o.w / 2);
        if (!op) piece(bot, zTop);
        else {
          const [zA, zB] = zr(op).map(z => z - drop);
          piece(bot, Math.max(bot, Math.min(zTop, zA)));
          piece(Math.max(bot, Math.min(zTop, zB)), zTop);
        }
      }
      for (const o of ops) {
        if (o.virtual || inStairs.some(c => o.pos > c[0] && o.pos < c[1])) continue;
        const out = [1, -1].map(k => { const q = at(o.pos, k * (h + 3), 0); return roomAt({ x: q[0], y: q[1] }) ? 0 : k; });
        const gq = [1, -1].map(k => { const q = at(o.pos, k * (h + 3), 0); const r = roomAt({ x: q[0], y: q[1] }); return r && r.meta && r.meta.type === 'garaza' ? 1 : 0; });
        const lowOp = !flat && index === 0 && gq.some(Boolean) && (out[0] || out[1]);
        opening(b, w, o, lowOp ? 0.5 : base, zTop, open, house, flat || (out[0] && out[1]) ? 0 : out[0] || out[1], PD.walls.spanDir(project, index, o) ? zr(o).map(z => z - (lowOp ? base - 0.5 : 0)) : null);
      }
    }
  }

  /* stepenici ispred ulaznih vrata podignute kuće (osim ako ispred njih ne počinje trem) */
  function entrySteps(b, project, floor, an, base) {
    const raise = X.raise(project);
    if (raise < 4) return;
    const n = Math.max(1, Math.ceil(raise / 18 - 0.01)), mat = b.color('#c9c4ba'), side = b.color('#aaa59b');
    const decks = (project.floors[0].decks || []).map(PD.porch.outline);
    for (const op of floor.openings.filter(o => o.type === 'ulazna')) {
      const w = floor.walls.find(q => q.id === op.wall);
      if (!w) continue;
      const L = G.dist(w.a, w.b), ux = (w.b.x - w.a.x) / L, uy = (w.b.y - w.a.y) / L, h = w.t / 2;
      const roomAt = p => an.rooms.find(r => G.pointInPolygon(p, r.poly));
      for (const k of [1, -1]) {
        const at = (d, off) => ({ x: w.a.x + ux * d - uy * k * off, y: w.a.y + uy * d + ux * k * off });
        if (roomAt(at(op.pos, h + 10))) continue;
        if (decks.some(d => G.pointInPolygon(at(op.pos, h + 8), d))) continue;
        const half = op.w / 2 + 14;
        for (let j = 0; j < n; j++) {
          const depth = h + (n === 1 ? 42 : 32 * (n - j)), top = raise * (n - j) / n;
          b.prism([at(op.pos - half, 0), at(op.pos + half, 0), at(op.pos + half, depth), at(op.pos - half, depth)], 0, top, side, mat, mat);
        }
        break;
      }
    }
  }

  /* greda duž linije p-q, od z0 do z1, širine w */
  function girder(b, p, q, z0, z1, w, mat) {
    const L = G.dist(p, q);
    if (L < 8) return;
    const cos = (q.x - p.x) / L, sin = (q.y - p.y) / L;
    b.tf = v => [p.x + v[0] * cos - v[1] * sin, p.y + v[0] * sin + v[1] * cos, v[2]];
    b.box(0, -w / 2, z0, L, w / 2, z1, mat);
    b.tf = null;
  }

  /* grede koje nose otvorene delove krova i produžetak glavnog krova preko trema */
  function roofFrames(b, project) {
    const R = PD.roofs, PO = PD.porch, wood = b.color('#8a5a33'), H = project.house.wallH;
    for (const { s, i } of R.all(project)) {
      if (s.type === 'pergola' || R.overWalls(project, i, s)) continue;
      const z = X.floorBase(project, i) + R.eave(project, i, s);
      const attached = R.attachedSides(project, i, s), glass = s.type === 'staklo';
      const posts = PO.columns(project, i).some(c => G.pointInPolygon(c, R.outline(s)) || c.auto === R.tagOf(s));
      if (!posts) continue;
      const hw = s.w / 2 - 7, hh = s.h / 2 - 7, c = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([u, v]) => PO.world(s, u, v));
      c.forEach((p, k) => { if (!attached[k]) girder(b, p, c[(k + 1) % 4], z - (glass ? 10 : 16), z - 0.3, 12, glass ? b.color('#8d969e') : wood); });
    }
    project.floors.forEach((f, i) => {
      for (const deck of PO.decks(project, i)) {
        if (R.deckCover(project, i, deck) !== 'glavni' || PO.covered(project, i, deck)) continue;
        const z = X.floorBase(project, i) + H;
        for (const e of PO.openEdges(project, i, deck)) {
          const inward = p => ({ x: p.x - e.n.x * 9, y: p.y - e.n.y * 9 });
          girder(b, inward(e.a), inward(e.b), z - 18, z - 0.4, 14, wood);
        }
      }
    });
  }

  function roof(b, project) {
    const house = project.house, R = PD.roofs, PO = PD.porch;
    const data = X.roof(project);
    roofFrames(b, project);
    if (!data.faces.length) return;
    const soffit = b.texture('wide', '#c9a577');
    /* zabat prati obradu zida ispod sebe */
    const centers = data.outlines.map(o => { const bb = G.bounds(o); return { x: bb.x1 + bb.w / 2, y: bb.y1 + bb.h / 2 }; });
    const gableMat = f => {
      const pts = f.pts, n = X.normalOf(pts);
      let x = n.x, y = n.y;
      const list = f.part ? [f.spec] : centers;
      if (list.length) {
        const c = list.reduce((a, q) => (G.dist(q, pts[0]) < G.dist(a, pts[0]) ? q : a));
        const mx = pts.reduce((s, p) => s + p.x, 0) / pts.length, my = pts.reduce((s, p) => s + p.y, 0) / pts.length;
        if (x * (mx - c.x) + y * (my - c.y) < 0) { x = -x; y = -y; }
      }
      return { mat: facadeMat(b, X.facadeFor(house, { x, y }, f.floor)), n: { x, y } };
    };
    for (const f of data.faces) {
      const pts = f.pts.map(p => [p.x, p.y, p.z]);
      const trim = b.color(PD.shade(f.color, -0.35));
      const edges = fn => f.pts.forEach((p, i) => fn(p, f.pts[(i + 1) % f.pts.length], i));
      if (f.kind === 'gable') {
        if (f.part && f.gable === 'bez') continue;
        if (f.part && f.gable === 'drvo') { b.tag = { t: 'roof' }; b.poly(pts, b.texture('w-boards', '#b98b58')); }
        else {
          const g = gableMat(f);
          b.tag = { t: 'facade', floor: f.floor, n: g.n };
          b.poly(pts, g.mat);
        }
      } else if (f.kind === 'pergola') {
        b.tag = { t: 'roof' };
        const s = f.spec, wood = b.color(f.spec.color || '#8a5a33'), z = f.base;
        const bb = G.bounds(f.pts.map(p => PO.local(s, p))), across = s.w >= s.h;
        edges((p, q) => girder(b, p, q, z - 14, z, 10, wood));
        for (let v = (across ? bb.x1 : bb.y1) + 22; v < (across ? bb.x2 : bb.y2) - 8; v += 36) {
          girder(b, PO.world(s, across ? v : bb.x1, across ? bb.y1 : v), PO.world(s, across ? v : bb.x2, across ? bb.y2 : v), z + 0.2, z + 11, 6, wood);
        }
      } else if (f.kind === 'glass') {
        b.tag = { t: 'roof' };
        const metal = b.color(f.spec.color || '#8d969e'), z = f.pts[0].z;
        b.poly(pts, b.color('#a8d4ea', 0.34));
        edges((p, q) => girder(b, p, q, z - 6, z + 2, 8, metal));
        const s = f.spec, bb = G.bounds(f.pts.map(p => PO.local(s, p))), across = s.w >= s.h, from = across ? bb.x1 : bb.y1, to = across ? bb.x2 : bb.y2;
        const n = Math.max(1, Math.ceil((to - from) / 110));
        for (let k = 1; k < n; k++) { const v = from + (to - from) * k / n; girder(b, PO.world(s, across ? v : bb.x1, across ? bb.y1 : v), PO.world(s, across ? v : bb.x2, across ? bb.y2 : v), z - 4, z + 1.5, 5, metal); }
      } else if (f.kind === 'flat') {
        b.tag = { t: 'roof' };
        const green = f.type === 'zeleni', deck = f.type === 'prohodni', open = f.part && !f.indoor;
        const surface = green ? b.texture('grass', '#7da455') : deck ? b.texture('deck', '#a6744a') : b.texture('gravel', '#a9a8a3');
        const top = f.pts[0].z;
        b.prism(f.pts, open ? f.base + 0.2 : f.bottom + 0.5, top, trim, surface, open ? soffit : b.color('#ded9cf'));
        edges((p, q) => {
          /* ivice se produžavaju za pola širine, da se uglovi atike zatvore */
          const l = G.dist(p, q) || 1, ex = (q.x - p.x) / l * 6.9, ey = (q.y - p.y) / l * 6.9;
          girder(b, { x: p.x - ex, y: p.y - ey }, { x: q.x + ex, y: q.y + ey }, top, top + (deck ? 10 : open ? 5 : 28), 14, trim);
          if (deck) {
            /* ograda terase */
            const L = G.dist(p, q) || 1, cos = (q.x - p.x) / L, sin = (q.y - p.y) / L;
            b.tf = v => [p.x + v[0] * cos - v[1] * sin, p.y + v[0] * sin + v[1] * cos, v[2]];
            const rail = b.color(house.frame === '#f7f7f4' ? '#4a5056' : house.frame), n = Math.max(1, Math.round(L / 120));
            for (let k = 0; k <= n; k++) b.box(L * k / n - 2.5, -2.5, top + 10, L * k / n + 2.5, 2.5, top + 105, rail);
            b.box(0, -3, top + 102, L, 3, top + 108, rail);
            b.quad([0, 0, top + 20], [L, 0, top + 20], [L, 0, top + 96], [0, 0, top + 96], b.color('#a8d4ea', 0.28));
            b.tf = null;
          }
        });
      } else {
        b.tag = { t: 'roof' };
        b.poly(pts, b.texture((X.COVERS[f.cover] || X.COVERS.crep)[1], f.color));
        /* donja strana krova obložena daskama */
        b.poly(pts.map(p => [p[0], p[1], p[2] - 7]), soffit);
        pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; b.quad(p, q, [q[0], q[1], q[2] - 9], [p[0], p[1], p[2] - 9], trim); });
      }
      b.tag = null;
    }
    if (house.gutters) gutters(b, project, data);
    const extra = X.extras(project, data);
    for (const c of extra.chimneys) {
      const brick = b.texture('w-brick', '#9c4a35');
      b.box(c.x - 25, c.y - 25, c.z0 - 5, c.x + 25, c.y + 25, c.z1, brick);
      b.box(c.x - 31, c.y - 31, c.z1, c.x + 31, c.y + 31, c.z1 + 7, b.color('#6d6f72'));
      b.box(c.x - 13, c.y - 13, c.z1 + 7, c.x + 13, c.y + 13, c.z1 + 20, b.color('#3b3e42'));
    }
    const mix = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k);
    /* pravougaonik na krovu: okvir i polja malo iznad njega */
    const plate = (corners, frameMat, fill, cols, rows, edge) => {
      const c = corners.map(p => [p.x, p.y, p.z]);
      b.quad(c[0], c[1], c[2], c[3], frameMat);
      const at = (u, v) => { const p = mix(mix(c[0], c[1], u), mix(c[3], c[2], u), v); return [p[0], p[1], p[2] + 1.2]; };
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const u0 = edge + (1 - 2 * edge) * i / cols + 0.008, u1 = edge + (1 - 2 * edge) * (i + 1) / cols - 0.008;
        const v0 = edge * 0.7 + (1 - 1.4 * edge) * j / rows + 0.006, v1 = edge * 0.7 + (1 - 1.4 * edge) * (j + 1) / rows - 0.006;
        b.quad(at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1), fill);
      }
    };
    for (const s of extra.windows) plate(s.pts(8), b.color(house.frame === '#f7f7f4' ? '#7d858c' : house.frame), b.color('#9cc6e0'), 1, 1, 0.09);
    for (const s of extra.panels) {
      plate(s.pts, b.color('#c9d2da'), b.color('#1f3a63'), 3, 5, 0.035);
      if (s.stand != null) for (const p of s.pts) b.box(p.x - 2, p.y - 2, s.stand, p.x + 2, p.y + 2, p.z, b.color('#8d9298'));
    }
  }

  /* Oluci duž donjih ivica krova i oluk-cevi na uglovima kuće. */
  function gutters(b, project, data) {
    const house = project.house;
    const sloped = data.faces.filter(f => f.kind === 'roof');
    if (!sloped.length) return;
    const mat = b.color(PD.shade(house.roofColor, -0.5));
    const beam = (p, q, r) => {
      const L = G.dist(p, q);
      if (L < 20) return;
      const cos = (q.x - p.x) / L, sin = (q.y - p.y) / L;
      b.tf = v => [p.x + v[0] * cos - v[1] * sin, p.y + v[0] * sin + v[1] * cos, p.z + v[2]];
      b.box(0, -r, -r * 2 - 5, L, r, -5, mat);
      b.tf = null;
    };
    for (const { p, q } of PD.roofs.gutterLines(data)) beam(p, q, 5);
    for (const outline of data.outlines) {
      const bb = G.bounds(outline);
      const corners = [[bb.x1, bb.y1], [bb.x2, bb.y1], [bb.x2, bb.y2], [bb.x1, bb.y2]].map(([x, y]) => outline.reduce((a, p) => (Math.hypot(p.x - x, p.y - y) < Math.hypot(a.x - x, a.y - y) ? p : a)));
      const cx = bb.x1 + bb.w / 2, cy = bb.y1 + bb.h / 2;
      for (const p of corners) {
        const x = p.x + Math.sign(p.x - cx) * 6, y = p.y + Math.sign(p.y - cy) * 6;
        b.cyl(x, y, 3, data.base - 4, 5, 5, mat, 8);
      }
    }
  }

  /* o: { view: 'spolja' | 'maketa' | 'setnja', floorIndex, cut, open, furniture } */
  function build(project, o) {
    const b = PD.gl.builder();
    const land = ground(b, project);
    const house = project.type === 'kuca';
    if (house && o.around !== false && o.view !== 'maketa') surroundings(b, project, land);
    if (house) {
      fence(b, project);
      if (o.furniture) for (const it of project.yard.items) { b.tag = { t: 'item', floor: -1, id: it.id }; PD.models.build(b, it, 0.8); b.tag = null; }
    }
    const last = o.view === 'maketa' ? Math.min(o.floorIndex, project.floors.length - 1) : project.floors.length - 1;
    const H = project.house.wallH;
    let topIndex = project.floors.length - 1;
    while (topIndex > 0 && !project.floors[topIndex].walls.length) topIndex--;
    const heat = o.furniture && PD.heat.used(project) ? PD.heat.compute(project) : null;
    for (let i = 0; i <= last; i++) {
      const floor = project.floors[i];
      if (!floor.walls.length && !floor.items.length && !(floor.stairs || []).length && !PD.porch.any(project, i)) continue;
      const an = M.analysis(floor);
      const base = X.floorBase(project, i);
      const shownTop = o.view === 'maketa' && i === last;
      const top = shownTop && o.cut ? base + CUT : base + H;
      if (i === 0) {
        const plinth = house && project.house.socle.h > 0 ? facadeMat(b, project.house.socle) : b.color('#8f8b84');
        const garages = house ? an.rooms.filter(r => r.meta && r.meta.type === 'garaza').map(r => r.poly) : [];
        for (const outline of an.outlines) for (const part of garages.length ? G.subtract(outline, garages) : [outline]) b.prism(part, 0, base - 0.6, plinth, b.color('#b9b4aa'));
      }
      /* otvori za stepeništa: u podu (sa etaže ispod) i u plafonu i ploči (sa ove etaže) */
      const holesBelow = i > 0 ? PD.stairs.openings(project, i - 1) : [], holesAbove = PD.stairs.openings(project, i);
      const voidsAbove = house ? PD.walls.voids(project, i) : [], voidsBelow = house && i > 0 ? PD.walls.voids(project, i - 1) : [];
      const below = holesBelow.concat(voidsBelow), above = holesAbove.concat(voidsAbove);
      const flat = (poly, holes, z, mat) => {
        if (!holes.length) b.poly(poly.map(p => [p.x, p.y, z]), mat);
        else for (const piece of G.subtract(poly, holes)) b.poly(piece.map(p => [p.x, p.y, z]), mat);
      };
      for (const room of an.rooms) {
        const meta = room.meta || {};
        const def = PD.FLOORS[meta.floor || 'bez'];
        const mat = def.kind === 'plain' ? b.color(meta.floorColor || (meta.floor === 'epoksi' ? def.color : '#e9e4d8')) : b.texture(def.kind, meta.floorColor || def.color, 1, meta.floorRot || 0);
        /* sobe unutar drugih soba crtaju se malo više */
        const lift = an.rooms.filter(r => r !== room && r.holes.some(h => G.pointInPolygon(room.label, h))).length * 0.15;
        b.tag = { t: 'floor', floor: i, at: room.label };
        const lowFloor = house && i === 0 && meta.type === 'garaza';
        flat(room.poly, below, lowFloor ? 0.5 : base + lift, mat);
        if (o.view === 'setnja') {
          b.tag = { t: 'ceil', floor: i, at: room.label };
          flat(room.poly, above, base + H - 0.4, b.color(meta.ceil || '#fbfaf6'));
        }
        b.tag = null;
      }
      walls(b, project, floor, i, an, base, top, shownTop && o.cut, o.open);
      if (PD.stairs.connects(project, i)) for (const s of floor.stairs || []) PD.stairs.build3d(b, project, i, s, { base, upperShown: !shownTop, cut: top - base });
      if (house && i === 0) entrySteps(b, project, floor, an, base);
      PD.porch.build3d(b, project, i, { base, cut: shownTop && o.cut ? CUT : 0, roof: o.roof });
      if (o.furniture) for (const it of floor.items) {
        const def = PD.ITEMS[it.type];
        /* kada su zidovi spušteni, lampe i slike ne lebde u vazduhu */
        if (shownTop && o.cut && (def.ceil || def.decor)) continue;
        b.tag = { t: 'item', floor: i, id: it.id };
        const inGarage = house && i === 0 && !def.ceil && an.rooms.some(r => r.meta && r.meta.type === 'garaza' && G.pointInPolygon(it, r.poly));
        PD.models.build(b, it, inGarage ? 0.5 : base, inGarage ? H + base - 0.5 : H);
        b.tag = null;
      }
      if (heat) {
        for (const entry of heat.floors[i].rooms) for (const el of entry.elements) if (el.kind !== 'petlje') PD.models.heater(b, el, base, top - base);
        for (const el of heat.outdoor) if (el.floor === i) PD.models.heater(b, el, i ? base + 20 : 0.8, H);
      }
      if (!shownTop && house && i === topIndex) {
        /* poslednji sprat pokriva krov; uska traka zatvara spoj zida i kosog krova */
        if (project.house.roof !== 'nema' && !X.isFlat(project.house.roof)) {
          const mat = facadeMat(b, X.facadeFor(project.house, null, i));
          for (const outline of an.outlines) b.prism(outline, base + H - 0.2, base + H + 3.5, mat, null);
        }
      } else if (!shownTop) {
        /* međuspratna ploča */
        const mat = b.color(house ? PD.shade(project.house.facade, -0.12) : '#c9c5bd');
        const z0 = base + H - 0.2, z1 = base + H + X.SLAB - 0.8;
        const slabs = [];
        for (const outline of an.outlines) (voidsAbove.length ? G.subtract(outline, voidsAbove) : [outline]).forEach(piece => slabs.push(piece));
        for (const outline of slabs) {
          if (o.view === 'setnja') b.prism(outline, z0, z1, mat, null);
          else if (house || o.view !== 'spolja') {
            if (!above.length) b.prism(outline, z0, z1, mat);
            else { b.prism(outline, z0, z1, mat, null); flat(outline, holesAbove, z1, mat); }
          }
        }
        /* stranice otvora kroz ploču */
        const inner = b.color('#d9d4ca');
        if (an.outlines.length) for (const hole of holesAbove) hole.forEach((p, k) => {
          const q = hole[(k + 1) % hole.length];
          b.quad([p.x, p.y, base + H - 0.4], [q.x, q.y, base + H - 0.4], [q.x, q.y, z1 + 0.7], [p.x, p.y, z1 + 0.7], inner);
        });
      }
    }
    if (house && o.view !== 'maketa' && o.roof !== false) roof(b, project);
    return b;
  }

  /* Granice objekta (u metrima) za kameru i senke. */
  function focus(project, o) {
    const pts = [];
    const house = project.type === 'kuca';
    for (const f of project.floors) for (const w of f.walls) pts.push(w.a, w.b);
    project.floors.forEach((f, i) => { if (o.view !== 'maketa' || i <= o.floorIndex) PD.porch.decks(project, i).forEach(d => pts.push(...PD.porch.outline(d))); });
    if (house && o.view !== 'maketa') PD.roofs.all(project).forEach(e => pts.push(...PD.roofs.outline(e.s)));
    if (house && project.plot && o.view === 'spolja') pts.push(...project.plot.points, ...(project.front ? project.front.points : []));
    if (!pts.length) for (const f of project.floors) pts.push(...f.items);
    const bb = G.bounds(pts) || { x1: 0, y1: 0, x2: 1000, y2: 800 };
    const floors = o.view === 'maketa' ? o.floorIndex + 1 : project.floors.length;
    const height = X.floorBase(project, floors - 1) + (o.view === 'maketa' && o.cut ? CUT : project.house.wallH + (house && o.view !== 'maketa' ? 200 : 0));
    return { min: [bb.x1 / 100, 0, bb.y1 / 100], max: [bb.x2 / 100, height / 100, bb.y2 / 100] };
  }

  return { build, focus };
})();
