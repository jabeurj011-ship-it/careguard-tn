const CACHE_NAME = 'soinsdar-tn-v322';
const SHELL_ASSETS = [
  './', './index.html', './manifest.json', './shared.js',
  './senior.html', './family.html', './nurse.html',
  './ambulance.html', './equipment.html', './kine.html',
  './icon-192.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const CDN_HOSTS = ['cdn.tailwindcss.com', 'cdn.jsdelivr.net'];
  if (CDN_HOSTS.includes(url.hostname)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req).then((res) => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        }).catch(() => cached);
        return cached || net;
      })
    );
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('.js') || url.pathname.endsWith('.css') || url.pathname.endsWith('/')) {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req))
  );
});

self.addEventListener('message', (event) => {
  if (event.origin && event.origin !== self.location.origin) return;
  const data = event.data || {};
  if (data.type === 'SHOW_NOTIFICATION' && self.registration) {
    event.waitUntil(
      self.registration.showNotification(String(data.title || 'SOINSDAR').replace(/CareGuard/gi, 'SOINSDAR'), {
        body: data.body || '',
        tag: data.tag || 'careguard-alert',
        icon: './icon-192.png',
        badge: './icon-192.png',
        vibrate: [500, 200, 500, 200, 700],
        renotify: true,
        requireInteraction: true,
        data: { url: data.url || './' }
      })
    );
  }
});

self.addEventListener('push', (event) => {
  let payload = { title: '🚨 SOINSDAR', body: 'تنبيه جديد في التطبيق', tag: 'soinsdar-push', url: './' };
  try {
    if (event.data) payload = Object.assign(payload, event.data.json());
  } catch (_) {
    try { if (event.data) payload.body = event.data.text(); } catch (__) {}
  }
  payload.title = String(payload.title || 'SOINSDAR').replace(/CareGuard/gi, 'SOINSDAR');
  payload.body = String(payload.body || '').replace(/CareGuard/gi, 'SOINSDAR').replace(/Missed medication:/gi, 'دواء فائت:');
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(payload.title, {
        body: payload.body,
        tag: payload.tag || 'careguard-push',
        icon: './icon-192.png',
        badge: './icon-192.png',
        vibrate: [500, 200, 500, 200, 700],
        renotify: true,
        requireInteraction: true,
        silent: false,
        data: { url: payload.url || './' }
      }),
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
        clients.forEach((c) => {
          try { c.postMessage({ type: 'CG_PUSH_ALERT', payload }); } catch (_) {}
        });
      })
    ])
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const c of clients) {
        if (c.url && c.url.indexOf(targetUrl.replace('./', '')) !== -1 && 'focus' in c) {
          return c.focus();
        }
      }
      if (clients.length > 0 && 'focus' in clients[0]) {
        return clients[0].focus();
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'soinsdar-bg-sync') {
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
        clients.forEach((c) => {
          try { c.postMessage({ type: 'CG_PUSH_ALERT', payload: { source: 'periodicsync' } }); } catch (_) {}
        });
      })
    );
  }
});
