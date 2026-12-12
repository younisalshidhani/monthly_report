// Service Worker لتطبيق تقرير الزيارات الشهرية - v6.6.2
// صفحة التطبيق: من الشبكة أولًا (تصل التحديثات فورًا)، ومن الذاكرة عند انقطاع الإنترنت
// بقية الملفات: من الذاكرة أولًا

const CACHE_NAME = 'visit-report-v6.6.2';
const CACHE_FILES = [
  './',
  './index.html',
  './app.webmanifest',
  './logo-192.png',
  './logo-512.png',
  './logo-apple-180.png',
  './logo-maskable-512.png',
  'https://unpkg.com/pizzip@3.1.6/dist/pizzip.js',
  'https://unpkg.com/pizzip@3.1.6/dist/pizzip-utils.js',
  'https://unpkg.com/docxtemplater@3.42.7/build/docxtemplater.js',
  'https://cdnjs.cloudflare.com/ajax/libs/FileSaver.js/2.0.5/FileSaver.min.js',
];

// التثبيت: تخزين الملفات متجاوزًا ذاكرة المتصفح المؤقتة (حتى لا تُخزَّن نسخة قديمة)
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(CACHE_FILES.map((url) =>
        cache.add(new Request(url, { cache: 'reload' })).catch((err) => console.warn('تعذّر تخزين', url, err))
      ))
    )
  );
  self.skipWaiting();
});

// التفعيل: حذف الذاكرة القديمة
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

function isAppPage(request) {
  if (request.mode === 'navigate') return true;
  const url = new URL(request.url);
  return url.origin === self.location.origin && (url.pathname.endsWith('/') || url.pathname.endsWith('/index.html'));
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  // صفحة التطبيق: الشبكة أولًا
  if (isAppPage(request)) {
    event.respondWith(
      fetch(request, { cache: 'no-store' }).then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', clone));
        }
        return response;
      }).catch(() =>
        caches.match('./index.html').then((cached) => cached || caches.match('./'))
      )
    );
    return;
  }

  // ملفات التطبيق نفسه (الأيقونات والـ manifest): الشبكة أولًا
  if (new URL(request.url).origin === self.location.origin) {
    event.respondWith(
      fetch(request, { cache: 'no-cache' }).then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      }).catch(() => caches.match(request))
    );
    return;
  }

  // المكتبات الخارجية: الذاكرة أولًا
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      });
    })
  );
});

// عند النقر على الإشعار: افتح التطبيق
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('./');
      }
    })
  );
});

self.addEventListener('notificationclose', () => {});
