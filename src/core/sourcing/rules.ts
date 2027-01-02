/*
 * The Sourcing day's rules (docs/spec/04-screens-sourcing-data.md §4; BRIEF "Stage meanings", rounds 5–8).
 * Screens read these and never work a rule out again.
 *
 *   stageOf(a)                Asked · Looking · Found · Priced · Listed · Not found · handed (client waits)
 *   bookStatus(stage)         what sourcing_leads.status holds for it ('sourced' for Found)
 *   onTheMove(b) · tiles(b)   the four tiles: count, faces, the red need badge
 *   needsYou(b, now)          Client waits → prices suppliers sent → asks to send → searches that found nothing → decisions
 *   cleanUp(b)                items suppliers offer · merge · same item · the Buyer's fix · aisle
 *   waitingOn(b, now)         suppliers asked who owe an answer, with the pills to enter it
 *   listedThisWeek(b, now)    the hero's one figure · doneToday(b, now) the evening list
 *   fromWord(x) · seesWord(x, stage)   "From Grace · #0550" · "Grace's app · Looking"
 *   WORD                      the agreed words (handover.md "Proposed agreed words"; Main.dc.html)
 */
import { firstWord, orderNo } from '../names.ts';
import { dayOf } from '../time.ts';
import { closestItem, itemPairs, missGroups, missShown, sameWords, supplierPairs, wrongAisle, type ItemPair, type MissGroup, type SupplierPair } from './match.ts';
import { dueFor, share } from './prices.ts';
import type { Ask, Asker, BookStatus, Fix, Item, MoveStage, PriceRow, Quote, Said, SourcingBooks, Stage } from './types.ts';

/** One word per concept, the same in every app and push. */
export const WORD = {
  ask: 'Ask', asks: 'asks', asked: 'Asked', looking: 'Looking', found: 'Found', priced: 'Priced', listed: 'Listed',
  dropped: 'Not found', handed: 'Found · handed to', clientWaits: 'Client waits', removed: 'Removed at Checking',
  tell: 'Tell', told: 'Told', markup: 'sets the markup', foundNothing: 'Found nothing', confirm: 'Confirm today’s prices',
  todaysPrices: 'Today’s prices', allSame: 'All same', someChanged: 'Some changed', newPrice: 'New price', same: 'Same',
  priceUp: 'Price up', priceDown: 'Price down', sameItem: 'Same item', different: 'Different', merge: 'Merge', apply: 'Apply',
  moveTo: 'Move to', sendToSales: 'Send to Sales', askFor: 'Ask for it', notOurs: 'Not ours', stock: 'Keep stock', client: 'When sold',
  list: 'List it', drop: 'Drop', price: 'Price', needsYou: 'Needs you', cleanUp: 'Clean-up', waiting: 'Waiting on others',
  noReply: 'No reply', newAsk: 'new ask', onMove: 'On the move', listedWeek: 'listed this week', doneToday: 'Done for today',
  back: 'Back to Today', sending: 'Sending…', kept: 'Not sent yet · Kept on this phone', retry: 'Try again', supplierPrices: 'Supplier prices',
  save: 'Save', saving: 'Saving', keepOld: 'Keep old', listOne: 'List', no: 'No', waitingToSend: 'Waiting to send', inTheirApp: 'Their app',
  askOnWhatsApp: 'Ask on WhatsApp', nothingWaits: 'Nothing waits on you', startAsk: 'Start the ask',
} as const;

/** The stage words, by stage. */
export const STAGE_WORD: Record<Stage, string> = {
  asked: WORD.asked, looking: WORD.looking, found: WORD.found, priced: WORD.priced, listed: WORD.listed, dropped: WORD.dropped, handed: WORD.found,
};
export const MOVE: MoveStage[] = ['asked', 'looking', 'found', 'priced'];

const priced = (q: Quote): boolean => q.price != null && q.price > 0 && !q.no;
const askedQ = (q: Quote): boolean => q.askedAt != null || priced(q) || q.no;

/**
 * BRIEF "Stage meanings": Asked = no supplier asked yet · Looking = asked, no price in · Found = a
 * price in, still waiting on a supplier asked · Priced = every supplier asked has answered. A
 * client-waits ask ends at its first price: handed to the Buyer (BRIEF round 3). Listed and
 * Not found are the books' own (status listed, voided). Replaces sourcing.html's stage gates
 * (1130 stageGateBlock), where one price moved a hunt straight to Priced.
 */
export function stageOf(a: Ask): Stage {
  if (a.dropped) return 'dropped';
  if (a.status === 'listed') return 'listed';
  const asked = a.quotes.filter(askedQ), withPrice = a.quotes.filter(priced);
  if (a.clientWaits && withPrice.length) return 'handed';
  if (!asked.length) return 'asked';
  if (!withPrice.length) return 'looking';
  return asked.some((q) => !priced(q) && !q.no) ? 'found' : 'priced';
}

