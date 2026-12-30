/*
 * The sample day at a moment: what the server would send then. `moment(day, 'HH:MM')` plays every event up to that
 * time; the other faces of the boards (Not needed, late, Owino's, Katwe's …) are small changes to it (index.ts).
 */
import { addDays, dayOf } from '../../time.ts';
import type { Bill, Payment, Price, SupplierDay } from '../types.ts';
import * as F from './facts.ts';

const { iso, SAT, MON, PAY } = F;
const sum = (l: { amount: number }[]): number => l.reduce((t, x) => t + x.amount, 0);

/** Owed and the months, from the bills, the payments and the goods left: never typed. */
export function settle(d: SupplierDay): SupplierDay {
  const m = d.money, open = m.bills.filter((b) => b.balance > 0);
  const dues = [...open.filter((b) => b.due).map((b) => ({ day: b.due as string, amount: b.balance })), ...(m.left && m.left.due && m.left.day ? [{ day: m.left.day, amount: m.left.due }] : [])].sort((a, b) => a.day.localeCompare(b.day));
  d.owed = {
    total: open.reduce((t, b) => t + b.balance, 0) + (m.left ? m.left.due : 0),
    late: open.filter((b) => b.lateDays > 0).reduce((t, b) => t + b.balance, 0),
    next: dues[0] || null,
  };
  return d;
}

/** A supplier with nothing yet. */
export function blank(name: string, day: string, hm: string): SupplierDay {
  return {
    now: iso(day, hm), today: day, me: { name }, shop: { ...F.SHOP }, team: structuredClone(F.TEAM), owed: { total: 0, late: 0, next: null },
    ask: null, priceAsk: null, itemAsks: [], pickup: null, waiting: [], done: [], notices: [], prices: [],
    money: { bills: [], paid: [], months: [], left: null, commission: [] },
  };
}

function prices(mon: boolean, hm: string, answered: boolean): Price[] {
  const old = F.BILL_DAY, saved = mon && hm >= F.SAVED_AT, said = mon && hm >= F.CHECK_SAID;
  const row = (priceId: number, item: Price['item'], price: number, day: string, out = false): Price => ({ priceId, item: { ...item, unit: item.unit === 'pcs' ? 'pc' : item.unit }, price, day, out });
  const list = [
    row(1, F.G28, F.ASK[0].price, answered ? SAT : old),
    row(2, F.RIDGE, mon ? F.RIDGE_NEW : F.ASK[1].price, mon ? SAT : old),
    ...(mon ? [row(3, F.VALLEY, F.ITEM.price, SAT)] : []),
    row(4, F.FLASH, 18000, F.FRI),
    row(5, F.GUTTER4, 32000, '2026-10-08', true),
    ...F.CHECK.map((c) => row(c.priceId, c.item, c.price, said && c.item !== F.GUTTER24 ? MON : addDays(MON, -c.age))),
    ...F.REST.map(([name, icon, unit, price], i) => row(20 + i, { id: `r${i}`, name, unit, icon }, price, SAT)),
  ];
  const g = list.find((p) => p.item.id === F.GUTTER24.id) as Price, was = g.price;
  if (saved) Object.assign(g, { price: F.GUTTER_NEW, day: MON, saved: { was, at: iso(MON, F.SAVED_AT) } });
  else if (said) g.waiting = { price: F.GUTTER_NEW };
  return list;
}

function money(d: SupplierDay, t: string): void {
  const by = F.ESTHER, total = 70 * 38000, paidNow = t >= iso(PAY, F.PAID_AT) && d.today !== F.LATE;   // the late face: they did not pay
  const bill: Bill = {
    id: 2207, no: '2207', day: F.BILL_DAY, due: PAY, total, balance: paidNow ? 0 : total, lateDays: 0,
    lines: [{ item: F.G28, qty: 70, price: 38000 }], came: { qty: 70, by: F.MUSA },
  };
  const paid: Payment[] = [
    ...(paidNow ? [{ id: 'pay-2207', billId: 2207, billNo: '2207', amount: total, day: PAY, at: iso(PAY, F.PAID_AT), how: 'Bank' as const, txn: F.TXN, by, what: 'Iron sheet G28 · 70' }] : []),
    ...(t >= iso(SAT, F.PICK.gotAt) ? [{ id: 'pay-cash', billId: null, billNo: null, amount: F.PICK.ready * F.PICK.price, day: SAT, at: iso(SAT, F.PICK.gotAt), how: 'Cash' as const, by: F.DENIS, what: `Iron sheet G28 · ${F.PICK.ready}` }] : []),
    { id: 'pay-2191', billId: 2191, billNo: '2191', amount: 1900000, day: '2026-10-03', how: 'Bank', by, what: 'Bill 2191' },
    { id: 'pay-2184', billId: 2184, billNo: '2184', amount: 1140000, day: '2026-09-22', how: 'Mobile', by, what: 'Bill 2184' },
    ...F.EARLIER.map(([no, day, amount, how]): Payment => ({ id: `pay-${no}`, billId: no, billNo: String(no), amount, day, how, by, what: `Bill ${no}` })),
  ];
  d.money = {
    bills: [bill], paid, left: null, commission: [],
    months: [...F.MONTHS.map(([month, amount]) => ({ month, amount })), { month: '2026-10', amount: sum(paid.filter((p) => p.day.startsWith('2026-10'))) }],
  };
}

