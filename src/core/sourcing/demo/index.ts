/*
 * The Sourcing demo: the sample day in memory behind SourcingSource. Every read hands out a copy;
 * every write changes the shop as the server would (ops.ts), after a short wait so "Sending…" is seen.
 *
 *   ?demo                    09:30, the Today board's first moment
 *   &state=0930|0940|1005|1045|1310|1730|1740 …   the shop at that time (any HHMM, from 09:00)
 *   &state=monday            Mon 19 Oct 09:23: suppliers in their own app (a new price, an offer, a PIN asked; demo/said.ts)
 *   &state=empty             nothing on the move, nothing to confirm
 *   &offline=1               no signal: writes are refused as offline (the outbox keeps them)
 */
import { dataError } from '../../datasource.ts';
import type { Session } from '../../types.ts';
import type { SourcingSource } from '../source.ts';
import type { SourcingBooks } from '../types.ts';
import { dayUpTo, emptyDay, readTime } from './day.ts';
import * as O from './ops.ts';
import * as S from './said.ts';

const WRITE_MS = 250;
const copy = <T>(x: T): T => structuredClone(x);

export interface SourcingDemo extends SourcingSource {
  /** The shop itself, for tests. */
  readonly shop: SourcingBooks;
}

export function readState(search: string): { hm: string | null; empty: boolean; monday: boolean; offline: boolean } {
  const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const s = q.get('state');
  return { hm: readTime(s), empty: s === 'empty', monday: s === 'monday', offline: q.get('offline') === '1' };
}

export function sourcingDemo(search: string = '?demo', opts: { instant?: boolean } = {}): SourcingDemo {
  const f = readState(search);
  const day = f.empty ? emptyDay() : dayUpTo(f.monday ? '9:40' : f.hm || '9:30'), b = day.books;
  const now = f.monday ? S.monday(b) : day.now, moves = f.monday ? [] : day.moves;
  const session: Session = { userId: b.me.id, shopId: 'shop-mukasa', shopName: 'Mukasa Hardware', role: 'sourcing', name: b.me.name };
  const clock = () => now;

  const later = <T>(fn: () => T): Promise<T> => new Promise((resolve, reject) => {
    if (f.offline) { reject(dataError('offline', 'No signal')); return; }
    const run = () => { try { const r = fn(); b.savedAt = clock(); resolve(r); } catch (e) { reject(e); } };
    if (opts.instant) run(); else setTimeout(run, WRITE_MS);
  });

  return {
    kind: 'demo',
    get shop() { return b; },
    now: clock,
    online: () => !f.offline,
    session: async () => session,
    signIn: async () => session,
    signOut: async () => undefined,
    books: async () => copy(b),
    dayMoves: () => copy(moves),

    ask: (sid, ids) => later(() => O.ask(b, clock(), sid, ids)),
    pricesIn: (sid, prices) => later(() => O.pricesIn(b, clock(), sid, prices)),
    notFound: (sid, id) => later(() => O.notFound(b, clock(), sid, id)),
    pricesSame: (sid) => later(() => O.pricesSame(b, clock(), sid)),
    pricesChecked: (sid, checks) => later(() => O.pricesChecked(b, clock(), sid, checks)),

    list: (id, form) => later(() => O.list(b, clock(), id, form)),
    setPhoto: (id, photo) => later(() => O.setPhoto(b, id, photo)),
    drop: (id, reason) => later(() => O.drop(b, clock(), id, reason)),

    capture: (h) => later(() => O.capture(b, clock(), h)),
    priceFor: (x, shop) => later(() => O.priceFor(b, clock(), x, shop)),
    sendToSales: (productId) => later(() => { if (!b.items.some((p) => p.id === productId)) throw dataError('missing', 'No such item'); }),

    missSame: (norms, productId) => later(() => O.missSame(b, norms, productId)),
    missAskFor: (label, norms) => later(() => O.missAskFor(b, clock(), label, norms)),
    missNotOurs: (norms) => later(() => O.missNotOurs(b, clock(), norms)),

    merge: (keep, fold) => later(() => O.merge(b, keep, fold)),
    keepApart: (x, y) => later(() => { b.keptApart.push([x, y]); }),
    sameItem: (keep, other, fixId) => later(() => O.sameItem(b, keep, other, fixId)),
    differentItems: (x, y, fixId) => later(() => O.differentItems(b, x, y, fixId)),
    applyFix: (id) => later(() => O.applyFix(b, id)),
    moveAisle: (pid, aisle) => later(() => O.moveAisle(b, pid, aisle)),

    decidePrice: (ids, yes) => later(() => S.decidePrice(b, clock(), ids, yes)),
    listOffer: (id, form) => later(() => S.listOffer(b, clock(), id, form)),
    appLink: (sid) => later(() => S.appLink(b, clock(), sid, session.shopName)),
    linksOpen: async () => true,

    addSupplier: (name, phone, place) => later(() => O.addSupplier(b, name, phone, place)),
    editSupplier: (id, patch) => later(() => O.editSupplier(b, id, patch)),
    setPerDay: (n) => later(() => { if (!(n >= 1 && n <= 100)) throw dataError('refused', 'Between 1 and 100', 'range'); b.perDay = Math.round(n); }),
  };
}
