/*
 * The sample shop as the owner sees it at a time of Sat 17 Oct 2026. The money is Accounts' own demo day, played by its
 * real rules (src/core/accounts/demo/day.ts); the log is acts.ts; the orders, the team and the sales are day.py's.
 */
import { dayUpTo, emptyDay } from '../../accounts/demo/day.ts';
import { firstWord } from '../../names.ts';
import { SUGGESTED_LIMITS } from '../../stuck.ts';
import { addDays, at, dayOf } from '../../time.ts';
import type { Ms, Stage, Tint, UGX } from '../../types.ts';
import { decided, looks } from '../rules.ts';
import type { OwnerBooks, OwnerOrder, Person, PersonRole, RoleTask } from '../types.ts';
import { ACTS, CEMENT, pastDays, TODAY } from './acts.ts';

type P = [string, string, PersonRole, Tint, string, UGX | null, string?];
const TEAM: P[] = [
  ['JM', 'Joseph Mukasa', 'owner', 'me', '0772 000 101', null], ['RN', 'Ruth Nakato', 'manager', 't3', '0772 000 102', 1400000], ['EA', 'Esther Auma', 'accounts', 't4', '0772 000 103', 1000000],
  ['ML', 'Moses Lubega', 'sourcing', 'n', '0772 000 104', 850000], ['SS', 'Ssali', 'delivery', 't4', '0772 000 105', 550000], ['HS', 'Hassan', 'delivery', 't0', '0772 000 106', 550000, 'HS'],
  ['DO', 'Denis Okello', 'buyer', 't4', '0772 000 107', 850000], ['GA', 'Grace Akello', 'sales', 't0', '0772 000 108', 900000], ['BO', 'Brian Ouma', 'sales', 't2', '0772 000 109', 800000],
  ['FN', 'Faith Nambi', 'sales', 't1', '0772 000 110', 800000], ['MK', 'Musa Kiggundu', 'store', 't6', '0772 000 111', 800000], ['JN', 'Joy Namata', 'store', 't5', '0772 000 112', 600000],
];
const people = (): Person[] => TEAM.map(([id, name, role, tint, phone, pay, ini]) => ({ id, userId: id, name, first: firstWord(name), initials: ini || (id === 'SS' ? 'SS' : id), tint, role, phone, pay, per: 'monthly', off: false }));

/** role_tasks as the migrations leave it (docs/decision-rights.md). */
const GRANTS: Record<string, string> = {
  manager: 'agent.change chat.move chat.take credit.release credit.set credit_note.raise customer.edit customer.merge debt.open goal.set invoice.make invoice.void margin.see markup.set order.assign order.cancel order.move payment.receive pick.settle price.approve promise.record restock.hold statement.send stock.correct stock.writeoff team.limits team.nudge trip.difference',
  accounts: 'agent.pay asset.edit bill.pay bill.record cash.expense cash.income cash.transfer consign.settle day.close day.count day.open finance.see invoice.send loan.edit payment.edit payment.receive payroll.run promise.record statement.send trip.cash variance.book',
  sales: 'cancel.ask chat.take counter.sell customer.edit msg.reply order.move payment.receive promise.record quote.make sourcing.ask statement.send',
  buyer: 'buy.restock line.drop line.reprice line.switch price.confirm supplier.confirm trip.collect trip.plan', sourcing: 'price.confirm price.list product.edit sourcing.lead supplier.edit',
  store: 'order.deliver order.load order.pick route.lock stock.count stock.receive stock.report trip.checkin trip.collect', staff: 'order.deliver order.load order.pick',
};
const TASKS: RoleTask[] = Object.entries(GRANTS).flatMap(([role, l]) => l.split(' ').map((task) => ({ role, task })));

/* ---- the orders: [number, customer, stage, minutes in it] at each moment ---- */
type O = [number, string, Stage, number];
const NAMES: Record<string, string> = { kyaligonza: 'Kyaligonza & Sons', kato: 'Kato Construction', nansana: 'Nansana Hardware', lubowa: 'Lubowa Builders', mukono: 'Mukono Roofing', ggaba: 'Ggaba Stores' };
const EARLY: O[] = [[554, 'lubowa', 'checking', 62], [552, 'mukono', 'checking', 20], [553, 'ggaba', 'buying', 130], [556, 'ggaba', 'buying', 75], [550, 'kato', 'packing', 15], [551, 'nansana', 'packing', 25], [549, 'kyaligonza', 'road', 5], [557, 'lubowa', 'road', 12]];
const MORNING: O[] = [[554, 'lubowa', 'checking', 160], [552, 'mukono', 'checking', 118], [555, 'kyaligonza', 'checking', 65], [553, 'ggaba', 'buying', 228], [556, 'ggaba', 'buying', 173], [550, 'kato', 'packing', 113], [551, 'nansana', 'packing', 90], [549, 'kyaligonza', 'road', 103], [557, 'lubowa', 'delivered', 50]];
const EVENING: O[] = [[562, 'mukono', 'checking', 40], [554, 'lubowa', 'buying', 520], [552, 'mukono', 'packing', 95], [553, 'ggaba', 'packing', 70], [560, 'mukono', 'packing', 45], [555, 'kyaligonza', 'road', 150], [549, 'kyaligonza', 'delivered', 540], [550, 'kato', 'delivered', 300], [551, 'nansana', 'delivered', 515], [557, 'lubowa', 'delivered', 615]];
const HOLDER: Partial<Record<Stage, string>> = { checking: 'DO', buying: 'DO', packing: 'MK', road: 'SS' };
/** Each set is right at its own moment (08:02, 09:40, 19:05); a time between shows the last one, its clocks at that time. */
function orders(now: Ms): OwnerOrder[] {
  const [l, t] = now >= at(TODAY, '9:45') ? [EVENING, now] : now >= at(TODAY, '8:50') ? [MORNING, at(TODAY, '9:40')] : [EARLY, at(TODAY, '8:02')];
  return l.map(([id, c, stage, mins]) => ({ id, customerId: 'c-' + c, customer: NAMES[c], stage, stageAt: Math.min(now, t) - mins * 60000, holder: HOLDER[stage] || null, deliveredAt: stage === 'delivered' ? Math.min(now, t) - mins * 60000 : null }));
}

