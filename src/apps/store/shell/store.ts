/*
 * The Store app's state: signals over the StoreSource. Screens read these and call
 * `act` (or `hold`, for a write that waits its 10 s with Undo) to write; every write
 * goes through the one outbox (spec 06 Q4) and is followed by a live read, so every
 * screen sees the same yard.
 *
 *   phase     starting → login | checking | no-reach | ready
 *   books     the yard as last read (null while it loads)
 *   status    'live' after fresh data · 'updating' while reading or on the copy ("Updating · saved 7:52")
 *   kept      writes kept on this phone (Waiting to send; "Not sent · N")
 *   notDone   the bar: amber no signal · red "That did not save · tell Kevin · code" · blue someone else
 *   held      the write waiting its 10 s (Undo), or null
 */
import { EVERY } from '../../../core/fresh.ts';
import { storeScope } from '../../../core/store/scope.ts';
import { libReady } from '../../../core/supabase/client.ts';
import { computed, effect, signal } from '@preact/signals';
import { isDataError } from '../../../core/datasource.ts';
import { idbStore, isOffline, memoryStore, Outbox, type Kept } from '../../../core/outbox.ts';
import { notDone as wordIt, type NotDone } from '../../../core/store/errors.ts';
import { Held, HeldLeft, type HeldNow, type HeldWrite } from '../../../core/held.ts';
import { withId } from '../../../core/store/keys.ts';
import type { StoreSource, WriteName } from '../../../core/store/source.ts';
import { storeSupabase } from '../../../core/store/supabase.ts';
import { toast } from '../../../ui/toast.tsx';
import { areaOf, loadArea } from './areas.ts';
import { nav, top } from './nav.ts';
import { pushRoute } from './pushes.ts';
import type { StoreSession, YardBooks, YardSide } from '../../../core/store/types.ts';

declare global {
  interface Window { owStoreDemo?: { storeDemo: (search: string) => StoreSource } }
}

export type Phase = 'starting' | 'login' | 'checking' | 'no-reach' | 'ready';

export const isDemo = typeof location !== 'undefined' && /[?&]demo(&|=|$)/.test(location.search);
let source: StoreSource | null = isDemo ? null : storeSupabase();

export const phase = signal<Phase>('starting');
export const session = signal<StoreSession | null>(null);
export const books = signal<YardBooks | null>(null);
export const status = signal<'live' | 'updating'>('updating');
export const online = signal(true);
/** This phone gets the yard's pushes: what registerPush found, never assumed (LINEUP St-45). The demo's phone does. */
export const pushes = signal(isDemo);
export const kept = signal<Kept[]>([]);
export const now = signal<number>(Date.now());
export const notDone = signal<(NotDone & { retry: (() => void) | null }) | null>(null);
export const held = signal<HeldNow | null>(null);
/** The places, roads and named directions (data §1a #6), read once after the first paint; null until then. */
export const side = signal<YardSide | null>(null);
/** A new build is waiting (TD08 "Update ready · Reload"): set by the service worker, or the demo's &update. */
export const updateReady = signal(isDemo && typeof location !== 'undefined' && /[?&]update(=1)?(&|$)/.test(location.search));

/** The copy this phone saved, offered on Could not reach the shop (TD22 "Open the copy · saved 7:52"); null with none. */
export const saved = signal<YardBooks | null>(null);
/** Open the saved copy: Today on it, no signal (TD06), the kept writes waiting to send. */
export function openCopy(): void {
  if (!saved.value) return;
  books.value = saved.value; online.value = false; status.value = 'updating'; phase.value = 'ready';
}

/** The holder's staff id: what "mine" means on an order (null with no staff row, data D12). */
export const me = computed(() => (session.value ? session.value.staffId : null));

const holder = new Held();
holder.onChange((h) => { held.value = h; });
let outbox: Outbox | null = null;
/** Writes still in their 10 s, kept on this phone until they are answered (core/held.ts). */
let left: HeldLeft | null = null;

function src(): StoreSource {
  if (!source) throw new Error('The app has not started');
  return source;
}

function loadDemo(): Promise<StoreSource> {
  return new Promise((resolve, reject) => {
    const done = () => (window.owStoreDemo ? resolve(window.owStoreDemo.storeDemo(location.search)) : reject(new Error('The demo did not load')));
    if (window.owStoreDemo) { done(); return; }
    const el = document.createElement('script');
    el.src = location.pathname.replace(/[^/]*$/, '') + 'store-demo.js';
    el.onload = done;
    el.onerror = () => reject(new Error('The demo did not load'));
    document.head.appendChild(el);
  });
}

function send(kind: string, args: unknown): Promise<unknown> {
  const s = src() as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>;
  if (typeof s[kind] !== 'function') return Promise.reject(new Error('No such write: ' + kind));
  return s[kind].apply(s, Array.isArray(args) ? args : [args]);
}

