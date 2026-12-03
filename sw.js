const CACHE_NAME = 'pokedex-dx-offline-v1';
const APP_SHELL = [
    './',
    './index.html'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(APP_SHELL))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
            )
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    const isPokeApi = url.hostname === 'pokeapi.co';
    const isGitHubRaw = url.hostname === 'raw.githubusercontent.com';
    const isSameOrigin = url.origin === self.location.origin;

    if (!isPokeApi && !isGitHubRaw && !isSameOrigin) return;

    event.respondWith(
        caches.open(CACHE_NAME).then(async (cache) => {
            const cached = await cache.match(req, { ignoreSearch: isSameOrigin });
            if (cached) {
                if (isSameOrigin) {
                    fetch(req).then((fresh) => {
                        if (fresh && fresh.ok) cache.put(req, fresh.clone());
                    }).catch(() => {});
                }
                return cached;
            }

            try {
                const networkRes = await fetch(req);
                if (networkRes && (networkRes.ok || networkRes.type === 'opaque')) {
                    cache.put(req, networkRes.clone());
                }
                return networkRes;
            } catch (err) {
                if (req.mode === 'navigate') {
                    const fallback = await cache.match('./index.html');
                    if (fallback) return fallback;
                }
                throw err;
            }
        })
    );
});