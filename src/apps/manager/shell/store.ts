/*
 * The Manager app's state: signals over the ManagerSource. Screens read these and call
 * `answer` (a tap: waits 10 s with Undo, then goes) or `act` (a slide or a page's Save:
 * goes at once). Every write goes through the one outbox (spec 06 Q4), so with no signal
 * it is kept on the phone and sent once; a live read follows, so every screen sees the
 * same books.
 *
 *   phase     starting → login | no-reach | ready
 *   books     the shop as last read (null while it loads)
 *   kept      answers kept on this phone (no signal: "Waits")
 *   notDone   the bar: amber no signal · red "Not sent · tell Kevin · code" · blue someone else
 *   held      the answer waiting its 10 s (Undo), or null
 */
import { keepFresh } from '../../../core/fresh.ts';
import { managerScope } from '../../../core/manager/scope.ts';
import { computed, effect, signal } from '@preact/signals';
import { dataError, isDataError } from '../../../core/datasource.ts';
import { Held, HeldLeft, type HeldNow, type HeldWrite } from '../../../core/held.ts';
import { idbStore, isOffline, memoryStore, Outbox, type Kept } from '../../../core/outbox.ts';
import { notDone as wordIt, type NotDone } from '../../../core/manager/errors.ts';
import { queue } from '../../../core/manager/queue.ts';
import { WHOLE_AFTER, type ManagerSource, type WriteName } from '../../../core/manager/source.ts';
import type { ManagerBooks, ManagerSession } from '../../../core/manager/types.ts';
import { keepShopName } from '../../../core/shop-name.ts';
import { toast } from '../../../ui/toast.tsx';
import { nav, top } from './nav.ts';

declare global {
  interface Window { owManagerDemo?: { managerDemo: (search: string) => ManagerSource } }
}

export type Phase = 'starting' | 'login' | 'no-reach' | 'ready';

export const isDemo = typeof location !== 'undefined' && /[?&]demo(&|=|$)/.test(location.search);
let source: ManagerSource | null = null;

export const phase = signal<Phase>('starting');
export const session = signal<ManagerSession | null>(null);
export const books = signal<ManagerBooks | null>(null);
export const online = signal(true);
export const kept = signal<Kept[]>([]);
export const now = signal<number>(Date.now());
export const notDone = signal<(NotDone & { retry: (() => void) | null }) | null>(null);
export const held = signal<HeldNow | null>(null);
export const saved = signal<ManagerBooks | null>(null);


const holder = new Held();
holder.onChange((h) => { held.value = h; });
let outbox: Outbox | null = null;
/** Answers still in their 10 s, kept on this phone until they are answered (core/held.ts). */
let left: HeldLeft | null = null;
/** Said or given twice if sent twice: a nudge buzzes again, an order given again starts its pick again. */
const ONCE: WriteName[] = ['nudge', 'giveTo'];
/** Answers being sent now (after their 10 s): All decided waits for them. */
export const sending = signal<string[]>([]);
/** A slide is open on a page with the bar (To bill's twin): the + rests, so the page keeps one red. */
export const slideOpen = signal(false);
/** The last answer the books refused or that did not send: its decision is back, with Try again. */
/** slide: Try again only puts the slide back (the person slides again); a tap's Try again sends it again. */
export const failed = signal<{ key: string; label: string; why: string; retry: () => void; slide?: boolean } | null>(null);
/** Keys answered on this phone and not yet read back: they leave the queue at once. */
export const answered = signal<string[]>([]);
/** The queue, in order, less what this phone just answered: the + badge, Needs you, the sheet's "n of N". */
export const waiting = computed(() => (books.value ? queue(books.value).filter((a) => !answered.value.includes(a.key)) : []));

function src(): ManagerSource {
  if (!source) throw new Error('The app has not started');
  return source;
}
/** A photo the yard took (decide/kinds/Photo.tsx). */
export const photoOf = (path: string): Promise<string> => src().photo(path);

/** The real books: loaded on first use, so the demo page never pulls the Supabase layer in. */
export function useSource(s: ManagerSource): void { source = s; }

