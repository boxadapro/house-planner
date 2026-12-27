/* Dekoracija: vrste podova, obrade zidova (boje, tapete, obloge, pločice), njihove teksture
   i pravila po kojima se obrada vezuje za pojedini zid prostorije. */
window.PD = window.PD || {};

(function () {
  const G = PD.geo;

  /* ---------- podovi ---------- */
  const floor = (group, name, color, kind) => ({ group, name, color, kind });
  const DRVO = 'Drvo', PLOC = 'Pločice', KAMEN = 'Kamen i beton', MEKO = 'Tepisi i ostalo';
  PD.FLOORS = {
    bez: floor('', 'Bez obloge', '#f6f3ec', 'plain'),

    hrast: floor(DRVO, 'Parket hrast', '#d3a86f', 'planks'),
    jasen: floor(DRVO, 'Parket jasen', '#e6d2aa', 'planks'),
    bukva: floor(DRVO, 'Parket bukva', '#d69f72', 'planks'),
    bagrem: floor(DRVO, 'Parket bagrem', '#b8843e', 'planks'),
    orah: floor(DRVO, 'Parket orah', '#8d6142', 'planks'),
    tamni: floor(DRVO, 'Tamni hrast', '#5f4535', 'planks'),
    hrastsivi: floor(DRVO, 'Sivi hrast', '#a79e91', 'planks'),
    laminat: floor(DRVO, 'Svetli laminat', '#e4cca4', 'planks'),
    daske: floor(DRVO, 'Široke daske', '#c29a6c', 'wide'),
    belidaske: floor(DRVO, 'Bele daske', '#e6e1d5', 'wide'),
    riblja: floor(DRVO, 'Riblja kost hrast', '#c8985f', 'herring'),
    ribljaorah: floor(DRVO, 'Riblja kost orah', '#8b5e3e', 'herring'),
    sevron: floor(DRVO, 'Francuska riblja kost', '#c9a06c', 'chevron'),
    mozaikparket: floor(DRVO, 'Mozaik parket', '#c4915a', 'basket'),

    plocbele: floor(PLOC, 'Bele pločice 60×60', '#eceae4', 'tiles'),
    plocsive: floor(PLOC, 'Sive pločice 60×60', '#b9bdbf', 'tiles'),
    velike: floor(PLOC, 'Velike ploče 120×60', '#d6d2c9', 'big'),
    antracit: floor(PLOC, 'Antracit 120×60', '#575b60', 'big'),
    drvoplocice: floor(PLOC, 'Pločice kao drvo', '#b7946c', 'woodtile'),
    terakota: floor(PLOC, 'Terakota 30×30', '#c97f5c', 'tiles30'),
    sah: floor(PLOC, 'Šah pločice', '#eeeae2', 'checker'),
    hexbele: floor(PLOC, 'Šestougaone bele', '#e9e7e1', 'hex'),
    hexsive: floor(PLOC, 'Šestougaone sive', '#8f969b', 'hex'),
    mozaik: floor(PLOC, 'Mozaik', '#86b4bd', 'mosaic'),
    cementne: floor(PLOC, 'Šarene cementne', '#e5dccb', 'cement'),

    mermer: floor(KAMEN, 'Beli mermer', '#e9e6e1', 'marble'),
    mermercrni: floor(KAMEN, 'Crni mermer', '#33363b', 'marble'),
    granit: floor(KAMEN, 'Granit', '#a19c97', 'granite'),
    travertin: floor(KAMEN, 'Travertin', '#d8c4a2', 'travertine'),
    teraco: floor(KAMEN, 'Teraco', '#e5dfd4', 'terrazzo'),
    kamenploce: floor(KAMEN, 'Kamene ploče', '#aca498', 'flagstone'),
    cigle: floor(KAMEN, 'Podna opeka', '#aa5b41', 'brick'),
    beton: floor(KAMEN, 'Mikrobeton', '#bcb9b3', 'noise'),
    epoksi: floor(KAMEN, 'Epoksidni pod', '#cdd2d4', 'plain'),

    tepihbez: floor(MEKO, 'Itison bež', '#d9c8ae', 'noise'),
    tepihsivi: floor(MEKO, 'Itison sivi', '#a9acb3', 'noise'),
    tepihplavi: floor(MEKO, 'Itison plavi', '#7089ab', 'noise'),
    tepihzeleni: floor(MEKO, 'Itison zeleni', '#86a083', 'noise'),
    tepihroze: floor(MEKO, 'Itison roze', '#d6a6a4', 'noise'),
    tepihsara: floor(MEKO, 'Tepih sa šarom', '#a9604a', 'carpet'),
    vinil: floor(MEKO, 'Vinil (LVT)', '#c3b29a', 'planks'),
    pluto: floor(MEKO, 'Pluta', '#c59866', 'cork'),
    guma: floor(MEKO, 'Gumeni pod', '#50565b', 'noise'),
    deking: floor(MEKO, 'Deking (terasa)', '#a6744a', 'deck'),
    vestacka: floor(MEKO, 'Veštačka trava', '#7cab58', 'grass'),
  };

  /* ---------- obrade zidova ---------- */
  const fin = (group, name, color, kind) => ({ group, name, color, kind });
  const FINISHES = {
    boja: fin('Boja', 'Krečenje (boja)', '#f3f0e8', null),
    struktura: fin('Boja', 'Strukturni malter', '#e5ded0', 'noise'),

    pruge: fin('Tapete', 'Pruge', '#d8cbb0', 'w-stripes'),
    karo: fin('Tapete', 'Karo', '#b9c6cc', 'w-plaid'),
    tackice: fin('Tapete', 'Tačkice', '#e9d6d3', 'w-dots'),
    listovi: fin('Tapete', 'Listovi', '#dfe5d4', 'w-leaves'),
    cvetovi: fin('Tapete', 'Cvetovi', '#ecdfd2', 'w-flowers'),
    damask: fin('Tapete', 'Damask', '#a79bb5', 'w-damask'),
    geometrija: fin('Tapete', 'Geometrija', '#d9c39a', 'w-geo'),
    talasi: fin('Tapete', 'Talasi', '#a9c8cf', 'w-waves'),
    zvezdice: fin('Tapete', 'Zvezdice (dečja)', '#8ea6cc', 'w-stars'),

    lamperija: fin('Obloge', 'Lamperija', '#caa273', 'w-boards'),
    letvice: fin('Obloge', 'Drvene letvice', '#b98b58', 'w-slats'),
    horizontalno: fin('Obloge', 'Drvene daske', '#a87b50', 'wide'),
    paneli: fin('Obloge', 'Klasični paneli sa lajsnama', '#dcd5c6', 'w-frames'),
    opeka: fin('Obloge', 'Crvena opeka', '#a8523a', 'w-brick'),
    opekabela: fin('Obloge', 'Bela opeka', '#e4ded4', 'w-brick'),
    kamen: fin('Obloge', 'Kamena obloga', '#b4a794', 'stone'),
    dekorbeton: fin('Obloge', 'Dekorativni beton', '#b6b4ae', 'w-concrete'),
    pluta: fin('Obloge', 'Pluta', '#c59866', 'cork'),

    metro: fin('Zidne pločice', 'Metro pločice', '#eef0ee', 'w-metro'),
    velikezid: fin('Zidne pločice', 'Velike ploče 120×60', '#dcd8d0', 'big'),
    kvadratne: fin('Zidne pločice', 'Kvadratne 30×30', '#cfe0e4', 'tiles30'),
    mozaikzid: fin('Zidne pločice', 'Mozaik', '#5f97a8', 'mosaic'),
    hexzid: fin('Zidne pločice', 'Šestougaone', '#d9e2da', 'hex'),
    mermerzid: fin('Zidne pločice', 'Mermer', '#e9e6e1', 'marble'),
  };

  const PALETTE = [
    '#ffffff', '#f3f0e8', '#f3ead7', '#e8e4da', '#d9d4c9', '#c4beb2',
    '#fbe9b7', '#e8cf72', '#d9a441', '#e9bd9b', '#e9b7a4', '#d98c73',
    '#b85c45', '#8f3b34', '#e8c3cc', '#c9849a', '#b7a7c4', '#7d6a96',
    '#cfe0e8', '#8fc1cf', '#7fa8c9', '#4f7396', '#2f4a66', '#c9dcc4',
    '#9fc29a', '#6f8f72', '#43604d', '#a8a45c', '#d9bd96', '#a98462',
    '#8f9aa3', '#6d757d', '#4f5964', '#33383e',
  ];
  PD.WALL_COLORS = PALETTE;

  /* ---------- teksture novih vrsta: [širina cm, visina cm, crtač] ---------- */
  const poly = (c, pts) => { c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.closePath(); };
  const speckle = (c, w, h, rnd, n, r, colors) => {
    for (let i = 0; i < n; i++) { c.fillStyle = colors(i); c.beginPath(); c.arc(r + rnd() * (w - 2 * r), r + rnd() * (h - 2 * r), r * (0.35 + rnd() * 0.65), 0, 7); c.fill(); }
  };
  const line = (c, x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
  const disc = (c, x, y, rx, ry, a, color) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, a || 0, 0, 7); c.fill(); };

  PD.TILES = {
    wide: [240, 60, (c, w, h, col, rnd, s) => {
      [0, 1].forEach(r => {
        for (let k = -1; k < 2; k++) {
          const x = [30, 145][r] + k * 160;
          for (const off of [0, w]) {
            c.fillStyle = s(col, [0.05, -0.05, 0.01][(r * 2 + k + 3) % 3]); c.fillRect(x + off, r * 30, 160, 30); c.strokeRect(x + off, r * 30, 160, 30);
          }
        }
      });
      c.strokeStyle = s(col, -0.1); c.lineWidth = 0.5;
      for (let i = 0; i < 22; i++) { const x = rnd() * 200, y = rnd() * 56 + 2; line(c, x, y, x + 14 + rnd() * 25, y + rnd() * 2 - 1); }
    }],
    chevron: [80, 40, (c, w, h, col, rnd, s) => {
      for (let y = -40, i = 0; y < 90; y += 10, i++) {
        const tone = i % 2 ? 0.07 : -0.05;
        c.fillStyle = s(col, tone); poly(c, [[0, y], [40, y - 20], [40, y - 10], [0, y + 10]]); c.fill(); c.stroke();
        c.fillStyle = s(col, -tone * 0.6); poly(c, [[40, y - 20], [80, y], [80, y + 10], [40, y - 10]]); c.fill(); c.stroke();
      }
    }],
    basket: [60, 60, (c, w, h, col, rnd, s) => {
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 5; k++) {
        c.fillStyle = s(col, (rnd() - 0.5) * 0.18);
        const r = (i + j) % 2 ? [i * 30 + k * 6, j * 30, 6, 30] : [i * 30, j * 30 + k * 6, 30, 6];
        c.fillRect(...r); c.strokeRect(...r);
      }
    }],
    deck: [240, 48, (c, w, h, col, rnd, s) => {
      for (let r = 0; r < 4; r++) {
        c.fillStyle = s(col, (rnd() - 0.5) * 0.14); c.fillRect(0, r * 12, w, 11);
        c.fillStyle = s(col, -0.45); c.fillRect(0, r * 12 + 11, w, 1); c.fillRect([60, 180, 20, 130][r], r * 12, 1, 11);
      }
    }],
    big: [120, 120, (c, w, h, col, rnd, s) => {
      for (let r = 0; r < 2; r++) for (let k = -1; k < 2; k++) {
        const x = k * 120 + r * 60;
        c.fillStyle = s(col, (rnd() - 0.5) * 0.05); c.fillRect(x, r * 60, 120, 60); c.strokeRect(x, r * 60, 120, 60);
      }
      speckle(c, w, h, rnd, 70, 1.2, () => s(col, (rnd() - 0.5) * 0.1));
    }],
    woodtile: [240, 60, (c, w, h, col, rnd, s) => {
      for (let r = 0; r < 4; r++) for (let k = -1; k < 3; k++) {
        const x = [0, 80, 40, 120][r] + k * 120;
        c.fillStyle = s(col, ((r * 3 + k + 5) % 4) * 0.05 - 0.07); c.fillRect(x, r * 15, 120, 15); c.strokeRect(x, r * 15, 120, 15);
      }
      c.strokeStyle = s(col, -0.14); c.lineWidth = 0.4;
      for (let i = 0; i < 60; i++) { const x = rnd() * 210, y = rnd() * 56 + 2; line(c, x, y, x + 8 + rnd() * 22, y); }
    }],
    hex: [45, 26, (c, w, h, col, rnd, s) => {
      c.strokeStyle = s(col, -0.25); c.lineWidth = 0.9;
      for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]]) {
        poly(c, [[x - 15, y], [x - 7.5, y - h / 2], [x + 7.5, y - h / 2], [x + 15, y], [x + 7.5, y + h / 2], [x - 7.5, y + h / 2]]); c.stroke();
      }
    }],
    mosaic: [40, 40, (c, w, h, col, rnd, s) => {
      c.fillStyle = '#eceae4'; c.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 5) for (let y = 0; y < h; y += 5) { c.fillStyle = s(col, (rnd() - 0.45) * 0.45); c.fillRect(x + 0.4, y + 0.4, 4.2, 4.2); }
    }],
    cement: [40, 40, (c, w, h, col, rnd, s) => {
      const blue = '#4e7286', rust = '#b4704f';
      for (const [x, y] of [[0, 0], [20, 0], [0, 20], [20, 20]]) {
        c.save(); c.beginPath(); c.rect(x, y, 20, 20); c.clip();
        for (const [cx, cy] of [[x, y], [x + 20, y], [x, y + 20], [x + 20, y + 20]]) disc(c, cx, cy, 6, 6, 0, blue);
        c.fillStyle = rust; poly(c, [[x + 10, y + 2], [x + 18, y + 10], [x + 10, y + 18], [x + 2, y + 10]]); c.fill();
        disc(c, x + 10, y + 10, 3, 3, 0, col);
        c.restore(); c.strokeRect(x, y, 20, 20);
      }
    }],
    granite: [80, 80, (c, w, h, col, rnd, s) => {
      speckle(c, w, h, rnd, 620, 1.3, i => (i % 5 === 0 ? '#3e3b39' : i % 7 === 0 ? '#efeae4' : s(col, (rnd() - 0.5) * 0.45)));
      c.strokeRect(0, 0, w, h);
    }],
    travertine: [80, 40, (c, w, h, col, rnd, s) => {
      for (let i = 0; i < 70; i++) { c.fillStyle = s(col, (rnd() - 0.55) * 0.24); c.fillRect(rnd() * 60, rnd() * 38, 4 + rnd() * 20, 0.5 + rnd() * 1.6); }
      c.strokeRect(0, 0, w, h);
    }],
    terrazzo: [80, 80, (c, w, h, col, rnd) => {
      const tones = ['#8d8278', '#c08463', '#5c6a72', '#b9b0a2', '#d8b88c'];
      for (let i = 0; i < 170; i++) {
        const x = 4 + rnd() * 72, y = 4 + rnd() * 72, r = 0.7 + rnd() * 2.6;
        c.fillStyle = tones[i % tones.length];
        poly(c, [0, 1, 2, 3].map(k => { const a = k * 1.57 + rnd(); return [x + Math.cos(a) * r * (0.5 + rnd()), y + Math.sin(a) * r * (0.5 + rnd())]; })); c.fill();
      }
    }],
    flagstone: [120, 120, (c, w, h, col, rnd, s) => {
      const n = 3, step = w / n;
      const jit = [];
      for (let i = 0; i < n * n; i++) jit.push([(rnd() - 0.5) * 20, (rnd() - 0.5) * 20]);
      const at = (i, j) => { const q = jit[((i % n + n) % n) * n + (j % n + n) % n]; return [i * step + q[0], j * step + q[1]]; };
      c.strokeStyle = s(col, -0.4); c.lineWidth = 2;
      for (let i = -1; i <= n; i++) for (let j = -1; j <= n; j++) {
        c.fillStyle = s(col, (((i % n + n) % n * 5 + (j % n + n) % n * 3) % 7) * 0.045 - 0.13);
        poly(c, [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]); c.fill(); c.stroke();
      }
    }],
    cork: [60, 60, (c, w, h, col, rnd, s) => speckle(c, w, h, rnd, 420, 1.9, () => s(col, (rnd() - 0.5) * 0.5))],
    carpet: [40, 40, (c, w, h, col, rnd, s) => {
      c.fillStyle = s(col, 0.35); poly(c, [[20, 4], [36, 20], [20, 36], [4, 20]]); c.fill();
      c.fillStyle = s(col, -0.25); poly(c, [[20, 11], [29, 20], [20, 29], [11, 20]]); c.fill();
      for (const [x, y] of [[0, 0], [40, 0], [0, 40], [40, 40]]) disc(c, x, y, 5, 5, 0, '#e8d6ae');
      speckle(c, w, h, rnd, 90, 0.9, () => s(col, (rnd() - 0.5) * 0.3));
    }],
    'w-stripes': [32, 32, (c, w, h, col, rnd, s) => {
      c.fillStyle = s(col, 0.4); c.fillRect(0, 0, 14, h);
      c.fillStyle = s(col, -0.18); c.fillRect(17, 0, 1.4, h); c.fillRect(28.5, 0, 1.4, h);
    }],
    'w-plaid': [40, 40, (c, w, h, col, rnd, s) => {
      c.globalAlpha = 0.45; c.fillStyle = s(col, -0.35); c.fillRect(0, 0, 14, h); c.fillRect(0, 0, w, 14);
      c.globalAlpha = 0.8; c.fillStyle = '#ffffff'; c.fillRect(26, 0, 1.2, h); c.fillRect(0, 26, w, 1.2); c.globalAlpha = 1;
    }],
    'w-dots': [24, 24, (c, w, h, col) => { for (const [x, y] of [[6, 6], [18, 18]]) disc(c, x, y, 3.2, 3.2, 0, '#ffffff'); }],
    'w-leaves': [60, 60, (c, w, h, col, rnd, s) => {
      const leaf = (x, y, a, tone) => { disc(c, x, y, 8, 3.4, a, tone); c.strokeStyle = s(tone, -0.25); c.lineWidth = 0.5; line(c, x - Math.cos(a) * 9, y - Math.sin(a) * 9, x + Math.cos(a) * 6, y + Math.sin(a) * 6); };
      leaf(14, 14, -0.7, '#6f9462'); leaf(27, 20, 0.5, '#8cab76'); leaf(42, 43, 2.3, '#5f8458'); leaf(30, 49, -2.6, '#93b27e'); leaf(48, 11, 1.2, '#a5bd8c'); leaf(10, 42, -1.3, '#7fa06d');
    }],
    'w-flowers': [60, 60, (c) => {
      const bloom = (x, y, r, tone) => { for (let k = 0; k < 5; k++) { const a = k * 1.2566; disc(c, x + Math.cos(a) * r, y + Math.sin(a) * r, r, r * 0.62, a, tone); } disc(c, x, y, r * 0.6, r * 0.6, 0, '#e6b84a'); };
      disc(c, 26, 26, 6, 2.4, 0.8, '#8dac7c'); disc(c, 47, 47, 6, 2.4, -0.7, '#8dac7c');
      bloom(15, 15, 4.6, '#cf7f86'); bloom(45, 38, 3.6, '#a97fb0'); bloom(18, 46, 2.6, '#d99a6c'); bloom(46, 10, 2.2, '#cf7f86');
    }],
    'w-damask': [40, 60, (c, w, h, col, rnd, s) => {
      const motif = (x, y) => {
        c.fillStyle = s(col, 0.3);
        for (const m of [1, -1]) {
          c.beginPath(); c.moveTo(x, y - 17);
          c.bezierCurveTo(x + m * 6, y - 9, x + m * 15, y - 11, x + m * 11, y - 2); c.bezierCurveTo(x + m * 16, y + 6, x + m * 5, y + 6, x + m * 3, y + 3);
          c.bezierCurveTo(x + m * 9, y + 13, x + m * 2, y + 12, x, y + 18); c.closePath(); c.fill();
        }
        disc(c, x, y - 3, 2.4, 5, 0, col); disc(c, x, y + 8, 1.6, 2.6, 0, col);
      };
      motif(20, 20); for (const [x, y] of [[0, 50], [40, 50], [0, -10], [40, -10]]) motif(x, y);
    }],
    'w-geo': [40, 40, (c, w, h, col, rnd, s) => {
      c.strokeStyle = s(col, 0.5); c.lineWidth = 1.2;
      for (const [x, y] of [[0, 0], [20, 20], [40, 0], [0, 40], [40, 40]]) for (const r of [6, 12, 18]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); }
    }],
    'w-waves': [40, 20, (c, w, h, col, rnd, s) => {
      c.strokeStyle = s(col, 0.5); c.lineWidth = 2;
      for (const y of [-5, 5, 15, 25]) { c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(10, y - 6, 20, y); c.quadraticCurveTo(30, y + 6, 40, y); c.stroke(); }
    }],
    'w-stars': [60, 60, (c) => {
      const star = (x, y, r, tone) => { c.fillStyle = tone; poly(c, Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; })); c.fill(); };
      star(13, 14, 6, '#fff2b8'); star(42, 31, 4, '#ffffff'); star(22, 46, 3, '#ffffff'); star(50, 51, 5, '#fff2b8'); star(45, 8, 2.4, '#ffffff');
    }],
    'w-boards': [60, 120, (c, w, h, col, rnd, s) => {
      for (let x = 0; x < w; x += 12) {
        c.fillStyle = s(col, (rnd() - 0.5) * 0.16); c.fillRect(x, 0, 12, h);
        c.fillStyle = s(col, -0.35); c.fillRect(x, 0, 0.9, h);
        c.fillStyle = s(col, -0.18); for (let i = 0; i < 5; i++) c.fillRect(x + 2 + rnd() * 8, rnd() * 90, 0.5, 8 + rnd() * 22);
      }
    }],
    'w-slats': [36, 36, (c, w, h, col, rnd, s) => {
      c.fillStyle = '#2f2823'; c.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 6) { c.fillStyle = s(col, (rnd() - 0.5) * 0.14); c.fillRect(x, 0, 4, h); c.fillStyle = s(col, 0.2); c.fillRect(x, 0, 0.8, h); }
    }],
    'w-frames': [90, 100, (c, w, h, col, rnd, s) => {
      for (const [x, y, ww, hh] of [[10, 8, 70, 84], [16, 14, 58, 72]]) {
        c.lineWidth = 1.8; c.strokeStyle = s(col, -0.22); c.strokeRect(x, y, ww, hh);
        c.lineWidth = 0.9; c.strokeStyle = s(col, 0.5); c.strokeRect(x + 1.5, y + 1.5, ww - 3, hh - 3);
      }
    }],
    'w-brick': [50, 16, (c, w, h, col, rnd, s) => {
      c.fillStyle = '#d8d2c6'; c.fillRect(0, 0, w, h);
      for (let r = 0; r < 2; r++) for (let k = -1; k < 2; k++) { c.fillStyle = s(col, (rnd() - 0.5) * 0.28); c.fillRect(k * 25 + r * 12.5 + 0.5, r * 8 + 0.5, 24, 7); }
      c.fillStyle = s(col, (rnd() - 0.5) * 0.2); c.fillRect(37.5 + 0.5, 8.5, 12, 7); c.fillRect(0, 8.5, 12, 7);
    }],
    'w-concrete': [120, 120, (c, w, h, col, rnd, s) => {
      speckle(c, w, h, rnd, 260, 3, () => s(col, (rnd() - 0.5) * 0.16));
      c.strokeStyle = s(col, -0.18); c.lineWidth = 0.7; c.strokeRect(0, 0, w, h); line(c, 0, 60, w, 60);
      for (const x of [15, 105]) for (const y of [15, 45, 75, 105]) disc(c, x, y, 1.6, 1.6, 0, s(col, -0.25));
    }],
    'w-metro': [40, 20, (c, w, h, col, rnd, s) => {
      c.strokeStyle = s(col, -0.24); c.lineWidth = 0.7;
      for (let r = 0; r < 2; r++) for (let k = -1; k < 2; k++) { const x = k * 20 + r * 10; c.fillStyle = s(col, (rnd() - 0.5) * 0.05); c.fillRect(x, r * 10, 20, 10); c.strokeRect(x, r * 10, 20, 10); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(x + 1.5, r * 10 + 1.5, 17, 1); }
      for (let r = 0; r < 2; r++) { c.strokeRect(30 + r * 10, r * 10, 20, 10); }
    }],
  };

  /* ---------- zidovi prostorije ---------- */
  /* Svaki zid sobe dobija oznaku "ugao:redni broj": ugao normale (ka zidu) i redosled među
     paralelnim zidovima. Oznaka ostaje ista i kada se soba pomeri ili zid promeni debljinu. */
  function faceList(room) {
    const poly = room.poly, ccw = G.area(poly) > 0 ? 1 : -1;
    const edges = [];
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length], L = G.dist(a, b);
      if (L < 0.5) return;
      const n = { x: (b.y - a.y) / L * ccw, y: -(b.x - a.x) / L * ccw };
      const angle = ((Math.round(Math.atan2(n.y, n.x) * 12 / Math.PI) * 15) % 360 + 360) % 360;
      edges.push({ a, b, n, angle, length: L, offset: (a.x + b.x) / 2 * n.x + (a.y + b.y) / 2 * n.y });
    });
    const out = [];
    const angles = [...new Set(edges.map(e => e.angle))].sort((p, q) => p - q);
    for (const angle of angles) {
      const list = edges.filter(e => e.angle === angle).sort((p, q) => p.offset - q.offset);
      const groups = [];
      for (const e of list) {
        const g = groups[groups.length - 1];
        if (g && e.offset - g.last <= 22) { g.edges.push(e); g.last = e.offset; g.length += e.length; } else groups.push({ edges: [e], last: e.offset, length: e.length });
      }
      /* kratke stranice (špaletne, spojevi) ne računaju se kao poseban zid */
      groups.filter(g => g.length >= 25).forEach((g, rank) => out.push({ key: angle + ':' + rank, angle, edges: g.edges, length: g.length, offset: g.last }));
    }
    return out;
  }

  /* Oznaka zida sobe koji sadrži tačku `point` sa normalom `n` (od sobe ka zidu). */
  function faceAt(faces, point, n) {
    const angle = Math.atan2(n.y, n.x) * 180 / Math.PI;
    let best = null, bd = 30;
    for (const f of faces) {
      const turn = Math.abs(((f.angle - angle) % 360 + 540) % 360 - 180);
      if (turn > 10) continue;
      for (const e of f.edges) {
        const d = G.projectOnSegment(point, e.a, e.b).d;
        if (d < bd) { bd = d; best = f.key; }
      }
    }
    return best;
  }

  const DEFAULT_PAINT = '#f3f0e8';
  /* Obrada koja važi za zid: { f: vrsta, c: boja, h: do koje visine (0 = ceo zid), u: boja iznad } */
  function spec(meta, key) {
    const own = meta && key && meta.faces && meta.faces[key];
    if (own) return own;
    const f = meta && FINISHES[meta.wallFinish] ? meta.wallFinish : 'boja';
    return { f, c: (meta && meta.wallColor) || FINISHES[f].color, h: (meta && meta.finishH) || 0, u: (meta && meta.upperColor) || DEFAULT_PAINT };
  }
  const decorated = meta => !!(meta && (meta.wallColor || (meta.wallFinish && meta.wallFinish !== 'boja') || (meta.faces && Object.keys(meta.faces).length)));

  /* Cela soba: briše posebne izbore po zidovima. */
  function setRoom(meta, s) {
    meta.wallFinish = s.f; meta.wallColor = s.c; meta.finishH = s.h || 0; meta.upperColor = s.u || DEFAULT_PAINT;
    delete meta.faces;
  }
  function setFace(meta, key, s) {
    meta.faces = Object.assign({}, meta.faces);
    if (s) meta.faces[key] = { f: s.f, c: s.c, h: s.h || 0, u: s.u || DEFAULT_PAINT };
    else delete meta.faces[key];
    if (!Object.keys(meta.faces).length) delete meta.faces;
  }
  /* Pri rotaciji sobe za 90° oznake zidova se okreću sa njom. */
  function rotate(meta, deg) {
    if (!meta.faces) return;
    meta.faces = Object.fromEntries(Object.entries(meta.faces).map(([key, v]) => {
      const [a, rank] = key.split(':');
      return [((+a + deg) % 360 + 360) % 360 + ':' + rank, v];
    }));
  }

  const isColor = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  function cleanSpec(raw) {
    if (!raw || !FINISHES[raw.f]) return null;
    return { f: raw.f, c: isColor(raw.c) ? raw.c : FINISHES[raw.f].color, h: Math.max(0, Math.min(500, +raw.h || 0)), u: isColor(raw.u) ? raw.u : DEFAULT_PAINT };
  }
  /* Prenosi ukrase sobe iz učitanog fajla. */
  function sanitizeRoom(raw, out) {
    if (FINISHES[raw.wallFinish] && raw.wallFinish !== 'boja') out.wallFinish = raw.wallFinish;
    if (+raw.finishH > 0) out.finishH = Math.min(500, +raw.finishH);
    if (isColor(raw.upperColor)) out.upperColor = raw.upperColor;
    if (isColor(raw.ceil)) out.ceil = raw.ceil;
    if ([45, 90, 135].includes(+raw.floorRot)) out.floorRot = +raw.floorRot;
    if (raw.faces && typeof raw.faces === 'object') {
      const faces = {};
      for (const [key, v] of Object.entries(raw.faces).slice(0, 200)) {
        const s = /^\d{1,3}:\d{1,2}$/.test(key) && cleanSpec(v);
        if (s) faces[key] = s;
      }
      if (Object.keys(faces).length) out.faces = faces;
    }
  }

  /* Naziv zida po strani sveta: "Zid ka severu 2". */
  const TOWARD = ['severu', 'severoistoku', 'istoku', 'jugoistoku', 'jugu', 'jugozapadu', 'zapadu', 'severozapadu'];
  function faceName(faces, face, north) {
    const dir = f => Math.round((((f.angle + 90 - north) % 360 + 360) % 360) / 45) % 8;
    const same = faces.filter(f => dir(f) === dir(face));
    return 'Zid ka ' + TOWARD[dir(face)] + (same.length > 1 ? ' ' + (same.indexOf(face) + 1) : '');
  }

  /* Šara kao pozadina dugmeta; cm: koliko centimetara staje u širinu dugmeta. */
  const urls = new Map();
  function swatch(kind, color, px = 34, cm = 70) {
    if (!kind || kind === 'plain') return 'background:' + color;
    const key = kind + color;
    const tile = PD.tile(kind, color);
    let url = urls.get(key);
    if (!url) { url = tile.toDataURL(); urls.set(key, url); }
    return `background:${color} url(${url});background-size:${Math.round(tile.width / 2 * px / cm)}px auto`;
  }

  PD.decor = { FINISHES, PALETTE, DEFAULT_PAINT, FLOOR_GROUPS: [DRVO, PLOC, KAMEN, MEKO], faceList, faceAt, faceName, spec, decorated, setRoom, setFace, rotate, sanitizeRoom, cleanSpec, swatch };
})();
