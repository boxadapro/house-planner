/* Pokretanje programa. */
(function () {
  const $ = s => document.querySelector(s);
  const { editor: E, model: M, ui, io } = PD;

  E.init($('#canvas'));
  PD.view3d.init($('#canvas3d'));
  ui.init();

  /* otvaranje fajla: dugme ili prevlačenje fajla u prozor */
  const input = $('#file');
  const pick = () => { input.value = ''; input.click(); };
  $('#open').onclick = () => PD.library.show(pick);
  $('#wizardOpen').onclick = () => PD.library.show(pick);
  input.onchange = () => input.files[0] && io.openFile(input.files[0]);
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) io.openFile(file);
  });

  /* telefon i tablet: leva i desna tabla su donji paneli koji se otvaraju dugmetom */
  const sheet = which => { document.body.classList.toggle('show-left', which === 'left'); document.body.classList.toggle('show-right', which === 'right'); };
  $('#openLeft').onclick = () => sheet('left');
  $('#openRight').onclick = () => sheet('right');
  $('#canvas').addEventListener('pointerdown', () => sheet(null), true);
  $('#canvas3d').addEventListener('pointerdown', () => sheet(null), true);
  $('#left').addEventListener('click', e => { if (e.target.closest('[data-tool], [data-roofcard]')) sheet(null); });
  $('#modes').addEventListener('click', () => sheet(null));

  $('#save').onclick = () => { io.saveProject(); ui.toast('Projektni fajl je sačuvan u folder za preuzimanje.'); };
  $('#png').onclick = io.exportPNG;
  $('#pdf').onclick = () => {
    const house = M.project.type === 'kuca';
    document.querySelectorAll('#exportForm [data-only="kuca"]').forEach(el => { el.hidden = !house; });
    $('#exportDialog').showModal();
  };
  const help = () => {
    const dlg = $('#helpDialog');
    if (document.querySelector('dialog[open]')) return;
    dlg.querySelectorAll('[data-only="kuca"]').forEach(el => { el.hidden = !!M.project && M.project.type !== 'kuca'; });
    dlg.showModal();
    dlg.scrollTop = 0;
  };
  $('#help').onclick = help;
  window.addEventListener('keydown', e => {
    if (e.key === 'F1' || (e.key === '?' && !/^(input|select|textarea)$/i.test(e.target.tagName))) { e.preventDefault(); help(); }
  });

  $('#exportCancel').onclick = () => $('#exportDialog').close();
  $('#exportForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target.elements;
    const opts = { paper: f.paper.value, scale: +f.scale.value, site: f.site.checked, roof: f.roof.checked, roofPlan: f.roofPlan.checked, blueprint: f.blueprint.checked, furnished: f.furnished.checked, pictures: f.pictures.checked, walls: f.walls.checked, heating: f.heating.checked, tables: f.tables.checked, wiring: f.wiring.checked, costs: f.costs.checked };
    const go = $('#exportGo');
    go.disabled = true; go.textContent = 'Pravim PDF…';
    setTimeout(() => {
      try {
        const pages = io.exportPDF(opts);
        $('#exportDialog').close();
        const bigger = opts.scale && pages.some(p => p.scale && p.scale !== opts.scale);
        ui.toast(`PDF je napravljen (strana: ${pages.length}).` + (bigger ? ' Gde crtež nije stao u izabranu razmeru, upotrebljena je prva koja staje.' : ''));
      } catch (err) {
        console.error(err);
        ui.toast('Greška pri izvozu: ' + err.message);
      }
      go.disabled = false; go.textContent = 'Napravi PDF';
    }, 60);
  });

  window.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && M.project) {
      e.preventDefault();
      io.saveProject();
      ui.toast('Projektni fajl je sačuvan u folder za preuzimanje.');
    }
  });

  window.addEventListener('pd-save-failed', () => ui.toast('Pregledač nema više mesta za automatsko čuvanje. Obriši stare projekte iz „Otvori“ ili sačuvaj fajl.'));
  const saved = M.stored();
  if (saved) {
    ui.open(saved.project);
    if (saved.id) M.library.use(saved.id);
    ui.toast('Nastavljaš tamo gde si stao. Za novi projekat klikni „Novi“.');
  } else ui.wizard();
})();
