/* Predmer: količine se računaju iz crteža, cene unosi korisnik. */
window.PD = window.PD || {};

PD.costs = (function () {
  const G = PD.geo, M = PD.model;

  const CURRENCIES = { EUR: 'EUR', RSD: 'RSD', KM: 'KM', CHF: 'CHF' };
  const UNITS = ['kom', 'm²', 'm', 'm³', 'kg', 'h', 'paušal'];

  const defaults = () => ({ currency: 'EUR', waste: 0, extra: 0, prices: {}, off: [], custom: [] });

  function sanitize(raw) {
    const out = defaults();
    if (!raw || typeof raw !== 'object') return out;
    const num = (v, max = 1e12) => (Number.isFinite(+v) && +v > 0 ? Math.min(max, +v) : 0);
    if (CURRENCIES[raw.currency]) out.currency = raw.currency;
    out.waste = num(raw.waste, 50);
    out.extra = num(raw.extra, 100);
    if (raw.prices && typeof raw.prices === 'object') {
      for (const [k, v] of Object.entries(raw.prices).slice(0, 2000)) if (k.length <= 120 && num(v)) out.prices[k] = num(v);
    }
    if (Array.isArray(raw.off)) out.off = raw.off.filter(k => typeof k === 'string' && k.length <= 120).slice(0, 2000);
    if (Array.isArray(raw.custom)) {
      out.custom = raw.custom.filter(r => r && typeof r === 'object').slice(0, 500).map(r => ({
        id: typeof r.id === 'string' ? r.id.slice(0, 20) : M.uid(),
        name: typeof r.name === 'string' ? r.name.slice(0, 120) : '',
        unit: UNITS.includes(r.unit) ? r.unit : 'kom', qty: num(r.qty), price: num(r.price),
      }));
    }
    return out;
  }

  /* ---------- količine ---------- */
  const GROUPS = {
    zidovi: 'Zidovi i izolacija', konstrukcija: 'Čelična konstrukcija (profili)', obrade: 'Zidne i plafonske obrade', podovi: 'Podovi', krov: 'Krov', fasada: 'Fasada', stolarija: 'Prozori i vrata', stepenista: 'Stepeništa', stubovi: 'Stubovi, trem i terase',
    grejanje: 'Grejanje', instalacije: 'Instalacije: tačke struje i vode', dvoriste: 'Dvorište i ograda', namestaj: 'Nameštaj i oprema', ostalo: 'Dodate stavke',
  };

  /* Površina ravnog poligona u prostoru (cm²). */
  function area3(pts) {
    let x = 0, y = 0, z = 0;
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; x += (p.y - q.y) * (p.z + q.z); y += (p.z - q.z) * (p.x + q.x); z += (p.x - q.x) * (p.y + q.y); });
    return Math.hypot(x, y, z) / 2;
  }
  const opening = op => {
    const d = PD.OPENINGS[op.type];
    return { type: op.type, w: op.w, sill: op.sill != null ? op.sill : d.sill, hgt: op.hgt != null ? op.hgt : d.hgt };
  };
  const isWindow = type => type === 'prozor' || type === 'veliki' || type === 'balkonski' || type === 'balkonska';

  /* Otvori koji leže na ivici a-b (ivica je lice zida). */
  function onEdge(floor, a, b) {
    const L = G.dist(a, b) || 1, out = [];
    for (const op of floor.openings) {
      const w = floor.walls.find(x => x.id === op.wall);
      if (!w) continue;
      const wl = G.dist(w.a, w.b) || 1, ux = (w.b.x - w.a.x) / wl, uy = (w.b.y - w.a.y) / wl;
      if (Math.abs(ux * (b.y - a.y) / L - uy * (b.x - a.x) / L) > 0.1) continue;
      const c = { x: w.a.x + ux * op.pos, y: w.a.y + uy * op.pos };
      const pr = G.projectOnSegment(c, a, b);
      if (pr.d <= w.t / 2 + 3 && pr.t > 0 && pr.t < 1) out.push(opening(op));
    }
    return out;
  }
  const overlap = (o, from, to) => Math.max(0, Math.min(to, o.sill + o.hgt) - Math.max(from, o.sill));

  function quantities(project) {
    const groups = {};
    for (const id in GROUPS) groups[id] = new Map();
    /* cut: količina se uvećava za rezervu za otpad */
    const add = (group, key, name, unit, qty, cut) => {
      if (!(qty > 0.0001)) return;
      const map = groups[group];
      const row = map.get(key);
      if (row) row.qty += qty; else map.set(key, { key, name, unit, qty, cut: !!cut });
    };
    const B = PD.build, X = PD.ext, D = PD.decor, house = project.house, isHouse = project.type === 'kuca', H = house.wallH;
    const analyses = project.floors.map(f => M.analysis(f));
    const built = project.floors.map((f, i) => i).filter(i => project.floors[i].walls.length);

    /* zidovi */
    for (const g of B.quantities(project)) {
      if (g.stacked) continue;
      const c = g.comp, block = B.BLOCKS[c.block].name, size = B.cm(c.size);
      if (g.pieces) add('zidovi', `blok:${c.block}:${c.size}`, `${block}, ${size} cm`, 'kom', g.pieces, true);
      else add('zidovi', `zid:${c.block}:${c.size}`, `${block}, ${size} cm`, 'm²', g.area, true);
      for (const e of B.extras(c)) add('zidovi', `${e.sound ? 'zvuk' : 'unizol'}:${e.insul}:${e.d}`, `${e.sound ? 'Zvučna izolacija zida' : 'Unutrašnja izolacija zida'}: ${B.INSUL[e.insul].name}, ${B.cm(e.d)} cm`, 'm²', g.area, true);
      if (g.insulArea) add('zidovi', `izol:${c.insul}:${c.d}`, `Izolacija zida: ${B.INSUL[c.insul].name}, ${B.cm(c.d)} cm`, 'm²', g.insulArea, true);
    }
    if (built.length) {
      const b = project.build, top = built[built.length - 1];
      if ((isHouse || b.above === 'krov') && b.roof.insul !== 'nema' && b.roof.d) {
        const attic = B.roofMode(project) === 'tavan';
        /* izoluje se krov nad grejanim delom: glavni i delovi koji leže na zidovima */
        const roofData = isHouse ? X.roof(project) : null;
        const faces = isHouse ? roofData.faces.filter(f => (f.kind === 'roof' || f.kind === 'flat') && f.indoor) : [];
        const size = attic || !faces.length ? analyses[top].footprint : faces.reduce((s, f) => s + PD.roofs.visible(roofData).get(f) * 10000, 0);
        add('zidovi', `krovizol:${b.roof.insul}:${b.roof.d}`, `Izolacija ${attic ? 'tavanice' : 'krova'}: ${B.INSUL[b.roof.insul].name}, ${B.cm(b.roof.d)} cm`, 'm²', size / 10000, true);
      }
      if ((isHouse || b.below !== 'grejano') && b.ground.insul !== 'nema' && b.ground.d) {
        add('zidovi', `podizol:${b.ground.insul}:${b.ground.d}`, `Izolacija poda: ${B.INSUL[b.ground.insul].name}, ${B.cm(b.ground.d)} cm`, 'm²', analyses[built[0]].footprint / 10000, true);
      }
    }

    /* čelična konstrukcija: profili, trake, ploče */
    {
      const F = PD.frame, a = F.analyze(project), t = a.tot;
      if (a.any) {
        const wallDepths = new Map();
        a.floors.forEach(f => f.walls.forEach(x => { if (x.model && !x.model.stats.skel) { const k = `${x.model.depth}:${x.model.mm}`; const r = wallDepths.get(k) || { d: x.model.depth, mm: x.model.mm, m: 0, hm: 0 }; r.m += x.model.stats.studM + x.model.stats.trackM; r.hm += x.model.stats.headerM; wallDepths.set(k, r); } }));
        for (const r of wallDepths.values()) {
          add('konstrukcija', `cp:${r.d}:${r.mm}`, `C/U profil ${r.d} cm, lim ${B.cm(r.mm)} mm (stubovi i vođice)`, 'm', r.m * 1.05);
          add('konstrukcija', `nad:${r.d}`, `Nadvratnici: C profil ${r.d} cm, lim 1,5 mm (sa udvostručavanjem)`, 'm', r.hm * 1.05);
        }
        add('konstrukcija', 'traka', 'Čelična traka za ukrućenje 100 × 1 mm', 'm', t.strapM * 1.05);
        add('konstrukcija', 'zavrtnji', 'Samourezni zavrtnji i ankeri (procena po masi čelika)', 'kg', (t.kg + t.floorKg + t.roofKg) * 0.03);
        for (const g of B.quantities(project)) if (B.BLOCKS[g.comp.block].frame) {
          add('konstrukcija', `gk:${g.kind}`, 'Gips-karton 2 × 12,5 mm (unutrašnja obloga)', 'm²', g.area * (g.kind === 'spoljni' ? 1 : 2));
          add('konstrukcija', 'cem', 'Cementna ploča / OSB 12 mm (spoljna obloga, ukrućenje)', 'm²', g.kind === 'spoljni' ? g.area : 0);
        }
        /* čelični skelet (I profili): profili po tipu, rigle, slojevi zida */
        for (const [prof, m] of Object.entries(t.byProf)) add('konstrukcija', `ip:${prof}`, `Čelični I profil ${prof} (stubovi, venac, nadvratnici)`, 'm', m * 1.03);
        if (t.girtM) add('konstrukcija', 'rigle', 'Rigle za oblogu: C profil 120 mm, lim 1,5 mm', 'm', t.girtM * 1.05);
        if (t.cols) add('konstrukcija', 'ankeri', 'Podnožne ploče i hemijski ankeri za I stubove', 'kom', t.cols);
        for (const g of B.quantities(project)) if (g.stacked) {
          const lay = B.layers(g.comp);
          lay.forEach(l => { if (l.id === 'core') return; add('konstrukcija', `sl:${l.id}:${l.d}`, `Zid sa skeletom: ${l.name}, ${String(l.d).replace('.', ',')} cm`, 'm²', g.area, true); });
        }
        const fl = project.build.floor;
        if (t.floorM) {
          add('konstrukcija', `grede:${fl.type}:${fl.depth}`, fl.type === 'inos' ? `Čelični I nosači IPE ${fl.depth * 10}` : fl.type === 'celik' ? `Čelične grede C${fl.depth} cm, lim 1,5 mm` : `Drvene grede ${fl.depth} cm`, 'm', t.floorM * 1.05);
          let area = 0; a.floors.forEach((f, i) => { if (f.floor) area += Math.abs(M.analysis(project.floors[i]).footprint) / 10000; });
          add('konstrukcija', fl.type === 'inos' ? 'betpod' : 'osbpod', fl.type === 'inos' ? 'Trapezni lim i beton 8 cm (spregnuta ploča)' : 'OSB ploča 22 mm za pod sprata', 'm²', area * 1.05);
          if (fl.insul !== 'nema' && fl.d) add('konstrukcija', `podizol:${fl.insul}:${fl.d}`, `Izolacija između greda: ${B.INSUL[fl.insul].name}, ${B.cm(fl.d)} cm`, 'm²', area);
        }
        if (t.roofM) {
          const rf = project.build.rafter;
          add('konstrukcija', `rog:${rf.type}:${rf.depth}`, rf.type === 'ipe' ? `Čelični I rogovi IPE ${rf.depth * 10}` : rf.type === 'celik' ? `Čelični rogovi C${rf.depth} cm, lim 1,5 mm` : `Drveni rogovi ${rf.depth} cm`, 'm', t.roofM);
          add('konstrukcija', 'osbkrov', 'OSB ploča 18 mm ispod pokrivača', 'm²', a.roof.area * 1.05);
        }
      }
    }

    /* unutrašnje obrade i podovi */
    for (const i of built) {
      const floor = project.floors[i];
      const ST = PD.stairs, below = i > 0 ? ST.openings(project, i - 1) : [], above = ST.openings(project, i);
      for (const room of analyses[i].rooms) {
        const meta = room.meta || {}, type = meta.type || 'ostalo', open = type === 'terasa';
        const def = D.faceList && PD.FLOORS[meta.floor || 'bez'];
        /* otvori za stepeništa nemaju ni pod ni plafon */
        if (meta.floor && meta.floor !== 'bez') add('podovi', `pod:${meta.floor}`, def.name, 'm²', Math.max(0, room.area - ST.cut(room.poly, below)) / 10000, true);
        if (open) continue;
        add('obrade', 'plafon', 'Plafon: gletovanje i krečenje', 'm²', Math.max(0, room.area - ST.cut(room.poly, above)) / 10000, true);
        let doors = 0, around = 0;
        const faces = D.faceList(room);
        for (const face of faces) {
          const spec = D.spec(meta, face.key), limit = spec.h && spec.h < H ? spec.h : H;
          let low = 0, high = 0;
          for (const e of face.edges) {
            const ops = onEdge(floor, e.a, e.b);
            let a = e.length * limit, u = e.length * (H - limit);
            for (const o of ops) {
              a -= Math.min(o.w, e.length) * overlap(o, 0, limit);
              u -= Math.min(o.w, e.length) * overlap(o, limit, H);
              if (o.sill < 10) doors += Math.min(o.w, e.length);
            }
            low += Math.max(0, a); high += Math.max(0, u); around += e.length;
          }
          add('obrade', `obrada:${spec.f}`, `Zidovi: ${D.FINISHES[spec.f].name}`, 'm²', low / 10000, true);
          add('obrade', 'obrada:boja', `Zidovi: ${D.FINISHES.boja.name}`, 'm²', high / 10000, true);
          add('obrade', 'malter', 'Unutrašnji zidovi: malterisanje', 'm²', (low + high) / 10000, true);
        }
        add('podovi', 'lajsna', 'Podne lajsne', 'm', Math.max(0, around - doors) / 100, true);
      }
    }

    const facade = (spec, area, socle) => add('fasada', `${socle ? 'sokla' : 'fasada'}:${spec.mat}`, `${socle ? 'Sokla' : 'Fasada'}: ${X.FACADES[spec.mat][0]}`, 'm²', area, true);
    if (isHouse) {
      /* krov (delovi krova postoje i bez zidova, npr. nadstrešnica za auto) */
      const data = X.roof(project), extra = X.extras(project, data);
      const sloped = data.faces.filter(f => f.kind === 'roof'), flat = data.faces.filter(f => f.kind === 'flat');
      const seen = PD.roofs.visible(data);
      const total = list => list.reduce((s, f) => s + seen.get(f), 0);
      const by = (list, key) => list.reduce((m, f) => m.set(f[key], (m.get(f[key]) || []).concat(f)), new Map());
      for (const [cover, faces] of by(sloped, 'cover')) add('krov', `krov:${cover}`, `Krovni pokrivač: ${X.COVERS[cover][0]}`, 'm²', total(faces), true);
      if (sloped.length) add('krov', 'krovkonstrukcija', 'Krovna konstrukcija (po površini krova)', 'm²', total(sloped));
      for (const [kind, faces] of by(flat, 'type')) {
        const type = X.isFlat(kind) ? kind : 'ravan'; /* kosi krov nad kosim zidovima crta se ravan */
        add('krov', `ravankrov:${type}`, X.ROOFS[type], 'm²', total(faces), true);
      }
      add('krov', 'pergola', 'Pergola: drvene grede (po osnovi)', 'm²', total(data.faces.filter(f => f.kind === 'pergola')), true);
      add('krov', 'staklenikrov', 'Staklena nadstrešnica: staklo i konstrukcija', 'm²', total(data.faces.filter(f => f.kind === 'glass')), true);
      if (house.gutters && sloped.length) {
        const length = PD.roofs.gutterLines(data).reduce((s, l) => s + G.dist(l.p, l.q), 0);
        add('krov', 'oluk', 'Horizontalni oluci', 'm', length / 100, true);
        add('krov', 'slivnik', 'Vertikalne oluk-cevi (slivnici)', 'm', PD.roofs.spouts(project, data).reduce((s, q) => s + Math.max(0, q.z - 3), 0) / 100, true);
      }
      add('krov', 'dimnjak', 'Dimnjak', 'kom', extra.chimneys.length);
      add('krov', 'krovniprozor', 'Krovni prozor 78 × 118 cm', 'kom', extra.windows.length);
      add('krov', `solar:${house.solarW}`, `Solarni panel ${house.solarW} W`, 'kom', extra.panels.length);

      const top = built[built.length - 1];
      for (const f of data.faces.filter(f => f.kind === 'gable')) {
        if (f.part && f.gable !== 'fasada') {
          if (f.gable === 'drvo') add('krov', 'zabatdrvo', 'Zabati obloženi daskama', 'm²', area3(f.pts) / 10000, true);
          continue;
        }
        const mid = f.pts.reduce((s, p) => ({ x: s.x + p.x / f.pts.length, y: s.y + p.y / f.pts.length }), { x: 0, y: 0 });
        const b = G.bounds(f.part ? PD.roofs.outline(f.spec) : data.outlines.flat());
        const dx = (mid.x - b.x1 - b.w / 2) / b.w, dy = (mid.y - b.y1 - b.h / 2) / b.h;
        const normal = Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
        /* kod razuđenog krova zabati koji ostaju pod drugom plohom nisu fasada: broji se samo deo na obodu */
        let share = 1;
        if (!f.part) {
          let a = f.pts[0], z = f.pts[0];
          for (const p of f.pts) for (const q of f.pts) if (G.dist(p, q) > G.dist(a, z)) { a = p; z = q; }
          let on = 0;
          for (let k = 0; k < 20; k++) {
            const t = (k + 0.5) / 20, p = { x: a.x + (z.x - a.x) * t, y: a.y + (z.y - a.y) * t };
            if (data.outlines.some(o => G.distToEdges(p, o) < 4)) on++;
          }
          share = on / 20;
        }
        if (share > 0) facade(X.facadeFor(house, normal, top), area3(f.pts) * share / 10000);
      }
    }

    if (isHouse && built.length) {
      /* fasada: po spoljnoj konturi svake etaže, uz zabate */
      for (const i of built) {
        const floor = project.floors[i], base = i === built[0] ? Math.min(H, house.socle.h) : 0;
        for (const outline of analyses[i].outlines) {
          const ccw = G.area(outline) > 0 ? 1 : -1;
          outline.forEach((a, n) => {
            const b = outline[(n + 1) % outline.length], L = G.dist(a, b);
            if (L < 1) return;
            const normal = { x: (b.y - a.y) / L * ccw, y: -(b.x - a.x) / L * ccw };
            let wall = L * (H - base), low = L * base;
            for (const o of onEdge(floor, a, b)) { wall -= Math.min(o.w, L) * overlap(o, base, H); low -= Math.min(o.w, L) * overlap(o, 0, base); }
            facade(X.facadeFor(house, normal, i), Math.max(0, wall) / 10000);
            if (base) facade(house.socle, Math.max(0, low) / 10000, true);
          });
        }
      }
    }

    /* prozori i vrata */
    for (const i of built) {
      const floor = project.floors[i], info = B.info(project, floor);
      for (const raw of floor.openings) {
        if (raw.type === 'prolaz') continue;
        const o = opening(raw), name = PD.OPENINGS[raw.type].name, w = Math.round(o.w), h = Math.round(o.hgt);
        add('stolarija', `otvor:${raw.type}:${w}x${h}`, `${name} ${w} × ${h} cm`, 'kom', 1);
        const wall = info.get(raw.wall);
        if (isHouse && isWindow(raw.type) && house.shutters !== 'nema' && wall && wall.outward) add('stolarija', `zastita:${house.shutters}`, `Zaštita od sunca: ${X.SHUTTERS[house.shutters]}`, 'm²', o.w * o.hgt / 10000);
      }
    }

    /* grejanje */
    if (built.length && PD.heat.used(project)) {
      const result = PD.heat.compute(project);
      for (const data of result.floors) {
        for (const entry of data.rooms) {
          for (const e of entry.elements) {
            if (e.kind === 'radijator') add('grejanje', `radijator:${e.w}`, `Radijator 22/600, ${e.w} cm`, 'kom', 1);
            else if (e.kind === 'susac') add('grejanje', 'susac', 'Kupatilski radijator', 'kom', 1);
            else if (e.kind === 'panel') add('grejanje', `panel:${e.power}`, `Električni panel ${e.power} W`, 'kom', 1);
            else if (e.kind === 'ta') add('grejanje', `ta:${e.power}`, `TA peć ${e.power / 1000} kW`, 'kom', 1);
            else if (e.kind === 'klima') add('grejanje', `klima:${e.btu}`, `Klima uređaj ${e.btu}.000 BTU`, 'kom', 1);
            else if (e.kind === 'pec') add('grejanje', `pec:${e.power}`, `Peć ${e.power / 1000} kW`, 'kom', 1);
            else if (e.kind === 'razdelnik') add('grejanje', 'razdelnik', 'Razdelnik za podno grejanje', 'kom', 1);
            else if (e.kind === 'petlje') {
              if (e.electric) add('grejanje', 'elmreza', 'Električna grejna mreža', 'm²', e.area, true);
              else { add('grejanje', 'podno', 'Podno grejanje: sistemske ploče i ugradnja', 'm²', e.area, true); add('grejanje', 'cev', 'Cev za podno grejanje', 'm', e.pipe, true); }
            }
          }
        }
      }
      if (result.source) add('grejanje', `izvor:${result.source.id}:${result.source.kw || 0}`, result.source.name + (result.source.kw ? `, ${result.source.kw} kW` : ''), 'kom', 1);
    }

    /* stepeništa */
    project.floors.forEach((floor, i) => {
      if (!PD.stairs.connects(project, i)) return;
      for (const s of floor.stairs || []) {
        const geo = PD.stairs.geometry(project, s), type = PD.stairs.TYPES[s.type].short.toLowerCase(), w = Math.round(s.w);
        add('stepenista', `stepeniste:${s.type}`, `Stepenište, ${type} (konstrukcija)`, 'kom', 1);
        add('stepenista', `gaziste:${w}`, `Obloga gazišta i čela, širina ${w} cm`, 'kom', geo.pieces.filter(p => p.kind === 'step').length + 1);
        const landing = geo.pieces.filter(p => p.kind === 'landing').reduce((sum, p) => sum + Math.abs(G.area(p.poly)), 0);
        if (landing) add('stepenista', 'podest', 'Obloga podesta', 'm²', landing / 10000, true);
        add('stepenista', 'ogradastepenista', 'Ograda stepeništa i oko otvora', 'm', PD.stairs.railLength(project, i, s) / 100);
      }
    });

    /* stubovi, trem i terase */
    project.floors.forEach((floor, i) => {
      const PO = PD.porch;
      for (const s of PO.columns(project, i)) {
        const high = PO.columnHeight(project, i, s), name = PO.columnName(s);
        add('stubovi', `stub:${s.shape}:${Math.round(s.w)}x${Math.round(s.d)}:${s.mat}`, name, 'kom', 1);
        if (s.mat === 'beton' || s.mat === 'cigla' || s.mat === 'kamen') add('stubovi', 'stubzapremina', 'Stubovi: zapremina (beton ili zidanje)', 'm³', (s.shape === 'okrugli' ? Math.PI * s.w * s.w / 4 : s.w * s.d) * high / 1e6, true);
        else add('stubovi', `stubduzina:${s.mat}`, `Stubovi: ukupna dužina (${PO.MATERIALS[s.mat].name.toLowerCase()})`, 'm', high / 100, true);
      }
      for (const d of PO.decks(project, i)) {
        const porch = PO.isPorch(project, i), size = PO.area(d) / 10000;
        add('stubovi', porch ? 'tremploca' : 'terasaploca', porch ? 'Trem: ploča na tlu' : 'Terasa: noseća ploča', 'm²', size, true);
        if (d.floor !== 'bez') add('stubovi', `terasapod:${d.floor}`, `Pod trema i terasa: ${PD.FLOORS[d.floor].name}`, 'm²', size, true);
        if (d.rail !== 'nema') add('stubovi', `terasaograda:${d.rail}`, `Ograda terase: ${PO.RAILS[d.rail].toLowerCase()}`, 'm', PO.railLength(project, i, d) / 100);
        if (PO.hasCanopy(project, i, d)) add('stubovi', 'nadstresnica', 'Ravna nadstrešnica (konstrukcija i pokrivač)', 'm²', (d.w + 16) * (d.h + 16) / 10000, true);
      }
    });

    /* instalacije */
    for (const floor of project.floors) for (const [type, n] of PD.install.count(floor.points)) add('instalacije', `tacka:${type}`, PD.install.TYPES[type].name, 'kom', n);

    /* dvorište */
    if (isHouse) {
      for (const s of project.yard.surfaces) add('dvoriste', `povrsina:${s.type}`, PD.SURFACES[s.type].name, 'm²', Math.abs(G.area(s.points)) / 10000, true);
      for (const part of X.fence(project)) add('dvoriste', `ograda:${project.fence.type}`, `Ograda: ${X.FENCES[project.fence.type].toLowerCase()}`, 'm', G.dist(part.a, part.b) / 100);
      for (const it of project.yard.items) add('dvoriste', `dvor:${it.type}`, PD.ITEMS[it.type].name, 'kom', 1);
    }
    for (const floor of project.floors) for (const it of floor.items) add('namestaj', `stvar:${it.type}`, PD.ITEMS[it.type].name, 'kom', 1);

    for (const r of project.costs.custom) groups.ostalo.set('svoje:' + r.id, { key: 'svoje:' + r.id, name: r.name, unit: r.unit, qty: r.qty, custom: r });
    return groups;
  }

  /* Ceo predmer sa cenama i zbirovima. */
  function table(project) {
    const c = project.costs, off = new Set(c.off), groups = quantities(project);
    const result = { currency: c.currency, groups: [], sum: 0, extra: 0, total: 0, priced: 0, rows: 0 };
    for (const [id, title] of Object.entries(GROUPS)) {
      const rows = [...groups[id].values()];
      if (!rows.length) continue;
      if (id !== 'ostalo') rows.sort((a, b) => a.name.localeCompare(b.name, 'sr', { numeric: true }));
      let sum = 0;
      for (const r of rows) {
        const buy = r.qty * (r.cut ? 1 + c.waste / 100 : 1);
        r.buy = r.unit === 'kom' || r.custom ? (r.custom ? buy : Math.ceil(buy - 1e-6)) : Math.round(buy * 10) / 10;
        r.price = r.custom ? r.custom.price : c.prices[r.key] || 0;
        r.on = !off.has(r.key);
        r.amount = r.on ? Math.round(r.buy * r.price * 100) / 100 : 0;
        sum += r.amount;
        if (r.on) { result.rows++; if (r.price) result.priced++; }
      }
      result.groups.push({ id, title, rows, sum });
      result.sum += sum;
    }
    result.extra = Math.round(result.sum * c.extra) / 100;
    result.total = result.sum + result.extra;
    return result;
  }

  const number = (v, d = 2) => v.toLocaleString('sr-Latn-RS', { maximumFractionDigits: d });
  const money = v => v.toLocaleString('sr-Latn-RS', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  /* CSV za tabelarni program: tačka-zarez i decimalni zarez. */
  function csv(project) {
    const t = table(project);
    const cell = v => {
      let s = String(v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; /* tekst se ne sme tumačiti kao formula */
      return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const dec = v => String(Math.round(v * 100) / 100).replace('.', ',');
    const lines = [['Grupa', 'Stavka', 'Količina', 'Jedinica', `Cena po jedinici (${t.currency})`, `Iznos (${t.currency})`].map(cell).join(';')];
    for (const g of t.groups) {
      for (const r of g.rows) if (r.on) lines.push([cell(g.title), cell(r.name), dec(r.buy), cell(r.unit), r.price ? dec(r.price) : '', r.price ? dec(r.amount) : ''].join(';'));
    }
    lines.push(['', 'Zbir stavki', '', '', '', dec(t.sum)].join(';'));
    if (t.extra) lines.push(['', cell(`Nepredviđeni troškovi ${dec(project.costs.extra)} %`), '', '', '', dec(t.extra)].join(';'));
    lines.push(['', 'UKUPNO', '', '', '', dec(t.total)].join(';'));
    return '﻿' + lines.join('\r\n');
  }

  return { CURRENCIES, UNITS, GROUPS, defaults, sanitize, quantities, table, csv, number, money, area3 };
})();
