/*
 * Accounts' writes on the real books (docs/spec/04-screens-accounts-data.md §1 and §3). Each calls its 0197 function
 * with the slide's key. When that function is not there yet, the present one is used where it books the same thing
 * safely; else the write is refused with the code 'needs-0197' and a sentence. Nothing here writes money by hand.
 */
import { dataError, isDataError } from '../../datasource.ts';
import { isNetwork, type Row, type Sb } from '../../supabase/client.ts';
import { newKey } from '../keys.ts';
import { askBill as askBillShared, ok, patchOrder, receivePayment, recordPromise } from '../../supabase/write.ts';
import { owingOf } from '../../owing.ts';
import { dayOf } from '../../time.ts';
import type { Day, Ms, Session, UGX } from '../../types.ts';
import type { AskBillIn, BillIn, BookKind, BookRow, CorrectIn, PayLine, TakeIn } from '../source.ts';
import type { Account, AccountsBooks, DayPay, Split } from '../types.ts';
import { wageLeft } from '../wages.ts';
import type { Raw } from './read.ts';
import { paymentNo } from './rows.ts';
import { OWES, PAPER } from './trips.ts';

export interface Ctx { sb: Sb; s: Session; raw: Raw; b: AccountsBooks; now: Ms }

export const NEEDS = 'needs-0197';
export const needs0197 = (what: string) => dataError('refused', `${what} comes with the next update (0197). Use the old app until then`, NEEDS);

/** The function, or that signature of it, is not in the books. Its own error codes only: never a word in a refusal. */
export const notThere = (e: unknown): boolean => { const x = e as { code?: string; message?: string } | null; return !!x && (x.code === 'PGRST202' || x.code === '42883' || /Could not find the function/i.test(String(x.message || ''))); };

/** Call a 0197 function; `before` does it today's way, or is the word for what has to wait. */
export async function call(c: Ctx, fn: string, args: Row, key: string | undefined, before: string | (() => Promise<unknown>)): Promise<void> {
  let r: { data: Row; error: unknown };
  try { r = await c.sb.rpc(fn, { p_shop_id: c.s.shopId, ...args, p_key: key || null }); } catch (e) { r = { data: {}, error: e }; }
  if (r.error && !isNetwork(r.error) && notThere(r.error)) {
    if (typeof before === 'string') throw needs0197(before);
    // Today's functions take no key: with no answer, sending it again could book it twice. A person looks first.
    try { await before(); } catch (e) {
      if (isDataError(e) && e.kind === 'offline') throw dataError('refused', 'No answer came back. Look in the Cash book before you try again', 'OWUNSURE');
      throw e;
    }
    return;
  }
  await ok(Promise.resolve(r));
}
const rpc = (c: Ctx, fn: string, args: Row) => ok<Row>(c.sb.rpc(fn, args));
const decide = (c: Ctx, askId: string, status: 'done' | 'declined') => rpc(c, 'decide_payment_ask', { p_id: askId, p_status: status });

/** The owner's log (decision_log), where today's function writes none: never blocks the work it describes. */
async function log(c: Ctx, task: string, what: string, amount: UGX | null, ref: Row): Promise<void> {
  try { await c.sb.from('decision_log').insert({ shop_id: c.s.shopId, by: c.s.userId, by_name: c.s.name, role: c.s.role, task, what, amount, ref }); } catch (_e) { /* the work is done */ }
}

/* ---- customers' money ---- */

export async function takePayment(c: Ctx, a: TakeIn, key?: string): Promise<void> {
  const ref = a.account === 'cash' ? '' : a.ref.trim().slice(0, 40);
  // Change on ticked bills is what those bills don't take: 0197 leaves an older balance alone ('change_picks').
  const back = a.over === 'change' && a.picks != null && a.orderId == null;
  await call(c, 'receive_payment', {
    p_customer_id: a.orderId != null ? null : a.customerId, p_amount: Math.round(a.amount), p_method: a.account, p_picks: a.picks, p_order_id: a.orderId, p_ref: ref || null, p_over: back ? 'change_picks' : a.over,
  }, key, () => receivePayment(c.sb, c.s, { customerId: a.customerId, orderId: a.orderId, amount: back ? Math.min(a.amount, pickedLeft(c.b, a)) : a.amount, method: a.account, picks: a.picks, ref, over: a.over || undefined } as Parameters<typeof receivePayment>[2]));
}

