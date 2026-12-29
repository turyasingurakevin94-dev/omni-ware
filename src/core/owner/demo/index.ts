/*
 * The Owner demo: the sample day in memory behind OwnerSource. Every read hands out a copy; every write changes the
 * shop as the server would (../ops.ts), after a short wait so "Sending" is seen. A key sent twice does nothing more.
 *
 *   ?demo                    19:05, the evening
 *   &state=0802|0940|1905    the boards' moments (any HHMM); &state=empty a new shop
 *   &offline=1               no signal: writes are refused as offline (the outbox keeps them), the books as of 18:40
 *   &refuse=1                the server says no to every write
 *   &push=owner.digest       the evening summary, tapped (shell/native.ts)
 */
import { readTime } from '../../accounts/demo/day.ts';
import { billLeft } from '../../accounts/pay.ts';
import { dataError } from '../../datasource.ts';
import { money } from '../../money.ts';
import { orderNo } from '../../names.ts';
import { owingOf } from '../../owing.ts';
import { at, dayOf } from '../../time.ts';
import type { Ms, Session } from '../../types.ts';
import { apply } from '../ops.ts';
import { openOrders } from '../rules.ts';
import type { OwnerSource } from '../source.ts';
import type { DeleteCheck, DeleteKind, OwnerBooks, Said } from '../types.ts';
import { TODAY, pastDays } from './acts.ts';
import { emptyShop, shopAt } from './shop.ts';

const WRITE_MS = 250;
export interface OwnerDemo extends OwnerSource {
  /** The shop itself, for tests. */
  readonly shop: OwnerBooks;
  /** What reached the server, for tests. */
  readonly got: Said[];
}
export interface DemoState { hm: string; empty: boolean; offline: boolean; refuse: boolean }
export function readState(search: string): DemoState {
  const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search), s = q.get('state');
  return { hm: readTime(s) || '19:05', empty: s === 'empty', offline: q.get('offline') === '1', refuse: q.get('refuse') === '1' };
}

/** As delete_check answers (§2): money owed either way, an open order, or goods here or coming, and it stays. */
function check(b: OwnerBooks, kind: DeleteKind, id: string): DeleteCheck {
  const lists = { customer: ['sales', 'accounts', 'manager'], supplier: ['buyer', 'sourcing', 'accounts'], product: ['sales', 'sourcing'] }[kind];
  const sees = lists.flatMap((r) => b.people.filter((p) => p.role === r).map((p) => ({ id: p.userId, name: p.name })));
  const no = (name: string, why: string, owes: number | null = null, sub: string | null = null): DeleteCheck => ({ name, ok: false, why, owes, goes: [], stays: [], checks: [{ words: why, sub: owes ? money(owes) : sub, ok: false }], sees });
  if (kind === 'product') {
    const p = b.items.find((x) => x.id === id);
    if (!p) throw dataError('refused', 'It is not in the shop any more', 'P0002');
    if (p.id === 'p-plugs') return no(p.name, '200 packs bought');
    if (p.id !== 'p-flashing') return no(p.name, 'On the shelf');
    return { name: p.name, ok: true, why: null, owes: null, goes: ['Its price, markup and suppliers’ prices'], stays: ['Past orders keep its name'], checks: [{ words: 'None on the shelf', sub: 'None on its way', ok: true }, { words: 'No open orders', sub: null, ok: true }], sees };
  }
  const list = kind === 'customer' ? b.money.customers : b.money.suppliers, x = list.find((y) => y.id === id);
  if (!x) throw dataError('refused', 'It is not in the shop any more', 'P0002');
  const owes = kind === 'customer' ? owingOf(b.money, b.money.customers.find((c) => c.id === id) as OwnerBooks['money']['customers'][0], dayOf(b.at)).owes : b.money.bills.filter((y) => y.supplierId === id && !y.owesUs).reduce((s, y) => s + billLeft(y), 0);
  if (owes > 0) return no(x.name, kind === 'customer' ? 'Still owes' : 'We still owe them', owes);
  const open = kind === 'customer' ? openOrders(b).filter((o) => o.customerId === id) : [];
  if (open.length) return no(x.name, `${open.length} open order${open.length === 1 ? '' : 's'}`, null, open.map((o) => orderNo(o.id)).join(', '));
  return { name: x.name, ok: true, why: null, owes: null, goes: [kind === 'customer' ? 'Their number, place and limit' : 'Their number and prices'], stays: ['Past orders keep the name'],
    checks: [kind === 'customer' ? { words: 'Owes nothing', sub: 'We owe them nothing', ok: true } : { words: 'We owe them nothing', sub: 'They owe us nothing', ok: true }, { words: 'No open orders', sub: null, ok: true }], sees };
}

