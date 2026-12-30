/* Keeps the page and the shared files for the next visit, and opens the page when the server is away.
   base/server.py fills in the name and the list. Answers of /api/ are never kept: they belong behind the lock.
   A new version waits until the person presses Reload, so that old and new files never mix. */
'use strict';
const CACHE = '@@CACHE@@', FILES = ['@@FILES@@'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const own = CACHE.slice(0, CACHE.lastIndexOf('-') + 1);
  await Promise.all((await caches.keys()).filter((n) => n.startsWith(own) && n !== CACHE).map((n) => caches.delete(n)));
  await self.clients.claim();
})()));
self.addEventListener('message', (e) => { if (e.data && e.data.type === 'skip-waiting') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(async () => (await caches.match('/')) || Response.error()));
  else e.respondWith(caches.match(e.request).then((kept) => kept || fetch(e.request)));
});
