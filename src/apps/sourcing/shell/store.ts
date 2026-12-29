/*
 * The Sourcing app's state: signals over the SourcingSource. Screens read these and write with:
 *
 *   await act('pricesIn', sid, prices)     a Save or a button: through the outbox (no signal: kept, sent once)
 *   tap('All same · Kiseka Steel', 'pricesSame', [sid], undo?)   a one-tap move with a 10 s Undo (src/core/held.ts):
 *                                          its new state shows at once (core/sourcing/preview.ts), then `act`
 *                                          after 10 s; leaving the screen sends it at once; Undo puts the old back
 *   await slideNow('list', askId, form)    a slide (List it, Merge, Drop): now, never kept on the phone
 *                                          ("… needs signal" with no signal)
 *
 * Each is followed by a fresh read, so every screen sees the same books.
 *
 *   phase    starting → login | ready
 *   books    the shop as last read (null while it loads)
 *   kept     writes kept on this phone (no signal) or refused
 *   held     the tap waiting its 10 s (the toast's Undo), or null
 *   pushes   whether this phone is signed up for Sourcing's pushes
 *   (the day's moves the writes make: daylog.ts)
 */
import { effect, signal } from '@preact/signals';
import { dataError, isDataError } from '../../../core/datasource.ts';
import { Held, HeldLeft, type HeldNow } from '../../../core/held.ts';
import { idbStore, isOffline, memoryStore, Outbox, type Kept } from '../../../core/outbox.ts';
import { moveOf } from '../../../core/sourcing/moves.ts';
import { ahead } from '../../../core/sourcing/preview.ts';
import type { AppLink, SourcingSource, WriteName } from '../../../core/sourcing/source.ts';
import type { SourcingBooks } from '../../../core/sourcing/types.ts';
import { keepShopName } from '../../../core/shop-name.ts';
import type { Session } from '../../../core/types.ts';
import { toast } from '../../../ui/toast.tsx';
import { keepMove, openLog, showMove } from './daylog.ts';
import { top } from './nav.ts';

declare global {
  interface Window { owSourcingDemo?: { sourcingDemo: (search: string) => SourcingSource } }
}

export type Phase = 'starting' | 'login' | 'ready';

export const isDemo = typeof location !== 'undefined' && /[?&]demo(&|=|$)/.test(location.search);
let source: SourcingSource | null = null;

export const phase = signal<Phase>('starting');
export const session = signal<Session | null>(null);
export const books = signal<SourcingBooks | null>(null);
export const online = signal(true);
export const kept = signal<Kept[]>([]);
export const now = signal<number>(Date.now());
export const readError = signal<string | null>(null);
export const held = signal<HeldNow | null>(null);
export const pushes = signal(false);

const holder = new Held();
holder.onChange((h) => { held.value = h; });
let outbox: Outbox | null = null;
/** Taps still in their 10 s, kept on this phone until they are answered (core/held.ts). */
let left: HeldLeft | null = null;

function src(): SourcingSource {
  if (!source) throw new Error('The app has not started');
  return source;
}

