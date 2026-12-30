/* ═══════════════════════════════════════════════════════════
   SHADOW OF SALEM — sw.js (service worker)

   • App files          network-first, cached copy when offline or slow.
                        Deploys show up on the next load; no version bump
                        is needed when app.js / style.css / etc. change.
   • Firebase SDK       cache-first (URLs are versioned and never change).
   • Google Fonts       cached after first use.
   • Images             network-first, most recent MAX_IMAGES kept offline.
   • Firestore, Auth and uploads are never intercepted.

   When adding a new app file or game, add it to APP_SHELL.
   When upgrading Firebase, change SDK_BASE here, in firebase.js and app.js.
═══════════════════════════════════════════════════════════ */

// Caches are shared by every app on the same origin, so only ever touch
// caches that start with this prefix.
const PREFIX       = 'shadow-of-salem-';
const STATIC_CACHE = PREFIX + 'static-v2';
const IMAGE_CACHE  = PREFIX + 'images-v2';

const MAX_IMAGES      = 60;
const NETWORK_TIMEOUT = 4000; // ms before falling back to a cached copy

const SDK_BASE = 'https://www.gstatic.com/firebasejs/12.19.0/';

const APP_SHELL = [
  './',
  'style.css',
  'app.js',
  'console.js',
  'games/bell-candle.js',
  'games/broom-duel.js',
  'games/castle-race.js',
  'games/crypt-of-ash.js',
  'games/glass-breaker.js',
  'games/index.js',
  'games/kit.js',
  'games/platformer.js',
  'games/raven-raid.js',
  'games/rune-fall.js',
  'games/salem-run.js',
  'games/sprites.js',
  'games/witch-hunt.js',
  'firebase.js',
  'storage.js',
  'pwa.js',
  'manifest.json',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

// The app cannot boot without these.
const SDK_FILES = ['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'];

const SCOPE = new URL(self.registration.scope);
const INDEX = SCOPE.href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(STATIC_CACHE);
    await Promise.all([
      cache.addAll(APP_SHELL.map(path => new Request(path, { cache: 'reload' }))),
      cache.addAll(SDK_FILES.map(file => SDK_BASE + file)),
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keep = [STATIC_CACHE, IMAGE_CACHE];
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && !keep.includes(name)) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('range')) return;

  const url = new URL(request.url);

  if (url.origin === SCOPE.origin) {
    if (!url.pathname.startsWith(SCOPE.pathname)) return;
    const path    = url.pathname.slice(SCOPE.pathname.length);
    const isIndex = path === '' || path === 'index.html';

    if (request.mode === 'navigate' && !isIndex) {
      // Unknown page: let the server answer, open the app if it can't.
      event.respondWith(fetch(request).catch(() => caches.match(INDEX)));
      return;
    }
    event.respondWith(networkFirst(event, STATIC_CACHE, isIndex ? INDEX : request));
    return;
  }

  if (url.href.startsWith(SDK_BASE) || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (url.hostname === 'fonts.googleapis.com') {
    event.respondWith(networkFirst(event, STATIC_CACHE, request));
    return;
  }

  if (request.destination === 'image' && url.protocol === 'https:') {
    event.respondWith(networkFirst(event, IMAGE_CACHE, request));
  }
});

async function networkFirst(event, cacheName, key) {
  const { request } = event;
  const cache = await caches.open(cacheName);

  // 'no-cache' revalidates with the server so a deploy never mixes old and new
  // app files. Media URLs are immutable, so images use the normal HTTP cache.
  const init = cacheName === STATIC_CACHE ? { cache: 'no-cache' } : undefined;

  const network = fetch(request, init).then(async response => {
    // Cross-origin images are opaque: usable, but their status is hidden.
    if (response.ok || (cacheName === IMAGE_CACHE && response.type === 'opaque')) {
      try {
        await cache.put(key, response.clone());
        if (cacheName === IMAGE_CACHE) await trim(cache, MAX_IMAGES);
      } catch (_) { /* storage full — still serve the response */ }
    }
    return response;
  });
  // Let a slow response finish updating the cache after we have answered.
  event.waitUntil(network.catch(() => {}));

  const cached = await cache.match(key, { ignoreVary: true });
  if (!cached) return network;

  return Promise.race([
    network.then(r => (r.status >= 500 ? cached : r), () => cached),
    new Promise(resolve => setTimeout(resolve, NETWORK_TIMEOUT, cached)),
  ]);
}

async function cacheFirst(request) {
  const cache  = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request, { ignoreVary: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone()).catch(() => {});
  return response;
}

async function trim(cache, max) {
  const keys = await cache.keys(); // oldest first
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map(k => cache.delete(k)));
}
