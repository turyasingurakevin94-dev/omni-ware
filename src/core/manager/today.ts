/*
 * Today's rules (docs/canvas/manager/Today.dc.html p1; spec 04-screens-manager §3.4, §4, §6):
 * what the shop invoiced this month, the four "On the move" tiles, a Needs-you row's words and
 * its one safe answer (the same write and args as the Decide kind's primary, spec §4), and the
 * three Watch tiles. Plain TypeScript: Node runs it as it is.
 */
import { dayOf } from '../time.ts';
import { money, short } from '../money.ts';
import { firstWord, orderNo, plural } from '../names.ts';
import { limitChip, limitChoices, limitNeed, wouldOwe } from './credit.ts';
import { agentCancels } from './decide-orders.ts';
import { wentTotal } from './orders.ts';
import { askerOf, isSlide } from './queue.ts';
import { isHeld, openPromise } from './money.ts';
import { lineShopPrice, shopPriceOf } from './price.ts';
import type { LimitPick, WriteName } from './source.ts';
import type { Ask, AskKind, ManagerBooks, MOrder, Ms, Person, Stage, UGX } from './types.ts';
import { handOf } from '../stuck.ts';
import { behind, debtors, onPace, onTheMove, pace, stuck } from './watch.ts';
import { ANSWER, ASKS_CANCEL, askWord, doWord, inStage } from './words.ts';

/** The shop's sales invoiced this month: each salesperson's, plus the counter and the agents (BRIEF "Team": 61,110,000). */
export function invoicedMonth(b: Pick<ManagerBooks, 'team' | 'shop'>): UGX {
  return b.team.filter((p) => p.role === 'sales').reduce((s, p) => s + p.sold, 0) + b.shop.counterSold;
}

/** The hero's goal line: invoiced, the share of the goal, the pace mark, ahead (+) or behind (−). */
export function heroGoal(b: Pick<ManagerBooks, 'team' | 'shop'>, now: Ms): { sold: UGX; goal: UGX; pct: number; pacePct: number; ahead: UGX; daysLeft: number } {
  const sold = invoicedMonth(b), p = onPace(sold, b.shop.goal, now);
  return { sold, goal: b.shop.goal, pct: p.pct, pacePct: p.pacePct, ahead: p.ahead, daysLeft: pace(now).daysLeft };
}

/** The four live stages, in the order an order moves. */
export const LIVE: Stage[] = ['draft', 'awaiting_goods', 'preparing', 'pending_delivery'];

/**
 * One "On the move" tile: how many orders, how many of them wait on the Manager, who holds them (face dots,
 * staff ids). An order the Manager holds (it waits on her) shows its salesperson: the badge already says her part.
 */
export function stageTiles(b: Pick<ManagerBooks, 'orders' | 'me'>, waiting: Ask[]): { stage: Stage; count: number; need: number; holders: string[] }[] {
  const live = onTheMove(b);
  return LIVE.map((stage) => {
    const os = live.filter((o) => o.stage === stage);
    const ids = new Set(os.map((o) => o.id));
    const holders: string[] = [];
    os.forEach((o) => { const h = o.holderId && o.holderId !== b.me.id ? o.holderId : o.sellerId; if (h && !holders.includes(h)) holders.push(h); });
    return { stage, count: os.length, need: waiting.filter((a) => a.orderId != null && ids.has(a.orderId)).length, holders };
  });
}

/** An item's short name for a row: up to its first figure ("Ridge cap 3 m" → "Ridge cap", "Cement 50 kg" → "Cement"). */
export function shortItem(name: string): string {
  const i = name.search(/\s\d/);
  // "Edging Lipping — 1": the dash before the figure goes with it.
  return (i > 0 ? name.slice(0, i) : name).replace(/[\s—–·/-]+$/, '').trim();
}

const orderOf = (b: Pick<ManagerBooks, 'orders'>, a: Ask): MOrder | null => (a.orderId != null ? b.orders.find((o) => o.id === a.orderId) || null : null);

/** Today's row says these shorter than the sheet does, so they stay whole beside the pill at 360 px. */
const ROW_SHORT: Partial<Record<AskKind, string>> = { counter: 'At the counter', storecredit: 'Load on credit?', given: 'A line at 0', checkin: 'Check-in differs' };

