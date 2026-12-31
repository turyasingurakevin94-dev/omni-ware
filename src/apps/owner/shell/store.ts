/*
 * The Owner app's state: signals over OwnerSource. Screens read these, and say things with:
 *
 *   say(s, '25% again')      one line for every write. What the 10 s is for (a step-in, a switch, a number, a day off)
 *                            waits with Undo; hiring, the goal, pay and set-up go now (core/owner/hold.ts waits()).
 *                            No signal: kept on this phone, sent once. The new state shows at once
 *   saidOn('act:28')         what was said on one thing and is not with the server yet: held · sending · kept · refused
 *   wentOn('act:28')         the server has just taken it (6 s): time for the bell line and "25% again"
 *   undo(key) · again(key) · drop(key)
 *   deleteForGood(…)         a slide: now, or "Needs signal"; never kept
 *
 *   phase    starting → login | ready
 *   books    the shop as last read, with what was just said already in it (core/owner/ops.ts ahead). null: loading
 *   asOf     when it was read, for "As of 18:40"
 */
import { chooseShopOnPhone, chosenShop, forgetShop } from '../../../core/shop-choice.ts';
import { computed, signal, type ReadonlySignal } from '@preact/signals';
import { createContext } from 'preact';
import { useContext, useEffect } from 'preact/hooks';
import { phoneStore, SlideKeys } from '../../../core/accounts/keys.ts';
import { dataError, isDataError } from '../../../core/datasource.ts';
import { HeldLeft } from '../../../core/held.ts';
import { idbStore, isOffline, memoryStore } from '../../../core/outbox.ts';
import { Says, waits, type SaidNow } from '../../../core/owner/hold.ts';
import { ahead, scopeOf } from '../../../core/owner/ops.ts';
import type { OwnerSource } from '../../../core/owner/source.ts';
import type { Act, DeleteCheck, DeleteKind, LogDay, OwnerBooks, Say } from '../../../core/owner/types.ts';
import { tells, willBe } from '../../../core/owner/words.ts';
import { keepShopName } from '../../../core/shop-name.ts';
import { addDays, dayOf } from '../../../core/time.ts';
import type { Day, Ms, Session } from '../../../core/types.ts';
import { shareFile } from './share.ts';

declare global {
  interface Window { owOwnerDemo?: { ownerDemo: (search: string) => OwnerSource } }
}

export type Phase = 'starting' | 'login' | 'which-shop' | 'ready';
export const isDemo = typeof location !== 'undefined' && /[?&]demo(&|=|$)/.test(location.search);

export const phase = signal<Phase>('starting');
export const session = signal<Session | null>(null);
export const online = signal(true);
export const now = signal<Ms>(Date.now());
export const readError = signal<string | null>(null);
export const reading = signal(false);
export const said = signal<SaidNow[]>([]);
/** What the server has just taken, gone after 6 s. */
export const went = signal<SaidNow | null>(null);
export const pushes = signal(false);
const read = signal<OwnerBooks | null>(null);
/** Days before the last seven, read when they are opened ("Another day"). */
const older = signal<Record<Day, { day: LogDay; acts: Act[] }>>({});
/** Refused things are not in it: the old value is back on the screen. */
export const books = computed<OwnerBooks | null>(() => {
  const r = read.value;
  if (!r) return null;
  // The older days read here are the log too: an act of theirs opens, is found and is stepped in on like any other.
  const from = addDays(dayOf(r.at), -7), past = Object.keys(older.value).filter((d) => d <= from).sort().reverse().flatMap((d) => older.value[d].acts);
  const b = past.length ? { ...r, log: { days: r.log.days, acts: [...r.log.acts.filter((a) => a.day > from), ...past] } } : r;
  return said.value.filter((s) => s.state !== 'refused').reduce((x, s) => ahead(x, s.say, s.at), b);
});
export const asOf: ReadonlySignal<Ms | null> = computed(() => read.value && read.value.at);

let source: OwnerSource | null = null;
let says: Says | null = null;
let keys = new SlideKeys();
let readOkAt = 0;
function src(): OwnerSource {
  if (!source) throw new Error('The app has not started');
  return source;
}

function loadDemo(): Promise<OwnerSource> {
  return new Promise((resolve, reject) => {
    const done = () => (window.owOwnerDemo ? resolve(window.owOwnerDemo.ownerDemo(location.search)) : reject(new Error('The demo did not load')));
    if (window.owOwnerDemo) { done(); return; }
    const el = document.createElement('script');
    el.src = location.pathname.replace(/[^/]*$/, '') + 'owner-demo.js';
    el.onload = done;
    el.onerror = () => reject(new Error('The demo did not load'));
    document.head.appendChild(el);
  });
}

