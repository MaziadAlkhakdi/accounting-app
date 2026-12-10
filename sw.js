const CACHE = 'acc-v8';
const FILES = ['./', './index.html', './style.css', './app.js', './xlsx.full.min.js', './manifest.json', './icon.svg', './icon-192.png', './icon-512.png', './seed-kashf.json', './seed-daftar.json', './seed-abdulqader.json', './seed-kasa.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
// الشبكة أولاً (للحصول على التحديثات) ثم النسخة المخزنة عند عدم وجود إنترنت
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request.mode === 'navigate' ? e.request.url : e.request, { cache: 'no-cache' }).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