/** A row's title: the ask word, with the item where the board names it ("Price up · Ridge cap", "Damaged · 3 Cement"). */
export function rowTitle(a: Ask, b: Pick<ManagerBooks, 'orders'> & Partial<Pick<ManagerBooks, 'team' | 'customers'>>): string {
  // Whose limit: one tap on this row raises it (LINEUP Ma-18).
  if (a.kind === 'limit' && b.customers) { const c = b.customers.find((x) => x.id === a.customerId); if (c) return `Credit · ${c.name}`; }
  const brief = ROW_SHORT[a.kind];
  if (brief) return brief;
  if (a.kind === 'agent' && b.team) {
    const p = askerOf({ team: b.team, orders: b.orders }, a), n = p ? firstWord(p.name) : '';
    const o = orderOf(b, a);
    if (n) return `${n} ${o && agentCancels(o, a) ? ASKS_CANCEL : askWord('agent')}`;
  }
  if (a.kind === 'price') {
    if (a.mode === 'under') return 'Under shop price';
    const w = askWord('price', a.mode), l = (orderOf(b, a) || { lines: [] as MOrder['lines'] }).lines[a.idx];
    return l ? `${w} · ${shortItem(l.name)}` : w;
  }
  if (a.kind === 'loss') {
    const r = a.reports[0];
    if (!r) return askWord('loss');
    // Several items in one report are counted as items, never added up under the first one's name.
    const one = a.reports.every((x) => x.key === r.key);
    return `${askWord('loss', undefined, r.why)} · ${one ? `${a.reports.reduce((s, x) => s + x.qty, 0)} ${shortItem(r.name)}` : `${a.reports.length} items`}`;
  }
  return askWord(a.kind);
}

/** A row's mono line after the asker: the order (or the item), the evidence where the board draws one, then the age is added by the screen. */
export function rowEvidence(a: Ask, b: Pick<ManagerBooks, 'orders'> = { orders: [] }): string[] {
  // Under the shop's price: the price it goes under, beside the one the pill approves (LINEUP A5-6); alone, so it is never cut ("#0766 · sho…").
  if (a.kind === 'counter' || (a.kind === 'price' && a.mode === 'under')) {
    const o = orderOf(b, a), l = o && o.lines.find((x) => x.idx === a.idx);
    if (l && l.shopPrice) return [`shop ${money(l.shopPrice)}`];
  }
  if (a.kind === 'return') return [orderNo(a.orderId || 0), `−${money(a.amount)}`];
  if (a.kind === 'loss') {
    const r = a.reports[0];
    // Several items: the first and how many more, so the row keeps its age ("3 Cement +1").
    if (r && a.reports.some((x) => x.key !== r.key)) return [`${r.qty} ${shortItem(r.name)} +${a.reports.length - 1}`];
    const n = a.reports.reduce((s, x) => s + x.qty, 0); return [`${n} ${plural(n, r ? r.unit : 'pc')}`];
  }
  if (a.kind === 'carton' || a.kind === 'extra') return [a.name];
  if (a.kind === 'count') return [a.aisle];
  return a.orderId != null ? [orderNo(a.orderId)] : [];
}

/** The one safe answer on a row: the Decide kind's primary tap. Null: the row's pill is Open (a slide, or an answer that needs a pick first). */
export interface SafeAnswer {
  /** The answer word the asker sees ("Approved"); the pill says the act (pillWord). */
  word: string;
  /** The figure the answer moves, for the strip ("Approved · 46,000"); null when none. */
  amount: UGX | null;
  kind: WriteName;
  args: unknown[];
  /** Who is told (staff ids), the asker first. */
  told: string[];
}

/** The row's pill: what the tap does, with the price where it sets one ("Use 41,000", "Approve 46,000", "Cancel order"). */
export function pillWord(a: Ask, s: SafeAnswer): string {
  if ((a.kind === 'price' || a.kind === 'counter') && s.amount != null) {
    const act = s.word === ANSWER.approved ? 'Approve' : s.word === ANSWER.shopsPrice ? 'Use' : 'Set';
    return `${act} ${money(s.amount)}`;
  }
  if (a.kind === 'markup' && s.amount != null) return `Set ${money(s.amount)}`;
  // Short on the row; read aloud whole (pillSay).
  if (a.kind === 'carton') return 'OK';
  if (a.kind === 'checkin') return 'Take it';
  return doWord(s.word);
}