export function ownerDemo(search: string = '?demo', opts: { instant?: boolean } = {}): OwnerDemo {
  const f = readState(search), made = f.empty ? emptyShop() : shopAt(f.hm), used = new Set<string>(), got: Said[] = [], start = Date.now();
  let b = made.books, copy: Ms | null = !f.empty && made.now >= at(TODAY, '9:40') ? at(TODAY, '9:40') : null;
  // The clock stands still, but for the seconds an Undo counts.
  const now = (): Ms => made.now + (opts.instant ? 0 : Math.min(59000, Date.now() - start));
  const session: Session = { userId: 'JM', shopId: b.shop.id, shopName: b.shop.name, role: 'owner', name: 'Joseph Mukasa' };
  const wait = <T>(fn: () => T): Promise<T> => new Promise((resolve, reject) => {
    if (f.offline) { reject(dataError('offline', 'No signal')); return; }
    const run = () => { try { resolve(fn()); } catch (e) { reject(e); } };
    if (opts.instant) run(); else setTimeout(run, WRITE_MS);
  });
  const refused = (why: string) => { if (f.refuse) throw dataError('refused', why, ''); };

  return {
    kind: 'demo',
    get shop() { return b; },
    got,
    now,
    online: () => !f.offline,
    session: async () => session,
    signIn: async () => session,
    signOut: async () => undefined,
    books: async () => ({ ...structuredClone(b), at: f.offline ? at(TODAY, '18:40') : now() }),
    log: (from, to) => wait(() => structuredClone(pastDays(from, to))),
    say: (s) => wait(() => {
      if (used.has(s.key)) return;
      refused(s.do === 'stepIn' ? 'Ruth has changed it since' : 'The books did not take it');
      // A refused write leaves nothing half done: it runs on a copy.
      const c = structuredClone(b);
      apply(c, s, now());
      b = c; used.add(s.key); got.push(s);
    }),
    deleteCheck: (kind, id) => wait(() => check(b, kind, id)),
    deleteForGood: (kind, id, name, key) => wait(() => {
      if (used.has(key)) return;
      refused('Nothing changed');
      const c = check(b, kind, id);
      if (!c.ok) throw dataError('refused', c.why || 'It can’t be deleted', '22023');
      if (c.name !== name) throw dataError('refused', 'That is not its full name', '22023');
      const n = structuredClone(b);
      if (kind === 'product') n.items = n.items.filter((x) => x.id !== id);
      else if (kind === 'customer') n.money.customers = n.money.customers.filter((x) => x.id !== id);
      else n.money.suppliers = n.money.suppliers.filter((x) => x.id !== id);
      b = n; used.add(key);
    }),
    link: (id) => wait(() => { refused('Link not made'); return `https://example.com/open/${encodeURIComponent(id)}`; }),
    copy: () => wait(() => { refused('Copy not made'); return { file: `omni-ware-backup-${dayOf(now())}.json`, text: JSON.stringify({ shop: b.shop.name, kind: 'demo' }), missed: [] }; }),
    lastCopy: () => copy,
    copied: (t) => { copy = t; },
  };
}
