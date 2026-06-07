/* ShutterStack service worker.
 * Three responsibilities:
 *   1. Precache the shell on install so the app boots offline.
 *   2. Cache-first for static assets; network-only for /api/* so auth and
 *      state stay live.
 *   3. Surface incoming web push messages as native OS notifications.
 */
const CACHE_NAME = 'shutterstack-v1';
const PRECACHE = ['/', '/index.html', '/manifest.json'];

// install — populate the cache with the bare minimum needed to load offline.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE))
  );
  self.skipWaiting();
});

// activate — drop any caches from previous SW versions.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// fetch — split strategy: API requests pass through untouched; navigation
// falls back to cached index when offline; everything else is cache-first.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never cache API calls — auth headers + live state must hit the network.
  if (url.pathname.startsWith('/api/')) return;

  // Navigation: try network first so users get fresh HTML, fall back to the
  // cached shell when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Static assets: serve from cache if we have it, otherwise fetch + cache for next time.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match('/index.html'));
    })
  );
});

// push — incoming web push from the server (web-push library).
// Parses the JSON payload our backend sends and surfaces it as a native notification.
self.addEventListener('push', (event) => {
  let payload = { title: 'ShutterStack', body: 'You have a new notification' };
  try { if (event.data) payload = { ...payload, ...event.data.json() }; }
  catch { if (event.data) payload.body = event.data.text(); }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icons/icon-192.svg',
      badge: '/icons/icon-192.svg',
      data: payload.data || {},
    })
  );
});

// notificationclick — clicking the OS notification focuses an existing
// ShutterStack window (or opens one if none).
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('/');
    })
  );
});