function loadDemo(): Promise<SourcingSource> {
  return new Promise((resolve, reject) => {
    const done = () => (window.owSourcingDemo ? resolve(window.owSourcingDemo.sourcingDemo(location.search)) : reject(new Error('The demo did not load')));
    if (window.owSourcingDemo) { done(); return; }
    const el = document.createElement('script');
    el.src = location.pathname.replace(/[^/]*$/, '') + 'sourcing-demo.js';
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
  const store = isDemo || typeof indexedDB === 'undefined' ? memoryStore() : idbStore('sourcing', userId);
  outbox = new Outbox(store, send, () => src().now(), { readsOk: () => src().now() - readOkAt < 120000 });
  outbox.onChange((l) => { kept.value = l; });
  kept.value = await outbox.items();
  left = isDemo ? null : new HeldLeft('sourcing', userId);
}

/** A tap the last visit made but did not get answered (a reload, the app closed): it goes now. One already taken is quiet. */
async function sendLeft(): Promise<void> {
  for (const w of left ? left.all() : []) {
    if (outbox) await outbox.run(w.kind, w.args).catch(() => undefined);
    if (left) left.drop(w.id);
  }
}

let readOkAt = 0;
/** The books as last read, and the tap in front of them (its new state shown until it is sent or undone). */
let raw: SourcingBooks | null = null;
let front: { kind: WriteName; args: unknown[] } | null = null;
const shown = (b: SourcingBooks): SourcingBooks => (front && ahead(b, src().now(), front.kind, front.args)) || b;
/** Read the books again. A failed read keeps the last copy on screen and says why. */
export async function refresh(): Promise<void> {
  try {
    raw = await src().books();
    books.value = shown(raw);
    readError.value = null;
    readOkAt = src().now();
    online.value = src().online();
  } catch (e) {
    readError.value = isOffline(e) ? 'No signal' : String((e as Error).message || e);
    online.value = !isOffline(e) && src().online();
  }
  now.value = src().now();
}

let timers = false;
async function ready(s: Session): Promise<void> {
  session.value = s;
  keepShopName(s.shopName);
  await openOutbox(s.userId);
  if (left && left.all().length) { await refresh(); await sendLeft(); }
  await refresh();
  const seed = src().dayMoves;
  openLog(s.userId, src().now(), seed ? seed() : undefined);
  phase.value = 'ready';
  if (isDemo || timers) return;
  timers = true;
  const waiting = () => kept.value.some((k) => k.state === 'kept');
  setInterval(() => { now.value = src().now(); if (waiting()) void flush(); }, 30000);
  setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 60000);
  window.addEventListener('online', () => { void flush(); void refresh(); });
  window.addEventListener('offline', () => { online.value = false; });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void holder.flush(); else if (waiting()) void flush(); });
  void flush();
}

/** A login that is not Sourcing's (the server said so): signed out, so the next open is the sign-in. */
async function notMine(e: unknown): Promise<void> {
  if (!(isDataError(e) && e.kind === 'refused')) return;
  try { await src().signOut(); } catch (_x) { /* signed out on this phone either way */ }
  session.value = null; books.value = null;
}

/** Start: the demo or the real books; signed in or the sign-in. With no signal it never hangs on a blank page. */
export async function start(real?: () => Promise<SourcingSource>): Promise<void> {
  try {
    source = isDemo ? await loadDemo() : real ? await real() : source;
    const s = await src().session();
    if (!s) { phase.value = 'login'; return; }
    await ready(s);
  } catch (e) {
    if (isOffline(e)) {
      readError.value = 'No signal'; online.value = false; phase.value = 'login';
      const again = () => { window.removeEventListener('online', again); void start(real); };
      window.addEventListener('online', again);
      return;
    }
    await notMine(e);
    phase.value = 'login';
  }
}

export async function signIn(email: string, password: string): Promise<void> {
  let s: Session;
  try { s = await src().signIn(email, password); } catch (e) { await notMine(e); throw e; }
  readError.value = null;
  await ready(s);
}

export async function signOut(): Promise<void> {
  await holder.flush();
  await src().signOut();
  toast.hide(); // the last move's word does not follow him to the sign-in
  books.value = null; session.value = null; pushes.value = false; phase.value = 'login';
}

/** This phone gets Sourcing's pushes (the real books in the phone app; nothing in the demo). Quiet on failure. */
export async function registerPush(): Promise<void> {
  const s = source;
  if (!s || !s.pushOn) return;
  try { pushes.value = (await s.pushOn()).on; } catch (_e) { pushes.value = false; }
}

/** The move a write makes (a price check's old figures, a clean-up's time), from the books before it. */
/** From the books as read, never a tap's new state shown in front of them. */
const madeBy = (kind: WriteName, args: unknown[]) => { const b = raw || books.peek(); return b ? moveOf(b, src().now(), kind, args) : null; };

