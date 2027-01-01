/*
 * The Owner app's native layer: the shared one (src/native/start.ts) on the Owner's own page, key, build id and stack,
 * plus its one push. Inert in a browser and in the demo.
 */
import { inPhoneApp, startNative as start } from '../../../native/start.ts';
import type { NativeApp } from '../../../native/update.ts';
import { sheet } from '../../../ui/sheet.tsx';
import { nav, stack } from './nav.ts';
import { pushRoute, readPush, type PushData } from './pushes.ts';
import { route } from './routes.ts';
import { books, isDemo, phase, refresh, registerPush } from './store.ts';

/** The old owner.html's page and key, so a phone its layer updated settles here once switched. */
export const OWNER_APP: NativeApp = { role: 'owner', source: 'https://omni-ware.vercel.app/owner.html', key: 'ow-owner-bundle', build: 'owOwnerBuild' };

export function openPush(d: PushData): void {
  const go = () => {
    const r = pushRoute(d), at = route(r.id);
    if (sheet.isOpen) sheet.close();
    if (at && at.kind === 'tab') nav.tab(r.id); else { nav.home(); nav.push(r.id, r.params || {}); }
    if (phase.value === 'ready') void refresh();
  };
  if (books.value) { go(); return; }
  const stop = books.subscribe((b) => { if (b) { queueMicrotask(() => stop()); go(); } });
}
export function demoPush(): void {
  const d = isDemo ? readPush(location.search) : null;
  if (d) openPush(d);
}

interface Tap { notification?: { data?: PushData } }
export function startNative(): void {
  start({
    app: OWNER_APP, isDemo,
    back: () => ({ sheetOpen: sheet.isOpen, depth: stack.value.length, rootId: stack.value[0].id, closeSheet: () => sheet.close(), pop: () => nav.back(), today: () => nav.home() }),
  });
  const C = inPhoneApp(), P = C && !isDemo && C.Plugins && C.Plugins.PushNotifications;
  if (!P) return;
  // A message that lands while the app is open: what it is about shows at once, not at the next look (LINEUP X-7).
  P.addListener('pushNotificationReceived', () => { void refresh(); });
  P.addListener('pushNotificationActionPerformed', (a: Tap) => openPush((a && a.notification && a.notification.data) || {}));
  const stop = phase.subscribe((ph) => { if (ph === 'ready') { queueMicrotask(() => stop()); void registerPush(); } });
}
