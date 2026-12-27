/* Starmoot: the tactical battle screen. Draws tactics.js in 3D and turns taps into orders. */
(function (H) {
  const T = H.tactics, E = H.engine, A = H.art, { WEAPONS, SPECIES, HULLS } = H.data;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LEVELS = ['Low', 'Middle', 'High'], STEP = 1.5;
  const wx = x => x - (T.WIDE - 1) / 2, wy = z => (z - 1) * STEP, wz = y => y - (T.DEEP - 1) / 2;
  let loading = null;
  function load() {
    if (window.THREE) return Promise.resolve();
    return loading || (loading = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'three.min.js'; s.onload = ok; s.onerror = () => { loading = null; no(Error('3D library did not load')); }; document.head.append(s); }));
  }

  // Runs one battle. info = { G, star, A, B, me, sky }. Resolves with the result that the engine expects.
  async function run(info) {
    await load();
    const TH = window.THREE, { G, star, me } = info, b = T.create(G, info.A, info.B);
    const box = $('tac'), cv = document.createElement('canvas');
    box.innerHTML = `<div class="tags" id="ttags"></div><div class="ttop"><div class="grow"><h2>Battle of ${esc(star.name)}</h2><p id="tround"></p></div><button class="btn" data-tauto>Finish for me</button><button class="btn" data-tretreat>Retreat</button></div>
      <div class="torder" id="torder" aria-label="Order of action"></div><div class="tlev" id="tlev" role="group" aria-label="Altitude"></div><div class="tcard" id="tcard"></div>`;
    cv.className = 'tcv'; cv.setAttribute('aria-label', 'Battlefield'); box.prepend(cv); box.hidden = false;
    const gl = new TH.WebGLRenderer({ canvas: cv, antialias: true });
    gl.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    const scene = new TH.Scene(), cam = new TH.PerspectiveCamera(38, 1, .1, 200), junk = [];
    const keep = o => { junk.push(o); return o; };
    scene.add(new TH.HemisphereLight(0xdfe6ff, 0x3a2438, .5));
    const sun = new TH.DirectionalLight(0xfff0dd, .62); sun.position.set(-6, 12, 5); scene.add(sun);
    const sky = document.createElement('canvas'); sky.width = 1400; sky.height = 900; info.sky(sky.getContext('2d'), 1400, 900, (star.id + 3) * 91); scene.background = keep(new TH.CanvasTexture(sky));
    const lineMat = (c, o) => keep(new TH.LineBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }));

    let ringG;
    // The planet, always behind the ships
    const ptex = keep(new TH.CanvasTexture(A.planet(star.biome, star.look, 420, star.owner >= 0 ? 60 : 0)));
    const planet = new TH.Sprite(keep(new TH.SpriteMaterial({ map: ptex, depthTest: false, depthWrite: false }))); planet.scale.set(6.6, 6.6, 1); planet.position.set(wx(14.4), -1.6, 0); planet.renderOrder = -5; scene.add(planet);

    // Grids: one faint line sheet, which moves to the altitude in use
    function sheet(op) {
      const p = []; for (let x = 0; x <= T.WIDE; x++) p.push(wx(x) - .5, 0, wz(0) - .5, wx(x) - .5, 0, wz(T.DEEP - 1) + .5);
      for (let y = 0; y <= T.DEEP; y++) p.push(wx(0) - .5, 0, wz(y) - .5, wx(T.WIDE - 1) + .5, 0, wz(y) - .5);
      const g = keep(new TH.BufferGeometry()); g.setAttribute('position', new TH.Float32BufferAttribute(p, 3)); const l = new TH.LineSegments(g, lineMat(0xcfc6e8, op)); scene.add(l); return l;
    }
    const floor = sheet(.12), plane = sheet(.36); floor.position.y = wy(0);
    const cellGeo = keep(new TH.PlaneGeometry(.88, .88)); cellGeo.rotateX(-Math.PI / 2);
    const cells = new TH.InstancedMesh(cellGeo, keep(new TH.MeshBasicMaterial({ color: 0x7fd0ff, transparent: true, opacity: .34, depthWrite: false })), T.WIDE * T.DEEP); cells.count = 0; cells.frustumCulled = false; scene.add(cells);

    // Asteroids
    const rockMat = keep(new TH.MeshPhongMaterial({ color: 0x8a7b78, flatShading: true, shininess: 4 }));
    b.rocks.forEach((r, i) => {
      const g = keep(new TH.IcosahedronGeometry(.46, 1)), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), f = .78 + A.noise(x * 3 + 9, y * 3 + 9, z * 3 + 9, i + 3) * .5; p.setXYZ(k, x * f, y * f * (r.tall ? 2.3 : 1.05), z * f); }
      g.computeVertexNormals(); const m = new TH.Mesh(g, rockMat); m.position.set(wx(r.x), wy(r.z) + (r.tall ? STEP / 2 : 0), wz(r.y)); m.rotation.y = i * 1.3; scene.add(m);
      stem(m.position, 0x8a7b78);
    });
    function stem(p, color) {
      const g = keep(new TH.BufferGeometry()); g.setAttribute('position', new TH.Float32BufferAttribute([0, 0, 0, 0, 1, 0], 3));
      const l = new TH.Line(g, lineMat(color, .55)), foot = new TH.Mesh(ringGeo(), keep(new TH.MeshBasicMaterial({ color, transparent: true, opacity: .5, side: TH.DoubleSide, depthWrite: false })));
      const o = { set(q) { l.position.set(q.x, wy(0), q.z); l.scale.y = Math.max(.001, q.y - wy(0)); foot.position.set(q.x, wy(0) + .01, q.z); }, show(v) { l.visible = foot.visible = v; } }; scene.add(l, foot); o.set(p); return o;
    }
    function ringGeo() { if (!ringG) { ringG = keep(new TH.RingGeometry(.2, .26, 24)); ringG.rotateX(-Math.PI / 2); } return ringG; }

    // Ships, cut from the same outlines as the rest of the game
    const colorOf = u => { const e = b.sides[u.side].e; return e >= 0 ? G.empires[e].color : '#e0b25a'; };
    const geos = {}, SIZE = [.72, .92, 1.12, 1.35];
    function hullGeo(sp, hull, k, h) {
      const id = [A.STYLE[sp], hull, k].join(); if (geos[id]) return geos[id];
      const pts = A.HULL[hull][A.STYLE[sp] || 0], s = new TH.Shape(); pts.forEach((p, i) => (i ? s.lineTo(p[0] * k, p[1] * k) : s.moveTo(p[0] * k, p[1] * k)));
      pts.slice(1, -1).reverse().forEach(p => s.lineTo(p[0] * k, -p[1] * k)); s.closePath();
      const g = keep(new TH.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: .035, bevelSize: .025, bevelSegments: 1 })); g.rotateX(-Math.PI / 2); return geos[id] = g;
    }
    const mats = {}, phong = c => mats[c] || (mats[c] = keep(new TH.MeshPhongMaterial({ color: c, flatShading: true, shininess: 12, specular: 0x222222 }))), glowM = keep(new TH.MeshBasicMaterial({ color: 0xff9a5a })), ball = keep(new TH.SphereGeometry(1, 14, 10));
    function shipMesh(sp, hull, color) {
      const o = new TH.Group(), base = new TH.Mesh(hullGeo(sp, hull, 1, .07), phong('#c3c8d6')), top = new TH.Mesh(hullGeo(sp, hull, .56, .09), phong(color)); top.position.set(-.06, .09, 0); o.add(base, top);
      const cab = new TH.Mesh(ball, phong('#2a2f42')); cab.scale.set(.09, .045, .045); cab.position.set(.2, .13, 0); o.add(cab);
      for (const z of hull > 1 ? [-.13, 0, .13] : [-.07, .07]) { const f = new TH.Mesh(ball, glowM); f.scale.set(.1, .035, .035); f.position.set(-.48, .04, z); o.add(f); }
      return o;
    }
    const views = b.units.map(u => {
      const v = { u, g: new TH.Group(), n: u.s.n, ships: [] }, col = colorOf(u); scene.add(v.g);
      if (u.s.planet) v.g.position.set(wx(12.6), wy(1), 0);
      else if (u.s.warden) {
        const core = new TH.Mesh(ball, phong('#87704f')); core.scale.setScalar(.42); const eye = new TH.Mesh(ball, keep(new TH.MeshBasicMaterial({ color: 0xff5a3c }))); eye.scale.setScalar(.2); eye.position.x = .3; v.g.add(core, eye);
        const tg = keep(new TH.TorusGeometry(.78, .055, 8, 40)); v.rings = [0, 1, 2].map(i => { const r = new TH.Mesh(tg, phong('#cdb98a')); r.rotation.set(i, i * 2, 0); v.g.add(r); return r; });
      } else {
        const sp = G.empires[b.sides[u.side].e].sp, k = SIZE[u.s.hull], n = Math.min(u.s.hull > 1 ? 3 : 5, u.s.n), many = n > 1 ? .66 : 1;
        for (let i = 0; i < n; i++) { const m = shipMesh(sp, u.s.hull, col); m.scale.setScalar(k * many); const c = Math.ceil(i / 2); m.position.set(n > 1 ? .16 - c * .2 : 0, (i % 2 ? .1 : -.05) * c, (i % 2 ? 1 : -1) * c * .2); v.g.add(m); v.ships.push(m); }
      }
      if (!u.s.planet) { v.g.position.set(wx(u.x), wy(u.z), wz(u.y)); v.g.rotation.y = -Math.atan2(u.fy, u.fx); v.stem = stem(v.g.position, col); }
      const t = document.createElement('button'); t.className = 'ttag'; t.style.setProperty('--c', col); t.onclick = () => tap(u); $('ttags').append(t); v.tag = t;
      return v;
    });
    const view = u => views[u.id];
    const mark = new TH.Mesh(keep((() => { const g = new TH.RingGeometry(.5, .58, 40); g.rotateX(-Math.PI / 2); return g; })()), keep(new TH.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, side: TH.DoubleSide, depthWrite: false }))); mark.visible = false; scene.add(mark);

    // ---------- Camera ----------
    const eye = { th: 0, ph: .82, r: 20, x: 0, z: 0 }, pt = new TH.Vector3(); let W = 1, HT = 1, low = 0, home = 20;
    function aim() { const s = Math.sin(eye.ph), c = Math.cos(eye.ph); cam.position.set(eye.x + eye.r * s * Math.sin(eye.th), eye.r * c, eye.z + eye.r * s * Math.cos(eye.th)); cam.lookAt(eye.x, 0, eye.z); cam.updateMatrixWorld(); }
    function size(reset) {
      W = box.clientWidth; HT = box.clientHeight; gl.setSize(W, HT, false); cam.aspect = W / HT;
      const top = W <= 560 ? 158 : 104, bottom = Math.max(150, $('tcard').offsetHeight + 20), use = Math.max(120, HT - top - bottom); low = (bottom - top) / 2;
      cam.setViewOffset(W, HT, 0, low, W, HT); cam.updateProjectionMatrix();
      if (reset) {
        const tall = W / use < 1.05; eye.x = eye.z = 0; eye.ph = tall ? .72 : 1; eye.th = tall ? (me ? Math.PI / 2 : -Math.PI / 2) : (me ? .22 : -.22);
        for (eye.r = 9; eye.r < 60; eye.r += .4) {
          aim(); let ok = true;
          for (const x of [-7, 7]) for (const z of [-4.6, 4.6]) for (const y of [-1.5, 1.5]) { pt.set(x, y, z).project(cam); const px = (pt.x + 1) / 2 * W, py = (1 - pt.y) / 2 * HT; if (px < 6 || px > W - 6 || py < top || py > HT - bottom) ok = false; }
          if (ok) break;
        }
        if (!tall) eye.r *= .86;
        home = eye.r;
      }
      aim();
    }
    const project = (x, y, z) => { pt.set(x, y, z).project(cam); return [(pt.x + 1) / 2 * W, (1 - pt.y) / 2 * HT]; };

    // ---------- Orders ----------
    let live = true, turn = null, auto = false, level = 1, target = null, spots = null, off = new Set(), undo = null, busy = false, wake = null;
    const mine = u => u.side === me;
    const groups = u => u.s.w.map((w, i) => i).filter(i => !off.has(i));
    function range(w) { const t = WEAPONS[w.id].type; return t === 'missile' ? 'any range' : t === 'bomb' ? 'next to the planet' : `range ${T.RANGE[t]}`; }
    const status = u => (u.s.planet ? `${u.s.n} missile base${u.s.n === 1 ? '' : 's'}` : u.s.warden ? 'The Mootkeeper' : `${u.s.n} × ${esc(u.s.name)}`);
    function card() {
      const c = $('tcard');
      if (b.over) return;
      const u = turn;
      if (!u) { c.innerHTML = `<p class="soft">${b.unit ? `${mine(b.unit) ? 'Your ' : b.unit.s.warden ? '' : 'Enemy '}${status(b.unit)} ${b.unit.s.n === 1 ? 'acts' : 'act'}` : ''}</p>`; return; }
      const can = target && T.alive(target), os = can ? groups(u).map(i => T.odds(b, u, i, target)) : [], good = os.filter(o => !o.why), left = u.s.w.some((w, i) => !u.shot.includes(i) && w.ammo > 0);
      const kills = good.reduce((a, o) => a + o.dmg, 0), k = can ? Math.min(target.s.n, (kills + target.s.dmg) / target.s.hp) : 0;
      c.innerHTML = `<div class="row"><h3 class="grow">${status(u)}</h3><span class="small soft">${u.s.planet ? 'Cannot move' : `${u.mp} move${u.mp === 1 ? '' : 's'} left`}</span></div>
        <div class="row tw">${u.s.w.map((w, i) => `<button class="tgun" data-gun="${i}" aria-pressed="${!off.has(i) && !u.shot.includes(i) && w.ammo > 0}" ${u.shot.includes(i) || w.ammo <= 0 ? 'disabled' : ''}><b>${WEAPONS[w.id].name}</b><span>${u.shot.includes(i) ? 'fired' : w.ammo <= 0 ? 'empty' : range(w) + (w.ammo < 50 ? `, ${w.ammo} left` : '')}</span></button>`).join('')}</div>
        <p id="tinfo">${can ? (good.length ? `<b>${status(target)}:</b> ${Math.round(good.reduce((a, o) => a + o.hit * o.dmg, 0) / Math.max(.001, kills) * 100 || good[0].hit * 100)}% to hit, ${kills < .5 ? 'but their shields stop it' : target.s.n === 1 && k < 1 ? `about ${Math.round(kills / target.s.hp * 100)}% of its hull` : `about ${k < 1 ? 'half of one' : Math.round(k)} destroyed`}.${good.some(o => o.rear) ? ' From behind, so shields count half.' : ''}${target.evade ? ' They are evading.' : ''}` : `<b>${status(target)}:</b> ${(os.find(o => o.why !== 'Bombs only hit planets') || os[0] || { why: 'No weapon selected' }).why.toLowerCase()}.`)
          : left ? (u.mp ? u.shot.length ? 'You can still move, or use what is left.' : 'Tap a blue cell to move, or an enemy to aim. Ending without firing makes you harder to hit.' : 'Tap an enemy to aim.') : 'All weapons used.'}</p>
        <div class="row">${can && good.length ? '<button class="btn go grow" data-fire>Fire</button>' : ''}${undo && !u.shot.length ? '<button class="btn" data-undo>Undo move</button>' : ''}<button class="btn ${can && good.length ? '' : 'go'} grow" data-done>${left && !u.shot.length ? 'Hold fire and end' : 'End move'}</button></div>`;
    }
    function hud() {
      $('tround').textContent = `Round ${Math.max(1, b.round)} of ${T.ROUNDS}`;
      box.querySelector('[data-tretreat]').disabled = !turn || !T.canRetreat(b, me); box.querySelector('[data-tauto]').disabled = auto || !!b.over;
      const q = [b.unit, ...b.queue].filter(u => u && T.alive(u)).slice(0, 9);
      $('torder').innerHTML = q.map((u, i) => `<span style="--c:${colorOf(u)}" class="${i ? '' : 'now'}">${mine(u) || u.s.warden ? '' : 'Enemy '}${u.s.planet ? 'bases' : esc(u.s.name)}</span>`).join('');
      const cnt = [0, 0, 0]; if (spots) for (const c of spots.values()) if (c.d) cnt[c.z]++;
      $('tlev').innerHTML = [2, 1, 0].map(z => `<button data-lev="${z}" aria-pressed="${level === z}">${LEVELS[z]}${turn && cnt[z] ? `<i>${cnt[z]}</i>` : ''}</button>`).join('') + '<button data-cam>Reset view</button>';
      plane.position.y = wy(level);
      let n = 0; const m = new TH.Matrix4(); if (turn && spots) for (const c of spots.values()) if (c.d && c.z === level) cells.setMatrixAt(n++, m.setPosition(wx(c.x), wy(c.z) + .01, wz(c.y)));
      cells.count = n; cells.instanceMatrix.needsUpdate = true;
      for (const v of views) {
        const u = v.u, aimed = turn && u.side !== me && T.alive(u) && groups(turn).some(i => !T.odds(b, turn, i, u).why);
        v.tag.className = 'ttag' + (u === turn ? ' now' : '') + (aimed ? ' hit' : '') + (u === target ? ' aim' : '');
        const hp = v.n > 0 ? 1 - (u.s.n === v.n ? u.s.dmg / u.s.hp : 0) : 0;
        v.tag.innerHTML = `${u.s.warden ? 'Mootkeeper' : u.s.planet ? v.n + ' bases' : v.n}${u.evade && T.alive(u) ? ' <small>evading</small>' : ''}<i style="width:${Math.round(Math.max(0, hp) * 100)}%"></i>`; v.tag.hidden = v.n <= 0;
        v.tag.setAttribute('aria-label', `${mine(u) ? 'Your' : 'Enemy'} ${u.s.name}, ${v.n}, altitude ${LEVELS[u.z].toLowerCase()}`);
      }
      const act = b.unit && T.alive(b.unit) && !b.unit.s.planet ? view(b.unit) : null; mark.visible = !!act; if (act) mark.position.copy(act.g.position);
      card();
    }
    function tap(u) {
      if (!turn || busy) return;
      if (u.side === me) { level = u.z; target = null; hud(); return; }
      if (target === u && groups(turn).some(i => !T.odds(b, turn, i, u).why)) { shoot(); return; }
      target = u; hud();
    }
    async function go(c) {
      busy = true; const u = turn; if (!undo) undo = { x: u.x, y: u.y, z: u.z, fx: u.fx, fy: u.fy, mp: u.mp };
      const ev = T.move(b, u, c.x, c.y, c.z); spots = null; hud(); if (ev) await play([ev]); spots = T.reach(b, u); level = u.z; busy = false; hud();
    }
    async function shoot() {
      if (!target || busy) return; busy = true; const u = turn, ev = T.fire(b, u, target, groups(u)); undo = null; hud();
      await play(ev); busy = false; if (!T.alive(target)) target = null;
      if (b.over || (!u.mp && u.s.w.every((w, i) => u.shot.includes(i) || w.ammo <= 0))) { end(); return; } spots = T.reach(b, u); hud();
    }
    function end() { turn = null; spots = null; target = null; undo = null; if (wake) { const f = wake; wake = null; f(); } }
    function click(e) {
      const q = e.target.closest('button'); if (!q) return; const d = q.dataset;
      if (d.lev != null) { level = +d.lev; hud(); return; }
      if ('cam' in d) { size(true); return; }
      if ('tauto' in d) { auto = true; if (turn && !busy) { const u = turn; end(); rest = u; } hud(); return; }
      if ('tfinish' in d) { if (wake) { const f = wake; wake = null; f(); } return; }
      if (!turn || busy) return;
      if (d.gun != null) { const i = +d.gun; off.has(i) ? off.delete(i) : off.add(i); hud(); return; }
      if ('fire' in d) return shoot();
      if ('done' in d) return end();
      if ('undo' in d) { Object.assign(turn, undo); undo = null; place(view(turn)); spots = T.reach(b, turn); level = turn.z; hud(); return; }
      if ('tretreat' in d) { if (!d.sure) { q.dataset.sure = 1; q.textContent = 'Really retreat?'; return; } leave = true; end(); }
    }
    let rest = null, leave = false;
    box.onclick = click;
    const keys = e => {
      if (e.metaKey || e.ctrlKey) return;
      if ('123'.includes(e.key)) { level = +e.key - 1; hud(); } else if (e.key === 'f' || e.key === 'F') { if (turn) shoot(); } else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { if (turn && !busy) end(); }
    };
    addEventListener('keydown', keys);

    // Drag to turn the view, pinch or wheel to zoom, tap to give orders
    const pts = new Map(); let moved = 0, pinch = 0;
    const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const zoom = f => { eye.r = E.clamp(eye.r * f, 6, home * 1.5); aim(); };
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, at(e)); if (pts.size === 1) moved = 0; };
    cv.onpointermove = e => {
      const q = pts.get(e.pointerId), p = at(e); if (!q) return;
      if (pts.size === 1) { const dx = p[0] - q[0], dy = p[1] - q[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved > 8) { eye.th -= dx * .006; eye.ph = E.clamp(eye.ph - dy * .005, .15, 1.4); aim(); } }
      pts.set(e.pointerId, p);
      if (pts.size === 2) { const [m, n] = [...pts.values()], d = Math.hypot(m[0] - n[0], m[1] - n[1]); if (pinch) zoom(pinch / d); pinch = d; moved = 99; }
    };
    cv.onpointerup = e => { const had = pts.delete(e.pointerId); pinch = 0; if (had && moved <= 8 && !pts.size) pickAt(...at(e)); };
    cv.onpointercancel = e => { pts.delete(e.pointerId); pinch = 0; };
    cv.onwheel = e => { e.preventDefault(); zoom(Math.exp(e.deltaY * .0012)); };
    function pickAt(x, y) {
      if (!turn || busy) return;
      let best = null, bd = 26;
      for (const v of views) if (T.alive(v.u)) { const p = project(v.g.position.x, v.g.position.y, v.g.position.z), d = Math.hypot(p[0] - x, p[1] - y); if (d < (v.u.s.planet ? 60 : bd) && d < (best ? bd : 99)) { bd = d; best = v.u; } }
      if (best && best !== turn) { tap(best); return; }
      // The cell under the finger, on the altitude in use
      const near = new TH.Vector3((x / W) * 2 - 1, 1 - (y / HT) * 2, 0).unproject(cam), dir = near.clone().sub(cam.position); const k = (wy(level) - cam.position.y) / dir.y;
      if (k > 0) { const cx = Math.round(cam.position.x + dir.x * k + (T.WIDE - 1) / 2), cy = Math.round(cam.position.z + dir.z * k + (T.DEEP - 1) / 2), c = cx >= 0 && cy >= 0 && cx < T.WIDE && cy < T.DEEP && spots && spots.get(T.key(cx, cy, level)); if (c && c.d) { go(c); return; } }
      if (target) { target = null; hud(); }
    }

    // ---------- Animation ----------
    const fx = []; let clock = 0, last = performance.now();
    const wait = s => new Promise(ok => { if (calm) s *= .3; fx.push({ t: 0, len: s / (auto ? 2.2 : 1), step() { }, done: ok }); });
    const tween = (s, step) => new Promise(ok => { if (calm) s *= .2; fx.push({ t: 0, len: s / (auto ? 2.2 : 1), step, done: ok }); });
    function place(v) { const u = v.u; v.g.position.set(wx(u.x), wy(u.z), wz(u.y)); v.g.rotation.y = -Math.atan2(u.fy, u.fx); v.stem.set(v.g.position); mark.position.copy(v.g.position); }
    const add = (geo, color, op) => { const m = new TH.Mesh(geo, new TH.MeshBasicMaterial({ color, transparent: true, opacity: op == null ? 1 : op, blending: TH.AdditiveBlending, depthWrite: false })); scene.add(m); return m; };
    const drop = m => { scene.remove(m); m.material.dispose(); };
    function boom(p, r) { const o = add(ball, 0xff8a45), i = add(ball, 0xfff0c8); o.position.copy(p); i.position.copy(p); tween(.45, q => { o.scale.setScalar(r * (.3 + q)); i.scale.setScalar(r * (.2 + q * .5)); o.material.opacity = i.material.opacity = 1 - q; }).then(() => { drop(o); drop(i); }); }
    const turnTo = (v, ang, s) => { const a = v.g.rotation.y; let d = (ang - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return Math.abs(d) < .05 ? Promise.resolve() : tween(s, q => { v.g.rotation.y = a + d * q; }); };
    const beam = keep(new TH.CylinderGeometry(1, 1, 1, 6, 1, true)); beam.rotateX(Math.PI / 2);
    async function play(list) {
      for (const e of list) {
        if (!live) return;
        const v = view(e.u);
        if (e.t === 'move') {
          H.sound.fx('move');
          for (let i = 1; i < e.path.length; i++) {
            const p = e.path[i - 1], q = e.path[i]; if (p.x !== q.x || p.y !== q.y) turnTo(v, -Math.atan2(q.y - p.y, q.x - p.x), .1);
            await tween(.13, k => { v.g.position.set(wx(p.x + (q.x - p.x) * k), wy(p.z + (q.z - p.z) * k), wz(p.y + (q.y - p.y) * k)); v.stem.set(v.g.position); mark.position.copy(v.g.position); });
          }
        } else {
          const w = view(e.to), a = v.g.position.clone(), z = w.g.position.clone(), col = colorOf(e.u); if (!e.u.s.planet && !e.u.s.warden) await turnTo(v, -Math.atan2(z.z - a.z, z.x - a.x), .12);
          H.sound.fx(e.type === 'beam' ? 'beam' : e.type === 'bomb' ? 'bomb' : 'missile');
          if (e.type === 'beam') {
            const o = add(beam, col, .8), i = add(beam, 0xffffff); for (const [m, r] of [[o, .055], [i, .02]]) { m.position.copy(a).lerp(z, .5); m.lookAt(z); m.scale.set(r, r, a.distanceTo(z)); }
            await tween(.34, q => { o.material.opacity = .8 * (1 - q); i.material.opacity = 1 - q; }); drop(o); drop(i);
          } else {
            const ms = [0, 1, 2, 3].map(() => { const m = add(ball, e.type === 'bomb' ? 0xffcf5a : 0xffffff); m.scale.setScalar(e.type === 'bomb' ? .11 : .07); return m; });
            await tween(Math.min(.7, .3 + a.distanceTo(z) * .04), q => ms.forEach((m, i) => { const k = Math.max(0, q - i * .05); m.position.copy(a).lerp(z, k); m.position.y += Math.sin(k * Math.PI) * (.5 + (i % 2) * .4); m.position.z += Math.sin(k * Math.PI) * (i - 1.5) * .35; })); ms.forEach(drop);
          }
          const hit = z.clone(); hit.x += (Math.random() - .5) * .3; if (e.dmg > .5) H.sound.fx(e.kills ? 'boom' : 'hit'); if (e.dmg > .5) boom(hit, e.kills ? .75 : .32);
          v.g.rotation.y = e.u.s.planet ? 0 : -Math.atan2(e.u.fy, e.u.fx);
          w.n = e.left; const show = w.n; w.ships.forEach((m, i) => { m.visible = i < show; }); if (w.n <= 0 && !w.u.s.planet) { w.g.visible = false; w.stem.show(false); }
          hud(); await wait(e.kills ? .28 : .14);
        }
      }
    }
    function frame(now) {
      if (!live) return; requestAnimationFrame(frame);
      const dt = Math.min(.1, (now - last) / 1000); last = now; clock += dt;
      for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t += dt; const q = Math.min(1, f.t / f.len); f.step(q); if (q >= 1) { fx.splice(i, 1); f.done(); } }
      mark.scale.setScalar(1 + Math.sin(clock * 4) * .05);
      for (const v of views) {
        if (v.rings) v.rings.forEach((r, i) => { r.rotation.x += dt * (.3 + i * .15); r.rotation.y += dt * .2; });
        if (!v.tag.hidden) { const p = v.g.position, [x, y] = project(p.x, p.y + (v.u.s.warden ? 1 : .42), p.z); v.tag.style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
      }
      gl.render(scene, cam);
    }
    const fit = () => size(true); addEventListener('resize', fit);

    // ---------- The battle ----------
    try {
      hud(); turn = b.units.find(u => u.side === me && u.s.armed) || null; card(); turn = null; size(true); requestAnimationFrame(frame); await wait(.5);
      let u;
      while ((u = T.next(b, auto ? null : me))) {
        hud(); size(false);
        if (mine(u) && !auto && u.s.armed) {
          turn = u; off = new Set(); level = u.z; spots = T.reach(b, u); target = null; undo = null; hud();
          await new Promise(ok => { wake = ok; });
          if (leave) { hud(); await play(T.retreat(b, me)); break; }
          if (rest === u && !b.over) { rest = null; await play(T.command(b, u)); }
        } else { await wait(mine(u) ? .15 : .3); await play(T.command(b, u)); }
      }
      hud(); await wait(.4);
      const won = b.over.winner === me, lost = s => b.units.filter(q => q.side === s && !q.s.planet).reduce((a, q) => a + q.s.n0 - q.s.n, 0), base = b.units.find(q => q.s.planet && !q.s.warden), gone = base ? base.s.n0 - base.s.n : 0;
      const ships = n => `${n} ship${n === 1 ? '' : 's'}`, bases = s => (base && base.side === s && gone ? ` and ${gone} missile base${gone === 1 ? '' : 's'}` : '');
      cells.count = 0; $('tcard').innerHTML = `<h2>${b.over.left === me ? 'Your fleet withdrew' : won ? 'Victory' : 'Defeat'}</h2><p>You lost ${ships(lost(me))}${bases(me)}. They lost ${b.sides[1 - me].e < 0 ? (lost(1 - me) ? 'the Mootkeeper' : 'nothing') : ships(lost(1 - me)) + bases(1 - me)}${b.over.left === 1 - me ? ' and withdrew' : ''}.</p><div class="row"><button class="btn go grow" data-tfinish>Continue</button></div>`;
      await new Promise(ok => { wake = ok; });
      return b.over;
    } finally {
      live = false; removeEventListener('resize', fit); removeEventListener('keydown', keys); box.onclick = null;
      junk.forEach(o => o.dispose && o.dispose()); gl.dispose(); if (gl.forceContextLoss) gl.forceContextLoss(); box.hidden = true; box.innerHTML = '';
    }
  }
  H.battle = { run };
})(globalThis.H);