/** Every supplier asked said they do not have it, and no price came: another to ask, or Drop. It waits on Moses, on nobody else. */
export const allSaidNo = (a: Ask): boolean => stageOf(a) === 'looking' && !a.quotes.some((q) => askedQ(q) && !q.no);

/** What sourcing_leads.status holds for a stage (Found is 'sourced', sourcing.html:1047). */
export function bookStatus(s: Stage): BookStatus {
  return s === 'found' || s === 'handed' ? 'sourced' : s === 'dropped' ? 'asked' : s;
}

/** The cheapest price in, and every price in, cheapest first ("Best" only when two or more). */
export function pricesIn(a: Ask): Quote[] {
  return a.quotes.filter(priced).sort((x, y) => (x.price as number) - (y.price as number));
}

/** The askers who are clients (not Moses's own find, unless he named the client he heard it from): a Tile cutter seen at a rival has 0 clients. */
export const clients = (a: Ask): Asker[] => a.askers.filter((x) => x.kind !== 'me' || !!x.client);

/** The open asks on the move (not listed, not dropped, not handed). */
export function onTheMove(b: SourcingBooks): { ask: Ask; stage: MoveStage }[] {
  return b.asks.map((ask) => ({ ask, stage: stageOf(ask) })).filter((x): x is { ask: Ask; stage: MoveStage } => (MOVE as Stage[]).includes(x.stage));
}

/* ---------- Needs you ---------- */

export type NeedRow =
  /** A client-waits ask nobody has asked about: its Ask pill asks `supplierId` (one message). */
  | { kind: 'waits'; key: string; ask: Ask; supplierId: string | null }
  /** A supplier's new price: Save (it goes on the list) or Keep old. */
  | { kind: 'said'; key: string; said: Said }
  /** The old supplier page's "no change", all of one supplier's together: one tap takes them. */
  | { kind: 'still'; key: string; supplierId: string; said: Said[] }
  /** A supplier to ask: the new asks for them and their prices due today, one message. */
  | { kind: 'ask'; key: string; supplierId: string; asks: Ask[]; prices: PriceRow[] }
  /** An ask nobody sells or sells like, or that everyone asked said no to: Ask opens the sheet to pick a supplier (or Drop). */
  | { kind: 'nobody'; key: string; ask: Ask }
  /** A search that found nothing: Same (the closest we sell) or Ask for it. */
  | { kind: 'miss'; key: string; group: MissGroup; closest: Item | null }
  /** Decide: Per client (navy) or Stock it → the List sheet; with 0 clients, Drop. */
  | { kind: 'decide'; key: string; ask: Ask; stage: 'found' | 'priced'; drop: boolean };

/** The first supplier on `like` not asked yet on this ask. */
function nextSupplier(a: Ask): string | null {
  return a.like.find((sid) => !a.quotes.some((q) => q.supplierId === sid && askedQ(q))) || null;
}

/** BRIEF round 8: Needs you, in this order: Client waits → asks to send → searches that found nothing → decisions. */
export function needsYou(b: SourcingBooks, now: number): NeedRow[] {
  const open = onTheMove(b);
  const waits: NeedRow[] = [], nobody: NeedRow[] = [], decide: NeedRow[] = [];
  const bySup = new Map<string, Ask[]>();
  const used = new Set<string>();
  open.forEach(({ ask, stage }) => {
    if (stage === 'asked' || allSaidNo(ask)) {
      const sid = nextSupplier(ask);
      if (ask.clientWaits) { waits.push({ kind: 'waits', key: 'waits:' + ask.id, ask, supplierId: sid }); if (sid) used.add(sid); return; }
      if (!sid) { nobody.push({ kind: 'nobody', key: 'nobody:' + ask.id, ask }); return; }
      bySup.set(sid, [...(bySup.get(sid) || []), ask]);
      return;
    }
    if ((stage === 'found' || stage === 'priced') && !ask.clientWaits) {
      decide.push({ kind: 'decide', key: 'decide:' + ask.id, ask, stage, drop: clients(ask).length === 0 });
    }
  });
  const asks: NeedRow[] = [];
  const sups = new Set([...bySup.keys(), ...share(b, now).due.map((r) => r.supplierId)]);
  b.suppliers.filter((s) => sups.has(s.id) && !used.has(s.id)).forEach((s) => {
    const prices = b.pricesAsked[s.id] ? [] : dueFor(b, now, s.id);
    const list = bySup.get(s.id) || [];
    if (list.length || prices.length) asks.push({ kind: 'ask', key: 'ask:' + s.id, supplierId: s.id, asks: list, prices });
  });
  // A search already asked for (Ask for it, or an ask of the same words) leaves Needs you: the ask carries it.
  const asking = b.asks.filter((a) => !a.dropped && a.status !== 'listed');
  const misses: NeedRow[] = missGroups(b, now).filter((g) => missShown(g) && !asking.some((a) => sameWords(a.name, g.key)))
    .map((g) => ({ kind: 'miss', key: 'miss:' + g.key, group: g, closest: closestItem(b, g.key) }));
  const said: NeedRow[] = b.said.filter((x) => x.kind === 'price' || x.kind === 'add').map((x) => ({ kind: 'said', key: 'said:' + x.id, said: x }));
  const still = new Map<string, Said[]>();
  b.said.filter((x) => x.kind === 'still').forEach((x) => still.set(x.supplierId, [...(still.get(x.supplierId) || []), x]));
  still.forEach((list, sid) => said.push({ kind: 'still', key: 'still:' + sid, supplierId: sid, said: list }));
  return [...waits, ...said, ...asks, ...nobody, ...misses, ...decide];
}

