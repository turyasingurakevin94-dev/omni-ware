/*
 * The money rules Sales needs, once (docs/spec/02-money.md). Each rule names
 * its source. The server (0165, 0169) holds the same rules; these are the
 * phone's copy for what it shows before the server answers, and must agree
 * with it (Kevin's answers in spec 02 §8).
 *
 * Pure functions over plain numbers and the types in types.ts: no data
 * source, no clock (the caller passes `today`), so tests import them as they
 * are (test/sales-core-money.test.js).
 */
import type { Charge, Customer, Day, Line, Order, Payment, PayPromise, UGX } from './types.ts';

/* ---------------- whole shillings ---------------- */

/** Whole shillings: round half away from zero, never -0. spec 02 §1 "Whole shillings on screen" (sales.html:3644 n0). */
export function whole(n: number | null | undefined): UGX {
  const v = Math.round(Number(n) || 0);
  return v === 0 ? 0 : v;
}

/** A figure the books do not have: said in a word, never drawn as a real 0. */
export const NOT_KNOWN = 'not known';

/** "1,250,000": an amount someone acts on is written in full (BRIEF.md "Money"; sales.html n0). null is nothing (0); a figure that is missing (undefined, not a number) is NOT_KNOWN. */
export function money(n: number | null | undefined): string {
  if (n === undefined || (typeof n === 'number' && !Number.isFinite(n))) return NOT_KNOWN;
  return whole(n).toLocaleString('en-US');
}

/**
 * "1,000 UGX", blank when empty: the one writer Kevin chose (spec 02 §8 Q3).
 * The canvas draws most figures without "UGX" (the hero puts it in front, small):
 * use money() there and this where the currency must be said.
 */
export function ugx(n: number | null | undefined): string {
  if (n == null || (typeof n === 'number' && Number.isNaN(n))) return '';
  return money(n) + ' UGX';
}

/**
 * "1.2M", "734k": a tile or summary may shorten (BRIEF.md "Money"). The canvas writes millions with one
 * decimal ("+3.2M", "1.9M", "6.1M", "35M") and two where a rate needs them ("1.61M a day", Goal "3.24M"):
 * pass digits = 2 there. Trailing zeros go. From 10,000: thousands with "k" ("734k", "500k"). Below: in full.
 * sales.html:3647 short wrote two decimals under 10M; the canvas (approved 29 Oct) wins for the new app.
 */
export function short(n: number | null | undefined, digits: number = 1): string {
  const v = Number(n) || 0, a = Math.abs(v);
  const at = (unit: number, mark: string) => (v / unit).toFixed(digits).replace(/\.?0+$/, '') + mark;
  // A figure that rounds up to the next unit says it in that unit: 999,500 is "1M", never "1000k"; a billion is "1.4B".
  if (a >= 1e9 || Math.abs(Number((v / 1e6).toFixed(digits))) >= 1000) return at(1e9, 'B');
  if (a >= 1e6 || Math.round(a / 1e3) >= 1000) return at(1e6, 'M');
  if (a >= 1e4) return Math.round(v / 1e3) + 'k';
  return money(v);
}

/** A signed amount: "+3,240,000", "−1,000" (true minus). */
export function signed(n: number): string {
  const v = whole(n);
  return (v > 0 ? '+' : v < 0 ? '−' : '') + money(Math.abs(v));
}

/* ---------------- an order's total ---------------- */

/**
 * A line priced at all? price null is "Price coming" and in no total (spec 02 §2 linePriceToConfirm; §8 Q1, Q4).
 * Whether a line has a price is decided once, where the line is made (supabase/rows.ts uses price.ts).
 */
export function linePriced(l: Line): boolean {
  return l.price != null && l.price >= 0;
}

/** One line: round(max(0, qty) × max(0, price)), whole before adding. spec 02 §2 goods; 0165:73 ow_order_total. */
export function lineTotal(l: Line): UGX {
  if (!linePriced(l)) return 0;
  return whole(Math.max(0, l.qty) * Math.max(0, l.price as number));
}

/**
 * Goods: the priced lines, each rounded; a line settled to 0 or dropped (not found) left out.
 * spec 02 §2, §8 Q1; a dropped line leaves payload.items for droppedLines (spec 01 §4a).
 */
