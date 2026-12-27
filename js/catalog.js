/* Katalog: nameštaj, elementi dvorišta, podovi, površine, stilovi.
   Ovde najlakše dodaješ nove elemente - dodaj red u PD.ITEMS. */
window.PD = window.PD || {};

(function () {
  function shade(hex, amt) {
    const n = parseInt(String(hex).slice(1), 16);
    const f = v => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
    return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join('');
  }
  PD.shade = shade;

  /* ---------- pomoćno crtanje ---------- */
  function box(c, x, y, w, h, fill, r) {
    r = Math.max(0, Math.min(r || 0, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    c.stroke();
  }
  function oval(c, x, y, rx, ry, fill) {
    c.beginPath();
    c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
    if (fill) { c.fillStyle = fill; c.fill(); }
    c.stroke();
  }
  function line(c, x1, y1, x2, y2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }

  /* Svaki crtač dobija (ctx, širina, dubina, boja). Centar je (0,0), "leđa" su gore. */
  const D = {
    rect(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 3); },
    cabinet(c, w, h, col) {
      box(c, -w / 2, -h / 2, w, h, col, 2);
      line(c, -w / 2, h / 2 - 4, w / 2, h / 2 - 4);
      const n = Math.max(1, Math.round(w / 55));
      for (let i = 1; i < n; i++) line(c, -w / 2 + w * i / n, -h / 2, -w / 2 + w * i / n, h / 2 - 4);
    },
    wardrobe(c, w, h, col) {
      box(c, -w / 2, -h / 2, w, h, col, 2);
      const n = Math.max(1, Math.round(w / 55));
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + w * i / n;
        if (i) line(c, x, -h / 2, x, h / 2);
        line(c, x + 4, -h / 2 + 4, x + w / n - 4, h / 2 - 4);
      }
    },
    sofa(c, w, h, col) {
      const arm = Math.min(18, w * 0.18), back = Math.min(22, h * 0.28);
      box(c, -w / 2, -h / 2, w, h, shade(col, -0.12), 12);
      const inner = w - arm * 2, n = Math.max(1, Math.round(inner / 70));
      for (let i = 0; i < n; i++) box(c, -w / 2 + arm + inner * i / n, -h / 2 + back, inner / n, h - back - 3, shade(col, 0.12), 7);
      box(c, -w / 2, -h / 2 + 6, arm, h - 6, col, 7);
      box(c, w / 2 - arm, -h / 2 + 6, arm, h - 6, col, 7);
    },
    corner(c, w, h, col) {
      const d = Math.min(95, h * 0.6, w * 0.5), back = 20;
      c.beginPath();
      c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2, -h / 2); c.lineTo(w / 2, -h / 2 + d);
      c.lineTo(-w / 2 + d, -h / 2 + d); c.lineTo(-w / 2 + d, h / 2); c.lineTo(-w / 2, h / 2); c.closePath();
      c.fillStyle = col; c.fill(); c.stroke();
      line(c, -w / 2 + back, -h / 2 + back, w / 2 - 4, -h / 2 + back);
      line(c, -w / 2 + back, -h / 2 + back, -w / 2 + back, h / 2 - 4);
      for (let x = -w / 2 + d; x < w / 2 - 30; x += 75) line(c, x, -h / 2 + back, x, -h / 2 + d);
      for (let y = -h / 2 + d; y < h / 2 - 30; y += 75) line(c, -w / 2 + back, y, -w / 2 + d, y);
    },
    chair(c, w, h, col) {
      box(c, -w / 2, -h / 2 + h * 0.15, w, h * 0.85, col, 8);
      box(c, -w / 2, -h / 2, w, h * 0.2, shade(col, -0.2), 5);
    },
    office(c, w, h, col) {
      oval(c, 0, h * 0.05, w * 0.42, h * 0.42, col);
      box(c, -w * 0.4, -h / 2, w * 0.8, h * 0.22, shade(col, -0.25), 6);
    },
    table(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 5); box(c, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, null, 3); },
    roundTable(c, w, h, col) { oval(c, 0, 0, w / 2, h / 2, col); oval(c, 0, 0, w / 2 - 5, h / 2 - 5); },
    dining(c, w, h, col, def) {
      const n = (def.seats || 4) / 2; /* stolica po dužoj strani */
      const chair = shade(col, -0.25);
      const tw = w, th = h - 60;
      for (let i = 0; i < n; i++) {
        const x = -tw / 2 + tw * (i + 0.5) / n;
        const cw = Math.min(44, tw / n - 6);
        box(c, x - cw / 2, -h / 2, cw, 42, chair, 8);
        box(c, x - cw / 2, h / 2 - 42, cw, 42, chair, 8);
      }
      box(c, -tw / 2, -th / 2, tw, th, col, 5);
    },
    roundDining(c, w, h, col) {
      const r = Math.min(w, h) / 2;
      for (let i = 0; i < 4; i++) {
        c.save(); c.rotate(i * Math.PI / 2);
        box(c, -21, -r, 42, 40, shade(col, -0.25), 9);
        c.restore();
      }
      oval(c, 0, 0, r * 0.66, r * 0.66, col);
    },
    bed(c, w, h, col) {
      box(c, -w / 2, -h / 2, w, h, '#f7f4ee', 5);
      box(c, -w / 2, -h / 2, w, 10, shade(col, -0.35), 2);
      const n = w > 120 ? 2 : 1, pw = (w - 10 * (n + 1)) / n;
      for (let i = 0; i < n; i++) box(c, -w / 2 + 10 + i * (pw + 10), -h / 2 + 18, pw, Math.min(38, h * 0.2), '#ffffff', 10);
      box(c, -w / 2 + 2, -h / 2 + h * 0.34, w - 4, h * 0.66 - 3, col, 6);
      line(c, -w / 2 + 2, -h / 2 + h * 0.44, w / 2 - 2, -h / 2 + h * 0.44);
    },
    tv(c, w, h, col) {
      box(c, -w / 2, -h / 2, w, h, col, 2);
      box(c, -w * 0.36, -h / 2 + 6, w * 0.72, 7, '#22262b', 1);
    },
    shelf(c, w, h, col) {
      box(c, -w / 2, -h / 2, w, h, col, 1);
      for (let x = -w / 2 + 8, i = 0; x < w / 2 - 6; x += 9, i++) line(c, x, -h / 2 + 3, x + (i % 4 === 3 ? 5 : 0), h / 2 - 3);
    },
    rug(c, w, h, col) {
      box(c, -w / 2, -h / 2, w, h, col, 4);
      box(c, -w / 2 + 10, -h / 2 + 10, w - 20, h - 20, null, 3);
      box(c, -w / 2 + 18, -h / 2 + 18, w - 36, h - 36, shade(col, 0.2), 2);
    },
    roundRug(c, w, h, col) { oval(c, 0, 0, w / 2, h / 2, col); oval(c, 0, 0, w / 2 - 12, h / 2 - 12, shade(col, 0.2)); },
    pot(c, w, h, col) {
      oval(c, 0, 0, w / 2, h / 2, '#b9795a');
      for (let i = 0; i < 7; i++) {
        c.save(); c.rotate(i * Math.PI * 2 / 7);
        oval(c, 0, -h * 0.25, w * 0.13, h * 0.27, i % 2 ? col : shade(col, 0.18));
        c.restore();
      }
    },
    lamp(c, w, h, col) { oval(c, 0, 0, w / 2, h / 2, col); line(c, -w / 2, 0, w / 2, 0); line(c, 0, -h / 2, 0, h / 2); },
    counter(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 1); line(c, -w / 2, h / 2 - 5, w / 2, h / 2 - 5); },
    sink(c, w, h, col) {
      D.counter(c, w, h, col);
      const n = w >= 100 ? 2 : 1, bw = Math.min(42, (w - 14) / n - 4);
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * (bw + 6);
        box(c, x - bw / 2, -h * 0.25, bw, h * 0.55, '#d5dde2', 8);
        oval(c, x, 0, 3, 3);
      }
      line(c, 0, -h / 2 + 5, 0, -h * 0.18);
    },
    stove(c, w, h, col) {
      box(c, -w / 2, -h / 2, w, h, col, 2);
      for (const [x, y, r] of [[-1, -1, 0.15], [1, -1, 0.11], [-1, 1, 0.11], [1, 1, 0.15]]) {
        oval(c, x * w * 0.22, y * h * 0.2, w * r, w * r, '#3a3f45');
        oval(c, x * w * 0.22, y * h * 0.2, w * r * 0.5, w * r * 0.5);
      }
    },
    fridge(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 4); line(c, -w / 2, h / 2 - 8, w / 2, h / 2 - 8); line(c, w * 0.3, h / 2 - 6, w * 0.3, h / 2 - 2); },
    washer(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 3); oval(c, 0, h * 0.08, w * 0.3, w * 0.3, '#cfe0ea'); line(c, -w / 2, -h / 2 + 10, w / 2, -h / 2 + 10); },
    bath(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 6); box(c, -w / 2 + 7, -h / 2 + 7, w - 14, h - 14, '#d9eef7', Math.min(w, h) * 0.3); oval(c, w / 2 - 20, 0, 3, 3); },
    shower(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 4); line(c, -w / 2, -h / 2, w / 2, h / 2); line(c, w / 2, -h / 2, -w / 2, h / 2); oval(c, 0, 0, 5, 5, '#fff'); },
    toilet(c, w, h, col) { box(c, -w / 2, -h / 2, w, h * 0.28, col, 3); oval(c, 0, h * 0.14, w * 0.4, h * 0.34, col); oval(c, 0, h * 0.14, w * 0.27, h * 0.24, '#d9eef7'); },
    basin(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 4); oval(c, 0, h * 0.06, w * 0.32, h * 0.3, '#d9eef7'); line(c, 0, -h / 2 + 3, 0, -h * 0.18); },
    boiler(c, w, h, col) { oval(c, 0, 0, w / 2, h / 2, col); oval(c, 0, 0, w / 6, h / 6); },
    desk(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 3); box(c, -26, -h / 2 + 8, 52, 7, '#22262b', 1); box(c, -22, -h / 2 + 28, 44, 15, '#e9ecef', 2); },
    piano(c, w, h, col) {
      box(c, -w / 2, -h / 2, w, h, col, 3);
      box(c, -w / 2 + 6, h / 2 - 18, w - 12, 15, '#ffffff', 1);
      for (let x = -w / 2 + 12; x < w / 2 - 8; x += 7) line(c, x, h / 2 - 18, x, h / 2 - 8);
    },
    stairs(c, w, h, col) {
      box(c, -w / 2, -h / 2, w, h, col, 0);
      for (let y = -h / 2 + 28; y < h / 2 - 5; y += 28) line(c, -w / 2, y, w / 2, y);
      line(c, 0, h / 2 - 8, 0, -h / 2 + 10);
      line(c, -9, -h / 2 + 24, 0, -h / 2 + 10); line(c, 9, -h / 2 + 24, 0, -h / 2 + 10);
    },
    spiral(c, w, h, col) {
      oval(c, 0, 0, w / 2, h / 2, col);
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; line(c, 0, 0, Math.cos(a) * w / 2, Math.sin(a) * h / 2); }
      oval(c, 0, 0, w * 0.08, h * 0.08, '#777');
    },
    fireplace(c, w, h, col) {
      box(c, -w / 2, -h / 2, w, h, col, 2); box(c, -w * 0.3, -h * 0.2, w * 0.6, h * 0.6, '#3a2c28', 2);
      c.beginPath(); c.moveTo(-12, h * 0.3); c.quadraticCurveTo(-8, -h * 0.1, 0, 0); c.quadraticCurveTo(9, -h * 0.15, 12, h * 0.3); c.closePath();
      c.fillStyle = '#f2872f'; c.fill();
    },
    radiator(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 2); for (let x = -w / 2 + 8; x < w / 2 - 3; x += 8) line(c, x, -h / 2, x, h / 2); },
    /* dvorište */
    tree(c, w, h, col) {
      c.save(); c.globalAlpha *= 0.9;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        oval(c, Math.cos(a) * w * 0.27, Math.sin(a) * h * 0.27, w * 0.23, h * 0.23, i % 2 ? col : shade(col, 0.12));
      }
      oval(c, 0, 0, w * 0.32, h * 0.32, shade(col, 0.2));
      c.restore();
      oval(c, 0, 0, w * 0.05, h * 0.05, '#6d4a2f');
    },
    pine(c, w, h, col) {
      for (let k = 0; k < 3; k++) {
        const r = 0.5 - k * 0.15;
        c.beginPath();
        for (let i = 0; i < 20; i++) {
          const a = i * Math.PI / 10, q = i % 2 ? r * 0.65 : r;
          c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * w * q, Math.sin(a) * h * q);
        }
        c.closePath(); c.fillStyle = shade(col, k * 0.14); c.fill(); c.stroke();
      }
    },
    fruit(c, w, h, col) {
      D.tree(c, w, h, col);
      for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.12 + (i % 4) * 0.08; oval(c, Math.cos(a) * w * r, Math.sin(a) * h * r, w * 0.035, h * 0.035, '#d8423a'); }
    },
    bush(c, w, h, col) { for (const [x, y, r] of [[-0.2, 0.05, 0.3], [0.2, 0.08, 0.28], [0, -0.17, 0.32], [0, 0.18, 0.3]]) oval(c, x * w, y * h, r * w, r * h, shade(col, y < 0 ? 0.15 : 0)); },
    hedge(c, w, h, col) {
      box(c, -w / 2, -h / 2, w, h, col, h / 2);
      for (let x = -w / 2 + h / 2; x < w / 2 - h / 3; x += h * 0.55) oval(c, x, 0, h * 0.28, h * 0.28, shade(col, 0.15));
    },
    flowers(c, w, h, col) {
      box(c, -w / 2, -h / 2, w, h, '#8b6246', 8);
      const cols = [col, '#f3c93f', '#ffffff', '#9b6fd0'];
      let i = 0;
      for (let y = -h / 2 + 14; y < h / 2 - 6; y += 20) for (let x = -w / 2 + 14; x < w / 2 - 6; x += 20, i++) oval(c, x + (i % 3) * 2, y, 7, 7, cols[i % 4]);
    },
    garden(c, w, h, col) { D.roundDining(c, w, h, col); oval(c, 0, 0, 4, 4, '#666'); },
    lounger(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, '#d9c3a0', 8); box(c, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, col, 8); line(c, -w / 2 + 5, -h / 2 + h * 0.3, w / 2 - 5, -h / 2 + h * 0.3); },
    umbrella(c, w, h, col) {
      for (let i = 0; i < 8; i++) {
        c.beginPath(); c.moveTo(0, 0);
        c.lineTo(Math.cos(i * Math.PI / 4) * w / 2, Math.sin(i * Math.PI / 4) * h / 2);
        c.lineTo(Math.cos((i + 1) * Math.PI / 4) * w / 2, Math.sin((i + 1) * Math.PI / 4) * h / 2);
        c.closePath(); c.fillStyle = i % 2 ? col : '#ffffff'; c.fill(); c.stroke();
      }
      oval(c, 0, 0, 5, 5, '#777');
    },
    grill(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 6); for (let x = -w * 0.32; x <= w * 0.33; x += 9) line(c, x, -h * 0.3, x, h * 0.3); },
    bench(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 3); line(c, -w / 2, -h / 6, w / 2, -h / 6); line(c, -w / 2, h / 6, w / 2, h / 6); },
    swing(c, w, h, col) {
      line(c, -w / 2, -h / 2, -w / 2, h / 2); line(c, w / 2, -h / 2, w / 2, h / 2); box(c, -w / 2, -4, w, 8, '#8a6a4a', 2);
      for (const x of [-w / 4, w / 4]) box(c, x - 22, -14, 44, 28, col, 4);
    },
    trampoline(c, w, h, col) { oval(c, 0, 0, w / 2, h / 2, col); oval(c, 0, 0, w * 0.4, h * 0.4, '#3d434a'); },
    pool(c, w, h, col) { oval(c, 0, 0, w / 2, h / 2, '#e8eef2'); oval(c, 0, 0, w / 2 - 14, h / 2 - 14, col); oval(c, -w * 0.12, -h * 0.1, w * 0.15, h * 0.08); },
    rectPool(c, w, h, col) {
      box(c, -w / 2, -h / 2, w, h, '#e6e1d5', 16); box(c, -w / 2 + 22, -h / 2 + 22, w - 44, h - 44, col, 12);
      for (let y = -h / 2 + 34; y <= -h / 2 + 70; y += 18) line(c, w / 2 - 70, y, w / 2 - 34, y);
    },
    car(c, w, h, col) {
      for (const x of [-1, 1]) for (const y of [-0.62, 0.62]) box(c, x * w * 0.5 - 11, y * h / 2 - 30, 22, 60, '#222', 7);
      box(c, -w / 2 + 4, -h / 2, w - 8, h, col, w * 0.3);
      box(c, -w * 0.34, -h * 0.24, w * 0.68, h * 0.52, '#bcd6e8', 20);
      box(c, -w * 0.31, -h * 0.08, w * 0.62, h * 0.28, shade(col, 0.1), 12);
    },
    bike(c, w, h, col) { box(c, -5, -h / 2, 10, h * 0.3, '#333', 5); box(c, -5, h * 0.2, 10, h * 0.3, '#333', 5); box(c, -4, -h * 0.28, 8, h * 0.56, col, 3); line(c, -w / 2, -h * 0.24, w / 2, -h * 0.24); },
    building(c, w, h, col) {
      box(c, -w / 2, -h / 2, w, h, col, 2);
      line(c, -w / 2, -h / 2, 0, -h * 0.12); line(c, w / 2, -h / 2, 0, -h * 0.12); line(c, -w / 2, h / 2, 0, h * 0.12); line(c, w / 2, h / 2, 0, h * 0.12); line(c, 0, -h * 0.12, 0, h * 0.12);
    },
    pergola(c, w, h, col) {
      c.save(); c.globalAlpha *= 0.75;
      for (let x = -w / 2; x <= w / 2 - 12; x += 38) box(c, x, -h / 2, 12, h, col, 1);
      box(c, -w / 2, -h / 2, w, 10, shade(col, -0.2), 1); box(c, -w / 2, h / 2 - 10, w, 10, shade(col, -0.2), 1);
      c.restore();
    },
    doghouse(c, w, h, col) { D.building(c, w, h, col); oval(c, 0, h / 2 - 12, 10, 8, '#332a25'); },
    fountain(c, w, h, col) { oval(c, 0, 0, w / 2, h / 2, '#b8b4ac'); oval(c, 0, 0, w * 0.38, h * 0.38, col); oval(c, 0, 0, w * 0.14, h * 0.14, '#b8b4ac'); },
    greenhouse(c, w, h, col) { c.save(); c.globalAlpha *= 0.8; box(c, -w / 2, -h / 2, w, h, col, 2); for (let y = -h / 2 + 50; y < h / 2; y += 50) line(c, -w / 2, y, w / 2, y); line(c, 0, -h / 2, 0, h / 2); c.restore(); },
    fence(c, w, h, col) { box(c, -w / 2, -h / 4, w, h / 2, col, 1); for (let x = -w / 2; x <= w / 2; x += 50) box(c, Math.min(x, w / 2 - h), -h / 2, h, h, shade(col, -0.2), 1); },
    gate(c, w, h, col) { box(c, -w / 2, -h / 2, h, h, '#666', 1); box(c, w / 2 - h, -h / 2, h, h, '#666', 1); c.save(); c.setLineDash([10, 6]); line(c, -w / 2 + h, 0, w / 2 - h, 0); c.restore(); box(c, -w / 2 + h, -3, w - 2 * h, 6, col, 1); },
  };

  Object.assign(D, {
    bunk(c, w, h, col) { D.bed(c, w, h, col); for (let y = h / 2 - 90; y < h / 2 - 5; y += 22) line(c, w / 2 - 28, y, w / 2, y); line(c, w / 2 - 28, h / 2 - 90, w / 2 - 28, h / 2); },
    mirror(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 2); box(c, -w / 2 + 4, -h / 2 + 2, w - 8, Math.max(2, h - 4), '#cfe6f0', 1); },
    walltv(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, '#22262b', 1); },
    hood(c, w, h, col) { c.save(); c.setLineDash([6, 4]); box(c, -w / 2, -h / 2, w, h, null, 3); line(c, -w / 2, -h / 2, w / 2, h / 2); c.restore(); },
    ac(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 8); for (let x = -w / 2 + 12; x < w / 2 - 8; x += 12) line(c, x, h * 0.1, x, h / 2 - 3); },
    wallcab(c, w, h, col) { c.save(); c.globalAlpha *= 0.65; box(c, -w / 2, -h / 2, w, h, col, 2); c.setLineDash([6, 4]); line(c, -w / 2, -h / 2, w / 2, h / 2); line(c, w / 2, -h / 2, -w / 2, h / 2); c.restore(); },
    billiard(c, w, h, col) {
      box(c, -w / 2, -h / 2, w, h, '#7a4d30', 10); box(c, -w / 2 + 12, -h / 2 + 12, w - 24, h - 24, col, 4);
      for (const x of [-1, 0, 1]) for (const y of [-1, 1]) oval(c, x * (w / 2 - 13), y * (h / 2 - 13), 7, 7, '#1d2022');
      oval(c, -w * 0.2, 0, 4, 4, '#fff'); oval(c, w * 0.2, 3, 4, 4, '#c43b30');
    },
    pingpong(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 2); line(c, -w / 2 + 4, 0, w / 2 - 4, 0); c.save(); c.strokeStyle = '#fff'; line(c, 0, -h / 2 + 3, 0, h / 2 - 3); c.restore(); box(c, -w / 2 - 6, -3, w + 12, 6, '#e8e8e8', 1); },
    treadmill(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 8); box(c, -w * 0.32, -h * 0.2, w * 0.64, h * 0.66, '#2b2f33', 4); box(c, -w * 0.4, -h / 2 + 6, w * 0.8, 16, '#555c63', 4); },
    stool(c, w, h, col) { oval(c, 0, 0, w / 2, h / 2, col); oval(c, 0, 0, w / 3, h / 3); },
    palm(c, w, h, col) {
      for (let i = 0; i < 7; i++) { c.save(); c.rotate(i * Math.PI * 2 / 7); oval(c, 0, -h * 0.27, w * 0.09, h * 0.25, i % 2 ? col : shade(col, 0.15)); line(c, 0, -h * 0.05, 0, -h * 0.5); c.restore(); }
      oval(c, 0, 0, w * 0.08, h * 0.08, '#8a6540');
    },
    firepit(c, w, h, col) { oval(c, 0, 0, w / 2, h / 2, col); oval(c, 0, 0, w * 0.32, h * 0.32, '#2e2623'); oval(c, 0, 0, w * 0.17, h * 0.17, '#f2872f'); oval(c, 0, 0, w * 0.08, h * 0.08, '#f8d24a'); },
    slide(c, w, h, col) { box(c, -w / 2, -h / 2, w, h * 0.25, '#b58a5c', 3); box(c, -w * 0.32, -h * 0.25, w * 0.64, h * 0.75, col, 14); line(c, -w * 0.18, -h * 0.25, -w * 0.18, h / 2 - 8); line(c, w * 0.18, -h * 0.25, w * 0.18, h / 2 - 8); },
    sandbox(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, '#b58a5c', 4); box(c, -w / 2 + 12, -h / 2 + 12, w - 24, h - 24, col, 4); oval(c, -w * 0.15, h * 0.1, 12, 9, '#d8423a'); oval(c, w * 0.2, -h * 0.15, 9, 9, '#3f78b5'); },
    gazebo(c, w, h, col) {
      c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * w / 2, Math.sin(a) * h / 2); } c.closePath(); c.fillStyle = col; c.fill(); c.stroke();
      for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4; line(c, 0, 0, Math.cos(a) * w / 2, Math.sin(a) * h / 2); }
    },
    well(c, w, h, col) { oval(c, 0, 0, w / 2, h / 2, col); oval(c, 0, 0, w * 0.32, h * 0.32, '#35546b'); box(c, -w / 2, -4, w, 8, '#8a6540', 2); },
    postlamp(c, w, h, col) { oval(c, 0, 0, w / 2, h / 2, '#f7e29a'); oval(c, 0, 0, w / 5, h / 5, col); },
    bins(c, w, h, col) { const s = w / 3; [col, '#3f78b5', '#e0b23c'].forEach((cl, i) => box(c, -w / 2 + i * s + 3, -h / 2, s - 6, h, cl, 6)); },
    solar(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 2); c.save(); c.strokeStyle = '#a9c4e0'; for (let x = -w / 2 + w / 6; x < w / 2 - 2; x += w / 6) line(c, x, -h / 2, x, h / 2); line(c, -w / 2, 0, w / 2, 0); c.restore(); },
    rocks(c, w, h, col) { for (const [x, y, rx, ry, k] of [[-0.18, 0.05, 0.3, 0.32, 0], [0.22, -0.1, 0.25, 0.22, 0.15], [0.15, 0.22, 0.2, 0.18, -0.12]]) oval(c, x * w, y * h, rx * w, ry * h, shade(col, k)); },
  });

  Object.assign(D, {
    picture(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 1); box(c, -w / 2 + 3, -h / 2 + 1, w - 6, Math.max(1.5, h - 2), '#e9d9b6', 0); },
    clock(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 2); line(c, 0, -h / 2, 0, h / 2); },
    wallshelf(c, w, h, col) { c.save(); c.globalAlpha *= 0.8; box(c, -w / 2, -h / 2, w, h, col, 1); for (let x = -w / 2 + 10; x < w / 2 - 6; x += 14) line(c, x, -h / 2 + 3, x, h / 2 - 3); c.restore(); },
    sconce(c, w, h, col) { box(c, -w / 4, -h / 2, w / 2, h * 0.3, col, 1); oval(c, 0, h * 0.12, w / 2, h * 0.36, '#fbeaa6'); },
    curtain(c, w, h, col) { c.beginPath(); c.moveTo(-w / 2, 0); for (let x = -w / 2, i = 0; x < w / 2 - 1; x += 12, i++) c.quadraticCurveTo(x + 6, i % 2 ? h / 2 : -h / 2, Math.min(w / 2, x + 12), 0); c.save(); c.strokeStyle = col; c.lineWidth = h * 0.4; c.stroke(); c.restore(); c.stroke(); },
    ceillamp(c, w, h, col) {
      c.save(); c.globalAlpha *= 0.75; oval(c, 0, 0, w / 2, h / 2, '#fdf0b8'); oval(c, 0, 0, w * 0.2, h * 0.2, col); c.restore();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; line(c, Math.cos(a) * w * 0.28, Math.sin(a) * h * 0.28, Math.cos(a) * w * 0.46, Math.sin(a) * h * 0.46); }
    },
    ceilfan(c, w, h, col) { c.save(); c.globalAlpha *= 0.7; for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2 + 0.4); box(c, w * 0.1, -h * 0.07, w * 0.4, h * 0.14, col, h * 0.06); c.restore(); } oval(c, 0, 0, w * 0.13, h * 0.13, '#fdf0b8'); c.restore(); },
    screen(c, w, h, col) { const k = w / 3; for (let i = 0; i < 3; i++) { c.save(); c.translate(-w / 2 + k * i + k / 2, 0); c.rotate((i % 2 ? -1 : 1) * 0.35); box(c, -k / 2, -3, k, 6, col, 1); c.restore(); } },
    aquarium(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, '#5d4632', 3); box(c, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, col, 3); for (const [x, y] of [[-0.2, -0.1], [0.15, 0.12], [0.28, -0.14]]) oval(c, x * w, y * h, 6, 3, '#f08a2c'); },
    vase(c, w, h, col) { oval(c, 0, 0, w / 2, h / 2, col); oval(c, 0, 0, w * 0.25, h * 0.25, '#5c8a5a'); },
    cornercounter(c, w, h, col) { const d = Math.min(60, w * 0.7, h * 0.7); c.beginPath(); c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2, -h / 2); c.lineTo(w / 2, -h / 2 + d); c.lineTo(-w / 2 + d, h / 2); c.lineTo(-w / 2, h / 2); c.closePath(); c.fillStyle = col; c.fill(); c.stroke(); },
    cornerdesk(c, w, h, col) { const d = Math.min(70, w * 0.5, h * 0.5); box(c, -w / 2, -h / 2, w, d, col, 3); box(c, -w / 2, -h / 2 + d, d, h - d, col, 3); box(c, -w / 2 + w * 0.2, -h / 2 + 8, 55, 14, '#2c3136', 2); },
    sauna(c, w, h, col) { box(c, -w / 2, -h / 2, w, h, col, 4); box(c, -w / 2 + 8, -h / 2 + 8, w - 16, h * 0.36, shade(col, -0.2), 3); box(c, -w / 2 + 8, h * 0.05, w * 0.34, h * 0.36, shade(col, -0.2), 3); oval(c, w * 0.3, h * 0.28, 14, 14, '#6a6f74'); },
  });

  /* [id, naziv, kategorija, širina, dubina, boja, crtač, dodatno] - mere u cm */
  const RAW = [
    ['trosed', 'Trosed', 'Dnevna soba', 220, 90, '#8fa6b8', 'sofa', { wall: true }],
    ['dvosed', 'Dvosed', 'Dnevna soba', 160, 90, '#8fa6b8', 'sofa', { wall: true }],
    ['ugaona', 'Ugaona garnitura', 'Dnevna soba', 270, 180, '#a7a29a', 'corner', { wall: true }],
    ['fotelja', 'Fotelja', 'Dnevna soba', 85, 85, '#c98f6b', 'sofa', {}],
    ['klubsto', 'Klub sto', 'Dnevna soba', 110, 60, '#c9a273', 'table', {}],
    ['tvkomoda', 'TV komoda', 'Dnevna soba', 180, 42, '#b98d62', 'tv', { wall: true }],
    ['regal', 'Polica / regal', 'Dnevna soba', 120, 35, '#c9a273', 'shelf', { wall: true }],
    ['kamin', 'Kamin', 'Dnevna soba', 120, 50, '#b9aea3', 'fireplace', { wall: true }],
    ['tepih', 'Tepih', 'Dnevna soba', 230, 160, '#cdb9a0', 'rug', { layer: 0 }],
    ['tepihkrug', 'Okrugli tepih', 'Dnevna soba', 160, 160, '#b7c4b0', 'roundRug', { layer: 0 }],
    ['biljka', 'Sobna biljka', 'Dnevna soba', 45, 45, '#4f8a55', 'pot', {}],
    ['lampa', 'Podna lampa', 'Dnevna soba', 38, 38, '#f4dc8e', 'lamp', {}],

    ['bracni', 'Bračni krevet', 'Spavaća soba', 170, 210, '#8c9fbf', 'bed', { wall: true }],
    ['krevet', 'Krevet za jednu osobu', 'Spavaća soba', 95, 205, '#9cb9a8', 'bed', { wall: true }],
    ['krevetac', 'Dečji krevetac', 'Spavaća soba', 70, 130, '#e7b7b0', 'bed', { wall: true }],
    ['nocni', 'Noćni stočić', 'Spavaća soba', 45, 40, '#c9a273', 'rect', { wall: true }],
    ['ormar', 'Ormar', 'Spavaća soba', 180, 60, '#d6bd97', 'wardrobe', { wall: true }],
    ['komoda', 'Komoda', 'Spavaća soba', 120, 45, '#c9a273', 'cabinet', { wall: true }],
    ['toaletni', 'Toaletni sto', 'Spavaća soba', 100, 45, '#e3d3bd', 'cabinet', { wall: true }],

    ['element', 'Radni element', 'Kuhinja i trpezarija', 60, 60, '#e8e2d6', 'counter', { wall: true }],
    ['sudopera', 'Sudopera', 'Kuhinja i trpezarija', 100, 60, '#e8e2d6', 'sink', { wall: true }],
    ['sporet', 'Šporet', 'Kuhinja i trpezarija', 60, 60, '#d3d7da', 'stove', { wall: true }],
    ['frizider', 'Frižider', 'Kuhinja i trpezarija', 60, 65, '#dfe4e8', 'fridge', { wall: true }],
    ['sudomasina', 'Mašina za sudove', 'Kuhinja i trpezarija', 60, 60, '#d3d7da', 'counter', { wall: true }],
    ['ostrvo', 'Kuhinjsko ostrvo', 'Kuhinja i trpezarija', 180, 90, '#b9a88f', 'table', {}],
    ['sto4', 'Sto sa 4 stolice', 'Kuhinja i trpezarija', 120, 140, '#c9a273', 'dining', { seats: 4 }],
    ['sto6', 'Sto sa 6 stolica', 'Kuhinja i trpezarija', 180, 150, '#c9a273', 'dining', { seats: 6 }],
    ['stookrugli', 'Okrugli sto', 'Kuhinja i trpezarija', 170, 170, '#c9a273', 'roundDining', {}],
    ['stolica', 'Stolica', 'Kuhinja i trpezarija', 44, 46, '#a5805a', 'chair', {}],
    ['barska', 'Barska stolica', 'Kuhinja i trpezarija', 38, 38, '#6f7780', 'boiler', {}],

    ['kada', 'Kada', 'Kupatilo', 170, 75, '#ffffff', 'bath', { wall: true }],
    ['tus', 'Tuš kabina', 'Kupatilo', 90, 90, '#eaf4f8', 'shower', { wall: true }],
    ['wc', 'WC šolja', 'Kupatilo', 40, 65, '#ffffff', 'toilet', { wall: true }],
    ['lavabo', 'Lavabo', 'Kupatilo', 60, 48, '#ffffff', 'basin', { wall: true }],
    ['vesmasina', 'Veš mašina', 'Kupatilo', 60, 60, '#e9edf0', 'washer', { wall: true }],
    ['bojler', 'Bojler', 'Kupatilo', 45, 45, '#e9edf0', 'boiler', { wall: true }],

    ['radnisto', 'Radni sto', 'Rad i ostalo', 140, 70, '#c9a273', 'desk', { wall: true }],
    ['radnastolica', 'Radna stolica', 'Rad i ostalo', 60, 60, '#4d5663', 'office', {}],
    ['biblioteka', 'Biblioteka', 'Rad i ostalo', 90, 30, '#a5805a', 'shelf', { wall: true }],
    ['klavir', 'Pijanino', 'Rad i ostalo', 150, 65, '#3b3330', 'piano', { wall: true }],
    ['stepenice', 'Stepenice', 'Rad i ostalo', 100, 300, '#e5dccd', 'stairs', { wall: true }],
    ['spiralne', 'Spiralne stepenice', 'Rad i ostalo', 180, 180, '#e5dccd', 'spiral', {}],
    ['radijator', 'Radijator', 'Rad i ostalo', 100, 12, '#f0f0f0', 'radiator', { wall: true }],
    ['kutija', 'Slobodan element', 'Rad i ostalo', 100, 60, '#cfd4d9', 'rect', {}],

    ['drvo', 'Drvo', 'Biljke', 300, 300, '#5b8f45', 'tree', { out: true }],
    ['cetinar', 'Četinar', 'Biljke', 200, 200, '#2f6b4a', 'pine', { out: true }],
    ['vocka', 'Voćka', 'Biljke', 250, 250, '#6a9b45', 'fruit', { out: true }],
    ['zbun', 'Žbun', 'Biljke', 100, 100, '#4f8a4a', 'bush', { out: true }],
    ['zivaograda', 'Živa ograda', 'Biljke', 250, 60, '#3f7a42', 'hedge', { out: true }],
    ['cvece', 'Cvetna leja', 'Biljke', 200, 80, '#e2607a', 'flowers', { out: true, layer: 0 }],

    ['bastsito', 'Baštenski sto', 'Odmor u dvorištu', 200, 200, '#d7b98e', 'garden', { out: true }],
    ['lezaljka', 'Ležaljka', 'Odmor u dvorištu', 70, 190, '#6fb2c4', 'lounger', { out: true }],
    ['suncobran', 'Suncobran', 'Odmor u dvorištu', 260, 260, '#e47b52', 'umbrella', { out: true, layer: 2 }],
    ['rostilj', 'Roštilj', 'Odmor u dvorištu', 110, 60, '#5b6066', 'grill', { out: true }],
    ['klupa', 'Klupa', 'Odmor u dvorištu', 160, 55, '#a9794f', 'bench', { out: true }],
    ['ljuljaska', 'Ljuljaška', 'Odmor u dvorištu', 250, 140, '#e0563f', 'swing', { out: true }],
    ['trambolina', 'Trambolina', 'Odmor u dvorištu', 300, 300, '#3f78b5', 'trampoline', { out: true }],
    ['bazenokrugli', 'Montažni bazen', 'Odmor u dvorištu', 360, 360, '#6cc4e4', 'pool', { out: true }],
    ['bazen', 'Ukopani bazen', 'Odmor u dvorištu', 700, 350, '#55b8e0', 'rectPool', { out: true, layer: 0 }],

    ['auto', 'Automobil', 'Objekti i vozila', 185, 450, '#b8433c', 'car', { out: true }],
    ['bicikl', 'Bicikl', 'Objekti i vozila', 60, 175, '#2d7f8f', 'bike', { out: true }],
    ['garaza', 'Garaža', 'Objekti i vozila', 350, 600, '#c3bcb2', 'building', { out: true }],
    ['supa', 'Šupa / ostava', 'Objekti i vozila', 250, 200, '#b48a65', 'building', { out: true }],
    ['pergola', 'Pergola / nadstrešnica', 'Objekti i vozila', 400, 300, '#b98a5c', 'pergola', { out: true, layer: 2 }],
    ['staklenik', 'Staklenik', 'Objekti i vozila', 250, 300, '#cfeadd', 'greenhouse', { out: true }],
    ['kucicapas', 'Kućica za psa', 'Objekti i vozila', 90, 100, '#c9765a', 'doghouse', { out: true }],
    ['fontana', 'Fontana', 'Objekti i vozila', 150, 150, '#6cc4e4', 'fountain', { out: true }],
    ['ograda', 'Ograda', 'Objekti i vozila', 300, 14, '#8d7b68', 'fence', { out: true }],
    ['kapija', 'Kapija', 'Objekti i vozila', 350, 20, '#4a4f55', 'gate', { out: true }],

    ['tvzid', 'TV na zidu', 'Dnevna soba', 145, 10, '#22262b', 'walltv', { wall: true, layer: 2 }],
    ['vitrina', 'Vitrina', 'Dnevna soba', 90, 40, '#b98d62', 'cabinet', { wall: true }],
    ['okruglistolic', 'Okrugli stočić', 'Dnevna soba', 70, 70, '#c9a273', 'roundTable', {}],
    ['taburea', 'Tabure', 'Dnevna soba', 55, 55, '#c98f6b', 'stool', {}],
    ['klima', 'Klima uređaj', 'Dnevna soba', 90, 22, '#f4f6f7', 'ac', { wall: true, layer: 2 }],

    ['francuski', 'Francuski ležaj', 'Spavaća soba', 140, 205, '#c9a0a8', 'bed', { wall: true }],
    ['krevetsprat', 'Krevet na sprat', 'Spavaća soba', 100, 205, '#8fb0c9', 'bunk', { wall: true }],
    ['ogledalo', 'Ogledalo', 'Spavaća soba', 70, 10, '#b98d62', 'mirror', { wall: true }],

    ['ormarpredsoblje', 'Predsobni ormar', 'Hodnik', 120, 40, '#d6bd97', 'wardrobe', { wall: true }],
    ['cipelarnik', 'Cipelarnik', 'Hodnik', 100, 35, '#c9a273', 'cabinet', { wall: true }],
    ['klupahodnik', 'Klupa u hodniku', 'Hodnik', 100, 38, '#a5805a', 'bench', { wall: true }],
    ['civiluk', 'Čiviluk', 'Hodnik', 45, 45, '#6d5138', 'lamp', {}],

    ['visoki', 'Visoki element', 'Kuhinja i trpezarija', 60, 60, '#e8e2d6', 'cabinet', { wall: true }],
    ['viseci', 'Viseći element', 'Kuhinja i trpezarija', 80, 35, '#e8e2d6', 'wallcab', { wall: true, layer: 2 }],
    ['aspirator', 'Aspirator', 'Kuhinja i trpezarija', 60, 50, '#c9ced3', 'hood', { wall: true, layer: 2 }],
    ['sank', 'Šank', 'Kuhinja i trpezarija', 160, 45, '#b9a88f', 'table', {}],

    ['duplilavabo', 'Dupli lavabo', 'Kupatilo', 130, 50, '#ffffff', 'sink', { wall: true }],
    ['bide', 'Bide', 'Kupatilo', 40, 55, '#ffffff', 'basin', { wall: true }],
    ['susilica', 'Sušilica veša', 'Kupatilo', 60, 60, '#dde2e6', 'washer', { wall: true }],
    ['ogledalokup', 'Ogledalo sa ormarićem', 'Kupatilo', 80, 14, '#e9edf0', 'mirror', { wall: true, layer: 2 }],

    ['bilijar', 'Bilijar sto', 'Rad i ostalo', 240, 135, '#2f7d54', 'billiard', {}],
    ['stonitenis', 'Sto za stoni tenis', 'Rad i ostalo', 152, 274, '#2b6f8f', 'pingpong', {}],
    ['traka', 'Traka za trčanje', 'Rad i ostalo', 80, 180, '#8a9299', 'treadmill', { wall: true }],

    ['palma', 'Palma', 'Biljke', 260, 260, '#4e9447', 'palm', { out: true }],
    ['lavanda', 'Lavanda', 'Biljke', 160, 60, '#8e6cc4', 'flowers', { out: true, layer: 0 }],
    ['saksija', 'Saksija', 'Biljke', 60, 60, '#4f8a55', 'pot', { out: true }],
    ['kamenje', 'Ukrasno kamenje', 'Biljke', 120, 90, '#a9a59c', 'rocks', { out: true }],

    ['bastgarnitura', 'Baštenska garnitura', 'Odmor u dvorištu', 230, 180, '#9a9288', 'corner', { out: true }],
    ['ognjiste', 'Ognjište', 'Odmor u dvorištu', 110, 110, '#8f8a82', 'firepit', { out: true }],
    ['djakuzi', 'Đakuzi', 'Odmor u dvorištu', 210, 210, '#6cc4e4', 'pool', { out: true }],
    ['tobogan', 'Tobogan', 'Odmor u dvorištu', 90, 260, '#e8b23a', 'slide', { out: true }],
    ['peskarnik', 'Peskarnik', 'Odmor u dvorištu', 150, 150, '#e6d3a3', 'sandbox', { out: true }],

    ['paviljon', 'Paviljon', 'Objekti i vozila', 330, 330, '#c9765a', 'gazebo', { out: true, layer: 2 }],
    ['bunar', 'Bunar', 'Objekti i vozila', 120, 120, '#b0a89c', 'well', { out: true }],
    ['lampabasta', 'Baštenska lampa', 'Objekti i vozila', 35, 35, '#33383d', 'postlamp', { out: true }],
    ['kante', 'Kante za otpad', 'Objekti i vozila', 210, 75, '#4a8a52', 'bins', { out: true }],
    ['solar', 'Solarni panel', 'Objekti i vozila', 200, 120, '#27456b', 'solar', { out: true }],

    ['slika', 'Slika', 'Zidna dekoracija', 80, 4, '#6d4a32', 'picture', { wall: true, layer: 2, decor: true }],
    ['slikavelika', 'Velika slika', 'Zidna dekoracija', 150, 4, '#2f3236', 'picture', { wall: true, layer: 2, decor: true }],
    ['galerija', 'Galerija slika', 'Zidna dekoracija', 170, 4, '#8a6a4c', 'picture', { wall: true, layer: 2, decor: true }],
    ['zidnisat', 'Zidni sat', 'Zidna dekoracija', 40, 5, '#33383d', 'clock', { wall: true, layer: 2, decor: true }],
    ['zidnapolica', 'Zidna polica', 'Zidna dekoracija', 100, 25, '#c9a273', 'wallshelf', { wall: true, layer: 2, decor: true }],
    ['zidnalampa', 'Zidna lampa', 'Zidna dekoracija', 22, 16, '#b89255', 'sconce', { wall: true, layer: 2, decor: true }],
    ['zavese', 'Zavese', 'Zidna dekoracija', 220, 16, '#c9b7a0', 'curtain', { wall: true, layer: 2, decor: true }],
    ['luster', 'Luster', 'Plafonska svetla', 70, 70, '#c9a24a', 'ceillamp', { layer: 2, ceil: true }],
    ['visilica', 'Viseća lampa', 'Plafonska svetla', 40, 40, '#2f3236', 'ceillamp', { layer: 2, ceil: true }],
    ['plafonjera', 'Plafonjera', 'Plafonska svetla', 55, 55, '#e9e6df', 'ceillamp', { layer: 2, ceil: true }],
    ['ventilator', 'Plafonski ventilator', 'Plafonska svetla', 130, 130, '#8a6a4c', 'ceilfan', { layer: 2, ceil: true }],

    ['paravan', 'Paravan', 'Dnevna soba', 160, 40, '#c9a273', 'screen', {}],
    ['akvarijum', 'Akvarijum', 'Dnevna soba', 110, 45, '#6cc4e4', 'aquarium', { wall: true }],
    ['visokabiljka', 'Visoka biljka', 'Dnevna soba', 75, 75, '#3f7d45', 'pot', {}],
    ['vaza', 'Podna vaza', 'Dnevna soba', 32, 32, '#4f7396', 'vase', {}],
    ['konzolni', 'Konzolni sto', 'Hodnik', 110, 35, '#a5805a', 'table', { wall: true }],
    ['kingsize', 'Veliki bračni krevet', 'Spavaća soba', 200, 215, '#9a8fb0', 'bed', { wall: true }],
    ['ugaoelement', 'Ugaoni element', 'Kuhinja i trpezarija', 95, 95, '#e8e2d6', 'cornercounter', { wall: true }],
    ['ugaonisto', 'Ugaoni radni sto', 'Rad i ostalo', 160, 150, '#c9a273', 'cornerdesk', { wall: true }],
    ['sauna', 'Sauna', 'Kupatilo', 200, 180, '#c8985f', 'sauna', { wall: true }],
    ['kapijamala', 'Pešačka kapija', 'Objekti i vozila', 110, 16, '#4a4f55', 'gate', { out: true, gate: true }],

    ['puf', 'Puf', 'Dnevna soba', 50, 50, '#b8866b', 'stool', {}],
    ['tvstalak', 'TV stalak sa policama', 'Dnevna soba', 180, 40, '#a5805a', 'shelf', { wall: true }],
    ['sanduk', 'Sanduk / kovčeg', 'Spavaća soba', 100, 45, '#9b7a55', 'cabinet', { wall: true }],
    ['plakar', 'Plakar sa kliznim vratima', 'Spavaća soba', 240, 62, '#d6bd97', 'wardrobe', { wall: true }],
    ['ladicar', 'Ladičar', 'Spavaća soba', 60, 45, '#c9a273', 'cabinet', { wall: true }],
    ['sidebyside', 'Frižider side-by-side', 'Kuhinja i trpezarija', 90, 70, '#cfd5da', 'fridge', { wall: true }],
    ['rerna', 'Visoki element sa rernom', 'Kuhinja i trpezarija', 60, 60, '#d3d7da', 'cabinet', { wall: true }],
    ['sto2', 'Sto za dvoje', 'Kuhinja i trpezarija', 80, 80, '#c9a273', 'dining', { seats: 2 }],
    ['trpklupa', 'Trpezarijska klupa', 'Kuhinja i trpezarija', 160, 40, '#a5805a', 'bench', {}],
    ['tuskosi', 'Tuš kabina 120×80', 'Kupatilo', 120, 80, '#eaf4f8', 'shower', { wall: true }],
    ['kadaslob', 'Slobodnostojeća kada', 'Kupatilo', 180, 80, '#ffffff', 'bath', {}],
    ['kupormaric', 'Visoki ormarić za kupatilo', 'Kupatilo', 35, 30, '#e9edf0', 'cabinet', { wall: true }],
    ['ormarkanc', 'Kancelarijski ormar', 'Rad i ostalo', 90, 40, '#b9bfc6', 'cabinet', { wall: true }],
    ['stosastanak', 'Sto za sastanke', 'Rad i ostalo', 240, 100, '#c9a273', 'table', {}],
    ['tabla', 'Tabla na zidu', 'Zidna dekoracija', 120, 4, '#e9edf0', 'picture', { wall: true, layer: 2, decor: true }],
    ['vesalica', 'Zidna vešalica', 'Hodnik', 100, 10, '#6d5138', 'wallshelf', { wall: true, layer: 2 }],
    ['drvarnica', 'Drvarnica', 'Objekti i vozila', 220, 120, '#a9794f', 'building', { out: true }],
    ['zidanirostilj', 'Zidani roštilj', 'Odmor u dvorištu', 160, 70, '#9a8f82', 'grill', { out: true }],
    ['plato', 'Popločani plato / staza', 'Odmor u dvorištu', 300, 150, '#b9b5ad', 'rug', { out: true, layer: 0 }],
    ['motor', 'Motocikl', 'Objekti i vozila', 80, 210, '#3b3f45', 'bike', { out: true }],
    ['kombi', 'Kombi', 'Objekti i vozila', 205, 540, '#d7d9dc', 'car', { out: true }],
  ];

  /* visina elementa i visina od poda u cm (za 3D prikaz) */
  const HEIGHTS = {
    trosed: [85], dvosed: [85], ugaona: [85], fotelja: [90], klubsto: [45], tvkomoda: [50], regal: [190], kamin: [110], tepih: [2], tepihkrug: [2], biljka: [110], lampa: [160],
    tvzid: [85, 105], vitrina: [180], okruglistolic: [50], taburea: [45], klima: [30, 215],
    bracni: [55], krevet: [55], krevetac: [90], nocni: [50], ormar: [220], komoda: [85], toaletni: [76], francuski: [55], krevetsprat: [170], ogledalo: [180],
    ormarpredsoblje: [220], cipelarnik: [90], klupahodnik: [48], civiluk: [180],
    element: [90], sudopera: [90], sporet: [90], frizider: [185], sudomasina: [90], ostrvo: [92], sto4: [90], sto6: [90], stookrugli: [90], stolica: [90], barska: [75],
    visoki: [215], viseci: [70, 145], aspirator: [60, 165], sank: [110],
    kada: [58], tus: [200], wc: [78], lavabo: [86], vesmasina: [85], bojler: [90, 140], duplilavabo: [86], bide: [42], susilica: [85], ogledalokup: [70, 120],
    radnisto: [76], radnastolica: [100], biblioteka: [200], klavir: [120], stepenice: [295], spiralne: [295], radijator: [60, 15], kutija: [80], bilijar: [82], stonitenis: [76], traka: [130],
    drvo: [400], cetinar: [450], vocka: [320], zbun: [90], zivaograda: [130], cvece: [30], palma: [380], lavanda: [45], saksija: [80], kamenje: [45],
    bastsito: [76], lezaljka: [80], suncobran: [250], rostilj: [100], klupa: [85], ljuljaska: [220], trambolina: [260], bazenokrugli: [110], bazen: [12], bastgarnitura: [80], ognjiste: [40], djakuzi: [90], tobogan: [170], peskarnik: [28],
    slika: [60, 135], slikavelika: [100, 115], galerija: [90, 120], zidnisat: [40, 180], zidnapolica: [35, 145], zidnalampa: [26, 165], zavese: [250, 4],
    luster: [65], visilica: [100], plafonjera: [10], ventilator: [35],
    paravan: [175], akvarijum: [125], visokabiljka: [185], vaza: [70], konzolni: [80], kingsize: [58], ugaoelement: [90], ugaonisto: [76], sauna: [210],
    auto: [145], bicikl: [105], garaza: [280], supa: [230], pergola: [260], staklenik: [230], kucicapas: [90], fontana: [130], ograda: [120], kapija: [150], paviljon: [310], bunar: [220], lampabasta: [190], kante: [110], solar: [110], kapijamala: [150],
  };
  Object.assign(HEIGHTS, { puf: [42], tvstalak: [60], sanduk: [48], plakar: [235], ladicar: [85], sidebyside: [185], rerna: [215], sto2: [75], trpklupa: [46], tuskosi: [200], kadaslob: [62], kupormaric: [180], ormarkanc: [200], stosastanak: [75], tabla: [90, 110], vesalica: [20, 150], drvarnica: [200], zidanirostilj: [190], plato: [3], motor: [110], kombi: [200] });
  RAW.find(r => r[0] === 'kapija')[7].gate = true;

  PD.ITEMS = {};
  for (const [id, name, cat, w, h, color, draw, extra] of RAW) {
    const [h3, z = 0] = HEIGHTS[id] || [80];
    PD.ITEMS[id] = Object.assign({ id, name, cat, w, h, color, draw, layer: 1, out: false, h3, z }, extra);
  }

  PD.drawItem = function (ctx, item, lineWidth) {
    const def = PD.ITEMS[item.type] || PD.ITEMS.kutija;
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.rot * Math.PI / 180);
    if (item.flip) ctx.scale(-1, 1);
    ctx.strokeStyle = 'rgba(30,34,40,0.62)';
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    D[def.draw](ctx, item.w, item.h, item.color || def.color, def);
    ctx.restore();
  };

  /* ---------- podovi i površine (teksture) ---------- */
  PD.SURFACES = {
    travnjak: { name: 'Travnjak', color: '#9cc47a', kind: 'grass' },
    staza:    { name: 'Betonska staza', color: '#cbc7be', kind: 'noise' },
    ploce:    { name: 'Popločano', color: '#bfae9a', kind: 'brick' },
    sljunak:  { name: 'Šljunak', color: '#c9c0ae', kind: 'gravel' },
    deck:     { name: 'Drvena terasa', color: '#b98456', kind: 'planks' },
    voda:     { name: 'Voda (jezerce/bazen)', color: '#6cc0e0', kind: 'water' },
    basta:    { name: 'Bašta (zemlja)', color: '#9a7152', kind: 'rows' },
    asfalt:   { name: 'Asfalt / parking', color: '#80848a', kind: 'noise' },
    pesak:    { name: 'Pesak', color: '#e6d3a3', kind: 'gravel' },
  };

  const cache = new Map();
  /* Pločica teksture: platno veličine 2 piksela po centimetru. */
  PD.tile = function (kind, color) {
    const key = kind + color;
    let tile = cache.get(key);
    if (!tile) {
      const S = 2; /* piksela po centimetru */
      const sizes = { stone: [120, 80], shingle: [60, 60], planks: [240, 60], herring: [80, 80], tiles: [120, 120], tiles30: [60, 60], checker: [80, 80], marble: [200, 200], noise: [100, 100], grass: [150, 150], brick: [80, 40], gravel: [100, 100], water: [100, 60], rows: [60, 60], plain: [50, 50] };
      const extra = (PD.TILES || {})[kind];
      const [w, h] = extra || sizes[kind] || sizes.plain;
      tile = document.createElement('canvas');
      tile.width = w * S; tile.height = h * S;
      const c = tile.getContext('2d');
      c.scale(S, S);
      c.fillStyle = color; c.fillRect(0, 0, w, h);
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      c.strokeStyle = shade(color, -0.2); c.lineWidth = 0.8;
      const dots = (n, r, amt) => {
        for (let i = 0; i < n; i++) {
          c.fillStyle = shade(color, (rnd() - 0.5) * amt);
          c.beginPath(); c.arc(rnd() * (w - 2 * r) + r, rnd() * (h - 2 * r) + r, r * (0.4 + rnd() * 0.6), 0, 7); c.fill();
        }
      };
      if (extra) extra[2](c, w, h, color, rnd, shade);
      else if (kind === 'planks') {
        for (let r = 0; r < 4; r++) {
          const off = [0, 95, 40, 160][r];
          for (let k = -1; k < 2; k++) {
            const x = off + k * 120;
            c.fillStyle = shade(color, [0.06, -0.06, 0.02, -0.02][(r + k + 4) % 4]);
            c.fillRect(x, r * 15, 120, 15); c.strokeRect(x, r * 15, 120, 15);
          }
        }
      } else if (kind === 'herring') {
        for (let y = -80; y < 160; y += 20) {
          for (const [x, dir] of [[0, 1], [40, -1]]) {
            c.fillStyle = shade(color, dir > 0 ? 0.07 : -0.07);
            c.beginPath();
            c.moveTo(x, y); c.lineTo(x + 40, y + dir * 40); c.lineTo(x + 40, y + dir * 40 + 20); c.lineTo(x, y + 20); c.closePath();
            c.fill(); c.stroke();
          }
        }
      } else if (kind === 'tiles' || kind === 'tiles30') {
        const s = kind === 'tiles' ? 60 : 30;
        for (let x = 0; x < w; x += s) for (let y = 0; y < h; y += s) {
          c.fillStyle = shade(color, (rnd() - 0.5) * 0.08); c.fillRect(x, y, s, s); c.strokeRect(x, y, s, s);
        }
      } else if (kind === 'checker') {
        c.fillStyle = '#4b4e54'; c.fillRect(0, 0, 40, 40); c.fillRect(40, 40, 40, 40);
      } else if (kind === 'marble') {
        c.strokeStyle = shade(color, -0.14);
        for (let i = 0; i < 6; i++) {
          c.beginPath();
          const y = 20 + rnd() * 160;
          c.moveTo(0, y); c.bezierCurveTo(60, y + rnd() * 60 - 30, 130, y + rnd() * 60 - 30, 200, y); c.stroke();
        }
        c.strokeStyle = shade(color, -0.2); c.strokeRect(0, 0, 100, 100); c.strokeRect(100, 100, 100, 100); c.strokeRect(100, 0, 100, 100); c.strokeRect(0, 100, 100, 100);
      } else if (kind === 'noise') dots(260, 1.2, 0.25);
      else if (kind === 'grass') {
        dots(130, 5, 0.14);
        c.strokeStyle = shade(color, -0.22);
        for (let i = 0; i < 90; i++) { const x = rnd() * 144 + 3, y = rnd() * 140 + 7; c.beginPath(); c.moveTo(x - 2, y - 5); c.lineTo(x, y); c.lineTo(x + 2, y - 6); c.stroke(); }
      } else if (kind === 'gravel') dots(190, 3, 0.45);
      else if (kind === 'brick') {
        for (const [x, y] of [[0, 0], [40, 0], [-20, 20], [20, 20], [60, 20]]) { c.fillStyle = shade(color, (rnd() - 0.5) * 0.18); c.fillRect(x, y, 40, 20); c.strokeRect(x, y, 40, 20); }
      } else if (kind === 'stone') {
        c.strokeStyle = shade(color, -0.35); c.lineWidth = 1.4;
        let y = 0;
        for (const rowH of [22, 30, 28]) {
          let x = -10 - y % 17;
          while (x < w) {
            const sw = 24 + rnd() * 28;
            c.fillStyle = shade(color, (rnd() - 0.5) * 0.3);
            for (const off of [0, w]) { c.fillRect(x + off, y, sw, rowH); c.strokeRect(x + off, y, sw, rowH); }
            x += sw;
          }
          y += rowH;
        }
      } else if (kind === 'shingle') {
        for (let r = 0; r < 4; r++) {
          for (let x = (r % 2) * -10; x < w; x += 20) { c.fillStyle = shade(color, (rnd() - 0.5) * 0.18); c.fillRect(x, r * 15, 20, 15); c.strokeRect(x, r * 15, 20, 15); }
          c.fillStyle = shade(color, -0.3); c.fillRect(0, r * 15, w, 2.5);
        }
      } else if (kind === 'water') {
        c.strokeStyle = shade(color, 0.4); c.lineWidth = 1.5;
        for (const [x, y] of [[8, 14], [55, 42]]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 9, y - 7, x + 18, y); c.quadraticCurveTo(x + 27, y + 7, x + 36, y); c.stroke(); }
      } else if (kind === 'rows') {
        dots(80, 2, 0.3);
        for (let y = 15; y < 60; y += 30) for (let x = 10; x < 60; x += 20) { c.fillStyle = '#5f9448'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
      }
      cache.set(key, tile);
    }
    return tile;
  };
  PD.pattern = function (ctx, kind, color, rot = 0) {
    const p = ctx.createPattern(PD.tile(kind, color), 'repeat');
    p.setTransform(new DOMMatrix().rotate(rot).scale(0.5));
    return p;
  };

  /* Grejna tela na planu (lokalno: x duž zida, y od zida ka sobi). */
  PD.drawHeater = function (c, el, px) {
    const w = el.w, h = el.h, x = -w / 2, y = -h / 2;
    const box = (bx, by, bw, bh, fill, stroke) => { c.fillStyle = fill; c.fillRect(bx, by, bw, bh); c.strokeStyle = stroke; c.lineWidth = Math.max(1.2, px * 1.2); c.strokeRect(bx, by, bw, bh); };
    const lines = (step, from, to) => { c.beginPath(); for (let q = x + step; q < w / 2 - 1; q += step) { c.moveTo(q, from); c.lineTo(q, to); } c.stroke(); };
    c.lineCap = 'butt'; c.setLineDash([]);
    if (el.kind === 'radijator') { box(x, y, w, h, '#fff', '#c2361f'); lines(8, y, -y); }
    else if (el.kind === 'susac') { box(x, y, w, h, '#fff', '#c2361f'); lines(5, y, -y); }
    else if (el.kind === 'panel') { box(x, y, w, h, '#e9d9f5', '#6f3394'); lines(w / 3, y + 2, -y - 2); }
    else if (el.kind === 'ta') { box(x, y, w, h, '#d9b8a3', '#5f3c29'); lines(12, y + 4, -y - 4); }
    else if (el.kind === 'klima') { box(x, y, w, h, '#d6ebfb', '#1d5f9e'); c.beginPath(); for (const q of [0.15, 0.55, 0.95]) { c.moveTo(x + w * 0.15, h / 2 + 5 + q * 18); c.quadraticCurveTo(0, h / 2 + 12 + q * 18, w * 0.35, h / 2 + 5 + q * 18); } c.stroke(); }
    else if (el.kind === 'pec') { box(x, y, w, h, '#4c3d35', '#2a211c'); c.beginPath(); c.arc(0, 0, w * 0.24, 0, 7); c.fillStyle = '#f08a2c'; c.fill(); }
    else if (el.kind === 'kotao') { box(x, y, w, h, '#f6d9d3', '#9a2d1b'); c.beginPath(); c.arc(0, 0, Math.min(w, h) * 0.26, 0, 7); c.fillStyle = '#d2462f'; c.fill(); }
    else if (el.kind === 'razdelnik') { box(x, y, w, h, '#fbe3c7', '#a85a12'); lines(10, y + 2, -y - 2); }
    else { box(x, y, w, h, '#cfd4d8', '#4c565e'); c.beginPath(); c.arc(el.kind === 'pumpaSpolja' ? -w * 0.18 : -w * 0.12, 0, h * 0.4, 0, 7); c.stroke(); }
  };

  PD.ROOM_TYPES = {
    ostalo: ['Soba', 'bez'], dnevna: ['Dnevna soba', 'hrast'], spavaca: ['Spavaća soba', 'laminat'], decja: ['Dečja soba', 'tepihbez'],
    kuhinja: ['Kuhinja', 'plocsive'], trpezarija: ['Trpezarija', 'hrast'], kupatilo: ['Kupatilo', 'plocbele'], toalet: ['Toalet', 'plocbele'],
    hodnik: ['Hodnik', 'plocsive'], radna: ['Radna soba', 'laminat'], ostava: ['Ostava', 'beton'], terasa: ['Terasa', 'terakota'], garaza: ['Garaža', 'beton'],
  };

  PD.STYLES = {
    skandinavski: { name: 'Skandinavski', wall: '#e8e4da', dry: 'laminat', wet: 'plocbele', hall: 'laminat', furniture: { sofa: '#b9c2c4', wood: '#dcc3a0', bed: '#aebfc4' } },
    moderni: { name: 'Moderni', wall: '#8f9aa3', dry: 'beton', wet: 'plocsive', hall: 'plocsive', furniture: { sofa: '#4f5964', wood: '#8d7a68', bed: '#6c7a89' } },
    rustični: { name: 'Rustični', wall: '#d9bd96', dry: 'orah', wet: 'terakota', hall: 'terakota', furniture: { sofa: '#9a6b4f', wood: '#9b6b42', bed: '#a4655a' } },
    klasični: { name: 'Klasični', wall: '#b7a7c4', dry: 'riblja', wet: 'mermer', hall: 'sah', furniture: { sofa: '#6d5f87', wood: '#b0845a', bed: '#8b7aa6' } },
    primorski: { name: 'Mediteranski', wall: '#8fc1cf', dry: 'hrast', wet: 'plocbele', hall: 'terakota', furniture: { sofa: '#4f8fa8', wood: '#d4b286', bed: '#5d9bb5' } },
  };

  /* sill = visina parapeta, hgt = visina otvora (cm) */
  PD.OPENINGS = {
    vrata:    { name: 'Vrata', w: 90, sill: 0, hgt: 210 },
    dvokrilna:{ name: 'Dvokrilna vrata', w: 140, sill: 0, hgt: 210 },
    klizna:   { name: 'Klizna vrata', w: 180, sill: 0, hgt: 220 },
    ulazna:   { name: 'Ulazna vrata', w: 100, sill: 0, hgt: 215 },
    prolaz:   { name: 'Prolaz (bez vrata)', w: 100, sill: 0, hgt: 220 },
    prozor:   { name: 'Prozor', w: 120, sill: 90, hgt: 130 },
    veliki:   { name: 'Panoramski prozor', w: 240, sill: 15, hgt: 220 },
    balkonska:{ name: 'Balkonska vrata', w: 90, sill: 0, hgt: 220 },
    balkonski:{ name: 'Balkonski prozor', w: 160, sill: 0, hgt: 220 },
    garazna:  { name: 'Garažna vrata', w: 260, sill: 0, hgt: 225 },
  };
})();
