/* Starmoot: sound. Music is a five-minute track that loops; every effect is made on the spot with Web Audio. */
(function (H) {
  const KEY = 'heliarch.sound.v1';
  const set = { on: true, music: .5, fx: .6 };
  const unit = (v, d) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d);
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) { set.on = s.on !== false; set.music = unit(s.music, set.music); set.fx = unit(s.fx, set.fx); } } catch (e) { }
  let ac = null, out = null, hiss = null, touched = false, duck = 1, duckT = 0, triedBlob = false;

  // ---------- Music ----------
  const song = new Audio(); song.loop = true; song.preload = 'none'; song.src = 'music.mp3';
  song.addEventListener('ended', () => { song.currentTime = 0; tune(); }); // where the host cannot seek, loop alone may stop
  song.addEventListener('error', async () => {
    if (triedBlob) return; triedBlob = true;
    try { const r = await fetch('music.mp3'); if (r.ok) { song.src = URL.createObjectURL(await r.blob()); tune(); } } catch (e) { }
  });
  function tune() {
    song.volume = set.music * set.music * duck; // squared, so the slider feels even to the ear
    const play = touched && set.on && set.music > 0 && !document.hidden;
    if (play && song.paused) { const p = song.play(); if (p) p.catch(() => { }); } else if (!play && !song.paused) song.pause();
  }
  // Quiet the music under a longer effect, then bring it back gently
  function dip(sec) {
    clearInterval(duckT); duck = .25; tune(); const until = performance.now() + sec * 1000;
    duckT = setInterval(() => { if (performance.now() < until) return; duck = Math.min(1, duck + .04); tune(); if (duck >= 1) clearInterval(duckT); }, 100);
  }

  // ---------- Effects ----------
  function wake() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      ac = new AC(); out = ac.createGain(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 14; out.connect(lim); lim.connect(ac.destination);
      hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume().catch(() => { });
    return true;
  }
  function env(at, vol, attack, len) { const g = ac.createGain(); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(.0001, at + len); g.connect(out); return g; }
  // A note that slides from f0 to f1
  function tone(f0, f1, len, vol, o) {
    o = o || {}; const at = ac.currentTime + (o.at || 0), n = ac.createOscillator(); n.type = o.type || 'sine'; n.frequency.setValueAtTime(f0, at); if (f1 !== f0) n.frequency.exponentialRampToValueAtTime(f1, at + len);
    let end = env(at, vol, o.attack || .005, len); if (o.cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.cut; f.connect(end); end = f; }
    n.connect(end); n.start(at); n.stop(at + len + .05);
  }
  // Filtered noise that sweeps from f0 to f1
  function wind(f0, f1, len, vol, o) {
    o = o || {}; const at = ac.currentTime + (o.at || 0), n = ac.createBufferSource(), f = ac.createBiquadFilter(); n.buffer = hiss; n.loop = true;
    f.type = o.type || 'lowpass'; f.Q.value = o.q || .8; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + len);
    n.connect(f); f.connect(env(at, vol, o.attack || .005, len)); n.start(at, Math.random()); n.stop(at + len + .05);
  }
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const bell = (m, at, vol, len) => { tone(hz(m), hz(m), len || 1.2, vol, { at }); tone(hz(m) * 2.76, hz(m) * 2.76, .35, vol * .3, { at }); };
  const horn = (m, at, len, vol) => { for (const d of [-.08, .07]) tone(hz(m + d), hz(m + d), len, vol, { at, type: 'sawtooth', attack: .09, cut: 1400 }); };
  const FX = {
    click() { tone(1500, 1050, .06, .16); },
    ok() { tone(700, 1050, .11, .14, { type: 'triangle' }); },
    turn() { wind(300, 1800, .45, .16, { type: 'bandpass', attack: .2 }); tone(196, 294, .5, .16, { type: 'triangle', attack: .06 }); },
    move() { wind(1100, 260, .5, .22, { type: 'bandpass', attack: .06 }); tone(130, 82, .45, .14, { type: 'sawtooth', cut: 420, attack: .05 }); },
    beam() { tone(1750, 260, .28, .2, { type: 'sawtooth', cut: 3600 }); tone(2600, 500, .2, .07); },
    missile() { wind(700, 3400, .5, .22, { type: 'bandpass', attack: .08 }); tone(220, 480, .4, .06, { type: 'sawtooth', cut: 900 }); },
    bomb() { tone(900, 170, .6, .13, { type: 'triangle', attack: .05 }); },
    hit() { wind(2400, 200, .24, .26); tone(150, 60, .2, .22); },
    boom() { wind(1700, 60, .95, .3); tone(105, 32, .8, .28); wind(5000, 700, .14, .2); },
    science() { [74, 78, 81, 86].forEach((m, i) => bell(m, i * .09, .06)); },
    build() { tone(330, 330, .12, .12, { type: 'triangle' }); tone(495, 495, .22, .12, { type: 'triangle', at: .1 }); },
    colony() { [62, 69, 74, 78].forEach((m, i) => tone(hz(m), hz(m), 1.3 - i * .1, .1, { at: i * .12, type: 'triangle', attack: .04 })); },
    hail() { tone(620, 620, .09, .1); tone(830, 830, .09, .1, { at: .12 }); tone(620, 930, .22, .1, { at: .24 }); },
    war() { for (const t of [0, .42, .84]) { tone(330, 233, .36, .1, { at: t, type: 'sawtooth', cut: 1500, attack: .03 }); tone(82, 82, .36, .12, { at: t }); } },
    victory() {
      dip(8);
      [[62, 0, .5], [66, .3, .5], [69, .6, .5], [74, .9, 1.4], [71, 2.2, .5], [74, 2.5, .5], [78, 2.8, 3.6]].forEach(([m, t, l]) => horn(m, t, l, .05));
      [[50, .9, 1.5], [57, .9, 1.5], [55, 2.2, .8], [50, 2.8, 4], [57, 2.8, 4], [69, 2.8, 4], [74, 2.8, 4]].forEach(([m, t, l]) => horn(m, t, l, .03));
      [86, 90, 93, 98, 102, 105].forEach((m, i) => bell(m, 3 + i * .16, .03, 2.4)); tone(73, 73, 3.5, .1, { at: 2.8, attack: .02 }); wind(6000, 1500, 2.5, .06, { at: 2.8, type: 'highpass' });
    },
    defeat() {
      dip(9);
      [[62, 0, 1.6], [60, 1.4, 1.6], [58, 2.8, 1.6], [57, 4.2, 4]].forEach(([m, t, l]) => { horn(m, t, l, .035); tone(hz(m - 12), hz(m - 12), l, .06, { at: t, type: 'triangle', attack: .2 }); });
      horn(50, 4.2, 4, .035); horn(53, 4.2, 4, .025); for (const t of [0, 2.8, 4.2]) { tone(62, 36, 1.6, .22, { at: t }); wind(260, 60, 1.4, .14, { at: t }); }
    }
  };
  const GAP = { beam: 45, hit: 60, boom: 90, missile: 80, click: 40 }, lastAt = {};
  function fx(name) {
    if (!set.on || !set.fx || !touched || document.hidden) return;
    const now = performance.now(); if (now - (lastAt[name] || -1e9) < (GAP[name] || 150)) return; lastAt[name] = now;
    try { if (!wake()) return; out.gain.value = set.fx * 3.6; FX[name](); } catch (e) { console.warn(e); }
  }

  // ---------- Settings ----------
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) { } }
  function apply() { keep(); if (out) out.gain.value = set.on ? set.fx * 3.6 : 0; tune(); for (const f of watchers) f(set); }
  const watchers = [];
  // Browsers allow sound only after the player has touched the page
  function first() { if (!touched) { touched = true; tune(); } if (ac && ac.state !== 'running') wake(); else if (song.paused) tune(); }
  for (const t of ['pointerup', 'click', 'keydown']) addEventListener(t, first, true);
  document.addEventListener('visibilitychange', () => { tune(); if (ac) { if (document.hidden) ac.suspend().catch(() => { }); else if (touched) wake(); } });
  H.sound = {
    fx, names: Object.keys(FX), song, get: () => ({ ...set }),
    volume(k, v) { set[k] = Math.max(0, Math.min(1, v)); set.on = true; apply(); },
    toggle() { set.on = !set.on; if (set.on && !set.music && !set.fx) { set.music = .5; set.fx = .6; } apply(); fx('ok'); return set.on; },
    watch(f) { watchers.push(f); f(set); },
    refresh() { for (const f of watchers) f(set); }
  };
})(globalThis.H);
