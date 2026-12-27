/* Panel „spoljašnost“: gotovi izgledi, krov, pokrivač, dodaci na krovu, fasada i stolarija. */
window.PD = window.PD || {};

PD.extui = (function () {
  const X = PD.ext, M = PD.model, B = PD.build, D = PD.decor;
  const P = () => M.project;
  const kit = () => PD.ui.kit;
  const commit = () => M.commit();
  const open = { looks: false, roof: true, extras: false, facade: true, wood: false };
  let sideSel = '';

  function group(id, title, body) {
    const { h } = kit();
    return h('details', { class: 'group', open: open[id], 'data-group': id, ontoggle: e => { open[id] = e.target.open; } }, h('summary', {}, title), body);
  }

  const colors = (key, list, value, apply) => PD.paint.colorPick(key, value, apply, list);

  /* Dugmad sa uzorkom teksture. */
  function textures(key, entries, current, colorOf, apply) {
    const { h } = kit();
    return [
      h('div', { class: 'swatches textures wide5' }, entries.map(([id, def]) => h('button', {
        type: 'button', class: current === id ? 'on' : '', title: def[0], ['data-' + key]: id, style: D.swatch(def[1], colorOf(id, def), 44, 90), onclick: () => apply(id),
      }))),
      h('p', { class: 'chosen' }, (entries.find(e => e[0] === current) || entries[0])[1][0]),
    ];
  }

  const facadePick = (key, value, apply, tint) => textures(key, Object.entries(X.FACADES), value.mat,
    (id, def) => (id === value.mat ? value.color : tint || def[2]), mat => apply({ mat, color: X.FACADES[mat][2] }));

  /* Strane kuće koje postoje na crtežu. */
  function sideKeys(project) {
    const keys = new Set();
    for (const floor of project.floors) for (const side of B.sides(project, floor)) for (const w of side.walls) {
      const n = B.info(project, floor).get(w.id).outward;
      if (n) keys.add(X.sideKey(n));
    }
    return [...keys].sort((a, b) => ((a + 90 - project.north + 720) % 360) - ((b + 90 - project.north + 720) % 360));
  }

  function roofGroups(house, change) {
    const { h, selectField, numField, button, note, stat } = kit();
    const p = P();
    const flat = X.isFlat(house.roof), none = house.roof === 'nema';
    const data = X.roof(p), extra = X.extras(p, data);
    const roof = group('roof', 'Krov i pokrivač', [
      selectField('roof', 'Vrsta krova', house.roof, Object.entries(X.ROOFS), v => change({ roof: v })),
      !none && !flat && numField('pitch', house.roof === 'lomljeni' || house.roof === 'mansardni' ? 'Nagib gornjeg dela' : 'Nagib', house.pitch, '°', v => change({ pitch: Math.max(5, Math.min(55, v)) }), 5),
      !none && numField('overhang', 'Prepust (streha)', house.overhang, 'cm', v => change({ overhang: Math.min(200, v) }), 0),
      !none && !flat && house.roof !== 'sator' && selectField('ridge', 'Pravac slemena', house.ridge, [['auto', 'Automatski'], ['x', 'Vodoravno'], ['y', 'Uspravno']], v => change({ ridge: v })),
      (house.roof === 'jednovodni' || house.roof === 'asimetricni') && button('Okreni nagib na drugu stranu', () => change({ flip: !house.flip }), 'wide'),
      !none && !flat && data.fallback && note('Kosi krov se pravi samo kada su spoljni zidovi pod pravim uglom, pa je ovde prikazan ravan.'),
      !none && !flat && [h('h4', {}, 'Pokrivač'), textures('cover', Object.entries(X.COVERS), house.cover, () => house.roofColor, id => change({ cover: id }))],
      !none && [h('h4', {}, flat ? 'Boja ivice krova' : 'Boja crepa / pokrivača'), colors('roofColor', X.ROOF_COLORS, house.roofColor, v => change({ roofColor: v }))],
    ]);
    if (none) return [roof];
    const missing = house.solar - extra.panels.length;
    return [roof, group('extras', 'Na krovu: dimnjak, solari', [
      !flat && h('label', { class: 'check block' }, h('input', { type: 'checkbox', checked: house.gutters, 'data-key': 'gutters', onchange: e => change({ gutters: e.target.checked }) }), 'Oluci i oluk-cevi'),
      !flat && house.gutters && [
        stat('Slivnici', `${PD.roofs.spouts(p, data).length} kom · ${Array.isArray(house.spouts) ? 'moji' : 'automatski'}`),
        button('Dodaj slivnik', () => {
          const sp = PD.roofs.spouts(p, data), lines = PD.roofs.gutterLines(data).sort((a, b) => PD.geo.dist(b.p, b.q) - PD.geo.dist(a.p, a.q));
          if (!lines.length) return;
          const list = Array.isArray(house.spouts) ? house.spouts.slice() : sp.map(s => ({ x: s.gx, y: s.gy }));
          const { p: a, q: b } = lines[0];
          list.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
          change({ spouts: list });
        }, 'wide'),
        Array.isArray(house.spouts) && button('Vrati automatski raspored slivnika', () => change({ spouts: null }), 'wide'),
        note('Slivnike prevlačiš u koraku „Krov“ (plave tačke na oluku); Delete briše izabranog.'),
      ],
      selectField('chimney', 'Dimnjaka', house.chimney, [[0, 'nema'], [1, '1'], [2, '2'], [3, '3']], v => change({ chimney: +v })),
      !flat && numField('skylights', 'Krovnih prozora', house.skylights, 'kom', v => change({ skylights: Math.round(Math.min(12, v)) }), 0),
      numField('solar', 'Solarnih panela', house.solar, 'kom', v => change({ solar: Math.round(Math.min(200, v)) }), 0),
      house.solar > 0 && [
        numField('solarW', 'Snaga jednog panela', house.solarW, 'W', v => change({ solarW: Math.max(100, Math.min(800, v)) }), 100),
        stat('Postavljeno', `${extra.panels.length} kom · ${PD.render.fmt(extra.panels.length * house.solarW / 1000, 2)} kWp`),
        missing > 0 && note(`Za ${missing} panela nema mesta na stranama krova koje nisu okrenute severu.`),
        note('Paneli se ređaju prvo na stranu okrenutu najbliže jugu. Proizvodnju i nosivost krova mora da proceni izvođač.'),
      ],
    ])];
  }

  function facadeGroup(house, change) {
    const { h, selectField, numField, button, note } = kit();
    const p = P();
    const main = { mat: house.facadeMat, color: house.facade };
    const socle = house.socle;
    const keys = sideKeys(p);
    if (sideSel === '' || !keys.includes(+sideSel)) sideSel = keys.length ? String(keys[0]) : '';
    const own = sideSel !== '' ? house.sides[sideSel] : null;
    const setSide = value => { const sides = Object.assign({}, house.sides); if (value) sides[sideSel] = value; else delete sides[sideSel]; change({ sides }); };
    return group('facade', 'Fasada', [
      h('h4', {}, 'Materijal cele kuće'),
      facadePick('facademat', main, v => change({ facadeMat: v.mat, facade: v.color })),
      colors('facade', X.FACADE_COLORS, house.facade, v => change({ facade: v })),
      h('h4', {}, 'Sokla (donji pojas)'),
      numField('socleH', 'Visina sokle (0 = nema)', socle.h, 'cm', v => change({ socle: Object.assign({}, socle, { h: Math.min(200, v) }) }), 0),
      socle.h > 0 && [facadePick('soclemat', socle, v => change({ socle: Object.assign({}, socle, v) })), colors('socle', X.FACADE_COLORS, socle.color, v => change({ socle: Object.assign({}, socle, { color: v }) }))],
      p.floors.length > 1 && [
        h('h4', {}, 'Spratovi'),
        h('label', { class: 'check block' }, h('input', { type: 'checkbox', checked: !!house.upper, 'data-key': 'upperOn', onchange: e => change({ upper: e.target.checked ? { mat: 'drvouspravno', color: X.FACADES.drvouspravno[2] } : null }) }), 'Spratovi imaju drugačiju fasadu'),
        house.upper && [facadePick('uppermat', house.upper, v => change({ upper: v })), colors('upper', X.FACADE_COLORS, house.upper.color, v => change({ upper: Object.assign({}, house.upper, { color: v }) }))],
      ],
      keys.length > 0 && [
        h('h4', {}, 'Posebno po stranama kuće'),
        selectField('sideSel', 'Strana', sideSel, keys.map(k => [String(k), X.sideName(k, p.north) + (house.sides[k] ? ' •' : '')]), v => { sideSel = v; PD.ui.renderAll(); }),
        h('label', { class: 'check block' }, h('input', { type: 'checkbox', checked: !!own, 'data-key': 'sideOwn', onchange: e => setSide(e.target.checked ? { mat: 'kamen', color: X.FACADES.kamen[2] } : null) }), 'Ova strana ima svoju fasadu'),
        own && [facadePick('sidemat', own, setSide), colors('sideColor', X.FACADE_COLORS, own.color, v => setSide(Object.assign({}, own, { color: v })))],
        Object.keys(house.sides).length > 0 && button('Sve strane isto', () => change({ sides: {} }), 'wide'),
      ],
    ]);
  }

  function joineryGroup(house, change) {
    const { h, selectField } = kit();
    return group('wood', 'Stolarija: prozori i vrata', [
      h('h4', {}, 'Boja okvira prozora'),
      colors('frame', X.FRAME_COLORS, house.frame, v => change({ frame: v })),
      selectField('winStyle', 'Podela prozora', house.winStyle, Object.entries(X.WINDOW_STYLES), v => change({ winStyle: v })),
      selectField('shutters', 'Zaštita od sunca', house.shutters, Object.entries(X.SHUTTERS), v => change({ shutters: v })),
      house.shutters !== 'nema' && colors('shutterColor', X.FRAME_COLORS, house.shutterColor, v => change({ shutterColor: v })),
      h('h4', {}, 'Ulazna i garažna vrata'),
      colors('door', X.FRAME_COLORS, house.door, v => change({ door: v })),
      h('h4', {}, 'Sobna vrata'),
      colors('doorIn', ['#ffffff', '#e9e1d2', '#d9bd96', '#b98b58', '#8a5a36', '#5a3a26', '#9aa0a6', '#33383e'], house.doorIn, v => change({ doorIn: v })),
    ]);
  }

  function panel() {
    const { h, heading, numField, toast } = kit();
    const p = P(), house = p.house;
    const change = patch => { Object.assign(house, patch); commit(); };
    const wallH = numField('wallH', 'Visina zidova', house.wallH, 'cm', v => change({ wallH: Math.max(220, Math.min(600, v)) }), 220);
    if (p.type !== 'kuca') return [heading('Zidovi i stolarija'), wallH, joineryGroup(house, change)];
    return [
      heading('Spoljašnost kuće'),
      group('looks', 'Gotovi izgledi', h('div', { class: 'styles' }, Object.entries(X.LOOKS).map(([id, [name, look]]) =>
        h('button', { type: 'button', 'data-look': id, onclick: () => { X.applyLook(house, id); commit(); toast(`Primenjen izgled „${name}“. Ctrl+Z vraća prethodni.`); } },
          h('i', { style: `background:linear-gradient(160deg, ${look.roofColor} 0 45%, ${look.facade} 45% 85%, ${look.socle.color} 85%)` }), name)))),
      PD.ui.kit.button('Delovi krova, tremovi i terase ▸', () => PD.ui.setMode('krov'), 'wide'),
      ...roofGroups(house, change),
      facadeGroup(house, change),
      joineryGroup(house, change),
      wallH,
      heading('Podignuta kuća'),
      numField('raise', 'Pod prizemlja iznad terena', X.raise(p), 'cm', v => change({ raise: Math.max(0, Math.min(80, v)) }), 0),
      numField('deckDrop', 'Trem / terasa niži od poda kuće', X.deckDrop(p), 'cm', v => change({ deckDrop: Math.max(0, Math.min(40, v)) }), 0),
      PD.ui.kit.button('Jedan stepenik (15 cm) na ulazu i ka tremu', () => change({ raise: 15, deckDrop: 15 }), 'wide'),
      PD.ui.kit.note('Garaža ostaje na nivou terena (za parkiranje). Ispred ulaznih vrata dobija se stepenik, a trem je niži od dnevne sobe za izabranu meru.'),
    ];
  }

  return { panel, textures, facadePick, roofGroups };
})();
