// Writes the list of game files and their hashes into sw.js. Run `node tools/stamp.js` after any change to the game.
// `node tools/stamp.js --check` changes nothing and fails if the list is out of date.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..');
const FILES = ['index.html', 'style.css', 'fonts/fonts.css', 'fonts/schibsted-grotesk.woff2', 'data.js', 'engine.js', 'ai.js', 'tactics.js', 'art.js', 'sound.js', 'ending.js', 'tactical.js', 'app.js', 'tutorial.js', 'encyclopedia.js', 'ui.js',
  'three.min.js', 'music.mp3', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'];
const list = FILES.map(f => `  '${f}': '${crypto.createHash('sha256').update(fs.readFileSync(path.join(root, f))).digest('hex').slice(0, 16)}'`).join(',\n');
const sw = path.join(root, 'sw.js'), old = fs.readFileSync(sw, 'utf8');
const now = old.replace(/\/\/ STAMP\n[\s\S]*?\/\/ END STAMP/, `// STAMP\nconst FILES = {\n${list}\n};\n// END STAMP`);
if (process.argv.includes('--check')) { if (now !== old) { console.error('sw.js is out of date: run node tools/stamp.js'); process.exit(1); } } else fs.writeFileSync(sw, now);
console.log(now === old ? 'Up to date' : 'Stamped');