/* ---- reading ---- */
let turn = 0;
function took(b: OwnerBooks): void {
  read.value = b; readError.value = null; readOkAt = src().now(); now.value = src().now(); online.value = src().online();
}
/** Read the shop again. A failed read keeps the last figures and says why; one that a later read passed is dropped. */
export async function refresh(): Promise<void> {
  const mine = ++turn;
  reading.value = true;
  try {
    const b = await src().books();
    if (mine === turn && session.value) took(b);
  } catch (e) {
    if (mine !== turn) return;
    if (isDataError(e) && e.kind === 'signed-out') { toLogin(); return; }
    readError.value = isOffline(e) ? 'No signal' : String((e as Error).message || e);
    online.value = !isOffline(e) && src().online();
    now.value = src().now();
  } finally { if (mine === turn) reading.value = false; }
}
function toLogin(): void { read.value = null; session.value = null; older.value = {}; phase.value = 'login'; }

/** A day's decisions, or null while they are not on this phone yet (ask with loadDays). */
export function dayActs(day: Day): Act[] | null {
  const b = books.value;
  return b && (day > addDays(dayOf(b.at), -7) || older.value[day]) ? b.log.acts.filter((a) => a.day === day) : null;
}
export const dayCount = (day: Day): LogDay | null => older.value[day]?.day || books.value?.log.days.find((d) => d.day === day) || null;
/** 31 days at most. Rejects with the reason; the page says it with Try again. */
export async function loadDays(from: Day, to: Day): Promise<void> {
  const l = await src().log(from, to), next = { ...older.peek() };
  for (let d = from; d <= to; d = addDays(d, 1)) next[d] = { day: l.days.find((x) => x.day === d) || { day: d, decided: 0, standsOut: 0 }, acts: l.acts.filter((a) => a.day === d) };
  older.value = next;
}

/** The server has a step-in on one of those days, which its next read does not bring: the act is marked answered here. */
function answerOlder(s: Say): void {
  const l = older.peek(), b = read.peek(), day = s.do === 'stepIn' && Object.keys(l).find((d) => l[d].acts.some((a) => a.id === s.actId));
  if (!day || !b || s.do !== 'stepIn') return;
  const me = b.people.find((p) => p.id === b.me), acts = l[day].acts.map((a): Act => (a.id === s.actId ? { ...a, answered: { id: `${a.id}:answer`, at: src().now(), by: me ? me.first : 'Owner', now: willBe(a, s.value) } } : a));
  older.value = { ...l, [day]: { ...l[day], acts } };
}

/* ---- saying ---- */
export function say(s: Say, words: string): void {
  const b = books.peek();
  if (!says || !b) return;
  const who = tells(b, s).who.join(', ');
  if (waits(s)) says.say(s, words, who); else void says.now(s, words, who);
}
export const undo = (key: string): boolean => !!says && says.undo(key);
export async function again(key: string): Promise<void> { if (says) await says.retry(key); }
export async function drop(key: string): Promise<void> { if (says) await says.drop(key); }
const lastOn = (scope: string): SaidNow | null => [...said.value].reverse().find((x) => scopeOf(x.say) === scope) || null;
export const saidOn = (scope: string): SaidNow | null => lastOn(scope);
export const wentOn = (scope: string): SaidNow | null => (went.value && scopeOf(went.value.say) === scope && !lastOn(scope) ? went.value : null);

/**
 * A row that shows its own Undo, "Not sent yet" and "25% again" claims its scope, and the frame then says nothing of it.
 * Whatever no screen claims, the frame draws over the tab bar (App.tsx), so Undo is never lost by moving away.
 */
export const claimed = signal<Record<string, number>>({});
/** True for the page under a sheet: it is only a picture, so it claims nothing. */
export const Covered = createContext(false);
export function useClaim(scope: string | null): void {
  const covered = useContext(Covered);
  useEffect(() => {
    if (!scope || covered) return undefined;
    const put = (n: number) => { claimed.value = { ...claimed.peek(), [scope]: Math.max(0, (claimed.peek()[scope] || 0) + n) }; };
    put(1);
    // Said there already: it is not said again on the next page.
    return () => { put(-1); if (went.peek() && scopeOf((went.peek() as SaidNow).say) === scope) went.value = null; };
  }, [scope, covered]);
}

/** The seconds left of an Undo, for its ring: ticks while one is held. */
export const left = signal(0);
let ticking: ReturnType<typeof setInterval> | null = null;
function tick(): void {
  const h = said.value.find((x) => x.state === 'held');
  left.value = h ? Math.max(0, Math.ceil((h.until - Date.now()) / 1000)) : 0;
  if (h && !ticking) ticking = setInterval(tick, 250);
  if (!h && ticking) { clearInterval(ticking); ticking = null; }
}

