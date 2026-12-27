/* Starmoot: the victory and defeat screens. */
(function (H) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let live = 0;
  // scene: { mood: 'won' | 'fallen' | 'ruled', home, look, species, color, fleets: [{ sp, color }], sky }
  function paint(c, s) {
    const run = ++live, A = H.art, g = c.getContext('2d'); let W, HH, k, back, P;
    const R = (i, n) => { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); };
    const glow = (q, x, y, r, stops) => { const f = q.createRadialGradient(x, y, 0, x, y, r); stops.forEach(([o, col]) => f.addColorStop(o, col)); q.fillStyle = f; q.fillRect(0, 0, W, HH); };
    function build() {
      k = Math.min(2, devicePixelRatio || 1); W = c.width = Math.round(c.clientWidth * k); HH = c.height = Math.round(c.clientHeight * k); if (!W || !HH) return;
      const tall = HH > W * .95, d = tall ? W * 1.15 : Math.min(HH * 1.25, W * .72); P = { x: tall ? W * .62 : W * .76, y: tall ? HH * .3 : HH * .62, r: d * .43, d, tall };
      back = document.createElement('canvas'); back.width = W; back.height = HH; const q = back.getContext('2d');
      s.sky(q, W, HH, s.mood === 'won' ? 77 : s.mood === 'ruled' ? 311 : 905);
      const sx = P.x - P.r * .72, sy = P.y - P.r * .7;
      q.globalCompositeOperation = 'lighter';
      if (s.mood === 'won') glow(q, sx, sy, P.r * 2.1, [[0, '#fff3d6'], [.05, '#ffd58c'], [.16, '#f0803c88'], [.5, '#a5324433'], [1, '#00000000']]);
      if (s.mood === 'ruled') glow(q, sx, sy, P.r * 1.8, [[0, s.color + 'bb'], [.35, s.color + '44'], [1, '#00000000']]);
      if (s.mood === 'fallen') glow(q, P.x, P.y, P.r * 2.1, [[0, '#ff5a1f99'], [.5, '#c02a1a44'], [1, '#00000000']]);
      q.globalCompositeOperation = 'source-over';
      const px = Math.min(640, Math.round(d)); q.imageSmoothingQuality = 'high';
      q.drawImage(A.planet(s.mood === 'fallen' ? 'inferno' : s.home, s.look, px, s.mood === 'fallen' ? 0 : 90), P.x - d / 2, P.y - d / 2, d, d);
      if (s.mood === 'won') { q.globalCompositeOperation = 'lighter'; glow(q, sx, sy, P.r * .6, [[0, '#fff6e0cc'], [.12, '#ffdf9e88'], [.4, '#ff9a4a33'], [1, '#00000000']]); q.globalCompositeOperation = 'source-over'; }
    }
    // Ships keep station around a flagship; escorts sit behind it on both sides
    const spots = [[0, 0, 3, 1], [-.95, -.5, 2, .62], [-.95, .5, 2, .62], [-1.55, -.92, 1, .42], [-1.55, .92, 1, .42], [-1.5, 0, 2, .5], [-2.1, -1.3, 0, .26], [-2.1, 1.3, 0, .26], [-2.15, -.5, 1, .34], [-2.15, .5, 1, .34]];
    function fleet(t) {
      const L = P.tall ? W * .3 : Math.min(W * .2, HH * .34), q = calm ? 1 : 1 - Math.pow(1 - Math.min(1, t / 3.2), 3), cx = P.x + P.r * (P.tall ? .12 : .3) - (1 - q) * W * .9, cy = P.y - P.r * (P.tall ? .05 : .2), tilt = -.2;
      const order = spots.map((p, i) => [p, i]).sort((a, b) => a[0][3] - b[0][3]);
      for (const [[x, y, hull, z], i] of order) {
        const f = s.fleets[i % s.fleets.length], wob = calm ? 0 : Math.sin(t * .9 + i * 1.7) * L * .02, a = x * L * .78, b = y * L * .78;
        A.ship(g, f.sp, hull, cx + a * Math.cos(tilt) - b * Math.sin(tilt), cy + a * Math.sin(tilt) + b * Math.cos(tilt) + wob, L * z, 1, { color: f.color, rot: tilt, flick: calm ? 0 : Math.sin(t * 24 + i * 2) });
      }
    }
    // A scorched hull, darkened inside its own outline only
    const hulks = [0, 1, 2, 3].map(h => { const q = document.createElement('canvas'); q.width = q.height = 480; const x = q.getContext('2d'); if (s.mood !== 'fallen') return q; A.ship(x, s.species, h, 240, 240, 440, 1, { color: s.color, engine: false }); x.globalCompositeOperation = 'source-atop'; const f = x.createLinearGradient(0, 100, 0, 380); f.addColorStop(0, '#2a1418a0'); f.addColorStop(1, '#12080ce0'); x.fillStyle = f; x.fillRect(0, 0, 480, 480); return q; });
    function wreck(t) {
      for (let i = 0; i < 9; i++) {
        const far = i < 5, x = P.x + (R(i, 1) - .5) * P.r * 1.9 + Math.sin(t * .05 + i) * P.r * .06, y = P.y + (R(i, 2) - .55) * P.r * 1.7 + Math.cos(t * .04 + i * 2) * P.r * .05, len = P.r * (far ? .16 : .34) * (.7 + R(i, 3) * .6);
        const hull = far ? i % 3 : 2 + i % 2, a = R(i, 4) * 6.28 + t * (R(i, 5) - .5) * .12;
        for (const half of [0, 1]) { // each hull is broken in two, and the halves drift apart
          g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); const w = len * .56;
          if (half) { g.moveTo(0, -w); g.lineTo(len, -w); g.lineTo(len, w); g.lineTo(.06 * len, w); g.lineTo(-.06 * len, w * .3); g.lineTo(.08 * len, -.1 * len); } else { g.moveTo(-.02 * len, -w); g.lineTo(-len, -w); g.lineTo(-len, w); g.lineTo(.03 * len, w); g.lineTo(-.09 * len, w * .3); g.lineTo(.05 * len, -.1 * len); }
          g.closePath(); g.translate((half ? 1 : -1) * len * .08, half * len * .05); g.rotate((half ? 1 : -1) * .1); g.clip(); const z = len * 480 / 440; g.drawImage(hulks[hull], -z / 2, -z / 2, z, z); g.restore();
        }
        if (!far) { const f = .6 + .4 * Math.sin(t * 7 + i * 3) * Math.sin(t * 3.1 + i); g.globalCompositeOperation = 'lighter'; const q = g.createRadialGradient(x, y, 0, x, y, len * .3); q.addColorStop(0, `rgba(255,170,80,${.55 * f})`); q.addColorStop(1, 'rgba(255,60,20,0)'); g.fillStyle = q; g.fillRect(x - len, y - len, len * 2, len * 2); g.globalCompositeOperation = 'source-over'; }
      }
      for (let i = 0; i < 60; i++) { const q = (t * (.02 + R(i, 6) * .05) + R(i, 7)) % 1; g.globalAlpha = Math.sin(q * Math.PI) * .9; g.fillStyle = i % 3 ? '#ff8a3c' : '#ffd9a0'; g.beginPath(); g.arc(P.x + (R(i, 8) - .5) * P.r * 3 + Math.sin(q * 6 + i) * 12 * k, P.y + P.r * (1 - q * 2.3), (.8 + R(i, 9) * 1.8) * k, 0, 7); g.fill(); } g.globalAlpha = 1;
    }
    // Salutes above the planet: rings of sparks, one after another
    function salute(t) {
      if (calm) return; const cols = ['#ffd58c', '#ffffff', s.color, '#ff8a5c'];
      for (let j = 0; j < 4; j++) {
        const T = t - 3 - j * .9; if (T < 0) continue; const len = 3.6, n = Math.floor(T / len), q = (T % len) / 2; if (q > 1) continue;
        const x = P.x + (R(n * 4 + j, 1) - .62) * P.r * 2, y = P.y - P.r * (.55 + R(n * 4 + j, 2) * .6), r = P.r * (.16 + R(n * 4 + j, 3) * .16) * (1 - Math.pow(1 - q, 3));
        g.globalAlpha = (1 - q) * (1 - q); g.fillStyle = cols[(n + j) % 4]; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, z = i % 2 ? 1 : .62; g.beginPath(); g.arc(x + Math.cos(a) * r * z, y + Math.sin(a) * r * z + q * q * P.r * .08, 2.1 * k * (1.2 - q), 0, 7); g.fill(); }
      }
      g.globalAlpha = 1;
    }
    let t0 = performance.now(), w0 = 0, h0 = 0;
    (function frame(now) {
      if (run !== live || !c.isConnected) return;
      if (c.clientWidth !== w0 || c.clientHeight !== h0) { w0 = c.clientWidth; h0 = c.clientHeight; build(); }
      if (W && HH) { const t = calm ? 6 : Math.max(0, (now - t0) / 1000); g.drawImage(back, 0, 0); if (s.mood === 'won') salute(t); if (s.mood === 'fallen') wreck(t); else fleet(t); }
      requestAnimationFrame(frame);
    })(t0);
  }
  H.ending = { paint, stop() { live++; } };
})(globalThis.H);
