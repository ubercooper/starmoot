/* Starmoot: game data. Everything a balance change needs is in this file. */
(function (H) {
  // Galaxy sizes. Add a row to offer a larger map.
  const GALAXIES = {
    small:  { name: 'Small',  stars: 24, w: 23, h: 14, minGap: 2.2, rivals: [2, 3, 4], usual: 3 },
    medium: { name: 'Medium', stars: 40, w: 30, h: 18, minGap: 2.2, rivals: [3, 4, 5], usual: 4 },
    large:  { name: 'Large',  stars: 64, w: 38, h: 22.5, minGap: 2.2, rivals: [4, 5, 6, 7], usual: 5 },
    huge:   { name: 'Huge',   stars: 96, w: 46, h: 28, minGap: 2.2, rivals: [5, 6, 7, 8, 9], usual: 7 }
  };

  // hazard = environment technology a species needs when the biome is hostile to it.
  const BIOMES = {
    ocean:    { name: 'Ocean',    hazard: 1, colors: ['#0d4d7a', '#1b83ad', '#e6f3ee'] },
    terran:   { name: 'Terran',   hazard: 1, colors: ['#1d5f94', '#4f9460', '#eef2e6'] },
    jungle:   { name: 'Jungle',   hazard: 1, colors: ['#16503d', '#469c4c', '#b6d870'] },
    steppe:   { name: 'Steppe',   hazard: 1, colors: ['#6d7f3c', '#b3ac5c', '#e5dca6'] },
    arid:     { name: 'Arid',     hazard: 1, colors: ['#8a5636', '#c08a56', '#e6c793'] },
    desert:   { name: 'Desert',   hazard: 1, colors: ['#b0703a', '#dda55c', '#f5dba2'] },
    tundra:   { name: 'Tundra',   hazard: 2, colors: ['#6d8fa3', '#b9d3dd', '#ffffff'] },
    barren:   { name: 'Barren',   hazard: 1, colors: ['#5c5658', '#8d8583', '#bcb3ac'] },
    inferno:  { name: 'Inferno',  hazard: 3, colors: ['#331519', '#8d2b1f', '#ff9440'] },
    toxic:    { name: 'Toxic',    hazard: 3, colors: ['#5a5a1c', '#a3a02f', '#dfe071'] },
    irradiated: { name: 'Irradiated', hazard: 4, colors: ['#40305e', '#8558a3', '#e2a8e6'] }
  };
  const BIOME_IDS = Object.keys(BIOMES);

  const GRADES = {
    A: { name: 'Ideal',    cap: 1.3,  growth: 1.5 },
    B: { name: 'Good',     cap: 1.0,  growth: 1.0 },
    C: { name: 'Harsh',    cap: 0.6,  growth: 0.6 },
    D: { name: 'Hostile',  cap: 0.35, growth: 0.35 }
  };

  const MINERALS = {
    barrenOre: { name: 'Very poor minerals', mult: 0.4 },
    poor:   { name: 'Poor minerals', mult: 0.65 },
    normal: { name: 'Average minerals', mult: 1 },
    rich:   { name: 'Rich minerals', mult: 1.7 },
    ultra:  { name: 'Very rich minerals', mult: 2.4 }
  };

  const FIELDS = {
    cyb: { name: 'Cybernetics',   blurb: 'Targeting, scanners, spies and factory automation' },
    con: { name: 'Construction',  blurb: 'Armour, cheaper factories and cleaner industry' },
    fld: { name: 'Force fields',  blurb: 'Ship shields and planetary shields' },
    lif: { name: 'Life sciences', blurb: 'Hostile worlds, terraforming and growth' },
    pro: { name: 'Propulsion',    blurb: 'Faster engines and longer range' },
    wea: { name: 'Weaponry',      blurb: 'Beams, missiles, bombs and infantry arms' }
  };
  const FIELD_IDS = Object.keys(FIELDS);

  // Grades follow BIOME_IDS order:
  // ocean terran jungle steppe arid desert tundra barren inferno toxic irradiated
  const SPECIES = {
    human:   { name: 'Humans', adj: 'Human', empire: 'Terran Compact', color: '#4c9bff', home: 'terran', grades: 'BABACCCDDDD', star: 'Sol',
      leader: 'Chancellor Imani Reyes', tag: 'Born negotiators',
      blurb: 'Young, curious and hard to dislike. Humans thrive by knowing everyone and trading with all of them.',
      perks: ['Rivals warm to you faster', 'Trade income +50%', 'Slight edge in every science'],
      flaws: ['No military advantage'],
      m: { diplo: 20, trade: 1.5 }, sci: { cyb: 1.1, con: 1.1, fld: 1.2, lif: 1.1, pro: 1.1, wea: 1.0 }, rivals: [] },
    thessk:  { name: 'Thessk', adj: 'Thessk', empire: 'Thessk Broodhold', color: '#f0a43a', home: 'desert', grades: 'DCBBAADCCDD', star: 'Sethra',
      leader: 'Broodmother Issk-Tal', tag: 'Fast breeders of the hot sands',
      blurb: 'Sun-loving reptiles whose clutches fill a new world in a generation.',
      perks: ['Population grows 60% faster', 'Infantry +5', 'At home on desert and arid worlds'],
      flaws: ['Weak at force fields and cybernetics'],
      m: { growth: 1.6, ground: 5 }, sci: { cyb: .8, con: 1, fld: .8, lif: 1.25, pro: 1, wea: 1 }, rivals: ['ombrel'] },
    ombrel:  { name: 'Ombrel', adj: 'Ombrel', empire: 'Ombrel Conclave', color: '#e66bb4', home: 'ocean', grades: 'ABBCDDCDDCD', star: 'Pelaga',
      leader: 'Luminary Ooluai', tag: 'Drifting scholars',
      blurb: 'Translucent deep-sea thinkers. They see more branches of science than anyone else.',
      perks: ['Research +50%', 'More technologies to choose from', 'Ideal on ocean worlds'],
      flaws: ['Infantry −5', 'Dry worlds are hostile'],
      m: { research: 1.5, ground: -5, tree: .85 }, sci: { cyb: 1.1, con: .9, fld: 1.2, lif: 1.1, pro: 1, wea: .8 }, rivals: ['thessk', 'zhikt'] },
    karnoth: { name: 'Karnoth', adj: 'Karnoth', empire: 'Karnoth Bedrock', color: '#b98a6a', home: 'inferno', grades: 'CCCBBBBAABB', star: 'Basalt',
      leader: 'Eldest Gromm Hadur', tag: 'Living stone',
      blurb: 'Silicon giants who breathe nothing and hurry for nobody. No world can kill them.',
      perks: ['Can settle every world from the start', 'Pollution does not harm them', 'Infantry +15'],
      flaws: ['Population grows 25% slower', 'Weak at life sciences'],
      m: { growth: .75, clean: true, ground: 15 }, sci: { cyb: .9, con: 1.4, fld: 1, lif: .7, pro: .9, wea: 1 }, rivals: ['vireth'] },
    vireth:  { name: 'Vireth', adj: 'Vireth', empire: 'Vireth Canopy', color: '#62c462', home: 'jungle', grades: 'BBAADDDDDBD', star: 'Verdance',
      leader: 'Rootspeaker Ylwen', tag: 'Patient gardeners',
      blurb: 'A walking forest with one long memory. They prefer to win by outgrowing you.',
      perks: ['Worlds hold 15% more people', 'Life sciences +50%', 'Even toxic bogs suit them'],
      flaws: ['Factories cost 20% more', 'Dry and frozen worlds are hostile'],
      m: { cap: 1.15, growth: 1.25, factory: 1.2, diplo: 8 }, sci: { cyb: .9, con: .8, fld: 1.1, lif: 1.5, pro: 1, wea: .8 }, rivals: ['karnoth', 'axiom'] },
    quillin: { name: 'Quillin', adj: 'Quillin', empire: 'Quillin Aerie', color: '#46c9c4', home: 'steppe', grades: 'CBCAABCDDDD', star: 'Zephyr',
      leader: 'Wingmarshal Kirrakee', tag: 'Peerless pilots',
      blurb: 'Raptor aviators who treat vacuum as one more kind of sky.',
      perks: ['Ships dodge better (+2 defence)', 'Ships fly 1 parsec a turn faster', 'Propulsion +50%'],
      flaws: ['Infantry −5'],
      m: { shipDef: 2, speed: 1, ground: -5 }, sci: { cyb: 1, con: .9, fld: 1, lif: .9, pro: 1.5, wea: 1 }, rivals: ['fennari'] },
    fennari: { name: 'Fennari', adj: 'Fennari', empire: 'Fennari Pack-Realm', color: '#ff7547', home: 'tundra', grades: 'CBBABCABDDD', star: 'Hoarfrost',
      leader: 'Alpha Rask Venn', tag: 'Hunters with perfect aim',
      blurb: 'Quick-tempered snow hunters. A Fennari gunner rarely needs a second shot.',
      perks: ['Ships hit far more often (+3 attack)', 'Weaponry +40%', 'Population grows 20% faster'],
      flaws: ['Rivals distrust you', 'Weak at life sciences'],
      m: { shipAtt: 3, diplo: -4, growth: 1.2 }, sci: { cyb: 1, con: 1, fld: .9, lif: .75, pro: 1, wea: 1.4 }, rivals: ['quillin', 'human'] },
    axiom:   { name: 'Axiom', adj: 'Axiom', empire: 'Axiom Array', color: '#aeb9c8', home: 'irradiated', grades: 'CCDCBBBABAA', star: 'Null Point',
      leader: 'Prime Iterator 7', tag: 'Self-building machines',
      blurb: 'A civilisation of cooperating machines that never quite saw the point of small talk.',
      perks: ['Each colonist runs 1 extra factory', 'Cybernetics +40%', 'Radiation is comfortable', 'Worlds hold 10% more people'],
      flaws: ['Rivals dislike you', 'Fewer technologies to choose from'],
      m: { controls: 1, growth: .9, diplo: -12, cap: 1.1, tree: .5 }, sci: { cyb: 1.4, con: 1.2, fld: 1, lif: .6, pro: 1, wea: 1 }, rivals: ['vireth', 'human'] },
    zhikt:   { name: 'Zhikt', adj: 'Zhikt', empire: 'Zhikt Dominion', color: '#d8d043', home: 'toxic', grades: 'DCABBCDCBAC', star: 'Chitinar',
      leader: 'Queen-Regent Tchk’ra', tag: 'The tireless hive',
      blurb: 'Every Zhikt works, every hour, without complaint. The hive builds while others debate.',
      perks: ['Workers produce 60% more', 'Construction +25%', 'Toxic and jungle worlds are ideal'],
      flaws: ['Research −20%'],
      m: { labor: 1.6, research: .8, diplo: -5 }, sci: { cyb: .8, con: 1.25, fld: .9, lif: 1, pro: .9, wea: 1.1 }, rivals: ['ombrel'] },
    nulth:   { name: 'Nulth', adj: 'Nulth', empire: 'Nulth Umbra', color: '#9a7bff', home: 'barren', grades: 'CDDDDDAADCB', star: 'Umbriel’s Eye',
      leader: 'The Quiet One', tag: 'Whispers in the dark',
      blurb: 'Few have seen a Nulth. Most who have were missing something afterwards.',
      perks: ['Spies are twice as effective', 'Hard to spy on', 'Force fields +25%'],
      flaws: ['Rivals distrust you', 'Warm, bright worlds are hostile'],
      m: { spy: 2, security: 2, diplo: -10 }, sci: { cyb: 1.15, con: .9, fld: 1.25, lif: .9, pro: 1, wea: 1 }, rivals: ['human'] },
    snorrin: { name: 'Snorrin', adj: 'Snorrin', empire: 'Snorrin Hearthguard', color: '#d63a52', home: 'arid', grades: 'DBCBABCCDDD', star: 'Hearthrug',
      leader: 'Grand Duchess Truffle Grumbold', tag: 'Loyal, loud and well fed',
      blurb: 'Small, wrinkled and certain that every lap in the galaxy is theirs. They make friends quickly, and nobody has ever moved a Snorrin who did not want to move.',
      perks: ['Hard to dislike: rivals warm to you', 'Soldiers defending your worlds +20', 'Population grows 25% faster', 'Life sciences +20%'],
      hello: ['*Snort.* You smell trustworthy. Did you bring anything to eat?', 'Sit. Stay. Let us be friends.', 'Forgive the snoring. The council of elders is in session.'],
      flaws: ['Short of breath: propulsion −30%', 'Naps: research −10%'],
      m: { diplo: 15, guard: 20, growth: 1.25, research: .9 }, sci: { cyb: 1, con: 1.1, fld: 1, lif: 1.2, pro: .7, wea: 1 }, rivals: ['fennari'] }
  };

  const PERSONALITIES = {
    honorable:  { name: 'Honourable', aggr: .8, trust: 15, breaks: 0,   war: 'You broke faith with us. We will answer openly.' },
    ruthless:   { name: 'Ruthless',   aggr: 1.4, trust: -8, breaks: .02, war: 'You have something we want. That is reason enough.' },
    erratic:    { name: 'Erratic',    aggr: 1.1, trust: 0,  breaks: .025, war: 'We woke up today and decided on war. Do not take it personally.' },
    aggressive: { name: 'Aggressive', aggr: 1.6, trust: -5, breaks: .01, war: 'Our fleets have waited long enough. Defend yourselves.' },
    peaceful:   { name: 'Peaceful',   aggr: .45, trust: 12, breaks: 0,   war: 'You leave us no choice, and we regret it.' },
    wary:       { name: 'Wary',       aggr: .9, trust: -15, breaks: .005, war: 'You came too close. It ends here.' }
  };
  const OBJECTIVES = {
    expansionist: { name: 'Expansionist', res: 1, fields: { lif: 1.6, pro: 1.6 } },
    technologist: { name: 'Technologist', res: 1.5, fields: {} },
    industrialist:{ name: 'Industrialist', res: .9, fields: { con: 1.6, cyb: 1.5 } },
    militarist:   { name: 'Militarist', res: .85, fields: { wea: 1.7, fld: 1.4, con: 1.2 } },
    diplomat:     { name: 'Diplomat', res: 1.1, fields: { cyb: 1.2 } }
  };

  const HULLS = [
    { name: 'Small',  space: 40,   hp: 3,   cost: 6,   def: 2 },
    { name: 'Medium', space: 200,  hp: 18,  cost: 26,  def: 1 },
    { name: 'Large',  space: 1000, hp: 90,  cost: 120, def: 0 },
    { name: 'Huge',   space: 5000, hp: 500, cost: 600, def: -1 }
  ];
  // Armour levels: hit point multiplier
  const ARMOR = [null, { name: 'Alloy plate', mult: 1 }, { name: 'Titanium weave', mult: 1.6 }, { name: 'Ceramic lattice', mult: 2.4 },
    { name: 'Diamondoid shell', mult: 3.4 }, { name: 'Collapsed-matter hull', mult: 5 }];

  // type, damage range, space, cost, tier, shots a round, ammunition
  const WEAPONS = {
    laser:   { name: 'Pulse laser', type: 'beam', min: 1, max: 4, space: 10, cost: 3, tier: 0 },
    nuke:    { name: 'Fission missile', type: 'missile', min: 4, max: 4, space: 25, cost: 7, tier: 0, ammo: 5 },
    fission: { name: 'Fission bomb', type: 'bomb', min: 3, max: 12, space: 30, cost: 8, tier: 0 },
    ion:     { name: 'Ion cannon', type: 'beam', min: 3, max: 8, space: 14, cost: 5, tier: 1 },
    hornet:  { name: 'Hornet missile', type: 'missile', min: 8, max: 8, space: 28, cost: 9, tier: 1, ammo: 5 },
    neutron: { name: 'Neutron lance', type: 'beam', min: 5, max: 12, space: 18, cost: 7, tier: 2 },
    fusionb: { name: 'Fusion bomb', type: 'bomb', min: 8, max: 20, space: 34, cost: 11, tier: 2 },
    repeater:{ name: 'Repeater laser', type: 'beam', min: 2, max: 7, shots: 4, space: 34, cost: 13, tier: 3 },
    fusion:  { name: 'Fusion beam', type: 'beam', min: 7, max: 19, space: 24, cost: 10, tier: 3 },
    stinger: { name: 'Stinger missile', type: 'missile', min: 16, max: 16, space: 32, cost: 13, tier: 4, ammo: 5 },
    graviton:{ name: 'Graviton beam', type: 'beam', min: 10, max: 26, space: 30, cost: 13, tier: 4 },
    antib:   { name: 'Antimatter bomb', type: 'bomb', min: 16, max: 42, space: 40, cost: 16, tier: 5 },
    phaser:  { name: 'Phase cutter', type: 'beam', min: 14, max: 36, space: 34, cost: 16, tier: 5 },
    torpedo: { name: 'Singularity torpedo', type: 'missile', min: 38, max: 38, space: 60, cost: 24, tier: 6, ammo: 8 },
    plasma:  { name: 'Plasma arc', type: 'beam', min: 22, max: 56, space: 46, cost: 22, tier: 7 },
    collapse:{ name: 'Collapse bomb', type: 'bomb', min: 30, max: 80, space: 50, cost: 24, tier: 7 },
    nova:    { name: 'Nova lance', type: 'beam', min: 45, max: 130, space: 70, cost: 36, tier: 8 }
  };

  const SPECIALS = {
    colony: { name: 'Colony module', field: 'lif', tier: 0, space: 700, cost: 45, desc: 'Founds a colony, using up the ship' },
    fuel:   { name: 'Reserve fuel pods', field: 'pro', tier: 0, frac: .25, costFrac: .15, desc: 'Range +3 parsecs' },
    repair: { name: 'Repair drones', field: 'con', tier: 4, frac: .12, costFrac: .25, desc: 'Mends 15% of the hull each round' },
    pd:     { name: 'Point-defence net', field: 'fld', tier: 4, frac: .1, costFrac: .2, desc: 'Stops half of incoming missiles' },
    vector: { name: 'Vector thrusters', field: 'pro', tier: 4, frac: .1, costFrac: .2, desc: 'Defence +2' },
    damper: { name: 'Inertial damper', field: 'fld', tier: 5, frac: .1, costFrac: .3, desc: 'Defence +3' },
    cloak:  { name: 'Shroud field', field: 'fld', tier: 7, frac: .15, costFrac: .5, desc: 'Defence +5, and the first strike' }
  };

  // Technologies: [field, tier, id, name, description, effects]
  const T = [
    ['cyb', 1, 'comp1', 'Targeting core I', 'Ship attack +1', { comp: 1 }],
    ['cyb', 1, 'scan5', 'Deep-space scanner', 'See fleets 5 parsecs from your colonies', { scan: 5 }],
    ['cyb', 2, 'ctrl3', 'Robotic foremen', 'Each colonist runs 3 factories', { controls: 3 }],
    ['cyb', 2, 'ecm1', 'Signal scramblers', 'Missile defence +1', { ecm: 1 }],
    ['cyb', 3, 'comp3', 'Targeting core III', 'Ship attack +3', { comp: 3 }],
    ['cyb', 3, 'spy1', 'Listening posts', 'Spies are 50% more effective', { spy: 1.5 }],
    ['cyb', 3, 'scan7', 'Tachyon scanner', 'See fleets 7 parsecs from your colonies', { scan: 7 }],
    ['cyb', 4, 'ctrl4', 'Swarm foremen', 'Each colonist runs 4 factories', { controls: 4 }],
    ['cyb', 4, 'ecm3', 'Ghost emitters', 'Missile defence +3', { ecm: 3 }],
    ['cyb', 5, 'comp5', 'Targeting core V', 'Ship attack +5', { comp: 5 }],
    ['cyb', 5, 'sec1', 'Quantum ciphers', 'Your secrets are twice as hard to steal', { security: 2 }],
    ['cyb', 5, 'scan9', 'Neutrino scanner', 'See fleets 10 parsecs from your colonies', { scan: 10 }],
    ['cyb', 6, 'ctrl5', 'Autonomous foremen', 'Each colonist runs 5 factories', { controls: 5 }],
    ['cyb', 6, 'ecm5', 'Phantom fleet array', 'Missile defence +5', { ecm: 5 }],
    ['cyb', 7, 'comp7', 'Targeting core VII', 'Ship attack +7', { comp: 7 }],
    ['cyb', 7, 'spy2', 'Neural infiltration', 'Spies are three times as effective', { spy: 3 }],
    ['cyb', 8, 'ctrl7', 'Sentient foremen', 'Each colonist runs 7 factories', { controls: 7 }],
    ['cyb', 8, 'comp9', 'Targeting core IX', 'Ship attack +9', { comp: 9 }],

    ['con', 1, 'fac8', 'Modular factories', 'Factories cost 8 instead of 10', { factory: 8 }],
    ['con', 1, 'was8', 'Waste reclaimers', 'Factories pollute 20% less', { waste: .8 }],
    ['con', 2, 'arm2', 'Titanium weave', 'Ships and bases have 1.6 times the hull strength', { armor: 2 }],
    ['con', 2, 'grd1', 'Powered armour', 'Infantry +10', { garm: 10 }],
    ['con', 3, 'fac6', 'Printed factories', 'Factories cost 6', { factory: 6 }],
    ['con', 3, 'was6', 'Closed-loop industry', 'Factories pollute 40% less', { waste: .6 }],
    ['con', 4, 'arm3', 'Ceramic lattice', 'Ships and bases have 2.4 times the hull strength', { armor: 3 }],
    ['con', 4, 'repair', 'Repair drones', 'Ship module: mends 15% of the hull each round', { special: 'repair' }],
    ['con', 5, 'was4', 'Molecular sorting', 'Factories pollute 60% less', { waste: .4 }],
    ['con', 5, 'grd2', 'Combat exoskeletons', 'Infantry +20', { garm: 20 }],
    ['con', 5, 'fac5', 'Seed factories', 'Factories cost 4', { factory: 4 }],
    ['con', 6, 'arm4', 'Diamondoid shell', 'Ships and bases have 3.4 times the hull strength', { armor: 4 }],
    ['con', 7, 'was2', 'Zero-waste industry', 'Factories do not pollute', { waste: 0 }],
    ['con', 7, 'grd3', 'Colossus walkers', 'Infantry +30', { garm: 30 }],
    ['con', 8, 'arm5', 'Collapsed-matter hull', 'Ships and bases have 5 times the hull strength', { armor: 5 }],

    ['fld', 1, 'shd1', 'Deflector I', 'Ship shields absorb 1 damage a hit', { shield: 1 }],
    ['fld', 2, 'psh1', 'Planetary shield', 'Colonies absorb 5 damage a hit', { pshield: 5 }],
    ['fld', 2, 'shd2', 'Deflector II', 'Ship shields absorb 2 damage a hit', { shield: 2 }],
    ['fld', 3, 'shd3', 'Deflector III', 'Ship shields absorb 3 damage a hit', { shield: 3 }],
    ['fld', 3, 'gshd', 'Personal shields', 'Infantry +10', { gshd: 10 }],
    ['fld', 4, 'psh2', 'Planetary shield II', 'Colonies absorb 10 damage a hit', { pshield: 10 }],
    ['fld', 4, 'pd', 'Point-defence net', 'Ship module: stops half of incoming missiles', { special: 'pd' }],
    ['fld', 5, 'shd5', 'Deflector V', 'Ship shields absorb 5 damage a hit', { shield: 5 }],
    ['fld', 5, 'damper', 'Inertial damper', 'Ship module: defence +3', { special: 'damper' }],
    ['fld', 6, 'psh3', 'Planetary shield III', 'Colonies absorb 16 damage a hit', { pshield: 16 }],
    ['fld', 6, 'shd7', 'Deflector VII', 'Ship shields absorb 7 damage a hit', { shield: 7 }],
    ['fld', 7, 'cloak', 'Shroud field', 'Ship module: defence +5 and the first strike', { special: 'cloak' }],
    ['fld', 7, 'shd9', 'Deflector IX', 'Ship shields absorb 9 damage a hit', { shield: 9 }],
    ['fld', 8, 'psh4', 'Planetary bastion', 'Colonies absorb 25 damage a hit', { pshield: 25 }],
    ['fld', 8, 'shd12', 'Deflector XII', 'Ship shields absorb 12 damage a hit', { shield: 12 }],

    ['lif', 1, 'env1', 'Sealed habitats', 'Settle most hostile worlds', { env: 1 }],
    ['lif', 1, 'eco3', 'Bioremediation', 'Cleaning up pollution costs a third less', { eco: 3 }],
    ['lif', 2, 'ter1', 'Terraforming +10', 'Each colony can hold 10M more', { terra: 10 }],
    ['lif', 2, 'clone1', 'Cloning vats', 'New colonists cost half as much', { clone: 10 }],
    ['lif', 3, 'env2', 'Cryo-domes', 'Settle hostile tundra', { env: 2 }],
    ['lif', 3, 'ter2', 'Terraforming +20', 'Each colony can hold 20M more', { terra: 20 }],
    ['lif', 3, 'eco5', 'Engineered microbes', 'Cleaning up pollution costs 60% less', { eco: 5 }],
    ['lif', 4, 'env3', 'Hazard biospheres', 'Settle hostile toxic and inferno worlds', { env: 3 }],
    ['lif', 4, 'soil', 'Living soils', 'Every world holds 25% more', { soil: 1.25 }],
    ['lif', 5, 'ter3', 'Terraforming +40', 'Each colony can hold 40M more', { terra: 40 }],
    ['lif', 5, 'clone2', 'Rapid cloning', 'New colonists cost a quarter as much', { clone: 5 }],
    ['lif', 6, 'env4', 'Radiation-proof cities', 'Settle hostile irradiated worlds', { env: 4 }],
    ['lif', 6, 'eco8', 'Atmospheric scrubbers', 'Cleaning up pollution costs 75% less', { eco: 8 }],
    ['lif', 7, 'atmo', 'Climate mastery', 'Hostile worlds become merely harsh', { atmo: 1 }],
    ['lif', 7, 'ter4', 'Terraforming +60', 'Each colony can hold 60M more', { terra: 60 }],
    ['lif', 8, 'gaia', 'Worldshaping', 'Every world holds 50% more', { soil: 1.5 }],

    ['pro', 1, 'rng4', 'Deuterium cells', 'Range 4 parsecs', { range: 4 }],
    ['pro', 1, 'rng5', 'Tritium cells', 'Range 5 parsecs', { range: 5 }],
    ['pro', 2, 'eng3', 'Fusion drive', 'Speed 3', { engine: 2 }],
    ['pro', 2, 'rng6', 'Metallic hydrogen', 'Range 6 parsecs', { range: 6 }],
    ['pro', 3, 'eng4', 'Ion slipstream', 'Speed 4', { engine: 3 }],
    ['pro', 3, 'rng7', 'Ramscoop', 'Range 7 parsecs', { range: 7 }],
    ['pro', 4, 'vector', 'Vector thrusters', 'Ship module: defence +2', { special: 'vector' }],
    ['pro', 4, 'eng5', 'Antimatter drive', 'Speed 5', { engine: 4 }],
    ['pro', 5, 'rng9', 'Antimatter cells', 'Range 10 parsecs', { range: 10 }],
    ['pro', 5, 'relay', 'Hyperspace relay', 'Redirect fleets in mid-flight', { relay: 1 }],
    ['pro', 6, 'eng6', 'Warp keel', 'Speed 6', { engine: 5 }],
    ['pro', 7, 'rng99', 'Zero-point cells', 'Unlimited range', { range: 99 }],
    ['pro', 8, 'eng8', 'Foldspace drive', 'Speed 7', { engine: 6 }],

    ['wea', 1, 'w_ion', 'Ion cannon', 'Beam, 3 to 8 damage', { weapon: 'ion' }],
    ['wea', 1, 'w_hornet', 'Hornet missile', 'Missile, 8 damage', { weapon: 'hornet' }],
    ['wea', 2, 'w_neutron', 'Neutron lance', 'Beam, 5 to 12 damage', { weapon: 'neutron' }],
    ['wea', 2, 'w_fusionb', 'Fusion bomb', 'Bomb, 8 to 20 damage', { weapon: 'fusionb' }],
    ['wea', 2, 'gun1', 'Coil rifles', 'Infantry +5', { gun: 5 }],
    ['wea', 3, 'w_repeater', 'Repeater laser', 'Beam, 2 to 7 damage, four shots', { weapon: 'repeater' }],
    ['wea', 3, 'w_fusion', 'Fusion beam', 'Beam, 7 to 19 damage', { weapon: 'fusion' }],
    ['wea', 4, 'w_stinger', 'Stinger missile', 'Missile, 16 damage', { weapon: 'stinger' }],
    ['wea', 4, 'w_graviton', 'Graviton beam', 'Beam, 10 to 26 damage', { weapon: 'graviton' }],
    ['wea', 4, 'gun2', 'Fusion rifles', 'Infantry +15', { gun: 15 }],
    ['wea', 5, 'w_antib', 'Antimatter bomb', 'Bomb, 16 to 42 damage', { weapon: 'antib' }],
    ['wea', 5, 'w_phaser', 'Phase cutter', 'Beam, 14 to 36 damage', { weapon: 'phaser' }],
    ['wea', 6, 'w_torpedo', 'Singularity torpedo', 'Missile, 38 damage', { weapon: 'torpedo' }],
    ['wea', 6, 'gun3', 'Plasma rifles', 'Infantry +25', { gun: 25 }],
    ['wea', 7, 'w_plasma', 'Plasma arc', 'Beam, 22 to 56 damage', { weapon: 'plasma' }],
    ['wea', 7, 'w_collapse', 'Collapse bomb', 'Bomb, 30 to 80 damage', { weapon: 'collapse' }],
    ['wea', 8, 'w_nova', 'Nova lance', 'Beam, 45 to 130 damage', { weapon: 'nova' }]
  ];
  const TECH = {};
  T.forEach(([f, t, id, name, desc, fx]) => { TECH[id] = { id, f, t, name, desc, fx }; });

  const STAR_NAMES = ('Achlys Bellow Cairn Dovrin Eskel Fathom Galea Hesper Ilmar Junia Kestrin Lorn Maren Nacre Oriel Pallas Quern Rime Sable Tarn ' +
    'Ulla Vesper Wend Xanthe Yarrow Zenda Altan Brume Corvane Dusk Ember Faro Gilt Harrow Isen Jorah Kelda Lyric Morrow Noor Osprey Petra ' +
    'Runa Solace Thule Umber Vane Wyrd Ansa Brack Calder Delphi ' +
    'Amaris Argent Aster Bastion Belisar Birch Cinder Cobalt Corrin Cygnet Darrow Deneva Drift Elara Elden Emberly Farrow Fenn Flint Garnet Glass Grendel ' +
    'Halcyon Haven Helix Hollis Indra Iona Ithaca Jasper Kepler Keld Lark Lethe Lodestar Lumen Marrow Meridian Mistral Nadir Nimbus Nocturne Obsidian Onyx Opal ' +
    'Paragon Pike Quarry Quill Ravel Rook Rowan Sarn Sorrel Styx Tamsin Teak Thorn Torrin Tully Vega Verity Vigil Wren Zenith Zorya').split(' ');
  const STAR_COLORS = ['#ffe9c4', '#ffd27a', '#ff9d6b', '#cfe0ff', '#9fc4ff', '#f4f1ff'];

  const DIFFICULTY = {
    easy:   { name: 'Relaxed',  desc: 'Rivals produce 25% less', mult: .75, aggr: .7 },
    normal: { name: 'Standard', desc: 'Rivals play by your rules', mult: 1, aggr: 1 },
    hard:   { name: 'Fierce',   desc: 'Rivals produce 30% more', mult: 1.3, aggr: 1.3 }
  };

  H.data = { GALAXIES, BIOMES, BIOME_IDS, GRADES, MINERALS, FIELDS, FIELD_IDS, SPECIES, PERSONALITIES, OBJECTIVES, HULLS, ARMOR,
    WEAPONS, SPECIALS, TECH, STAR_NAMES, STAR_COLORS, DIFFICULTY };
})(globalThis.H = globalThis.H || {});