function loadDemo(): Promise<ManagerSource> {
  return new Promise((resolve, reject) => {
    const done = () => (window.owManagerDemo ? resolve(window.owManagerDemo.managerDemo(location.search)) : reject(new Error('The demo did not load')));
    if (window.owManagerDemo) { done(); return; }
    const el = document.createElement('script');
    el.src = location.pathname.replace(/[^/]*$/, '') + 'manager-demo.js';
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
  const store = isDemo || typeof indexedDB === 'undefined' ? memoryStore([]) : idbStore('manager', userId);
  // Sent in order per order (spec 06 §7a); a write stuck while the books read fine is marked "Not sent", never left to jam the rest.
  outbox = new Outbox(store, send, () => src().now(), { scopeOf: managerScope, readsOk: () => src().now() - readOkAt < 120000 });
  outbox.onChange((l) => { kept.value = l; });
  kept.value = await outbox.items();
  left = isDemo ? null : new HeldLeft('manager', userId);
}

/** Answers the last visit tapped but did not get answered (the phone closed the app): they go now. */
async function sendLeft(): Promise<void> {
  if (!left || !left.all().length) return;
  await left.sendAll((kind, args) => (outbox ? outbox.run(kind, args) : Promise.resolve()), ONCE,
    (w, e) => toast.show('Not sent', { kind: 'error', sub: [w.label, wordIt(e, w.kind).text].filter(Boolean).join('. '), ms: 20000 }));
  await refresh(true);
}

/** Read the books: the whole snapshot first, then the live refresh. A failed read keeps the copy on screen. */
export async function refresh(whole = false): Promise<void> {
  try {
    const b = whole || !books.value ? await src().snapshot() : await src().live();
    books.value = b; readOkAt = src().now();
    answered.value = answered.value.filter((k) => b.asks.some((a) => a.key === k));
    online.value = src().online();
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

function openDemoPush(): void {
  const m = /[?&]push=([a-z_.]+)(?::([^&]+))?/.exec(location.search);
  if (!m) return;
  // &push=x:<ask key> opens that decision; &push=<kind>:<k>=<v>,… goes through the phone's own map (shell/pushes.ts).
  const v = m[2] ? decodeURIComponent(m[2]) : null;
  if (m[1] === 'x' || !v || !v.includes('=')) { nav.push('decide', v ? { id: v } : {}); return; }
  const data: Record<string, string> = { kind: m[1] };
  v.split(',').forEach((kv) => { const i = kv.indexOf('='); if (i > 0) data[kv.slice(0, i)] = kv.slice(i + 1); });
  void import('./native.ts').then((n) => n.openPush(data));
}

let timers = false;
async function ready(s: ManagerSession): Promise<void> {
  session.value = s;
  keepShopName(s.shopName);
  now.value = src().now();
  await openOutbox(s.userId);
  await refresh(true);
  await sendLeft();
  phase.value = books.value || online.value ? 'ready' : 'no-reach';
  if (phase.value === 'no-reach' && src().savedCopy) saved.value = await src().savedCopy!().catch(() => null);
  if (isDemo) openDemoPush();
  if (timers) return;
  timers = true;
  window.addEventListener('online', () => { void flush(); });
  // The phone knows it lost signal: every slide locks at once ("… needs signal"), not after the next failed read.
  window.addEventListener('offline', () => { online.value = false; });
  if (isDemo) return;
  // What this phone kept goes every 30 s while something waits, not only when the phone says it is back online (spec 06 §7a).
  setInterval(() => { now.value = src().now(); if (kept.value.some((k) => k.state === 'kept')) void flush(); }, 30000);
  keepFresh(() => refresh());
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

/** Start: the demo or the real books; signed in or the sign-in. With no signal it never hangs. */
export async function start(real?: () => Promise<ManagerSource>): Promise<void> {
  try {
    source = isDemo ? await loadDemo() : real ? await real() : source;
    const s = await src().session();
    if (!s) { phase.value = 'login'; return; }
    await ready(s);
  } catch (e) {
    phase.value = isOffline(e) ? 'no-reach' : 'login';
  }
}

export async function signIn(email: string, password: string): Promise<void> {
  await ready(await src().signIn(email, password));
}

export async function signOut(): Promise<void> {
  await holder.flush();
  await src().signOut();
  books.value = null; session.value = null; phase.value = 'login';
}

export function openCopy(): void {
  if (!saved.value) return;
  books.value = saved.value; online.value = false; phase.value = 'ready';
}

/**
 * A write now (a slide, a Save): through the outbox, then a live read. Kept (no signal): resolves
 * { kept: true }. Refused: the bar or a toast says it in plain words, Try again sends it again, and
 * it rejects so the screen keeps its work.
 */
export async function act(kind: WriteName, ...args: unknown[]): Promise<{ kept: boolean }> {
  return send1(false, kind, args);
}

/** `act` for a screen that says a failure itself (its dock's "Not merged · Try again"): no bar too. A clash still uses the band. */
export async function actHere(kind: WriteName, ...args: unknown[]): Promise<{ kept: boolean }> {
  return send1(true, kind, args);
}

/**
 * A slide on the Decide sheet: sent now like `act`, but a refusal or failure is said on its card
 * ("Not sent · … still sees · … decides · Try again"), not the bar; a clash still uses the band.
 */
export async function slideAnswer(key: string, label: string, kind: WriteName, args: unknown[]): Promise<{ kept: boolean }> {
  if (failed.value && failed.value.key === key) failed.value = null;
  try {
    return await send1(true, kind, args, true);
  } catch (e) {
    if (!isOffline(e) && wordIt(e, kind).tone !== 'someone') {
      const n = wordIt(e, kind);
      failed.value = { key, label, why: n.tone === 'refused' ? n.text : '', retry: () => undefined, slide: true };
    }
    throw e;
  }
}

/**
 * A slide moves money or books and is never kept on the phone (spec 04-screens-manager: "It needs signal:
 * offline it … waits"; test-shop-1 F12). With no signal, or answers still waiting to send, it does not go:
 * the slide locks ("… needs signal") and the knob comes back. Only a tap is kept.
 */
export async function slideNow(kind: WriteName, ...args: unknown[]): Promise<{ kept: boolean }> {
  return send1(false, kind, args, true);
}
async function direct(kind: WriteName, args: unknown[]): Promise<{ kept: boolean }> {
  const waits = kept.value.some((k) => k.state !== 'refused');
  if ((typeof navigator !== 'undefined' && navigator.onLine === false) || waits) {
    online.value = false;
    throw dataError('offline', 'Needs signal');
  }
  try { await send(kind, args); } catch (e) { if (isOffline(e)) online.value = false; throw e; }
  return { kept: false };
}

/** quiet: a tap answer's failure is said on its own card (Decide's "Not sent · … · Try again"), not the bar too. now: a slide (never kept). */
async function send1(quiet: boolean, kind: WriteName, args: unknown[], now = false): Promise<{ kept: boolean }> {
  if (!outbox) throw new Error('Not signed in');
  try {
    if (now) {
      await direct(kind, args);
      if (notDone.value && notDone.value.retry !== reread) notDone.value = null;
      await refresh(WHOLE_AFTER.has(kind));
      return { kept: false };
    }
    const r = await outbox.run(kind, args);
    // Kept with no signal: the screen answers now; the read would only wait on the same dead line.
    if (r.kept) { online.value = false; void refresh(); return { kept: true }; }
    if (notDone.value && notDone.value.retry !== reread) notDone.value = null;
    await refresh(WHOLE_AFTER.has(kind));
    return { kept: r.kept };
  } catch (e) {
    // A slide with no signal says so on its lock (online is false now), not as a failure.
    if (now && isOffline(e)) throw e;
    const n = wordIt(e, kind);
    if (quiet && n.tone !== 'someone') { if (isDataError(e) && e.kind === 'clash') await refresh(); throw e; }
    if (n.tone === 'refused') toast.show(n.text, { kind: 'error' });
    else notDone.value = { ...n, retry: n.tone === 'failed' ? () => { notDone.value = null; void act(kind, ...args).catch(() => undefined); } : null };
    if (isDataError(e) && e.kind === 'clash') await refresh();
    throw e;
  }
}

/**
 * An answer by a tap: the decision leaves the queue at once and the next one comes; the write waits
 * 10 s with Undo (the strip "Approved · #0555 · Grace sees it"), then goes through `act`.
 * `label` is what the strip says; `then` is told how it went.
 */
export function answer(key: string | null, label: string, kind: WriteName, args: unknown[],
  o: { quiet?: boolean; undo?: () => void; then?: (r: { kept: boolean } | null, e?: unknown) => void } = {}): void {
  if (key) answered.value = [...answered.value, key];
  if (key && failed.value && failed.value.key === key) failed.value = null;
  const id = left ? left.add(kind, args, src().now(), label) : '';
  const taken = () => { if (left && id) left.drop(id); };
  const back = () => { taken(); if (key) answered.value = answered.value.filter((k) => k !== key); if (o.undo) o.undo(); };
  const w: HeldWrite = {
    label, quiet: o.quiet, undo: back,
    send: () => {
      if (left && id) left.going(id);
      if (key) sending.value = [...sending.value, key];
      const done = () => { taken(); if (key) sending.value = sending.value.filter((k) => k !== key); };
      return send1(!!o.quiet, kind, args).then((r) => { done(); if (o.then) o.then(r); }, (e) => {
        done();
        // Refused or failed: the decision comes back with why, and Try again sends the same answer (the work is kept).
        // A clash is said once, by the band ("Someone else just did this · Refreshed"), never also as Not sent.
        if (key && !isOffline(e) && wordIt(e, kind).tone !== 'someone') { const n = wordIt(e, kind); failed.value ={ key, label, why: n.tone === 'refused' ? n.text : '', retry: () => answer(key, label, kind, args, o) }; }
        back(); if (o.then) o.then(null, e);
      });
    },
  };
  holder.hold(w);
  heldOn = top.peek().key;
}
let heldOn = 0;
// Leaving the sheet or page an answer was made on sends it at once — except Decide, which moves on by itself.
effect(() => { const t = top.value; if (holder.current && t.key !== heldOn && t.id !== 'decide') void holder.flush(); });
/** An answer made from a push (shell/decide.ts): the strip with its Undo. The phone sends it; here it only reads again. */
export function holdFromPush(label: string, undo: () => void): void {
  holder.hold({ label, send: () => refresh(), undo });
}
export const undoHeld = (): void => holder.undo();
export const flushHeld = (): Promise<unknown> => holder.flush();

export async function flush(): Promise<void> {
  if (!outbox) return;
  await outbox.flush();
  const left = (await outbox.items()).filter((k) => k.state !== 'refused').length;
  if (!left) online.value = src().online();
  await refresh();
}

export async function registerPush(): Promise<void> {
  const s = source;
  if (!s || !s.pushOn) return;
  try { await s.pushOn(); } catch (_e) { /* no Play services, permission off, no signal */ }
}
