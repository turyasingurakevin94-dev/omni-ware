/* The old Store app's service worker, retired (the Store switched 2026-11-12,
   docs/rebuild.md). store.html is now the new Store app, built from
   src/apps/store, and it registers no service worker. Phones that opened the
   old page still have the old worker on /store.html: a browser checks this
   file when it opens that page, finds this one, and it takes itself off.

   - It answers nothing (no fetch handler): the page and its area files come
     from the network, all of one build.
   - It drops the old page's kept copy and its old caches, then unregisters.
     ow-store-v2 itself stays: it is where old/store.html's own worker
     (old/store-sw.js) kept its copy, under /old/store.html. Both were retired
     on 2026-12-24; this file stays for phones that still have the old worker
     on /store.html. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil((async () => {
  for (const k of await caches.keys()) {
    if (k.startsWith('ow-store-') && k !== 'ow-store-v2') await caches.delete(k);
  }
  if (await caches.has('ow-store-v2')) {
    const c = await caches.open('ow-store-v2');
    await c.delete('/store.html');
  }
  await self.registration.unregister();
})()));
