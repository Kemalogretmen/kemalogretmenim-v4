// Opens the app without internet. Online, every file is checked against the
// server first, so a new version on Netlify shows up at the next start.
const CACHE = 'sanal-optik-files-v1';
const WAIT_MS = 5000;

const START_FILES = ['./', 'index.html', 'manifest.json', 'version.json', 'favicon.png'];
const SOUNDS = [
  'bedside_alarm.mp3', 'classic_alarm.mp3', 'clock_tick.wav', 'clock_tock.wav',
  'flip_card.wav', 'microsammy_alarm.mp3', 'sand_friction.wav', 'school_bell.wav',
  'siren_alarm.wav',
].map((name) => 'assets/assets/sounds/' + name);

const base = self.registration.scope;

function isAppFile(url) {
  return url.startsWith(base) && !url.endsWith('app_worker.js');
}

// Flutter loads symbol and emoji glyphs from here; the addresses never change content.
function isGlyphFile(url) {
  return url.startsWith('https://fonts.gstatic.com/');
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'keep') return;
  event.waitUntil(keep(event.data.files));
});

async function keep(files) {
  const cache = await caches.open(CACHE);
  const wanted = new Set(
    [...START_FILES, ...SOUNDS].map((file) => new URL(file, base).href)
      .concat(files.filter((url) => isAppFile(url) || isGlyphFile(url))));
  await Promise.all([...wanted].map(async (url) => {
    if (await cache.match(url)) return;
    try {
      const response = await fetch(url);
      if (response.ok) await cache.put(url, response);
    } catch (_) {
      // Tried again at the next start.
    }
  }));
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  if (isAppFile(request.url)) event.respondWith(newestFirst(event));
  else if (isGlyphFile(request.url)) event.respondWith(savedFirst(request));
});

async function newestFirst(event) {
  const request = event.request;
  const cache = await caches.open(CACHE);
  const key = request.mode === 'navigate' ? new URL('./', base).href : request.url;
  const saved = await cache.match(key);
  const network = fetch(key, { cache: 'no-cache', credentials: 'same-origin' }).then(async (response) => {
    if (response.ok) await cache.put(key, response.clone());
    return response;
  });
  if (!saved) return network;
  event.waitUntil(network.catch(() => {}));
  const slow = new Promise((resolve) => setTimeout(() => resolve(saved), WAIT_MS));
  try {
    const response = await Promise.race([network, slow]);
    return response.status >= 500 ? saved : response;
  } catch (_) {
    return saved;
  }
}

async function savedFirst(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request.url);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) await cache.put(request.url, response.clone());
  return response;
}
