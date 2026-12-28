/* Starmoot: the encyclopedia. Entries, search, the tech tree, and the page that shows them.
   Names and figures come from data.js where they can. Rules that live in engine.js, ai.js and tactics.js are described
   here in words, so when one of those changes, change its entry too. `node tools/check-encyclopedia.js` finds gaps and dead links.
   In an entry, [c:output|output] links to another entry. Any button with data-wiki="c:output" opens it from elsewhere. */
(function (H) {
  const D = H.data, E = H.engine;
  const { BIOMES, BIOME_IDS, GRADES, MINERALS, FIELDS, FIELD_IDS, SPECIES, PERSONALITIES, OBJECTIVES, HULLS, ARMOR, WEAPONS, SPECIALS, TECH, GALAXIES, DIFFICULTY } = D;
  const techs = Object.values(TECH);
  const low = s => s.charAt(0).toLowerCase() + s.slice(1);
  const pct = v => Math.round(v * 100) + '%';
  const signed = v => (v > 0 ? '+' : '−') + Math.abs(v);
  const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  const table = (head, rows) => `<div class="scroll"><table><thead><tr>${head.map((h, i) => `<th class="${i ? 'r' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td class="${i ? 'r' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const ul = a => `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
  const damage = w => (w.min === w.max ? w.min : `${w.min} to ${w.max}`) + (w.shots ? ` × ${w.shots}` : '');
  const baseCost = id => E.techCost({ empires: [] }, null, id);

  const CATS = {
    c: { name: 'Concepts', about: 'How turns, colonies, credits, research and war work' },
    tech: { name: 'Technologies', about: 'Every discovery, what it does and when it helps' },
    tree: { name: 'Tech tree', about: 'How each science builds from level 1 to level 8' },
    sp: { name: 'Species', about: 'Strengths, flaws, home worlds and how to play each one' },
    dip: { name: 'Diplomacy', about: 'Relations, treaties, trade, spies and the council' },
    w: { name: 'Worlds', about: 'Planet types, minerals and who can live where' },
    ship: { name: 'Ships', about: 'Hulls, weapons, modules and good designs' }
  };
  const ALL = {}; // id: { id, cat, group, title, sum, body, see, words }
  const add = (cat, group, key, title, sum, body, see, words) => { const id = cat + ':' + key; ALL[id] = { id, cat, group, title, sum, body, see: see || [], words: words || '' }; };

  // ---------- Concepts ----------
  let g = 'The basics';
  add('c', g, 'start', 'Your first turns', 'What to do when a game begins', `
    <p>You begin with one world, two scouts and a colony ship. Three things matter early: find good worlds, settle them, and build factories.</p>
    ${ul(['Send the scouts to different stars. A star has to be visited before you can see its planet.', 'Send the colony ship to a nearby world that is [w:suit|ideal or good] for your species. Two such worlds are always close to your home.', 'Leave [c:auto|auto manage] on at home. It builds factories first, which is what a young empire needs.', 'After you settle, [c:people|send people] from home so that the new colony grows quickly.', 'When you meet a neighbour, offer [dip:trade|trade]. It pays you and improves relations.'])}
    <p>Rivals do not start wars in the first 25 turns. Have some warships and [c:defence|missile bases] before then.</p>`, ['c:settle', 'c:output', 'c:win'], 'begin beginner help tips opening');
  add('c', g, 'win', 'How to win', 'Conquest, or election by the council', `
    <p>There are two ways to rule the galaxy.</p>
    ${ul(['<b>Conquest.</b> Be the last empire with a world of its own.', '<b>Election.</b> Win two thirds of the vote in the [dip:council|galactic council]. Votes follow population, so large and well-liked empires win elections.'])}
    <p>You lose when your last world falls, or when you accept another ruler elected by the council. You may refuse, but then every empire goes to war with you.</p>`, ['dip:council', 'c:invade', 'c:people'], 'victory defeat lose conquer');
  add('c', g, 'turn', 'What happens in a turn', 'The order in which things are settled', `
    <p>You give orders in any order you like. When you end the turn, everything happens in this sequence:</p>
    <ol><li>Rival empires give their orders.</li><li>Every colony produces. Ships, factories, research and spies all advance.</li><li>Fleets and transports move.</li><li>Fleets at war fight wherever they meet.</li><li>Winning fleets bombard the planet below, then soldiers land.</li><li>Relations shift, events happen, and envoys bring offers.</li></ol>
    <p>Because battles come before landings, a fleet and an invasion can arrive on the same turn. Orders given this turn can be taken back until you end it.</p>`, ['c:battle', 'c:invade', 'c:events'], 'end turn order sequence');
  add('c', g, 'setup', 'Galaxy size and difficulty', 'What the choices on the start screen change', `
    ${table(['Galaxy', 'Stars', 'Rivals'], Object.values(GALAXIES).map(x => [x.name, x.stars, `${x.rivals[0]} to ${x.rivals[x.rivals.length - 1]}`]))}
    ${table(['Difficulty', 'Rival output'], Object.values(DIFFICULTY).map(x => [x.name, x.mult === 1 ? 'Same as yours' : signed(Math.round((x.mult - 1) * 100)) + '%']))}
    <p>On higher difficulty, rivals also build larger fleets and are quicker to declare war. They follow the same rules as you in everything else.</p>`, ['c:start'], 'small medium large huge relaxed standard fierce easy hard');
  add('c', g, 'save', 'Saving your game', 'Where your game is kept', `
    <p>The game saves itself every turn on the device you play on. To keep a copy, or to move a game to another device, open the menu and choose <b>Save to a file</b>. On the other device, choose <b>Load a save</b>.</p>
    <p>There is one game at a time. Starting a new one replaces it, so save to a file first if you want to come back.</p>`, [], 'load file backup export');

  g = 'Colonies';
  add('c', g, 'output', 'Output', 'What a world has to spend each turn', `
    <p>Output pays for everything a colony does. It has two sources:</p>
    ${ul(['<b>People.</b> Every 2 million people make 1 output.', '<b>Factories.</b> Every factory with workers makes 1 output. At first each million people can run 2 factories, and [tech:ctrl3|better foremen] raise that.'])}
    <p>[c:upkeep|Upkeep], [dip:spies|spies] and [c:tax|tax] are taken off first. What is left is shared between the [c:ratios|five ratios].</p>
    <p>Factories without workers make nothing, so a growing empire needs people and factories together.</p>`, ['c:ratios', 'c:factories', 'c:people', 'c:minerals'], 'production points pp income');
  add('c', g, 'ratios', 'The five ratios', 'Ships, defence, industry, ecology and research', `
    <p>Each colony splits its output five ways. The five always add up to 100%.</p>
    ${ul(['<b>Ships</b> pays for the design chosen in the shipyard.', '<b>Defence</b> raises the planetary shield, then builds [c:defence|missile bases].', '<b>Industry</b> builds [c:factories|factories].', '<b>Ecology</b> cleans up [c:pollution|pollution], then [c:terraform|terraforms], then brings new settlers.', '<b>Research</b> adds to the [c:research|science] of the whole empire.'])}
    <p>Drag a handle to change a ratio. Tap a percentage to pin it, so that it stays put while you move the others. Money a colony cannot use, such as industry when the factories are full, goes to the [c:treasury|treasury] at half value.</p>`, ['c:auto', 'c:output'], 'sliders split percent ecology industry');
  add('c', g, 'auto', 'Auto manage, focus and lock', 'Let a colony set its own ratios', `
    <p>With auto manage on, a colony works through a fixed order: a clean planet, then terraforming, then factories until they are full. The rest goes to the focus you choose.</p>
    ${table(['Focus', 'Where the rest goes'], [['Balanced', 'Research, ships, some defence'], ['Growth', 'More terraforming and settlers'], ['Research', 'Research'], ['Ships', 'The shipyard, at once'], ['Defence', 'Shield and up to 20 bases, at once']])}
    <p>Some research always continues. Ships and Defence do not wait for the factories, because they are for emergencies.</p>
    <p><b>Lock</b> stops accidental changes to a colony. A locked colony still raises ecology when it has to, to keep the planet clean.</p>`, ['c:ratios', 'c:factories'], 'automatic governor held settings');
  add('c', g, 'people', 'Population', 'How worlds fill up, and moving people', `
    <p>People work, pay for everything, defend their world and count as votes in the [dip:council|council].</p>
    <p>A colony grows fastest when it is half full, and slows as it nears its limit. The limit depends on the size of the planet, how well it [w:suit|suits] your species, [c:terraform|terraforming] and [c:pollution|pollution].</p>
    <p>To fill a new world quickly, open a crowded one, use <b>Send people</b> and choose the target. Up to half can leave at once. Taking a third of a full world does little harm, because it soon grows back.</p>`, ['w:suit', 'c:settle', 'tech:clone1'], 'growth colonists million transport settlers');
  add('c', g, 'factories', 'Factories', 'The engine of a rich empire', `
    <p>A factory costs 10 output, less with [tech:fac8|better construction], and with a worker it returns 1 output every turn. Few investments pay back faster.</p>
    <p>A world can hold as many factories as its largest population could run. Each step of [tech:ctrl3|factory automation] raises that number at once, so return to industry after you discover one.</p>
    <p>Poor [c:minerals|minerals] make factories dearer, and rich ones make them cheaper. All of them cause [c:pollution|pollution].</p>`, ['tech:ctrl3', 'tech:fac8', 'c:pollution'], 'industry robots automation');
  add('c', g, 'pollution', 'Pollution', 'What dirty industry costs you', `
    <p>Working factories pollute. At the start of the game, keeping a world clean takes about a third of what its factories make.</p>
    <p>Pollution that is not cleaned up stays, and shrinks the number of people the planet can hold, by up to 60% of its size. It returns to normal once you clean it.</p>
    <p>Two lines of technology help. Construction makes [tech:was8|factories cleaner], and life sciences makes [tech:eco3|cleaning cheaper]. The [sp:karnoth|Karnoth] do not mind pollution and never pay for it.</p>`, ['tech:was8', 'tech:eco3', 'c:terraform'], 'waste ecology clean dirty');
  add('c', g, 'terraform', 'Terraforming', 'Making room for more people', `
    <p>Once you know a [tech:ter1|terraforming technology], ecology that is not needed for cleaning makes the planet larger. Each million of extra room costs 5 output, up to the limit your technology allows.</p>
    <p>The bonus is the same on every world, so it matters most on small and harsh ones. [tech:soil|Living soils] and [tech:gaia|Worldshaping] raise the limit as well, at once and for free.</p>`, ['tech:ter1', 'c:people'], 'ecology room capacity');
  add('c', g, 'minerals', 'Minerals', 'Why some worlds build faster', `
    <p>Minerals change what a colony gets for its spending on ships, defence and industry. They do not affect ecology or research.</p>
    ${table(['Minerals', 'Building'], Object.values(MINERALS).map(m => [m.name, pct(m.mult)]))}
    <p>Give rich worlds the Ships focus, and let poor worlds do research. Miners sometimes strike a new lode and make a world rich.</p>`, ['c:ratios', 'c:shipyard'], 'rich poor ultra ore');
  add('c', g, 'shipyard', 'Shipyards and rally points', 'Building ships and gathering them', `
    <p>Every colony has a shipyard. Choose a design and a number, and it builds as fast as its Ships ratio allows. Progress is kept if you pause.</p>
    <p>Set a <b>rally point</b> to gather new ships in one place. Choose a star and press <b>Send all new ships here</b>. A single world can have its own destination, or keep its ships at home. Colony ships always wait for your orders.</p>
    <p>With no design chosen, ship spending goes to the treasury at half value.</p>`, ['ship:design', 'c:upkeep', 'c:range'], 'build quota rally gather');
  add('c', g, 'defence', 'Missile bases and planetary shields', 'How worlds defend themselves', `
    <p>Defence spending first raises the best [tech:psh1|planetary shield] you know, then builds missile bases at 60 output each.</p>
    <p>Bases fire three of your newest missiles every round, never run out, and act before ships. Your armour, targeting and jamming technology improves all of them at once, with nothing to rebuild.</p>
    <p>A world with working bases cannot be bombarded, and invaders lose 6% of their soldiers to each base. The planetary shield weakens every hit on the bases and on the people below. Each base costs 2 output a turn in [c:upkeep|upkeep].</p>`, ['c:invade', 'c:bombard', 'c:warnings'], 'bases shield orbital defend');

  g = 'Credits';
  add('c', g, 'treasury', 'Treasury and credits', 'Savings you can spend anywhere', `
    <p>Credits are the savings of your empire. They come from [dip:trade|trade], [c:tax|tax], spending that a colony could not use, and tribute.</p>
    <p>Spend them with the <b>Boost output</b> buttons under a colony's shipyard. One credit becomes one extra output, split by that colony's ratios. In one turn a boost can at most double a colony, and the rest waits for the next.</p>
    <p>Credits do the most good on young colonies, or on a world under threat. They also make fine [dip:gifts|gifts].</p>`, ['dip:trade', 'c:tax'], 'money gold cash boost rush');
  add('c', g, 'tax', 'Tax', 'Turning output into credits', `
    <p>You set one tax rate for the whole empire on the Colonies screen. Each 100 output taxed becomes 60 credits.</p>
    <p>You lose some on the way, so tax only when you want to move wealth: from old, full worlds to new ones, or to a front line.</p>`, ['c:treasury'], 'money rate');
  add('c', g, 'upkeep', 'Upkeep', 'What a standing fleet costs', `
    <p>Each turn, ships cost 2% of their price and each missile base costs 2 output. Every colony pays its share before it spends anything else. Upkeep is shown at the top of the screen on a computer, and on the Colonies screen.</p>
    <p>Under 20% is comfortable. If it climbs much higher, scrap old ships: choose them in orbit and press <b>Scrap the selected ships</b>.</p>`, ['c:output', 'c:shipyard'], 'maintenance cost scrap');

  g = 'Exploring and settling';
  add('c', g, 'range', 'Range and speed', 'How far and how fast ships travel', `
    <p>Ships can fly to any star within range of one of your colonies, or of an [dip:alliance|ally's]. Range starts at 3 parsecs and grows with [tech:rng4|fuel technology]. Reserve fuel pods add 3 more, if every ship in the fleet has them.</p>
    <p>Speed depends on the engine built into each ship, and a fleet moves as fast as its slowest ship. A better engine only helps ships you build after adding it to a design, while better fuel helps every ship at once.</p>
    <p>Ships in flight cannot turn back until you have the [tech:relay|Hyperspace relay].</p>`, ['tech:rng4', 'tech:eng3', 'c:scan'], 'distance parsec fuel travel engine');
  add('c', g, 'scan', 'Scanners', 'Seeing fleets before they arrive', `
    <p>You see foreign fleets near your colonies and near your own ships. Colonies see 3 parsecs at first, and [tech:scan5|scanner technology] reaches farther.</p>
    <p>More warning means more turns to build bases and bring ships home. A lone scout parked near a border also works as a lookout.</p>`, ['c:warnings', 'tech:scan5'], 'radar detect vision see');
  add('c', g, 'settle', 'Settling worlds', 'Founding a colony', `
    <p>Send a ship with a Colony module to a free world and press <b>Settle</b>. The ship is used up and the colony starts with up to 3 million people.</p>
    <p>The planet has to be one your species can live on. [w:suit|Hostile] worlds need a technology from life sciences first. The world's panel tells you which.</p>
    <p>More worlds mean more people, output and votes. A harsh world is still worth having if it has rich minerals, [c:archives|ancient archives] or a good position for extending your range.</p>`, ['w:suit', 'tech:env1', 'c:people'], 'colony ship colonise colonize found');
  add('c', g, 'archives', 'Archives and ruins', 'Worlds with a secret', `
    <p><b>Ancient archives</b> double all research done on that world, for as long as you hold it. Use the Research focus there.</p>
    <p><b>Ruins</b> teach a technology to the first empire that settles the world. It is drawn at random from the projects open to you.</p>
    <p>A visiting ship reveals both.</p>`, ['c:research', 'c:settle'], 'artifact relic ancient');
  add('c', g, 'mootkeeper', 'Starmoot and the Mootkeeper', 'The guarded world at the heart of the galaxy', `
    <p>Near the middle of every galaxy lies Starmoot, a huge and gentle world with very rich minerals and ancient archives. The Mootkeeper guards it, and nobody may settle while it lives.</p>
    <p>It is one very large ship with a hull of 2,600 and a shield of 3. It mends itself between battles, so it has to fall in a single fight. Its guns grow stronger as the years pass.</p>
    <p>Whoever destroys it learns two advanced technologies. After that anyone can settle Starmoot, so bring a colony ship along.</p>`, ['c:battle', 'c:archives'], 'cradle warden guardian orion monster');
  add('c', g, 'events', 'Events', 'Luck, good and bad', `
    <p>From turn 15, something unexpected now and then happens to a world somewhere in the galaxy. It can be yours or a rival's.</p>
    ${ul(['Miners strike a rich lode.', 'The seas bloom and the planet can hold more people.', 'An alien derelict teaches you a technology.', 'Prospectors donate credits.', 'A plague kills a third of the population.', 'A stellar flare ruins a quarter of the factories.'])}`, ['c:minerals'], 'random plague flare derelict');

  g = 'Research';
  add('c', g, 'research', 'How research works', 'Six sciences, one project each', `
    <p>Research from all your colonies goes into one pool. The funding sliders on the Research screen share it between [tree:cyb|six sciences], and each works on one project at a time.</p>
    <p>Your species is better at some sciences than others. The Research screen shows its bonus beside each level.</p>
    <p>When you finish a project you choose the next. You may switch at any time, but you lose 30% of the progress.</p>
    <p>A project costs 10% less for each empire you have met that already knows it, up to 30%. It pays to know your neighbours.</p>`, ['c:breakthrough', 'c:partial', 'tree:cyb'], 'science projects funding cost');
  add('c', g, 'breakthrough', 'Breakthroughs', 'Why the last step is uncertain', `
    <p>Reaching the full cost does not finish a project. It gives you a chance each turn: 15% at first, rising with every bit of research you add.</p>
    <p>If a science you need is stuck, raise its funding. When the breakthrough comes, half of what you overspent carries over to the next project.</p>`, ['c:research'], 'chance luck percent');
  add('c', g, 'partial', 'Nobody finds everything', 'Why your tree differs from game to game', `
    <p>Each new game hides part of the tree from every empire. For most species about two thirds of all technologies can be researched. The [sp:ombrel|Ombrel] find more and the [sp:axiom|Axiom] fewer.</p>
    <p>What your scholars miss, others may know. You can [dip:exchange|exchange] for it, [dip:spies|steal] it, [c:invade|capture] it with a world, or find it in [c:archives|ruins].</p>
    <p>Any technology at a new level opens the next level of that science, even one you did not research yourself. One well-chosen trade can move a science forward by years.</p>`, ['dip:exchange', 'dip:spies', 'c:invade'], 'random hidden missing tree');
  add('c', g, 'mini', 'Smaller parts over time', 'Why old weapons stay useful', `
    <p>As a science advances, the parts it already gave you shrink. A weapon takes 16% less space for each level your weaponry is above it, down to a third of its first size. Shields, armour, engines and targeting shrink too, down to half.</p>
    <p>So a design made years ago wastes space. Every ten turns or so, open the Ships screen, press the kind of ship you want and add the new version.</p>`, ['ship:design', 'c:research'], 'miniaturization space shrink');

  g = 'War';
  add('c', g, 'battle', 'How battles work', 'What happens when enemies meet', `
    <p>When fleets at war are at the same star, they fight. You choose to take command, let it play out, or retreat.</p>
    <p>All ships of one design fight together as a stack. The stack with the best targeting and engines acts first. Missiles can fire from the start. In an automatic battle, beams come into reach in round 3, or round 2 if any ship has speed 5 or more, and bombs a round later.</p>
    <p>If neither side has won when time runs out, the attacker withdraws. The losing fleet flies to its nearest colony.</p>`, ['c:hit', 'c:command', 'c:retreat'], 'combat fight automatic round stack initiative');
  add('c', g, 'hit', 'Hits, shields and damage', 'The arithmetic of a shot', `
    <p>The chance to hit starts at 50%. Each point of attack above the target's defence adds 10%, and each point below takes 10% away. It never goes under 5% or over 95%.</p>
    ${ul(['Missiles get 20% extra, but jamming adds to the defence against them.', 'Bombs hit planets 90% of the time.', 'Shields take a fixed amount off <b>every hit</b>. A shield of 5 stops a 4 damage laser completely, and barely slows a 40 damage beam.', 'What gets through wears down the hull. When a hull is gone, a ship is gone.'])}
    <p>Against strong shields, a few heavy weapons beat many light ones.</p>`, ['ship:weapons', 'ship:systems', 'c:battle'], 'attack defence accuracy chance shield absorb');
  add('c', g, 'command', 'Commanding a battle', 'Fighting on the 3D grid', `
    <p>The field is 14 cells long, 9 wide and 3 altitudes high. Stacks move and fire one at a time, and a battle lasts up to 20 rounds.</p>
    ${ul(['<b>Beams</b> reach 6 cells, lose 3% accuracy for each cell of distance after the first, and are blocked by asteroids.', '<b>Missiles</b> reach the whole field and fly around asteroids, but ammunition is limited.', '<b>Bombs</b> need you right beside the planet.', '<b>From behind</b>, you hit 10% more often and shields count half. Watch which way your ships face.', '<b>A stack that holds its fire</b> dodges, and is 15% harder to hit until its next turn.'])}
    <p>Fast ships move farther, so they choose the range and reach the rear.</p>`, ['c:hit', 'c:retreat', 'ship:weapons'], 'tactical grid altitude asteroid cover rear behind evade');
  add('c', g, 'retreat', 'Retreating', 'Leaving a battle you cannot win', `
    <p>You can retreat before a battle at no cost. In the middle of a commanded battle, every armed enemy takes a parting shot at you.</p>
    <p>In automatic battles your fleet withdraws when its strength falls below 30% of the enemy's. You can turn this off in the menu. Defenders with working missile bases stay and fight.</p>`, ['c:battle'], 'withdraw flee escape');
  add('c', g, 'bombard', 'Bombardment', 'Attacking a planet from orbit', `
    <p>When a world's missile bases are gone, your fleet bombards it every turn, killing people and wrecking factories. Bombs do this well. Other weapons do about an eighth as much.</p>
    <p>If you mean to take the world, press <b>Hold fire</b> so that there is something left to take. Wiping out a colony makes every other empire think less of you.</p>`, ['c:invade', 'ship:weapons'], 'bomb orbit siege hold fire');
  add('c', g, 'invade', 'Invading a world', 'Taking a colony with soldiers', `
    <p>First win control of the space above it. Then choose one of your worlds, use <b>Send people</b>, and pick the enemy world.</p>
    ${ul(['Every million people you send is a million soldiers. Everyone living there fights back.', 'Defenders have a small advantage. To be safe, send at least a third more than live there.', 'Infantry technology and [cat:sp|species] make a great difference, and count for attackers and defenders alike.', 'Missile bases and guarding fleets shoot down transports. Your own fleet in orbit halves those losses.'])}
    <p>You keep three quarters of the factories, and capture up to two technologies that you did not know.</p>`, ['c:people', 'tech:grd1', 'c:bombard'], 'invasion ground troops soldiers infantry capture conquer');
  add('c', g, 'warnings', 'Warnings', 'Reading the red alerts', `
    <p>A red warning names one of your worlds that an enemy is flying towards, how strong they are and how soon they arrive. It only knows what your [c:scan|scanners] can see.</p>
    ${ul(['Press the warning to go there, then <b>Focus on defence</b>.', 'Boost the world with credits. One turn can be enough for several bases.', 'Bring home any fleet that can arrive in time.'])}`, ['c:defence', 'c:scan'], 'alert attack danger incoming');

  // ---------- Diplomacy ----------
  g = 'Getting along';
  add('dip', g, 'contact', 'First contact', 'Meeting another empire', `
    <p>Two empires meet when their colonies are close enough together, a little beyond the reach of whoever has the longer range. Until then you cannot talk, trade or fight.</p>
    <p>First impressions last. They depend on both species, on the other leader's [dip:personality|character], and on old grudges between species. The [sp:human|Humans] and [sp:snorrin|Snorrin] are easy to like. The [sp:axiom|Axiom] and [sp:nulth|Nulth] are not.</p>`, ['dip:relations', 'c:range'], 'meet first impression');
  add('dip', g, 'relations', 'Relations', 'What others think of you', `
    <p>Relations run from Hateful through Neutral to Devoted. They drift a little each turn towards a natural level, set by the first impression and by how you stand now:</p>
    ${table(['Standing', 'Pull'], [['Alliance', '+40'], ['Trade', 'up to +25'], ['Non-aggression pact', '+15'], ['A shared enemy', '+15'], ['War', '−45']])}
    <p>Gifts and good deals raise relations at once, but the effect fades. Treaties and trade keep them high. Breaking your word, getting caught spying and wiping out colonies all do harm.</p>`, ['dip:trade', 'dip:gifts', 'dip:war'], 'mood friendly hostile devoted neutral warm cool');
  add('dip', g, 'personality', 'Leaders and their characters', 'Six characters and five goals', `
    <p>Every rival leader has a character and a goal. You see both on the Diplomacy screen, for example “Wary technologist”.</p>
    <h3>Characters</h3><dl>${Object.entries({ honorable: 'Keeps promises, and thinks well of others. Will not break a pact, and does not spy in peace.', ruthless: 'Looks for weakness. May break a pact when it suits them.', erratic: 'Hard to predict. The most likely to break a pact without a reason.', aggressive: 'Builds large fleets and wants war. Keep strong borders.', peaceful: 'Slow to anger and glad to trade. A good first ally.', wary: 'Starts out distrustful. Be patient, and trade first.' }).map(([k, t]) => `<dt>${PERSONALITIES[k].name}</dt><dd>${t}</dd>`).join('')}</dl>
    <h3>Goals</h3><dl>${Object.entries({ expansionist: 'Studies life sciences and propulsion, and settles quickly.', technologist: 'Puts research first. Worth trading technology with.', industrialist: 'Studies construction and cybernetics. Grows rich.', militarist: 'Studies weapons, shields and armour, and starts wars more readily.', diplomat: 'Agrees more easily to every kind of treaty.' }).map(([k, t]) => `<dt>${OBJECTIVES[k].name}</dt><dd>${t}</dd>`).join('')}</dl>`, ['dip:relations', 'dip:pact'], Object.values(PERSONALITIES).concat(Object.values(OBJECTIVES)).map(x => x.name).join(' ') + ' personality objective');
  g = 'Agreements';
  add('dip', g, 'trade', 'Trade', 'Income for both sides', `
    <p>A trade agreement costs a little for its first four turns, then pays more each turn until it reaches full value after about 20. At full value you earn half its size in credits every turn. [sp:human|Humans] earn half as much again.</p>
    <p>Its size can be up to a quarter of the output of the smaller empire. As you both grow, open the talks again and expand it.</p>
    <p>Trade also improves relations steadily, so make it your first offer to almost everyone. War ends it.</p>`, ['c:treasury', 'dip:relations'], 'credits income merchant agreement');
  add('dip', g, 'exchange', 'Exchanging technology', 'Learning what your scholars missed', `
    <p>You can offer one technology for another. Others judge by cost and by how much they need it, and they want slightly the better half of the deal. The more they like you, the less they ask.</p>
    <p>Neither side loses what it gives. Before you hand over a weapon, consider where it may be pointed next.</p>`, ['c:partial', 'dip:gifts'], 'swap trade tech');
  add('dip', g, 'pact', 'Non-aggression pact', 'A promise not to attack', `
    <p>A pact makes war much less likely and slowly improves relations. Leaders accept when relations are a little better than neutral, and more readily if you are stronger or if they are busy with another war.</p>
    <p>Trade for a while first, then ask. If you ask again within three turns of a refusal, they are harder to persuade.</p>`, ['dip:trade', 'dip:alliance'], 'nap peace treaty');
  add('dip', g, 'alliance', 'Alliance', 'Friends in war and in council', `
    <p>An alliance needs a pact first, and relations that are well into Friendly. It brings a great deal:</p>
    ${ul(['Computer empires never declare war on an ally.', 'Your ships can use your ally\'s colonies to extend their [c:range|range].', 'Allies often join when someone attacks you.', 'They favour you strongly in the [dip:council|council].'])}
    <p>Your ally will call on you as well. Refusing damages relations.</p>`, ['dip:pact', 'dip:council', 'dip:joint'], 'ally allies treaty');
  add('dip', g, 'joint', 'Asking others to join a war', 'Bringing a friend into the fight', `
    <p>You can ask an empire to attack someone you have both met. They agree more easily if they like you, are your ally, or already dislike the target. They never attack their own allies.</p>
    <p>Fighting the same enemy brings you closer.</p>`, ['dip:alliance', 'dip:war'], 'joint war attack join');
  g = 'Pressure';
  add('dip', g, 'gifts', 'Gifts', 'Buying goodwill', `
    <p>Credits and technologies both improve relations at once. The more advanced the technology, the larger the effect. Credits count for less as the game goes on.</p>
    <p>Goodwill fades slowly, so use a gift to reach something that lasts, such as a pact or an alliance, or to win a vote just before the council meets.</p>`, ['dip:relations', 'dip:council'], 'give bribe credits');
  add('dip', g, 'demand', 'Demanding tribute', 'Taking credits by threat', `
    <p>An empire gives in only if you are more than twice as strong. You receive about half its treasury. Accepted or not, relations suffer.</p>
    <p>Strong rivals may demand the same of you. You can refuse, but they will like you less.</p>`, ['dip:relations'], 'threaten tribute extort');
  add('dip', g, 'war', 'War and peace', 'Starting wars and ending them', `
    <p>You can declare war at any time. It damages relations with your target and ends trade. If you had a treaty, everyone else who knows you trusts you less, so cancel treaties first.</p>
    <p>Cancelling an alliance leaves a pact in place, and cancelling a pact leaves no treaty.</p>
    <p>Rivals start wars when they dislike you, when they are much stronger, and more often as the game goes on. Good relations and a respectable fleet prevent most of them.</p>
    <p>For peace, be stronger than your enemy or be patient. The longer a war lasts, the more willing they are, above all if they are fighting someone else too.</p>`, ['dip:relations', 'c:battle', 'c:invade'], 'declare peace break treaty cancel');
  add('dip', g, 'spies', 'Spies', 'Stealing secrets and causing trouble', `
    <p>Open talks with an empire to send spies. Choose a mission and spend 1, 3 or 6% of your output on it.</p>
    ${ul(['<b>Steal technology</b> brings you something they know and you do not, even if your own scholars could never find it.', '<b>Sabotage</b> destroys up to a third of the factories on one world, and up to two missile bases.'])}
    <p>One mission in three is traced back to you, and that hurts relations. Sabotage hurts more. The [sp:nulth|Nulth] are the best spies and the hardest to spy on. [tech:sec1|Quantum ciphers] protect your own secrets.</p>`, ['c:partial', 'tech:spy1', 'tech:sec1'], 'spy espionage steal sabotage caught');
  g = 'The council';
  add('dip', g, 'council', 'The galactic council', 'Winning by election', `
    <p>From turn 60, once more than half of all stars are settled, the council meets every 25 turns. The two empires with the most votes are the candidates.</p>
    ${ul(['Each empire has one vote for every 25 million people, and always at least one.', 'Two thirds of all votes wins.', 'Candidates vote for themselves. Others choose the candidate they like better, or abstain if they like neither.', 'Voting for someone improves relations with them. When you are not a candidate, use your vote well.'])}
    <p>If another empire is elected you can accept and end the game, or refuse and fight everyone. To be elected, grow large and stay on good terms with the empires that are not candidates.</p>`, ['c:win', 'c:people', 'dip:alliance'], 'vote votes election elected two thirds');

  // ---------- Technologies ----------
  // Lines of related technologies: the rows of the tech tree
  const LINES = {
    comp: ['cyb', 'Targeting', 'Raises the attack of ships, so that they hit more often and act sooner in battle. Only the best level counts. Missile bases gain at once, and ships gain it when you add a new design.'],
    controls: ['cyb', 'Factory automation', 'Lets the same people run more factories, which is the surest way to a richer empire. Raise your industry after you learn one, because every world now has room for more factories.'],
    scan: ['cyb', 'Scanners', 'Shows foreign fleets farther from your colonies, which gives you more turns to prepare. It works at once, everywhere.'],
    ecm: ['cyb', 'Missile jamming', 'Makes incoming missiles miss. It does nothing against beams, so add it when your rivals favour missiles or when you attack worlds with many bases.'],
    spy: ['cyb', 'Spies and secrets', 'Helps your spies, or guards against those of others. It works at once, everywhere.'],
    armor: ['con', 'Armour', 'Makes hulls stronger. Missile bases gain at once, and ships gain it when you add a new design.'],
    factory: ['con', 'Cheaper factories', 'Makes each new factory cost less. Best learned early, before most of your factories are built.'],
    waste: ['con', 'Cleaner industry', 'Cuts the pollution of every factory, which frees output for other things. It works at once, everywhere. The Karnoth have no use for it.'],
    garm: ['con', 'Infantry armour', 'Makes soldiers better, in attack and in defence. It adds to infantry weapons and personal shields.'],
    shield: ['fld', 'Ship shields', 'Takes a fixed amount off every hit, so it is strongest against many small weapons. Missile bases gain at once, and ships gain it when you add a new design.'],
    pshield: ['fld', 'Planetary shields', 'Protects a colony, its missile bases and its people from orbit. Each colony has to pay for it once, from its defence ratio.'],
    gshd: ['fld', 'Infantry shields', 'Makes soldiers better, in attack and in defence. It adds to infantry armour and weapons.'],
    env: ['lif', 'Hostile worlds', 'Lets your people live on worlds that would otherwise kill them. Each step also covers the easier ones.'],
    terra: ['lif', 'Terraforming', 'Raises how far a planet can be improved. Colonies pay for the work from their ecology ratio, 5 output for each million of new room.'],
    soil: ['lif', 'Richer worlds', 'Raises the population limit of every world by a share of its size. It works at once and costs nothing, so large worlds gain the most.'],
    eco: ['lif', 'Cleaning up', 'Makes ecology spending clean more pollution. It works at once, everywhere, and matters less if your factories are already clean.'],
    clone: ['lif', 'Settlers', 'Makes ecology spending bring new people for less. It fills young colonies quickly.'],
    range: ['pro', 'Range', 'Lets every ship fly farther from your colonies, including ships you already have. It opens new worlds to settle, and brings you into contact with more empires.'],
    engine: ['pro', 'Engines', 'Makes ships faster and a little harder to hit. Ships gain it when you add a new design. Transports always use the best.'],
    beam: ['wea', 'Beams', 'Beams never run out, and can fire at any ship or base in reach. Ships carry it when you add a new design.'],
    missile: ['wea', 'Missiles', 'Missiles strike from far away and hit more often, but ships carry only a few volleys. Missile bases use the newest kind at once.'],
    bomb: ['wea', 'Bombs', 'Bombs hit only planets. They break missile bases and are by far the best way to bombard.'],
    gun: ['wea', 'Infantry weapons', 'Makes soldiers better, in attack and in defence. It adds to infantry armour and personal shields.'],
    modCon: ['con', 'Ship modules', ''], modFld: ['fld', 'Ship modules', ''], modPro: ['pro', 'Special drives', '']
  };
  const MODULE = 'A module for ships. A design holds up to two, chosen on the Ships screen.';
  const LINEOF = { security: 'spy', atmo: 'env', relay: 'modPro' };
  function lineOf(t) {
    const k = Object.keys(t.fx)[0];
    if (k === 'weapon') return WEAPONS[t.fx.weapon].type;
    if (k === 'special') return { con: 'modCon', fld: 'modFld', pro: 'modPro' }[t.f];
    return LINEOF[k] || k;
  }
  const HOW = { relay: 'Every fleet you have can be sent somewhere new while it is still in flight. Without it, an order cannot be changed once the turn has ended.',
    atmo: 'Worlds that were hostile to your species now count as harsh. They hold more people, and need no other technology to settle.' };
  const STORY = {
    comp1: 'It does not aim better than a good gunner. It aims just as well ten thousand times a second.', scan5: 'An ear pressed against the dark, listening for engines.', ctrl3: 'They never sleep, never argue, and only sometimes file complaints.',
    ecm1: 'A missile is only as clever as what it believes.', comp3: 'It predicts where a ship will be, and is embarrassed when it is wrong.', spy1: 'The walls had ears already. Now the ears have batteries.', scan7: 'It hears the echo before the sound.',
    ctrl4: 'A thousand small machines, each convinced that it is in charge.', ecm3: 'Shows the enemy forty ships. Thirty-nine of them are polite fictions.', comp5: 'Gunners now mostly supervise, and take the credit.', sec1: 'A message that changes when anyone reads it, including the person it was meant for.',
    scan9: 'Suns, planets and hulls are all glass to a neutrino.', ctrl5: 'The factory asked for fewer meetings. Output rose the same day.', ecm5: 'Whole armadas have surrendered to it. It has no guns.', comp7: 'It fires first because it finished thinking before the battle began.',
    spy2: 'The best agent is one who does not know.', ctrl7: 'They like their work. We asked, and they asked us back.', comp9: 'It no longer misses. It declines to hit.',
    fac8: 'Shipped flat, assembled in an afternoon, with one bolt always missing.', was8: 'Yesterday\'s smoke is tomorrow\'s girders.', arm2: 'Threads of metal, woven the way sailors once wove rope.', grd1: 'The suit does the marching. The soldier does the worrying.', fac6: 'Feed it sand and patience.',
    was6: 'The chimney is now only for decoration.', arm3: 'It cracks on purpose, a little at a time, so that the ship does not.', repair: 'Welders the size of a hand, hurrying across the hull under fire.', was4: 'Every atom goes back on the shelf it came from.', grd2: 'One soldier can now carry the gun, the ammunition and the friend who was carrying them.',
    fac5: 'Plant one. Stand well back.', arm4: 'Grown in one piece, over a year, in the dark.', was2: 'The birds came back to the foundry district, and nobody was surprised.', grd3: 'The doors of most fortresses are too small for them. This has not been a problem.', arm5: 'A spoonful weighs more than a mountain. Do not drop the spoon.',
    shd1: 'The first hit that did not land made history, briefly, in one engine room.', psh1: 'The sky turns faintly violet. Children get used to it first.', shd2: 'Two thin fields stop more than one thick one.', shd3: 'It hums in a key that keeps the crew awake.', gshd: 'It stops bullets, shrapnel, and handshakes.',
    psh2: 'Meteor showers have become a local festival.', pd: 'A swarm of tiny guns with a very short temper.', shd5: 'Small arms no longer notice the ship, and the ship returns the favour.', damper: 'The ship turns. The coffee does not.', psh3: 'From orbit, the world looks like a held breath.', shd7: 'It is cheaper than a new ship, which was the whole argument.',
    cloak: 'Not invisible. Merely unremarkable, in every direction at once.', shd9: 'Captains have been known to dim the lights just to watch it work.', psh4: 'Generals call it a wall. Engineers call it a second sky.', shd12: 'Lasers leave a warm patch.',
    env1: 'A roof, a wall, and a very good door.', eco3: 'Mosses that would rather eat oil.', ter1: 'Move one river, and wait.', clone1: 'Every child is still a surprise. There are simply more surprises.', env2: 'Whole towns under ice, lit like lanterns.', ter2: 'The maps are reprinted every spring.', eco5: 'They clean the lakes and ask only to be left alone.',
    env3: 'Outside, the rain dissolves boots. Inside, someone is growing tomatoes.', soil: 'The ground itself has opinions about what to grow, and is usually right.', ter3: 'New coastlines, with old names.', clone2: 'The nursery is now the largest building in the capital.', env4: 'The glow outside the window is best not discussed at dinner.',
    eco8: 'Towers that breathe in brown and breathe out blue.', atmo: 'The weather is an agreement, and can be renegotiated.', ter4: 'Continents, by appointment.', gaia: 'At this point the planet helps.',
    rng4: 'Heavy water, light luggage.', rng5: 'One more jump, and then one more.', eng3: 'A small sun, kept on a very short leash.', rng6: 'It fits a lake of fuel in a bathtub, and nobody may sneeze near the bathtub.', eng4: 'It falls forward, forever.', rng7: 'It drinks the thin gas between the stars.', vector: 'Pilots love it. Passengers do not.',
    eng5: 'Point it away from everything you care about.', rng9: 'A gram will take you anywhere, or everywhere at once.', relay: 'At last, someone can call the fleet and say sorry, wrong star.', eng6: 'It leans on space the way a boat leans on water.', rng99: 'Empty space turned out to be full, if you asked it properly.', eng8: 'The distance is folded away like a letter.',
    w_ion: 'Lightning with a sense of direction.', w_hornet: 'Small, fast and in a very bad mood.', w_neutron: 'It walks through the hull and stops in the wiring.', w_fusionb: 'For fortresses that believed themselves finished.', gun1: 'No powder, no flash, and hardly any warning.', w_repeater: 'Four modest arguments instead of one good one.', w_fusion: 'It holds a sunbeam together a little longer than nature intended.',
    w_stinger: 'It waits behind the shield until the shield blinks.', w_graviton: 'It does not cut the hull. It asks the two halves to leave in different directions.', gun2: 'Trenches went out of fashion within the week.', w_antib: 'Kept in a bottle with no sides.', w_phaser: 'It arrives slightly out of step with the shield.', w_torpedo: 'A tiny darkness, carefully wrapped, addressed to someone else.',
    gun3: 'It comes with thick gloves and a long manual.', w_plasma: 'Star stuff, poured.', w_collapse: 'The bunker is still there. It is just much smaller.', w_nova: 'It borrows, for a moment, the last second of a star.'
  };
  for (const t of techs) {
    const line = LINES[lineOf(t)];
    add('tech', FIELDS[t.f].name, t.id, t.name, t.desc, () => techBody(t), [], `${FIELDS[t.f].name} ${line[1]} level ${t.t} technology ${t.fx.special ? 'module' : ''}`);
  }
  function techBody(t) {
    const k = lineOf(t), line = LINES[k], row = techs.filter(x => lineOf(x) === k).sort((a, b) => a.t - b.t), w = t.fx.weapon && WEAPONS[t.fx.weapon], s = t.fx.special && SPECIALS[t.fx.special];
    const how = HOW[Object.keys(t.fx)[0]] || (s ? MODULE : line[2]), opens = t.fx.env && BIOME_IDS.filter(b => BIOMES[b].hazard === t.fx.env);
    return `<p class="story">${STORY[t.id]}</p>${status(t)}<p class="lead">${t.desc}.</p><p>${how}</p>
      ${w ? table(['Weapon', 'Figure'], [['Damage', damage(w)], ['Space', w.space], ['Cost', w.cost], ...(w.ammo ? [['Volleys carried', w.ammo]] : [])]) + '<p>Space and cost fall as [c:mini|your weaponry advances].</p>' : ''}
      ${s ? `<p>It takes ${pct(s.frac)} of the space in a hull and adds ${pct(s.costFrac)} to the hull's price.</p>` : ''}
      ${opens ? `<p>Opens these worlds, where they are hostile to you: ${list(opens.map(b => `[w:${b}|${BIOMES[b].name}]`))}.</p>` : ''}
      ${row.length > 1 ? `<h3>${line[1]}</h3><div class="links">${row.map(x => x === t ? `<b class="here">${x.name}</b>` : `[tech:${x.id}|${x.name}]`).join('')}</div>` : ''}
      <p>[tree:${t.f}|See ${low(FIELDS[t.f].name)} in the tech tree]</p>`;
  }
  // How a technology stands for the player, when a game is open
  const LABEL = { known: 'Known', now: 'Studying now', open: 'Can be studied', miss: 'Not found by your scholars', later: 'Level not open yet' };
  function standing(t) {
    const G = game(); if (!G) return null;
    const e = G.empires[G.human];
    if (e.known[t.id]) return 'known';
    if (e.res[t.f].tech === t.id) return 'now';
    return t.t > E.fieldLevel(e, t.f) + 1 ? 'later' : e.tree[t.f][t.t - 1].includes(t.id) ? 'open' : 'miss';
  }
  function status(t) {
    const G = game(), st = standing(t), facts = [`${FIELDS[t.f].name}, level ${t.t}`];
    if (!st) return `<p class="soft">${facts[0]}. Costs about ${E.clamp(baseCost(t.id), 0, 1e9).toLocaleString('en-US')} research.</p>`;
    const e = G.empires[G.human], who = G.empires.filter(o => o !== e && o.alive && e.contact[o.id] && o.known[t.id]).map(o => SPECIES[o.sp].name);
    return `<p class="soft"><span class="chip st-${st}">${LABEL[st]}</span> ${facts[0]}${st === 'known' ? '' : `. Costs ${E.techCost(G, e, t.id).toLocaleString('en-US')} research`}.${who.length ? ` Known to the ${list(who)}.` : ''}</p>
      ${st === 'miss' ? '<p>You cannot research this yourself in this game. [c:partial|Trade, steal or capture it] instead.</p>' : ''}`;
  }

  // ---------- Tech tree ----------
  for (const f of FIELD_IDS) add('tree', 'Sciences', f, FIELDS[f].name, FIELDS[f].blurb, () => treeBody(f), [], 'science field tree levels');
  function treeBody(f) {
    const inF = techs.filter(t => t.f === f), rows = Object.keys(LINES).filter(k => inF.some(t => lineOf(t) === k)), G = game(), lvl = G ? E.fieldLevel(G.empires[G.human], f) : 0;
    const used = G ? new Set(inF.map(standing)) : new Set();
    let cells = '';
    for (let n = 1; n <= 8; n++) {
      cells += `<b class="lv ${G && n <= lvl + 1 ? 'on' : ''}" style="--c:${n + 1};--r:1">Level ${n}</b>`;
      rows.forEach((k, i) => { const here = inF.filter(t => t.t === n && lineOf(t) === k); if (here.length) cells += `<div class="cell" style="--c:${n + 1};--r:${i + 2}">${here.map(t => { const st = standing(t); return `<button class="node ${st ? 'st-' + st : ''}" data-wiki="tech:${t.id}"><b>${t.name}</b><span>${t.desc}</span>${st && st !== 'later' ? `<em>${LABEL[st]}</em>` : ''}</button>`; }).join('')}</div>`; });
    }
    const rails = rows.map((k, i) => { const l = inF.filter(t => lineOf(t) === k).map(t => t.t); return `<b class="ln" style="--r:${i + 2}">${LINES[k][1]}</b><i class="rail" style="--r:${i + 2};--c:${Math.min(...l) + 1}/${Math.max(...l) + 2}"></i>`; }).join('');
    return `<div class="seg" role="group" aria-label="Science">${FIELD_IDS.map(x => `<button data-tree="${x}" aria-pressed="${x === f}">${FIELDS[x].name}</button>`).join('')}</div>
      <p>${FIELDS[f].blurb}. Learning any technology of one level opens the next level. You do not need the others, and [c:partial|no empire can find them all].</p>
      ${used.size ? `<p class="legend">${Object.keys(LABEL).filter(k => used.has(k)).map(k => `<span class="chip st-${k}">${LABEL[k]}</span>`).join('')}</p>` : ''}
      <div class="treebox" tabindex="0" role="group" aria-label="${FIELDS[f].name}, levels 1 to 8"><div class="tree">${rails}${cells}</div></div>`;
  }

  // ---------- Species ----------
  const PLAY = {
    human: ['Meet everyone early and trade with all of them. Trade income pays for the fleet you did not build, and friends give you the council.', 'Easy to befriend and rarely dangerous alone. In an election they are your most serious opponent.'],
    thessk: ['Settle quickly. Your people fill new worlds before others have finished building factories, and dry planets nobody else wants suit you well.', 'They get large early and invade well. Keep missile bases on your border worlds.'],
    ombrel: ['Lead in science and use it to buy friends. Avoid ground wars, and let shields and distance protect you.', 'They usually know what you missed, so trade technology with them. Their worlds fall easily once the bases are gone.'],
    karnoth: ['Every world is open to you from the first turn, so take the rich ones others cannot live on. You never pay for pollution, so skip every technology about it.', 'Slow to grow, but very hard to dig out. Bring far more soldiers than you think you need.'],
    vireth: ['Take green worlds, pack them full, and put life sciences first. A large population wins votes without a war.', 'Patient neighbours who seldom look dangerous until the votes are counted.'],
    quillin: ['Build small and medium ships and use your speed. You choose when to fight, and you are hard to hit.', 'Bring missiles or very good targeting. Their transports are fast, but their soldiers are weak.'],
    fennari: ['Turn accuracy into early conquests, before others have good shields. Do not expect many friends.', 'Shields help more than dodging, because they will hit you. Settle disputes early, or prepare for war.'],
    axiom: ['Build factories and then more factories. You find fewer technologies, so steal and trade for the rest.', 'They dislike almost everyone, so gifts and trade take patience. Their industry makes a long war against them a hard one.'],
    zhikt: ['Your workers are productive before the first factory is built. Build and settle early, and buy the science you lack.', 'They out-build everyone early on. Stay ahead in technology, where they are weakest.'],
    nulth: ['Put spies everywhere and let others do your research. Settle the cold and barren worlds nobody else wants.', 'Expect to be robbed. [tech:sec1|Quantum ciphers] help, and so does staying on good terms.'],
    snorrin: ['Make friends, grow fast, and stay at home. Hardly anyone can invade you, so spend less on defence and more on people.', 'Good friends and slow travellers. Wear them down from orbit rather than landing.']
  };
  const chipsOf = ids => ids.map(b => `[w:${b}|${BIOMES[b].name}]`).join('');
  const NUM = [['growth', 'Population growth', v => signed(Math.round((v - 1) * 100)) + '%'], ['cap', 'People each world can hold', v => signed(Math.round((v - 1) * 100)) + '%'], ['labor', 'Output of workers', v => signed(Math.round((v - 1) * 100)) + '%'], ['controls', 'Factories run by each million', v => signed(v)],
    ['factory', 'Cost of factories', v => signed(Math.round((v - 1) * 100)) + '%'], ['research', 'Research', v => signed(Math.round((v - 1) * 100)) + '%'], ['tree', 'Technologies it can discover', v => 'about ' + pct(v)], ['trade', 'Income from trade', v => signed(Math.round((v - 1) * 100)) + '%'],
    ['shipAtt', 'Ship attack', signed], ['shipDef', 'Ship defence', signed], ['speed', 'Ship speed', signed], ['ground', 'Infantry', signed], ['guard', 'Infantry defending its own worlds', signed], ['spy', 'Strength of spies', v => '× ' + v], ['security', 'Safety of its secrets', v => '× ' + v], ['diplo', 'First impression on others', signed], ['clean', 'Harm from pollution', () => 'none']];
  for (const k in SPECIES) { const S = SPECIES[k]; add('sp', 'The eleven species', k, S.name, S.tag, () => speciesBody(k), [], [k === 'snorrin' ? 'pug dog' : '', S.empire, S.leader, S.star, S.adj, ...S.perks, ...S.flaws].join(' ')); }
  function speciesBody(k) {
    const S = SPECIES[k], G = game(), by = q => BIOME_IDS.filter((b, i) => S.grades[i] === q), foes = Object.keys(SPECIES).filter(o => o !== k && (S.rivals.includes(o) || SPECIES[o].rivals.includes(k)));
    const e = G && G.empires.find(x => x.sp === k), meId = G && G.human, met = e && e.id !== meId && G.empires[meId].contact[e.id];
    return `<div class="spec"><div class="big">${H.art.portrait(k)}</div><div><p class="lead">${S.blurb}</p><p class="soft">${S.leader} leads the ${S.empire} from ${S.star}, ${/^[aio]/i.test(BIOMES[S.home].name) ? 'an' : 'a'} ${low(BIOMES[S.home].name)} world.</p>
        ${e && e.id === meId ? '<p><span class="chip st-known">You lead them in this game</span></p>' : met ? `<p><span class="chip">${e.alive ? 'You have met them in this game' : 'They are gone from this game'}</span></p>` : ''}</div></div>
      <div class="pros"><ul class="plus">${S.perks.map(p => `<li>${p}</li>`).join('')}</ul><ul class="minus">${S.flaws.map(p => `<li>${p}</li>`).join('')}</ul></div>
      <h3>Playing as the ${S.name}</h3><p>${PLAY[k][0]}</p><h3>Facing the ${S.name}</h3><p>${PLAY[k][1]}</p>
      <h3>Worlds</h3>${Object.keys(GRADES).filter(q => by(q).length).map(q => `<div class="suit"><span class="chip g${q}">${GRADES[q].name}</span><div class="links">${chipsOf(by(q))}</div></div>`).join('')}
      <h3>Sciences</h3><div class="sci">${FIELD_IDS.map(f => { const v = Math.round((S.sci[f] - 1) * 100); return `<button data-wiki="tree:${f}"><span>${FIELDS[f].name}</span><b class="${v > 0 ? 'good' : v < 0 ? 'warn' : 'soft'}">${v ? signed(v) + '%' : 'average'}</b></button>`; }).join('')}</div>
      <h3>In figures</h3>${table(['Trait', 'Compared with average'], NUM.filter(([m]) => S.m[m] != null).map(([m, t, f]) => [t, f(S.m[m])]))}
      ${foes.length ? `<h3>Old grudges</h3><p>Starts on worse terms with the ${list(foes.map(o => `[sp:${o}|${SPECIES[o].name}]`))}.</p>` : ''}`;
  }

  // ---------- Worlds ----------
  const LAND = {
    ocean: 'Warm shallows over drowned mountain chains, with a few islands that everyone wants.', terran: 'Seas, forests, plains and ice in sensible amounts. Rare, and argued over.', jungle: 'Green from pole to pole. Clear a field in the morning and it is gone by evening.',
    steppe: 'Endless grass under a very large sky. The wind has names.', arid: 'Dry hills and thin rivers. Quiet, sunny and better than it looks.', desert: 'Dunes, salt and heat. Water is found, not expected.', tundra: 'Frozen soil under pale light, with short and beautiful summers.',
    barren: 'Rock, dust and silence, with no air worth the name. The view is excellent.', inferno: 'Lava seas and ash storms. The ground is a recent development.', toxic: 'Yellow clouds and acid rain, and life that likes it.', irradiated: 'A dead world beside a violent star. It shines at night.'
  };
  g = 'Living on them';
  add('w', g, 'suit', 'How worlds suit a species', 'Ideal, good, harsh and hostile', `
    <p>Each species evolved somewhere different, so the same planet can be a paradise for you and a grave for your neighbour. Trade and peace are easier with those who want other worlds than you do.</p>
    ${table(['For your species', 'Room', 'Growth'], Object.values(GRADES).map(x => [x.name, pct(x.cap), pct(x.growth)]))}
    <p>Hostile worlds cannot be settled at all until you learn to survive there:</p>
    ${table(['Hostile world', 'Technology needed'], BIOME_IDS.map(b => [`[w:${b}|${BIOMES[b].name}]`, `[tech:env${BIOMES[b].hazard}|${TECH['env' + BIOMES[b].hazard].name}]`]))}
    <p>[tech:atmo|Climate mastery] turns every hostile world into a harsh one.</p>`, ['c:settle', 'c:people', 'c:minerals'], 'ideal good harsh hostile environment habitable grade');
  g = 'Planet types';
  BIOME_IDS.forEach((b, i) => add('w', g, b, BIOMES[b].name, LAND[b], () => {
    const by = q => Object.keys(SPECIES).filter(s => SPECIES[s].grades[i] === q), T = TECH['env' + BIOMES[b].hazard];
    return `<canvas class="globe" data-globe="${b}" aria-hidden="true"></canvas><p class="lead">${LAND[b]}</p><h3>Who can live here</h3>
      ${Object.keys(GRADES).filter(q => by(q).length).map(q => `<div class="suit"><span class="chip g${q}">${GRADES[q].name}</span><div class="links">${by(q).map(s => `[sp:${s}|${SPECIES[s].name}]`).join('')}</div></div>`).join('')}
      <p>Species that find it hostile need [tech:${T.id}|${T.name}] before they can settle.</p>`;
  }, ['w:suit', 'c:settle', 'c:minerals'], 'planet world biome'));

  // ---------- Ships ----------
  g = 'Designing';
  add('ship', g, 'design', 'Designing a good ship', 'What to put in a hull', `
    <p>On the Ships screen, press a kind of ship to get a sensible design with your current technology, then change what you like. You can have eight designs in use.</p>
    ${ul(['<b>Warship.</b> Beams, armour and targeting. The backbone of any fleet.', '<b>Bomber.</b> Clears missile bases. Send it with warships to protect it.', '<b>Missile boat.</b> Strikes first and from afar, then runs out. Good against slow ships and bases.', '<b>Colony ship.</b> Carries a Colony module and little else.', '<b>Scout.</b> Cheap, with extra fuel.'])}
    <p>Ships are never upgraded. When you learn something important, add a new design and retire the old one. Ships already built stay in service.</p>
    <p>A few good designs built in numbers fight better than many different ones, because ships of one design fight as a stack.</p>`, ['ship:hulls', 'ship:weapons', 'ship:systems', 'c:mini'], 'warship bomber scout missile boat blueprint');
  g = 'Parts';
  add('ship', g, 'hulls', 'Hulls and armour', 'Four sizes, and what protects them', `
    ${table(['Hull', 'Space', 'Strength', 'Cost', 'Defence'], HULLS.map(x => [x.name, x.space.toLocaleString('en-US'), x.hp, x.cost, x.def > 0 ? '+' + x.def : String(x.def).replace('-', '−')]))}
    <p>Small ships are hard to hit and good for soaking up fire. Large hulls hold heavy weapons and modules, and lose fewer guns when they are hurt, because a damaged ship fights as well as a new one.</p>
    ${table(['Armour', 'Hull strength'], ARMOR.slice(1).map((a, i) => { const t = techs.find(x => x.fx.armor === i + 1); return [t ? `[tech:${t.id}|${a.name}]` : a.name, '× ' + a.mult]; }))}`, ['ship:design', 'tech:arm2'], 'small medium large huge armor hit points');
  const guns = type => table([{ beam: 'Beam', missile: 'Missile', bomb: 'Bomb' }[type], 'Damage', 'Space', 'Level'], Object.entries(WEAPONS).filter(([, x]) => x.type === type).map(([id, x]) => { const t = techs.find(q => q.fx.weapon === id); return [t ? `[tech:${t.id}|${x.name}]` : x.name, damage(x), x.space, t ? t.t : 'Start']; }));
  add('ship', g, 'weapons', 'Weapons', 'Beams, missiles and bombs compared', `
    <p>A design has up to three kinds of weapon.</p>
    <h3>Beams</h3><p>They never run out and hit anything in reach. Weak beams bounce off strong shields, so keep them up to date.</p>${guns('beam')}
    <h3>Missiles</h3><p>They reach the whole field and hit more often. Ships carry 5 volleys, or 8 of the Singularity torpedo. Jamming and [tech:pd|point defence] weaken them.</p>${guns('missile')}
    <h3>Bombs</h3><p>Only for planets, where they do heavy damage and nearly always hit.</p>${guns('bomb')}`, ['c:hit', 'c:mini', 'ship:design'], 'laser gun beam missile bomb damage');
  add('ship', g, 'systems', 'Engines, shields and targeting', 'Four systems in every design', `
    <dl><dt>[tech:eng3|Engine]</dt><dd>Sets speed on the map. Each level also adds 1 defence, and helps the ship act sooner and move farther in battle.</dd>
    <dt>[tech:comp1|Targeting]</dt><dd>Each level adds 1 attack, which is 10% more hits, and helps the ship act sooner.</dd>
    <dt>[tech:shd1|Shield]</dt><dd>Each level takes 1 damage off every hit.</dd>
    <dt>[tech:ecm1|Missile jamming]</dt><dd>Each level makes missiles 10% less likely to hit.</dd></dl>
    <p>Every system takes a share of the hull, so it costs the same proportion of a small ship as of a huge one.</p>`, ['c:hit', 'ship:hulls'], 'computer shield ecm jamming speed initiative');
  add('ship', g, 'modules', 'Modules', 'Special equipment, up to two in a ship', `
    <dl>${Object.entries(SPECIALS).map(([id, s]) => { const t = techs.find(x => x.fx.special === id); return `<dt>${t ? `[tech:${t.id}|${s.name}]` : s.name}</dt><dd>${s.desc}. ${s.space ? `Takes ${s.space} space.` : `Takes ${pct(s.frac)} of the hull.`}${t ? '' : ' Known from the start.'}</dd>`; }).join('')}</dl>`, ['ship:design'], 'special colony fuel repair cloak damper');

  // ---------- The page ----------
  const game = () => (H.ui ? H.ui.state() : null);
  const link = s => s.replace(/\[([a-z]+:\w+)\|([^\]]+)\]/g, '<button class="wl" data-wiki="$1">$2</button>');
  const bodyOf = e => link(typeof e.body === 'function' ? e.body() : e.body);
  const inCat = c => Object.values(ALL).filter(e => e.cat === c);
  H.encyclopedia = { ALL, CATS, STORY, PLAY, LAND, LINES, lineOf, bodyOf, search, isOpen: () => !!root && !root.hidden, open, close };

  // Words of the question matched against titles first, then everything else
  const FILLER = new Set('a an and are can do does for how i in is it my of on or the to what when where which who why with you your'.split(' '));
  let index = null;
  function search(q) {
    const all = q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean), said = all.filter(w => !FILLER.has(w)), words = said.length ? said : all; if (!words.length) return [];
    index = index || Object.values(ALL).filter(e => e.cat !== 'tree').map(e => ({ e, t: e.title.toLowerCase(), k: (e.sum + ' ' + e.words).toLowerCase(), b: typeof e.body === 'string' ? e.body.replace(/<[^>]+>|\[[a-z]+:\w+\|/g, ' ').toLowerCase() : '' }));
    const at = (s, w) => (s.startsWith(w) || s.includes(' ' + w) ? 1 : 0), out = [];
    for (const x of index) {
      let score = 0;
      for (const w of words) { const v = x.t.startsWith(w) ? 12 : at(x.t, w) ? 9 : at(x.k, w) ? 4 : at(x.b, w) ? 1 : 0; if (!v) { score = 0; break; } score += v; }
      if (score) out.push([score + (x.t === words.join(' ') ? 20 : 0) + (x.e.cat === 'c' || x.e.cat === 'dip' ? .5 : 0), x.e]);
    }
    return out.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }

  let root = null, back = null, past = [], tops = {};
  const S = { cat: null, id: null, q: '' }; // cat null is the front page
  const $ = s => root.querySelector(s);
  const others = () => ['start', 'game', 'modal'].map(i => document.getElementById(i));

  function build() {
    root = document.getElementById('codex');
    root.innerHTML = `<header class="cxbar"><button class="cxhome" data-front>Encyclopedia</button><input type="search" id="cxq" placeholder="Search" aria-label="Search the encyclopedia" autocomplete="off" enterkeyhint="search"><button class="btn" data-shut>Close</button></header>
      <nav class="nav cxnav" aria-label="Sections">${Object.keys(CATS).map(c => `<button data-cat="${c}">${CATS[c].name}</button>`).join('')}</nav><div class="cxmain"></div>`;
    root.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
      if ('shut' in d) return close();
      if ('front' in d) return show(null, null);
      if ('back' in d) { const p = past.pop(); return p && put(p); }
      if (d.tree) { keep(); S.id = 'tree:' + d.tree; draw(); const n = root.querySelector(`[data-tree="${d.tree}"]`); if (n) n.focus({ preventScroll: true }); return; } // changing science is not a new page
      if (d.cat) return show(d.cat, null);
    });
    $('#cxq').addEventListener('input', ev => { if (!S.q && ev.target.value.trim()) remember(); S.q = ev.target.value.trim(); draw(); });
  }
  const snap = () => ({ ...S, top: ($('.cxart') || $('.cxmain')).scrollTop });
  function keep() { const l = $('.cxlist'); if (l && l.offsetParent) tops[S.cat] = l.scrollTop; }
  function remember() { keep(); past.push(snap()); if (past.length > 60) past.shift(); }
  function put(p) { keep(); Object.assign(S, { cat: p.cat, id: p.id, q: p.q }); $('#cxq').value = p.q; draw(); const a = $('.cxart') || $('.cxmain'); a.scrollTop = p.top || 0; focusTitle(); }
  function show(cat, id) { remember(); Object.assign(S, { cat, id, q: '' }); $('#cxq').value = ''; draw(); focusTitle(); }
  function focusTitle() { const h = $('.cxart h2') || $('.cxmain h2'); if (h) h.focus({ preventScroll: true }); }

  // id: an entry, 'cat:' and a section, or nothing for the front page
  function open(id) {
    if (!root) build();
    const cat = id && id.startsWith('cat:') ? id.slice(4) : id && ALL[id] ? ALL[id].cat : null, was = !root.hidden;
    if (!was) { back = document.activeElement; past = []; root.hidden = false; others().forEach(x => { x.inert = true; }); Object.assign(S, { cat, id: ALL[id] ? id : null, q: '' }); $('#cxq').value = ''; draw(); focusTitle(); } else show(cat, ALL[id] ? id : null);
  }
  function close() {
    if (!root || root.hidden) return;
    keep(); root.hidden = true; others().forEach(x => { x.inert = false; });
    if (back && back.isConnected) back.focus({ preventScroll: true });
  }
  const thumb = e => { const k = e.id.split(':')[1]; return e.cat === 'sp' ? `<span class="th">${H.art.portrait(k)}</span>` : e.cat === 'w' && BIOMES[k] ? `<span class="th"><canvas data-globe="${k}"></canvas></span>` : ''; };
  function item(e, on, where) {
    const st = e.cat === 'tech' && standing(TECH[e.id.slice(5)]);
    return `<button class="ci" data-wiki="${e.id}" ${on ? 'aria-current="page"' : ''}>${thumb(e)}<span><b>${e.title}</b><span>${where ? CATS[e.cat].name + '. ' : ''}${e.sum}</span></span>${st === 'known' ? '<i class="tick" role="img" aria-label="Known">✓</i>' : ''}</button>`;
  }
  function draw() {
    const m = $('.cxmain'), c = S.cat;
    root.querySelectorAll('[data-cat]').forEach(b => b.setAttribute('aria-pressed', !S.q && b.dataset.cat === c));
    const tab = $('.cxnav [aria-pressed=true]'), nav = $('.cxnav'); if (tab) nav.scrollLeft = tab.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2; // on a phone the tabs do not all fit
    const backBtn = past.length ? '<button class="btn" data-back>Back</button>' : '';
    if (S.q) {
      const r = search(S.q);
      m.className = 'cxmain one'; m.innerHTML = `<div class="cxpage"><h2 tabindex="-1" role="status">${r.length ? `${r.length} ${r.length === 1 ? 'entry' : 'entries'} found` : 'Nothing found'}</h2>${r.length ? `<div class="found">${r.map(e => item(e, false, true)).join('')}</div>` : '<p>Try a shorter word, or choose a section above.</p>'}</div>`;
    } else if (!c) {
      const quick = ['c:start', 'c:output', 'c:research', 'c:battle', 'dip:relations', 'c:win'];
      m.className = 'cxmain one'; m.innerHTML = `<div class="cxpage"><h2 tabindex="-1">What would you like to know?</h2><div class="cxcats">${Object.keys(CATS).map(k => `<button data-cat="${k}"><b>${CATS[k].name}</b><span>${CATS[k].about}</span></button>`).join('')}</div>
        <h3>Good places to start</h3><div class="links">${quick.map(i => `<button class="wl" data-wiki="${i}">${ALL[i].title}</button>`).join('')}</div>
        <h3>The species</h3><div class="faces">${Object.keys(SPECIES).map(k => `<button data-wiki="sp:${k}">${H.art.portrait(k)}<span>${SPECIES[k].name}</span></button>`).join('')}</div></div>`;
    } else if (c === 'tree') {
      const e = ALL[S.id] || ALL['tree:cyb'], old = $('.treebox'), left = old ? old.scrollLeft : 0;
      m.className = 'cxmain one'; m.innerHTML = `<div class="cxpage wide">${backBtn ? `<div class="row">${backBtn}</div>` : ''}<h2 tabindex="-1">${e.title}</h2>${bodyOf(e)}</div>`; $('.treebox').scrollLeft = left;
    } else {
      const all = inCat(c), e = ALL[S.id] || all[0], groups = [...new Set(all.map(x => x.group))], see = e.see.filter(i => ALL[i]);
      m.className = 'cxmain ' + (S.id ? 'reading' : 'listing');
      m.innerHTML = `<div class="cxlist">${groups.map(q => `<h3>${q}</h3>${all.filter(x => x.group === q).map(x => item(x, x === e)).join('')}`).join('')}</div>
        <article class="cxart"><div class="row cxback"><button class="btn cxall" data-cat="${c}">All ${low(CATS[c].name)}</button>${backBtn}</div><h2 tabindex="-1">${e.title}</h2>${bodyOf(e)}
        ${see.length ? `<h3>See also</h3><div class="links">${see.map(i => `<button class="wl" data-wiki="${i}">${ALL[i].title}</button>`).join('')}</div>` : ''}</article>`;
      const l = $('.cxlist'), on = l.querySelector('[aria-current]'); l.scrollTop = tops[c] || 0;
      if (S.id && on && l.offsetParent) { const a = on.offsetTop - l.offsetTop; if (a < l.scrollTop || a + on.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = a - l.clientHeight / 3; }
    }
    if (m.classList.contains('one')) m.scrollTop = 0;
    m.querySelectorAll('canvas[data-globe]').forEach(k => { const big = k.classList.contains('globe'), n = big ? 360 : 88; k.width = k.height = n; k.getContext('2d').drawImage(H.art.planet(k.dataset.globe, 4242, n, 0), 0, 0); });
  }

  if (globalThis.document) {
    // Any button on any screen can lead here
    document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-wiki]'); if (b) open(b.dataset.wiki); });
    // Before the game's own keys, which must not act on a game that is covered
    addEventListener('keydown', ev => {
      if (!H.encyclopedia.isOpen()) return;
      ev.stopImmediatePropagation();
      if (ev.key === 'Escape') { ev.preventDefault(); if (S.q) { S.q = ''; $('#cxq').value = ''; const p = past.pop(); p ? put(p) : draw(); } else close(); }
      else if (ev.key === '/' && ev.target.id !== 'cxq') { ev.preventDefault(); $('#cxq').focus(); }
    });
  }
})(globalThis.H);