/** The pill read aloud: the act with its figure, also where the pill has no room for it ("Allow credit · 433,500"). */
export function pillSay(a: Ask, s: SafeAnswer): string {
  const w = a.kind === 'carton' || a.kind === 'checkin' ? doWord(s.word) : pillWord(a, s), n = s.amount == null ? '' : s.amount < 0 ? `−${money(-s.amount)}` : money(s.amount);
  return !n || w.includes(n) ? w : `${w} · ${n}`;
}

const uniq = (ids: (string | null | undefined)[]): string[] => ids.filter((x, i, l): x is string => !!x && l.indexOf(x) === i);

export function safeAnswer(a: Ask, b: Pick<ManagerBooks, 'orders' | 'customers' | 'shop'>): SafeAnswer | null {
  if (isSlide(a, b)) return null;
  const o = orderOf(b, a);
  const told = uniq([a.askerId, o ? o.sellerId : null]);
  const cust = o && o.customerId ? b.customers.find((c) => c.id === o.customerId) || null : null;
  const firstLimit = (need: UGX): LimitPick => limitChoices(need, cust ? cust.termsDays : null)[0];
  switch (a.kind) {
    case 'price': {
      if (!o) return null;
      const l = o.lines[a.idx];
      if (a.mode === 'under') return a.asked != null ? { word: ANSWER.approved, amount: a.asked, kind: 'price', args: [o.id, a.idx, a.asked, 'approved'], told } : null;
      const shop = l ? lineShopPrice(l, b.shop.defaultMarkup) : null;
      if (shop == null) return null; // no cost known: Ask Denis, in the sheet
      return a.mode === 'up'
        ? { word: ANSWER.shopsPrice, amount: shop, kind: 'price', args: [o.id, a.idx, shop, 'shop'], told }
        : { word: ANSWER.priceSet, amount: shop, kind: 'price', args: [o.id, a.idx, shop, 'set'], told };
    }
    case 'counter': return o ? { word: ANSWER.approved, amount: a.asked, kind: 'price', args: [o.id, a.idx, a.asked, 'approved'], told } : null;
    // No shop markup set: nothing to suggest, it is picked on the sheet.
    case 'markup': return a.markup <= 0 ? null : { word: ANSWER.markup, amount: shopPriceOf(a.cost, a.markup), kind: 'markup', args: [a.productId, a.markup], told };
    case 'credit': {
      if (!o) return null;
      const lim = a.why === 'nolimit' && cust ? firstLimit(limitNeed(cust, o, b.orders)) : null;
      return { word: ANSWER.onCredit, amount: o.total, kind: 'credit', args: [o.id, true, lim], told };
    }
    case 'storecredit': {
      if (!o || !cust) return null;
      const need = wouldOwe(cust, o);
      return { word: ANSWER.loadIt, amount: need, kind: 'storeCredit', args: [o.id, true, firstLimit(limitNeed(cust, o, b.orders))], told };
    }
    case 'bill': return o && a.code === 'OWSML' ? { word: ANSWER.billIt, amount: o.total, kind: 'billSmall', args: [o.id], told: uniq([o.sellerId]) } : null;
    case 'short': {
      if (!o) return null;
      return { word: ANSWER.billWent, amount: wentTotal(o), kind: 'settlePick', args: [o.id, false], told };
    }
    case 'checkin': {
      const diff = a.lines.reduce((s, l) => s + (l.counted - l.brought) * l.cost, 0);
      return { word: ANSWER.takeCheckin, amount: diff, kind: 'takeCheckin', args: [a.tripId, a.note ? a.note.handoffId : null], told: uniq([a.askerId, a.runnerId]) };
    }
    case 'extra': return { word: ANSWER.keepIt, amount: a.qty * (a.cost || 0), kind: 'extra', args: [a.askId, true], told };
    case 'cancel': return o ? { word: ANSWER.cancelled, amount: null, kind: 'cancel', args: [a.askId, o.id, null], told: uniq([a.askerId, o.sellerId, o.holderId]) } : null;
    case 'agent': {
      // Money paid comes back to them: seen on the sheet first, as any cancel with money is (D-20).
      if (!o || (agentCancels(o, a) && o.paid > 0)) return null;
      const less = a.lines.reduce((s, l) => s + (l.from - l.to) * (o.lines[l.idx] ? o.lines[l.idx].price || 0 : 0), 0);
      return { word: ANSWER.agreed, amount: -less, kind: 'agent', args: [o.id, a.lines.map((l) => l.idx), a.cancel], told: uniq([a.askerId, o.holderId]) };
    }
    case 'carton': return { word: ANSWER.shelfOk, amount: a.forShelf * a.cost, kind: 'carton', args: [a.restockId, true], told };
    // D-32 (0184b, Q1 approved): the limit asked, the sheet's primary (decide/kinds/limit.tsx); told the asker and the customer's salesperson.
    case 'limit': {
      const cu = b.customers.find((c) => c.id === a.customerId);
      return cu ? { word: `Limit ${limitChip(a.amount, a.days)}`, amount: null, kind: 'limitAsk', args: [a.askId, true, { limit: a.amount, days: a.days }], told: uniq([a.askerId, cu.sellers[0]]) } : null;
    }
    // D-10 picks a why on the sheet.
    default: return null;
  }
}

