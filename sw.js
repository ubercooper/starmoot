/* Starmoot: keeps the whole game on the device so that it plays offline.
   FILES maps each file to a hash of its contents. `node tools/stamp.js` rewrites it: run that after any change to the game.
   A new version downloads only the files that changed, and takes over the next time the game is opened. */
// STAMP
const FILES = {
  'index.html': 'a119b1704f61f797',
  'style.css': '0eeb9103c3d34d01',
  'fonts/fonts.css': 'e62ed968cf546c14',
  'fonts/schibsted-grotesk.woff2': '3d16eed58406f52a',
  'data.js': '1ccc67aea53f36e7',
  'engine.js': 'cb662e10c29a53b2',
  'ai.js': '23d6d45703e0f6a7',
  'tactics.js': '194e4e51a20593db',
  'art.js': '08762a068c1bc452',
  'sound.js': '673bfc04320b3a9c',
  'ending.js': 'b37d7980d3f49c40',
  'tactical.js': '07f96a20062143dc',
  'app.js': '30623dc12b898398',
  'tutorial.js': 'db488f6d587941d4',
  'encyclopedia.js': 'eddab68f6a6cf5e9',
  'ui.js': 'b7da6f37fa8e9d3a',
  'three.min.js': '9274bbcec8d96168',
  'music.mp3': '27aae87467df219b',
  'manifest.webmanifest': '5b35ce15c4f7391f',
  'icons/icon-192.png': 'd49d2bc09989cc6f',
  'icons/icon-512.png': '024688bc3fc937fb',
  'icons/maskable-512.png': '9b918bc908a7074e',
  'icons/apple-touch-icon.png': 'eb769826eebbd996'
};
// END STAMP
const CACHE = 'starmoot';
const base = new URL('./', self.location).href;
const key = path => base + path + '?v=' + FILES[path];

async function keep(cache, path) {
  if (await cache.match(key(path))) return;
  const res = await fetch(base + path, { cache: 'reload' });
  if (!res.ok) throw Error(path + ' answered ' + res.status);
  const data = await res.clone().arrayBuffer();
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
  if (hash !== FILES[path]) throw Error(path + ' is from another version'); // the site is mid-update: the browser tries again later
  await cache.put(key(path), res);
}
self.addEventListener('install', ev => ev.waitUntil(caches.open(CACHE).then(c => Promise.all(Object.keys(FILES).map(p => keep(c, p))))));
self.addEventListener('activate', ev => ev.waitUntil((async () => {
  const c = await caches.open(CACHE), want = new Set(Object.keys(FILES).map(key));
  for (const r of await c.keys()) if (!want.has(r.url)) await c.delete(r);
  await self.clients.claim();
})()));
self.addEventListener('message', ev => { if (ev.data === 'take over') self.skipWaiting(); });

// Audio players ask for pieces of the music, and Safari plays nothing unless it gets them
async function piece(res, range) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(range), blob = await res.blob(), n = blob.size;
  if (!m || (!m[1] && !m[2])) return new Response(blob, { headers: res.headers });
  const from = m[1] ? +m[1] : Math.max(0, n - m[2]), to = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${n}` } });
  return new Response(blob.slice(from, to + 1), { status: 206, headers: { 'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg', 'Content-Range': `bytes ${from}-${to}/${n}`, 'Content-Length': String(to - from + 1), 'Accept-Ranges': 'bytes' } });
}
self.addEventListener('fetch', ev => {
  const url = ev.request.url.split(/[?#]/)[0];
  if (ev.request.method !== 'GET' || !url.startsWith(base)) return;
  const path = url.slice(base.length) || 'index.html';
  if (!Object.hasOwn(FILES, path)) return;
  ev.respondWith((async () => {
    const res = await (await caches.open(CACHE)).match(key(path)), range = ev.request.headers.get('range');
    if (!res) return fetch(ev.request);
    return range ? piece(res, range) : res;
  })());
});
