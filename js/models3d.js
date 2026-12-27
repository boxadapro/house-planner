/* 3D modeli nameštaja i dvorišta, sastavljeni od jednostavnih tela.
   Lokalne koordinate: x - širina, y - dubina ("leđa" su na -d/2), z - visina; centar u sredini osnove. */
window.PD = window.PD || {};

PD.models = (function () {
  const shade = (c, a) => PD.shade(c, a);

  const D = {
    rect(b, s) { b.block(0, 0, 0, s.w, s.d, s.H, s.m()); },
    stool(b, s) { b.cyl(0, 0, 0, s.H, s.w * 0.45, s.w / 2, s.m(), 18, s.d / s.w); },
    cabinet(b, s) {
      const { w, d, H, y0 } = s, front = d / 2;
      b.box(-w / 2, y0, 0, w / 2, front - 2, H - 3, s.m(-0.06));
      b.box(-w / 2, y0, H - 3, w / 2, front, H, s.m(-0.2));
      const n = Math.max(1, Math.round(w / 55));
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + w * i / n;
        b.box(x + 1, front - 2, 6, x + w / n - 1, front, H - 5, s.m(0.08));
        b.block(x + w / n - 8, front + 1, H * 0.55, 2, 2, Math.min(16, H * 0.18), s.c('#6d7278'));
      }
    },
    wardrobe(b, s) { D.cabinet(b, s); },
    sofa(b, s) {
      const { w, d, H } = s, arm = Math.min(18, w * 0.18), back = Math.min(22, d * 0.28);
      b.box(-w / 2, -d / 2, 8, w / 2, d / 2, H * 0.33, s.m(-0.12));
      b.box(-w / 2, -d / 2, H * 0.33, w / 2, -d / 2 + back, H, s.m());
      for (const x of [-w / 2, w / 2 - arm]) b.box(x, -d / 2 + back, H * 0.33, x + arm, d / 2, H * 0.7, s.m());
      const inner = w - arm * 2, n = Math.max(1, Math.round(inner / 70));
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + arm + inner * i / n;
        b.box(x + 1, -d / 2 + back, H * 0.33, x + inner / n - 1, d / 2 - 2, H * 0.52, s.m(0.14));
      }
      for (const x of [-w / 2 + 6, w / 2 - 6]) for (const y of [-d / 2 + 6, d / 2 - 6]) b.block(x, y, 0, 5, 5, 8, s.c('#3c342e'));
    },
    corner(b, s) {
      const { w, d, H } = s, dd = Math.min(95, d * 0.6, w * 0.5), back = 20;
      b.box(-w / 2, -d / 2, 5, w / 2, -d / 2 + dd, H * 0.5, s.m(0.08));
      b.box(-w / 2, -d / 2 + dd, 5, -w / 2 + dd, d / 2, H * 0.5, s.m(0.08));
      b.box(-w / 2, -d / 2, H * 0.5, w / 2, -d / 2 + back, H, s.m(-0.08));
      b.box(-w / 2, -d / 2 + back, H * 0.5, -w / 2 + back, d / 2, H, s.m(-0.08));
    },
    legs(b, w, d, h, mat, inset = 4, size = 5) {
      for (const x of [-w / 2 + inset, w / 2 - inset]) for (const y of [-d / 2 + inset, d / 2 - inset]) b.block(x, y, 0, size, size, h, mat);
    },
    /* stolica na (x, y), okrenuta pod uglom (0 = naslon pozadi) */
    seat(b, s, x, y, turn, col) {
      const old = b.tf, a = turn * Math.PI / 180;
      b.tf = p => old([x + p[0] * Math.cos(a) - p[1] * Math.sin(a), y + p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]]);
      const m = s.c(col);
      D.legs(b, 42, 42, 43, s.c(shade(col, -0.3)), 3, 4);
      b.box(-21, -21, 43, 21, 21, 48, m);
      b.box(-21, -21, 48, 21, -16, 92, m);
      b.tf = old;
    },
    chair(b, s) { const old = b.tf; b.tf = p => old([p[0] * s.w / 44, p[1] * s.d / 46, p[2] * s.H / 92]); D.seat(b, s, 0, 0, 0, s.col); b.tf = old; },
    office(b, s) {
      b.cyl(0, 0, 4, 8, s.w * 0.38, s.w * 0.1, s.c('#2e3236'), 10);
      b.cyl(0, 0, 8, 45, 4, 4, s.c('#8a9096'), 8);
      b.cyl(0, 4, 45, 53, s.w * 0.4, s.w * 0.4, s.m(), 16);
      b.box(-s.w * 0.35, -s.d / 2, 60, s.w * 0.35, -s.d / 2 + 8, s.H, s.m(-0.15));
    },
    table(b, s) {
      b.box(-s.w / 2, -s.d / 2, s.H - 5, s.w / 2, s.d / 2, s.H, s.m());
      D.legs(b, s.w, s.d, s.H - 5, s.m(-0.25), 6, 6);
    },
    roundTable(b, s) {
      b.cyl(0, 0, s.H - 5, s.H, s.w / 2, s.w / 2, s.m(), 28, s.d / s.w);
      b.cyl(0, 0, 3, s.H - 5, 5, 5, s.m(-0.25), 10);
      b.cyl(0, 0, 0, 3, s.w * 0.25, s.w * 0.25, s.m(-0.25), 20, s.d / s.w);
    },
    dining(b, s) {
      const n = (s.def.seats || 4) / 2, th = s.d - 60;
      b.box(-s.w / 2, -th / 2, 70, s.w / 2, th / 2, 76, s.m());
      D.legs(b, s.w, th, 70, s.m(-0.25), 7, 7);
      for (let i = 0; i < n; i++) {
        const x = -s.w / 2 + s.w * (i + 0.5) / n;
        D.seat(b, s, x, -s.d / 2 + 21, 0, shade(s.col, -0.25));
        D.seat(b, s, x, s.d / 2 - 21, 180, shade(s.col, -0.25));
      }
    },
    roundDining(b, s) {
      const r = Math.min(s.w, s.d) / 2;
      b.cyl(0, 0, 70, 76, r * 0.66, r * 0.66, s.m(), 28);
      b.cyl(0, 0, 0, 70, 7, 7, s.m(-0.25), 10);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; D.seat(b, s, Math.sin(a) * (r - 21), -Math.cos(a) * (r - 21), i * 90, shade(s.col, -0.25)); }
    },
    bed(b, s) {
      const { w, d, H } = s;
      if (s.def.id === 'krevetac') {
        b.box(-w / 2, -d / 2, 30, w / 2, d / 2, 42, s.c('#f4f0e8'));
        for (let x = -w / 2; x <= w / 2 - 3; x += (w - 3) / 6) for (const y of [-d / 2, d / 2 - 3]) b.box(x, y, 0, x + 3, y + 3, H, s.m());
        for (let y = -d / 2; y <= d / 2 - 3; y += (d - 3) / 10) for (const x of [-w / 2, w / 2 - 3]) b.box(x, y, 0, x + 3, y + 3, H, s.m());
        return;
      }
      b.box(-w / 2, -d / 2, 10, w / 2, d / 2, H * 0.55, s.c('#8a6a4c'));
      D.legs(b, w, d, 10, s.c('#4a3a2c'), 5, 6);
      b.box(-w / 2 + 2, -d / 2 + 6, H * 0.55, w / 2 - 2, d / 2 - 2, H, s.c('#f6f3ed'));
      b.box(-w / 2, -d / 2 + d * 0.34, H * 0.62, w / 2, d / 2, H + 3, s.m());
      const n = w > 120 ? 2 : 1, pw = (w - 10 * (n + 1)) / n;
      for (let i = 0; i < n; i++) { const x = -w / 2 + 10 + i * (pw + 10); b.box(x, -d / 2 + 14, H, x + pw, -d / 2 + 48, H + 10, s.c('#ffffff')); }
      b.box(-w / 2, -d / 2, 0, w / 2, -d / 2 + 7, H + 45, s.c('#6f5138'));
    },
    bunk(b, s) {
      const { w, d, H } = s;
      for (const z of [28, H * 0.7]) {
        b.box(-w / 2, -d / 2, z, w / 2, d / 2, z + 12, s.c('#a5805a'));
        b.box(-w / 2 + 3, -d / 2 + 3, z + 12, w / 2 - 3, d / 2 - 3, z + 24, s.m(0.1));
        b.box(-w / 2 + 12, -d / 2 + 8, z + 24, w / 2 - 12, -d / 2 + 40, z + 31, s.c('#ffffff'));
      }
      D.legs(b, w, d, H, s.c('#8a6a4c'), 3, 6);
      b.box(w / 2 - 4, -d / 2 + 4, H * 0.7 + 30, w / 2, d / 2 - 60, H * 0.7 + 36, s.c('#8a6a4c'));
      for (const y of [d / 2 - 55, d / 2 - 15]) b.box(w / 2, y, 0, w / 2 + 4, y + 4, H * 0.8, s.c('#6f5138'));
      for (let z = 25; z < H * 0.75; z += 28) b.box(w / 2, d / 2 - 55, z, w / 2 + 4, d / 2 - 11, z + 4, s.c('#6f5138'));
    },
    tv(b, s) {
      const { w, d, H } = s;
      D.cabinet(b, s);
      b.block(0, -d * 0.2, H, 30, 14, 3, s.c('#22262b'));
      b.block(0, -d * 0.22, H + 3, 6, 4, 10, s.c('#22262b'));
      b.box(-w * 0.36, -d * 0.28, H + 10, w * 0.36, -d * 0.28 + 4, H + 10 + w * 0.41, s.c('#14171a'));
    },
    walltv(b, s) { b.box(-s.w / 2, -s.d / 2, 0, s.w / 2, -s.d / 2 + 5, s.H, s.c('#111418')); b.box(-s.w / 2 + 3, -s.d / 2 + 5, 3, s.w / 2 - 3, -s.d / 2 + 5.4, s.H - 3, s.c('#2b3a4a')); },
    shelf(b, s) {
      const { w, d, H } = s, wood = s.m();
      b.box(-w / 2, -d / 2, 0, -w / 2 + 3, d / 2, H, wood); b.box(w / 2 - 3, -d / 2, 0, w / 2, d / 2, H, wood);
      b.box(-w / 2, -d / 2, 0, w / 2, -d / 2 + 2, H, s.m(-0.2));
      const n = Math.max(2, Math.round(H / 38)), colors = ['#b5493c', '#3f6c8f', '#d8b04a', '#5c8a5a', '#8d6aa0', '#e3dccd'];
      for (let i = 0; i <= n; i++) {
        const z = (H - 3) * i / n;
        b.box(-w / 2, -d / 2, z, w / 2, d / 2, z + 3, wood);
        if (i === n) break;
        for (let x = -w / 2 + 5, k = i; x < w / 2 - 14; x += 7 + (k % 3), k++) {
          if (k % 9 === 7) { x += 8; continue; }
          b.box(x, -d / 2 + 4, z + 3, x + 5.5, d / 2 - 5, z + 3 + Math.min(28, (H / n) - 8) * (0.7 + (k % 4) * 0.1), s.c(colors[(k * 7) % colors.length]));
        }
      }
    },
    rug(b, s) { b.box(-s.w / 2, -s.d / 2, 0.3, s.w / 2, s.d / 2, 1.2, s.m()); b.box(-s.w / 2 + 14, -s.d / 2 + 14, 1.2, s.w / 2 - 14, s.d / 2 - 14, 1.5, s.m(0.22)); },
    roundRug(b, s) { b.cyl(0, 0, 0.3, 1.2, s.w / 2, s.w / 2, s.m(), 32, s.d / s.w); b.cyl(0, 0, 1.2, 1.5, s.w / 2 - 14, s.w / 2 - 14, s.m(0.22), 32, s.d / s.w); },
    pot(b, s) {
      const r = s.w / 2, H = s.H;
      b.cyl(0, 0, 0, H * 0.32, r * 0.55, r * 0.75, s.c('#b9795a'));
      b.cyl(0, 0, H * 0.3, H * 0.55, 2, 2, s.c('#5d4630'), 6);
      b.ball(0, 0, H * 0.7, r, r * s.d / s.w, H * 0.3, s.m());
      b.ball(r * 0.35, r * 0.2, H * 0.55, r * 0.55, r * 0.55, H * 0.18, s.m(0.18));
    },
    lamp(b, s) {
      const r = s.w / 2, H = s.H;
      b.cyl(0, 0, 0, 3, r * 0.6, r * 0.6, s.c('#44494e'));
      b.cyl(0, 0, 3, H - 28, 1.8, 1.8, s.c('#5b6066'), 6);
      if (s.def.id === 'civiluk') {
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; b.block(Math.cos(a) * 12, Math.sin(a) * 12, H - 30 + (i % 2) * 6, i % 2 ? 4 : 22, i % 2 ? 22 : 4, 3, s.m()); }
        b.cyl(0, 0, H - 28, H, 3, 3, s.m(), 8);
      } else b.cyl(0, 0, H - 30, H, r, r * 0.6, s.m(), 18);
    },
    counter(b, s) {
      const { w, d, H } = s, front = d / 2;
      b.box(-w / 2, -d / 2, 8, w / 2, front - 4, H - 4, s.m(-0.04));
      b.box(-w / 2 + 3, -d / 2, 0, w / 2 - 3, front - 8, 8, s.c('#4a4d50'));
      b.box(-w / 2 + 1, front - 4, 10, w / 2 - 1, front - 2, H - 6, s.m(0.08));
      b.box(-w / 2, -d / 2, H - 4, w / 2, front, H, s.c('#4b4f54'));
      b.block(0, front - 1, H - 14, Math.min(24, w * 0.4), 2, 2, s.c('#8f969c'));
    },
    sink(b, s) {
      const { w, d, H } = s;
      D.counter(b, s);
      const n = w >= 100 ? 2 : 1, bw = Math.min(42, (w - 14) / n - 4);
      for (let i = 0; i < n; i++) b.block((i - (n - 1) / 2) * (bw + 6), d * 0.03, H, bw, d * 0.55, 1.2, s.c('#aeb9c0'));
      b.cyl(0, -d * 0.34, H, H + 24, 1.6, 1.6, s.c('#c3cbd1'), 8);
      b.box(-1.5, -d * 0.34, H + 22, 1.5, -d * 0.12, H + 25, s.c('#c3cbd1'));
    },
    stove(b, s) {
      D.counter(b, s);
      const { w, d, H } = s;
      b.box(-w / 2 + 3, -d / 2 + 3, H, w / 2 - 3, d / 2 - 3, H + 0.8, s.c('#16181a'));
      for (const [x, y, r] of [[-1, -1, 0.15], [1, -1, 0.11], [-1, 1, 0.11], [1, 1, 0.15]]) b.cyl(x * w * 0.22, y * d * 0.2, H + 0.8, H + 1.4, w * r, w * r, s.c('#4a5056'), 16);
      b.box(-w / 2 + 7, d / 2 - 2.5, 18, w / 2 - 7, d / 2 - 1, H - 24, s.c('#1d2226'));
    },
    fridge(b, s) {
      const { w, d, H } = s;
      b.box(-w / 2, -d / 2, 0, w / 2, d / 2 - 3, H, s.m(-0.08));
      b.box(-w / 2, d / 2 - 3, 2, w / 2, d / 2, H * 0.34, s.m(0.08));
      b.box(-w / 2, d / 2 - 3, H * 0.35, w / 2, d / 2, H - 1, s.m(0.08));
      for (const [z0, z1] of [[H * 0.45, H * 0.7], [H * 0.17, H * 0.3]]) b.box(w / 2 - 9, d / 2, z0, w / 2 - 6, d / 2 + 2.5, z1, s.c('#8f969c'));
    },
    washer(b, s) {
      const { w, d, H } = s;
      b.box(-w / 2, -d / 2, 0, w / 2, d / 2 - 1, H, s.m());
      const r = w * 0.28, z = H * 0.45;
      for (let i = 0; i < 18; i++) {
        const a = i / 18 * Math.PI * 2, c = (i + 1) / 18 * Math.PI * 2;
        b.tri([0, d / 2, z], [Math.cos(a) * r, d / 2, z + Math.sin(a) * r], [Math.cos(c) * r, d / 2, z + Math.sin(c) * r], s.c('#34495a'));
      }
      b.box(-w / 2 + 5, d / 2 - 1, H - 14, w / 2 - 5, d / 2, H - 4, s.c('#aeb6bd'));
    },
    bath(b, s) {
      const { w, d, H } = s, m = s.m();
      b.box(-w / 2, -d / 2, 0, w / 2, d / 2, 12, m);
      b.box(-w / 2, -d / 2, 12, w / 2, -d / 2 + 7, H, m); b.box(-w / 2, d / 2 - 7, 12, w / 2, d / 2, H, m);
      b.box(-w / 2, -d / 2 + 7, 12, -w / 2 + 7, d / 2 - 7, H, m); b.box(w / 2 - 7, -d / 2 + 7, 12, w / 2, d / 2 - 7, H, m);
      b.box(-w / 2 + 7, -d / 2 + 7, 12, w / 2 - 7, d / 2 - 7, H * 0.55, s.c('#bfe3f2'));
      b.cyl(w / 2 - 4, 0, H, H + 14, 1.6, 1.6, s.c('#c3cbd1'), 8);
    },
    shower(b, s) {
      const { w, d, H } = s, glass = s.c('#bfe0ee', 0.28), metal = s.c('#aab3ba');
      b.box(-w / 2, -d / 2, 0, w / 2, d / 2, 12, s.c('#f4f6f7'));
      b.quad([-w / 2, d / 2, 12], [w / 2, d / 2, 12], [w / 2, d / 2, H], [-w / 2, d / 2, H], glass);
      b.quad([w / 2, -d / 2, 12], [w / 2, d / 2, 12], [w / 2, d / 2, H], [w / 2, -d / 2, H], glass);
      for (const [x, y] of [[w / 2 - 1.5, d / 2 - 1.5], [-w / 2 + 1.5, d / 2 - 1.5], [w / 2 - 1.5, -d / 2 + 1.5]]) b.block(x, y, 12, 3, 3, H - 12, metal);
      b.cyl(-w / 2 + 8, -d / 2 + 8, 100, H - 5, 1.5, 1.5, metal, 8);
      b.cyl(-w / 2 + 18, -d / 2 + 18, H - 8, H - 5, 10, 10, metal, 16);
    },
    toilet(b, s) {
      const { w, d, H } = s, m = s.m();
      b.box(-w / 2, -d / 2, 38, w / 2, -d / 2 + d * 0.28, H, m);
      b.cyl(0, d * 0.12, 0, 40, w * 0.28, w * 0.45, m, 18, d * 0.36 / (w * 0.45));
      b.cyl(0, d * 0.14, 40, 42, w * 0.44, w * 0.44, s.m(-0.08), 18, d * 0.33 / (w * 0.44));
    },
    basin(b, s) {
      const { w, d, H } = s;
      if (s.def.id === 'bide') { b.cyl(0, 0, 0, H, w * 0.35, w * 0.5, s.m(), 18, d / w); return; }
      b.box(-w * 0.3, -d / 2, 0, w * 0.3, d * 0.1, H - 14, s.m(-0.08));
      b.box(-w / 2, -d / 2, H - 14, w / 2, d / 2, H, s.m());
      b.cyl(0, d * 0.06, H, H + 0.8, w * 0.3, w * 0.3, s.c('#bfe3f2'), 18, d * 0.6 / (w * 0.6));
      b.cyl(0, -d * 0.36, H, H + 16, 1.4, 1.4, s.c('#c3cbd1'), 8);
      b.box(-w * 0.45, -d / 2, H + 28, w * 0.45, -d / 2 + 2, H + 95, s.c('#cfe6f0'));
    },
    mirror(b, s) {
      b.box(-s.w / 2, -s.d / 2, 0, s.w / 2, -s.d / 2 + s.d * 0.7, s.H, s.m());
      b.box(-s.w / 2 + 4, -s.d / 2 + s.d * 0.7, 4, s.w / 2 - 4, -s.d / 2 + s.d * 0.7 + 0.6, s.H - 4, s.c('#cfe6f0'));
    },
    boiler(b, s) {
      if (s.def.id === 'barska') {
        b.cyl(0, 0, 0, 3, s.w * 0.45, s.w * 0.45, s.c('#44494e')); b.cyl(0, 0, 3, s.H - 6, 3, 3, s.c('#9aa1a7'), 8); b.cyl(0, 0, s.H - 6, s.H, s.w / 2, s.w / 2, s.m());
      } else b.cyl(0, 0, 0, s.H, s.w / 2, s.w / 2, s.m(), 18, s.d / s.w);
    },
    desk(b, s) {
      const { w, d, H } = s;
      b.box(-w / 2, -d / 2, H - 4, w / 2, d / 2, H, s.m());
      b.box(-w / 2, -d / 2, 0, -w / 2 + 4, d / 2, H - 4, s.m(-0.2)); b.box(w / 2 - 40, -d / 2, 0, w / 2, d / 2 - 4, H - 4, s.m(-0.1));
      b.block(0, -d * 0.28, H, 18, 12, 1.5, s.c('#22262b')); b.block(0, -d * 0.31, H + 1, 4, 3, 12, s.c('#22262b'));
      b.box(-28, -d * 0.33, H + 12, 28, -d * 0.33 + 3, H + 44, s.c('#171b1f'));
      b.block(0, d * 0.12, H, 42, 15, 2, s.c('#d5dade'));
    },
    piano(b, s) {
      const { w, d, H } = s;
      b.box(-w / 2, -d / 2, 0, w / 2, d * 0.1, H, s.m());
      b.box(-w / 2, d * 0.1, 66, w / 2, d / 2, 74, s.m(-0.1));
      b.box(-w / 2 + 6, d * 0.2, 74, w / 2 - 6, d / 2 - 3, 76, s.c('#f4f2ec'));
      for (let x = -w / 2 + 10; x < w / 2 - 10; x += 9) b.box(x, d * 0.2, 76, x + 3.5, d * 0.35, 77.5, s.c('#15171a'));
      D.legs(b, w, d, 66, s.m(-0.2), 5, 6);
    },
    stairs(b, s) {
      const { w, d, H } = s, n = Math.max(3, Math.round(H / 18));
      for (let i = 0; i < n; i++) {
        const y1 = d / 2 - d * i / n, y0 = d / 2 - d * (i + 1) / n;
        b.box(-w / 2, y0, 0, w / 2, y1, H * (i + 1) / n - 4, s.m(-0.12));
        b.box(-w / 2, y0, H * (i + 1) / n - 4, w / 2, y1, H * (i + 1) / n, s.c('#a5805a'));
      }
    },
    spiral(b, s) {
      const r = s.w / 2, n = 16;
      b.cyl(0, 0, 0, s.H + 90, 6, 6, s.c('#5b6066'), 10);
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 1.75, c = a + 0.42, z = s.H * (i + 1) / n;
        const top = [[0, 0, z], [Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(c) * r, Math.sin(c) * r, z]];
        b.tri(...top, s.m()); b.tri(...top.map(p => [p[0], p[1], p[2] - 5]), s.m(-0.2));
        b.quad(top[1], top[2], [top[2][0], top[2][1], z - 5], [top[1][0], top[1][1], z - 5], s.m(-0.2));
        b.block(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3), z, 3, 3, 90, s.c('#5b6066'));
      }
    },
    fireplace(b, s) {
      const { w, d, H } = s;
      b.box(-w / 2, -d / 2, 0, w / 2, d / 2 - 6, H, s.m());
      b.box(-w / 2 - 4, -d / 2, H, w / 2 + 4, d / 2, H + 6, s.m(-0.25));
      b.box(-w * 0.3, d / 2 - 6, 18, w * 0.3, d / 2 - 5, H * 0.7, s.c('#241c1a'));
      for (const [x, h, c] of [[-10, 26, '#f2872f'], [3, 36, '#f8b13c'], [13, 22, '#e2602a']]) b.cyl(x, d / 2 - 4, 20, 20 + h, 7, 0, s.c(c), 8, 0.3);
      b.box(-w * 0.12, -d * 0.3, H + 6, w * 0.12, 0, H + 160, s.m(-0.08));
    },
    radiator(b, s) { for (let x = -s.w / 2; x < s.w / 2 - 3; x += 7) b.box(x, -s.d / 2 + 2, 0, x + 5, s.d / 2, s.H, s.m()); },
    ac(b, s) { b.box(-s.w / 2, -s.d / 2, 0, s.w / 2, s.d / 2, s.H, s.m()); b.box(-s.w / 2 + 8, s.d / 2, 4, s.w / 2 - 8, s.d / 2 + 0.6, 9, s.c('#7d858c')); },
    wallcab(b, s) { b.box(-s.w / 2, -s.d / 2, 0, s.w / 2, s.d / 2 - 2, s.H, s.m(-0.06)); const n = Math.max(1, Math.round(s.w / 45)); for (let i = 0; i < n; i++) { const x = -s.w / 2 + s.w * i / n; b.box(x + 1, s.d / 2 - 2, 1, x + s.w / n - 1, s.d / 2, s.H - 1, s.m(0.08)); } },
    hood(b, s) {
      const { w, d, H } = s;
      b.box(-w / 2, -d / 2, 0, w / 2, d / 2, 10, s.m());
      b.box(-w * 0.18, -d / 2, 10, w * 0.18, -d * 0.1, H + 40, s.m(-0.1));
    },
    billiard(b, s) {
      const { w, d, H } = s;
      b.box(-w / 2, -d / 2, H - 22, w / 2, d / 2, H - 2, s.c('#7a4d30'));
      b.box(-w / 2 + 11, -d / 2 + 11, H - 2, w / 2 - 11, d / 2 - 11, H - 1, s.m());
      D.legs(b, w, d, H - 22, s.c('#5c3a24'), 14, 14);
      for (const [x, y, c] of [[-0.2, 0, '#f6f4ee'], [0.2, 0.02, '#c43b30'], [0.25, -0.05, '#e6b52e'], [0.25, 0.09, '#2d59a8']]) b.ball(x * w, y * d, H + 2, 3, 3, 3, s.c(c), 8, 5);
    },
    pingpong(b, s) {
      b.box(-s.w / 2, -s.d / 2, s.H - 3, s.w / 2, s.d / 2, s.H, s.m()); D.legs(b, s.w, s.d, s.H - 3, s.c('#44494e'), 10, 5);
      b.quad([-s.w / 2 - 8, 0, s.H], [s.w / 2 + 8, 0, s.H], [s.w / 2 + 8, 0, s.H + 15], [-s.w / 2 - 8, 0, s.H + 15], s.c('#ffffff', 0.6));
      b.box(-0.6, -s.d / 2 + 2, s.H, 0.6, s.d / 2 - 2, s.H + 0.3, s.c('#ffffff'));
    },
    treadmill(b, s) {
      const { w, d, H } = s;
      b.box(-w / 2, -d / 2, 0, w / 2, d / 2, 16, s.m(-0.15));
      b.box(-w * 0.32, -d * 0.28, 16, w * 0.32, d / 2 - 4, 17, s.c('#22262a'));
      for (const x of [-w / 2 + 4, w / 2 - 8]) b.box(x, -d / 2 + 6, 16, x + 4, -d / 2 + 12, H, s.m());
      b.box(-w / 2 + 4, -d / 2 + 2, H - 16, w / 2 - 4, -d / 2 + 18, H, s.c('#30353a'));
    },
    /* ---------- dvorište ---------- */
    tree(b, s) {
      const r = s.w / 2, H = s.H;
      b.cyl(0, 0, 0, H * 0.5, r * 0.1, r * 0.07, s.c('#6d4a2f'), 8);
      b.ball(0, 0, H * 0.68, r * 0.72, r * 0.72, H * 0.32, s.m());
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4; b.ball(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, H * (0.55 + (i % 2) * 0.1), r * 0.46, r * 0.46, H * 0.2, s.m(i % 2 ? 0.12 : -0.08), 8, 5); }
    },
    fruit(b, s) {
      D.tree(b, s);
      for (let i = 0; i < 26; i++) { const a = i * 2.4, q = 0.35 + (i % 5) * 0.14; b.ball(Math.cos(a) * s.w / 2 * q, Math.sin(a) * s.w / 2 * q, s.H * (0.5 + ((i * 7) % 11) * 0.044), 6, 6, 6, s.c('#d8423a'), 6, 4); }
    },
    pine(b, s) {
      const r = s.w / 2, H = s.H;
      b.cyl(0, 0, 0, H * 0.2, r * 0.1, r * 0.1, s.c('#6d4a2f'), 8);
      for (let k = 0; k < 4; k++) b.cyl(0, 0, H * (0.15 + k * 0.19), H * (0.15 + k * 0.19) + H * (0.42 - k * 0.04), r * (1 - k * 0.2), 0, s.m(k % 2 ? 0.08 : -0.05), 14);
    },
    palm(b, s) {
      const r = s.w / 2, H = s.H;
      for (let i = 0; i < 8; i++) b.cyl(i * 1.2, 0, H * 0.78 * i / 8, H * 0.78 * (i + 1) / 8, 12 - i * 0.5, 10 - i * 0.5, s.c(i % 2 ? '#8a6540' : '#7a5636'), 8);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, c = Math.cos(a), t = Math.sin(a), z = H * 0.78;
        const mid = [c * r * 0.55, t * r * 0.55, z + H * 0.16], tip = [c * r, t * r, z - H * 0.02], side = [-t * r * 0.17, c * r * 0.17];
        for (const k of [1, -1]) { const e = [mid[0] + side[0] * k, mid[1] + side[1] * k, mid[2] - 12]; b.tri([9, 0, z], e, mid, s.m(k > 0 ? 0.1 : -0.05)); b.tri(mid, e, tip, s.m(k > 0 ? 0.1 : -0.05)); }
      }
    },
    bush(b, s) { for (const [x, y, r, z] of [[-0.2, 0.05, 0.3, 0.4], [0.2, 0.08, 0.28, 0.45], [0, -0.17, 0.32, 0.55], [0, 0.18, 0.3, 0.38]]) b.ball(x * s.w, y * s.d, z * s.H, r * s.w, r * s.d, s.H * 0.45, s.m(z > 0.5 ? 0.1 : -0.05), 8, 5); },
    hedge(b, s) {
      const { w, d, H } = s;
      b.box(-w / 2 + 3, -d * 0.38, 0, w / 2 - 3, d * 0.38, H * 0.82, s.m(-0.08));
      const n = Math.max(2, Math.round(w / (d * 0.7)));
      for (let i = 0; i < n; i++) b.ball(-w / 2 + w * (i + 0.5) / n, 0, H * 0.76, w / n * 0.7, d / 2, H * 0.24, s.m(i % 2 ? 0.1 : 0), 8, 5);
    },
    flowers(b, s) {
      b.box(-s.w / 2, -s.d / 2, 0, s.w / 2, s.d / 2, 8, s.c('#8b6246'));
      const cols = [s.col, '#f3c93f', '#ffffff', '#9b6fd0'];
      let i = 0;
      for (let y = -s.d / 2 + 10; y < s.d / 2 - 5; y += 18) for (let x = -s.w / 2 + 10; x < s.w / 2 - 5; x += 18, i++) {
        b.block(x, y, 8, 1.5, 1.5, s.H * 0.5, s.c('#4f8a45'));
        b.ball(x + (i % 3) * 2, y, 8 + s.H * (0.55 + (i % 4) * 0.08), 6, 6, 5, s.c(s.def.id === 'lavanda' ? (i % 2 ? s.col : shade(s.col, 0.25)) : cols[i % 4]), 6, 4);
      }
    },
    rocks(b, s) { for (const [x, y, rx, ry, k] of [[-0.18, 0.05, 0.3, 0.32, 0], [0.22, -0.1, 0.25, 0.22, 0.15], [0.15, 0.22, 0.2, 0.18, -0.12]]) b.ball(x * s.w, y * s.d, s.H * 0.25, rx * s.w, ry * s.d, s.H * (0.6 + k), s.m(k), 7, 4); },
    garden(b, s) { D.roundDining(b, s); },
    lounger(b, s) {
      const { w, d } = s;
      D.legs(b, w, d, 28, s.c('#a5805a'), 5, 5);
      b.box(-w / 2, -d * 0.2, 28, w / 2, d / 2, 38, s.m());
      const y0 = -d * 0.2, y1 = -d / 2;
      b.quad([-w / 2, y0, 38], [w / 2, y0, 38], [w / 2, y1, s.H], [-w / 2, y1, s.H], s.m(0.08));
      b.quad([-w / 2, y0, 30], [w / 2, y0, 30], [w / 2, y1, s.H - 8], [-w / 2, y1, s.H - 8], s.m(-0.1));
    },
    umbrella(b, s) {
      const r = s.w / 2, H = s.H;
      b.cyl(0, 0, 0, 6, 22, 22, s.c('#8d9298'));
      b.cyl(0, 0, 6, H, 2.5, 2.5, s.c('#d9d5cc'), 8);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, c = (i + 1) * Math.PI / 4;
        b.tri([0, 0, H + 8], [Math.cos(a) * r, Math.sin(a) * r * s.d / s.w, H - 35], [Math.cos(c) * r, Math.sin(c) * r * s.d / s.w, H - 35], s.c(i % 2 ? s.col : '#ffffff'));
      }
    },
    grill(b, s) {
      D.legs(b, s.w, s.d, s.H * 0.6, s.c('#33383d'), 6, 5);
      b.box(-s.w / 2, -s.d / 2, s.H * 0.6, s.w / 2, s.d / 2, s.H * 0.85, s.m());
      b.box(-s.w * 0.36, -s.d / 2, s.H * 0.85, s.w * 0.36, s.d * 0.3, s.H, s.m(-0.2));
    },
    bench(b, s) {
      const { w, d, H } = s;
      D.legs(b, w, d, H * 0.5, s.c('#4a4f55'), 5, 5);
      b.box(-w / 2, -d / 2, H * 0.5, w / 2, d / 2, H * 0.6, s.m());
      if (s.def.id === 'klupa') { b.box(-w / 2, -d / 2, H * 0.75, w / 2, -d / 2 + 5, H, s.m()); for (const x of [-w / 2 + 6, w / 2 - 10]) b.box(x, -d / 2, H * 0.6, x + 4, -d / 2 + 4, H * 0.75, s.c('#4a4f55')); }
    },
    swing(b, s) {
      const { w, d, H } = s, m = s.c('#8a6a4a');
      for (const x of [-w / 2 + 4, w / 2 - 4]) for (const y of [-d / 2 + 4, d / 2 - 4]) {
        b.quad([x - 4, y, 0], [x + 4, y, 0], [x + 4, 0, H], [x - 4, 0, H], m);
      }
      b.box(-w / 2, -5, H - 6, w / 2, 5, H + 4, m);
      for (const x of [-w / 4, w / 4]) { for (const k of [-20, 20]) b.block(x + k, 0, 50, 1.5, 1.5, H - 55, s.c('#555b60')); b.block(x, 0, 45, 46, 22, 5, s.m()); }
    },
    trampoline(b, s) {
      const r = s.w / 2, k = s.d / s.w;
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; b.block(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92 * k, 0, 5, 5, 80, s.c('#8d9298')); b.block(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9 * k, 80, 4, 4, s.H - 80, s.c('#33383d')); }
      b.cyl(0, 0, 72, 80, r, r, s.m(), 24, k);
      b.cyl(0, 0, 80, 81, r * 0.8, r * 0.8, s.c('#30353a'), 24, k);
      for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, c = (i + 1) / 20 * Math.PI * 2; b.quad([Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9 * k, 82], [Math.cos(c) * r * 0.9, Math.sin(c) * r * 0.9 * k, 82], [Math.cos(c) * r * 0.9, Math.sin(c) * r * 0.9 * k, s.H], [Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9 * k, s.H], s.c('#59636b', 0.22)); }
    },
    /* šupalj prsten sa vodom */
    basinRing(b, s, wall, water, thick, H) {
      const r = s.w / 2, k = s.d / s.w, n = 28;
      const at = (q, i, z) => { const a = i / n * Math.PI * 2; return [Math.cos(a) * q, Math.sin(a) * q * k, z]; };
      for (let i = 0; i < n; i++) {
        b.quad(at(r, i, 0), at(r, i + 1, 0), at(r, i + 1, H), at(r, i, H), wall);
        b.quad(at(r - thick, i, 0), at(r - thick, i + 1, 0), at(r - thick, i + 1, H), at(r - thick, i, H), wall);
        b.quad(at(r, i, H), at(r, i + 1, H), at(r - thick, i + 1, H), at(r - thick, i, H), wall);
      }
      b.cyl(0, 0, 0.5, H * 0.82, r - thick, r - thick, water, n, k);
    },
    pool(b, s) { D.basinRing(b, s, s.c(s.def.id === 'djakuzi' ? '#8a6a4c' : '#dfe6ea'), s.m(0.05), 14, s.H); },
    rectPool(b, s) {
      const { w, d } = s, m = s.c('#e6e1d5');
      b.box(-w / 2, -d / 2, 0, w / 2, -d / 2 + 22, 12, m); b.box(-w / 2, d / 2 - 22, 0, w / 2, d / 2, 12, m);
      b.box(-w / 2, -d / 2 + 22, 0, -w / 2 + 22, d / 2 - 22, 12, m); b.box(w / 2 - 22, -d / 2 + 22, 0, w / 2, d / 2 - 22, 12, m);
      b.box(-w / 2 + 22, -d / 2 + 22, 0, w / 2 - 22, d / 2 - 22, 5, s.m());
      for (const y of [-d / 2 + 34, -d / 2 + 70]) b.cyl(w / 2 - 28, y, 0, 70, 2, 2, s.c('#c3cbd1'), 8);
    },
    fountain(b, s) {
      D.basinRing(b, s, s.c('#b8b4ac'), s.m(), 14, s.H * 0.35);
      b.cyl(0, 0, 0, s.H * 0.8, 10, 8, s.c('#b8b4ac'), 10);
      b.cyl(0, 0, s.H * 0.65, s.H * 0.75, 12, s.w * 0.2, s.c('#b8b4ac'), 18);
      b.cyl(0, 0, s.H * 0.75, s.H, 4, 0, s.c('#bfe8f6', 0.6), 10);
    },
    well(b, s) {
      D.basinRing(b, s, s.m(), s.c('#35546b'), 16, 70);
      for (const x of [-s.w / 2 + 6, s.w / 2 - 6]) b.block(x, 0, 70, 7, 7, s.H - 95, s.c('#8a6540'));
      const z = s.H - 28;
      for (const k of [-1, 1]) b.quad([-s.w / 2, k * s.d / 2, z], [s.w / 2, k * s.d / 2, z], [s.w / 2, 0, s.H + 10], [-s.w / 2, 0, s.H + 10], s.c(k > 0 ? '#9a4b38' : '#a8553f'));
    },
    firepit(b, s) {
      D.basinRing(b, s, s.m(), s.c('#2e2623'), 20, s.H * 0.65);
      for (const [x, y, h, c] of [[-8, 0, 45, '#f2872f'], [6, 6, 62, '#f8c04a'], [4, -9, 38, '#e2602a']]) b.cyl(x, y, 20, 20 + h, 11, 0, s.c(c), 8);
    },
    car(b, s) {
      const { w, d, H } = s;
      for (const x of [-w / 2 + 10, w / 2 - 10]) for (const y of [-d * 0.31, d * 0.31]) { b.wheel(x, y, 32, 32, 20, s.c('#17191b')); b.wheel(x + Math.sign(x) * 10.5, y, 32, 17, 1.5, s.c('#c3c8cd')); }
      b.box(-w / 2 + 2, -d / 2, 28, w / 2 - 2, d / 2, H * 0.58, s.m());
      const x = w / 2 - 6, z0 = H * 0.58, z1 = H, a = [-d * 0.22, d * 0.3], c = [-d * 0.1, d * 0.2], glass = s.c('#7fa6c0');
      b.quad([-x, a[0], z0], [x, a[0], z0], [x - 8, c[0], z1], [-x + 8, c[0], z1], glass);
      b.quad([-x, a[1], z0], [x, a[1], z0], [x - 8, c[1], z1], [-x + 8, c[1], z1], glass);
      for (const k of [-1, 1]) b.quad([k * x, a[0], z0], [k * x, a[1], z0], [k * (x - 8), c[1], z1], [k * (x - 8), c[0], z1], glass);
      b.box(-x + 8, c[0], z1 - 1, x - 8, c[1], z1 + 2, s.m(0.08));
      for (const k of [-1, 1]) { b.block(k * w * 0.3, -d / 2 - 0.5, H * 0.4, 26, 1, 10, s.c('#fff3c4')); b.block(k * w * 0.3, d / 2 + 0.5, H * 0.4, 26, 1, 10, s.c('#b3261e')); }
    },
    bike(b, s) {
      const { w, d, H } = s, m = s.m();
      for (const y of [-d * 0.3, d * 0.3]) { b.wheel(0, y, 34, 34, 4, s.c('#222528'), 18); b.wheel(0, y, 34, 26, 4.4, s.c('#b9c0c6'), 18); }
      b.box(-2, -d * 0.3, 58, 2, d * 0.25, 63, m); b.box(-2, -2, 30, 2, 3, 62, m); b.box(-2, -d * 0.3, 34, 2, 0, 38, m);
      b.box(-2, -d * 0.31, 34, 2, -d * 0.28, H - 6, m); b.box(-w / 2, -d * 0.31, H - 6, w / 2, -d * 0.28, H - 2, s.c('#33383d')); b.box(-6, d * 0.14, 64, 6, d * 0.3, 70, s.c('#222528'));
    },
    gable(b, s, z, rise, mat, wallMat) {
      const x = s.w / 2, y = s.d / 2, o = 12;
      for (const k of [-1, 1]) b.quad([k * (x + o), -y - o, z], [k * (x + o), y + o, z], [0, y + o, z + rise], [0, -y - o, z + rise], mat);
      for (const k of [-y, y]) b.tri([-x, k, z], [x, k, z], [0, k, z + rise * x / (x + o)], wallMat);
    },
    building(b, s) {
      const { w, d, H } = s, eave = H * 0.75;
      b.box(-w / 2, -d / 2, 0, w / 2, d / 2, eave, s.m(0.05));
      const dw = Math.min(w * 0.75, s.def.id === 'garaza' ? 260 : 90);
      b.box(-dw / 2, d / 2, 0, dw / 2, d / 2 + 2, eave - 25, s.c(s.def.id === 'garaza' ? '#8d8f92' : '#6d4a30'));
      D.gable(b, s, eave, H - eave, s.c('#7d4a3a'), s.m(-0.08));
    },
    doghouse(b, s) {
      b.box(-s.w / 2, -s.d / 2, 0, s.w / 2, s.d / 2, s.H * 0.65, s.m());
      b.box(-16, s.d / 2, 0, 16, s.d / 2 + 1, s.H * 0.45, s.c('#2e2420'));
      D.gable(b, s, s.H * 0.65, s.H * 0.35, s.c('#6e3a2e'), s.m());
    },
    pergola(b, s) {
      const { w, d, H } = s, m = s.m();
      D.legs(b, w, d, H - 14, s.m(-0.15), 7, 12);
      for (const y of [-d / 2, d / 2 - 12]) b.box(-w / 2, y, H - 14, w / 2, y + 12, H - 4, m);
      for (let x = -w / 2; x <= w / 2 - 8; x += 36) b.box(x, -d / 2 - 12, H - 4, x + 8, d / 2 + 12, H + 4, m);
    },
    gazebo(b, s) {
      const r = s.w / 2, k = s.d / s.w, H = s.H;
      const pt = (i, q, z) => { const a = (i + 0.5) * Math.PI / 4; return [Math.cos(a) * q, Math.sin(a) * q * k, z]; };
      b.cyl(0, 0, 0, 6, r * 0.95, r * 0.95, s.c('#b58a5c'), 8, k);
      for (let i = 0; i < 8; i++) {
        const p = pt(i, r * 0.86, 0);
        b.block(p[0], p[1], 6, 9, 9, H * 0.68, s.c('#efe9dd'));
        b.tri([0, 0, H], pt(i, r, H * 0.7), pt(i + 1, r, H * 0.7), s.m(i % 2 ? 0 : -0.1));
      }
    },
    greenhouse(b, s) {
      const { w, d, H } = s, eave = H * 0.7, glass = s.c('#bfe6dc', 0.3), metal = s.c('#8fa39a');
      b.box(-w / 2, -d / 2, 0, w / 2, d / 2, 5, metal);
      for (const k of [-1, 1]) {
        b.quad([k * w / 2, -d / 2, 5], [k * w / 2, d / 2, 5], [k * w / 2, d / 2, eave], [k * w / 2, -d / 2, eave], glass);
        b.quad([-w / 2, k * d / 2, 5], [w / 2, k * d / 2, 5], [w / 2, k * d / 2, eave], [-w / 2, k * d / 2, eave], glass);
      }
      D.gable(b, s, eave, H - eave, glass, glass);
      for (let y = -d / 2; y <= d / 2; y += d / 5) for (const x of [-w / 2, w / 2]) b.block(x, y, 0, 4, 4, eave, metal);
    },
    fence(b, s) {
      for (let x = -s.w / 2; x <= s.w / 2 - 8; x += 18) b.box(x, -3, 8, x + 11, 1, s.H, s.m());
      for (const z of [s.H * 0.3, s.H * 0.75]) b.box(-s.w / 2, 1, z, s.w / 2, 5, z + 7, s.m(-0.2));
    },
    gate(b, s) {
      const { w, H } = s, m = s.m();
      for (const x of [-w / 2 + 6, w / 2 - 6]) b.block(x, 0, 0, 12, 14, H + 10, s.c('#8d9298'));
      for (let x = -w / 2 + 14; x < w / 2 - 14; x += 13) b.box(x, -1.5, 12, x + 3, 1.5, H - 4, m);
      for (const z of [12, H * 0.55, H - 8]) b.box(-w / 2 + 12, -2.5, z, w / 2 - 12, 2.5, z + 6, m);
    },
    slide(b, s) {
      const { w, d, H } = s;
      b.box(-w / 2, -d / 2, H * 0.68, w / 2, -d / 2 + d * 0.22, H * 0.72, s.c('#b58a5c'));
      for (const x of [-w / 2, w / 2 - 6]) for (const y of [-d / 2, -d / 2 + d * 0.22 - 6]) b.box(x, y, 0, x + 6, y + 6, H, s.c('#b58a5c'));
      const y0 = -d / 2 + d * 0.22, y1 = d / 2;
      b.quad([-w * 0.3, y0, H * 0.72], [w * 0.3, y0, H * 0.72], [w * 0.3, y1, 18], [-w * 0.3, y1, 18], s.m());
      for (const x of [-w * 0.3, w * 0.3]) b.quad([x, y0, H * 0.72], [x, y1, 18], [x, y1, 30], [x, y0, H * 0.84], s.m(-0.15));
    },
    sandbox(b, s) {
      const { w, d, H } = s, m = s.c('#b58a5c');
      b.box(-w / 2, -d / 2, 0, w / 2, -d / 2 + 12, H, m); b.box(-w / 2, d / 2 - 12, 0, w / 2, d / 2, H, m);
      b.box(-w / 2, -d / 2 + 12, 0, -w / 2 + 12, d / 2 - 12, H, m); b.box(w / 2 - 12, -d / 2 + 12, 0, w / 2, d / 2 - 12, H, m);
      b.box(-w / 2 + 12, -d / 2 + 12, 0, w / 2 - 12, d / 2 - 12, H * 0.6, s.m());
      b.ball(-w * 0.15, d * 0.1, H * 0.7, 11, 11, 9, s.c('#d8423a'), 8, 5);
    },
    postlamp(b, s) { b.cyl(0, 0, 0, s.H - 30, 5, 4, s.m(), 8); b.ball(0, 0, s.H - 15, s.w / 2, s.d / 2, 17, s.c('#ffeaa0')); b.cyl(0, 0, s.H, s.H + 6, s.w * 0.45, 2, s.m(), 12); },
    bins(b, s) { const k = s.w / 3; [s.col, '#3f78b5', '#e0b23c'].forEach((c, i) => { const x = -s.w / 2 + i * k; b.box(x + 4, -s.d / 2 + 4, 0, x + k - 4, s.d / 2 - 4, s.H - 7, s.c(c)); b.box(x + 2, -s.d / 2, s.H - 7, x + k - 2, s.d / 2, s.H, s.c(shade(c, -0.25))); }); },
    solar(b, s) {
      const { w, d, H } = s, z0 = 25, z1 = H;
      for (const x of [-w / 2 + 12, w / 2 - 12]) { b.block(x, d * 0.3, 0, 6, 6, z0, s.c('#8d9298')); b.block(x, -d * 0.3, 0, 6, 6, z1 - 15, s.c('#8d9298')); }
      b.quad([-w / 2, d / 2, z0 - 8], [w / 2, d / 2, z0 - 8], [w / 2, -d / 2, z1], [-w / 2, -d / 2, z1], s.m());
      for (let x = -w / 2 + w / 6; x < w / 2 - 2; x += w / 6) b.quad([x - 0.8, d / 2, z0 - 7], [x + 0.8, d / 2, z0 - 7], [x + 0.8, -d / 2, z1 + 1], [x - 0.8, -d / 2, z1 + 1], s.c('#b9cde4'));
    },
  };

  Object.assign(D, {
    picture(b, s) {
      const { w, d, H } = s, y = -d / 2;
      const art = (x0, x1, z0, z1, k) => {
        b.box(x0, y, z0, x1, y + 3, z1, s.m());
        b.box(x0 + 3, y + 3, z0 + 3, x1 - 3, y + 3.3, z1 - 3, s.c('#efe6d2'));
        const iw = x1 - x0 - 6, ih = z1 - z0 - 6;
        const tones = [['#8fb4c9', '#6f9462', '#d9a441'], ['#d98c73', '#4f7396', '#e9d6b0'], ['#9fc29a', '#7d6a96', '#c85b4a']][k % 3];
        b.box(x0 + 3, y + 3.3, z0 + 3, x1 - 3, y + 3.5, z0 + 3 + ih * 0.42, s.c(tones[1]));
        b.box(x0 + 3, y + 3.3, z0 + 3 + ih * 0.42, x1 - 3, y + 3.5, z1 - 3, s.c(tones[0]));
        b.quad([x0 + 3 + iw * 0.2, y + 3.7, z0 + 3 + ih * 0.42], [x0 + 3 + iw * 0.75, y + 3.7, z0 + 3 + ih * 0.42], [x0 + 3 + iw * 0.52, y + 3.7, z0 + 3 + ih * 0.78], [x0 + 3 + iw * 0.42, y + 3.7, z0 + 3 + ih * 0.7], s.c(tones[2]));
      };
      if (s.def.id === 'galerija') {
        art(-w / 2, -w * 0.2, H * 0.05, H, 0); art(-w * 0.16, w * 0.17, H * 0.45, H * 0.95, 1); art(-w * 0.16, w * 0.17, 0, H * 0.38, 2); art(w * 0.21, w / 2, H * 0.15, H * 0.85, 1);
      } else art(-w / 2, w / 2, 0, H, s.def.id === 'slikavelika' ? 1 : 0);
    },
    clock(b, s) {
      const r = s.w / 2, y = -s.d / 2;
      const disc = (rad, front, mat) => { for (let i = 0; i < 20; i++) { const p = i / 20 * Math.PI * 2, q = (i + 1) / 20 * Math.PI * 2, c = [0, front, r]; b.tri(c, [Math.cos(p) * rad, front, r + Math.sin(p) * rad], [Math.cos(q) * rad, front, r + Math.sin(q) * rad], mat); } };
      disc(r, y + 3, s.m()); disc(r - 3, y + 3.4, s.c('#f8f6f0'));
      b.box(-0.8, y + 3.5, r, 0.8, y + 4, r + r * 0.65, s.c('#22262b')); b.box(0, y + 3.5, r - 0.8, r * 0.45, y + 4, r + 0.8, s.c('#22262b'));
    },
    wallshelf(b, s) {
      const { w, d } = s, y = -d / 2, colors = ['#b5493c', '#3f6c8f', '#d8b04a', '#5c8a5a', '#8d6aa0'];
      b.box(-w / 2, y, 0, w / 2, d / 2, 3, s.m());
      for (let x = -w / 2 + 4, k = 0; x < -w * 0.05; x += 6, k++) b.box(x, y + 3, 3, x + 5, d / 2 - 5, 20 + (k % 3) * 4, s.c(colors[k % 5]));
      b.cyl(w * 0.2, 0, 3, 14, 5, 6, s.c('#b9795a'), 10); b.ball(w * 0.2, 0, 21, 9, 8, 9, s.c('#4f8a55'), 8, 5);
      b.box(w * 0.34, y + 2, 3, w * 0.47, y + 4, 26, s.c('#6d4a32'));
    },
    sconce(b, s) {
      const y = -s.d / 2;
      b.box(-4, y, 4, 4, y + 3, 18, s.m());
      b.box(-1.5, y + 3, 9, 1.5, y + 9, 12, s.m());
      b.cyl(0, y + 10, 10, s.H, s.w * 0.42, s.w * 0.28, s.c('#ffe9a6'), 14);
    },
    curtain(b, s) {
      const { w, d, H } = s;
      b.box(-w / 2 - 5, -2, H - 3, w / 2 + 5, 1, H, s.c('#6d6a66'));
      const half = (x0, x1) => { const n = Math.max(3, Math.round((x1 - x0) / 9)); for (let i = 0; i < n; i++) b.cyl(x0 + (x1 - x0) * (i + 0.5) / n, i % 2 ? 2.5 : -1, 1, H - 3, (x1 - x0) / n * 0.62, (x1 - x0) / n * 0.55, s.m(i % 2 ? 0.08 : -0.06), 8, 0.7); };
      half(-w / 2, -w * 0.28); half(w * 0.28, w / 2);
    },
    ceillamp(b, s) {
      const r = s.w / 2, H = s.H, id = s.def.id;
      const glow = s.c('#fff0b5');
      if (id === 'plafonjera') { b.cyl(0, 0, H * 0.3, H, r, r, s.m(), 24); b.cyl(0, 0, 0, H * 0.3, r * 0.8, r * 0.92, glow, 24); return; }
      b.cyl(0, 0, H - 3, H - 0.5, 7, 7, s.m(), 12);
      if (id === 'visilica') { b.cyl(0, 0, 24, H - 3, 0.8, 0.8, s.c('#33383d'), 6); b.cyl(0, 0, 0, 24, r, r * 0.3, s.m(), 20); b.ball(0, 0, 4, r * 0.35, r * 0.35, 6, glow, 10, 6); return; }
      b.cyl(0, 0, 22, H - 3, 1.5, 1.5, s.m(), 8); b.ball(0, 0, 22, 8, 8, 8, s.m(), 10, 6);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3, x = Math.cos(a) * r * 0.82, y = Math.sin(a) * r * 0.82;
        b.quad([0, 0, 21], [x, y, 13], [x, y, 15.5], [0, 0, 23.5], s.m(0.15));
        b.cyl(x, y, 13, 18, 3, 3.5, s.m(), 8); b.ball(x, y, 24, 4.5, 4.5, 6.5, glow, 8, 5);
      }
    },
    ceilfan(b, s) {
      const r = s.w / 2, H = s.H;
      b.cyl(0, 0, 14, H - 0.5, 2, 2, s.c('#55595e'), 8); b.cyl(0, 0, 8, 16, 14, 12, s.c('#55595e'), 16); b.ball(0, 0, 6, 11, 11, 6, s.c('#fff0b5'), 10, 6);
      const old = b.tf;
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; b.tf = p => old([p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]]); b.box(12, -8, 11, r, 8, 12.5, s.m()); }
      b.tf = old;
    },
    screen(b, s) {
      const k = s.w / 3, old = b.tf;
      for (let i = 0; i < 3; i++) {
        const a = (i % 2 ? -1 : 1) * 0.35, x = -s.w / 2 + k * i + k / 2;
        b.tf = p => old([x + p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]]);
        b.box(-k / 2, -1.5, 6, k / 2, 1.5, s.H, s.m()); b.box(-k / 2 + 6, -2, 14, k / 2 - 6, 2, s.H - 8, s.m(0.3));
      }
      b.tf = old;
    },
    aquarium(b, s) {
      const { w, d, H } = s, z = H * 0.55;
      b.box(-w / 2, -d / 2, 0, w / 2, d / 2, z, s.c('#5d4632'));
      b.box(-w / 2 + 4, -d / 2 + 4, z, w / 2 - 4, d / 2 - 4, z + 5, s.c('#c8b183'));
      for (const x of [-w * 0.3, w * 0.22]) b.cyl(x, -4, z + 5, H - 14, 6, 1, s.c('#4f8a55'), 7);
      for (const [x, y, q] of [[-0.12, 5, 0.5], [0.18, -3, 0.75], [0.02, 0, 0.3]]) b.ball(x * w, y, z + (H - z) * q, 5, 2.5, 3, s.c('#f08a2c'), 8, 5);
      b.box(-w / 2 + 1, -d / 2 + 1, z, w / 2 - 1, d / 2 - 1, H - 4, s.c(s.col, 0.35));
      b.box(-w / 2, -d / 2, H - 4, w / 2, d / 2, H, s.c('#33302e'));
    },
    vase(b, s) { const r = s.w / 2, H = s.H; b.cyl(0, 0, 0, H * 0.45, r * 0.6, r, s.m(), 18); b.cyl(0, 0, H * 0.45, H * 0.7, r, r * 0.35, s.m(0.08), 18); b.cyl(0, 0, H * 0.7, H * 0.78, r * 0.35, r * 0.45, s.m(), 18); for (const [x, y, z] of [[-4, 2, 1], [5, -3, 1.12], [1, 4, 1.22]]) { b.cyl(x * 0.3, y * 0.3, H * 0.75, H * z, 0.6, 0.6, s.c('#5c8a5a'), 5); b.ball(x, y, H * z, 4, 4, 4, s.c('#d98c73'), 7, 4); } },
    cornercounter(b, s) {
      const { w, d, H } = s, dd = Math.min(60, w * 0.7, d * 0.7);
      const pts = [{ x: -w / 2, y: -d / 2 }, { x: w / 2, y: -d / 2 }, { x: w / 2, y: -d / 2 + dd }, { x: -w / 2 + dd, y: d / 2 }, { x: -w / 2, y: d / 2 }];
      b.prism(pts, 8, H - 4, s.m(0.02), null); b.prism(pts, H - 4, H, s.c('#4b4f54'));
    },
    cornerdesk(b, s) {
      const { w, d, H } = s, dd = Math.min(70, w * 0.5, d * 0.5);
      b.box(-w / 2, -d / 2, H - 4, w / 2, -d / 2 + dd, H, s.m()); b.box(-w / 2, -d / 2 + dd, H - 4, -w / 2 + dd, d / 2, H, s.m());
      for (const [x, y] of [[-w / 2 + 4, -d / 2 + 4], [w / 2 - 4, -d / 2 + 4], [w / 2 - 4, -d / 2 + dd - 4], [-w / 2 + 4, d / 2 - 4], [-w / 2 + dd - 4, d / 2 - 4]]) b.block(x, y, 0, 5, 5, H - 4, s.m(-0.25));
      b.block(-w * 0.12, -d / 2 + 16, H, 18, 12, 2, s.c('#22262b')); b.box(-w * 0.12 - 28, -d / 2 + 13, H + 8, -w * 0.12 + 28, -d / 2 + 16, H + 42, s.c('#14171a'));
    },
    sauna(b, s) {
      const { w, d, H } = s, wood = b.texture('w-boards', s.col);
      b.box(-w / 2, -d / 2, 0, w / 2, -d / 2 + 6, H, wood); b.box(-w / 2, -d / 2, 0, -w / 2 + 6, d / 2, H, wood); b.box(w / 2 - 6, -d / 2, 0, w / 2, d / 2, H, wood);
      b.box(-w / 2, d / 2 - 6, 0, -w * 0.18, d / 2, H, wood); b.box(w * 0.18, d / 2 - 6, 0, w / 2, d / 2, H, wood); b.box(-w * 0.18, d / 2 - 6, H - 20, w * 0.18, d / 2, H, wood);
      b.quad([-w * 0.18, d / 2 - 3, 0], [w * 0.18, d / 2 - 3, 0], [w * 0.18, d / 2 - 3, H - 20], [-w * 0.18, d / 2 - 3, H - 20], s.c('#9fc4cf', 0.3));
      b.box(-w / 2, -d / 2, H, w / 2, d / 2, H + 6, s.m(-0.2));
      b.box(-w / 2 + 6, -d / 2 + 6, 40, w / 2 - 6, -d / 2 + 66, 48, s.m(0.15)); b.box(w * 0.2, d * 0.1, 0, w / 2 - 10, d * 0.35, 60, s.c('#55595e'));
    },
  });

  /* Dodaje model elementa u geometriju; base je visina poda na kojem stoji. */
  function build(b, item, base, wallH = 270) {
    const def = PD.ITEMS[item.type] || PD.ITEMS.kutija;
    const col = item.color || def.color;
    const a = item.rot * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), mirror = item.flip ? -1 : 1;
    /* plafonska svetla vise sa plafona, ostalo se meri od poda */
    const z = base + (item.z != null ? item.z : def.ceil ? wallH - (item.hh || def.h3) : def.z);
    b.tf = p => [item.x + p[0] * mirror * cos - p[1] * sin, item.y + p[0] * mirror * sin + p[1] * cos, z + p[2]];
    const s = {
      w: item.w, d: item.h, H: item.hh || def.h3, col, def, y0: -item.h / 2,
      m: k => b.color(k ? shade(col, k) : col),
      c: (hex, alpha) => b.color(hex, alpha),
    };
    if (def.id === 'ostrvo' || def.id === 'sank') D.counter(b, s);
    else if (def.id === 'bazenokrugli') D.pool(b, s);
    else (D[def.draw] || D.rect)(b, s);
    b.tf = null;
  }

  /* Grejna tela: el.z i el.hh su visine u odnosu na pod, "leđa" (-d/2) su uz zid.
     top: najviše dokle sme da ide (visina zida ili spuštenog zida). */
  function heater(b, el, base, top) {
    const a = el.rot * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
    const outdoor = el.kind === 'klimaSpolja' || el.kind === 'pumpaSpolja';
    const H = Math.min(el.hh, top);
    const z = Math.max(0, Math.min(el.z || 0, top - H));
    b.tf = p => [el.x + p[0] * cos - p[1] * sin, el.y + p[0] * sin + p[1] * cos, base + z + p[2]];
    const w = el.w, d = el.h, x = w / 2, y = d / 2;
    const col = (c, alpha) => b.color(c, alpha);
    const slats = (step, z0, z1, mat, wide = 1.6) => { for (let q = -x + step; q < x - 1; q += step) b.box(q - wide / 2, y, z0, q + wide / 2, y + 0.8, z1, mat); };
    const disc = (cx, cz, r, front, mat) => {
      for (let i = 0; i < 16; i++) {
        const p = i / 16 * Math.PI * 2, q = (i + 1) / 16 * Math.PI * 2, c = [cx, front, cz];
        b.quad(c, [cx + Math.cos(p) * r, front, cz + Math.sin(p) * r], [cx + Math.cos(q) * r, front, cz + Math.sin(q) * r], c, mat);
      }
    };
    if (el.kind === 'radijator') {
      b.box(-x, -y + 2, 0, x, y, H, col('#f6f6f3'));
      slats(7, 4, H - 4, col('#c6c9cb'));
      for (const s of [-x + 6, x - 6]) b.cyl(s, 0, -(el.z || 0), 0, 1.2, 1.2, col('#b8bcc0'), 6);
    } else if (el.kind === 'susac') {
      for (const s of [-x + 2, x - 2]) b.cyl(s, 0, 0, H, 2, 2, col('#e4e7e9'), 8);
      for (let q = 6; q < H - 3; q += 11) b.box(-x + 2, -1.5, q, x - 2, 1.5, q + 3, col('#eef0f1'));
    } else if (el.kind === 'panel') {
      b.box(-x, -y + 2, 0, x, y, H, col('#f3f3f1'));
      b.box(-x + 4, y, H - 6, x - 4, y + 0.6, H - 3, col('#8c9398'));
      b.box(x - 14, y, 8, x - 8, y + 0.8, 14, col('#8a46b0'));
    } else if (el.kind === 'ta') {
      b.box(-x, -y, 0, x, y, H, col('#e4d9c8'));
      b.box(-x + 5, y, 5, x - 5, y + 0.6, 24, col('#6b5444'));
      slats(7, H - 16, H - 6, col('#8c7664'));
    } else if (el.kind === 'pec') {
      b.box(-x, -y, 6, x, y, H, col('#33302e'));
      for (const s of [-x + 5, x - 5]) b.box(s - 3, -y + 3, 0, s + 3, y - 3, 6, col('#1f1d1c'));
      b.box(-x + 9, y, 36, x - 9, y + 0.8, 72, col('#f08a2c'));
      if (top - z > H) b.cyl(0, -y + 12, H, top - z - 0.5, 8, 8, col('#4a4643'), 10);
    } else if (el.kind === 'klima') {
      b.box(-x, -y, 0, x, y - 2, H, col('#f8f9fa'));
      b.box(-x + 5, y - 2, 4, x - 5, y - 1.2, 8, col('#4a545c'));
      b.box(x - 16, y - 2, H - 9, x - 11, y - 1.2, H - 7, col('#1f8fe0'));
    } else if (el.kind === 'kotao') {
      b.box(-x, -y, 0, x, y, H, col(el.source === 'pelet' || el.source === 'cvrsto' ? '#8d3d30' : '#f2f2ef'));
      b.box(-x * 0.55, y, H * 0.55, x * 0.55, y + 0.8, H * 0.72, col('#30363b'));
      if (el.source === 'pelet' || el.source === 'cvrsto') b.cyl(0, -y + 15, H, Math.max(H + 1, top - z - 0.5), 9, 9, col('#55595c'), 10);
      else for (const s of [-x + 8, 0, x - 8]) b.cyl(s, 0, -Math.min(z, 35), 0, 1.6, 1.6, col('#b87a4a'), 6);
    } else if (el.kind === 'razdelnik') {
      b.box(-x, -y, 0, x, y - 1, H, col('#d9dcde'));
      b.box(-x + 3, y - 1, 3, x - 3, y - 0.3, H - 3, col('#eef0f0'));
    } else if (outdoor) {
      const heat = el.kind === 'pumpaSpolja';
      for (const s of [-x + 8, x - 8]) b.box(s - 3, -y + 2, 0, s + 3, y - 2, 7, col('#33383c'));
      b.box(-x, -y, 7, x, y, H, col('#d5d9dc'));
      const r = Math.min(H - 7, w * 0.62) * 0.42, cx = heat ? -w * 0.18 : -w * 0.14;
      disc(cx, (H + 7) / 2, r, y + 0.5, col('#4d575f'));
      disc(cx, (H + 7) / 2, r * 0.28, y + 0.9, col('#9aa2a8'));
    }
    b.tf = null;
  }

  return { build, heater, kinds: Object.keys(D) };
})();