/** What is left on the ticked bills: before 0197, only that is sent, so the change is on nothing. */
function pickedLeft(b: AccountsBooks, a: TakeIn): UGX {
  const cust = b.customers.find((x) => x.id === a.customerId), picks = a.picks || [];
  const left = cust ? owingOf(b, cust, dayOf(b.at)).bills.filter((x) => picks.includes(x.id)).reduce((s, x) => s + x.left, 0) : 0;
  if (!(left > 0)) throw dataError('refused', 'Nothing is left to pay on that bill', '22023');
  return left;
}

export async function correct(c: Ctx, a: CorrectIn, key?: string): Promise<void> {
  const o = a.orderId == null ? null : c.b.orders.find((x) => x.id === a.orderId) || null, open = a.moveTo === 0, no = o ? paymentNo(o, a.paymentId) : null;
  if (o && no == null) throw dataError('refused', 'That payment is not on this bill any more', 'P0002');
  const args = {
    p_order_id: o ? o.id : null, p_payment_id: String(o ? no : a.paymentId), p_amount: a.amount ?? null, p_date: a.day ?? null, p_account: a.account ?? null,
    // The opening balance is no order: money on no bill comes off it first (owing.ts). A receipt from nobody goes on the asked customer's account.
    p_move_to: open ? null : a.moveTo ?? null, p_to_deposit: open || !!a.toDeposit, p_remove: !!a.remove,
  };
  await call(c, 'ow_correct_payment', { ...args, p_ref: a.ref ?? null, p_ask: a.askId ?? null }, key, async () => {
    if (!o) throw needs0197('A payment with no bill');
    await rpc(c, 'ow_correct_payment', { p_shop_id: c.s.shopId, ...args });
    if (a.askId) await decide(c, a.askId, 'done');
  });
}

export const keepAsk = (c: Ctx, askId: string, why: string | null, key?: string) =>
  call(c, 'keep_payment_ask', { p_ask: askId, p_why: why }, key, () => decide(c, askId, 'declined'));

export const settleOver = (c: Ctx, orderId: number, how: 'change' | 'deposit', askId: string | null, key?: string) =>
  call(c, 'ow_settle_over', { p_order_id: orderId, p_how: how, p_ask: askId }, key, async () => {
    await rpc(c, 'ow_settle_over', { p_shop_id: c.s.shopId, p_order_id: orderId, p_how: how });
    if (askId) await decide(c, askId, 'done');
  });

/** Before 0197: the two records the old apps keep (accounts.html:1893 recordInvoiceSend, 1335 custRecordStatement). */
export const billSent = (c: Ctx, kind: 'bill' | 'statement', id: string, key?: string) =>
  call(c, 'mark_sent', { p_kind: kind, p_id: id }, key, async () => {
    if (kind === 'bill') {
      const q = await ok<Row>(c.sb.from('saved_quotes').select('payload').eq('shop_id', c.s.shopId).eq('id', Number(id)).maybeSingle());
      const was = q && q.payload && Array.isArray(q.payload.invoiceSends) ? q.payload.invoiceSends : [];
      await patchOrder(c.sb, c.s, Number(id), { invoiceSends: [...was, { at: new Date(c.now).toISOString(), by: c.s.userId, via: 'whatsapp' }] });
      return;
    }
    const cust = c.b.customers.find((x) => x.id === id), k = 'row:statement_sent';
    if (!cust) throw dataError('refused', 'That customer is gone', 'P0002');
    const floor = c.raw.statements.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0);
    const ids = await rpc(c, 'next_row_id_blocks', { p_shop_id: c.s.shopId, p_kinds: [k], p_count: 1, p_floors: { [k]: floor } });
    if (!ids || ids[k] == null) throw dataError('refused', 'No id came back');
    await ok(c.sb.from('statements_sent').insert({ shop_id: c.s.shopId, id: Number(ids[k]), customer_id: id, sent_on: dayOf(c.now), due: owingOf(c.b, cust, dayOf(c.now)).owes, period_from: null }));
  });

