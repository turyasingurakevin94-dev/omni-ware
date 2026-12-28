/*
 * What Today says and does for each thing that waits (docs/audit/accounts/handover.md §1). The figures and the order
 * are core/accounts (needs.ts, match.ts, hand.ts); this turns a payment being checked into its row: before → after,
 * and the writes its pills make.
 */
import { gapWord } from '../../../core/accounts/count.ts';
import { sumOf, type DayMoney } from '../../../core/accounts/hand.ts';
import { checking, type Need, type ToSend } from '../../../core/accounts/needs.ts';
import { billName, noBill } from '../../../core/accounts/owed.ts';
import type { WriteName } from '../../../core/accounts/source.ts';
import { ACCOUNTS, ACCOUNT_WORD, type AccountsBooks, type Split } from '../../../core/accounts/types.ts';
import { lineTotal, money, orderOwes, orderTotal } from '../../../core/money.ts';
import { firstWord, orderNo } from '../../../core/names.ts';
import { billNo, owingOf, type OpenBill } from '../../../core/owing.ts';
import { dayLabel, dayOf, daysApart } from '../../../core/time.ts';
import type { Customer, Day, Member, Ms, Role, UGX } from '../../../core/types.ts';

export const memberOf = (b: AccountsBooks, id: string | null | undefined): Member | null => b.members.find((m) => m.id === id) || null;
export const byRole = (b: AccountsBooks, role: Role): Member | null => b.members.find((m) => m.role === role) || null;
export const firstOf = (m: { name: string } | null, or = ''): string => (m ? firstWord(m.name) : or);
export const customerOf = (b: AccountsBooks, id: string | null | undefined): Customer | null => b.customers.find((c) => c.id === id) || null;
/** "Grace, Ruth": who hears of a refund: whoever took the order, and the Manager. */
export function refundTold(b: AccountsBooks, orderId: number | null): string {
  const o = b.orders.find((x) => x.id === orderId), names = [firstOf(memberOf(b, o && o.placedBy)), firstOf(byRole(b, 'manager'))];
  return [...new Set(names.filter(Boolean))].join(', ');
}
/** Who sells to a customer: whoever took their last order. */
export function sellerOf(b: AccountsBooks, customerId: string | null): Member | null {
  const o = b.orders.filter((x) => x.customerId === customerId).sort((x, y) => y.placedAt - x.placedAt)[0];
  return o ? memberOf(b, o.placedBy) : null;
}

/** What a pill does: a write with its 10 s Undo, or the page where it can be put right. */
export type Move =
  | { word: string; done: string; kind: WriteName; args: unknown[] }
  | { word: string; go: string; params: Record<string, string | number> };

export interface Job {
  /** Who sent it, and who hears the answer. */
  by: Member | null;
  name: string;
  letters: string;
  amount: UGX;
  /** Before → after; `struck`: the old one is wrong, not only missing. */
  was: string;
  to: string | null;
  struck: boolean;
  /** Two bills fit: one is picked first. */
  picks: OpenBill[];
  act: Move | null;
  /** The quiet second answer. */
  no: Move | null;
  /** The answer they get. */
  hears: string;
}

