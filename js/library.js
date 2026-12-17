/* Biblioteka projekata: svi projekti se sami čuvaju u pregledaču i otvaraju po imenu. */
window.PD = window.PD || {};
PD.library = (function () {
  const M = PD.model;
  let dlg = null;

  const ago = t => {
    const s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 60) return 'upravo sada';
    if (s < 3600) return `pre ${Math.round(s / 60)} min`;
    if (s < 86400) return `pre ${Math.round(s / 3600)} h`;
    return new Date(t).toLocaleDateString('sr-Latn-RS', { day: 'numeric', month: 'numeric', year: 'numeric' });
  };

  function build() {
    dlg = document.createElement('dialog');
    dlg.id = 'libDialog';
    document.body.appendChild(dlg);
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  }

  function show(pickFile) {
    if (!dlg) build();
    const h = PD.ui.kit.h;
    const draw = () => {
      const items = M.library.list(), cur = M.library.current();
      const rows = items.map(it => h('div', { class: 'lib-row' + (it.id === cur ? ' current' : '') },
        h('div', { class: 'lib-name' }, h('b', {}, it.name || 'Bez imena'), it.id === cur ? h('em', {}, ' · otvoren') : ''),
        h('div', { class: 'lib-meta' }, `${ago(it.t)} · ${it.type === 'kuca' ? 'kuća' : 'stan'} · spratova: ${it.floors} · ${it.kb} KB`),
        h('div', { class: 'lib-btns' },
          it.id === cur ? null : h('button', { type: 'button', class: 'primary', onclick: () => openItem(it) }, 'Otvori'),
          h('button', { type: 'button', onclick: () => { if (confirm(`Obrisati projekat „${it.name}“ iz biblioteke? Ovo ne može da se poništi.`)) { M.library.remove(it.id); draw(); } } }, 'Obriši'))));
      dlg.replaceChildren(
        h('h2', {}, 'Moji projekti'),
        h('p', { class: 'hint' }, 'Projekti se čuvaju sami, u ovom pregledaču, pod imenom koje si im dao. Za kopiju na računaru koristi „Sačuvaj“.'),
        h('div', { class: 'lib-list' }, rows.length ? rows : h('p', { class: 'hint' }, 'Još nema sačuvanih projekata. Čim nešto nacrtaš, pojaviće se ovde.')),
        h('p', { class: 'hint' }, `Zauzeto u pregledaču: ${M.library.usedKb()} KB (okvirno limit je oko 5000 KB).`),
        h('div', { class: 'dialog-actions' },
          h('button', { type: 'button', onclick: () => { dlg.close(); pickFile(); } }, 'Otvori fajl (.json / PDF)…'),
          rows.length ? h('button', { type: 'button', title: 'Svi projekti iz biblioteke u jednom JSON fajlu', onclick: () => PD.ui.toast(`Sačuvana biblioteka: ${exportAll()} projekata.`) }, 'Izvezi sve projekte') : null,
          M.project ? h('button', { type: 'button', onclick: () => { M.library.copy(); PD.ui.toast('Napravljena je kopija trenutnog projekta u biblioteci.'); draw(); } }, 'Sačuvaj kopiju') : null,
          h('span'),
          h('button', { type: 'button', onclick: () => dlg.close() }, 'Zatvori')));
    };
    const openItem = it => {
      /* trenutni projekat je već sačuvan automatski */
      M.library.saveNow();
      const p = M.library.read(it.id);
      if (!p) { PD.ui.toast('Projekat nije moguće pročitati.'); draw(); return; }
      PD.ui.open(p);
      M.library.use(it.id);
      dlg.close();
      const w = document.querySelector('#wizard');
      if (w && w.open) w.close();
      PD.ui.toast(`Otvoren projekat „${p.name}“.`);
    };
    draw();
    if (!dlg.open) dlg.showModal();
  }

  /* cela biblioteka u jednom JSON fajlu (rezervna kopija ili prenos na drugi računar) */
  function exportAll() {
    M.library.saveNow();
    const projects = M.library.list().map(it => M.library.read(it.id)).filter(Boolean);
    const blob = new Blob([JSON.stringify({ app: 'planer-doma-biblioteka', version: 1, saved: new Date().toISOString(), projects }, null, 1)], { type: 'application/json' });
    PD.io.download(blob, 'Planer-doma-svi-projekti.biblioteka.json');
    return projects.length;
  }
  function isLibrary(text) { return text.slice(0, 400).indexOf('planer-doma-biblioteka') >= 0; }
  function importText(text) {
    const data = JSON.parse(text);
    if (!data || data.app !== 'planer-doma-biblioteka' || !Array.isArray(data.projects)) throw new Error('Ovo nije fajl biblioteke projekata.');
    let n = 0;
    for (const raw of data.projects) { const p = M.sanitize ? M.sanitize(raw) : raw; if (p && M.library.add(p)) n++; }
    return n;
  }
  return { show, exportAll, isLibrary, importText };
})();