/** Namanve Sheets' day at that time. */
export function moment(day: string, hm: string): SupplierDay {
  const d = blank(F.ME, day, hm), t = d.now, on = (x: string, from = SAT) => t >= iso(from, x), P = F.PICK, mon = day >= MON;
  d.prices = prices(mon, day > MON ? '23:59' : hm, on(F.ANSWERED));
  money(d, t);
  if (day === SAT) {
    const at = (x: string) => iso(SAT, x), said = F.ASK.map((l) => ({ itemId: l.item.id, have: l.qty, price: l.item === F.RIDGE ? F.RIDGE_NEW : l.price }));
    if (on(F.ASK_AT) && !on(P.off)) d.ask = { ref: 'ask-1', pays: 'cash', by: F.DENIS, at: at(F.ASK_AT), again: false, lines: structuredClone(F.ASK), ...(on(F.ANSWERED) ? { answered: { at: at(F.ANSWERED), canChange: true, lines: said } } : {}) };
    if (on(F.ANSWERED)) d.waiting.push({ kind: 'price', with: F.DENIS, item: F.RIDGE, was: F.ASK[1].price, price: F.RIDGE_NEW, at: at(F.ANSWERED) });
    if (on(F.ITEM.at) && !on(F.ITEM.answered)) d.itemAsks.push({ ref: 'item-1', by: F.MOSES, at: at(F.ITEM.at), item: F.VALLEY, qty: F.ITEM.qty, sizes: [] });
    if (on(F.ITEM.answered)) d.waiting.push({ kind: 'item', with: F.MOSES, item: F.VALLEY, price: F.ITEM.price, at: at(F.ITEM.answered) });
    if (on(P.off)) {
      const cash = P.ready * P.price;
      d.pickup = {
        id: 'pick-1', by: F.DENIS, pays: 'cash', ...(on(P.checked) ? { checkedBy: F.MUSA } : {}),
        steps: { yes: at(F.ANSWERED), coming: at(P.off), ...(on(P.readyAt) ? { ready: at(P.readyAt) } : {}), ...(on(P.gotAt) ? { collected: at(P.gotAt) } : {}), ...(on(P.checked) ? { checkedIn: at(P.checked) } : {}) },
        lines: [{ item: F.G28, asked: P.asked, price: P.price, ...(on(P.readyAt) ? { ready: P.ready } : {}), ...(on(P.gotAt) ? { collected: P.ready } : {}), ...(on(P.checked) ? { checkedIn: P.ready } : {}) }],
        ...(on(P.gotAt) ? { paid: { amount: cash, how: 'Cash' as const, at: at(P.gotAt) } } : {}),
      };
      if (on(P.checked)) d.done.push({ pickupId: 'pick-1', item: F.G28, qty: P.ready, of: P.asked, amount: cash, how: 'Cash' });
    }
  }
  if (day === MON) {
    if (hm >= F.CHECK_AT && hm < F.CHECK_SAID) d.priceAsk = { ref: 'prices-1', by: F.MOSES, at: iso(MON, F.CHECK_AT), overDays: 30, lines: structuredClone(F.CHECK) };
    if (hm >= F.CHECK_SAID && hm < F.SAVED_AT) d.waiting.push({ kind: 'price', with: F.MOSES, item: F.GUTTER24, was: 41000, price: F.GUTTER_NEW, at: iso(MON, F.CHECK_SAID) });
    if (hm >= '08:30') d.notices.push({ kind: 'listed', item: F.VALLEY, price: F.ITEM.price, at: iso(MON, '08:30') });
    if (hm >= F.SAVED_AT) d.notices.push({ kind: 'saved', item: F.GUTTER24, price: F.GUTTER_NEW, at: iso(MON, F.SAVED_AT) });
  }
  const bill = d.money.bills[0];
  if (bill.balance && bill.due && dayOf(Date.parse(t)) > bill.due) bill.lateDays = Math.round((Date.parse(day) - Date.parse(bill.due)) / 864e5);
  return settle(d);
}

/** Katwe Fabricators' app: goods left with Mukasa. */
export function katwe(): SupplierDay {
  const d = blank(F.KATWE, SAT, '15:00');
  d.money.left = { items: [{ item: F.BARROW, since: '2026-09-01', came: 10, sold: 4, price: 95000, countedOn: '2026-10-15', countedBy: F.MUSA }], due: 4 * 95000, day: MON, how: 'Mobile' };
  return settle(d);
}

/** Owino Plumbing's app: a pipe that never came is taken off. */
export function owino(): SupplierDay {
  const d = blank(F.OWINO, SAT, '15:00'), total = 16 * 28000, off = 28000;
  d.money.bills = [{ id: 118, no: '118', day: F.BILL_DAY, due: '2026-10-20', total: total - off, balance: total - off, lateDays: 0, lines: [{ item: F.PIPE, qty: 16, price: 28000 }], takenOff: { amount: off, why: '1 PVC pipe never came' } }];
  return settle(d);
}
