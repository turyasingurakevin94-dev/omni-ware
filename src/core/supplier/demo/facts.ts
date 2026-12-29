/*
 * The canvas's sample day as data: docs/canvas/supplier-agent/tools/day.py (and today.py, prices.py, money.py for the
 * times), the same names and figures. test/supplier-core.test.js reads day.py and holds this to it. No total is typed
 * here: rules.ts and day.ts add them up.
 */
import { at } from '../../time.ts';
import type { AskLine, Item, SupplierDay, Who } from '../types.ts';

export const SHOP = { name: 'Mukasa Hardware', phone: '+256 7•• ••• •00' };
export const DENIS: Who = { name: 'Denis', job: 'Buyer' }, MOSES: Who = { name: 'Moses', job: 'Sourcing' }, ESTHER: Who = { name: 'Esther', job: 'Accounts' }, MUSA: Who = { name: 'Musa', job: 'Store' };
export const TEAM: SupplierDay['team'] = { Buyer: DENIS, Sourcing: MOSES, Accounts: ESTHER };
export const ME = 'Namanve Sheets', KATWE = 'Katwe Fabricators', OWINO = 'Owino Plumbing';
export const PHONE_MASKED = '+256 7•• ••• •18';

export const FRI = '2026-10-09', BILL_DAY = '2026-10-10', SAT = '2026-10-17', MON = '2026-10-19', PAY = '2026-10-24', LATE = '2026-10-27';
export const iso = (day: string, hm: string): string => new Date(at(day, hm)).toISOString();

const it = (id: string, name: string, unit: string, icon: string): Item => ({ id, name, unit, icon });
export const G28 = it('p1::g28', 'Iron sheet G28', 'pcs', 'roof'), RIDGE = it('p2', 'Ridge cap 3 m', 'pcs', 'ridge'), VALLEY = it('p3', 'Valley flashing 3 m', 'pcs', 'valley');
export const G30 = it('p1::g30', 'Iron sheet G30', 'pc', 'roof'), GUTTER24 = it('p4', 'Valley gutter 2.4 m', 'pc', 'gutter'), NAILS = it('p5', 'Roofing nails 3 in', 'kg', 'screw');
export const FLASH = it('p6', 'Flashing 2.4 m', 'pc', 'valley'), GUTTER4 = it('p7', 'Gutter 4 in', 'pc', 'gutter');
export const BARROW = it('p8', 'Wheelbarrow', 'pcs', 'barrow'), PIPE = it('p9', 'PVC pipe', 'pcs', 'box');

/** Denis's ask. */
export const ASK: AskLine[] = [{ item: G28, qty: 60, price: 38000 }, { item: RIDGE, qty: 10, price: 24000 }];
export const ASK_AT = '09:05', ANSWERED = '09:17', RIDGE_NEW = 27000;
export const PICK = { asked: 60, ready: 56, price: 38000, off: '11:45', readyAt: '12:05', gotAt: '13:40', checked: '14:55' };
/** Moses's item. */
export const ITEM = { qty: 15, price: 28000, at: '10:11', answered: '10:25' };
/** Moses's price check on the Monday; its ages are what the canvas says. */
export const CHECK = [{ priceId: 11, item: G30, price: 29000, age: 34 }, { priceId: 12, item: GUTTER24, price: 41000, age: 36 }, { priceId: 13, item: NAILS, price: 8000, age: 32 }];
export const CHECK_AT = '09:15', CHECK_SAID = '09:23', GUTTER_NEW = 43000, SAVED_AT = '09:38';
export const PAID_AT = '10:20', TXN = 'FT26297841';

/** The rest of what they sell, so the list is as long as the canvas's count (COUNT 32, 31 before Valley flashing). */
export const REST: [string, string, string, number][] = [
  ['Iron sheet G26', 'roof', 'pc', 46000], ['Iron sheet G32', 'roof', 'pc', 25000], ['Iron sheet G28 red', 'roof', 'pc', 42000], ['Iron sheet G28 green', 'roof', 'pc', 42000],
  ['Iron sheet G30 red', 'roof', 'pc', 33000], ['Tile sheet G28', 'roof', 'pc', 47000], ['Clear sheet 3 m', 'roof', 'pc', 52000], ['Ridge cap 2.4 m', 'ridge', 'pc', 20000],
  ['Ridge cap 3 m red', 'ridge', 'pc', 27500], ['Tile ridge 2 m', 'ridge', 'pc', 22000], ['Valley 2.4 m', 'valley', 'pc', 23000], ['Flashing 2.4 m red', 'valley', 'pc', 19500],
  ['Wall flashing 3 m', 'valley', 'pc', 24500], ['Barge board 3 m', 'ridge', 'pc', 30000], ['Gutter 5 in', 'gutter', 'pc', 38000], ['Gutter 6 in', 'gutter', 'pc', 45000],
  ['Gutter bracket', 'gutter', 'pc', 3500], ['Gutter corner', 'gutter', 'pc', 9000], ['Gutter outlet', 'gutter', 'pc', 8500], ['Down pipe 3 m', 'gutter', 'pc', 26000],
  ['Roofing nails 2.5 in', 'screw', 'kg', 7800], ['Roofing screws 2 in', 'screw', 'box', 21000], ['Roofing screws 3 in', 'screw', 'box', 26000], ['Rubber washers', 'screw', 'pack', 4500],
];
/** What was paid by month before October; October is the sum of its payments. */
export const MONTHS = [['2026-05', 3420000], ['2026-06', 4180000], ['2026-07', 2850000], ['2026-08', 5320000], ['2026-09', 4560000]] as const;
/** The payments behind those months; September has Bill 2184 as well. */
export const EARLIER: [number, string, number, 'Bank' | 'Mobile'][] = [
  [2176, '2026-09-08', 3420000, 'Bank'], [2165, '2026-08-25', 2280000, 'Bank'], [2158, '2026-08-11', 3040000, 'Bank'],
  [2147, '2026-07-14', 2850000, 'Mobile'], [2139, '2026-06-19', 4180000, 'Bank'], [2128, '2026-05-22', 3420000, 'Bank'],
];
