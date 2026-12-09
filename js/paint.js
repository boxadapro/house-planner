/* Krečenje i obrada: panel sobe (pod, plafon, zidovi) i „četka“ za uređivanje klikom u 3D prikazu. */
window.PD = window.PD || {};

PD.paint = (function () {
  const G = PD.geo, M = PD.model, D = PD.decor, E = PD.editor, V = PD.view3d, X = PD.ext;
  const P = () => M.project;
  const kit = () => PD.ui.kit;
  const commit = () => M.commit();
  const refresh = () => PD.ui.renderAll();

  /* ---------- zajednički delovi ---------- */
  function colorPick(key, value, apply, colors = D.PALETTE) {
    const { h, field } = kit();
    return [
      h('div', { class: 'swatches' }, colors.map(c => h('button', { type: 'button', class: String(value).toLowerCase() === c ? 'on' : '', title: c, 'data-color': c, 'data-for': key, style: 'background:' + c, onclick: () => apply(c) }))),
      field('Svoja boja', h('input', { type: 'color', value: value || '#ffffff', 'data-key': key, onchange: e => apply(e.target.value) })),
    ];
  }

  /* Izbor vrste poda: grupe sa uzorcima. */
  function floorPick(current, tint, apply) {
    const { h } = kit();
    return [
      h('div', { class: 'swatches textures' }, h('button', { type: 'button', class: current === 'bez' ? 'on' : '', title: PD.FLOORS.bez.name, 'data-floor': 'bez', style: 'background:#fff', onclick: () => apply('bez') }, '∅')),
      D.FLOOR_GROUPS.map(group => [h('p', { class: 'grouplabel' }, group),
        h('div', { class: 'swatches textures' }, Object.entries(PD.FLOORS).filter(([, d]) => d.group === group).map(([id, d]) =>
          h('button', { type: 'button', class: current === id ? 'on' : '', title: d.name, 'data-floor': id, style: D.swatch(d.kind, current === id && tint ? tint : d.color), onclick: () => apply(id) })))]),
      h('p', { class: 'chosen' }, (PD.FLOORS[current] || PD.FLOORS.bez).name),
    ];
  }

  const rotations = [[0, 'vodoravno'], [90, 'uspravno'], [45, 'koso (45°)'], [135, 'koso (135°)']];

  /* Obrada zida: vrsta, boja, visina. */
  function finishFields(key, spec, apply) {
    const { h, field, numField, note } = kit();
    const groups = [...new Set(Object.values(D.FINISHES).map(f => f.group))];
    const select = h('select', { 'data-key': key + 'Finish', onchange: e => apply({ ...spec, f: e.target.value, c: D.FINISHES[e.target.value].color }) },
      groups.map(g => h('optgroup', { label: g }, Object.entries(D.FINISHES).filter(([, f]) => f.group === g).map(([id, f]) => h('option', { value: id, selected: id === spec.f }, f.name)))));
    const def = D.FINISHES[spec.f];
    const colors = def.kind ? [...new Set([def.color, ...D.PALETTE])] : D.PALETTE;
    return [
      field('Obrada', select),
      def.kind && h('div', { class: 'preview', style: D.swatch(def.kind, spec.c, 232, 200) }),
      colorPick(key + 'Color', spec.c, c => apply({ ...spec, c }), colors),
      numField(key + 'Height', 'Do visine (0 = ceo zid)', spec.h || 0, 'cm', v => apply({ ...spec, h: Math.min(500, v) }), 0),
      spec.h > 0 && h('div', {}, note('Boja zida iznad obloge:'), colorPick(key + 'Upper', spec.u || D.DEFAULT_PAINT, u => apply({ ...spec, u }), D.PALETTE.slice(0, 18))),
    ];
  }

  /* ---------- panel prostorije (2D enterijer) ---------- */
  let target = { room: '', key: '' };
  const roomId = room => Math.round(room.label.x) + ',' + Math.round(room.label.y);
  /* Zid koji je trenutno izabran u panelu (za isticanje na planu). */
  function highlighted(room) {
    return target.key && target.room === roomId(room) ? D.faceList(room).find(f => f.key === target.key) : null;
  }

  function roomSections(room) {
    const { h, heading, selectField, button, note, toast } = kit();
    const floor = E.floor();
    const meta = room.meta || { floor: 'bez', floorColor: '', wallColor: '' };
    const change = patch => { Object.assign(M.roomMeta(floor, room), patch); commit(); };
    const faces = D.faceList(room);
    if (target.room !== roomId(room)) target = { room: roomId(room), key: '' };
    const face = faces.find(f => f.key === target.key);
    if (!face) target.key = '';
    const spec = D.spec(meta, face ? face.key : null);
    const apply = next => {
      const m = M.roomMeta(floor, room);
      if (face) D.setFace(m, face.key, next); else D.setRoom(m, next);
      commit();
    };
    const def = PD.FLOORS[meta.floor];
    return [
      heading('Pod'),
      floorPick(meta.floor, meta.floorColor, id => change({ floor: id, floorColor: '' })),
      meta.floor !== 'bez' && [
        kit().field('Nijansa poda', h('input', { type: 'color', value: meta.floorColor || def.color, 'data-key': 'floorColor', onchange: e => change({ floorColor: e.target.value }) })),
        def.kind !== 'plain' && selectField('floorRot', 'Smer slaganja', meta.floorRot || 0, rotations, v => change({ floorRot: +v || undefined })),
      ],
      heading('Zidovi'),
      selectField('faceTarget', 'Na šta se odnosi', target.key, [['', 'Cela soba (svi zidovi)'], ...faces.map(f => [f.key, `${D.faceName(faces, f, P().north)} (${PD.render.fmt(f.length / 100, 1)} m)${meta.faces && meta.faces[f.key] ? ' •' : ''}`])],
        v => { target.key = v; refresh(); E.redraw(); }),
      finishFields('wall', spec, apply),
      face && meta.faces && meta.faces[face.key] && button('Vrati ovaj zid na obradu cele sobe', () => { D.setFace(M.roomMeta(floor, room), face.key, null); commit(); }, 'wide'),
      !face && meta.faces && note('Zidovi sa tačkom imaju svoj izbor. Promena za celu sobu ga briše.'),
      heading('Plafon'),
      colorPick('ceil', meta.ceil || '#fbfaf6', c => change({ ceil: c }), ['#fbfaf6', '#f3ead7', '#e8e4da', '#cfe0e8', '#c9dcc4', '#e9b7a4', '#8fa6b8', '#4f5964']),
      button('Isti pod, zidovi i plafon u svim sobama etaže', () => {
        const src = M.roomMeta(floor, room);
        for (const r of M.analysis(floor).rooms) {
          const m = M.roomMeta(floor, r);
          if (m === src) continue;
          Object.assign(m, { floor: src.floor, floorColor: src.floorColor, floorRot: src.floorRot, ceil: src.ceil });
          D.setRoom(m, D.spec(src, null));
        }
        commit();
        toast('Primenjeno na sve sobe ove etaže. Ctrl+Z vraća prethodno.');
      }, 'wide'),
    ];
  }

  /* ---------- četka u 3D prikazu ---------- */
  const brush = {
    on: false, pick: false, tab: 'zid', scope: 'face',
    wall: { f: 'boja', c: '#8fc1cf', h: 0, u: D.DEFAULT_PAINT },
    floor: 'riblja', floorColor: '', floorRot: 0, ceil: '#cfe0e8', item: '#4f8fa8',
    facadeScope: 'house', facadeLook: null, roofColor: null, cover: null,
  };
  const TABS = [['zid', 'Zidovi'], ['pod', 'Podovi'], ['plafon', 'Plafon'], ['namestaj', 'Nameštaj'], ['spolja', 'Fasada i krov']];
  const TAB_OF = { wall: 'zid', floor: 'pod', ceil: 'plafon', item: 'namestaj', facade: 'spolja', roof: 'spolja' };
  const WHAT = { wall: 'zid', floor: 'pod', ceil: 'plafon', item: 'element', facade: 'fasada', roof: 'krov' };

  const roomAt = (floor, at) => {
    const rooms = M.analysis(floor).rooms;
    return rooms.find(r => Math.abs(r.label.x - at.x) < 0.5 && Math.abs(r.label.y - at.y) < 0.5) || rooms.find(r => G.pointInPolygon(at, r.poly));
  };
  const itemList = hit => (hit.floor < 0 ? P().yard.items : P().floors[hit.floor].items);

  /* Pipeta: preuzima izgled sa onoga što je kliknuto. */
  function sample(hit) {
    if (hit.t === 'wall' || hit.t === 'floor' || hit.t === 'ceil') {
      const floor = P().floors[hit.floor], room = roomAt(floor, hit.at), meta = (room && room.meta) || { floor: 'bez' };
      if (hit.t === 'wall') brush.wall = { ...D.spec(meta, hit.key) };
      else if (hit.t === 'floor') Object.assign(brush, { floor: meta.floor, floorColor: meta.floorColor, floorRot: meta.floorRot || 0 });
      else brush.ceil = meta.ceil || '#fbfaf6';
    } else if (hit.t === 'item') {
      const it = itemList(hit).find(i => i.id === hit.id);
      if (it) brush.item = it.color;
    } else if (hit.t === 'facade') brush.facadeLook = { ...X.facadeFor(P().house, hit.n, hit.floor) };
    else Object.assign(brush, { roofColor: P().house.roofColor, cover: P().house.cover });
    brush.tab = TAB_OF[hit.t];
    brush.pick = false;
  }

  /* Klik u 3D prikazu. */
  function click(hit) {
    const { toast } = kit();
    if (!hit) return;
    if (brush.pick) { sample(hit); refresh(); toast('Preuzeto. Sledeći klik to primenjuje.'); return; }
    if (TAB_OF[hit.t] !== brush.tab) {
      brush.tab = TAB_OF[hit.t];
      refresh();
      toast(`Kliknut je ${WHAT[hit.t] === 'fasada' ? 'spoljni zid' : WHAT[hit.t]}: otvoren je alat za to. Izaberi izgled pa klikni ponovo.`);
      return;
    }
    if (hit.t === 'wall' || hit.t === 'floor' || hit.t === 'ceil') {
      const floor = P().floors[hit.floor], room = roomAt(floor, hit.at);
      if (!room) return;
      const meta = M.roomMeta(floor, room);
      if (hit.t === 'wall') {
        if (brush.scope === 'face' && hit.key) D.setFace(meta, hit.key, brush.wall); else D.setRoom(meta, brush.wall);
      } else if (hit.t === 'floor') Object.assign(meta, { floor: brush.floor, floorColor: brush.floorColor, floorRot: brush.floorRot || undefined });
      else meta.ceil = brush.ceil;
    } else if (hit.t === 'item') {
      const it = itemList(hit).find(i => i.id === hit.id);
      if (!it) return;
      it.color = brush.item;
    } else if (hit.t === 'roof') {
      if (brush.roofColor) P().house.roofColor = brush.roofColor;
      if (brush.cover) P().house.cover = brush.cover;
    } else applyFacade(hit);
    commit();
  }

  const lookNow = () => brush.facadeLook || { mat: P().house.facadeMat, color: P().house.facade };
  function applyFacade(hit) {
    const house = P().house, look = { ...lookNow() };
    if (brush.facadeScope === 'side' && hit.n) house.sides = Object.assign({}, house.sides, { [X.sideKey(hit.n)]: look });
    else Object.assign(house, { facadeMat: look.mat, facade: look.color, sides: {}, upper: null });
  }

  function facadeFields() {
    const { h, heading, button } = kit();
    const house = P().house, look = lookNow();
    const set = patch => { Object.assign(brush, patch); refresh(); };
    return [
      heading('Fasada'),
      h('div', { class: 'seg' }, [['house', 'Cela kuća'], ['side', 'Jedna strana']].map(([v, name]) => button(name, () => set({ facadeScope: v }), brush.facadeScope === v ? 'on' : ''))),
      PD.extui.facadePick('brushfacade', look, v => set({ facadeLook: v })),
      colorPick('brushFacade', look.color, c => set({ facadeLook: { ...look, color: c } }), X.FACADE_COLORS),
      heading('Krov'),
      PD.extui.textures('brushcover', Object.entries(X.COVERS), brush.cover || house.cover, () => brush.roofColor || house.roofColor, id => set({ cover: id })),
      colorPick('brushRoof', brush.roofColor || house.roofColor, c => set({ roofColor: c }), X.ROOF_COLORS),
      h('p', { class: 'note' }, 'Klikni spoljni zid ili krov (najbolje u pogledu „Spolja“).'),
    ];
  }

  function brushSections() {
    const { h, heading, selectField, button, note } = kit();
    const check = (key, label, text) => h('label', { class: 'check block' }, h('input', { type: 'checkbox', checked: brush[key], 'data-key': 'brush-' + key, onchange: e => { brush[key] = e.target.checked; refresh(); V.cursor(); } }), text || label);
    const set = patch => { Object.assign(brush, patch); refresh(); };
    const head = [heading('Uređivanje klikom'),
      button(brush.on ? '✔ Četka je uključena' : '🖌 Uključi četku (krečenje i podovi)', () => { brush.on = !brush.on; if (brush.on && V.settings.view === 'spolja' && brush.tab !== 'spolja') V.set({ view: 'maketa' }); refresh(); V.cursor(); }, brush.on ? 'primary wide' : 'wide')];
    if (!brush.on) return [h('section', {}, head, note('Boje, tapete, podove i fasadu menjaš direktno klikom po 3D prikazu.'))];
    let body;
    if (brush.tab === 'zid') body = [
      h('div', { class: 'seg' }, [['face', 'Jedan zid'], ['room', 'Cela soba']].map(([v, name]) => button(name, () => set({ scope: v }), brush.scope === v ? 'on' : ''))),
      finishFields('brush', brush.wall, next => set({ wall: next })),
    ];
    else if (brush.tab === 'pod') body = [
      floorPick(brush.floor, brush.floorColor, id => set({ floor: id, floorColor: '' })),
      brush.floor !== 'bez' && kit().field('Nijansa poda', h('input', { type: 'color', value: brush.floorColor || PD.FLOORS[brush.floor].color, 'data-key': 'brushFloorColor', onchange: e => set({ floorColor: e.target.value }) })),
      selectField('brushFloorRot', 'Smer slaganja', brush.floorRot, rotations, v => set({ floorRot: +v })),
    ];
    else if (brush.tab === 'plafon') body = [colorPick('brushCeil', brush.ceil, c => set({ ceil: c })), note('Plafon se vidi u pogledu „Šetnja“.')];
    else if (brush.tab === 'namestaj') body = [colorPick('brushItem', brush.item, c => set({ item: c })), note('Klikni komad nameštaja ili element u dvorištu.')];
    else body = P().type === 'kuca' ? facadeFields() : [note('Fasada i krov postoje samo kod kuće.')];
    return [h('section', {}, head,
      h('div', { class: 'tabs' }, TABS.map(([id, name]) => h('button', { type: 'button', class: brush.tab === id ? 'on' : '', 'data-tab': id, onclick: () => {
        set({ tab: id });
        /* fasada se vidi spolja, a unutrašnjost u maketi */
        if (id === 'spolja' && V.settings.view !== 'spolja') { V.set({ view: 'spolja' }); refresh(); }
        else if (id !== 'spolja' && id !== 'namestaj' && V.settings.view === 'spolja') { V.set({ view: 'maketa' }); refresh(); }
      } }, name))),
      check('pick', '', 'Pipeta: preuzmi izgled sa klika'),
      body)];
  }

  return { brush, click, roomSections, brushSections, highlighted, colorPick, floorPick, finishFields };
})();
