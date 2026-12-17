/* Spoljašnost: podešavanja krova, fasade i ograde i njihova geometrija (za 2D i 3D). */
window.PD = window.PD || {};

PD.ext = (function () {
  const G = PD.geo;

  const ROOFS = {
    nema: 'Bez krova', ravan: 'Ravan (šljunak)', zeleni: 'Ravan zeleni krov', prohodni: 'Ravan - terasa sa ogradom',
    jednovodni: 'Jednovodni', dvovodni: 'Dvovodni', asimetricni: 'Dvovodni asimetrični', cetvorovodni: 'Četvorovodni', sator: 'Šatorasti (piramida)',
    poluvalm: 'Poluvalmovani', lomljeni: 'Lomljeni (ambarski)', mansardni: 'Mansardni', leptir: 'Leptir krov',
  };
  /* pokrivač kosog krova: [naziv, tekstura] */
  const COVERS = {
    crep: ['Crep', 'shingle'], falc: ['Falcovani crep', 'r-interlock'], biber: ['Biber crep', 'r-beaver'], mediteran: ['Mediteran crep', 'r-barrel'],
    ravni: ['Ravni (moderni) crep', 'r-flat'], melirani: ['Melirani crep', 'r-mix'], limcrep: ['Lim u obliku crepa', 'r-metaltile'],
    trapez: ['Trapezni lim', 'r-trapez'], falclim: ['Falcovani lim', 'r-seam'], tegola: ['Bitumenska šindra (tegola)', 'r-bitumen'],
    skriljac: ['Škriljac', 'r-slate'], sindra: ['Drvena šindra', 'r-wood'], trska: ['Trska', 'r-thatch'],
  };
  /* fasada: [naziv, tekstura, podrazumevana boja] */
  const FACADES = {
    malter: ['Zrnasti malter', 'noise', '#eadcc0'], glatki: ['Glatki malter', 'plain', '#f3efe6'], cigla: ['Fasadna cigla', 'w-brick', '#a8523a'],
    klinker: ['Klinker (tamna cigla)', 'w-brick', '#6e4136'], drvo: ['Drvene daske, vodoravno', 'wide', '#a97c55'], drvouspravno: ['Drvene daske, uspravno', 'w-boards', '#b98b58'],
    letvice: ['Drvene letvice', 'w-slats', '#b98b58'], sindra: ['Drvena šindra', 'r-wood', '#9a7450'], kamen: ['Prirodni kamen', 'stone', '#b4a794'],
    kamenploce: ['Lomljeni kamen', 'flagstone', '#aca498'], travertin: ['Travertin', 'travertine', '#d8c4a2'], beton: ['Natur beton', 'w-concrete', '#b2b0aa'],
    ploce: ['Fasadne ploče', 'big', '#5a6066'], lim: ['Metalna obloga', 'r-seam', '#44494f'],
  };
  const FENCES = { nema: 'Bez ograde', zica: 'Žičana', drvena: 'Drvena', metalna: 'Metalna', zidana: 'Zidana', ziva: 'Živa ograda' };
  const FENCE_COLORS = { zica: '#8d969c', drvena: '#9a6f49', metalna: '#33383d', zidana: '#c9bfb0', ziva: '#3f7a42' };
  const ROOF_COLORS = ['#a8503c', '#c1653f', '#c98a55', '#7d3b2e', '#5e2c2c', '#8a5a3c', '#5a4a42', '#3b302b', '#8f9296', '#44494f', '#2f3438', '#1f2225', '#46634f', '#2f4a3a', '#3f5a73', '#2b3d55', '#b9a27a', '#9a4a30'];
  const FACADE_COLORS = ['#ffffff', '#f3efe6', '#eadcc0', '#f0d9a8', '#e8c9a0', '#e8b8a0', '#d9a58a', '#b9705a', '#8f3f34', '#d8dccb', '#b5c4a6', '#7e957c', '#c6d0cc', '#a9bfd0', '#6f8aa6', '#c9c6c0', '#8d9298', '#5a6066', '#33383e', '#a97c55'];
  const FRAME_COLORS = ['#f7f7f4', '#e8dcc2', '#b98b58', '#8a5a36', '#5a3a26', '#8d9298', '#4a5056', '#26292d', '#8f3b34', '#2f5d46', '#2f4a66'];
  const SHUTTERS = { nema: 'Bez kapaka', kapci: 'Drveni kapci (škure)', roletne: 'Spoljne roletne' };
  const WINDOW_STYLES = { obicni: 'Obična krila', precke: 'Sa prečkama', ceo: 'Jedno veliko staklo' };

  /* gotove kombinacije spoljašnjosti */
  const LOOKS = {
    klasicna: ['Klasična', { roof: 'dvovodni', cover: 'crep', roofColor: '#a8503c', facadeMat: 'malter', facade: '#eadcc0', socle: { h: 45, mat: 'kamen', color: '#b4a794' }, frame: '#f7f7f4', door: '#7d4f30', shutters: 'nema', winStyle: 'obicni' }],
    moderna: ['Moderna', { roof: 'ravan', cover: 'ravni', roofColor: '#2f3438', facadeMat: 'glatki', facade: '#ffffff', socle: { h: 35, mat: 'ploce', color: '#5a6066' }, frame: '#26292d', door: '#26292d', shutters: 'nema', winStyle: 'ceo' }],
    rusticna: ['Rustična', { roof: 'poluvalm', cover: 'biber', roofColor: '#7d3b2e', facadeMat: 'malter', facade: '#f0d9a8', socle: { h: 80, mat: 'kamenploce', color: '#aca498' }, frame: '#8a5a36', door: '#5a3a26', shutters: 'kapci', shutterColor: '#5a3a26', winStyle: 'precke' }],
    mediteran: ['Mediteranska', { roof: 'cetvorovodni', cover: 'mediteran', roofColor: '#c1653f', facadeMat: 'malter', facade: '#f3efe6', socle: { h: 60, mat: 'travertin', color: '#d8c4a2' }, frame: '#2f4a66', door: '#2f4a66', shutters: 'kapci', shutterColor: '#3f6a8a', winStyle: 'precke' }],
    nordijska: ['Skandinavska', { roof: 'dvovodni', cover: 'falclim', roofColor: '#2f3438', facadeMat: 'drvouspravno', facade: '#8f3f34', socle: { h: 35, mat: 'beton', color: '#8d9298' }, frame: '#f7f7f4', door: '#33383e', shutters: 'nema', winStyle: 'obicni' }],
    drvena: ['Planinska brvnara', { roof: 'dvovodni', cover: 'sindra', roofColor: '#5a4a42', pitch: 42, overhang: 90, facadeMat: 'drvo', facade: '#9a6f49', socle: { h: 90, mat: 'kamen', color: '#8d857a' }, frame: '#5a3a26', door: '#5a3a26', shutters: 'kapci', shutterColor: '#2f5d46', winStyle: 'precke' }],
    industrijska: ['Industrijska', { roof: 'jednovodni', cover: 'trapez', roofColor: '#44494f', pitch: 12, facadeMat: 'klinker', facade: '#6e4136', socle: { h: 30, mat: 'beton', color: '#8d9298' }, frame: '#26292d', door: '#44494f', shutters: 'nema', winStyle: 'precke' }],
  };

  Object.assign(PD.TILES, roofTiles());
  function roofTiles() {
    const rows = (c, w, h, col, rnd, s, rowH, tileW, shadeAmt, draw) => {
      for (let r = 0; r * rowH < h; r++) for (let k = -1; k * tileW < w; k++) {
        const x = k * tileW + (r % 2) * tileW / 2, tone = (((r * 7 + ((k + Math.round(w / tileW)) % Math.round(w / tileW)) * 3) % 5) - 2) * shadeAmt / 2;
        draw(x, r * rowH, tileW, rowH, s(col, tone));
      }
    };
    const rect = (c, x, y, w, h, fill) => { c.fillStyle = fill; c.fillRect(x, y, w, h); };
    return {
      'r-interlock': [60, 68, (c, w, h, col, rnd, s) => rows(c, w, h, col, rnd, s, 34, 20, 0.07, (x, y, tw, th, f) => {
        rect(c, x, y, tw, th, f); rect(c, x, y, 2.5, th, s(col, -0.3)); rect(c, x + 2.5, y, 3, th, s(col, 0.14)); rect(c, x + 11, y, 3, th, s(col, -0.1)); rect(c, x, y + th - 4, tw, 4, s(col, -0.35));
      })],
      'r-beaver': [48, 48, (c, w, h, col, rnd, s) => {
        rect(c, 0, 0, w, h, s(col, -0.25));
        for (let r = -1; r < 4; r++) for (let k = -1; k < 4; k++) {
          const x = k * 16 + ((r + 4) % 2) * 8, y = r * 16;
          c.fillStyle = s(col, ((((r + 3) % 3) * 5 + ((k + 3) % 3)) % 5 - 2) * 0.045);
          c.beginPath(); c.moveTo(x + 0.5, y); c.lineTo(x + 15.5, y); c.lineTo(x + 15.5, y + 12); c.arc(x + 8, y + 12, 7.5, 0, Math.PI); c.closePath(); c.fill();
          c.strokeStyle = s(col, -0.42); c.lineWidth = 1.1; c.beginPath(); c.arc(x + 8, y + 12, 7.5, 0, Math.PI); c.stroke();
        }
      }],
      'r-barrel': [60, 70, (c, w, h, col, rnd, s) => {
        for (let r = 0; r < 2; r++) {
          for (let x = 0; x < w; x += 20) {
            const g = c.createLinearGradient(x, 0, x + 20, 0);
            g.addColorStop(0, s(col, -0.35)); g.addColorStop(0.35, s(col, 0.22)); g.addColorStop(0.7, s(col, -0.05)); g.addColorStop(1, s(col, -0.35));
            rect(c, x, r * 35, 20, 35, g);
            c.fillStyle = s(col, -0.45); c.beginPath(); c.moveTo(x, r * 35 + 35); c.quadraticCurveTo(x + 10, r * 35 + 27, x + 20, r * 35 + 35); c.fill();
          }
        }
      }],
      'r-flat': [60, 68, (c, w, h, col, rnd, s) => rows(c, w, h, col, rnd, s, 34, 30, 0.04, (x, y, tw, th, f) => { rect(c, x, y, tw, th, f); rect(c, x, y, 0.8, th, s(col, -0.3)); rect(c, x, y + th - 2.5, tw, 2.5, s(col, -0.32)); })],
      'r-mix': [120, 60, (c, w, h, col, rnd, s) => {
        for (let r = 0; r < 4; r++) for (let k = -1; k < 6; k++) { const x = k * 20 - (r % 2) * 10, t = ((r * 11 + ((k + 6) % 6) * 7) % 9 - 4) * 0.08; rect(c, x, r * 15, 20, 15, s(col, t)); c.strokeStyle = s(col, -0.35); c.lineWidth = 0.7; c.strokeRect(x, r * 15, 20, 15); }
        for (let r = 0; r < 4; r++) rect(c, 0, r * 15, w, 2.5, s(col, -0.35));
      }],
      'r-metaltile': [40, 70, (c, w, h, col, rnd, s) => {
        for (let r = 0; r < 2; r++) for (let x = 0; x < w; x += 20) {
          const g = c.createLinearGradient(x, 0, x + 20, 0);
          g.addColorStop(0, s(col, -0.2)); g.addColorStop(0.5, s(col, 0.2)); g.addColorStop(1, s(col, -0.2));
          rect(c, x, r * 35, 20, 35, g); rect(c, x, r * 35 + 30, 20, 3, s(col, 0.25)); rect(c, x, r * 35 + 33, 20, 2, s(col, -0.42));
        }
      }],
      'r-trapez': [50, 50, (c, w, h, col, rnd, s) => { for (let x = 0; x < w; x += 25) { rect(c, x, 0, 4, h, s(col, 0.24)); rect(c, x + 4, 0, 6, h, s(col, 0.06)); rect(c, x + 10, 0, 3, h, s(col, -0.3)); } }],
      'r-seam': [50, 100, (c, w, h, col, rnd, s) => { rect(c, 0, 0, 2.4, h, s(col, -0.4)); rect(c, 2.4, 0, 2, h, s(col, 0.3)); rect(c, 26, 0, 0.7, h, s(col, 0.07)); }],
      'r-bitumen': [60, 56, (c, w, h, col, rnd, s) => {
        for (let r = 0; r < 4; r++) for (let k = -1; k < 5; k++) { const x = k * 15 + (r % 2) * 7.5; rect(c, x, r * 14, 15, 14, s(col, (((r + 4) * 3 + (k + 4) % 4) % 5 - 2) * 0.06)); rect(c, x, r * 14 + 5, 1.4, 9, s(col, -0.45)); }
        for (let r = 0; r < 4; r++) rect(c, 0, r * 14, w, 1.6, s(col, -0.35));
        for (let i = 0; i < 220; i++) rect(c, rnd() * 59, rnd() * 55, 0.9, 0.9, s(col, (rnd() - 0.5) * 0.6));
      }],
      'r-slate': [90, 60, (c, w, h, col, rnd, s) => {
        for (let r = 0; r < 3; r++) for (let k = -1; k < 4; k++) { const x = k * 30 + (r % 2) * 15, t = (((r * 5 + (k + 3) % 3 * 2) % 5) - 2) * 0.07; c.fillStyle = s(col, t); c.beginPath(); c.moveTo(x, r * 20); c.lineTo(x + 30, r * 20); c.lineTo(x + 30, r * 20 + 15); c.lineTo(x + 24, r * 20 + 20); c.lineTo(x + 6, r * 20 + 20); c.lineTo(x, r * 20 + 15); c.closePath(); c.fill(); c.strokeStyle = s(col, -0.45); c.lineWidth = 0.9; c.stroke(); }
      }],
      'r-wood': [60, 60, (c, w, h, col, rnd, s) => {
        for (let r = 0; r < 3; r++) { let x = 0; while (x < w) { const bw = Math.min(w - x, 6 + ((x * 7 + r * 13) % 8)); rect(c, x, r * 20, bw, 20, s(col, (rnd() - 0.5) * 0.3)); rect(c, x, r * 20, 0.8, 20, s(col, -0.45)); x += bw; } rect(c, 0, r * 20 + 18, w, 2, s(col, -0.4)); }
      }],
      'r-thatch': [60, 60, (c, w, h, col, rnd, s) => {
        c.lineWidth = 0.8;
        for (let i = 0; i < 520; i++) { const x = rnd() * 60, y = rnd() * 56; c.strokeStyle = s(col, (rnd() - 0.5) * 0.55); c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd() * 2 - 1, y + 4 + rnd() * 9); c.stroke(); }
        for (const y of [28, 58]) rect(c, 0, y, w, 2, s(col, -0.3));
      }],
    };
  }

  /* strana kuće prema normali spoljnog zida: 0, 45, ... 315 (na crtežu) */
  const sideKey = n => ((Math.round(Math.atan2(n.y, n.x) * 4 / Math.PI) * 45) % 360 + 360) % 360;
  const SIDE_NAMES = ['Sever', 'Severoistok', 'Istok', 'Jugoistok', 'Jug', 'Jugozapad', 'Zapad', 'Severozapad'];
  const sideName = (key, north) => SIDE_NAMES[Math.round((((+key + 90 - north) % 360 + 360) % 360) / 45) % 8];
  /* Obrada fasade za zid okrenut ka n, na etaži floor. */
  function facadeFor(house, n, floor) {
    const own = n && house.sides && house.sides[sideKey(n)];
    if (own) return own;
    if (floor > 0 && house.upper) return house.upper;
    return { mat: house.facadeMat, color: house.facade };
  }


  const defaultHouse = () => ({
    raise: 12, deckDrop: 0, wallH: 270, facade: '#eadcc0', facadeMat: 'malter', roof: 'dvovodni', roofColor: '#a8503c', pitch: 30, overhang: 50, ridge: 'auto', flip: false,
    cover: 'crep', gutters: true, spouts: null, chimney: 0, solar: 0, solarW: 420, skylights: 0,
    sides: {}, socle: { h: 0, mat: 'kamen', color: '#b4a794' }, upper: null,
    frame: '#f7f7f4', door: '#7d4f30', doorIn: '#e9e1d2', shutters: 'nema', shutterColor: '#5a3a26', winStyle: 'obicni',
  });
  const defaultFence = () => ({ type: 'nema', h: 150, color: '', skip: [] });
  const isColor = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  const cleanFacade = r => (r && FACADES[r.mat] ? { mat: r.mat, color: isColor(r.color) ? r.color : FACADES[r.mat][2] } : null);
  /* Podešavanja kuće iz učitanog fajla; ono što nedostaje dobija podrazumevanu vrednost. */
  function sanitizeHouse(raw) {
    const r = raw || {}, d = defaultHouse();
    const num = (v, def, min, max) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.max(min, Math.min(max, +v)) : def);
    const color = k => (isColor(r[k]) ? r[k] : d[k]);
    const pick = (k, list) => (Object.prototype.hasOwnProperty.call(list, r[k]) ? r[k] : d[k]);
    const sides = {};
    for (const [k, v] of Object.entries(r.sides || {})) { const f = cleanFacade(v); if (f && +k % 45 === 0 && +k >= 0 && +k < 360) sides[k] = f; }
    const socle = r.socle || {};
    return {
      raise: num(r.raise, PLINTH, 0, 80), deckDrop: num(r.deckDrop, 0, 0, 40), wallH: num(r.wallH, d.wallH, 220, 600), facade: color('facade'), facadeMat: pick('facadeMat', FACADES),
      roof: pick('roof', ROOFS), roofColor: color('roofColor'), pitch: num(r.pitch, d.pitch, 5, 55), overhang: num(r.overhang, d.overhang, 0, 200),
      ridge: ['auto', 'x', 'y'].includes(r.ridge) ? r.ridge : 'auto', flip: !!r.flip,
      cover: pick('cover', COVERS), gutters: r.gutters !== false,
      spouts: Array.isArray(r.spouts) ? r.spouts.filter(s => s && Number.isFinite(+s.x) && Number.isFinite(+s.y)).slice(0, 40).map(s => ({ x: Math.round(+s.x * 10) / 10, y: Math.round(+s.y * 10) / 10 })) : null, chimney: Math.round(num(r.chimney, 0, 0, 3)),
      solar: Math.round(num(r.solar, 0, 0, 200)), solarW: num(r.solarW, d.solarW, 100, 800), skylights: Math.round(num(r.skylights, 0, 0, 12)),
      sides, socle: { h: num(socle.h, 0, 0, 200), mat: FACADES[socle.mat] ? socle.mat : d.socle.mat, color: isColor(socle.color) ? socle.color : d.socle.color },
      upper: cleanFacade(r.upper),
      frame: color('frame'), door: color('door'), doorIn: color('doorIn'), shutters: pick('shutters', SHUTTERS), shutterColor: color('shutterColor'), winStyle: pick('winStyle', WINDOW_STYLES),
    };
  }
  function applyLook(house, id) {
    const look = JSON.parse(JSON.stringify(LOOKS[id][1]));
    Object.assign(house, { sides: {}, upper: null }, look);
  }

  const SLAB = 25;   /* debljina međuspratne ploče */
  const PLINTH = 12; /* visina prizemlja iznad terena */
  /* podignuta kuća: visina poda prizemlja iznad terena (house.raise), a trem može biti niži (house.deckDrop) */
  const raise = project => (project.house && Number.isFinite(project.house.raise) ? project.house.raise : PLINTH);
  const deckDrop = project => Math.min(raise(project), project.house && Number.isFinite(project.house.deckDrop) ? project.house.deckDrop : 0);
  const floorBase = (project, i) => raise(project) + i * (project.house.wallH + SLAB);

  /* Da li su sve ivice vodoravne ili uspravne. */
  const rectilinear = poly => poly.every((a, i) => {
    const b = poly[(i + 1) % poly.length];
    return Math.abs(a.x - b.x) < 1.5 || Math.abs(a.y - b.y) < 1.5;
  });

  /* Obris kuće svodi na pravougli za potrebe krova: skoro ravni zidovi (do par cm odstupanja) se poravnavaju,
     a kosi zidovi zamenjuju stepenikom koji je izvan zida (krov ga pokriva). */
  function orthogonal(poly) {
    let pts = poly.map(p => ({ x: p.x, y: p.y }));
    const clean = list => {
      let cur = list.filter((p, i) => G.dist(p, list[(i + 1) % list.length]) > 1.5);
      for (let guard = 0; guard < 20; guard++) {
        const next = cur.filter((p, i) => {
          const a = cur[(i + cur.length - 1) % cur.length], b = cur[(i + 1) % cur.length];
          return Math.abs((p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x)) > 2 * Math.max(1, G.dist(a, p));
        });
        if (next.length === cur.length) break;
        cur = next;
      }
      return cur;
    };
    if (rectilinear(pts)) return pts;
    const n = pts.length;
    const kind = pts.map((a, i) => {
      const b = pts[(i + 1) % n], dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y), tol = Math.max(6, 0.04 * Math.hypot(dx, dy));
      return dy <= tol ? 'h' : dx <= tol ? 'v' : 'd';
    });
    /* kosi zidovi: ubaci ugao, na onu stranu koja izlazi iz obrisa */
    const out = [];
    const inside = p => G.pointInPolygon(p, pts);
    pts.forEach((a, i) => {
      out.push(a);
      if (kind[i] !== 'd') return;
      const b = pts[(i + 1) % n], c1 = { x: b.x, y: a.y }, c2 = { x: a.x, y: b.y };
      out.push(inside(c1) && !inside(c2) ? c2 : c1);
    });
    pts = out;
    /* poravnaj skoro ravne zidove: tačke povezane vodoravnim zidom dele y, uspravnim x */
    const m = pts.length, px = pts.map((_, i) => i), py = pts.map((_, i) => i);
    const find = (u, i) => (u[i] === i ? i : (u[i] = find(u, u[i])));
    pts.forEach((a, i) => {
      const j = (i + 1) % m, b = pts[j], dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y), tol = Math.max(6, 0.04 * Math.hypot(dx, dy));
      if (dy <= tol && dy < dx) py[find(py, i)] = find(py, j);
      else if (dx <= tol && dx <= dy) px[find(px, i)] = find(px, j);
    });
    const avg = (u, key) => {
      const sum = new Map();
      pts.forEach((p, i) => { const r = find(u, i), e = sum.get(r) || { s: 0, n: 0 }; e.s += p[key]; e.n++; sum.set(r, e); });
      return i => { const e = sum.get(find(u, i)); return e.s / e.n; };
    };
    const gx = avg(px, 'x'), gy = avg(py, 'y');
    pts = pts.map((p, i) => ({ x: gx(i), y: gy(i) }));
    const cleaned = clean(pts);
    return rectilinear(cleaned) && cleaned.length >= 4 ? cleaned : poly;
  }

  /* Razlaže obris u najveće pravougaonike koji ga zajedno pokrivaju - svaki dobija svoj krov. */
  function rects(poly) {
    const uniq = values => values.sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1] > 1.5);
    const xs = uniq(poly.map(p => p.x)), ys = uniq(poly.map(p => p.y));
    const nx = xs.length - 1, ny = ys.length - 1;
    if (nx < 1 || ny < 1 || nx > 30 || ny > 30) return [G.bounds(poly)];
    const inside = [];
    for (let i = 0; i < nx; i++) {
      inside.push([]);
      for (let j = 0; j < ny; j++) inside[i].push(G.pointInPolygon({ x: (xs[i] + xs[i + 1]) / 2, y: (ys[j] + ys[j + 1]) / 2 }, poly));
    }
    return rectsFrom(xs, ys, (i, j) => inside[i][j]);
  }
  /* isto, nad mrežom linija xs × ys i funkcijom koja kaže da li polje pripada obliku */
  function rectsFrom(xs, ys, inside) {
    const nx = xs.length - 1, ny = ys.length - 1;
    const full = (i1, i2, j1, j2) => {
      if (i1 < 0 || j1 < 0 || i2 >= nx || j2 >= ny) return false;
      for (let i = i1; i <= i2; i++) for (let j = j1; j <= j2; j++) if (!inside(i, j)) return false;
      return true;
    };
    const maximal = [];
    for (let i1 = 0; i1 < nx; i1++) for (let j1 = 0; j1 < ny; j1++) {
      for (let i2 = i1; i2 < nx; i2++) for (let j2 = j1; j2 < ny; j2++) {
        if (!full(i1, i2, j1, j2)) continue;
        if (full(i1 - 1, i2, j1, j2) || full(i1, i2 + 1, j1, j2) || full(i1, i2, j1 - 1, j2) || full(i1, i2, j1, j2 + 1)) continue;
        maximal.push({ i1, i2, j1, j2, x1: xs[i1], x2: xs[i2 + 1], y1: ys[j1], y2: ys[j2 + 1] });
      }
    }
    maximal.forEach(r => { r.w = r.x2 - r.x1; r.h = r.y2 - r.y1; });
    maximal.sort((a, b) => b.w * b.h - a.w * a.h);
    const covered = new Set(), out = [];
    for (const r of maximal) {
      let adds = false;
      for (let i = r.i1; i <= r.i2; i++) for (let j = r.j1; j <= r.j2; j++) if (!covered.has(i + ',' + j)) { covered.add(i + ',' + j); adds = true; }
      if (adds) out.push(r);
    }
    return out;
  }

  /* Krilo ili trem koji izlazi samo sa jedne strane glavnog dela dobija krov od svog kraja do glavnog slemena,
     a ne preko cele kuće (inače bi se zabat pojavio i sa suprotne strane). */
  function toRidge(list, house) {
    if (house.ridge === 'x' || house.ridge === 'y') return list;
    return list.map((r, k) => {
      for (const main of list.slice(0, k)) {
        for (const [u, v] of [['x', 'y'], ['y', 'x']]) {
          const u1 = u + '1', u2 = u + '2', v1 = v + '1', v2 = v + '2';
          const along = q => q[u2] - q[u1], across = q => q[v2] - q[v1];
          /* glavno sleme ide duž u, a krilo se pruža duž v */
          const flat = u === 'x' ? main.w >= main.h : main.h > main.w;
          const upright = u === 'x' ? r.h > r.w : r.w >= r.h;
          if (!flat || !upright || !(along(r) < along(main) - 1)) continue;
          if (r[u1] < main[u1] - 1 || r[u2] > main[u2] + 1 || r[v1] > main[v1] + 1 || r[v2] < main[v2] - 1) continue;
          const after = r[v2] > main[v2] + 1, before = r[v1] < main[v1] - 1;
          if (after === before) continue;
          const cut = Object.assign({}, r, { [after ? v1 : v2]: main[v1] + across(main) / 2, ridge: v });
          cut.w = cut.x2 - cut.x1; cut.h = cut.y2 - cut.y1;
          return cut;
        }
      }
      return r;
    });
  }

  /* Plohe jednog pravougaonog krova; base je visina donje ivice. spec: { type, pitch, overhang, ridge, flip } */
  function rectFaces(spec, r, base, lift = 0) {
    const faces = [];
    const o = spec.overhang, tan = Math.tan(spec.pitch * Math.PI / 180);
    const P = (x, y, z) => ({ x, y, z: z + lift });
    const add = (kind, ...pts) => faces.push({ kind, pts });
    const { x1, y1, x2, y2 } = r;
    const ridge = r.ridge || spec.ridge;
    const horizontal = ridge === 'x' ? true : ridge === 'y' ? false : x2 - x1 >= y2 - y1;
    /* računa se kao da je sleme duž ose u; za uspravno sleme ose se zamene */
    const u1 = horizontal ? x1 : y1, u2 = horizontal ? x2 : y2, v1 = horizontal ? y1 : x1, v2 = horizontal ? y2 : x2;
    const Q = (u, v, z) => (horizontal ? P(u, v, z) : P(v, u, z));
    const eave = base - o * tan + 4;
    const mid = (v1 + v2) / 2, half = (v2 - v1) / 2, halfU = (u2 - u1) / 2, zr = base + half * tan + 4;
    const type = spec.type;
    if (type === 'jednovodni') {
      const high = spec.flip ? v2 : v1, low = spec.flip ? v1 : v2, dir = Math.sign(low - high);
      const span = v2 - v1, zHigh = base + span * tan + 4;
      add('roof', Q(u1 - o, high - dir * o, zHigh + o * tan), Q(u2 + o, high - dir * o, zHigh + o * tan), Q(u2 + o, low + dir * o, eave), Q(u1 - o, low + dir * o, eave));
      for (const u of [u1, u2]) add('gable', Q(u, high, base), Q(u, low, base), Q(u, high, zHigh));
      add('gable', Q(u1, high, base), Q(u2, high, base), Q(u2, high, zHigh), Q(u1, high, zHigh));
    } else if (type === 'dvovodni') {
      add('roof', Q(u1 - o, v1 - o, eave), Q(u2 + o, v1 - o, eave), Q(u2 + o, mid, zr), Q(u1 - o, mid, zr));
      add('roof', Q(u1 - o, v2 + o, eave), Q(u2 + o, v2 + o, eave), Q(u2 + o, mid, zr), Q(u1 - o, mid, zr));
      for (const u of [u1, u2]) add('gable', Q(u, v1, base), Q(u, v2, base), Q(u, mid, zr));
    } else if (type === 'asimetricni') {
      const ridge = spec.flip ? v2 - (v2 - v1) * 0.32 : v1 + (v2 - v1) * 0.32;
      const top2 = base + Math.max(ridge - v1, v2 - ridge) * tan + 4;
      for (const [edge, out] of [[v1, -1], [v2, 1]]) {
        const slope = (top2 - 4 - base) / Math.abs(ridge - edge), low = base - o * slope + 4;
        add('roof', Q(u1 - o, edge + out * o, low), Q(u2 + o, edge + out * o, low), Q(u2 + o, ridge, top2), Q(u1 - o, ridge, top2));
      }
      for (const u of [u1, u2]) add('gable', Q(u, v1, base), Q(u, v2, base), Q(u, ridge, top2));
    } else if (type === 'sator') {
      const small = Math.min(half, halfU), k = o / small, height = small * tan;
      const apex = Q((u1 + u2) / 2, mid, base + height + 4), low = base - height * k + 4;
      const eu = halfU * (1 + k), ev = half * (1 + k), m = (u1 + u2) / 2;
      const c = [Q(m - eu, mid - ev, low), Q(m + eu, mid - ev, low), Q(m + eu, mid + ev, low), Q(m - eu, mid + ev, low)];
      c.forEach((p, i) => add('roof', p, c[(i + 1) % 4], apex));
    } else if (type === 'poluvalm') {
      const zc = base + half * tan * 0.62 + 4, d = (zr - zc) / tan, inset = (zc - eave) / tan;
      const va = v1 - o + inset, vb = v2 + o - inset, ua = u1 - o, ub = u2 + o, ra = Math.min(ua + d, (u1 + u2) / 2), rb = Math.max(ub - d, (u1 + u2) / 2);
      add('roof', Q(ua, v1 - o, eave), Q(ub, v1 - o, eave), Q(ub, va, zc), Q(rb, mid, zr), Q(ra, mid, zr), Q(ua, va, zc));
      add('roof', Q(ua, v2 + o, eave), Q(ub, v2 + o, eave), Q(ub, vb, zc), Q(rb, mid, zr), Q(ra, mid, zr), Q(ua, vb, zc));
      add('roof', Q(ua, va, zc), Q(ua, vb, zc), Q(ra, mid, zr)); add('roof', Q(ub, va, zc), Q(ub, vb, zc), Q(rb, mid, zr));
      const zw = Math.min(zr, zc + o * tan), cut = (zw - 4 - base) / tan;
      for (const u of [u1, u2]) add('gable', Q(u, v1, base), Q(u, v2, base), Q(u, v2 - cut, zw), Q(u, v1 + cut, zw));
    } else if (type === 'lomljeni' || type === 'mansardni') {
      const steep = Math.tan(65 * Math.PI / 180), oo = Math.min(o, 25);
      const bw = Math.min(half, halfU) * 0.32, zb = base + bw * steep + 4, low = base - oo * steep + 4;
      const rise = Math.tan(Math.min(spec.pitch, 40) * Math.PI / 180);
      const top2 = zb + (half - bw) * rise;
      if (type === 'lomljeni') {
        for (const [edge, out] of [[v1, -1], [v2, 1]]) {
          const brk = edge - out * bw;
          add('roof', Q(u1 - o, edge + out * oo, low), Q(u2 + o, edge + out * oo, low), Q(u2 + o, brk, zb), Q(u1 - o, brk, zb));
          add('roof', Q(u1 - o, brk, zb), Q(u2 + o, brk, zb), Q(u2 + o, mid, top2), Q(u1 - o, mid, top2));
        }
        for (const u of [u1, u2]) add('gable', Q(u, v1, base), Q(u, v2, base), Q(u, v2 - bw, zb), Q(u, mid, top2), Q(u, v1 + bw, zb));
      } else {
        const ring = (d, z) => [Q(u1 + d, v1 + d, z), Q(u2 - d, v1 + d, z), Q(u2 - d, v2 - d, z), Q(u1 + d, v2 - d, z)];
        const a = ring(-oo, low), b = ring(bw, zb);
        a.forEach((p, i) => add('roof', p, a[(i + 1) % 4], b[(i + 1) % 4], b[i]));
        const run = Math.min(half, halfU) - bw, zt = zb + run * rise;
        const along = halfU >= half;
        const r1 = along ? Q(u1 + bw + run, mid, zt) : Q((u1 + u2) / 2, v1 + bw + run, zt), r2 = along ? Q(u2 - bw - run, mid, zt) : Q((u1 + u2) / 2, v2 - bw - run, zt);
        if (along) { add('roof', b[0], b[1], r2, r1); add('roof', b[3], b[2], r2, r1); add('roof', b[0], b[3], r1); add('roof', b[1], b[2], r2); }
        else { add('roof', b[0], b[3], r2, r1); add('roof', b[1], b[2], r2, r1); add('roof', b[0], b[1], r1); add('roof', b[3], b[2], r2); }
      }
    } else if (type === 'leptir') {
      const t = Math.tan(Math.min(spec.pitch, 25) * Math.PI / 180), valley = base + 6, edge = valley + half * t, tip = valley + (half + o) * t;
      add('roof', Q(u1 - o, v1 - o, tip), Q(u2 + o, v1 - o, tip), Q(u2 + o, mid, valley), Q(u1 - o, mid, valley));
      add('roof', Q(u1 - o, v2 + o, tip), Q(u2 + o, v2 + o, tip), Q(u2 + o, mid, valley), Q(u1 - o, mid, valley));
      for (const u of [u1, u2]) add('gable', Q(u, v1, base), Q(u, v2, base), Q(u, v2, edge), Q(u, mid, valley), Q(u, v1, edge));
      for (const v of [v1, v2]) add('gable', Q(u1, v, base), Q(u2, v, base), Q(u2, v, edge), Q(u1, v, edge));
    } else {
      const run = Math.min(half + o, (u2 - u1) / 2 + o);
      const zt = eave + run * tan;
      const a = Q(u1 - o + run, mid, zt), b = Q(u2 + o - run, mid, zt);
      const c1 = Q(u1 - o, v1 - o, eave), c2 = Q(u2 + o, v1 - o, eave), c3 = Q(u2 + o, v2 + o, eave), c4 = Q(u1 - o, v2 + o, eave);
      if (run >= half + o - 0.1) {
        add('roof', c1, c2, b, a); add('roof', c4, c3, b, a); add('roof', c1, c4, a); add('roof', c2, c3, b);
      } else {
        /* sleme je ukršteno postavljeno: kraća strana je duž u */
        const m = (u1 + u2) / 2;
        const d = Q(m, v1 - o + run, zt), e = Q(m, v2 + o - run, zt);
        add('roof', c1, c4, e, d); add('roof', c2, c3, e, d); add('roof', c1, c2, d); add('roof', c4, c3, e);
      }
    }
    return faces;
  }

  /* Plohe krova: [{kind:'roof'|'gable'|'flat'|'pergola'|'glass', pts:[{x,y,z}]}]; z je visina iznad terena.
     Glavni krov (part: null) i delovi krova (part: id). Svaka ploha nosi svoj pokrivač i boju. */
  function roof(project) {
    const result = { faces: [], fallback: false, base: 0, outlines: [] };
    if (project.type !== 'kuca') return result;
    const house = project.house, top = PD.roofs.topFloor(project);
    if (house.roof !== 'nema' && top >= 0) mainRoof(project, top, result);
    PD.roofs.faces(project, result);
    return result;
  }

  function mainRoof(project, top, result) {
    const house = project.house;
    const walls = PD.model.analysis(project.floors[top]).outlines.map(orthogonal);
    /* produžetak preko trema, odnosno izrez za deo krova */
    const shape = PD.roofs.mainShape(project, top, walls);
    const outlines = shape ? shape.outlines : walls;
    const base = floorBase(project, top) + house.wallH;
    result.base = base; result.outlines = outlines;
    const o = house.overhang;
    const info = { part: null, floor: top, type: house.roof, cover: house.cover, color: house.roofColor, gable: 'fasada', indoor: true, base };
    const push = face => result.faces.push(Object.assign(face, info));
    /* obris proširen za prepust; uz izrez za deo krova prepusta nema */
    const widened = (outline, over) => {
      const sign = G.area(outline) < 0 ? 1 : -1;
      return G.offsetPolygon(outline, outline.map((a, i) => {
        const b = outline[(i + 1) % outline.length], L = G.dist(a, b) || 1;
        const nx = -(b.y - a.y) / L * sign, ny = (b.x - a.x) / L * sign;
        const hits = shape ? [0.2, 0.5, 0.8].filter(t => shape.cuts.some(q => G.pointInPolygon({ x: a.x + (b.x - a.x) * t + nx * 20, y: a.y + (b.y - a.y) * t + ny * 20 }, q))).length : 0;
        return hits >= 2 ? 0 : over * sign;
      }));
    };
    const flatOver = outline => {
      const over = house.roof === 'prohodni' ? Math.min(o, 20) : o;
      push({ kind: 'flat', pts: widened(outline, over).map(p => ({ x: p.x, y: p.y, z: base + SLAB })), bottom: base });
    };
    if (house.roof === 'jednovodni') { monoRoof(house, outlines, walls, base, widened, push); return; }
    const spec = { type: house.roof, pitch: house.pitch, overhang: o, ridge: house.ridge, flip: house.flip };
    const slope = (r, index) => {
      /* mali pomak da se plohe koje se preklapaju ne "bore" */
      let faces = rectFaces(spec, r, base, index * 0.35);
      /* uz izrez za deo krova nema prepusta */
      if (shape) for (const [a, b] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        const hit = [1, 3, 5, 7, 9].filter(k => {
          const t = k / 10, p = a ? { x: (a > 0 ? r.x2 : r.x1) + a * 20, y: r.y1 + r.h * t } : { x: r.x1 + r.w * t, y: (b > 0 ? r.y2 : r.y1) + b * 20 };
          return shape.cuts.some(q => G.pointInPolygon(p, q));
        }).length;
        if (hit < 3) continue;
        const limit = a ? (a > 0 ? r.x2 : -r.x1) : (b > 0 ? r.y2 : -r.y1);
        faces = faces.map(f => (f.kind === 'gable' ? f : { kind: f.kind, pts: PD.roofs.clip(f.pts, a, b, limit + 0.5) })).filter(f => f.pts.length >= 3);
      }
      faces.forEach(push);
    };
    const first = result.faces.length;
    if (shape && shape.straight && !isFlat(house.roof)) {
      toRidge(shape.rects, house).forEach(slope);
      shape.outlines.filter(l => !rectilinear(l)).forEach(flatOver);
      trimValleys(result.faces, first);
      return;
    }
    for (const outline of outlines) {
      const straight = rectilinear(outline);
      if (isFlat(house.roof) || !straight) {
        if (!isFlat(house.roof)) result.fallback = true;
        flatOver(outline);
        continue;
      }
      toRidge(rects(snapJogs(outline)), house).forEach(slope);
    }
    trimValleys(result.faces, first);
  }

  /* Mali stepenik u obrisu (do 100 cm) bi razbio krov na krila sa neusklađenim slemenima; zato se uravna. */
  function snapJogs(outline, max = 100) {
    let pts = outline.slice();
    for (let guard = 0; guard < 12; guard++) {
      const n = pts.length;
      if (n < 6) break;
      let changed = false;
      for (let i = 0; i < n && !changed; i++) {
        const p = k => pts[(i + k) % n], a = p(0), b = p(1), c = p(2), d = p(3);
        const dir = (u, v) => ({ x: v.x - u.x, y: v.y - u.y });
        const e0 = dir(a, b), e1 = dir(b, c), e2 = dir(c, d);
        const axis = e => (Math.abs(e.x) < 1 ? 'y' : Math.abs(e.y) < 1 ? 'x' : '');
        if (!axis(e0) || axis(e0) !== axis(e2) || !axis(e1) || axis(e1) === axis(e0)) continue;
        if (Math.hypot(e1.x, e1.y) > max || e0.x * e2.x + e0.y * e2.y <= 0) continue;
        const keep = (list, mid) => { const out = list.filter((_, k) => !mid.includes(k)); return out; };
        const horizontal = axis(e0) === 'x';
        const moved1 = pts.map(q => ({ x: q.x, y: q.y })), moved2 = pts.map(q => ({ x: q.x, y: q.y }));
        const ia = i % n, ib = (i + 1) % n, ic = (i + 2) % n, id = (i + 3) % n;
        /* 1: prva ivica prelazi na liniju druge; 2: druga na liniju prve */
        if (horizontal) { moved1[ia].y = c.y; moved2[id].y = a.y; } else { moved1[ia].x = c.x; moved2[id].x = a.x; }
        const o1 = keep(moved1, [ib, ic]), o2 = keep(moved2, [ib, ic]);
        pts = Math.abs(G.area(o1)) >= Math.abs(G.area(o2)) ? o1 : o2;
        changed = true;
      }
      if (!changed) break;
    }
    return pts;
  }

  /* Gde se dve kose plohe glavnog krova preklapaju (krilo ulazi u glavni krov), niža ploha se odseca duž doline,
     da ne bi ostala ispod krova, u prostoriji ispod. */
  function trimValleys(faces, from) {
    const info = f => {
      const n = normalOf(f.pts), o = f.pts[0];
      const z = (x, y) => (n.z > 1e-4 ? o.z - (n.x * (x - o.x) + n.y * (y - o.y)) / n.z : o.z);
      return { f, z, sign: G.area(f.pts) < 0 ? -1 : 1 };
    };
    const cut = (poly, g) => {
      const out = [];
      poly.forEach((p, i) => {
        const q = poly[(i + 1) % poly.length], gp = g(p.x, p.y), gq = g(q.x, q.y);
        if (gp >= 0) out.push(p);
        if ((gp >= 0) !== (gq >= 0)) {
          const t = gp / (gp - gq);
          out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t });
        }
      });
      return out;
    };
    const area = poly => Math.abs(G.area(poly));
    const list = [];
    for (let i = from; i < faces.length; i++) if (faces[i].kind === 'roof') list.push(info(faces[i]));
    if (list.length < 2) return;
    const result = new Map();
    for (const A of list) {
      let pieces = [A.f.pts];
      for (const B of list) {
        if (B === A) continue;
        const hs = [(x, y) => B.z(x, y) - A.z(x, y) - 0.5];
        B.f.pts.forEach((a, k) => {
          const b = B.f.pts[(k + 1) % B.f.pts.length];
          hs.push((x, y) => ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)) * B.sign);
        });
        const next = [];
        for (const piece of pieces) {
          let inside = piece;
          for (const h of hs) inside = inside.length ? cut(inside, h) : inside;
          if (inside.length < 3 || area(inside) < 1) { next.push(piece); continue; }
          let rest = piece;
          hs.forEach((h, k) => {
            const out = cut(rest, (x, y) => -h(x, y));
            if (out.length >= 3 && area(out) >= 1) next.push(out);
            rest = cut(rest, h);
          });
        }
        pieces = next;
        if (!pieces.length) break;
      }
      result.set(A.f, pieces);
    }
    const out = faces.slice(0, from);
    for (let i = from; i < faces.length; i++) {
      const f = faces[i], pieces = result.get(f);
      if (!pieces) out.push(f);
      else if (pieces.length === 1 && pieces[0] === f.pts) out.push(f);
      else {
        pieces.forEach(raw => {
          const pts = raw.filter((p, k) => G.dist(p, raw[(k + 1) % raw.length]) > 0.6);
          if (pts.length >= 3 && area(pts) >= 4) out.push(Object.assign({}, f, { pts }));
        });
      }
    }
    faces.length = 0; out.forEach(f => faces.push(f));
  }

  /* Jednovodni krov je jedna kosa ravan nad celim obrisom (i kada je kuća razuđena ili produžena preko trema). */
  function monoRoof(house, outlines, walls, base, widened, push) {
    const tan = Math.tan(house.pitch * Math.PI / 180);
    const all = walls.length ? G.bounds(walls.flat()) : G.bounds(outlines.flat());
    const along = house.ridge === 'x' ? true : house.ridge === 'y' ? false : all.w >= all.h; /* nagib ide po y */
    /* delovi koji se dodiruju dele istu ravan, odvojene zgrade imaju svoju */
    const groups = [];
    for (const outline of outlines) {
      const b = G.bounds(outline), touching = groups.filter(g => g.boxes.some(q => b.x1 <= q.x2 + 5 && b.x2 >= q.x1 - 5 && b.y1 <= q.y2 + 5 && b.y2 >= q.y1 - 5));
      const group = { boxes: [b], outlines: [outline] };
      for (const g of touching) { group.boxes.push(...g.boxes); group.outlines.push(...g.outlines); groups.splice(groups.indexOf(g), 1); }
      groups.push(group);
    }
    groups.forEach(group => {
      const values = group.outlines.flat().map(p => (along ? p.y : p.x));
      const low = house.flip ? Math.min(...values) : Math.max(...values), dir = house.flip ? 1 : -1;
      const z = p => base + 4 + ((along ? p.y : p.x) - low) * dir * tan;
      group.outlines.forEach((outline, k) => {
        /* mali pomak da se plohe koje se preklapaju ne "bore" */
        push({ kind: 'roof', pts: widened(outline, house.overhang).map(p => ({ x: p.x, y: p.y, z: z(p) + k * 0.35 })) });
        outline.forEach((a, i) => {
          const b = outline[(i + 1) % outline.length];
          const pts = [{ x: a.x, y: a.y, z: base }, { x: b.x, y: b.y, z: base }];
          if (z(b) > base + 6) pts.push({ x: b.x, y: b.y, z: z(b) });
          if (z(a) > base + 6) pts.push({ x: a.x, y: a.y, z: z(a) });
          if (pts.length > 2) push({ kind: 'gable', pts });
        });
      });
    });
  }

  /* ---------- dodaci na krovu: dimnjaci, solarni paneli, krovni prozori ---------- */
  const normalOf = pts => {
    let x = 0, y = 0, z = 0;
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; x += (p.y - q.y) * (p.z + q.z); y += (p.z - q.z) * (p.x + q.x); z += (p.x - q.x) * (p.y + q.y); });
    const L = Math.hypot(x, y, z) || 1, s = z < 0 ? -1 : 1;
    return { x: x * s / L, y: y * s / L, z: z * s / L };
  };
  /* Visina krova iznad tačke (najviša ploha koja je pokriva). */
  function heightAt(data, x, y) {
    let best = null;
    for (const f of data.faces) {
      if (f.kind === 'gable' || !G.pointInPolygon({ x, y }, f.pts)) continue;
      const n = normalOf(f.pts), p = f.pts[0];
      const z = n.z > 1e-4 ? p.z - (n.x * (x - p.x) + n.y * (y - p.y)) / n.z : p.z;
      if (best == null || z > best) best = z;
    }
    return best;
  }
  /* Mesta na kosoj plohi: mreža pravougaonika w × h koji staju u nju i vide se (nisu ispod druge plohe). */
  function slots(data, face, w, h, gap) {
    const n = normalOf(face.pts), flat = Math.hypot(n.x, n.y);
    if (flat < 0.05) return [];
    const u = { x: -n.y / flat, y: n.x / flat, z: 0 };
    let v = { x: n.y * u.z - n.z * u.y, y: n.z * u.x - n.x * u.z, z: n.x * u.y - n.y * u.x };
    if (v.z < 0) v = { x: -v.x, y: -v.y, z: -v.z };
    const o = face.pts[0];
    const local = face.pts.map(p => ({ x: (p.x - o.x) * u.x + (p.y - o.y) * u.y + (p.z - o.z) * u.z, y: (p.x - o.x) * v.x + (p.y - o.y) * v.y + (p.z - o.z) * v.z }));
    const b = G.bounds(local);
    const at = (a, c, lift) => ({ x: o.x + u.x * a + v.x * c + n.x * lift, y: o.y + u.y * a + v.y * c + n.y * lift, z: o.z + u.z * a + v.z * c + n.z * lift });
    const margin = 22, out = [];
    for (let c = b.y1 + margin; c + h <= b.y2 - margin; c += h + gap) {
      const fits = a => [[a, c], [a + w, c], [a + w, c + h], [a, c + h]].every(([x, y]) => G.pointInPolygon({ x, y }, local) && G.distToEdges({ x, y }, local) >= margin - 1);
      /* red se poravna po sredini */
      let first = null, last = null;
      for (let a = b.x1 + margin; a + w <= b.x2 - margin; a += 5) if (fits(a)) { if (first == null) first = a; last = a; }
      if (first == null) continue;
      const count = Math.floor((last - first) / (w + gap)) + 1;
      const start = (first + last - (count - 1) * (w + gap)) / 2;
      const row = [];
      for (let i = 0; i < count; i++) {
        const a = start + i * (w + gap);
        if (!fits(a)) continue;
        const mid = at(a + w / 2, c + h / 2, 0), z = heightAt(data, mid.x, mid.y);
        if (z != null && z > mid.z + 3) continue;
        row.push({ pts: lift => [at(a, c, lift), at(a + w, c, lift), at(a + w, c + h, lift), at(a, c + h, lift)], center: mid, row: out.length });
      }
      out.push(...row);
    }
    return out;
  }

  function extras(project, data) {
    const house = project.house, out = { chimneys: [], panels: [], windows: [], placed: 0 };
    if (!data.faces.length) return out;
    const south = ((180 + project.north) * Math.PI) / 180; /* smer juga na crtežu */
    const sun = { x: Math.sin(south), y: -Math.cos(south) };
    const area = f => Math.abs(G.area(f.pts));
    const score = f => { const n = normalOf(f.pts), l = Math.hypot(n.x, n.y) || 1; return area(f) * (0.15 + Math.max(0, (n.x * sun.x + n.y * sun.y) / l)); };
    const sloped = data.faces.filter(f => f.kind === 'roof').sort((a, b) => score(b) - score(a));
    const flats = data.faces.filter(f => f.kind === 'flat');

    /* dimnjaci: duž najvećeg dela kuće, malo pored slemena */
    if (house.chimney && data.outlines.length) {
      const outline = data.outlines.reduce((a, b) => (Math.abs(G.area(b)) > Math.abs(G.area(a)) ? b : a));
      const r = rectilinear(outline) ? rects(outline)[0] : G.bounds(outline);
      const horizontal = r.w >= r.h;
      const spots = [[0.28, 0.36], [0.72, 0.36], [0.5, 0.68]].slice(0, house.chimney);
      for (const [along, across] of spots) {
        const x = horizontal ? r.x1 + r.w * along : r.x1 + r.w * across, y = horizontal ? r.y1 + r.h * across : r.y1 + r.h * along;
        const z = heightAt(data, x, y);
        if (z == null) continue;
        let peak = z;
        for (let q = 0; q <= 1; q += 0.1) { const h = heightAt(data, horizontal ? x : r.x1 + r.w * q, horizontal ? r.y1 + r.h * q : y); if (h != null) peak = Math.max(peak, h); }
        out.chimneys.push({ x, y, z0: data.base, z1: Math.max(z + 90, peak + 35), roof: z });
      }
    }
    if (house.skylights) {
      /* prozori idu na plohe glavnog krova koje najmanje trebaju panelima (severne) */
      for (const f of sloped.filter(q => !q.part).reverse()) {
        for (const s of slots(data, f, 78, 118, 60)) { if (out.windows.length >= house.skylights) break; if (!out.chimneys.some(c => G.dist(c, s.center) < 110)) out.windows.push(s); }
        if (out.windows.length >= house.skylights) break;
      }
    }
    if (house.solar) {
      const clash = s => out.chimneys.some(c => G.dist(c, s.center) < 130) || out.windows.some(w => G.dist(w.center, s.center) < 150);
      for (const f of sloped) {
        const n = normalOf(f.pts), l = Math.hypot(n.x, n.y) || 1;
        if ((n.x * sun.x + n.y * sun.y) / l < -0.3) continue; /* severne plohe se preskaču */
        for (const s of slots(data, f, 112, 172, 4)) { if (out.panels.length >= house.solar) break; if (!clash(s)) out.panels.push({ pts: s.pts(7), center: s.center }); }
        if (out.panels.length >= house.solar) break;
      }
      /* na ravnom krovu paneli stoje na nosačima, okrenuti jugu */
      const side = { x: -sun.y, y: sun.x };
      for (const f of flats) {
        if (out.panels.length >= house.solar) break;
        const local = f.pts.map(p => ({ x: p.x * side.x + p.y * side.y, y: p.x * sun.x + p.y * sun.y }));
        const b = G.bounds(local), z = f.pts[0].z;
        for (let q = b.y2 - 200; q >= b.y1 + 40 && out.panels.length < house.solar; q -= 260) {
          for (let a = b.x1 + 40; a + 112 <= b.x2 - 40 && out.panels.length < house.solar; a += 118) {
            const world = (x, y, h) => ({ x: side.x * x + sun.x * y, y: side.y * x + sun.y * y, z: z + h });
            const corners = [world(a, q + 150, 15), world(a + 112, q + 150, 15), world(a + 112, q, 90), world(a, q, 90)];
            if (!corners.every(p => G.pointInPolygon(p, f.pts) && G.distToEdges(p, f.pts) > 30)) continue;
            const center = { x: (corners[0].x + corners[2].x) / 2, y: (corners[0].y + corners[2].y) / 2 };
            if (out.chimneys.some(c => G.dist(c, center) < 130)) continue;
            out.panels.push({ pts: corners, center, stand: z });
          }
        }
      }
      out.placed = out.panels.length;
    }
    return out;
  }

  /* Delovi ograde po ivicama placa, sa prekidima tamo gde su kapije. */
  function fence(project) {
    const out = [];
    if (project.type !== 'kuca' || !project.plot || project.fence.type === 'nema') return out;
    const pts = project.plot.points;
    const gates = project.yard.items.filter(i => PD.ITEMS[i.type].gate);
    pts.forEach((a, i) => {
      if (project.fence.skip.includes(i)) return;
      const b = pts[(i + 1) % pts.length], L = G.dist(a, b);
      if (L < 10) return;
      let free = [[0, L]];
      for (const g of gates) {
        const pr = G.projectOnSegment(g, a, b);
        if (pr.d > 120) continue;
        const s = pr.t * L - g.w / 2, e = pr.t * L + g.w / 2;
        free = free.flatMap(([p, q]) => {
          if (e <= p || s >= q) return [[p, q]];
          const parts = [];
          if (s > p) parts.push([p, s]);
          if (e < q) parts.push([e, q]);
          return parts;
        });
      }
      const at = d => ({ x: a.x + (b.x - a.x) * d / L, y: a.y + (b.y - a.y) * d / L });
      for (const [p, q] of free) if (q - p > 5) out.push({ a: at(p), b: at(q) });
    });
    return out;
  }

  /* ---------- prostor ispred placa (između placa i ulice) ---------- */
  /* Ivica placa ka ulici: početak, smer duž nje i smer od placa. */
  const isFlat = roof => roof === 'ravan' || roof === 'zeleni' || roof === 'prohodni';

  function streetEdge(plot) {
    if (!plot || plot.street < 0 || plot.street >= plot.points.length) return null;
    const a = plot.points[plot.street], b = plot.points[(plot.street + 1) % plot.points.length];
    const L = G.dist(a, b) || 1, ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, s = G.area(plot.points) > 0 ? 1 : -1;
    return { a, b, L, ux, uy, nx: uy * s, ny: -ux * s };
  }
  function makeFront(plot, depth, left, right) {
    const e = streetEdge(plot);
    if (!e) return null;
    const at = (along, away) => ({ x: Math.round(e.a.x + e.ux * along + e.nx * away), y: Math.round(e.a.y + e.uy * along + e.ny * away) });
    return { points: [at(-left, 0), at(e.L + right, 0), at(e.L + right, depth), at(-left, depth)] };
  }
  /* Dubina i bočna proširenja prostora ispred placa, mereno od ulične ivice. */
  function frontSize(project) {
    const e = streetEdge(project.plot);
    if (!e || !project.front) return { depth: 0, left: 0, right: 0, from: 0, to: e ? e.L : 0 };
    const along = project.front.points.map(p => (p.x - e.a.x) * e.ux + (p.y - e.a.y) * e.uy);
    const away = project.front.points.map(p => (p.x - e.a.x) * e.nx + (p.y - e.a.y) * e.ny);
    const from = Math.min(0, ...along), to = Math.max(e.L, ...along);
    return { depth: Math.max(0, ...away), left: -from, right: to - e.L, from, to };
  }

  const fenceColor = f => f.color || FENCE_COLORS[f.type] || '#8d7b68';

  return { raise, deckDrop, orthogonal, snapJogs, rectsFrom, rectFaces, isFlat, COVERS, LOOKS, SHUTTERS, WINDOW_STYLES, FRAME_COLORS, sideKey, sideName, facadeFor, sanitizeHouse, applyLook, extras, heightAt, normalOf, ROOFS, FACADES, FENCES, ROOF_COLORS, FACADE_COLORS, SLAB, PLINTH, defaultHouse, defaultFence, floorBase, rects, rectilinear, roof, fence, fenceColor, streetEdge, makeFront, frontSize };
})();
