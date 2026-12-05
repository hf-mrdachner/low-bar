// Network-first (see fetch handler), so CACHE never needs bumping. Only change it to drop old entries on purpose.
const CACHE = 'lowbar';
const FILES = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'src/app.js',
  'src/audio.js',
  'src/date.js',
  'src/heatmap.js',
  'src/player.js',
  'src/rotation.js',
  'src/screens.js',
  'src/storage.js',
  'src/streak.js',
  'src/timeline.js',
  'data/exercises.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network first: online you always get the current files (and the cache is refreshed);
// offline, or if the network takes longer than TIMEOUT_MS, the cached copy is served.
const TIMEOUT_MS = 2500;

function fromNetwork(req) {
  return fetch(req).then((res) => {
    if (res.ok && res.type === 'basic') {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
    }
    return res;
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const network = fromNetwork(req);
  const timeout = new Promise((resolve) => setTimeout(resolve, TIMEOUT_MS));
  e.respondWith(
    Promise.race([network.catch(() => undefined), timeout])
      .then((res) => res || caches.match(req))
      .then((res) => res || network)
  );
});
