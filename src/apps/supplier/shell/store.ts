/*
 * The Supplier app's state: signals over SupplierSource. Screens read these, and say things with:
 *
 *   say(s, go.words)         a slide, a switch, a reason: it waits 10 s with Undo, then goes (core/supplier/hold.ts).
 *                            The new state shows at once; leaving the app sends it; no signal keeps it here
 *   undo(key) · again(key)   Undo on "Not sent yet", Try again on "Not sent"
 *   said.value               everything said and not with the server yet; saidOn('ask') finds one for a card
 *
 *   phase    starting → open (an invite link) | pin → ready
 *   day      the day as the server last sent it, with what was just said already in it (ahead.ts). null: loading
 *   drafts   what they have set on an ask but not sent: the Today card and the opened ask show the same figures,
 *            and a reload brings them back (drafts.ts)
 */
import { EVERY } from '../../../core/fresh.ts';
import { computed, signal } from '@preact/signals';
import { HeldLeft } from '../../../core/held.ts';
import { idbStore, isOffline, memoryStore, type OutboxStore } from '../../../core/outbox.ts';
import { keepShopName } from '../../../core/shop-name.ts';
import { ahead } from '../../../core/supplier/ahead.ts';
import { Answers, scopeOf, type SaidNow } from '../../../core/supplier/hold.ts';
import type { SupplierDemo } from '../../../core/supplier/demo/index.ts';
import { askDrafts, hears, names, needsReady, priceDrafts, type Drafts, type ReadyDraft } from '../../../core/supplier/rules.ts';
import type { SupplierSource } from '../../../core/supplier/source.ts';
import type { Ask, Invite, Known, PriceAsk, Say, SupplierDay, SupplierSession } from '../../../core/supplier/types.ts';
import { dataError, isDataError } from '../../../core/datasource.ts';
import { onlyAsked, readDrafts, writeDrafts, type Kept } from './drafts.ts';

declare global {
  interface Window { owSupplierDemo?: { supplierDemo: (search: string) => SupplierDemo } }
}

export type Phase = 'starting' | 'open' | 'pin' | 'ready';
export const isDemo = typeof location !== 'undefined' && /[?&]demo(&|=|$)/.test(location.search);

export const phase = signal<Phase>('starting');
export const session = signal<SupplierSession | null>(null);
export const online = signal(true);
export const now = signal<number>(Date.now());
export const readError = signal<string | null>(null);
export const said = signal<SaidNow[]>([]);
/** The last answer the server took, for the toast "Denis has it". */
export const wentNow = signal<SaidNow | null>(null);
const read = signal<SupplierDay | null>(null);
/** Refused answers are not in it: their card stays as they set it. */
export const day = computed<SupplierDay | null>(() => {
  const d = read.value;
  return d && said.value.filter((s) => s.state !== 'refused').reduce((x, s) => ahead(x, s.say, s.at), d);
});

let source: SupplierSource | null = null;
let answers: Answers | null = null;
let readOkAt = 0;
function src(): SupplierSource {
  if (!source) throw new Error('The app has not started');
  return source;
}
export const demo = (): SupplierDemo | null => (isDemo ? (source as SupplierDemo | null) : null);

function loadDemo(): Promise<SupplierSource> {
  return new Promise((resolve, reject) => {
    const done = () => (window.owSupplierDemo ? resolve(window.owSupplierDemo.supplierDemo(location.search)) : reject(new Error('The demo did not load')));
    if (window.owSupplierDemo) { done(); return; }
    const el = document.createElement('script');
    el.src = location.pathname.replace(/[^/]*$/, '') + 'supplier-demo.js';
    el.onload = done;
    el.onerror = () => reject(new Error('The demo did not load'));
    document.head.appendChild(el);
  });
}

/** A photo of an item they offer: kept by the shop, its link back. */
export const sendPhoto = (b: Blob): Promise<string> => src().photo(b);