export function goodsTotal(lines: Line[]): UGX {
  return lines.reduce((s, l) => s + (l.qty > 0 && l.state !== 'dropped' ? lineTotal(l) : 0), 0);
}

/** One charge: percent of the goods, or a fixed figure; 0 when its value is 0 or less. spec 02 §2 chargeAmount (sales.html:4577). */
export function chargeAmount(ch: Charge, goods: UGX): UGX {
  const v = Number(ch.value) || 0;
  if (!(v > 0)) return 0;
  return ch.type === 'percent' ? whole(goods * v / 100) : whole(v);
}

export function chargesTotal(charges: Charge[], goods: UGX): UGX {
  return charges.reduce((s, ch) => s + chargeAmount(ch, goods), 0);
}

/**
 * The order total before credit: goods + charges − discount (the discount never past them).
 * spec 02 §2 "cash total" (sales.html:4579 cashTotal); §8 Q17 the discount rounded as the server does.
 * Kevin's rule for every app: order total = goods + charges (spec 02 Q14, 0172).
 */
export function cashTotal(o: Pick<Order, 'lines' | 'charges' | 'discount'>): UGX {
  const goods = goodsTotal(o.lines), gross = goods + chargesTotal(o.charges, goods);
  return gross - Math.min(Math.max(0, whole(o.discount)), gross);
}

/**
 * The credit charge: ONE "Credit charge" line, pct of the order, never folded into unit prices.
 * spec 02 §2 creditCharge (sales.html:4581, round(cash total × pct / 100)); FACTS §6 "Price rules"
 * and the lead's final ruling: 186,000 on credit at 3% → +5,580 → 191,580. The pct is the shop's
 * (presets.creditPct, ShopSettings.creditPct), written onto the order as credit.pct.
 */
export function creditCharge(o: Pick<Order, 'lines' | 'charges' | 'discount' | 'credit'>): UGX {
  return creditChargeOn(cashTotal(o), o.credit ? Number(o.credit.pct) || 0 : 0);
}

/**
 * The credit charge on an amount at a pct: round(amount × pct / 100), 0 off credit. The bill's charge
 * (creditCharge) and a credit note's share of it (Kevin, 24 Dec 2026: the goods back take their charge
 * with them; 0184 §15 ow_credit_charge_share) are this one rule.
 */
export function creditChargeOn(amount: UGX, pct: number): UGX {
  return pct > 0 ? whole(Math.max(0, amount) * pct / 100) : 0;
}

/** What a return gives back: the goods and, on a bill with a credit charge, their share of it (ow_credit_charge_share). An ask keeps the goods alone (invoice_asks.amount). */
export function creditBack(o: Pick<Order, 'credit'>, goods: UGX): UGX {
  return goods + creditChargeOn(goods, o.credit ? Number(o.credit.pct) || 0 : 0);
}

/** The label of that one line, everywhere. */
export const CREDIT_CHARGE = 'Credit charge';

/**
 * The order total: cash total + credit charge, less its credit notes, never below 0. spec 02 §2 quoteTotal; §8 Q2.
 * A return's credit note comes off the bill here as it does on the server (0165 ow_order_total, `credited`), so
 * what is still to pay and what a customer owes are the books' figures. A draft has no credit notes.
 */
export function orderTotal(o: Pick<Order, 'lines' | 'charges' | 'discount' | 'credit' | 'credited'>): UGX {
  return Math.max(0, billedTotal(o) - whole(o.credited || 0));
}

/** The bill as it was billed, before any credit note: what a month's Sales invoiced counts, its notes taken off by their own day (sold.ts). */
export function billedTotal(o: Pick<Order, 'lines' | 'charges' | 'discount' | 'credit'>): UGX {
  return Math.max(0, cashTotal(o) + creditCharge(o));
}

/** How many lines still wait for a price ("1 price coming"). spec 02 §2 pricedView toConfirm. */
export function pricesComing(lines: Line[]): number {
  return lines.filter((l) => l.qty > 0 && l.state !== 'dropped' && !linePriced(l)).length;
}

