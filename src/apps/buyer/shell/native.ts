/*
 * The Buyer app's native layer: the shared one (src/native/start.ts) on the Buyer's own page, key, build
 * id and stack, plus its pushes (as buyer.html:1664 phonePush and 1688 pushOpen did). Inert in a browser
 * and in the demo.
 *
 *   - Signed in inside the phone app, the phone is signed up for the Buyer's pushes (src/core/supabase/push.ts).
 *   - A tapped push opens what it is about, on the screens the canvas draws (pushRoute, shell/pushes.ts).
 */
import type { NativeApp } from '../../../native/update.ts';
import { inPhoneApp, startNative as start } from '../../../native/start.ts';
import { sheet } from '../../../ui/sheet.tsx';
import { openNotFound } from '../orders/NotFound.tsx';
import { nav, stack } from './nav.ts';
import { pushRoute, type PushData } from './pushes.ts';
import { books, isDemo, phase, refresh, registerPush } from './store.ts';

export { inPhoneApp };

/** The old buyer.html's own page and key, so a phone its layer updated settles here. */
export const BUYER_APP: NativeApp = {
  role: 'buyer',
  source: 'https://omni-ware.vercel.app/buyer.html',
  key: 'ow-buyer-bundle',
  build: 'owBuyerBuild',
};

/** Open the screen a push names: Today under it, so Back lands on Today. */
export function openPush(d: PushData): void {
  const go = () => {
    const r = pushRoute(d, books.value);
    if (sheet.isOpen) sheet.close();
    nav.home();
    if (r.id !== 'today') nav.push(r.id, r.params || {});
    if (r.line && r.params) openNotFound(Number(r.params.id), r.line);
    if (phase.value !== 'ready') return;
    const read = Promise.resolve(refresh()).catch(() => undefined);
    // An order placed since the last read is not in the books yet: Orders opens, and its own page once it is read.
    if (r.id === 'orders') void read.then(() => {
      const again = pushRoute(d, books.value), top = stack.value[stack.value.length - 1];
      if (again.id !== 'orders/order' || !top || top.id !== 'orders' || sheet.isOpen) return;
      nav.push(again.id, again.params || {});
      if (again.line && again.params) openNotFound(Number(again.params.id), again.line);
    });
  };
  if (books.value) { go(); return; }
  const stop = books.subscribe((b) => { if (b) { queueMicrotask(() => stop()); go(); } });
}

/** The demo taps a push by its address (?demo&push=order.cancelled&id=554), as the Store's demo does: the same map. */
export function demoPush(): void {
  if (!isDemo || typeof location === 'undefined') return;
  const q = new URLSearchParams(location.search), kind = q.get('push');
  if (kind) openPush({ kind, id: q.get('id') || undefined, table: q.get('table') || undefined, line: q.get('line') || undefined });
}

interface Tap { notification?: { data?: PushData } }

/** Start the layer, the pushes' sign-up once signed in, and the taps. */
export function startNative(): void {
  start({
    app: BUYER_APP,
    isDemo,
    back: () => ({
      sheetOpen: sheet.isOpen,
      depth: stack.value.length,
      rootId: stack.value[0].id,
      closeSheet: () => sheet.close(),
      pop: () => nav.back(),
      today: () => nav.home(),
    }),
  });
  const C = inPhoneApp();
  if (!C || isDemo) return;
  const P = C.Plugins && C.Plugins.PushNotifications;
  if (!P) return;
  // A message that lands while the app is open: what it is about shows at once, not at the next look (LINEUP X-7).
  P.addListener('pushNotificationReceived', () => { void refresh(); });
  P.addListener('pushNotificationActionPerformed', (a: Tap) => openPush((a && a.notification && a.notification.data) || {}));
  // Signed in (now or later): this phone gets the pushes.
  const stop = phase.subscribe((ph) => { if (ph === 'ready') { queueMicrotask(() => stop()); void registerPush(); } });
}