/* ---------- Clean-up ---------- */

export type CleanRow =
  /** An item a supplier offers that we do not list: List (the List sheet, filled in) or No. */
  | { kind: 'offer'; key: string; said: Said }
  | { kind: 'merge'; key: string; pair: SupplierPair }
  | { kind: 'same'; key: string; pair: ItemPair }
  | { kind: 'fix'; key: string; fix: Fix }
  | { kind: 'aisle'; key: string; item: Item; to: string; n: number; total: number };

/** BRIEF round 7: merge, same item, the Buyer's fix, aisle; each one tap with a 10 s Undo (Merge keeps a slide). */
export function cleanUp(b: SourcingBooks): CleanRow[] {
  const out: CleanRow[] = b.said.filter((x) => x.kind === 'new').map((x) => ({ kind: 'offer', key: 'offer:' + x.id, said: x }));
  supplierPairs(b).forEach((pair) => out.push({ kind: 'merge', key: `merge:${pair.keep.id}:${pair.fold.id}`, pair }));
  itemPairs(b).filter((p) => p.fixId).forEach((pair) => out.push({ kind: 'same', key: `same:${pair.a.id}:${pair.b.id}`, pair }));
  b.fixes.filter((f) => f.fixes.some((x) => x.field !== 'same')).forEach((fix) => out.push({ kind: 'fix', key: 'fix:' + fix.id, fix }));
  b.items.forEach((item) => { const w = wrongAisle(b, item); if (w) out.push({ kind: 'aisle', key: 'aisle:' + item.id, item, ...w }); });
  return out;
}

/* ---------- Waiting on others ---------- */

export interface WaitRow {
  key: string;
  supplierId: string;
  askedAt: number;
  /** The new asks they owe a price for, and the asks already found elsewhere they never answered. */
  asks: Ask[];
  prices: PriceRow[];
  /** price: enter their price (an ask they have not answered, Looking or Found) · prices: All same / Some changed · null: "No reply". */
  pills: 'price' | 'prices' | null;
}

/**
 * BRIEF round 7: a supplier asked and not answered in the app. The app cannot see WhatsApp: nothing
 * shows as answered until Moses enters it. "No reply" only on a row with nothing left to enter.
 */
export function waitingOn(b: SourcingBooks, now: number): WaitRow[] {
  const out = new Map<string, WaitRow>();
  const row = (sid: string, at: number): WaitRow => {
    const r = out.get(sid) || { key: 'wait:' + sid, supplierId: sid, askedAt: at, asks: [], prices: [], pills: null };
    r.askedAt = Math.min(r.askedAt, at);
    out.set(sid, r);
    return r;
  };
  // An ask listed today still shows a supplier asked and never answered ("Katwe Fabricators · Asked · 09:10 ·
  // No reply · Crane filler 20 L · Listed · 14:20", Today p4): no pills, it goes at midnight.
  const today = dayOf(now);
  const open = [...onTheMove(b).map((x) => x.ask), ...b.asks.filter((a) => stageOf(a) === 'listed' && a.listedAt != null && dayOf(a.listedAt) === today)];
  open.forEach((ask) => ask.quotes.forEach((q) => {
    if (q.askedAt != null && !priced(q) && !q.no) row(q.supplierId, q.askedAt).asks.push(ask);
  }));
  Object.entries(b.pricesAsked).forEach(([sid, at]) => {
    const due = dueFor(b, now, sid);
    if (due.length) row(sid, at).prices.push(...due);
  });
  return [...out.values()].map((r): WaitRow => ({
    // Found is "one price in, another supplier still to answer": their price must be enterable too (Kevin, 30 Dec 2026).
    ...r, pills: r.asks.some((a) => stageOf(a) === 'looking' || stageOf(a) === 'found') ? 'price' : r.prices.length ? 'prices' : null,
  })).sort((x, y) => y.askedAt - x.askedAt); // newest asked first (Today p4, Prices p1–p2; BRIEF round 5)
}

