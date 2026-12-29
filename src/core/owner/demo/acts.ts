/*
 * The owner's log on the sample day (Sat 17 Oct 2026): docs/canvas/owner-agent/tools/day.py's 33 acts, its ids, times,
 * figures and words, in the contract's shape. The days before it are plain ones, made from the same jobs.
 */
import { orderNo } from '../../names.ts';
import { addDays, at, dayLabel } from '../../time.ts';
import type { Day, UGX } from '../../types.ts';
import type { Act, ActRef, Json, LogDay, Name, WhyCode } from '../types.ts';

export const TODAY: Day = '2026-10-17';
export const CEMENT = { id: 'p-cement', name: 'Cement 50 kg', cost: 34000 };
const N: Record<string, [string, string]> = { RN: ['Ruth Nakato', 'manager'], EA: ['Esther Auma', 'accounts'], ML: ['Moses Lubega', 'sourcing'], GA: ['Grace Akello', 'sales'], FN: ['Faith Nambi', 'sales'], auto: ['By itself', 'auto'] };
const named = (id: string): Name => ({ id, name: N[id][0] });

interface More { order?: number; customer?: string; product?: string; supplier?: string; day?: Day; was?: string; now?: string; amount?: UGX; note?: string; why?: [WhyCode, string, number]; instead?: string; before?: Json; after?: Json; heard?: string[] }
/** One act: with `before`, it can be put back. */
function act(id: string, t: string, who: string, kind: number, task: string, word: string, title: string, m: More, day: Day = TODAY): Act {
  const ref: ActRef = { table: m.product ? 'products' : m.customer ? 'customers' : m.supplier ? 'suppliers' : m.day ? 'cash_days' : null, id: m.product || m.customer || m.supplier || m.day || null, order: m.order ?? null, orderNo: m.order ? orderNo(m.order) : null, customer: m.customer || null, product: m.product || null, supplier: m.supplier || null, day: m.day || null };
  return {
    id, at: at(day, t), day, who: { ...named(who), id: who === 'auto' ? null : who, role: N[who][1] }, task, kind, word, title, ref, before: m.before || null, after: m.after || null, was: m.was || null, now: m.now || null,
    amount: m.amount ?? null, note: m.note || null, why: m.why ? { code: m.why[0], words: m.why[1] } : null, score: m.why ? m.why[2] : 0,
    step: m.before ? 'set' : 'call', instead: m.before ? null : m.instead || null, heard: (m.heard || []).map(named), answered: null, answers: null, lines: [],
  };
}
const cash = { limit: null, terms: null }, percent = (n: number): Json => ({ wholesaleMarkupType: 'percent', wholesaleMarkupValue: n });
const GONE = 'The money is gone', OUT = 'It is out of Checking', AGAIN = 'Esther can correct it again';

