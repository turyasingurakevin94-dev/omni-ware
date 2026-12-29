/*
 * The log off the books: 0203's acts as they come (owner_log_days, §1), and before it the lines of decision_log, grouped
 * into acts as §4 says. The words of an older line are the agreed ones (handover.md §1); what stands out is the
 * database's to say, so before 0203 only what is always a policy change does.
 */
import { looksHandle, orderNo } from '../../names.ts';
import { whole } from '../../money.ts';
import type { Row } from '../../supabase/client.ts';
import { ms } from '../../supabase/rows.ts';
import { addDays, dayOf } from '../../time.ts';
import type { Day } from '../../types.ts';
import { decided, looks } from '../rules.ts';
import type { Act, ActRef, Json, Log, WhyCode } from '../types.ts';
import { isLimit, valueWord } from '../words.ts';

const str = (v: unknown): string => (v == null ? '' : String(v));
const orNull = (v: unknown): string | null => (v == null || v === '' ? null : String(v));
const obj = (v: unknown): Json | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : null);
/** Lines written before 0204 can carry a login handle: never shown. */
const called = (n: unknown): string => (looksHandle(str(n)) ? 'The owner' : str(n));
const PRESETS = ['defaultMarkup', 'creditHold', 'orderStageLimits', 'priceReview'];

/** A logged before or after in the shape the app and the role's function use: the setting itself; a limit as {limit, terms}; a person's goal as {aim, …}. */
export function shapeOf(kind: number, v: unknown): Json | null {
  const o = obj(v);
  if (!o) return null;
  const k = PRESETS.find((x) => x in o);
  if (k) return obj(o[k]);
  // A person's goal: the one set, and the last of those it took the place of.
  if (kind === 19 && ('goal' in o || 'goals' in o)) return obj(o.goal) || obj((Array.isArray(o.goals) ? o.goals : []).slice(-1)[0]);
  if (isLimit(kind) && 'credit_limit' in o) return { limit: o.credit_limit ?? null, terms: o.terms_days ?? null };
  // On credit: what was decided about the order, with the limit given inside it.
  if (kind === 6 && 'decision' in o) { const l = obj(o.limit); return l && l.limit != null ? { limit: l.limit, terms: l.days ?? null } : null; }
  return o;
}

export function actOf(r: Row): Act {
  const ref: Row = r.ref || {}, kind = Number(r.kind) || 0, at = ms(r.at) || 0;
  return {
    id: str(r.id), at, day: str(r.day).slice(0, 10) || dayOf(at), who: { id: orNull(r.who && r.who.id), name: str(r.who && r.who.name), role: str(r.who && r.who.role) },
    task: str(r.task), kind, word: str(r.word), title: str(r.title).replace(/^\S+(?=, for a trip$)/, called), ref: refOf(ref), before: shapeOf(kind, r.before), after: shapeOf(kind, r.after), was: orNull(r.was), now: orNull(r.now),
    amount: r.amount == null ? null : whole(r.amount), note: orNull(r.note), why: r.why ? { code: r.why.code as WhyCode, words: str(r.why.words) } : null, score: Number(r.score) || 0,
    step: r.step === 'set' ? 'set' : 'call', instead: orNull(r.instead), heard: (Array.isArray(r.heard) ? r.heard : []).map((h: Row) => ({ id: orNull(h.id), name: str(h.name) })),
    answered: r.answered ? { id: str(r.answered.id), at: ms(r.answered.at) || 0, by: called(r.answered.by && r.answered.by.name != null ? r.answered.by.name : r.answered.by), now: str(r.answered.now) } : null,
    answers: orNull(r.answers), lines: (Array.isArray(r.lines) ? r.lines : []).map((l: Row) => ({ id: str(l.id), what: str(l.what), amount: l.amount == null ? null : whole(l.amount) })),
  };
}
const refOf = (ref: Row): ActRef => {
  const n = ref.order != null ? Number(ref.order) : ref.table === 'saved_quotes' && ref.id != null ? Number(ref.id) : null, order = n != null && Number.isFinite(n) ? n : null;
  return { table: orNull(ref.table), id: orNull(ref.id), order, orderNo: orNull(ref.orderNo) || (order != null ? orderNo(order) : null), customer: orNull(ref.customer ?? (ref.table === 'customers' ? ref.id : null)), product: orNull(ref.product ?? (ref.table === 'products' ? ref.id : null)), supplier: orNull(ref.supplier ?? (ref.table === 'suppliers' ? ref.id : null)), day: orNull(ref.day ?? ref.date) };
};
export const logOf = (r: Row): Log => ({ days: (r.days || []).map((d: Row) => ({ day: str(d.day).slice(0, 10), decided: Number(d.decided) || 0, standsOut: Number(d.standsOut) || 0 })), acts: (r.acts || []).map(actOf) });

