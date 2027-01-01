/*
 * Database rows → OwnerBooks. The money is Accounts' booksOf, what was sold the shared rule (src/core/supabase/sold.ts);
 * here only the people, the numbers and which job each order is.
 */
import { booksOf as moneyOf, num, str } from '../../accounts/supabase/rows.ts';
import { moveWord } from '../../accounts/ops/bills.ts';
import type { AccountsOrder } from '../../accounts/types.ts';
import { quoteOf } from '../../manager/supabase/lines.ts';
import { billedTotal } from '../../money.ts';
import { firstWord, initials, looksHandle, personName, stageOf, tintFor } from '../../names.ts';
import { SUGGESTED_LIMITS, limitsOf } from '../../stuck.ts';
import type { Row } from '../../supabase/client.ts';
import { itemsOf, priceBookOf, roleName } from '../../supabase/rows.ts';
import { goalRow, soldSince } from '../../supabase/sold.ts';
import { dayOf, monthOf } from '../../time.ts';
import type { Stage, UGX } from '../../types.ts';
import { loginRole } from '../tasks.ts';
import type { Aisle, Markup, NumberKey, Numbers, OwnerBooks, OwnerOrder, PayPer, Person, PersonRole, Sales, Setup } from '../types.ts';
import type { OwnerRaw } from './read.ts';

const PER: PayPer[] = ['monthly', 'weekly', 'daily'];
const STAFF: PersonRole[] = ['sales', 'store', 'buyer', 'delivery', 'manager', 'accounts', 'sourcing', 'worker', 'owner', 'admin'];
/** The membership's role, but for the yard's shared login the staff record says which: a driver or a packer. */
const roleOf = (member: unknown, staff: unknown): PersonRole => {
  const m = str(member), s = str(staff) as PersonRole;
  if (m && m !== 'staff' && STAFF.includes(m as PersonRole)) return m as PersonRole;
  return STAFF.includes(s) ? s : m === 'staff' ? 'worker' : 'delivery';
};

export function peopleOf(raw: OwnerRaw): Person[] {
  const b = raw.base, members = new Map(b.members.map((m) => [str(m.user_id), m]));
  const real = (n: unknown): string | null => (n && !looksHandle(str(n)) ? str(n) : null);
  const person = (id: string, userId: string | null, name: string, role: PersonRole, st: Row): Person => {
    return { id, userId, name, first: firstWord(name), initials: initials(name), tint: userId === b.session.userId ? 'me' : tintFor(name), role, phone: str(st.phone), pay: num(st.pay_rate) || null, per: PER.includes(st.pay_basis as PayPer) ? (st.pay_basis as PayPer) : 'monthly', off: !!st.unavailable };
  };
  const out = b.staff.map((s) => {
    const uid = s.user_id ? str(s.user_id) : null, m = uid ? members.get(uid) : null, role = roleOf(m && m.role, s.role);
    return person(str(s.id), uid, personName([real(m && m.display_name), real(s.name)], roleName(loginRole(role))), role, s);
  });
  b.members.filter((m) => !b.staff.some((s) => str(s.user_id) === str(m.user_id))).forEach((m) => {
    const uid = str(m.user_id), role = roleOf(m.role, null);
    out.push(person('user:' + uid, uid, personName([real(m.display_name), uid === b.session.userId ? real(b.session.name) : null], roleName(str(m.role))), role, {}));
  });
  return out;
}

/** The role whose job a stage is, when nobody is named on the order. */
const STAGE_ROLE: Partial<Record<Stage, PersonRole[]>> = { checking: ['buyer'], buying: ['buyer'], packing: ['store', 'worker'], road: ['delivery'] };
export function holderOf(stage: Stage, named: string | null, people: Person[]): string | null {
  const p = named ? people.find((x) => x.id === named || x.userId === named) : null;
  if (p) return p.id;
  const roles = STAGE_ROLE[stage] || [], first = people.filter((x) => roles.includes(x.role));
  return (first.find((x) => !x.off) || first[0] || { id: null }).id;
}

export function numbersOf(raw: OwnerRaw, people: Person[]): Numbers {
  const p: Row = raw.base.presets, d: Row = p.defaultMarkup || {}, review: Row = p.priceReview || {}, hold: Row = p.creditHold || {}, today = dayOf(raw.base.now);
  const goals: Record<string, UGX> = {};
  // A target runs over its month: the one that covers the 15th of a month is that month's.
  raw.targets.filter((t) => t.body && !t.body.who && t.body.from).forEach((t) => { const m = str(t.body.from).slice(0, 7), g = goalRow(raw.targets, '', m + '-15'); if (g) goals[m] = Math.round(num(g.body.aim)); });
  const g = goalRow(raw.targets, '', today);
  if (g) goals[monthOf(today)] = Math.round(num(g.body.aim));
  const id = (login: unknown): string | null => (people.find((x) => x.userId === str(login)) || { id: null }).id;
  const by = (key: string) => id((raw.settings.find((l) => l.ref && l.ref.table === 'app_settings' && l.ref.key === key) || {}).by), owner = (people.find((x) => x.role === 'owner') || { id: null }).id;
  const setBy: Record<NumberKey, string | null> = { goal: owner, prices: by('priceReview'), markup: by('defaultMarkup'), hold: by('creditHold'), summary: by('digestHour') || owner };
  const markup: Markup | null = num(d.wholesaleValue) > 0 || num(d.retailValue) > 0 ? { wholesaleType: d.wholesaleType === 'fixed' ? 'fixed' : 'percent', wholesaleValue: num(d.wholesaleValue), retailType: d.retailType === 'fixed' ? 'fixed' : 'percent', retailValue: num(d.retailValue) } : null;
  return {
    goals, prices: num(review.perDay) || Math.round(num(review.targetPerPeriod) / 26) || 6, markup,
    hold: { days: num(hold.days) || 21, on: hold.on !== false }, summary: p.digestHour == null ? 19 : num(p.digestHour), setBy,
  };
}

