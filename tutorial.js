/* Starmoot: the tutorial. A practice game with a coach that explains one thing at a time and waits for the player to try it.
   Only the steps are here; ui.js draws the coach, highlights what a step points at, and keeps the practice game apart from the player's save. */
(function (H) {
  const D = H.data, E = H.engine, AI = H.ai;
  // A small, calm galaxy: two good worlds within reach of Sol, and a peaceful neighbour
  const GAME = { seed: 77, species: 'human', rivals: 2, difficulty: 'easy', size: 'small' };
  const GIFT = 100;
  const me = G => G.empires[G.human], home = G => G.stars[me(G).home], T = G => G.tut;
  const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const colonyFleet = G => G.fleets.find(f => f.owner === G.human && E.fleetStats(G, f).colony);
  const settled = G => G.stars.filter(s => s.owner === G.human).length > 1;
  const onMap = (U, s) => !U.screen && U.fleet == null && U.sel === s.id;

  // Marks the worlds that the steps talk about
  function setup(G) {
    const e = me(G), h = home(G), far = s => E.dist(s, h);
    const good = G.stars.filter(s => s.owner < 0 && e.explored[s.id] && E.canSettle(e, s) && E.inRange(G, e, s)).sort((a, b) => E.maxPop(G, b, e) - E.maxPop(G, a, e));
    const dark = G.stars.filter(s => !e.explored[s.id] && !s.guarded && E.inRange(G, e, s, true)).sort((a, b) => far(a) - far(b));
    G.tut = { i: 0, goal: good[0].id, scout: dark[0].id };
  }
  // Brings the most trusting neighbour to the player's door, with a gift that makes credits worth explaining
  function envoy(G) {
    const t = T(G), e = me(G);
    if (t.friend != null) return;
    const o = G.empires.filter(x => x !== e && x.alive && !E.atWar(G, e.id, x.id)).sort((a, b) => (D.PERSONALITIES[b.pers].trust || 0) - (D.PERSONALITIES[a.pers].trust || 0))[0];
    if (!o) return;
    t.friend = o.id; e.treasury += GIFT;
    const warm = Math.max(25, e.rel[o.id] || 0); e.base[o.id] = o.base[e.id] = e.rel[o.id] = o.rel[e.id] = warm;
    if (e.contact[o.id]) return;
    e.contact[o.id] = o.contact[e.id] = G.turn;
    E.news(G, e.id, 'diplo', `You made contact with the ${D.SPECIES[o.sp].name}, who sent a gift of ${GIFT} credits.`);
    E.ask(G, { kind: 'contact', who: o.id });
  }

  // Each step: title, view(G, U) giving { text, at (what to highlight), star (a star to ring), next (true when reading is enough) }, and done(G, U) for steps the player acts out.
  // enter(G) runs once when the step is first reached.
  const goHome = (G, U, why) => (U.screen ? { text: `${why} Go back to the Galaxy map.`, at: '[data-nav="map"]' } : { text: `${why} Press Sol, the ringed star.`, star: home(G).id });
  const STEPS = [
    { title: 'Welcome, Chancellor', view: () => ({ text: 'You lead the Humans, who live on a single world. In this practice game you will settle a second one, meet a neighbour and learn what credits are for. Nothing here touches a game you have saved.', next: 'Start' }) },
    { title: 'Your home world', view: (G, U) => (onMap(U, home(G)) ? { text: 'This is Sol. Its people run its factories, and together they make output. Output pays for everything a world does, so more people and more factories mean a stronger empire.', at: '#panel .facts', next: true } : goHome(G, U, 'Start with your home world.')) },
    { title: 'Five ways to spend output', view: (G, U) => (onMap(U, home(G)) ? { text: 'Ships fills the shipyard. Defence builds missile bases. Industry builds factories. Ecology cleans up pollution, then helps people grow. Research earns new technology. They always add up to 100%.', at: '#panel .sliders', next: true } : goHome(G, U, 'Next, how Sol spends its output.')) },
    { title: 'Auto manage', view: (G, U) => {
      const h = home(G);
      if (!onMap(U, h)) return goHome(G, U, 'Each world can look after itself.');
      if (h.held) return { text: 'Sol is locked, so its settings cannot change. Press Locked to unlock it.', at: '#panel [data-held]' };
      if (!h.auto) return { text: 'Auto manage is off, so you set the ratios here. Press the switch to turn it back on.', at: '#panel [data-manage]' };
      return T(G).tried ? { text: 'The split changed to match. Now press Balanced, which suits a young empire well.', at: '#panel [data-focus="balanced"]' } : { text: 'Auto manage is on, so Sol sets its own split. It keeps the planet clean and builds factories first, then follows the focus you pick. Press Research and watch the split change.', at: '#panel [data-focus="research"]' };
    }, done: G => { const h = home(G), on = h.auto && h.focus; if (on === 'research') T(G).tried = 1; return !!T(G).tried && on === 'balanced'; } },
    { title: 'Lock a world', view: (G, U) => (onMap(U, home(G)) ? { text: 'You can turn auto manage off and drag the ratios yourself. Lock stops accidental changes, which is handy on a phone. For now, leave auto manage on. Both are on the Colonies screen too.', at: '#panel [data-held]', next: true } : goHome(G, U, 'One more thing on this panel.')) },
    { title: 'Send your colony ship', view: (G, U) => {
      const f = colonyFleet(G), goal = G.stars[T(G).goal], h = home(G);
      if (!f) return { text: 'Your colony ship is gone, so there is nothing to send. Carry on, and Sol will build another.', next: true };
      if (U.screen) return goHome(G, U, 'Your ships are on the map.');
      if (U.fleet !== f.id) return onMap(U, h) ? { text: 'Two scouts and a colony ship are waiting at Sol. Press Orders to command them.', at: `#panel [data-fleet="${f.id}"]` } : goHome(G, U, 'Your ships are at Sol.');
      if (U.count[0]) return { text: 'Only the colony ship should go. Press 0 under Scout, so that the scouts stay here for now.', at: '#panel [data-none="0"]' };
      if (!U.count[1]) return { text: 'Now choose the colony ship. Press All under it.', at: '#panel [data-all="1"]' };
      return { text: `Press ${goal.name}, the ringed star. It is ${an(D.BIOMES[goal.biome].name)} world that suits Humans, with room for ${E.maxPop(G, goal, me(G))} million. Always check that a world suits your species before you send people.`, star: goal.id };
    }, done: G => settled(G) || G.fleets.some(f => f.owner === G.human && E.fleetStats(G, f).colony && f.at !== me(G).home) },
    { title: 'Send scouts to explore', view: (G, U) => {
      const h = home(G), s = G.stars[T(G).scout], f = G.fleets.find(x => x.owner === G.human && x.at === h.id && x.ships[0]);
      if (!f) return { text: 'Your scouts are already away.', next: true };
      if (U.fleet === f.id && !U.screen) return U.count[0] ? { text: `Press ${s.name}, the ringed star. Nobody has surveyed it. Scouts carry extra fuel, so they reach farther than other ships.`, star: s.id } : { text: 'Choose at least one scout. Press All under Scout.', at: '#panel [data-all="0"]' };
      return onMap(U, h) ? { text: 'The scouts are still at Sol. Press Orders again.', at: `#panel [data-fleet="${f.id}"]` } : goHome(G, U, 'The scouts are still at Sol.');
    }, done: G => G.fleets.some(f => f.owner === G.human && f.ships[0] && f.at !== me(G).home) },
    { title: 'Found your colony', view: (G, U) => {
      const f = colonyFleet(G), s = f && G.stars[f.at != null ? f.at : f.to];
      if (!f) return { text: 'You have no colony ship to settle with. Carry on, and Sol will build another.', next: true };
      if (f.at == null) return { text: `Nothing moves until you end the turn. The colony ship reaches ${s.name} in ${many(E.eta(f, s, f.speed), 'turn')}. Press End turn. If a science finishes, you will be asked what to study next.`, at: '#endTurn' };
      if (s.owner >= 0 || !E.canSettle(me(G), s)) return { text: `This ship cannot settle at ${s.name}. Choose it on the map and send it to the ringed star.`, star: T(G).goal };
      if (!U.screen && (U.fleet === f.id || onMap(U, s))) return { text: 'Your ship has arrived. Press Settle to found the colony.', at: '#panel [data-settle]' };
      return U.screen ? goHome(G, U, 'Your ship has arrived.') : { text: `Your ship has arrived. Press ${s.name}, the ringed star.`, star: s.id };
    }, done: settled },
    { title: 'Send people to help', view: (G, U) => {
      const h = home(G), to = G.stars.find(s => s.owner === G.human && s !== h);
      if (!to) return { text: 'Once you have a second world, you can send people there from Sol to help it grow.', next: true };
      if (U.mode === 'troops' && !U.screen) return { text: `Now press ${to.name}, the ringed star.`, star: to.id };
      return onMap(U, h) ? { text: 'Choose how many people to send, then press Choose target. Sol soon grows back.', at: '#panel [data-troops]' } : goHome(G, U, `${to.name} starts with only a few million people. Sol can spare some.`);
    }, done: G => G.troops.some(t => t.owner === G.human) },
    { title: 'End the turn and read the news', enter: G => { T(G).from = G.turn; }, view: (G, U) => ({ text: 'Press End turn. The news at the bottom left of the map then shows what happened, the most important first. Press an item to go there. On a phone, close the world panel to see it.', at: '#endTurn' }), done: G => G.turn > T(G).from },
    { title: 'Building ships', view: (G, U) => (onMap(U, home(G)) ? { text: 'Choose here what Sol builds, and how many. With auto manage on, ships wait until the factories are built, unless you pick the Ships focus. Sol is set to build colony ships, so you can keep settling good worlds. Every ship costs upkeep, so build only what you need.', at: '#build', next: true } : goHome(G, U, 'Next, the shipyard.')) },
    { title: 'Research', view: (G, U) => (U.screen === 'research' ? { text: 'Six sciences advance side by side, each on one project. Funding decides how your research is shared between them. No empire can discover everything, so later you will want to exchange technology with others.', at: '#screen .grid .card', next: true } : { text: 'Every colony adds to your research. Open the Research screen.', at: '[data-nav="research"]' }) },
    { title: 'Trade with a neighbour', enter: envoy, view: (G, U) => {
      const o = G.empires[T(G).friend];
      if (!o || !o.alive || E.atWar(G, G.human, o.id)) return { text: 'Trade needs a neighbour at peace with you. Open Diplomacy whenever you meet someone new.', next: true };
      const n = D.SPECIES[o.sp].name;
      if (U.screen !== 'diplomacy') return { text: `The ${n} have found you, and they brought a gift of ${GIFT} credits. Open Diplomacy.`, at: '[data-nav="diplomacy"]' };
      if (U.talk !== o.id) return { text: `Press the ${n} to talk to them.`, at: `#screen .emp[data-talk="${o.id}"]` };
      return { text: `Offer the ${n} a trade agreement. Trade is the easiest first step with anyone: it pays you both and slowly makes you friends. If they refuse, wait a few turns and ask again.`, at: '#screen [data-offer="trade"]' };
    }, done: G => T(G).friend != null && E.pact(G, G.human, T(G).friend).trade > 0 },
    { title: 'How trade pays', view: (G, U) => {
      const o = G.empires[T(G).friend], p = o && E.pact(G, G.human, o.id);
      if (!p || !p.trade) return { text: 'A trade agreement costs a little for its first turns, then pays both sides more and more for about 20 turns. War ends it.', next: true };
      const full = Math.round(p.trade * .5 * (D.SPECIES[me(G).sp].m.trade || 1));
      return { text: `You do not need to send any ships. This agreement is worth ${p.trade}. It costs a little for the first few turns, then pays more each turn until, after about 20 turns, you earn ${full} credits every turn. As your empires grow you can expand it. War ends it at once.`, at: U.screen === 'diplomacy' ? '#screen .aud .small' : null, next: true };
    } },
    { title: 'What credits are for', view: (G, U) => {
      const h = home(G), e = me(G);
      if (U.screen) return { text: 'Credits are your savings, shown as Treasury at the top. The small number beside it is what trade and tax add each turn. Credits buy extra output on any world, so let us spend some. Go back to the Galaxy map.', at: '[data-nav="map"]' };
      if (!onMap(U, h)) return goHome(G, U, 'Credits buy extra output.');
      if (e.treasury < 25) return { text: 'When you have at least 25 credits, buttons appear under Shipyard that turn them into extra output for that world.', next: true };
      return { text: 'Press +25. Those credits become extra output here next turn, split the same way as the rest. This helps most on a young colony that makes little by itself.', at: '#panel [data-rush="25"]' };
    }, done: G => G.stars.some(s => s.owner === G.human && s.boost > 0) },
    { title: 'Tax and your colonies', view: (G, U) => (U.screen === 'colonies' ? { text: 'All your worlds are listed here. Tax turns part of every world\'s output into credits: 100 output becomes 60 credits, so tax only when you want to move wealth to where it is needed. Output that a world cannot use also becomes credits, at half value.', at: '#screen .head .seg', next: true } : { text: 'Trade is one source of credits. Tax is the other. Open Colonies.', at: '[data-nav="colonies"]' }) },
    { title: 'When an enemy approaches', view: () => ({ text: 'A red warning on the map names the world in danger and how many turns you have. Press it, then Focus on defence, and that world builds missile bases. Bring your warships there too.', next: true }) },
    { title: 'Battles and invasions', view: () => ({ text: 'When fleets meet, you can command the battle yourself, let it play out, or retreat. To take an enemy world, defeat what guards it, then send more people than live there.', next: true }) },
    { title: 'How to win', view: () => ({ text: 'Conquer everyone, or be elected. Once most stars are settled a council meets every 25 turns, and two thirds of the vote makes you ruler of the galaxy. Votes follow population, so settle widely and keep your friends.', next: 'Finish' }) }
  ];
  const an = w => (/^[AEIOU]/i.test(w) ? 'an ' : 'a ') + w.toLowerCase();
  H.tutorial = { GAME, STEPS, setup };
})(globalThis.H);
