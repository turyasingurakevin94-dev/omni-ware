/*
 * The Buyer's sample shop: Sat 17 Oct 2026, the canvas's shared data
 * (docs/audit/buyer/handover.md, the Buyer canvas's BRIEF). Same people as
 * the Sales demo (src/core/demo/seed/people.ts), Denis signed in.
 *
 *   morning   09:00 · every line to ask (the default)
 *   midday    11:15 · the answers in: Nakawa, Namanve, Owino found, Kiseka not found,
 *             the ridge cap's price up, Ndeeba late · the trip ready to plan
 *   cash      11:32 · the cash ask sent at 11:30, Esther has not given it yet (R1You)
 *   trip      11:45 · the cash given, on the trip, no stop done yet
 *   empty     nothing to buy
 *   in        15:06 · handed in at 14:40; Musa's check-in of Owino differs (PVC pipe 4 in: you 12, the yard 11) (R2Answers B-2)
 *   notfound  11:15 · midday, and #0553 is still in Checking with its rebar not found
 *   carton    11:15 · midday, and #0553 takes 1 box of wall plugs from Owino, who sells only cartons of 200:
 *             the shelf part (199) is Ruth's to decide (R2Answers B-3). &carton=waiting|ok|no: asked at 11:20, Ruth's answer at 11:32
 *   cancelled 12:06 · midday; Brian asked to cancel #0554 and Ruth cancelled it at 12:05: stop buying (R2Answers B-5)
 *   kept      12:06 · the same, but Ruth kept it: back to its stage
 *   noprice   9:00 · #0561 wants a size of black screws that is on nobody's list; Kiseka sells three others (R3NoPrice)
 *   answers   09:21 · midday, and what they said in their own app: Namanve has 40 of our 60 sheets and wants 27,000 for
 *             the ridge cap; Kiseka is out; everyone is in the app but Nakawa (docs/canvas/supplier-shop-side, Buyer)
 *   notright  14:11 · handed in at 14:05, not counted in yet; Namanve says the 56 sheets he typed are not right.
 *             &shut=counted|money: one that can only be left as it was
 *   taken     15:21 · the same, Denis told Ruth why at 15:10, Ruth took Musa's check-in at 15:20
 */
import { at } from '../../time.ts';
import type { Member, Ms } from '../../types.ts';
import { BRIAN, DENIS, ESTHER, FAITH, GRACE, MOSES, MUSA, RUTH, people } from '../../demo/seed/people.ts';
import { cartonOf } from '../rules.ts';
import type { BLine, BOrder, BuyerBooks, Confirm, ListPrice, Supplier } from '../types.ts';

export type BuyerDemoState = 'morning' | 'midday' | 'cash' | 'trip' | 'empty' | 'in' | 'taken' | 'carton' | 'cancelled' | 'kept' | 'noprice' | 'answers' | 'notright' | 'notfound';
export type ShutDemo = 'counted' | 'money' | null;
export type CartonDemo = 'waiting' | 'ok' | 'no' | null;

const DAY = '2026-10-17';
export const tb = (hm: string): Ms => at(DAY, hm);

export const SUP = {
  namanve: 's-namanve', nakawa: 's-nakawa', kiseka: 's-kiseka', owino: 's-owino', katwe: 's-katwe', ndeeba: 's-ndeeba',
} as const;

function team(): Member[] {
  const tint: Record<string, Member['tint']> = { [DENIS]: 'me', [GRACE]: 't0', [BRIAN]: 't3', [FAITH]: 't1' };
  return people().map((m) => ({ ...m, tint: tint[m.id] || m.tint, presence: m.id === DENIS ? 'on' : m.presence }));
}

function suppliers(): Supplier[] {
  const s = (id: string, name: string, place: string, phone: string, whatsapp: boolean, found: number, replyMins: number): Supplier =>
    ({ id, name, place, phone, whatsapp, found, asked: 10, replyMins });
  return [
    s(SUP.namanve, 'Namanve Sheets', 'Namanve', '0772 410 220', true, 9, 12),
    s(SUP.nakawa, 'Nakawa Cement Depot', 'Nakawa', '0772 418 903', false, 8, 20),
    s(SUP.owino, 'Owino Plumbing', 'Owino', '0701 225 640', true, 7, 35),
    s(SUP.kiseka, 'Kiseka Steel', 'Kiseka', '0752 330 118', true, 6, 25),
    s(SUP.katwe, 'Katwe Fabricators', 'Katwe', '0782 554 017', true, 8, 40),
    s(SUP.ndeeba, 'Ndeeba Timber Works', 'Ndeeba', '0703 662 905', true, 5, 60),
  ];
}

