
const CACHE_NAME = 'f2-connect-cache-v1';

const CORE_FILES = [
  './',
  './index.html'
];

const ICON_FILES = [
  './icon-192.png',
  './icon-512.png'
];

// نصب و ذخیره فایل‌های اصلی برنامه
self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      await cache.addAll(CORE_FILES);

      // آیکون‌ها در صورت موجود بودن ذخیره می‌شوند
      for (const file of ICON_FILES) {
        try {
          await cache.add(file);
        } catch (error) {
          console.warn('Icon not cached:', file);
        }
      }

      await self.skipWaiting();
    })()
  );
});

// فعال‌سازی نسخه جدید و حذف Cache قدیمی
self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();

      await Promise.all(
        cacheNames
          .filter(name =>
            name.startsWith('f2-connect-cache-') &&
            name !== CACHE_NAME
          )
          .map(name => caches.delete(name))
      );

      await self.clients.claim();
    })()
  );
});

// مدیریت درخواست‌ها و پشتیبانی از حالت آفلاین
self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // درخواست‌های خارجی وارد Cache نمی‌شوند
  if (url.origin !== self.location.origin) return;

  // مدیریت باز شدن صفحات
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);

          if (response && response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put('./index.html', response.clone());
          }

          return response;
        } catch (error) {
          const cachedPage = await caches.match('./index.html');

          if (cachedPage) return cachedPage;

          return new Response(
            'اتصال اینترنت برقرار نیست و نسخه ذخیره‌شده برنامه در دسترس نیست.',
            {
              status: 503,
              headers: {
                'Content-Type': 'text/plain; charset=utf-8'
              }
            }
          );
        }
      })()
    );

    return;
  }

  // منابع محلی: ابتدا Cache و سپس شبکه
  event.respondWith(
    (async () => {
      const cachedResponse = await caches.match(request);

      if (cachedResponse) return cachedResponse;

      try {
        const response = await fetch(request);

        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }

        return response;
      } catch (error) {
        return new Response('', { status: 503 });
      }
    })()
  );
});