/** The rows a bill shows besides its items, so the paper adds up (sales.html:4586 orderExtraRows). */
export function extraRows(o: Pick<Order, 'lines' | 'charges' | 'discount' | 'credit'>): { label: string; amount: UGX }[] {
  const goods = goodsTotal(o.lines), out: { label: string; amount: UGX }[] = [];
  o.charges.forEach((ch) => { const a = chargeAmount(ch, goods); if (a > 0) out.push({ label: ch.label || 'Charge', amount: a }); });
  const disc = Math.min(Math.max(0, whole(o.discount)), goods + chargesTotal(o.charges, goods));
  if (disc > 0) out.push({ label: 'Discount', amount: -disc });
  const cr = creditCharge(o);
  if (cr > 0) out.push({ label: CREDIT_CHARGE, amount: cr });
  return out;
}

/* ---------------- what is owed, paid over, change, deposit ---------------- */

/** Still to pay on one order: total less what was paid, never below 0. spec 02 §2 balanceDue / orderDue (sales.html:4594-4597). */
export function orderOwes(o: Pick<Order, 'lines' | 'charges' | 'discount' | 'credit' | 'credited' | 'paid'>): UGX {
  return Math.max(0, orderTotal(o) - whole(o.paid));
}

/**
 * Taking money from a customer who owes `owes` (customers.debt; below 0 is a deposit already held).
 * spec 02 §6 receive_payment (0169:103) and §8 Q11: what clears the debt is least(paid, max(owes, 0));
 * the rest is "over". Over must be settled as change (handed back: only what is owed is money in) or
 * a deposit (all of it kept: the balance goes below 0). With neither, the server refuses (OWOVR).
 */
export function payPlan(owes: UGX, amount: UGX): { toDebt: UGX; over: UGX } {
  const left = Math.max(0, whole(amount)), toDebt = Math.min(left, Math.max(0, whole(owes)));
  return { toDebt, over: left - toDebt };
}

/**
 * How a payment spreads over a customer's open bills (given oldest first, each with what it still owes):
 * the ticked bills in the order ticked (ones not open are skipped, each once), else every bill oldest
 * first; each takes the least of what is left and what it owes until the amount runs out. One rule with
 * receive_payment (0140: ordered_ids, pay_q := least(left_amt, due)). Pass what goes to the debt
 * (payPlan(...).toDebt), not what was handed over. Returns the walked bills in walk order.
 */
export function splitPayment(bills: { id: number; left: UGX }[], amount: UGX, picks?: number[] | null): { id: number; applied: UGX }[] {
  const walk: { id: number; left: UGX }[] = [];
  if (picks) picks.forEach((id) => { const b = bills.find((x) => x.id === id); if (b && !walk.includes(b)) walk.push(b); });
  else walk.push(...bills);
  let left = Math.max(0, whole(amount));
  return walk.map((b) => { const applied = Math.max(0, Math.min(left, whole(b.left))); left -= applied; return { id: b.id, applied }; });
}

/**
 * What a payment brought over what it cleared (OR15: Nansana's 560,000 cleared 470,000; 90,000 over): what it
 * paid on their bills (the debt log) or on orders (order payments), whichever is more; a payment with no
 * customer cleared all of it. Moved here from the Orders tab's overOf, unchanged, so Customers uses the same rule.
 */
export function paidOver(b: { customers: Pick<Customer, 'id' | 'debtLog'>[]; orders: Pick<Order, 'payments'>[] }, p: Payment): { cleared: UGX; over: UGX } {
  const c = p.customerId ? b.customers.find((x) => x.id === p.customerId) : null;
  const onBills = c ? c.debtLog.filter((e) => e.type === 'payment' && e.paymentId === p.id).reduce((a, e) => a + e.amount, 0) : 0;
  const onOrders = b.orders.reduce((a, o) => a + o.payments.filter((x) => x.paymentId === p.id).reduce((t, x) => t + x.amount, 0), 0);
  const cleared = c ? Math.max(onBills, onOrders) : p.amount;
  return { cleared, over: Math.max(0, p.amount - cleared) };
}