/* ---- Delete for good, a link, a copy ---- */
export const deleteCheck = (kind: DeleteKind, id: string): Promise<DeleteCheck> => src().deleteCheck(kind, id);
/** Never kept (§7): with no signal it says "Needs signal". The same slide tried again carries the same key. */
export async function deleteForGood(kind: DeleteKind, id: string, name: string): Promise<void> {
  const slot = `delete:${kind}:${id}`;
  if (!online.value || (!isDemo && navigator.onLine === false)) throw dataError('offline', 'Needs signal');
  try { await src().deleteForGood(kind, id, name, keys.for(slot, [kind, id, name])); } catch (e) {
    if (isOffline(e)) { online.value = false; throw dataError('offline', 'Needs signal'); }
    throw e;
  }
  keys.done(slot);
  await refresh();
}
export const signInLink = (personId: string): Promise<string> => src().link(personId);
export const lastCopy = signal<Ms | null>(null);
/** Every table into one file, handed to the phone to keep. False: they closed the share sheet. */
export async function saveCopy(): Promise<{ saved: boolean; missed: string[] }> {
  const c = await src().copy(), saved = await shareFile(c.file, c.text);
  if (saved && !c.missed.length) { src().copied(src().now()); lastCopy.value = src().lastCopy(); }
  return { saved, missed: c.missed };
}

/* ---- signing in, starting ---- */
let timers = false, wentTimer: ReturnType<typeof setTimeout> | null = null;
async function ready(s: Session): Promise<void> {
  session.value = s;
  keepShopName(s.shopName);
  keys = new SlideKeys(isDemo ? null : phoneStore('ow-slide:owner:' + s.userId));
  lastCopy.value = src().lastCopy();
  // One phone, one login's outbox. The demo keeps nothing past the page.
  says = new Says({
    send: async (x) => { await src().say(x); return src().books().catch(() => null); },
    store: isDemo || typeof indexedDB === 'undefined' ? memoryStore() : idbStore('owner', s.userId), left: isDemo ? null : new HeldLeft('owner', s.userId),
    now: () => src().now(), readsOk: () => src().now() - readOkAt < 120000,
  });
  says.onChange((l) => { said.value = l; tick(); if (l.some((x) => x.state === 'kept')) online.value = false; });
  says.onSent((b, x) => {
    answerOlder(x.say);
    turn += 1; // a read that began before this write holds the old figures
    if (b) took(b); else void refresh();
    went.value = x;
    if (wentTimer) clearTimeout(wentTimer);
    wentTimer = setTimeout(() => { went.value = null; }, 6000);
  });
  await refresh();
  if (!session.value) return;
  phase.value = 'ready';
  await says.start();
  if (timers) return;
  timers = true;
  setInterval(() => { now.value = src().now(); }, 30000);
  // Put away: what is held goes now. Back: what is kept goes, and the shop is read again.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void says?.leave(); else void back(); });
  window.addEventListener('pagehide', () => { void says?.leave(); });
  if (isDemo) return;
  setInterval(() => { if (document.visibilityState === 'visible') void back(); }, 90000);
  window.addEventListener('online', () => { void back(); });
  window.addEventListener('offline', () => { online.value = false; });
}
export async function back(): Promise<void> {
  if (phase.value !== 'ready') return;
  if (says) await says.flush();
  await refresh();
}

/** A login that is not the owner's (the server said so): signed out, so the next open is the sign-in. */
async function notMine(e: unknown): Promise<void> {
  if (!(isDataError(e) && e.kind === 'refused')) return;
  try { await src().signOut(); } catch (_x) { /* signed out on this phone either way */ }
  toLogin();
}
/** Line-up Ow-1: a sign-in that opens more than one shop asks which (kept on this phone until sign-out), instead of opening the first. */
async function enter(s: Session): Promise<void> {
  if (s.shops && s.shops.length > 1 && !s.shops.some((x) => x.shopId === chosenShop())) { session.value = s; phase.value = 'which-shop'; return; }
  await ready(s);
}
export async function openShop(shopId: string): Promise<void> {
  chooseShopOnPhone(shopId);
  phase.value = 'starting';
  await start();
}
export async function start(real?: () => Promise<OwnerSource>): Promise<void> {
  try {
    source = isDemo ? await loadDemo() : real ? await real() : source;
    const s = await src().session();
    if (!s) { phase.value = 'login'; return; }
    await enter(s);
  } catch (e) {
    if (isOffline(e)) { online.value = false; window.addEventListener('online', () => { void start(real); }, { once: true }); }
    await notMine(e);
    phase.value = 'login';
  }
}
export async function signIn(email: string, password: string): Promise<void> {
  let s: Session;
  try { s = await src().signIn(email, password); } catch (e) { await notMine(e); throw e; }
  await enter(s);
}
/** False: something is not sent yet, and it stays until it is. */
export async function signOut(): Promise<boolean> {
  if (says) { await says.leave(); await says.flush(); if (says.unsent) return false; }
  await src().signOut();
  forgetShop();
  went.value = null; pushes.value = false;
  toLogin();
  return true;
}
/** This phone gets the evening summary (the real books in the phone app). Quiet on failure. */
export async function registerPush(): Promise<void> {
  const s = source;
  if (!s || !s.pushOn) return;
  try { pushes.value = (await s.pushOn()).on; } catch (_e) { pushes.value = false; }
}
