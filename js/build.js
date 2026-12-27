/* Konstrukcija: blokovi, izolacija, sastav zidova, koeficijent U i primena debljina na crtež.
   Vrednosti λ su tipične (orijentacione); tačne daje proizvođač za konkretan proizvod. */
window.PD = window.PD || {};

PD.build = (function () {
  const G = PD.geo, M = PD.model;

  const KINDS = { spoljni: 'Spoljni zid', nosivi: 'Unutrašnji noseći', pregradni: 'Pregradni' };

  /* sizes: debljine bloka u cm; pieces: komada po m² zida za datu debljinu */
  const BLOCKS = {
    giter: { name: 'Giter blok', l: 0.50, sizes: [19, 25], kinds: ['spoljni', 'nosivi'], color: '#c9714b', pieces: { 19: 20, 25: 25 }, note: 'Šuplji glineni blok. Čvrst i povoljan, ali slabo izoluje, pa spoljni zid traži izolaciju.' },
    termo: { name: 'Termo blok (Porotherm i sl.)', l: 0.18, sizes: [25, 30, 38], kinds: ['spoljni', 'nosivi'], color: '#b65a36', pieces: { 25: 10.7, 30: 16, 38: 16 }, note: 'Glineni blok sa mnogo sitnih šupljina. Izoluje bolje od giter bloka.' },
    ytong: { name: 'Siporeks / Ytong (porobeton)', l: 0.11, sizes: [10, 12.5, 15, 20, 25, 30, 37.5], kinds: ['spoljni', 'nosivi', 'pregradni'], color: '#dfe2de', pieces: { 10: 8, 12.5: 8, 15: 8, 20: 8, 25: 8, 30: 8, 37.5: 8 }, note: 'Lak blok koji se lako seče i dobro izoluje. Treba ga zaštititi od vlage.' },
    cigla: { name: 'Puna cigla (opeka)', l: 0.61, sizes: [12, 25, 38], kinds: ['spoljni', 'nosivi', 'pregradni'], color: '#a4452e', pieces: { 12: 52, 25: 102, 38: 153 }, note: 'Klasična cigla, česta u starijim kućama. Dobro akumulira toplotu, slabo izoluje.' },
    suplja: { name: 'Šuplja opeka / pregradni blok', l: 0.50, sizes: [7, 10, 12], kinds: ['pregradni'], color: '#d08258', note: 'Tanki glineni blok za pregradne zidove.' },
    beton: { name: 'Betonski blok', l: 1.10, sizes: [20, 25], kinds: ['spoljni', 'nosivi'], color: '#9aa0a3', pieces: { 20: 12.5, 25: 12.5 }, note: 'Čvrst i težak, gotovo da ne izoluje. Čest za podrume i pomoćne objekte.' },
    leca: { name: 'Keramzit blok (laki beton)', l: 0.35, sizes: [10, 20, 25, 30], kinds: ['spoljni', 'nosivi', 'pregradni'], color: '#b49a86', note: 'Blok od lakog betona sa ekspandiranom glinom.' },
    ab: { name: 'Armirani beton (platno)', l: 2.33, sizes: [15, 20, 25, 30], kinds: ['spoljni', 'nosivi'], color: '#767e85', note: 'Liveni noseći zid. Propušta mnogo toplote, spolja obavezno izolacija.' },
    skelet: { name: 'Drveni skelet (montažna)', l: 0.05, sizes: [10, 12, 15, 20], kinds: ['spoljni', 'nosivi', 'pregradni'], color: '#caa06a', note: 'Drvena konstrukcija ispunjena vunom (λ je prosek drveta i ispune).' },
    clt: { name: 'Masivno drvo / CLT', l: 0.13, sizes: [10, 12, 16, 20], kinds: ['spoljni', 'nosivi', 'pregradni'], color: '#b48448', note: 'Unakrsno lamelirane drvene ploče.' },
    lsf: { name: 'Čelična konstrukcija (LSF, C/U profili)', l: 0.075, sizes: [10, 15, 20], kinds: ['spoljni', 'nosivi', 'pregradni'], color: '#9fb0bd', frame: true, note: 'Hladno oblikovani pocinkovani C i U profili sa vunom u polju; iznutra dve gips ploče, spolja cementna ploča. λ je prosek čelika i vune (čelik pravi toplotni most), pa spolja skoro uvek ide dodatna izolacija bez prekida. Raspored profila vidiš u koraku „Konstrukcija“.' },
    gips: { name: 'Gips-karton sa vunom', l: 0.06, sizes: [7.5, 10, 12.5], kinds: ['pregradni'], color: '#e3e4dc', bare: true, note: 'Suva gradnja: metalni profili, ploče i vuna u sredini. Debljina uključuje ploče.' },
  };

  const INSUL = {
    nema: { name: 'Bez izolacije', l: 0, color: '#ffffff' },
    eps: { name: 'Stiropor EPS (beli)', l: 0.039, color: '#f6f2b4', note: 'Najčešći i najpovoljniji za fasade.' },
    grafit: { name: 'Grafitni stiropor (sivi)', l: 0.031, color: '#8d9296', note: 'Za istu toplotnu zaštitu treba oko petine manje debljine nego beli.' },
    kamena: { name: 'Kamena vuna', l: 0.036, color: '#c5a944', note: 'Ne gori, propušta paru i bolje štiti od buke. Skuplja od stiropora.' },
    staklena: { name: 'Staklena vuna', l: 0.037, color: '#f1d24a', note: 'Najviše za krovove, tavane i gips-karton zidove, i za ventilisane fasade.' },
    xps: { name: 'Stirodur (XPS)', l: 0.035, color: '#8fcde6', note: 'Ne upija vodu i trpi pritisak: sokla, temelji, podovi i ravni krovovi.' },
    pir: { name: 'PIR / PUR ploče', l: 0.023, color: '#efbd74', note: 'Najbolja izolacija po centimetru, ali skuplja.' },
    vlakna: { name: 'Drvena vlakna', l: 0.040, color: '#b39066', note: 'Prirodan materijal, dobro štiti i od letnje vrućine.' },
    akkamena: { name: 'Akustična kamena vuna', l: 0.035, color: '#8c8f5a', sound: true, note: 'Gušća vuna za zvučnu izolaciju zidova, preko 40 kg/m³; ne gori.' },
    akstaklena: { name: 'Akustična staklena vuna', l: 0.035, color: '#d9c85a', sound: true, note: 'Za gips-karton zidove između soba i stanova; lakša i povoljnija.' },
    pluta: { name: 'Pluta (ploče)', l: 0.040, color: '#a9784a', sound: true, note: 'Prirodna; smanjuje i udarni zvuk i prenos vibracija.' },
    akgips: { name: 'Akustični gips-karton (dvoslojni)', l: 0.25, color: '#cfd3c8', sound: true, note: 'Dve gips ploče sa zvučnom folijom; tanak sloj koji dosta smanjuje buku.' },
  };

  const WINDOWS = {
    staro: ['Staro drveno ili jednostruko staklo', 3.0],
    dvostruko: ['Starije dvostruko staklo', 2.4],
    nisko: ['PVC / ALU / drvo, dvoslojno niskoemisiono', 1.3],
    troslojno: ['Troslojno staklo', 0.9],
  };

  /* Najveći dozvoljeni U [W/m²K] - Pravilnik o energetskoj efikasnosti zgrada (Sl. glasnik RS 61/2011). */
  const LIMITS = {
    spoljni: { novi: 0.30, stari: 0.40 },
    krov: { novi: 0.15, stari: 0.20 },
    tavan: { novi: 0.30, stari: 0.40 },
    pod: { novi: 0.30, stari: 0.40 },
    prozor: { novi: 1.5, stari: 1.5 },
  };

  const comp = (block, size, insul, d) => ({ block, size, insul: insul || 'nema', d: d || 0, pin: BLOCKS[block].bare ? 0 : 1.5, pout: BLOCKS[block].bare ? 0 : insul && insul !== 'nema' ? 0.7 : 2 });

  const PRESETS = {
    spoljni: [
      comp('giter', 25, 'eps', 12), comp('giter', 25, 'grafit', 10), comp('termo', 25, 'grafit', 10), comp('termo', 38),
      comp('ytong', 37.5), comp('ytong', 25, 'kamena', 8), comp('skelet', 15, 'kamena', 8), comp('lsf', 15, 'kamena', 10), comp('cigla', 38),
    ],
    nosivi: [comp('giter', 19), comp('giter', 25), comp('termo', 25), comp('ytong', 20), comp('cigla', 25), comp('ab', 20), comp('lsf', 15), comp('lsf', 10)],
    pregradni: [comp('suplja', 10), comp('ytong', 10), comp('cigla', 12), comp('gips', 10), comp('ytong', 12.5), comp('suplja', 7), comp('lsf', 10)],
  };
  /* unutrašnji zidovi imaju malter sa obe strane */
  for (const kind of ['nosivi', 'pregradni']) PRESETS[kind].forEach(c => { if (!BLOCKS[c.block].bare) c.pout = 1.5; });

  for (const k of Object.keys(PRESETS)) PRESETS[k].forEach(c => { if (c.block === 'lsf') c.step = 60; });

  const clone = o => JSON.parse(JSON.stringify(o));
  const defaults = () => ({
    walls: { spoljni: clone(PRESETS.spoljni[0]), nosivi: clone(PRESETS.nosivi[0]), pregradni: clone(PRESETS.pregradni[0]) },
    roof: { mode: 'tavan', insul: 'staklena', d: 20 },
    ground: { insul: 'xps', d: 12 },
    floor: { type: 'celik', depth: 20, step: 40, insul: 'kamena', d: 10, deck: 'osb' },
    rafter: { type: 'celik', depth: 20, step: 60 },
    window: 'nisko', grow: 'out', above: 'grejano', below: 'grejano',
    /* debljine zidova na crtežu same prate sastav i izolaciju */
    auto: true,
  });

  const num = (v, d, min, max) => (Number.isFinite(+v) ? Math.max(min, Math.min(max, +v)) : d);

  function cleanComp(raw, fallback) {
    if (!raw || !BLOCKS[raw.block]) return clone(fallback);
    return {
      block: raw.block, size: num(raw.size, BLOCKS[raw.block].sizes[0], 5, 60),
      insul: INSUL[raw.insul] ? raw.insul : 'nema', d: num(raw.d, 0, 0, 40),
      pin: num(raw.pin, 1.5, 0, 5), pout: num(raw.pout, 1.5, 0, 5),
      ...(raw.block === 'lsf' ? { step: [40, 60].includes(+raw.step) ? +raw.step : 60 } : {}),
    };
  }
  function cleanFloor(raw, d) {
    const r = raw || {};
    return {
      type: ['celik', 'ab', 'drvo'].includes(r.type) ? r.type : d.type,
      depth: [15, 20, 25, 30].includes(+r.depth) ? +r.depth : d.depth,
      step: [40, 60].includes(+r.step) ? +r.step : d.step,
      insul: INSUL[r.insul] ? r.insul : d.insul, d: num(r.d, d.d, 0, 30),
      deck: ['osb', 'suvi', 'mokri'].includes(r.deck) ? r.deck : d.deck,
    };
  }
  function sanitize(raw) {
    const d = defaults(), r = raw || {}, w = r.walls || {}, rr = r.roof || {}, g = r.ground || {};
    return {
      walls: { spoljni: cleanComp(w.spoljni, d.walls.spoljni), nosivi: cleanComp(w.nosivi, d.walls.nosivi), pregradni: cleanComp(w.pregradni, d.walls.pregradni) },
      roof: { mode: rr.mode === 'krov' ? 'krov' : 'tavan', insul: INSUL[rr.insul] ? rr.insul : d.roof.insul, d: num(rr.d, d.roof.d, 0, 60) },
      ground: { insul: INSUL[g.insul] ? g.insul : d.ground.insul, d: num(g.d, d.ground.d, 0, 40) },
      floor: cleanFloor(r.floor, d.floor),
      rafter: { type: ['celik', 'drvo'].includes((r.rafter || {}).type) ? r.rafter.type : d.rafter.type, depth: [15, 20, 25, 30].includes(+(r.rafter || {}).depth) ? +r.rafter.depth : d.rafter.depth, step: [40, 60, 80, 100].includes(+(r.rafter || {}).step) ? +r.rafter.step : d.rafter.step },
      window: WINDOWS[r.window] ? r.window : d.window,
      grow: r.grow === 'in' ? 'in' : 'out',
      above: r.above === 'krov' ? 'krov' : 'grejano',
      below: ['negrejano', 'zemlja'].includes(r.below) ? r.below : 'grejano',
      /* stariji projekti zadržavaju nacrtane debljine dok se ovo ne uključi */
      auto: r.auto === true,
    };
  }

  const hasInsul = c => c.insul !== 'nema' && c.d > 0;

  /* Slojevi od unutrašnje ka spoljašnjoj strani. */
  function layers(c) {
    const b = BLOCKS[c.block], out = [];
    const extra = (lay, label) => lay && INSUL[lay.insul] && lay.insul !== 'nema' && lay.d > 0 && out.push({ name: `${INSUL[lay.insul].name}${label}`, d: lay.d, l: INSUL[lay.insul].l, color: INSUL[lay.insul].color, kind: 'izolacija' });
    if (c.pin && !b.frame) out.push({ name: 'Unutrašnji malter / glet', d: c.pin, l: 0.87, color: '#e9e2d2', kind: 'malter' });
    if (c.snd && c.snd.side !== 'out') extra(c.snd, ' (zvučna)');
    extra(c.inn, ' (unutrašnja)');
    if (b.frame) out.push({ name: 'Gips-karton 2 × 12,5 mm', d: 2.5, l: 0.21, color: '#eceae0', kind: 'ploca' });
    out.push({ name: b.name, d: c.size, l: b.l, color: b.color, kind: 'blok' });
    if (b.frame) out.push({ name: 'Cementna ploča / OSB 1,2 cm', d: 1.2, l: 0.35, color: '#b9b5a6', kind: 'ploca' });
    if (hasInsul(c)) out.push({ name: INSUL[c.insul].name, d: c.d, l: INSUL[c.insul].l, color: INSUL[c.insul].color, kind: 'izolacija' });
    if (c.snd && c.snd.side === 'out') extra(c.snd, ' (zvučna)');
    if (c.pout && !(b.frame && !hasInsul(c))) out.push({ name: hasInsul(c) ? 'Armirni sloj i završni malter' : 'Malter', d: c.pout, l: hasInsul(c) ? 0.7 : 0.87, color: '#d8cfbd', kind: 'malter' });
    return out;
  }

  /* dodatni slojevi zida (unutrašnja i zvučna izolacija) za predmer */
  const extras = c => [c.inn, c.snd].filter(l => l && INSUL[l.insul] && l.insul !== 'nema' && l.d > 0).map(l => ({ insul: l.insul, d: l.d, sound: l === c.snd }));
  const thickness = c => Math.round(layers(c).reduce((s, l) => s + l.d, 0) * 10) / 10;
  const resistance = (c, kind) => 0.13 + (kind === 'spoljni' ? 0.04 : 0.13) + layers(c).reduce((s, l) => s + l.d / 100 / l.l, 0);
  const u = (c, kind) => 1 / resistance(c, kind);

  /* Najmanja debljina izolacije (cm) da spoljni zid dostigne zadati U. */
  function needed(c, umax) {
    const insul = c.insul === 'nema' ? 'eps' : c.insul;
    const bare = resistance(Object.assign({}, c, { insul: 'nema', d: 0, pout: BLOCKS[c.block].bare ? 0 : 0.7 }), 'spoljni');
    return { insul, d: Math.max(0, Math.ceil((1 / umax - bare) * INSUL[insul].l * 100 - 0.05)) };
  }

  const cm = v => String(Math.round(v * 10) / 10).replace('.', ',');
  const lower = s => s[0].toLowerCase() + s.slice(1);
  const insulName = id => lower(INSUL[id].name.split(' (')[0]);
  const short = c => `${BLOCKS[c.block].name.split(' (')[0]} ${cm(c.size)}` + (hasInsul(c) ? ` + ${insulName(c.insul)} ${cm(c.d)}` : '');

  /* Ploče: tavan/krov i pod na zemlji. */
  const slab = (s, base) => 1 / (base + (s.insul !== 'nema' ? s.d / 100 / INSUL[s.insul].l : 0));
  function roofMode(project) {
    return project.type === 'kuca' && PD.ext.isFlat(project.house.roof) ? 'krov' : project.build.roof.mode;
  }
  const roofU = project => slab(project.build.roof, roofMode(project) === 'tavan' ? 0.40 : 0.34);
  const groundU = project => slab(project.build.ground, 0.37);
  const windowU = project => WINDOWS[project.build.window][1];

  /* ---------- zidovi na crtežu ---------- */
  const props = w => {
    const out = {};
    if (w.kind) out.kind = w.kind;
    if (w.ik) out.ik = w.ik;
    if (w.env) out.env = w.env;
    if (w.c) out.c = clone(w.c);
    if (w.iso) out.iso = clone(w.iso);
    if (w.lay) out.lay = clone(w.lay);
    return out;
  };

  /* izolacija zadata za jednu stranu kuće */
  const cleanIso = raw => (raw && INSUL[raw.insul] ? { insul: raw.insul, d: raw.insul === 'nema' ? 0 : num(raw.d, 10, 1, 40) } : null);
  /* slojevi zadati samo za jedan zid: spoljna (ili strana 1), unutrašnja (ili strana 2) i zvučna izolacija */
  const cleanLay = raw => {
    if (!raw) return null;
    const one = (v, extra) => (v && INSUL[v.insul] && v.insul !== 'nema' && num(v.d, 0, 0, 40) > 0 ? Object.assign({ insul: v.insul, d: num(v.d, 5, 1, 40) }, extra ? { side: v.side === 'out' ? 'out' : 'in' } : {}) : null);
    const out = one(raw.out) || (raw.out && raw.out.insul === 'nema' ? { insul: 'nema', d: 0 } : null), inn = one(raw.inn), snd = one(raw.snd, true);
    return out || inn || snd ? Object.assign({}, out ? { out } : {}, inn ? { inn } : {}, snd ? { snd } : {}) : null;
  };
  function withLay(base, w) {
    const lay = w.lay;
    if (!lay) return withIso(base, w.iso);
    const c = withIso(base, lay.out || w.iso);
    return Object.assign({}, c, lay.inn ? { inn: lay.inn } : {}, lay.snd ? { snd: lay.snd } : {});
  }
  function withIso(base, iso) {
    if (!iso) return base;
    const insulated = iso.insul !== 'nema', bare = BLOCKS[base.block].bare;
    return Object.assign({}, base, {
      insul: iso.insul, d: insulated ? iso.d : 0,
      pout: bare ? 0 : insulated === hasInsul(base) ? base.pout : insulated ? 0.7 : 2,
    });
  }

  /* Za svaki zid: vrsta, spoljašnji smer (ako je spoljni) i sastav. */
  function info(project, floor) {
    const an = M.analysis(floor);
    const inside = p => an.outlines.some(o => G.pointInPolygon(p, o));
    const out = new Map();
    for (const w of floor.walls) {
      const L = G.dist(w.a, w.b) || 1, nx = -(w.b.y - w.a.y) / L, ny = (w.b.x - w.a.x) / L;
      const open = [0, 0];
      for (const t of [0.5, 0.2, 0.8]) {
        [1, -1].forEach((s, i) => {
          const k = (w.t / 2 + 4) * s;
          if (!inside({ x: w.a.x + (w.b.x - w.a.x) * t + nx * k, y: w.a.y + (w.b.y - w.a.y) * t + ny * k })) open[i]++;
        });
      }
      const first = open[0] >= 2, second = open[1] >= 2;
      const outward = first !== second ? (first ? { x: nx, y: ny } : { x: -nx, y: -ny }) : null;
      const kind = w.kind || (outward ? 'spoljni' : w.ik || (w.t >= 17.5 ? 'nosivi' : 'pregradni'));
      const base = w.c || project.build.walls[kind];
      /* zid koji još ne ograđuje nijednu prostoriju zadržava debljinu dok mu korisnik ne zada sastav */
      const loose = first && second && !w.kind && !w.c && !w.ik;
      out.set(w.id, { kind, outward, loose, env: w.env || (outward ? 'spolja' : ''), comp: withLay(base, w) });
    }
    return out;
  }

  /* Koliko zidova na crtežu nema debljinu koja odgovara sastavu. */
  function mismatch(project) {
    let n = 0;
    for (const f of project.floors) {
      const map = info(project, f);
      for (const w of f.walls) if (!map.get(w.id).loose && Math.abs(w.t - thickness(map.get(w.id).comp)) > 0.05) n++;
    }
    return n;
  }

  /* Postavlja debljine svih zidova prema sastavu.
     grow 'out': unutrašnje mere soba ostaju iste; 'in': spoljne mere kuće ostaju iste. */
  function apply(project, grow, still) {
    for (const floor of project.floors) applyFloor(project, floor, grow, still);
    M.invalidate();
  }

  let kept = 0;
  /* grow 'axes': ose zidova ostaju gde su, menja se samo debljina; still: nameštaj se ne dira. */
  function applyFloor(project, floor, grow, still) {
    if (!floor.walls.length) return;
    for (const w of floor.walls) w._src = w.id; /* posle računanja se spajaju samo delovi istog zida */
    PD.rooms.splitAll(floor);
    let map = info(project, floor);
    const walls = floor.walls;
    /* spoljni zid koji je dogradnjom postao unutrašnji zadržava sastav, da soba uz njega ostane iste veličine */
    const held = walls.filter(w => w._was && !map.get(w.id).outward);
    for (const w of held) w.c = clone(w._was);
    kept += held.length;
    if (held.length) map = info(project, floor);
    const data = walls.map(w => {
      const i = map.get(w.id);
      const L = G.dist(w.a, w.b) || 1;
      const n = i.outward || { x: -(w.b.y - w.a.y) / L, y: (w.b.x - w.a.x) / L };
      const t = i.loose ? w.t : thickness(i.comp);
      const shift = i.outward && grow !== 'axes' ? (t - w.t) / 2 * (grow === 'in' ? -1 : 1) : 0;
      return { w, i, n, t, old: w.t, shift, a: { ...w.a }, b: { ...w.b } };
    });
    const same = (p, q) => G.dist(p, q) < 1.5;
    const parallel = (p, q) => Math.abs(p.n.x * q.n.y - p.n.y * q.n.x) < 0.02;
    /* zidovi u istoj liniji pomeraju se zajedno, da ne nastane "stepenik" */
    const done = new Set();
    for (const d of data) {
      if (done.has(d)) continue;
      const chain = [d];
      done.add(d);
      for (let k = 0; k < chain.length; k++) {
        const c = chain[k];
        for (const o of data) {
          if (done.has(o) || !parallel(c, o)) continue;
          if ([o.a, o.b].some(p => same(p, c.a) || same(p, c.b))) { chain.push(o); done.add(o); }
        }
      }
      const lead = chain.reduce((a, b) => (Math.abs(b.shift) > Math.abs(a.shift) ? b : a));
      /* već postavljen spoljni zid ostaje gde je, a s njim i sve što se nastavlja u istoj liniji */
      const settled = chain.some(c => c.i.outward && Math.abs(c.t - c.old) < 0.05);
      const vx = settled ? 0 : lead.n.x * lead.shift, vy = settled ? 0 : lead.n.y * lead.shift;
      for (const c of chain) c.move = c.n.x * vx + c.n.y * vy; /* pomeraj duž sopstvene normale */
    }
    /* svako teme je presek pomerenih linija zidova koji se u njemu sastaju */
    const nodes = [];
    for (const d of data) for (const end of ['a', 'b']) {
      let node = nodes.find(q => same(q.p, d[end]));
      if (!node) { node = { p: d[end], list: [] }; nodes.push(node); }
      node.list.push({ d, end });
    }
    for (const node of nodes) {
      const lines = node.list.map(({ d }) => ({ n: d.n, c: d.move }));
      let a = 0, b = 0, c = 0, e = 0, f = 0;
      for (const l of lines) { a += l.n.x * l.n.x; b += l.n.x * l.n.y; c += l.n.y * l.n.y; e += l.n.x * l.c; f += l.n.y * l.c; }
      const det = a * c - b * b;
      let dx, dy;
      if (det > 0.02 * lines.length) { dx = (c * e - b * f) / det; dy = (a * f - b * e) / det; }
      else { dx = lines[0].n.x * lines[0].c; dy = lines[0].n.y * lines[0].c; }
      for (const { d, end } of node.list) d.w[end] = { x: d[end].x + dx, y: d[end].y + dy };
    }
    /* vrata i prozori ostaju na istom mestu duž zida */
    for (const op of floor.openings) {
      const d = data.find(q => q.w.id === op.wall);
      if (!d) continue;
      const L = G.dist(d.a, d.b) || 1;
      const at = { x: d.a.x + (d.b.x - d.a.x) * op.pos / L, y: d.a.y + (d.b.y - d.a.y) * op.pos / L };
      const l = G.dist(d.w.a, d.w.b) || 1;
      op.pos = ((at.x - d.w.a.x) * (d.w.b.x - d.w.a.x) + (at.y - d.w.a.y) * (d.w.b.y - d.w.a.y)) / l;
    }
    for (const d of data) {
      d.w.t = d.t;
      if (!d.i.outward && !d.i.loose) d.w.ik = d.i.kind === 'spoljni' ? undefined : d.i.kind;
      if (d.w.ik === undefined) delete d.w.ik;
    }
    /* nameštaj uz zid koji je zadebljan ka unutra pomera se zajedno sa licem zida */
    for (const it of still ? [] : floor.items) {
      if (PD.ITEMS[it.type].layer === 0) continue;
      for (const d of data) {
        if (!d.i.outward) continue;
        const inward = { x: -d.n.x, y: -d.n.y };
        const face = (p, q, t) => (p.x - q.x) * inward.x + (p.y - q.y) * inward.y - t / 2;
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => PD.render.local(it, i * it.w / 2, j * it.h / 2));
        if (G.projectOnSegment(it, d.w.a, d.w.b).d > Math.max(it.w, it.h) / 2 + d.t + 5) continue;
        const before = Math.min(...corners.map(p => face(p, d.a, d.old)));
        const after = Math.min(...corners.map(p => face(p, d.w.a, d.t)));
        if (before > -2 && after < before - 0.05 && after < 0) { const push = Math.min(before, 0) - after; it.x += inward.x * push; it.y += inward.y * push; }
      }
    }
    M.invalidate();
    M.clampOpenings(floor);
    PD.rooms.merge(floor, (p, q) => p._src === q._src || PD.rooms.sameRun(p, q));
    for (const w of floor.walls) delete w._src;
  }

  const SIDE_NAMES = ['Sever', 'Severoistok', 'Istok', 'Jugoistok', 'Jug', 'Jugozapad', 'Zapad', 'Severozapad'];

  /* Strane objekta: spoljni zidovi koji se nastavljaju u istoj liniji i gledaju na istu stranu. */
  function sides(project, floor) {
    const map = info(project, floor);
    const list = floor.walls.filter(w => map.get(w.id).outward);
    const used = new Set(), out = [];
    const touch = (p, q) => [p.a, p.b].some(e => [q.a, q.b].some(f => G.dist(e, f) < 1.5));
    for (const first of list) {
      if (used.has(first)) continue;
      const n = map.get(first.id).outward, walls = [first];
      used.add(first);
      for (let k = 0; k < walls.length; k++) for (const w of list) {
        if (used.has(w)) continue;
        const m = map.get(w.id).outward;
        if (n.x * m.x + n.y * m.y > 0.999 && touch(walls[k], w)) { used.add(w); walls.push(w); }
      }
      const longest = walls.reduce((a, b) => (G.dist(b.a, b.b) > G.dist(a.a, a.b) ? b : a));
      const angle = ((Math.atan2(n.x, -n.y) * 180 / Math.PI - project.north) % 360 + 360) % 360;
      const mid = { x: (longest.a.x + longest.b.x) / 2, y: (longest.a.y + longest.b.y) / 2 };
      out.push({
        walls, longest, outward: n, angle, mid, dir: Math.round(angle / 45) % 8,
        length: walls.reduce((s, w) => s + G.dist(w.a, w.b), 0) / 100,
        iso: longest.iso || null, comp: map.get(longest.id).comp,
      });
    }
    out.sort((a, b) => a.dir - b.dir || a.mid.x - b.mid.x || a.mid.y - b.mid.y);
    for (const s of out) {
      const same = out.filter(q => q.dir === s.dir);
      s.name = SIDE_NAMES[s.dir] + (same.length > 1 ? ' ' + (same.indexOf(s) + 1) : '');
    }
    return out;
  }

  /* Delovi iste strane dele izolaciju, da zid ne dobije "stepenik". */
  function harmonize(project) {
    for (const floor of project.floors) {
      if (!floor.walls.some(w => w.iso)) continue;
      for (const side of sides(project, floor)) {
        const own = side.walls.filter(w => w.iso);
        if (!own.length) continue;
        const lead = own.reduce((a, b) => (G.dist(b.a, b.b) > G.dist(a.a, a.b) ? b : a));
        for (const w of side.walls) w.iso = clone(lead.iso);
      }
    }
  }

  /* Posle svake izmene: ako je uključeno, crtež prati sastav zidova.
     keep: posle pomeranja soba ('move') ili zidova ('edit') ose ostaju gde ih je korisnik ostavio,
     pa se izmena može vratiti bez procepa između zidova. */
  function sync(project, keep) {
    harmonize(project);
    if (mismatch(project)) apply(project, keep ? 'axes' : project.build.grow, keep === 'move');
    for (const f of project.floors) for (const w of f.walls) delete w._was;
  }

  /* Pre crtanja pamti koji su zidovi već spoljni. Vraća proveru koja posle izmene kaže
     da li je neki od njih postao unutrašnji i zato zadržao debljinu. */
  function remember(project, floor) {
    kept = 0;
    if (project.build.auto) {
      const map = info(project, floor);
      for (const w of floor.walls) if (map.get(w.id).outward) w._was = cleanComp(map.get(w.id).comp);
    }
    return () => kept > 0;
  }

  /* Okvirne količine po sastavu zida. */
  function quantities(project) {
    const groups = new Map();
    for (const floor of project.floors) {
      const map = info(project, floor);
      const fi = project.floors.indexOf(floor);
      for (const w of floor.walls) {
        const i = map.get(w.id);
        const key = i.kind + '|' + JSON.stringify(i.comp);
        let g = groups.get(key);
        if (!g) { g = { kind: i.kind, comp: i.comp, length: 0, area: 0 }; groups.set(key, g); }
        const cuts = project.type === 'kuca' ? PD.stairs.wallCuts(project, fi, w) : [], full = G.dist(w.a, w.b), L = Math.max(0, full - cuts.reduce((sum, c) => sum + c[1] - c[0], 0));
        let area = L * project.house.wallH;
        for (const op of floor.openings.filter(o => o.wall === w.id)) area -= (op.w - cuts.reduce((sum, c) => sum + Math.max(0, Math.min(c[1], op.pos + op.w / 2) - Math.max(c[0], op.pos - op.w / 2)), 0)) * Math.min(project.house.wallH, op.hgt != null ? op.hgt : PD.OPENINGS[op.type].hgt);
        g.length += L / 100;
        g.area += Math.max(0, area) / 10000;
      }
    }
    const order = Object.keys(KINDS);
    return [...groups.values()].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)).map(g => {
      const per = (BLOCKS[g.comp.block].pieces || {})[g.comp.size];
      return Object.assign(g, {
        volume: g.area * g.comp.size / 100,
        pieces: per ? Math.ceil(g.area * per) : 0,
        insulArea: hasInsul(g.comp) ? g.area : 0,
      });
    });
  }

  /* Presek zida: crtež slojeva sa debljinama (unutra levo, spolja desno). */
  function drawSection(c, comp_, kind, x, y, w, h, k) {
    const list = layers(comp_), total = thickness(comp_);
    const min = 5 * k;
    const free = w - list.length * min;
    let at = x;
    c.save();
    for (const layer of list) {
      const wide = min + free * layer.d / total;
      c.fillStyle = layer.color;
      c.fillRect(at, y, wide, h);
      c.strokeStyle = 'rgba(40,40,40,0.28)'; c.lineWidth = k;
      c.save(); c.beginPath(); c.rect(at, y, wide, h); c.clip();
      c.beginPath();
      if (layer.kind === 'blok') {
        const step = 13 * k;
        for (let q = y + step; q < y + h; q += step) { c.moveTo(at, q); c.lineTo(at + wide, q); }
      } else if (layer.kind === 'izolacija') {
        const step = 9 * k;
        for (let q = y; q < y + h + wide; q += step) { c.moveTo(at, q); c.lineTo(at + wide, q - wide); }
      }
      c.stroke(); c.restore();
      c.strokeRect(at, y, wide, h);
      if (wide > 15 * k) {
        c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(at + wide / 2 - 10 * k, y + h / 2 - 7 * k, 20 * k, 14 * k);
        c.fillStyle = '#1d252c'; c.font = `${10 * k}px "Segoe UI", Roboto, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(cm(layer.d), at + wide / 2, y + h / 2);
      }
      at += wide;
    }
    c.fillStyle = '#59646e'; c.font = `${10.5 * k}px "Segoe UI", Roboto, Arial, sans-serif`; c.textBaseline = 'top';
    c.textAlign = 'left'; c.fillText('unutra', x, y + h + 4 * k);
    c.textAlign = 'right'; c.fillText(kind === 'spoljni' ? 'spolja' : 'druga soba', x + w, y + h + 4 * k);
    c.textAlign = 'center'; c.fillStyle = '#1d252c'; c.fillText(`ukupno ${cm(total)} cm`, x + w / 2, y + h + 4 * k);
    c.restore();
  }

  return { cleanFloor, KINDS, BLOCKS, INSUL, WINDOWS, LIMITS, PRESETS, defaults, sanitize, cleanComp, cleanIso, cleanLay, extras, withIso, sides, harmonize, sync, remember, layers, hasInsul, thickness, resistance, u, needed, insulName, short, cm, roofMode, roofU, groundU, windowU, props, info, mismatch, apply, quantities, drawSection };
})();