/* ---- the day ---- */
function took(d: SupplierDay): void {
  read.value = d;
  keepSet(onlyAsked(set.peek(), [...[d.ask, d.priceAsk].flatMap((a) => (a ? [a.ref] : [])), ...(needsReady(d.pickup) ? [readyRef(d.pickup.id)] : [])]));
  readError.value = null; online.value = true; readOkAt = src().now(); now.value = src().now();
  keepShopName(d.shop.name);
}
/** The PIN again; what is unsent stays on the phone and goes after. */
function signedOutHere(): void { known.value = src().known() || known.value; read.value = null; session.value = null; phase.value = 'pin'; }

/** Read it again. A failed read keeps the last day on screen and says why. */
export async function refresh(): Promise<void> {
  try { took(await src().day()); } catch (e) {
    if (isDataError(e) && e.kind === 'signed-out') { signedOutHere(); return; }
    readError.value = isOffline(e) ? 'No signal' : String((e as Error).message || e);
    online.value = !isOffline(e) && src().online();
    now.value = src().now();
  }
}

/** One phone, one supplier's outbox; answers of another login never mix. */
const boxName = (s: SupplierSession): string => `${s.shopId}:${s.name}`;
export const outboxFor = (s: SupplierSession): OutboxStore => (isDemo || typeof indexedDB === 'undefined' ? memoryStore() : idbStore('supplier', boxName(s)));

let timers = false;
async function ready(s: SupplierSession): Promise<void> {
  session.value = s;
  set.value = readDrafts(draftStore(), boxName(s));
  read.value = src().kept();
  if (read.value) phase.value = 'ready'; // the kept day at once, the new one behind it (§6)
  answers = new Answers({ send: (x) => src().say(x), store: outboxFor(s), left: isDemo ? null : new HeldLeft('supplier', boxName(s)), now: () => src().now(), readsOk: () => src().now() - readOkAt < 120000 });
  const told = new Set<string>();
  answers.onChange((l) => {
    said.value = l;
    if (l.some((x) => x.state === 'kept')) online.value = false;
    // Not asked any more, or changed (S10): show the day as it is now, once for each.
    l.filter((x) => x.state === 'refused' && x.code && !told.has(x.key)).forEach((x) => { told.add(x.key); void refresh(); });
  });
  answers.onSent((d, x) => {
    // Sent: the ask says it now, and asked again starts at Yes.
    const ref = x.say.kind === 'answer' || x.say.kind === 'prices' ? x.say.ref : '';
    keepSet(onlyAsked(set.peek(), Object.keys(set.peek()).filter((k) => k !== ref)));
    took(d); wentNow.value = x;
  });
  await refresh();
  if (!session.value) return;
  phase.value = 'ready';
  await answers.start();
  if (timers) return;
  timers = true;
  setInterval(() => { now.value = src().now(); }, 30000);
  // Put away: what is held goes now (S8). Back: what is kept goes, and the day is read again.
  const away = () => { if (answers) void answers.leave(); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') away(); else void back(); });
  window.addEventListener('pagehide', away);
  if (isDemo) return;
  setInterval(() => { if (document.visibilityState === 'visible') void back(); }, EVERY);
  window.addEventListener('online', () => { void back(); });
  window.addEventListener('offline', () => { online.value = false; });
}
/** Back in the app, or signal is back. */
export async function back(): Promise<void> {
  if (phase.value !== 'ready') return;
  if (answers) await answers.flush();
  await refresh();
}

/* ---- saying ---- */
/** The slide, the switch, the reason. Who hears is worked out here; the words are the slide's own. */
export function say(s: Say, words: string): string {
  const d = day.peek();
  if (!answers || !d) throw new Error('Not open yet');
  return answers.say(s, words, names(hears(d, s)));
}
export const undo = (key: string): boolean => !!answers && answers.undo(key);
export async function again(key: string): Promise<void> { if (answers) await answers.retry(key); }
/** It was not asked any more: let it go, and look at the day as it is. */
export async function drop(key: string): Promise<void> { if (answers) await answers.drop(key); await refresh(); }
/** The unsent answer on a thing: 'ask' · 'prices' · 'price:<id>' · 'item:<ref>' · 'pickup:<id>' · 'not:bill:<id>' (hold.ts scopeOf). */
export const saidOn = (scope: string): SaidNow | null => [...said.value].reverse().find((x) => scopeOf(x.say) === scope) || null;

/* ---- drafts ---- */
const set = signal<Kept>({});
const draftStore = (): Storage | null => { try { return isDemo ? null : localStorage; } catch (_e) { return null; } };
function keepSet(v: Kept): void {
  if (v === set.peek()) return;
  set.value = v;
  if (session.peek()) writeDrafts(draftStore(), boxName(session.peek() as SupplierSession), v);
}
/** What they have set on this ask so far; every line starts at Yes, or Same. */
export const draftsOf = (a: Ask | PriceAsk): Drafts => set.value[a.ref] || ('overDays' in a ? priceDrafts(a) : askDrafts(a));
export function setDraft(a: Ask | PriceAsk, line: string, d: Drafts[string]): void { keepSet({ ...set.peek(), [a.ref]: { ...draftsOf(a), [line]: d } }); }
/** How many are ready, set and not sent: kept the same way, by pickup. */
const readyRef = (id: string): string => `pickup:${id}`;
export const readySet = (id: string): ReadyDraft | null => { const x = set.value[readyRef(id)]; return x ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v.have])) : null; };
export function setReady(id: string, r: ReadyDraft): void { keepSet({ ...set.peek(), [readyRef(id)]: Object.fromEntries(Object.entries(r).map(([k, have]) => [k, { have, price: null, out: !have }])) }); }

