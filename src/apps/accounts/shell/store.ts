/*
 * The Accounts app's state: signals over the AccountsSource. Screens read these and write with:
 *
 *   await act('recordBill', bill)          a Save or a button: now, through the outbox (no signal: kept, sent once)
 *   tap('Corrected · 276,000', 'correct', [x], undo?)   a one-tap move with a 10 s Undo (src/core/held.ts): its
 *                                          new state shows at once (core/accounts/ops ahead()), then `act`;
 *                                          leaving the screen sends it at once; Undo puts the old back
 *   await slideNow('refund:' + id, 'giveRefund', id, 'cash')     a slide: now. The first word is the slide's slot:
 *                                          the same slide tried again carries the same key (core/accounts/keys.ts),
 *                                          so money is never booked twice. No signal: kept, and sent once
 *
 * Every keyed write gets its key here; screens never make one. Once the server has
 * said yes its new state shows at once (ops ahead()) and the books are read again behind it: nobody waits on that
 * read (ACC-002). A read that overlapped a write is dropped, so it never puts the old figures back.
 *
 *   phase    starting → login | ready
 *   books    the shop as last read (null while it loads)
 *   kept     writes kept on this phone (no signal) or refused; waitingFor(…) finds one for a row
 *   held     the tap waiting its 10 s (the toast's Undo), or null
 *   pushes   whether this phone is signed up for Accounts' pushes
 */
import { effect, signal } from '@preact/signals';
import { phoneStore, scopeOf, SlideKeys, withKey } from '../../../core/accounts/keys.ts';
import { ahead, unsaved } from '../../../core/accounts/ops/index.ts';
import { KEYED, type AccountsSource, type WriteName } from '../../../core/accounts/source.ts';
import type { AccountsBooks } from '../../../core/accounts/types.ts';
import { dataError, isDataError } from '../../../core/datasource.ts';
import { Held, HeldLeft, type HeldNow } from '../../../core/held.ts';
import { idbStore, isOffline, memoryStore, Outbox, type Kept } from '../../../core/outbox.ts';
import { keepShopName } from '../../../core/shop-name.ts';
import type { Session } from '../../../core/types.ts';
import { toast } from '../../../ui/toast.tsx';
import { nav, top } from './nav.ts';

declare global {
  interface Window { owAccountsDemo?: { accountsDemo: (search: string) => AccountsSource } }
}

export type Phase = 'starting' | 'login' | 'ready';

export const isDemo = typeof location !== 'undefined' && /[?&]demo(&|=|$)/.test(location.search);
let source: AccountsSource | null = null;

export const phase = signal<Phase>('starting');
export const session = signal<Session | null>(null);
export const books = signal<AccountsBooks | null>(null);
export const online = signal(true);
export const kept = signal<Kept[]>([]);
export const now = signal<number>(Date.now());
export const readError = signal<string | null>(null);
export const held = signal<HeldNow | null>(null);
export const pushes = signal(false);

const holder = new Held();
holder.onChange((h) => { held.value = h; });
let outbox: Outbox | null = null;
let keys = new SlideKeys();
/** Taps still in their 10 s, kept on this phone until they are answered (core/held.ts). */
let left: HeldLeft | null = null;

function src(): AccountsSource {
  if (!source) throw new Error('The app has not started');
  return source;
}

