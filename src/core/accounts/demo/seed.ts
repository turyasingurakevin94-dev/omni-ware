/*
 * The sample shop as it stood on Sat 17 Oct 2026 at 08:00, before the day's first line: the books behind
 * docs/canvas/accounts-agent/tools/day.py and docs/canvas-cast.md. day.ts plays the day on it.
 */
import { firstWord, initials } from '../../names.ts';
import { at, dayOf } from '../../time.ts';
import type { Customer, Day, DebtEntry, Line, Member, Role, Tint, UGX } from '../../types.ts';
import type { AccountsBooks, AccountsOrder, BookLine, Split, SupplierBill } from '../types.ts';
import { balances } from '../ops/shared.ts';

export const TODAY: Day = '2026-10-17';
export const FRI: Day = '2026-10-16';
const PIC = { presence: null, presenceSince: null, inChat: null, typingIn: null } as const;
const who = (id: string, name: string, role: Role, tint: Tint): Member => ({ id, name, initials: initials(name), role, tint, ...PIC });

export const TEAM: Member[] = [
  who('EA', 'Esther Auma', 'accounts', 'me'), who('RN', 'Ruth Nakato', 'manager', 't5'), who('JM', 'Joseph Mukasa', 'owner', 'n'),
  who('GA', 'Grace Akello', 'sales', 't0'), who('BO', 'Brian Ouma', 'sales', 't2'), who('FN', 'Faith Nambi', 'sales', 't1'),
  who('DO', 'Denis Okello', 'buyer', 'n'), who('ML', 'Moses Lubega', 'sourcing', 'n'), who('MK', 'Musa Kiggundu', 'store', 't3'), who('JN', 'Joy Namata', 'store', 't4'),
  who('SS', 'Ssali', 'driver', 'n'), who('HS', 'Hassan', 'driver', 't0'),
];

const customer = (id: string, name: string, tint: Tint, phone: string, more: Partial<Customer> = {}): Customer => ({
  id, name, initials: initials(name.replace('& ', '')), tint, phone, phone2: '', place: '', kind: 'contractor', address: '', owes: 0, creditLimit: null, termsDays: 14, everyDays: null, usual: [], debtLog: [], qa: false, ...more,
});

let lineId = 0;
const goods = (name: string, price: UGX, qty = 1, unit = ''): Line => ({
  lineId: (lineId += 1), itemId: 'item-' + lineId, variantIdx: null, name, unit, packUnit: '', packQty: 0, qty, price, cost: null, shopPrice: price, from: 'shelf', supplierId: '',
  priceBy: null, priceNote: null, priceReview: null, priceToldAt: null, state: null, stateAt: null,
});

/** An order; billed on `day` unless `billed` is false. */
const order = (id: number, c: Customer | null, day: Day, by: string, lines: Line[], more: Partial<AccountsOrder> = {}): AccountsOrder => {
  const t = at(day, '9:00');
  return {
    id, customerId: c ? c.id : null, client: { name: c ? c.name : 'Walk-in', phone: c ? c.phone : '' }, placedAt: t, placedBy: by, stage: 'delivered', stageAt: t, stageLog: [], holderId: null, lines,
    charges: [], credit: { pct: 0, days: 14 }, discount: 0, payments: [], paid: 0, invoiced: true, invoicedAt: t, voided: false, voidedAt: null, voidedBy: null, cancelled: false, counter: false,
    deliverTo: null, deliveredAt: t, deliveredPhoto: null, toldTotal: null, chatId: null, qa: false, ...more,
  };
};

const split = (cash: UGX, momo: UGX, bank: UGX): Split => ({ cash, momo, bank });
export const THU_COUNT = split(1420000, 1210000, 9660000);