/* ---- signing in ---- */
export const invite = signal<Invite | null>(null);
/** Whose PIN it is and who sends a new one: from the invite, else what this phone kept. */
export const known = signal<Known | null>(null);
/** The number the PIN is for ('' for none kept). */
export const phone = signal('');

export async function readInvite(): Promise<void> {
  const c = src().code();
  if (!c) return;
  try { const i = await src().who(c); invite.value = i; known.value = { name: i.name, by: i.by }; online.value = true; readError.value = null; } catch (e) {
    online.value = !isOffline(e);
    // A code nobody knows is as good as an old one; Moses is asked for another by PIN.
    if (!isOffline(e)) phase.value = 'pin';
  }
}
const noSignal = (e: unknown): never => { if (isOffline(e)) online.value = false; throw e; };
export async function openInvite(): Promise<void> {
  const c = src().code();
  if (!c) throw dataError('refused', 'No link');
  await ready(await src().open(c).catch(noSignal));
}
export async function signIn(pin: string): Promise<void> { await ready(await src().signIn(phone.value, pin).catch(noSignal)); }
export async function askNewPin(): Promise<void> {
  const c = src().code();
  await src().askPin(phone.value || !c ? { phone: phone.value } : { code: c }).catch(noSignal);
}

/** Signs out once nothing is unsent (§6). False: something is still here, and it says so. */
export async function signOut(): Promise<boolean> {
  if (answers) { await answers.leave(); await answers.flush(); if (answers.unsent) return false; }
  await src().signOut();
  phone.value = src().phone();
  keepSet({});
  signedOutHere();
  return true;
}

/* ---- starting ---- */
export async function start(real?: () => SupplierSource): Promise<void> {
  source = source || (isDemo ? await loadDemo() : real ? real() : null);
  phone.value = src().phone(); known.value = src().known();
  const sample = demo();
  if (sample) keepShopName(sample.shop);
  try {
    const s = await src().session();
    if (s) { await ready(s); return; }
  } catch (e) { if (isOffline(e)) { online.value = false; window.addEventListener('online', () => { void start(real); }, { once: true }); } }
  if (src().code()) { phase.value = 'open'; await readInvite(); return; }
  // Opened with no link and no number kept: "No link · Use PIN".
  phase.value = phone.value ? 'pin' : 'open';
}

export const subscribe: SupplierSource['subscribe'] = (t) => src().subscribe(t);
export const unsubscribe: SupplierSource['unsubscribe'] = (t) => src().unsubscribe(t);
