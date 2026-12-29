/*
 * The Accounts demo: the sample day in memory behind AccountsSource. Every read hands out a copy; every write
 * changes the shop as the server would (../ops), after a short wait so "Sending" is seen. A key sent twice does
 * nothing the second time, as §1 says.
 *
 *   ?demo                    09:40, the Today board's first moment
 *   &state=0802|0940|1020|1130|1210|1442|1445|1540|1645|1805|1812 …   the shop at that time (any HHMM)
 *   &state=empty             a new shop: nothing booked
 *   &state=notright         15:01, a supplier says a bill is not right (&ask=…: notright.ts)
 *   &offline=1               no signal: writes are refused as offline (the outbox keeps them)
 *   &push=<kind>&id=…        taps that push (shell/native.ts)
 */
import { dataError } from '../../datasource.ts';
import type { Session } from '../../types.ts';
import { OPS } from '../ops/index.ts';
import type { AccountsSource, WriteName } from '../source.ts';
import { ARGS, KEYED } from '../source.ts';
import type { AccountsBooks } from '../types.ts';
import { dayUpTo, emptyDay, readTime } from './day.ts';
import { askNotRight, NOT_RIGHT } from './notright.ts';

const WRITE_MS = 250;

export interface AccountsDemo extends AccountsSource {
  /** The shop itself, for tests. */
  readonly shop: AccountsBooks;
}

export function readState(search: string): { hm: string | null; empty: boolean; offline: boolean; notRight: boolean; ask: string | null } {
  const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search), s = q.get('state');
  const notRight = s === 'notright';
  return { hm: notRight ? NOT_RIGHT : readTime(s), empty: s === 'empty', offline: q.get('offline') === '1', notRight, ask: q.get('ask') };
}

export function accountsDemo(search: string = '?demo', opts: { instant?: boolean } = {}): AccountsDemo {
  const f = readState(search), { books, now } = f.empty ? emptyDay() : dayUpTo(f.hm || '9:40');
  if (f.notRight) askNotRight(books, f.ask);
  let b = books;
  const session: Session = { userId: b.me.id, shopId: b.shop.id, shopName: b.shop.name, role: 'accounts', name: b.me.name };
  const used = new Set<string>();

  const write = (kind: WriteName) => (...all: unknown[]): Promise<void> => new Promise((resolve, reject) => {
    if (f.offline) { reject(dataError('offline', 'No signal')); return; }
    const args = all.slice(0, ARGS[kind]), key = KEYED.has(kind) ? all[ARGS[kind]] : null;
    const run = () => {
      try {
        if (typeof key === 'string' && used.has(key)) { resolve(); return; }
        // A refused write leaves nothing half done: it runs on a copy.
        const next = structuredClone(b);
        OPS[kind](next, now, ...args);
        next.at = now; b = next;
        if (typeof key === 'string') used.add(key);
        resolve();
      } catch (e) { reject(e); }
    };
    if (opts.instant) run(); else setTimeout(run, WRITE_MS);
  });

  return {
    kind: 'demo',
    get shop() { return b; },
    now: () => now,
    online: () => !f.offline,
    session: async () => session,
    signIn: async () => session,
    signOut: async () => undefined,
    books: async () => structuredClone(b),
    keepPhoto: async () => { if (f.offline) throw dataError('offline', 'No signal'); return 'demo/photo.jpg'; },
    ...(Object.fromEntries((Object.keys(ARGS) as WriteName[]).map((k) => [k, write(k)])) as unknown as Pick<AccountsSource, WriteName>),
  };
}