export const ACTS: Act[] = [
  act('1', '7:55', 'RN', 1, 'price.approve', 'Price approved', 'Iron sheet G28', { order: 549, product: 'p-g28', customer: 'c-kyaligonza', now: '47,500', amount: 1425000, instead: 'It is on the road' }),
  act('33', '8:20', 'EA', 22, 'day.close', 'Closed', 'Fri 16 Oct', { day: '2026-10-16', now: '3,000 over', amount: 3000, why: ['count', '3,000 over', 30], instead: 'Esther can open it again' }),
  act('2', '8:30', 'auto', 13, 'invoice.make', 'Billed', 'Mukono Roofing', { order: 546, customer: 'c-mukono', amount: 400000, instead: 'Ruth can void it' }),
  act('3', '9:41', 'RN', 6, 'credit.release', 'On credit', 'Nansana Hardware', { order: 551, customer: 'c-nansana', was: 'Cash only', now: '1,500,000', amount: 1240000, why: ['first_credit', 'First credit', 80], before: cash, after: { limit: 1500000, terms: 14 }, heard: ['RN', 'GA'] }),
  act('4', '9:43', 'RN', 11, 'credit_note.raise', 'Credit note', 'Lubowa Builders', { order: 547, customer: 'c-lubowa', amount: 56250, instead: 'A new bill for the goods' }),
  act('5', '9:46', 'RN', 1, 'price.approve', 'Price set', 'Ridge cap 3 m', { order: 552, product: 'p-ridge', customer: 'c-mukono', was: '26,000', now: '33,750', amount: 337500, instead: OUT }),
  act('6', '9:49', 'RN', 15, 'stock.writeoff', 'Written off', CEMENT.name, { product: CEMENT.id, was: '26', now: '23 bags', amount: 102000, note: '3 bags', instead: 'Ask for a fresh count' }),
  act('7', '9:52', 'RN', 1, 'price.approve', 'Price approved', 'Iron sheet G28', { order: 555, product: 'p-g28', customer: 'c-kyaligonza', was: '47,500', now: '46,000', amount: 1380000, instead: OUT }),
  act('8', '9:52', 'EA', 24, 'payment.edit', 'Corrected', 'Lubowa Builders', { customer: 'c-lubowa', was: 'No bill', now: 'Tue 22 Sep', amount: 276000, instead: AGAIN }),
  act('9', '9:52', 'EA', 24, 'payment.edit', 'Corrected', 'Ggaba Stores', { customer: 'c-ggaba', was: 'Thu 1 Oct', now: 'Fri 9 Oct', amount: 600000, instead: AGAIN }),
  act('10', '9:55', 'RN', 10, 'order.cancel', 'Cancelled', 'Ggaba Stores', { order: 556, customer: 'c-ggaba', amount: 430000, instead: 'A new order' }),
  act('11', '9:57', 'RN', 12, 'pick.settle', 'Packed short', 'Kato Construction', { order: 550, customer: 'c-kato', was: '1,900,000', now: '1,710,000', amount: 1710000, instead: 'Ruth can still change it' }),
  act('12', '9:59', 'RN', 18, 'restock.hold', 'Go ahead', 'Wall plugs', { product: 'p-plugs', now: '200 packs', amount: 298500, note: 'a carton', instead: 'Bought already' }),
  act('13', '10:06', 'ML', 31, 'price.confirm', 'New price', 'Y12 rebar 12 m', { product: 'p-y12', supplier: 's-kiseka', was: '42,000', now: '43,500', instead: 'Moses can change it' }),
  act('14', '10:10', 'EA', 27, 'cash.expense', 'Money out', 'Fuel', { amount: 40000, note: 'Cash', instead: 'Esther can correct it' }),
  act('15', '10:15', 'RN', 17, 'trip.difference', 'Took the check-in', 'PVC pipe 4 in', { product: 'p-pvc', supplier: 's-owino', was: '12', now: '11 pieces', amount: 28000, instead: 'Answered once only' }),
  act('16', '10:20', 'EA', 26, 'bill.pay', 'Bill paid', 'Kiseka Steel', { supplier: 's-kiseka', amount: 1240000, note: 'Bank', instead: GONE }),
  act('17', '10:20', 'EA', 26, 'bill.pay', 'Bill paid', 'Nakawa Cement Depot', { supplier: 's-nakawa', amount: 1020000, note: 'Bank', instead: GONE }),
  act('18', '10:20', 'EA', 28, 'agent.pay', 'Bonus paid', 'Peter Sserwadda', { amount: 84000, note: 'Cash', instead: GONE }),
  act('19', '11:20', 'RN', 1, 'price.approve', 'Price approved', CEMENT.name, { product: CEMENT.id, was: '42,500', now: '40,000', amount: 400000, note: 'Counter', instead: 'It is sold' }),
  act('20', '11:25', 'RN', 14, 'agent.change', 'Agreed', CEMENT.name, { order: 560, product: CEMENT.id, customer: 'c-mukono', was: '20', now: '12 bags', amount: 510000, instead: 'Peter was told' }),
  act('21', '11:40', 'RN', 4, 'credit.set', 'Limit', 'Ggaba Stores', { customer: 'c-ggaba', was: '2,000,000', now: '3,000,000', amount: 1000000, before: { limit: 2000000, terms: 14 }, after: { limit: 3000000, terms: 14 }, heard: ['RN', 'FN'] }),
  act('22', '11:45', 'EA', 30, 'trip.cash', 'Gave', 'Denis, for a trip', { amount: 3500000, note: 'Cash', instead: 'It is counted back' }),
  act('23', '12:10', 'EA', 26, 'bill.record', 'Bill recorded', 'Nakawa Cement Depot', { supplier: 's-nakawa', amount: 680000, instead: 'Esther can correct it' }),
  act('24', '13:10', 'RN', 6, 'credit.release', 'On credit', 'Mukono Roofing', { order: 552, customer: 'c-mukono', was: 'Cash only', now: '3,000,000', amount: 1287500, why: ['largest', 'Largest this month', 70], before: cash, after: { limit: 3000000, terms: 30 }, heard: ['RN', 'FN'] }),
  act('25', '14:20', 'RN', 9, 'invoice.void', 'Voided', 'Kato Construction', { order: 545, customer: 'c-kato', amount: 320000, note: 'Entered twice', why: ['money_back', '200,000 refunded', 90], instead: '#0544 still stands' }),
  act('26', '14:46', 'EA', 30, 'trip.cash', 'Counted', 'Denis’s trip', { now: 'Agrees', amount: 182000, note: 'Cash', instead: 'The day is counted on it' }),
  act('27', '15:05', 'EA', 25, 'payment.edit', 'Refund given', 'Kato Construction', { order: 545, customer: 'c-kato', amount: 200000, instead: GONE }),
  act('28', '15:20', 'RN', 2, 'markup.set', 'Markup', CEMENT.name, { product: CEMENT.id, was: '25%', now: '20%', why: ['policy', 'New orders use 20%', 100], before: percent(25), after: percent(20), heard: ['RN'] }),
  act('29', '16:10', 'RN', 1, 'price.approve', 'Given away', 'Wall plugs', { order: 563, product: 'p-plugs', was: '6,000', now: 'Free', amount: 6000, note: '2 packs', why: ['under_cost', 'Under cost', 45], instead: 'Ruth can still change it' }),
  act('30', '16:40', 'EA', 27, 'cash.transfer', 'Moved', 'Cash to Bank', { amount: 800000, instead: 'Esther can move it back' }),
  act('31', '17:00', 'auto', 13, 'invoice.make', 'Billed', 'Kato Construction', { order: 548, customer: 'c-kato', amount: 430000, instead: 'Ruth can void it' }),
  act('32', '18:12', 'EA', 22, 'day.close', 'Closed', 'Sat 17 Oct', { day: TODAY, now: '5,000 short', amount: 5000, why: ['count', '5,000 short', 50], instead: 'Esther can open it again' }),
];

