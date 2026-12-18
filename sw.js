/* Kemal Öğretmenim: site çapında çevrimdışı yedek.
   Her istek önce ağdan alınır; ağ yoksa daha önce açılmış sayfa ve dosyaların
   son kopyası gösterilir. Hesap verisi (Supabase), Netlify fonksiyonları,
   yönetim sayfaları ve büyük dosyalar (PDF, APK, video) önbelleğe alınmaz. */
const VERSION = '20261218-1';
const CACHE = 'kemal-site-' + VERSION;
const OFFLINE_URL = '/offline.html';
const PRECACHE = [OFFLINE_URL, '/js/site-theme.js?v=20261217', '/css/site-theme.css?v=20261030-glass', '/css/theme-control.css?v=20261217', '/assets/akvaryum/canlilar/web-v1/palyaco-baligi.webp', '/manifest.webmanifest'];
const MAX_ENTRIES = 400;
const MAX_BYTES = 6 * 1024 * 1024;
const SKIP_PATH = /^\/(admin\/|\.netlify\/|api\/|sinav_sitesi\/admin)/;
const SKIP_EXT = /\.(pdf|apk|aab|mp4|webm|mov|zip|tahta)$/i;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(PRECACHE.map(async path => {
      try {
        const response = await fetch(path, { cache: 'reload', credentials: 'same-origin' });
        if (response.ok) await cache.put(path, response);
      } catch (error) { /* çevrimdışı sayfa yine de ilk ziyarette yeniden denenir */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('kemal-site-') && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function trim(cache) {
  const keys = await cache.keys();
  const extra = keys.length - MAX_ENTRIES;
  for (let i = 0; i < extra; i += 1) {
    if (new URL(keys[i].url).pathname === OFFLINE_URL) continue;
    await cache.delete(keys[i]);
  }
}

function cacheable(request, response) {
  if (!response || !response.ok || response.type !== 'basic') return false;
  if (response.headers.get('Cache-Control') && /no-store/i.test(response.headers.get('Cache-Control'))) return false;
  const length = Number(response.headers.get('Content-Length') || 0);
  if (length > MAX_BYTES) return false;
  const type = response.headers.get('Content-Type') || '';
  return !/application\/(pdf|vnd\.android|octet-stream|zip)|video\//i.test(type);
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (SKIP_PATH.test(url.pathname) || SKIP_EXT.test(url.pathname) || url.pathname === '/sw.js') return;
  if (request.headers.get('range')) return;
  const isPage = request.mode === 'navigate';
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (cacheable(request, response)) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy).then(() => trim(cache))).catch(() => {}));
      }
      return response;
    } catch (error) {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(request) || (isPage ? await cache.match(request, { ignoreSearch: true }) : null);
      if (hit) return hit;
      if (isPage) {
        const offline = await cache.match(OFFLINE_URL);
        if (offline) return offline;
      }
      return Response.error();
    }
  })());
});
