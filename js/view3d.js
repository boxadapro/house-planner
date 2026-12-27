/* 3D prikaz: kamera, kontrole, šetnja kroz prostor i slike za izvoz. */
window.PD = window.PD || {};

PD.view3d = (function () {
  const G = PD.geo, M = PD.model, X = PD.ext;
  const settings = { view: 'spolja', cut: true, open: true, furniture: true, shadows: true, roof: true, around: true, hour: 14 };
  const orbit = { yaw: 0.55, pitch: 0.55, dist: 25, target: [0, 1, 0] };
  /* z: visina iznad poda etaže dok se penje; on: stepenište na kom se stoji */
  const walk = { x: 0, y: 0, angle: 0, pitch: -0.05, floor: -1, z: 0, on: null };
  const keys = new Set();
  let canvas, renderer, scene = null, failed = false, active = false, dirty = true, queued = false, lastTime = 0, pointers = new Map(), press = null;

  const E = () => PD.editor;
  const floorIndex = () => Math.min(E().state.floorIndex, M.project.floors.length - 1);
  const options = () => ({ view: settings.view, floorIndex: floorIndex(), cut: settings.cut, open: settings.open || settings.view === 'setnja', furniture: settings.furniture, roof: settings.roof, around: settings.around });

  /* Sunce: istok oko 6h, jug u podne, zapad oko 18h (orijentaciono). */
  function light(project, hour, view) {
    const bearing = (90 + (hour - 6) * 15 + project.north) * Math.PI / 180;
    const height = Math.max(0.06, Math.sin(Math.PI * (hour - 5) / 15));
    const elevation = height * 58 * Math.PI / 180;
    const warm = 1 - Math.min(1, height * 1.6);
    const indoor = view === 'setnja';
    return {
      sun: [Math.sin(bearing) * Math.cos(elevation), Math.sin(elevation) + 0.02, -Math.cos(bearing) * Math.cos(elevation)],
      sunColor: [1, 0.97 - warm * 0.2, 0.92 - warm * 0.42],
      strength: indoor ? 0.3 : 0.52,
      ambient: indoor ? 0.74 : 0.52 + height * 0.04,
      sky: [0.74 + warm * 0.18, 0.85 - warm * 0.06, 0.95 - warm * 0.2],
      shadows: settings.shadows && !indoor,
    };
  }

  /* visina poda na kojoj se stoji u prizemlju (cm) */
  function groundAt(x, y) {
    const P = M.project, pt = { x, y }, an = M.analysis(P.floors[0]);
    const room = an.rooms.find(r => G.pointInPolygon(pt, r.poly) && !r.holes.some(h => G.pointInPolygon(pt, h)));
    if (room) return room.meta && room.meta.type === 'garaza' ? 0.5 : X.raise(P);
    if (an.outlines.some(o => G.pointInPolygon(pt, o))) return X.raise(P);
    if ((P.floors[0].decks || []).some(d => G.pointInPolygon(pt, PD.porch.outline(d)))) return Math.max(0.35, X.raise(P) - X.deckDrop(P));
    return 0;
  }

  function camera() {
    if (settings.view === 'setnja') {
      let stand;
      if (walk.on) stand = X.floorBase(M.project, walk.on.floor) + walk.z;
      else {
        stand = X.floorBase(M.project, floorIndex());
        /* prizemlje podignute kuće: garaža i teren su na tlu, trem je niži od poda */
        if (floorIndex() === 0 && M.project.type === 'kuca') {
          const target = groundAt(walk.x, walk.y);
          walk.lv = Number.isFinite(walk.lv) ? walk.lv + (target - walk.lv) * 0.4 : target;
          stand = walk.lv;
        }
      }
      const eye = [walk.x / 100, (stand + 162) / 100, walk.y / 100];
      const c = Math.cos(walk.pitch);
      return { eye, target: [eye[0] + Math.sin(walk.angle) * c, eye[1] + Math.sin(walk.pitch), eye[2] - Math.cos(walk.angle) * c], fov: 1.22, near: 0.06 };
    }
    const c = Math.cos(orbit.pitch), t = orbit.target;
    return { eye: [t[0] + orbit.dist * c * Math.sin(orbit.yaw), t[1] + orbit.dist * Math.sin(orbit.pitch), t[2] + orbit.dist * c * Math.cos(orbit.yaw)], target: t, fov: 0.75, near: 0.2 };
  }

  /* Udaljenost kamere pri kojoj ceo objekat staje u prikaz. */
  function framing(bounds, aspect, fov = 0.75) {
    const target = [0, 1, 2].map(i => (bounds.min[i] + bounds.max[i]) / 2);
    const r = Math.hypot(bounds.max[0] - bounds.min[0], bounds.max[1] - bounds.min[1], bounds.max[2] - bounds.min[2]) / 2;
    const half = Math.min(fov / 2, Math.atan(Math.tan(fov / 2) * aspect));
    return { target, dist: Math.max(4, r / Math.sin(half) * 0.92) };
  }

  function fit() {
    if (!M.project) return;
    if (settings.view === 'setnja') { startWalk(); request(); return; }
    Object.assign(orbit, framing(PD.scene.focus(M.project, options()), canvas.width / Math.max(1, canvas.height)));
    request();
  }

  /* Početak šetnje: odmah iza ulaznih vrata, inače u najvećoj sobi. */
  function startWalk() {
    const floor = M.project.floors[floorIndex()], an = M.analysis(floor);
    walk.floor = floorIndex();
    walk.pitch = -0.08;
    walk.on = null; walk.z = 0;
    for (const op of floor.openings.filter(o => o.type === 'ulazna')) {
      const w = floor.walls.find(q => q.id === op.wall);
      if (!w) continue;
      const L = G.dist(w.a, w.b), ux = (w.b.x - w.a.x) / L, uy = (w.b.y - w.a.y) / L;
      for (const k of [1, -1]) {
        const p = { x: w.a.x + ux * op.pos - uy * k * (w.t / 2 + 50), y: w.a.y + uy * op.pos + ux * k * (w.t / 2 + 50) };
        if (an.rooms.some(r => G.pointInPolygon(p, r.poly))) { walk.x = p.x; walk.y = p.y; walk.angle = Math.atan2(-uy * k, -ux * k); return; }
      }
    }
    if (an.rooms.length) {
      const room = an.rooms.reduce((a, b) => (a.area > b.area ? a : b));
      const b = G.bounds(room.poly);
      walk.x = room.label.x; walk.y = room.label.y;
      if (b.w >= b.h) { walk.x = b.x1 + b.w * 0.12; walk.y = b.y1 + b.h / 2; walk.angle = Math.PI / 2; }
      else { walk.y = b.y2 - b.h * 0.12; walk.x = b.x1 + b.w / 2; walk.angle = 0; }
    } else {
      const b = PD.render.contentBounds(M.project, floorIndex(), 'raspored');
      walk.x = b.x1 + b.w / 2; walk.y = b.y2 + 300; walk.angle = 0;
    }
  }

  /* Korak sa sudaranjem o zidove; kroz vrata i prolaze se prolazi. */
  function stepWalk(dx, dy) {
    const R = 18;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 6));
    for (let s = 0; s < n; s++) {
      const floor = M.project.floors[floorIndex()], from = { x: walk.x, y: walk.y };
      walk.x += dx / n; walk.y += dy / n;
      for (let pass = 0; pass < 2; pass++) for (const w of floor.walls) {
        const pr = G.projectOnSegment(walk, w.a, w.b), reach = w.t / 2 + R;
        if (pr.d >= reach) continue;
        const L = G.dist(w.a, w.b), pos = pr.t * L;
        const door = floor.openings.some(o => o.wall === w.id && !['prozor', 'veliki', 'balkonski'].includes(o.type) && Math.abs(pos - o.pos) < o.w / 2 - Math.min(12, o.w / 5));
        if (door) continue;
        if (pr.d < 0.01) continue;
        walk.x = pr.x + (walk.x - pr.x) / pr.d * reach;
        walk.y = pr.y + (walk.y - pr.y) / pr.d * reach;
      }
      if (!walk.on) PD.porch.collide(M.project, floorIndex(), walk, R);
      /* stepenice: penjanje i silazak menjaju etažu */
      walk.floor = floorIndex();
      if (!PD.stairs.walk(M.project, walk, { x: walk.x, y: walk.y })) { walk.x = from.x; walk.y = from.y; }
      else if (walk.floor !== floorIndex()) {
        E().state.floorIndex = walk.floor;
        E().state.selection = null;
        E().hooks.select();
      }
    }
  }

  function resize() {
    if (!canvas || canvas.hidden) return;
    const r = canvas.parentElement.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    canvas.style.width = r.width + 'px'; canvas.style.height = r.height + 'px';
  }

  function draw(time) {
    queued = false;
    const pad = document.getElementById('walkpad');
    if (pad) pad.hidden = !(active && settings.view === 'setnja');
    if (!active || !renderer || !M.project) return;
    const dt = Math.min(0.05, lastTime ? (time - lastTime) / 1000 : 0.016);
    lastTime = time;
    let moving = false;
    if (settings.view === 'setnja' && keys.size) {
      const has = (...list) => list.some(k => keys.has(k));
      const speed = (has('shift') ? 420 : 190) * dt;
      const forward = (has('w', 'arrowup') ? 1 : 0) - (has('s', 'arrowdown') ? 1 : 0);
      const strafe = (has('d') ? 1 : 0) - (has('a') ? 1 : 0);
      walk.angle += ((has('arrowright') ? 1 : 0) - (has('arrowleft') ? 1 : 0)) * 1.9 * dt;
      const c = Math.cos(walk.angle), s = Math.sin(walk.angle);
      if (forward || strafe) stepWalk((s * forward + c * strafe) * speed, (-c * forward + s * strafe) * speed);
      moving = true;
    }
    resize();
    if (dirty) {
      scene = PD.scene.build(M.project, options());
      renderer.upload(scene, PD.scene.focus(M.project, options()));
      dirty = false;
    }
    renderer.render(Object.assign(camera(), light(M.project, settings.hour, settings.view)));
    if (moving) request(); else lastTime = 0;
  }

  function request() {
    if (queued || !active) return;
    queued = true;
    requestAnimationFrame(draw);
  }
  function invalidate() { dirty = true; request(); }

  function set(patch) {
    const viewChanged = patch.view && patch.view !== settings.view;
    Object.assign(settings, patch);
    keys.clear();
    if (!('hour' in patch) && !('shadows' in patch)) dirty = true;
    if (viewChanged) {
      if (settings.view === 'maketa') { orbit.pitch = 0.95; orbit.yaw = 0.35; }
      if (settings.view === 'spolja') { orbit.pitch = 0.55; orbit.yaw = 0.55; }
      fit();
    }
    request();
  }

  function setFloor() {
    dirty = true;
    if (settings.view === 'setnja') startWalk();
    else fit();
    request();
  }

  /* Šta se nalazi ispod pokazivača (za uređivanje klikom). */
  function pickAt(clientX, clientY) {
    if (!scene) return null;
    const r = canvas.getBoundingClientRect(), cam = camera();
    const x = (clientX - r.left) / r.width * 2 - 1, y = 1 - (clientY - r.top) / r.height * 2;
    const unit = v => { const L = Math.hypot(...v) || 1; return v.map(q => q / L); };
    const f = unit(cam.target.map((q, i) => q - cam.eye[i]));
    const side = unit([-f[2], 0, f[0]]);
    const up = [side[1] * f[2] - side[2] * f[1], side[2] * f[0] - side[0] * f[2], side[0] * f[1] - side[1] * f[0]];
    const t = Math.tan(cam.fov / 2), aspect = r.width / r.height;
    return PD.gl.pick(scene, cam.eye, unit(f.map((q, i) => q + side[i] * x * t * aspect + up[i] * y * t)));
  }
  const cursor = () => { canvas.style.cursor = PD.paint && PD.paint.brush.on ? 'crosshair' : ''; };

  function show() {
    if (!renderer && !failed) {
      try { renderer = PD.gl.renderer(canvas); } catch (e) { console.error(e); }
      if (!renderer) { failed = true; PD.ui.toast('Ovaj pregledač ne podržava WebGL2, pa 3D prikaz nije dostupan.'); }
    }
    active = true;
    dirty = true;
    if (M.project.type === 'stan' && settings.view === 'spolja') { settings.view = 'maketa'; orbit.pitch = 0.95; orbit.yaw = 0.35; }
    resize();
    fit();
    cursor();
  }
  function hide() { active = false; keys.clear(); const pad = document.getElementById('walkpad'); if (pad) pad.hidden = true; }

  function zoom(factor) {
    if (settings.view === 'setnja') return;
    orbit.dist = Math.max(2, Math.min(250, orbit.dist / factor));
    request();
  }

  function snapshot(callback) {
    if (!renderer) return;
    dirty && draw(performance.now());
    renderer.render(Object.assign(camera(), light(M.project, settings.hour, settings.view)));
    canvas.toBlob(callback, 'image/png');
  }

  /* Slike za PDF, crtane na posebnom platnu. shots: [{view, floorIndex, yaw, pitch}] */
  function pictures(project, shots, width, height) {
    const off = document.createElement('canvas');
    off.width = width; off.height = height;
    let r = null;
    try { r = PD.gl.renderer(off); } catch (e) { console.error(e); }
    if (!r) return [];
    const out = shots.map(shot => {
      const o = { view: shot.view, floorIndex: shot.floorIndex || 0, cut: true, open: true, furniture: true, around: settings.around };
      r.upload(PD.scene.build(project, o), PD.scene.focus(project, o));
      const f = framing(PD.scene.focus(project, o), width / height);
      const c = Math.cos(shot.pitch);
      const eye = [f.target[0] + f.dist * c * Math.sin(shot.yaw), f.target[1] + f.dist * Math.sin(shot.pitch), f.target[2] + f.dist * c * Math.cos(shot.yaw)];
      const l = light(project, 14, shot.view);
      l.shadows = true;
      r.render(Object.assign({ eye, target: f.target, fov: 0.75, near: 0.2 }, l));
      const copy = document.createElement('canvas');
      copy.width = width; copy.height = height;
      copy.getContext('2d').drawImage(off, 0, 0);
      return copy;
    });
    r.dispose();
    return out;
  }

  function init(el) {
    canvas = el;
    canvas.addEventListener('pointerdown', e => {
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* nije bitno */ }
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.button === 1 || e.shiftKey });
      press = pointers.size === 1 && e.button === 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
    });
    canvas.addEventListener('pointermove', e => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      /* mali pomeraj je i dalje klik */
      if (press && PD.paint.brush.on) { if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 5) return; press = null; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (pointers.size === 2) {
        /* dva prsta: zum */
        const other = [...pointers.entries()].find(([id]) => id !== e.pointerId)[1];
        const before = Math.hypot(p.x - other.x, p.y - other.y), after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        if (before > 5) zoom(after / before);
      } else if (settings.view === 'setnja') {
        walk.angle += dx * 0.005;
        walk.pitch = Math.max(-1.2, Math.min(1.2, walk.pitch - dy * 0.004));
      } else if (p.pan) {
        const k = orbit.dist * 0.0015, c = Math.cos(orbit.yaw), s = Math.sin(orbit.yaw);
        orbit.target = [orbit.target[0] - (dx * c + dy * s) * k, orbit.target[1], orbit.target[2] - (-dx * s + dy * c) * k];
      } else {
        orbit.yaw -= dx * 0.008;
        orbit.pitch = Math.max(0.04, Math.min(1.54, orbit.pitch + dy * 0.006));
      }
      p.x = e.clientX; p.y = e.clientY;
      request();
    });
    const release = e => pointers.delete(e.pointerId);
    canvas.addEventListener('pointerup', e => {
      release(e);
      if (press && press.id === e.pointerId && PD.paint.brush.on && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 5) PD.paint.click(pickAt(e.clientX, e.clientY));
      press = null;
    });
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    /* dugmad za kretanje na ekranu osetljivom na dodir */
    document.querySelectorAll('#walkpad [data-walk]').forEach(btn => {
      const key = btn.dataset.walk, off = () => { keys.delete(key); btn.classList.remove('down'); };
      btn.addEventListener('pointerdown', e => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch (err) { /* nije bitno */ } keys.add(key); btn.classList.add('down'); request(); });
      btn.addEventListener('pointerup', off); btn.addEventListener('pointercancel', off); btn.addEventListener('lostpointercapture', off);
    });
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      if (settings.view === 'setnja') { const k = -Math.sign(e.deltaY) * 40; stepWalk(Math.sin(walk.angle) * k, -Math.cos(walk.angle) * k); request(); }
      else zoom(Math.exp(-Math.max(-300, Math.min(300, e.deltaY)) * 0.0012));
    }, { passive: false });
    window.addEventListener('keydown', e => {
      if (!active || settings.view !== 'setnja' || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
      if (/^(input|select|textarea)$/i.test(e.target.tagName)) return;
      /* e.code radi i kad je uključena ćirilična tastatura */
      const k = e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : e.key.startsWith('Shift') ? 'shift' : e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) { e.preventDefault(); keys.add(k); request(); }
    });
    window.addEventListener('keyup', e => {
      const k = e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : e.key.startsWith('Shift') ? 'shift' : e.key.toLowerCase();
      keys.delete(k);
    });
    window.addEventListener('blur', () => keys.clear());
    new ResizeObserver(() => request()).observe(canvas.parentElement);
  }

  return { settings, walk, orbit, init, show, hide, invalidate, request, set, setFloor, fit, zoom, snapshot, pictures, pickAt, cursor, get available() { return !failed; } };
})();