/** What the payment records, by how the over is settled. spec 02 §6 (0165 p_over). */
export function settleOver(owes: UGX, amount: UGX, how: 'change' | 'deposit' | null): { moneyIn: UGX; change: UGX; deposit: UGX; refused: boolean } {
  const { toDebt, over } = payPlan(owes, amount);
  if (over <= 0) return { moneyIn: toDebt, change: 0, deposit: 0, refused: false };
  if (how === 'change') return { moneyIn: toDebt, change: over, deposit: 0, refused: false };
  if (how === 'deposit') return { moneyIn: toDebt + over, change: 0, deposit: over, refused: false };
  return { moneyIn: 0, change: 0, deposit: 0, refused: true };
}

/** Cash at the counter: what they gave less the total; negative is "short". sales.html ctChangeHTML (KC05 "Give change"). */
export function changeFor(total: UGX, given: UGX): UGX {
  return whole(given) - whole(total);
}

/** The shilling notes a cashier counts, largest first (KC06 "Count what they gave", KC14 the change as notes). */
export const NOTES: UGX[] = [50000, 20000, 10000, 5000, 2000, 1000];

/**
 * The two notes a customer most likely hands over for a total: the next 5,000 and the next 10,000 above it
 * (then 20,000, 50,000, 100,000 when those are the same). FACTS "Tender rule": 52,000 → 55,000 / 60,000;
 * 203,500 → 205,000 / 210,000. sales.html ctGivenChoices started at the next 1,000; the canvas (KC03) wins.
 * The counter (They gave) and Take payment (CU35-CU37) both use it; spec 04 Q12 asks Kevin.
 */
export function likelyNotes(total: UGX): UGX[] {
  const t = whole(total), out: UGX[] = [];
  [5000, 10000, 20000, 50000, 100000].forEach((s) => { const v = (Math.floor(t / s) + 1) * s; if (!out.includes(v) && out.length < 2) out.push(v); });
  return out;
}

/** An amount as the fewest notes, largest first (8,000 → 5,000 · 2,000 · 1,000); what is under 1,000 is left out. */
export function notesFor(amount: UGX): UGX[] {
  let left = Math.max(0, whole(amount));
  const out: UGX[] = [];
  NOTES.forEach((n) => { while (left >= n) { out.push(n); left -= n; } });
  return out;
}

/* ---------------- promises to pay ---------------- */

/** Money the customer paid: a bill voided or a credit note takes the debt down too, and is not (0229). */
export const isPaid = (e: Pick<Customer['debtLog'][number], 'type'> & { off?: string | null }): boolean => e.type === 'payment' && !e.off;

/**
 * A promise to pay, worked out from the debt log every time (spec 02 §5.6, decided Q10; sales.html:7162
 * custPromiseState): kept when they owe nothing (0.5 or less), or when what they paid from the day it was made to
 * the promised day reaches the amount it named; otherwise broken once the promised day has passed, else open.
 */
export function promiseState(p: Pick<PayPromise, 'on' | 'madeOn' | 'amount'>, c: Pick<Customer, 'owes' | 'debtLog'>, today: Day): 'kept' | 'broken' | 'open' {
  if (!(c.owes > 0.5)) return 'kept';
  const paid = c.debtLog.filter((e) => isPaid(e) && e.day >= p.madeOn && e.day <= p.on).reduce((s, e) => s + Math.abs(e.amount), 0);
  if (p.amount != null && p.amount > 0 && paid >= p.amount - 0.5) return 'kept';
  return p.on < today ? 'broken' : 'open';
}

/* ---------------- the 21-day hold ---------------- */

/** Days from a to b (both Kampala days). */
export function daysBetween(a: Day, b: Day): number {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
}

/**
 * A customer's open bills, oldest first: walk the debt log, a charge opens, a payment clears the
 * charge it names first, then the oldest; keep what has more than 0.5 left. spec 02 §5.3 custOpenCharges (sales.html:7329).
 */
