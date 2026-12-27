/* Paneli, dugmad i dijalog za novi projekat. */
window.PD = window.PD || {};

PD.ui = (function () {
  const G = PD.geo, M = PD.model, R = PD.render, E = PD.editor, X = PD.ext, V = PD.view3d;
  const S = E.state;
  const $ = s => document.querySelector(s);
  const P = () => M.project;
  const DIR_NAMES = ['Sever', 'Severoistok', 'Istok', 'Jugoistok', 'Jug', 'Jugozapad', 'Zapad', 'Severozapad'];
  let pending = false, catalogFilter = '', roomSize = { w: '4', h: '3.5' }, surfaceShape = 'surfaceRect';
  const thumbs = new Map(), closed = new Set();

  const ICONS = { vrata: '🚪', dvokrilna: '🚪🚪', klizna: '⇆', ulazna: '🔑', prolaz: '⛶', prozor: '🪟', veliki: '🪟🪟', balkonska: '🚪', balkonski: '🪟', garazna: '🚗' };

  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'value') el.value = v;
      else if (k === 'checked' || k === 'selected') el[k] = true;
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...children.flat(Infinity).filter(c => c != null && c !== false));
    return el;
  }

  const num = s => parseFloat(String(s).trim().replace(',', '.'));
  const show = (v, d = 2) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t.timer);
    t.timer = setTimeout(() => t.classList.remove('on'), 4200);
  }

  /* ---------- polja za unos ---------- */
  const field = (label, control) => h('label', { class: 'field' }, h('span', {}, label), control);
  function numField(key, label, value, unit, apply, min = 0.01) {
    const input = h('input', { type: 'text', inputmode: 'decimal', value: show(value), 'data-key': key });
    input.addEventListener('change', () => {
      const v = num(input.value);
      if (!Number.isFinite(v) || v < min) { input.value = show(value); toast('Unesi ispravan broj.'); return; }
      apply(v);
    });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') input.blur(); });
    return field(label, h('span', { class: 'unit' }, input, h('em', {}, unit)));
  }
  function selectField(key, label, value, options, apply) {
    const sel = h('select', { 'data-key': key, onchange: e => apply(e.target.value) },
      options.map(([v, text]) => h('option', { value: v, selected: String(v) === String(value) }, text)));
    return label ? field(label, sel) : sel;
  }
  const button = (text, onclick, cls, title) => h('button', { type: 'button', class: cls, onclick, title }, text);
  const heading = text => h('h3', {}, text);
  const note = text => h('p', { class: 'note' }, text);
  const stat = (label, value) => h('div', { class: 'stat' }, h('span', {}, label), h('b', {}, value));
  const colorInput = (key, value, apply) => h('input', { type: 'color', value, 'data-key': key, onchange: e => apply(e.target.value) });
  const done = () => M.commit();

  function setMode(id) {
    const was = S.mode;
    E.setMode(id);
    showCanvas();
    if (id === '3d') V.show();
    else if (was === '3d') V.hide();
    if (id !== '3d' && id !== 'predmer' && (was === '3d' || was === 'predmer')) setTimeout(() => { E.resize(); E.fit(); }, 0);
    renderAll();
  }
  function showCanvas() {
    const three = S.mode === '3d';
    const sheet = S.mode === 'predmer';
    $('#canvas').hidden = three || sheet;
    $('#canvas3d').hidden = !three;
    $('#costsheet').hidden = !sheet;
    $('.zoom').hidden = three || sheet;
    $('#png').disabled = sheet;
  }

  /* ---------- gornja i donja traka ---------- */
  function renderTop() {
    const p = P();
    const common = [['raspored', 'Raspored'], ['zidovi', 'Zidovi'], ['konstrukcija', 'Konstrukcija'], ['grejanje', 'Grejanje'], ['enterijer', 'Enterijer'], ['instalacije', 'Instalacije']];
    const modes = [...(p.type === 'stan' ? common : [['plac', 'Plac'], common[0], ['krov', 'Krov'], ...common.slice(1), ['dvoriste', 'Dvorište']]), ['predmer', 'Predmer']];
    $('#modes').replaceChildren(...[...modes, ['3d', '3D prikaz']].map(([id, name], i) =>
      h('button', { class: S.mode === id ? 'on' : '', 'data-mode': id, onclick: () => setMode(id) }, h('i', {}, id === '3d' ? '◆' : i + 1), name)));
    const nameEl = $('#projectName');
    if (document.activeElement !== nameEl) nameEl.value = p.name;
    $('#undo').disabled = !M.canUndo();
    $('#redo').disabled = !M.canRedo();
  }

  const HINTS = {
    select: { krov: 'Klikni deo krova, trem ili terasu. Prevlači deo krova da ga pomeriš, kvadratiće da mu promeniš mere.', plac: 'Prevlači tačke placa ili celu kuću. Dvoklik na ivicu dodaje tačku.', raspored: 'Klikni zid, vrata ili sobu. Izabranu sobu možeš da prevučeš na drugo mesto.', enterijer: 'Klikni element ili sobu. Shift+klik ili Shift+prevlačenje bira više elemenata.', dvoriste: 'Klikni površinu ili element. Shift+klik ili Shift+prevlačenje bira više njih.', konstrukcija: 'Klikni zid da vidiš raspored čeličnih profila (stubovi, nadvratnici, ukrućenja). Levo biraš sistem gradnje, pod i krov. Isprekidano su grede poda.', zidovi: 'Klikni zid da vidiš presek ili mu zadaš poseban sastav. Sastave po vrsti biraš levo.', grejanje: 'Klikni sobu da joj izabereš grejanje i temperaturu.', instalacije: 'Klikni tačku da je urediš i prevučeš, ili sobu za predlog tačaka.' },
    point: 'Klik postavlja tačku (zidne se lepe na zid). Esc završava.',
    wall: 'Klik po klik. Kucaj dužinu, Tab pa ugao, i Enter. Desni klik ili Esc završava. Shift: slobodan ugao.',
    room: 'Pritisni i prevuci pravougaonik da nacrtaš sobu.',
    opening: 'Klikni na zid. Strana sa koje je miš određuje kuda se vrata otvaraju.',
    item: 'Klik postavlja element. R rotira, Shift+klik postavlja više komada, Esc odustaje.',
    stair: 'Klik postavlja stepenište (lepi se uz zid). R rotira pre postavljanja, Esc odustaje.',
    column: 'Klik postavlja stub (poravnava se sa zidovima, tremom i drugim stubovima). Shift+klik za više njih.',
    deck: 'Prevuci pravougaonik uz kuću. Ivice se lepe uz zidove.',
    roof: 'Prevuci pravougaonik gde treba krov. Ivice se lepe uz zidove i druge krovove. Esc odustaje.',
    surfaceRect: 'Pritisni i prevuci da nacrtaš površinu.',
    surfacePoly: 'Klikni tačku po tačku. Klik na prvu tačku ili Enter zatvara oblik.',
    plotPoly: 'Klikni uglove placa redom. Klik na prvu tačku ili Enter zatvara plac.',
    measure: 'Prevuci između dve tačke da izmeriš rastojanje.',
  };
  const HINTS_3D = {
    spolja: 'Prevuci da okrećeš, točkić za zum, desno dugme (ili Shift) za pomeranje.',
    maketa: 'Pogled odozgo bez krova. Prevuci da okrećeš, točkić za zum, desno dugme za pomeranje.',
    setnja: 'W A S D za kretanje, strelice levo/desno za okretanje, prevuci mišem da gledaš. Shift: brže.',
  };
  function status(pointer) {
    const hint = S.mode === '3d' ? HINTS_3D[V.settings.view] : S.tool === 'select' ? HINTS.select[S.mode] : HINTS[S.tool];
    if ($('#hint').textContent !== hint) $('#hint').textContent = hint;
    $('#coords').textContent = `x ${R.fmt(pointer.x / 100)}  y ${R.fmt(pointer.y / 100)} m`;
  }

  function renderBottom() {
    if (S.mode === 'predmer') {
      $('#toggles').replaceChildren();
      $('#coords').textContent = '';
      $('#hint').textContent = 'Količine se računaju iz crteža. Upiši cene u svojoj valuti.';
      return;
    }
    if (S.mode === '3d') {
      $('#toggles').replaceChildren();
      $('#coords').textContent = '';
      $('#hint').textContent = HINTS_3D[V.settings.view];
      return;
    }
    const toggle = (key, label) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: S.show[key], 'data-key': 'show-' + key, onchange: e => { S.show[key] = e.target.checked; E.redraw(); } }), label);
    const outdoor = E.outdoor();
    $('#toggles').replaceChildren(
      toggle('grid', 'Mreža'), toggle('dims', 'Kote'), toggle('labels', 'Nazivi'),
      ...(outdoor ? [toggle('roof', 'Krov')]
        : S.mode === 'krov' ? [toggle('under', 'Zidovi ispod')]
        : S.mode === 'zidovi' ? [toggle('wallDims', 'Mere zidova')]
        : S.mode === 'konstrukcija' ? [toggle('wallDims', 'Mere zidova')]
          : S.mode === 'grejanje' ? [toggle('wallDims', 'Mere zidova'), toggle('furniture', 'Nameštaj')]
            : S.mode === 'instalacije' ? [toggle('wallDims', 'Mere zidova'), toggle('furniture', 'Nameštaj'), toggle('struja', 'Struja'), toggle('voda', 'Voda')]
            : [toggle('wallDims', 'Mere zidova'), toggle('furniture', 'Nameštaj'), S.mode === 'enterijer' && PD.heat.used(P()) && toggle('heating', 'Grejanje')].filter(Boolean)),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: S.snap, onchange: e => { S.snap = e.target.checked; } }), 'Privlačenje'),
      h('label', { class: 'check' }, 'Korak', selectField('grid', null, S.grid, [[1, '1 cm'], [5, '5 cm'], [10, '10 cm'], [25, '25 cm'], [50, '50 cm']], v => { S.grid = +v; })),
    );
  }

  /* ---------- levi panel: alati i katalog ---------- */
  function toolButton(tool, label, icon, arg) {
    const on = S.tool === tool && (!arg || arg === ({ stair: S.stairType, column: S.columnShape }[tool] || S.openingType));
    return h('button', { class: 'tool' + (on ? ' on' : ''), 'data-tool': tool + (arg ? '-' + arg : ''), onclick: () => E.setTool(tool, arg) }, h('i', {}, icon), h('span', {}, label));
  }

  function thumb(id) {
    let c = thumbs.get(id);
    if (c) return c;
    const def = PD.ITEMS[id];
    c = h('canvas', { width: 128, height: 100 });
    const ctx = c.getContext('2d');
    const s = Math.min(116 / def.w, 88 / def.h);
    ctx.setTransform(s, 0, 0, s, 64, 50);
    PD.drawItem(ctx, { type: id, x: 0, y: 0, w: def.w, h: def.h, rot: 0 }, 1.6 / s);
    thumbs.set(id, c);
    return c;
  }

  function catalog(outside) {
    const list = h('div', { class: 'catalog' });
    const fill = () => {
      const q = catalogFilter.toLowerCase();
      /* stare ukrasne stepenice ostaju zbog ranijih projekata; prava stepeništa su u koraku „Raspored“ */
      const defs = Object.values(PD.ITEMS).filter(d => d.out === outside && d.id !== 'stepenice' && d.id !== 'spiralne' && (!q || d.name.toLowerCase().includes(q)));
      const cats = [...new Set(defs.map(d => d.cat))];
      list.replaceChildren(...cats.map(cat => h('details', { open: !closed.has(cat) || !!q, ontoggle: e => { if (!q) closed[e.target.open ? 'delete' : 'add'](cat); } }, h('summary', {}, cat),
        h('div', { class: 'cards' }, defs.filter(d => d.cat === cat).map(d =>
          h('button', { class: 'card' + (S.tool === 'item' && S.itemType === d.id ? ' on' : ''), 'data-item': d.id, draggable: 'true', title: `${d.name} (${d.w} × ${d.h} cm)`, onclick: () => E.setTool('item', d.id), ondragstart: e => e.dataTransfer.setData('text/planer-item', d.id) }, thumb(d.id), h('span', {}, d.name)))))));
      if (!defs.length) list.append(note('Nema takvog elementa. „Slobodan element“ možeš da preimenuješ dimenzijama po želji.'));
    };
    const search = h('input', { type: 'search', placeholder: 'Pretraži katalog…', value: catalogFilter, 'data-key': 'search', oninput: e => { catalogFilter = e.target.value; fill(); } });
    fill();
    return [search, list];
  }

  function floorBar() {
    const p = P();
    if (p.type !== 'kuca' && p.floors.length < 2) return null;
    const f = p.floors[S.floorIndex];
    const go = i => { S.floorIndex = i; S.selection = null; E.setTool('select'); renderAll(); };
    return h('section', {}, heading('Etaže'),
      h('div', { class: 'floors' }, p.floors.map((fl, i) => button(fl.name, () => go(i), i === S.floorIndex ? 'on' : ''))),
      field('Naziv', h('input', { type: 'text', value: f.name, 'data-key': 'floorName', onchange: e => { f.name = e.target.value.trim() || f.name; done(); } })),
      h('div', { class: 'row' },
        button('+ Sprat iznad', () => {
          M.addFloor();
          S.floorIndex = p.floors.length - 1; S.selection = null; done();
          toast('Dodat je sprat sa spoljnim zidovima etaže ispod.');
        }),
        p.floors.length > 1 && button('Obriši etažu', () => {
          if (!confirm(`Obrisati etažu „${f.name}“ sa svim zidovima i nameštajem?`)) return;
          p.floors.splice(S.floorIndex, 1);
          S.floorIndex = Math.max(0, S.floorIndex - 1); S.selection = null; done();
        }, 'danger')));
  }

  function addRoomByDims(w, d) {
    const f = E.floor(), b = P().build;
    /* kada se debljine računaju same, nova soba odmah dobija spoljne zidove, pa unutrašnje mere ostaju tačne */
    const t = b.auto ? PD.build.thickness(b.walls.spoljni) : S.wallT;
    let W = w * 100 + t;
    const D = d * 100 + t;
    let x, y;
    if (f.walls.length) {
      const box = G.bounds(f.walls.flatMap(q => [q.a, q.b]));
      x = box.x2; y = box.y1;
      /* zajednički zid može biti deblji od novog */
      const shared = f.walls.filter(q => Math.abs(q.a.x - x) < 1 && Math.abs(q.b.x - x) < 1);
      const inner = b.auto ? PD.build.thickness(b.walls.nosivi) : 0;
      if (shared.length) W = w * 100 + ((inner || Math.max(...shared.map(q => q.t))) + t) / 2;
      /* spoljni zid postaje unutrašnji i tanji: njegova osa se primiče da stara soba zadrži meru */
      if (b.auto && shared.length && shared.every(q => Math.max(q.a.y, q.b.y) <= y + D + 1)) {
        const thinner = (Math.max(...shared.map(q => q.t)) - inner) / 2;
        if (thinner > 0) {
          for (const q of f.walls) for (const end of ['a', 'b']) if (Math.abs(q[end].x - x) < 1) q[end] = { x: x - thinner, y: q[end].y };
          x -= thinner;
        }
      }
    } else {
      const c = $('#canvas');
      x = Math.round((c.width / 2 - S.view.ox) / S.view.scale - W / 2);
      y = Math.round((c.height / 2 - S.view.oy) / S.view.scale - D / 2);
    }
    M.addRectRoom(f, x, y, W, D, t);
    done(); E.fit();
    toast('Soba je dodata. Zidove možeš da prevlačiš alatom „Izbor“.');
  }

  function applyStyle(id) {
    const st = PD.STYLES[id], f = E.floor();
    for (const room of M.analysis(f).rooms) {
      const meta = M.roomMeta(f, room);
      const wet = ['kupatilo', 'toalet'].includes(meta.type), hall = ['hodnik', 'kuhinja'].includes(meta.type);
      if (!['terasa', 'garaza', 'ostava'].includes(meta.type)) {
        meta.floor = wet ? st.wet : hall ? st.hall : st.dry;
        meta.floorColor = '';
        PD.decor.setRoom(meta, { f: 'boja', c: wet ? '#ffffff' : st.wall });
      }
    }
    for (const it of f.items) {
      const d = PD.ITEMS[it.type].draw;
      if (['sofa', 'corner'].includes(d)) it.color = st.furniture.sofa;
      else if (d === 'bed') it.color = st.furniture.bed;
      else if (['table', 'dining', 'roundDining', 'cabinet', 'wardrobe', 'tv', 'shelf', 'desk', 'chair'].includes(d)) it.color = st.furniture.wood;
    }
    done();
    toast(`Primenjen stil „${st.name}“ na ovu etažu. Ctrl+Z vraća prethodno.`);
  }

  function renderLeft() {
    const el = $('#left'), scroll = el.scrollTop;
    const tools = [toolButton('select', 'Izbor (V)', '➤')];
    const parts = [];
    if (S.mode === '3d') {
      parts.push(...view3dControls());
    } else if (S.mode === 'krov') {
      tools.push(toolButton('roof', 'Deo krova (K)', '⌂'), toolButton('measure', 'Merenje (M)', '↔'));
      parts.push(...PD.roofui.left(tools));
    } else if (S.mode === 'plac') {
      tools.push(toolButton('plotPoly', 'Nacrtaj plac', '⬠'), toolButton('measure', 'Merenje (M)', '↔'));
      parts.push(h('section', {}, heading('Alati'), h('div', { class: 'tools' }, tools)),
        h('section', {}, heading('Kako se radi'),
          note('1. Podesi oblik i dimenzije placa (desni panel) ili ga nacrtaj tačku po tačku.'),
          note('2. Označi koja ivica je ka ulici.'),
          note('3. Prevuci kuću na željeno mesto, pa pređi na „Raspored“.'),
          note('4. Zemljište ispred placa dodaj dugmetom u desnom panelu.')));
    } else if (S.mode === 'raspored') {
      tools.push(toolButton('wall', 'Zid (Z)', '╱'), toolButton('room', 'Soba (S)', '▭'), toolButton('measure', 'Merenje (M)', '↔'));
      const wInput = h('input', { type: 'text', inputmode: 'decimal', value: roomSize.w, 'data-key': 'newW', oninput: e => { roomSize.w = e.target.value; } });
      const dInput = h('input', { type: 'text', inputmode: 'decimal', value: roomSize.h, 'data-key': 'newH', oninput: e => { roomSize.h = e.target.value; } });
      parts.push(floorBar(),
        h('section', {}, heading('Zidovi i sobe'), h('div', { class: 'tools' }, tools),
          P().build.auto ? note('Debljine se postavljaju same: spoljni zidovi prema bloku i izolaciji, unutrašnji prema vrsti (korak „Zidovi“).')
            : selectField('wallT', 'Debljina novog zida', S.wallT, [[7, '7 cm - lagani'], [12, '12 cm - pregradni'], [20, '20 cm - noseći'], [25, '25 cm - spoljni'], [38, '38 cm - spoljni sa izolacijom']], v => { S.wallT = +v; })),
        h('section', {}, heading('Stepenište'),
          h('div', { class: 'tools' }, Object.entries(PD.stairs.TYPES).map(([id, t]) => toolButton('stair', t.short, t.icon, id))),
          note('Postavlja se na donjoj etaži i vodi na etažu iznad. Otvor u ploči pravi se sam. R okreće pre postavljanja.')),
        porchTools(),
        h('section', {}, heading('Soba po dimenzijama'),
          h('div', { class: 'row dims' }, field('Širina (m)', wInput), field('Dužina (m)', dInput)),
          button('Dodaj sobu', () => {
            const w = num(wInput.value), d = num(dInput.value);
            if (!(w >= 0.5 && d >= 0.5 && w <= 100 && d <= 100)) return toast('Unesi dimenzije između 0,5 i 100 m.');
            addRoomByDims(w, d);
          }, 'primary wide'),
          note('Mere su unutrašnje (od zida do zida).')),
        h('section', {}, heading('Vrata i prozori'), h('div', { class: 'tools' },
          Object.entries(PD.OPENINGS).map(([id, o]) => toolButton('opening', o.name, ICONS[id], id)))));
    } else if (S.mode === 'instalacije') {
      tools.push(toolButton('measure', 'Merenje (M)', '↔'));
      parts.push(...PD.planui.installLeft(tools));
    } else if (S.mode === 'predmer') {
      parts.push(...PD.planui.costsLeft());
    } else if (S.mode === 'zidovi' || S.mode === 'grejanje' || S.mode === 'konstrukcija') {
      tools.push(toolButton('measure', 'Merenje (M)', '↔'));
      parts.push(...(S.mode === 'zidovi' ? PD.panels.wallsLeft(tools) : S.mode === 'konstrukcija' ? PD.panels.frameLeft(tools) : PD.panels.heatingLeft(tools)));
    } else if (S.mode === 'enterijer') {
      tools.push(toolButton('measure', 'Merenje (M)', '↔'));
      parts.push(floorBar(),
        h('section', {}, heading('Alati'), h('div', { class: 'tools' }, tools)),
        h('section', {}, heading('Stil cele etaže'),
          h('div', { class: 'styles' }, Object.entries(PD.STYLES).map(([id, s]) =>
            h('button', { onclick: () => applyStyle(id), 'data-style': id }, h('i', { style: `background:linear-gradient(135deg, ${s.wall} 0 50%, ${PD.FLOORS[s.dry].color} 50%)` }), s.name)))),
        h('section', {}, heading('Nameštaj i oprema'), catalog(false)));
    } else {
      tools.push(toolButton('measure', 'Merenje (M)', '↔'));
      parts.push(h('section', {}, heading('Alati'), h('div', { class: 'tools' }, tools)),
        h('section', {}, heading('Površine'),
          h('div', { class: 'seg' }, [['surfaceRect', 'Pravougaonik'], ['surfacePoly', 'Slobodan oblik']].map(([id, name]) =>
            button(name, () => { surfaceShape = id; if (S.tool.startsWith('surface')) E.setTool(id); else renderLeft(); }, surfaceShape === id ? 'on' : ''))),
          h('div', { class: 'swatches named' }, Object.entries(PD.SURFACES).map(([id, s]) =>
            h('button', { class: S.tool.startsWith('surface') && S.surfaceType === id ? 'on' : '', 'data-surface': id, onclick: () => E.setTool(surfaceShape, id) }, h('i', { style: 'background:' + s.color }), s.name)))),
        h('section', {}, heading('Elementi dvorišta'), catalog(true)));
    }
    el.replaceChildren(...parts.flat(Infinity).filter(Boolean));
    el.scrollTop = scroll;
  }

  /* ---------- traka za dužinu i ugao zida koji se crta ---------- */
  function wallbar() {
    const bar = $('#wallbar'), D = S.draw, t = D.info;
    const on = S.mode === 'raspored' && E.drawing();
    bar.hidden = !on;
    if (!on) { for (const input of bar.querySelectorAll('input')) { input.value = ''; if (document.activeElement === input) input.blur(); } return; }
    const fill = (id, field, live) => {
      const input = $(id);
      if (input.value !== D[field]) input.value = D[field];
      input.placeholder = live;
      input.parentElement.classList.toggle('on', D.field === field);
    };
    fill('#wbLen', 'len', t ? show(t.len / 100) : '');
    fill('#wbAng', 'angle', t ? show(t.deg, 1) : '');
    $('#wbRef').textContent = t ? `prema: ${t.ref.name}` + (t.refs.length > 1 ? ' ⇄' : '') : '';
    $('#wbRef').disabled = !t || t.refs.length < 2;
    $('#wbSide').disabled = !t || !t.ref.wall || D.angle === '';
  }
  function initWallbar() {
    for (const [id, field] of [['#wbLen', 'len'], ['#wbAng', 'angle']]) {
      const input = $(id);
      input.addEventListener('input', () => E.setDraw(field, input.value));
      input.addEventListener('focus', () => { S.draw.field = field; wallbar(); });
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); S.draw.len !== '' || S.draw.angle !== '' ? E.commitDraw() : E.finishChain(); }
        if (e.key === 'Escape') { e.preventDefault(); E.finishChain(); }
      });
    }
    const press = (id, run) => { $(id).onclick = e => { e.currentTarget.blur(); run(); }; };
    press('#wbRef', E.cycleReference);
    press('#wbSide', E.flipSide);
    press('#wbGo', () => E.commitDraw());
  }

  /* ---------- desni panel: osobine ---------- */
  function setEdge(points, i, len) {
    const n = points.length, a = points[i], b = points[(i + 1) % n], c = points[(i + 2) % n];
    const L = G.dist(a, b) || 1, ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, d = len - L;
    const square = n > 3 && Math.abs((c.x - b.x) * ux + (c.y - b.y) * uy) < 2;
    b.x += ux * d; b.y += uy * d;
    if (square) { c.x += ux * d; c.y += uy * d; }
    done();
  }
  const setPlotEdge = (points, i, len) => PD.panels.keepFront(() => setEdge(points, i, len));

  const edgeList = (points, extra, set = setEdge) => points.map((a, i) =>
    h('div', { class: 'edge' }, numField('edge' + i, `Ivica ${i + 1}`, G.dist(a, points[(i + 1) % points.length]) / 100, 'm', v => set(points, i, v * 100), 0.2), extra && extra(i)));

  function plotPanel() {
    const p = P(), plot = p.plot;
    const b = plot ? G.bounds(plot.points) : { x1: -500, y1: -500, w: 2000, h: 3000 };
    const size = { w: b.w / 100, h: b.h / 100 };
    const rebuild = () => {
      const house = p.floors[0].walls.length ? G.bounds(p.floors[0].walls.flatMap(w => [w.a, w.b])) : null;
      const x = plot ? b.x1 : house ? house.x1 + house.w / 2 - size.w * 50 : 0;
      const y = plot ? b.y1 : house ? house.y1 + house.h / 2 - size.h * 50 : 0;
      PD.panels.keepFront(() => { p.plot = { points: M.rectPoints(Math.round(x), Math.round(y), size.w * 100, size.h * 100), street: plot ? Math.min(plot.street, 3) : 2 }; });
      p.fence.skip = [];
      S.selection = null; done(); E.fit();
    };
    const sizes = h('div', { class: 'row dims' },
      numField('plotW', 'Širina', size.w, 'm', v => { size.w = v; }, 2),
      numField('plotH', 'Dubina', size.h, 'm', v => { size.h = v; }, 2));
    const out = [heading('Plac')];
    if (plot) {
      const total = Math.abs(G.area(plot.points));
      const built = M.analysis(p.floors[0]).footprint;
      out.push(stat('Površina', R.m2(total)), stat('Obim', R.m(G.perimeter(plot.points))), stat('Pod kućom', R.m2(built)), stat('Zauzetost', R.fmt(built / total * 100, 1) + ' %'), stat('Slobodno', R.m2(Math.max(0, total - built))));
    } else out.push(note('Plac još nije zadat.'));
    out.push(heading(plot ? 'Zameni pravougaonim placem' : 'Pravougaoni plac'), sizes, button('Postavi pravougaonik', () => setTimeout(rebuild, 0), 'wide'));
    if (plot) {
      out.push(heading('Dužine ivica'), note('Ulica: označi ivicu koja izlazi na ulicu.'),
        ...edgeList(plot.points, i => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: plot.street === i, 'data-key': 'street' + i, onchange: e => { PD.panels.keepFront(() => { plot.street = e.target.checked ? i : -1; }); if (plot.street < 0) p.front = null; done(); } }), 'ulica'), setPlotEdge));
      const sel = S.selection;
      if (sel && sel.kind === 'plot' && sel.vertex != null) out.push(button(`Obriši izabranu tačku (${sel.vertex + 1})`, E.remove, 'danger wide'));
    }
    return out;
  }

  function overview() {
    const p = P(), out = [];
    out.push(heading(p.type === 'stan' ? 'Stan' : 'Kuća'));
    const facing = ((180 - p.north) % 360 + 360) % 360;
    const options = DIR_NAMES.map((n, i) => [i * 45, n]);
    if (facing % 45) options.push([facing, `Ugao ${Math.round(facing)}°`]);
    out.push(selectField('facing', 'Donja strana crteža gleda na', facing, options, v => { p.north = (540 - +v) % 360; done(); }),
      numField('north', 'Sever (ugao na crtežu)', p.north, '°', v => { p.north = v % 360; done(); }, 0));
    const f = E.floor(), an = M.analysis(f);
    const total = an.rooms.reduce((s, r) => s + r.area, 0);
    if (!E.outdoor()) {
      out.push(heading(p.type === 'stan' ? 'Prostorije' : `Prostorije - ${f.name}`), stat('Neto površina', R.m2(total)), stat('Bruto (sa zidovima)', R.m2(an.footprint)));
      if (an.rooms.length) {
        out.push(h('div', { class: 'rooms' }, an.rooms.map(r => h('button', { onclick: () => E.select({ kind: 'room', obj: r }) }, h('span', {}, r.meta ? r.meta.name : 'Soba'), h('b', {}, R.m2(r.area))))));
      } else out.push(note('Još nema zatvorenih prostorija. Nacrtaj sobu alatom „Soba“ ili „Zid“.'));
      if (p.floors.length > 1) out.push(stat('Neto, sve etaže', R.m2(p.floors.reduce((s, fl) => s + M.analysis(fl).rooms.reduce((q, r) => q + r.area, 0), 0))));
    }
    return out;
  }

  function itemPanel(it) {
    const def = PD.ITEMS[it.type];
    const list = S.mode === 'dvoriste' ? P().yard.items : E.floor().items;
    const reorder = front => { list.splice(list.indexOf(it), 1); front ? list.push(it) : list.unshift(it); done(); };
    const oldStairs = (it.type === 'stepenice' || it.type === 'spiralne') && S.mode === 'enterijer';
    return [heading(def.name),
      oldStairs && h('div', {}, note('Ovo je samo ukras i ne povezuje etaže.'), button('Pretvori u stepenište koje vodi na sprat', () => toStairs(it), 'primary wide')),
      numField('itemW', 'Širina', it.w, 'cm', v => { it.w = v; done(); }, 5),
      numField('itemH', 'Dubina', it.h, 'cm', v => { it.h = v; done(); }, 5),
      numField('itemR', 'Rotacija', it.rot, '°', v => { it.rot = v % 360; done(); }, -360),
      numField('itemHH', 'Visina (3D)', it.hh || def.h3, 'cm', v => { it.hh = v; done(); }, 1),
      numField('itemZ', 'Od poda (3D)', it.z != null ? it.z : def.ceil ? P().house.wallH - (it.hh || def.h3) : def.z, 'cm', v => { it.z = v; done(); }, 0),
      field('Boja', colorInput('itemColor', it.color, v => { it.color = v; done(); })),
      field('Natpis na planu', h('input', { type: 'text', value: it.name || '', maxlength: 60, placeholder: 'nije obavezno', 'data-key': 'itemName', onchange: e => { const v = e.target.value.trim(); if (v) it.name = v; else delete it.name; done(); } })),
      h('div', { class: 'row' }, button('↻ 90°', () => E.rotate(90)), button('Ogledalo', () => { it.flip = !it.flip; done(); })),
      h('div', { class: 'row' }, button('Napred', () => reorder(true)), button('Nazad', () => reorder(false))),
      h('div', { class: 'row' }, button('Dupliraj', () => E.duplicate()), button('Obriši', E.remove, 'danger')),
      note('Kvadratić na uglu menja veličinu, kružić iznad rotira. Alt isključuje prislanjanje uz zid.')];
  }


  /* ---------- stepenište ---------- */
  function toStairs(it) {
    const f = E.floor(), index = S.floorIndex;
    if (index + 1 >= P().floors.length) {
      if (!confirm(`Iznad etaže „${f.name}“ nema druge etaže. Dodati je?`)) return;
      M.addFloor();
    }
    const spiral = it.type === 'spiralne';
    const s = PD.stairs.create(spiral ? 'zavojna' : 'prava', it.x, it.y, it.rot);
    s.w = Math.max(50, Math.min(300, spiral ? it.w / 2 - 10 : it.w));
    f.items.splice(f.items.indexOf(it), 1);
    (f.stairs || (f.stairs = [])).push(s);
    S.selection = null;
    M.commit({ keep: 'edit' });
    setMode('raspored');
    E.select({ kind: 'stair', obj: s, floor: index });
  }
  function stairPanel(sel) {
    const s = sel.obj, i = sel.floor, p = P(), ST = PD.stairs;
    const lower = p.floors[i], upper = p.floors[i + 1];
    const geo = ST.geometry(p, s), c = ST.comfort(geo), walls = ST.blocked(p, i, s);
    const change = patch => { ST.reshape(p, i, s, patch); done(); };
    const goTo = k => { S.floorIndex = k; renderAll(); E.redraw(); };
    const other = upper && (S.floorIndex === i ? i + 1 : i);
    return [heading('Stepenište'),
      upper ? stat('Povezuje', `${lower.name} → ${upper.name}`) : note('Iznad ove etaže nema druge. Dodaj etažu ili obriši stepenište.'),
      !upper && button('+ Dodaj etažu iznad', () => { M.addFloor(); done(); }, 'primary wide'),
      selectField('stType', 'Oblik', s.type, Object.entries(ST.TYPES).map(([id, t]) => [id, t.name]), v => change({ type: v, w: ST.TYPES[v].w })),
      numField('stW', 'Širina kraka', s.w, 'cm', v => change({ w: Math.min(300, v) }), 50),
      numField('stGoing', s.type === 'zavojna' ? 'Gazište (najviše, po liniji hoda)' : 'Gazište (dubina stepenika)', s.going, 'cm', v => change({ going: Math.min(45, v) }), 18),
      numField('stN', 'Broj visina (stepenika)', geo.n, 'kom', v => change({ n: Math.min(60, Math.round(v)) }), 3),
      s.n ? button('Broj stepenika računaj sam', () => change({ n: 0 }), 'wide') : null,
      stat('Visina od poda do poda', `${R.fmt(geo.H, 0)} cm`),
      stat('Visina stepenika', `${R.fmt(geo.r, 1)} cm`),
      stat('Gazište', `${R.fmt(geo.g, 1)} cm`),
      stat('Osnova', `${R.fmt(geo.size.w / 100)} × ${R.fmt(geo.size.h / 100)} m`),
      h('p', { class: 'note ' + (c.ok ? 'good' : 'warn'), 'data-comfort': c.ok ? 'ok' : 'warn' },
        c.spiral ? (c.ok ? '✓ Uobičajene mere za zavojne stepenice (strmije su i uže od pravih).' : `⚠ Mere: ${c.text}.`)
          : c.ok ? `✓ Udobne mere (2 × visina + gazište = ${R.fmt(c.sum, 0)} cm).` : `⚠ Mere: ${c.text} (2 × visina + gazište = ${R.fmt(c.sum, 0)} cm, preporuka oko 63).`),
      walls.length ? h('p', { class: 'note warn', 'data-blocked': true }, `⚠ Preko stepeništa prolazi zid na etaži: ${walls.join(', ')}.`) : null,
      numField('stR', 'Rotacija', s.rot, '°', v => change({ rot: v % 360 }), -360),
      h('div', { class: 'row' }, button('↻ 90°', () => E.rotate(90)), s.type !== 'prava' && button('Zaokret na drugu stranu', () => change({ mirror: !s.mirror }))),
      h('label', { class: 'check block' }, h('input', { type: 'checkbox', checked: s.rail, 'data-key': 'stRail', onchange: e => change({ rail: e.target.checked }) }), 'Ograda (uza zid se ne crta)'),
      field('Boja gazišta', colorInput('stColor', s.color, v => change({ color: v }))),
      upper && button(`Prikaži etažu „${p.floors[other].name}“`, () => goTo(other), 'wide'),
      button('Obriši stepenište', E.remove, 'danger wide'),
      note('Prevuci stepenište mišem da ga pomeriš (Alt isključuje lepljenje uz zid), a kružić iznad ga rotira.')];
  }

  /* Izmena dužine ili ugla izabranog zida: menja se samo taj zid, ostalo stoji. */
  function editWall(run) {
    const res = run({ anchor: S.wallEdit.anchor, follow: S.wallEdit.follow });
    M.commit({ keep: 'move' });
    if (res.detached) toast('Pomeren je samo ovaj zid, pa se njegov kraj odvojio od susednog. Susedni zidovi su ostali na mestu.');
    else if (res.squeezed) toast('Vrata ili prozor na ovom zidu su pomereni da bi stali na novu dužinu.');
  }
  function wallPanel(w) {
    const f = E.floor(), edit = S.wallEdit, W = PD.walls;
    const info = W.angleInfo(f, w, edit.anchor, edit.refKey);
    const joined = W.touching(f, w[info.moving], w).length > 0;
    const redo = patch => { Object.assign(edit, patch); renderAll(); };
    const turn = (deg, side) => editWall(o => W.setAngle(f, w, info.ref, deg, side, o));
    return [heading('Zid'),
      numField('wallL', 'Dužina (osa)', G.dist(w.a, w.b) / 100, 'm', v => editWall(o => W.setLength(f, w, v * 100, o)), 0.1),
      h('div', { class: 'field' }, h('span', {}, 'Kraj koji ostaje na mestu'),
        h('div', { class: 'seg' }, ['a', 'b'].sort((p, q) => w[p].x + w[p].y - w[q].x - w[q].y).map(end =>
          h('button', { type: 'button', class: info.fixed === end ? 'on' : '', 'data-anchor': end, onclick: () => redo({ anchor: end, refKey: null }) }, W.endName(w, end))))),
      info.refs.length > 1 && selectField('wallRef', 'Ugao se meri od', info.ref.key, info.refs.map(r => [r.key, r.name]), v => redo({ refKey: v })),
      numField('wallAng', info.ref.wall ? 'Ugao prema prethodnom zidu' : 'Ugao prema vodoravnoj liniji', Math.round(info.deg * 10) / 10, '°', v => {
        if (v > 360) { toast('Ugao je između 0 i 360°.'); return renderAll(); }
        turn(v, info.side);
      }, 0),
      info.ref.wall && h('div', { class: 'row' }, button('90°', () => turn(90, info.side)), button('135°', () => turn(135, info.side)), button('180°', () => turn(180, info.side)), button('⇅', () => turn(info.deg, -info.side), '', 'Prebaci zid na drugu stranu')),
      joined && h('label', { class: 'check block wrap' }, h('input', { type: 'checkbox', checked: edit.follow, 'data-key': 'wallFollow', onchange: e => redo({ follow: e.target.checked }) }), 'Povuci i zidove spojene na pokretni kraj'),
      note(edit.follow && joined ? 'Spojeni zidovi se pomeraju zajedno sa krajem, pa se menjaju i mere susednih soba.' : 'Menja se samo ovaj zid, od kraja označenog sa „fiksno“. Ostali zidovi i sobe ostaju kako jesu.'),
      P().build.auto ? h('div', {}, stat('Debljina', PD.build.cm(w.t) + ' cm'), button('Izolacija i sastav zida', () => { const keep = S.selection; setMode('zidovi'); E.select(keep); }, 'wide'))
        : numField('wallTh', 'Debljina', w.t, 'cm', v => { w.t = Math.min(100, v); done(); }, 3),
      button('Obriši zid', E.remove, 'danger wide'),
      note('Prevlačenje kružića menja ugao i dužinu mišem i povlači spojene zidove; drži Alt da pomeriš samo ovaj.')];
  }

  function openingPanel(o) {
    const f = E.floor(), w = f.walls.find(x => x.id === o.wall), L = G.dist(w.a, w.b);
    const clamp = () => { M.clampOpenings(f); done(); };
    return [heading(PD.OPENINGS[o.type].name),
      selectField('opType', 'Vrsta', o.type, Object.entries(PD.OPENINGS).map(([id, d]) => [id, d.name]), v => { o.type = v; delete o.sill; delete o.hgt; done(); }),
      numField('opW', 'Širina', o.w, 'cm', v => { o.w = v; clamp(); }, 30),
      numField('opA', 'Od početka zida', (o.pos - o.w / 2) / 100, 'm', v => { o.pos = v * 100 + o.w / 2; clamp(); }, 0),
      numField('opB', 'Od kraja zida', (L - o.pos - o.w / 2) / 100, 'm', v => { o.pos = L - v * 100 - o.w / 2; clamp(); }, 0),
      numField('opHgt', 'Visina otvora', o.hgt != null ? o.hgt : PD.OPENINGS[o.type].hgt, 'cm', v => { o.hgt = v; done(); }, 20),
      numField('opSill', 'Od poda (parapet)', o.sill != null ? o.sill : PD.OPENINGS[o.type].sill, 'cm', v => { o.sill = v; done(); }, 0),
      P().type === 'kuca' && (o.span || PD.walls.matchOn(P(), E.state.floorIndex, o, E.state.floorIndex + 1) || PD.walls.matchOn(P(), E.state.floorIndex, o, E.state.floorIndex - 1)) &&
        h('label', { class: 'check block wrap' }, h('input', { type: 'checkbox', checked: !!o.span, 'data-key': 'opSpan', onchange: e => { if (e.target.checked) { o.span = true; o.ext = o.ext != null ? o.ext : 150; } else { delete o.span; delete o.ext; } done(); } }), 'Prozor preko dva sprata (nastavlja se u zid na spratu iznad ili ispod)'),
      o.span && PD.walls.spanDir(P(), E.state.floorIndex, o) ? numField('opExt', 'Zalazi u drugi sprat', o.ext != null ? o.ext : 150, 'cm', v => { o.ext = Math.min(250, v); done(); }, 20) : null,
      o.span && PD.walls.spanDir(P(), E.state.floorIndex, o) ? numField('opDepth', 'Bez ploče ispred prozora (svetlarnik)', o.depth != null ? o.depth : 120, 'cm', v => { o.depth = Math.min(400, v); done(); }, 0) : null,
      h('div', { class: 'row' }, button('Šarke: druga strana', () => { o.hinge = !o.hinge; done(); }), button('Otvaranje: druga strana', () => { o.side = !o.side; done(); })),
      button('Obriši', E.remove, 'danger wide')];
  }

  function roomPanel(room) {
    const f = E.floor();
    const meta = room.meta || { name: 'Soba', type: 'ostalo', floor: 'bez', floorColor: '', wallColor: '' };
    const change = patch => { Object.assign(M.roomMeta(f, room), patch); done(); };
    const sides = R.windowSides(P(), f, room);
    const defaultName = Object.values(PD.ROOM_TYPES).some(t => t[0] === meta.name);
    return [heading('Prostorija'),
      field('Naziv', h('input', { type: 'text', value: meta.name, 'data-key': 'roomName', maxlength: 60, onchange: e => change({ name: e.target.value.trim() || 'Soba' }) })),
      selectField('roomType', 'Namena', meta.type, Object.entries(PD.ROOM_TYPES).map(([id, t]) => [id, t[0]]), v => change({ type: v, floor: PD.ROOM_TYPES[v][1], floorColor: '', name: defaultName ? PD.ROOM_TYPES[v][0] : meta.name })),
      stat('Površina', R.m2(room.area)), stat('Obim', R.m(G.perimeter(room.poly))), stat('Prozori gledaju', sides.length ? sides.join(', ') : 'nema prozora'),
      S.mode === 'raspored' && h('div', {},
        note('Prevuci sobu mišem da je premestiš zajedno sa nameštajem.'),
        h('div', { class: 'row' }, button('↻ Rotiraj 90°', () => E.roomAction('rotate')), button('Dupliraj', () => E.roomAction('duplicate'))),
        button('Obriši sobu', () => E.roomAction('remove'), 'danger wide', 'Briše zidove koje ne deli sa drugim sobama i nameštaj u njoj')),
      ...(S.mode === 'enterijer' ? PD.paint.roomSections(room) : [note('Pod, boje zidova i plafon biraš u koraku „Enterijer“ ili klikom u 3D prikazu.')])];
  }

  function surfacePanel(s) {
    const sel = S.selection;
    return [heading('Površina u dvorištu'),
      selectField('surfType', 'Vrsta', s.type, Object.entries(PD.SURFACES).map(([id, d]) => [id, d.name]), v => { s.type = v; done(); }),
      stat('Površina', R.m2(Math.abs(G.area(s.points)))), stat('Obim', R.m(G.perimeter(s.points))),
      heading('Dužine ivica'), ...edgeList(s.points),
      h('div', { class: 'row' },
        button('Dupliraj', () => E.duplicate()),
        button('Na vrh', () => { const l = P().yard.surfaces; l.splice(l.indexOf(s), 1); l.push(s); done(); })),
      sel.vertex != null && s.points.length > 3 && button('Obriši izabranu tačku', E.remove, 'danger wide'),
      button('Obriši površinu', () => { sel.vertex = null; E.remove(); }, 'danger wide')];
  }

  function housePanel() {
    const an = M.analysis(P().floors[0]);
    return [heading('Kuća na placu'), stat('Osnova', R.m2(an.footprint)), stat('Etaža', String(P().floors.length)),
      note('Prevuci kuću mišem ili je pomeraj strelicama (Shift = po 10 cm).'),
      button('Rotiraj kuću za 90°', E.rotateHouse, 'wide')];
  }

  /* ---------- krov, fasada, ograda ---------- */
  const housePanelExterior = () => PD.extui.panel();

  function fencePanel() {
    const p = P(), fence = p.fence;
    if (p.type !== 'kuca') return [];
    const change = patch => { Object.assign(fence, patch); done(); };
    const out = [heading('Ograda'), selectField('fenceType', 'Vrsta', fence.type, Object.entries(X.FENCES), v => change({ type: v, color: '' }))];
    if (fence.type === 'nema') return out;
    if (!p.plot) return [...out, note('Prvo zadaj plac.')];
    out.push(numField('fenceH', 'Visina', fence.h, 'cm', v => change({ h: Math.min(400, v) }), 40),
      field('Boja', colorInput('fenceColor', X.fenceColor(fence), v => change({ color: v }))),
      note('Strane sa ogradom (redni brojevi ivica kao u koraku „Plac“):'),
      h('div', { class: 'sides' }, p.plot.points.map((a, i) => h('label', { class: 'check', title: R.m(G.dist(a, p.plot.points[(i + 1) % p.plot.points.length])) },
        h('input', { type: 'checkbox', checked: !fence.skip.includes(i), 'data-key': 'side' + i, onchange: e => change({ skip: e.target.checked ? fence.skip.filter(j => j !== i) : [...fence.skip, i] }) }),
        `${i + 1}${p.plot.street === i ? ' (ulica)' : ''}`))),
      note('Gde postaviš kapiju iz kataloga, ograda se sama prekida.'));
    return out;
  }

  /* ---------- 3D ---------- */
  function view3dControls() {
    const p = P(), st = V.settings;
    const set = patch => { V.set(patch); renderAll(); };
    const toggle = (key, label) => h('label', { class: 'check block' }, h('input', { type: 'checkbox', checked: st[key], 'data-key': '3d-' + key, onchange: e => set({ [key]: e.target.checked }) }), label);
    const clock = h('b', {}, `${st.hour}h`);
    return [
      ...PD.paint.brushSections(),
      h('section', {}, heading('Pogled'),
        h('div', { class: 'views' }, [['spolja', '🏡', p.type === 'stan' ? 'Ceo stan' : 'Spolja'], ['maketa', '🧩', 'Maketa odozgo'], ['setnja', '🚶', 'Šetnja']].map(([id, icon, label]) =>
          h('button', { class: st.view === id ? 'on' : '', 'data-view': id, onclick: () => set({ view: id }) }, h('i', {}, icon), label)))),
      p.floors.length > 1 && st.view !== 'spolja' && h('section', {}, heading('Etaža'),
        h('div', { class: 'floors' }, p.floors.map((f, i) => button(f.name, () => { S.floorIndex = i; V.setFloor(); renderAll(); }, i === S.floorIndex ? 'on' : '')))),
      h('section', {}, heading('Prikaz'),
        st.view === 'maketa' && toggle('cut', 'Spušteni zidovi'),
        st.view !== 'setnja' && toggle('open', 'Otvorena vrata'),
        st.view !== 'maketa' && p.type === 'kuca' && toggle('roof', 'Krov'),
        toggle('furniture', 'Nameštaj i dvorište'),
        st.view !== 'maketa' && p.type === 'kuca' && toggle('around', 'Drveće u okolini'),
        st.view !== 'setnja' && toggle('shadows', 'Senke')),
      h('section', {}, heading('Doba dana'),
        h('label', { class: 'slider' }, h('input', { type: 'range', min: 6, max: 19, step: 1, value: st.hour, 'data-key': 'hour', oninput: e => { clock.textContent = `${e.target.value}h`; V.set({ hour: +e.target.value }); } }), clock),
        note('Položaj sunca prati orijentaciju objekta. Prikaz je orijentacioni.')),
      h('section', {}, button('Uklopi prikaz', V.fit, 'wide'), button('Sačuvaj sliku (PNG)', () => PD.io.exportPNG(), 'wide'),
        note('Izmene rasporeda i nameštaja rade se u 2D koracima, a 3D se sam osvežava.')),
    ].filter(Boolean);
  }

  /* ---------- stubovi, trem i terase ---------- */
  function porchTools() {
    const PO = PD.porch, porch = PO.isPorch(P(), S.floorIndex);
    return h('section', {}, heading(porch ? 'Stubovi, trem i terasa' : 'Stubovi i terasa'),
      h('div', { class: 'tools' },
        Object.entries(PO.SHAPES).map(([id, s]) => toolButton('column', `Stub: ${s.short.toLowerCase()}`, s.icon, id)),
        toolButton('deck', porch ? 'Nacrtaj trem' : 'Nacrtaj terasu', '▤')),
      note(porch ? 'Trem nacrtaj prevlačenjem uz kuću, pa desno dodaj terasu iznad, stubove ili krov.'
        : P().type === 'kuca' ? 'Terasu nacrtaj prevlačenjem uz zid, pa desno postavi stubove koji je nose.' : 'Terasu nacrtaj prevlačenjem uz spoljni zid.'));
  }

  function columnPanel(sel) {
    const s = sel.obj, i = sel.floor, PO = PD.porch;
    /* sledeći stubovi dobijaju isti izgled */
    const change = patch => {
      Object.assign(s, patch);
      if (s.shape === 'okrugli') s.d = s.w;
      S.columnStyle = { shape: s.shape, style: PO.copyStyle(s) };
      S.columnShape = s.shape;
      done();
    };
    const total = P().floors.reduce((n, f, k) => n + PO.columns(P(), k).length, 0);
    return [heading('Stub'),
      selectField('colShape', 'Oblik', s.shape, Object.entries(PO.SHAPES).map(([id, v]) => [id, v.name]), v => change({ shape: v, w: Math.round(s.w) })),
      numField('colW', s.shape === 'okrugli' ? 'Prečnik' : 'Širina', s.w, 'cm', v => change({ w: Math.max(5, Math.min(150, v)) }), 5),
      s.shape !== 'okrugli' && numField('colD', 'Dubina', s.d, 'cm', v => change({ d: Math.max(5, Math.min(150, v)) }), 5),
      numField('colH', 'Visina', PO.columnHeight(P(), i, s), 'cm', v => change({ h: Math.min(1500, v) }), 20),
      s.h ? button('Visinu računaj sam (do ploče iznad)', () => change({ h: 0 }), 'wide') : note('Visina se računa sama: do ploče ili nadstrešnice iznad.'),
      selectField('colMat', 'Materijal', s.mat, Object.entries(PO.MATERIALS).map(([id, v]) => [id, v.name]), v => change({ mat: v, color: PO.MATERIALS[v].color })),
      field('Boja', colorInput('colColor', s.color, v => change({ color: v }))),
      h('label', { class: 'check block' }, h('input', { type: 'checkbox', checked: s.trim, 'data-key': 'colTrim', onchange: e => change({ trim: e.target.checked }) }), 'Stopa i kapitel'),
      s.shape !== 'okrugli' && numField('colR', 'Rotacija', s.rot, '°', v => { s.rot = v % 360; done(); }, -360),
      total > 1 && button('Isti izgled za sve stubove', () => {
        for (const f of P().floors) for (const q of f.columns || []) Object.assign(q, { shape: s.shape, w: s.w, d: s.d, mat: s.mat, color: s.color, trim: s.trim });
        done();
      }, 'wide'),
      h('div', { class: 'row' }, button('Dupliraj', () => E.duplicate()), button('Obriši', E.remove, 'danger')),
      note('Prevuci stub mišem da ga pomeriš (Alt isključuje poravnavanje), strelice pomeraju po 1 cm.')];
  }

  function deckPanel(sel) {
    const d = sel.obj, i = sel.floor, p = P(), PO = PD.porch;
    const porch = PO.isPorch(p, i), house = p.type === 'kuca', floor = p.floors[i];
    const pair = PO.partner(p, i, d), above = PO.covered(p, i, d);
    const change = patch => { PO.change(p, i, d, patch); done(); };
    const set = patch => { Object.assign(d, patch); done(); };
    const style = S.columnStyle ? Object.assign({ shape: S.columnStyle.shape }, S.columnStyle.style) : PO.newColumn(S.columnShape, 0, 0);
    const mine = PO.tagged(p, i, d).length + (pair ? PO.tagged(p, pair.i, pair.deck).length : 0);
    /* stubovi postoje gde ploču ima šta da drži: trem (nadstrešnica) ili terasa na spratu */
    const posts = house && (porch ? !above : i > 0);
    const check = house && ((i > 0) || PD.roofs.deckCover(p, i, d) !== 'nema') ? PO.supportCheck(p, i, d) : null;
    const addColumns = () => {
      const n = PO.placeColumns(p, i, d, style);
      done();
      toast(n ? `Postavljeno stubova: ${n}. Možeš svaki da pomeriš ili obrišeš.` : 'Nema mesta za nove stubove: ivice nose zidovi ili stubovi već postoje.');
    };
    const messages = check && {
      ok: ['good', '✓ Spoljne ivice imaju oslonac. Presek stubova i ploče određuje statičar.'],
      konzola: ['warn', '⚠ Spoljni uglovi su bez stubova. Plitku terasu može da nosi sama ploča (konzola), ali to mora da proveri statičar.'],
      nema: ['warn', `⚠ Spoljni uglovi bez oslonca: ${check.count}. Dodaj stubove ispod.`],
      razmak: ['warn', `⚠ Razmak između oslonaca je oko ${R.fmt((check.gap || 0) / 100, 1)} m. Dodaj stub ili proveri sa statičarem.`],
    }[check.state];
    return [heading(PO.kindName(p, i)),
      stat('Površina', R.m2(PO.area(d))),
      numField('deckW', 'Širina', d.w, 'cm', v => change({ w: Math.max(60, Math.min(5000, v)) }), 60),
      numField('deckH', 'Dubina', d.h, 'cm', v => change({ h: Math.max(60, Math.min(5000, v)) }), 60),
      numField('deckR', 'Rotacija', d.rot, '°', v => change({ rot: v % 360 }), -360),
      selectField('deckFloor', 'Pod', d.floor, PO.FLOORS.map(id => [id, PD.FLOORS[id].name]), v => set({ floor: v, color: '' })),
      d.floor !== 'bez' && field('Nijansa poda', colorInput('deckColor', d.color || PD.FLOORS[d.floor].color, v => set({ color: v }))),
      selectField('deckRail', 'Ograda', d.rail, Object.entries(PO.RAILS), v => set({ rail: v })),
      (d.rail === 'metal') && field('Boja ograde', colorInput('deckRailColor', d.railColor, v => set({ railColor: v }))),
      house && PD.roofui.coverControls(sel),
      porch && !above && button('Terasa iznad (sa stubovima)', () => {
        if (i + 1 >= p.floors.length) {
          if (!confirm(`Iznad etaže „${floor.name}“ nema sprata. Dodati ga (sa spoljnim zidovima), da bi se na terasu izlazilo sa njega?`)) return;
          M.addFloor();
        }
        PO.terraceAbove(p, i, d, style);
        M.commit({ keep: 'edit' });
        toast(`Terasa je na etaži „${p.floors[i + 1].name}“, a nose je stubovi. Tamo dodaj vrata na zidu prema njoj.`);
      }, 'primary wide'),
      posts && h('div', {}, heading(porch ? 'Stubovi trema' : 'Stubovi ispod terase'),
        numField('deckSpan', 'Najveći razmak stubova', d.span / 100, 'm', v => {
          d.span = Math.max(100, Math.min(1000, Math.round(v * 100)));
          if (PO.tagged(p, i, d).length) PO.placeColumns(p, i, d, style);
          done();
        }, 1),
        button(PO.tagged(p, i, d).length ? 'Rasporedi stubove ponovo' : porch ? 'Postavi stubove' : 'Postavi stubove ispod', addColumns, 'wide'),
        mine > 0 && button(`Ukloni njene stubove (${mine})`, () => {
          const tags = [d, pair && pair.deck].filter(Boolean).flatMap(q => [q.id, 'r:' + q.id]);
          for (const f of p.floors) if (f.columns) f.columns = f.columns.filter(s => !tags.includes(s.auto));
          done();
        }, 'wide')),
      messages && h('p', { class: 'note ' + messages[0], 'data-support': check.state }, messages[1]),
      !porch && floor.walls.length > 0 && !PO.hasDoor(p, i, d) && h('p', { class: 'note warn', 'data-door': true }, '⚠ Do terase još nema vrata. Izaberi vrata levo i klikni na zid prema terasi.'),
      pair && h('div', {}, note(`Povezana je sa ${pair.i > i ? 'terasom iznad' : 'tremom ispod'}: pomeraju se i menjaju zajedno.`),
        button('Razdvoji', () => { (pair.i > i ? pair.deck : d).under = ''; done(); }, 'wide')),
      pair && button(`Prikaži etažu „${p.floors[pair.i].name}“`, () => { S.floorIndex = pair.i; E.select({ kind: 'deck', obj: pair.deck, floor: pair.i }); renderAll(); }, 'wide'),
      h('div', { class: 'row' }, button('↻ 90°', () => E.rotate(90)), button('Obriši', E.remove, 'danger')),
      note('Prevuci površinu da je pomeriš, a kvadratiće na ivicama da joj promeniš mere.')];
  }

  /* ---------- više izabranih ---------- */
  function multiPanel(sel) {
    const n = sel.items.length + sel.surfaces.length;
    const aligns = [['left', '⇤ Levo'], ['right', 'Desno ⇥'], ['top', '⤒ Gore'], ['bottom', 'Dole ⤓'], ['centerX', 'Sredina ↔'], ['centerY', 'Sredina ↕'], ['spreadX', 'Rasporedi ↔'], ['spreadY', 'Rasporedi ↕']];
    return [heading(`Izabrano: ${n}`),
      note('Prevuci bilo koji izabrani element da pomeriš sve. Strelice pomeraju po 1 cm.'),
      h('div', { class: 'row' }, button('↻ 90°', () => E.rotate(90)), button('↻ 15°', () => E.rotate(15))),
      h('div', { class: 'row' }, button('Dupliraj', () => E.duplicate()), button('Obriši', E.remove, 'danger')),
      sel.items.length > 1 && heading('Poravnaj elemente'),
      sel.items.length > 1 && h('div', { class: 'aligns' }, aligns.map(([id, label]) => button(label, () => E.align(id)))),
      sel.items.length > 0 && field('Boja svih elemenata', colorInput('multiColor', sel.items[0].color, v => { sel.items.forEach(i => { i.color = v; }); done(); }))];
  }

  let rightShows = '';
  function renderRight() {
    const el = $('#right'), s = S.selection;
    /* za novi izbor panel kreće od vrha, a pri izmeni istog ostaje gde je bio */
    const shows = `${S.mode}:${s ? s.kind + ((s.obj && s.obj.id) || '') : ''}`;
    const scroll = shows === rightShows ? el.scrollTop : 0;
    rightShows = shows;
    let parts;
    if (S.mode === '3d') parts = [...housePanelExterior(), ...fencePanel()];
    else if (S.mode === 'predmer') parts = PD.planui.costsRight();
    else if (S.mode === 'krov') parts = s && s.kind === 'roof' ? PD.roofui.partPanel(s) : s && s.kind === 'deck' ? PD.roofui.deckPanel(s) : s && s.kind === 'column' ? columnPanel(s) : PD.roofui.mainPanel();
    else if (S.mode === 'instalacije') parts = s && s.kind === 'point' ? PD.planui.pointPanel(s.obj) : s && s.kind === 'room' ? PD.planui.roomPoints(s.obj) : PD.planui.installRight();
    else if (S.mode === 'konstrukcija' && (!s || s.kind === 'wall')) parts = PD.panels.frameRight();
    else if (s && s.kind === 'multi') parts = multiPanel(s);
    else if (s && s.kind === 'item') parts = itemPanel(s.obj);
    else if (s && s.kind === 'wall') parts = S.mode === 'zidovi' ? PD.panels.wallDetail(s.obj) : wallPanel(s.obj);
    else if (s && s.kind === 'opening') parts = openingPanel(s.obj);
    else if (s && s.kind === 'stair') parts = stairPanel(s);
    else if (s && s.kind === 'column') parts = columnPanel(s);
    else if (s && s.kind === 'deck') parts = deckPanel(s);
    else if (s && s.kind === 'room') parts = S.mode === 'grejanje' ? PD.panels.roomHeat(s.obj) : roomPanel(s.obj);
    else if (s && s.kind === 'front') parts = PD.panels.frontPanel();
    else if (s && s.kind === 'surface') parts = surfacePanel(s.obj);
    else if (s && s.kind === 'house') parts = housePanel();
    else if (S.mode === 'zidovi') parts = PD.panels.wallsRight();
    else if (S.mode === 'grejanje') parts = PD.panels.heatingRight();
    else if (S.mode === 'plac') parts = [...plotPanel(), ...PD.panels.frontPanel(), ...fencePanel(), ...overview(), ...housePanelExterior()];
    else if (S.mode === 'dvoriste' && P().plot) {
      const total = Math.abs(G.area(P().plot.points));
      const built = M.analysis(P().floors[0]).footprint;
      const sums = {};
      for (const q of P().yard.surfaces) sums[q.type] = (sums[q.type] || 0) + Math.abs(G.area(q.points));
      parts = [heading('Dvorište'), stat('Plac', R.m2(total)), stat('Oko kuće', R.m2(Math.max(0, total - built))),
        P().front && stat('Ispred placa', R.m2(Math.abs(G.area(P().front.points)))),
        ...Object.entries(sums).map(([id, v]) => stat(PD.SURFACES[id].name, R.m2(v))),
        note('Ceo plac je travnjak. Preko njega crtaj staze, terasu, parking i ostalo.'), ...PD.panels.frontPanel(), ...fencePanel(), ...overview()];
    } else parts = overview();
    el.replaceChildren(...parts.flat(Infinity).filter(Boolean));
    el.scrollTop = scroll;
  }

  /* Ponovo iscrtava panele (odloženo, da se ne izgubi fokus pri prelasku između polja). */
  function renderAll() {
    if (pending) return;
    pending = true;
    setTimeout(() => {
      pending = false;
      if (!P()) return;
      const key = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
      showCanvas();
      renderTop(); renderLeft(); renderRight(); renderBottom();
      if (S.mode === 'predmer') PD.planui.sheet($('#costsheet'));
      if (key) { const el = document.querySelector(`[data-key="${key}"]`); if (el) el.focus(); }
      E.redraw();
    }, 0);
  }

  /* ---------- novi projekat ---------- */
  function wizard() {
    const dlg = $('#wizard'), form = $('#wizardForm');
    $('#wizardCancel').hidden = !P();
    const sync = () => {
      const type = form.elements.type.value;
      form.querySelectorAll('[data-only]').forEach(el => { el.hidden = el.dataset.only !== type; });
      const custom = type === 'kuca' && form.elements.shape.value === 'custom';
      $('#plotSize').hidden = custom;
    };
    form.onchange = sync;
    sync();
    if (!dlg.open) dlg.showModal();
  }

  function createProject() {
    const f = $('#wizardForm').elements;
    const type = f.type.value;
    const val = (n, min, max) => { const v = num(f[n].value); return v >= min && v <= max ? v * 100 : null; };
    const walls = f.walls.checked;
    const w = val(type === 'kuca' ? 'houseW' : 'flatW', 2, 200), d = val(type === 'kuca' ? 'houseD' : 'flatD', 2, 200);
    const shape = f.shape.value;
    const pw = val('plotW', 5, 1000), pd = val('plotD', 5, 1000);
    if (walls && (!w || !d)) return toast('Dimenzije objekta moraju biti između 2 i 200 m.');
    if (type === 'kuca' && shape !== 'custom') {
      if (!pw || !pd) return toast('Dimenzije placa moraju biti između 5 i 1000 m.');
      if (walls && (w > pw || d > pd)) return toast('Kuća je veća od placa. Smanji kuću ili povećaj plac.');
    }
    const project = M.blank({ type, name: f.name.value.trim() || (type === 'kuca' ? 'Moja kuća' : 'Moj stan'), north: (540 - +f.facing.value) % 360 });
    if (type === 'kuca' && shape !== 'custom') {
      const q = (x, y) => ({ x: Math.round(x * pw), y: Math.round(y * pd) });
      const points = shape === 'L' ? [q(0, 0), q(0.6, 0), q(0.6, 0.45), q(1, 0.45), q(1, 1), q(0, 1)]
        : shape === 'trapez' ? [q(0.15, 0), q(0.85, 0), q(1, 1), q(0, 1)] : M.rectPoints(0, 0, pw, pd);
      project.plot = { points, street: shape === 'L' ? 4 : 2 };
    }
    if (walls) {
      const t = 25;
      let x = 0, y = 0;
      if (type === 'kuca' && shape !== 'custom') {
        x = Math.round((pw - w) / 2);
        y = Math.round((pd - d) * (shape === 'L' ? 0.8 : 0.5));
      }
      M.addRectRoom(project.floors[0], x + t / 2, y + t / 2, w - t, d - t, t);
      PD.build.apply(project, 'in'); /* zadate mere ostaju spoljne */
    }
    $('#wizard').close();
    open(project, type === 'kuca' ? 'plac' : 'raspored');
    if (type === 'kuca' && shape === 'custom') {
      E.setTool('plotPoly');
      setTimeout(() => E.zoom(0.35), 80); /* prostor za crtanje placa */
    }
  }

  /* Učitava projekat u program. */
  function open(project, mode) {
    S.floorIndex = 0;
    S.selection = null;
    V.hide();
    S.mode = mode || (project.type === 'kuca' ? 'plac' : 'raspored');
    showCanvas();
    M.load(project);
    E.setTool('select');
    renderAll();
    setTimeout(() => { E.resize(); E.fit(); }, 30);
  }

  function init() {
    E.hooks.select = renderAll;
    E.hooks.tool = renderAll;
    E.hooks.status = status;
    E.hooks.toast = toast;
    E.hooks.view3d = V.request;
    E.hooks.wallbar = wallbar;
    initWallbar();
    M.onChange(() => { E.refreshSelection(); V.invalidate(); renderAll(); E.redraw(); });
    $('#wizardForm').elements.facing.append(...DIR_NAMES.map((n, i) => h('option', { value: i * 45, selected: i === 4 }, n)));
    $('#wizardForm').addEventListener('submit', e => { e.preventDefault(); createProject(); });
    $('#wizard').addEventListener('cancel', e => { if (!P()) e.preventDefault(); });
    $('#wizard').addEventListener('close', () => { if (!P()) setTimeout(wizard, 0); });
    $('#wizardCancel').onclick = () => $('#wizard').close();
    $('#wizardExample').onclick = () => { $('#wizard').close(); open(M.example(), 'enterijer'); };
    $('#undo').onclick = M.undo;
    $('#redo').onclick = M.redo;
    $('#new').onclick = () => {
      if (!confirm('Napraviti novi projekat? Trenutni ostaje u biblioteci („Otvori“).')) return;
      wizard();
    };
    $('#projectName').onchange = e => { P().name = e.target.value.trim() || P().name; done(); };
    const three = () => S.mode === '3d';
    $('#zoomIn').onclick = () => (three() ? V.zoom(1.25) : E.zoom(1.25));
    $('#zoomOut').onclick = () => (three() ? V.zoom(0.8) : E.zoom(0.8));
    $('#zoomFit').onclick = () => (three() ? V.fit() : E.fit());
  }

  const kit = { h, field, numField, selectField, button, heading, note, stat, colorInput, floorBar, toast };

  return { init, wizard, open, toast, renderAll, setMode, kit };
})();
