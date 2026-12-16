/* Plan instalacija: struja, voda i odvod. Tačke se postavljaju ručno ili ih program predloži po sobama. */
window.PD = window.PD || {};

PD.install = (function () {
  const G = PD.geo, M = PD.model;

  /* z = uobičajena visina od poda (cm); mount: 'zid' | 'plafon' | 'pod' */
  const T = (name, group, sym, z, mount = 'zid') => ({ name, group, sym, z, mount });
  const TYPES = {
    uticnica: T('Utičnica', 'struja', 'uticnica', 30),
    dupla: T('Dupla utičnica', 'struja', 'dupla', 30),
    jaka: T('Priključak za šporet (trofazni)', 'struja', 'jaka', 60),
    prekidac: T('Prekidač', 'struja', 'prekidac', 110),
    naizmenicni: T('Naizmenični prekidač', 'struja', 'naizmenicni', 110),
    svetlo: T('Plafonsko svetlo', 'struja', 'svetlo', null, 'plafon'),
    lampa: T('Zidna lampa', 'struja', 'lampa', 180),
    ventilator: T('Ventilator (odsis)', 'struja', 'ventilator', 230),
    tv: T('Priključak za TV', 'struja', 'tv', 40),
    net: T('Internet (LAN)', 'struja', 'net', 30),
    interfon: T('Interfon', 'struja', 'interfon', 140),
    tabla: T('Razvodna tabla', 'struja', 'tabla', 150),
    voda: T('Topla i hladna voda', 'voda', 'voda', 55),
    hladna: T('Hladna voda', 'voda', 'hladna', 60),
    odvod: T('Odvod', 'voda', 'odvod', 40),
    slivnik: T('Podni slivnik', 'voda', 'slivnik', 0, 'pod'),
    bojler: T('Bojler', 'voda', 'bojler', 180),
  };
  const GROUPS = { struja: 'Struja i signal', voda: 'Voda i odvod' };
  const COLORS = { struja: '#a84a0c', voda: '#1769a8' };

  const def = type => TYPES[type] || TYPES.uticnica;
  const heightOf = (project, p) => (p.z != null ? p.z : def(p.type).z != null ? def(p.type).z : project.house.wallH);

  function sanitize(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.filter(p => p && TYPES[p.type] && Number.isFinite(+p.x) && Number.isFinite(+p.y)).slice(0, 2000).map(p => {
      const out = { id: typeof p.id === 'string' ? p.id.slice(0, 20) : M.uid(), type: p.type, x: +p.x, y: +p.y, rot: Number.isFinite(+p.rot) ? +p.rot : 0 };
      if (p.z != null && Number.isFinite(+p.z)) out.z = Math.max(0, Math.min(600, +p.z));
      if (p.auto) out.auto = true;
      return out;
    });
  }

  const angle = (x, y) => Math.round(Math.atan2(y, x) * 1800 / Math.PI) / 10;
  const round = v => Math.round(v * 10) / 10;

  /* Zidne tačke se lepe na lice zida sa one strane sa koje je miš. */
  function snap(floor, p, type, reach) {
    if (def(type).mount !== 'zid') return { x: p.x, y: p.y, rot: 0 };
    let best = null;
    for (const w of floor.walls) {
      const pr = G.projectOnSegment(p, w.a, w.b);
      const gap = pr.d - w.t / 2;
      if (gap > reach || (best && gap >= best.gap)) continue;
      const L = G.dist(w.a, w.b) || 1, ux = (w.b.x - w.a.x) / L, uy = (w.b.y - w.a.y) / L;
      const s = (p.x - w.a.x) * -uy + (p.y - w.a.y) * ux >= 0 ? 1 : -1;
      const nx = -uy * s, ny = ux * s;
      const q = { x: w.a.x + ux * pr.t * L, y: w.a.y + uy * pr.t * L };
      best = { gap, x: round(q.x + nx * w.t / 2), y: round(q.y + ny * w.t / 2), rot: angle(nx, ny) };
    }
    return best ? { x: best.x, y: best.y, rot: best.rot } : { x: p.x, y: p.y, rot: 0 };
  }

  /* Soba kojoj tačka pripada (zidna tačka se gleda malo od zida ka unutra). */
  function roomOf(floor, an, p) {
    const a = p.rot * Math.PI / 180, wall = def(p.type).mount === 'zid';
    const q = wall ? { x: p.x + Math.cos(a) * 4, y: p.y + Math.sin(a) * 4 } : p;
    return an.rooms.find(r => G.pointInPolygon(q, r.poly) && !r.holes.some(h => G.pointInPolygon(q, h))) || null;
  }

  /* ---------- predlog po sobama ---------- */
  const typeOf = room => (room.meta && room.meta.type) || 'ostalo';
  /* broj mesta za utičnice (i njihova vrsta) po vrsti sobe */
  const SOCKETS = {
    dnevna: ['dupla', 5, 30], spavaca: ['dupla', 4, 30], decja: ['dupla', 4, 30], radna: ['dupla', 4, 30], kuhinja: ['dupla', 4, 115], trpezarija: ['dupla', 2, 30],
    kupatilo: ['uticnica', 1, 120], toalet: ['uticnica', 0, 120], hodnik: ['uticnica', 2, 30], ostava: ['uticnica', 1, 110], terasa: ['uticnica', 1, 40], garaza: ['dupla', 3, 110], ostalo: ['dupla', 3, 30],
  };
  /* priključci uz opremu: [tačke], po vrsti elementa iz kataloga */
  const FIXTURES = {
    sudopera: ['voda', 'odvod'], lavabo: ['voda', 'odvod'], duplilavabo: ['voda', 'odvod'], kada: ['voda', 'odvod'], tus: ['voda', 'odvod'], bide: ['voda', 'odvod'],
    wc: ['hladna', 'odvod'], vesmasina: ['hladna', 'odvod', 'uticnica'], sudomasina: ['hladna', 'odvod', 'uticnica'], sporet: ['jaka'], bojler: ['bojler', 'uticnica'],
    frizider: ['uticnica'], susilica: ['uticnica'],
  };

  function suggestRoom(project, floorIndex, room, ctx) {
    const floor = project.floors[floorIndex], type = typeOf(room), out = [];
    const list = PD.heat.edges(project, floorIndex, room, ctx);
    const point = (t, x, y, rot, z) => {
      const p = { id: M.uid(), type: t, x: round(x), y: round(y), rot, auto: true };
      if (z != null && z !== def(t).z) p.z = z;
      out.push(p);
      return p;
    };
    const onEdge = (t, e, s, z) => point(t, e.a.x + e.ux * s + e.nx * e.half, e.a.y + e.uy * s + e.ny * e.half, angle(e.nx, e.ny), z);

    /* delovi zida bez vrata (za utičnice) */
    const free = [];
    for (const e of list) {
      let parts = [[e.from + 15, e.to - 15]];
      for (const o of e.ops) {
        if (o.sill > 40) continue;
        const a = o.s - o.w / 2 - 15, b = o.s + o.w / 2 + 15;
        parts = parts.flatMap(([p, q]) => {
          if (b <= p || a >= q) return [[p, q]];
          return [[p, Math.min(q, a)], [Math.max(p, b), q]].filter(([m, n]) => n > m);
        });
      }
      /* ni iza visokih elemenata i kade uz zid */
      for (const it of floor.items) {
        if (!['wardrobe', 'bath', 'shower', 'fridge'].includes(PD.ITEMS[it.type].draw) || !G.pointInPolygon(it, room.poly)) continue;
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => PD.render.local(it, i * it.w / 2, j * it.h / 2));
        const away = corners.map(c => (c.x - e.a.x) * e.nx + (c.y - e.a.y) * e.ny - e.half);
        if (Math.min(...away) > 12) continue;
        const span = corners.map(c => (c.x - e.a.x) * e.ux + (c.y - e.a.y) * e.uy);
        const a = Math.min(...span) - 8, b = Math.max(...span) + 8;
        parts = parts.flatMap(([p, q]) => {
          if (b <= p || a >= q) return [[p, q]];
          return [[p, Math.min(q, a)], [Math.max(p, b), q]].filter(([m, n]) => n > m);
        });
      }
      for (const [p, q] of parts) if (q - p > 10) free.push({ e, p, q });
    }
    const total = free.reduce((n, f) => n + f.q - f.p, 0);
    const along = d => {
      for (const f of free) { if (d <= f.q - f.p) return [f.e, f.p + d]; d -= f.q - f.p; }
      const f = free[free.length - 1];
      return f ? [f.e, f.q] : null;
    };
    /* mesto na zidu koje nije preblizu već postavljenoj tački */
    let cursor = 0.37;
    const spare = (t, z) => {
      for (let n = 0; n < 12; n++) {
        const at = total && along(((cursor + n * 0.083) % 1) * total);
        if (!at) return null;
        const [e, s] = at, x = e.a.x + e.ux * s + e.nx * e.half, y = e.a.y + e.uy * s + e.ny * e.half;
        if (out.every(p => Math.hypot(p.x - x, p.y - y) > 30)) { cursor += n * 0.083 + 0.29; return onEdge(t, e, s, z); }
      }
      return null;
    };

    /* svetlo u sredini; velike sobe dobijaju dva */
    const area = room.area / 10000, c = room.label;
    if (area > 22) {
      const b = G.bounds(room.poly), wide = b.w >= b.h;
      const spots = [-1, 1].map(s => ({ x: c.x + (wide ? s * b.w / 5 : 0), y: c.y + (wide ? 0 : s * b.h / 5) }));
      if (spots.every(q => G.pointInPolygon(q, room.poly))) spots.forEach(q => point('svetlo', q.x, q.y, 0));
      else point('svetlo', c.x, c.y, 0);
    } else point('svetlo', c.x, c.y, 0);

    /* prekidač pored vrata, sa strane kvake */
    const doors = [];
    for (const e of list) for (const o of e.ops) if (['vrata', 'dvokrilna', 'klizna', 'ulazna', 'balkonska', 'prolaz', 'garazna'].includes(o.op.type)) doors.push({ e, o });
    const rank = d => (d.o.op.type === 'ulazna' ? 0 : d.o.op.type === 'prolaz' || d.o.op.type === 'garazna' ? 2 : 1);
    doors.sort((a, b) => rank(a) - rank(b));
    const real = doors.filter(d => d.o.op.type !== 'prolaz');
    const switched = (real.length ? real : doors).slice(0, type === 'hodnik' || type === 'dnevna' ? 2 : 1);
    for (const { e, o } of switched) {
      const w = e.wall, same = (w.b.x - w.a.x) * e.ux + (w.b.y - w.a.y) * e.uy > 0 ? 1 : -1;
      let side = (o.op.hinge ? -1 : 1) * same;
      const fits = s => { const at = o.s + s * (o.w / 2 + 15); return at >= e.from + 5 && at <= e.to - 5; };
      if (!fits(side)) side = -side;
      if (fits(side)) onEdge(switched.length > 1 ? 'naizmenicni' : 'prekidac', e, o.s + side * (o.w / 2 + 15));
    }

    /* priključci uz opremu koja je već u sobi */
    const items = floor.items.filter(it => FIXTURES[it.type] && G.pointInPolygon(it, room.poly) && !room.holes.some(h => G.pointInPolygon(it, h)));
    for (const it of items) {
      let best = null;
      for (const e of list) {
        const s = Math.max(e.from + 10, Math.min(e.to - 10, (it.x - e.a.x) * e.ux + (it.y - e.a.y) * e.uy));
        const d = Math.hypot(it.x - e.a.x - e.ux * s - e.nx * e.half, it.y - e.a.y - e.uy * s - e.ny * e.half);
        if (!best || d < best.d) best = { e, s, d };
      }
      if (!best) continue;
      const want = FIXTURES[it.type];
      want.forEach((t, i) => {
        const s = Math.max(best.e.from + 5, Math.min(best.e.to - 5, best.s + (i - (want.length - 1) / 2) * 24));
        onEdge(t, best.e, s, t === 'uticnica' ? (it.type === 'frizider' ? 180 : 110) : undefined);
      });
    }
    const has = (...types) => items.some(i => types.includes(i.type));
    /* mokre prostorije i kuhinja bez nacrtane opreme dobijaju osnovne priključke */
    if (type === 'kuhinja') {
      if (!has('sudopera')) { spare('voda'); spare('odvod'); }
      if (!has('sporet')) spare('jaka');
    }
    if (type === 'kupatilo' || type === 'toalet') {
      if (!has('lavabo', 'duplilavabo')) { spare('voda'); spare('odvod'); }
      if (!has('wc')) { spare('hladna'); spare('odvod'); }
      if (type === 'kupatilo') {
        if (!has('kada', 'tus')) { spare('voda'); spare('odvod'); }
        point('slivnik', c.x, c.y + 45, 0);
        if (!has('bojler')) spare('bojler');
      }
      spare('ventilator');
    }

    const [socket, count, z] = SOCKETS[type] || SOCKETS.ostalo;
    for (let i = 0; i < count && total; i++) {
      for (let n = 0; n < 8; n++) {
        const at = along(((i + 0.5 + n * 0.11) / count % 1) * total);
        const [e, s] = at, x = e.a.x + e.ux * s + e.nx * e.half, y = e.a.y + e.uy * s + e.ny * e.half;
        if (out.every(p => Math.hypot(p.x - x, p.y - y) > 28)) { onEdge(socket, e, s, z); break; }
      }
    }
    if (type === 'dnevna') { spare('tv'); spare('net'); }
    if (['spavaca', 'radna', 'decja'].includes(type)) spare('net');
    if (type === 'spavaca') spare('tv');

    /* u sobi sa ulaznim vratima: razvodna tabla i interfon */
    const entrance = doors.find(d => d.o.op.type === 'ulazna');
    if (entrance && floorIndex === 0) {
      const { e, o } = entrance;
      for (const [t, away] of [['interfon', 40], ['tabla', 75]]) {
        const spot = [-1, 1].map(s => o.s + s * (o.w / 2 + away)).find(s => s >= e.from + 10 && s <= e.to - 10);
        if (spot != null) onEdge(t, e, spot); else spare(t);
      }
    }
    return out;
  }

  /* Predlaže tačke za jednu sobu ili celu etažu. Ručno postavljene tačke ostaju. */
  function suggest(project, floorIndex, only) {
    const floor = project.floors[floorIndex], an = M.analysis(floor);
    const ctx = { an, info: PD.build.info(project, floor) };
    const rooms = only ? [only] : an.rooms;
    const kept = (floor.points || []).filter(p => {
      if (!p.auto) return true;
      const r = roomOf(floor, an, p);
      return only ? r !== only : false;
    });
    let added = 0;
    for (const room of rooms) {
      const fresh = suggestRoom(project, floorIndex, room, ctx)
        /* preskaču se predlozi na mestu gde već stoji ručno postavljena tačka iste vrste */
        .filter(p => !kept.some(k => k.type === p.type && Math.hypot(k.x - p.x, k.y - p.y) < 60));
      kept.push(...fresh);
      added += fresh.length;
    }
    floor.points = kept;
    return added;
  }

  /* Broj tačaka po vrsti za listu tačaka. */
  function count(points) {
    const out = {};
    for (const p of points || []) out[p.type] = (out[p.type] || 0) + 1;
    return Object.keys(TYPES).filter(t => out[t]).map(t => [t, out[t]]);
  }
  /* Tačke grupisane po sobama, za panel i PDF. */
  function byRoom(project, floorIndex) {
    const floor = project.floors[floorIndex], an = M.analysis(floor), map = new Map();
    for (const p of floor.points || []) {
      const room = roomOf(floor, an, p);
      if (!map.has(room)) map.set(room, []);
      map.get(room).push(p);
    }
    return [...an.rooms, null].filter(r => map.has(r)).map(r => ({ room: r, name: r ? (r.meta ? r.meta.name : 'Soba') : 'Van prostorija', points: map.get(r) }));
  }
  const used = project => project.floors.some(f => f.points && f.points.length);

  /* ---------- crtanje simbola (u cm; +x pokazuje od zida ka sobi) ---------- */
  function draw(c, p, r, opt = {}) {
    const d = def(p.type), color = COLORS[d.group];
    c.save();
    c.translate(p.x, p.y);
    c.rotate((p.rot || 0) * Math.PI / 180);
    const wall = d.mount === 'zid';
    const cx = wall ? r * 1.25 : 0;
    c.lineWidth = r * 0.17; c.lineCap = 'round'; c.lineJoin = 'round';
    if (opt.selected) { c.beginPath(); c.arc(cx, 0, r * 1.65, 0, Math.PI * 2); c.fillStyle = 'rgba(31,111,235,0.2)'; c.fill(); c.strokeStyle = '#1f6feb'; c.stroke(); }
    const line = (...q) => { c.beginPath(); c.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) c.lineTo(q[i], q[i + 1]); c.stroke(); };
    const circle = (x, rad, fill) => { c.beginPath(); c.arc(x, 0, rad, 0, Math.PI * 2); c.fillStyle = fill || '#fff'; c.fill(); c.stroke(); };
    /* slova ostaju uspravna bez obzira na zid */
    const letters = (s, size, fill) => {
      c.save(); c.translate(cx, 0); c.rotate(-(p.rot || 0) * Math.PI / 180);
      c.fillStyle = fill || color; c.font = `600 ${r * size}px "Segoe UI", Roboto, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, r * 0.05);
      c.restore();
    };
    c.strokeStyle = color;
    if (wall) line(0, 0, cx - r * (d.sym === 'lampa' || d.sym === 'voda' || d.sym === 'hladna' || d.sym === 'odvod' || d.sym === 'bojler' || d.sym === 'ventilator' ? 1 : 0.35), 0);
    const box = (w, h, fill) => { c.beginPath(); c.rect(cx - w / 2, -h / 2, w, h); c.fillStyle = fill || '#fff'; c.fill(); c.stroke(); };
    switch (d.sym) {
      case 'uticnica': case 'dupla': case 'jaka': {
        c.beginPath(); c.arc(cx + r * 0.55, 0, r * 0.9, Math.PI / 2, Math.PI * 1.5); c.fillStyle = '#fff'; c.fill(); c.stroke();
        if (d.sym !== 'jaka') line(cx - r * 0.35, -r * 0.9, cx - r * 0.35, r * 0.9);
        if (d.sym === 'dupla') line(cx - r * 0.7, -r * 0.9, cx - r * 0.7, r * 0.9);
        if (d.sym === 'jaka') for (const y of [-0.55, 0, 0.55]) line(cx - r * 0.75, y * r - r * 0.3, cx - r * 0.2, y * r + r * 0.1);
        break;
      }
      case 'prekidac': case 'naizmenicni': {
        circle(cx, r * 0.45, color);
        line(cx, 0, cx + r * 0.75, -r * 0.9, cx + r * 1.1, -r * 0.65);
        if (d.sym === 'naizmenicni') line(cx, 0, cx - r * 0.75, r * 0.9, cx - r * 1.1, r * 0.65);
        break;
      }
      case 'svetlo': case 'lampa': {
        circle(cx, r);
        const k = r * 0.7;
        line(cx - k, -k, cx + k, k); line(cx - k, k, cx + k, -k);
        break;
      }
      case 'ventilator': circle(cx, r); letters('V', 1.2); break;
      case 'tv': box(r * 2.1, r * 1.7); letters('TV', 1); break;
      case 'net': box(r * 2.1, r * 1.7); letters('IN', 1); break;
      case 'interfon': box(r * 2.1, r * 1.7); letters('IF', 1); break;
      case 'tabla': box(r * 1.5, r * 2.8); c.beginPath(); c.moveTo(cx - r * 0.75, r * 1.4); c.lineTo(cx + r * 0.75, -r * 1.4); c.lineTo(cx + r * 0.75, r * 1.4); c.closePath(); c.fillStyle = color; c.fill(); break;
      case 'voda': {
        circle(cx, r);
        c.save(); c.translate(cx, 0);
        c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, 0, Math.PI); c.closePath(); c.fillStyle = '#d0402f'; c.fill();
        c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, Math.PI, Math.PI * 2); c.closePath(); c.fillStyle = color; c.fill();
        c.restore();
        break;
      }
      case 'hladna': circle(cx, r, color); letters('H', 1.15, '#fff'); break;
      case 'odvod': c.strokeStyle = '#5b4a2f'; circle(cx, r); circle(cx, r * 0.45, '#5b4a2f'); break;
      case 'slivnik': box(r * 2, r * 2); circle(cx, r * 0.55); line(cx - r, -r, cx - r * 0.4, -r * 0.4); line(cx + r, r, cx + r * 0.4, r * 0.4); break;
      case 'bojler': circle(cx, r); letters('B', 1.2); break;
    }
    c.restore();
  }

  /* Sredina simbola, za izbor mišem. */
  function center(p, r) {
    if (def(p.type).mount !== 'zid') return { x: p.x, y: p.y };
    const a = (p.rot || 0) * Math.PI / 180;
    return { x: p.x + Math.cos(a) * r * 1.25, y: p.y + Math.sin(a) * r * 1.25 };
  }

  /* Slika simbola za dugmad i legendu. */
  function icon(type, size) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const c = canvas.getContext('2d'), r = size / 4.2, wall = def(type).mount === 'zid';
    draw(c, { type, x: size / 2 - (wall ? r * 1.05 : 0), y: size / 2, rot: 0 }, r);
    return canvas;
  }

  return { TYPES, GROUPS, COLORS, def, heightOf, sanitize, snap, roomOf, suggest, count, byRoom, used, draw, center, icon };
})();
