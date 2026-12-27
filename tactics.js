/* Starmoot: rules of a tactical battle. No drawing here, so battles can be tested without a browser.
   The field is WIDE x DEEP cells on three altitudes. Stacks act one at a time, quickest first. */
(function (H) {
  const E = H.engine, { WEAPONS } = H.data;
  const WIDE = 14, DEEP = 9, HIGH = 3, ROUNDS = 20;
  const RANGE = { beam: 6, missile: 30, bomb: 1 };
  const key = (x, y, z) => x + y * WIDE + z * WIDE * DEEP;
  const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < WIDE && y < DEEP && z < HIGH;
  const planetCell = (x, y) => x >= 12 && y >= 3 && y <= 5;
  const alive = u => u.s.n > 0;
  const moves = s => (s.planet ? 0 : Math.min(8, 2 + Math.round(s.speed * .6)));

  // A attacks from the left, B defends on the right, in front of the planet
  function create(G, A, B) {
    const b = { G, sides: [A, B], units: [], rocks: [], rock: new Set(), round: 0, queue: [], unit: null, over: null };
    const rows = [4, 2, 6, 3, 5, 1, 7, 0, 8];
    [A, B].forEach((S, side) => {
      let i = 0;
      for (const s of S.stacks) {
        const u = { id: b.units.length, side, s, fx: side ? -1 : 1, fy: 0, mp: 0, shot: [], evade: false };
        if (s.planet) Object.assign(u, { x: 12, y: 4, z: 1 });
        else { const c = Math.floor(i / 9); Object.assign(u, { x: side ? 11 - c : c, y: rows[i % 9], z: 1 }); i++; }
        b.units.push(u);
      }
    });
    const n = 6 + Math.floor(E.rnd(G) * 4);
    for (let i = 0; i < n * 4 && b.rocks.length < n; i++) {
      const x = 3 + Math.floor(E.rnd(G) * 6), y = Math.floor(E.rnd(G) * DEEP), z = Math.floor(E.rnd(G) * HIGH), tall = z < 2 && E.rnd(G) < .45;
      if (b.rocks.some(r => Math.abs(r.x - x) < 2 && Math.abs(r.y - y) < 2)) continue;
      b.rocks.push({ x, y, z, tall }); b.rock.add(key(x, y, z)); if (tall) b.rock.add(key(x, y, z + 1));
    }
    return b;
  }
  const free = (b, x, y, z) => inside(x, y, z) && !planetCell(x, y) && !b.rock.has(key(x, y, z)) && !b.units.some(u => alive(u) && !u.s.planet && u.x === x && u.y === y && u.z === z);

  // Cells the stack can still reach: Map of key to { x, y, z, d, from }
  function reach(b, u) {
    const out = new Map(), start = { x: u.x, y: u.y, z: u.z, d: 0, from: null }; out.set(key(u.x, u.y, u.z), start);
    const list = [start], busy = new Set(b.rock);
    for (const o of b.units) if (alive(o) && o !== u && !o.s.planet) busy.add(key(o.x, o.y, o.z));
    for (let i = 0; i < list.length; i++) {
      const c = list[i]; if (c.d >= u.mp) continue;
      for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = c.x + dx, y = c.y + dy, z = c.z + dz, k = key(x, y, z);
        if (!inside(x, y, z) || out.has(k) || busy.has(k) || planetCell(x, y)) continue;
        const q = { x, y, z, d: c.d + 1, from: c }; out.set(k, q); list.push(q);
      }
    }
    return out;
  }
  function move(b, u, x, y, z) {
    const c = reach(b, u).get(key(x, y, z)); if (!c || !c.d) return null;
    const path = []; for (let q = c; q; q = q.from) path.unshift({ x: q.x, y: q.y, z: q.z });
    let i = path.length - 1; while (i > 0 && path[i].x === path[i - 1].x && path[i].y === path[i - 1].y) i--;
    if (i > 0) { u.fx = path[i].x - path[i - 1].x; u.fy = path[i].y - path[i - 1].y; }
    Object.assign(u, { x, y, z, mp: u.mp - c.d });
    return { t: 'move', u, path };
  }

  // Where a shot at t is aimed: the nearest face of the planet, or the ship's own cell
  const spot = (t, p) => (t.s.planet ? { x: 12, y: E.clamp(p.y, 3, 5), z: p.z } : t);
  const from = (u, p) => (u.s.planet ? { x: 12, y: E.clamp(p.y, 3, 5), z: p.z } : u);
  const dist = (p, q) => Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y), Math.abs(p.z - q.z));
  function clear(b, p, q) {
    const n = dist(p, q) * 4;
    for (let i = 1; i < n; i++) {
      const f = i / n, x = Math.round(p.x + (q.x - p.x) * f), y = Math.round(p.y + (q.y - p.y) * f), z = Math.round(p.z + (q.z - p.z) * f);
      if ((x === p.x && y === p.y && z === p.z) || (x === q.x && y === q.y && z === q.z)) continue;
      if (b.rock.has(key(x, y, z)) || planetCell(x, y)) return false;
    }
    return true;
  }
  // What weapon group i of u would do to t, fired from p (or from where it stands). { why } when it cannot fire
  function odds(b, u, i, t, p) {
    const w = u.s.w[i], type = WEAPONS[w.id].type, a = u.s.planet ? from(u, t) : p || u, q = spot(t, a), d = dist(a, q);
    if (u.shot.includes(i)) return { why: 'Already fired' };
    if (w.ammo <= 0) return { why: 'Out of ammunition' };
    if (type === 'bomb' && !t.s.planet) return { why: 'Bombs only hit planets' };
    if (d > RANGE[type]) return { why: type === 'bomb' ? 'Move next to the planet' : 'Out of range' };
    if (type === 'beam' && !clear(b, a, q)) return { why: 'An asteroid is in the way' };
    let rear = false;
    if (!t.s.planet) { const L = Math.hypot(a.x - t.x, a.y - t.y), F = Math.hypot(t.fx, t.fy); rear = L > 0 && F > 0 && ((a.x - t.x) * t.fx + (a.y - t.y) * t.fy) / (L * F) < -.6; }
    const mod = { hit: (type === 'beam' ? -.03 * Math.max(0, d - 1) : 0) + (rear ? .1 : 0) - (t.evade ? .15 : 0), sh: rear ? .5 : 1 };
    const x = E.expect(u.s, w, t.s, mod);
    return { hit: x.hit, dmg: x.dmg, kills: Math.min(t.s.n, (x.dmg + t.s.dmg) / t.s.hp), rear, d, mod };
  }
  // Fires the chosen weapon groups. Returns events for the screen
  function fire(b, u, t, groups) {
    const ev = [];
    for (const i of groups) {
      if (!alive(t)) break;
      const o = odds(b, u, i, t); if (o.why) continue;
      const w = u.s.w[i], { dmg, W } = E.volley(b.G, u.s, w, t.s, o.mod);
      w.ammo--; u.shot.push(i);
      t.s.dmg += dmg;
      const kills = Math.min(t.s.n, Math.floor(t.s.dmg / t.s.hp));
      t.s.n -= kills; t.s.dmg = t.s.n > 0 ? t.s.dmg - kills * t.s.hp : 0;
      ev.push({ t: 'fire', u, to: t, type: W.type, id: w.id, dmg, kills, left: t.s.n });
    }
    if (ev.length && !u.s.planet && !t.s.planet && (t.x !== u.x || t.y !== u.y)) { u.fx = Math.sign(t.x - u.x); u.fy = Math.sign(t.y - u.y); }
    if (ev.length && t.s.planet && !u.s.planet) { u.fx = 1; u.fy = 0; }
    settle(b);
    return ev;
  }
  const armed = S => S.stacks.some(s => s.n > 0 && s.armed);
  const strength = S => S.stacks.reduce((a, s) => a + E.stackPower(s), 0);
  function finish(b, left) { b.over = { log: [], tac: true, left, winner: E.verdict(b.sides[0], b.sides[1], left) }; b.unit = null; }
  function settle(b) { if (!b.over && (!armed(b.sides[0]) || !armed(b.sides[1]))) finish(b, -1); }

  // Moves on to the next stack. Returns it, or null once the battle is over
  function next(b, player) {
    if (b.unit && !b.unit.shot.length && !b.unit.s.planet) b.unit.evade = true;
    while (!b.over) {
      const u = b.queue.shift();
      if (u) {
        if (!alive(u)) continue;
        Object.assign(u, { mp: moves(u.s), shot: [], evade: false });
        if (u.s.repair) u.s.dmg = Math.max(0, u.s.dmg - u.s.hp * .15 * Math.max(1, u.s.n * .1));
        return b.unit = u;
      }
      if (b.round >= ROUNDS) { finish(b, 0); break; }
      if (b.round >= 2) for (const i of [0, 1]) {
        const S = b.sides[i]; if (i === player || !S.retreats || S.planet || b.over) continue;
        if (strength(S) < strength(b.sides[1 - i]) * .3) finish(b, i);
      }
      if (b.over) break;
      b.round++;
      b.queue = b.units.filter(alive).sort((p, q) => q.s.init - p.s.init);
    }
    b.unit = null; return null;
  }
  // Leaving costs a parting shot from every enemy that has one
  const canRetreat = (b, side) => !b.over && !(side === 1 && b.sides[1].planet && b.units.some(u => u.side === 1 && u.s.planet && alive(u)));
  function retreat(b, side) {
    const ev = [];
    for (const u of b.units) if (u.side !== side && alive(u) && u.s.armed && !b.over) { u.shot = []; ev.push(...volleys(b, u)); }
    if (!b.over) finish(b, side);
    return ev;
  }

  // ---------- Computer commanders ----------
  function worth(b, u, i, t, p) {
    const o = odds(b, u, i, t, p); if (o.why) return 0;
    return Math.min(o.dmg / t.s.hp, t.s.n) * (E.stackPower({ ...t.s, n: 1 }) + 1);
  }
  function volleys(b, u) {
    const ev = [], foes = () => b.units.filter(t => t.side !== u.side && alive(t));
    for (let i = 0; i < u.s.w.length && !b.over; i++) {
      let best = null, top = 0;
      for (const t of foes()) { const v = worth(b, u, i, t); if (v > top) { top = v; best = t; } }
      if (best) ev.push(...fire(b, u, best, [i]));
    }
    return ev;
  }
  // Plays the whole turn of stack u and returns the events
  function command(b, u) {
    const foes = b.units.filter(t => t.side !== u.side && alive(t)), ev = [];
    if (!foes.length) return ev;
    if (u.mp > 0) {
      const self = E.stackPower({ ...u.s, n: 1 }) + 1, bomber = u.s.w.some(w => WEAPONS[w.id].type === 'bomb') && foes.some(t => t.s.planet);
      const threat = foes.filter(t => !t.s.planet).map(t => ({ t, far: moves(t.s) + RANGE.beam, v: t.s.w.reduce((a, w) => a + (WEAPONS[w.id].type === 'beam' ? Math.min(E.expect(t.s, w, u.s).dmg / u.s.hp, u.s.n) * self : 0), 0) }));
      const guard = b.sides[u.side].planet && u.side === 1;
      let best = null, top = -1e9;
      for (const c of reach(b, u).values()) {
        let v = 0;
        for (let i = 0; i < u.s.w.length; i++) { let m = 0; for (const t of foes) m = Math.max(m, worth(b, u, i, t, c)); v += m; }
        if (!u.s.armed) v = 0;
        for (const q of threat) { const d = dist(c, q.t); if (d <= q.far) v -= q.v * (u.s.armed ? .12 : 1) * (d <= RANGE.beam ? 1 : .6); }
        const near = Math.min(...foes.filter(t => !bomber || t.s.planet).map(t => dist(c, spot(t, c))));
        const w = self * u.s.n;
        v += u.s.armed ? -near * w * (guard ? .004 : .02) : near * w * .02;
        if (guard && c.x < 7) v -= (7 - c.x) * w * .02;
        v -= c.d * w * .0005;
        if (v > top) { top = v; best = c; }
      }
      if (best && best.d) ev.push(move(b, u, best.x, best.y, best.z));
    }
    ev.push(...volleys(b, u));
    return ev;
  }
  // Runs the rest of the battle with computer commanders on both sides
  function runOut(b) {
    if (b.unit) command(b, b.unit);
    let u; while ((u = next(b))) command(b, u);
    return b.over;
  }

  H.tactics = { WIDE, DEEP, HIGH, ROUNDS, RANGE, key, create, reach, move, odds, fire, next, canRetreat, retreat, command, runOut, alive, moves, planetCell, free, spot };
})(globalThis.H);
