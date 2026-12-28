/* Starmoot: interface. Map, panels, screens, dialogs and saving. */
(function (H) {
  const D = H.data, E = H.engine, AI = H.ai, A = H.art;
  const { BIOMES, BIOME_IDS, GRADES, MINERALS, FIELDS, FIELD_IDS, SPECIES, HULLS, ARMOR, WEAPONS, SPECIALS, TECH, DIFFICULTY } = D;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n0 = v => Math.round(v).toLocaleString('en-US');
  const plural = (n, w) => `${n0(n)} ${w}${Math.round(n) === 1 ? '' : 's'}`;
  const SND = H.sound, fx = n => SND.fx(n);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let G = null;
  const U = { sel: null, fleet: null, count: null, mode: null, screen: null, talk: null, said: '', cam: { x: 11, y: 7, z: 40 }, draft: null, troops: 0, newsOpen: true, threats: [], report: null };
  const me = () => G.empires[G.human];
  // A rival's home star keeps its survey name until you have been there or met them
  const nm = s => (s.alias && !me().explored[s.id] && !me().contact[s.home] ? s.alias : s.name);
  const spName = e => SPECIES[e.sp].name;
  const SL = [['Ships', '#4c7fe0'], ['Defence', '#7a5bc7'], ['Industry', '#d0812a'], ['Ecology', '#3d9a5b'], ['Research', '#d64a86']];
  const FOCUS = { balanced: 'Balanced', growth: 'Growth', research: 'Research', ships: 'Ships', defence: 'Defence' };

  // ---------- Saving: this browser at once, and the player's private cloud copy ----------
  // The game was first called Heliarch. This key and the mark below keep that name so that older saves still load.
  const KEY = 'heliarch.save.v1';
  // The tutorial's practice game (G.tut) has a place of its own and never replaces the player's game
  const PRACTICE = 'starmoot.tutorial.v1';
  let cloud = null, saveT = 0, cloudBusy = false, cloudNext = null, cloudSave = null, saveFailed = false;
  function pack() { return JSON.stringify({ at: Date.now(), G: { ...G, battles: [] } }); }
  function save(now) {
    clearTimeout(saveT);
    if (U.busy) return; // mid-turn, during a battle: the save from the start of the turn stands
    const run = () => { if (!G || U.busy) return; const s = pack(); try { localStorage.setItem(G.tut ? PRACTICE : KEY, s); saveFailed = false; } catch (e) { if (!cloud && !saveFailed) { saveFailed = true; toast('This browser could not save the game. Use Save to a file in the menu.'); } } if (now && !G.tut) toCloud(s); };
    if (now) run(); else saveT = setTimeout(run, 500);
  }
  // Cloud documents are limited to 256 KB, so long games on large maps are compressed
  async function zip(s) {
    const b = new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(t);
  }
  const unzip = t => new Response(new Blob([Uint8Array.from(atob(t), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  async function toCloud(s) {
    if (!cloud) return;
    if (cloudBusy) { cloudNext = s; return; }
    cloudBusy = true;
    try { await cloud.set(window.CompressionStream ? { gz: await zip(s) } : { json: s }); } catch (e) { }
    cloudBusy = false;
    if (cloudNext) { const x = cloudNext; cloudNext = null; toCloud(x); }
  }
  function readSave(s) { try { const o = JSON.parse(s); return o && o.G && o.G.v === 1 && o.G.stars && o.G.empires ? o : null; } catch (e) { return null; } }
  function localSave() { try { return readSave(localStorage.getItem(KEY)); } catch (e) { return null; } }

  // ---------- Save files: a copy the player keeps, to load here or on another device ----------
  let files = null; // the app's own way to save a file, when it has one
  const MARK = 'HELIARCH1:';
  // A file can come from anyone, so drop every character that could turn into markup
  function clean(v, depth) {
    if (depth > 12) throw Error('too deep');
    if (typeof v === 'string') return v.replace(/[<>"&`]/g, '');
    if (Array.isArray(v)) return v.map(x => clean(x, depth + 1));
    if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) if (k !== '__proto__') o[clean(k, 0)] = clean(v[k], depth + 1); return o; }
    return v;
  }
  // Returns { at, G } for a working save, or null
  async function openSave(text) {
    try {
      text = text.trim(); if (text.startsWith(MARK)) text = await unzip(text.slice(MARK.length));
      const o = readSave(text); if (!o) return null;
      const g = clean(o.G, 0), num = Number.isFinite, whole = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
      const good = num(g.turn) && num(g.w) && num(g.h) && whole(g.human, g.empires.length) && DIFFICULTY[g.difficulty] && g.stars.length <= 400
        && g.stars.every((s, i) => s.id === i && num(s.x) && num(s.y) && BIOMES[s.biome] && MINERALS[s.min] && num(s.pop) && num(s.size) && num(s.owner) && s.owner < g.empires.length)
        && g.empires.every((e, i) => e.id === i && SPECIES[e.sp] && num(e.treasury) && /^#[0-9a-f]{6}$/i.test(e.color) && Object.keys(e.known).every(k => TECH[k]) && e.designs.every(d => HULLS[d.hull] && d.s));
      if (!good) return null;
      g.battles = []; g.news = g.news || []; g.pending = g.pending || []; g.opts = g.opts || { retreat: true };
      if (!g.over) E.endTurn(JSON.parse(JSON.stringify(g))); // play a turn on a copy to prove that it runs
      return { at: num(o.at) ? o.at : 0, G: g };
    } catch (e) { return null; }
  }
  function saveFile() {
    const text = pack(), filename = `starmoot-${me().sp}-turn-${G.turn}.json`;
    if (!files && H.app) { H.app.saveFile(filename, text).then(how => { if (how === 'saved') toast(`Saved as ${filename}`); else if (how === 'failed') copySave(text, 'This browser could not save the file, but you can keep the save as text.'); }); return; }
    if (!files) { copySave(text, 'This view cannot save files, but you can keep the save as text.'); return; }
    files.save({ filename, data: text }).then(() => toast(`Saved as ${filename}`), e => {
      const c = e && e.code;
      if (c === 'declined') toast('Nothing was saved.');
      else if (c === 'rate_limited') toast('Another save is still open. Try again in a moment.');
      else copySave(text, 'This app could not save the file, but you can keep the save as text.');
    });
  }
  async function copySave(text, why) {
    let t = text; try { t = MARK + await zip(text); } catch (e) { }
    dialog(`<h2>Copy your save</h2><p>${why} Copy it into a note or a message to yourself, then paste it under Load a save.</p><textarea id="saveText" class="paste" readonly aria-label="Your save as text"></textarea><div class="row"><button class="btn go" data-copysave>Copy</button><button class="btn" data-close>Close</button></div>`);
    $('saveText').value = t;
  }
  function loadDialog() {
    dialog(`<h2>Load a save</h2><p>Choose a file you saved from Starmoot.</p><div class="row"><button class="btn go" data-pickfile>Choose a file</button><button class="btn" data-close>Cancel</button></div><input type="file" id="saveFile" hidden>
      <details><summary>Paste a copied save instead</summary><textarea id="pasteText" class="paste" aria-label="Paste your save"></textarea><button class="btn" data-pastesave>Check this save</button></details><p id="loadMsg" class="warn" role="alert"></p>`);
    $('saveFile').onchange = async ev => { const f = ev.target.files[0]; ev.target.value = ''; if (!f) return; if (f.size > 2e7) { $('loadMsg').textContent = 'That file is too large to be a Starmoot save.'; return; } let t = ''; try { t = await f.text(); } catch (e) { } offerLoad(t); };
  }
  async function offerLoad(text) {
    const o = await openSave(text), msg = $('loadMsg');
    if (!o) { if (msg) msg.textContent = 'That is not a working Starmoot save. Your current game is unchanged.'; return; }
    const e = o.G.empires[o.G.human], had = G || bestSave();
    dialog(`<div class="talk"><div class="face">${A.portrait(e.sp)}</div><div><h2>${esc(SPECIES[e.sp].name)}, turn ${n0(o.G.turn)}</h2><p style="margin-top:8px">${o.G.stars.length} stars, ${plural(o.G.empires.length - 1, 'rival')}${o.at ? `. Saved ${esc(new Date(o.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }))}` : ''}.</p></div></div>
      ${had ? '<p>This replaces the game you have now. To keep that one, save it to a file first.</p>' : ''}<div class="row"><button class="btn go" data-loadit>Load this game</button><button class="btn" data-close>Cancel</button></div>`);
    $('modal').onload_ = () => { onClose = null; closeDialog(); load(o.G); save(true); };
  }
  let parked = null; // the game the player left to open the tutorial, in case this browser cannot store it
  const bestSave = () => { if (parked) return { at: parked.at, G: parked.G }; const l = localSave(); return cloudSave && (!l || cloudSave.at > l.at) ? cloudSave : l; };
  async function openCloud() {
    try { if (window.claude && claude.use) claude.use('downloads').then(d => { files = d; }, () => { }); } catch (e) { }
    try {
      if (!window.claude || !claude.use) return;
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
      if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      const doc = db.doc('data/users/' + id + '/save');
      const snap = await doc.get();
      if (snap.exists) { const v = snap.data(); cloudSave = readSave(v.gz ? await unzip(v.gz) : v.json); }
      cloud = doc;
      if (!G) startScreen();
    } catch (e) { }
  }

  // ---------- Start screen ----------
  const pick = { sp: 'human', size: 'small', rivals: 3, diff: 'normal' };
  function chipsFor(sp) {
    const by = { A: [], B: [], D: [] };
    BIOME_IDS.forEach((b, i) => { const g = SPECIES[sp].grades[i]; if (by[g]) by[g].push(BIOMES[b].name); });
    return `<div class="chips">${by.A.map(b => `<span class="chip gA">${b}</span>`).join('')}${by.B.map(b => `<span class="chip gB">${b}</span>`).join('')}${by.D.map(b => `<span class="chip gD">${b}</span>`).join('')}</div>`;
  }
  function startScreen() {
    G = null; hideEnding(); $('game').hidden = true; const el = $('start'); el.hidden = false;
    const S = SPECIES[pick.sp], sv = bestSave(), top = el.scrollTop;
    el.innerHTML = `<canvas id="sky"></canvas><div class="in">
      <div><h1>Starmoot</h1><p class="lead">Lead one species from a single world to rule of the galaxy, by treaty or by force.</p>
        ${sv ? `<p style="margin-top:18px"><button class="btn" id="cont">Continue as the ${esc(SPECIES[sv.G.empires[0].sp].name)}, turn ${sv.G.turn | 0}</button></p>` : ''}
        <p style="margin-top:${sv ? 8 : 18}px"><button class="btn" id="tutor">${practice() ? 'Continue the tutorial' : 'New here? Play the tutorial'}</button></p>
        <p class="row" style="margin-top:8px"><button class="btn" id="loadf">Load a save</button> <button class="btn" data-wiki="">Encyclopedia</button> <button class="btn" data-mute></button>${H.app && H.app.canInstall() ? ' <button class="btn" id="install">Install</button>' : ''}</p>
        <div class="opts"><div><label id="l0">Galaxy: ${D.GALAXIES[pick.size].stars} stars</label><div class="seg" role="group" aria-labelledby="l0">${Object.keys(D.GALAXIES).map(k => `<button data-size="${k}" aria-pressed="${pick.size === k}">${D.GALAXIES[k].name}</button>`).join('')}</div></div>
        <div><label id="l1">Rival empires</label><div class="seg" role="group" aria-labelledby="l1">${D.GALAXIES[pick.size].rivals.map(n => `<button data-riv="${n}" aria-pressed="${pick.rivals === n}">${n}</button>`).join('')}</div></div>
        <div><label id="l2">Difficulty: ${DIFFICULTY[pick.diff].desc.toLowerCase()}</label><div class="seg" role="group" aria-labelledby="l2">${Object.keys(DIFFICULTY).map(k => `<button data-diff="${k}" aria-pressed="${pick.diff === k}">${DIFFICULTY[k].name}</button>`).join('')}</div></div>
        <button class="btn go" id="begin">Begin as the ${S.name}</button></div></div>
      <div style="display:grid;gap:18px"><div class="pickd"><div class="big">${A.portrait(pick.sp)}</div><div><h2>${S.name}</h2><p style="margin-top:6px">${S.blurb}</p>
        <ul>${S.perks.map(p => `<li>${p}</li>`).join('')}${S.flaws.map(p => `<li class="f">${p}</li>`).join('')}</ul></div></div>
        <div><p class="small" style="margin-bottom:6px">Worlds: ideal and good in green, hostile in red, the rest are harsh</p>${chipsFor(pick.sp)}</div>
        <div class="species">${Object.keys(SPECIES).map(k => `<button data-sp="${k}" aria-pressed="${pick.sp === k}">${A.portrait(k)}<span>${SPECIES[k].name}</span></button>`).join('')}</div></div></div>`;
    el.scrollTop = top;
    paintSky(); SND.refresh();
    el.onclick = ev => {
      const b = ev.target.closest('button'); if (!b || 'mute' in b.dataset || 'wiki' in b.dataset) return;
      if (b.dataset.sp) pick.sp = b.dataset.sp; else if (b.dataset.size) { pick.size = b.dataset.size; pick.rivals = D.GALAXIES[pick.size].usual; } else if (b.dataset.riv) pick.rivals = +b.dataset.riv; else if (b.dataset.diff) pick.diff = b.dataset.diff;
      else if (b.id === 'loadf') { loadDialog(); return; }
      else if (b.id === 'tutor') { openTutorial(); return; }
      else if (b.id === 'install') { H.app.install(dialog); return; }
      else if (b.id === 'cont') { load(bestSave().G); return; }
      else if (b.id === 'begin') { if (bestSave() && !bestSave().G.over && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Replace your saved game?'; return; } begin(); return; }
      startScreen();
    };
  }
  function nebula(g, w, h, seed) {
    // Coloured clouds, drawn small and scaled up
    const q = document.createElement('canvas'), W = q.width = Math.round(Math.sqrt(36000 * w / h)), HH = q.height = Math.round(36000 / W), c = q.getContext('2d'), im = c.createImageData(W, HH);
    for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) {
      const a = A.fbm(x / 62, y / 62, 1, seed, 5), b = A.fbm(x / 48 + 9, y / 48, 4, seed + 3, 4), i = (y * W + x) * 4;
      const r = Math.max(0, a - .46) * 3.1, t = Math.max(0, b - .5) * 2.6;
      im.data[i] = 21 + r * 84 + t * 4; im.data[i + 1] = 17 + r * 24 + t * 46; im.data[i + 2] = 28 + r * 46 + t * 58; im.data[i + 3] = 255;
    }
    c.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(q, 0, 0, w, h);
    let s = seed; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < w * h / 2600; i++) { g.globalAlpha = .15 + R() * .6; g.fillStyle = R() > .8 ? '#ffd9c0' : '#fff'; const z = R() > .94 ? 1.8 : R() * 1.1 + .3; g.beginPath(); g.arc(R() * w, R() * h, z, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }
  function paintSky() {
    const c = $('sky'); if (!c) return; const el = $('start'), w = c.width = el.clientWidth, h = c.height = Math.max(el.clientHeight, 300), g = c.getContext('2d');
    nebula(g, w, h, 77); const S = SPECIES[pick.sp], r = Math.round(Math.min(620, Math.max(w * .5, 320)));
    g.globalAlpha = .9; g.drawImage(A.planet(S.home, 4242, 420, 90), -r * .3, h - r * .62, r, r); g.globalAlpha = 1;
    const sh = g.createLinearGradient(0, 0, w, 0); sh.addColorStop(0, '#0f0c1688'); sh.addColorStop(.5, '#0f0c16aa'); sh.addColorStop(1, '#0f0c16cc'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
  }
  function begin() {
    load(fresh({ seed: Math.floor(Math.random() * 2 ** 31), species: pick.sp, rivals: pick.rivals, difficulty: pick.diff, size: pick.size })); save(true); help(true);
  }
  // A new game with its first research and home world already set up
  function fresh(opts) {
    const g = E.newGame(opts);
    G = g; const e = me();
    G.pending = [];
    FIELD_IDS.forEach(f => { e.res[f].tech = AI.pickTech(G, e, f); });
    const home = G.stars[e.home]; home.build = 1; home.focus = 'balanced'; home.quota = 0; E.governor(G, home);
    return g;
  }
  function load(g) {
    if (!g.tut) parked = null;
    ringed = null; seenAt = '';
    G = g; G.battles = G.battles || [];
    // Games from before 27 December 2026 used other names for the guarded world and its guardian
    for (const x of G.stars) if (x.cradle && x.name === 'The Cradle') x.name = 'Starmoot';
    for (const n of [...(G.news || []), ...(G.log || [])]) if (typeof n.text === 'string') n.text = n.text.replace(/\bWarden\b/g, 'Mootkeeper').replace(/The Cradle/g, 'Starmoot');
    Object.assign(U, { sel: me().home, fleet: null, mode: null, screen: null, talk: null, draft: null, split: null, report: null });
    hideEnding(); $('start').hidden = true; $('game').hidden = false; bg = null;
    if (!G.stars[U.sel]) U.sel = 0;
    if (!G.over) govern();
    size(); refresh(); fit();
    const hs = G.stars[me().home]; if (U.cam.z < 34) { U.cam = { x: hs.x, y: hs.y, z: 40 }; hold(); }
    if (G.over) gameOver(); else queue = G.pending.slice(), next();
  }
  function help(first) {
    dialog(`<h2>${first ? 'Your first turns' : 'How to play'}</h2>
      <p><b>Expand.</b> Click your colony ship, then a star in range. When it arrives, press Settle. Check how well the planet suits your species first.</p>
      <p><b>Produce.</b> Each colony splits its output between ships, defence, industry, ecology and research. Auto manage keeps the planet clean, terraforms and builds factories, then follows the focus you pick. Turn it off to set the ratios yourself, and lock a colony to prevent accidental changes.</p>
      <p><b>Research.</b> Six sciences run at once. No empire sees the whole tree, so trade, steal or capture what you are missing.</p>
      <p><b>Talk.</b> Trade first, then treaties. Relations drift with what you do, and betrayal is remembered.</p>
      <p><b>Fight.</b> Before a battle you can take command on a 3D grid with three altitudes. Use asteroids for cover, and strike from behind, where shields count half. Or let it play out automatically.</p>
      <p><b>Win.</b> Conquer everyone, or win two thirds of the vote in the galactic council, which meets every 25 turns once most stars are settled.</p>
      <div class="row"><button class="btn go" data-close>${first ? 'Take command' : 'Close'}</button>${G.tut ? '' : '<button class="btn" data-tut="open">Play the tutorial</button>'}<button class="btn" data-wiki="">Encyclopedia</button></div>`);
  }

  // ---------- Tutorial: a practice game with a coach above the map ----------
  const TUT = H.tutorial;
  let ringed = null, seenAt = ''; // the star the coach points at, and what it last scrolled to
  const practice = () => { try { const o = readSave(localStorage.getItem(PRACTICE)); return o && o.G.tut && !o.G.over ? o.G : null; } catch (e) { return null; } };
  function openTutorial() {
    const old = practice(); if (!old) return startTutorial();
    dialog(`<h2>Continue the tutorial?</h2><p>You stopped at step ${Math.min(old.tut.i + 1, TUT.STEPS.length)} of ${TUT.STEPS.length}.</p><div class="row"><button class="btn go" data-tut="resume">Continue</button><button class="btn" data-tut="restart">Start over</button><button class="btn" data-close>Cancel</button></div>`);
  }
  // Keeps the player's own game before the practice game takes the screen
  function park() { if (G && !G.tut) { save(true); parked = { at: Date.now(), G }; } }
  function startTutorial() { park(); const g = fresh(TUT.GAME); TUT.setup(g); load(g); save(true); }
  function dropPractice() { try { localStorage.removeItem(PRACTICE); } catch (e) { } }
  function step(to) {
    const t = G.tut; t.i = to; seenAt = ''; $('toast').hidden = true; // an old message must not cover what comes next
    if (to >= TUT.STEPS.length) { save(); coach(); return finishTutorial(); }
    const s = TUT.STEPS[to]; t.was = !!(s.done && s.done(G, U)); // already done: let the player read it and move on
    if (s.enter && !(t.in || (t.in = {}))[to]) { t.in[to] = 1; s.enter(G, U); t.was = false; queue = G.pending.slice(); save(); return next(); }
    changed();
  }
  function coach() {
    const el = $('coach'), t = G.tut, s = t && TUT.STEPS[t.i], tall = el.offsetHeight;
    document.querySelectorAll('.coached').forEach(x => x.classList.remove('coached'));
    ringed = null; el.hidden = !s; if (!s) $('game').classList.remove('aim');
    if (s) {
      if (s.done && !t.was && $('modal').hidden && !U.busy && s.done(G, U)) return step(t.i + 1);
      const v = s.view(G, U), act = v.next || t.was, html = `<div class="ctext"><p class="small">Step ${t.i + 1} of ${TUT.STEPS.length}</p><h3>${esc(s.title)}</h3><p>${esc(v.text)}</p></div>
        <div class="cbtns">${t.i ? '<button class="btn" data-coach="back">Back</button>' : ''}<button class="btn ${act ? 'go' : ''}" data-coach="next">${act ? (typeof v.next === 'string' ? v.next : 'Next') : 'Skip'}</button><button class="btn" data-coach="leave">Leave</button></div>`;
      if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
      ringed = v.star ?? null; $('game').classList.toggle('aim', ringed != null && !U.screen);
      const at = v.at && document.querySelector(v.at); if (at) at.classList.add('coached');
      // Bring what the coach points at into view, once, so that it never fights the player's own scrolling
      const key = t.i + '|' + (v.at || '') + '|' + (v.star ?? '') + '|' + !!at + '|' + $('panel').hidden;
      if (key !== seenAt) { seenAt = key; if (at && at.closest('#panel,#screen')) at.scrollIntoView({ block: 'center' }); if (ringed != null && !U.screen) frame(G.stars[ringed], G.stars[me().home]); }
    }
    if (el.offsetHeight !== tall) { size(); if (!U.screen) hold(); draw(); }
  }
  // Move the map just enough to show both stars
  function frame(a, b) {
    size(); const [w, h] = free(), z = Math.min(U.cam.z, (w - 110) / Math.max(.1, Math.abs(a.x - b.x)), Math.max(40, h - 130) / Math.max(.1, Math.abs(a.y - b.y)));
    U.cam = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 20 / z, z: Math.max(minZ, z) }; draw();
  }
  function coachClick(ev) {
    const b = ev.target.closest('[data-coach]'); if (!b || U.busy || !$('modal').hidden) return; const i = G.tut.i;
    if (b.dataset.coach === 'next') step(i + 1); else if (b.dataset.coach === 'back') step(i - 1);
    else dialog(`<h2>Leave the tutorial?</h2><p>Your place is kept, so you can continue later.</p><div class="row"><button class="btn go" data-close>Keep playing</button>${bestSave() ? '<button class="btn" data-tut="mine">Back to your game</button>' : ''}<button class="btn" data-tut="start">Leave for the start screen</button></div>`);
  }
  function finishTutorial() {
    const sv = bestSave(), live = sv && !sv.G.over;
    dialog(`<h2>You know the basics</h2><p>Everything else follows the same pattern: choose something on the map or in a screen, give an order, end the turn. The ? at the top opens the encyclopedia, which explains everything in the game.</p>
      <div class="row">${live ? '<button class="btn go" data-tut="mine">Back to your game</button>' : ''}<button class="btn ${live ? '' : 'go'}" data-tut="new">Start a new game</button><button class="btn" data-tut="keep">Keep playing this one</button></div>`);
  }
  function tutorial(what, b) {
    const shut = () => { onClose = null; closeDialog(); };
    if (what === 'open') { shut(); return openTutorial(); }
    if (what === 'resume') { const g = practice(); shut(); park(); load(g); if (g.tut.i >= TUT.STEPS.length) finishTutorial(); return; }
    if (what === 'restart') { shut(); return startTutorial(); }
    if (what === 'keep') {
      const sv = bestSave(); if (sv && !sv.G.over && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Replace your saved game?'; return; }
      shut(); delete G.tut; parked = null; dropPractice(); save(true); return refresh();
    }
    if (G.tut.i >= TUT.STEPS.length) dropPractice(); else save(true);
    const sv = bestSave(); shut(); if (what === 'mine' && sv) load(sv.G); else startScreen();
  }

  // ---------- Map ----------
  let cv, g2, W = 0, HT = 0, dpr = 1, bg = null, raf = 0;
  function size() {
    cv = $('map'); dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; HT = cv.clientHeight; cv.width = W * dpr; cv.height = HT * dpr; g2 = cv.getContext('2d');
  }
  const free = () => { const p = $('panel'); if (p.hidden) return [W, HT]; return W > 900 ? [W - 380, HT] : [W, HT - (p.offsetHeight || HT * .56)]; };
  function fit() { const [w, h] = free(); U.cam = { x: G.w / 2, y: G.h / 2, z: Math.min(w / (G.w + .6), h / (G.h + 1.4)) }; minZ = Math.min(14, U.cam.z); }
  let minZ = 14;
  // Keep the view inside the galaxy
  function hold() { const [w, h] = free(), a = w / U.cam.z / 2 - 1, b = h / U.cam.z / 2 - 1.2; U.cam.x = a * 2 > G.w ? G.w / 2 : E.clamp(U.cam.x, a, G.w - a); U.cam.y = b * 2 > G.h ? G.h / 2 : E.clamp(U.cam.y, b, G.h - b); }
  const sx = x => (x - U.cam.x) * U.cam.z + free()[0] / 2, sy = y => (y - U.cam.y) * U.cam.z + free()[1] / 2;
  const wx = x => (x - free()[0] / 2) / U.cam.z + U.cam.x, wy = y => (y - free()[1] / 2) / U.cam.z + U.cam.y;
  const draw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (G && !$('game').hidden) paint(); }); };
  const tint = {};
  function glow(c) { if (tint[c]) return tint[c]; const k = document.createElement('canvas'); k.width = k.height = 96; const g = k.getContext('2d'), r = g.createRadialGradient(48, 48, 0, 48, 48, 48); r.addColorStop(0, '#fff'); r.addColorStop(.09, '#fff'); r.addColorStop(.17, c); r.addColorStop(.36, c + '44'); r.addColorStop(1, c + '00'); g.fillStyle = r; g.fillRect(0, 0, 96, 96); return tint[c] = k; }
  function seen(p) { return E.visible(G, p); }
  function paint() {
    const g = g2, z = U.cam.z, e = me(); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!bg || bg.width !== Math.round(W)) { bg = document.createElement('canvas'); bg.width = W; bg.height = HT; nebula(bg.getContext('2d'), W, HT, (Math.abs(G.seed | 0) % 9000) + 5); }
    g.drawImage(bg, 0, 0, W, HT);
    // Territory
    const lay = paint.lay || (paint.lay = document.createElement('canvas')), k = .5; lay.width = W * k; lay.height = HT * k; const lg = lay.getContext('2d');
    for (const o of G.empires) {
      if (!o.alive || (o !== e && !e.contact[o.id])) continue;
      const own = G.stars.filter(s => s.owner === o.id && (o === e || e.explored[s.id] || e.contact[o.id]));
      for (const [rad, al] of [[1.5, .2], [1.42, .16]]) {
        lg.clearRect(0, 0, lay.width, lay.height); lg.fillStyle = lg.strokeStyle = o.color; lg.lineCap = 'round';
        for (const s of own) { lg.beginPath(); lg.arc(sx(s.x) * k, sy(s.y) * k, rad * z * k, 0, 7); lg.fill(); }
        lg.lineWidth = rad * z * k * .9; for (const s of own) for (const q of own) if (s.id < q.id && E.dist(s, q) < 3.8) { lg.beginPath(); lg.moveTo(sx(s.x) * k, sy(s.y) * k); lg.lineTo(sx(q.x) * k, sy(q.y) * k); lg.stroke(); }
        g.globalAlpha = al; g.drawImage(lay, 0, 0, W, HT);
      }
      g.globalAlpha = 1;
    }
    // Reach while choosing a destination
    let fuel = false, spd = 0, from = null;
    if (U.mode === 'fleet') { const f = curFleet(); if (f) { const st = E.fleetStats(G, { owner: f.owner, ships: U.count }); fuel = st.fuel; spd = st.speed; from = f; } }
    if (U.mode === 'troops') { from = G.stars[U.sel]; spd = E.fx(e).speed; }
    const reach = s => !from || E.inRange(G, e, s, fuel);
    // Flight paths
    for (const f of [...G.fleets.filter(f => f.at == null), ...G.troops]) {
      if (f.owner !== e.id && !seen(f)) continue;
      const d = G.stars[f.to], mine = f.owner === e.id; if (mine) { g.strokeStyle = '#ffffff90'; g.setLineDash([4, 6]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(sx(f.x), sy(f.y)); g.lineTo(sx(d.x), sy(d.y)); g.stroke(); g.setLineDash([]); }
    }
    const S = Math.max(.42, Math.min(1.35, z / 44));
    const labels = [];
    for (const s of G.stars) {
      const x = sx(s.x), y = sy(s.y), known = e.explored[s.id], own = s.owner >= 0 && (s.owner === e.id || e.contact[s.owner]) ? G.empires[s.owner] : null;
      g.globalAlpha = reach(s) ? 1 : .28;
      if (ringed === s.id) { g.globalAlpha = 1; g.strokeStyle = '#ffcf5a'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 34 * S, 0, 7); g.stroke(); g.globalAlpha = reach(s) ? 1 : .28; }
      if (U.sel === s.id && U.fleet == null) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 25 * S, 0, 7); g.stroke(); }
      const gl = glow(s.color), r = 58 * S * (s.cradle ? 1.4 : 1); g.drawImage(gl, x - r / 2, y - r / 2, r, r);
      if (known) { const p = A.planet(s.biome, s.look, 56, 0), q = 25 * S; g.drawImage(p, x + 5 * S, y - 1 * S, q, q); }
      if (e.rally === s.id && E.canRally(G, s)) { const a = x - 19 * Math.max(S, .8), b = y - 6; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(a, b); g.lineTo(a, b - 19); g.stroke(); g.fillStyle = '#ffcf5a'; g.beginPath(); g.moveTo(a, b - 20); g.lineTo(a + 13, b - 15.5); g.lineTo(a, b - 11); g.fill(); }
      if (s.guarded) A.warden(g, x + 20 * S, y - 18 * S, 11 * S, 1);
      g.textAlign = 'center'; g.font = `600 ${Math.round(14 * Math.max(.92, Math.min(1.1, S)))}px "Schibsted Grotesk",system-ui`;
      labels.push({ s, x, y: y + 37 * Math.max(S, .55), own, known, a: g.globalAlpha }); g.globalAlpha = 1;
    }
    // Enemies on their way, and the worlds they are heading for
    for (const t of U.threats) {
      const s = G.stars[t.star], x = sx(s.x), y = sy(s.y); g.strokeStyle = '#ff5a40'; g.lineWidth = 2.5;
      g.setLineDash([9, 6]); for (const q of t.parts) if (q.eta) { g.beginPath(); g.moveTo(sx(q.x), sy(q.y)); g.lineTo(x, y); g.stroke(); } g.setLineDash([]);
      g.lineWidth = 3.5; g.beginPath(); g.arc(x, y, 31 * S, 0, 7); g.stroke();
    }
    // Names: the most important first, skipping any that would overlap
    const boxes = [], rank = l => (l.s.id === U.sel || l.s.id === ringed ? 0 : l.s.owner === e.id ? 1 : l.s.cradle ? 2 : l.own ? 3 : l.known ? 4 : 5);
    for (const l of labels.sort((a, b) => rank(a) - rank(b))) {
      const { s, x, y, own, known } = l, lab = nm(s), bw = g.measureText(lab).width / 2 + 3;
      if (boxes.some(b => Math.abs(b.y - y) < 15 && Math.abs(b.x - x) < b.w + bw)) continue;
      boxes.push({ x, y, w: bw }); g.globalAlpha = l.a;
      g.lineWidth = 4; g.strokeStyle = '#0f0c16cc'; g.lineJoin = 'round'; g.strokeText(lab, x, y); g.fillStyle = own ? A.shade(own.color, .45) : known ? '#fff' : '#b3adc0'; g.fillText(lab, x, y);
      g.globalAlpha = 1;
    }
    // Distance label under the pointer
    if (from && U.hover != null && reach(G.stars[U.hover]) && U.hover !== (U.mode === 'troops' ? U.sel : from.at)) {
      const d = G.stars[U.hover], t = E.eta(from, d, spd || 1); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(sx(from.x), sy(from.y)); g.lineTo(sx(d.x), sy(d.y)); g.stroke();
      tag(g, plural(t, 'turn'), (sx(from.x) + sx(d.x)) / 2, (sy(from.y) + sy(d.y)) / 2);
    }
    // Fleets
    hits = [];
    const at = {};
    for (const f of G.fleets) {
      if (f.owner !== e.id && !seen(f)) continue;
      const o = G.empires[f.owner]; let x = sx(f.x), y = sy(f.y), rot = 0;
      if (f.at != null) { const i = at[f.at] = (at[f.at] || 0) + 1; x += Math.max(27 * S, 23); y -= Math.max(20 * S, 17) + (i - 1) * Math.max(17 * S, 15); } else { const d = G.stars[f.to]; rot = Math.atan2(d.y - f.y, d.x - f.x); if (f.fresh) { const q = Math.max(24 * S, 24); x += Math.cos(rot) * q; y += Math.sin(rot) * q; } }
      let hull = 0; for (const q in f.ships) hull = Math.max(hull, o.designs[q].hull);
      if (U.fleet === f.id) { g.fillStyle = '#ffffff38'; g.beginPath(); g.arc(x, y, 18 * S, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
      A.ship(g, o.sp, hull, x, y, (20 + hull * 3) * S, 1, { rot, color: o.color, engine: f.at == null });
      const n = E.shipCount(f); if (n > 1) { g.font = '700 13px "Schibsted Grotesk",system-ui'; g.textAlign = 'left'; g.lineWidth = 3; g.strokeStyle = '#0f0c16'; g.strokeText(n, x + 13 * S, y + 5); g.fillStyle = '#fff'; g.fillText(n, x + 13 * S, y + 5); }
      hits.push({ x, y, r: 17 * S, f });
    }
    for (const t of G.troops) { if (t.owner !== e.id && !seen(t)) continue; const o = G.empires[t.owner], x = sx(t.x), y = sy(t.y); g.fillStyle = o.color; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); tag(g, t.n + 'M', x, y - 17); }
    for (const t of U.threats) { const s = G.stars[t.star]; tag(g, t.siege ? 'Under attack' : `${t.ships ? 'Attack' : 'Invasion'} in ${plural(t.eta, 'turn')}`, sx(s.x), sy(s.y) + 37 * Math.max(S, .55) + 17, '#d92f17', '#fff'); }
  }
  function tag(g, t, x, y, back, ink) { g.font = '700 13px "Schibsted Grotesk",system-ui'; const w = g.measureText(t).width + 14; g.fillStyle = back || '#fff'; g.beginPath(); g.roundRect(x - w / 2, y - 11, w, 22, 7); g.fill(); g.fillStyle = ink || '#1d1826'; g.textAlign = 'center'; g.fillText(t, x, y + 4.5); }
  let hits = [];
  function starNear(x, y, r) { let b = null, bd = r || 32; for (const s of G.stars) { const d = Math.hypot(sx(s.x) - x, sy(s.y) + 4 - y); if (d < bd) { bd = d; b = s; } } return b; }
  function bindMap() {
    const c = $('map'), pts = new Map(); let moved = 0, pinch = 0;
    const pos = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const zoom = (f, x, y) => { const a = wx(x), b = wy(y); U.cam.z = Math.max(minZ, Math.min(130, U.cam.z * f)); U.cam.x += a - wx(x); U.cam.y += b - wy(y); clampCam(); draw(); };
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, pos(e)); if (pts.size === 1) moved = 0; });
    c.addEventListener('pointermove', e => {
      const p = pos(e), q = pts.get(e.pointerId);
      if (!q) { const s = G && starNear(...p); const h = s ? s.id : null; c.style.cursor = s || hits.some(k => Math.hypot(k.x - p[0], k.y - p[1]) < k.r) ? 'pointer' : 'grab'; if (h !== U.hover) { U.hover = h; if (U.mode) draw(); } return; }
      if (pts.size === 1) { const dx = p[0] - q[0], dy = p[1] - q[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved > 6) { U.cam.x -= dx / U.cam.z; U.cam.y -= dy / U.cam.z; clampCam(); draw(); } }
      pts.set(e.pointerId, p);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; moved = 99; }
    });
    const up = e => { const had = pts.delete(e.pointerId); pinch = 0; if (had && e.type === 'pointerup' && moved <= 6 && !pts.size) click(...pos(e)); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0015), ...pos(e)); }, { passive: false });
    $('zin').onclick = () => zoom(1.3, free()[0] / 2, free()[1] / 2); $('zout').onclick = () => zoom(1 / 1.3, free()[0] / 2, free()[1] / 2); $('zfit').onclick = () => { fit(); draw(); };
  }
  function clampCam() { U.cam.x = E.clamp(U.cam.x, 0, G.w); U.cam.y = E.clamp(U.cam.y, 0, G.h); }
  function click(x, y) {
    const s = starNear(x, y), S = Math.max(.42, Math.min(1.35, U.cam.z / 44));
    // Everything under the finger, best guess first. Stars and planets win over ships unless the ship is clearly closer.
    const under = hits.map(k => ({ f: k.f, d: Math.hypot(k.x - x, k.y - y), r: k.r + 4 })).filter(k => k.d < k.r).map(k => ({ ...k, d: k.d + 5 }));
    if (s) { const px = sx(s.x), py = sy(s.y); under.push({ s, d: Math.min(Math.hypot(px - x, py - y), Math.hypot(px + 17 * S - x, py + 11 * S - y)) }); }
    under.sort((a, b) => a.d - b.d);
    // Tapping the same spot again moves on to the next thing there
    const again = tapAt && Math.hypot(tapAt.x - x, tapAt.y - y) < 16, was = under.findIndex(k => (k.f ? k.f.id === U.fleet : U.fleet == null && k.s.id === U.sel));
    tapAt = { x, y };
    const top = under.length && again && was >= 0 ? under[(was + 1) % under.length] : under[0];
    const here = U.mode === 'fleet' && s && curFleet() && curFleet().at === s.id;
    if (U.mode === 'fleet' && s && !here) {
      const f = curFleet(); if (!f) return;
      const st = E.fleetStats(G, { owner: f.owner, ships: U.count });
      if (!st.n) { toast('Choose at least one ship to send.'); return; }
      if (f.at == null && !E.fx(me()).relay) { toast('Ships in flight cannot turn back without a hyperspace relay.'); return; }
      const mv = E.sendFleet(G, f, U.count, s.id);
      if (!mv) { toast(`${nm(s)} is out of range. It is ${E.rangeTo(G, me(), s).toFixed(1)} parsecs from your nearest colony, and these ships reach ${E.fx(me()).range + (st.fuel ? 3 : 0)}.`); return; }
      fx('move');
      if (st.colony && s.owner < 0 && me().explored[s.id] && !E.canSettle(me(), s)) toast(`Your species cannot settle ${s.name} yet.`);
      const rest = G.fleets.find(q => q.id === f.id); U.fleet = rest ? rest.id : null; if (rest) U.count = { ...rest.ships }; else { U.mode = null; U.sel = s.id; }
      changed(); return;
    }
    if (U.mode === 'troops' && s) {
      const a = G.stars[U.sel], o = s.owner;
      if (s.id === a.id) return;
      if (o < 0) { toast('Only a colony ship can found a colony. Send people to one of your worlds, or to an enemy world to invade.'); return; }
      if (o !== G.human && !E.atWar(G, o, G.human)) { toast(`You are not at war with the ${spName(G.empires[o])}. Declare war first.`); return; }
      if (!E.sendTroops(G, a.id, s.id, U.troops)) toast(`${nm(s)} is out of range.`); else { U.mode = null; fx('move'); }
      changed(); return;
    }
    if (top && top.f) { selectFleet(top.f); return; }
    U.fleet = null; U.mode = null; U.sel = top ? top.s.id : null;
    refresh();
  }
  let tapAt = null;
  const curFleet = () => G.fleets.find(f => f.id === U.fleet);
  function selectFleet(f) { U.fleet = f.id; U.count = { ...f.ships }; U.mode = f.owner === G.human ? 'fleet' : null; if (f.at != null) U.sel = f.at; refresh(); }

  // ---------- Frame ----------
  const NAV = [['colonies', 'Colonies'], ['research', 'Research'], ['ships', 'Ships'], ['diplomacy', 'Diplomacy']];
  // Set the ratios the coming turn will use, so taxes, orders and moved sliders never show a stale split
  function govern() { const up = E.upkeep(G, me()); for (const s of G.stars) if (s.owner === G.human) E.governor(G, s, up); }
  function changed() { if (!G.over) govern(); save(); refresh(); }
  function refresh() {
    const act = document.activeElement, keep = act && act.id && act.closest('#panel,#screen') ? act.id : null;
    const e = me(), up = E.upkeep(G, e);
    const inc = income(up); U.threats = G.over ? [] : E.threats(G);
    $('stats').innerHTML = `<div><span>Turn</span><b>${G.turn}</b></div><div><span>Treasury</span><b>${n0(e.treasury)} ${Math.abs(inc) >= .5 ? `<span class="${inc < 0 ? 'warn' : 'good'}">${inc < 0 ? '−' : '+'}${n0(Math.abs(inc))}</span>` : ''}</b></div>
      <div class="opt2"><span>Output</span><b>${n0(up.total)}</b></div><div class="opt2"><span>Upkeep</span><b>${Math.round(up.rate * 100)}%</b></div><div class="opt2"><span>Population</span><b>${n0(E.popOf(G, e.id))}M</b></div>`;
    $('nav').innerHTML = [['map', 'Galaxy'], ...NAV].map(([k, t]) => `<button data-nav="${k}" aria-pressed="${(U.screen || 'map') === k}">${t}${k === 'map' && U.threats.length ? `<i class="badge" aria-label="${plural(U.threats.length, 'warning')}">${U.threats.length}</i>` : ''}</button>`).join('');
    panel(); screen(); alerts(); newsList(); hint(); draw(); $('endTurn').textContent = G.over ? 'See the ending' : 'End turn'; coach();
    if (keep && $(keep) && document.activeElement !== $(keep)) $(keep).focus({ preventScroll: true });
  }
  function income(up) { const e = me(); let t = up.total * e.tax / 100 * .6; for (const o of G.empires) if (o !== e && o.alive && e.contact[o.id]) t += E.tradeIncome(G, e, o.id); return t; }
  const KIND = { science: '#ff86bd', battle: '#ff6a4d', war: '#ff3b2d', conquest: '#ff6a4d', diplo: '#6fb1ff', event: '#ffcf5a', colony: '#6bd592', build: '#a98cff', ships: '#8fb0f5', explore: '#7fe0d6', spy: '#c5a2ff' };
  function newsList() {
    const el = $('news'); el.hidden = !!U.screen;
    el.innerHTML = byWeight().map(newsLine).join('');
  }
  // The turn's news as positions in G.news: the most important first, then the latest
  const byWeight = () => G.news.map((n, i) => i).sort((a, b) => (G.news[b].level || 0) - (G.news[a].level || 0) || b - a);
  function newsLine(i) { const n = G.news[i]; return `<button data-n="${i}" class="${n.level === 2 ? 'urgent' : n.level ? 'major' : ''}" style="--c:${KIND[n.kind] || '#8d879b'}">${esc(n.text)}${n.battle && G.battles.some(b => b.id === n.battle && !b.tac) ? ' <u>Watch</u>' : ''}</button>`; }
  function openNews(i) {
    const n = G.news[i], w = n.battle && G.battles.find(x => x.id === n.battle && !x.tac);
    if (w) watch(w); else if (n.star != null) look(n.star); else if (n.kind === 'science') go('research'); else if (n.kind === 'diplo' || n.kind === 'war' || n.kind === 'spy') go('diplomacy');
  }
  // Shows a world on the map
  function look(id) { Object.assign(U, { screen: null, talk: null, said: '', fleet: null, mode: null, sel: id }); refresh(); const s = G.stars[id]; U.cam.x = s.x; U.cam.y = s.y; hold(); draw(); }

  // ---------- Warnings ----------
  const SIGN = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.500 22 20.500H2z"/><path d="M12 10v4.500M12 17.500v.1"/></svg>';
  function threatText(t) {
    const s = G.stars[t.star], who = t.who.map(i => spName(G.empires[i])).join(' and '), when = n => (n ? `in ${plural(n, 'turn')}` : 'now');
    const guard = E.fleetAt(G, G.human, s.id), pw = guard ? E.fleetStats(G, guard).power : 0;
    return {
      title: t.siege ? `${s.name} is under attack` : t.ships ? `Attack on ${s.name} ${when(t.eta)}` : `Invasion of ${s.name} ${when(t.eta)}`,
      them: `${who}: ${[t.ships ? `${plural(t.ships, 'ship')}, strength ${n0(t.power)}` : '', t.troops ? `${n0(t.troops)}M soldiers${t.ships ? ` landing ${when(t.land)}` : ''}` : ''].filter(Boolean).join(', and ')}.`,
      you: `You have ${s.bases ? plural(s.bases, 'missile base') : 'no missile bases'}, ${pw ? `ships of strength ${n0(pw)}` : 'no warships'} and ${n0(s.pop)}M people there.`
    };
  }
  function alerts() {
    const el = $('alerts'), T = U.threats, max = W > 900 ? 3 : 1; el.hidden = !!U.screen || (!T.length && !G.news.length);
    if (el.hidden) { el.innerHTML = ''; return; }
    el.innerHTML = T.slice(0, max).map(t => { const x = threatText(t); return `<button class="alert" data-look="${t.star}">${SIGN}<span><b>${esc(x.title)}</b><span>${esc(x.them)}</span></span></button>`; }).join('')
      + `<div class="row">${T.length > max ? `<button class="pill hot" data-report>All ${T.length} warnings</button>` : ''}${G.news.length ? `<button class="pill newsbtn" data-report>${plural(G.news.length, 'report')}</button>` : ''}</div>`;
  }
  // Everything that happened this turn. It opens by itself when something needs the player.
  function report() {
    const list = byWeight(), big = list.filter(i => G.news[i].level), rest = list.filter(i => !G.news[i].level), bad = U.threats.length || big.some(i => G.news[i].level === 2);
    dialog(`<h2>${bad ? 'Warning' : `News of turn ${G.turn}`}</h2>${U.threats.map(t => { const x = threatText(t); return `<button class="alert" data-look="${t.star}">${SIGN}<span><b>${esc(x.title)}</b><span>${esc(x.them)} ${esc(x.you)}</span></span></button>`; }).join('')}
      ${big.length ? `<div class="paper">${big.map(newsLine).join('')}</div>` : ''}${rest.length ? (bad || big.length ? `<details><summary>Show ${plural(rest.length, 'other report')}</summary><div class="paper">${rest.map(newsLine).join('')}</div></details>` : `<div class="paper">${rest.map(newsLine).join('')}</div>`) : ''}
      <div class="row"><button class="btn go" data-close>Continue</button></div>`);
  }
  // After a turn: is there an enemy the player has not been warned about, or news that cannot wait?
  function newDanger() {
    const keys = E.threats(G).flatMap(t => t.parts.map(p => p.key)), old = Array.isArray(G.warned) ? G.warned : [];
    G.warned = keys;
    return keys.some(k => !old.includes(k)) ? 'war' : G.news.some(n => n.level === 2) ? 'boom' : null;
  }
  function hint() {
    const h = $('hint'); let t = '';
    if (!U.screen && U.mode === 'fleet') { const f = curFleet(); if (f && f.at != null) t = 'Click a star to send these ships'; }
    if (!U.screen && U.mode === 'troops') t = `Click a world to land ${U.troops}M people`;
    h.hidden = !t; h.innerHTML = t ? `<span>${t}</span><button class="btn" data-cancel>Cancel</button>` : '';
  }

  // ---------- Side panel ----------
  function shipIcon(sp, hull, color) { return `<canvas data-ship="${sp},${hull},${color}" width="128" height="72"></canvas>`; }
  function paintIcons(root) {
    root.querySelectorAll('canvas[data-ship]').forEach(c => { const [sp, h, col] = c.dataset.ship.split(','); A.ship(c.getContext('2d'), sp, +h, 70, 36, 58 + h * 12, 1, { color: col }); });
    root.querySelectorAll('canvas[data-planet]').forEach(c => { const [b, l, li] = c.dataset.planet.split(','); c.width = c.height = 360; c.getContext('2d').drawImage(A.planet(b, +l, 360, +li), 0, 0); });
  }
  function panel() {
    const p = $('panel'), s = U.sel != null ? G.stars[U.sel] : null, f = U.fleet != null ? curFleet() : null;
    const top = p.scrollTop, key = f ? 'f' + f.id : s ? 's' + s.id : '';
    if (U.screen || (!s && !f)) { p.hidden = true; $('game').classList.remove('has-panel'); return; }
    p.hidden = false; $('game').classList.add('has-panel');
    p.innerHTML = f ? fleetPanel(f) : starPanel(s); paintIcons(p); p.scrollTop = p.dataset.k === key ? top : 0; p.dataset.k = key;
  }
  function rallyBtn(s) {
    const e = me(); if (!E.canRally(G, s)) return '';
    return e.rally === s.id ? '<div class="row"><span class="grow small">New warships and scouts from all your worlds gather here.</span><button class="btn" data-rally="">Stop gathering</button></div>' : `<button class="btn ghost" data-rally="${s.id}">Send all new ships here</button>`;
  }
  function rallyPick(s) {
    const e = me(), d = E.rallyOf(G, s), all = e.rally != null && G.stars[e.rally] && E.canRally(G, G.stars[e.rally]) ? G.stars[e.rally] : null, own = G.stars.filter(x => x.id !== s.id && (x.owner === e.id || x.id === s.rally) && E.canRally(G, x)).sort((a, b) => a.name.localeCompare(b.name));
    return `<div class="row"><label for="rally" class="small">New ships go to</label><select id="rally" class="grow"><option value="">${all ? (all.id === s.id ? `Rally point (this world)` : `Rally point (${esc(all.name)})`) : 'Stay here (no rally point set)'}</option>${all ? `<option value="-1" ${s.rally === -1 ? 'selected' : ''}>Stay here</option>` : ''}${own.map(x => `<option value="${x.id}" ${s.rally === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
      ${d ? `<p class="small ${E.inRange(G, e, d) ? 'soft' : 'warn'}">${E.inRange(G, e, d) ? 'They leave as soon as they are built. Colony ships wait here for your orders.' : `${esc(d.name)} is out of range, so ships wait here.`}</p>` : ''}`;
  }
  const chip = g => `<span class="chip g${g}">${GRADES[g].name}</span>`;
  function starPanel(s) {
    const e = me(), known = e.explored[s.id], own = s.owner === e.id, o = s.owner >= 0 ? G.empires[s.owner] : null, met = o && (own || e.contact[o.id]);
    const head = (sub, planet) => `<div class="hero">${planet ? `<canvas data-planet="${s.biome},${s.look},${met ? Math.round(s.pop) : 0}"></canvas>` : ''}<button class="x" data-x aria-label="Close">×</button><div class="t"><h2>${esc(nm(s))}</h2><p>${sub}</p></div></div>`;
    if (!known) return head(s.guarded ? 'Something is guarding this star' : 'Unexplored', false) + `<div class="body"><p>${s.guarded ? 'No scout has returned with a clear picture. Old legends speak of a perfect world and the Mootkeeper that guards it.' : `Send any ship here to survey the planet. It is ${E.rangeTo(G, e, s).toFixed(1)} parsecs from your nearest colony.`}</p>${met ? `<p>Claimed by the ${esc(o.name)}.</p>` : ''}${fleetsAt(s)}</div>`;
    const g = E.grade(e, s), can = E.canSettle(e, s), cap = E.maxPop(G, s, e);
    const sub = `${BIOMES[s.biome].name} world${met ? `, ${own ? 'yours' : esc(o.name)}` : ''}`;
    const extra = `<div class="chips"><button class="chip more" data-wiki="w:${s.biome}">${BIOMES[s.biome].name}</button>${chip(g)}<span class="chip">${MINERALS[s.min].name}</span>${s.artifact ? '<span class="chip">Ancient archives, research doubled</span>' : ''}${s.relic && s.owner < 0 ? '<span class="chip">Ruins to study</span>' : ''}</div>`;
    const t = own && U.threats.find(q => q.star === s.id), tx = t && threatText(t);
    const danger = t ? `<div class="alert" data-col="${s.id}">${SIGN}<span><b>${esc(tx.title)}</b><span>${esc(tx.them)} ${esc(tx.you)}</span>${s.held || (s.auto && s.focus === 'defence') ? '' : '<button class="btn" data-focus="defence">Focus on defence</button>'}</span></div>` : '';
    if (own) return head(sub, true) + `<div class="body">${danger}${extra}${colony(s)}${rallyBtn(s)}${fleetsAt(s)}</div>`;
    const others = G.empires.filter(x => x !== e && x.alive && e.contact[x.id]);
    let txt = s.guarded ? 'The Mootkeeper destroys anything that comes close. You will need a real battle fleet.' : can ? `Holds ${cap}M ${SPECIES[e.sp].adj} colonists with your current technology.` : `Hostile to ${spName(e)}. You need ${envName(BIOMES[s.biome].hazard)} from life sciences to live here.`;
    let foreign = '';
    if (met) {
      const vis = seen(s);
      foreign = `<div class="facts"><div><b>${vis ? n0(s.pop) + 'M' : '?'}</b><span>Population</span></div><div><b>${vis ? n0(s.fac) : '?'}</b><span>Factories</span></div><div><b>${vis ? s.bases : '?'}</b><span>Missile bases</span></div></div>
        ${E.atWar(G, e.id, o.id) ? `<p>To take this world, win its orbit and then send more soldiers than it has people.</p>` : ''}<button class="btn" data-talk="${o.id}">Talk to the ${esc(spName(o))}</button>`;
    }
    if (o && !met) txt = 'Someone you have not met already lives here.';
    return head(sub, true) + `<div class="body">${extra}<p>${txt}</p>${foreign}${fleetsAt(s)}${rallyBtn(s)}${others.length ? `<div class="fold"><h3>How it suits your neighbours</h3>${others.map(x => `<div class="row"><span class="grow">${esc(spName(x))}</span>${chip(E.grade(x, s))}</div>`).join('')}</div>` : ''}</div>`;
  }
  const envName = h => Object.values(TECH).filter(t => t.fx.env >= h).sort((a, b) => a.t - b.t)[0].name;
  function fleetsAt(s) {
    const e = me(), list = G.fleets.filter(f => (f.at === s.id || (f.fresh && f.from === s.id && f.owner === e.id)) && (f.owner === e.id || seen(f)));
    const tr = G.troops.filter(t => t.fresh && t.from === s.id);
    if (!list.length && !tr.length) return '';
    return `<div class="fold"><h3>Ships here</h3>${list.map(f => {
      const o = G.empires[f.owner], st = E.fleetStats(G, f), names = Object.keys(f.ships).map(k => `${f.ships[k]} × ${esc(o.designs[k].name)}`).join(', ');
      const settle = f.owner === e.id && f.at === s.id && st.colony && s.owner < 0 && E.canSettle(e, s);
      return `<div class="row"><span class="grow">${o === e ? '' : esc(SPECIES[o.sp].adj) + ': '}${names}${f.at == null ? `, leaving for ${esc(G.stars[f.to].name)}` : ''}</span>${settle ? `<button class="btn go" data-settle="${f.id}">Settle</button>` : ''}${f.owner === e.id ? (f.at == null ? `<button class="btn" data-recall="${f.id}">Take back</button>` : `<button class="btn" data-fleet="${f.id}">Orders</button>`) : ''}</div>`;
    }).join('')}${tr.map(t => `<div class="row"><span class="grow">${t.n}M people, leaving for ${esc(G.stars[t.to].name)}</span><button class="btn" data-untroop="${t.id}">Take back</button></div>`).join('')}</div>`;
  }
  function outcomes(s, q) {
    const e = me(), f = E.fx(e), d = s.build != null ? e.designs[s.build] : null, cap = E.maxPop(G, s), left = E.maxFactories(G, s) - s.fac;
    const turns = d && q.ship > 0 ? Math.ceil(Math.max(0, d.s.cost - (s.yard || 0)) / q.ship) : 0;
    return [
      !d ? (q.ship > .5 ? 'No design chosen, goes to the treasury' : 'Shipyard idle') : q.ship < .5 ? `${esc(d.name)} waits${s.auto && s.focus !== 'ships' ? ' for more factories' : ''}` : q.ship / d.s.cost >= 1.5 ? `${(q.ship / d.s.cost).toFixed(1)} × ${esc(d.name)} a turn` : `${esc(d.name)} in ${plural(Math.max(1, turns), 'turn')}`,
      q.def < .5 ? 'None' : s.shield < f.pshield ? 'Raising the planetary shield' : q.def >= E.BASE_COST ? `${(q.def / E.BASE_COST).toFixed(1)} missile bases a turn` : `Missile base in ${plural(Math.ceil((E.BASE_COST - (s.basePaid || 0)) / q.def), 'turn')}`,
      q.ind < .5 ? 'None' : left < 1 ? 'Factories full, goes to the treasury' : `+${Math.min(left, q.facs).toFixed(1)} factories a turn`,
      !q.cleanOk ? '<span class="warn">Pollution is building up</span>' : q.ecoExtra > .6 ? ((s.terra || 0) < f.terra ? 'Clean, and terraforming' : s.pop < cap - .5 && q.ecoExtra / f.clone >= .05 ? `Clean, +${(q.ecoExtra / f.clone).toFixed(1)}M settlers` : s.auto ? 'Clean' : 'Clean, rest goes to the treasury') : 'Clean',
      `${n0(q.rp)} research`];
  }
  // Colony controls, shared by the side panel (p) and the Colonies screen (c)
  const PADLOCK = shut => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" fill="${shut ? 'currentColor' : 'none'}"/><path d="${shut ? 'M8 11V8a4 4 0 0 1 8 0v3' : 'M8 11V7a4 4 0 0 1 7.600-1.700'}"/></svg>`;
  const autoSwitch = (s, at, text) => `<button class="switch" role="switch" id="${at}au${s.id}" data-manage aria-checked="${!!s.auto}" aria-label="Auto manage ${esc(s.name)}" ${s.held ? 'disabled' : ''}><i></i>${text}</button>`;
  const lockButton = (s, at) => `<button class="btn hold" id="${at}hd${s.id}" data-held aria-pressed="${!!s.held}" aria-label="Lock the settings of ${esc(s.name)}">${PADLOCK(s.held)}<span>${s.held ? 'Locked' : 'Lock'}</span></button>`;
  function controls(s) {
    return `<div class="ctrls" data-col="${s.id}"><div class="row"><span class="grow">${autoSwitch(s, 'p', 'Auto manage')}</span>${lockButton(s, 'p')}</div>
      ${s.auto ? `<div class="seg" role="group" aria-label="Focus">${Object.keys(FOCUS).map(k => `<button data-focus="${k}" aria-pressed="${s.focus === k}" ${s.held ? 'disabled' : ''}>${FOCUS[k]}</button>`).join('')}</div>` : ''}
      <p class="small soft">${s.auto ? `Clean planet first, then terraforming, then factories until they are full. The rest goes to the focus.${s.held ? ' Locked against changes.' : ''}` : s.held ? 'Your ratios are locked. Ecology can still rise to keep the planet clean.' : 'You set the ratios. Drag a handle to change one, tap a percentage to pin it. Lock when done.'}</p></div>`;
  }
  function sliders(s, at, out) {
    const off = s.auto || s.held ? 'disabled' : '';
    return `<div class="sliders" data-col="${s.id}">${SL.map(([t, c], i) => `<div class="sl" style="--c:${c}"><b>${t}</b><input type="range" id="${at}sl${i}" data-sl="${i}" min="0" max="100" value="${s.sl[i]}" style="--p:${s.sl[i]}%" aria-label="${t}" ${off}><button class="lock" data-lock="${i}" aria-pressed="${!s.auto && !!(s.lock && s.lock[i])}" aria-label="Pin ${t} at ${s.sl[i]}%" ${off}>${s.sl[i]}%</button><span class="o">${out[i]}</span></div>`).join('')}</div>`;
  }
  function setFocus(s, k) {
    s.auto = true; s.focus = k; s.lock = [0, 0, 0, 0, 0];
    if (k === 'ships' && s.build == null) { const w = E.activeDesigns(me()).filter(x => x.s.fire).pop(); if (w) s.build = w.id; }
    E.governor(G, s);
  }
  const colOf = el => { const c = el.closest('[data-col]'), s = c && G.stars[+c.dataset.col]; return s && s.owner === G.human ? s : null; };
  // Returns true when the button was one of the colony controls
  function colonyClick(b) {
    const d = b.dataset, s = colOf(b); if (!s) return false;
    if ('held' in d) { s.held = !s.held; changed(); return true; }
    if (!('manage' in d || d.focus || d.lock)) return false;
    if (s.held) return true;
    if ('manage' in d) { if (s.auto) s.auto = false; else setFocus(s, s.focus || 'balanced'); }
    else if (d.focus) setFocus(s, d.focus);
    else if (!s.auto) { s.lock = s.lock || [0, 0, 0, 0, 0]; s.lock[d.lock] = s.lock[d.lock] ? 0 : 1; }
    changed(); return true;
  }
  function slide(t) {
    const s = colOf(t); if (!s) return;
    if (!s.auto && !s.held) E.setSlider(s, +t.dataset.sl, +t.value);
    const out = outcomes(s, E.forecast(G, s));
    t.closest('.sliders').querySelectorAll('.sl').forEach((row, i) => {
      const q = row.querySelector('input'); if (q !== t || +q.value !== s.sl[i]) q.value = s.sl[i];
      q.style.setProperty('--p', s.sl[i] + '%'); row.querySelector('.lock').textContent = s.sl[i] + '%'; row.querySelector('.o').innerHTML = out[i];
    });
  }
  // A finger that turns out to be scrolling cancels its press. Put the ratios back as they were.
  let held = null;
  function slideGuard(el) {
    el.addEventListener('pointerdown', e => { const s = e.target.dataset.sl != null && colOf(e.target); held = s ? { s, sl: s.sl.slice() } : null; });
    el.addEventListener('pointercancel', () => { if (held) { held.s.sl = held.sl; held = null; changed(); } });
  }
  function colony(s) {
    const e = me(), q = E.forecast(G, s), cap = E.maxPop(G, s), mf = E.maxFactories(G, s), out = outcomes(s, q), gr = E.growthOf(G, s), work = Math.min(mf, s.pop * E.fx(e).controls);
    const rush = [25, 100, 400].filter(v => v <= e.treasury);
    return `<div class="facts"><div><b>${n0(s.pop)}M</b><span>of ${cap}M${gr > .05 ? `, +${gr.toFixed(1)}` : gr < -.05 ? `, ${gr.toFixed(1)}` : ''}</span><div class="meter" style="--c:#3d9a5b"><i style="width:${Math.min(100, s.pop / cap * 100)}%"></i></div></div>
      <div><b>${n0(s.fac)}</b><span>${s.fac > work + 1 ? `${n0(work)} staffed` : `of ${mf} factories`}</span><div class="meter" style="--c:#d0812a"><i style="width:${Math.min(100, s.fac / mf * 100)}%"></i></div></div>
      <div><b>${n0(q.net)}</b><span>output</span></div></div>
      ${s.bases || s.shield ? `<p class="small soft">${plural(s.bases, 'missile base')}${s.shield ? `, planetary shield absorbs ${s.shield}` : ''}</p>` : ''}
      ${controls(s)}${sliders(s, 'p', out)}
      <div class="fold"><h3>Shipyard</h3><div class="row"><select id="build" class="grow" aria-label="Ship to build"><option value="">Build nothing</option>${E.activeDesigns(e).map(d => `<option value="${d.id}" ${s.build === d.id ? 'selected' : ''}>${esc(d.name)}, ${d.s.cost}</option>`).join('')}</select>
        <select id="quota" aria-label="How many">${[0, 1, 2, 3, 5, 10, 25].map(n => `<option value="${n}" ${(s.quota || 0) === n ? 'selected' : ''}>${n ? n : 'No limit'}</option>`).join('')}${s.quota && ![1, 2, 3, 5, 10, 25].includes(s.quota) ? `<option selected value="${s.quota}">${s.quota}</option>` : ''}</select></div>${rallyPick(s)}
        ${rush.length ? `<div class="row"><span class="grow small">Boost output from the treasury${s.boost ? ` (${n0(s.boost)} waiting)` : ''}</span>${rush.map(v => `<button class="btn" data-rush="${v}">+${v}</button>`).join('')}</div>` : ''}</div>
      ${s.pop >= 4 ? `<div class="fold"><h3>Send people</h3><p class="small soft">To fill one of your worlds, or to invade an enemy one. Up to half can leave.</p><div class="row"><input type="range" id="troops" class="grow" style="--c:#3d9a5b;--p:50%;width:auto" min="1" max="${Math.max(1, Math.floor(s.pop / 2) - (s.leaving || 0))}" value="${Math.max(1, Math.floor(s.pop / 4))}" aria-label="People to send"><output id="troopsN" class="num"><b>${Math.max(1, Math.floor(s.pop / 4))}M</b></output><button class="btn" data-troops>Choose target</button></div></div>` : ''}`;
  }
  function fleetFacts(st, own) {
    const r = E.fx(me()).range + (st.fuel ? 3 : 0);
    return `<div><b>${st.speed}</b><span>parsecs a turn</span></div><div><b>${own ? (r > 50 ? 'Any' : r) : '?'}</b><span>range</span></div><div><b>${n0(st.power)}</b><span>strength</span></div>`;
  }
  function fleetPanel(f) {
    const e = me(), o = G.empires[f.owner], own = o === e, s = f.at != null ? G.stars[f.at] : null, st = E.fleetStats(G, own && s ? { owner: f.owner, ships: U.count } : f), many = Object.keys(f.ships).length > 1;
    const aim = own ? null : U.threats.map(t => ({ star: t.star, part: t.parts.find(p => p.kind === 'fleet' && p.id === f.id) })).find(t => t.part);
    const where = s ? `At ${esc(s.name)}` : `Bound for ${own ? esc(G.stars[f.to].name) : aim ? `${esc(G.stars[aim.star].name)}, ${plural(aim.part.eta, 'turn')}` : 'parts unknown'}${own ? `, ${plural(E.eta(f, G.stars[f.to], f.speed), 'turn')}` : ''}`;
    let act = '';
    if (own && s) {
      if (E.fleetStats(G, f).colony && s.owner < 0) act += E.canSettle(e, s) ? `<button class="btn go" data-settle="${f.id}">Settle ${esc(s.name)}, holds ${E.maxPop(G, s, e)}M</button>` : `<p class="small warn">${s.guarded ? 'The Mootkeeper will not let you land.' : `You cannot live on this ${BIOMES[s.biome].name.toLowerCase()} world yet.`}</p>`;
      if (s.owner >= 0 && E.atWar(G, s.owner, e.id)) act += `<div class="row"><span class="grow small">${f.hold ? 'Holding fire on the planet' : 'Bombarding the planet each turn'}</span><button class="btn" data-hold="${f.id}">${f.hold ? 'Bombard' : 'Hold fire'}</button></div>`;
      act += `<button class="btn bad" data-scrap="${f.id}">Scrap the selected ships</button>`;
    }
    return `<div class="hero"><canvas data-ship="${o.sp},${Math.max(0, ...Object.keys(f.ships).map(k => o.designs[k].hull))},${o.color}" width="270" height="270" style="right:10px;top:-34px;height:270px"></canvas><button class="x" data-x aria-label="Close">×</button><div class="t"><h2>${own ? 'Your fleet' : esc(SPECIES[o.sp].adj) + ' fleet'}</h2><p>${where}</p></div></div>
      <div class="body"><div class="facts" id="ffacts">${fleetFacts(st, own)}</div>
      ${own && s && many ? '<div class="row"><span class="grow small soft">Ships to send</span><button class="btn" data-every="none">None</button><button class="btn" data-every="all">All</button></div>' : ''}
      <div class="ships">${Object.keys(f.ships).map(k => { const d = o.designs[k]; return `<div class="shipline">${shipIcon(o.sp, d.hull, o.color)}<div><b>${esc(d.name)}</b><div class="small soft">${HULLS[d.hull].name}${d.s.colony ? ', colony module' : ''}</div></div>${own && s ? `<b class="num">${n0(f.ships[k])}</b></div><div class="pickn"><button class="btn" data-none="${k}" aria-label="Send no ${esc(d.name)}">0</button><div class="step"><button data-less="${k}" aria-label="Fewer">−</button><input type="number" inputmode="numeric" id="n${k}" data-n="${k}" min="0" max="${f.ships[k]}" value="${U.count[k] || 0}" aria-label="${esc(d.name)} to send"><button data-more="${k}" aria-label="More">+</button></div><button class="btn" data-all="${k}">All</button>` : `<b>${f.ships[k]}</b>`}</div>`; }).join('')}</div>
      ${own && s ? '<p class="small soft">Type a number or use the buttons, then click a star on the map. The rest stay here.</p>' : ''}${own && f.fresh ? `<button class="btn" data-recall="${f.id}">Take back this order</button>` : ''}${act}${s ? `<button class="btn ghost" data-star="${s.id}">Look at ${esc(s.name)}</button>` : ''}</div>`;
  }

  // ---------- Screens ----------
  function screen() {
    const el = $('screen'); el.hidden = !U.screen; if (!U.screen) { el.innerHTML = ''; el.dataset.k = ''; return; }
    const top = el.scrollTop, k = U.screen + (U.talk ?? '');
    el.innerHTML = `<div class="wrap">${{ colonies, research, ships, diplomacy }[U.screen]()}</div>`;
    paintIcons(el); el.scrollTop = el.dataset.k === k ? top : 0; el.dataset.k = k;
  }
  function colonies() {
    const e = me(), own = G.stars.filter(s => s.owner === e.id).sort((a, b) => b.pop - a.pop), up = E.upkeep(G, e);
    const td = (l, v, r) => `<td data-l="${l}" class="${r ? 'r' : ''}">${v}</td>`, manual = own.some(s => !s.auto && !s.held), open = own.some(s => !s.held);
    return `<div class="head"><h2>${own.length === 1 ? '1 colony' : own.length + ' colonies'}</h2><div class="row"><button class="btn" data-wiki="c:ratios">About colonies</button><span>Tax for the treasury</span><div class="seg">${[0, 5, 10, 20].map(t => `<button data-tax="${t}" aria-pressed="${e.tax === t}">${t}%</button>`).join('')}</div></div></div>
      <div class="card"><div class="row"><p class="grow small soft">Auto manage keeps the planet clean, then terraforms, then builds factories until they are full. The rest goes to the focus. Tap a split to see or change the ratios.</p>
      <button class="btn" data-allauto ${manual ? '' : 'disabled'}>Auto manage all</button><button class="btn" data-allheld="${open ? 1 : ''}">${open ? 'Lock all' : 'Unlock all'}</button></div>
      <div class="scroll"><table class="stack cols"><thead><tr><th>World</th><th class="r">People</th><th class="r">Factories</th><th class="r">Output</th><th class="r">Research</th><th>Building</th><th>Split</th><th>Auto manage and focus</th><th>Lock</th></tr></thead>${own.map(s => {
        const q = E.forecast(G, s, up), show = U.split === s.id;
        const most = s.sl.map((v, i) => [v, i]).filter(x => x[0]).sort((x, y) => y[0] - x[0]).slice(0, 2).map(([v, i], n) => `${n ? SL[i][0].toLowerCase() : SL[i][0]} ${v}%`).join(', ');
        return `<tbody data-col="${s.id}"><tr><td><button class="link" data-goto="${s.id}">${esc(s.name)}</button><div class="small soft">${BIOMES[s.biome].name}, ${GRADES[E.grade(e, s)].name.toLowerCase()}</div></td>${td('People', `${n0(s.pop)} of ${E.maxPop(G, s)}M`, 1)}${td('Factories', `${n0(s.fac)} of ${E.maxFactories(G, s)}`, 1)}${td('Output', n0(q.net), 1)}${td('Research', n0(q.rp), 1)}${td('Building', s.build != null ? esc(e.designs[s.build].name) : 'Nothing')}
          <td class="wide"><button class="split" id="sp${s.id}" data-split="${s.id}" aria-expanded="${show}" aria-label="Ratios for ${esc(s.name)}: ${most}"><span class="mix">${s.sl.map((v, i) => v ? `<i style="flex:${v};background:${SL[i][1]}"></i>` : '').join('')}</span><span class="small">${most}${q.cleanOk ? '' : ', <span class="warn">polluted</span>'}</span></button></td>
          <td class="ctl"><div class="row">${autoSwitch(s, 'c', '')}${s.auto ? `<select data-f="${s.id}" id="fc${s.id}" aria-label="Focus for ${esc(s.name)}" ${s.held ? 'disabled' : ''}>${Object.keys(FOCUS).map(k => `<option value="${k}" ${s.focus === k ? 'selected' : ''}>${FOCUS[k]}</option>`).join('')}</select>` : '<span class="small soft">Your ratios</span>'}</div></td><td class="lk">${lockButton(s, 'c')}</td></tr>
          ${show ? `<tr class="more"><td colspan="9">${s.held ? '<p class="small soft">Locked. Unlock this colony to change it.</p>' : s.auto ? '<p class="small soft">Set by auto manage. Turn it off to move these yourself.</p>' : '<p class="small soft">Drag a handle to change a ratio. Tap a percentage to pin it.</p>'}${sliders(s, 'c', outcomes(s, q))}</td></tr>` : ''}</tbody>`; }).join('')}</table></div></div>
      <p class="soft">Ships cost ${n0(up.ships)} and missile bases ${n0(up.bases)} a turn, taken from every colony in proportion. That is ${Math.round(up.rate * 100)}% of your output.</p>`;
  }
  function rpNow() { const up = E.upkeep(G, me()); return G.stars.reduce((t, s) => t + (s.owner === G.human ? E.forecast(G, s, up).rp : 0), 0); }
  function research() {
    const e = me(), rp = rpNow(), sci = SPECIES[e.sp].sci; let sum = 0; FIELD_IDS.forEach(f => { if (!e.res[f].done) sum += e.res[f].w; });
    return `<div class="head"><h2>${n0(rp)} research a turn</h2><div class="row"><button class="btn" data-wiki="tree:cyb">Tech tree</button><button class="btn" data-wiki="c:research">About research</button><button class="btn" data-even>Split evenly</button></div></div><div class="grid">${FIELD_IDS.map(f => {
      const r = e.res[f], t = r.tech ? TECH[r.tech] : null, cost = t ? E.techCost(G, e, t.id) : 0, share = sum && !r.done ? r.w / sum : 0, add = rp * share * sci[f];
      const known = Object.keys(e.known).filter(k => TECH[k].f === f).sort((a, b) => TECH[b].t - TECH[a].t), ch = E.techChoices(e, f);
      const left = t && add > 0 ? Math.ceil(Math.max(0, cost - r.prog) / add) : 0;
      return `<div class="card"><div class="row"><h3 class="grow">${FIELDS[f].name}</h3><span class="chip">Level ${E.fieldLevel(e, f)}${sci[f] !== 1 ? `, ${sci[f] > 1 ? '+' : '−'}${Math.round(Math.abs(sci[f] - 1) * 100)}%` : ''}</span></div>
        ${t ? `<div><select id="rs${f}" data-tech="${f}" aria-label="${FIELDS[f].name} project" style="width:100%;font-weight:600">${ch.map(id => `<option value="${id}" ${id === t.id ? 'selected' : ''}>${TECH[id].name}</option>`).join('')}</select><p class="small" style="margin-top:6px">${t.desc}. <button class="wl" data-wiki="tech:${t.id}" aria-label="About ${t.name}">More</button></p></div>
        <div><div class="meter" style="--c:#d64a86;height:10px"><i style="width:${Math.min(100, r.prog / cost * 100)}%"></i></div><p class="small soft num" style="margin-top:4px">${n0(Math.min(r.prog, cost))} of ${n0(cost)}. ${r.prog >= cost ? 'A breakthrough could come any turn, sooner with more funding.' : add > 0 ? `About ${plural(left, 'turn')}, then a rising chance each turn.` : 'Not funded.'}</p></div>`
        : `<p>${ch.length ? 'Choose a project.' : 'Nothing left for your scholars to find here. Rivals may know more.'}</p>${ch.length ? `<button class="btn go" data-choose="${f}">Choose</button>` : ''}`}
        ${r.done ? '' : `<div class="sl" style="--c:#d64a86"><b>Funding</b><input type="range" id="rw${f}" data-rw="${f}" min="0" max="4" step=".1" value="${r.w}" style="--p:${r.w * 25}%" aria-label="${FIELDS[f].name} funding"><span class="num small" id="rp${f}">${Math.round(share * 100)}%</span></div>`}
        <p class="known">${known.length ? 'Known: ' + known.map(k => TECH[k].name).join(', ') : FIELDS[f].blurb}</p></div>`; }).join('')}</div>`;
  }
  function blankDraft() { const e = me(); return E.autoDesign(e, 'warship', 1); }
  function ships() {
    const e = me(), f = E.fx(e), act = E.activeDesigns(e), d = U.draft || (U.draft = blankDraft()), s = E.computeDesign(e, d), over = s.used > s.space + .01;
    const built = {}; for (const q of G.fleets) if (q.owner === e.id) for (const k in q.ships) built[k] = (built[k] || 0) + q.ships[k];
    const lv = (k, max, name, min) => `<div class="row"><label class="grow" for="d_${k}">${name}</label><select id="d_${k}" data-d="${k}">${Array.from({ length: max - (min || 0) + 1 }, (_, i) => i + (min || 0)).map(i => `<option value="${i}" ${d[k] === i ? 'selected' : ''}>${k === 'armor' ? ARMOR[i].name : k === 'engine' ? `Speed ${i + 1 + (SPECIES[e.sp].m.speed || 0)}` : i ? 'Level ' + i : 'None'}</option>`).join('')}</select></div>`;
    const w = i => { const x = d.w[i] || ['', 0]; return `<div class="row"><select class="grow" id="w${i}" data-w="${i}" aria-label="Weapon ${i + 1}"><option value="">No weapon</option>${f.weapons.map(id => { const q = WEAPONS[id]; return `<option value="${id}" ${x[0] === id ? 'selected' : ''}>${q.name}, ${q.min === q.max ? q.min : q.min + ' to ' + q.max}${q.shots ? ' ×' + q.shots : ''}</option>`; }).join('')}</select><div class="step"><button data-wn="${i},-1" aria-label="Fewer">−</button><output>${x[1]}</output><button data-wn="${i},1" aria-label="More" ${x[0] && x[1] < E.roomFor(e, d, i) ? '' : 'disabled'}>+</button></div><button class="btn" data-fill="${i}" ${x[0] ? '' : 'disabled'}>Fill</button></div>`; };
    return `<div class="head"><h2>Ship designs</h2><div class="row"><p class="soft">${act.length} of 8 in use</p><button class="btn" data-wiki="ship:design">About ships</button></div></div><div class="two">
      <div class="card"><h3>New design</h3><div class="row">${[['warship', 'Warship'], ['bomber', 'Bomber'], ['missile', 'Missile boat'], ['colony', 'Colony ship'], ['scout', 'Scout']].map(([k, t]) => `<button class="btn" data-auto="${k}">${t}</button>`).join('')}</div>
        <canvas data-ship="${e.sp},${d.hull},${e.color}" width="128" height="72" style="background:var(--deep);border-radius:12px;width:100%;height:150px;object-fit:contain"></canvas>
        <div class="row"><input id="dname" type="text" maxlength="24" value="${esc(d.name)}" aria-label="Name" style="min-height:44px;border:1.5px solid var(--line);border-radius:10px;padding:0 12px;font-weight:700;flex:1"></div>
        <div class="seg">${HULLS.map((h, i) => `<button data-hull="${i}" aria-pressed="${d.hull === i}">${h.name}</button>`).join('')}</div>
        ${lv('engine', f.engine, 'Engine', 1)}${lv('armor', f.armor, 'Armour', 1)}${lv('shield', f.shield, 'Shield')}${lv('comp', f.comp, 'Targeting')}${lv('ecm', f.ecm, 'Missile jamming')}
        <h3>Weapons</h3>${w(0)}${w(1)}${w(2)}
        <h3>Modules</h3><div class="chips">${f.specials.map(id => `<button class="chip" style="min-height:44px;${d.sp.includes(id) ? 'background:var(--ink);color:#fff' : ''}" data-sp1="${id}" aria-pressed="${d.sp.includes(id)}" title="${SPECIALS[id].desc}">${SPECIALS[id].name}</button>`).join('')}</div>
        <p class="small soft">${d.sp.map(id => `${SPECIALS[id].name}: ${SPECIALS[id].desc.toLowerCase()}.`).join(' ') || 'Up to two modules.'}</p>
        <div><div class="meter" style="height:10px;--c:${over ? 'var(--bad)' : 'var(--ink)'}"><i style="width:${Math.min(100, s.used / s.space * 100)}%"></i></div><p class="small num ${over ? 'warn' : 'soft'}" style="margin-top:4px">${n0(s.used)} of ${n0(s.space)} space used${over ? `. That is ${n0(Math.max(1, s.used - s.space))} too many.` : ''}</p>${over ? '<button class="btn go" data-fit style="margin-top:8px">Make it fit</button>' : ''}</div>
        <div class="facts"><div><b>${n0(s.cost)}</b><span>cost</span></div><div><b>${n0(s.hp)}</b><span>hull strength</span></div><div><b>${n0(s.fire)}</b><span>damage a round</span></div><div><b>${s.att}</b><span>attack</span></div><div><b>${s.def}</b><span>defence</span></div><div><b>${s.speed}</b><span>speed</span></div></div>
        <button class="btn go" data-savedesign ${over || act.length >= 8 ? 'disabled' : ''}>${act.length >= 8 ? 'Retire a design first' : 'Add this design'}</button></div>
      <div class="ships" style="gap:10px">${act.map(q => `<div class="card"><div class="shipline">${shipIcon(e.sp, q.hull, e.color)}<div><b>${esc(q.name)}</b><div class="small soft">${HULLS[q.hull].name}, cost ${q.s.cost}, ${built[q.id] ? n0(built[q.id]) + ' in service' : 'none in service'}</div></div><button class="btn" data-retire="${q.id}" ${act.length < 2 ? 'disabled' : ''}>Retire</button></div>
        <p class="small">${[q.w.map(([id, n]) => `${n} × ${WEAPONS[id].name.toLowerCase()}`).join(', '), q.sp.map(id => SPECIALS[id].name.toLowerCase()).join(', ')].filter(Boolean).join(', ').replace(/^[a-z]/, c => c.toUpperCase()) || 'Unarmed'}</p><p class="small soft num">Hull ${q.s.hp}, attack ${q.s.att}, defence ${q.s.def}, shield ${q.s.shield}, speed ${q.s.speed}</p></div>`).join('')}</div></div>`;
  }
  const TREATY = { none: 'No treaty', war: 'At war', pact: 'Non-aggression pact', ally: 'Allies' };
  // ---------- Species ranking, from what the player's empire knows ----------
  // How well you know an empire, 0 to 1: contact, worlds surveyed, treaties, trade and spies all help
  function intel(o) {
    const e = me(); if (o === e) return 1;
    const own = G.stars.filter(s => s.owner === o.id), p = E.pact(G, e.id, o.id), sp = e.spies[o.id];
    return Math.min(1, .2 + .35 * (own.filter(s => e.explored[s.id]).length / Math.max(1, own.length)) + (p.t === 'ally' ? .35 : p.t === 'pact' ? .15 : 0) + (p.trade ? .15 : 0) + (sp && sp.mission !== 'none' && sp.spend ? .1 + .02 * sp.spend : 0));
  }
  // Standing with everyone else you have met: how well liked they are, and their treaties
  function standing(o, all) {
    const rest = all.filter(x => x !== o && x.contact[o.id]); if (!rest.length) return 50;
    const v = rest.reduce((a, x) => a + (x.rel[o.id] || 0) * .5 + ({ ally: 25, pact: 10, war: -25 }[E.treaty(G, o.id, x.id)] || 0), 0) / rest.length;
    return E.clamp(50 + v, 1, 100);
  }
  const RANKS = {
    pop: ['Population', o => E.popOf(G, o.id), v => n0(v) + 'M'],
    sci: ['Science', o => Object.keys(o.known).length, v => plural(v, 'technology').replace('ologys', 'ologies')],
    prod: ['Production', o => E.gross0(G, o.id), v => n0(v)],
    fleet: ['Fleet', o => AI.military(G, o.id), v => n0(v)],
    dip: ['Diplomacy', standing, v => `${n0(v)} of 100`],
    land: ['Worlds', o => G.stars.filter(s => s.owner === o.id).length, v => plural(v, 'world')]
  };
  const nth = n => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
  function ranking(all) {
    const keys = Object.keys(RANKS), cat = U.rank || 'all', rows = all.map(o => ({ o, k: intel(o), v: {}, at: {} }));
    keys.forEach((c, ci) => {
      for (const r of rows) {
        // An estimate drifts from the truth by up to 40% when little is known, and holds steady for ten turns
        const x = Math.sin((r.o.id + 1) * 91.7 + ci * 37.3 + Math.floor(G.turn / 10) * 13.1 + (G.seed % 997)) * 43758.5453, off = (x - Math.floor(x)) * 2 - 1;
        const v = RANKS[c][1](r.o, all) * (1 + off * .4 * (1 - r.k)); r.v[c] = r.o === me() ? v : c === 'sci' || c === 'land' ? Math.max(1, Math.round(v)) : c === 'dip' ? Math.min(100, v) : v;
      }
      const best = Math.max(1, ...rows.map(r => r.v[c])); for (const r of rows) { r.at[c] = 1 + rows.filter(q => q.v[c] > r.v[c]).length; r['s' + c] = r.v[c] / best * 100; }
    });
    for (const r of rows) r.all = keys.reduce((a, c) => a + r['s' + c], 0) / keys.length;
    const score = r => (cat === 'all' ? r.all : r['s' + cat]); rows.sort((a, b) => score(b) - score(a));
    const know = k => (k >= .95 ? 'Fully known' : k >= .65 ? 'Well known' : k >= .4 ? 'Partly known' : 'Barely known');
    return `<div class="card rank"><div><h3>Species ranking</h3><p class="small soft">You and every species you have met. Figures marked ≈ are estimates.</p></div>
      <div class="seg" role="group" aria-label="Rank by">${[['all', 'Overall'], ...keys.map(c => [c, RANKS[c][0]])].map(([c, t]) => `<button data-rank="${c}" aria-pressed="${cat === c}">${t}</button>`).join('')}</div>
      <ol>${rows.map((r, i) => { const mine = r.o === me(), eq = r.k >= .95 ? '' : '≈ '; return `<li class="${mine ? 'me' : ''}"><b class="pos">${cat === 'all' ? i + 1 : r.at[cat]}</b><span class="face">${A.portrait(r.o.sp)}</span><div><div class="row"><b class="grow">${mine ? `You, the ${esc(spName(r.o))}` : esc(spName(r.o))}</b><b class="num">${cat === 'all' ? n0(r.all) : eq + RANKS[cat][2](r.v[cat])}</b></div>
        <div class="meter" style="--c:${r.o.color}"><i style="width:${Math.max(1, score(r))}%"></i></div><p class="small soft">${cat === 'all' ? keys.map(c => `${RANKS[c][0]} ${nth(r.at[c])}`).join(', ') : ''}${mine ? '' : `${cat === 'all' ? '. ' : ''}${know(r.k)}`}</p></div></li>`; }).join('')}</ol>
      <p class="small soft">Overall is the average of the six categories, where the leader in each scores 100. To learn more about a species, survey its worlds, trade, sign treaties or send spies.</p></div>`;
  }
  function diplomacy() {
    const e = me(), met = G.empires.filter(o => o !== e && o.alive && e.contact[o.id]);
    if (U.talk != null && G.empires[U.talk].alive) return audience(G.empires[U.talk]);
    return `<div class="head"><h2>${met.length ? 'Known empires' : 'No contact yet'}</h2><button class="btn" data-wiki="cat:dip">About diplomacy</button></div>${met.length ? `<div class="grid">${met.map(o => `<button class="emp" data-talk="${o.id}"><span class="face">${A.portrait(o.sp)}</span><span><b style="font-size:18px">${esc(o.name)}</b><br><span class="${E.atWar(G, e.id, o.id) ? 'warn' : ''}">${TREATY[E.treaty(G, e.id, o.id)]}</span><br><span class="soft">${AI.mood(e.rel[o.id])}, ${D.PERSONALITIES[o.pers].name.toLowerCase()}</span></span></button>`).join('')}</div>
      ${ranking([e, ...met])}` : '<p>Expand or improve your range to find other empires. You will hear from them as soon as your borders come close.</p>'}`;
  }
  function audience(o) {
    const e = me(), t = E.treaty(G, e.id, o.id), p = E.pact(G, e.id, o.id), mt = AI.maxTrade(G, e.id, o.id), rel = e.rel[o.id];
    const give = AI.canSwap(G, e.id, o.id), get = AI.canSwap(G, o.id, e.id), sp = e.spies[o.id] || { spend: 0, mission: 'none' };
    const wars = G.empires.filter(x => x.alive && x !== o && x !== e && e.contact[x.id] && o.contact[x.id] && !E.atWar(G, o.id, x.id));
    const opt = l => l.map(id => `<option value="${id}">${TECH[id].name} (${FIELDS[TECH[id].f].name} ${TECH[id].t})</option>`).join('');
    const others = G.empires.filter(x => x.alive && x !== o && o.contact[x.id] && x !== e && e.contact[x.id]);
    if (!U.said) U.said = AI.greeting(G, o, e.id);
    return `<div class="head"><button class="btn" data-back>Back to all empires</button><div class="row"><button class="btn" data-wiki="sp:${o.sp}">About the ${esc(spName(o))}</button><button class="btn" data-wiki="cat:dip">About diplomacy</button></div></div><div class="aud"><div style="display:grid;gap:12px"><div class="big">${A.portrait(o.sp)}</div><div><h3>${esc(SPECIES[o.sp].leader)}</h3><p class="soft">${esc(o.name)}</p></div>
        <div><b>${AI.mood(rel)}</b><div class="meter" style="height:10px;--c:${rel < -12 ? '#c22f2f' : rel < 12 ? '#b98b1f' : '#1f8a55'}"><i style="width:${(rel + 100) / 2}%"></i></div></div>
        <p class="small">${TREATY[t]}. ${D.PERSONALITIES[o.pers].name} ${D.OBJECTIVES[o.obj].name.toLowerCase()}.${p.trade ? ` Trade worth ${p.trade}, paying you ${n0(E.tradeIncome(G, e, o.id))} a turn.` : ''}</p>
        ${others.length ? `<p class="small soft">${others.map(x => `${esc(spName(x))}: ${TREATY[E.treaty(G, o.id, x.id)].toLowerCase()}`).join('. ')}.</p>` : ''}</div>
      <div class="acts"><p class="say">${esc(U.said)}</p>
        <div class="card"><h3>Treaties</h3><div class="row">${t === 'war' ? '<button class="btn go" data-offer="peace">Offer peace</button>' : `${t === 'none' ? '<button class="btn" data-offer="pact">Non-aggression pact</button>' : ''}${t === 'pact' ? '<button class="btn" data-offer="ally">Alliance</button>' : ''}
          <button class="btn" data-offer="trade" data-v="${mt}" ${p.trade >= mt ? 'disabled' : ''}>${p.trade ? 'Expand trade' : 'Trade'} to ${mt}</button>${wars.map(x => `<button class="btn" data-offer="joinwar" data-v="${x.id}">Attack the ${esc(spName(x))}</button>`).join('')}`}</div></div>
        ${t !== 'war' ? `<div class="card"><h3>Exchange technology</h3>${give.length && get.length ? `<div class="grid" style="gap:10px"><label>You give<br><select id="tg" style="width:100%">${opt(give)}</select></label><label>You get<br><select id="tr" style="width:100%">${opt(get)}</select></label></div><div class="row"><button class="btn" data-offer="swap">Propose the exchange</button></div>` : `<p class="soft">${give.length ? 'They know nothing that you do not.' : 'You have nothing new to offer them.'}</p>`}</div>` : ''}
        <div class="card"><h3>Gifts and demands</h3><div class="row">${[50, 200, 1000].map(v => `<button class="btn" data-gift="${v}" ${e.treasury < v ? 'disabled' : ''}>Give ${v}</button>`).join('')}${give.length ? '<button class="btn" data-gifttech>Give a technology</button>' : ''}<button class="btn" data-offer="demand">Demand tribute</button></div></div>
        <div class="card"><h3>Spies</h3><div class="row"><div class="seg grow">${[['none', 'Stay home'], ['steal', 'Steal technology'], ['sabotage', 'Sabotage']].map(([k, x]) => `<button data-mission="${k}" aria-pressed="${sp.mission === k}">${x}</button>`).join('')}</div><div class="seg">${[1, 3, 6].map(v => `<button data-spend="${v}" aria-pressed="${sp.spend === v}" ${sp.mission === 'none' ? 'disabled' : ''}>${v}%</button>`).join('')}</div></div><p class="small soft">Share of your output spent on spies. Getting caught hurts relations.</p></div>
        <div class="row">${t === 'pact' || t === 'ally' ? `<button class="btn bad" data-break>Cancel the ${t === 'ally' ? 'alliance' : 'pact'}</button>` : ''}${t !== 'war' ? '<button class="btn bad" data-war>Declare war</button>' : ''}</div></div></div>`;
  }

  // ---------- Dialogs ----------
  let onClose = null, queue = [];
  function dialog(html, wide, close) { const m = $('modal'); m.innerHTML = `<div class="dlg ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; onClose = close || null; paintIcons(m); SND.refresh(); const b = m.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
  function closeDialog() { stopBattle(); $('modal').hidden = true; $('modal').innerHTML = ''; const f = onClose; onClose = null; if (f) f(); }
  let toastT = 0;
  function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 4500); }
  const talkBox = (o, text) => `<div class="talk"><div class="face">${A.portrait(o.sp)}</div><div style="display:grid;gap:8px"><h3>${esc(SPECIES[o.sp].leader)}</h3><p class="say">${esc(text)}</p></div></div>`;
  function done(item) { G.pending = G.pending.filter(p => p !== item); save(); }
  function next() {
    refresh();
    if (G.over) { gameOver(); return; }
    const p = queue.shift(); if (!p) { if (U.report) { fx(U.report); U.report = null; report(); } return; }
    const e = me();
    if (p.kind === 'tech') {
      const ch = E.techChoices(e, p.field), r = e.res[p.field];
      if (r.tech || !ch.length) { done(p); next(); return; }
      if (G.opts.autoTech || ch.length === 1) { r.tech = AI.pickTech(G, e, p.field); done(p); next(); return; }
      chooseTech(p.field, p.got, () => { done(p); next(); });
    } else if (p.kind === 'contact') {
      fx('hail'); const o = G.empires[p.who]; dialog(talkBox(o, AI.greeting(G, o, e.id)) + `<p>You have met the ${esc(spName(o))}. ${esc(SPECIES[o.sp].blurb)}</p><div class="row"><button class="btn go" data-close>Continue</button><button class="btn" data-visit="${o.id}">Open talks</button><button class="btn" data-wiki="sp:${o.sp}">About the ${esc(spName(o))}</button></div>`, 0, () => { done(p); next(); });
    } else if (p.kind === 'war') {
      fx('war'); const o = G.empires[p.who]; dialog(talkBox(o, p.text) + `<p><b>The ${esc(o.name)} is now at war with you.</b> Give border worlds the Defence focus, and bring your fleet home.</p><div class="row"><button class="btn go" data-close>Continue</button></div>`, 0, () => { done(p); next(); });
    } else if (p.kind === 'proposal') {
      const o = G.empires[p.from], q = p.offer; if (!o.alive || (q.type === 'swap' && (e.known[q.give] || o.known[q.get]))) { done(p); next(); return; }
      fx('hail'); const more = q.type === 'swap' ? `<p><b>${TECH[q.give].name}:</b> ${TECH[q.give].desc}.</p>` : q.type === 'demand' ? `<p>Your treasury holds ${n0(e.treasury)}.</p>` : '';
      dialog(talkBox(o, p.text) + more + `<div class="row"><button class="btn go" data-ans="1">Accept</button><button class="btn" data-ans="0">Decline</button></div>`, 0, () => { done(p); next(); });
      $('modal').onanswer = y => { AI.answer(G, p, y); closeDialog(); };
    } else if (p.kind === 'council') councilDialog(p);
    else { done(p); next(); }
  }
  function chooseTech(f, got, after) {
    const e = me(), ch = E.techChoices(e, f); if (got) fx('science');
    dialog(`<div><p class="soft">${FIELDS[f].name}${got ? ` learned ${TECH[got].name}` : ''}</p><h2>Choose the next project</h2></div>${ch.map(id => { const t = TECH[id], who = G.empires.filter(o => o !== e && o.alive && e.contact[o.id] && o.known[id]).map(spName); return `<button class="opt" data-tek="${id}"><b>${t.name}</b><span>${t.desc}</span><span class="small soft num">Level ${t.t}, cost ${n0(E.techCost(G, e, id))}${who.length ? `. Known to the ${who.map(esc).join(' and ')}, so it costs less` : ''}</span></button>`; }).join('')}<div class="row"><button class="btn" data-wiki="tree:${f}">See the tech tree</button></div>`, 0, after);
    $('modal').ontek = id => { e.res[f].tech = id; closeDialog(); };
  }
  function councilDialog(p) {
    const c = p.cand.map(i => G.empires[i]), mine = p.cand.includes(G.human), v = E.votesOf(G, G.human);
    dialog(`<h2>The galactic council</h2><p>Every empire votes by population. Two thirds of ${p.total} votes elects the ruler of the galaxy. You hold ${v}.</p>
      <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">${c.map(o => `<button class="opt" data-vote="${o.id}"><span class="face" style="width:100%;height:auto">${A.portrait(o.sp)}</span><b>${o.id === G.human ? 'You' : esc(spName(o))}</b><span class="small soft">Vote for ${o.id === G.human ? 'yourself' : 'them'}</span></button>`).join('')}</div>
      <div class="row"><button class="btn" data-vote="">Abstain</button></div>`, 0, null);
    $('modal').onvote = id => {
      const r = E.councilResult(G, p, id); done(p);
      const lines = r.votes.map(x => `<div class="row"><span class="grow">${x.e === G.human ? 'You' : esc(spName(G.empires[x.e]))}</span><span>${x.v == null ? 'Abstained' : x.v === G.human ? 'For you' : 'For the ' + esc(spName(G.empires[x.v]))}</span><b class="num" style="min-width:36px;text-align:right">${x.n}</b></div>`).join('');
      const won = r.elected != null, lost = won && r.elected !== G.human;
      dialog(`<h2>${!won ? 'No one is elected' : lost ? `The ${esc(spName(G.empires[r.elected]))} win the vote` : 'You are elected'}</h2><p>${r.need} votes were needed. ${p.cand.map((x, i) => `${x === G.human ? 'You' : 'The ' + esc(spName(G.empires[x]))} received ${r.tally[i]}`).join('. ')}.</p>${lines}
        ${lost ? `<p>Accept their rule and the game ends. Refuse, and every empire goes to war with you.</p><div class="row"><button class="btn" data-accept>Accept</button><button class="btn go" data-defy>Refuse and fight</button></div>` : '<div class="row"><button class="btn go" data-close>Continue</button></div>'}`, 0, next);
      if (lost) { $('modal').onaccept = () => { G.over = { winner: r.elected, how: 'council', turn: G.turn }; closeDialog(); }; $('modal').ondefy = () => { E.defyCouncil(G); closeDialog(); }; }
      save();
    };
  }
  // The victory or defeat screen, over the whole page
  function gameOver() {
    const o = G.empires[G.over.winner], won = o.id === G.human, e = me(), vote = G.over.how === 'council', left = E.popOf(G, e.id); save(true);
    const mood = won ? 'won' : left > 0 && e.alive ? 'ruled' : 'fallen', S = SPECIES[e.sp], who = mood === 'ruled' ? o : e, home = G.stars[who.home], alive = G.empires.filter(x => x.alive);
    const title = won ? 'Victory' : 'Defeat';
    const line = won ? (vote ? `The council has spoken. Every world under every star now answers to the ${esc(S.name)}.` : `No rival is left. The galaxy belongs to the ${esc(S.name)}.`)
      : mood === 'ruled' ? `The ${esc(spName(o))} rule the galaxy, and you bowed to the council. Your people live on under another flag.`
        : `Your last world has fallen, and the ${esc(S.name)} pass into legend. The ${esc(spName(o))} are now the greatest power in the galaxy.`;
    const rank = G.empires.map(x => [x, x.alive ? E.popOf(G, x.id) : 0]).sort((a, b) => (b[0] === o) - (a[0] === o) || b[1] - a[1]), top = Math.max(1, ...rank.map(x => x[1]));
    const fact = (v, t) => `<div><b>${v}</b><span>${t}</span></div>`, el = $('ending');
    el.className = 'ending ' + mood; el.hidden = false; $('tac').hidden = true;
    el.innerHTML = `<canvas id="endSky" aria-hidden="true"></canvas><div class="shade"></div><div class="einner" role="dialog" aria-modal="true" aria-labelledby="endT">
      <h1 id="endT">${title}</h1><div class="eby"><div class="face">${A.portrait(who.sp)}</div><p>${line}</p></div>
      <div class="facts">${fact(G.over.turn, 'turns')}${fact(G.stars.filter(s => s.owner === e.id).length, 'worlds held')}${fact(Object.keys(e.known).length, 'technologies')}${fact(e.stats.taken, 'worlds conquered')}${fact(e.stats.kills, 'ships destroyed')}${fact(e.stats.lost, 'ships lost')}</div>
      <div class="estand"><h3>Final population</h3><div class="bars">${rank.map(([x, v]) => `<div class="b" style="--c:${x.color}"><span>${x === e ? 'You' : esc(spName(x))}</span><i style="width:${Math.max(1, v / top * 100)}%"></i><span class="num">${v ? n0(v) + 'M' : 'Gone'}</span></div>`).join('')}</div></div>
      <div class="row"><button class="btn go" data-new>New game</button><button class="btn" data-look>Look at the galaxy</button></div></div>`;
    const fleets = mood === 'won' && vote ? [e, ...alive.filter(x => x !== e)] : [who];
    H.ending.paint($('endSky'), { mood, home: home.biome, look: home.look, species: e.sp, color: who.color, fleets: fleets.map(x => ({ sp: x.sp, color: x.color })), sky: nebula });
    el.querySelector('.go').focus({ preventScroll: true });
    fx(won ? 'victory' : 'defeat');
  }
  function hideEnding() { H.ending.stop(); $('ending').hidden = true; $('ending').innerHTML = ''; }
  function menu() {
    const o = G.opts, sw = (k, t, d) => `<button class="opt" data-opt="${k}"><b>${t}: ${o[k] ? 'on' : 'off'}</b><span class="small soft">${d}</span></button>`;
    const v = SND.get(), vol = (k, t) => `<label class="vol"><span>${t}</span><input type="range" min="0" max="100" step="5" value="${Math.round(v[k] * 100)}" data-vol="${k}" style="--c:var(--hot);--p:${v[k] * 100}%"></label>`;
    dialog(`<h2>Menu</h2><div class="card" style="background:var(--wash)"><div class="row"><h3 class="grow">Sound</h3><button class="btn" style="background:#fff" data-mute></button></div>${vol('music', 'Music')}${vol('fx', 'Effects')}</div>${sw('retreat', 'Retreat when losing', 'Your fleets withdraw from a hopeless battle.')}${sw('autoBattle', 'Fight battles automatically', 'When off, you choose before each battle: take command, automatic or retreat.')}${sw('skip', 'Skip battle replays', 'Battles still appear in the news, where you can watch them.')}${sw('noReport', 'Skip the warning report', 'Warnings still show on the map, but the turn does not stop for them.')}${sw('autoTech', 'Choose research for me', 'New projects start without asking.')}
      <p class="small soft">${G.tut ? 'This is the practice game. It is kept apart from the game you have saved.' : cloud ? 'The game saves every turn, in this browser and in your private copy online.' : 'The game saves every turn in this browser.'}${G.tut ? '' : ' Save to a file to keep a copy on your device or move the game to another one.'}</p>
      ${G.tut ? '' : '<div class="row"><button class="btn" data-savefile>Save to a file</button><button class="btn" data-loadfile>Load a save</button><button class="btn" data-tut="open">Tutorial</button></div>'}<div class="row"><button class="btn go" data-close>Back to the game</button><button class="btn" data-help>How to play</button><button class="btn" data-wiki="">Encyclopedia</button><button class="btn bad" data-new>Leave for the start screen</button></div>`);
  }

  // ---------- Battle replay ----------
  let bt = null;
  function stopBattle() { if (bt) { cancelAnimationFrame(bt.raf); bt = null; } }
  function watch(b, after) {
    const S = b.e.map(i => (i >= 0 ? G.empires[i] : null)), meI = b.e.indexOf(G.human), won = b.winner === meI, foe = S[1 - meI];
    dialog(`<div class="row"><h2 class="grow">Battle of ${esc(G.stars[b.star].name)}</h2><button class="btn" data-skipb>Skip</button></div><canvas class="battle" id="bc"></canvas>
      <div class="row" id="bres" style="visibility:hidden"><p class="grow"><b>${won ? 'Victory' : b.left === meI ? 'Your fleet withdrew' : 'Defeat'}</b> against ${foe ? 'the ' + esc(spName(foe)) : 'the Mootkeeper'}. You lost ${plural(b.lost[meI], 'ship')}${meI === 1 && b.basesLost ? ` and ${plural(b.basesLost, 'missile base')}` : ''}, they lost ${foe ? plural(b.lost[1 - meI], 'ship') + (meI === 0 && b.basesLost ? ` and ${plural(b.basesLost, 'missile base')}` : '') : b.lost[1 - meI] ? 'everything' : 'nothing'}.</p><button class="btn go" data-close>Continue</button></div>`, true, after);
    const c = $('bc'), w = c.width = 1200, h = c.height = 600, g = c.getContext('2d');
    const sky = document.createElement('canvas'); sky.width = w; sky.height = h; const sg = sky.getContext('2d'); nebula(sg, w, h, (b.star + 3) * 91);
    if (b.biome) { const st = G.stars[b.star]; sg.drawImage(A.planet(b.biome, st.look, 420, 60), w - 330, 90, 520, 520); }
    const u = b.before.map((side, si) => { const m = side.filter(x => !x.planet).length; let k = 0; return side.map(x => { const p = { ...x, si, alive: x.n, sp: S[si] ? S[si].sp : null, flash: 0 }; if (x.planet) { p.x = w - 150; p.y = 350; } else { p.x = si ? w - 350 : 180; p.y = x.warden ? h / 2 : h * (k + 1) / (m + 1); p.len = [44, 70, 104, 150][x.hull]; k++; } return p; }); });
    const evs = []; b.log.forEach((r, ri) => { const gap = Math.min(.16, 1.3 / Math.max(1, r.length)); r.forEach((v, i) => evs.push({ t: ri * 1.55 + .5 + i * gap, v })); });
    const speed = Math.max(1, b.log.length * 1.55 / 16), end = b.log.length * 1.55 + 1; let last = performance.now(), T = calm ? end : 0; const shots = [], booms = [];
    bt = { raf: 0, skip() { T = end; } };
    const step = now => {
      const dt = Math.min(.05, (now - last) / 1000) * speed; last = now; T += dt;
      while (evs.length && evs[0].t <= T) { const { v } = evs.shift(), a = u[v[0]][v[1]], t = u[1 - v[0]][v[2]]; shots.push({ a, t, k: v[3], at: T, kills: v[5], dmg: v[4] }); if (T < end) fx(v[3] === 'beam' ? 'beam' : v[3] === 'bomb' ? 'bomb' : 'missile'); }
      g.drawImage(sky, 0, 0);
      const adv = Math.min(1, T / 5) * 150;
      for (const side of u) for (const p of side) {
        if (p.planet) { if (p.n) label(g, `${p.alive} ${p.alive === 1 ? 'base' : 'bases'}`, w - 130, 560); p.dx = p.x; continue; }
        p.dx = p.x + (p.si ? -adv * .6 : adv) + Math.sin(T * 1.3 + p.y) * 5; if (p.alive <= 0) continue;
        if (p.warden) { A.warden(g, p.dx, p.y, 95, T); continue; }
        const show = Math.min(5, p.alive); for (let i = show - 1; i >= 0; i--) A.ship(g, p.sp, p.hull, p.dx - (p.si ? -1 : 1) * Math.ceil(i / 2) * p.len * .5, p.y + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * p.len * .42, p.len, p.si ? -1 : 1, { color: S[p.si].color, flick: Math.sin(T * 30 + i) });
        label(g, `${p.alive} × ${p.name}`, p.dx, p.y + p.len * (.5 + .42 * Math.floor(show / 2)) + 26);
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i], q = (T - s.at) / (s.k === 'beam' ? .34 : .6), col = s.a.warden ? '#ffb14d' : A.shade(S[s.a.si].color, .35);
        if (q >= 1 || (s.k === 'beam' && q > .4 && !s.hit)) { if (!s.hit) { s.hit = 1; s.t.alive = Math.max(0, s.t.alive - s.kills); if (s.dmg > 0 && T < end) fx(s.kills ? 'boom' : 'hit'); if (s.dmg > 0) booms.push({ x: s.t.dx + Math.sin(s.at * 99) * 26, y: s.t.y + Math.cos(s.at * 77) * 22, at: T, r: s.kills ? 34 + Math.min(40, s.kills * 5) : 14 }); } if (q >= 1) { shots.splice(i, 1); continue; } }
        const x0 = s.a.dx, y0 = s.a.y, x1 = s.t.dx, y1 = s.t.y;
        if (s.k === 'beam') { g.globalAlpha = 1 - q; g.strokeStyle = col; g.lineWidth = 7; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); g.globalAlpha = 1; }
        else for (let j = 0; j < 4; j++) { const f = Math.max(0, q - j * .06), x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f + Math.sin(f * 3.14) * (j - 1.5) * 46; g.fillStyle = s.k === 'bomb' ? '#ffcf5a' : '#fff'; g.beginPath(); g.arc(x, y, s.k === 'bomb' ? 7 : 5, 0, 7); g.fill(); g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x - (x1 - x0) * .035, y - (y1 - y0) * .035); g.stroke(); }
      }
      for (let i = booms.length - 1; i >= 0; i--) { const o = booms[i], q = (T - o.at) / .5; if (q >= 1) { booms.splice(i, 1); continue; } g.globalAlpha = 1 - q; g.fillStyle = '#ff7a3a'; g.beginPath(); g.arc(o.x, o.y, o.r * (.4 + q), 0, 7); g.fill(); g.fillStyle = '#fff0c8'; g.beginPath(); g.arc(o.x, o.y, o.r * (.4 + q) * .5, 0, 7); g.fill(); g.globalAlpha = 1; }
      if (T >= end) {
        if (evs.length || shots.length) { evs.splice(0).forEach(({ v }) => { const t = u[1 - v[0]][v[2]]; t.alive = Math.max(0, t.alive - v[5]); }); shots.splice(0).forEach(s => { if (!s.hit) s.t.alive = Math.max(0, s.t.alive - s.kills); }); bt.raf = requestAnimationFrame(step); return; }
        const r = $('bres'); if (r) r.style.visibility = 'visible'; const k = document.querySelector('[data-skipb]'); if (k) k.style.visibility = 'hidden'; if (!booms.length) return;
      }
      bt.raf = requestAnimationFrame(step);
    };
    bt.raf = requestAnimationFrame(step);
  }
  function label(g, t, x, y) { g.font = '700 22px "Schibsted Grotesk",system-ui'; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#0f0c16'; g.lineJoin = 'round'; g.strokeText(t, x, y); g.fillStyle = '#fff'; g.fillText(t, x, y); }

  // ---------- Turn ----------
  // Asks how to fight a battle of the player's, and returns its result
  function fightIt(v) {
    const auto = () => E.fight(G, v.A, v.B);
    if (G.opts.autoBattle) return Promise.resolve(auto());
    const mine = v.A.e === G.human ? 0 : 1, S = [v.A, v.B], foe = S[1 - mine].e >= 0 ? G.empires[S[1 - mine].e] : null, stay = mine === 1 && v.B.planet;
    const side = (s, t) => `<div class="card" style="background:var(--wash);gap:6px"><h3>${t}</h3>${s.stacks.map(x => `<div class="row"><span class="grow">${x.planet ? 'Missile bases' : esc(x.name)}</span><b>${x.n}</b></div>`).join('')}<div class="row small soft"><span class="grow">Strength</span>${n0(s.stacks.reduce((a, x) => a + E.stackPower(x), 0))}</div></div>`;
    return new Promise(ok => {
      dialog(`<h2>Battle at ${esc(v.star.name)}</h2><p>${mine ? `The ${esc(foe ? spName(foe) : 'Mootkeeper')} attack you.` : foe ? `You attack the ${esc(spName(foe))}.` : 'The Mootkeeper stirs.'}</p><div class="pair" style="grid-template-columns:repeat(2,minmax(0,1fr))">${side(S[mine], 'You')}${side(S[1 - mine], foe ? esc(spName(foe)) : 'The Mootkeeper')}</div>
        <div class="row"><button class="btn go" data-fight="tac">Take command</button><button class="btn" data-fight="auto">Fight automatically</button>${stay ? '' : '<button class="btn" data-fight="run">Retreat</button>'}<button class="btn" data-wiki="c:battle">About battles</button></div>`);
      $('modal').onfight = async how => {
        closeDialog();
        if (how === 'run') return ok({ log: [], tac: true, left: mine, winner: 1 - mine });
        if (how === 'auto') return ok(auto());
        try { ok(await H.battle.run({ G, star: v.star, A: v.A, B: v.B, me: mine, sky: nebula })); }
        catch (e) { console.warn(e); $('tac').hidden = true; $('tac').innerHTML = ''; toast('The 3D battle could not start here, so it was fought automatically.'); ok(auto()); }
      };
    });
  }
  async function endTurn() {
    if (!G || U.busy || !$('modal').hidden || !$('ending').hidden) return;
    if (G.over) return gameOver();
    fx('turn');
    const e = me(); FIELD_IDS.forEach(f => { if (!e.res[f].tech && E.techChoices(e, f).length) e.res[f].tech = AI.pickTech(G, e, f); });
    U.mode = null; U.fleet = null; U.said = '';
    save(true); U.busy = true;
    try { const it = E.turnSteps(G); let r = it.next(); while (!r.done) r = it.next(await fightIt(r.value)); } finally { U.busy = false; }
    const danger = newDanger(); U.report = G.opts.noReport ? null : danger;
    save(true);
    if (U.talk != null && !G.empires[U.talk].alive) U.talk = null;
    queue = G.pending.slice();
    refresh();
    const show = G.opts.skip ? [] : G.battles.filter(b => !b.tac).slice(0, 3);
    const run = () => { const b = show.shift(); if (b) watch(b, run); else next(); };
    if (!show.length && !queue.length && !U.report && !G.over) { const n = danger ? [0, danger] : NEWSFX.find(([k]) => G.news.some(x => k.includes(x.kind))); if (n) setTimeout(fx, 350, n[1]); }
    run();
  }
  // The most important news of the turn decides what you hear
  const NEWSFX = [[['war'], 'war'], [['conquest', 'battle'], 'boom'], [['science'], 'science'], [['colony'], 'colony'], [['diplo'], 'hail'], [['ships', 'build'], 'build']];
  function go(s) { U.screen = s === 'map' ? null : s; U.talk = null; U.said = ''; U.mode = null; if (s === 'ships') U.draft = U.draft || blankDraft(); refresh(); }
  const speak = (o, r) => { U.said = r.text; changed(); if (r.ok) toast('Agreed'); };

  // ---------- Events ----------
  function bind() {
    bindMap();
    $('endTurn').onclick = endTurn; $('menuBtn').onclick = menu; $('coach').onclick = coachClick;
    $('nav').onclick = e => { const b = e.target.closest('[data-nav]'); if (b) go(b.dataset.nav); };
    $('hint').onclick = e => { if (e.target.closest('[data-cancel]')) { U.mode = null; U.fleet = null; refresh(); } };
    $('news').onclick = e => { const b = e.target.closest('[data-n]'); if (b) openNews(+b.dataset.n); };
    $('alerts').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.look) look(+b.dataset.look); else report(); };
    $('panel').addEventListener('click', panelClick); $('panel').addEventListener('input', panelInput); $('panel').addEventListener('change', panelChange);
    $('panel').addEventListener('focusin', e => { if (e.target.dataset.n) e.target.select(); }); $('panel').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.n) e.target.blur(); });
    $('screen').addEventListener('click', screenClick); $('screen').addEventListener('input', screenInput); $('screen').addEventListener('change', screenChange);
    slideGuard($('panel')); slideGuard($('screen'));
    $('modal').addEventListener('click', modalClick);
    $('modal').addEventListener('input', e => { const k = e.target.dataset.vol; if (!k) return; SND.volume(k, e.target.value / 100); e.target.style.setProperty('--p', e.target.value + '%'); if (k === 'fx') fx('ok'); });
    $('ending').onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('look' in b.dataset) { hideEnding(); refresh(); $('endTurn').focus({ preventScroll: true }); } else if ('new' in b.dataset) { save(true); startScreen(); } };
    // A soft click for every button; buttons with a sound of their own are left out
    document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (!b) return; if ('mute' in b.dataset) { SND.toggle(); return; } if (b.id !== 'endTurn' && !b.dataset.settle) fx(b.classList.contains('go') ? 'ok' : 'click'); });
    SND.watch(muteButtons);
    addEventListener('resize', () => { if (G) { size(); bg = null; alerts(); draw(); } else paintSky(); });
    addEventListener('keydown', e => {
      if (!$('ending').hidden) { if (e.key === 'Escape') { hideEnding(); refresh(); } return; }
      if (!G || U.busy || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'Escape') { if (!$('modal').hidden) { if ($('modal').querySelector('[data-close]')) closeDialog(); } else if (U.mode) { U.mode = null; U.fleet = null; refresh(); } else if (U.screen) go('map'); else { U.sel = null; refresh(); } }
      else if ((e.key === 'e' || e.key === 'E') && !e.ctrlKey && !e.metaKey && !e.repeat) endTurn();
      else if (e.key === '?') H.encyclopedia.open();
      else if ('12345'.includes(e.key) && $('modal').hidden) go(['map', ...NAV.map(n => n[0])][+e.key - 1]);
    });
    if (document.fonts) document.fonts.ready.then(draw);
  }
  function muteButtons() {
    const v = SND.get(), on = v.on && (v.music > 0 || v.fx > 0);
    document.querySelectorAll('[data-mute]').forEach(b => {
      if (b.closest('.zoom')) { b.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on'); b.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.500z" fill="currentColor"/>${on ? '<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'}</svg>`; }
      else b.textContent = on ? 'Sound: on' : 'Sound: off';
    });
  }
  function panelClick(ev) {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset, s = U.sel != null ? G.stars[U.sel] : null, f = curFleet();
    if ('x' in d) { U.sel = null; U.fleet = null; U.mode = null; return refresh(); }
    if (colonyClick(b)) return;
    if (d.rush) { const v = Math.min(+d.rush, me().treasury); me().treasury -= v; s.boost = (s.boost || 0) + v; return changed(); }
    if ('troops' in d) { U.troops = +$('troops').value; U.mode = 'troops'; return refresh(); }
    if (d.fleet) return selectFleet(G.fleets.find(x => x.id === +d.fleet));
    if (d.recall) { const q = G.fleets.find(x => x.id === +d.recall); if (q) { const at = q.from; E.recallFleet(G, q); U.fleet = null; U.mode = null; U.sel = at; } return changed(); }
    if (d.untroop) { const t = G.troops.find(x => x.id === +d.untroop); if (t) E.recallTroops(G, t); return changed(); }
    if (d.settle) { const q = G.fleets.find(x => x.id === +d.settle), at = q.at; if (E.colonize(G, q)) { E.governor(G, G.stars[at]); fx('colony'); U.fleet = null; U.mode = null; U.sel = at; toast(`${G.stars[at].name} is settled. Send people there to help it grow.`); } return changed(); }
    if (d.less || d.more) { const k = d.less || d.more; U.count[k] = E.clamp((U.count[k] || 0) + (d.more ? 1 : -1) * (ev.shiftKey ? 10 : 1), 0, f.ships[k]); return refresh(); }
    if (d.rally != null) { if (d.rally === '') delete me().rally; else { me().rally = +d.rally; toast(`New ships will gather at ${G.stars[+d.rally].name}.`); } return changed(); }
    if (d.all || d.none) { U.count[d.all || d.none] = d.all ? f.ships[d.all] : 0; return refresh(); }
    if (d.every) { for (const k in f.ships) U.count[k] = d.every === 'all' ? f.ships[k] : 0; return refresh(); }
    if (d.hold) { f.hold = !f.hold; return changed(); }
    if (d.scrap) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Really scrap them?'; return; } for (const k in U.count) { f.ships[k] -= Math.min(U.count[k], f.ships[k]); if (!f.ships[k]) delete f.ships[k]; } if (!E.shipCount(f)) { G.fleets.splice(G.fleets.indexOf(f), 1); U.fleet = null; U.mode = null; } else U.count = { ...f.ships }; return changed(); }
    if (d.star) { U.fleet = null; U.mode = null; U.sel = +d.star; return refresh(); }
    if (d.talk) { go('diplomacy'); U.talk = +d.talk; return refresh(); }
  }
  function panelInput(ev) {
    const t = ev.target, s = G.stars[U.sel];
    // Typed numbers update in place: redrawing the panel would swallow the next tap
    if (t.dataset.n) { const f = curFleet(); if (!f) return; U.count[t.dataset.n] = E.clamp(Math.floor(+t.value) || 0, 0, f.ships[t.dataset.n]); $('ffacts').innerHTML = fleetFacts(E.fleetStats(G, { owner: f.owner, ships: U.count }), true); draw(); return; }
    if (t.dataset.sl != null) slide(t);
    else if (t.id === 'troops') { t.style.setProperty('--p', (t.value - 1) / Math.max(1, t.max - 1) * 100 + '%'); $('troopsN').innerHTML = `<b>${+t.value}M</b>`; }
  }
  function panelChange(ev) {
    const t = ev.target, s = G.stars[U.sel];
    if (t.dataset.n) { t.value = U.count[t.dataset.n] || 0; return; }
    if (t.dataset.sl != null) return changed();
    if (t.id === 'build') { s.build = t.value === '' ? null : +t.value; if (s.auto) E.governor(G, s); else if (!s.held && s.build != null && s.sl[0] < 5) E.setSlider(s, 0, 30); changed(); }
    if (t.id === 'rally') { if (t.value === '') delete s.rally; else s.rally = +t.value; changed(); }
    if (t.id === 'quota') { s.quota = +t.value; changed(); }
  }
  function screenClick(ev) {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset, e = me(), o = U.talk != null ? G.empires[U.talk] : null, dr = U.draft;
    if (colonyClick(b)) return;
    if (d.split) { U.split = U.split === +d.split ? null : +d.split; return refresh(); }
    if ('allauto' in d) { if (!d.sure) { b.dataset.sure = 1; b.textContent = 'Replace your ratios?'; return; } G.stars.forEach(s => { if (s.owner === e.id && !s.auto && !s.held) setFocus(s, s.focus || 'balanced'); }); return changed(); }
    if (d.allheld != null) { G.stars.forEach(s => { if (s.owner === e.id) s.held = !!d.allheld; }); return changed(); }
    if (d.goto) { U.sel = +d.goto; U.fleet = null; return go('map'); }
    if (d.tax) { e.tax = +d.tax; return changed(); }
    if ('even' in d) { FIELD_IDS.forEach(f => { e.res[f].w = 1; }); return changed(); }
    if (d.choose) return chooseTech(d.choose, null, changed);
    if (d.hull) { dr.hull = +d.hull; return refresh(); }
    if (d.auto) { U.draft = E.autoDesign(e, d.auto, d.auto === 'colony' ? 2 : dr.hull); return refresh(); }
    if (d.wn) { const [i, n] = d.wn.split(',').map(Number), x = dr.w[i]; if (x && x[0]) { const to = x[1] + n * (ev.shiftKey ? 10 : 1); x[1] = Math.max(0, n > 0 ? Math.max(x[1], Math.min(to, E.roomFor(e, dr, i))) : to); } return refresh(); }
    if ('fit' in d) { E.fitDesign(e, dr); return refresh(); }
    if (d.fill) { const x = dr.w[+d.fill]; if (x && x[0]) x[1] = E.roomFor(e, dr, +d.fill); return refresh(); }
    if (d.sp1) { const i = dr.sp.indexOf(d.sp1); if (i >= 0) dr.sp.splice(i, 1); else if (dr.sp.length < 2) dr.sp.push(d.sp1); else toast('A ship holds two modules.'); return refresh(); }
    if ('savedesign' in d) { dr.name = (dr.name || '').trim() || 'Unnamed'; dr.w = dr.w.filter(x => x[0] && x[1] > 0); E.addDesign(e, dr); toast(`${dr.name} is ready to build.`); U.draft = blankDraft(); return changed(); }
    if (d.retire) { const q = e.designs[+d.retire]; q.retired = true; G.stars.forEach(s => { if (s.owner === e.id && s.build === q.id) s.build = null; }); return changed(); }
    if (d.rank) { U.rank = d.rank; return refresh(); }
    if (d.talk) { U.talk = +d.talk; U.said = ''; return refresh(); }
    if ('back' in d) { U.talk = null; U.said = ''; return refresh(); }
    if (d.offer) { const q = { type: d.offer }; if (q.type === 'trade') q.amount = +d.v; if (q.type === 'joinwar') q.target = +d.v; if (q.type === 'swap') { q.give = $('tg').value; q.get = $('tr').value; } return speak(o, AI.offer(G, o.id, q)); }
    if (d.gift) return speak(o, AI.offer(G, o.id, { type: 'gift', credits: +d.gift }));
    if ('gifttech' in d) { const l = AI.canSwap(G, e.id, o.id); dialog(`<h2>Give a technology</h2>${l.map(id => `<button class="opt" data-tek="${id}"><b>${TECH[id].name}</b><span>${TECH[id].desc}</span></button>`).join('')}<button class="btn" data-close>Never mind</button>`); $('modal').ontek = id => { closeDialog(); speak(o, AI.offer(G, o.id, { type: 'gift', tech: id })); }; return; }
    if (d.mission || d.spend) { const s = e.spies[o.id] || (e.spies[o.id] = { spend: 0, mission: 'none', pts: 0 }); if (d.mission) { s.mission = d.mission; s.spend = d.mission === 'none' ? 0 : s.spend || 3; } else s.spend = +d.spend; return changed(); }
    if ('break' in d || 'war' in d) { if (!d.sure) { b.dataset.sure = 1; b.textContent = 'war' in d ? 'Really declare war?' : 'Really cancel it?'; return; } if ('war' in d) { AI.declareWar(G, G.human, o.id); U.said = 'So be it. You will regret this day.'; } else { AI.breakTreaty(G, G.human, o.id); U.said = 'Then our agreement is over.'; } return changed(); }
  }
  function screenInput(ev) {
    const t = ev.target, e = me();
    if (t.dataset.sl != null) return slide(t);
    if (t.dataset.rw) { e.res[t.dataset.rw].w = +t.value; t.style.setProperty('--p', t.value * 25 + '%'); let sum = 0; FIELD_IDS.forEach(f => { if (!e.res[f].done) sum += e.res[f].w; }); FIELD_IDS.forEach(f => { const q = $('rp' + f); if (q) q.textContent = Math.round(sum ? e.res[f].w / sum * 100 : 17) + '%'; }); }
    if (t.id === 'dname') U.draft.name = t.value;
  }
  function screenChange(ev) {
    const t = ev.target, d = t.dataset, e = me();
    if (d.rw || d.sl != null) return changed();
    if (d.f) { const s = G.stars[+d.f]; if (!s.held) setFocus(s, t.value); return changed(); }
    if (d.tech) { const r = e.res[d.tech]; if (r.tech !== t.value) { r.tech = t.value; r.prog *= .7; toast('Switching projects cost 30% of the progress.'); } return changed(); }
    if (d.d) { U.draft[d.d] = +t.value; return refresh(); }
    if (d.w != null) { const i = +d.w; while (U.draft.w.length <= i) U.draft.w.push(['', 0]); const had = U.draft.w[i][1]; U.draft.w[i] = [t.value, 0]; if (t.value) U.draft.w[i][1] = E.clamp(had || 1, 1, Math.max(1, E.roomFor(e, U.draft, i))); return refresh(); } // a bigger weapon takes the old one's place, as many as fit
  }
  function modalClick(ev) {
    const b = ev.target.closest('button'), m = $('modal'); if (!b) return; const d = b.dataset;
    if ('close' in d) return closeDialog();
    if (d.tut) return tutorial(d.tut, b);
    if (d.look) { closeDialog(); return look(+d.look); } if (d.n) { closeDialog(); return openNews(+d.n); }
    if (d.tek) return m.ontek(d.tek);
    if (d.fight) return m.onfight(d.fight);
    if (d.ans) return m.onanswer(d.ans === '1');
    if ('vote' in d) return m.onvote(d.vote === '' ? null : +d.vote);
    if ('accept' in d) return m.onaccept(); if ('defy' in d) return m.ondefy();
    if ('skipb' in d) return bt && bt.skip();
    if (d.visit) { closeDialog(); if ($('modal').hidden) { go('diplomacy'); U.talk = +d.visit; refresh(); } else { U.screen = 'diplomacy'; U.talk = +d.visit; } return; }
    if (d.opt) { G.opts[d.opt] = !G.opts[d.opt]; save(); return menu(); }
    if ('savefile' in d) return saveFile(); if ('loadfile' in d) return loadDialog();
    if ('pickfile' in d) return $('saveFile').click(); if ('pastesave' in d) return offerLoad($('pasteText').value); if ('loadit' in d) return m.onload_();
    if ('copysave' in d) { const t = $('saveText'); t.select(); const ok = () => toast('Copied'), no = () => toast('Select the text and copy it yourself.'); return navigator.clipboard ? navigator.clipboard.writeText(t.value).then(ok, no) : no(); }
    if ('help' in d) return help();
    if ('new' in d) { save(true); onClose = null; closeDialog(); startScreen(); }
  }

  function boot(d) {
    bind();
    const s = localSave(); if (d && d.playing && s) load(s.G); else startScreen();
    openCloud();
  }
  // The choice to install can arrive after the start screen is drawn
  if (H.app) H.app.onchange = () => { if (!G && $('modal').hidden) startScreen(); };
  H.ui = { zip, unzip, U, ringed: () => ringed, state: () => G, load, endTurn, at: id => [sx(G.stars[id].x), sy(G.stars[id].y)] };
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => { save(); return { playing: !!G && !G.tut }; });
  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
})(globalThis.H);
