/* ═══════════════════════════════════════════════════════════
   SHADOW OF SALEM — sw.js (service worker)

   • App files          network-first, cached copy when offline or slow.
                        Deploys show up on the next load; no version bump
                        is needed when app.js / style.css / etc. change.
   • Google Fonts       cached after first use.

   When adding a new app file or game, add it to APP_SHELL.
═══════════════════════════════════════════════════════════ */

// Caches are shared by every app on the same origin, so only ever touch
// caches that start with this prefix.
const PREFIX       = 'shadow-of-salem-';
const STATIC_CACHE = PREFIX + 'static-v3';

const NETWORK_TIMEOUT = 4000; // ms before falling back to a cached copy

const APP_SHELL = [
  './',
  'style.css',
  'app.js',
  'console.js',
  'games/bat-cave.js',
  'games/bell-candle.js',
  'games/broom-duel.js',
  'games/broom-rally.js',
  'games/broom-squadron.js',
  'games/bumper-island.js',
  'games/castle-race.js',
  'games/cauldron-pinball.js',
  'games/comet-storm.js',
  'games/crate-keeper.js',
  'games/crypt-of-ash.js',
  'games/dream-flyer.js',
  'games/frost-run.js',
  'games/ghost-bomber.js',
  'games/ghost-halls.js',
  'games/glass-breaker.js',
  'games/grave-brawl.js',
  'games/grave-golf.js',
  'games/haunted-hoops.js',
  'games/haunted-ladders.js',
  'games/index.js',
  'games/kit.js',
  'games/lantern-quest.js',
  'games/midnight-crossing.js',
  'games/mine-cart.js',
  'games/monster-dance.js',
  'games/moon-duel.js',
  'games/moon-fishing.js',
  'games/moon-leap.js',
  'games/moon-marble.js',
  'games/night-wing.js',
  'games/phantom-patrol.js',
  'games/platformer.js',
  'games/poly.js',
  'games/potion-swap.js',
  'games/pumpkin-bowling.js',
  'games/pumpkin-catch.js',
  'games/pumpkin-patrol.js',
  'games/pumpkin-tanks.js',
  'games/raven-raid.js',
  'games/rune-fall.js',
  'games/salem-kart.js',
  'games/salem-run.js',
  'games/salem-serpent.js',
  'games/shadow-dash.js',
  'games/sky-castle.js',
  'games/spirit-tamer.js',
  'games/sprites.js',
  'games/star-islands.js',
  'games/storm-riders.js',
  'games/tower-guard.js',
  'games/witch-garden.js',
  'games/witch-hunt.js',
  'pwa.js',
  'manifest.json',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

const SCOPE = new URL(self.registration.scope);
const INDEX = SCOPE.href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(STATIC_CACHE);
    await cache.addAll(APP_SHELL.map(path => new Request(path, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && name !== STATIC_CACHE) await caches.delete(name);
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
    event.respondWith(networkFirst(event, isIndex ? INDEX : request));
    return;
  }

  if (url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (url.hostname === 'fonts.googleapis.com') {
    event.respondWith(networkFirst(event, request));
  }
});

async function networkFirst(event, key) {
  const { request } = event;
  const cache = await caches.open(STATIC_CACHE);

  // 'no-cache' revalidates with the server so a deploy never mixes old and new
  // app files.
  const network = fetch(request, { cache: 'no-cache' }).then(async response => {
    // If storage is full, still serve the response.
    if (response.ok) await cache.put(key, response.clone()).catch(() => {});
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
