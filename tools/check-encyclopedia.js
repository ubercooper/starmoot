// Checks the encyclopedia without a browser: every link leads somewhere, and nothing in the game is missing from it.
const path = require('path'), root = path.join(__dirname, '..');
for (const f of ['data', 'engine', 'art', 'encyclopedia']) require(path.join(root, f + '.js'));
const { data: D, encyclopedia: C, engine: E } = globalThis.H, bad = [];
function scan(when) {
  for (const e of Object.values(C.ALL)) {
    const html = C.bodyOf(e);
    if (/undefined|NaN|\[object/.test(html)) bad.push(`${e.id} has a gap in its text ${when}`);
    if (/\[[a-z]+:/.test(html)) bad.push(`${e.id} has a link that was not recognised`);
    for (const [, id] of html.matchAll(/data-wiki="([^"]+)"/g)) if (!C.ALL[id] && !(id.startsWith('cat:') && C.CATS[id.slice(4)])) bad.push(`${e.id} links to ${id}, which does not exist`);
    for (const id of e.see) if (!C.ALL[id]) bad.push(`${e.id} mentions ${id}, which does not exist`);
    if (!e.sum || !e.title) bad.push(`${e.id} needs a title and a summary`);
  }
}
scan('with no game open');
const G = E.newGame({ seed: 5, species: 'human', rivals: 3 }); globalThis.H.ui = { state: () => G };
for (const o of G.empires.slice(1)) G.empires[0].contact[o.id] = 1;
E.learn(G, G.empires[0], 'comp3'); E.learn(G, G.empires[1], 'shd1');
scan('in a game');
for (const id in D.TECH) { if (!C.STORY[id]) bad.push(`${id} has no story`); if (!C.LINES[C.lineOf(D.TECH[id])]) bad.push(`${id} belongs to no line of the tree`); }
for (const id in D.SPECIES) if (!C.PLAY[id]) bad.push(`${id} has no advice`);
for (const id of D.BIOME_IDS) if (!C.LAND[id]) bad.push(`${id} has no description`);
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`${Object.keys(C.ALL).length} entries, no gaps`);
