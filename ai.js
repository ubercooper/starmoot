/* Starmoot: computer opponents and diplomacy. */
(function (H) {
  const D = H.data, E = H.engine;
  const { SPECIES, TECH, FIELD_IDS, PERSONALITIES, OBJECTIVES, MINERALS } = D;
  const { fx, dist, treaty, atWar, pact, rnd, fleetStats, fleetAt } = E;

  const mine = (G, e) => G.stars.filter(s => s.owner === e.id);
  function military(G, id) { let p = 0; for (const f of G.fleets) if (f.owner === id) p += fleetStats(G, f).power; return p; }
  const enemies = (G, e) => G.empires.filter(o => o.alive && o !== e && atWar(G, e.id, o.id));
  function baseStrength(G, star) {
    const o = G.empires[star.owner]; if (!o) return 0;
    const f = fx(o);
    return star.bases * Math.sqrt(12 * (1 + f.comp * .1) * 55 * D.ARMOR[f.armor].mult) * (1 + .06 * (star.shield + f.shield)) * 1.1;
  }
  function guardStrength(G, star) {
    let p = baseStrength(G, star);
    for (const f of G.fleets) if (f.owner === star.owner && (f.at === star.id || f.to === star.id)) p += fleetStats(G, f).power;
    return p;
  }

  // ---------- Research ----------
  function techValue(G, e, id) {
    const t = TECH[id], f = t.fx, now = fx(e), war = enemies(G, e).length > 0;
    let v = 10 + t.t * 3;
    if (f.controls) v += f.controls > now.controls - (SPECIES[e.sp].m.controls || 0) ? 45 : -50;
    if (f.engine) v += f.engine > now.engine ? 22 : -50;
    if (f.range) v += f.range > now.range ? (now.range < 6 ? 28 : 10) : -50;
    if (f.env) v += f.env > now.env ? 24 : -50;
    if (f.terra) v += f.terra > now.terra ? 24 : -50;
    if (f.soil) v += f.soil > now.soil ? 26 : -50;
    if (f.factory) v += 18; if (f.waste != null) v += f.waste < now.waste ? 18 : -50; if (f.eco) v += f.eco > now.eco ? 15 : -50;
    if (f.shield) v += f.shield > now.shield ? (war ? 26 : 14) : -50;
    if (f.pshield) v += f.pshield > now.pshield ? 18 : -50;
    if (f.armor) v += f.armor > now.armor ? 20 : -50;
    if (f.comp) v += f.comp > now.comp ? 16 : -50;
    if (f.weapon) v += D.WEAPONS[f.weapon].type === 'bomb' ? 10 : 16;
    if (SPECIES[e.sp].m.clean && (f.waste != null || f.eco)) v = 0;
    return v;
  }
  function pickTech(G, e, f) {
    const c = E.techChoices(e, f); if (!c.length) return null;
    return c.sort((a, b) => techValue(G, e, b) / Math.sqrt(E.techCost(G, e, b)) - techValue(G, e, a) / Math.sqrt(E.techCost(G, e, a)))[0];
  }
  function research(G, e) {
    const obj = OBJECTIVES[e.obj], war = enemies(G, e).length > 0;
    for (const f of FIELD_IDS) {
      const r = e.res[f];
      if (!r.tech) r.tech = pickTech(G, e, f);
      r.w = (obj.fields[f] || 1) * (G.turn < 40 && (f === 'pro' || f === 'lif' || f === 'cyb' || f === 'con') ? 1.6 : 1) * (war && (f === 'wea' || f === 'fld') ? 1.5 : 1);
    }
  }

  // ---------- Designs ----------
  function designs(G, e) {
    const m = e.mem, f = fx(e);
    const sig = [f.comp, f.shield, f.armor, f.engine, f.weapons.length, f.specials.length].join();
    const total = E.upkeep(G, e).total;
    const hull = total > 900 ? 3 : total > 220 ? 2 : 1;
    if (m.sig === sig && m.hull === hull) return;
    if (m.sigTurn && G.turn - m.sigTurn < 8 && m.hull === hull) return;
    Object.assign(m, { sig, hull, sigTurn: G.turn });
    const make = (role, h) => {
      const d = E.autoDesign(e, role, h); if (m[role] != null) e.designs[m[role]].retired = true;
      m[role] = E.addDesign(e, d).id;
    };
    make('warship', hull); make('bomber', Math.max(1, hull)); make('colony', 2); make('scout', 0);
    for (const s of mine(G, e)) if (s.build != null && e.designs[s.build].retired) s.build = null;
  }

  // ---------- Colonies ----------
  function siteValue(G, e, s) {
    if (s.owner >= 0 || !E.canSettle(e, s)) return -1;
    const cap = E.potential(e, s);
    return cap * (.6 + MINERALS[s.min].mult * .4) * (s.artifact ? 1.5 : 1) * (s.relic ? 1.2 : 1);
  }
  function colonyTargets(G, e, extra) {
    const taken = new Set(G.fleets.filter(f => f.owner === e.id && f.to != null && f.at == null && fleetStats(G, f).colony).map(f => f.to));
    return G.stars.filter(s => s.owner < 0 && !s.guarded && !taken.has(s.id) && e.explored[s.id] && E.rangeTo(G, e, s) <= fx(e).range + (extra || 0) && siteValue(G, e, s) > 12
      && !G.fleets.some(f => f.at === s.id && atWar(G, f.owner, e.id)));
  }
  function colonies(G, e) {
    const own = mine(G, e), m = e.mem, per = PERSONALITIES[e.pers], diff = D.DIFFICULTY[G.difficulty];
    const war = enemies(G, e).length > 0, up = E.upkeep(G, e);
    own.sort((a, b) => E.gross(G, b) - E.gross(G, a));
    const targets = colonyTargets(G, e);
    let colonyShips = 0, scouts = 0;
    for (const f of G.fleets) if (f.owner === e.id) for (const k in f.ships) { const d = e.designs[k]; if (d.s.colony) colonyShips += f.ships[k]; if (d.hull === 0 && d.s.fuel && !d.s.fire) scouts += f.ships[k]; }
    let needColony = Math.min(2 + Math.round(G.stars.length / 24), targets.length) - colonyShips - own.filter(s => s.build === m.colony && s.yard > 0).length;
    // How strong should the fleet be?
    let rival = 0;
    for (const o of G.empires) if (o !== e && o.alive && e.contact[o.id] && treaty(G, e.id, o.id) !== 'ally') rival = Math.max(rival, military(G, o.id) * (atWar(G, e.id, o.id) ? 1.3 : .8));
    const want = Math.max(rival * per.aggr, up.total * (G.turn < 35 ? .15 : 1.4) * per.aggr * diff.aggr) + (war ? up.total * 2.5 : 0);
    const have = military(G, e.id), weak = have < want && up.rate < (war ? .4 : .22);
    const unexplored = G.stars.some(s => !e.explored[s.id] && !s.guarded && E.rangeTo(G, e, s) <= fx(e).range + 3);
    own.forEach((s, i) => {
      s.auto = true; s.keepClean = true;
      const cap = E.maxPop(G, s), grown = s.fac >= Math.min(E.maxFactories(G, s), s.pop * fx(e).controls) * .6;
      s.focus = 'balanced'; s.quota = 0;
      const sameJob = s.build;
      s.build = null;
      if (unexplored && scouts < (G.stars.length > 30 ? 3 : 2) && i === 0 && G.turn < 16 + G.stars.length) { s.build = m.scout; s.focus = 'ships'; scouts++; }
      else if (needColony > 0 && i < Math.max(4, own.length * .4) && grown && G.turn > 4) { s.build = m.colony; s.focus = 'ships'; needColony--; }
      else if (weak && grown && i < Math.max(2, own.length * .6)) { s.build = (i % 3 === 2 && war) ? m.bomber : m.warship; s.focus = war ? 'ships' : 'balanced'; }
      else if (s.pop < cap * .5 && grown) s.focus = 'growth';
      else if (grown && OBJECTIVES[e.obj].res > 1 && !weak) s.focus = 'research';
      if (s.threat && s.fac > 30) s.focus = 'defence';
      if (sameJob !== s.build && sameJob != null && s.build != null) s.yard = Math.min(s.yard || 0, e.designs[s.build].s.cost * .5);
    });
    // Spend the treasury on the youngest useful colony, or on ships in a war
    if (e.treasury > 60) {
      const t = own.filter(s => s.pop > 4).sort((a, b) => a.fac / E.maxFactories(G, a) - b.fac / E.maxFactories(G, b))[0] || own[0];
      const x = war ? own[0] : t, n = Math.min(e.treasury * .5, E.gross(G, x) * 3);
      x.boost = (x.boost || 0) + n; e.treasury -= n;
    }
    // Move settlers from full worlds to new ones
    if (G.turn % 3 === 0) for (const s of own) {
      if (s.pop < E.maxPop(G, s) * .85 || s.pop < 30) continue;
      const t = own.filter(x => x !== s && x.pop < E.maxPop(G, x) * .3 && E.maxPop(G, x) > 25 && dist(x, s) < 8 && !G.troops.some(q => q.to === x.id)).sort((a, b) => dist(a, s) - dist(b, s))[0];
      if (t) E.sendTroops(G, s.id, t.id, Math.min(s.pop * .15, E.maxPop(G, t) * .4));
    }
  }

  // ---------- Fleets ----------
  function fleets(G, e) {
    const m = e.mem, own = mine(G, e), foes = enemies(G, e), per = PERSONALITIES[e.pers];
    const list = G.fleets.filter(f => f.owner === e.id && f.at != null);
    const split = (f, test) => { const o = {}; for (const k in f.ships) if (test(e.designs[k])) o[k] = f.ships[k]; return o; };
    const some = o => Object.keys(o).length > 0;
    // Threatened colonies
    for (const s of own) {
      s.threat = G.fleets.some(f => atWar(G, f.owner, e.id) && fleetStats(G, f).power > 0 && ((f.at == null && f.to === s.id) || (f.at != null && dist(G.stars[f.at], s) < 3.5)));
    }
    // Colonise, scout
    const aimed = new Set(G.fleets.filter(f => f.owner === e.id && f.at == null).map(f => f.to));
    for (const f of list) {
      if (!G.fleets.includes(f)) continue;
      const here = G.stars[f.at];
      if (fleetStats(G, f).colony && here.owner < 0 && siteValue(G, e, here) > 12) E.colonize(G, f);
      if (!G.fleets.includes(f)) continue;
      const col = split(f, d => d.s.colony);
      if (some(col)) {
        const k = Object.keys(col)[0];
        for (let i = 0; i < col[k]; i++) {
          const t = colonyTargets(G, e).filter(s => !aimed.has(s.id)).sort((a, b) => siteValue(G, e, b) / (3 + dist(b, here)) - siteValue(G, e, a) / (3 + dist(a, here)))[0];
          if (!t || !E.sendFleet(G, f, { [k]: 1 }, t.id)) break;
          aimed.add(t.id);
        }
      }
      if (!G.fleets.includes(f)) continue;
      const sc = split(f, d => !d.s.fire && !d.s.colony);
      if (some(sc)) {
        const k = Object.keys(sc)[0];
        for (let i = 0; i < sc[k]; i++) {
          const t = G.stars.filter(s => !e.explored[s.id] && !s.guarded && !aimed.has(s.id) && E.inRange(G, e, s, true)).sort((a, b) => dist(a, here) - dist(b, here))[0];
          if (!t || !E.sendFleet(G, f, { [k]: 1 }, t.id)) break;
          aimed.add(t.id);
        }
      }
    }
    // War fleets
    const war = () => G.fleets.filter(f => f.owner === e.id && f.at != null).map(f => ({ f, s: split(f, d => d.s.fire > 0) })).filter(x => some(x.s)).map(x => ({ ...x, p: fleetStats(G, { owner: e.id, ships: x.s }).power }));
    let W = war(); if (!W.length || !own.length) return;
    const go = (x, to) => x.f.at === to || E.sendFleet(G, x.f, x.s, to);
    // Defend first
    for (const s of own.filter(s => s.threat).sort((a, b) => b.pop - a.pop)) {
      const danger = G.fleets.filter(f => atWar(G, f.owner, e.id) && (f.to === s.id || f.at === s.id)).reduce((a, f) => a + fleetStats(G, f).power, 0);
      let got = guardStrength(G, s); if (!danger) continue;
      for (const x of W.sort((a, b) => dist(a.f, s) - dist(b.f, s))) { if (got > danger * 1.2) break; if (x.f.at === s.id || dist(x.f, s) > 7) continue; if (go(x, s.id)) { got += x.p; x.used = true; } }
    }
    W = W.filter(x => !x.used); if (!W.length) return;
    // Guard the site of an invasion under way
    W = W.filter(x => { const s = G.stars[x.f.at]; return !(s.owner >= 0 && atWar(G, s.owner, e.id) && s.bases === 0); });
    if (!W.length) return;
    const total = W.reduce((a, x) => a + x.p, 0);
    if (foes.length) {
      const targets = G.stars.filter(s => s.owner >= 0 && atWar(G, s.owner, e.id) && E.inRange(G, e, s))
        .map(s => { const g = guardStrength(G, s), h = own.reduce((a, o) => Math.min(a, dist(o, s)), 99); return { s, g, v: (s.pop + s.fac * .4 + 15) / (1 + h) / (1 + g / (total + 1)) }; })
        .filter(t => t.g * 1.35 / Math.sqrt(per.aggr) < total).sort((a, b) => b.v - a.v);
      if (targets.length) {
        const t = targets[0], near = own.slice().sort((a, b) => dist(a, t.s) - dist(b, t.s))[0];
        // Gather, then strike with enough
        const ready = W.filter(x => dist(x.f, near) < .1), pr = ready.reduce((a, x) => a + x.p, 0);
        if (pr > t.g * 1.35 / Math.sqrt(per.aggr) && pr > total * .5) ready.forEach(x => go(x, t.s.id));
        else W.forEach(x => go(x, near.id));
        return;
      }
    }
    // The Mootkeeper, once the fleet is large
    const cradle = G.stars.find(s => s.guarded);
    if (!foes.length && cradle && G.turn > 60 && total > 7500 && E.inRange(G, e, cradle)) { W.forEach(x => go(x, cradle.id)); return; }
    // Peace: gather at the border world
    const others = G.stars.filter(s => s.owner >= 0 && s.owner !== e.id && e.contact[s.owner]);
    const post = others.length ? own.slice().sort((a, b) => Math.min(...others.map(o => dist(o, a))) - Math.min(...others.map(o => dist(o, b))))[0] : G.stars[e.home].owner === e.id ? G.stars[e.home] : own[0];
    W.forEach(x => go(x, post.id));
  }
  function invasions(G, e) {
    for (const s of G.stars) {
      if (s.owner < 0 || !atWar(G, s.owner, e.id) || s.bases > 0) continue;
      const f = fleetAt(G, e.id, s.id); if (!f || fleetStats(G, f).power <= 0) continue;
      if (G.troops.some(t => t.owner === e.id && t.to === s.id)) continue;
      const adv = 1 + (fx(e).ground - fx(G.empires[s.owner]).ground - 5 - (SPECIES[G.empires[s.owner].sp].m.guard || 0)) / 60;
      const need = Math.ceil(s.pop * 1.25 / Math.max(.4, adv)) + 3;
      let left = need;
      const from = mine(G, e).filter(o => o.pop > 15 && dist(o, s) < 10).sort((a, b) => dist(a, s) - dist(b, s));
      const can = from.reduce((a, o) => a + Math.floor(o.pop * .4), 0);
      if (can < need) continue;
      for (const o of from) { if (left <= 0) break; const n = Math.min(left, Math.floor(o.pop * .4)); if (E.sendTroops(G, o.id, s.id, n)) left -= n; }
    }
  }
  function spies(G, e) {
    if (G.turn % 5) return;
    for (const o of G.empires) if (o !== e && o.alive && e.contact[o.id]) {
      const war = atWar(G, e.id, o.id), s = e.spies[o.id] || (e.spies[o.id] = { spend: 0, mission: 'none', pts: 0 });
      const ahead = Object.keys(o.known).filter(k => !e.known[k]).length;
      s.mission = war && rnd(G) < .3 ? 'sabotage' : 'steal';
      s.spend = treaty(G, e.id, o.id) === 'ally' || e.pers === 'honorable' && !war ? 0 : ahead > 3 ? (war ? 3 : e.rel[o.id] < 10 ? 2 : 0) + ((SPECIES[e.sp].m.spy || 1) > 1 ? 2 : 0) : 0;
    }
  }
  function scrap(G, e) {
    if (E.upkeep(G, e).rate < .3) return;
    for (const f of G.fleets.filter(f => f.owner === e.id && f.at != null)) for (const k in f.ships) if (e.designs[k].retired && e.designs[k].id !== e.mem.warship && e.designs.length - k > 6) delete f.ships[k];
    G.fleets = G.fleets.filter(f => E.shipCount(f));
  }
  function act(G, e) { research(G, e); designs(G, e); fleets(G, e); invasions(G, e); colonies(G, e); spies(G, e); scrap(G, e); }

  // ---------- Diplomacy ----------
  const LINES = {
    honorable:  { hello: ['Well met. Speak plainly and we shall do the same.', 'Our word is our border. What is yours?'], yes: ['Agreed. We keep our promises.', 'A fair offer. Done.'], no: ['We must decline.', 'Not on those terms.'], angry: ['Your conduct has cost you our respect.'] },
    ruthless:   { hello: ['Be brief. Be useful.', 'You are still here. Interesting.'], yes: ['This profits us. Accepted.', 'Fine. For now.'], no: ['No. Offer something worth taking.', 'You overrate your position.'], angry: ['Every word you say makes the target larger.'] },
    erratic:    { hello: ['Oh! We were just talking about you. Or shouting.', 'Today is a good day for a treaty. Or a fire.'], yes: ['Yes! Quickly, before we change our mind.', 'Delightful. Sign everything.'], no: ['No. The stars look wrong for it.', 'Ask again when we are in another mood.'], angry: ['We dreamed about your planets. They were smaller.'] },
    aggressive: { hello: ['Speak, while our gunners reload.', 'You stand before a fleet, not a friend.'], yes: ['Very well. We respect strength.', 'Accepted. Do not waste it.'], no: ['Ha! No.', 'Earn it.'], angry: ['Count your ships. We already have.'] },
    peaceful:   { hello: ['Welcome, friend. There is room among the stars for all of us.', 'How good to see you. What can we build together?'], yes: ['Gladly.', 'This will do us both good.'], no: ['We are sorry, not now.', 'Perhaps when we know each other better.'], angry: ['You have hurt us, and we do not forget easily.'] },
    wary:       { hello: ['Keep your distance and state your business.', 'We are listening. Carefully.'], yes: ['Hm. Agreed, and we will be watching.', 'Acceptable.'], no: ['No. We do not trust this.', 'You ask too much, too soon.'], angry: ['Leave our space alone.'] }
  };
  function line(G, e, kind) { const l = LINES[e.pers][kind]; return l[Math.floor(Math.random() * l.length)]; }
  function greeting(G, e, o) {
    if (atWar(G, e.id, o)) return 'We are at war. Unless you came to end it, there is nothing to say.';
    const own = SPECIES[e.sp].hello; // some species have a greeting of their own
    if (own && e.rel[o] >= -25 && Math.random() < .6) return own[Math.floor(Math.random() * own.length)];
    return line(G, e, e.rel[o] < -25 ? 'angry' : 'hello');
  }
  const mood = r => r > 60 ? 'Devoted' : r > 35 ? 'Friendly' : r > 12 ? 'Warm' : r > -12 ? 'Neutral' : r > -35 ? 'Cool' : r > -60 ? 'Hostile' : 'Hateful';
  const strength = (G, id) => military(G, id) + E.gross0(G, id) * 6 + 1;
  E.gross0 = (G, id) => G.stars.reduce((a, s) => a + (s.owner === id ? E.gross(G, s) : 0), 0);
  function techWorth(G, e, id) { return E.techCost(G, e, id) * (1 + Math.max(-40, techValue(G, e, id)) / 100); }
  const maxTrade = (G, a, b) => Math.max(10, Math.floor(Math.min(E.gross0(G, a), E.gross0(G, b)) * .25 / 5) * 5);
  const canSwap = (G, a, b) => Object.keys(G.empires[a].known).filter(id => !G.empires[b].known[id]);

  // Would empire `to` accept this offer from `from`? Positive means yes.
  function judge(G, from, to, o) {
    const e = G.empires[to], per = PERSONALITIES[e.pers], r = e.rel[from] || 0, ratio = strength(G, from) / strength(G, to);
    const cool = e.mem.asked && e.mem.asked[from] && G.turn - e.mem.asked[from] < 3 ? -8 : 0;
    const dip = e.obj === 'diplomat' ? 10 : 0;
    switch (o.type) {
      case 'trade': return r + 15 + dip + cool - (o.amount > maxTrade(G, from, to) ? 100 : 0);
      case 'pact': return r - 12 + dip + cool + (ratio > 1.4 ? 10 : 0) + (enemies(G, e).length ? 8 : 0) - (per.aggr - 1) * 15;
      case 'ally': return r - 50 + dip + cool + (enemies(G, e).some(x => atWar(G, x.id, from)) ? 20 : 0);
      case 'peace': { const age = G.turn - pact(G, from, to).since; return (ratio - 1) * 40 + (age - 12) * 1.2 + (enemies(G, e).length > 1 ? 15 : 0) - (per.aggr - 1) * 25 + dip + (o.sweet || 0); }
      case 'swap': return r > -25 ? (techWorth(G, e, o.give) * (1 + r / 250) / (techWorth(G, e, o.get) * 1.15) - 1) * 100 : -100;
      case 'joinwar': return r - 45 + (e.rel[o.target] < -20 ? 25 : 0) + (atWar(G, to, o.target) ? -200 : 0) + (treaty(G, to, o.target) === 'ally' ? -100 : 0) + (treaty(G, from, to) === 'ally' ? 25 : 0) + (per.aggr - 1) * 20;
      case 'demand': return (ratio - 2.2) * 40 - per.aggr * 20 + r * .1;
    }
    return -1;
  }
  function enact(G, from, to, o) {
    const a = G.empires[from], b = G.empires[to];
    switch (o.type) {
      case 'trade': { const p = pact(G, from, to); p.tradeAge = p.trade ? Math.floor(p.tradeAge * p.trade / Math.max(o.amount, p.trade)) : 0; p.trade = o.amount; E.relate(G, from, to, 5); break; }
      case 'pact': E.setTreaty(G, from, to, 'pact'); E.relate(G, from, to, 8); break;
      case 'ally': E.setTreaty(G, from, to, 'ally'); E.relate(G, from, to, 12); break;
      case 'peace': E.setTreaty(G, from, to, 'none'); E.relate(G, from, to, 20); sendHome(G, from, to); break;
      case 'swap': E.learn(G, b, o.give); E.learn(G, a, o.get); E.relate(G, from, to, 4); break;
      case 'joinwar': declareWar(G, to, o.target); E.relate(G, from, to, 8); break;
      case 'demand': { const n = Math.round(b.treasury * .5 + 20); b.treasury = Math.max(0, b.treasury - n); a.treasury += n; E.relate(G, from, to, -15); break; }
    }
  }
  function sendHome(G, a, b) {
    for (const [x, y] of [[a, b], [b, a]]) for (const f of G.fleets.filter(f => f.owner === x && f.at != null && G.stars[f.at].owner === y)) {
      const h = mine(G, G.empires[x]).sort((p, q) => dist(p, f) - dist(q, f))[0]; if (h) Object.assign(f, { from: f.at, at: null, to: h.id, speed: fleetStats(G, f).speed, fresh: false });
    }
  }
  // The player makes an offer. Returns { ok, text }.
  function offer(G, to, o) {
    const e = G.empires[to], from = G.human, me = G.empires[from];
    if (o.type === 'gift') {
      if (o.tech) { E.learn(G, e, o.tech); E.relate(G, from, to, Math.min(25, 6 + TECH[o.tech].t * 3)); return { ok: true, text: `${TECH[o.tech].name}? A generous gift. We will remember it.` }; }
      if (me.treasury < o.credits) return { ok: false, text: 'You cannot afford that.' };
      me.treasury -= o.credits; e.treasury += o.credits; E.relate(G, from, to, Math.min(20, Math.max(1, o.credits / (15 + G.turn)) * 4)); return { ok: true, text: 'Your generosity is noted.' };
    }
    const v = judge(G, from, to, o);
    (e.mem.asked || (e.mem.asked = {}))[from] = G.turn;
    if (v > 0) {
      enact(G, from, to, o);
      return { ok: true, text: o.type === 'demand' ? 'Take it, then. We will remember this.' : line(G, e, 'yes') };
    }
    if (o.type === 'demand') { E.relate(G, from, to, -18); return { ok: false, text: 'You dare? Our answer is no, and our patience is shorter for it.' }; }
    if (o.type !== 'swap') E.relate(G, from, to, -1);
    if (o.type === 'swap') return { ok: false, text: v > -30 ? 'Close, but that trade favours you too much.' : line(G, e, 'no') };
    const why = { trade: 'We would rather not trade with you yet.', pact: v > -15 ? 'Trade with us a while first, then ask again.' : null, ally: v > -25 ? 'You are nearly a friend. Not yet an ally.' : null, peace: 'This war is not finished.' }[o.type];
    return { ok: false, text: why || line(G, e, 'no') };
  }
  function declareWar(G, a, b) {
    const t = treaty(G, a, b); if (t === 'war') return;
    const A = G.empires[a], B = G.empires[b];
    A.contact[b] = A.contact[b] || G.turn; B.contact[a] = B.contact[a] || G.turn;
    E.setTreaty(G, a, b, 'war'); E.relate(G, a, b, -35);
    if (t === 'pact' || t === 'ally') { for (const o of G.empires) if (o.alive && o.id !== a && o.id !== b && o.contact[a]) E.relate(G, o.id, a, -15); A.base[b] = B.base[a] = Math.max(-80, (A.base[b] || 0) - 15); }
    for (const o of G.empires) if (o.id !== a && o.id !== b) E.news(G, o.id, 'diplo', `The ${SPECIES[A.sp].name} declared war on the ${SPECIES[B.sp].name}.`);
    if (b === G.human) { E.news(G, b, 'war', `The ${SPECIES[A.sp].name} declared war on you.`); E.ask(G, { kind: 'war', who: a, text: PERSONALITIES[A.pers].war }); }
    // Allies of the attacked side are called in
    for (const o of G.empires) if (o.alive && o.id !== a && o.id !== b && treaty(G, o.id, b) === 'ally' && treaty(G, o.id, a) !== 'ally' && !atWar(G, o.id, a)) {
      if (o.id === G.human) E.ask(G, { kind: 'proposal', from: b, offer: { type: 'joinwar', target: a }, text: 'Our alliance is tested today. Will you stand with us?' });
      else if (rnd(G) < .7) { E.setTreaty(G, o.id, a, 'war'); E.relate(G, o.id, a, -25); if (a === G.human) E.news(G, a, 'war', `The ${SPECIES[o.sp].name} honour their alliance and declare war on you.`, null, 2); }
    }
  }
  function breakTreaty(G, a, b) { const t = treaty(G, a, b); E.setTreaty(G, a, b, t === 'ally' ? 'pact' : 'none'); E.relate(G, a, b, -20); }
  const TEXT = {
    trade: (G, e, o) => `We propose a trade agreement worth ${o.amount} credits. It costs a little at first and pays for years.`,
    pact: () => 'Let us agree not to raise arms against each other.',
    ally: () => 'We have come far together. Let us be allies in name as well.',
    peace: () => 'This war has cost enough. We offer peace.',
    swap: (G, e, o) => `We offer ${TECH[o.give].name} in exchange for ${TECH[o.get].name}.`,
    joinwar: (G, e, o) => `The ${SPECIES[G.empires[o.target].sp].name} threaten us both. Join our war against them.`,
    demand: () => 'Your treasury is full and your borders are thin. Pay us half of it, and we may look elsewhere.'
  };
  function propose(G, a, b, o) {
    if (b === G.human && !G.sim) {
      const m = G.empires[a].mem, k = 'p_' + o.type; if (m[k] && G.turn - m[k] < 12) return; m[k] = G.turn;
      if (G.pending.filter(p => p.kind === 'proposal').length >= 2) return;
      E.ask(G, { kind: 'proposal', from: a, offer: o, text: TEXT[o.type](G, G.empires[a], o) });
    } else if (judge(G, a, b, o) > 0) enact(G, a, b, o);
  }
  // The player answers a proposal
  function answer(G, p, yes) {
    const a = p.from, h = G.human, o = p.offer;
    if (yes) {
      if (o.type === 'joinwar') { declareWar(G, h, o.target); E.relate(G, a, h, 15); }
      else enact(G, a, h, o);
    } else {
      E.relate(G, a, h, o.type === 'joinwar' ? (treaty(G, a, h) === 'ally' ? -20 : -4) : o.type === 'demand' ? -10 : -2);
    }
  }
  function diplomacy(G) {
    const diff = D.DIFFICULTY[G.difficulty];
    for (const e of G.empires) {
      if (!e.alive || (e.id === G.human && !G.sim)) continue;
      const per = PERSONALITIES[e.pers], foes = enemies(G, e);
      for (const o of G.empires) {
        if (o === e || !o.alive || !e.contact[o.id]) continue;
        const r = e.rel[o.id], t = treaty(G, e.id, o.id), ratio = strength(G, e.id) / strength(G, o.id), p = pact(G, e.id, o.id);
        if (t === 'war') {
          if (rnd(G) < .12 && judge(G, o.id, e.id, { type: 'peace' }) > 0) propose(G, e.id, o.id, { type: 'peace' });
          continue;
        }
        const reach = G.stars.some(s => s.owner === o.id && E.inRange(G, e, s));
        // War?
        if (reach && G.turn > 25 && foes.length < 2 && G.turn - p.since > 12) {
          let c = 0;
          if (ratio > .8) c = (-r - 5) / 100 * .1 * per.aggr + (ratio - 1.2) * .02 * per.aggr;
          if (e.obj === 'militarist') c += .008;
          if (t === 'pact') c = c * .3 + per.breaks; if (t === 'ally') c = 0;
          if (r > 30) c *= .3;
          if (foes.length) c *= .35;
          c *= 1 + Math.max(0, G.turn - 80) / 50;
          if (rnd(G) < c * diff.aggr) { declareWar(G, e.id, o.id); continue; }
        }
        if (rnd(G) > .2) continue;
        // Offers
        if (r > -8 && p.trade < maxTrade(G, e.id, o.id) * .6) { propose(G, e.id, o.id, { type: 'trade', amount: maxTrade(G, e.id, o.id) }); continue; }
        if (t === 'none' && r > 8 && G.turn - p.since > 5) { propose(G, e.id, o.id, { type: 'pact' }); continue; }
        if (t === 'pact' && r > 52 && G.turn - p.since > 12) { propose(G, e.id, o.id, { type: 'ally' }); continue; }
        if (r > -15 && rnd(G) < .5) {
          const give = canSwap(G, e.id, o.id), get = canSwap(G, o.id, e.id);
          if (give.length && get.length) {
            const g = E.pick(G, get), w = techWorth(G, e, g);
            const x = give.map(id => [id, techWorth(G, e, id)]).filter(z => z[1] <= w * 1.1).sort((a, b) => b[1] - a[1])[0];
            if (x && x[1] > w * .55) { propose(G, e.id, o.id, { type: 'swap', give: x[0], get: g }); continue; }
          }
        }
        if (foes.length && r > 25 && rnd(G) < .3 && o.contact[foes[0].id]) { propose(G, e.id, o.id, { type: 'joinwar', target: foes[0].id }); continue; }
        if (r < -10 && ratio > 2.5 && per.aggr > 1 && o.treasury > 50) propose(G, e.id, o.id, { type: 'demand' });
      }
    }
  }

  H.ai = { act, diplomacy, offer, answer, judge, declareWar, breakTreaty, greeting, mood, military, strength, maxTrade, canSwap, techValue, pickTech, guardStrength, baseStrength, siteValue, line };
})(globalThis.H);
