// Compares tactical battles between computer commanders with automatic battles
for (const f of ['data', 'engine', 'ai', 'tactics']) require('./' + f + '.js');
const { engine: E, tactics: T, data: D } = H; let agree = 0, n = 0, rounds = 0, aw = [0, 0], ms = 0, left = 0, worst = 0;
for (let k = 0; k < (+process.argv[2] || 150); k++) {
  const G = E.newGame({ seed: k * 31 + 5, species: Object.keys(D.SPECIES)[k % 11], rivals: 2, sim: true });
  const ids = Object.keys(D.TECH), lvl = 1 + k % 7;
  for (const e of G.empires) for (const id of ids) if (D.TECH[id].t <= lvl && E.rnd(G) < .7) e.known[id] = 1;
  const star = G.stars[G.empires[1].home]; star.bases = k % 3 ? 0 : 3 + k % 8; star.shield = k % 3 ? 0 : 5;
  const side = i => { const e = G.empires[i], st = []; for (const [r, h] of [['warship', 1], ['warship', 2], ['bomber', 1], ['missile', 1]]) if (E.rnd(G) < .7 || r === 'warship' && h === 1) { const d = E.addDesign(e, E.autoDesign(e, r, h)); st.push(E.stackOf(G, e, d, 1 + Math.floor(E.rnd(G) * (h > 1 ? 5 : 20)))); } return { e: i, stacks: st, retreats: true, planet: false }; };
  const A = side(0), B = side(1); if (star.bases) { B.stacks.push(E.planetStack(G, star)); B.planet = true; }
  const copy = x => JSON.parse(JSON.stringify(x));
  let p = 0; for (let i = 0; i < 11; i++) p += E.fight(G, copy(A), copy(B)).winner === 0;
  const t = Date.now(), b = T.create(G, copy(A), copy(B)), r = T.runOut(b), dt = Date.now() - t; ms += dt; worst = Math.max(worst, dt);
  for (const u of b.units) if (!(u.s.n >= 0) || !(u.s.dmg >= 0)) throw Error('bad stack');
  aw[0] += p > 5; aw[1] += r.winner === 0; rounds += b.round; left += r.left >= 0;
  if (p === 0 || p === 11) { n++; agree += (p > 5) === (r.winner === 0); }
}
console.log({ clear: n, agree: (agree / n).toFixed(2), attackerWins: aw, rounds: (rounds / (+process.argv[2] || 150)).toFixed(1), retreats: left, msPerBattle: (ms / (+process.argv[2] || 150)).toFixed(1), worst });