export function openCharges(c: Pick<Customer, 'debtLog'>): { day: Day; orderId: number | null; left: UGX }[] {
  const log = c.debtLog.slice().sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.id - b.id));
  const open: { day: Day; orderId: number | null; left: number }[] = [];
  let credit = 0;
  for (const e of log) {
    if (e.type === 'charge' || (e.type === 'opening' && e.amount > 0)) {
      let left = Math.abs(e.amount);
      const use = Math.min(credit, left); left -= use; credit -= use;
      open.push({ day: e.day, orderId: e.orderId, left });
      continue;
    }
    let pay = Math.abs(e.amount);
    const named = e.orderId != null ? open.find((o) => o.orderId === e.orderId && o.left > 0) : undefined;
    if (named) { const take = Math.min(pay, named.left); named.left -= take; pay -= take; }
    for (const o of open) { if (!(pay > 0)) break; const take = Math.min(pay, o.left); o.left -= take; pay -= take; }
    credit += pay;
  }
  return open.filter((o) => o.left > 0.5).map((o) => ({ day: o.day, orderId: o.orderId, left: whole(o.left) }));
}

/** The age in days of the oldest open bill (0 when none). spec 02 §5.3. */
export function oldestAge(c: Pick<Customer, 'debtLog' | 'owes'>, today: Day): number {
  if (!(c.owes > 0)) return 0;
  const open = openCharges(c);
  return open.length ? Math.max(0, daysBetween(open[0].day, today)) : 0;
}

/** The hold line, in days: presets.creditHold.days, 21 when unset. spec 02 §8 Q8 (sales.html:4445 holdDays). */
export const HOLD_DAYS = 21;

/** The day a bill reaches the hold (#0531, Fri 2 Oct → "hold Fri 23 Oct"). FACTS §3.1. */
export function holdDay(billDay: Day, holdDays: number = HOLD_DAYS): Day {
  const d = new Date(billDay + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + holdDays);
  return d.toISOString().slice(0, 10);
}

/** "Past 21 days" or "Under 21 days" (FACTS §7: never "late" for a bill). */
export function pastHold(billDay: Day, today: Day, holdDays: number = HOLD_DAYS): boolean {
  return daysBetween(billDay, today) > holdDays;
}

/**
 * Would a new order on credit wait in Checking for the Manager? spec 02 §5.4 (sales.html:4452 creditHoldFor;
 * server ow_gate_reason 0167, 0174, 0226): over the limit with it, owed past the hold, or no limit set on credit.
 */
export function creditHold(
  c: Pick<Customer, 'owes' | 'creditLimit' | 'debtLog'>,
  orderAmount: UGX,
  onCredit: boolean,
  today: Day,
  holdDays: number = HOLD_DAYS,
  /** Goods that left and are not billed yet (owing.ts outOwed; server ow_out_on_credit, 0226). */
  out: UGX = 0,
): { over: boolean; old: boolean; noLimit: boolean; age: number } | null {
  const limit = c.creditLimit && c.creditLimit > 0 ? c.creditLimit : 0;
  const withIt = c.owes + Math.max(0, out) + Math.max(0, orderAmount);
  const over = limit > 0 && withIt > limit;
  const age = c.owes > 0 ? oldestAge(c, today) : 0;
  const old = age > holdDays;
  const noLimit = !(limit > 0) && onCredit;
  return over || old || noLimit ? { over, old, noLimit, age } : null;
}

/**
 * A stop's payment shared over its lines in proportion to what came at cost (got × cost), in whole
 * shillings that add up to the payment exactly (the largest remainders take the odd shilling). Paid
 * 650,000 for 20 bags planned at 34,000: the line carries 650,000. With nothing to weigh by, evenly.
 * The books keep the same share as the line's price paid (supabase/trip.ts gotPrice).
 */
export function paidShares(paid: UGX, came: number[]): UGX[] {
  if (!came.length) return [];
  const w = came.map((x) => (x > 0 ? x : 0)), sum = w.reduce((t, x) => t + x, 0);
  const ws = sum > 0 ? w : came.map(() => 1), total = sum > 0 ? sum : came.length;
  const whole = Math.round(paid);
  const raw = ws.map((x) => (whole * x) / total), out = raw.map(Math.floor);
  let left = whole - out.reduce((t, x) => t + x, 0);
  raw.map((x, i) => ({ i, r: x - Math.floor(x) })).sort((a, c) => c.r - a.r || a.i - c.i)
    .forEach(({ i }) => { if (left > 0) { out[i] += 1; left -= 1; } });
  return out;
}
