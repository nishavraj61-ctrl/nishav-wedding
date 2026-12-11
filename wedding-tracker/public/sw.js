/* Minimal offline support. Firebase/Firestore requests are never touched: Firestore has its own offline handling
   and the app keeps its own local database. Only the app files are cached. Bump CACHE to force an update. */
const CACHE = 'tracker-shell-v2';
const ROOT = self.registration.scope; // works at / and at /manage/

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([ROOT, ROOT + 'manifest.webmanifest', ROOT + 'icon.svg'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(ROOT)) return;
  if (req.mode === 'navigate') {
    // newest page when online, cached page when offline
    e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(ROOT, copy)); return r; }).catch(() => caches.match(ROOT)));
    return;
  }
  // hashed build files never change, so cache-first is safe
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return r; })));
});
