/* Grejanje: gubici toplote po sobama i automatski raspored grejnih tela prema zidovima i prozorima.
   Proračun je uprošćen i služi za planiranje; ne zamenjuje mašinski projekat. */
window.PD = window.PD || {};

PD.heat = (function () {
  const G = PD.geo, M = PD.model, B = PD.build;

  const SYSTEMS = {
    radijatori: { name: 'Radijatori (vodeni)', short: 'radijator', water: true, color: '#d2462f', note: 'Brzo reaguju. Postavljaju se ispod prozora na spoljnim zidovima.' },
    podno: { name: 'Podno grejanje (vodeno)', short: 'podno', water: true, color: '#e0701f', note: 'Prijatna, ravnomerna toplota i niska temperatura vode (odlično uz toplotnu pumpu). Sporije reaguje, radi se pre postavljanja podova.' },
    klima: { name: 'Klima uređaji (split)', short: 'klima', color: '#1f6fb8', note: 'Greju i hlade, povoljna ugradnja. Na jakom mrazu im pada snaga. U kupatilu se postavlja električni panel predviđen za vlažne prostorije.' },
    panel: { name: 'Električni radijatori / paneli', short: 'el. panel', color: '#8a46b0', note: 'Najjeftinija ugradnja, najskuplja potrošnja ako je izolacija slaba.' },
    elpodno: { name: 'Električno podno grejanje', short: 'el. podno', color: '#b4458c', note: 'Grejne mreže ispod pločica ili laminata. Pogodno za kupatila i dogradnje.' },
    ta: { name: 'TA peći', short: 'TA peć', color: '#7a5340', note: 'Akumulacione peći pune se noću, po jeftinijoj tarifi. Teške su i zauzimaju prostor. U kupatilu se postavlja električni panel.' },
    pec: { name: 'Peć na pelet / kamin', short: 'peć', color: '#5b4636', note: 'Greje prostoriju u kojoj stoji (i delom susedne). Potreban je dimnjak.' },
    bez: { name: 'Bez grejanja', short: 'bez', color: '#888888' },
  };

  /* flow: koliki deo kataloške snage (75/65/20 °C) radijator daje na temperaturi tog izvora */
  const SOURCES = {
    gas: { name: 'Gasni kondenzacioni kotao', sizes: [12, 18, 24, 28, 35, 45], flow: 0.52, box: [45, 35, 75, 120], note: 'Treba gasni priključak i dimovod (kroz spoljni zid ili dimnjak).' },
    pumpa: { name: 'Toplotna pumpa vazduh-voda', sizes: [6, 8, 10, 12, 14, 16, 22], flow: 0.32, box: [60, 35, 85, 100], outdoor: [105, 42, 85], note: 'Najmanja potrošnja struje. Najbolje radi uz podno grejanje; radijatori moraju biti veći.' },
    pelet: { name: 'Kotao na pelet', sizes: [14, 20, 25, 32, 40], flow: 0.8, box: [70, 80, 130, 0], note: 'Treba kotlarnica, dimnjak i mesto za skladištenje peleta.' },
    cvrsto: { name: 'Kotao na drva / ugalj', sizes: [18, 25, 35, 45], flow: 0.8, box: [70, 90, 120, 0], note: 'Treba kotlarnica, dimnjak, mesto za ogrev i akumulator toplote.' },
    elkotao: { name: 'Električni kotao', sizes: [9, 12, 18, 24, 36], flow: 0.65, box: [45, 30, 70, 120], note: 'Jednostavna ugradnja; proveriti snagu priključka struje.' },
    daljinsko: { name: 'Daljinsko grejanje', sizes: [], flow: 0.9, box: [50, 20, 60, 60], note: 'Priključak na gradsku toplanu.' },
  };

  const CLIMATE = [[-12, 'Beograd i okolina'], [-15, 'Vojvodina, centralna i južna Srbija'], [-18, 'Planinski krajevi']];
  const TEMPS = { dnevna: 20, spavaca: 20, decja: 20, kuhinja: 20, trpezarija: 20, kupatilo: 24, toalet: 20, hodnik: 18, radna: 20, ostalo: 20 };
  const UNHEATED = ['ostava', 'garaza', 'terasa'];
  const AC = [[9, 2.9], [12, 3.8], [18, 5.6], [24, 7.4]]; /* hiljade BTU, nominalna snaga grejanja kW */

  const defaults = () => ({ system: '', source: 'gas', te: -12, air: 0.5 });
  function sanitize(raw) {
    const r = raw || {}, num = (v, d, a, b) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d);
    const out = { system: SYSTEMS[r.system] ? r.system : '', source: SOURCES[r.source] ? r.source : 'gas', te: num(r.te, -12, -35, 5), air: num(r.air, 0.5, 0.1, 3) };
    /* ručno izabrana soba (sprat i naziv) i mesto u njoj za kotao ili unutrašnju jedinicu */
    if (r.srcRoom && typeof r.srcRoom.n === 'string') out.srcRoom = { f: Math.max(0, Math.min(20, Math.round(num(r.srcRoom.f, 0, 0, 20)))), n: r.srcRoom.n.slice(0, 60) };
    if (out.srcRoom && Number.isFinite(+r.srcSpot) && +r.srcSpot > 0) out.srcSpot = Math.min(60, Math.round(+r.srcSpot));
    /* ručno postavljene spoljne jedinice: { ključ: {x, y} }, tačka se hvata za najbliži spoljni zid */
    if (r.outPos && typeof r.outPos === 'object') {
      const m = {};
      for (const k of Object.keys(r.outPos).slice(0, 300)) {
        const v = r.outPos[k];
        if (v && Number.isFinite(+v.x) && Number.isFinite(+v.y)) m[k.slice(0, 80)] = { x: Math.round(+v.x), y: Math.round(+v.y) };
      }
      if (Object.keys(m).length) out.outPos = m;
    }
    return out;
  }

  const used = project => !!project.heating.system || project.floors.some(f => f.heat) || project.floors.some(f => f.rooms.some(r => r.heat && r.heat !== 'bez'));

  const roomType = room => (room.meta ? room.meta.type : 'ostalo');
  const temperature = room => (room.meta && room.meta.temp) || TEMPS[roomType(room)] || 20;

  /* Koji sistem greje sobu: izbor za sobu, inače glavni sistem sa prilagođavanjem nameni. */
  /* Sistem po etaži (floor.heat) ima prednost nad sistemom celog objekta, a izbor za sobu nad oba. */
  const mainFor = (project, floorIndex) => { const f = floorIndex != null && project.floors[floorIndex]; return f && f.heat && SYSTEMS[f.heat] ? f.heat : project.heating.system; };
  function systemFor(project, room, floorIndex) {
    const own = room.meta && room.meta.heat;
    if (own && SYSTEMS[own]) return own;
    const main = mainFor(project, floorIndex), type = roomType(room);
    if (!main) return '';
    if (UNHEATED.includes(type)) return 'bez';
    if ((main === 'klima' || main === 'ta') && (type === 'kupatilo' || type === 'toalet')) return 'panel';
    if (main === 'klima' && type === 'hodnik') return 'bez';
    if (main === 'pec' && !['dnevna'].includes(type)) return type === 'hodnik' ? 'bez' : 'panel';
    return main;
  }

  const inRoom = (p, room) => G.pointInPolygon(p, room.poly) && !room.holes.some(h => G.pointInPolygon(p, h));

  /* Ivice sobe: za svaku zid uz nju, unutrašnja strana i šta je sa druge strane. */
  function edges(project, floorIndex, room, ctx) {
    const floor = project.floors[floorIndex], out = [];
    const pts = room.center, n = pts.length;
    const list = pts.map((a, i) => {
      const b = pts[(i + 1) % n], mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const wall = floor.walls.find(w => G.projectOnSegment(mid, w.a, w.b).d < 2 && G.projectOnSegment(a, w.a, w.b).d < 2 && G.projectOnSegment(b, w.a, w.b).d < 2)
        || floor.walls.find(w => G.projectOnSegment(mid, w.a, w.b).d < 2);
      const L = G.dist(a, b) || 1;
      return { a, b, L, wall, ux: (b.x - a.x) / L, uy: (b.y - a.y) / L };
    });
    list.forEach((e, i) => {
      if (!e.wall || e.L < 1) return;
      /* normala ka unutrašnjosti sobe */
      const nx = -e.uy, ny = e.ux, half = e.wall.t / 2;
      const prev = list[(i - 1 + n) % n], next = list[(i + 1) % n];
      const trim = o => (o.wall && Math.abs(o.ux * e.uy - o.uy * e.ux) > 0.2 ? o.wall.t / 2 : 0);
      const from = trim(prev), to = e.L - trim(next);
      if (to - from < 1) return;
      const mid = (from + to) / 2;
      const beyond = { x: e.a.x + e.ux * mid - nx * (half + 4), y: e.a.y + e.uy * mid - ny * (half + 4) };
      const other = ctx.an.rooms.find(r => r !== room && inRoom(beyond, r));
      const info = ctx.info.get(e.wall.id);
      let side, factor = 0;
      if (other) {
        const t = roomType(other);
        const chosen = other.meta && other.meta.heat;
        if (t === 'terasa') { side = 'spolja'; factor = 1; }
        else if (chosen === 'bez' || (!chosen && UNHEATED.includes(t))) { side = 'negrejano'; factor = 0.5; }
        else side = 'grejano';
      } else if (e.wall.env === 'grejano') side = 'grejano';
      else if (e.wall.env === 'negrejano') { side = 'negrejano'; factor = 0.5; }
      else if (e.wall.env === 'spolja' || !ctx.an.outlines.some(o => G.pointInPolygon(beyond, o))) { side = 'spolja'; factor = 1; }
      else side = 'grejano';
      /* otvori na ovoj ivici, u merama od njenog početka */
      const ops = [];
      for (const op of floor.openings) {
        if (op.wall !== e.wall.id) continue;
        const w = e.wall, wl = G.dist(w.a, w.b) || 1;
        const c = { x: w.a.x + (w.b.x - w.a.x) * op.pos / wl, y: w.a.y + (w.b.y - w.a.y) * op.pos / wl };
        const s = (c.x - e.a.x) * e.ux + (c.y - e.a.y) * e.uy;
        if (s > -1 && s < e.L + 1) {
          const def = PD.OPENINGS[op.type];
          ops.push({ op, s, w: op.w, sill: op.sill != null ? op.sill : def.sill, hgt: op.hgt != null ? op.hgt : def.hgt });
        }
      }
      out.push({ a: e.a, ux: e.ux, uy: e.uy, nx, ny, half, from, to, wall: e.wall, info, side, factor, ops });
    });
    return out;
  }

  const isWindow = t => ['prozor', 'veliki', 'klizna', 'dvokrilna', 'balkonska', 'balkonski'].includes(t);

  function losses(project, floorIndex, room, list, ctx) {
    const H = project.house.wallH, h = project.heating, b = project.build;
    const ti = temperature(room), dT = ti - h.te;
    const q = { zidovi: 0, otvori: 0, krov: 0, pod: 0, vazduh: 0 };
    const bridge = 0.05; /* dodatak za toplotne mostove */
    for (const e of list) {
      if (!e.factor) continue;
      let area = (e.to - e.from) * H;
      for (const o of e.ops) {
        if (o.op.type === 'prolaz') continue;
        const a = Math.min(o.w, e.to - e.from) * Math.min(o.hgt, H);
        area -= a;
        const U = isWindow(o.op.type) ? B.windowU(project) : o.op.type === 'garazna' ? 2.5 : e.side === 'spolja' ? 1.6 : 2.0;
        q.otvori += U * a / 10000 * dT * e.factor;
      }
      const U = B.u(e.info.comp, e.side === 'spolja' ? 'spoljni' : e.info.kind === 'spoljni' ? 'nosivi' : e.info.kind);
      q.zidovi += (U + (e.side === 'spolja' ? bridge : 0)) * Math.max(0, area) / 10000 * dT * e.factor;
    }
    const floorArea = room.area / 10000;
    const house = project.type === 'kuca';
    /* plafon: gubitak samo ako iznad nema grejanog prostora */
    const above = house ? ctx.above : null;
    const covered = house ? !!above && above.outlines.some(o => G.pointInPolygon(room.label, o)) : b.above !== 'krov';
    if (!covered) q.krov = (B.roofU(project) + bridge) * floorArea * dT * (B.roofMode(project) === 'tavan' ? 0.9 : 1);
    const below = house ? (floorIndex === 0 ? 'zemlja' : 'grejano') : b.below;
    if (below === 'zemlja') q.pod = B.groundU(project) * floorArea * dT * 0.5;
    else if (below === 'negrejano') q.pod = B.groundU(project) * floorArea * dT * 0.6;
    q.vazduh = 0.34 * h.air * floorArea * H / 100 * dT;
    q.total = q.zidovi + q.otvori + q.krov + q.pod + q.vazduh;
    return { q, ti };
  }

  /* ---------- raspored uza zidove ---------- */
  const subtract = (free, s, e) => free.flatMap(([p, q]) => {
    if (e <= p || s >= q) return [[p, q]];
    const out = [];
    if (s > p) out.push([p, s]);
    if (e < q) out.push([e, q]);
    return out;
  });

  const edgeKey = e => [e.a.x, e.a.y, e.ux, e.uy].map(v => Math.round(v * 10)).join();

  /* Delovi ivice koje zauzima nameštaj (u pojasu dubine depth od zida). */
  function furnitureSpans(floor, e, depth) {
    const spans = [];
    for (const it of floor.items) {
      if (PD.ITEMS[it.type].layer === 0) continue;
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => PD.render.local(it, i * it.w / 2, j * it.h / 2));
      const along = pts.map(p => (p.x - e.a.x) * e.ux + (p.y - e.a.y) * e.uy);
      const away = pts.map(p => (p.x - e.a.x) * e.nx + (p.y - e.a.y) * e.ny - e.half);
      if (Math.min(...away) < depth && Math.max(...away) > 1) spans.push([Math.min(...along), Math.max(...along)]);
    }
    return spans;
  }

  /* Slobodni delovi zida za grejno telo. high: telo visi visoko (klima), pa smetaju i prozori. */
  function freeSpans(floor, e, taken, opt) {
    let free = [[e.from + 8, e.to - 8]];
    for (const o of e.ops) free = subtract(free, o.s - o.w / 2 - 5, o.s + o.w / 2 + 5);
    for (const t of taken.filter(t => t.key === edgeKey(e))) free = subtract(free, t.s1 - 5, t.s2 + 5);
    if (!opt.high) for (const [s, q] of furnitureSpans(floor, e, opt.depth)) free = subtract(free, s - 3, q + 3);
    return free.filter(([p, q]) => q - p >= 1);
  }

  /* Pravi element na zidu: s je sredina duž ivice. */
  function mount(e, s, w, d, extra) {
    const away = e.half + (extra.gap != null ? extra.gap : 1) + d / 2;
    const rot = (Math.atan2(e.ny, e.nx) * 180 / Math.PI - 90 + 360) % 360;
    return Object.assign({ x: e.a.x + e.ux * s + e.nx * away, y: e.a.y + e.uy * s + e.ny * away, w, h: d, rot, wall: e.wall.id }, extra);
  }
  const claim = (taken, e, s, w) => taken.push({ key: edgeKey(e), s1: s - w / 2, s2: s + w / 2 });

  /* Slobodna mesta, spoljni zidovi i duži delovi prvo. */
  function slots(floor, list, taken, opt, minW) {
    const out = [];
    for (const e of list) for (const [p, q] of freeSpans(floor, e, taken, opt)) if (q - p >= minW) out.push({ e, p, q, outer: e.side === 'spolja' ? 1 : 0 });
    return out.sort((a, b) => b.outer - a.outer || (b.q - b.p) - (a.q - a.p));
  }

  /* Radijatori ili električni paneli: ispod prozora, pa na slobodnim zidovima.
     sizeFor(max, need) vraća {w, power} ili null. */
  function placeUnder(floor, list, taken, need, sizeFor, extra, notes) {
    const out = [];
    let left = need;
    const windows = [];
    for (const e of list) if (e.side === 'spolja') for (const o of e.ops) if (isWindow(o.op.type) && o.sill >= 60) windows.push({ e, o });
    windows.sort((a, b) => b.o.w - a.o.w);
    /* potrebna snaga se deli na prozore srazmerno širini */
    const wsum = windows.reduce((s, v) => s + v.o.w, 0);
    for (const { e, o } of windows) {
      if (left <= need * 0.05) break;
      const pick = sizeFor(Math.min(o.w, e.to - e.from - 10), Math.min(left, need * o.w / wsum));
      if (!pick) continue;
      const s = Math.max(e.from + pick.w / 2 + 3, Math.min(e.to - pick.w / 2 - 3, o.s));
      const el = mount(e, s, pick.w, extra.d, Object.assign({}, extra, { power: pick.power }));
      if (furnitureSpans(floor, e, extra.d + 8).some(([p, q]) => q > s - pick.w / 2 && p < s + pick.w / 2)) { el.blocked = true; const text = 'Nameštaj zaklanja grejno telo ispod prozora; ostavi bar 10 cm razmaka.'; if (!notes.includes(text)) notes.push(text); }
      out.push(el); claim(taken, e, s, pick.w); left -= pick.power;
    }
    for (let n = 0; n < 6 && left > need * 0.05; n++) {
      const spot = slots(floor, list, taken, { depth: extra.d + 12 }, extra.min)[0];
      if (!spot) break;
      const pick = sizeFor(spot.q - spot.p, left);
      if (!pick) break;
      const s = (spot.p + spot.q) / 2;
      out.push(mount(spot.e, s, pick.w, extra.d, Object.assign({}, extra, { power: pick.power })));
      claim(taken, spot.e, s, pick.w); left -= pick.power;
    }
    if (left > need * 0.08) notes.push(`Na zidovima nema mesta za još ${Math.round(left / 50) * 50} W. Oslobodi zid, poboljšaj izolaciju ili dodaj drugi sistem.`);
    return out;
  }

  /* Panelni radijator tip 22, visina 60 cm: oko 1700 W po metru na 75/65/20 °C. */
  const radiatorSize = flow => (max, need) => {
    const top = Math.floor(Math.min(max, 200) / 10) * 10;
    if (top < 40) return null;
    const perCm = 17 * flow;
    const w = Math.min(top, Math.max(40, Math.ceil(need / perCm / 10) * 10));
    return { w, power: Math.round(w * perCm) };
  };
  const panelSize = (max, need) => {
    const sizes = [[40, 500], [60, 1000], [75, 1500], [90, 2000], [110, 2500]].filter(s => s[0] <= max);
    if (!sizes.length) return null;
    const [w, power] = sizes.find(s => s[1] >= need) || sizes[sizes.length - 1];
    return { w, power };
  };

  /* Vijugava cev (ili grejna mreža) unutar sobe. */
  function serpentine(room, spacing) {
    const b = G.bounds(room.poly), across = b.w >= b.h; /* linije duž duže strane */
    const flip = p => (across ? p : { x: p.y, y: p.x });
    const poly = room.poly.map(flip), holes = room.holes.map(h => h.map(flip)), q = G.bounds(poly);
    const inset = 14, paths = [];
    let line = null, forward = true;
    for (let y = q.y1 + inset; y <= q.y2 - inset + 0.1; y += spacing) {
      const xs = [];
      for (const ring of [poly, ...holes]) for (let i = 0; i < ring.length; i++) {
        const a = ring[i], c = ring[(i + 1) % ring.length];
        if ((a.y > y) !== (c.y > y)) xs.push(a.x + (c.x - a.x) * (y - a.y) / (c.y - a.y));
      }
      xs.sort((m, n) => m - n);
      const parts = [];
      for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > inset * 2 + 5) parts.push([xs[i] + inset, xs[i + 1] - inset]);
      if (parts.length !== 1) { if (line) paths.push(line); line = null; parts.forEach(([s, e]) => paths.push([{ x: s, y }, { x: e, y }])); continue; }
      const [s, e] = parts[0], pts = forward ? [{ x: s, y }, { x: e, y }] : [{ x: e, y }, { x: s, y }];
      /* kod nepravilnih soba novi krak počinje kada bi spoj izašao van sobe */
      if (line && Math.abs(line[line.length - 1].x - pts[0].x) > spacing * 2.5) { paths.push(line); line = null; }
      if (line) line.push(...pts); else line = pts;
      forward = !forward;
    }
    if (line) paths.push(line);
    return paths.map(p => p.map(flip));
  }

  /* Deo poda ispod fiksne opreme (kada, tuš, ormari, kuhinja) se ne greje. */
  function freeArea(floor, room) {
    let fixed = 0;
    for (const it of floor.items) {
      if (!inRoom(it, room)) continue;
      if (['bath', 'shower', 'wardrobe', 'cabinet', 'fridge', 'stove', 'sink', 'counter', 'washer'].includes(PD.ITEMS[it.type].draw)) fixed += it.w * it.h;
    }
    return Math.max(room.area * 0.4, room.area - fixed) / 10000;
  }

  function equip(project, floorIndex, entry, taken) {
    const floor = project.floors[floorIndex], { room, edges: list, q, system, notes } = entry;
    const need = q.total, els = entry.elements;
    const flow = SOURCES[project.heating.source].flow;
    if (system === 'radijatori') {
      if (['kupatilo', 'toalet'].includes(roomType(room))) {
        /* kupatilski (cevni) radijator */
        let left = need;
        for (let n = 0; n < 2 && left > need * 0.08; n++) {
          const spot = slots(floor, list, taken, { depth: 14 }, 50)[0];
          if (!spot) break;
          const power = Math.round(Math.min(left, 900 * flow));
          const s = spot.p + 28;
          els.push(mount(spot.e, s, 55, 9, { kind: 'susac', power, z: 60, hh: 130 }));
          claim(taken, spot.e, s, 55); left -= power;
        }
        if (left > need * 0.08) notes.push(`Kupatilski radijator ne pokriva još ${Math.round(left / 50) * 50} W. Razmisli o podnom grejanju u kupatilu.`);
      } else els.push(...placeUnder(floor, list, taken, need, radiatorSize(flow), { kind: 'radijator', d: 10, z: 12, hh: 60, min: 50 }, notes));
    } else if (system === 'panel') {
      els.push(...placeUnder(floor, list, taken, need, panelSize, { kind: 'panel', d: 9, z: 18, hh: 45, min: 45 }, notes));
    } else if (system === 'podno' || system === 'elpodno') {
      const area = freeArea(floor, room), per = need / area, max = 100;
      const spacing = per > 70 ? 10 : per > 45 ? 15 : 20;
      const electric = system === 'elpodno';
      const loop = { kind: 'petlje', paths: serpentine(room, electric ? 22 : Math.max(spacing, 15) + 3), electric, spacing, area, power: Math.round(Math.min(need, area * (electric ? 150 : max))) };
      if (!electric) { loop.pipe = Math.round(area / (spacing / 100) * 1.05 + 8); loop.loops = Math.ceil(loop.pipe / 100); }
      els.push(loop);
      if (need > area * (electric ? 150 : max)) notes.push(`Pod sam daje oko ${loop.power} W, a treba ${Math.round(need)} W. Dodaj radijator ili poboljšaj izolaciju.`);
    } else if (system === 'klima') {
      const nominal = need / 1000 / 0.7; /* na jakom mrazu snaga je manja od nazivne */
      let units = Math.max(1, Math.ceil(nominal / AC[AC.length - 1][1]));
      const size = AC.find(a => a[1] >= nominal / units) || AC[AC.length - 1];
      for (let n = 0; n < Math.min(units, 3); n++) {
        const w = size[0] >= 18 ? 105 : 82;
        const spot = slots(floor, list, taken, { high: true }, w)[0];
        if (!spot) { notes.push('Nema slobodnog zida za unutrašnju jedinicu klime.'); break; }
        const s = (spot.p + spot.q) / 2;
        els.push(mount(spot.e, s, w, 22, { kind: 'klima', power: Math.round(size[1] * 700), z: Math.min(215, project.house.wallH - 38), hh: 30, btu: size[0] }));
        claim(taken, spot.e, s, w);
        entry.outdoor.push({ near: { x: spot.e.a.x + spot.e.ux * s, y: spot.e.a.y + spot.e.uy * s }, edge: spot.e, kind: 'klimaSpolja', w: 80, h: 30, hh: 55, btu: size[0] });
      }
    } else if (system === 'ta') {
      const sizes = [[60, 2000], [75, 3000], [90, 4000], [105, 5000], [120, 6000]];
      els.push(...placeUnder(floor, list.map(e => Object.assign({}, e, { ops: e.ops.map(o => Object.assign({}, o, { sill: Math.min(o.sill, 59) })) })), taken, need,
        (max, left) => { const fit = sizes.filter(s => s[0] <= max); if (!fit.length) return null; const [w, power] = fit.find(s => s[1] >= left) || fit[fit.length - 1]; return { w, power }; },
        { kind: 'ta', d: 25, z: 0, hh: 65, min: 62 }, notes));
    } else if (system === 'pec') {
      const kw = [6, 9, 12, 15].find(k => k * 1000 >= need) || 15;
      const spot = slots(floor, list, taken, { depth: 70 }, 70)[0];
      if (spot) {
        const s = (spot.p + spot.q) / 2;
        els.push(mount(spot.e, s, 55, 55, { kind: 'pec', gap: 10, power: kw * 1000, z: 0, hh: 105 }));
        claim(taken, spot.e, s, 55);
      } else notes.push('Nema slobodnog mesta uz zid za peć.');
      if (need > 15000) notes.push('Jedna peć nije dovoljna za ovu prostoriju.');
    }
    relocate(project, floorIndex, entry);
  }

  /* Ručno pomerena grejna tela: ključ e:sprat:soba:redni broj, tačka se hvata za najbliži zid iste sobe. */
  function relocate(project, floorIndex, entry) {
    const manual = project.heating.outPos;
    let n = 0, k = 0;
    entry.elements.forEach((el, idx) => {
      if (!el.wall) return;
      const key = 'e:' + floorIndex + ':' + entry.name + ':' + n++;
      const isAc = el.kind === 'klima', ac = isAc ? k++ : -1;
      el.key = key;
      const ov = manual && manual[key];
      if (!ov) return;
      let best = null, bd = Infinity;
      for (const e of entry.edges) {
        if (e.to - e.from < el.w + 6) continue;
        const pr = G.projectOnSegment(ov, { x: e.a.x + e.ux * e.from, y: e.a.y + e.uy * e.from }, { x: e.a.x + e.ux * e.to, y: e.a.y + e.uy * e.to });
        if (pr.d < bd) { bd = pr.d; best = { e, pr }; }
      }
      if (!best) return;
      const e = best.e, along = (best.pr.x - e.a.x) * e.ux + (best.pr.y - e.a.y) * e.uy;
      const s = Math.max(e.from + el.w / 2 + 3, Math.min(e.to - el.w / 2 - 3, along));
      const extra = Object.assign({}, el);
      for (const f of ['x', 'y', 'w', 'h', 'rot', 'wall', 'blocked']) delete extra[f];
      const moved = mount(e, s, el.w, el.h, extra);
      moved.key = key; moved.custom = true;
      entry.elements[idx] = moved;
      if (isAc && entry.outdoor[ac]) Object.assign(entry.outdoor[ac], { near: { x: e.a.x + e.ux * s, y: e.a.y + e.uy * s }, edge: e });
    });
  }

  /* Mesto za spoljašnju jedinicu: sa spoljne strane najbližeg spoljnog zida. */
  function outside(outer, request) {
    let { edge, near } = request;
    if (edge.side !== 'spolja') {
      let best = null, bd = Infinity, at = near;
      for (const e of outer) {
        const p = G.projectOnSegment(near, { x: e.a.x + e.ux * e.from, y: e.a.y + e.uy * e.from }, { x: e.a.x + e.ux * e.to, y: e.a.y + e.uy * e.to });
        if (p.d < bd) { bd = p.d; best = e; at = p; }
      }
      if (!best) return null;
      edge = best; near = at;
    }
    const s = (near.x - edge.a.x) * edge.ux + (near.y - edge.a.y) * edge.uy;
    const away = edge.half + 8 + request.h / 2;
    const rot = (Math.atan2(-edge.ny, -edge.nx) * 180 / Math.PI - 90 + 360) % 360;
    return Object.assign({}, request, { x: edge.a.x + edge.ux * s - edge.nx * away, y: edge.a.y + edge.uy * s - edge.ny * away, rot, edge: undefined, near: undefined });
  }

  /* Ceo proračun i raspored. */
  function compute(project) {
    const result = { active: !!project.heating.system || project.floors.some(f => f.heat), floors: [], outdoor: [], source: null, total: 0, water: 0, area: 0, parts: { zidovi: 0, otvori: 0, krov: 0, pod: 0, vazduh: 0 }, installed: {} };
    const outerAll = [];
    project.floors.forEach((floor, floorIndex) => {
      const an = M.analysis(floor);
      let upper = null;
      for (let j = floorIndex + 1; j < project.floors.length; j++) if (project.floors[j].walls.length) { upper = M.analysis(project.floors[j]); break; }
      const ctx = { an, info: B.info(project, floor), above: upper };
      const rooms = [], outer = [];
      for (const room of an.rooms) {
        const list = edges(project, floorIndex, room, ctx);
        const system = systemFor(project, room, floorIndex);
        const heated = system !== 'bez' && !(system === '' && UNHEATED.includes(roomType(room)));
        const { q, ti } = losses(project, floorIndex, room, list, ctx);
        outer.push(...list.filter(e => e.side === 'spolja'));
        const entry = { room, name: room.meta ? room.meta.name : 'Soba', system, heated, ti, q, edges: list, elements: [], outdoor: [], notes: [] };
        if (system === 'bez') {
          if (roomType(room) === 'hodnik' && mainFor(project, floorIndex)) entry.notes.push('Hodnik nema grejno telo; greje se posredno iz susednih soba.');
        }
        if (heated || (system === 'bez' && roomType(room) === 'hodnik')) {
          result.total += q.total; result.area += room.area / 10000;
          for (const k in result.parts) result.parts[k] += q[k];
        }
        rooms.push(entry);
      }
      const taken = [];
      for (const entry of rooms) {
        if (!entry.system || entry.system === 'bez') continue;
        equip(project, floorIndex, entry, taken);
        if (SYSTEMS[entry.system].water) result.water += entry.q.total;
        result.installed[entry.system] = (result.installed[entry.system] || 0) + 1;
        for (const r of entry.outdoor) {
          const key = 'k:' + floorIndex + ':' + entry.name, ov = project.heating.outPos && project.heating.outPos[key];
          const o = outside(outer, ov ? Object.assign({}, r, { edge: { side: 'x' }, near: { x: ov.x, y: ov.y } }) : r);
          if (o) result.outdoor.push(Object.assign(o, { floor: floorIndex, room: entry.name, key, custom: !!ov }));
        }
      }
      result.floors.push({ rooms, taken });
      outerAll.push(outer);
    });
    if (result.water > 0) placeSource(project, result, outerAll);
    return result;
  }

  /* Kotao ili toplotna pumpa, i razdelnik za podno grejanje. */
  function placeSource(project, result, outerAll) {
    const def = SOURCES[project.heating.source];
    const kw = result.water * 1.15 / 1000;
    const size = def.sizes.find(s => s >= kw) || def.sizes[def.sizes.length - 1] || 0;
    result.source = { id: project.heating.source, name: def.name, kw: size, need: kw, note: def.note };
    const order = ['ostava', 'garaza', 'kuhinja', 'hodnik', 'kupatilo'];
    const rank = e => { const i = order.indexOf(roomType(e.room)); return i < 0 ? order.length : i; };
    const want = project.heating.srcRoom;
    const fi = want && project.floors[want.f] && result.floors[want.f] ? want.f : 0;
    const floor = project.floors[fi], data = result.floors[fi];
    const chosen = want && fi === want.f ? data.rooms.filter(e => e.name === want.n) : [];
    const sorted = data.rooms.slice().sort((a, b) => rank(a) - rank(b));
    result.source.floor = fi;
    result.source.manual = !!chosen.length;
    for (const entry of chosen.length ? chosen.concat(sorted.filter(e => !chosen.includes(e))) : sorted) {
      const [w, d, hh, z] = def.box;
      const all = slots(floor, entry.edges, data.taken, { high: z > 80, depth: d + 5 }, w + 6);
      const pick = chosen.includes(entry) ? (project.heating.srcSpot || 0) % Math.max(1, all.length) : 0;
      if (chosen.includes(entry)) result.source.spots = all.length;
      const spot = all[pick];
      if (!spot) continue;
      const s = spot.p + w / 2 + 3;
      entry.elements.push(mount(spot.e, s, w, d, { kind: 'kotao', z, hh, source: project.heating.source }));
      claim(data.taken, spot.e, s, w);
      result.source.room = entry.name;
      if (def.outdoor) {
        const [ow, od, oh] = def.outdoor;
        const ov = project.heating.outPos && project.heating.outPos.src;
        const o = outside(outerAll[fi], ov ? { edge: { side: 'x' }, near: { x: ov.x, y: ov.y }, kind: 'pumpaSpolja', w: ow, h: od, hh: oh }
          : { edge: spot.e, near: { x: spot.e.a.x + spot.e.ux * (spot.p + ow), y: spot.e.a.y + spot.e.uy * (spot.p + ow) }, kind: 'pumpaSpolja', w: ow, h: od, hh: oh });
        if (o) result.outdoor.push(Object.assign(o, { floor: fi, room: entry.name, key: 'src', custom: !!ov }));
      }
      break;
    }
    if (size && kw > size) result.source.note += ' Potrebna snaga je veća od uobičajenih modela; poboljšaj izolaciju ili planiraj kaskadu.';
    /* razdelnik za podno grejanje: po jedan na etaži, najradije u hodniku */
    result.floors.forEach((data, floorIndex) => {
      const users = data.rooms.filter(e => e.system === 'podno');
      if (!users.length) return;
      const spots = data.rooms.slice().sort((a, b) => (roomType(a.room) === 'hodnik' ? -1 : 0) - (roomType(b.room) === 'hodnik' ? -1 : 0));
      for (const entry of spots) {
        const spot = slots(project.floors[floorIndex], entry.edges, data.taken, { depth: 15 }, 70)[0];
        if (!spot) continue;
        const s = spot.p + 33;
        entry.elements.push(mount(spot.e, s, 60, 12, { kind: 'razdelnik', z: 30, hh: 50, loops: users.reduce((n, e) => n + e.elements.filter(x => x.kind === 'petlje').reduce((m, x) => m + x.loops, 0), 0) }));
        claim(data.taken, spot.e, s, 60);
        break;
      }
    });
  }

  /* Kratak opis grejnih tela u sobi, za panel i PDF. */
  function describe(entry) {
    const out = [], rads = entry.elements.filter(e => e.kind === 'radijator');
    if (rads.length) out.push(`radijator 22/600: ${rads.map(r => r.w + ' cm').join(' + ')}`);
    const count = (kind, text) => { const list = entry.elements.filter(e => e.kind === kind); if (list.length) out.push(text(list)); };
    count('susac', l => `kupatilski radijator × ${l.length}`);
    count('panel', l => `el. panel: ${l.map(e => e.power + ' W').join(' + ')}`);
    count('ta', l => `TA peć: ${l.map(e => e.power / 1000 + ' kW').join(' + ')}`);
    count('klima', l => `klima ${l[0].btu}k BTU × ${l.length}`);
    count('pec', l => `peć ${l[0].power / 1000} kW`);
    count('petlje', ([e]) => (e.electric ? `grejna mreža oko ${PD.render.fmt(e.area, 1)} m²` : `cev ${e.pipe} m, razmak ${e.spacing} cm, krugova: ${e.loops}`));
    return out.join('; ') || (entry.system === 'bez' ? 'ne greje se' : '-');
  }

  return { edges, SYSTEMS, SOURCES, CLIMATE, TEMPS, UNHEATED, used, defaults, sanitize, compute, describe, temperature, systemFor, mainFor, serpentine };
})();
