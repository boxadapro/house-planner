/* Geometrija: sve mere su u centimetrima. */
window.PD = window.PD || {};

PD.geo = (function () {
  const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

  function projectOnSegment(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    let t = len2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const x = a.x + dx * t, y = a.y + dy * t;
    return { x, y, t, d: Math.hypot(p.x - x, p.y - y) };
  }

  function segIntersection(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
    const den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-6) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
    const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
    if (t < -1e-4 || t > 1.0001 || u < -1e-4 || u > 1.0001) return null;
    return { x: a.x + rx * t, y: a.y + ry * t };
  }

  function area(pts) {
    let s = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      s += a.x * b.y - b.x * a.y;
    }
    return s / 2;
  }

  function perimeter(pts) {
    return pts.reduce((s, p, i) => s + dist(p, pts[(i + 1) % pts.length]), 0);
  }

  function pointInPolygon(p, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[i], b = pts[j];
      if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  }

  function bounds(pts) {
    if (!pts.length) return null;
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const p of pts) {
      x1 = Math.min(x1, p.x); y1 = Math.min(y1, p.y);
      x2 = Math.max(x2, p.x); y2 = Math.max(y2, p.y);
    }
    return { x1, y1, x2, y2, w: x2 - x1, h: y2 - y1 };
  }

  function distToEdges(p, pts) {
    let m = Infinity;
    for (let i = 0; i < pts.length; i++) m = Math.min(m, projectOnSegment(p, pts[i], pts[(i + 1) % pts.length]).d);
    return m;
  }

  /* Tačka duboko unutar poligona - tu se ispisuje naziv sobe. */
  function labelPoint(pts, holes) {
    holes = holes || [];
    const b = bounds(pts);
    const cx = b.x1 + b.w / 2, cy = b.y1 + b.h / 2;
    let best = null, bestScore = -Infinity;
    const N = 16;
    for (let i = 0; i <= N; i++) {
      for (let j = 0; j <= N; j++) {
        const p = { x: b.x1 + b.w * i / N, y: b.y1 + b.h * j / N };
        if (!pointInPolygon(p, pts) || holes.some(h => pointInPolygon(p, h))) continue;
        let d = distToEdges(p, pts);
        for (const h of holes) d = Math.min(d, distToEdges(p, h));
        const score = d - Math.hypot(p.x - cx, p.y - cy) * 0.05;
        if (score > bestScore) { bestScore = score; best = p; }
      }
    }
    return best || pts[0];
  }

  /* Pomera svaku ivicu poligona za dists[i] u levo (ka unutrašnjosti prostorije). */
  function offsetPolygon(pts, dists) {
    const n = pts.length, out = [];
    const edge = i => {
      const a = pts[i], b = pts[(i + 1) % n];
      const L = dist(a, b) || 1;
      const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
      return { ux, uy, nx: -uy, ny: ux };
    };
    for (let i = 0; i < n; i++) {
      const j = (i - 1 + n) % n;
      const e0 = edge(j), e1 = edge(i), p = pts[i];
      const a = { x: p.x + e0.nx * dists[j], y: p.y + e0.ny * dists[j] };
      const b = { x: p.x + e1.nx * dists[i], y: p.y + e1.ny * dists[i] };
      const den = e0.ux * e1.uy - e0.uy * e1.ux;
      if (Math.abs(den) < 0.02) {
        out.push(a);
        if (dist(a, b) > 0.5) out.push(b);
        continue;
      }
      const t = ((b.x - a.x) * e1.uy - (b.y - a.y) * e1.ux) / den;
      const q = { x: a.x + e0.ux * t, y: a.y + e0.uy * t };
      if (dist(q, p) > 6 * Math.max(Math.abs(dists[i]), Math.abs(dists[j]), 5)) out.push(a, b);
      else out.push(q);
    }
    return out;
  }

  /* Izbacuje tačke koje leže na pravoj liniji između susednih. */
  function simplify(pts) {
    return pts.filter((p, i) => {
      const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
      return projectOnSegment(p, a, b).d > 0.5;
    });
  }

  /* Iz liste zidova pronalazi zatvorene prostorije i spoljne obrise objekta. */
  function analyzeWalls(walls) {
    const TOL = 1.5;
    const nodes = [];
    const nodeId = p => {
      for (let i = 0; i < nodes.length; i++) if (Math.abs(nodes[i].x - p.x) <= TOL && Math.abs(nodes[i].y - p.y) <= TOL) return i;
      nodes.push({ x: p.x, y: p.y });
      return nodes.length - 1;
    };

    const edges = new Map();
    walls.forEach(w => {
      const L = dist(w.a, w.b);
      if (L < 2) return;
      const cuts = [{ t: 0, p: w.a }, { t: 1, p: w.b }];
      walls.forEach(o => {
        if (o === w) return;
        for (const p of [o.a, o.b]) {
          const pr = projectOnSegment(p, w.a, w.b);
          if (pr.d <= TOL) cuts.push({ t: pr.t, p });
        }
        const x = segIntersection(w.a, w.b, o.a, o.b);
        if (x) cuts.push({ t: projectOnSegment(x, w.a, w.b).t, p: x });
      });
      cuts.sort((a, b) => a.t - b.t);
      let prev = nodeId(cuts[0].p);
      for (let i = 1; i < cuts.length; i++) {
        const cur = nodeId(cuts[i].p);
        if (cur === prev) continue;
        const key = prev < cur ? prev + '_' + cur : cur + '_' + prev;
        const ex = edges.get(key);
        if (ex) ex.t = Math.max(ex.t, w.t);
        else edges.set(key, { u: prev, v: cur, t: w.t });
        prev = cur;
      }
    });

    /* Zidovi koji ne zatvaraju prostor (mostovi) se izbacuju iz traženja soba. */
    const adj = nodes.map(() => []);
    for (const e of edges.values()) { adj[e.u].push(e.v); adj[e.v].push(e.u); }
    const disc = new Array(nodes.length).fill(-1), low = disc.slice();
    const bridges = new Set();
    let timer = 0;
    const dfs = (u, parent) => {
      disc[u] = low[u] = timer++;
      for (const v of adj[u]) {
        if (v === parent) continue;
        if (disc[v] < 0) {
          dfs(v, u);
          low[u] = Math.min(low[u], low[v]);
          if (low[v] > disc[u]) bridges.add(u < v ? u + '_' + v : v + '_' + u);
        } else low[u] = Math.min(low[u], disc[v]);
      }
    };
    for (let i = 0; i < nodes.length; i++) if (disc[i] < 0) dfs(i, -1);

    const g = nodes.map(() => []);
    for (const [key, e] of edges) {
      if (bridges.has(key)) continue;
      g[e.u].push(e.v); g[e.v].push(e.u);
    }
    const ang = (a, b) => Math.atan2(nodes[b].y - nodes[a].y, nodes[b].x - nodes[a].x);
    g.forEach((list, i) => list.sort((a, b) => ang(i, a) - ang(i, b)));

    const comp = new Array(nodes.length).fill(-1);
    let nc = 0;
    for (let i = 0; i < nodes.length; i++) {
      if (comp[i] >= 0 || !g[i].length) continue;
      const stack = [i];
      comp[i] = nc;
      while (stack.length) {
        const u = stack.pop();
        for (const v of g[u]) if (comp[v] < 0) { comp[v] = nc; stack.push(v); }
      }
      nc++;
    }

    const seen = new Set(), faces = [], outers = [];
    for (let s = 0; s < nodes.length; s++) {
      for (const first of g[s]) {
        if (seen.has(s + '>' + first)) continue;
        let u = s, v = first;
        const ids = [], th = [];
        let guard = 0;
        while (!seen.has(u + '>' + v) && guard++ < 5000) {
          seen.add(u + '>' + v);
          ids.push(u);
          th.push(edges.get(u < v ? u + '_' + v : v + '_' + u).t / 2);
          const list = g[v];
          const w = list[(list.indexOf(u) - 1 + list.length) % list.length];
          u = v; v = w;
        }
        const poly = ids.map(i => ({ x: nodes[i].x, y: nodes[i].y }));
        const a = area(poly);
        const inner = offsetPolygon(poly, th);
        if (a > 0) faces.push({ comp: comp[s], center: poly, poly: inner, gross: a });
        else outers.push({ comp: comp[s], center: poly, poly: inner });
      }
    }

    const rooms = [];
    for (const f of faces) {
      const holes = outers.filter(o => o.comp !== f.comp && pointInPolygon(o.center[0], f.center)).map(o => o.poly);
      const net = area(f.poly) - holes.reduce((s, h) => s + Math.abs(area(h)), 0);
      if (net < 2500 || area(f.poly) <= 0) continue;
      rooms.push({ poly: simplify(f.poly), center: f.center, holes, area: net, label: labelPoint(f.poly, holes) });
    }
    const outlines = outers
      .filter(o => !faces.some(f => f.comp !== o.comp && pointInPolygon(o.center[0], f.center)))
      .map(o => o.poly);
    const footprint = outlines.reduce((s, o) => s + Math.abs(area(o)), 0);
    return { rooms, outlines, footprint };
  }

  /* Deo poligona koji nije pokriven nijednim od otvora, kao niz trapeza (vodoravnim pojasevima). */
  function subtract(outer, holes) {
    const edges = [];
    [outer, ...holes].forEach((poly, owner) => poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length];
      if (Math.abs(a.y - b.y) > 1e-7) edges.push({ a, b, owner, y1: Math.min(a.y, b.y), y2: Math.max(a.y, b.y) });
    }));
    const ys = [outer, ...holes].flatMap(poly => poly.map(p => p.y));
    for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++) {
      if (edges[i].owner === edges[j].owner) continue;
      const x = segIntersection(edges[i].a, edges[i].b, edges[j].a, edges[j].b);
      if (x) ys.push(x.y);
    }
    ys.sort((p, q) => p - q);
    const at = (e, y) => e.a.x + (e.b.x - e.a.x) * (y - e.a.y) / (e.b.y - e.a.y);
    const out = [];
    for (let k = 1; k < ys.length; k++) {
      const y0 = ys[k - 1], y1 = ys[k], mid = (y0 + y1) / 2;
      if (y1 - y0 < 1e-5) continue;
      const cross = edges.filter(e => e.y1 < mid && e.y2 > mid).sort((p, q) => at(p, mid) - at(q, mid));
      const inside = new Array(holes.length + 1).fill(false);
      for (let i = 0; i < cross.length - 1; i++) {
        inside[cross[i].owner] = !inside[cross[i].owner];
        if (!inside[0] || inside.indexOf(true, 1) > 0) continue;
        const l = cross[i], r = cross[i + 1];
        if (at(r, mid) - at(l, mid) < 1e-5) continue;
        out.push([{ x: at(l, y0), y: y0 }, { x: at(r, y0), y: y0 }, { x: at(r, y1), y: y1 }, { x: at(l, y1), y: y1 }]);
      }
    }
    return out;
  }

  return { dist, projectOnSegment, segIntersection, area, perimeter, pointInPolygon, bounds, labelPoint, offsetPolygon, analyzeWalls, distToEdges, subtract };
})();