function prices(): ListPrice[] {
  const p = (item: string, supplierId: string, price: number, unit: string, hm: string, daysAgo = 0): ListPrice =>
    ({ item, productId: 'p-' + item.toLowerCase().replace(/[^a-z0-9]+/g, '-'), supplierId, price, unit, at: tb(hm) - daysAgo * 86400000 });
  return [
    p('Iron sheet G28', SUP.namanve, 38000, 'sht', '8:00', 1),
    p('Ridge cap 3 m', SUP.namanve, 24000, 'pcs', '8:00', 3),
    p('Cement 50 kg', SUP.nakawa, 34000, 'bag', '8:00', 1),
    p('Y12 rebar 12 m', SUP.kiseka, 42000, 'pcs', '8:00', 2),
    p('Y12 rebar 12 m', SUP.katwe, 41000, 'pcs', '8:00', 34),
    p('Y10 rebar 12 m', SUP.kiseka, 31000, 'pcs', '8:00', 2),
    p('Y16 rebar 12 m', SUP.katwe, 74500, 'pcs', '8:00', 6),
    p('PVC pipe 4 in', SUP.owino, 45000, 'pcs', '8:00', 1),
    p('Timber 2×4', SUP.ndeeba, 9000, 'pcs', '8:00', 4),
  ];
}

function line(idx: number, name: string, qty: number, unit: string, cost: number, sell: number, supplierId: string | null): BLine {
  return {
    idx, key: `L${idx}`, name, productId: 'p-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), qty, unit, cost, sell, supplierId,
    priceWas: null, repricedAt: null, ruthDecides: false, clientWaits: null, removed: null, switchedFrom: null, got: null,
  };
}

function orders(): BOrder[] {
  const o = (id: number, client: string, sellerId: string, hm: string, lines: BLine[], status: BOrder['status'] = 'draft'): BOrder =>
    ({ id, client, customerId: 'c-' + id, sellerId, status, placedAt: tb(hm), lines, confirms: {} });
  return [
    o(550, 'Kato Construction', GRACE, '8:20', [
      line(0, 'Iron sheet G28', 40, 'sht', 38000, 47500, SUP.namanve),
      line(1, 'Cement 50 kg', 20, 'bag', 34000, 42500, SUP.nakawa),
    ]),
    o(551, 'Nansana Hardware', BRIAN, '7:40', [line(0, 'Cement 50 kg', 10, 'bag', 34000, 42500, SUP.nakawa)], 'preparing'),
    o(552, 'Mukono Roofing', FAITH, '8:35', [
      line(0, 'Iron sheet G28', 20, 'sht', 38000, 47500, SUP.namanve),
      line(1, 'Ridge cap 3 m', 10, 'pcs', 24000, 26000, SUP.namanve),
    ]),
    o(553, 'Ggaba Stores', GRACE, '8:50', [
      line(0, 'Y12 rebar 12 m', 30, 'pcs', 42000, 52500, SUP.kiseka),
      line(1, 'PVC pipe 4 in', 12, 'pcs', 45000, 56000, SUP.owino),
    ]),
    o(554, 'Lubowa Builders', BRIAN, '9:10', [line(0, 'Timber 2×4', 50, 'pcs', 9000, 11500, SUP.ndeeba)]),
  ];
}

const asked = (hm: string): Confirm => ({ state: 'asked', askedAt: tb(hm), answeredAt: null, how: 'whatsapp' });
const answer = (c: Confirm, state: Confirm['state'], hm: string): Confirm => ({ ...c, state, answeredAt: tb(hm) });

/** The 11:15 answers (the canvas's Replies and Plan). */
function midday(os: BOrder[]): void {
  const by = (id: number) => os.find((o) => o.id === id) as BOrder;
  const o550 = by(550), o552 = by(552), o553 = by(553), o554 = by(554);
  o550.confirms[SUP.namanve] = answer(asked('9:05'), 'found', '9:31');
  o550.confirms[SUP.nakawa] = { ...answer(asked('9:05'), 'found', '9:25'), how: 'call' };
  o552.confirms[SUP.namanve] = answer(asked('9:05'), 'found', '9:31');
  const cap = o552.lines[1];
  cap.priceWas = 24000; cap.cost = 27000; cap.repricedAt = tb('9:31'); cap.ruthDecides = true;
  o553.confirms[SUP.kiseka] = answer(asked('9:20'), 'notfound', '9:35');
  o553.confirms[SUP.owino] = answer(asked('9:20'), 'found', '9:50');
  o554.confirms[SUP.ndeeba] = asked('10:40');
  // Its pipes go on the trip, so it is past Checking, as the books ask (LINEUP Bu-29).
  o553.status = 'awaiting_goods';
}

