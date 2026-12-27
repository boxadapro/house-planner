/* Čelična (LSF) konstrukcija: raspored profila u zidovima, podu i krovu.
   Raspored je orijentacioni (za predmer i razgovor sa projektantom), nije statički proračun. */
window.PD = window.PD || {};

PD.frame = (function () {
  const G = PD.geo, B = () => PD.build;

  const isSkel = c => !!(c && B().isStacked(c));
  const kindOf = c => (isSkel(c) ? 'isk' : isLsf(c) ? 'lsf' : null);
  const isLsf = c => !!(c && B().BLOCKS[c.block] && B().BLOCKS[c.block].frame);
  const stepOf = c => (c && [40, 60].includes(+c.step) ? +c.step : 60);

  /* masa C profila [kg/m]: presek (hrbat + 2 nožice 4,5 + 2 ivice 1,5) × debljina lima */
  const kgm = (depthCm, mm) => (depthCm + 9 + 3) * (mm / 10) * 0.785;
  const SW = 4.5; /* širina profila u elevaciji [cm] */

  const PROF = {
    wall: (kind, upper) => (kind === 'pregradni' ? { mm: 0.6, name: 'C ' } : { mm: upper ? 1.5 : 1.2, name: 'C ' }),
  };

  /* ---------- zid ---------- */
  function junctions(floor, w) {
    const near = (p, q) => G.projectOnSegment(p, q.a, q.b).d <= q.t / 2 + 6;
    const ends = [w.a, w.b].map(p => floor.walls.some(q => q !== w && near(p, q)));
    const L = G.dist(w.a, w.b) || 1;
    const tees = [];
    for (const q of floor.walls) {
      if (q === w) continue;
      for (const p of [q.a, q.b]) {
        const pr = G.projectOnSegment(p, w.a, w.b);
        if (pr.d <= w.t / 2 + 6) {
          const s = pr.t * L;
          if (s > 25 && s < L - 25 && !tees.some(t => Math.abs(t - s) < 20)) tees.push(s);
        }
      }
    }
    return { ends, tees: tees.sort((a, b) => a - b) };
  }

  /* Model jednog zida: skup profila u koordinatama (x duž zida, z visina), sa ulogom. */
  function wallModel(project, fi, w, comp, kind) {
    if (!isLsf(comp)) return null;
    const floor = project.floors[fi];
    const L = G.dist(w.a, w.b), H = project.house ? project.house.wallH : 270;
    const depth = comp.size, step = stepOf(comp);
    const upper = fi < project.floors.length - 1 || project.type !== 'stan';
    const load = kind !== 'pregradni';
    const prof = PROF.wall(kind, load && upper && fi < project.floors.length - 1 ? true : false);
    const items = [], notes = [];
    const add = (role, x1, z1, x2, z2, extra) => items.push(Object.assign({ role, x1, z1, x2, z2 }, extra || {}));
    const TR = 3;
    add('track', 0, 0, L, TR);
    add('track', 0, H - TR, L, H);

    const J = junctions(floor, w);
    /* otvori i prekidi (stepenište) kao zone */
    const cuts = project.type === 'kuca' && PD.stairs ? PD.stairs.wallCuts(project, fi, w) : [];
    const zones = [];
    for (const op of floor.openings.filter(o => o.wall === w.id)) {
      const d = PD.OPENINGS[op.type];
      const sill = op.sill != null ? op.sill : d.sill, hgt = Math.min(op.hgt != null ? op.hgt : d.hgt, H - 20);
      const x1 = Math.max(0, op.pos - op.w / 2), x2 = Math.min(L, op.pos + op.w / 2);
      zones.push({ x1, x2, sill, top: Math.min(H - TR - 6, sill + hgt), type: op.type, span: x2 - x1, name: d.name });
    }
    for (const [a, b] of cuts) zones.push({ x1: a, x2: b, sill: 0, top: H, type: 'stepenice', span: b - a, name: 'Stepenište', cut: true });
    zones.sort((p, q) => p.x1 - q.x1);

    let blocked = [];
    for (const z of zones) {
      if (z.cut) { blocked.push([z.x1 - 8, z.x2 + 8]); add('king', z.x1 - 8, TR, z.x1 - 4, H - TR); add('jack', z.x1 - 4, TR, z.x1, H - TR); add('king', z.x2 + 4, TR, z.x2 + 8, H - TR); add('jack', z.x2, TR, z.x2 + 4, H - TR); notes.push(`Uz stepenište: dupli stubovi na ivici otvora (${(z.x1 / 100).toFixed(1)} i ${(z.x2 / 100).toFixed(1)} m od početka).`); continue; }
      const span = z.span;
      /* broj pomoćnih stubova (jack) i dimenzija nadvratnika prema rasponu */
      const jacks = span > 180 ? 2 : 1, box = span > 100, hh = span > 180 ? Math.max(25, depth + 5) : box ? Math.max(20, depth) : Math.max(15, depth - 2 > 12 ? depth - 2 : 15);
      const lx = z.x1 - jacks * 4, rx = z.x2 + jacks * 4;
      blocked.push([lx - 4, rx + 4]);
      add('king', lx - 4, TR, lx, H - TR);
      add('king', rx, TR, rx + 4, H - TR);
      for (let j = 0; j < jacks; j++) {
        add('jack', z.x1 - (j + 1) * 4, TR, z.x1 - j * 4, z.top);
        add('jack', z.x2 + j * 4, TR, z.x2 + (j + 1) * 4, z.top);
      }
      add('header', lx, z.top, rx, z.top + hh, { box });
      /* nadvratnik: stubići do gornje vođice */
      for (let x = Math.ceil((lx + 6) / step) * step; x < rx - 2; x += step) if (z.top + hh < H - TR - 5) add('cripple', x - SW / 2, z.top + hh, x + SW / 2, H - TR);
      if (z.top + hh < H - TR - 5 && !items.some(i => i.role === 'cripple' && i.x1 > lx && i.x2 < rx)) add('cripple', (lx + rx) / 2 - SW / 2, z.top + hh, (lx + rx) / 2 + SW / 2, H - TR);
      /* parapet prozora */
      if (z.sill > 10) {
        add('sill', lx, z.sill - TR, rx, z.sill);
        for (let x = Math.ceil((lx + 6) / step) * step; x < rx - 2; x += step) add('cripple', x - SW / 2, TR, x + SW / 2, z.sill - TR);
        if (!items.some(i => i.role === 'cripple' && i.z1 === TR && i.x1 > lx && i.x2 < rx)) add('cripple', (lx + rx) / 2 - SW / 2, TR, (lx + rx) / 2 + SW / 2, z.sill - TR);
      }
      z.header = { span, box, hh, jacks };
      notes.push(`${z.name} ${(span / 100).toFixed(2).replace('.', ',')} m: ${box ? 'sandučasti (dupli) nadvratnik' : 'nadvratnik'} C${depth} visine ${hh} cm, ${jacks > 1 ? 'po 2 pomoćna stuba' : 'po 1 pomoćni stub'} sa svake strane + noseći stub uz njih.`);
    }

    /* stubovi u polju */
    const inBlocked = x => blocked.some(([a, b]) => x + SW / 2 > a && x - SW / 2 < b);
    const dbl = [];
    /* krajevi */
    add('stud', 0, TR, SW, H - TR); if (J.ends[0]) { add('corner', SW, TR, 2 * SW, H - TR); dbl.push(0); }
    add('stud', L - SW, TR, L, H - TR); if (J.ends[1]) { add('corner', L - 2 * SW, TR, L - SW, H - TR); dbl.push(L); }
    for (const t of J.tees) { add('corner', t - SW, TR, t, H - TR); add('corner', t, TR, t + SW, H - TR); dbl.push(t); }
    if (J.ends.some(Boolean) || J.tees.length) notes.push('Uglovi i priključci zidova: dupli stubovi (za šrafljenje i ojačanje).');
    for (let x = step; x < L - 2 * SW; x += step) {
      if (inBlocked(x) || dbl.some(d => Math.abs(d - x) < 2 * SW)) continue;
      add('stud', x - SW / 2, TR, x + SW / 2, H - TR);
    }

    /* ukrućenje: dijagonalne trake u punim poljima, ravna traka na pola visine */
    if (load) {
      const free = [];
      let at = 2 * SW;
      for (const [a, b] of blocked.slice().sort((p, q) => p[0] - q[0])) { if (a - at >= 90) free.push([at, a]); at = Math.max(at, b); }
      if (L - 2 * SW - at >= 90) free.push([at, L - 2 * SW]);
      let lastX = -1e9, braced = 0;
      free.forEach(([a, b], i) => {
        if (i === 0 || i === free.length - 1 || a - lastX >= 300) {
          add('strap', a, TR + 2, b, H - TR - 2); add('strap', a, H - TR - 2, b, TR + 2);
          lastX = b; braced++;
        }
      });
      if (!braced && L >= 90) notes.push('Zid je skoro ceo otvor: ukrućenje preuzima okvir (ugaone ploče / ram), proveri sa statičarem.');
      else if (braced) notes.push(`Ukrućenje: X-trake u ${braced} ${braced === 1 ? 'polju' : 'polja'} (ili OSB / cementna ploča kao ukrućenje).`);
    }
    if (H > 250) add('noggin', 0, H / 2 - 1, L, H / 2 + 1);

    /* količine */
    const sum = role => items.filter(i => i.role === role).reduce((s, i) => s + (i.z2 - i.z1 > i.x2 - i.x1 ? i.z2 - i.z1 : i.x2 - i.x1), 0) / 100;
    const studM = sum('stud') + sum('corner') + sum('king') + sum('jack') + sum('cripple');
    const trackM = sum('track') + sum('sill');
    const headerM = items.filter(i => i.role === 'header').reduce((s, i) => s + (i.x2 - i.x1) * (i.box ? 2 : 1), 0) / 100;
    const strapM = items.filter(i => i.role === 'strap').reduce((s, i) => s + Math.hypot(i.x2 - i.x1, i.z2 - i.z1), 0) / 100 + sum('noggin');
    const kg = (studM + trackM) * kgm(depth, prof.mm) + headerM * kgm(depth, 1.5) + strapM * 0.785; /* traka 100 × 1 mm */
    const studs = items.filter(i => ['stud', 'corner', 'king', 'jack', 'cripple'].includes(i.role)).length;
    if (kind !== 'pregradni') notes.push(`Preporuka: razmak stubova ${step} cm, lim ${prof.mm.toString().replace('.', ',')} mm (nosivi zid ${fi < project.floors.length - 1 ? 'nosi sprat / krov' : 'nosi krov'}).`);
    return { L, H, depth, step, kind, mm: prof.mm, items, zones: zones.filter(z => !z.cut), cuts, notes, stats: { studs, studM, trackM, headerM, strapM, kg } };
  }


  /* ---------- zid sa čeličnim skeletom (I profili) ---------- */
  const beamFor = span => (span <= 150 ? 'IPE120' : span <= 250 ? 'IPE160' : span <= 400 ? 'IPE200' : span <= 550 ? 'IPE240' : 'IPE300');

  function skeletonModel(project, fi, w, comp, kind) {
    if (!isSkel(comp)) return null;
    const floor = project.floors[fi], IP = B().IPROF;
    const L = G.dist(w.a, w.b), H = project.house ? project.house.wallH : 270;
    const prof = IP[comp.prof] || IP.IPE160, span = comp.span || 400;
    const items = [], notes = [];
    const add = (role, x1, z1, x2, z2, extra) => items.push(Object.assign({ role, x1, z1, x2, z2 }, extra || {}));
    const J = junctions(floor, w);
    const cuts = project.type === 'kuca' && PD.stairs ? PD.stairs.wallCuts(project, fi, w) : [];
    const zones = [];
    for (const op of floor.openings.filter(o => o.wall === w.id)) {
      const d = PD.OPENINGS[op.type];
      const sill = op.sill != null ? op.sill : d.sill, hgt = Math.min(op.hgt != null ? op.hgt : d.hgt, H - 25);
      zones.push({ x1: Math.max(0, op.pos - op.w / 2), x2: Math.min(L, op.pos + op.w / 2), sill, top: sill + hgt, type: op.type, name: d.name });
    }
    for (const [a, b] of cuts) zones.push({ x1: a, x2: b, sill: 0, top: H, type: 'stepenice', name: 'Stepenište', cut: true });
    zones.sort((p, q) => p.x1 - q.x1);
    const bw = prof.b, clear = 6;
    const topH = Math.max(prof.h, 16);
    const cols = [];
    const addCol = x => { x = Math.max(bw / 2, Math.min(L - bw / 2, x)); if (!cols.some(c => Math.abs(c - x) < bw + 2)) cols.push(x); };
    addCol(0); addCol(L);
    const n = Math.max(1, Math.ceil(L / span));
    for (let i = 1; i < n; i++) addCol(L * i / n);
    for (const t of J.tees) addCol(t);
    /* uz otvore: stubovi sa obe strane, a stubovi koji upadaju u otvor se uklanjaju */
    const jambs = [];
    for (const z of zones) {
      const lx = z.x1 - clear - bw / 2, rx = z.x2 + clear + bw / 2;
      for (let i = cols.length - 1; i >= 0; i--) if (cols[i] > lx - bw && cols[i] < rx + bw && !(Math.abs(cols[i] - lx) < 1 || Math.abs(cols[i] - rx) < 1)) cols.splice(i, 1);
      if (lx > bw / 2) { cols.push(lx); jambs.push(lx); }
      if (rx < L - bw / 2) { cols.push(rx); jambs.push(rx); }
    }
    cols.sort((a, b) => a - b);
    const colsU = cols.filter((c, i) => i === 0 || c - cols[i - 1] > 1);
    for (const x of colsU) add('col', x - bw / 2, 0, x + bw / 2, H, { h: prof.h, jamb: jambs.some(j => Math.abs(j - x) < 1) });
    for (const x of colsU) add('base', x - Math.max(bw, 14) / 2 - 3, 0, x + Math.max(bw, 14) / 2 + 3, 3);
    /* greda na vrhu (venac) između stubova */
    add('beam', 0, H - topH, L, H, { name: 'venac / oslonac tavanice' });
    /* nadvratnici (grede iznad otvora) */
    const spans = [];
    for (const z of zones) {
      if (z.cut) { notes.push(`Uz stepenište stubovi sa obe strane otvora (${(z.x1 / 100).toFixed(1)} i ${(z.x2 / 100).toFixed(1)} m od početka zida) i greda iznad.`); continue; }
      const sp = z.x2 - z.x1 + 2 * clear, name = beamFor(sp), hb = IP[name].h;
      if (z.top + hb + 2 < H - topH) add('header', z.x1 - clear, z.top, z.x2 + clear, z.top + hb, { name });
      if (z.sill > 10) add('sill', z.x1 - clear, z.sill - 6, z.x2 + clear, z.sill, { name: 'C 100' });
      notes.push(`${z.name} ${(sp / 100).toFixed(1).replace('.', ',')} m: greda ${name} iznad otvora, stubovi uz otvor (${comp.prof}) ${z.sill > 10 ? ', parapetna rigla ispod prozora' : ''}.`.replace(' ,', ','));
      spans.push(sp);
    }
    /* rigle za oblogu (sekundarni C profili na ~1,2 m) */
    const girtStep = (comp.stack || []).some(l => l.m === 'sendpir' || l.m === 'sendkv') ? 200 : 120;
    for (let z = girtStep; z < H - topH - 10; z += girtStep) add('girt', 0, z - 2, L, z + 2);
    /* ukrućenje: X u poljima bez otvora (krajnja polja + na svakih ~6 m) */
    const bays = [];
    for (let i = 0; i + 1 < colsU.length; i++) {
      const a = colsU[i] + bw / 2, b = colsU[i + 1] - bw / 2;
      if (b - a >= 150 && !zones.some(z => z.x2 + clear > a && z.x1 - clear < b)) bays.push([a, b]);
    }
    let lastX = -1e9, braced = 0;
    bays.forEach(([a, b], i) => {
      if (i === 0 || i === bays.length - 1 || a - lastX >= 600) {
        add('strap', a, 4, b, H - topH); add('strap', a, H - topH, b, 4);
        lastX = b; braced++;
      }
    });
    if (braced) notes.push(`Ukrućenje: X-dijagonale (okrugle šipke ili ugaonici) u ${braced} ${braced === 1 ? 'polju' : 'polja'} između stubova, ili ankerisan armirani zid ili ploča.`);
    else if (kind !== 'pregradni') notes.push('Nema punog polja za dijagonale (zid je skoro ceo otvor): ukrućenje preuzima rigidan okvir (kruta veza stubova i grede), proveri sa statičarem.');
    notes.push(`Stubovi ${comp.prof} na najviše ${span / 100} m, usidreni u temelj ankerima preko ploče na dnu stuba. Venac na vrhu nosi tavanicu / krov.`);
    notes.push('Oblogu (ploče, sendvič paneli) nosi sekundarna podkonstrukcija: horizontalne rigle između I stubova.');
    const colM = colsU.length * H / 100, beamM = L / 100 + items.filter(i => i.role === 'header').reduce((s, i) => s + (i.x2 - i.x1), 0) / 100;
    const girtM = items.filter(i => i.role === 'girt').length * L / 100;
    const strapM = items.filter(i => i.role === 'strap').reduce((s, i) => s + Math.hypot(i.x2 - i.x1, i.z2 - i.z1), 0) / 100;
    const kgCol = colM * prof.kg, hdr = items.filter(i => i.role === 'header').reduce((s, i) => s + (i.x2 - i.x1) / 100 * (IP[i.name] || IP.IPE160).kg, 0);
    const kg = kgCol + hdr + L / 100 * prof.kg + girtM * kgm(12, 1.5) + strapM * 2.2 + colsU.length * 6;
    const st = { studs: colsU.length, studM: colM, trackM: beamM, headerM: 0, strapM, girtM, kg, skel: true, colM, byProf: { [comp.prof]: colM + L / 100 } };
    for (const i of items) if (i.role === 'header') st.byProf[i.name] = (st.byProf[i.name] || 0) + (i.x2 - i.x1) / 100;
    return { type: 'isk', L, H, depth: Math.round(prof.h), step: span, kind, mm: 0, items, zones: zones.filter(z => !z.cut), cuts, notes, stats: st, prof: comp.prof };
  }

  function wallAny(project, fi, w, comp, kind) { return isSkel(comp) ? skeletonModel(project, fi, w, comp, kind) : wallModel(project, fi, w, comp, kind); }

  /* ---------- pod (međuspratna tavanica) ---------- */
  function scan(poly, dir, pos) {
    /* preseci poligona sa linijom (dir 'x': x = pos) → intervali duž druge ose */
    const out = [], n = poly.length, key = dir === 'x' ? 'x' : 'y', other = dir === 'x' ? 'y' : 'x';
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n];
      if ((a[key] <= pos) !== (b[key] <= pos)) out.push(a[other] + (b[other] - a[other]) * (pos - a[key]) / (b[key] - a[key]));
    }
    out.sort((p, q) => p - q);
    const iv = [];
    for (let i = 0; i + 1 < out.length; i += 2) if (out[i + 1] - out[i] > 20) iv.push([out[i], out[i + 1]]);
    return iv;
  }
  const subtractIv = (iv, cuts) => {
    let cur = iv;
    for (const [c1, c2] of cuts) cur = cur.flatMap(([a, b]) => (c2 <= a || c1 >= b ? [[a, b]] : [[a, c1], [c2, b]].filter(([p, q]) => q - p > 20)));
    return cur;
  };

  function floorModel(project, fi) {
    const b = project.build.floor, floor = project.floors[fi];
    if (fi === 0 || !floor || b.type === 'ab') return null;
    const step = b.step, joists = [], trim = [], notes = [];
    const holes = (project.type === 'kuca' && PD.stairs ? PD.stairs.openings(project, fi - 1) : []).filter(h => h && h.length > 2);
    let span = 0;
    for (const room of PD.model.analysis(floor).rooms) {
      const bb = G.bounds(room.poly);
      /* grede idu preko kraćeg raspona, oslonjene na zidove */
      const dir = bb.w <= bb.h ? 'y' : 'x'; /* 'x': grede leže duž y (fiksno x), 'y': duž x; idu preko kraće strane */
      const along = dir === 'x' ? bb.h : bb.w;
      const lo = dir === 'x' ? bb.x1 : bb.y1, hi = dir === 'x' ? bb.x2 : bb.y2;
      span = Math.max(span, Math.min(bb.w, bb.h));
      for (let p = lo + step / 2; p < hi; p += step) {
        let iv = scan(room.poly, dir, p);
        for (const h of holes) iv = subtractIv(iv, scan(h, dir, p));
        for (const [a, c] of iv) joists.push(dir === 'x' ? { x1: p, y1: a, x2: p, y2: c } : { x1: a, y1: p, x2: c, y2: p });
      }
      void along;
      room.dir = dir;
      for (const h of holes) {
        const hb = G.bounds(h);
        if (hb.x2 < bb.x1 || hb.x1 > bb.x2 || hb.y2 < bb.y1 || hb.y1 > bb.y2) continue;
        const pad = 6;
        if (dir === 'x') { trim.push({ x1: hb.x1 - pad, y1: hb.y1, x2: hb.x1 - pad, y2: hb.y2 }, { x1: hb.x2 + pad, y1: hb.y1, x2: hb.x2 + pad, y2: hb.y2 }, { x1: hb.x1 - pad, y1: hb.y1 - pad, x2: hb.x2 + pad, y2: hb.y1 - pad, head: true }, { x1: hb.x1 - pad, y1: hb.y2 + pad, x2: hb.x2 + pad, y2: hb.y2 + pad, head: true }); }
        else { trim.push({ x1: hb.x1, y1: hb.y1 - pad, x2: hb.x2, y2: hb.y1 - pad }, { x1: hb.x1, y1: hb.y2 + pad, x2: hb.x2, y2: hb.y2 + pad }, { x1: hb.x1 - pad, y1: hb.y1 - pad, x2: hb.x1 - pad, y2: hb.y2 + pad, head: true }, { x1: hb.x2 + pad, y1: hb.y1 - pad, x2: hb.x2 + pad, y2: hb.y2 + pad, head: true }); }
      }
    }
    const len = s => s.reduce((t, j) => t + Math.hypot(j.x2 - j.x1, j.y2 - j.y1), 0) / 100;
    const m = len(joists) + len(trim) * 1; /* ojačanja su dvostruka: računa se još jednom */
    const mm = 1.5;
    const IPEKG = { 16: 15.8, 20: 22.4, 24: 30.7, 30: 42.2 };
    const kg = b.type === 'inos' ? m * (IPEKG[b.depth] || 22.4) : m * kgm(b.depth, mm);
    const maxSpan = b.type === 'inos' ? { 16: 400, 20: 550, 24: 700, 30: 900 }[b.depth] || 550 : b.type === 'celik' ? { 15: 280, 20: 380, 25: 480, 30: 560 }[b.depth] : { 15: 250, 20: 340, 25: 420, 30: 500 }[b.depth];
    if (span > maxSpan) notes.push(`Raspon ${Math.round(span / 10) / 10} m je veći od orijentacione granice za ${b.type === 'inos' ? 'IPE ' + b.depth * 10 : 'C' + b.depth} (≈${maxSpan / 100} m): uzmi veći profil, gušći razmak ili dodaj podvlaku/stub.`);
    if (trim.length) notes.push('Uz otvor za stepenište: dupla greda sa obe strane i poprečni ojačani nosači (sa držačima).');
    return { type: b.type, depth: b.depth, step, joists, trim, notes, stats: { joistM: len(joists), trimM: len(trim), kg, count: joists.length } };
  }

  function floorLayers(b, roomType) {
    const L = [], I = B().INSUL;
    void roomType;
    L.push({ name: 'Podna obloga (parket / pločice)', d: 1.2, color: '#c79a62', kind: 'ploca' });
    if (b.deck === 'mokri') L.push({ name: 'Estrih sa zvučnom trakom (5 cm)', d: 5, color: '#c3c3bd', kind: 'malter' });
    else if (b.deck === 'suvi') L.push({ name: 'Suvi estrih (2 × gips-vlakno)', d: 2.5, color: '#d6d4c6', kind: 'ploca' });
    if (b.type === 'inos') L.push({ name: 'Betonska ploča 8 cm na trapeznom limu (spregnuta)', d: 8, color: '#8e969c', kind: 'blok' });
    else if (b.type !== 'ab') L.push({ name: b.deck === 'osb' ? 'OSB ploča 2,2 cm' : 'OSB ploča 2,2 cm (ukrućenje)', d: 2.2, color: '#c9a56c', kind: 'ploca' });
    if (b.type === 'ab') L.push({ name: 'Armirano-betonska ploča 16 cm', d: 16, color: '#767e85', kind: 'blok' });
    else L.push({ name: b.type === 'inos' ? `Čelični I nosači IPE ${b.depth * 10}` : b.type === 'celik' ? `Čelične grede C${b.depth}` : `Drvene grede ${b.depth} cm`, d: b.depth, color: b.type === 'drvo' ? '#caa06a' : '#9fb0bd', kind: 'blok' });
    if (b.insul !== 'nema' && b.d > 0 && b.type !== 'ab') L.push({ name: `${I[b.insul].name.split(' (')[0]} ${b.type === 'inos' ? 'oko nosača (zvuk, požar)' : 'između greda'} ${b.d} cm`, d: 0, note: true, color: I[b.insul].color, kind: 'izolacija' });
    if (b.type !== 'ab') L.push({ name: 'Gips-karton plafon 1,25 cm', d: 1.25, color: '#eceae0', kind: 'ploca' });
    return L;
  }

  /* ---------- krov ---------- */
  function roofModel(project) {
    const r = project.build.rafter;
    if (project.type !== 'kuca') return null;
    let faces = [];
    try { const x = PD.ext.roof(project); faces = (x && x.faces) || []; } catch (e) { faces = []; }
    let area = 0;
    for (const f of faces) {
      if ((f.kind !== 'roof' && f.kind !== 'flat') || !f.pts || f.pts.length < 3) continue;
      let x = 0, y = 0, z = 0;
      f.pts.forEach((p, i) => { const q = f.pts[(i + 1) % f.pts.length]; x += (p.y - q.y) * (p.z + q.z); y += (p.z - q.z) * (p.x + q.x); z += (p.x - q.x) * (p.y + q.y); });
      area += Math.hypot(x, y, z) / 2 / 10000;
    }
    if (!area) return null;
    const flat = PD.ext.isFlat(project.house.roof);
    const m = area / (r.step / 100) * 1.08;
    const kg = r.type === 'celik' ? m * kgm(r.depth, 1.5) : r.type === 'ipe' ? m * ({ 16: 15.8, 20: 22.4, 24: 30.7, 30: 42.2 }[r.depth] || 22.4) : 0;
    const notes = [];
    const ins = project.build.roof;
    if (B().roofMode(project) === 'krov' && ins.insul !== 'nema' && ins.d > r.depth) notes.push(`Izolacija ${ins.d} cm je deblja od roga (${r.depth} cm): ${ins.d - r.depth} cm ide preko rogova ili uzmi veći profil.`);
    if (flat) notes.push('Ravan krov: rogovi su grede sa blagim padom (min. 2 %), iznad ide hidroizolacija.');
    else notes.push('Rogovi idu od venca do sljemena, oslonjeni na gornju vođicu zida i sljemenu / podrožnicu; svaki rog u liniji sa stubom ispod (isti razmak).');
    return { type: r.type, depth: r.depth, step: r.step, area, m, kg, notes };
  }

  function roofLayers(project) {
    const r = project.build.rafter, ins = project.build.roof, I = B().INSUL, out = [];
    const flat = PD.ext.isFlat(project.house.roof);
    out.push(flat ? { name: 'Hidroizolacija (membrana)', d: 0.6, color: '#40464d', kind: 'ploca' } : { name: 'Pokrivač (crep / lim)', d: 1.5, color: '#a2573c', kind: 'blok' });
    if (!flat) out.push({ name: 'Letve i kontraletve', d: 5, color: '#caa06a', kind: 'ploca' });
    if (!flat) out.push({ name: 'Podkrovna folija', d: 0.2, color: '#5f8da8', kind: 'malter' });
    out.push({ name: 'OSB ploča 1,8 cm', d: 1.8, color: '#c9a56c', kind: 'ploca' });
    out.push({ name: r.type === 'ipe' ? `Čelični I rogovi IPE ${r.depth * 10}` : r.type === 'celik' ? `Čelični rogovi C${r.depth}` : `Drveni rogovi ${r.depth} cm`, d: r.depth, color: r.type === 'drvo' ? '#caa06a' : '#9fb0bd', kind: 'blok' });
    if (ins.insul !== 'nema' && ins.d > 0 && B().roofMode(project) === 'krov') {
      out.push({ name: `${I[ins.insul].name.split(' (')[0]} ${ins.d} cm (između i preko rogova)`, d: 0, note: true, color: I[ins.insul].color, kind: 'izolacija' });
      out.push({ name: 'Parna brana', d: 0.2, color: '#d9d96c', kind: 'malter' });
    }
    out.push({ name: 'Gips-karton 1,25 cm', d: 1.25, color: '#eceae0', kind: 'ploca' });
    return out;
  }

  /* ---------- ceo projekat ---------- */
  function unsupported(project, fi, w, kind) {
    if (fi === 0 || kind === 'pregradni') return false;
    const below = project.floors[fi - 1].walls;
    const L = G.dist(w.a, w.b) || 1;
    let bad = 0;
    for (const t of [0.15, 0.5, 0.85]) {
      const p = { x: w.a.x + (w.b.x - w.a.x) * t, y: w.a.y + (w.b.y - w.a.y) * t };
      if (!below.some(q => G.projectOnSegment(p, q.a, q.b).d <= q.t / 2 + 12)) bad++;
    }
    return L > 40 && bad >= 2;
  }

  function analyze(project) {
    const info = B().info, floors = [];
    const tot = { wallsSkel: 0, skelKg: 0, lsfKg: 0, byProf: {}, girtM: 0, cols: 0, walls: 0, wallsLsf: 0, studM: 0, trackM: 0, headerM: 0, strapM: 0, kg: 0, studs: 0, floorM: 0, floorKg: 0, roofM: 0, roofKg: 0 };
    project.floors.forEach((floor, fi) => {
      const map = info(project, floor), walls = [];
      for (const w of floor.walls) {
        const i = map.get(w.id);
        const model = wallAny(project, fi, w, i.comp, i.kind);
        tot.walls++;
        if (model) {
          tot.wallsLsf++;
          const s = model.stats;
          if (s.skel) { tot.wallsSkel++; tot.skelKg += s.kg; for (const [k, v] of Object.entries(s.byProf)) tot.byProf[k] = (tot.byProf[k] || 0) + v; tot.girtM += s.girtM; tot.cols += s.studs; }
          else tot.lsfKg += s.kg;
          tot.studM += s.studM; tot.trackM += s.trackM; tot.headerM += s.headerM; tot.strapM += s.strapM; tot.kg += s.kg; tot.studs += s.studs;
        }
        walls.push({ w, kind: i.kind, comp: i.comp, model, unsupported: !!model && unsupported(project, fi, w, i.kind) });
      }
      const fm = floorModel(project, fi);
      if (fm) { tot.floorM += fm.stats.joistM + fm.stats.trimM; tot.floorKg += fm.stats.kg; }
      floors.push({ walls, floor: fm });
    });
    const roof = roofModel(project);
    if (roof) { tot.roofM = roof.m; tot.roofKg = roof.kg; }
    return { floors, roof, tot, any: tot.wallsLsf > 0 || tot.floorM > 0 || tot.roofKg > 0 };
  }

  /* ---------- crtanje ---------- */
  const COLORS = { col: '#2f4558', base: '#6b7680', girt: '#a9b8c4', beam: '#4d6a82', track: '#5d7a90', stud: '#7e9bb0', corner: '#3f627b', king: '#2f5570', jack: '#2f5570', header: '#d9822b', cripple: '#9fb5c4', sill: '#5d7a90', strap: '#c92a2a', noggin: '#8a9aa6' };
  const LEGEND = [['track', 'Vođice (U) dole i gore'], ['stud', 'Stubovi (C) na razmaku'], ['corner', 'Dupli stubovi: uglovi i priključci'], ['king', 'Noseći stub uz otvor'], ['jack', 'Pomoćni stub (podupire nadvratnik)'], ['header', 'Nadvratnik'], ['cripple', 'Kratki stubići iznad / ispod otvora'], ['strap', 'Dijagonalne X-trake (ukrućenje)']];

  const LEGEND_I = [['col', 'Stub (I profil)'], ['beam', 'Venac na vrhu zida'], ['header', 'Greda iznad otvora'], ['girt', 'Rigle za oblogu (C profili)'], ['strap', 'X ukrućenje u polju'], ['base', 'Podnožna ploča i ankeri']];
  function drawWall(c, model, x, y, w, h, k) {
    const sc = Math.min(w / model.L, h / model.H), ox = x + (w - model.L * sc) / 2, oy = y + h - (h - model.H * sc) / 2;
    const X = v => ox + v * sc, Z = v => oy - v * sc;
    c.save();
    c.fillStyle = '#fafbfc'; c.fillRect(X(0), Z(model.H), model.L * sc, model.H * sc);
    for (const z of model.zones) {
      c.fillStyle = z.sill > 10 || z.type.startsWith('proz') || z.type === 'veliki' ? 'rgba(120,180,220,0.35)' : 'rgba(230,200,150,0.35)';
      c.fillRect(X(z.x1), Z(z.top), (z.x2 - z.x1) * sc, (z.top - z.sill) * sc);
    }
    const order = ['noggin', 'cripple', 'stud', 'corner', 'king', 'jack', 'girt', 'beam', 'header', 'sill', 'track', 'col', 'base', 'strap'];
    for (const role of order) {
      for (const i of model.items.filter(q => q.role === role)) {
        c.fillStyle = c.strokeStyle = COLORS[role];
        if (role === 'strap') { c.lineWidth = Math.max(1, 1.2 * k); c.beginPath(); c.moveTo(X(i.x1), Z(i.z1)); c.lineTo(X(i.x2), Z(i.z2)); c.stroke(); continue; }
        if (role === 'noggin') { c.lineWidth = Math.max(1, k); c.setLineDash([3 * k, 3 * k]); c.beginPath(); c.moveTo(X(i.x1), Z((i.z1 + i.z2) / 2)); c.lineTo(X(i.x2), Z((i.z1 + i.z2) / 2)); c.stroke(); c.setLineDash([]); continue; }
        const rw = Math.max(1.4 * k, (i.x2 - i.x1) * sc), rh = Math.max(1.4 * k, (i.z2 - i.z1) * sc);
        c.fillRect(X(i.x1), Z(i.z2), rw, rh);
        if (role === 'header' && i.box) { c.strokeStyle = '#fff'; c.lineWidth = k; c.beginPath(); c.moveTo(X(i.x1), Z((i.z1 + i.z2) / 2)); c.lineTo(X(i.x2), Z((i.z1 + i.z2) / 2)); c.stroke(); }
      }
    }
    c.strokeStyle = '#98a4ad'; c.lineWidth = k; c.strokeRect(X(0), Z(model.H), model.L * sc, model.H * sc);
    c.fillStyle = '#59646e'; c.font = `${10 * k}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'top';
    c.fillText(`${(model.L / 100).toFixed(2).replace('.', ',')} m`, X(model.L / 2), Z(0) + 3 * k);
    c.restore();
  }

  /* slojevi složeni jedan iznad drugog (pod, krov) */
  function drawStack(c, layers, x, y, w, h, k) {
    const real = layers.filter(l => l.d > 0), total = real.reduce((s, l) => s + l.d, 0) || 1, min = 5 * k;
    const free = h - real.length * min;
    let at = y;
    c.save();
    for (const l of real) {
      const hh = min + free * l.d / total;
      c.fillStyle = l.color; c.fillRect(x, at, w, hh);
      c.strokeStyle = 'rgba(40,40,40,0.3)'; c.lineWidth = k; c.strokeRect(x, at, w, hh);
      if (l.kind === 'blok') {
        c.save(); c.beginPath(); c.rect(x, at, w, hh); c.clip(); c.strokeStyle = 'rgba(30,50,70,0.35)';
        for (let q = x + 10 * k; q < x + w; q += 18 * k) { c.beginPath(); c.moveTo(q, at); c.lineTo(q, at + hh); c.stroke(); }
        c.restore();
      }
      at += hh;
    }
    c.restore();
  }

  return { isLsf, isSkel, kindOf, wallAny, skeletonModel, stepOf, kgm, wallModel, floorModel, roofModel, floorLayers, roofLayers, analyze, drawWall, drawStack, COLORS, LEGEND, LEGEND_I, SW };
})();
