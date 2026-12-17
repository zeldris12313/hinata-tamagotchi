const ASSET_CACHE = 'hinata-assets-v3';
const HTML_CACHE = 'hinata-html-v3';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== ASSET_CACHE && k !== HTML_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('push', (event) => {
  let data = { title: '日向翔陽 🏐', body: '哥哥，我有新訊息畀你！', icon: './assets/chibiSchool.png', url: './' };
  try {
    if (event.data) {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    }
  } catch (_) {
    try { data.body = event.data.text(); } catch (__) {}
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: data.icon || './assets/chibiSchool.png',
      badge: './icon.png',
      tag: data.tag || 'hinata-msg',
      renotify: true,
      data: { url: data.url || './' }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) {
          const target = new URL(targetUrl, self.location.href).href;
          if (client.url !== target && 'navigate' in client) {
            return client.navigate(target).then((c) => (c || client).focus()).catch(() => client.focus());
          }
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Cache Tailwind CDN, Firebase SDK & Google Fonts in ASSET_CACHE for instant zero-network-wait boot on iOS PWA
  if (url.hostname === 'cdn.tailwindcss.com' || url.hostname === 'www.gstatic.com' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        let fresh;
        try { fresh = await fetch(req); } catch (_) {
          // Offline with a changed ?v= : serve the same image from cache.
          const stale = await cache.match(req, { ignoreSearch: true });
          if (stale) return stale;
          throw _;
        }
        if (fresh && fresh.ok) await cache.put(req, fresh.clone());
        return fresh;
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (req.headers.has('range') || /\.mp4$/i.test(url.pathname)) return;

  if (url.pathname.includes('/assets/') || /\.(png|jpg|jpeg|webp|gif)$/i.test(url.pathname)) {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        let fresh;
        try { fresh = await fetch(req); } catch (_) {
          // Offline with a changed ?v= : serve the same image from cache.
          const stale = await cache.match(req, { ignoreSearch: true });
          if (stale) return stale;
          throw _;
        }
        if (fresh && fresh.ok) {
          const keys = await cache.keys();
          for (const k of keys) {
            try {
              const ku = new URL(k.url);
              if (ku.pathname === url.pathname && k.url !== req.url) {
                await cache.delete(k);
              }
            } catch (_) {}
          }
          await cache.put(req, fresh.clone());
        }
        return fresh;
      })
    );
    return;
  }

  if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html')) {
    const baseUrl = url.origin + url.pathname;
    const isForceRefresh = url.searchParams.has('v');
    if (isForceRefresh) {
      event.respondWith(
        fetch(req, { cache: 'no-store' })
          .then((fresh) => {
            if (fresh && fresh.ok) {
              const copy = fresh.clone();
              caches.open(HTML_CACHE).then((c) => c.put(baseUrl, copy));
            }
            return fresh;
          })
          .catch(() => caches.open(HTML_CACHE).then(async (c) => (await c.match(baseUrl)) || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })))
      );
      return;
    }
    // Stale-While-Revalidate: return cached HTML in <5ms (prevents iOS white flash on background reload) and update in background
    event.respondWith(
      caches.open(HTML_CACHE).then(async (cache) => {
        const cached = (await cache.match(baseUrl)) || (await cache.match(req));
        const netPromise = fetch(baseUrl, { cache: 'no-store' })
          .then((fresh) => {
            if (fresh && fresh.ok) cache.put(baseUrl, fresh.clone());
            return fresh;
          })
          .catch(() => null);
        if (cached) {
          event.waitUntil(netPromise);
          return cached;
        }
        return (await netPromise) || cached || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      })
    );
  }
});