/** Every stop done as planned and handed in at 14:40; Musa checked Owino in at 15:05 with one PVC pipe fewer. */
function handedIn(b: BuyerBooks, taken: boolean): void {
  const t = b.trip as NonNullable<BuyerBooks['trip']>;
  t.stops.forEach((s) => {
    s.done = true; s.paid = s.planned; s.doneAt = tb('13:30');
    s.lines.forEach((x) => { const l = b.orders.find((o) => o.id === x.orderId)?.lines.find((y) => y.key === x.key); if (l) l.got = l.qty; });
  });
  t.state = 'in'; t.handedInAt = tb('14:40');
  const owino = t.stops.find((s) => s.supplierId === SUP.owino);
  if (owino) {
    owino.check = {
      tripId: 'TRIP-1017-2', by: MUSA, at: tb('15:05'), lines: [{ orderId: 553, key: 'L1', name: 'PVC pipe 4 in', you: 12, yard: 11, cost: 45000 }],
      note: taken ? { why: 'gave', at: tb('15:10') } : null, taken: taken ? tb('15:20') : null,
    };
  }
}

/** #0553 also takes 1 box of wall plugs at Owino, who sells only cartons of 200 (about 14 months of selling). */
function wallPlugs(os: BOrder[], answer: CartonDemo): Ms {
  const o = os.find((x) => x.id === 553) as BOrder, l = line(2, 'Wall plugs', 1, 'box', 1500, 2000, SUP.owino);
  const ask = answer ? { id: 'rb-1', status: answer === 'waiting' ? 'held' : answer === 'ok' ? 'planned' : 'cancelled', at: tb('11:20'), answeredAt: answer === 'waiting' ? null : tb('11:32') } : null;
  l.carton = cartonOf(1, { units: 200, rate: 1500, forcedPack: true }, ask, { per: 200, unit: 'carton', perMonth: 199 / 14 });
  o.lines.push(l);
  return tb(!answer ? '11:15' : answer === 'waiting' ? '11:21' : '11:33');
}

/** #0561: 20 boxes of a size not on the list, placed with no price; Kiseka Steel's list has three other sizes. */
function noPriceYet(b: BuyerBooks): void {
  const l: BLine = { ...line(0, 'Black screws 6 × 1¼″', 20, 'box', 0, 0, null), productId: 'p-black-screws', variantIdx: 5, priceComing: true };
  b.orders.push({ id: 561, client: 'Ggaba Stores', customerId: 'c-553', sellerId: GRACE, status: 'draft', placedAt: tb('8:55'), lines: [l], confirms: {} });
  const p = (item: string, variantIdx: number, price: number, packQty: number): ListPrice => ({ item, productId: 'p-black-screws', variantIdx, supplierId: SUP.kiseka, price, unit: 'box', packUnit: 'Ctn', packQty, at: tb('8:00') });
  b.prices.push(p('Black screws 8 × ¾″', 14, 11000, 20), p('Black screws 8 × 1½″', 20, 11250, 16), p('Black screws 6 × 1½″', 6, 15400, 12));
}

/** The answers as their app gave them: 40 of the 60 sheets (#0552 waits for its 20), a new price on the ridge cap. */
function answers(b: BuyerBooks): void {
  const by = (id: number) => b.orders.find((o) => o.id === id) as BOrder, said = tb('9:17');
  const o550 = by(550), o552 = by(552), o553 = by(553), [sheets, cap] = o552.lines;
  b.suppliers.forEach((s) => { s.inApp = s.id !== SUP.nakawa; });
  b.prices.push({ item: 'Iron sheet G28', productId: 'p-iron-sheet-g28', supplierId: SUP.katwe, price: 39000, unit: 'sht', at: tb('8:00') - 12 * 86400000 });
  [o550, o552].forEach((o) => { o.confirms[SUP.namanve] = { state: 'found', askedAt: tb('9:05'), answeredAt: said, how: 'app', app: true }; });
  sheets.outOf = { supplierId: SUP.namanve, at: said, have: 0, asked: 20 }; sheets.supplierId = null;
  Object.assign(cap, { cost: 24000, priceWas: null, repricedAt: null, ruthDecides: false, newPrice: 27000 });
  o553.confirms[SUP.kiseka] = { ...o553.confirms[SUP.kiseka], how: 'app', app: true, answeredAt: tb('9:15') };
  o553.confirms[SUP.owino] = { ...o553.confirms[SUP.owino], how: 'app', app: true, answeredAt: tb('9:12') };
  o553.confirms[SUP.kiseka].askedAt = tb('9:05'); o553.confirms[SUP.owino].askedAt = tb('9:05');
  o550.confirms[SUP.nakawa].answeredAt = tb('9:10');
  by(554).confirms[SUP.ndeeba] = { state: 'asked', askedAt: tb('9:12'), answeredAt: null, how: 'app' };
}

