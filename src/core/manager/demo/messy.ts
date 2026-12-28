/*
 * &state=messy: the sample day made as untidy as the live shop was on 28 Dec 2026, so what a tidy day
 * hides is seen (and tested) before it ships: orders late by months, a price ask on an item with no
 * markup, no goals, no shop markup, markups that are amounts, one salesperson, an old-book customer with
 * no phone and nobody selling to them, a balance that does not add up, and logins nobody has named.
 */
import type { ManagerBooks, MItem } from '../types.ts';

const DAY = 864e5;

export function messy(b: ManagerBooks): ManagerBooks {
  b.shop.goal = 0; b.shop.counterGoal = 0; b.shop.counterSold = 0; b.shop.defaultMarkup = 0;
  b.team.forEach((p) => { p.goal = null; p.goalNoteId = null; p.sold = 0; });
  b.team = b.team.filter((p) => p.id !== 'brian' && p.id !== 'faith');
  b.orders.forEach((o) => { if (o.sellerId === 'brian' || o.sellerId === 'faith') o.sellerId = 'grace'; });
  b.asks.forEach((a) => { if (a.askerId === 'brian' || a.askerId === 'faith') a.askerId = 'grace'; });
  for (let i = 1; i <= 17; i++) {
    b.team.push({ id: `blank-${i}`, userId: `u-blank-${i}`, name: 'A colleague', initials: 'AC', tint: 't4', role: 'store', off: false, goal: null, goalNoteId: null, sold: 0, holds: '' });
  }
  b.team.push({ ...b.team.find((p) => p.id === 'musa')!, id: 'musa2', userId: 'u-musa2', name: 'Musa Waiswa', initials: 'MW', holds: '' });
  b.orders.forEach((o) => { if (o.stage !== 'completed' && o.stage !== 'cancelled') { o.stageAt -= 139 * DAY; o.createdAt -= 139 * DAY; } });
  b.asks.forEach((a) => { a.at -= 47 * DAY; });
  // The price ask: the cost went up, nothing sets a price (no markup on the item, none for the shop, none typed).
  b.asks.forEach((a) => {
    if (a.kind !== 'price') return;
    const o = b.orders.find((x) => x.id === a.orderId), l = o && o.lines[a.idx];
    if (l && a.mode === 'up') { l.name = 'Edging Lipping — 1'; l.cost = 41_000; a.costWas = 40_000; l.price = null; l.shopPrice = null; l.markup = null; }
  });
  const it = (id: string, name: string, cost: number, x: Partial<MItem> = {}): MItem => ({ id, name, unit: 'pcs', cost, markup: null, one: null, ...x });
  b.items = [
    it('m1', 'ABB Brush', 12_000),
    it('m2', 'ABC Black Screws', 11_000, { fixed: { amount: 20_000, per: 36, unit: 'Ctn' }, one: 11_556 }),
    it('m3', 'Aluminium Channels', 500_000, { fixed: { amount: 50_000, per: 0, unit: 'pcs' }, one: 550_000 }),
    it('m4', 'BAHCO SandFlex', 2_200, { one: 2_500 }),
    it('m5', 'Bed Bracket', 980, { markup: 0.3, one: 1_274 }),
  ];
  const c = b.customers.find((x) => x.id === 'kyaligonza');
  if (c) { c.name = 'Dad'; c.initials = 'DA'; c.phone = ''; c.sellers = []; c.promises = []; c.owes = 1_436_000; c.bills = [{ orderId: 0, day: '2026-04-20', left: 1_436_000 }]; }
  const g = b.customers.find((x) => x.id === 'ggaba');
  if (g) { g.owes = 1_410_000; g.bills = [{ orderId: 531, day: '2026-06-01', left: 1_615_000 }]; }
  return b;
}