/* ---- before 0203 ---- */

/** task → kind and word. Where one task has several words, the line's own sentence says which. */
function kindOf(l: Row): [number, string] {
  const w = str(l.what), t: Row = l.ref || {};
  switch (l.task) {
    case 'price.approve': return [1, /not approved|kept/i.test(w) ? 'Price kept' : 'Price approved'];
    case 'markup.set': return t.table === 'app_settings' ? [3, 'Shop’s markup'] : [2, 'Markup'];
    case 'credit.set': return t.table === 'app_settings' ? [5, 'Hold credit after'] : [4, 'Limit'];
    case 'team.limits': return [5, 'Stage limits'];
    case 'credit.release': return [6, /cash first/i.test(w) ? 'Cash first' : 'On credit'];
    case 'debt.open': return [7, 'Opening balance'];
    case 'customer.edit': return [8, 'Edited']; case 'customer.merge': return [8, 'Merged'];
    case 'invoice.void': return [9, 'Voided']; case 'order.cancel': return [10, /^kept/i.test(w) ? 'Kept' : 'Cancelled'];
    case 'credit_note.raise': return [11, 'Credit note']; case 'pick.settle': return [12, 'Packed short']; case 'invoice.make': return [13, 'Billed'];
    case 'agent.change': return [14, /declin|not yet/i.test(w) ? 'Not yet' : 'Agreed'];
    case 'stock.writeoff': return [15, 'Written off']; case 'stock.correct': return [16, 'Count taken']; case 'trip.difference': return [17, 'Took the check-in'];
    case 'restock.hold': return [18, /go ahead/i.test(w) ? 'Go ahead' : 'Not yet']; case 'goal.set': return [19, 'Goal'];
    case 'order.move': return [20, 'Moved on']; case 'order.assign': return [20, 'Job given']; case 'team.nudge': return [20, 'Nudged'];
    case 'chat.move': case 'chat.take': return [21, 'Chat moved'];
    case 'day.close': case 'variance.book': return [22, 'Closed']; case 'day.open': return [23, 'Opened again'];
    case 'payment.edit': return /refund/i.test(w) ? [25, 'Refund given'] : [24, 'Corrected'];
    case 'bill.record': return [26, 'Bill recorded']; case 'bill.pay': case 'consign.settle': return [26, 'Bill paid'];
    case 'cash.expense': return [27, 'Money out']; case 'cash.income': return [27, 'Money in']; case 'cash.transfer': return [27, 'Moved'];
    case 'payroll.run': return [28, /rent/i.test(w) ? 'Rent paid' : 'Wages paid']; case 'agent.pay': return [28, 'Bonus paid'];
    case 'loan.edit': return [29, 'Loan']; case 'asset.edit': return [29, 'Asset']; case 'trip.cash': return [30, /gave|given/i.test(w) ? 'Gave' : 'Counted'];
    case 'price.list': return [31, 'New price']; case 'price.confirm': return t.table === 'app_settings' ? [32, 'Prices a day'] : [31, 'New price'];
    case 'product.edit': case 'sourcing.lead': return [33, 'Listed']; case 'supplier.edit': return [34, /merg/i.test(w) ? 'Merged' : 'Edited'];
    case 'counter.sell': return [36, 'Sold at the counter']; case 'promise.record': return [37, 'Promise recorded'];
    default: return [0, w.split(/[:·]/)[0].slice(0, 24) || 'Decided'];
  }
}
/** The names the old lines only point at. */
export interface NameBook { customers: Map<string, string>; products: Map<string, string>; suppliers: Map<string, string>; orders: Map<string, { client: string; customer: string | null }>; login: Map<string, string> }
/** What the old owner_step_in can do: a product's markup, and the shop's settings (0127). */
const oldStep = (l: Row): boolean => (l.task === 'markup.set' && l.ref?.table === 'products' && !!obj(l.before) && Object.keys(l.before).length > 0)
  || (l.ref?.table === 'app_settings' && ['defaultMarkup', 'creditHold', 'orderStageLimits'].includes(l.ref.key) && !!obj(l.before && l.before[l.ref.key]));