async function openOutbox(userId: string): Promise<void> {
  // The demo may open with writes already kept (&kept, TD06).
  const seed = isDemo ? ((source as unknown as { kept?: Kept[] }).kept || []) : [];
  const store = isDemo || typeof indexedDB === 'undefined' ? memoryStore(seed) : idbStore('store', userId);
  // Sent in order per order (spec 06 §7a); a write stuck while the books read fine is marked "Not sent", never left to jam the rest.
  outbox = new Outbox(store, send, () => src().now(), { scopeOf: storeScope, readsOk: () => src().now() - readOkAt < 120000 });
  outbox.onChange((l) => { kept.value = l; });
  kept.value = await outbox.items();
  left = isDemo ? null : new HeldLeft('store', userId);
}

/** What the last visit slid or tapped but did not get answered (the phone closed the app): it goes now. */
async function sendLeft(): Promise<void> {
  if (!left || !left.all().length) return;
  await left.sendAll((kind, args) => (outbox ? outbox.run(kind, args) : Promise.resolve()), [],
    (w, e) => toast.show('Not saved', { kind: 'error', sub: [w.label, wordIt(e, w.kind).text].filter(Boolean).join('. '), ms: 20000 }));
  await refresh(true);
}

/**
 * Read the yard: the whole snapshot first, then store_live. A failed read keeps the copy on screen and
 * says why (TD07 "Could not load the yard · code ST-104"); it is never filled from direct reads (PRIV-03).
 * No signal is not a bar of its own here: the amber bar follows `online` and `kept` (App.tsx).
 */
export async function refresh(whole = false): Promise<void> {
  status.value = 'updating';
  try {
    const b = whole || !books.value ? await src().snapshot() : await src().live();
    books.value = b; readOkAt = src().now();
    online.value = src().online();
    status.value = online.value ? 'live' : 'updating';
    if (notDone.value && notDone.value.retry === reread) notDone.value = null;
  } catch (e) {
    online.value = !isOffline(e) && src().online();
    if (!isOffline(e)) notDone.value = { ...wordIt(e, 'snapshot'), retry: reread };
  }
  now.value = src().now();
}
const reread = (): void => { void refresh(true); };
/** When the books last read fine: a kept write that still will not go then is not a signal problem. */
let readOkAt = 0;

/**
 * The demo's &push=<kind>[:<order id>] or &push=<kind>:<k>=<v>,… (the push's data: askKind=extra,tripId=TRIP-1017B-2):
 * a push tapped as the app opens (routes §5), so a parity spec can start where a push lands.
 */
function openDemoPush(): void {
  const m = /[?&]push=([a-z_.]+)(?::([^&]+))?/.exec(location.search);
  if (!m) return;
  const data: Record<string, string | number> = {};
  if (m[2] && /^\d+$/.test(m[2])) data.orderId = Number(m[2]);
  else if (m[2]) decodeURIComponent(m[2]).split(',').forEach((kv) => { const i = kv.indexOf('='); if (i > 0) data[kv.slice(0, i)] = kv.slice(i + 1); });
  const r = pushRoute(m[1], data, books.value, me.value);
  if (r.id !== 'today') nav.push(r.id, r.params);
}

let timers = false;
async function ready(s: StoreSession): Promise<void> {
  session.value = s;
  now.value = src().now();
  phase.value = 'checking';
  await openOutbox(s.userId);
  // A reload that reopens a screen of a lazy area (shell/areas.ts): its file with the books, so it draws at once.
  const a = areaOf(top.peek().id);
  await Promise.all([refresh(true), a ? loadArea(a).catch(() => undefined) : undefined]);
  await sendLeft();
  if (books.value && session.value && !session.value.staffId && isDemo) session.value = { ...session.value, staffId: books.value.me.id };
  // No yard and no signal: "Could not reach the shop" (TD22). A refused read: Today says so (TD07).
  phase.value = books.value || online.value ? 'ready' : 'no-reach';
  if (phase.value === 'no-reach' && src().savedCopy) saved.value = await src().savedCopy!().catch(() => null);
  src().side().then((x) => { side.value = x; }, () => undefined);
  if (isDemo) openDemoPush();
  if (timers) return;
  timers = true;
  // The signal is back: what was kept goes by itself (the demo too: its &offline ends on the same event).
  window.addEventListener('online', () => { void flush(); });
  if (isDemo) return;
  // What this phone kept goes every 30 s while something waits, not only when the phone says it is back online (spec 06 §7a).
  setInterval(() => { now.value = src().now(); if (kept.value.some((k) => k.state === 'kept')) void flush(); }, 30000);
  // The 45 s store_live refresh while visible (data §1d); the whole snapshot after 30 s away.
  setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, EVERY);
  let hidden = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hidden = Date.now(); void holder.flush(); } else {
      // Back in the app: what waits goes first (spec 06 §7a), then the whole books after 30 s away.
      const away = Date.now() - hidden > 30000;
      if (kept.value.some((k) => k.state === 'kept')) void flush().then(() => { if (away) void refresh(true); });
      else if (away) void refresh(true);
    }
  });
  void flush();
}

