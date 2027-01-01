/*
 * The Sourcing app's native layer: the shared one (src/native/start.ts) on Sourcing's own page, key, build
 * id and stack, plus its pushes (as sourcing.html:2236 phonePush and 2282 pushOpen did). Inert in a
 * browser and in the demo.
 */
import { inPhoneApp, startNative as start } from '../../../native/start.ts';
import type { NativeApp } from '../../../native/update.ts';
import { sheet } from '../../../ui/sheet.tsx';
import { nav, stack } from './nav.ts';
import { pushRoute, type PushData } from './pushes.ts';
import { books, isDemo, phase, refresh, registerPush } from './store.ts';

/** The old sourcing.html's page and key, so a phone its layer updated settles here. */
export const SOURCING_APP: NativeApp = {
  role: 'sourcing',
  source: 'https://omni-ware.vercel.app/sourcing.html',
  key: 'ow-sourcing-bundle',
  build: 'owSourcingBuild',
};

/** Open the screen a push names, Today under it, so Back lands on Today. */
export function openPush(d: PushData): void {
  const go = () => {
    const r = pushRoute(d, books.value);
    if (sheet.isOpen) sheet.close();
    nav.home();
    if (r.id !== 'today') nav.push(r.id, r.params || {});
    else if (r.params) nav.replace('today', r.params);
    if (phase.value === 'ready') void refresh();
  };
  if (books.value) { go(); return; }
  const stop = books.subscribe((b) => { if (b) { queueMicrotask(() => stop()); go(); } });
}

/** The demo taps a push by its address (?demo&push=prices.confirm, &push=sourcing.request&id=SRC-HINGE). */
export function demoPush(): void {
  if (!isDemo || typeof location === 'undefined') return;
  const q = new URLSearchParams(location.search), kind = q.get('push');
  if (kind) openPush({ kind, id: q.get('id') || undefined, table: q.get('table') || undefined, supplierId: q.get('supplier') || undefined });
}

interface Tap { notification?: { data?: PushData } }

export function startNative(): void {
  start({
    app: SOURCING_APP,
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
  const stop = phase.subscribe((ph) => { if (ph === 'ready') { queueMicrotask(() => stop()); void registerPush(); } });
}