function setupOf(raw: OwnerRaw): Setup {
  const p: Row = raw.base.presets, live = raw.mobile.filter((m) => m.environment === 'production');
  return {
    shopLegalName: str(p.shopLegalName), shopAddress: str(p.shopAddress), shopPhone: str(p.shopPhone), shopTin: str(p.shopTin), receiptFooter: str(p.receiptFooter), autoPrintReceipt: !!p.autoPrintReceipt,
    categories: (Array.isArray(p.categories) ? p.categories : []).map((c: unknown): Aisle => (typeof c === 'string' ? { name: c } : (c as Aisle))).filter((c: Aisle) => c && c.name), mobile: live.length ? live.some((m) => m.enabled) : raw.mobile.length ? 'test' : null,
  };
}

function salesOf(raw: OwnerRaw, people: Person[], orders: Map<number, AccountsOrder>): Sales {
  const today = dayOf(raw.base.now), month = today.slice(0, 8) + '01';
  const each = raw.base.quotes.map(quoteOf).map((q) => ({ q, sold: soldSince(q, () => { const o = orders.get(Number(q.id)); return o ? billedTotal(o) : 0; }, month) })), sum = (l: typeof each) => l.reduce((s, x) => s + x.sold, 0);
  // A salesperson's counter sale is theirs, as in Sales and the Manager (Kevin, 1 Jan 2027, LINEUP Ma-15); "counter" is what no salesperson sold.
  const sellers = people.filter((p) => p.role === 'sales').map((p) => {
    const g = p.userId ? goalRow(raw.targets, p.userId, today) : null;
    return { id: p.id, sold: p.userId ? sum(each.filter((x) => str(x.q.takenBy) === p.userId)) : 0, goal: g ? Math.round(num(g.body.aim)) : null };
  }).sort((x, y) => y.sold - x.sold);
  const sold = sum(each);
  return { sold, sellers, counter: sold - sellers.reduce((s, x) => s + x.sold, 0) };
}

export function booksOf(raw: OwnerRaw): OwnerBooks {
  const b = raw.base, money = moneyOf(b, moveWord), people = peopleOf(raw), byId = new Map(money.orders.map((o) => [o.id, o]));
  const orders = b.quotes.map(quoteOf).filter((q) => !q.qa && !q.voided && !q.cancelledAt && q.status !== 'cancelled' && !(q.counter || q.counterSale)).map((q): OwnerOrder => {
    const o = byId.get(Number(q.id)) as AccountsOrder, stage = o.stage, named = stage === 'packing' ? q.assignedWorkerId : stage === 'road' ? q.assignedDeliveryId : null;
    return { id: o.id, customerId: o.customerId, customer: o.client.name, stage, stageAt: o.stageAt, holder: holderOf(stage, named ? str(named) : null, people), deliveredAt: o.deliveredAt };
  });
  const limits: OwnerBooks['limits'] = {}, own = limitsOf({ stageLimits: (b.presets.orderStageLimits || {}) as typeof SUGGESTED_LIMITS });
  Object.entries(own).forEach(([k, v]) => { if (Number(v) > 0 && k !== 'completed' && k !== 'cancelled') limits[stageOf(k)] = Number(v); });
  const seen = new Set<string>(), me = people.find((p) => p.userId === b.session.userId);
  return {
    at: b.now, shop: { id: b.session.shopId, name: b.session.shopName }, me: me ? me.id : 'user:' + b.session.userId, money, orders, limits, sales: salesOf(raw, people, byId), log: raw.log, people,
    tasks: raw.tasks.map((t) => ({ role: str(t.role), task: str(t.task) })), off: raw.off.map((t) => ({ role: str(t.role), task: str(t.task) })), numbers: numbersOf(raw, people), setup: setupOf(raw),
    items: itemsOf(priceBookOf(b.products, b.prices, [], [], b.presets.defaultMarkup || {}), new Map()).filter((i) => !seen.has(i.id) && !!seen.add(i.id)).map((i) => ({ id: i.id, name: i.name, aisle: i.aisle, cost: i.cost, unit: i.unit })), ready: raw.ready,
  };
}