/* ---------- the hero, the evening ---------- */

/** Monday 00:00 in Kampala of the week `now` is in. */
export function weekStart(now: number): number {
  const d = dayOf(now), wd = new Date(d + 'T00:00:00Z').getUTCDay();
  return Date.parse(d + 'T00:00:00+03:00') - ((wd + 6) % 7) * 86400000;
}

/** The hero's one figure: asks listed since Monday, newest first. */
export function listedThisWeek(b: SourcingBooks, now: number): Ask[] {
  const from = weekStart(now);
  return b.asks.filter((a) => a.status === 'listed' && !a.dropped && (a.listedAt || 0) >= from).sort((x, y) => (y.listedAt || 0) - (x.listedAt || 0));
}

/** What finished today, newest first: listed, Not found, and client waits handed to the Buyer. */
export function doneToday(b: SourcingBooks, now: number): { ask: Ask; stage: Stage; at: number }[] {
  const today = dayOf(now);
  return b.asks.map((ask) => {
    const stage = stageOf(ask);
    const at = stage === 'listed' ? ask.listedAt : stage === 'dropped' ? ask.dropped?.at : stage === 'handed' ? Math.min(...pricesIn(ask).map((q) => q.answeredAt || Infinity)) : null;
    return { ask, stage, at: at && Number.isFinite(at) ? at : 0 };
  }).filter((x) => x.at && dayOf(x.at) === today).sort((x, y) => y.at - x.at);
}

/** The On the move tiles: count, the faces of who asked, and the red badge (asks in it with a Needs-you row). */
export function tiles(b: SourcingBooks, now: number): { stage: MoveStage; count: number; faces: Asker[]; need: number }[] {
  const moving = onTheMove(b);
  const need = new Set<string>();
  needsYou(b, now).forEach((r) => {
    if (r.kind === 'waits' || r.kind === 'decide' || r.kind === 'nobody') need.add(r.ask.id);
    if (r.kind === 'ask') r.asks.forEach((a) => need.add(a.id));
  });
  return MOVE.map((stage) => {
    const here = moving.filter((x) => x.stage === stage).map((x) => x.ask);
    const faces: Asker[] = [];
    here.forEach((a) => a.askers.forEach((x) => { if (!faces.some((f) => f.kind === x.kind && f.by === x.by)) faces.push(x); }));
    return { stage, count: here.length, faces, need: here.filter((a) => need.has(a.id)).length };
  });
}

/* ---------- who asked, what they see ---------- */

/** The From chip: "From Grace · #0550", "From Peter · agent", "From the website", "From Denis · #0556". */
export function fromWord(x: Asker): string {
  if (x.kind === 'website') return 'From the website';
  if (x.kind === 'chat') return x.client ? `From a chat · ${x.client}` : 'From a chat';
  const n = firstWord(x.name);
  if (x.kind === 'agent') return `From ${n} · agent`;
  return x.orderId != null ? `From ${n} · ${orderNo(x.orderId)}` : `From ${n}`;
}

/** Role label beside a name: "Grace · Sales", "Peter · agent", "Denis · Buyer", "Ruth · Manager" (BRIEF round 4). */
export function roleWord(x: Asker): string {
  const n = firstWord(x.name);
  return x.kind === 'agent' ? `${n} · agent` : x.kind === 'buyer' ? `${n} · Buyer` : x.kind === 'sales' ? `${n} · Sales` : n;
}

/**
 * The eye line: what another app only shows (no push), after this stage. Agents' apps show only
 * Looking → Listed (Main board), so Asked, Found and Priced read Looking there.
 */
export function seesWord(x: Asker, stage: Stage): string | null {
  if (x.kind === 'website' || x.kind === 'me' || x.kind === 'chat') return null;
  const shown = x.kind === 'agent' ? (stage === 'listed' ? WORD.listed : stage === 'dropped' ? WORD.dropped : WORD.looking) : STAGE_WORD[stage];
  // The canvas writes "Denis’s app" for every name (not names.ts possessive's "Denis’").
  return `${firstWord(x.name)}’s app · ${shown}`;
}

/** The asker whose words lead the row: a client waits first, else the first to ask. */
export function leadAsker(a: Ask): Asker | null {
  return a.askers.find((x) => x.kind === 'buyer') || a.askers[0] || null;
}

/** The asks a supplier's one message carries (their Needs-you row): the new asks Today shows for them. */
export function asksFor(b: SourcingBooks, now: number, supplierId: string): string[] {
  return needsYou(b, now).flatMap((r) => (r.kind === 'ask' && r.supplierId === supplierId ? r.asks.map((a) => a.id)
    : r.kind === 'waits' && r.supplierId === supplierId ? [r.ask.id] : []));
}