/** The three Watch tiles: the oldest stuck order, the salesperson furthest behind, the oldest debtor. Each names who a Nudge goes to. */
export interface WatchTile {
  key: 'stuck' | 'behind' | 'debtor'; staff: Person; order: number | null; label: string;
  /** What is watched, said on the tile: "#0150 Birimuye", "Faith", "Kyaligonza". */
  what: string;
  /** Why, in a few words: "33 days owing · Grace". */
  sub: string;
}

const STAGE_HAND: Partial<Record<Stage, string[]>> = { draft: ['buyer'], awaiting_goods: ['buyer'], preparing: ['store'], pending_delivery: ['driver'] };

export function watchTiles(b: Pick<ManagerBooks, 'orders' | 'shop' | 'team' | 'customers'>, now: Ms): WatchTile[] {
  const out: WatchTile[] = [];
  const who = (id: string | null | undefined) => (id ? b.team.find((p) => p.id === id) || null : null);
  const first = firstWord;
  const s = stuck(b, now)[0];
  // Someone a nudge can reach: the holder, or the salesperson when the holder has no phone in the app.
  const reach = (id: string | null | undefined) => { const p = who(id); return p && p.userId ? p : null; };
  // Nobody has picked it up: it is the job of whoever does that stage, not the salesperson's, who cannot move it (LINEUP Ma-30).
  const hand = s ? handOf(s.o.holderId, STAGE_HAND[s.o.stage] || [], b.team) : null;
  const sp = s ? reach(hand && hand.id) || reach(s.o.sellerId) || who(s.o.holderId || s.o.sellerId) : null;
  if (s && sp) out.push({ key: 'stuck', staff: sp, order: s.o.id, sub: `${inStage(s.over)} over its limit · ${first(sp.name)}`, what: `${orderNo(s.o.id)} ${s.o.customerName}`, label: `Nudge ${first(sp.name)}: ${orderNo(s.o.id)} ${s.o.customerName}, ${inStage(s.over)} over` });
  const w = behind(b.team, now)[0];
  if (w && w.ahead < 0) out.push({ key: 'behind', staff: w.p, order: null, sub: `${short(Math.abs(w.ahead), 2)} under the pace`, what: `${first(w.p.name)} behind`, label: `Nudge ${first(w.p.name)}: behind pace by ${money(Math.abs(w.ahead))}` });
  // Only a debt past the shop's hold day, with no promise still ahead: a nudge over a bill made this morning said nothing (LINEUP Ma-16).
  const d = debtors(b, dayOf(now)).find((x) => !x.undated && isHeld(x.days, b.shop.holdDays) && !openPromise(x.c, dayOf(now)));
  const dp = d ? who(d.c.sellers[0]) : null;
  if (d && dp) out.push({ key: 'debtor', staff: dp, order: null, sub: `${d.days} ${plural(d.days, 'day')} owing · ${first(dp.name)}`, what: d.c.name, label: `Nudge ${first(dp.name)}: ${d.c.name} owes ${money(d.c.owes)}, oldest bill ${d.days} days` });
  return out;
}