/** A write now: through the outbox, then a fresh read. Rejects only when the server refused it (said in a toast). */
export async function act(kind: WriteName, ...args: unknown[]): Promise<{ kept: boolean }> {
  if (!outbox) throw new Error('Not signed in');
  const move = madeBy(kind, args);
  try {
    const r = await outbox.run(kind, args);
    keepMove(move, src().now());
    // Kept with no signal: the button answers now; the read would only wait on the same dead line.
    if (r.kept) { online.value = false; void refresh(); } else await refresh();
    return { kept: r.kept };
  } catch (e) {
    if (isDataError(e) && e.kind === 'refused') {
      // Answering a supplier's price: why not, and Try again unless it is answered (board Sourcing "Not saved").
      if (kind === 'decidePrice') toast.show('Not saved', { kind: 'error', sub: e.message, retry: e.code === 'done' ? undefined : () => { void act(kind, ...args).catch(() => undefined); } });
      else toast.show(e.message, { kind: 'error' });
    }
    await refresh();
    throw e;
  }
}

/** A slide (List it, Merge, Drop): never kept on the phone. No signal, or writes still waiting: it does not go. */
export async function slideNow(kind: WriteName, ...args: unknown[]): Promise<void> {
  const waits = kept.value.some((k) => k.state !== 'refused');
  if ((typeof navigator !== 'undefined' && navigator.onLine === false) || waits || !online.value) {
    online.value = false;
    throw dataError('offline', 'Needs signal');
  }
  const move = madeBy(kind, args);
  try { await send(kind, args); } catch (e) { if (isOffline(e)) online.value = false; await refresh(); throw e; }
  keepMove(move, src().now());
  await refresh();
}

/**
 * A supplier's one-time link. It never goes through the outbox and is kept nowhere: the page that asked holds it until
 * it is left. No signal: it is not asked for.
 */
export async function appLink(supplierId: string): Promise<AppLink> {
  if (!online.value || (typeof navigator !== 'undefined' && navigator.onLine === false)) throw dataError('offline', 'Needs signal');
  try { return await src().appLink(supplierId); } finally { void refresh(); }
}

let opens: Promise<boolean> | null = null;
/** Whether the supplier page now live can open a link: asked once a visit; a No is asked again next time. */
export function linksOpen(page: string): Promise<boolean> {
  opens = opens || src().linksOpen(page).then((ok) => { if (!ok) opens = null; return ok; });
  return opens;
}

/**
 * A one-tap move with Undo (All same, Same, Same item, Apply, Move to …, Ask): the new state shows at once,
 * the write waits 10 s, then `act`; Undo puts the old state back.
 */
export function tap(label: string, kind: WriteName, args: unknown[], undo?: () => void): void {
  const mine = { kind, args }, id = left ? left.add(kind, args, src().now()) : '';
  const answered = () => { if (left && id) left.drop(id); };
  holder.hold({
    label,
    undo: () => { answered(); if (front === mine) { front = null; showMove(null); } if (raw) books.value = shown(raw); if (undo) undo(); },
    send: () => {
      if (front === mine) front = null;
      return act(kind, ...args).catch(() => undefined).finally(() => { answered(); if (!front) showMove(null); });
    },
  });
  const was = books.peek();
  showMove(madeBy(kind, args));
  front = mine;
  if (was) books.value = (ahead(was, src().now(), kind, args)) || was;
  heldOn = top.peek().key;
}
let heldOn = 0;
// Leaving the screen a tap was made on sends it at once.
effect(() => { const t = top.value; if (holder.current && t.key !== heldOn) void holder.flush(); });
export const undoHeld = (): void => holder.undo();

export async function flush(): Promise<void> {
  if (!outbox) return;
  await outbox.flush();
  await refresh();
}

export async function discard(id: string): Promise<void> {
  if (outbox) await outbox.discard(id);
}
