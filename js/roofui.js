/* Paneli koraka „Krov“: pregled krovova, deo krova i krov nad tremom ili terasom. */
window.PD = window.PD || {};

PD.roofui = (function () {
  const G = PD.geo, M = PD.model, E = PD.editor, X = PD.ext, Rf = PD.roofs;
  const S = E.state;
  const P = () => M.project;
  const kit = () => PD.ui.kit;
  const fmt = (v, d) => PD.render.fmt(v, d);
  const m2 = v => `${fmt(v, 1)} m²`;
  const done = () => M.commit();

  const WOOD = ['#8a5a33', '#a97c55', '#c99a6b', '#5a3a26', '#f3efe6', '#8d9298', '#33383e', '#26292d'];
  const slopedType = t => !Rf.OPEN[t] && !X.isFlat(t);
  /* stil koji je korisnik poslednji put dao stubu */
  const columnStyle = () => (S.columnStyle ? Object.assign({ shape: S.columnStyle.shape }, S.columnStyle.style) : null);

  function pick(kind, obj, floor) {
    E.setTool('select');
    S.floorIndex = floor;
    E.select({ kind, obj, floor });
  }
  function open(kind, obj, floor) {
    PD.ui.setMode('krov');
    pick(kind, obj, floor);
  }

  const card = (title, side, text, on, onclick, key) => {
    const { h } = kit();
    return h('button', { type: 'button', class: on ? 'on' : '', 'data-roofcard': key, onclick }, h('b', {}, title, side && h('em', {}, side)), h('span', {}, text));
  };

  /* ---------- levi panel ---------- */
  let coverKind = 'jednovodni';
  /* vrsta krova izabrana za niže delove (jednovodni ostaje kakav je predložen) */
  function applyKind(p, s) {
    if (coverKind === 'jednovodni') return s;
    s.type = coverKind;
    if (s.pitch < 20 && !['ravan', 'zeleni', 'prohodni', 'pergola'].includes(coverKind)) s.pitch = p.house.pitch;
    if (Rf.OPEN[coverKind]) s.color = '';
    return s;
  }
  function left(tools) {
    const { h, heading, note, button, toast, selectField } = kit();
    const p = P(), house = p.house, data = X.roof(p), sel = S.selection;
    const gaps = Rf.uncovered(p), top = Rf.topFloor(p);
    const parts = Rf.all(p);
    const decks = p.floors.flatMap((f, i) => PD.porch.decks(p, i).map(d => ({ d, i })));
    const main = Rf.areaOf(data, null);
    const total = main + parts.reduce((s, e) => s + Rf.areaOf(data, e.s.id), 0);
    const floorName = i => p.floors[i].name;
    return [
      h('section', {}, heading('Alati'), h('div', { class: 'tools' }, tools),
        note('Prevuci pravougaonik gde god treba krov: nad garažom, tremom, terasom ili parkingom. Visinu i stubove program određuje sam.')),
      h('section', {}, heading('Niži delovi kuće'),
        gaps.length ? [
          h('p', { class: 'note warn', 'data-gaps': gaps.length }, `⚠ Bez krova: ${gaps.length === 1 ? 'jedan deo' : `delova: ${gaps.length}`} (${m2(gaps.reduce((s, r) => s + r.w * r.h, 0) / 10000)}).`),
          selectField('coverType', 'Vrsta krova nad nižim delom', coverKind, Object.entries(Rf.TYPES), v => { coverKind = v; E.redraw(); }),
          h('div', { class: 'cardlist' }, gaps.map((g, k) => card(`${floorName(g.i)} · deo ${k + 1}`, m2(g.w * g.h / 10000), `${fmt(g.w / 100)} × ${fmt(g.h / 100)} m · klikni da pokriješ`, false, () => {
            const s = applyKind(p, Rf.add(p, g.i, Rf.create(p, g.i, { x: g.x, y: g.y, w: g.w, h: g.h })));
            done(); pick('roof', s, g.i);
            toast('Dodat krov nad nižim delom. Vrstu, nagib i visinu menjaš u desnom panelu.');
          }, 'gap' + k))),
          button('Pokrij sve niže delove', () => {
            const made = Rf.coverLower(p);
            made.forEach(e => applyKind(p, e.s));
            done();
            if (made.length === 1) pick('roof', made[0].s, made[0].i);
            toast(`Dodato delova krova: ${made.length}. Klikni na deo da mu promeniš vrstu i nagib.`);
          }, 'primary wide'),
        ] : h('p', { class: 'note good' }, top > 0 ? '✓ Svi delovi nižih etaža imaju nešto iznad sebe.' : 'Ovde se pojavljuju delovi prizemlja nad kojima nema sprata ni krova.')),
      h('section', {}, heading('Krovovi'), h('div', { class: 'cardlist' },
        card('Glavni krov', main > 0 ? m2(main) : '', house.roof === 'nema' ? 'isključen' : top < 0 ? 'čeka zidove' : `${X.ROOFS[house.roof]} · ${floorName(top)}`, !sel, () => { E.setTool('select'); E.select(null); }, 'main'),
        parts.map(({ s, i }) => card(Rf.title(p, i, s), m2(Rf.areaOf(data, s.id)), `${Rf.TYPES[s.type]} · ${floorName(i)}`, sel && sel.kind === 'roof' && sel.obj === s, () => pick('roof', s, i), 'part'))),
        parts.length > 0 && total > 0 && kit().stat('Ukupno krovova', m2(total))),
      h('section', {}, heading('Tremovi i terase'),
        decks.length ? h('div', { class: 'cardlist' }, decks.map(({ d, i }) => {
          const above = PD.porch.covered(p, i, d), cover = Rf.deckCover(p, i, d);
          return card(`${PD.porch.kindName(p, i)} · ${floorName(i)}`, `${fmt(d.w / 100)} × ${fmt(d.h / 100)} m`,
            above ? 'natkriven terasom iznad' : Rf.DECK_COVERS[cover], sel && sel.kind === 'deck' && sel.obj === d, () => pick('deck', d, i), 'deck');
        })) : [note('Trem ili terasu nacrtaj u koraku „Raspored“, pa ovde izaberi da li imaju krov.'), button('Otvori „Raspored“', () => PD.ui.setMode('raspored'), 'wide')]),
    ];
  }

  /* ---------- glavni krov ---------- */
  function mainPanel() {
    const { heading, note } = kit();
    const house = P().house;
    const change = patch => { Object.assign(house, patch); done(); };
    return [heading('Glavni krov'), note('Prati spoljne zidove najviše etaže. Za drugačiji krov nad jednim delom (npr. garažom) nacrtaj preko njega deo krova.'), ...PD.extui.roofGroups(house, change)];
  }

  /* ---------- deo krova ---------- */
  function partPanel(sel) {
    const { h, field, numField, selectField, button, heading, note, stat, toast, colorInput } = kit();
    const s = sel.obj, i = sel.floor, p = P(), house = p.house;
    const data = X.roof(p), sloped = slopedType(s.type), open = !!Rf.OPEN[s.type];
    const change = patch => { Rf.change(p, i, s, patch); done(); };
    const posts = Rf.postsOf(p, i, Rf.tagOf(s));
    const over = Rf.overWalls(p, i, s);
    const eave = Rf.eave(p, i, s);
    const deck = s.deck ? PD.porch.decks(p, i).find(d => d.id === s.deck) : null;

    const setType = type => {
      const was = s.type;
      const patch = { type };
      if (type === 'jednovodni') {
        const sides = Rf.attachedSides(p, i, s), lean = sides.includes('iznad') ? sides.indexOf('iznad') : sides.indexOf('uz');
        if (s.pitch > 20) patch.pitch = 12;
        if (lean >= 0) { Object.assign(s, patch); Rf.setFall(s, ['dole', 'levo', 'gore', 'desno'][lean]); }
      } else if (was === 'jednovodni' && slopedType(type) && s.pitch < 20) patch.pitch = house.pitch;
      /* boja drveta i metala ne sme da pređe na crep i obrnuto */
      if (!!Rf.OPEN[was] !== !!Rf.OPEN[type] || (Rf.OPEN[was] && was !== type)) patch.color = '';
      change(patch);
    };
    const move = k => {
      const had = Rf.postsOf(p, i, Rf.tagOf(s)).length;
      Rf.remove(p, i, s);
      Rf.add(p, k, s);
      if (had) Rf.placePosts(p, k, s, Rf.tagOf(s));
      S.floorIndex = k;
      S.selection = { kind: 'roof', obj: s, floor: k };
      done();
    };
    const place = () => {
      const n = Rf.placePosts(p, i, s, Rf.tagOf(s), posts[0] || columnStyle());
      done();
      toast(n ? `Postavljeno stubova: ${n}. Svaki možeš da pomeriš, izmeniš ili obrišeš.` : 'Nema mesta za nove stubove: ivice nose zidovi ili stubovi već postoje.');
    };
    const name = h('input', { type: 'text', maxlength: 40, value: s.name, placeholder: Rf.title(p, i, Object.assign({}, s, { name: '' })), 'data-key': 'roofName', onchange: e => { s.name = e.target.value.trim(); done(); } });

    return [
      heading(Rf.title(p, i, s)),
      stat(sloped ? 'Površina (po kosini)' : 'Površina', m2(Rf.areaOf(data, s.id))),
      stat('Donja ivica od poda', `${fmt(eave / 100)} m`),
      selectField('roofType', 'Vrsta', s.type, Object.entries(Rf.TYPES), setType),
      sloped && numField('roofPitch', 'Nagib', s.pitch, '°', v => change({ pitch: Math.max(3, Math.min(55, v)) }), 3),
      s.type === 'jednovodni' && selectField('roofFall', 'Voda pada ka', Rf.fallOf(s), Object.entries(Rf.FALL_NAMES), v => { Rf.setFall(s, v); done(); }),
      sloped && !['jednovodni', 'sator'].includes(s.type) && selectField('roofRidge', 'Pravac slemena', s.ridge, [['auto', 'Automatski'], ['x', 'Duž širine'], ['y', 'Duž dubine']], v => change({ ridge: v })),
      s.type === 'asimetricni' && button('Okreni nagib na drugu stranu', () => change({ flip: !s.flip }), 'wide'),
      h('div', { class: 'row dims' },
        numField('roofW', 'Širina', s.w, 'cm', v => change({ w: Math.max(60, Math.min(5000, v)) }), 60),
        numField('roofH', 'Dubina', s.h, 'cm', v => change({ h: Math.max(60, Math.min(5000, v)) }), 60)),
      h('div', { class: 'row dims' },
        numField('roofOver', 'Prepust', s.over, 'cm', v => change({ over: Math.min(200, v) }), 0),
        numField('roofRot', 'Rotacija', s.rot, '°', v => change({ rot: v % 360 }), -360)),
      numField('roofEave', 'Visina donje ivice', eave, 'cm', v => change({ eave: Math.max(150, Math.min(1500, v)) }), 150),
      s.eave ? button('Visinu računaj sam', () => change({ eave: 0 }), 'wide') : null,
      p.floors.length > 1 && selectField('roofFloor', 'Na etaži', i, p.floors.map((f, k) => [k, f.name]), v => move(+v)),
      sloped && selectField('roofGable', 'Zabati (trouglovi sa strane)', s.gable, Object.entries(Rf.GABLES), v => change({ gable: v })),
      sloped && [h('h4', {}, 'Pokrivač'), PD.extui.textures('partcover', Object.entries(X.COVERS), s.cover || house.cover, () => s.color || house.roofColor, id => change({ cover: id }))],
      s.type !== 'zeleni' && s.type !== 'prohodni' && [h('h4', {}, open ? (s.type === 'pergola' ? 'Boja greda' : 'Boja rama') : sloped ? 'Boja pokrivača' : 'Boja ivice'),
        PD.paint.colorPick('partcolor', s.color || (open ? (s.type === 'pergola' ? '#8a5a33' : '#8d969e') : house.roofColor), v => change({ color: v }), open ? WOOD : X.ROOF_COLORS)],
      (s.cover || s.color) && !open && button('Isti pokrivač i boja kao glavni krov', () => change({ cover: '', color: '' }), 'wide'),
      heading('Stubovi'),
      posts.length ? stat('Postavljeno', `${posts.length} kom`) : note(over ? 'Ovaj deo leži na zidovima, pa mu stubovi ne trebaju.' : 'Nema stubova.'),
      button(posts.length ? 'Rasporedi stubove ponovo' : 'Postavi stubove', place, 'wide'),
      posts.length > 0 && button('Ukloni stubove ovog krova', () => { Rf.dropPosts(p, i, Rf.tagOf(s)); done(); }, 'wide'),
      deck && h('div', {}, heading('Veza'), note(`Ovo je krov nad ${PD.porch.isPorch(p, i) ? 'tremom' : 'terasom'} i prati je kada se pomera.`),
        button('Poravnaj sa pločom', () => change({ x: deck.x, y: deck.y, w: deck.w, h: deck.h, rot: deck.rot }), 'wide'),
        button('Izbor krova za tu ploču', () => pick('deck', deck, i), 'wide')),
      h('div', { class: 'row' }, button('↻ 90°', () => E.rotate(90)), button('Dupliraj', () => E.duplicate()), button('Obriši', E.remove, 'danger')),
      note('Prevuci krov da ga pomeriš, a kvadratiće na ivicama da mu promeniš mere. Konstrukciju i nosivost proverava statičar.'),
    ];
  }

  /* ---------- krov nad tremom ili terasom (koristi se i u koraku „Raspored“) ---------- */
  function coverControls(sel) {
    const { h, selectField, button, note, toast } = kit();
    const d = sel.obj, i = sel.floor, p = P(), PO = PD.porch;
    if (p.type !== 'kuca') return [];
    if (PO.covered(p, i, d)) return [note('Trem je natkriven terasom iznad. Krov nad tom terasom biraš kada nju izabereš.')];
    const cover = Rf.deckCover(p, i, d);
    const options = Object.entries(Rf.DECK_COVERS).filter(([k]) => k !== 'glavni' || Rf.canMain(p, i));
    const roof = Rf.linked(p, i, d);
    const apply = v => {
      const n = Rf.setDeckCover(p, i, d, v, columnStyle());
      done();
      if (v !== 'nema') toast(`${Rf.DECK_COVERS[v].replace(/ \(.*/, '')}: postavljeno${n ? `, stubova dodato: ${n}` : ''}.`);
    };
    return [
      selectField('deckCover', 'Krov iznad', cover, options, apply),
      d.main && !Rf.canMain(p, i) && h('p', { class: 'note warn' }, '⚠ Glavni krov je na drugoj etaži ili je isključen, pa ovde trenutno nema krova.'),
      !d.main && !Rf.canMain(p, i) && p.house.roof !== 'nema' && note('Glavni krov može da se produži samo preko trema ili terase na najvišoj etaži.'),
      cover === 'glavni' && note('Krov kuće sada pokriva i ovu površinu. Najlepše izgleda kada je ploča široka koliko i ta strana kuće.'),
      roof && button('Uredi taj krov (vrsta, nagib, boja)', () => open('roof', roof, i), 'wide'),
    ];
  }

  function deckPanel(sel) {
    const { button, heading, stat, note } = kit();
    const d = sel.obj, i = sel.floor, p = P(), PO = PD.porch;
    return [heading(`${PO.kindName(p, i)} · ${p.floors[i].name}`), stat('Površina', PD.render.m2(PO.area(d))), ...coverControls(sel),
      note('Mere, pod, ogradu i stubove ploče menjaš u koraku „Raspored“.'),
      button('Uredi u koraku „Raspored“', () => { PD.ui.setMode('raspored'); S.floorIndex = i; E.select({ kind: 'deck', obj: d, floor: i }); PD.ui.renderAll(); }, 'wide')];
  }

  return { left, mainPanel, partPanel, deckPanel, coverControls, open };
})();
