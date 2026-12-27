/* Izvoz u PDF (sa ugrađenim projektom), PNG i projektni fajl, i ponovno učitavanje. */
window.PD = window.PD || {};

PD.io = (function () {
  const G = PD.geo, M = PD.model, R = PD.render;
  const DPI = 200;
  const MM = DPI / 25.4; /* piksela po milimetru */
  const K = DPI / 110;
  const PAPERS = { A4: [210, 297], A3: [297, 420] };
  const SCALES = [20, 25, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 5000, 10000];
  const FONT = '"Segoe UI", Roboto, Helvetica, Arial, sans-serif';

  const today = () => new Date().toLocaleDateString('sr-Latn-RS');
  const fileName = (project, ext) => (project.name.replace(/[\\/:*?"<>|]+/g, '').trim().replace(/\s+/g, '-') || 'projekat') + ext;

  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  }

  function newPage(wmm, hmm) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(wmm * MM);
    canvas.height = Math.round(hmm * MM);
    const c = canvas.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, canvas.width, canvas.height);
    return { canvas, c, wmm, hmm };
  }

  function write(c, str, xmm, ymm, size, opt = {}) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.font = `${opt.bold ? '600 ' : ''}${size * MM}px ${FONT}`;
    c.fillStyle = opt.color || '#1d252c';
    c.textAlign = opt.align || 'left';
    c.textBaseline = 'alphabetic';
    c.fillText(str, xmm * MM, ymm * MM, opt.max ? opt.max * MM : undefined);
  }
  function rule(c, x1, y1, x2, y2, color) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.strokeStyle = color || '#9aa5ad';
    c.lineWidth = 0.25 * MM;
    c.beginPath(); c.moveTo(x1 * MM, y1 * MM); c.lineTo(x2 * MM, y2 * MM); c.stroke();
  }
  function header(page, project, title) {
    write(page.c, project.name, 10, 15, 6, { bold: true, max: page.wmm - 75 });
    write(page.c, title, 10, 22, 4, { color: '#4d5a64', max: page.wmm - 75 });
    write(page.c, today(), page.wmm - 30, 15, 3.4, { align: 'right', color: '#4d5a64' });
    rule(page.c, 10, 26, page.wmm - 10, 26);
  }

  /* Jedna strana sa crtežom u razmeri. */
  function planPage(project, spec, paper, wanted) {
    const [short, long] = PAPERS[paper];
    const outdoor = spec.mode === 'plac' || spec.mode === 'dvoriste';
    const b = R.contentBounds(project, spec.floorIndex, spec.mode);
    const options = [[long, short], [short, long]].map(([w, h]) => {
      const aw = w - 20, ah = h - 44; /* prostor za crtež u mm */
      const needed = Math.max(b.w * 10 / (aw - 26), b.h * 10 / (ah - 26));
      const fit = SCALES.find(s => s >= needed) || Math.ceil(needed);
      return { w, h, aw, ah, fit, needed };
    });
    options.sort((p, q) => p.fit - q.fit || p.needed - q.needed);
    const o = options[0];
    const scale = wanted && wanted >= o.fit ? wanted : o.fit;
    const page = newPage(o.w, o.h);
    header(page, project, spec.title);

    const area = document.createElement('canvas');
    area.width = Math.round(o.aw * MM);
    area.height = Math.round(o.ah * MM);
    const s = (10 / scale) * MM; /* piksela po centimetru u prirodi */
    R.draw(area.getContext('2d'), {
      view: { scale: s, ox: area.width / 2 - (b.x1 + b.w / 2) * s, oy: area.height / 2 - (b.y1 + b.h / 2) * s },
      width: area.width, height: area.height, k: K, project, floorIndex: spec.floorIndex, mode: spec.mode,
      show: Object.assign({ grid: false, dims: true, wallDims: false, furniture: true, labels: true, yard: outdoor, roof: false, plain: false }, spec.show),
      export: true, noCompass: true,
    });
    page.c.drawImage(area, Math.round(10 * MM), Math.round(29 * MM));
    page.c.strokeStyle = '#9aa5ad'; page.c.lineWidth = 0.25 * MM;
    page.c.strokeRect(10 * MM, 29 * MM, o.aw * MM, o.ah * MM);

    R.compass(page.c, (o.w - 18) * MM, 14.5 * MM, 9.5 * MM, project.north);
    const fy = o.h - 7;
    write(page.c, `Razmera 1:${scale} (pri štampi na ${paper} u 100%)`, 10, fy, 3.4);
    /* grafički razmernik */
    const unit = [1, 2, 5, 10, 20, 50, 100].find(m => m * 1000 / scale >= 7) || 100;
    const seg = unit * 1000 / scale, x0 = o.w - 10 - seg * 4;
    page.c.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < 4; i++) {
      page.c.fillStyle = i % 2 ? '#fff' : '#1d252c';
      page.c.fillRect((x0 + i * seg) * MM, (fy - 2.4) * MM, seg * MM, 1.6 * MM);
      page.c.strokeStyle = '#1d252c'; page.c.strokeRect((x0 + i * seg) * MM, (fy - 2.4) * MM, seg * MM, 1.6 * MM);
    }
    write(page.c, '0', x0, fy + 3, 2.8, { align: 'center' });
    write(page.c, `${unit * 4} m`, o.w - 10, fy + 3, 2.8, { align: 'center' });
    page.scale = scale;
    return page;
  }

  /* Strane sa spiskom prostorija i elemenata. */
  function tablePages(project) {
    const rows = [];
    const title = (t, cols) => rows.push({ kind: 'title', t }, { kind: 'head', cols });
    const roomCols = [['Prostorija', 0], ['Površina', 50], ['Pod', 72], ['Zidovi', 118], ['Prozori', 155]];
    const wallText = m => {
      if (!m) return PD.decor.FINISHES.boja.name;
      const own = PD.decor.FINISHES[m.wallFinish || 'boja'].name;
      return m.faces ? own + ' + posebni zidovi' : own;
    };
    const itemCols = [['Element', 0], ['Dimenzije (cm)', 90], ['Komada', 145]];
    let net = 0;
    project.floors.forEach(f => {
      const an = M.analysis(f);
      if (!an.rooms.length) return;
      title(`Prostorije - ${f.name}`, roomCols);
      let sum = 0;
      for (const r of an.rooms) {
        sum += r.area;
        const m = r.meta;
        rows.push({ kind: 'row', cols: roomCols, v: [m ? m.name : 'Soba', R.m2(r.area), PD.FLOORS[m ? m.floor : 'bez'].name, wallText(m), R.windowSides(project, f, r).join(', ') || '-'] });
      }
      net += sum;
      rows.push({ kind: 'sum', cols: roomCols, v: ['Ukupno neto', R.m2(sum), `bruto ${R.m2(an.footprint)}`, '', ''] });
    });
    if (project.floors.length > 1) rows.push({ kind: 'sum', cols: roomCols, v: ['Neto, sve etaže', R.m2(net), '', '', ''] });
    if (project.type === 'kuca' && project.plot) {
      const total = Math.abs(G.area(project.plot.points)), built = M.analysis(project.floors[0]).footprint;
      const cols = [['Stavka', 0], ['Vrednost', 90]];
      title('Plac i dvorište', cols);
      const add = (a, b) => rows.push({ kind: 'row', cols, v: [a, b] });
      add('Površina placa', R.m2(total));
      add('Pod kućom', `${R.m2(built)} (${R.fmt(built / total * 100, 1)} %)`);
      if (project.front) add('Uređen prostor ispred placa', R.m2(Math.abs(G.area(project.front.points))));
      for (const s of project.yard.surfaces) add(PD.SURFACES[s.type].name, R.m2(Math.abs(G.area(s.points))));
    }
    const stairCols = [['Povezuje', 0], ['Oblik', 55], ['Širina', 100], ['Stepenici', 125], ['Visina / gazište', 150]];
    const stairRows = [];
    project.floors.forEach((f, i) => {
      if (!PD.stairs.connects(project, i)) return;
      for (const s of f.stairs || []) {
        const geo = PD.stairs.geometry(project, s);
        stairRows.push({ kind: 'row', cols: stairCols, v: [`${f.name} - ${project.floors[i + 1].name}`, PD.stairs.TYPES[s.type].short, `${Math.round(s.w)} cm`, String(geo.n), `${R.fmt(geo.r, 1)} / ${R.fmt(geo.g, 1)} cm`] });
      }
    });
    if (stairRows.length) { title('Stepeništa', stairCols); rows.push(...stairRows); }
    if (project.type === 'kuca') {
      const roofCols = [['Krov', 0], ['Vrsta', 55], ['Etaža', 118], ['Površina', 150], ['Nagib', 175]];
      const data = PD.ext.roof(project), Rf = PD.roofs, house = project.house, roofRows = [];
      const slope = (type, pitch) => (Rf.OPEN[type] || PD.ext.isFlat(type) ? '-' : `${Math.round(pitch)}°`);
      const top = Rf.topFloor(project), main = Rf.areaOf(data, null);
      if (main > 0) roofRows.push({ kind: 'row', cols: roofCols, v: ['Glavni krov', PD.ext.ROOFS[house.roof], project.floors[top].name, `${R.fmt(main, 1)} m²`, slope(house.roof, house.pitch)] });
      for (const { s, i } of Rf.all(project)) roofRows.push({ kind: 'row', cols: roofCols, v: [Rf.title(project, i, s), Rf.TYPES[s.type], project.floors[i].name, `${R.fmt(Rf.areaOf(data, s.id), 1)} m²`, slope(s.type, s.pitch)] });
      if (roofRows.length) { title('Krovovi', roofCols); rows.push(...roofRows); }
    }
    const porchCols = [['Etaža i element', 0], ['Mere', 95], ['Komada / ograda', 145]];
    const porchRows = [];
    project.floors.forEach((f, i) => {
      const PO = PD.porch, name = project.type === 'kuca' ? f.name : 'Stan';
      for (const d of PO.decks(project, i)) porchRows.push({ kind: 'row', cols: porchCols, v: [`${name} - ${PO.kindName(project, i).toLowerCase()}`, `${R.fmt(d.w / 100)} × ${R.fmt(d.h / 100)} m (${R.m2(PO.area(d))})`, d.rail === 'nema' ? 'bez ograde' : `ograda ${R.fmt(PO.railLength(project, i, d) / 100, 1)} m`] });
      const groups = new Map();
      for (const s of PO.columns(project, i)) {
        const key = `${PO.columnName(s)}|visina ${R.fmt(PO.columnHeight(project, i, s) / 100)} m`;
        groups.set(key, (groups.get(key) || 0) + 1);
      }
      for (const [key, n] of groups) porchRows.push({ kind: 'row', cols: porchCols, v: [`${name} - ${key.split('|')[0]}`, key.split('|')[1], `${n} kom`] });
    });
    if (porchRows.length) { title('Stubovi, trem i terase', porchCols); rows.push(...porchRows); }
    const lists = project.floors.map(f => [`Nameštaj i oprema - ${f.name}`, f.items]);
    if (project.type === 'kuca') lists.push(['Elementi dvorišta', project.yard.items]);
    for (const [t, items] of lists) {
      if (!items.length) continue;
      title(t, itemCols);
      const groups = new Map();
      for (const it of items) {
        const key = `${PD.ITEMS[it.type].name}|${Math.round(it.w)} × ${Math.round(it.h)}`;
        groups.set(key, (groups.get(key) || 0) + 1);
      }
      for (const [key, n] of [...groups].sort((a, b) => a[0].localeCompare(b[0], 'sr'))) rows.push({ kind: 'row', cols: itemCols, v: [...key.split('|'), String(n)] });
    }
    if (!rows.length) return [];
    const pages = [];
    let page, y;
    const next = () => { page = newPage(210, 297); header(page, project, 'Pregled površina i opreme'); pages.push(page); y = 36; };
    next();
    let head = null;
    rows.forEach(row => {
      const need = row.kind === 'title' ? 24 : 6.4;
      if (y + need > 285) { next(); if (row.kind === 'row' || row.kind === 'sum') { drawRow(head); } }
      if (row.kind === 'head') head = row;
      drawRow(row);
    });
    function drawRow(row) {
      if (row.kind === 'title') { y += 6; write(page.c, row.t, 10, y, 4.6, { bold: true }); y += 7; return; }
      const widths = row.cols.map((col, i) => (row.cols[i + 1] ? row.cols[i + 1][1] : 190) - col[1] - 2);
      row.cols.forEach((col, i) => {
        const value = row.kind === 'head' ? col[0] : row.v[i];
        write(page.c, value, 10 + col[1], y, row.kind === 'head' ? 3.1 : 3.5, { bold: row.kind !== 'row', color: row.kind === 'head' ? '#66737d' : '#1d252c', max: widths[i] });
      });
      rule(page.c, 10, y + 2, 200, y + 2, row.kind === 'head' ? '#68757f' : '#d5dbdf');
      y += 6.4;
    }
    return pages;
  }

  /* Strane sa 3D slikama, po dve na listu. */
  function picturePages(project) {
    const house = project.type === 'kuca';
    const shots = [];
    if (house) {
      shots.push({ view: 'spolja', yaw: 0.6, pitch: 0.42, title: 'Pogled spolja' });
      shots.push({ view: 'spolja', yaw: 0.6 + Math.PI, pitch: 0.55, title: 'Pogled sa druge strane' });
    }
    project.floors.forEach((f, i) => {
      if (f.walls.length) shots.push({ view: 'maketa', floorIndex: i, yaw: 0.3, pitch: 0.98, title: house ? `Maketa - ${f.name}` : 'Maketa stana' });
    });
    if (!house && project.floors[0].walls.length) shots.push({ view: 'maketa', floorIndex: 0, yaw: 0.3 + Math.PI, pitch: 0.75, title: 'Maketa sa druge strane' });
    const width = Math.round(190 * MM), height = Math.round(122 * MM);
    const images = PD.view3d.pictures(project, shots, width, height);
    const pages = [];
    images.forEach((img, i) => {
      if (i % 2 === 0) { pages.push(newPage(210, 297)); header(pages[pages.length - 1], project, '3D prikazi'); }
      const page = pages[pages.length - 1], y = 32 + (i % 2) * 132;
      write(page.c, shots[i].title, 10, y + 4, 4.2, { bold: true });
      page.c.drawImage(img, Math.round(10 * MM), Math.round((y + 7) * MM));
    });
    return pages;
  }

  /* Strane sa tekstom koji teče: prelom na novu stranu i prelom redova u ćelijama. */
  function flow(project, title) {
    const doc = { pages: [], page: null, y: 0 };
    doc.next = () => { doc.page = newPage(210, 297); header(doc.page, project, title); doc.pages.push(doc.page); doc.y = 34; };
    doc.room = mm => { if (!doc.page || doc.y + mm > 286) { doc.next(); return true; } return false; };
    doc.wrap = (text, size, width, bold) => {
      const c = doc.page.c;
      c.font = `${bold ? '600 ' : ''}${size * MM}px ${FONT}`;
      const lines = [];
      let line = '';
      for (const word of String(text).split(' ')) {
        const longer = line ? line + ' ' + word : word;
        if (line && c.measureText(longer).width > width * MM) { lines.push(line); line = word; } else line = longer;
      }
      lines.push(line);
      return lines;
    };
    doc.title = (text, keep = 20) => { doc.room(keep); doc.y += 6; write(doc.page.c, text, 10, doc.y, 4.6, { bold: true }); doc.y += 6; };
    doc.text = (text, opt = {}) => {
      doc.room(5);
      const size = opt.size || 3.3;
      for (const line of doc.wrap(text, size, 190, opt.bold)) { doc.room(size + 2); doc.y += size + 0.4; write(doc.page.c, line, 10, doc.y, size, opt); }
      doc.y += 1.4;
    };
    /* cols: [[naslov, x]]; zaglavlje se ponavlja na novoj strani */
    doc.table = (cols, rows) => {
      const widths = cols.map((col, i) => (cols[i + 1] ? cols[i + 1][1] : 190) - col[1] - 2.5);
      const row = (values, head, bold) => {
        const size = head ? 3 : 3.3;
        const cells = values.map((v, i) => doc.wrap(v, size, widths[i], head || bold));
        const high = Math.max(...cells.map(c => c.length)) * (size + 1) + 2.4;
        if (doc.room(high) && !head) row(cols.map(c => c[0]), true);
        cells.forEach((lines, i) => lines.forEach((line, n) => write(doc.page.c, line, 10 + cols[i][1], doc.y + size + 0.6 + n * (size + 1), size, { bold: head || bold, color: head ? '#66737d' : '#1d252c', max: widths[i] })));
        doc.y += high;
        rule(doc.page.c, 10, doc.y, 200, doc.y, head ? '#68757f' : '#d5dbdf');
      };
      doc.room(18);
      row(cols.map(c => c[0]), true);
      for (const r of rows) row(r.v || r, false, r.bold);
    };
    doc.next();
    return doc;
  }

  const verdictText = (u, limit) => (u <= limit.novi + 0.0049 ? 'zadovoljava' : u <= limit.stari + 0.0049 ? 'samo za postojeće zgrade' : 'ne zadovoljava');

  /* Preseci zidova, slojevi, koeficijenti U i količine. */
  function wallPages(project) {
    const B = PD.build, groups = B.quantities(project);
    if (!groups.length) return [];
    const doc = flow(project, 'Zidovi i izolacija');
    const layerCols = [['Sloj (od unutra ka spolja)', 0], ['Debljina', 125], ['λ (W/mK)', 160]];
    for (const g of groups) {
      const layers = B.layers(g.comp);
      doc.title(`${B.KINDS[g.kind]}: ${B.short(g.comp)}`, 58 + layers.length * 6.8);
      B.drawSection((doc.page.c.setTransform(1, 0, 0, 1, 0, 0), doc.page.c), g.comp, g.kind, 10 * MM, doc.y * MM, 110 * MM, 22 * MM, 2.3);
      doc.y += 30;
      doc.table(layerCols, [...layers.map(l => [l.name, B.cm(l.d) + ' cm', R.fmt(l.l, l.l < 0.1 ? 3 : 2)]), { v: ['Ukupno', B.cm(B.thickness(g.comp)) + ' cm', ''], bold: true }]);
      if (g.kind === 'spoljni') doc.text(`Koeficijent prolaza toplote U = ${R.fmt(B.u(g.comp, 'spoljni'), 2)} W/m²K (dozvoljeno najviše ${R.fmt(B.LIMITS.spoljni.novi, 2)} za novu i ${R.fmt(B.LIMITS.spoljni.stari, 2)} za postojeću zgradu): ${verdictText(B.u(g.comp, 'spoljni'), B.LIMITS.spoljni)}.`, { bold: true });
      doc.text(`Na crtežu: dužina ${R.fmt(g.length, 1)} m, površina bez otvora ${R.fmt(g.area, 1)} m², zid ${R.fmt(g.volume, 1)} m³${g.pieces ? `, oko ${g.pieces} blokova` : ''}${g.insulArea ? `, izolacija ${R.fmt(g.insulArea, 1)} m² debljine ${B.cm(g.comp.d)} cm` : ''}.`);
    }
    const b = project.build, house = project.type === 'kuca';
    const rows = [];
    const slab = (s, u) => [s.insul === 'nema' || !s.d ? 'bez izolacije' : `${B.INSUL[s.insul].name}, ${B.cm(s.d)} cm`, R.fmt(u, 2)];
    const add = (name, text, u, limit) => rows.push([name, ...text, R.fmt(limit.novi, 2), verdictText(u, limit)]);
    if (house || b.above === 'krov') { const u = B.roofU(project), mode = B.roofMode(project); add(mode === 'tavan' ? 'Tavanica ka tavanu' : 'Krov', slab(b.roof, u), u, B.LIMITS[mode === 'tavan' ? 'tavan' : 'krov']); }
    if (house || b.below !== 'grejano') add(!house && b.below === 'negrejano' ? 'Pod ka negrejanom' : 'Pod na zemlji', slab(b.ground, B.groundU(project)), B.groundU(project), B.LIMITS.pod);
    add('Prozori', [B.WINDOWS[b.window][0], R.fmt(B.windowU(project), 2)], B.windowU(project), B.LIMITS.prozor);
    doc.title('Krov, pod i prozori', 40);
    doc.table([['Deo', 0], ['Sastav', 40], ['U', 125], ['Najviše', 142], ['Ocena', 162]], rows);
    doc.y += 4;
    doc.text('Vrednosti λ su tipične; tačne daje proizvođač. Dozvoljeni U prema Pravilniku o energetskoj efikasnosti zgrada (Sl. glasnik RS 61/2011). Količine su bez otpada, nadvratnika, serklaža i temelja.', { size: 2.9, color: '#66737d' });
    return doc.pages;
  }

  /* Pregled grejanja po prostorijama. */
  function heatingPages(project, result) {
    const H = PD.heat, st = project.heating;
    const doc = flow(project, 'Grejanje - proračun');
    const kw = w => R.fmt(w / 1000, 1) + ' kW';
    doc.title('Ukupno');
    const sum = [['Glavni sistem', project.floors.some(fl => fl.heat) ? project.floors.map(fl => fl.name + ': ' + (H.SYSTEMS[H.mainFor(project, project.floors.indexOf(fl))] || { name: 'nije izabrano' }).name).join('; ') : st.system ? H.SYSTEMS[st.system].name : 'zadat po sobama'], ['Potrebna toplota', kw(result.total)], ['Grejana površina', R.m2(result.area * 10000)], ['Po kvadratu', result.area ? Math.round(result.total / result.area) + ' W/m²' : '-']];
    if (result.source) sum.push(['Izvor toplote', result.source.name + (result.source.kw ? `, ${result.source.kw} kW` : `, priključak ${R.fmt(result.source.need, 1)} kW`) + (result.source.room ? ` (${result.source.room})` : '')]);
    sum.push(['Računske temperature', `spolja ${st.te} °C, provetravanje ${R.fmt(st.air, 1)} izmena na sat`]);
    doc.table([['Stavka', 0], ['Vrednost', 55]], sum);
    const names = { zidovi: 'Zidovi', otvori: 'Prozori i vrata', krov: 'Krov / tavanica', pod: 'Pod', vazduh: 'Provetravanje' };
    doc.title('Gde odlazi toplota', 40);
    doc.table([['Deo', 0], ['Gubitak', 55], ['Udeo', 90]], Object.entries(names).filter(([k]) => result.parts[k] > 0).map(([k, n]) => [n, kw(result.parts[k]), Math.round(result.parts[k] / result.total * 100) + ' %']));
    const notes = [];
    result.floors.forEach((data, i) => {
      if (!data.rooms.length) return;
      doc.title(`Prostorije - ${project.floors[i].name}`, 30);
      doc.table([['Prostorija', 0], ['°C', 44], ['Potrebno', 55], ['Sistem', 75], ['Raspoređeno', 105]], data.rooms.map(e => [
        e.name, e.heated ? String(e.ti) : '-', e.heated ? Math.round(e.q.total / 10) * 10 + ' W' : '-', e.system ? H.SYSTEMS[e.system].short : '-', H.describe(e)]));
      for (const e of data.rooms) for (const n of e.notes) notes.push(`${e.name}: ${n}`);
    });
    if (notes.length) { doc.title('Napomene'); notes.forEach(n => doc.text(n)); }
    doc.y += 4;
    doc.text('Uprošćen proračun za planiranje: gubici kroz zidove, otvore, tavanicu i pod, i provetravanje. Snage uređaja su okvirne. Za izvođenje je potreban mašinski projekat.', { size: 2.9, color: '#66737d' });
    return doc.pages;
  }

  /* Simboli, spisak tačaka po sobama. */
  function installPages(project) {
    const I = PD.install;
    const doc = flow(project, 'Plan instalacija - spisak tačaka');
    const all = I.count(project.floors.flatMap(f => f.points || []));
    doc.title('Simboli i ukupan broj');
    for (const [type, n] of all) {
      doc.room(8);
      doc.y += 7;
      const def = I.TYPES[type], r = 2.1 * MM, c = doc.page.c;
      c.setTransform(1, 0, 0, 1, 0, 0);
      I.draw(c, { type, x: 15 * MM - (def.mount === 'zid' ? r * 1.25 : 0), y: (doc.y - 1.4) * MM, rot: 0 }, r);
      write(c, def.name, 24, doc.y, 3.5);
      write(c, `${n} kom`, 120, doc.y, 3.5, { bold: true });
      rule(c, 10, doc.y + 2.4, 200, doc.y + 2.4, '#d5dbdf');
    }
    doc.y += 4;
    project.floors.forEach((f, i) => {
      const rooms = I.byRoom(project, i);
      if (!rooms.length) return;
      doc.title(`Po sobama - ${project.type === 'kuca' ? f.name : 'Stan'}`, 30);
      doc.table([['Prostorija', 0], ['Tačka', 45], ['Visina od poda', 130], ['Komada', 168]], rooms.flatMap(r => {
        const groups = new Map();
        for (const p of r.points) {
          const z = I.def(p.type).mount === 'plafon' ? 'plafon' : Math.round(I.heightOf(project, p)) + ' cm';
          const key = p.type + '|' + z;
          groups.set(key, (groups.get(key) || 0) + 1);
        }
        return [...groups].map(([key, n], row) => { const [type, z] = key.split('|'); return [row ? '' : r.name, I.TYPES[type].name, z, String(n)]; });
      }));
    });
    doc.y += 4;
    doc.text('Skica za dogovor sa izvođačem. Strujne krugove, preseke vodova, osigurače, uzemljenje i prečnike cevi određuje ovlašćeni projektant ili izvođač.', { size: 2.9, color: '#66737d' });
    return doc.pages;
  }

  /* Predmer: uključene stavke sa količinama i cenama. */
  function costPages(project) {
    const C = PD.costs, t = C.table(project);
    if (!t.rows) return [];
    const cur = t.currency;
    const doc = flow(project, 'Predmer i troškovi');
    const cols = [['Stavka', 0], ['Količina', 100], ['Jed.', 122], [`Cena (${cur})`, 137], [`Iznos (${cur})`, 163]];
    for (const g of t.groups) {
      const rows = g.rows.filter(r => r.on && (r.name || r.amount));
      if (!rows.length) continue;
      doc.title(g.title, 30);
      const body = rows.map(r => [r.name || '(bez naziva)', C.number(r.buy, 1), r.unit, r.price ? C.money(r.price) : '-', r.price ? C.money(r.amount) : '-']);
      if (g.sum) body.push({ v: ['Zbir grupe', '', '', '', C.money(g.sum)], bold: true });
      doc.table(cols, body);
    }
    doc.title('Ukupno', 52); /* zbir i napomena ostaju zajedno na istoj strani */
    const sum = [['Zbir stavki', `${C.money(t.sum)} ${cur}`]];
    if (t.extra) sum.push([`Nepredviđeni troškovi (${C.number(project.costs.extra)} %)`, `${C.money(t.extra)} ${cur}`]);
    sum.push({ v: ['UKUPNO', `${C.money(t.total)} ${cur}`], bold: true });
    doc.table([['Stavka', 0], ['Iznos', 100]], sum);
    doc.y += 4;
    doc.text(`Cenu ima ${t.priced} od ${t.rows} stavki. ${project.costs.waste ? `Na materijal je dodata rezerva za otpad od ${C.number(project.costs.waste)} %. ` : ''}Količine su okvirne, izračunate iz crteža; cene je uneo korisnik. Temelji, ploče, serklaži, armatura i rad ulaze samo ako su dodati kao posebne stavke.`, { size: 2.9, color: '#66737d' });
    return doc.pages;
  }

  function buildPages(project, opts) {
    const pages = [];
    if (project.type === 'kuca' && opts.site && (project.plot || project.yard.items.length)) {
      pages.push(planPage(project, { title: 'Situacija - plac i dvorište', mode: 'dvoriste', floorIndex: 0, show: { roof: opts.roof } }, opts.paper, opts.scale));
    }
    project.floors.forEach((f, i) => {
      if (!f.walls.length && !f.items.length && !(f.stairs || []).length && !PD.porch.any(project, i)) return;
      const label = project.type === 'kuca' ? f.name : 'Stan';
      if (opts.blueprint) pages.push(planPage(project, { title: `${label} - osnova sa merama`, mode: 'raspored', floorIndex: i, show: { furniture: false, wallDims: true, openingDims: true, plain: true } }, opts.paper, opts.scale));
      if (opts.furnished) pages.push(planPage(project, { title: `${label} - uređenje enterijera`, mode: 'enterijer', floorIndex: i, show: { heating: false } }, opts.paper, opts.scale));
    });
    if (project.type === 'kuca' && opts.roofPlan && PD.ext.roof(project).faces.length) {
      pages.push(planPage(project, { title: 'Krov - pogled odozgo', mode: 'krov', floorIndex: 0, show: { under: true } }, opts.paper, opts.scale));
    }
    const built = project.floors.map((f, i) => [f, i]).filter(([f]) => f.walls.length);
    const name = f => (project.type === 'kuca' ? f.name : 'Stan');
    if (opts.walls && built.length) {
      for (const [f, i] of built) pages.push(planPage(project, { title: `${name(f)} - zidovi po slojevima`, mode: 'zidovi', floorIndex: i }, opts.paper, opts.scale));
      if (PD.frame.analyze(project).any) for (const [f, i] of built) pages.push(planPage(project, { title: `${name(f)} - čelična konstrukcija (stubovi i grede)`, mode: 'konstrukcija', floorIndex: i }, opts.paper, opts.scale));
      pages.push(...wallPages(project));
    }
    if (opts.heating && built.length && PD.heat.used(project)) {
      for (const [f, i] of built) pages.push(planPage(project, { title: `${name(f)} - grejanje`, mode: 'grejanje', floorIndex: i }, opts.paper, opts.scale));
      pages.push(...heatingPages(project, PD.heat.compute(project)));
    }
    if (opts.wiring && PD.install.used(project)) {
      project.floors.forEach((f, i) => { if (f.points && f.points.length) pages.push(planPage(project, { title: `${name(f)} - struja i voda`, mode: 'instalacije', floorIndex: i }, opts.paper, opts.scale)); });
      pages.push(...installPages(project));
    }
    if (opts.pictures) pages.push(...picturePages(project));
    if (opts.tables) pages.push(...tablePages(project));
    if (opts.costs) pages.push(...costPages(project));
    if (!pages.length) pages.push(planPage(project, { title: 'Crtež', mode: 'raspored', floorIndex: 0 }, opts.paper, opts.scale));
    return pages;
  }

  const jpegBytes = canvas => Uint8Array.from(atob(canvas.toDataURL('image/jpeg', 0.92).split(',')[1]), ch => ch.charCodeAt(0));

  /* Minimalni PDF: svaka strana je slika, a projekat je priložen kao JSON fajl. */
  function buildPDF(pages, project) {
    const enc = new TextEncoder();
    const parts = [], offsets = [];
    let length = 0;
    const push = data => { const b = typeof data === 'string' ? enc.encode(data) : data; parts.push(b); length += b.length; };
    const object = (id, dict, stream) => {
      offsets[id] = length;
      push(`${id} 0 obj\n${dict}\n`);
      if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); }
      push('endobj\n');
    };
    const hex = s => '<FEFF' + [...Array(s.length).keys()].map(i => s.charCodeAt(i).toString(16).padStart(4, '0')).join('') + '>';
    push('%PDF-1.7\n');
    push(new Uint8Array([37, 226, 227, 207, 211, 10]));
    const json = enc.encode(JSON.stringify(project));
    const first = 6;
    object(1, '<< /Type /Catalog /Pages 2 0 R /Names << /EmbeddedFiles << /Names [(projekat.planer.json) 5 0 R] >> >> >>');
    object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((p, i) => `${first + i * 3} 0 R`).join(' ')}] >>`);
    object(3, `<< /Title ${hex(project.name)} /Producer (Planer doma) >>`);
    object(4, `<< /Type /EmbeddedFile /Subtype /application#2Fjson /PlanerDoma true /Length ${json.length} >>`, json);
    object(5, '<< /Type /Filespec /F (projekat.planer.json) /UF (projekat.planer.json) /Desc (Planer doma - projekat) /EF << /F 4 0 R >> >>');
    pages.forEach((page, i) => {
      const id = first + i * 3;
      const w = (page.wmm * 72 / 25.4).toFixed(2), h = (page.hmm * 72 / 25.4).toFixed(2);
      const content = enc.encode(`q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`);
      const img = jpegBytes(page.canvas);
      object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
      object(id + 1, `<< /Length ${content.length} >>`, content);
      object(id + 2, `<< /Type /XObject /Subtype /Image /Width ${page.canvas.width} /Height ${page.canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>`, img);
    });
    const xref = length, count = offsets.length;
    push(`xref\n0 ${count}\n0000000000 65535 f \n`);
    for (let i = 1; i < count; i++) push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    push(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  function exportPDF(opts) {
    const project = M.project;
    const pages = buildPages(project, opts);
    download(buildPDF(pages, project), fileName(project, '.pdf'));
    return pages;
  }

  function saveProject() {
    download(new Blob([JSON.stringify(M.project, null, 1)], { type: 'application/json' }), fileName(M.project, '.planer.json'));
  }

  function exportPNG() {
    const E = PD.editor, S = E.state, project = M.project;
    if (S.mode === '3d') return PD.view3d.snapshot(blob => download(blob, fileName(project, '-3D.png')));
    const b = R.contentBounds(project, S.floorIndex, S.mode);
    const s = Math.min(2600 / Math.max(b.w, b.h, 100), 6);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(b.w * s + 260);
    canvas.height = Math.round(b.h * s + 260);
    R.draw(canvas.getContext('2d'), {
      view: { scale: s, ox: 130 - b.x1 * s, oy: 130 - b.y1 * s }, width: canvas.width, height: canvas.height, k: 2,
      project, floorIndex: S.floorIndex, mode: S.mode, export: true,
      show: Object.assign({}, S.show, { grid: false, yard: E.outdoor() }),
    });
    canvas.toBlob(blob => download(blob, fileName(project, '.png')), 'image/png');
  }

  /* Čita projekat iz bajtova PDF ili JSON fajla. */
  function parse(buffer) {
    const bytes = new Uint8Array(buffer);
    let text;
    if (String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-') {
      const raw = new TextDecoder('latin1').decode(bytes);
      const mark = raw.lastIndexOf('/PlanerDoma true');
      const found = mark >= 0 && /\/Length (\d+)[^>]*>>\s*stream\r?\n/.exec(raw.slice(mark, mark + 300));
      if (!found) throw new Error('U ovom PDF-u nema projekta. Otvori PDF koji je izvezen iz Planera doma (i nije naknadno prepravljan drugim programom).');
      const start = mark + found.index + found[0].length;
      text = new TextDecoder().decode(bytes.subarray(start, start + +found[1]));
    } else text = new TextDecoder().decode(bytes);
    let data;
    try { data = JSON.parse(text.replace(/^﻿/, '')); } catch (e) { throw new Error('Fajl nije ispravan projekat (.planer.json ili PDF iz Planera doma).'); }
    return M.sanitize(data);
  }

  async function openFile(file) {
    try {
      if (file.size > 80e6) throw new Error('Fajl je prevelik.');
      if (/\.json$/i.test(file.name) && file.size < 60e6) {
        const text = await file.text();
        if (PD.library.isLibrary(text)) {
          const n = PD.library.importText(text);
          PD.ui.toast(`U biblioteku je dodato projekata: ${n}. Otvori ih preko „Otvori“.`);
          return PD.library.show(() => {});
        }
      }
      const project = parse(await file.arrayBuffer());
      const wizard = document.querySelector('#wizard');
      PD.ui.open(project);
      if (wizard.open) setTimeout(() => wizard.close(), 0);
      PD.ui.toast(`Učitan projekat „${project.name}“.`);
    } catch (e) {
      PD.ui.toast(e.message);
    }
  }

  return { exportPDF, buildPDF, buildPages, saveProject, exportPNG, openFile, parse, download, fileName };
})();
