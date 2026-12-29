/*
 * The supplier's own app in the demo: what Save, Keep old, List and Invite do to the sample shop, as 0199 does,
 * and the Monday they are shown on (docs/canvas/supplier-shop-side/ Sourcing board).
 */
import { dataError } from '../../datasource.ts';
import { at, dayOf } from '../../time.ts';
import { offerAsk } from '../said.ts';
import type { AppLink, ListForm } from '../source.ts';
import type { Said, SourcingBooks, SupplierApp } from '../types.ts';
import * as O from './ops.ts';
import { ASK, SUP } from './seed.ts';

export function decidePrice(b: O.B, t: number, ids: string[], yes: boolean): void {
  ids.forEach((id) => {
    const x = b.said.find((y) => y.id === id);
    if (!x) throw dataError('refused', 'Someone answered it already', 'done');
    if (yes && x.sizes) throw dataError('refused', 'It comes in sizes: add its price on the list, then answer.', '22023');
    const r = b.prices.find((p) => p.id === x.priceId);
    if (yes && r) {
      if (x.price && x.from == null) r.cost = x.price;
      Object.assign(r, { day: dayOf(t), source: 'confirmed', bySupplier: false, confirmedBy: { by: b.me.id, name: b.me.name, phone: false } });
    }
    b.said = b.said.filter((y) => y !== x);
  });
}

export function listOffer(b: O.B, t: number, id: string, f: ListForm): void {
  const x = b.said.find((y) => y.id === id);
  if (!x) throw dataError('refused', 'Someone answered it already', 'done');
  const a = offerAsk(b, x);
  a.productId = b.items.find((p) => p.name.trim().toLowerCase() === f.name.trim().toLowerCase())?.id || null;
  b.asks.push(a);
  O.list(b, t, a.id, f);
  b.said = b.said.filter((y) => y !== x);
}

export function appLink(b: O.B, t: number, sid: string, shop: string): AppLink {
  const s = b.suppliers.find((x) => x.id === sid);
  if (!s) throw dataError('missing', 'That supplier is not on file.');
  if (!s.phone) throw dataError('refused', `${s.name} has no phone number on file. Add it first.`, '22023');
  const until = t + 7 * 86400000;
  b.apps = { ...b.apps, [sid]: { stopped: false, pushes: false, joinedAt: null, ...(b.apps && b.apps[sid]), invitedUntil: until, pinAskedAt: null } };
  return { code: 'demo-link-opens-nothing', phone: s.phone, name: s.name, shop, expiresAt: until };
}

const MONDAY = '2026-10-19';
const app = (x: Partial<SupplierApp>): SupplierApp => ({ stopped: false, pushes: false, joinedAt: null, invitedUntil: null, pinAskedAt: null, ...x });

/**
 * Monday 09:23, two days on: Namanve, in the app, says two prices are the same, one is new, and offers an item.
 * Nakawa has joined on a phone that takes no pushes, Kiseka asks for a new PIN, Katwe has a link not opened yet, Owino is
 * asked in the app, and Ndeeba is not in it.
 */
export function monday(b: SourcingBooks, hm = '9:23'): number {
  const t = (x: string) => at(MONDAY, x), now = t(hm);
  O.ask(b, b.savedAt, SUP.namanve, [ASK.valley]);
  b.pricesAsked = {};
  const theirs = b.prices.filter((r) => r.supplierId === SUP.namanve);
  theirs.filter((r) => r.inDemand).forEach((r) => Object.assign(r, { day: MONDAY, source: 'confirmed', bySupplier: true, confirmedBy: null }));
  const gutter = { id: 'pr-valley', productId: 'p-valley-gutter-2-4-m', item: 'Valley gutter 2.4 m', supplierId: SUP.namanve, cost: 41000, unit: 'pc', day: '2026-10-06', source: 'manual', inDemand: true };
  b.items.push({ id: gutter.productId, name: gutter.item, aisle: 'Roofing', stock: 12 });
  b.prices.push(gutter);
  const said = (x: Partial<Said>): Said => ({ id: '1', supplierId: SUP.namanve, kind: 'price', priceId: null, item: '', unit: 'pc', was: null, price: null, from: null, steps: [], sizes: false, at: now, ...x });
  b.said = [
    said({ id: '71', priceId: gutter.id, item: gutter.item, was: 41000, price: 43000, at: t('9:23') }),
    said({ id: '72', kind: 'new', item: 'Flashing 3 m', price: 21000, at: t('9:23') }),
  ];
  b.apps = {
    [SUP.namanve]: app({ pushes: true, joinedAt: at('2026-10-12', '10:05') }), [SUP.nakawa]: app({ joinedAt: at('2026-10-14', '9:00') }),
    [SUP.kiseka]: app({ joinedAt: at('2026-10-13', '9:00'), pinAskedAt: t('8:50') }), [SUP.katwe]: app({ invitedUntil: at('2026-10-24', '9:00') }),
    [SUP.owino]: app({ pushes: true, joinedAt: at('2026-10-15', '9:00') }),
  };
  b.savedAt = now;
  return now;
}