export const NEXT = 'This comes with the next update (0203)';
/** Leads first: the money or the thing itself, not what followed from it. */
const LEAD = ['invoice.void', 'order.cancel', 'credit.release', 'day.close', 'markup.set', 'price.approve'];

export function groupLines(rows: Row[], names: NameBook): Act[] {
  const groups = new Map<string, Row[]>(), governed = (l: Row) => l.role === 'owner' || l.role === 'admin';
  rows.filter((l) => !governed(l)).forEach((l) => {
    const r: Row = l.ref || {}, k = l.act_id ? 'act:' + l.act_id : [l.by || l.role, l.at, r.table === 'saved_quotes' ? r.id : r.order || ''].join('|');
    groups.set(k, [...(groups.get(k) || []), l]);
  });
  const answers = new Map(rows.filter((l) => l.steps_in).map((l) => [str(l.steps_in), l]));
  return [...groups.values()].map((ls): Act => {
    const rank = (l: Row) => { const i = LEAD.indexOf(l.task); return i < 0 ? LEAD.length : i; };
    const l = [...ls].sort((x, y) => rank(x) - rank(y))[0], [kind, word] = kindOf(l), at = ms(l.at) || 0, ref = refOf(l.ref || {});
    const order = ref.order != null ? names.orders.get(String(ref.order)) : null, auto = l.role === 'auto' || !l.by;
    const title = (ref.customer && names.customers.get(ref.customer)) || (order && order.client) || (ref.product && names.products.get(ref.product)) || (ref.supplier && names.suppliers.get(ref.supplier)) || str(l.what);
    const before = shapeOf(kind, l.before), after = shapeOf(kind, l.after), shows = [2, 3, 4, 5, 32].includes(kind), now = shows && after ? valueWord(kind, after, before) : null;
    const back = ls.map((x) => answers.get(str(x.id))).find(Boolean), step = oldStep(l), policy = [2, 3, 5, 32].includes(kind) && now;
    return {
      id: str(l.id), at, day: dayOf(at), who: { id: auto ? null : str(l.by), name: auto ? 'By itself' : str(l.by_name) || 'A colleague', role: auto ? 'auto' : str(l.role) }, task: str(l.task), kind, word, title,
      ref: { ...ref, customer: ref.customer || (order ? order.customer : null) }, before, after, was: shows && before ? valueWord(kind, before, after) : null, now, amount: l.amount == null ? null : Math.abs(whole(l.amount)), note: null,
      why: policy ? { code: 'policy', words: kind === 2 ? `New orders use ${now}` : kind === 3 ? 'Every price moves' : kind === 32 ? `${now} prices a day` : now === 'Stage limits' ? 'Stage limits' : `Hold after ${now}` } : null, score: policy ? 50 : 0,
      step: step ? 'set' : 'call', instead: step ? null : isLimit(kind) ? NEXT : 'Call who decided', heard: [], // before 0203 a step-in tells nobody
      answered: back ? { id: str(back.id), at: ms(back.at) || 0, by: str(back.by_name).split(' ')[0] || 'Owner', now: shapeOf(kind, back.after) ? valueWord(kind, shapeOf(kind, back.after) as Json, shapeOf(kind, back.before)) : 'Put back' } : null,
      answers: null, lines: ls.filter((x) => x !== l).map((x) => ({ id: str(x.id), what: str(x.what), amount: x.amount == null ? null : whole(x.amount) })),
    };
  }).sort((x, y) => y.at - x.at);
}

export function daysFrom(acts: Act[], from: Day, to: Day): Log {
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) { const on = decided(acts.filter((a) => a.day === d)); days.push({ day: d, decided: on.length, standsOut: looks(on).length }); }
  return { days, acts: acts.filter((a) => a.day >= from && a.day <= to) };
}