export const giveRefund = (c: Ctx, refundId: string, account: Account, key?: string) => call(c, 'pay_refund', { p_refund: refundId, p_account: account }, key, 'Give refund');

/* ---- the Buyer's cash ---- */

/** Before 0197: the hand-off marked done, which gives the sum asked, in cash (accounts.html:2710 handoffDone). */
export const giveCash = (c: Ctx, id: string, amount: UGX, account: Account, key?: string) =>
  call(c, 'give_trip_cash', { p_ask: id, p_amount: Math.round(amount), p_account: account }, key, async () => {
    const t = c.b.trips.find((x) => x.id === id);
    if (!t || t.asked !== Math.round(amount) || account !== 'cash') throw needs0197('Another amount or account');
    const done = await ok<Row[]>(c.sb.from('buyer_handoffs').update({ status: 'done' }).eq('shop_id', c.s.shopId).eq('id', id).eq('status', 'open').select('id'));
    if (!done || !done.length) throw dataError('refused', 'That cash ask is closed', 'OWCLASH');
    await log(c, 'trip.cash', `Gave ${t.asked.toLocaleString('en-US')} for a trip`, t.asked, { table: 'buyer_handoffs', id });
  });

export async function countTrip(c: Ctx, id: string, counted: UGX, payBack: boolean, key?: string): Promise<void> {
  const t = c.b.trips.find((x) => x.id === id), h = c.raw.handoffs.find((x) => String(x.id) === id);
  if (!t) throw dataError('refused', 'That trip is counted already', 'OWCLASH');
  // Their own money paid back, and cash no trip used, keep the functions they have (0154): each closes its hand-off once.
  if (h && h.kind === 'own_money') { await rpc(c, 'buyer_payback', { p_shop_id: c.s.shopId, p_handoff_id: id, p_account: 'cash' }); return; }
  if (!t.tripIds.length) { await rpc(c, 'buyer_cash_back', { p_shop_id: c.s.shopId, p_handoff_id: id, p_counted: Math.round(counted) }); return; }
  await call(c, 'trip_cash_count', { p_trip_ids: t.tripIds, p_counted: Math.round(counted), p_pay_back: payBack }, key, async () => {
    if (payBack) throw needs0197('Paying back what was paid over');
    await rpc(c, 'trip_cash_count', { p_shop_id: c.s.shopId, p_trip_ids: t.tripIds, p_counted: Math.round(counted) });
  });
}

/* ---- what we pay ---- */

export async function recordBill(c: Ctx, x: BillIn, key?: string): Promise<void> {
  const paper = x.deliveryId && x.deliveryId.startsWith(PAPER) ? x.deliveryId.slice(PAPER.length) : null;
  const deliveryId = paper || (x.deliveryId || '').startsWith(OWES) ? undefined : x.deliveryId;
  await call(c, 'record_bill', { p_bill: { ...x, deliveryId, owesUs: !!x.owesUs, photo: x.photo ? { path: x.photo } : undefined } }, key, 'Recording a bill');
  if (paper) await ok(c.sb.from('buyer_handoffs').update({ status: 'done' }).eq('shop_id', c.s.shopId).eq('id', paper).eq('status', 'open').select('id'));
}

/** Rent and wages go by who and which month ("W4:2026-10", 0197 pay_bills): a rent's id has its month already. */
function lineFor(b: AccountsBooks, l: PayLine): Row {
  const month = l.month || (l.kind === 'wages' ? b.wages.find((w) => w.personId === l.id && wageLeft(w) > 0)?.month : undefined);
  return { kind: l.kind, id: l.kind === 'wages' && month ? `${l.id}:${month}` : l.id, amount: Math.round(l.amount), account: l.account };
}

/** Before 0197: only wages and rent, all from one account, are one write (pay_dues, 0141; accounts.html:6807). */
export const payBills = (c: Ctx, lines: PayLine[], key?: string) =>
  call(c, 'pay_bills', { p_lines: lines.map((l) => lineFor(c.b, l)) }, key, async () => {
    const one = new Set(lines.map((l) => l.account)).size === 1 && lines.every((l) => l.kind === 'wages' || l.kind === 'rent');
    if (!one) throw needs0197('Paying these together');
    await rpc(c, 'pay_dues', { p_shop_id: c.s.shopId, p_account: lines[0].account, p_dues: lines.map((l) => dueRow(c, l)) });
  });

