/* Paneli za korake „Zidovi“ i „Grejanje“ i za prostor ispred placa. */
window.PD = window.PD || {};

PD.panels = (function () {
  const G = PD.geo, M = PD.model, R = PD.render, E = PD.editor, B = PD.build, H = PD.heat, X = PD.ext;
  const S = E.state;
  const P = () => M.project;
  let wallKind = 'strane';

  const kit = () => PD.ui.kit;
  const f2 = v => R.fmt(v, 2);
  const cm = v => B.cm(v) + ' cm';
  const uText = v => f2(v) + ' W/m²K';
  const kw = w => R.fmt(w / 1000, 1) + ' kW';
  const watt = w => Math.round(w / 10) * 10 + ' W';
  const commit = () => M.commit();

  /* ocena koeficijenta U prema Pravilniku */
  function verdict(value, limit) {
    const { h } = kit();
    const good = value <= limit.novi + 0.0049, ok = value <= limit.stari + 0.0049;
    return h('p', { class: 'verdict ' + (good ? 'good' : ok ? 'mid' : 'bad') },
      good ? `✔ U = ${uText(value)} zadovoljava (najviše ${f2(limit.novi)} za novu gradnju).`
        : ok && limit.stari !== limit.novi ? `● U = ${uText(value)} prolazi samo za postojeće zgrade (najviše ${f2(limit.stari)}). Za novu gradnju treba ${f2(limit.novi)}.`
          : `✖ U = ${uText(value)} je preko dozvoljenog (${f2(limit.novi)} za novu gradnju).`);
  }

  function section(comp, kind) {
    const { h } = kit();
    const W = 246, H_ = 96, k = 2;
    const canvas = h('canvas', { width: W * k, height: H_ * k, class: 'section', role: 'img', 'aria-label': 'Presek zida: ' + B.layers(comp).map(l => `${l.name} ${cm(l.d)}`).join(', ') });
    B.drawSection(canvas.getContext('2d'), comp, kind, 0, 0, W * k, (H_ - 20) * k, k);
    return canvas;
  }

  /* Uređivanje sastava jednog zida; save dobija novi sastav. */

  /* ---------- zid sa čeličnim skeletom: slojevi redom ---------- */
  function stackEditor(comp, kind, save) {
    const { h, selectField, numField, stat, note, button, heading } = kit();
    const set = patch => { save(B.cleanComp(Object.assign({}, comp, patch))); commit(); };
    const stack = comp.stack, coreAt = stack.findIndex(l => l.m === 'core');
    const setStack = st => set({ stack: st });
    const move = (i, dir) => { const st = stack.slice(), j = i + dir; if (j < 0 || j >= st.length) return; [st[i], st[j]] = [st[j], st[i]]; setStack(st); };
    const groups = {};
    for (const id of B.MATS()) { const m = B.matOf(id); (groups[m.group] = groups[m.group] || []).push([id, m.name]); }
    const matSelect = (key, value, apply, withCore) => h('select', { 'data-key': key, onchange: e => apply(e.target.value) },
      withCore && h('option', { value: 'core', selected: value === 'core' }, B.LAYMAT.core.name),
      Object.entries(groups).map(([g, list]) => h('optgroup', { label: g }, list.map(([id, name]) => h('option', { value: id, selected: id === value }, name)))));
    const vent = stack.findIndex(l => (B.matOf(l.m) || {}).vent);
    const layerNames = B.layers(comp);
    const rows = stack.map((l, i) => {
      const m = B.matOf(l.m), isCore = l.m === 'core';
      const outside = vent >= 0 && i > vent;
      return h('div', { class: 'layerrow' + (isCore ? ' core' : '') + (outside ? ' dim' : '') },
        h('span', { class: 'sw', style: `background:${(layerNames[i] || m).color}` }),
        isCore ? h('b', { class: 'lname' }, `Skelet: I profili ${comp.prof} + ispuna`)
          : matSelect('stackMat' + i, l.m, v => { const st = stack.slice(); const nm = B.matOf(v); st[i] = { m: v, d: nm.d }; setStack(st); }),
        isCore ? h('span', { class: 'dd' }, cm(layerNames[i].d))
          : h('input', { type: 'number', class: 'dd', step: '0.5', min: '0.05', max: '40', value: l.d, 'data-key': 'stackD' + i, onchange: e => { const v = parseFloat(String(e.target.value).replace(',', '.')); const st = stack.slice(); st[i] = { m: l.m, d: Math.max(0.05, Math.min(40, Number.isFinite(v) ? v : l.d)) }; setStack(st); } }),
        h('span', { class: 'ops' },
          button('↑', () => move(i, -1), 'mini', 'Pomeri ka unutrašnjoj strani'),
          button('↓', () => move(i, 1), 'mini', 'Pomeri ka spoljašnjoj strani'),
          !isCore && button('✕', () => setStack(stack.filter((_, j) => j !== i)), 'mini', 'Ukloni sloj')));
    });
    const add = (label, atEnd) => h('label', { class: 'field' }, h('span', {}, label), matSelect(atEnd ? 'addOut' : 'addIn', '', v => {
      if (!v) return; const nm = B.matOf(v), st = stack.slice(), layer = { m: v, d: nm.d };
      if (atEnd) st.push(layer); else st.unshift(layer);
      setStack(st);
    }), null);
    const addSel = (label, atEnd) => { const f = add(label, atEnd); const sel = f.querySelector('select'); sel.insertBefore(h('option', { value: '', selected: true }, '＋ izaberi sloj…'), sel.firstChild); return f; };
    const presets = h('label', { class: 'field' }, h('span', {}, kind === 'spoljni' ? 'Gotov sastav (zameni sve slojeve)' : 'Gotov sastav'),
      h('select', { 'data-key': 'stackPreset', onchange: e => { if (e.target.value) set({ stack: JSON.parse(JSON.stringify(kind === 'nosivi' ? B.skeletonComp('nosivi').stack : B.STACKS[e.target.value].spoljni)) }); } },
        h('option', { value: '', selected: true }, 'izaberi…'),
        Object.entries(B.STACKS).map(([id, s]) => h('option', { value: id }, s.name))));
    const vtext = vent >= 0 ? note('Slojevi iza ventilisanog sloja (zatamnjeni) hlade se spoljnim vazduhom pa ne ulaze u izračun U. To je fasada koja nosi sebe i štiti zid od kiše.') : null;
    const profiles = Object.keys(B.IPROF);
    const fillOptions = [['vazd', 'Vazduh (šupljina)'], ...Object.entries(B.INSUL).filter(([id]) => B.cleanFills([{ m: id, d: 1 }], 10)[0].m === id && id !== 'nema').map(([id, i]) => [id, i.name])];
    return [
      section(comp, kind),
      selectField('compBlock', 'Sistem zida', comp.block, Object.entries(B.BLOCKS).filter(([id, b]) => b.kinds.includes(kind) || id === comp.block).map(([id, b]) => [id, b.name]), id => { if (id === 'isk') return; const b = B.BLOCKS[id]; const size = b.sizes.reduce((a, s) => (Math.abs(s - comp.size) < Math.abs(a - comp.size) ? s : a)); save({ block: id, size, insul: 'nema', d: 0, pin: b.bare ? 0 : 1.5, pout: b.bare ? 0 : kind === 'spoljni' ? 2 : 1.5, step: b.frame ? 60 : undefined }); commit(); }),
      note(B.BLOCKS.isk.note),
      heading2('Skelet (nosači)'),
      selectField('compProf', 'I profil stubova', comp.prof, profiles.map(id => [id, `${id}${id.startsWith('HEA') ? ' (široke nožice)' : ' (uski)'}: ${B.IPROF[id].kg} kg/m`]), v => set({ prof: v, size: Math.round(B.IPROF[v].h), fills: comp.fills })),
      selectField('compSpan', 'Najveći razmak stubova', comp.span, [300, 350, 400, 450, 500, 600].map(v => [v, (v / 100).toFixed(2).replace('.', ',') + ' m']), v => set({ span: +v })),
      heading2(`Ispuna unutar profila (visina ${R.fmt(B.IPROF[comp.prof].h, 1)} cm)`),
      note('Šta ide između nožica I profila. Zadnji red uvek popunjava ostatak visine profila, pa ne dobijaš dodatnu debljinu zida. Čelik pravi toplotni most, pa se ispuna računa sa umanjenjem od oko 13 %.'),
      h('div', { class: 'layerlistedit' }, comp.fills.map((f, i) => {
        const last = i === comp.fills.length - 1, m = f.m === 'vazd' ? B.LAYMAT.vazd : B.INSUL[f.m];
        return h('div', { class: 'layerrow' },
          h('span', { class: 'sw', style: `background:${m.color}` }),
          h('select', { 'data-key': 'fillMat' + i, onchange: e => { const fl = comp.fills.map(x => ({ ...x })); fl[i].m = e.target.value; set({ fills: fl }); } },
            fillOptions.map(([id, name]) => h('option', { value: id, selected: id === f.m }, name))),
          last ? h('span', { class: 'dd' }, cm(f.d) + ' (ostatak)')
            : h('input', { type: 'number', class: 'dd', step: '0.5', min: '0.5', value: f.d, 'data-key': 'fillD' + i, onchange: e => { const v = parseFloat(String(e.target.value).replace(',', '.')); const fl = comp.fills.map(x => ({ ...x })); fl[i].d = Number.isFinite(v) ? v : f.d; set({ fills: fl }); } }),
          h('span', { class: 'ops' }, comp.fills.length > 1 && button('✕', () => set({ fills: comp.fills.filter((_, j) => j !== i) }), 'mini', 'Ukloni')));
      })),
      comp.fills.length < 4 && h('label', { class: 'field' }, h('span', {}, 'Dodaj još jedan sloj u ispunu'), h('select', { 'data-key': 'addFill', onchange: e => { if (!e.target.value) return; const fl = comp.fills.map(x => ({ ...x })); const last = fl[fl.length - 1]; const take = Math.max(0.5, Math.min(last.d - 0.5, 4)); last.d = Math.round((last.d - take) * 10) / 10; fl.splice(fl.length - 1, 0, { m: e.target.value, d: Math.round(take * 10) / 10 }); set({ fills: fl }); } },
        h('option', { value: '', selected: true }, '＋ izaberi…'), fillOptions.map(([id, name]) => h('option', { value: id }, name)))),
      heading2('Slojevi zida, od unutra ka spolja'),
      note('Prvi sloj je sa unutrašnje strane (soba), poslednji je fasada. Strelicama menjaš redosled, ✕ uklanja sloj, a debljinu upisuješ direktno.'),
      presets,
      h('div', { class: 'layerlistedit' }, rows),
      addSel('Dodaj sloj sa unutrašnje strane (u sobi)', false),
      addSel('Dodaj sloj sa spoljašnje strane (fasada)', true),
      vtext,
      stat('Ukupna debljina zida', cm(B.thickness(comp))),
      kind === 'spoljni' ? null : stat('Koeficijent U', uText(B.u(comp, kind))),
    ];
  }
  const heading2 = text => kit().h('h4', { class: 'subhead' }, text);


  function compEditor(comp, kind, save) {
    const { h, selectField, numField, stat, note } = kit();
    if (B.isStacked(comp)) return stackEditor(comp, kind, save);
    const block = B.BLOCKS[comp.block];
    const set = patch => { save(Object.assign({}, comp, patch)); commit(); };
    const setBlock = id => {
      if (id === 'isk') { save(B.skeletonComp(kind)); commit(); return; }
      const b = B.BLOCKS[id];
      const size = b.sizes.reduce((a, s) => (Math.abs(s - comp.size) < Math.abs(a - comp.size) ? s : a));
      const insulated = comp.insul !== 'nema' && comp.d > 0;
      set({ block: id, size, step: b.frame ? 60 : undefined, pin: b.bare ? 0 : comp.pin || 1.5, pout: b.bare ? 0 : comp.pout || (insulated ? 0.7 : kind === 'spoljni' ? 2 : 1.5) });
    };
    const setInsul = id => {
      if (id === 'nema') set({ insul: id, d: 0, pout: block.bare ? 0 : kind === 'spoljni' ? 2 : 1.5 });
      else set({ insul: id, d: comp.d || (kind === 'spoljni' ? 10 : 5), pout: block.bare ? 0 : comp.insul === 'nema' ? 0.7 : comp.pout });
    };
    const blocks = Object.entries(B.BLOCKS).filter(([id, b]) => b.kinds.includes(kind) || id === comp.block);
    const sizes = block.sizes.includes(comp.size) ? block.sizes : [...block.sizes, comp.size].sort((a, b) => a - b);
    return [
      section(comp, kind),
      selectField('compBlock', 'Osnova (blok / cigla)', comp.block, blocks.map(([id, b]) => [id, b.name]), setBlock),
      note(`${block.note} λ ≈ ${R.fmt(block.l, 2)} W/mK.`),
      selectField('compSize', 'Debljina bloka', comp.size, sizes.map(s => [s, cm(s)]), v => set({ size: +v })),
      numField('compSizeOwn', 'ili druga debljina', comp.size, 'cm', v => set({ size: Math.max(5, Math.min(60, v)) }), 5),
      selectField('compInsul', kind === 'spoljni' ? 'Izolacija (ako strana nema svoju)' : 'Izolacija', comp.insul, Object.entries(B.INSUL).map(([id, i]) => [id, i.name]), setInsul),
      comp.insul !== 'nema' && numField('compD', 'Debljina izolacije', comp.d, 'cm', v => set({ d: Math.min(40, v) }), 0),
      comp.insul !== 'nema' && note(`${B.INSUL[comp.insul].note} λ ≈ ${R.fmt(B.INSUL[comp.insul].l, 3)} W/mK.`),
      block.frame && selectField('compStep', 'Razmak profila (stubova)', PD.frame.stepOf(comp), [[40, '40 cm (nosivi zidovi, jače)'], [60, '60 cm (standard, manje čelika)']], v => set({ step: +v })),
      !block.bare && h('div', { class: 'row dims' },
        !block.frame && numField('compPin', kind === 'spoljni' ? 'Malter unutra' : 'Malter, strana 1', comp.pin, 'cm', v => set({ pin: Math.min(5, v) }), 0),
        numField('compPout', kind === 'spoljni' ? 'Završni sloj spolja' : 'Malter, strana 2', comp.pout, 'cm', v => set({ pout: Math.min(5, v) }), 0)),
      stat('Ukupna debljina zida', cm(B.thickness(comp))),
      kind === 'spoljni' ? null : stat('Koeficijent U', uText(B.u(comp, kind))),
    ];
  }

  /* ocena i predlog izolacije za zid ka spoljnom vazduhu */
  function outerCheck(comp, save) {
    const { button, note } = kit();
    if (B.isStacked(comp)) {
      const extra = B.stackNeed(comp, B.LIMITS.spoljni.novi);
      return [verdict(B.u(comp, 'spoljni'), B.LIMITS.spoljni), extra
        ? button(`Dodaj još ${extra} cm kamene vune spolja`, () => { save(B.stackAdd(comp, extra)); commit(); }, 'wide', 'Najmanje da bi U bilo ≤ 0,30')
        : note('Slojevi već ispunjavaju uslov. Pazi na parnu branu sa tople strane i na ventilaciju fasade.')];
    }
    const need = B.needed(comp, B.LIMITS.spoljni.novi);
    const have = comp.insul === 'nema' ? 0 : comp.d;
    return [
      verdict(B.u(comp, 'spoljni'), B.LIMITS.spoljni),
      need.d > have
        ? button(`Postavi ${need.d} cm: ${B.insulName(need.insul)}`, () => { save(Object.assign({}, comp, { insul: need.insul, d: need.d, pout: B.BLOCKS[comp.block].bare ? 0 : 0.7 })); commit(); }, 'wide', 'Najmanja debljina izolacije za U ≤ 0,30')
        : note(need.d ? `Za U ≤ ${f2(B.LIMITS.spoljni.novi)} dovoljno je najmanje ${need.d} cm ove izolacije.` : 'Ovaj blok i bez izolacije ispunjava uslov.'),
    ];
  }

  function autoBlock() {
    const { heading, selectField, button, note, h, toast } = kit();
    const p = P(), b = p.build;
    const grow = selectField('grow', 'Kada se debljina promeni', b.grow, [['out', 'Kuća se širi upolje (sobe ostaju)'], ['in', 'Spoljne mere ostaju iste']], v => { b.grow = v; commit(); });
    const toggle = h('label', { class: 'check block' }, h('input', { type: 'checkbox', checked: b.auto, 'data-key': 'autoT', onchange: e => { b.auto = e.target.checked; S.selection = null; commit(); E.fit(); if (b.auto) toast('Debljine zidova sada same prate blok i izolaciju. Ctrl+Z vraća prethodno.'); } }), 'Debljine na crtežu se računaju same');
    if (b.auto) return [heading('Debljine na crtežu'), toggle, grow, note('Unutrašnji zidovi imaju stalnu debljinu po vrsti, a spoljnima se na osnovu dodaje izolacija.')];
    const n = B.mismatch(p);
    return [heading('Debljine na crtežu'), toggle, grow,
      n ? h('div', {}, note(`Zidova čija debljina ne odgovara sastavu: ${n} (na planu su oivičeni isprekidano).`),
        button('Primeni debljine jednom', () => { B.apply(p, b.grow); S.selection = null; commit(); E.fit(); toast('Debljine zidova su usklađene sa sastavom. Ctrl+Z vraća prethodno.'); }, 'primary wide'))
        : h('p', { class: 'verdict good' }, '✔ Debljine na crtežu odgovaraju sastavu zidova.')];
  }

  function quantityList() {
    const { heading, h, note } = kit();
    const list = B.quantities(P());
    if (!list.length) return [];
    return [heading('Okvirne količine'),
      ...list.map(q => h('div', { class: 'qty' },
        h('b', {}, `${B.KINDS[q.kind]}: ${B.short(q.comp)}`),
        h('span', {}, `dužina ${R.fmt(q.length, 1)} m, površina ${R.fmt(q.area, 1)} m²`),
        h('span', {}, `zid: ${R.fmt(q.volume, 1)} m³` + (q.pieces ? `, oko ${q.pieces} blokova` : '')),
        q.insulArea ? h('span', {}, `izolacija: ${R.fmt(q.insulArea, 1)} m² × ${cm(q.comp.d)}`) : null)),
      note('Bez otpada i bez nadvratnika, serklaža i temelja. Broj blokova zavisi od proizvođača.')];
  }

  const OTHER_INSULATION = [
    ['Fasadni sistem (ETICS)', 'Redom: lepak, izolacione ploče, tiplovi, armirni sloj sa staklenom mrežicom, podloga i završni malter. Slojeve je najbolje uzeti od istog proizvođača.'],
    ['Ventilisana fasada', 'Vuna na zidu, paropropusna folija, vazdušni razmak i obloga (drvo, ploče, kamen).'],
    ['Sokla i ukopani zidovi', 'Hidroizolacija (bitumenske trake ili polimercementni premaz), preko nje stirodur (XPS) i čepasta folija.'],
    ['Zaštita od vlage iz tla', 'Hidroizolacija ispod zidova i podne ploče, spojena u celinu, sprečava kapilarnu vlagu.'],
    ['Parna brana i folije', 'Kod skeleta, krova i vune: parna brana sa tople (unutrašnje) strane, paropropusna i vodonepropusna folija sa hladne.'],
    ['Zvučna izolacija', 'Mineralna vuna u gips zidovima i između stanova; teški zidovi bolje zadržavaju buku.'],
    ['Zaštita od požara', 'Kamena vuna ne gori. Za više objekte propisi traže negorive materijale ili protivpožarne pojaseve.'],
  ];

  function materialInfo() {
    const { h, heading, note } = kit();
    const item = (name, text) => h('p', { class: 'note' }, h('b', {}, name + '. '), text);
    const fold = (title, body) => h('details', { class: 'info' }, h('summary', {}, title), body);
    return [heading('O materijalima'),
      fold('Blokovi i cigle', Object.values(B.BLOCKS).map(b => item(`${b.name} (λ ≈ ${R.fmt(b.l, 2)})`, b.note))),
      fold('Toplotna izolacija', Object.values(B.INSUL).filter(i => i.note).map(i => item(`${i.name} (λ ≈ ${R.fmt(i.l, 3)})`, i.note))),
      fold('Ostale izolacije na zidu', OTHER_INSULATION.map(([a, b]) => item(a, b))),
      note('Manji λ znači bolju izolaciju. Vrednosti su tipične; za konkretan proizvod proveri deklaraciju proizvođača.')];
  }

  /* ---------- korak „Zidovi“ ---------- */
  const clone = o => JSON.parse(JSON.stringify(o));
  let allFloors = true;

  /* Posle izmene debljine zid se pomera i može dobiti drugu oznaku: izbor se vraća po mestu. */
  function reselect(w) {
    const mid = { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 };
    const dir = { x: w.b.x - w.a.x, y: w.b.y - w.a.y };
    return () => {
      const L = Math.hypot(dir.x, dir.y) || 1;
      let best = null, bd = 80;
      for (const q of E.floor().walls) {
        const l = G.dist(q.a, q.b) || 1;
        if (Math.abs((q.b.x - q.a.x) * dir.y - (q.b.y - q.a.y) * dir.x) / (l * L) > 0.05) continue;
        const d = G.projectOnSegment(mid, q.a, q.b).d;
        if (d < bd) { bd = d; best = q; }
      }
      E.select(best ? { kind: 'wall', obj: best } : null);
    };
  }

  /* Zadaje izolaciju jednoj strani (null: kao ostale). */
  function setSide(side, iso) {
    const p = P(), here = E.floor();
    const again = S.selection && S.selection.kind === 'wall' ? reselect(S.selection.obj) : null;
    const targets = [side];
    if (allFloors) for (const f of p.floors) if (f !== here) targets.push(...B.sides(p, f).filter(q => q.name === side.name));
    for (const t of targets) for (const w of t.walls) { if (iso) w.iso = clone(iso); else delete w.iso; }
    M.invalidate(); commit();
    if (again) again();
    if (p.build.auto) PD.editor.redraw();
  }

  const defaultIsoText = () => {
    const c = P().build.walls.spoljni;
    return B.hasInsul(c) ? `${B.insulName(c.insul)} ${cm(c.d)}` : 'bez izolacije';
  };

  function sideFields(side, key) {
    const { selectField, numField } = kit();
    const iso = side.iso, c = P().build.walls.spoljni;
    return [
      selectField(key + 'Insul', null, iso ? iso.insul : '', [['', 'Kao na ostalim stranama'], ...Object.entries(B.INSUL).map(([id, i]) => [id, i.name])],
        v => setSide(side, v ? { insul: v, d: v === 'nema' ? 0 : (iso && iso.d) || c.d || 10 } : null)),
      iso && iso.insul !== 'nema' && numField(key + 'D', 'Debljina izolacije', iso.d, 'cm', v => setSide(side, { insul: iso.insul, d: Math.max(1, Math.min(40, v)) }), 1),
    ];
  }

  function floorsCheck() {
    const { h } = kit();
    return P().floors.length > 1 && h('label', { class: 'check block' }, h('input', { type: 'checkbox', checked: allFloors, 'data-key': 'allFloors', onchange: e => { allFloors = e.target.checked; } }), 'Izbor važi za tu stranu na svim etažama');
  }

  function sidesPanel() {
    const { h, heading, selectField, numField, button, note } = kit();
    const p = P(), c = p.build.walls.spoljni, list = B.sides(p, E.floor());
    const setAll = patch => { Object.assign(c, patch); commit(); };
    const own = p.floors.some(f => f.walls.some(w => w.iso || w.c));
    if (B.isStacked(c)) return [heading('Spoljni zid sa čeličnim skeletom'),
      ...outerCheck(c, next => { p.build.walls.spoljni = next; }),
      note('Izolacija i ostali slojevi su deo sastava zida. Uredi ih u kartici „Spoljni zid: osnova“ (levo) ili u koraku „Konstrukcija“: tamo biraš redom sve slojeve, od unutra ka fasadi.'),
      button('Uredi slojeve spoljnog zida', () => { wallKind = 'spoljni'; E.select(null); }, 'wide'),
      own && button('Poništi izbore po zidovima', () => { for (const f of p.floors) for (const w of f.walls) { delete w.iso; delete w.c; } S.selection = null; commit(); }, 'wide')];
    return [heading('Izolacija na svim spoljnim zidovima'),
      selectField('allInsul', 'Vrsta izolacije', c.insul, Object.entries(B.INSUL).map(([id, i]) => [id, i.name]),
        v => setAll(v === 'nema' ? { insul: v, d: 0, pout: B.BLOCKS[c.block].bare ? 0 : 2 } : { insul: v, d: c.d || 10, pout: B.BLOCKS[c.block].bare ? 0 : 0.7 })),
      c.insul !== 'nema' && numField('allD', 'Debljina izolacije', c.d, 'cm', v => setAll({ d: Math.max(1, Math.min(40, v)) }), 1),
      ...outerCheck(c, next => { p.build.walls.spoljni = next; }),
      own && button('Poništi izbore po stranama', () => { for (const f of p.floors) for (const w of f.walls) { delete w.iso; delete w.c; } S.selection = null; commit(); }, 'wide'),
      heading('Po stranama kuće'),
      !list.length && note('Spoljne strane se prepoznaju kada zidovi zatvore prostor.'),
      floorsCheck(),
      ...list.map((side, n) => {
        const u = B.u(side.comp, 'spoljni');
        return h('div', { class: 'sidebox' },
          h('button', { class: 'sidename', title: 'Pokaži na planu', onclick: () => E.select({ kind: 'wall', obj: side.longest }) },
            h('b', {}, side.name), h('span', {}, `${R.fmt(side.length, 1)} m · ${cm(B.thickness(side.comp))}`),
            h('em', { class: u <= 0.3049 ? 'good' : u <= 0.4049 ? 'mid' : 'bad' }, 'U ' + f2(u))),
          sideFields(side, 'side' + n));
      }),
      note('Debljina zida = osnova (blok i unutrašnji malter) + izolacija + spoljni sloj. Stranu biraš i klikom na zid.')];
  }

  function wallsLeft(tools) {
    const { h, heading, selectField, numField, note, floorBar } = kit();
    const p = P(), b = p.build;
    const pick = id => { wallKind = id; if (S.selection) E.select(null); else PD.ui.renderAll(); };
    const card = (id, title, right, lines) => h('button', { class: wallKind === id && !S.selection ? 'on' : '', 'data-kind': id, onclick: () => pick(id) },
      h('b', {}, title, right && h('em', {}, right)), lines.map(t => h('span', {}, t)));
    const kinds = h('div', { class: 'cardlist' },
      card('strane', 'Izolacija po stranama', '', ['Za svaku spoljnu stranu posebno']),
      Object.entries(B.KINDS).map(([id, name]) => {
        const c = b.walls[id];
        return id === 'spoljni' && B.isStacked(c) ? card(id, 'Spoljni zid: osnova', cm(B.thickness(c)), [B.short(c), 'U = ' + f2(B.u(c, 'spoljni')) + ', slojeve slažeš u ovoj kartici'])
          : id === 'spoljni' ? card(id, 'Spoljni zid: osnova', cm(c.size + c.pin), [`${B.BLOCKS[c.block].name.split(' (')[0]} ${cm(c.size)} i unutrašnji malter`, B.hasInsul(c) ? `sa izolacijom ${defaultIsoText()}: ${cm(B.thickness(c))}` : `bez izolacije: ${cm(B.thickness(c))}`])
          : card(id, name, cm(B.thickness(c)), [B.short(c)]);
      }));
    const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
    const presets = wallKind !== 'strane' && h('div', { class: 'cardlist small' }, B.PRESETS[wallKind].map((c, i) =>
      h('button', { class: same(c, b.walls[wallKind]) ? 'on' : '', 'data-preset': i, onclick: () => { b.walls[wallKind] = clone(c); S.selection = null; commit(); } },
        h('b', {}, B.short(c), h('em', {}, cm(B.thickness(c)))), wallKind === 'spoljni' ? h('span', {}, 'U = ' + f2(B.u(c, wallKind))) : null)));

    const insulOptions = Object.entries(B.INSUL).map(([id, i]) => [id, i.name]);
    const slabFields = (key, target) => [
      selectField(key + 'Insul', 'Izolacija', target.insul, insulOptions, v => { target.insul = v; if (v !== 'nema' && !target.d) target.d = 10; commit(); }),
      target.insul !== 'nema' && numField(key + 'D', 'Debljina izolacije', target.d, 'cm', v => { target.d = Math.min(60, v); commit(); }, 0),
    ];
    const flat = p.type === 'stan';
    const roofShown = !flat || b.above === 'krov';
    const mode = B.roofMode(p);
    const groundShown = !flat || b.below !== 'grejano';
    return [floorBar(),
      h('section', {}, heading('Alati'), h('div', { class: 'tools' }, tools)),
      h('section', {}, heading('Debljine zidova'), kinds),
      presets && h('section', {}, heading('Gotovi sastavi'), presets),
      flat && h('section', {}, heading('Oko stana'),
        selectField('above', 'Iznad stana je', b.above, [['grejano', 'drugi grejani stan'], ['krov', 'krov ili tavan']], v => { b.above = v; commit(); }),
        selectField('below', 'Ispod stana je', b.below, [['grejano', 'drugi grejani stan'], ['negrejano', 'negrejan prostor (podrum, garaža)'], ['zemlja', 'tlo (prizemlje)']], v => { b.below = v; commit(); }),
        note('Spoljni zid ka susedu: klikni ga i izaberi „grejan prostor“.')),
      roofShown && h('section', {}, heading('Krov / tavanica'),
        p.type === 'kuca' && PD.ext.isFlat(p.house.roof) ? note('Ravan krov: izolacija je u samom krovu.')
          : selectField('roofMode', 'Gde je izolacija', b.roof.mode, [['tavan', 'U tavanici ka negrejanom tavanu'], ['krov', 'U krovu (grejano potkrovlje)']], v => { b.roof.mode = v; commit(); }),
        slabFields('roof', b.roof), verdict(B.roofU(p), B.LIMITS[mode === 'tavan' ? 'tavan' : 'krov'])),
      groundShown && h('section', {}, heading(flat && b.below === 'negrejano' ? 'Pod ka negrejanom' : 'Pod na zemlji'),
        slabFields('ground', b.ground), verdict(B.groundU(p), B.LIMITS.pod)),
      h('section', {}, heading('Prozori'),
        selectField('window', 'Vrsta stakla', b.window, Object.entries(B.WINDOWS).map(([id, w]) => [id, w[0]]), v => { b.window = v; commit(); }),
        verdict(B.windowU(p), B.LIMITS.prozor)),
    ];
  }

  function wallsRight() {
    const { heading, note, h } = kit();
    const b = P().build;
    if (wallKind === 'strane') return [...sidesPanel(), ...autoBlock(), ...quantityList(), ...materialInfo()];
    const comp = b.walls[wallKind];
    const save = c => { b.walls[wallKind] = c; };
    return [heading(B.KINDS[wallKind] + (wallKind === 'spoljni' ? ': osnova i izolacija' : ': sastav')),
      ...compEditor(comp, wallKind, save),
      ...(wallKind === 'spoljni' ? outerCheck(comp, save) : []),
      wallKind === 'spoljni' && note('Osnova je ista za sve strane. Izolacija odavde važi za strane koje nemaju svoj izbor.'),
      wallKind === 'pregradni' && note('Za pojedini zid vrstu (noseći ili pregradni) biraš klikom na njega.'),
      P().floors.some(f => f.walls.some(w => w.c)) && h('p', { class: 'note' }, 'Neki zidovi imaju poseban sastav i ne menjaju se ovim podešavanjem.'),
      ...autoBlock(), ...quantityList(), ...materialInfo()];
  }

  /* Izolacija samo za ovaj zid (bilo koji zid): spoljna, unutrašnja i zvučna. */
  function layerFields(w, info) {
    const { h, heading, selectField, numField, note } = kit();
    const lay = w.lay || {}, outward = !!info.outward;
    const thermal = Object.entries(B.INSUL).filter(([, i]) => !i.sound), sound = Object.entries(B.INSUL).filter(([, i]) => i.sound);
    const names = outward ? ['Spoljna izolacija ovog zida', 'Unutrašnja izolacija'] : ['Izolacija, strana 1', 'Izolacija, strana 2'];
    const apply = fn => {
      const again = reselect(w), next = Object.assign({}, w.lay || {});
      fn(next);
      Object.keys(next).forEach(k => { if (!next[k]) delete next[k]; });
      if (Object.keys(next).length) w.lay = next; else delete w.lay;
      M.invalidate(); commit(); again();
    };
    const part = (key, label, fieldKey, list, kindDefault, noneLabel, extra) => {
      const cur = lay[key], on = cur && cur.insul !== 'nema';
      return [
        selectField(fieldKey, label, cur ? cur.insul : '', [['', noneLabel], ...(key === 'out' ? [['nema', 'Bez izolacije']] : []), ...list.filter(([id]) => id !== 'nema').map(([id, i]) => [id, i.name])],
          v => apply(next => { next[key] = v ? (v === 'nema' ? { insul: 'nema', d: 0 } : Object.assign({}, cur || {}, { insul: v, d: (cur && cur.d) || kindDefault })) : null; })),
        on && numField(fieldKey + 'D', 'Debljina', cur.d, 'cm', v => apply(next => { next[key] = Object.assign({}, next[key], { d: Math.max(1, Math.min(40, v)) }); }), 1),
        on && extra && extra(cur),
      ];
    };
    return [heading('Slojevi izolacije samo za ovaj zid'),
      note(outward ? 'Ovde možeš dati ovom zidu svoju izolaciju, različitu od ostatka strane: spolja, iznutra i zvučnu.' : 'Unutrašnji zid može imati izolaciju sa obe strane i zvučnu izolaciju.'),
      ...part('out', names[0], 'wLayOut', thermal, 10, outward ? 'Kao ostatak strane' : 'Nema'),
      ...part('inn', names[1], 'wLayInn', thermal, 5, 'Nema'),
      ...part('snd', 'Zvučna izolacija', 'wLaySnd', sound, 5, 'Nema', cur => selectField('wLaySide', 'Sa koje strane', cur.side === 'out' ? 'out' : 'in', [['in', outward ? 'Unutra (prema sobi)' : 'Strana 2 (uz unutrašnji sloj)'], ['out', outward ? 'Napolju (ispod fasade)' : 'Strana 1']], v => apply(next => { next.snd = Object.assign({}, next.snd, { side: v }); }))),
      w.lay && note('Debljina zida prati ove slojeve ako je uključeno „Debljine na crtežu“ (u korisnom delu panela ispod).')];
  }

  function wallDetail(w) {
    const { heading, stat, selectField, button, note, h } = kit();
    const p = P(), floor = E.floor();
    const i = B.info(p, floor).get(w.id);
    const total = B.thickness(i.comp);
    const setProp = (key, value) => { const again = reselect(w); if (value) w[key] = value; else delete w[key]; M.invalidate(); commit(); again(); };
    const env = i.env;
    const kindForU = env === 'spolja' ? 'spoljni' : i.kind === 'spoljni' ? 'nosivi' : i.kind;
    const side = i.outward && B.sides(p, floor).find(s => s.walls.includes(w));
    const base = i.comp.size + i.comp.pin;
    return [heading(side ? 'Strana: ' + side.name : 'Izabrani zid'),
      side && stat('Dužina strane', R.fmt(side.length, 2) + ' m'),
      !side && stat('Dužina (osa)', R.m(G.dist(w.a, w.b))),
      section(i.comp, env === 'spolja' ? 'spoljni' : kindForU),
      side && stat('Osnova (blok i unutrašnji malter)', cm(base)),
      side && B.hasInsul(i.comp) && stat('Izolacija', '+ ' + cm(i.comp.d)),
      side && i.comp.pout > 0 && stat('Spoljni sloj (malter / fasada)', '+ ' + cm(i.comp.pout)),
      stat('Ukupna debljina', cm(total)),
      Math.abs(w.t - total) > 0.05 && stat('Trenutno na crtežu', cm(w.t)),
      side && heading('Izolacija ove strane'), side && floorsCheck(), side && sideFields(side, 'one'),
      side && env === 'spolja' && verdict(B.u(i.comp, 'spoljni'), B.LIMITS.spoljni),
      side && button('Pregled svih strana', () => { wallKind = 'strane'; E.select(null); }, 'wide'),
      ...(B.isStacked(i.comp) ? [] : layerFields(w, i)),
      heading('Ovaj deo zida'),
      selectField('wKind', 'Vrsta zida', w.kind || '', [['', `Automatski (${B.KINDS[i.kind].toLowerCase()})`], ...Object.entries(B.KINDS)], v => setProp('kind', v)),
      selectField('wEnv', 'Sa druge strane zida', w.env || '', [['', i.outward ? 'Automatski (napolju)' : 'Automatski (prema sobama)'], ['spolja', 'Spoljni vazduh'], ['grejano', 'Grejan prostor (npr. sused)'], ['negrejano', 'Negrejan (garaža, stubište)']], v => setProp('env', v)),
      h('label', { class: 'check block' }, h('input', { type: 'checkbox', checked: !!w.c, 'data-key': 'ownComp', onchange: e => setProp('c', e.target.checked ? clone(i.comp) : null) }), 'Drugi blok samo za ovaj deo (napredno)'),
      w.c ? h('div', {}, compEditor(w.c, i.kind, c => { const again = reselect(w); w.c = c; setTimeout(again); }))
        : button(`Uredi osnovu vrste „${B.KINDS[i.kind].toLowerCase()}“`, () => { wallKind = i.kind; E.select(null); }, 'wide'),
      ...autoBlock()];
  }

  /* ---------- korak „Grejanje“ ---------- */
  const dot = color => kit().h('i', { class: 'dot', style: 'background:' + color });

  /* Izbor sobe i mesta za kotao, toplotnu pumpu ili unutrašnju jedinicu */
  function sourceSpot(p, st) {
    const { h, selectField, button, note } = kit();
    const rooms = [];
    p.floors.forEach((f, i) => M.analysis(f).rooms.forEach(r => { if (r.meta && r.meta.name && r.meta.type !== 'terasa') rooms.push([i + '|' + r.meta.name, (p.floors.length > 1 ? f.name + ' · ' : '') + r.meta.name]); }));
    const cur = st.srcRoom ? st.srcRoom.f + '|' + st.srcRoom.n : '';
    const pump = st.source === 'pumpa';
    return [selectField('srcRoom', pump ? 'Gde je unutrašnja jedinica' : 'Gde je kotao', cur, [['', 'Automatski (prema nameni prostorija)'], ...rooms],
        v => { if (!v) { delete st.srcRoom; delete st.srcSpot; } else { const k = v.indexOf('|'); st.srcRoom = { f: +v.slice(0, k), n: v.slice(k + 1) }; delete st.srcSpot; } commit(); }),
      st.srcRoom && button('Sledeće mesto u sobi', () => { st.srcSpot = (st.srcSpot || 0) + 1; commit(); }, 'wide', 'Pomera na sledeći slobodan zid u izabranoj sobi'),
      (st.outPos || H.SOURCES[st.source].outdoor) && h('div', {},
        note(H.SOURCES[st.source].outdoor ? 'Spoljnu jedinicu možeš da prevučeš mišem na crtežu, na bilo koje mesto duž spoljnog zida.' : ''),
        st.outPos && button('Vrati ručno pomerene uređaje na automatsko', () => { delete st.outPos; commit(); }, 'wide')),
      st.srcRoom && note('Ako u sobi nema slobodnog mesta uz zid, uređaj ostaje na automatskom mestu.')];
  }

  function heatingLeft(tools) {
    const { h, heading, selectField, numField, button, note, floorBar } = kit();
    const p = P(), st = p.heating;
    const options = [['', { name: 'Nije izabrano', color: '#ccd3d6' }], ...Object.entries(H.SYSTEMS).filter(([id]) => id !== 'bez')];
    const overrides = p.floors.some(f => f.heat || f.rooms.some(r => r.heat || r.temp));
    const fl = p.floors[S.floorIndex];
    const water = p.floors.some((f, fi) => M.analysis(f).rooms.some(r => { const s = H.systemFor(p, r, fi); return s && H.SYSTEMS[s].water; }));
    const climate = H.CLIMATE.some(c => c[0] === st.te);
    return [floorBar(),
      h('section', {}, heading('Alati'), h('div', { class: 'tools' }, tools)),
      h('section', {}, heading('Grejanje celog objekta'),
        h('div', { class: 'cardlist small' }, options.map(([id, s]) =>
          h('button', { class: st.system === id ? 'on' : '', 'data-system': id || 'none', onclick: () => { st.system = id; commit(); } }, h('b', {}, h('span', {}, dot(s.color), s.name))))),
        st.system ? note(H.SYSTEMS[st.system].note) : note('Izaberi sistem: grejna tela se sama rasporede prema zidovima, prozorima i nameštaju.'),
        ['radijatori', 'panel', 'ta', 'pec', 'klima'].includes(st.system) && note('Grejna tela (radijatore, panele, peći, klime) prevlačiš mišem duž zidova iste prostorije; spoljne jedinice klima duž spoljnog zida.'),
        st.outPos && button('Vrati ručno pomerene uređaje na automatsko', () => { delete st.outPos; commit(); }, 'wide'),
        overrides && button('Vrati sve sobe na ovaj izbor', () => { for (const f of p.floors) for (const r of f.rooms) { delete r.heat; delete r.temp; } for (const f of p.floors) delete f.heat; commit(); }, 'wide')),
      p.floors.length > 1 && h('section', {}, heading('Grejanje ove etaže: ' + fl.name),
        selectField('floorHeat', null, fl.heat || '', [['', 'Kao ceo objekat'], ...Object.entries(H.SYSTEMS).filter(([id]) => id !== 'bez').map(([id, s]) => [id, s.name])], v => { if (v) fl.heat = v; else delete fl.heat; commit(); }),
        note('Svaka etaža može imati svoj sistem, npr. podno u prizemlju i radijatori na spratu. Izbor za pojedinačnu sobu i dalje ima prednost.')),
      water && h('section', {}, heading('Izvor toplote'),
        selectField('source', null, st.source, Object.entries(H.SOURCES).map(([id, s]) => [id, s.name]), v => { st.source = v; commit(); }),
        note(H.SOURCES[st.source].note),
        sourceSpot(p, st)),
      h('section', {}, heading('Klima i provetravanje'),
        selectField('climate', 'Mesto (najniža računska temperatura)', climate ? st.te : 'own', [...H.CLIMATE.map(([t, n]) => [t, `${n}: ${t} °C`]), ['own', climate ? 'Druga vrednost (upiši ispod)' : `Druga: ${st.te} °C`]], v => { if (v !== 'own') { st.te = +v; commit(); } }),
        numField('te', 'Spoljna temperatura', st.te, '°C', v => { st.te = Math.min(5, v); commit(); }, -35),
        selectField('air', 'Provetravanje / dihtovanje', st.air, [[0.3, 'Nova, dobro zaptivena gradnja'], [0.5, 'Uobičajeno'], [1, 'Stara stolarija, promaja'], ...([0.3, 0.5, 1].includes(st.air) ? [] : [[st.air, `${st.air} izmena na sat`]])], v => { st.air = +v; commit(); }),
        note('Temperature su okvirne. Tačne za tvoje mesto daje projektant.')),
    ];
  }

  /* isti objekat bez ijednog sloja izolacije, radi poređenja */
  function bare(p) {
    const strip = c => Object.assign({}, c, { insul: 'nema', d: 0 });
    const walls = {};
    for (const k in p.build.walls) walls[k] = strip(p.build.walls[k]);
    return Object.assign({}, p, {
      build: Object.assign({}, p.build, { walls, roof: Object.assign({}, p.build.roof, { insul: 'nema' }), ground: Object.assign({}, p.build.ground, { insul: 'nema' }) }),
      floors: p.floors.map(f => Object.assign({}, f, { id: f.id + '~', walls: f.walls.map(w => (w.c ? Object.assign({}, w, { c: strip(w.c) }) : w)) })),
    });
  }

  const PARTS = { zidovi: 'Zidovi', otvori: 'Prozori i vrata', krov: 'Krov / tavanica', pod: 'Pod', vazduh: 'Provetravanje' };
  function bars(parts, total) {
    const { h } = kit();
    return h('div', { class: 'bars' }, Object.entries(PARTS).filter(([k]) => parts[k] > 0).map(([k, name]) => {
      const share = parts[k] / total * 100;
      return h('div', {}, h('span', {}, name), h('b', {}, `${kw(parts[k])} · ${Math.round(share)} %`), h('i', { style: `width:${share.toFixed(1)}%` }));
    }));
  }

  function heatingRight() {
    const { h, heading, stat, note, button } = kit();
    const p = P(), res = H.compute(p);
    if (!res.area) return [heading('Proračun grejanja'), note('Prvo napravi zatvorene prostorije u koraku „Raspored“.')];
    const other = H.compute(bare(p));
    const out = [heading('Proračun grejanja'),
      stat('Potrebna toplota', kw(res.total)), stat('Po kvadratu', Math.round(res.total / res.area) + ' W/m²'), stat('Grejana površina', R.fmt(res.area, 1) + ' m²'),
      res.source && stat(res.source.name, res.source.kw ? `${res.source.kw} kW` : `priključak ${R.fmt(res.source.need, 1)} kW`),
      res.source && note(res.source.room ? `Mesto: ${res.source.room}. ${res.source.note}` : 'Na zidovima nije nađeno mesto za uređaj: oslobodi zid u ostavi, kuhinji ili hodniku. ' + res.source.note),
      heading('Gde odlazi toplota'), bars(res.parts, res.total),
      other.total > res.total * 1.03 && h('p', { class: 'verdict good' }, `Bez ijednog sloja izolacije trebalo bi ${kw(other.total)}, ` + (other.total >= res.total * 2 ? `odnosno oko ${R.fmt(other.total / res.total, 1)} puta više.` : `što je ${Math.round((other.total / res.total - 1) * 100)} % više.`)),
      button('Promeni zidove i izolaciju', () => PD.ui.setMode('zidovi'), 'wide'),
    ];
    out.push(heading('Prostorije'));
    res.floors.forEach((data, i) => {
      if (p.floors.length > 1) out.push(h('p', { class: 'note' }, h('b', {}, p.floors[i].name)));
      out.push(h('div', { class: 'rooms heat' }, data.rooms.map(e => h('button', { onclick: () => { S.floorIndex = i; E.select({ kind: 'room', obj: e.room }); } },
        h('span', {}, dot(e.system ? H.SYSTEMS[e.system].color : '#ccd3d6'), e.name, e.notes.length && e.system !== 'bez' ? ' ⚠' : ''),
        h('b', {}, e.heated ? watt(e.q.total) : '-')))));
    });
    out.push(note('Uprošćen proračun za planiranje (gubici kroz zidove, otvore, tavanicu i pod, plus provetravanje). Za izvođenje je potreban mašinski projekat.'));
    return out;
  }

  function roomHeat(room) {
    const { h, heading, stat, selectField, numField, button, note } = kit();
    const p = P(), floor = E.floor(), res = H.compute(p);
    const entry = res.floors[S.floorIndex].rooms.find(e => e.room.label.x === room.label.x && e.room.label.y === room.label.y);
    if (!entry) return [];
    const meta = room.meta || {};
    const set = (key, value) => { const m = M.roomMeta(floor, room); if (value === '' || value == null) delete m[key]; else m[key] = value; commit(); };
    const auto = H.systemFor(p, { meta: Object.assign({}, meta, { heat: '' }) }, S.floorIndex);
    const installed = entry.elements.reduce((s, e) => s + (e.power || 0), 0);
    return [heading(entry.name),
      selectField('roomHeat', 'Grejanje ove sobe', meta.heat || '', [['', auto ? `Kao ceo objekat (${H.SYSTEMS[auto].short})` : 'Kao ceo objekat (nije izabrano)'], ...Object.entries(H.SYSTEMS).map(([id, s]) => [id, s.name])], v => set('heat', v)),
      numField('roomTemp', 'Željena temperatura', H.temperature(room), '°C', v => set('temp', Math.max(5, Math.min(30, v))), 5),
      meta.temp && button('Uobičajena temperatura', () => set('temp', null), 'wide'),
      stat('Površina', R.m2(room.area)),
      entry.heated && stat('Potrebno', watt(entry.q.total)),
      entry.heated && stat('Po kvadratu', Math.round(entry.q.total / (room.area / 10000)) + ' W/m²'),
      installed > 0 && stat('Postavljeno', watt(installed)),
      heading('Raspoređeno'), h('p', {}, H.describe(entry)),
      ...entry.notes.map(n => h('p', { class: 'verdict mid' }, n)),
      entry.system && entry.system !== 'bez' && note(H.SYSTEMS[entry.system].note),
      entry.heated && heading('Gubici toplote'), entry.heated && bars(entry.q, entry.q.total),
      button('Pregled celog objekta', () => E.select(null), 'wide'),
      note('Grejna tela se sama pomeraju kada promeniš zidove, prozore ili nameštaj.')];
  }

  /* ---------- prostor ispred placa ---------- */
  function setFront(depth, left, right) {
    const p = P();
    p.front = X.makeFront(p.plot, depth, left, right);
    S.selection = null;
    commit(); E.fit();
  }

  /* pojas popločanog trotoara uz spoljnu ivicu prostora */
  function addSidewalk() {
    const p = P(), e = X.streetEdge(p.plot), size = X.frontSize(p);
    const wide = Math.min(150, size.depth);
    const at = (along, away) => ({ x: Math.round(e.a.x + e.ux * along + e.nx * away), y: Math.round(e.a.y + e.uy * along + e.ny * away) });
    p.yard.surfaces.push({ id: M.uid(), type: 'ploce', points: [at(size.from, size.depth - wide), at(size.to, size.depth - wide), at(size.to, size.depth), at(size.from, size.depth)] });
    commit();
    kit().toast('Dodat je trotoar širine ' + R.fmt(wide / 100, 1) + ' m. U koraku „Dvorište“ možeš da mu promeniš materijal i oblik.');
  }

  function frontPanel() {
    const { heading, stat, numField, button, note, toast } = kit();
    const p = P();
    if (p.type !== 'kuca' || !p.plot) return [];
    const out = [heading('Prostor ispred placa')];
    if (!X.streetEdge(p.plot)) return [...out, note('U koraku „Plac“ označi koja ivica je ka ulici.')];
    if (!p.front) {
      return [...out, note('Zemljište između ograde i ulice koje uređuješ (travnjak, trotoar, prilaz, parking, zelenilo).'),
        button('+ Dodaj prostor ispred placa', () => { setFront(500, 0, 0); toast('Dodat je prostor dubine 5 m. Mere menjaš u desnom panelu.'); }, 'primary wide')];
    }
    const size = X.frontSize(p), e = X.streetEdge(p.plot);
    /* na koju stranu crteža ide produžetak */
    const toward = k => (Math.abs(e.ux) >= Math.abs(e.uy) ? (e.ux * k > 0 ? 'udesno' : 'ulevo') : (e.uy * k > 0 ? 'nadole' : 'nagore'));
    const change = patch => { const s = Object.assign({}, size, patch); setFront(s.depth, s.left, s.right); };
    return [...out,
      stat('Površina', R.m2(Math.abs(G.area(p.front.points)))),
      numField('frontD', 'Dubina (od ulične ivice)', size.depth / 100, 'm', v => change({ depth: Math.min(5000, v * 100) }), 0.5),
      numField('frontL', 'Produženje ' + toward(-1), size.left / 100, 'm', v => change({ left: Math.min(5000, v * 100) }), 0),
      numField('frontR', 'Produženje ' + toward(1), size.right / 100, 'm', v => change({ right: Math.min(5000, v * 100) }), 0),
      button('Dodaj trotoar uz ulicu', addSidewalk, 'wide'),
      button('Ukloni prostor ispred placa', () => { p.front = null; S.selection = null; commit(); E.fit(); }, 'danger wide'),
      note('Staze, parking, drveće i ostalo dodaješ u koraku „Dvorište“. Oblik prostora menjaš u koraku „Plac“: prevuci tačke, dvoklik na ivicu dodaje novu (upis mera ovde vraća pravougaonik).')];
  }

  /* Menja plac tako da prostor ispred ostane priljubljen uz ulicu. */
  function keepFront(change) {
    const p = P();
    const size = p.front && p.plot && X.streetEdge(p.plot) ? X.frontSize(p) : null;
    change();
    if (size) p.front = X.makeFront(p.plot, size.depth, size.left, size.right);
  }


  /* ---------- korak „Konstrukcija“ (čelična konstrukcija, pod, krov) ---------- */
  const lastMasonry = {};
  const lsfComp = (kind, cur) => B.cleanComp({ block: 'lsf', size: kind === 'pregradni' ? 10 : 15, insul: kind === 'spoljni' ? (cur.insul !== 'nema' ? cur.insul : 'kamena') : 'nema', d: kind === 'spoljni' ? (cur.d || 10) : 0, pin: 0, pout: kind === 'spoljni' ? 0.7 : 0, step: 60 }, cur);

  function setSystem(kind, system) {
    const b = P().build, cur = b.walls[kind], now = PD.frame.kindOf(cur) || 'zid';
    if (system === now) return;
    if (now === 'zid') lastMasonry[kind] = clone(cur);
    if (system === 'lsf') b.walls[kind] = lsfComp(kind, cur);
    else if (system === 'isk') b.walls[kind] = kind === 'pregradni' ? lsfComp(kind, cur) : B.cleanComp(B.skeletonComp(kind));
    else b.walls[kind] = lastMasonry[kind] ? clone(lastMasonry[kind]) : clone(B.PRESETS[kind][0]);
    S.selection = null; commit(); E.fit();
  }

  function stack(layers, title) {
    const { h, note } = kit();
    const W = 246, H_ = 150, k = 2;
    const canvas = h('canvas', { width: W * k, height: H_ * k, class: 'section', role: 'img', 'aria-label': title + ': ' + layers.map(l => l.name).join(', ') });
    PD.frame.drawStack(canvas.getContext('2d'), layers, 0, 0, W * k, H_ * k, k);
    return [canvas, h('ol', { class: 'layerlist' }, layers.map(l => h('li', {}, l.name + (l.d > 0 ? ` (${R.fmt(l.d, 1)} cm)` : ''))))].concat(note ? [] : []);
  }

  function frameLeft(tools) {
    const { h, heading, selectField, numField, note, floorBar, button } = kit();
    const p = P(), b = p.build;
    const sys = kind => PD.frame.kindOf(b.walls[kind]) || 'zid';
    const opt = [['zid', 'Zidani (blok / cigla)'], ['lsf', 'Laka čelična konstrukcija (LSF, C profili)'], ['isk', 'Čelični skelet (I profili) + slojevi']];
    const all = ['spoljni', 'nosivi', 'pregradni'].every(k => sys(k) !== 'zid');
    const multi = p.floors.length > 1;
    const fl = b.floor, rf = b.rafter;
    const setF = patch => { Object.assign(fl, patch); commit(); };
    const setR = patch => { Object.assign(rf, patch); commit(); };
    const fm = PD.frame.floorModel(p, Math.max(1, E.state.floorIndex));
    const rm = PD.frame.roofModel(p);
    const chosen = ['spoljni', 'nosivi', 'pregradni'].find(k => sys(k) === 'isk') || ['spoljni', 'nosivi', 'pregradni'].find(k => sys(k) === 'lsf');
    return [floorBar(),
      h('section', {}, heading('Alati'), h('div', { class: 'tools' }, tools)),
      h('section', {}, heading('Sistem gradnje zidova'),
        note('Svaku vrstu zida biraš posebno. Pojedinačan zid menjaš klikom na njega (desno).'),
        ...Object.entries(B.KINDS).map(([kind, name]) => selectField('sys_' + kind, name, sys(kind), opt, v => setSystem(kind, v))),
        h('div', { class: 'row' },
          button('Cela kuća: LSF', () => { ['spoljni', 'nosivi', 'pregradni'].forEach(k => setSystem(k, 'lsf')); }, 'wide'),
          button('Cela kuća: I profili', () => { ['spoljni', 'nosivi', 'pregradni'].forEach(k => setSystem(k, 'isk')); }, all ? 'wide' : 'primary wide'),
          button('Sve zidano', () => { ['spoljni', 'nosivi', 'pregradni'].forEach(k => setSystem(k, 'zid')); }, 'wide')),
        chosen && h('details', { class: 'info', open: '' }, h('summary', {}, `Čelična konstrukcija (${B.KINDS[chosen].toLowerCase()}): slojevi i profili`),
          ...compEditor(b.walls[chosen], chosen, c => { b.walls[chosen] = c; }),
          note('Ovde menjaš vrstu zida koja je prva čelična u listi. Ostale (npr. unutrašnji nosivi) menjaš tako što je izabereš iznad. Slojevi se vide i u koraku „Zidovi“.'))),
      multi && h('section', {}, heading('Međuspratna konstrukcija (pod sprata)'),
        selectField('floorType', 'Vrsta', fl.type, [['celik', 'Lake čelične grede C + OSB'], ['inos', 'Čelični I nosači (IPE) + spregnuta betonska ploča'], ['drvo', 'Drvene grede + OSB'], ['ab', 'Armirano-betonska ploča']], v => setF(v === 'inos' ? { type: v, depth: 20, step: 100 } : fl.type === 'inos' ? { type: v, depth: 20, step: 40 } : { type: v })),
        fl.type !== 'ab' && selectField('floorDepth', fl.type === 'inos' ? 'I profil nosača' : 'Visina grede', fl.depth, fl.type === 'inos' ? [[16, 'IPE 160'], [20, 'IPE 200'], [24, 'IPE 240'], [30, 'IPE 300']] : [15, 20, 25, 30].map(v => [v, v + ' cm']), v => setF({ depth: +v })),
        fl.type !== 'ab' && selectField('floorStep', fl.type === 'inos' ? 'Razmak nosača' : 'Razmak greda', fl.step, fl.type === 'inos' ? [[100, '100 cm'], [150, '150 cm']] : [[40, '40 cm'], [60, '60 cm']], v => setF({ step: +v })),
        fl.type !== 'ab' && selectField('floorInsul', 'Izolacija između greda (zvuk)', fl.insul, Object.entries(B.INSUL).filter(([, i]) => !i.sound).map(([id, i]) => [id, i.name]), v => setF({ insul: v, d: v === 'nema' ? 0 : fl.d || 10 })),
        fl.type !== 'ab' && fl.insul !== 'nema' && numField('floorD', 'Debljina izolacije', fl.d, 'cm', v => setF({ d: Math.min(fl.depth, Math.max(1, v)) }), 1),
        selectField('floorDeck', 'Gornji slojevi', fl.deck, [['osb', 'OSB + podna obloga'], ['suvi', 'OSB + suvi estrih'], ['mokri', 'OSB + mokri estrih 5 cm']], v => setF({ deck: v })),
        ...stack(PD.frame.floorLayers(fl), 'Slojevi međuspratne konstrukcije'),
        ...(fm ? fm.notes.map(t => note(t)) : []),
        note('Ispod poda prizemlja ide hidroizolacija i izolacija ploče (korak „Zidovi“).')),
      p.type === 'kuca' && h('section', {}, heading('Krovna konstrukcija'),
        selectField('rafType', 'Vrsta', rf.type, [['celik', 'Laki čelični rogovi (C)'], ['ipe', 'Čelični I rogovi (IPE) na većem razmaku'], ['drvo', 'Drveni rogovi']], v => setR(v === 'ipe' ? { type: v, depth: 20, step: 100 } : rf.type === 'ipe' ? { type: v, depth: 20, step: 60 } : { type: v })),
        selectField('rafDepth', 'Visina roga', rf.depth, rf.type === 'ipe' ? [[16, 'IPE 160'], [20, 'IPE 200'], [24, 'IPE 240'], [30, 'IPE 300']] : [15, 20, 25, 30].map(v => [v, v + ' cm']), v => setR({ depth: +v })),
        selectField('rafStep', 'Razmak rogova', rf.step, (rf.type === 'ipe' ? [100, 150, 200] : [40, 60, 80, 100]).map(v => [v, v + ' cm']), v => setR({ step: +v })),
        ...stack(PD.frame.roofLayers(p), 'Slojevi krova'),
        ...(rm ? rm.notes.map(t => note(t)) : [])),
    ];
  }

  function wallSystemField(w, i) {
    const { selectField } = kit();
    const own = w.c ? (PD.frame.kindOf(w.c) || 'zid') : '';
    return selectField('wSys', 'Sistem ovog zida', own, [['', 'Kao ostali zidovi ove vrste'], ['lsf', 'Laka čelična konstrukcija (LSF)'], ['isk', 'Čelični skelet (I profili) + slojevi'], ['zid', 'Zidani (blok / cigla)']], v => {
      const again = reselect(w);
      if (!v) delete w.c;
      else if (v === 'lsf') w.c = lsfComp(i.kind, i.comp);
      else if (v === 'isk') w.c = i.kind === 'pregradni' ? lsfComp(i.kind, i.comp) : B.cleanComp(B.skeletonComp(i.kind));
      else w.c = clone(PD.frame.kindOf(i.comp) ? B.PRESETS[i.kind][0] : i.comp);
      M.invalidate(); commit(); again();
    });
  }

  function frameWall(w) {
    const { h, heading, stat, note } = kit();
    const p = P(), fi = E.state.floorIndex, info = B.info(p, E.floor()).get(w.id);
    const model = PD.frame.wallAny(p, fi, w, info.comp, info.kind);
    const out = [heading('Izabrani zid'), stat('Dužina', R.m(G.dist(w.a, w.b))), stat('Vrsta', B.KINDS[info.kind]), wallSystemField(w, info)];
    if (!model) return [...out, note('Zid je zidan: nema čeličnih profila. Izaberi „Čelična konstrukcija“ iznad da vidiš raspored profila.'), stat('Debljina', cm(B.thickness(info.comp)))];
    const k = 2, Hh = 170, W = Math.max(246, Math.min(900, Math.round(model.L * 0.6)));
    const canvas = h('canvas', { width: W * k, height: Hh * k, class: 'section', style: `width:${W}px;max-width:none`, role: 'img', 'aria-label': 'Raspored profila u zidu' });
    PD.frame.drawWall(canvas.getContext('2d'), model, 4 * k, 4 * k, (W - 8) * k, (Hh - 22) * k, k);
    const s = model.stats;
    return [...out, h('div', { class: 'wallscroll' }, canvas), W > 246 && note('Zid je dug: pomeraj sliku levo-desno.'),
      h('div', { class: 'legend' }, (model.type === 'isk' ? PD.frame.LEGEND_I : PD.frame.LEGEND).map(([role, text]) => h('span', { class: 'lg' }, h('i', { style: `background:${PD.frame.COLORS[role]}` }), text))),
      heading('Profili u ovom zidu'),
      ...(model.type === 'isk'
        ? [stat('Stubovi', `${s.studs} kom ${model.prof}, najviše ${model.step / 100} m razmak`), stat('Greda na vrhu i nad otvorima', R.fmt(s.trackM, 1) + ' m'), stat('Rigle za oblogu', R.fmt(s.girtM, 1) + ' m')]
        : [stat('Profil', `C${model.depth} × ${R.fmt(model.mm, 1)} mm, razmak ${model.step} cm`), stat('Stubova (komada)', s.studs), stat('Vođice', R.fmt(s.trackM, 1) + ' m')]),
      s.headerM > 0 && stat('Nadvratnici', R.fmt(s.headerM, 1) + ' m'), s.strapM > 0 && stat('Trake za ukrućenje', R.fmt(s.strapM, 1) + ' m'),
      stat('Čelik (okvirno)', R.fmt(s.kg, 0) + ' kg'),
      heading('Gde je ojačano i zašto'),
      ...model.notes.map(t => note(t)),
      stat('Ukupna debljina zida', cm(B.thickness(info.comp))),
      h('div', {}, compEditor(w.c || info.comp, info.kind, c => { if (w.c) { const again = reselect(w); w.c = c; setTimeout(again); } else { P().build.walls[info.kind] = c; } }))];
  }

  function frameRight() {
    const { h, heading, stat, note, button } = kit();
    const p = P(), a = PD.frame.analyze(p), t = a.tot;
    const s = E.state.selection;
    if (s && s.kind === 'wall') return frameWall(s.obj);
    const out = [heading('Pregled konstrukcije')];
    if (!a.any) return [...out, note('Nijedan zid nije čelični. Levo izaberi „Čelična konstrukcija“ za vrste zidova ili celu kuću, pa se ovde pojavljuje raspored profila, ojačanja i količine. Klikom na zid vidiš njegov izgled sa profilima.'), ...materialsNote()];
    out.push(stat('Zidova čeličnih', `${t.wallsLsf} od ${t.walls}` + (t.wallsSkel ? ` (od toga ${t.wallsSkel} sa I profilima)` : '')));
    if (t.wallsSkel) out.push(stat('I stubova (komada)', String(t.cols)), ...Object.entries(t.byProf).map(([k, v]) => stat('Profil ' + k, R.fmt(v, 0) + ' m')), stat('Rigle za oblogu', R.fmt(t.girtM, 0) + ' m'));
    if (t.wallsLsf > t.wallsSkel) out.push(stat('LSF stubovi i vođice', R.fmt(t.studM + t.trackM - 0, 0) + ' m'), stat('Trake za ukrućenje', R.fmt(t.strapM, 0) + ' m'));
    out.push(stat('Čelik u zidovima', R.fmt(t.kg / 1000, 2) + ' t'));
    if (t.floorM) out.push(stat('Grede međuspratne konstrukcije', R.fmt(t.floorM, 0) + ' m ≈ ' + R.fmt(t.floorKg / 1000, 2) + ' t'));
    if (t.roofM) out.push(stat('Rogovi', R.fmt(t.roofM, 0) + ' m' + (t.roofKg ? ' ≈ ' + R.fmt(t.roofKg / 1000, 2) + ' t' : '')));
    const warns = [];
    a.floors.forEach((f, fi) => f.walls.forEach(x => { if (x.unsupported) warns.push(`${p.floors[fi].name}: zid dužine ${R.m(G.dist(x.w.a, x.w.b))} nema zid ispod sebe. Ispod mora ići dupla greda / podvlaka ili ga treba poravnati sa zidom prizemlja.`); }));
    a.floors.forEach((f, fi) => { if (f.floor) f.floor.notes.forEach(n => warns.push(`${p.floors[fi].name}: ${n}`)); });
    out.push(note('Na planu: plavo isprekidano su grede poda ove etaže (idu preko kraće strane sobe), narandžasto su dvostruke grede uz otvor za stepenište, a puni stubovi se vide u zidovima.'));
    out.push(heading('Šta proveriti'));
    if (warns.length) out.push(...warns.map(t_ => h('p', { class: 'verdict mid' }, '● ' + t_)));
    else out.push(h('p', { class: 'verdict good' }, '✔ Zidovi sprata leže na zidovima ispod, a rasponi greda su u okvirnim granicama.'));
    out.push(note('Ovo je orijentacioni raspored profila za razgovor sa projektantom i predmer. Dimenzije profila, debljinu lima, spojeve i ankerisanje mora da odredi statičar (proračun opterećenja vetrom, snegom i seizmikom).'));
    out.push(...materialsNote());
    return out;
  }

  function materialsNote() {
    const { note, h, heading } = kit();
    const item = (a, b) => h('p', { class: 'note' }, h('b', {}, a + '. '), b);
    return [heading('Kako ide čelični skelet'),
      item('Temelj i ankeri', 'Donja vođica (U) se ankeruje u ploču ili temeljni zid; ispod ide hidroizolaciona traka i zaptivna traka.'),
      item('Zidovi', 'C stubovi na 40 ili 60 cm, u liniji sa gredama poda i rogovima. Uz svaki otvor ide noseći + pomoćni stub i nadvratnik; uglovi su dupli.'),
      item('Skelet od I profila', 'IPE ili HEA stubovi na 3 do 6 m nose tavanicu i krov, a zid između njih je samo ispuna slojeva. Zato su otvori slobodniji, a oblogu nose horizontalne rigle između stubova.'),
      item('Ukrućenje', 'Dijagonalne trake ili ploče (OSB / cementna) daju zidu otpornost na vetar; polja za trake treba da su na krajevima zida i bar na svakih ~3 m.'),
      item('Toplotni most', 'Čelik jako provodi toplotu: spoljašnja neprekidna izolacija (kamena vuna ili EPS) preko cele konstrukcije sprečava kondenz na profilima.'),
      item('Sprat i pod', 'Grede ležu na gornju vođicu ili na posebnu podvlaku; teški zidovi sprata moraju biti iznad zidova ispod ili iznad dvostruke grede.'),
      item('Krov', 'Rogovi ili krovne rešetke oslanjaju se na gornju vođicu zida; veza ankerima ili vezivnim trakama protiv podizanja vetrom.')];
  }

  return { frameLeft, frameRight, wallsLeft, wallsRight, wallDetail, heatingLeft, heatingRight, roomHeat, frontPanel, keepFront };
})();
