const CACHE_NAME = 'disorder-pwa-v3';
const ASSETS_CACHE_NAME = 'disorder-pwa-assets-v1';
const APP_SHELL = [
  '/',
  '/index.html',
  '/theme-init.js',
  '/manifest.webmanifest',
  '/favicon.png',
  '/favicon.svg',
  '/logo-disorder-sm.webp',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

function offlineFallback(status = 504, text = '') {
  return new Response(text, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && key !== ASSETS_CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith('/socket.io') ||
    url.pathname.startsWith('/api/') ||
    url.pathname === '/health' ||
    url.pathname === '/ready'
  ) {
    return;
  }

  if (req.mode === 'navigate') {
    // Static standalone pages (e.g. /privacy.html) must NEVER overwrite the SPA /index.html cache!
    const isStandaloneHtml =
      url.pathname.endsWith('.html') && url.pathname !== '/index.html';

    if (isStandaloneHtml) {
      event.respondWith(
        fetch(req)
          .then((res) => {
            if (res.ok) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
            }
            return res;
          })
          .catch(() =>
            caches.match(req).then((cached) => cached || offlineFallback(503, 'Offline'))
          )
      );
      return;
    }

    event.respondWith(
      fetch(req)
        .then((res) => {
          const contentType = (res.headers.get('content-type') || '').toLowerCase();
          if (res.ok && contentType.includes('text/html')) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put('/index.html', clone)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches
            .match('/index.html')
            .then((cached) => cached || caches.match('/'))
            .then((cached) => cached || offlineFallback(503, 'Offline'))
        )
    );
    return;
  }

  // Immutable content-hashed Vite chunks under /assets/ -> Cache-First with safe offline fallback
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req)
          .then((res) => {
            const contentType = (res.headers.get('content-type') || '').toLowerCase();
            if (res.ok && !contentType.includes('text/html')) {
              const clone = res.clone();
              caches.open(ASSETS_CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
            }
            return res;
          })
          .catch(() => offlineFallback(504));
      })
    );
    return;
  }

  // Unhashed visual assets -> Stale-While-Revalidate so updated icons/avatars/frames refresh cleanly
  if (
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/avatars/') ||
    url.pathname.startsWith('/frames/') ||
    url.pathname.startsWith('/banners/')
  ) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          const networkPromise = fetch(req)
            .then((res) => {
              const contentType = (res.headers.get('content-type') || '').toLowerCase();
              if (res.ok && !contentType.includes('text/html')) {
                cache.put(req, res.clone()).catch(() => {});
              }
              return res;
            })
            .catch(() => cached || offlineFallback(504));

          if (cached) {
            event.waitUntil(networkPromise.catch(() => {}));
            return cached;
          }
          return networkPromise;
        })
      )
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        // P0-B Fix: Never cache SPA text/html fallback for non-navigation static requests!
        if (res.ok && !contentType.includes('text/html')) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((cached) => cached || offlineFallback(504))
      )
  );
});