export function seed(): AccountsBooks {
  lineId = 0;
  const KS = customer('c-kyaligonza', 'Kyaligonza & Sons', 't1', '0772 481 903', { place: 'Kisaasi', kind: 'reseller' });
  const GS = customer('c-ggaba', 'Ggaba Stores', 't2', '0701 337 512', { place: 'Ggaba', kind: 'reseller', creditLimit: 2000000 });
  const MR = customer('c-mukono', 'Mukono Roofing', 't3', '0752 614 208', { place: 'Mukono' });
  const KC = customer('c-kato', 'Kato Construction', 't0', '0772 418 220', { place: 'Ntinda' });
  const LB = customer('c-lubowa', 'Lubowa Builders', 't4', '0782 905 417', { place: 'Lubowa' });
  const customers = [KS, GS, MR, KC, LB];

  const orders = [
    order(481, KS, '2026-09-09', 'GA', [goods('Iron sheet G28 · 3m', 1850000)]), order(487, KS, '2026-09-14', 'GA', [goods('Y12 rebar', 860000)]),
    order(519, GS, '2026-10-01', 'FN', [goods('Cement · Hima 50kg', 1325000)]), order(533, GS, '2026-10-09', 'FN', [goods('Cement · Hima 50kg', 600000)]),
    order(525, MR, '2026-10-05', 'GA', [goods('Iron sheet G28 · 3m', 814000)]), order(546, MR, TODAY, 'GA', [goods('Ridge cap', 400000)], { invoicedAt: at(TODAY, '7:50') }),
    order(526, KC, '2026-10-05', 'GA', [goods('Y12 rebar', 1200000)]), order(539, KC, '2026-10-13', 'GA', [goods('Binding wire', 438000)]),
    order(544, KC, FRI, 'GA', [goods('Wheelbarrow', 320000)]), order(545, KC, FRI, 'GA', [goods('Wheelbarrow', 320000)]),
    order(504, LB, '2026-09-22', 'BO', [goods('Timber 4 × 2', 276000)]), order(547, LB, '2026-10-06', 'BO', [goods('Timber 4 × 2', 386000)]),
    // Not billed yet: Kato's bills itself at 17:00, Ggaba's waits on the limit, Mukono's is Peter's to pay.
    order(548, KC, FRI, 'GA', [goods('Cement · Hima 50kg', 430000)], { invoiced: false, invoicedAt: null, deliveredAt: at(FRI, '17:00') }),
    order(553, GS, TODAY, 'FN', [goods('PVC pipe 4″', 775000)], { invoiced: false, invoicedAt: null, stage: 'checking', deliveredAt: null }),
    order(560, MR, TODAY, 'GA', [goods('Roof nails', 210000)], { invoiced: false, invoicedAt: null, credit: null, deliveredAt: null, stage: 'packing', agentId: 'ag-peter' }),
  ];

  const debt: DebtEntry[][] = [KS, GS, MR, KC, LB].map((c) => orders.filter((o) => o.customerId === c.id && o.invoiced).map((o, i): DebtEntry => ({
    id: o.id * 10 + i, day: dayOf(o.invoicedAt || o.placedAt), type: 'charge', amount: o.lines.reduce((s, l) => s + (l.price || 0) * l.qty, 0), orderId: o.id, paymentId: null, note: '',
  })));
  customers.forEach((c, i) => { c.debtLog = debt[i]; });
  GS.debtLog.unshift({ id: 1, day: '2026-10-01', type: 'charge', amount: 290000, orderId: null, paymentId: null, note: 'Opening balance' });
  // Kyaligonza paid 400,000 on Mon 21 Sep, as promised, onto the bill of Wed 9 Sep.
  KS.debtLog.push({ id: 2, day: '2026-09-21', type: 'payment', amount: 400000, orderId: 481, paymentId: 900, note: '' });
  Object.assign(orders[0], { paid: 400000, payments: [{ id: 1, day: '2026-09-21', amount: 400000, method: 'cash', paymentId: 900 }] });
  // Kato paid 200,000 on #0545 on Friday.
  KC.debtLog.push({ id: 3, day: FRI, type: 'payment', amount: 200000, orderId: 545, paymentId: 1002, note: '' });
  Object.assign(orders.find((o) => o.id === 545) as AccountsOrder, { paid: 200000, payments: [{ id: 2, day: FRI, amount: 200000, method: 'cash', paymentId: 1002 }] });

  const fri = (id: number, hm: string, account: BookLine['account'], amount: UGX, kind: BookLine['kind'], name: string, more: Partial<BookLine> = {}): BookLine => ({
    id, day: FRI, at: at(FRI, hm), account, amount, kind, who: name, customerId: null, supplierId: null, orderId: null, by: 'EA', note: '', ref: '', moveId: null, tripId: null, category: name, count: 1, ...more,
  });

  const S = (id: string, name: string, termsDays: number | null, sells: string) => ({ id, name, initials: initials(name), phone: '', termsDays, sells });
  const suppliers = [
    S('s-kiseka', 'Kiseka Steel', 14, 'Steel'), S('s-nakawa', 'Nakawa Cement Depot', 14, 'Cement'), S('s-katwe', 'Katwe Fabricators', null, 'Wheelbarrows'),
    S('s-owino', 'Owino Plumbing', 14, 'Pipes'), S('s-namanve', 'Namanve Sheets', 14, 'Iron sheets'),
  ];
  const bill = (id: string, supplierId: string, number: string, day: Day, due: Day, name: string, unit: string, qty: number, total: UGX): SupplierBill => ({
    id, supplierId, supplier: (suppliers.find((s) => s.id === supplierId) as { name: string }).name, number, day, due, lines: [{ productId: null, name, unit, qty, price: total / qty }], total, paid: 0, payments: [],
    deliveryId: null, owesUs: false, orderId: null, recordedAt: at(day, '15:00'), recordedBy: 'EA',
  });

  const wage = (personId: string, base: UGX) => {
    const m = TEAM.find((x) => x.id === personId) as Member;
    return { personId, name: firstWord(m.name), initials: m.initials, tint: m.tint, month: '2026-10', due: '2026-10-31', base, off: [], paid: 0, paidAt: null, fixed: null };
  };
  const closed = (day: Day, hm: string, counted: Split) => ({ day, opening: null, counted, out: 0, closedAt: at(day, hm), closedBy: 'EA' });

  const b: AccountsBooks = {
    at: at(TODAY, '8:00'), shop: { id: 'shop-mukasa', name: 'Mukasa Hardware' },
    settings: { creditPct: 3, holdDays: 21, chaseAfterDays: 7, services: [], shopPhone: '', shopAddress: '' },
    me: TEAM[0], members: TEAM, customers, orders, paymentAsks: [], billAsks: [], limitAsks: [],
    promises: [
      { id: 1, customerId: KS.id, on: '2026-09-21', madeOn: '2026-09-15', amount: 400000 }, { id: 2, customerId: KS.id, on: '2026-10-02', madeOn: '2026-09-25', amount: 1000000 },
      { id: 3, customerId: KS.id, on: '2026-10-09', madeOn: '2026-10-03', amount: 1000000 }, { id: 4, customerId: LB.id, on: '2026-10-19', madeOn: '2026-10-14', amount: null },
    ],
    lines: [
      fri(1001, '10:30', 'cash', 690000, 'sale', 'Counter sales', { by: 'GA', category: 'Sales Revenue', count: 11 }),
      fri(1002, '11:10', 'cash', 200000, 'cust', 'Kato Construction', { customerId: KC.id, orderId: 545, by: 'GA', category: 'Invoice Payment' }),
      fri(1003, '12:05', 'cash', -45000, 'cost', 'Fuel', { note: 'Ssali’s truck' }), fri(1004, '14:20', 'cash', -118000, 'cost', 'Loaders', { category: 'Casual Labour' }),
      fri(1005, '15:00', 'momo', 630000, 'sale', 'Counter sales', { by: 'BO', category: 'Sales Revenue', count: 7 }),
      fri(1006, '16:15', 'bank', -400000, 'bill', 'Owino Plumbing', { supplierId: 's-owino', category: 'Stock Purchase', note: 'bill 109' }),
    ],
    // Mon to Thu are closed; Friday was left open and is counted this morning (day.ts, 08:03).
    days: [closed('2026-10-12', '18:05', THU_COUNT), closed('2026-10-13', '18:11', THU_COUNT), closed('2026-10-14', '18:02', THU_COUNT), closed('2026-10-15', '18:09', THU_COUNT)],
    refunds: [], trips: [], suppliers,
    bills: [
      bill('b-4471', 's-kiseka', '4471', '2026-09-30', '2026-10-14', 'Y12 rebar', 'length', 40, 1240000), bill('b-0932', 's-nakawa', '0932', '2026-10-03', TODAY, 'Cement 50 kg', 'bag', 30, 1020000),
      bill('b-118', 's-owino', '118', '2026-10-06', '2026-10-20', 'PVC pipe', 'length', 16, 448000), bill('b-2207', 's-namanve', '2207', '2026-10-10', '2026-10-24', 'Iron sheet G28', 'sheet', 70, 2660000),
    ],
    deliveries: [],
    consigned: [{ supplierId: 's-katwe', supplier: 'Katwe Fabricators', owed: 380000, due: '2026-10-19', lines: [{ productId: null, name: 'Wheelbarrow', qty: 4, unit: 'pc', price: 95000 }] }],
    wages: [wage('RN', 1400000), wage('EA', 1000000), wage('GA', 900000), wage('DO', 850000), wage('ML', 850000), wage('BO', 800000), wage('FN', 800000), wage('MK', 800000), wage('JN', 600000), wage('SS', 550000), wage('HS', 550000)],
    rents: [{ id: 'rent-shop', landlord: 'Mr Kasozi', place: 'The shop', month: '2026-10', due: '2026-10-20', amount: 1200000, paid: 0 }],
    loans: [{ id: 'loan-centenary', lender: 'Centenary Bank', months: 12, ratePct: 20, startedOn: '2026-09-28', left: 7500000, next: { day: '2026-10-28', amount: 687500 } }],
    assets: [{ id: 'asset-truck', name: 'Ssali’s truck', cost: 28000000, boughtOn: '2024-03-04', years: 10, soldOn: null }, { id: 'asset-barrow', name: 'Wheelbarrow', cost: 95000, boughtOn: '2025-06-12', years: 5, soldOn: null }],
    agents: [{ id: 'ag-peter', name: 'Peter Sserwadda', initials: 'PS', tint: 't4', phone: '' }, { id: 'ag-aisha', name: 'Aisha Namutebi', initials: 'AN', tint: 't3', phone: '' }],
    bonuses: [{ id: 'bonus-peter-09', agentId: 'ag-peter', month: '2026-09', amount: 84000, askedAt: at(FRI, '17:40'), paidAt: null }],
    // Every older bill went out the day it was made; Kyaligonza and Ggaba had no statement this month.
    sent: [
      ...orders.filter((o) => o.invoiced && o.id !== 546).map((o) => ({ kind: 'bill' as const, id: String(o.id), at: (o.invoicedAt as number) + 36e5, by: 'EA' })),
      ...[MR, KC, LB].map((c) => ({ kind: 'statement' as const, id: c.id, at: at('2026-10-10', '10:00'), by: 'EA' })),
    ],
    questions: [],
    keyed: true,
  };
  balances(b, b.at);
  return b;
}

/** A new shop: the team is there, nothing is booked (`&state=empty`). */
export function emptyShop(): AccountsBooks {
  const b = seed();
  return {
    ...b, customers: [], orders: [], promises: [], lines: [], suppliers: [], bills: [], consigned: [], wages: [], rents: [], loans: [], assets: [], agents: [], bonuses: [], sent: [], days: [],
  };
}