function loadDemo(): Promise<AccountsSource> {
  return new Promise((resolve, reject) => {
    const done = () => (window.owAccountsDemo ? resolve(window.owAccountsDemo.accountsDemo(location.search)) : reject(new Error('The demo did not load')));
    if (window.owAccountsDemo) { done(); return; }
    const el = document.createElement('script');
    el.src = location.pathname.replace(/[^/]*$/, '') + 'accounts-demo.js';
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
  const store = isDemo || typeof indexedDB === 'undefined' ? memoryStore() : idbStore('accounts', userId);
  outbox = new Outbox(store, send, () => src().now(), { scopeOf, readsOk: () => src().now() - readOkAt < 120000 });
  outbox.onChange((l) => { kept.value = l; });
  kept.value = await outbox.items();
  left = isDemo ? null : new HeldLeft('accounts', userId);
  keys = new SlideKeys(isDemo ? null : phoneStore('ow-slide:accounts:' + userId));
}

/** A tap the last visit made but did not get answered (a reload, the app closed): it goes now, with the key it had. */
async function sendLeft(): Promise<void> {
  const o = outbox;
  if (left && o) await left.sendAll((kind, args) => writes(() => o.run(kind, args)));
}

let readOkAt = 0;
/** The books as last read, and the tap in front of them (its new state shown until it is sent or undone). */
let raw: AccountsBooks | null = null;
let front: { kind: WriteName; args: unknown[] } | null = null;
const shown = (b: AccountsBooks): AccountsBooks => (front && ahead(b, src().now(), front.kind, front.args)) || b;
/** Moves when a write starts and when it ends: a read that saw it move holds neither the old books nor the new. */
let turn = 0;
async function writes<T>(fn: () => Promise<T>): Promise<T> {
  turn += 1;
  try { return await fn(); } finally { turn += 1; }
}
let reading: { turn: number; done: Promise<void> } | null = null;
/** Read the books again (one read at a time for the same books). Whoever writes calls this after `writes`. */
export function refresh(): Promise<void> {
  if (reading && reading.turn === turn) return reading.done;
  const mine = { turn, done: readBooks(turn) };
  reading = mine;
  return mine.done.finally(() => { if (reading === mine) reading = null; });
}
/** A failed read keeps the last copy on screen and says why. */
async function readBooks(at: number): Promise<void> {
  try {
    const b = await src().books();
    if (!session.value) return; // signed out meanwhile
    if (at !== turn && raw) return; // a write overlapped it; the read after that write is the one to show
    raw = b;
    books.value = shown(raw);
    readError.value = null;
    readOkAt = src().now();
    online.value = src().online();
  } catch (e) {
    if (at !== turn && raw && !isOffline(e)) return;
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
  phase.value = 'ready';
  if (isDemo || timers) return;
  timers = true;
  const waiting = () => kept.value.some((k) => k.state === 'kept');
  setInterval(() => { now.value = src().now(); if (waiting()) void flush(); }, 30000);
  setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 90000); // accounts.html:1462
  window.addEventListener('online', () => { void flush(); void refresh(); });
  window.addEventListener('offline', () => { online.value = false; });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void holder.flush(); else if (waiting()) void flush(); });
  void flush();
}

/** A login that is not Accounts' (the server said so): signed out, so the next open is the sign-in. */
async function notMine(e: unknown): Promise<void> {
  if (!(isDataError(e) && e.kind === 'refused')) return;
  try { await src().signOut(); } catch (_x) { /* signed out on this phone either way */ }
  session.value = null; books.value = null;
}

/** Start: the demo or the real books; signed in or the sign-in. With no signal it never hangs on a blank page. */
export async function start(real?: () => Promise<AccountsSource>): Promise<void> {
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
  toast.hide(); // the last move's word does not follow them to the sign-in
  raw = null; books.value = null; session.value = null; pushes.value = false; phase.value = 'login';
}

/** This phone gets Accounts' pushes (the real books in the phone app; nothing in the demo). Quiet on failure. */
export async function registerPush(): Promise<void> {
  const s = source;
  if (!s || !s.pushOn) return;
  try { pushes.value = (await s.pushOn()).on; } catch (_e) { pushes.value = false; }
}

/** What was made a moment ago has no id yet; the read on its way brings it. */
const SAVING = 'Still saving. Try again in a moment';

/** Through the outbox; taken, its new state shows now and the books are read behind it. The arguments carry their key already. */
async function run(kind: WriteName, args: unknown[]): Promise<{ kept: boolean }> {
  if (!outbox) throw new Error('Not signed in');
  const o = outbox;
  try {
    if (unsaved(args)) throw dataError('refused', SAVING, 'OWWAIT');
    const r = await writes(() => o.run(kind, args));
    if (r.kept) { online.value = false; void refresh(); return { kept: true }; }
    const next = raw && ahead(raw, src().now(), kind, args);
    if (next) { raw = next; books.value = shown(raw); void refresh(); } else await refresh();
    return { kept: false };
  } catch (e) {
    if (raw) books.value = shown(raw); // a refused tap's new state goes with its answer
    void refresh();
    throw e;
  }
}

/** A write now. Rejects only when the server refused it (said in a toast). */
export async function act(kind: WriteName, ...args: unknown[]): Promise<{ kept: boolean }> {
  try { return await run(kind, withKey(kind, args)); } catch (e) {
    if (isDataError(e) && e.kind === 'refused') toast.show(e.message, { kind: 'error' });
    throw e;
  }
}

/** A photo that goes with a write: up now, its path back. Not kept with no signal. */
export const keepPhoto = (file: Blob): Promise<string> => src().keepPhoto(file);