/** What each stop's supplier says is ready, before he drives there. */
function ready(b: BuyerBooks): void {
  const say = (sid: string, have: number, asked: number) => {
    const s = b.trip && b.trip.stops.find((x) => x.supplierId === sid);
    if (s) s.ready = { at: tb('11:42'), items: [{ have, asked, lines: s.lines.slice() }] };
  };
  say(SUP.nakawa, 20, 20); say(SUP.namanve, 56, 60);
}

/** Handed in at 14:05 with 56 sheets typed at Namanve; at 14:10 Namanve says that is not right. */
function notRight(b: BuyerBooks, shut: ShutDemo): void {
  const t = b.trip as NonNullable<BuyerBooks['trip']>, l = b.orders.find((o) => o.id === 552)?.lines[0] as BLine;
  t.stops.forEach((s) => { delete s.check; });
  t.handedInAt = tb('14:05'); l.got = 16;
  const line = (orderId: number, got: number, qty: number) => ({ orderId, key: 'L0', name: 'Iron sheet G28', unit: 'sht', got, qty });
  b.questions = [{ id: 71, supplierId: SUP.namanve, why: shut === 'money' ? 'how_much' : 'how_many', at: tb('14:10'), tripId: 'TRIP-1017-3', lines: [line(550, 40, 40), line(552, 16, 20)], shut }];
}

export interface Seeded { books: BuyerBooks; now: Ms }

export function seed(state: BuyerDemoState | null, carton: CartonDemo = null, shut: ShutDemo = null): Seeded {
  const st = state || 'morning';
  const os = st === 'empty' ? orders().filter((o) => o.status !== 'draft') : orders();
  const me = team().find((m) => m.id === DENIS) as Member;
  const books: BuyerBooks = { me, team: team(), orders: os, suppliers: suppliers(), prices: prices(), trip: null, savedAt: 0 };
  let now = tb('9:00');
  if (st === 'noprice') noPriceYet(books);
  const back = st === 'in' || st === 'taken' || st === 'notright';
  if (st === 'answers' || st === 'midday' || st === 'notfound' || st === 'cash' || st === 'trip' || back || st === 'carton') { midday(os); now = tb('11:15'); }
  if (st === 'notfound') (os.find((x) => x.id === 553) as BOrder).status = 'draft';
  if (st === 'answers') { answers(books); now = tb('9:21'); }
  if (st === 'carton') now = wallPlugs(os, carton);
  if (st === 'cancelled' || st === 'kept') {
    midday(os); now = tb('12:06');
    const o = os.find((x) => x.id === 554) as BOrder, said = { by: RUTH, at: tb('12:05') };
    if (st === 'cancelled') { o.status = 'cancelled'; o.cancelled = said; } else o.kept = said;
  }
  if (st === 'cash' || st === 'trip' || back) {
    const given = st !== 'cash';
    now = tb(given ? '11:45' : '11:32');
    books.trip = {
      id: 'trip-1017', state: given ? 'on' : 'cash', handedInAt: null,
      cash: { amount: 3500000, askedAt: tb('11:30'), givenAt: given ? tb('11:45') : null, by: given ? ESTHER : null },
      stops: [
        { supplierId: SUP.nakawa, lines: [{ orderId: 550, key: 'L1' }], planned: 680000, paid: null, done: false, off: false },
        { supplierId: SUP.owino, lines: [{ orderId: 553, key: 'L1' }], planned: 540000, paid: null, done: false, off: false },
        { supplierId: SUP.namanve, lines: [{ orderId: 550, key: 'L0' }, { orderId: 552, key: 'L0' }], planned: 2280000, paid: null, done: false, off: false },
      ],
    };
  }
  if (back && books.trip) { handedIn(books, st === 'taken'); now = tb(st === 'taken' ? '15:21' : '15:06'); }
  if (st === 'trip') ready(books);
  if (st === 'notright') { notRight(books, shut); now = tb('14:11'); }
  books.savedAt = now;
  void MOSES; void MUSA; void RUTH;
  return { books, now };
}