/** A payment being checked ('match', 'ask') as its row. `picked`: the bill tapped when two fit. */
export function jobOf(b: AccountsBooks, n: Need, now: Ms, picked: number | null): Job {
  const { ask, line, fix, match } = checking(b, n.id, now), today = dayOf(now);
  const c = customerOf(b, n.customerId), full = c ? c.name : line ? line.who : 'Walk-in';
  const day = (x: { orderId: number; day: Day }) => billName({ ...x, age: daysApart(x.day, today) });
  const look = (word: string, bill: number | null = null): Move | null => (c ? { word, go: 'owed/one', params: { customer: c.id, ...(bill ? { bill } : {}) } } : line ? { word, go: 'cash', params: { day: line.day, line: line.id } } : null);
  const askId = ask ? ask.id : undefined;
  const put = (word: string, more: Record<string, unknown>, done = `Corrected · ${money(n.amount)}`): Move | null =>
    (line ? { word, done, kind: 'correct', args: [{ paymentId: line.id, orderId: ask?.orderId ?? line.orderId, askId, ...more }] } : null);
  const keep = (word: string, done: string): Move | null => (ask ? { word, done, kind: 'keepAsk', args: [ask.id, null] } : null);
  const j: Job = { by: memberOf(b, n.by), name: firstWord(full), letters: c ? c.initials : '–', amount: n.amount, was: '', to: null, struck: false, picks: [], act: null, no: null, hears: 'Corrected' };

  if (match) {
    const bill = match.bill || match.fits.find((x) => x.id === picked) || null;
    j.was = 'No bill'; j.picks = match.bill ? [] : match.fits;
    j.to = bill ? billName(bill) : match.fits.length ? null : 'Deposit';
    if (bill) j.act = put('Matches', { orderId: null, moveTo: bill.id });
    else if (!match.fits.length) { j.act = put('Deposit', { orderId: null, toDeposit: true }, `Deposit · ${money(n.amount)}`); j.hears = 'Deposit'; }
    return j;
  }
  if (!ask || !fix) return j;
  j.no = keep('Leave it', 'Kept as it was');
  // A payment of theirs with no bill: what an ask with no payment named can be put right with.
  const loose = b.lines.filter((l) => l.customerId === ask.customerId && noBill(b, l));
  const from = (l: { id: number }, moveTo: number): Move => ({ word: '', done: `Corrected · ${money(ask.amount)}`, kind: 'correct', args: [{ paymentId: l.id, orderId: null, moveTo, askId }] });
  switch (fix.what) {
    case 'bill': case 'match':
      j.struck = true; j.was = fix.from ? day(fix.from) : 'No bill'; j.to = fix.to ? day(fix.to) : null;
      if (fix.to) j.act = put('Correct', { moveTo: fix.to.orderId });
      break;
    case 'account':
      j.struck = true; j.was = line ? ACCOUNT_WORD[line.account] : ''; j.to = fix.account && ACCOUNT_WORD[fix.account];
      if (fix.account) j.act = put('Correct', { account: fix.account, ...(fix.ref ? { ref: fix.ref } : {}) });
      break;
    case 'amount':
      j.struck = true; j.was = line ? money(line.amount) : ''; j.to = fix.amount == null ? null : money(fix.amount);
      if (fix.amount) j.act = put('Correct', { amount: fix.amount });
      break;
    case 'day':
      j.struck = true; j.was = line ? dayLabel(line.day) : ''; j.to = fix.day && dayLabel(fix.day);
      if (fix.day) j.act = put('Correct', { day: fix.day });
      break;
    case 'over': {
      const id = ask.orderId ?? (line ? line.orderId : null), o = b.orders.find((x) => x.id === id);
      const over = o ? Math.max(0, o.paid - orderTotal(o)) : 0;
      if (over) j.amount = over;
      const change: Move = { word: 'Give change', done: `Change given · ${money(j.amount)}`, kind: 'settleOver', args: [id, 'change', ask.id] };
      const deposit: Move = { word: 'Deposit', done: `Deposit · ${money(j.amount)}`, kind: 'settleOver', args: [id, 'deposit', ask.id] };
      j.was = 'Paid over'; j.to = fix.how === 'deposit' ? 'Deposit' : 'Change';
      if (id != null) [j.act, j.no] = fix.how === 'deposit' ? [deposit, change] : [change, deposit];
      j.hears = fix.how === 'deposit' ? 'Deposit' : 'Change given';
      break;
    }
    case 'paid': {
      const hit = fix.from ? loose.filter((l) => l.amount === (fix.from as { left: UGX }).left) : [];
      j.was = 'Already paid'; j.to = fix.from ? day(fix.from) : null;
      if (hit.length === 1 && fix.from) j.act = { ...from(hit[0], fix.from.orderId), word: 'Move it' };
      j.no = keep('Still owed', 'Still owed');
      break;
    }
    case 'balance': {
      const bills = c ? owingOf(b, c, today).bills : [], l = loose.length === 1 ? loose[0] : null, fit = l ? bills.filter((x) => x.left >= l.amount) : [];
      j.was = 'Being checked'; j.to = l && fit.length === 1 ? billName(fit[0]) : null;
      if (l && fit.length === 1) j.act = { ...from(l, fit[0].id), word: 'Put it right' };
      break;
    }
  }
  // Nothing one tap can put right: the customer's page, where every payment and bill is.
  if (!j.act) j.act = look(fix.what === 'balance' ? 'Put it right' : 'Open', fix.from ? fix.from.orderId : null);
  return j;
}

/** What goes with a bill or a statement on WhatsApp: the paper in words. */
export function sendText(b: AccountsBooks, s: ToSend, today: Day): string {
  const c = customerOf(b, s.customerId), o = b.orders.find((x) => x.id === s.orderId);
  if (s.kind === 'bill' && o) {
    const lines = o.lines.filter((l) => l.qty > 0 && l.state !== 'dropped').map((l) => `${l.qty} ${l.unit} ${l.name}`.replace(/\s+/g, ' ') + ` = ${money(lineTotal(l))}`);
    return [`${b.shop.name} · Bill ${orderNo(o.id)}`, `${dayLabel(s.at)} · For: ${c ? c.name : o.client.name}`, ...lines, `Total UGX ${money(orderTotal(o))}`, `Paid so far ${money(o.paid)}`, `Owes on it ${money(orderOwes(o))}`].join('\n');
  }
  const w = c ? owingOf(b, c, today) : null;
  return [`${b.shop.name} · statement for ${c ? c.name : ''}`, ...(w ? w.bills.map((x) => `${billNo(x.id)} · ${dayLabel(x.day)} · ${money(x.left)}`) : []), `Owes ${money(s.amount)}`].join('\n');
}

export interface Step { word: string; from: UGX; size: UGX; v: UGX; tone: 'opened' | 'in' | 'out' | 'gap' }
/** Opened, in, out (and other money or a gap when there is some), each where the last one ended: the end is In hand. */
export function steps(m: DayMoney): { rows: Step[]; top: UGX } {
  let at = sumOf(m.opening), top = at;
  const rows: Step[] = [{ word: 'Opened', from: 0, size: at, v: at, tone: 'opened' }];
  const add = (word: string, s: Split, sign: 1 | -1, tone: Step['tone'], always = false) => {
    const v = sign * sumOf(s);
    if (!v && !always) return;
    rows.push({ word, from: Math.min(at, at + v), size: Math.abs(v), v, tone });
    at += v; top = Math.max(top, at);
  };
  add('In', m.in, 1, 'in', true); add('Other in', m.other, 1, 'in'); add('Out', m.out, -1, 'out', true);
  if (ACCOUNTS.some((a) => m.gap[a])) add(sumOf(m.gap) < 0 ? 'Short' : 'Over', m.gap, 1, 'gap');
  return { rows, top };
}

/** "Agrees" at the end of a sentence: "Counted · agrees". */
export const countedWord = (gap: UGX): string => `Counted · ${gapWord(gap).replace('Agrees', 'agrees')}`;
