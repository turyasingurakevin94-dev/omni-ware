/*
 * The page on the phone for when there is no signal: one worker for every app whose page is one file (Store, Buyer,
 * Manager, Accounts, Sourcing, Owner; src/ui/keep-page.ts registers it with the page as its scope). Sales, the Supplier
 * and the Agent keep their own. Spec 06 Q14, "a service worker for every app".
 *
 * The network first, so nobody works on an old page while there is signal; no answer in 4 seconds, or no signal: the
 * copy. The shop's books never pass through here (Supabase is left alone).
 */
'use strict';
const PAGE = new URL(self.registration.scope).pathname;
const APP = PAGE.split('/').pop().replace(/\.html$/, '') || 'app';
const KEEP = `ow-page-${APP}`, LIBS = 'ow-page-libs', WAIT = 4000;

self.addEventListener('install', (e) => e.waitUntil(caches.open(KEEP).then((c) => c.add(new Request(PAGE, { cache: 'no-cache' }))).catch(() => {}).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

/** A new page drops the tabs' files kept with the old one: a tab never opens from another build. */
async function keepPage(answer) {
  const c = await caches.open(KEEP), old = await c.match(PAGE);
  if (old && (await old.text()) !== (await answer.clone().text())) for (const k of await c.keys()) if (new URL(k.url).pathname !== PAGE) await c.delete(k);
  await c.put(PAGE, answer);
}

async function networkFirst(req, key, keep) {
  const copy = await (await caches.open(KEEP)).match(key);
  const live = fetch(req).then((r) => { if (r.ok && !r.redirected) keep(r.clone()).catch(() => {}); return r; });
  if (!copy) return live;
  const late = new Promise((done) => setTimeout(() => done(copy.clone()), WAIT));
  return Promise.race([live.then((r) => (r.ok ? r : copy.clone()), () => copy.clone()), late]);
}

async function copyFirst(req) {
  const c = await caches.open(LIBS), had = await c.match(req);
  if (had) return had;
  const r = await fetch(req);
  if (r.ok || r.type === 'opaque') c.put(req, r.clone()).catch(() => {});
  return r;
}

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === self.location.origin) {
    if (u.pathname === PAGE && e.request.mode === 'navigate') e.respondWith(networkFirst(e.request, PAGE, keepPage));
    else if (u.pathname.split('/').pop().startsWith(`${APP}-`) && u.pathname.endsWith('.js')) e.respondWith(networkFirst(e.request, u.pathname, async (r) => (await caches.open(KEEP)).put(u.pathname, r)));
    return;
  }
  // The pinned client and the typefaces: their address changes when they do.
  if ((u.hostname === 'cdn.jsdelivr.net' && u.pathname.startsWith('/npm/@supabase/supabase-js@')) || u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') e.respondWith(copyFirst(e.request));
});
