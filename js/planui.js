/* Koraci „Instalacije“ i „Predmer“: paneli i tabela. */
window.PD = window.PD || {};

PD.planui = (function () {
  const M = PD.model, E = PD.editor, I = PD.install, C = PD.costs;
  const S = E.state;
  const P = () => M.project;
  const kit = () => PD.ui.kit;
  const commit = () => M.commit();
  const closed = new Set();

  /* ---------- instalacije ---------- */
  function pointButton(type) {
    const { h } = kit();
    const on = S.tool === 'point' && S.pointType === type;
    return h('button', { class: 'tool' + (on ? ' on' : ''), 'data-point': type, onclick: () => E.setTool(on ? 'select' : 'point', type) }, h('i', {}, I.icon(type, 34)), h('span', {}, I.TYPES[type].name));
  }

  function suggest(room) {
    const added = I.suggest(P(), S.floorIndex, room);
    E.setTool('select');
    commit();
    kit().toast(added ? `Predloženo tačaka: ${added}. Pomeraj ih ili briši po potrebi.` : 'Nema novih predloga.');
  }

  function installLeft(tools) {
    const { h, heading, note, button, floorBar } = kit();
    const floor = E.floor();
    return [floorBar(),
      h('section', {}, heading('Alati'), h('div', { class: 'tools' }, tools)),
      h('section', {}, heading('Predlog programa'),
        button('Predloži za celu etažu', () => {
          if (!M.analysis(E.floor()).rooms.length) return kit().toast('Prvo nacrtaj sobe u koraku „Raspored“.');
          suggest();
        }, 'primary wide'),
        floor.points && floor.points.length > 0 && button('Obriši sve tačke na etaži', () => { E.floor().points = []; E.select(null); commit(); }, 'wide danger'),
        note('Predlog prati vrstu sobe, vrata i opremu koju si postavio (sudopera, kada, WC…). Zato prvo uredi enterijer. Tačke koje si sam dodao ili pomerio ostaju.')),
      ...Object.entries(I.GROUPS).map(([group, name]) => h('section', {}, heading(name),
        h('div', { class: 'tools points' }, Object.keys(I.TYPES).filter(t => I.TYPES[t].group === group).map(pointButton)))),
    ];
  }

  const countList = points => {
    const { h } = kit();
    return I.count(points).map(([type, n]) => h('div', { class: 'pointrow' }, I.icon(type, 26), h('span', {}, I.TYPES[type].name), h('b', {}, n)));
  };

  function installRight() {
    const { h, heading, note, stat } = kit();
    const p = P(), floor = E.floor(), points = floor.points || [];
    const rooms = I.byRoom(p, S.floorIndex);
    return [heading('Plan instalacija'),
      !points.length && note('Još nema tačaka. Klikni „Predloži za celu etažu“ ili izaberi simbol levo pa klikni na zid.'),
      points.length > 0 && stat('Tačaka na etaži', String(points.length)),
      countList(points),
      rooms.length > 0 && heading('Po sobama'),
      rooms.map(r => h('div', { class: 'qty' }, h('b', {}, `${r.name} (${r.points.length})`),
        h('span', {}, I.count(r.points).map(([t, n]) => `${I.TYPES[t].name.toLowerCase()} × ${n}`).join(', ')))),
      note('Ovo je skica za dogovor sa majstorom. Strujne krugove, preseke vodova, osigurače, uzemljenje, zaštitu u kupatilu i prečnike cevi određuje ovlašćeni projektant ili izvođač.'),
    ];
  }

  function roomPoints(room) {
    const { heading, note, button } = kit();
    const p = P(), floor = E.floor(), an = M.analysis(floor);
    const inside = (floor.points || []).filter(q => I.roomOf(floor, an, q) === room);
    return [heading(room.meta ? room.meta.name : 'Soba'),
      button('Predloži za ovu sobu', () => suggest(room), 'primary wide'),
      inside.length > 0 && button('Obriši tačke u sobi', () => { E.floor().points = floor.points.filter(q => !inside.includes(q)); E.select(null); commit(); }, 'wide danger'),
      !inside.length && note('U ovoj sobi još nema tačaka.'),
      countList(inside),
      note('Vrstu sobe menjaš u koraku „Raspored“ ili „Enterijer“; od nje zavisi predlog.'),
    ];
  }

  function pointPanel(point) {
    const { heading, selectField, numField, button, note } = kit();
    const def = I.def(point.type);
    const change = patch => { Object.assign(point, patch); delete point.auto; commit(); };
    return [heading(def.name),
      selectField('pointType', 'Vrsta', point.type, Object.entries(I.TYPES).filter(([, d]) => d.mount === def.mount).map(([id, d]) => [id, d.name]), v => { delete point.z; change({ type: v }); }),
      def.mount === 'zid' && numField('pointZ', 'Visina od poda', I.heightOf(P(), point), 'cm', v => change({ z: Math.min(600, v) }), 0),
      note(def.mount === 'zid' ? 'Prevuci tačku duž zida ili na drugi zid.' : 'Prevuci tačku na željeno mesto.'),
      button('Obriši tačku', () => E.remove(), 'wide danger'),
    ];
  }

  /* ---------- predmer ---------- */
  const setCosts = patch => { Object.assign(P().costs, patch); commit(); };

  function costsLeft() {
    const { h, heading, note, button, selectField, numField } = kit();
    const c = P().costs;
    return [
      h('section', {}, heading('Podešavanja'),
        selectField('currency', 'Valuta', c.currency, Object.entries(C.CURRENCIES), v => setCosts({ currency: v })),
        numField('waste', 'Rezerva za otpad', c.waste, '%', v => setCosts({ waste: Math.min(50, v) }), 0),
        numField('extra', 'Nepredviđeni troškovi', c.extra, '%', v => setCosts({ extra: Math.min(100, v) }), 0),
        note('Rezerva se dodaje na materijal (zidove, izolaciju, obrade, podove, krov, fasadu, cevi, površine u dvorištu). Nepredviđeni troškovi se dodaju na ukupan zbir.')),
      h('section', {}, heading('Izvoz'),
        button('Preuzmi tabelu (CSV)', () => {
          PD.io.download(new Blob([C.csv(P())], { type: 'text/csv;charset=utf-8' }), PD.io.fileName(P(), '-predmer.csv'));
          kit().toast('CSV fajl se otvara u Excelu ili LibreOffice-u.');
        }, 'wide'),
        note('Predmer ulazi i u PDF (dugme „Izvezi PDF“).')),
      h('section', {}, heading('Kako se koristi'),
        note('1. Količine program računa sam iz crteža i osvežava ih posle svake izmene.'),
        note('2. Cene upiši po jedinici mere, iz ponude svog dobavljača ili majstora. Program ne dolazi sa cenama.'),
        note('3. Isključi kvačicu za ono što već imaš ili ne kupuješ.'),
        note('4. Rad i druge troškove dodaj dole, pod „Dodate stavke“.')),
    ];
  }

  function costsRight() {
    const { h, heading, note, stat } = kit();
    const t = C.table(P()), cur = t.currency;
    return [heading('Zbir'),
      t.groups.map(g => stat(g.title, g.sum ? `${C.money(g.sum)} ${cur}` : '-')),
      t.extra > 0 && stat('Nepredviđeno', `${C.money(t.extra)} ${cur}`),
      h('div', { class: 'total', 'data-total': '' }, h('span', {}, 'Ukupno'), h('b', {}, `${C.money(t.total)} ${cur}`)),
      note(`Cena je upisana za ${t.priced} od ${t.rows} uključenih stavki.` + (t.priced < t.rows ? ' Zbir obuhvata samo stavke sa cenom.' : '')),
      note('Količine su okvirne: bez temelja, ploča i serklaža, armature, veznog materijala i rada, osim ako ih sam dodaš.'),
    ];
  }

  const num = s => parseFloat(String(s).trim().replace(/\s/g, '').replace(',', '.'));
  const plain = v => (v ? String(v).replace('.', ',') : '');

  function textCell(key, value, apply, cls, placeholder) {
    const { h } = kit();
    const input = h('input', { type: 'text', value, 'data-key': key, class: cls, placeholder, inputmode: cls === 'num' ? 'decimal' : null, 'aria-label': placeholder });
    input.addEventListener('change', () => apply(input.value));
    input.addEventListener('keydown', e => { if (e.key === 'Enter') input.blur(); });
    return input;
  }
  /* upisani broj ili 0 za prazno polje; neispravan unos se odbija */
  const numeric = apply => text => {
    const v = text.trim() ? num(text) : 0;
    if (!Number.isFinite(v) || v < 0) { kit().toast('Unesi ispravan broj.'); PD.ui.renderAll(); return; }
    apply(v);
  };

  function sheet(el) {
    const { h, heading, note, button, selectField } = kit();
    const p = P(), c = p.costs, t = C.table(p), cur = t.currency, scroll = el.scrollTop;

    const setPrice = (r, v) => {
      if (r.custom) r.custom.price = v;
      else { const prices = Object.assign({}, c.prices); if (v) prices[r.key] = v; else delete prices[r.key]; c.prices = prices; }
      commit();
    };
    const include = (r, on) => setCosts({ off: on ? c.off.filter(k => k !== r.key) : [...c.off, r.key] });

    const row = r => h('tr', { class: r.on ? '' : 'off', 'data-row': r.key },
      h('td', { class: 'pick' }, h('input', { type: 'checkbox', checked: r.on, tabindex: '-1', 'data-key': 'on:' + r.key, title: 'Uračunaj u zbir', onchange: e => include(r, e.target.checked) })),
      r.custom ? h('td', {}, h('div', { class: 'own' }, textCell('name:' + r.key, r.custom.name, v => { r.custom.name = v.slice(0, 120); commit(); }, 'name', 'Naziv stavke'),
        button('✕', () => setCosts({ custom: c.custom.filter(x => x !== r.custom), off: c.off.filter(k => k !== r.key) }), 'x', 'Obriši stavku'))) : h('td', {}, r.name),
      h('td', { class: 'n' }, r.custom ? textCell('qty:' + r.key, plain(r.custom.qty), numeric(v => { r.custom.qty = v; commit(); }), 'num', 'Količina') : C.number(r.buy, 1)),
      h('td', {}, r.custom ? selectField('unit:' + r.key, null, r.unit, C.UNITS.map(u => [u, u]), v => { r.custom.unit = v; commit(); }) : r.unit),
      h('td', { class: 'n' }, textCell('price:' + r.key, plain(r.price), numeric(v => setPrice(r, v)), 'num', 'Cena')),
      h('td', { class: 'n sum' }, r.on && r.price ? C.money(r.amount) : '-'));

    const head = () => h('thead', {}, h('tr', {}, h('th', {}), h('th', {}, 'Stavka'), h('th', { class: 'n' }, 'Količina'), h('th', {}, 'Jed.'), h('th', { class: 'n' }, `Cena (${cur})`), h('th', { class: 'n' }, `Iznos (${cur})`)));
    const groups = t.groups.some(g => g.id === 'ostalo') ? t.groups : [...t.groups, { id: 'ostalo', title: C.GROUPS.ostalo, rows: [], sum: 0 }];
    el.replaceChildren(
      h('div', { class: 'sheethead' }, h('h2', {}, 'Predmer i troškovi'), h('b', {}, `${C.money(t.total)} ${cur}`)),
      t.rows === 0 ? note('Nacrtaj zidove i sobe, pa će se ovde pojaviti količine.') : '',
      ...groups.map(g => h('details', { class: 'sheetgroup', open: !closed.has(g.id), 'data-costgroup': g.id, ontoggle: e => { e.target.open ? closed.delete(g.id) : closed.add(g.id); } },
        h('summary', {}, h('span', {}, g.title), h('em', {}, g.rows.length ? `${g.rows.length}` : ''), h('b', {}, g.sum ? `${C.money(g.sum)} ${cur}` : '')),
        g.rows.length ? h('table', {}, head(), h('tbody', {}, g.rows.map(row))) : '',
        g.id === 'ostalo' ? button('+ Dodaj stavku (rad, temelj, priključak…)', () => {
          const id = M.uid();
          closed.delete('ostalo');
          setCosts({ custom: [...c.custom, { id, name: '', unit: 'paušal', qty: 1, price: 0 }] });
          setTimeout(() => { const input = el.querySelector(`[data-key="name:svoje:${id}"]`); if (input) input.focus(); }, 30);
        }, 'wide') : '')));
    el.scrollTop = scroll;
  }

  return { installLeft, installRight, roomPoints, pointPanel, costsLeft, costsRight, sheet };
})();
