/*
 * The Supplier's service worker: the shop's notifications, and their answer buttons. It caches nothing (spec 06).
 *
 * - A push shows the notification; an ask, a price check and a pickup carry a quick answer (shell/pushes.ts QUICK).
 * - The quick answer is given without opening the app: the day is read, the same `say` as the slide is made, and the
 *   notification becomes "Yes · all 2 · Undo" for 10 s, then it goes. It is written to the phone first (IndexedDB), so
 *   a worker the phone stops loses nothing: the app sends what is left when it next opens (shell/native.ts), and the
 *   key makes twice once. Anything that cannot be answered so (it changed, signed out) opens the app there.
 * - Any other tap opens the app on the push's page.
 *
 * Built by tools/build-app.js into next/supplier-sw.js, beside the page.
 */
import { HOLD_MS } from '../../core/held.ts';
import { newKey } from '../../core/accounts/keys.ts';
import { isDataError } from '../../core/datasource.ts';
import { idbStore, isOffline, type Kept } from '../../core/outbox.ts';
import { call } from '../../core/supplier/portal.ts';
import { hasIt } from '../../core/supplier/rules.ts';
import type { Said, SupplierDay } from '../../core/supplier/types.ts';
import { pushBox, readDoor } from './shell/door.ts';
import { pushAnswer, pushData, pushHash, QUICK, type PushData } from './shell/pushes.ts';

declare const __OW_FILES__: string[];

interface SwEvent extends Event { waitUntil(p: Promise<unknown>): void }
interface PushEv extends SwEvent { data: { json(): unknown; text(): string } | null }
interface Win { url: string; focus(): Promise<unknown>; postMessage(m: unknown): void }
interface ClickEv extends SwEvent { action: string; notification: { title: string; data?: unknown; close(): void } }
interface Sw {
  skipWaiting(): Promise<void>;
  registration: { scope: string; showNotification(title: string, o: Record<string, unknown>): Promise<void> };
  clients: { claim(): Promise<void>; matchAll(o: { type: 'window'; includeUncontrolled: boolean }): Promise<Win[]>; openWindow(url: string): Promise<unknown> };
  addEventListener(type: 'install' | 'activate', fn: (e: SwEvent) => void): void;
  addEventListener(type: 'push', fn: (e: PushEv) => void): void;
  addEventListener(type: 'notificationclick', fn: (e: ClickEv) => void): void;
}
const sw = self as unknown as Sw;
const PAGE = new URL(__OW_FILES__[0], sw.registration.scope).href;

sw.addEventListener('install', (e) => e.waitUntil(sw.skipWaiting()));
sw.addEventListener('activate', (e) => e.waitUntil(sw.clients.claim()));

sw.addEventListener('push', (e) => {
  let m: Record<string, unknown> = {};
  try { m = (e.data ? e.data.json() : {}) as Record<string, unknown>; } catch (_x) { m = { body: e.data ? e.data.text() : '' }; }
  // The words come with the push (the server knows how many): `actions` as push-send writes them, [{ id, label }].
  const d = pushData(m.data || m), q = QUICK[d.kind || ''], label = (Array.isArray(m.actions) ? m.actions as { id?: string; label?: string }[] : []).find((a) => q && a.id === q.answer);
  const actions = q ? [...(label && label.label ? [{ action: q.answer, title: label.label }] : []), { action: q.other.id, title: q.other.label }] : [];
  e.waitUntil(sw.registration.showNotification(String(m.title || 'Omni-Ware'), { body: String(m.body || ''), tag: d.ref || d.id || d.kind || 'supplier', renotify: true, data: { ...d, says: label && label.label }, actions }));
});

async function pages(): Promise<Win[]> {
  const path = new URL(PAGE).pathname;
  return (await sw.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((c) => new URL(c.url).pathname === path);
}
async function openApp(d: PushData): Promise<void> {
  const [w] = await pages();
  if (w) { w.postMessage({ owPush: d }); await w.focus(); } else await sw.clients.openWindow(PAGE + (d.kind ? pushHash(d) : ''));
}

const say1 = (title: string, body: string, key: string, actions: { action: string; title: string }[], data: unknown): Promise<void> => sw.registration.showNotification(title, { body, tag: 'said:' + key, silent: true, data, actions });

/** The quick answer: kept, 10 s with Undo, sent. */
async function answer(d: PushData): Promise<void> {
  const me = await readDoor();
  if (!me) { await openApp({ ...d, answer: undefined }); return; }
  let a = null;
  try { a = pushAnswer(d, await call<SupplierDay>(me.door, 'day')); } catch (_e) { /* no signal, or signed out: the app says so */ }
  if (!a) { await openApp({ ...d, answer: undefined }); return; }
  const key = newKey(), box = idbStore('supplier', pushBox(me.session)), said = { ...a.say, key } as Said, at = Date.now();
  const row: Kept = { id: key, kind: 'say', args: { said, words: a.words, who: a.who, at }, at, tries: 0, state: 'kept', reason: '' };
  await box.save([...(await box.load()), row]);
  await say1(a.words, a.who, key, [{ action: 'undo', title: 'Undo' }], { undo: key, box: pushBox(me.session) });
  await new Promise((r) => { setTimeout(r, HOLD_MS); });
  const drop = async (): Promise<void> => box.save((await box.load()).filter((k) => k.id !== key));
  if (!(await box.load()).some((k) => k.id === key)) return; // undone, or the app has sent it
  try {
    await call(me.door, 'say', said);
    await drop();
    await say1(a.words, hasIt(a.who), key, [], { ...d, answer: undefined });
    (await pages()).forEach((w) => w.postMessage({ owRead: true }));
  } catch (e) {
    if (!isOffline(e) && isDataError(e) && e.kind === 'refused') await drop();
    await say1(isOffline(e) ? 'Not sent yet' : 'Not sent', isOffline(e) ? a.words : String((e as Error).message), key, [], { ...d, answer: undefined });
  }
}

sw.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const raw = (e.notification.data || {}) as { undo?: string; box?: string };
  if (raw.undo && raw.box) {
    if (e.action !== 'undo') { e.waitUntil(openApp({})); return; }
    const box = idbStore('supplier', raw.box);
    e.waitUntil(box.load().then((l) => box.save(l.filter((k) => k.id !== raw.undo))));
    return;
  }
  const d = pushData(raw), q = QUICK[d.kind || ''];
  e.waitUntil(q && e.action === q.answer ? answer({ ...d, answer: e.action }) : openApp({ ...d, answer: e.action || undefined }));
});