/** Decided and standing out on the days of the board's strip; any other working day gets a plain figure of its own. */
const WEEK: Record<Day, [number, number]> = { '2026-10-12': [23, 0], '2026-10-13': [18, 1], '2026-10-14': [20, 0], '2026-10-15': [16, 0], '2026-10-16': [26, 1] };
const PLAIN = ['13', '14', '15', '16', '17', '18', '22', '23', '30'].map((id) => ACTS.find((a) => a.id === id) as Act);
const sunday = (d: Day): boolean => new Date(d + 'T00:00:00Z').getUTCDay() === 0;

/** A day before the sample one: every line as usual, but one on a day that has one standing out. */
export function pastDay(day: Day): { day: LogDay; acts: Act[] } {
  const [n, out] = WEEK[day] || (sunday(day) ? [0, 0] : [12 + (Number(day.slice(8)) * 7) % 13, 0]);
  const acts = Array.from({ length: n }, (_, i): Act => {
    const p = PLAIN[(i + Number(day.slice(8))) % PLAIN.length], t = 485 + i * 21;
    if (out && i === n - 1) return act(`${day}:${i}`, '18:10', 'EA', 22, 'day.close', 'Closed', dayLabel(day), { day, now: '2,000 short', amount: 2000, why: ['count', '2,000 short', 50], instead: 'Esther can open it again' }, day);
    return { ...p, id: `${day}:${i}`, day, at: at(day, `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`) };
  });
  return { day: { day, decided: n, standsOut: out }, acts: acts.reverse() };
}
export const pastDays = (from: Day, to: Day): { days: LogDay[]; acts: Act[] } => {
  const all = [];
  for (let d = from; d <= to && d < TODAY; d = addDays(d, 1)) all.push(pastDay(d));
  return { days: all.map((x) => x.day), acts: all.reverse().flatMap((x) => x.acts) };
};
