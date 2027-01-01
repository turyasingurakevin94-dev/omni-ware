/*
 * The Accounts app's native layer: the shared one (src/native/start.ts) on Accounts' own page, key, build id and
 * stack, plus its pushes. Inert in a browser and in the demo.
 */
import { inPhoneApp, startNative as start } from '../../../native/start.ts';
import type { NativeApp } from '../../../native/update.ts';
import { sheet } from '../../../ui/sheet.tsx';
import { nav, stack } from './nav.ts';
import { pushRoute, type PushData } from './pushes.ts';
import { route } from './routes.ts';
import { books, isDemo, phase, refresh, registerPush } from './store.ts';

/** The old accounts.html's page and key, so a phone its layer updated settles here. */
export const ACCOUNTS_APP: NativeApp = {
  role: 'accounts',
  source: 'https://omni-ware.vercel.app/accounts.html',
  key: 'ow-accounts-bundle',
  build: 'owAccountsBuild',
};

/** Open the screen a push names: a tab, or a page with Today under it, so Back lands on Today. */
export function openPush(d: PushData): void {
  const go = () => {
    const r = pushRoute(d, books.value), at = route(r.id);
    if (sheet.isOpen) sheet.close();
    if (at && at.kind === 'tab') nav.tab(r.id);
    else { nav.home(); nav.push(r.id, r.params || {}); }
    if (phase.value === 'ready') void refresh();
  };
  if (books.value) { go(); return; }
  const stop = books.subscribe((b) => { if (b) { queueMicrotask(() => stop()); go(); } });
}

/** The demo taps a push by its address (?demo&state=1445&push=trip.cash&id=trip-denis). */
export function demoPush(): void {
  if (!isDemo || typeof location === 'undefined') return;
  const q = new URLSearchParams(location.search), kind = q.get('push'), get = (k: string) => q.get(k) || undefined;
  if (kind) openPush({ kind, id: get('id'), table: get('table'), customerId: get('customer'), supplierId: get('supplier') });
}

interface Tap { notification?: { data?: PushData } }

export function startNative(): void {
  start({
    app: ACCOUNTS_APP,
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
