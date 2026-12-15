// Service worker da build web (PWA instalável).
const CACHE = 'gf-web-1.1.28-dev1';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './laureta.sub15',
  './laureta.js',
  './exc.js',
  './adscomplement.js',
  './assets/three.module.js',
  './src/game/main.js',
  './src/game/player.js',
  './src/game/world.js',
  './gamelogic/main.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all(ASSETS.map((url) => caches.open(CACHE).then((c) => c.add(url).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  // Não cachear API do editor nem páginas do editor (dados dinâmicos).
  if (url.pathname.startsWith('/api/') || url.pathname.endsWith('/editor.html') || url.pathname.endsWith('/editor.js') || url.pathname.endsWith('/editor.css')) {
    event.respondWith(fetch(event.request));
    return;
  }
  event.respondWith((async () => {
    const cached = await caches.match(event.request);
    try {
      const res = await fetch(event.request);
      if (res && res.ok && (url.protocol === 'http:' || url.protocol === 'https:')) {
        const copy = res.clone();
        const cache = await caches.open(CACHE);
        cache.put(event.request, copy).catch(() => {});
      }
      return res;
    } catch (_err) {
      if (cached) return cached;
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    }
  })());
});