/** Start: the demo or the real books; signed in or the sign-in. With no signal it never hangs on a blank page. */
export async function start(): Promise<void> {
  try {
    if (isDemo) source = await loadDemo(); else await libReady();
    const s = await src().session();
    if (!s) { phase.value = 'login'; return; }
    await ready(s);
  } catch (e) {
    if (isOffline(e)) { phase.value = 'no-reach'; return; }
    phase.value = 'login';
  }
}

export async function signIn(email: string, password: string): Promise<void> {
  const s = await src().signIn(email, password);
  await ready(s);
}

export async function signOut(): Promise<void> {
  await holder.flush();
  await src().signOut();
  books.value = null; session.value = null; phase.value = 'login';
}

/**
 * A write: through the outbox, then a live read. Kept (no signal): resolves { kept: true } and the
 * amber bar says so. Refused: the bar says it in plain words ("That did not save · tell Kevin · code
 * CI-502", "Someone else just did this · Refreshed"), Try again sends it again, and it rejects so the
 * screen keeps its work.
 */
export async function act(kind: WriteName, ...given: unknown[]): Promise<{ kept: boolean }> {
  if (!outbox) throw new Error('Not signed in');
  const args = withId(kind, given);
  try {
    const r = await outbox.run(kind, args);
    // Kept with no signal: the screen answers now; the read would only wait on the same dead line.
    if (r.kept) { online.value = false; void refresh(); return { kept: true }; }
    if (notDone.value && notDone.value.retry !== reread) notDone.value = null;
    await refresh();
    return { kept: r.kept };
  } catch (e) {
    const n = wordIt(e, kind);
    // A refusal the person can act on ("Not paid yet · it leaves when paid") is said where they are, no bar.
    if (n.tone === 'refused') toast.show(n.text, { kind: 'error' });
    else notDone.value = { ...n, retry: n.tone === 'failed' ? () => { notDone.value = null; void act(kind, ...args).catch(() => undefined); } : null };
    if (isDataError(e) && e.kind === 'clash') await refresh();
    throw e;
  }
}

/** A write that waits 10 s with Undo (store.html:991 heldWrite): `label` is what the toast says. */
export function hold(label: string, kind: WriteName, given: unknown[], undo?: () => void,
  o: { quiet?: boolean; then?: (r: { kept: boolean } | null, e?: unknown) => void } = {}): void {
  // quiet: the screen draws its own Undo (no toast); then: told how the write went once it goes (kept, or refused with the error).
  const args = withId(kind, given), id = left ? left.add(kind, args, src().now(), label) : '';
  const answered = () => { if (left && id) left.drop(id); };
  const w: HeldWrite = {
    label, quiet: o.quiet, undo: () => { answered(); if (undo) undo(); },
    send: () => { if (left && id) left.going(id); return act(kind, ...args).then((r) => { answered(); if (o.then) o.then(r); }, (e) => { answered(); if (o.then) o.then(null, e); }); },
  };
  holder.hold(w);
  heldOn = top.peek().key;
}
/** The screen a held write was made on: leaving it sends the write at once (store.html:2074 flushHeld). */
let heldOn = 0;
effect(() => { const k = top.value.key; if (holder.current && k !== heldOn) void holder.flush(); });
export const undoHeld = (): void => holder.undo();
/** The screen changed: what waits goes now (nav calls it). */
export const flushHeld = (): Promise<unknown> => holder.flush();

export async function flush(): Promise<void> {
  if (!outbox) return;
  await outbox.flush();
  const left = (await outbox.items()).filter((k) => k.state !== 'refused').length;
  if (!left) online.value = src().online();
  await refresh();
}

export async function discard(id: string): Promise<void> {
  if (outbox) await outbox.discard(id);
}

/** This phone gets the yard's pushes (the real books in the phone app; nothing in the demo). Quiet on failure. */
export async function registerPush(): Promise<void> {
  const s = source;
  if (isDemo) pushes.value = true;
  if (!s || !s.pushOn) return;
  try { pushes.value = (await s.pushOn()).on; } catch (_e) { pushes.value = false; /* no Play services, permission off, no signal */ }
}

/** Alerts off on this phone: its row goes, so nothing is sent to it. With no signal it stays on, and says so. */
export async function unregisterPush(): Promise<void> {
  if (isDemo) { pushes.value = false; return; }
  if (source && source.pushOff) try { pushes.value = (await source.pushOff()).on; } catch (_e) { /* still on */ }
}