/* ---- sold this month: at 09:40, and what moved it after ---- */
const SOLD: Record<string, UGX> = { GA: 23400000, BO: 16170000, FN: 14910000, counter: 6630000 };
const GOALS: Record<string, UGX> = { GA: 35000000, BO: 30000000, FN: 30000000 };
const MOVED: [string, string, UGX][] = [['9:43', 'BO', -56250], ['11:25', 'counter', 400000], ['14:20', 'GA', -320000], ['17:00', 'GA', 430000]];
function sales(now: Ms): OwnerBooks['sales'] {
  const of = (k: string) => SOLD[k] + MOVED.filter(([t, w]) => w === k && at(TODAY, t) <= now).reduce((s, [, , v]) => s + v, 0);
  const sellers = ['GA', 'BO', 'FN'].map((id) => ({ id, sold: of(id), goal: GOALS[id] })), counter = of('counter');
  return { sold: sellers.reduce((s, x) => s + x.sold, 0) + counter, sellers, counter };
}

const limits = (): OwnerBooks['limits'] => ({ checking: SUGGESTED_LIMITS.draft, buying: SUGGESTED_LIMITS.awaiting_goods, packing: SUGGESTED_LIMITS.preparing, road: SUGGESTED_LIMITS.pending_delivery });
const item = (id: string, name: string, aisle: string, cost: UGX | null = null, unit = '') => ({ id, name, aisle, cost, unit });
const ITEMS = [item(CEMENT.id, CEMENT.name, 'Cement', CEMENT.cost, 'bag'), item('p-g28', 'Iron sheet G28', 'Roofing'), item('p-ridge', 'Ridge cap 3 m', 'Roofing'), item('p-flashing', 'Flashing 2.4 m', 'Roofing'), item('p-y12', 'Y12 rebar 12 m', 'Steel', 43500), item('p-pvc', 'PVC pipe 4 in', 'Pipes'), item('p-plugs', 'Wall plugs', 'Fixings')];
const AISLES = ['Cement', 'Roofing', 'Steel', 'Pipes', 'Fixings'];

export function shopAt(hm: string): { books: OwnerBooks; now: Ms } {
  const { books: money, now } = dayUpTo(hm), acts = ACTS.filter((a) => a.at <= now).sort((x, y) => y.at - x.at || Number(y.id) - Number(x.id)), past = pastDays(addDays(TODAY, -6), TODAY);
  // Musa asked for Nansana's credit from the gate; Ruth gave it at 9:41.
  if (now >= at(TODAY, '9:15')) money.limitAsks.push({ id: 'limit-551', customerId: 'c-nansana', amount: 1500000, days: 14, why: '#0551 · truck at the gate', status: now >= at(TODAY, '9:41') ? 'accepted' : 'sent', at: at(TODAY, '9:15'), by: 'MK', decidedAt: now >= at(TODAY, '9:41') ? at(TODAY, '9:41') : null });
  return {
    now,
    books: structuredClone({
      at: now, shop: { id: money.shop.id, name: 'Mukasa Hardware' }, me: 'JM', money, orders: orders(now), limits: limits(), sales: sales(now),
      log: { days: [...past.days, { day: dayOf(now), decided: decided(acts).length, standsOut: looks(acts).length }], acts: [...acts, ...past.acts] },
      people: people(), tasks: TASKS, off: [],
      numbers: { goals: { '2026-10': 105000000 }, prices: 6, markup: { wholesaleType: 'percent', wholesaleValue: 25, retailType: 'percent', retailValue: 35 }, hold: { days: 21, on: true }, summary: 19, setBy: { goal: 'JM', prices: 'ML', markup: 'RN', hold: 'RN', summary: 'JM' } },
      setup: { shopLegalName: 'Mukasa Hardware', shopAddress: 'Kampala', shopPhone: '0772 000 100', shopTin: '', receiptFooter: 'Thank you. Come again', autoPrintReceipt: false, categories: AISLES.map((name) => ({ name })), mobile: true },
      items: ITEMS, ready: true,
    } satisfies OwnerBooks),
  };
}

/** A new shop: Joseph alone, nothing sold, nothing decided. */
export function emptyShop(): { books: OwnerBooks; now: Ms } {
  const { books: money, now } = emptyDay();
  const day = shopAt('9:40').books, none = { sold: 0, sellers: [], counter: 0 };
  return {
    now,
    books: {
      ...day, at: now, money, orders: [], sales: none, log: { days: [], acts: [] }, people: day.people.filter((p) => p.id === 'JM'), items: [],
      numbers: { goals: {}, prices: 6, markup: null, hold: { days: 21, on: true }, summary: 19, setBy: { goal: null, prices: null, markup: null, hold: null, summary: null } },
      setup: { ...day.setup, shopAddress: '', shopPhone: '', receiptFooter: '', categories: [], mobile: null },
    },
  };
}
