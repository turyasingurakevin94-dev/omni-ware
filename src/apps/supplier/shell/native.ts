/*
 * The Supplier's phone side: the shared native layer (src/native/start.ts) on its own page, key and build id; its
 * pushes, in the phone app and in a browser (sw.ts); and what a tapped push, or its button, does here. Inert in the
 * demo, but for &push=<kind>.
 */
import { inPhoneApp, startNative as start } from '../../../native/start.ts';
import type { NativeApp } from '../../../native/update.ts';
import { HOLD_MS } from '../../../core/held.ts';
import { idbStore } from '../../../core/outbox.ts';
import { call, doorHere } from '../../../core/supplier/portal.ts';
import type { Say } from '../../../core/supplier/types.ts';
import { sheet } from '../../../ui/sheet.tsx';
import { alerts, forgetAlerts, saidOff, took, wantAlerts } from './alerts.ts';
import { leaveDoor, pushBox } from './door.ts';
import { nav, stack, type Params } from './nav.ts';
import { pushAnswer, pushData, pushRoute, readPush, type PushData } from './pushes.ts';
import { route } from './routes.ts';
import { day, isDemo, phase, refresh, say, session } from './store.ts';

/** supplier.html's page and key, so a phone its layer updated settles here once switched. */
export const SUPPLIER_APP: NativeApp = { role: 'supplier', source: 'https://omni-ware.vercel.app/supplier.html', key: 'ow-supplier-bundle', build: 'owSupplierBuild' };

/** Open a page: a tab, or a sheet with its tab under it, so Back lands there. */
export function goTo(id: string, params: Params = {}): void {
  const at = route(id);
  if (!at) return;
  if (sheet.isOpen) sheet.close();
  nav.tab(at.area === 'signin' || at.area === 'you' ? 'today' : at.area);
  if (at.kind === 'sheet') nav.push(id, params);
}

/** A push tapped, or its button. The quick answer is the slide's own `say`, with the same Undo; asked no more, it opens. */
export async function openPush(d: PushData): Promise<void> {
  if (phase.value !== 'ready') { await new Promise<void>((done) => { const stop = phase.subscribe((p) => { if (p === 'ready') { queueMicrotask(() => stop()); done(); } }); }); }
  await refresh();
  const b = day.value, a = b && d.answer ? pushAnswer(d, b) : null, to = pushRoute(d, b);
  goTo(to.id, to.params);
  if (a) say(a.say, a.words);
}

/** The demo: its page, then a push by its address (?demo&state=ask&push=supplier.ask&answer=yes). */
export function demoOpen(opens: { id: string; params?: Params } | null | undefined): void {
  const d = readPush(location.search);
  if (d) void openPush(d); else if (opens) goTo(opens.id, opens.params); else nav.home();
}

/** What the service worker kept but did not send (the phone stopped it): past its 10 s, it goes now. */
async function sendPushLeft(): Promise<void> {
  const s = session.value;
  if (!s || typeof indexedDB === 'undefined') return;
  const box = idbStore('supplier', pushBox(s)), l = await box.load(), due = l.filter((k) => Date.now() - k.at > HOLD_MS + 5000), at = doorHere();
  if (!due.length || !at) return;
  for (const k of due) {
    // The same key as the worker's: done once, whoever sends it.
    try { await call(at, 'say', (k.args as { said: Say }).said); } catch (e) { if ((e as { kind?: string }).kind !== 'refused') return; }
    await box.save((await box.load()).filter((x) => x.id !== k.id));
  }
  await refresh();
}

const bytes = (b64: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** The Alerts switch turned on (You): asks this phone again. */
export async function alertsOn(): Promise<void> {
  wantAlerts(); asked = false;
  if (isDemo) { alerts.value = 'on'; return; }
  const C = inPhoneApp(), P = C && C.Plugins && C.Plugins.PushNotifications;
  if (P) await nativePush(P); else await askForPushes();
  // The phone app's token comes a moment after.
  if (P) for (let i = 0; i < 20 && alerts.peek() !== 'on'; i += 1) await new Promise((r) => { setTimeout(r, 250); });
  if (alerts.peek() !== 'on') alerts.value = 'none';
}

/** A browser: the worker, and this phone signed up once they allow it. Asked at the first answer, never on opening. */
let asked = false;
export async function askForPushes(): Promise<void> {
  const key = day.value && day.value.pushKey;
  if (asked || isDemo || saidOff() || inPhoneApp() || !key || !('serviceWorker' in navigator) || !('PushManager' in window) || Notification.permission === 'denied') return;
  asked = true;
  try {
    if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') return;
    const reg = await navigator.serviceWorker.ready, sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) })), j = sub.toJSON();
    await took({ platform: 'web', endpoint: sub.endpoint, p256dh: j.keys && j.keys.p256dh, auth: j.keys && j.keys.auth });
  } catch (_e) { /* no pushes here: the shop falls back to WhatsApp */ }
}

interface Tap { actionId?: string; notification?: { data?: unknown } }

export function startNative(): void {
  start({
    app: SUPPLIER_APP, isDemo,
    back: () => ({ sheetOpen: sheet.isOpen, depth: stack.value.length, rootId: stack.value[0].id, closeSheet: () => sheet.close(), pop: () => nav.back(), today: () => nav.home() }),
  });
  if (isDemo) return;
  const first = readPush(location.hash), C = inPhoneApp();
  if (first) { history.replaceState(history.state, '', location.pathname + location.search); void openPush(first); }
  const P = C && C.Plugins && C.Plugins.PushNotifications;
  phase.subscribe((p) => {
    if (p !== 'ready') { if (p === 'pin') { void leaveDoor(null); forgetAlerts(); } return; }
    const door = doorHere(), s = session.peek();
    if (door && s && !C) void leaveDoor({ door, session: s });
    void sendPushLeft();
    if (P && !saidOff()) void nativePush(P);
  });
  if (P) P.addListener('pushNotificationReceived', () => { void refresh(); });
  if (P) P.addListener('pushNotificationActionPerformed', (a: Tap) => { const d = pushData((a.notification || {}).data); void openPush({ ...d, answer: a.actionId && a.actionId !== 'tap' ? a.actionId : undefined }); });
  if (C || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('supplier-sw.js', { scope: location.pathname }).catch(() => undefined);
  navigator.serviceWorker.addEventListener('message', (e) => {
    const m = (e.data || {}) as { owPush?: unknown; owRead?: boolean };
    if (m.owPush) void openPush(pushData(m.owPush)); else if (m.owRead) void refresh();
  });
}

/** The phone app: its token to the shop. An install before Firebase closes when asked for one (build 2, core/supabase/push.ts).
 * It says no build: push-send answers one of 3 or more with a data-only push, which only a shell that draws its button can show, and this one does not. */
/* eslint-disable @typescript-eslint/no-explicit-any */
let listening = false;
async function nativePush(P: any): Promise<void> {
  try {
    const A = (inPhoneApp()?.Plugins || {}).App, i = A && await A.getInfo();
    if (((i && Number(i.build)) || 0) < 2) return;
    if ((await P.checkPermissions()).receive !== 'granted' && (await P.requestPermissions()).receive !== 'granted') return;
    if (!listening) { listening = true; P.addListener('registration', (t: { value: string }) => { void took({ platform: 'android', pushToken: t.value }).catch(() => undefined); }); }
    await P.register();
  } catch (_e) { /* none here: the shop falls back to WhatsApp */ }
}