/**
 * A slide. `slot` names it (one per slide on screen: 'plus', 'pay', 'refund:' + id); tried again with the same
 * figures it carries the same key. It rejects with the server's sentence, for the slide to show with "Try again".
 * Kept on the phone when there is no signal ({ kept: true }), but only once the books take keys: before that a
 * write sent twice would be booked twice, so it says "Needs signal".
 */
export async function slideNow(slot: string, kind: WriteName, ...args: unknown[]): Promise<{ kept: boolean }> {
  await holder.flush(); // a tap still in its 10 s goes first: the slide is on the books it was shown on
  if (kind === 'closeDay' && kept.value.some((k) => k.state === 'refused')) throw dataError('refused', 'Something is not sent yet. Send it or drop it first', 'OWKEPT');
  const b = raw, noSignal = !online.value || (typeof navigator !== 'undefined' && navigator.onLine === false);
  const all = withKey(kind, args, keys.for(slot, [kind, ...args]));
  if (KEYED.has(kind) && !(b && b.keyed)) {
    if (noSignal || kept.value.some((k) => k.state !== 'refused')) { online.value = false; throw dataError('offline', 'Needs signal'); }
    try { await writes(() => send(kind, all)); } catch (e) { if (isOffline(e)) online.value = false; await refresh(); throw e; }
    keys.done(slot);
    await refresh();
    return { kept: false };
  }
  const r = await run(kind, all);
  keys.done(slot); // booked, or in the outbox with its key
  return r;
}

/**
 * A one-tap move with Undo (Matches, Correct, Leave it, Send, Give cash, Record, a promise, a day off): the new
 * state shows at once, the write waits 10 s, then goes; Undo puts the old state back. `refused` gets the reason; true:
 * the page says it itself (with its own Try again), so no card comes over it.
 */
export function tap(label: string, kind: WriteName, args: unknown[], undo?: () => void, refused?: (why: string) => boolean): void {
  const all = withKey(kind, args), mine = { kind, args: all }, id = left ? left.add(kind, all, src().now()) : '';
  const answered = () => { if (left && id) left.drop(id); };
  holder.hold({
    label,
    undo: () => { answered(); if (front === mine) front = null; if (raw) books.value = shown(raw); if (undo) undo(); },
    send: () => {
      if (front === mine) front = null;
      return sendTap(label, kind, all, refused).finally(answered);
    },
  });
  const was = books.peek();
  front = mine;
  if (was) books.value = ahead(was, src().now(), kind, all) || was;
  heldOn = top.peek().key;
}
/** A tap's write; refused, the old state is back and the card says what did not go, with the reason and Try again (the same key). */
const sendTap = (label: string, kind: WriteName, all: unknown[], shown?: (why: string) => boolean): Promise<unknown> => run(kind, all).catch((e) => {
  if (!isDataError(e) || e.kind !== 'refused' || (shown && shown(e.message))) return;
  // Line-up G6-2: a closed day refuses the write (0197:204). Sending again cannot work: the one way on is to open the day.
  const closed = /^(.+) is closed\./.exec(e.message);
  if (closed) toast.show('Not saved', { kind: 'error', sub: `${closed[1]} is closed`, ms: 20000, retryWord: 'Open again', retry: () => nav.push('cash/closed', {}) });
  else toast.show('Not saved', { kind: 'error', sub: `${label}. ${e.message}`, ms: 20000, retry: () => { void sendTap(label, kind, all); } });
});
let heldOn = 0;
// Leaving the screen a tap was made on sends it at once.
effect(() => { const t = top.value; if (holder.current && t.key !== heldOn) void holder.flush(); });
export const undoHeld = (): void => holder.undo();

/** The write kept on this phone for a row ("Not sent yet", or "Not sent" with its reason and Try again), or null. */
export function waitingFor(kind: WriteName, is: (args: unknown[]) => boolean): Kept | null {
  return kept.value.find((k) => k.kind === kind && is(Array.isArray(k.args) ? k.args : [k.args])) || null;
}

export async function flush(): Promise<void> {
  if (!outbox) return;
  const o = outbox;
  await writes(() => o.flush());
  await refresh();
}

/** Try a refused write again, with the key it had. */
export async function retry(id: string): Promise<void> {
  if (!outbox) return;
  await outbox.retry(id);
  await flush();
}

export async function discard(id: string): Promise<void> {
  if (outbox) await outbox.discard(id);
}
