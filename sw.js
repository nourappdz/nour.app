const CACHE = 'nour-v1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('nour-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// App files and fonts: newest from the network, saved copy when offline.
// Quran and prayer requests are left to the app, which stores what it needs.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (e.request.method !== 'GET' || (url.origin !== location.origin && !font)) return;
  const network = fetch(e.request).then(async res => {
    if (res.ok || res.type === 'opaque') await (await caches.open(CACHE)).put(e.request, res.clone());
    return res;
  });
  const saved = async () => (await caches.match(e.request)) || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined);
  // On a very slow connection, show the saved copy after 3 seconds instead of waiting.
  const slow = new Promise(done => setTimeout(done, 3000)).then(saved).then(copy => copy || network);
  e.waitUntil(network.catch(() => {}));
  e.respondWith(Promise.race([network, slow]).catch(async () => (await saved()) || Response.error()));
});
