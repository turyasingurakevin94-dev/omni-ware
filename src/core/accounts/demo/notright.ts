/*
 * &state=notright: 15:01, and Namanve says bill 2207 is not right (docs/canvas/supplier-shop-side, Accounts).
 * &ask= draws the rest: price · pay_day · lines (two on the bill) · order (it follows #0550) · payment · left.
 */
import { at } from '../../time.ts';
import type { AccountsBooks, SupplierBill, SupplierQuestion } from '../types.ts';
import { TODAY } from './seed.ts';

export const NOT_RIGHT = '15:01';

export function askNotRight(b: AccountsBooks, ask: string | null): void {
  const x = b.bills.find((y) => y.id === 'b-2207') as SupplierBill, s = b.suppliers.find((y) => y.id === x.supplierId);
  if (s) s.phone = '0772 205 118';
  const q: SupplierQuestion = { id: 1, supplierId: x.supplierId, about: 'bill', ref: x.id, why: 'how_many', label: `Bill ${x.number}`, was: x.total, at: at(TODAY, NOT_RIGHT), status: 'open', answeredAt: null, answeredBy: null };
  if (ask === 'price' || ask === 'pay_day') q.why = ask;
  if (ask === 'order') x.orderId = 550;
  if (ask === 'lines') { x.lines = [{ ...x.lines[0], qty: 60 }, { productId: null, name: 'Ridge cap', unit: 'pc', qty: 20, price: 19000 }]; }
  if (ask === 'payment') Object.assign(q, { about: 'payment', ref: 'pay-1', why: 'not_in_bank', label: 'Paid', was: 400000 });
  if (ask === 'left') Object.assign(q, { about: 'left', ref: 'left', why: 'sold', label: 'Goods left with us', was: 380000 });
  b.questions.push(q);
}
