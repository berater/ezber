// Ezber service worker: uygulamayı ve açılan Kur'an sayfalarını internetsiz kullanılabilir tutar.
const VERSION = 'ezber-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './data/index.json', './icons/icon-192.png'];
const HAYRAT = 'https://kuran.hayrat.com.tr/Sayfalar/';
const HAYRAT_MAX = 200;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== 'ezber-hayrat').map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(req) {
  const cache = await caches.open(VERSION);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req)) || (await cache.match('./index.html')) || Response.error();
  }
}

async function cacheFirst(req, cacheName = VERSION) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(req);
  const fresh = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    })
    .catch(() => hit);
  return hit || fresh;
}

async function hayrat(req) {
  const cache = await caches.open('ezber-hayrat');
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') {
    await cache.put(req, res.clone());
    const keys = await cache.keys();
    for (const k of keys.slice(0, Math.max(0, keys.length - HAYRAT_MAX))) await cache.delete(k);
  }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.href.startsWith(HAYRAT)) return e.respondWith(hayrat(req));
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') return e.respondWith(cacheFirst(req));
  if (url.origin !== location.origin) return;
  if (url.pathname.includes('/api/')) return;
  if (req.mode === 'navigate') return e.respondWith(networkFirst(req));
  if (url.pathname.includes('/assets/')) return e.respondWith(cacheFirst(req));
  return e.respondWith(staleWhileRevalidate(req));
});
