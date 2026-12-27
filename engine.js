/* Starmoot: rules. No drawing here, so whole games can run without a browser. */
(function (H) {
  const D = H.data;
  const { BIOMES, BIOME_IDS, GRADES, MINERALS, FIELD_IDS, SPECIES, HULLS, ARMOR, WEAPONS, SPECIALS, TECH } = D;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // ---------- Random numbers (saved with the game) ----------
  function rnd(G) {
    G.rng = (G.rng + 0x6D2B79F5) | 0;
    let t = G.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const irnd = (G, a, b) => a + Math.floor(rnd(G) * (b - a + 1));
  const pick = (G, arr) => arr[Math.floor(rnd(G) * arr.length)];
  function shuffle(G, arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(G) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ---------- Technology effects ----------
  const BASE_FX = { controls: 2, comp: 0, ecm: 0, scan: 3, spy: 1, security: 1, factory: 10, waste: 1, armor: 1, garm: 0, gshd: 0, gun: 0,
    shield: 0, pshield: 0, env: 0, eco: 2, terra: 0, clone: 20, soil: 1, atmo: 0, range: 3, engine: 1, relay: 0 };
  const LOWER = { factory: 1, waste: 1, clone: 1 };
  const fxCache = new WeakMap();
  function fx(e) {
    const n = Object.keys(e.known).length;
    const hit = fxCache.get(e);
    if (hit && hit.n === n) return hit.v;
    const v = { ...BASE_FX, weapons: ['laser', 'nuke', 'fission'], specials: ['colony', 'fuel'] };
    for (const id in e.known) {
      const f = TECH[id].fx;
      for (const k in f) {
        if (k === 'weapon') v.weapons.push(f[k]);
        else if (k === 'special') v.specials.push(f[k]);
        else v[k] = LOWER[k] ? Math.min(v[k], f[k]) : Math.max(v[k], f[k]);
      }
    }
    const m = SPECIES[e.sp].m;
    v.controls += m.controls || 0;
    v.ground = v.garm + v.gshd + v.gun + (m.ground || 0);
    v.spy *= m.spy || 1; v.security *= m.security || 1;
    v.labor = .5 * (m.labor || 1);
    v.speed = v.engine + 1 + (m.speed || 0);
    v.factory *= m.factory || 1;
    fxCache.set(e, { n, v });
    return v;
  }
  function fieldLevel(e, f) {
    let l = 0;
    for (const id in e.known) if (TECH[id].f === f && TECH[id].t > l) l = TECH[id].t;
    return l;
  }
  function techCost(G, e, id) {
    const t = TECH[id];
    let known = 0;
    for (const o of G.empires) if (o !== e && o.alive && e.contact[o.id] && o.known[id]) known++;
    const base = 45 * Math.pow(t.t, 2.6) + 25;
    return Math.round(base * (1 - Math.min(.3, known * .1)));
  }
  function techChoices(e, f) {
    const lvl = fieldLevel(e, f);
    const out = [];
    for (let t = 1; t <= Math.min(8, lvl + 1); t++) for (const id of e.tree[f][t - 1]) if (!e.known[id]) out.push(id);
    return out;
  }
  function learn(G, e, id, how) {
    if (e.known[id]) return false;
    e.known[id] = G.turn || 1;
    const r = e.res[TECH[id].f];
    if (r.tech === id) { r.tech = null; r.prog = 0; }
    if (how) news(G, e.id, 'science', how);
    return true;
  }

  // ---------- Planets ----------
  function grade(e, star) {
    const g = SPECIES[e.sp].grades[BIOME_IDS.indexOf(star.biome)];
    return g === 'D' && fx(e).atmo ? 'C' : g;
  }
  function canSettle(e, star) {
    if (star.guarded) return false;
    return grade(e, star) !== 'D' || fx(e).env >= BIOMES[star.biome].hazard;
  }
  function baseCap(e, star) {
    const f = fx(e), g = grade(e, star);
    return star.size * GRADES[g].cap * (SPECIES[e.sp].m.cap || 1) * f.soil;
  }
  function maxPop(G, star, e) {
    e = e || G.empires[star.owner];
    if (!e) return 0;
    const dirty = SPECIES[e.sp].m.clean ? 0 : Math.min(star.waste || 0, star.size * .6);
    return Math.max(8, Math.round(baseCap(e, star) + (star.terra || 0) - dirty));
  }
  const potential = (e, star) => Math.round(baseCap(e, star) + fx(e).terra);

  // ---------- Ship designs ----------
  function mini(e, field, tier) { return Math.max(.32, Math.pow(.84, Math.max(0, fieldLevel(e, field) - tier))); }
  function weaponSpec(e, id) {
    const w = WEAPONS[id], k = mini(e, 'wea', w.tier);
    return { space: w.space * k, cost: w.cost * Math.max(.45, k) };
  }
  function specialSpec(e, id, hull) {
    const s = SPECIALS[id], h = HULLS[hull], k = mini(e, s.field, s.tier);
    if (s.space) return { space: s.space * k, cost: s.cost * Math.max(.6, k) };
    return { space: h.space * s.frac * Math.max(.5, k), cost: h.cost * s.costFrac };
  }
  // d = {name, hull, comp, shield, ecm, armor, engine, w:[[id,count]..], sp:[ids]}
  function computeDesign(e, d) {
    const h = HULLS[d.hull], m = SPECIES[e.sp].m;
    const arms = d.w.filter(([id, n]) => WEAPONS[id] && n > 0); // empty slots are allowed while a design is on the drawing board
    const parts = {};
    const part = (k, field, lvl, sf, cf) => {
      const cut = lvl ? Math.max(.5, Math.pow(.9, Math.max(0, fieldLevel(e, field) - lvl))) : 0;
      parts[k] = { space: h.space * sf * cut, cost: h.cost * cf * cut };
    };
    part('engine', 'pro', d.engine, .05 + .025 * d.engine, .1 * d.engine);
    part('comp', 'cyb', d.comp, .02 + .018 * d.comp, .06 + .05 * d.comp);
    part('shield', 'fld', d.shield, .03 + .022 * d.shield, .06 + .06 * d.shield);
    part('ecm', 'cyb', d.ecm, .02 + .015 * d.ecm, .04 + .04 * d.ecm);
    part('armor', 'con', d.armor - 1, .04 * (d.armor - 1), .15 * (d.armor - 1));
    let used = 0, cost = h.cost;
    for (const k in parts) { used += parts[k].space; cost += parts[k].cost; }
    for (const [id, n] of arms) { const s = weaponSpec(e, id); used += s.space * n; cost += s.cost * n; }
    for (const id of d.sp) { const s = specialSpec(e, id, d.hull); used += s.space; cost += s.cost; }
    const has = id => d.sp.includes(id);
    const def = h.def + d.engine + (m.shipDef || 0) + (has('vector') ? 2 : 0) + (has('damper') ? 3 : 0) + (has('cloak') ? 5 : 0);
    let fire = 0;
    for (const [id, n] of arms) { const w = WEAPONS[id]; if (w.type !== 'bomb') fire += n * (w.shots || 1) * (w.min + w.max) / 2; }
    const hp = Math.round(h.hp * ARMOR[d.armor].mult);
    const att = d.comp + (m.shipAtt || 0);
    return { space: h.space, used, cost: Math.max(1, Math.round(cost)), hp, att, def, mdef: def + d.ecm, shield: d.shield,
      speed: d.engine + 1 + (m.speed || 0), init: d.comp + d.engine + (has('cloak') ? 20 : 0), fire,
      bombs: arms.some(([id]) => WEAPONS[id].type === 'bomb'), colony: has('colony'), fuel: has('fuel'),
      power: fire ? Math.sqrt(fire * (1 + .1 * att) * hp * (1 + .1 * def) * (1 + .12 * d.shield)) : 0 };
  }
  // Trims a design until it fits its hull: weapons first, then systems, then modules
  function fitDesign(e, d) {
    const over = () => { const s = computeDesign(e, d); return s.used > s.space + .01; };
    for (let i = 0; i < 2000 && over(); i++) {
      const w = d.w.filter(x => x[0] && x[1] > 0).sort((a, b) => weaponSpec(e, b[0]).space * b[1] - weaponSpec(e, a[0]).space * a[1])[0];
      if (w) { w[1]--; continue; }
      const k = ['ecm', 'shield', 'comp', 'armor', 'engine'].filter(q => d[q] > (q === 'armor' || q === 'engine' ? 1 : 0)).sort((a, b) => d[b] - d[a])[0];
      if (k) d[k]--; else if (d.sp.length) d.sp.pop(); else break;
    }
    return d;
  }
  // How many of a weapon the design could carry in slot i, with everything else as it is
  function roomFor(e, d, i) {
    const x = d.w[i]; if (!x || !x[0]) return 0;
    const s = computeDesign(e, { ...d, w: d.w.map((q, k) => (k === i ? [q[0], 0] : q)) });
    return Math.max(0, Math.floor((s.space - s.used + .01) / weaponSpec(e, x[0]).space));
  }
  function addDesign(e, d) {
    d = JSON.parse(JSON.stringify(d));
    d.w = d.w.filter(x => x[0] && x[1] > 0);
    d.id = e.designs.length;
    d.s = computeDesign(e, d);
    e.designs.push(d);
    return d;
  }
  // Best use of current technology for a role: scout, colony, warship, bomber, missile
  function autoDesign(e, role, hull) {
    const f = fx(e);
    const d = { name: '', hull, comp: f.comp, shield: f.shield, ecm: 0, armor: f.armor, engine: f.engine, w: [], sp: [] };
    const fits = () => { const s = computeDesign(e, d); return s.used <= s.space; };
    if (role === 'scout') {
      Object.assign(d, { name: 'Scout', hull: 0, comp: 0, shield: 0, armor: 1, sp: ['fuel'] });
      return d;
    }
    if (role === 'colony') {
      Object.assign(d, { name: 'Colony ship', comp: 0, shield: 0, armor: 1, sp: ['colony'] });
      d.hull = 1; if (!fits()) d.hull = 2;
      while (!fits() && d.engine > 1) d.engine--;
      return d;
    }
    const names = { warship: ['Dart', 'Lancer', 'Bastion', 'Sovereign'], bomber: ['Hail', 'Hammer', 'Siegebreaker', 'Worldender'], missile: ['Sting', 'Archer', 'Arsenal', 'Tempest'] };
    d.name = names[role][hull];
    for (const s of ['cloak', 'damper', 'repair', 'vector', 'pd']) if (hull >= 1 && f.specials.includes(s) && d.sp.length < (hull > 1 ? 2 : 1)) d.sp.push(s);
    const by = t => f.weapons.filter(w => WEAPONS[w].type === t).sort((a, b) => WEAPONS[b].tier - WEAPONS[a].tier);
    // Judge weapons by damage through a typical shield for the weapon's space
    const value = id => { const w = WEAPONS[id]; const sh = f.shield + 1; let t = 0; for (let x = w.min; x <= w.max; x++) t += Math.max(0, x - sh); return t / (w.max - w.min + 1) * (w.shots || 1) / weaponSpec(e, id).space; };
    const main = role === 'missile' ? by('missile')[0] : by('beam').sort((a, b) => value(b) - value(a))[0];
    const bomb = by('bomb')[0];
    const spare = () => { const s = computeDesign(e, d); return s.space - s.used; };
    while (spare() < HULLS[hull].space * .4 && d.sp.length) d.sp.pop();
    while (spare() < HULLS[hull].space * .4 && (d.shield || d.comp)) { if (d.shield > d.comp) d.shield--; else d.comp--; }
    const room = spare();
    if (role === 'bomber') {
      d.w.push([bomb, Math.max(1, Math.floor(room * .75 / weaponSpec(e, bomb).space))]);
      const n = Math.floor(spare() / weaponSpec(e, main).space); if (n > 0) d.w.push([main, n]);
    } else {
      const n = Math.floor(room * (hull >= 1 ? .85 : 1) / weaponSpec(e, main).space);
      if (n > 0) d.w.push([main, n]);
      if (hull >= 1) { const b = Math.floor(spare() / weaponSpec(e, bomb).space); if (b > 0) d.w.push([bomb, b]); }
    }
    if (!d.w.length) d.w.push([main, 1]);
    return d;
  }
  const activeDesigns = e => e.designs.filter(d => !d.retired);

  // ---------- Fleets ----------
  function fleetAt(G, owner, starId) { return G.fleets.find(f => f.owner === owner && f.at === starId); }
  function shipCount(f) { let n = 0; for (const k in f.ships) n += f.ships[k]; return n; }
  function fleetStats(G, f) {
    const e = G.empires[f.owner];
    let speed = 99, power = 0, colony = 0, bombs = 0, fuel = true, n = 0;
    for (const k in f.ships) {
      const c = f.ships[k], s = e.designs[k].s; if (!c) continue;
      n += c; speed = Math.min(speed, s.speed); power += s.power * c;
      if (s.colony) colony += c; if (s.bombs) bombs += c; if (!s.fuel) fuel = false;
    }
    return { speed: speed === 99 ? 1 : speed, power, colony, bombs, fuel: fuel && n > 0, n };
  }
  function addShips(G, owner, starId, ships) {
    let f = fleetAt(G, owner, starId);
    const st = G.stars[starId];
    if (!f) { f = { id: G.nextId++, owner, at: starId, x: st.x, y: st.y, ships: {} }; G.fleets.push(f); }
    for (const k in ships) if (ships[k] > 0) f.ships[k] = (f.ships[k] || 0) + ships[k];
    return f;
  }
  function rangeTo(G, e, star) {
    let best = 1e9;
    for (const s of G.stars) if (s.owner === e.id || (s.owner >= 0 && treaty(G, e.id, s.owner) === 'ally')) best = Math.min(best, dist(s, star));
    return best;
  }
  function inRange(G, e, star, fuel) { return rangeTo(G, e, star) <= fx(e).range + (fuel ? 3 : 0) + 1e-6; }
  // Send some ships of a fleet to a star. Returns the moving fleet, or null.
  function sendFleet(G, fleet, ships, destId) {
    const e = G.empires[fleet.owner], dest = G.stars[destId];
    if (fleet.at === destId) return null;
    if (fleet.at == null && !fx(e).relay) return null;
    const part = {}; let n = 0;
    for (const k in ships) { const c = Math.min(ships[k] | 0, fleet.ships[k] || 0); if (c > 0) { part[k] = c; n += c; } }
    if (!n) return null;
    const probe = fleetStats(G, { owner: fleet.owner, ships: part });
    if (!inRange(G, e, dest, probe.fuel)) return null;
    for (const k in part) { fleet.ships[k] -= part[k]; if (!fleet.ships[k]) delete fleet.ships[k]; }
    const mv = { id: G.nextId++, owner: fleet.owner, at: null, from: fleet.at != null ? fleet.at : fleet.from, x: fleet.x, y: fleet.y, to: destId, ships: part, speed: probe.speed, fresh: fleet.at != null };
    G.fleets.push(mv);
    if (!shipCount(fleet)) G.fleets.splice(G.fleets.indexOf(fleet), 1);
    return mv;
  }
  // Where new ships from this world go: its own choice, or else the empire's rally point. Null means they stay.
  function rallyOf(G, star) {
    const e = G.empires[star.owner]; if (!e || e.id !== G.human) return null;
    const to = star.rally != null ? star.rally : e.rally, d = to != null ? G.stars[to] : null;
    return d && d.id !== star.id && canRally(G, d) ? d : null;
  }
  const canRally = (G, s) => !s.guarded && (s.owner === G.human || (s.owner < 0 && !!G.empires[G.human].explored[s.id]));
  // Orders given this turn can be taken back
  function recallFleet(G, f) {
    if (!f.fresh) return false;
    G.fleets.splice(G.fleets.indexOf(f), 1);
    addShips(G, f.owner, f.from, f.ships);
    return true;
  }
  const eta = (from, to, speed) => Math.max(1, Math.ceil(dist(from, to) / speed - 1e-6));

  function sendTroops(G, fromId, toId, n) {
    const a = G.stars[fromId], b = G.stars[toId], e = G.empires[a.owner];
    n = Math.min(Math.floor(n), Math.floor(a.pop / 2) - (a.leaving || 0));
    if (n < 1 || fromId === toId || !inRange(G, e, b)) return null;
    a.leaving = (a.leaving || 0) + n;
    const t = { id: G.nextId++, owner: a.owner, from: fromId, to: toId, x: a.x, y: a.y, n, speed: fx(e).speed, fresh: true };
    G.troops.push(t);
    return t;
  }
  function recallTroops(G, t) {
    if (!t.fresh) return false;
    G.stars[t.from].leaving -= t.n;
    G.troops.splice(G.troops.indexOf(t), 1);
    return true;
  }

  // ---------- Diplomatic state ----------
  const key = (a, b) => (a < b ? a + ':' + b : b + ':' + a);
  function pact(G, a, b) { return G.pacts[key(a, b)] || (G.pacts[key(a, b)] = { t: 'none', since: 0, trade: 0, tradeAge: 0 }); }
  const treaty = (G, a, b) => (a === b ? 'self' : pact(G, a, b).t);
  const atWar = (G, a, b) => a !== b && a >= 0 && b >= 0 && pact(G, a, b).t === 'war';
  function relate(G, a, b, d) {
    const A = G.empires[a], B = G.empires[b];
    A.rel[b] = clamp((A.rel[b] || 0) + d, -100, 100);
    B.rel[a] = clamp((B.rel[a] || 0) + d, -100, 100);
  }
  function setTreaty(G, a, b, t) { const p = pact(G, a, b); p.t = t; p.since = G.turn; if (t === 'war') { p.trade = 0; p.tradeAge = 0; } }

  // ---------- News and choices waiting for the player ----------
  // level: 2 stops the player with a report, 1 is a headline, nothing is routine
  function news(G, to, kind, text, star, level) { if (to === G.human) { const n = { turn: G.turn, kind, text, star: star == null ? null : star }; if (level) n.level = level; G.news.push(n); } }
  function ask(G, item) { G.pending.push(item); }

  // ---------- Colony economy ----------
  function gross(G, star) {
    const e = G.empires[star.owner], f = fx(e);
    const work = Math.min(star.fac, star.pop * f.controls);
    return (star.pop * f.labor + work) * (e.id === G.human ? 1 : D.DIFFICULTY[G.difficulty].mult);
  }
  function upkeep(G, e) {
    let ships = 0, total = 0, bases = 0, spies = 0;
    for (const f of G.fleets) if (f.owner === e.id) for (const k in f.ships) ships += f.ships[k] * e.designs[k].s.cost;
    for (const s of G.stars) if (s.owner === e.id) { total += gross(G, s); bases += s.bases; }
    for (const k in e.spies) spies += e.spies[k].spend;
    ships *= .02; bases *= 2;
    const rate = total > 0 ? Math.min(.6, (ships + bases) / total) : 0;
    return { ships, bases, total, rate, spies: spies / 100, tax: e.tax / 100 };
  }
  // PP a colony may spend after upkeep, spies and tax
  function netProduction(G, star, up) {
    const e = G.empires[star.owner]; up = up || upkeep(G, e);
    const g = gross(G, star);
    const net = g * Math.max(.1, 1 - up.rate - up.spies - up.tax);
    const boost = Math.min(star.boost || 0, g);
    return { gross: g, net: net + boost, boost };
  }
  function cleanCost(G, star) {
    const e = G.empires[star.owner], f = fx(e);
    if (SPECIES[e.sp].m.clean) return 0;
    const work = Math.min(star.fac, star.pop * f.controls);
    return (work * f.waste * .9 + (star.waste || 0)) / f.eco * .8;
  }
  const maxFactories = (G, star) => Math.round(maxPop(G, star) * fx(G.empires[star.owner]).controls);
  function growthOf(G, star) {
    const e = G.empires[star.owner], cap = maxPop(G, star);
    if (star.pop > cap) return -(star.pop - cap) * .1;
    const g = GRADES[grade(e, star)].growth * (SPECIES[e.sp].m.growth || 1);
    return star.pop * .09 * g * (1 - star.pop / cap);
  }
  const shieldCost = p => p * 12;
  const BASE_COST = 60;

  // Slider order: ships, defence, industry, ecology, research
  function governor(G, star, up) {
    const e = G.empires[star.owner], { net } = netProduction(G, star, up);
    const eco = net > 0 ? Math.ceil(cleanCost(G, star) / net * 100) : 0;
    if (!star.auto) {               // player set the sliders: only keep the planet clean
      if (star.keepClean && star.sl[3] < eco) setSlider(star, 3, Math.min(100, eco));
      return;
    }
    if (e.id === G.human && !G.sim) { manage(G, star, net, eco); return; }
    const f = fx(e), focus = star.focus || 'balanced';
    const sl = [0, 0, 0, Math.min(100, eco), 0];
    let left = 100 - sl[3];
    const take = (i, pct) => { const v = Math.max(0, Math.min(left, Math.round(pct))); sl[i] += v; left -= v; };
    const cap = maxPop(G, star), facWant = Math.min(maxFactories(G, star), Math.round((star.pop * 1.15 + 5) * f.controls));
    const facGap = Math.max(0, facWant - star.fac) * f.factory / MINERALS[star.min].mult;
    const canTerra = (star.terra || 0) < f.terra;
    const share = { balanced: [.35, .1], growth: [0, 0], research: [0, 0], ships: [.7, .05], defence: [.1, .6] }[focus];
    const ready = star.fac >= Math.min(facWant, star.pop * f.controls) * .7;
    if (star.build != null && share[0] && (ready || focus === 'ships')) take(0, left * (focus === 'ships' && !ready ? .5 : share[0]));
    take(4, left * { balanced: .22, growth: .1, research: .55, ships: .08, defence: .1 }[focus]);
    const wantBases = focus === 'defence' ? 20 : (star.threat ? 6 : 2);
    if (share[1] && ready && (star.shield < f.pshield || star.bases < wantBases)) take(1, left * share[1]);
    if (facGap > 0) take(2, Math.min(left * (focus === 'research' ? .5 : .9), facGap / net * 100));
    if (canTerra && ready) take(3, left * (focus === 'growth' ? .7 : .3));
    if (focus === 'growth' && star.pop < cap * .97) take(3, left * .6);
    sl[4] += left;
    star.sl = sl;
  }
  // Auto manage for the player's colonies, in a fixed order: a clean planet, terraforming, factories, and then
  // whatever the colony favours. Computer empires keep the governor above, which their balance is tuned to.
  function manage(G, star, net, eco) {
    const e = G.empires[star.owner], f = fx(e), focus = star.focus || 'balanced', mult = MINERALS[star.min].mult;
    const sl = [0, 0, 0, Math.min(100, eco), 0];
    let left = 100 - sl[3];
    const take = (i, pct) => { const v = Math.max(0, Math.min(left, Math.ceil(pct))); sl[i] += v; left -= v; };
    const pctOf = pp => net > 0 ? pp / net * 100 : 0;
    // Terraforming: a quarter of the rest, or half under Growth, and never more than finishing it costs
    const terra = f.terra - (star.terra || 0);
    if (terra > 0) take(3, Math.min(left * (focus === 'growth' ? .5 : .25), pctOf(terra * 5)));
    // Ships and Defence are urgent wishes, so they share with industry instead of waiting for it
    const wantBases = focus === 'defence' ? 20 : star.threat ? 6 : 2;
    const guard = star.shield < f.pshield || star.bases < wantBases, ships = star.build != null;
    if (focus === 'ships' && ships) take(0, left * .5);
    if (focus === 'defence' && guard) take(1, left * .5);
    else if (star.threat && guard) take(1, left * .15);
    take(4, left * (focus === 'research' ? .25 : .1)); // research never stops entirely
    // Industry until every factory the people can staff is built, with the clean-up the new ones need
    const want = Math.min(maxFactories(G, star), Math.round((star.pop * 1.15 + 5) * f.controls)), gap = Math.max(0, want - star.fac);
    if (gap > 0) {
      const mess = SPECIES[e.sp].m.clean ? 0 : f.waste * .9 / f.eco * .8 * mult / f.factory; // clean-up per point of industry
      const ind = Math.min(left / (1 + mess), pctOf(gap * f.factory / mult));
      take(3, ind * mess); take(2, ind);
    }
    // The rest goes where the colony's focus says
    if (focus === 'growth' && star.pop < maxPop(G, star) * .97) take(3, left * .6);
    if (ships) take(0, left * { balanced: .45, ships: .9 }[focus] || 0);
    if (guard) take(1, left * { balanced: .15, defence: .8 }[focus] || 0);
    sl[4] += left;
    star.sl = sl;
  }
  // Move one slider and take the difference from the others, unlocked ones only
  function setSlider(star, i, v) {
    const lock = star.lock || (star.lock = [0, 0, 0, 0, 0]);
    let fixed = 0; const open = [];
    for (let k = 0; k < 5; k++) if (k !== i) { if (lock[k]) fixed += star.sl[k]; else open.push(k); }
    v = clamp(Math.round(v), 0, 100 - fixed);
    let rest = 100 - fixed - v;
    if (!open.length) { star.sl[i] = 100 - fixed; return; }
    const sum = open.reduce((a, k) => a + star.sl[k], 0);
    let used = 0;
    open.forEach((k, n) => {
      const x = n === open.length - 1 ? rest - used : Math.min(rest - used, Math.round(sum ? rest * star.sl[k] / sum : rest / open.length));
      star.sl[k] = x; used += x;
    });
    star.sl[i] = v;
  }

  function forecast(G, star, up) {
    const e = G.empires[star.owner], f = fx(e), p = netProduction(G, star, up), mult = MINERALS[star.min].mult;
    const pp = star.sl.map(s => p.net * s / 100);
    const clean = cleanCost(G, star);
    const sp = SPECIES[e.sp];
    return { ...p, pp, ship: pp[0] * mult, def: pp[1] * mult, ind: pp[2] * mult, facs: pp[2] * mult / f.factory, clean,
      cleanOk: pp[3] + .5 >= clean, ecoExtra: Math.max(0, pp[3] - clean),
      rp: pp[4] * (star.artifact ? 2 : 1) * (sp.m.research || 1) };
  }

  function runColony(G, star, up) {
    const e = G.empires[star.owner], f = fx(e);
    const o = forecast(G, star, up);
    star.boost = Math.max(0, (star.boost || 0) - o.boost);
    // Ships
    if (star.build != null && e.designs[star.build]) {
      star.yard = (star.yard || 0) + o.ship;
      const d = e.designs[star.build], n = Math.floor(star.yard / d.s.cost);
      if (n > 0) {
        star.yard -= n * d.s.cost;
        const yard = addShips(G, e.id, star.id, { [d.id]: n }), rally = d.s.colony ? null : rallyOf(G, star); // colony ships wait for orders
        const off = rally && sendFleet(G, yard, { [d.id]: n }, rally.id);
        star.built = (star.built || 0) + n;
        news(G, e.id, 'ships', `${star.name} built ${n > 1 ? n + ' × ' : 'a '}${d.name}${off ? `, bound for ${rally.name}` : ''}.`, star.id);
        if (star.quota) { star.quota -= n; if (star.quota <= 0) { star.quota = 0; star.build = null; if (star.focus === 'ships') star.focus = 'balanced'; news(G, e.id, 'ships', `${star.name} finished its shipyard order.`, star.id); } }
      }
    } else e.treasury += o.ship * .5;
    // Defence: shield first, then missile bases
    let def = o.def;
    if (def > 0) {
      if (star.shield < f.pshield) {
        const need = shieldCost(f.pshield) - shieldCost(star.shield) - (star.shieldPaid || 0);
        const pay = Math.min(def, need); star.shieldPaid = (star.shieldPaid || 0) + pay; def -= pay;
        if (pay >= need - .01) { star.shield = f.pshield; star.shieldPaid = 0; news(G, e.id, 'build', `${star.name} raised its planetary shield.`, star.id); }
      }
      star.basePaid = (star.basePaid || 0) + def;
      while (star.basePaid >= BASE_COST) { star.basePaid -= BASE_COST; star.bases++; }
    }
    // Industry
    const room = Math.max(0, maxFactories(G, star) - star.fac), built = Math.min(room, o.facs);
    star.fac += built;
    e.treasury += Math.max(0, o.ind - built * f.factory) * .5;
    // Ecology
    if (!SPECIES[e.sp].m.clean) {
      const work = Math.min(star.fac, star.pop * f.controls);
      const made = work * f.waste * .9 + (star.waste || 0);
      star.waste = Math.max(0, made - o.pp[3] * f.eco / .8);
    }
    let extra = o.ecoExtra;
    if ((star.terra || 0) < f.terra && extra > 0) {
      const add = Math.min(f.terra - (star.terra || 0), extra / 5);
      star.terra = (star.terra || 0) + add; extra -= add * 5;
    }
    const cap = maxPop(G, star);
    star.pop += growthOf(G, star);
    if (extra > 0 && star.pop < cap) { const add = Math.min(cap - star.pop, extra / f.clone); star.pop += add; extra -= add * f.clone; }
    e.treasury += extra * .5;
    star.pop = Math.max(1, star.pop);
    // Tax
    e.treasury += o.gross * e.tax / 100 * .6;
    return o.rp;
  }

  // ---------- Research ----------
  function doResearch(G, e, rp) {
    e.rp = rp;
    const sci = SPECIES[e.sp].sci;
    let sum = 0;
    for (const f of FIELD_IDS) { const r = e.res[f]; if (!r.tech && !techChoices(e, f).length) r.done = true; if (!r.done) sum += r.w; }
    for (const f of FIELD_IDS) {
      const r = e.res[f];
      if (r.done) continue;
      const add = sum > 0 ? rp * r.w / sum * sci[f] : rp / 6 * sci[f];
      r.rate = add;
      r.prog += add;
      if (!r.tech) continue;
      const cost = techCost(G, e, r.tech);
      r.chance = 0;
      if (r.prog >= cost) {
        r.chance = clamp((r.prog / cost - 1) * 1.2 + .15, .15, 1);
        if (rnd(G) < r.chance) {
          const t = TECH[r.tech], spare = Math.max(0, r.prog - cost) * .5;
          learn(G, e, t.id, `Breakthrough: ${t.name}. ${t.desc}.`);
          r.prog = spare; r.tech = null; r.chance = 0;
          if (e.id === G.human) { if (techChoices(e, f).length) ask(G, { kind: 'tech', field: f, got: t.id }); }
        }
      }
    }
  }

  // ---------- Battles ----------
  // A battle takes two sides and returns a log. A tactical mode can replace this one function later.
  function stackOf(G, e, design, count) {
    const s = design.s;
    return { name: design.name, hull: design.hull, n: count, n0: count, hp: s.hp, dmg: 0, att: s.att, def: s.def, mdef: s.mdef, shield: s.shield, init: s.init + rnd(G),
      speed: s.speed, pd: design.sp.includes('pd'), repair: design.sp.includes('repair'), design: design.id, armed: design.w.length > 0,
      w: design.w.map(([id, n]) => ({ id, n, ammo: WEAPONS[id].ammo || 99 })) };
  }
  function planetStack(G, star) {
    const e = G.empires[star.owner], f = fx(e);
    const best = f.weapons.filter(w => WEAPONS[w].type === 'missile').pop();
    return { planet: true, name: star.name, n: star.bases, n0: star.bases, hp: Math.round(55 * ARMOR[f.armor].mult), dmg: 0, att: f.comp + (SPECIES[e.sp].m.shipAtt || 0) + 1,
      def: 1, mdef: 1 + f.ecm, shield: f.shield + star.shield, init: 50, speed: 0, armed: star.bases > 0, w: [{ id: best, n: 3, ammo: 99 }] };
  }
  const stackPower = s => {
    if (s.n <= 0) return 0;
    let fire = 0;
    for (const w of s.w) { const W = WEAPONS[w.id]; if (W.type !== 'bomb') fire += w.n * (W.shots || 1) * (W.min + W.max) / 2; }
    return fire ? s.n * Math.sqrt(fire * (1 + .1 * s.att) * s.hp * (1 + .1 * Math.max(-4, s.def)) * (1 + .12 * s.shield)) : 0;
  };
  // Expected result of one weapon group on a target. mod: { hit: added chance, sh: share of the shield that counts }
  function expect(s, w, t, mod) {
    const W = WEAPONS[w.id], shield = t.shield * (mod && mod.sh != null ? mod.sh : 1);
    const shots = s.n * w.n * (W.shots || 1);
    let hit = clamp(.5 + .1 * (s.att - (W.type === 'missile' ? t.mdef : t.def)) + (mod && mod.hit || 0), .05, .95);
    if (W.type === 'missile') hit = clamp(hit + .2, .05, .95) * (t.pd ? .5 : 1);
    if (W.type === 'bomb') hit = .9;
    let through = 0; for (let x = W.min; x <= W.max; x++) through += Math.min(t.hp, Math.max(0, x - shield));
    through /= (W.max - W.min + 1);
    return { W, shots, hit, through, dmg: shots * hit * through };
  }
  function volley(G, s, w, t, mod) {
    const { W, shots, hit, through } = expect(s, w, t, mod), mean = shots * hit;
    const n = Math.max(0, mean + (rnd(G) + rnd(G) + rnd(G) - 1.5) * Math.sqrt(mean * (1 - hit) + .3) * 1.6);
    return { dmg: Math.min(n, shots) * through, W };
  }
  function fight(G, A, B, opt) {
    // A attacks, B defends. A = {e, stacks, retreats}, stacks include the planet for B.
    const log = [], sides = [A, B];
    const power = S => S.stacks.reduce((a, s) => a + stackPower(s), 0);
    const armed = S => S.stacks.some(s => s.n > 0 && s.armed);
    const fastest = Math.max(1, ...A.stacks.map(s => s.speed), ...B.stacks.map(s => s.speed));
    const close = fastest >= 5 ? 2 : 3;
    let left = -1;
    for (let round = 1; round <= 24; round++) {
      const ev = [];
      const order = [];
      sides.forEach((S, si) => S.stacks.forEach((s, i) => { if (s.n > 0) order.push([s, si, i]); }));
      order.sort((a, b) => b[0].init - a[0].init);
      for (const [s, si, i] of order) {
        if (s.n <= 0) continue;
        const foe = sides[1 - si];
        for (const w of s.w) {
          const type = WEAPONS[w.id].type;
          if (w.ammo <= 0) continue;
          if (type === 'beam' && round < close && !s.planet) continue;
          if (type === 'bomb' && round < close + 1) continue;
          let best = null, score = -1;
          foe.stacks.forEach((t, ti) => {
            if (t.n <= 0) return;
            if (type === 'bomb' && !t.planet) return;
            const v = volley({ rng: 7 }, s, w, t).dmg;
            const val = Math.min(v / t.hp, t.n) * (stackPower(t) / t.n + 1);
            if (val > score) { score = val; best = [t, ti]; }
          });
          if (!best) continue;
          w.ammo--;
          const [t, ti] = best, { dmg, W } = volley(G, s, w, t);
          t.dmg += dmg;
          const kills = Math.min(t.n, Math.floor(t.dmg / t.hp));
          t.n -= kills; t.dmg -= kills * t.hp; if (t.n <= 0) t.dmg = 0;
          ev.push([si, i, ti, W.type, Math.round(dmg), kills, w.id]);
        }
        if (s.repair) s.dmg = Math.max(0, s.dmg - s.hp * .15 * Math.max(1, s.n * .1));
      }
      log.push(ev);
      if (!armed(A) || !armed(B)) break;
      if (round >= 2) {
        const a = power(A), b = power(B);
        if (A.retreats && a < b * .3) { left = 0; break; }
        if (B.retreats && !B.planet && b < a * .3) { left = 1; break; }
      }
      if (round === 24) left = 0;
    }
    return { log, winner: verdict(A, B, left), left };
  }
  // Who holds the field: 0 for the attacker, 1 for the defender. left = the side that withdrew, or -1
  function verdict(A, B, left) {
    const armed = S => S.stacks.some(s => s.n > 0 && s.armed);
    const aUp = A.stacks.some(s => s.n > 0), bUp = B.stacks.some(s => s.n > 0 && s.armed);
    if (left === 0) return 1;
    if (left === 1) return 0;
    if (!aUp || !armed(A)) return bUp || !armed(A) ? 1 : 0;
    return 0;
  }
  function nearestHome(G, owner, from, notId) {
    let best = null, bd = 1e9;
    for (const s of G.stars) if (s.owner === owner && s.id !== notId) { const d = dist(s, from); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  function retreat(G, fleet, star) {
    const home = nearestHome(G, fleet.owner, star, star.id);
    if (!home) { G.fleets.splice(G.fleets.indexOf(fleet), 1); return; }
    const sp = fleetStats(G, fleet).speed;
    Object.assign(fleet, { at: null, from: star.id, to: home.id, speed: sp, fresh: false });
  }
  function sideOf(G, owner, star) {
    const fleet = fleetAt(G, owner, star.id), e = G.empires[owner];
    const stacks = [];
    if (fleet) for (const k in fleet.ships) if (fleet.ships[k] > 0) stacks.push(stackOf(G, e, e.designs[k], fleet.ships[k]));
    return { e: owner, fleet, stacks, planet: false, retreats: owner !== G.human || G.opts.retreat };
  }
  function applyLosses(G, S) {
    if (!S.fleet) return 0;
    let lost = 0;
    for (const s of S.stacks) if (!s.planet) { lost += S.fleet.ships[s.design] - s.n; S.fleet.ships[s.design] = s.n; if (!s.n) delete S.fleet.ships[s.design]; }
    if (!shipCount(S.fleet)) { const i = G.fleets.indexOf(S.fleet); if (i >= 0) G.fleets.splice(i, 1); S.fleet = null; }
    return lost;
  }
  const brief = S => S.stacks.map(s => ({ name: s.name, hull: s.hull, n: s.n0, hp: s.hp, planet: s.planet }));
  // A battle with the player in it is handed out with yield, so the interface can let them command it
  function* battleAt(G, star, a, b) {
    // The planet's owner always defends
    if (star.owner === a) [a, b] = [b, a];
    const A = sideOf(G, a, star), B = sideOf(G, b, star);
    if (star.owner === b && star.bases > 0) { B.stacks.push(planetStack(G, star)); B.planet = true; }
    const armedA = A.stacks.some(s => s.armed), armedB = B.stacks.some(s => s.armed);
    if (!armedA && !armedB) return;
    if (!armedA) { if (A.fleet) { retreat(G, A.fleet, star); news(G, a, 'battle', `Your unarmed ships fled from ${star.name}.`, star.id); } return; }
    if (!armedB) {
      if (B.fleet) { retreat(G, B.fleet, star); news(G, b, 'battle', `Your unarmed ships fled from ${star.name}.`, star.id); }
      return;
    }
    const before = [brief(A), brief(B)];
    const r = !G.sim && (a === G.human || b === G.human) ? yield { star, A, B } : fight(G, A, B);
    const lost = [applyLosses(G, A), applyLosses(G, B)];
    const base = B.stacks.find(s => s.planet);
    const basesLost = base ? base.n0 - base.n : 0;
    if (base) star.bases = base.n;
    const loser = r.winner === 0 ? B : A;
    if (loser.fleet) retreat(G, loser.fleet, star);
    G.empires[a].stats.kills += lost[1]; G.empires[b].stats.kills += lost[0];
    G.empires[a].stats.lost += lost[0]; G.empires[b].stats.lost += lost[1];
    if (a === G.human || b === G.human) {
      const me = a === G.human ? 0 : 1, won = r.winner === me, foe = G.empires[me ? a : b];
      G.battles.push({ id: G.nextId++, star: star.id, e: [a, b], before, log: r.log, winner: r.winner, left: r.left, lost, basesLost, tac: !!r.tac, biome: star.owner === b ? star.biome : null });
      news(G, G.human, 'battle', `${won ? 'Victory' : 'Defeat'} at ${star.name} against the ${SPECIES[foe.sp].name}. You lost ${lost[me]} ship${lost[me] === 1 ? '' : 's'}, they lost ${lost[1 - me]}.`, star.id, 1);
      G.news[G.news.length - 1].battle = G.battles[G.battles.length - 1].id;
    }
  }
  // The guardian of Starmoot
  function* wardenFight(G, star, owner) {
    const A = sideOf(G, owner, star);
    const e = G.empires[owner];
    if (!A.stacks.some(s => s.armed)) {
      e.explored[star.id] = 1;
      retreat(G, A.fleet, star);
      news(G, owner, 'battle', `The Mootkeeper drove your unarmed ships away from ${star.name}. Whatever it guards must be worth having.`, star.id);
      return;
    }
    const k = 1 + G.turn / 120;
    const W = { e: -1, stacks: [{ name: 'The Mootkeeper', warden: true, hull: 3, n: 1, n0: 1, hp: 2600, dmg: star.wardenDmg || 0, att: 5, def: 1, mdef: 3, shield: 3, init: 9, speed: 3, repair: true, armed: true,
      w: [{ id: 'graviton', n: Math.round(14 * k), ammo: 99 }, { id: 'stinger', n: Math.round(12 * k), ammo: 6 }] }], retreats: false, planet: true };
    const before = [brief(A), [{ name: 'The Mootkeeper', warden: true, hull: 3, n: 1, hp: 2600 }]];
    const r = !G.sim && owner === G.human ? yield { star, A, B: W } : fight(G, A, W);
    const lost = applyLosses(G, A);
    e.explored[star.id] = 1;
    if (r.winner === 0 && W.stacks[0].n <= 0) {
      star.guarded = false; e.stats.kills++;
      const gifts = shuffle(G, Object.keys(TECH).filter(id => TECH[id].t >= 5 && TECH[id].t <= 6 && !e.known[id])).slice(0, 2);
      gifts.forEach(id => learn(G, e, id));
      G.empires.forEach(o => news(G, o.id, 'event', o.id === owner ? `The Mootkeeper is destroyed! In its wreck you found ${gifts.map(g => TECH[g].name).join(' and ') || 'ancient records'}. ${star.name} is free to settle.` : `The ${SPECIES[e.sp].name} destroyed the Mootkeeper. ${star.name} is free to settle.`, star.id, 1));
    } else {
      star.wardenDmg = 0;
      if (A.fleet) retreat(G, A.fleet, star);
      news(G, owner, 'battle', `The Mootkeeper at ${star.name} destroyed ${lost} of your ships.`, star.id, 1);
    }
    if (owner === G.human) { G.battles.push({ id: G.nextId++, star: star.id, e: [owner, -1], before, log: r.log, winner: r.winner, left: r.left, lost: [lost, r.winner === 0 ? 1 : 0], basesLost: 0, tac: !!r.tac, biome: 'terran' }); G.news[G.news.length - 1].battle = G.battles[G.battles.length - 1].id; }
  }
  function bombard(G, star) {
    if (star.owner < 0 || star.bases > 0) return;
    const e = G.empires[star.owner];
    for (const f of G.fleets.filter(f => f.at === star.id && atWar(G, f.owner, star.owner))) {
      const o = G.empires[f.owner];
      if (f.owner === G.human ? f.hold : star.pop < 12 && G.troops.some(t => t.to === star.id && t.owner === f.owner)) continue;
      const sh = star.shield + fx(e).shield;
      let dmg = 0;
      for (const k in f.ships) for (const [id, n] of o.designs[k].w) {
        const W = WEAPONS[id]; let t = 0; for (let x = W.min; x <= W.max; x++) t += Math.max(0, x - sh);
        dmg += f.ships[k] * n * t / (W.max - W.min + 1) * (W.type === 'bomb' ? 1 : .12);
      }
      if (dmg <= 0) continue;
      const kill = Math.min(star.pop, Math.min(star.pop * .3 + 2, dmg * .035)), fac = Math.min(star.fac, Math.min(star.fac * .3, dmg * .05));
      star.pop -= kill; star.fac -= fac;
      news(G, star.owner, 'battle', `The ${SPECIES[o.sp].name} bombarded ${star.name}: ${kill.toFixed(0)}M dead, ${Math.round(fac)} factories lost.`, star.id, 1);
      news(G, f.owner, 'battle', `Your fleet bombarded ${star.name}: ${kill.toFixed(0)}M dead, ${Math.round(fac)} factories destroyed.`, star.id);
      if (star.pop < .5) {
        news(G, star.owner, 'battle', `${star.name} was wiped out.`, star.id, 2); news(G, f.owner, 'battle', `Nothing lives on ${star.name} any more.`, star.id, 1);
        const was = star.owner; clearColony(star);
        for (const x of G.empires) if (x.alive && x.id !== f.owner && x.id !== was) relate(G, x.id, f.owner, -8);
        return;
      }
    }
  }
  function clearColony(star) { Object.assign(star, { owner: -1, pop: 0, fac: 0, bases: 0, shield: 0, shieldPaid: 0, basePaid: 0, waste: 0, build: null, yard: 0, boost: 0, leaving: 0, quota: 0, threat: false }); }
  function newColony(star, owner, pop) {
    Object.assign(star, { owner, pop, fac: 0, bases: 0, shield: 0, shieldPaid: 0, basePaid: 0, waste: 0, terra: star.terra || 0, build: null, yard: 0, boost: 0, leaving: 0, quota: 0,
      sl: [0, 0, 100, 0, 0], lock: [0, 0, 0, 0, 0], auto: true, keepClean: true, focus: 'balanced', held: false, threat: false });
  }
  function colonize(G, fleet) {
    const star = G.stars[fleet.at], e = G.empires[fleet.owner];
    if (!star || star.owner >= 0 || !canSettle(e, star)) return false;
    const k = Object.keys(fleet.ships).find(k => fleet.ships[k] > 0 && e.designs[k].s.colony);
    if (k == null) return false;
    if (--fleet.ships[k] === 0) delete fleet.ships[k];
    if (!shipCount(fleet)) G.fleets.splice(G.fleets.indexOf(fleet), 1);
    newColony(star, e.id, Math.min(3, maxPop(G, star, e)));
    e.explored[star.id] = 1;
    news(G, e.id, 'colony', `You founded a colony on ${star.name}.`, star.id);
    if (star.relic) {
      star.relic = false;
      const c = FIELD_IDS.flatMap(f => techChoices(e, f)); if (c.length) { const id = pick(G, c); learn(G, e, id, `Ruins on ${star.name} taught you ${TECH[id].name}. ${TECH[id].desc}.`); }
    }
    return true;
  }
  function invade(G, t) {
    const star = G.stars[t.to], e = G.empires[t.owner];
    if (star.owner === t.owner) { star.pop = Math.min(maxPop(G, star), star.pop + t.n); return; }
    if (star.owner < 0 || !atWar(G, t.owner, star.owner)) {
      const home = nearestHome(G, t.owner, star, star.id);
      if (home) home.pop = Math.min(maxPop(G, home), home.pop + t.n);
      news(G, t.owner, 'info', `Your transports turned back from ${star.name}: ${star.owner < 0 ? 'there is no colony there' : 'you are not at war with its owner'}.`, star.id);
      return;
    }
    const d = G.empires[star.owner];
    // Orbital defences shoot at the landing
    const guard = fleetAt(G, star.owner, star.id), mine = fleetAt(G, t.owner, star.id);
    let loss = star.bases * .06 + (guard ? fleetStats(G, guard).power / 220 : 0);
    if (mine) loss *= .5;
    let men = Math.round(t.n * (1 - Math.min(.95, loss)));
    const landed = men;
    let def = Math.max(1, Math.round(star.pop)); const def0 = def;
    const ga = fx(e).ground, gd = fx(d).ground + 5 + (SPECIES[d.sp].m.guard || 0);
    while (men > 0 && def > 0) { if (rnd(G) * 100 + ga > rnd(G) * 100 + gd) def--; else men--; }
    const was = star.owner;
    if (men > 0) {
      const fac = star.fac, terra = star.terra, biomeFac = Math.round(fac * .75);
      const stolen = shuffle(G, Object.keys(d.known).filter(id => !e.known[id])).slice(0, fac > 40 ? 2 : fac > 10 ? 1 : 0);
      newColony(star, e.id, men); star.fac = biomeFac; star.terra = terra;
      e.explored[star.id] = 1;
      stolen.forEach(id => learn(G, e, id));
      news(G, t.owner, 'conquest', `${star.name} is yours. ${landed - men}M soldiers fell, ${men}M hold the planet${stolen.length ? `, and you captured ${stolen.map(i => TECH[i].name).join(' and ')}` : ''}.`, star.id, 1);
      news(G, was, 'conquest', `The ${SPECIES[e.sp].name} conquered ${star.name}.`, star.id, 2);
      e.stats.taken++;
    } else {
      star.pop = def;
      news(G, t.owner, 'battle', `The invasion of ${star.name} failed. ${def}M defenders remain.`, star.id, 1);
      news(G, was, 'battle', `${star.name} threw back an invasion by the ${SPECIES[e.sp].name}. ${def0 - def}M defenders fell.`, star.id, 2);
    }
  }

  // ---------- Spies ----------
  function doSpies(G, e, up) {
    for (const k in e.spies) {
      const s = e.spies[k], o = G.empires[k];
      if (!o.alive || !s.spend || !s.mission || s.mission === 'none') continue;
      s.pts = (s.pts || 0) + up.total * s.spend / 100 * fx(e).spy / fx(o).security;
      const opts = Object.keys(o.known).filter(id => !e.known[id]);
      const goal = s.mission === 'steal' ? 60 + 14 * Object.keys(e.known).length : 45 + G.turn;
      if (s.pts < goal) continue;
      s.pts = 0;
      const caught = rnd(G) < .35;
      if (s.mission === 'steal' && opts.length) {
        const id = pick(G, opts); learn(G, e, id, `Your spies stole ${TECH[id].name} from the ${SPECIES[o.sp].name}. ${TECH[id].desc}.`);
        if (caught) news(G, o.id, 'spy', `${SPECIES[e.sp].adj} spies stole ${TECH[id].name} from you.`, null, 1);
      } else if (s.mission === 'sabotage') {
        const t = pick(G, G.stars.filter(x => x.owner === o.id)); if (!t) continue;
        const f = Math.round(Math.min(t.fac * .35, 25 + G.turn / 3)), b = Math.min(t.bases, 2); t.fac -= f; t.bases -= b;
        news(G, e.id, 'spy', `Your saboteurs destroyed ${f} factories${b ? ` and ${b} missile bases` : ''} on ${t.name}.`, t.id);
        news(G, o.id, 'spy', `Saboteurs${caught ? ` from the ${SPECIES[e.sp].name}` : ''} destroyed ${f} factories${b ? ` and ${b} missile bases` : ''} on ${t.name}.`, t.id, 1);
      } else continue;
      if (caught) { relate(G, e.id, o.id, s.mission === 'steal' ? -12 : -20); news(G, e.id, 'spy', `The ${SPECIES[o.sp].name} know it was you.`); }
    }
  }

  // ---------- Contact, relations and trade ----------
  function updateContact(G) {
    for (const a of G.empires) for (const b of G.empires) {
      if (a.id >= b.id || !a.alive || !b.alive || a.contact[b.id]) continue;
      const near = Math.max(fx(a).range, fx(b).range) + 1.5;
      const A = G.stars.filter(s => s.owner === a.id), B = G.stars.filter(s => s.owner === b.id);
      if (A.some(x => B.some(y => dist(x, y) <= near))) {
        a.contact[b.id] = b.contact[a.id] = G.turn;
        const base = SPECIES[a.sp].m.diplo || 0, bb = SPECIES[b.sp].m.diplo || 0;
        const foe = SPECIES[a.sp].rivals.includes(b.sp) || SPECIES[b.sp].rivals.includes(a.sp);
        const pa = a.id === G.human ? 0 : D.PERSONALITIES[a.pers].trust, pb = b.id === G.human ? 0 : D.PERSONALITIES[b.pers].trust;
        a.base[b.id] = b.base[a.id] = clamp(base + bb + pa + pb + (foe ? -25 : 0) + irnd(G, -6, 10), -60, 60);
        a.rel[b.id] = b.rel[a.id] = a.base[b.id];
        for (const [x, y] of [[a, b], [b, a]]) if (x.id === G.human) {
          news(G, x.id, 'diplo', `You made contact with the ${SPECIES[y.sp].name}: the ${y.name}.`);
          ask(G, { kind: 'contact', who: y.id });
        }
      }
    }
  }
  function doRelations(G) {
    for (const a of G.empires) for (const b of G.empires) {
      if (a.id >= b.id || !a.alive || !b.alive || !a.contact[b.id]) continue;
      const p = pact(G, a.id, b.id);
      let goal = a.base[b.id] + { none: 0, war: -45, pact: 15, ally: 40 }[p.t] + Math.min(25, p.trade / 8);
      const war = o => G.empires.some(c => c.alive && c !== a && c !== b && atWar(G, a.id, c.id) && atWar(G, b.id, c.id)); // shared enemy
      if (war()) goal += 15;
      const r = a.rel[b.id], d = clamp(goal - r, -1.5, 1.5);
      a.rel[b.id] = b.rel[a.id] = clamp(r + d, -100, 100);
      if (p.trade > 0) {
        p.tradeAge++;
        const g = p.trade * clamp((p.tradeAge - 4) / 16, -.2, 1);
        a.treasury += g * (SPECIES[a.sp].m.trade || 1) * .5; b.treasury += g * (SPECIES[b.sp].m.trade || 1) * .5;
      }
    }
  }
  const tradeIncome = (G, e, o) => { const p = pact(G, e.id, o); return p.trade * clamp((p.tradeAge - 4) / 16, -.2, 1) * (SPECIES[e.sp].m.trade || 1) * .5; };

  // ---------- Events ----------
  function randomEvent(G) {
    if (G.turn < 15 || rnd(G) > .035) return;
    const own = G.stars.filter(s => s.owner >= 0); if (!own.length) return;
    const s = pick(G, own), e = G.empires[s.owner];
    const say = (mine, others, level) => G.empires.forEach(o => { if (o === e) news(G, o.id, 'event', mine, s.id, level); else if (o.contact[e.id]) news(G, o.id, 'event', others); });
    const who = SPECIES[e.sp].name;
    switch (irnd(G, 0, 5)) {
      case 0: if (s.min !== 'ultra' && s.min !== 'rich') { s.min = 'rich'; say(`Miners struck a deep lode on ${s.name}. Its minerals are now rich.`, `The ${who} found rich minerals on ${s.name}.`); } break;
      case 1: s.pop *= .65; say(`Plague on ${s.name}: a third of the population is dead.`, `Plague struck the ${SPECIES[e.sp].adj} world ${s.name}.`, 1); break;
      case 2: s.size += 20; say(`The seas of ${s.name} bloomed. The planet can support more people.`, `The ${SPECIES[e.sp].adj} world ${s.name} is flourishing.`); break;
      case 3: { const c = FIELD_IDS.flatMap(f => techChoices(e, f)); if (c.length) { const id = pick(G, c); learn(G, e, id); say(`A derelict drifted into ${s.name}. Engineers learned ${TECH[id].name} from it.`, `The ${who} salvaged an alien derelict.`); } break; }
      case 4: { const n = Math.round(s.fac * .25); s.fac -= n; say(`A stellar flare hit ${s.name} and ruined ${n} factories.`, `A stellar flare hit ${s.name}.`, 1); break; }
      case 5: { const n = Math.round(40 + G.turn * 2); e.treasury += n; say(`Prospectors on ${s.name} donated ${n} credits to the treasury.`, `The ${who} came into money.`); break; }
    }
  }

  // ---------- Council ----------
  const popOf = (G, id) => G.stars.reduce((a, s) => a + (s.owner === id ? s.pop : 0), 0);
  const votesOf = (G, id) => Math.max(1, Math.round(popOf(G, id) / 25));
  function council(G) {
    const alive = G.empires.filter(e => e.alive);
    const settled = G.stars.filter(s => s.owner >= 0).length / G.stars.length;
    if (alive.length < 2 || G.turn < 60 || G.turn % 25 || settled < .55) return;
    const rank = alive.slice().sort((a, b) => votesOf(G, b.id) - votesOf(G, a.id));
    const [a, b] = rank, votes = [];
    for (const e of alive) {
      if (e.id === G.human) continue;
      let v = null;
      if (e === b && alive.length === 2 && treaty(G, a.id, b.id) === 'ally') v = a.id; // the last two empires are allies: the smaller yields
      else if (e === a || e === b) v = e.id;
      else {
        const sc = c => e.contact[c.id] ? e.rel[c.id] + (treaty(G, e.id, c.id) === 'ally' ? 40 : 0) + (atWar(G, e.id, c.id) ? -60 : 0) : -20;
        const x = sc(a), y = sc(b);
        if (Math.max(x, y) > 12) v = x > y ? a.id : b.id;
      }
      votes.push({ e: e.id, v, n: votesOf(G, e.id) });
    }
    const human = G.empires[G.human];
    const item = { kind: 'council', cand: [a.id, b.id], votes, total: alive.reduce((t, e) => t + votesOf(G, e.id), 0) };
    if (human.alive && !G.sim) ask(G, item); else councilResult(G, item, null);
  }
  function councilResult(G, item, humanVote) {
    const votes = item.votes.slice();
    if (G.empires[G.human].alive && !G.sim) votes.push({ e: G.human, v: humanVote, n: votesOf(G, G.human) });
    const tally = item.cand.map(c => votes.reduce((t, v) => t + (v.v === c ? v.n : 0), 0));
    const need = Math.ceil(item.total * 2 / 3);
    let elected = null;
    item.cand.forEach((c, i) => { if (tally[i] >= need) elected = c; });
    for (const v of votes) if (v.v != null && v.v !== v.e) relate(G, v.e, v.v, 6);
    if (elected != null) { G.elected = elected; if (G.sim || !G.empires[G.human].alive) G.over = { winner: elected, how: 'council', turn: G.turn }; else if (elected === G.human) G.over = { winner: elected, how: 'council', turn: G.turn }; }
    return { tally, need, elected, votes };
  }
  function defyCouncil(G) {
    for (const e of G.empires) if (e.alive && e.id !== G.human) { e.contact[G.human] = G.empires[G.human].contact[e.id] = G.turn; setTreaty(G, G.human, e.id, 'war'); relate(G, G.human, e.id, -60); }
    G.elected = null; G.defied = true;
    news(G, G.human, 'diplo', 'You rejected the council. Every empire is at war with you.');
  }

  // ---------- A turn ----------
  function checkAlive(G) {
    for (const e of G.empires) if (e.alive && !G.stars.some(s => s.owner === e.id)) {
      e.alive = false;
      G.fleets = G.fleets.filter(f => f.owner !== e.id); G.troops = G.troops.filter(t => t.owner !== e.id);
      G.empires.forEach(o => news(G, o.id, 'event', `The ${e.name} is no more.`, null, 1));
      G.pending = G.pending.filter(p => p.from !== e.id && p.who !== e.id);
    }
    const alive = G.empires.filter(e => e.alive);
    if (alive.length === 1) G.over = { winner: alive[0].id, how: 'conquest', turn: G.turn };
    else if (!G.empires[G.human].alive && !G.sim) G.over = { winner: alive.sort((a, b) => popOf(G, b.id) - popOf(G, a.id))[0].id, how: 'conquest', turn: G.turn };
  }
  // Plays a turn, fighting every battle automatically
  function endTurn(G) {
    const it = turnSteps(G); let r = it.next();
    while (!r.done) r = it.next(fight(G, r.value.A, r.value.B));
    return G;
  }
  // The same turn in steps: yields { star, A, B } for each battle of the player's and expects the result of fight() back
  function* turnSteps(G) {
    if (G.over) return G;
    G.news = []; G.battles = []; G.pending = [];
    for (const e of G.empires) if (e.alive && (e.id !== G.human || G.sim)) H.ai.act(G, e);
    // Production and research
    for (const e of G.empires) {
      if (!e.alive) continue;
      const mine = G.stars.filter(s => s.owner === e.id);
      for (const s of mine) if (s.leaving) { s.pop = Math.max(1, s.pop - s.leaving); s.leaving = 0; }
      const up = upkeep(G, e);
      let rp = 0;
      for (const s of mine) { governor(G, s, up); rp += runColony(G, s, up); }
      doResearch(G, e, rp);
      doSpies(G, e, up);
    }
    G.turn++;
    // Movement
    const move = o => {
      const d = G.stars[o.to], L = Math.hypot(d.x - o.x, d.y - o.y);
      o.fresh = false;
      if (L <= o.speed + 1e-6) { o.x = d.x; o.y = d.y; return true; }
      o.x += (d.x - o.x) / L * o.speed; o.y += (d.y - o.y) / L * o.speed; return false;
    };
    for (const f of G.fleets.slice()) if (f.at == null && move(f)) {
      const st = G.stars[f.to], e = G.empires[f.owner];
      G.fleets.splice(G.fleets.indexOf(f), 1);
      const g = addShips(G, f.owner, f.to, f.ships);
      if (!e.explored[f.to] && !st.guarded) {
        e.explored[f.to] = 1;
        if (e.id === G.human) news(G, e.id, 'explore', `Explored ${st.name}: ${BIOMES[st.biome].name.toLowerCase()} world, ${GRADES[grade(e, st)].name.toLowerCase()} for you${st.artifact ? ', with ancient archives' : ''}${st.min !== 'normal' ? ', ' + MINERALS[st.min].name.toLowerCase() : ''}.`, st.id);
      }
      if (fleetStats(G, g).colony && st.owner < 0 && canSettle(e, st)) news(G, e.id, 'colony', `A colony ship is waiting at ${st.name}.`, st.id);
    }
    const landing = G.troops.filter(move);
    G.troops = G.troops.filter(t => !landing.includes(t));
    // Battles
    for (const st of G.stars) {
      if (st.guarded) { for (const f of G.fleets.filter(f => f.at === st.id)) if (st.guarded) yield* wardenFight(G, st, f.owner); continue; }
      const here = new Set(G.fleets.filter(f => f.at === st.id).map(f => f.owner));
      if (st.owner >= 0) here.add(st.owner);
      const ids = [...here];
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) if (atWar(G, ids[i], ids[j])) yield* battleAt(G, st, ids[i], ids[j]);
      bombard(G, st);
    }
    landing.sort((a, b) => b.n - a.n).forEach(t => invade(G, t));
    checkAlive(G);
    updateContact(G);
    doRelations(G);
    for (const e of G.empires) e.treasury = Math.max(0, e.treasury);
    randomEvent(G);
    if (!G.over) { H.ai.diplomacy(G); council(G); }
    for (const e of G.empires) { e.hist.push([Math.round(popOf(G, e.id)), Math.round(e.rp || 0), Math.round(e.alive ? upkeep(G, e).total : 0)]); }
    // Set next turn's sliders now, so the player sees what will happen
    for (const e of G.empires) if (e.alive) { const up = upkeep(G, e); for (const s of G.stars) if (s.owner === e.id) governor(G, s, up); }
    G.news.forEach(n => G.log.push(n)); G.log = G.log.slice(-80);
    return G;
  }

  // ---------- New game ----------
  function newGame(o) {
    const size = D.GALAXIES[o.size || 'small'];
    const G = { v: 1, seed: o.seed, rng: o.seed | 0, turn: 1, w: size.w, h: size.h, human: 0, difficulty: o.difficulty || 'normal', size: o.size || 'small', nextId: 1,
      stars: [], empires: [], fleets: [], troops: [], pacts: {}, news: [], log: [], battles: [], pending: [], opts: { retreat: true }, over: null, elected: null, sim: !!o.sim };
    const n = size.stars, names = shuffle(G, D.STAR_NAMES);
    // Star positions
    let gap = size.minGap, tries = 0;
    while (G.stars.length < n) {
      const p = { x: 1.2 + rnd(G) * (size.w - 2.4), y: 1.2 + rnd(G) * (size.h - 2.4) };
      if (++tries > 600) { gap *= .95; tries = 0; }
      if (G.stars.some(s => dist(s, p) < gap)) continue;
      const biome = pick(G, BIOME_IDS), m = rnd(G);
      G.stars.push({ id: G.stars.length, name: names[G.stars.length], x: +p.x.toFixed(2), y: +p.y.toFixed(2), color: pick(G, D.STAR_COLORS), biome,
        size: irnd(G, 5, 12) * 10, min: m < .07 ? 'barrenOre' : m < .22 ? 'poor' : m > .94 ? 'ultra' : m > .8 ? 'rich' : 'normal', artifact: rnd(G) < .06, relic: rnd(G) < .1,
        owner: -1, pop: 0, fac: 0, bases: 0, shield: 0, waste: 0, terra: 0, sl: [0, 0, 100, 0, 0], look: irnd(G, 1, 99999) });
    }
    // Homes: spread as far apart as possible
    const count = 1 + o.rivals; let best = null, bs = -1;
    for (let k = 0; k < 60; k++) {
      // Start anywhere, then keep adding the star farthest from those chosen
      const c = [pick(G, G.stars)]; let m = 1e9;
      while (c.length < count) c.push(G.stars.map(s => [s, Math.min(...c.map(h => dist(h, s))) * (.85 + rnd(G) * .15)]).reduce((a, b) => (b[1] > a[1] ? b : a))[0]);
      for (let i = 0; i < count; i++) for (let j = i + 1; j < count; j++) m = Math.min(m, dist(c[i], c[j]));
      if (m > bs) { bs = m; best = c; }
    }
    // Starmoot sits near the middle
    const mid = { x: size.w / 2, y: size.h / 2 };
    const cradle = G.stars.filter(s => !best.includes(s)).sort((a, b) => dist(a, mid) - dist(b, mid)).find(s => best.every(h => dist(h, s) > 3.2)) || null;
    if (cradle) Object.assign(cradle, { name: 'Starmoot', biome: 'terran', size: 130, min: 'ultra', artifact: true, relic: false, guarded: true, cradle: true, color: '#fff3b8' });
    best = shuffle(G, best);
    const others = shuffle(G, Object.keys(SPECIES).filter(s => s !== o.species));
    const pers = shuffle(G, Object.keys(D.PERSONALITIES)), objs = Object.keys(D.OBJECTIVES);
    for (let i = 0; i < count; i++) {
      const sp = i === 0 ? o.species : others[i - 1], S = SPECIES[sp], home = best[i];
      const e = { id: i, sp, name: S.empire, color: S.color, alive: true, pers: pers[i % pers.length], obj: pick(G, objs), treasury: 0, tax: 0, known: {}, tree: {}, res: {}, designs: [], explored: { [home.id]: 1 },
        contact: {}, rel: {}, base: {}, spies: {}, rp: 0, stats: { kills: 0, lost: 0, taken: 0 }, hist: [], home: home.id, mem: {} };
      // Each empire sees only part of every field
      const odds = S.m.tree || .66;
      for (const f of FIELD_IDS) {
        e.tree[f] = []; e.res[f] = { w: 1, prog: 0, tech: null, rate: 0 };
        for (let t = 1; t <= 8; t++) {
          const all = Object.values(TECH).filter(x => x.f === f && x.t === t).map(x => x.id);
          let got = all.filter(() => rnd(G) < odds); if (!got.length) got = [pick(G, all)];
          e.tree[f].push(got);
        }
        // Everyone can get off the ground
        if (f === 'lif' && !e.tree[f][0].includes('env1') && !S.grades.split('').every(g => g !== 'D')) e.tree[f][0].push('env1');
        if (f === 'cyb' && !e.tree[f][1].includes('ctrl3')) e.tree[f][1].push('ctrl3');
      }
      for (const f of FIELD_IDS) if (i > 0 || G.sim) e.res[f].tech = null;
      G.empires.push(e);
      const homeName = S.star;
      if (i) home.alias = home.name;
      Object.assign(home, { name: homeName, biome: S.home, size: 77, min: 'normal', artifact: false, relic: false, home: i });
      newColony(home, i, 50); home.fac = 50;
      addDesign(e, autoDesign(e, 'scout', 0)); addDesign(e, autoDesign(e, 'colony', 2)); addDesign(e, autoDesign(e, 'warship', 0)); addDesign(e, autoDesign(e, 'warship', 1)); addDesign(e, autoDesign(e, 'bomber', 1));
      addShips(G, i, home.id, { 0: 2, 1: 1 });
    }
    // Every home gets two worlds it can use within reach
    for (const e of G.empires) {
      const home = G.stars[e.home], S = SPECIES[e.sp];
      const near = G.stars.filter(s => s !== home && s.home == null && !s.cradle).sort((a, b) => dist(a, home) - dist(b, home));
      near.slice(0, 3).forEach((s, i) => {
        if (s.near != null) return; s.near = e.id;
        const d = dist(s, home), want = [2.6, 2.9, 3.6][i];
        if (d > want) {
          const p = { x: home.x + (s.x - home.x) * want / d, y: home.y + (s.y - home.y) * want / d };
          if (G.stars.every(q => q === s || dist(q, p) > 1.5)) { s.x = +p.x.toFixed(2); s.y = +p.y.toFixed(2); }
        }
        if (i < 2) {
          const ok = BIOME_IDS.filter((b, k) => 'AB'.includes(S.grades[k]) && b !== S.home);
          s.biome = pick(G, ok.length ? ok : [S.home]); s.size = Math.max(s.size, 60 + i * 15); if (s.min === 'barrenOre') s.min = 'normal';
        }
      });
    }
    G.stars.forEach(s => delete s.near);
    for (const e of G.empires) for (const s of G.stars) if (dist(s, G.stars[e.home]) <= 3 && !s.guarded) e.explored[s.id] = 1;
    G.stars.forEach(s => { if (s.owner >= 0) governor(G, s); });
    if (!G.sim) for (const f of FIELD_IDS) ask(G, { kind: 'tech', field: f, first: true });
    return G;
  }

  // Which enemy and foreign things the player can see
  function visible(G, p) {
    const e = G.empires[G.human], r = fx(e).scan;
    for (const s of G.stars) if (s.owner === G.human && dist(s, p) <= r) return true;
    for (const f of G.fleets) if (f.owner === G.human && dist(f, p) <= 1.2) return true;
    return false;
  }

  // Enemy forces bearing on the player's worlds, one entry per world, the most pressing first.
  // Only what the player can see counts. Orders are not known, so a target is read off the course a fleet is flying.
  function threats(G) {
    const own = G.stars.filter(s => s.owner === G.human), by = {};
    const ahead = o => {
      const d = G.stars[o.to], L = dist(o, d) || 1, ux = (d.x - o.x) / L, uy = (d.y - o.y) / L; let best = null, bd = 1e9;
      for (const s of own) { const x = s.x - o.x, y = s.y - o.y, far = x * ux + y * uy; if (far >= 0 && far < bd && Math.abs(x * uy - y * ux) < .15) { best = s; bd = far; } }
      return best;
    };
    const add = (star, o, kind, eta, more) => {
      const t = by[star.id] || (by[star.id] = { star: star.id, eta: 99, siege: false, ships: 0, power: 0, troops: 0, land: null, who: [], parts: [] });
      t.eta = Math.min(t.eta, eta); if (!t.who.includes(o.owner)) t.who.push(o.owner);
      t.parts.push({ key: kind + o.id, id: o.id, kind, eta, x: o.x, y: o.y });
      if (kind === 'troops') { t.troops += o.n; t.land = t.land == null ? eta : Math.min(t.land, eta); } else { t.ships += more.n; t.power += more.power; if (kind === 'siege') t.siege = true; }
    };
    for (const f of G.fleets) {
      if (!atWar(G, f.owner, G.human)) continue;
      const st = fleetStats(G, f); if (!st.power && !st.bombs) continue;
      if (f.at != null) { if (G.stars[f.at].owner === G.human) add(G.stars[f.at], f, 'siege', 0, st); continue; }
      const s = visible(G, f) && ahead(f); if (s) add(s, f, 'fleet', eta(f, s, f.speed), st);
    }
    for (const t of G.troops) { if (!atWar(G, t.owner, G.human) || !visible(G, t)) continue; const s = ahead(t); if (s) add(s, t, 'troops', eta(t, s, t.speed)); }
    return Object.values(by).sort((a, b) => a.eta - b.eta || b.troops - a.troops || b.power - a.power);
  }

  H.engine = { rnd, irnd, pick, shuffle, clamp, dist, fx, fieldLevel, techCost, techChoices, learn, grade, canSettle, maxPop, potential, computeDesign, addDesign, autoDesign, activeDesigns, weaponSpec, specialSpec,
    fleetAt, shipCount, fleetStats, addShips, inRange, rangeTo, sendFleet, rallyOf, canRally, fitDesign, roomFor, recallFleet, eta, sendTroops, recallTroops, pact, treaty, atWar, relate, setTreaty, news, ask, gross, upkeep, netProduction, cleanCost, maxFactories,
    growthOf, governor, setSlider, forecast, colonize, tradeIncome, popOf, votesOf, councilResult, defyCouncil, endTurn, newGame, visible, threats, BASE_COST, fight, turnSteps, expect, volley, verdict, stackPower, stackOf, planetStack };
})(globalThis.H);
