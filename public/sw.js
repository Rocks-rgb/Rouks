// Rouks service worker (F-21) — كان هذا الملف نسخة من المانيفست خطأً،
// فلا عمل دون اتصال فعلياً. الآن: ثابت الموقع في ذاكرة مؤقتة، والتنقل
// شبكة أولاً مع رجوع للمخزّن، وطلبات الخادم (WebSocket/API) لا تُمس.
const CACHE = 'rouks-v4';
const CORE = ['/', '/index.html', '/manifest.json', '/face.svg', '/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting())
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
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put('/index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const network = fetch(event.request).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});

// مسار داخلي فقط: '//evil' و'/\\evil' بروتوكول-نسبي يخرج عن الأصل رغم بدئه بـ'/'.
function safeSameOriginPath(value) {
  if (typeof value !== 'string' || value.length > 200) return '/';
  try {
    const u = new URL(value, self.location.origin);
    return u.origin === self.location.origin ? u.pathname + u.search + u.hash : '/';
  } catch { return '/'; }
}

// push حقيقي (موجة ج 8): إشعار من الخادم بعد اشتراك أحمد بموافقته فقط.
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = {}; }
  const title = typeof data.title === 'string' ? data.title.slice(0, 80) : 'Rouks';
  const body = typeof data.body === 'string' ? data.body.slice(0, 240) : '';
  const url = safeSameOriginPath(data.url);
  event.waitUntil(self.registration.showNotification(title, {
    body, icon: '/icon-192.png', badge: '/icon-192.png', dir: 'rtl', lang: 'ar',
    data: { url },
  }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = safeSameOriginPath(event.notification.data && event.notification.data.url);
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((list) => {
        for (const client of list) {
          if ('focus' in client) {
            return ('navigate' in client ? client.navigate(url) : Promise.resolve())
              .then(() => client.focus()).catch(() => client.focus());
          }
        }
        return clients.openWindow(url);
      })
  );
});