function dueRow(c: Ctx, l: PayLine): Row {
  const kind = l.kind === 'wages' ? 'wage' : 'rent', [, refId, period] = /^(.*):(\d{4}-\d{2})$/.exec(String(lineFor(c.b, l).id)) || ['', l.id, ''];
  const row = c.raw.dues.find((d) => d.kind === kind && String(d.ref_id) === refId && String(d.period) === period);
  const p: Row = (row && row.payload) || {}, wage = c.b.wages.find((x) => x.personId === refId && x.month === period), rent = c.b.rents.find((x) => x.id === l.id), staff = c.raw.staff.find((x) => String(x.id) === refId);
  if (!row && !wage && !rent) throw dataError('refused', 'That is paid already', 'OWCLASH');
  return {
    id: row ? row.id : null, kind, refId, period, dueDate: row ? row.due_date : wage ? wage.due : rent && rent.due, amount: row && row.amount != null ? Number(row.amount) : wage ? wage.base : rent && rent.amount,
    days: row ? row.days : null, rate: row ? Number(row.rate) || 0 : wage ? Number(staff && staff.pay_rate) || 0 : rent && rent.amount, basis: p.basis || (wage && staff && staff.pay_basis) || null, notes: row ? row.notes : null,
    absences: p.absences || [], proposed: p.proposed || [], pay: Math.round(l.amount),
  };
}

export const settleAgent = (c: Ctx, agentId: string, orders: number[], account: Account, counted: UGX, key?: string) =>
  call(c, 'settle_agent', { p_agent_id: agentId, p_orders: orders, p_account: account, p_counted: Math.round(counted) }, key, 'Counting an agent’s cash');

export const book = (c: Ctx, kind: BookKind, amount: UGX, account: Account, to: Account | null, row: BookRow, key?: string) =>
  call(c, 'book_money', { p_kind: kind, p_amount: Math.round(amount), p_account: account, p_to: to, p_row: row }, key, kind === 'move' ? 'Moving money' : 'Booking this');

/** accounts.html:6011: a slip's or a bill's photo in the shop's private bill-photos folder (0100); the write keeps its path. */
export async function keepPhoto(c: Ctx, file: Blob): Promise<string> {
  const path = `${c.s.shopId}/${newKey()}.${/png/.test(file.type) ? 'png' : 'jpg'}`;
  await ok(c.sb.storage.from('bill-photos').upload(path, file, { contentType: file.type || 'image/jpeg' }));
  return path;
}

export const dayOff = (c: Ctx, personId: string, day: Day, pay: DayPay, key?: string) => call(c, 'mark_day_off', { p_person: personId, p_day: day, p_pay: pay }, key, 'A day off');

/* ---- the day ---- */

export const closeDay = (c: Ctx, day: Day, counts: Split, key?: string) => call(c, 'close_day', { p_day: day, p_counts: counts }, key, 'Closing the day');
export const openDay = (c: Ctx, day: Day, key?: string) => call(c, 'open_day_again', { p_day: day }, key, 'Opening a closed day');
export const openingBalance = (c: Ctx, day: Day, counts: Split, key?: string) => call(c, 'set_opening_money', { p_day: day, p_counts: counts }, key, 'The opening balance');

/* ---- asks to Ruth, promises: today's writes ---- */

export async function askLimit(c: Ctx, customerId: string, amount: UGX, days: number, why: string): Promise<void> {
  await rpc(c, 'ask_credit_limit', { p_shop: c.s.shopId, p_customer: customerId, p_amount: Math.round(amount), p_days: days, p_why: why });
}

export async function askBill(c: Ctx, a: AskBillIn): Promise<void> {
  const o = c.b.orders.find((x) => x.id === a.orderId);
  if (!o) throw dataError('refused', 'That bill is gone', 'P0002');
  await askBillShared(c.sb, c.s, o, a);
}

export async function promise(c: Ctx, customerId: string, on: Day, amount: UGX | null): Promise<void> {
  await recordPromise(c.sb, c.s, { customerId, on, amount }, c.b.promises.reduce((m, p) => Math.max(m, p.id), 0), dayOf(c.now));
}
