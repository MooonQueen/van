/* Van works offline after the first visit. App files: newest first. Reading tools: saved copy first. */
const C = 'van-1', SHELL = ['./', 'style.css', 'logic.js', 'art.js', 'reader.js', 'store.js', 'fr.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'vendor/fonts/poppins-latin-400-normal.woff2', 'vendor/fonts/poppins-latin-600-normal.woff2', 'vendor/fonts/poppins-latin-700-normal.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('van-') && n !== C).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const keep = (r) => { if (r.ok && r.status === 200) { const k = r.clone(); e.waitUntil(caches.open(C).then((c) => c.put(e.request, k))); } return r; };
  if (u.pathname.includes('/vendor/')) e.respondWith(caches.match(e.request).then((h) => h || fetch(e.request).then(keep)));
  else e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true }).then((h) => h || caches.match('./'))));
});
