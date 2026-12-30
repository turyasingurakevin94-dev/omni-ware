/*
 * The Sourcing app's real books: SourcingSource over Supabase, read and written as sourcing.html does
 * (docs/spec/04-screens-sourcing-data.md). Reads in read.ts, rows shaped in rows.ts, the ask and price
 * writes in write.ts, the tidy writes in tidy.ts. The client, the session and the errors are the shared
 * core's (src/core/supabase).
 *
 * Every write starts from the books as last read, then the books are read again so the app sees what
 * the server kept. A write that needs 0194 is refused with the code 'needs-0194' (source.ts).
 */
import { dataError, isDataError } from '../../datasource.ts';
import type { Session } from '../../types.ts';
import { client, signOutHere, isNetwork, type Sb } from '../../supabase/client.ts';
import { pushOn as pushOnShared } from '../../supabase/push.ts';
import { asksFor } from '../rules.ts';
import type { SourcingSource } from '../source.ts';
import type { SourcingBooks } from '../types.ts';
import { keepAsked, readRaw, readSourcingSession } from './read.ts';
import { booksOf, type Raw } from './rows.ts';
import * as A from './app.ts';
import * as X from './tidy.ts';
import * as W from './write.ts';

/** Sourcing keeps its own sign-in, as Sales ('ow-sales-auth') and the Buyer do. */
export const SOURCING_AUTH_KEY = 'ow-sourcing-auth';

function classify(e: unknown): never {
  if (isDataError(e)) throw e;
  if (isNetwork(e)) throw dataError('offline', 'No signal');
  throw dataError('refused', String((e as Error)?.message || e));
}

export function sourcingSupabase(): SourcingSource {
  let session: Session | null = null;
  let last: { raw: Raw; books: SourcingBooks } | null = null;

  const sb = (): Sb => {
    const c = client(SOURCING_AUTH_KEY);
    if (!c) throw dataError('offline', 'No signal');
    return c.sb;
  };
  const me = (): Session => {
    if (!session) throw dataError('signed-out', 'Sign in again');
    return session;
  };
  const read = async (): Promise<{ raw: Raw; books: SourcingBooks }> => {
    const raw = await readRaw(sb(), me(), Date.now());
    last = { raw, books: booksOf(raw) };
    return last;
  };
  /** A write: the books as last read in, read again after (even when it failed half way). */
  const write = async <T>(fn: (c: Sb, s: Session, raw: Raw, b: SourcingBooks, now: number) => Promise<T>): Promise<T> => {
    try {
      const l = last || await read();
      return await fn(sb(), me(), l.raw, l.books, Date.now());
    } catch (e) { return classify(e); } finally { last = null; }
  };

  const src: SourcingSource = {
    kind: 'supabase',
    now: () => Date.now(),
    online: () => typeof navigator === 'undefined' || navigator.onLine !== false,

    async session() {
      try { session = await readSourcingSession(sb()); } catch (e) { classify(e); }
      return session;
    },
    async signIn(email, password) {
      const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw isNetwork(error) ? dataError('offline', 'No signal') : dataError('refused', String(error.message || error));
      const s = await src.session();
      if (!s) throw dataError('signed-out', 'Sign in again');
      return s;
    },
    async signOut() { session = null; last = null; await signOutHere(sb(), SOURCING_AUTH_KEY); },
    async books() { return (await read()).books; },
    async pushOn() { const r = await pushOnShared(sb(), me()); return { on: !!r.on }; },

    ask: (sid, ids) => write(async (c, s, raw, b, now) => {
      const named = ids.length ? ids : asksFor(b, now, sid);
      await W.ask(c, s, raw, b, sid, named, now);
      await A.askPrices(c, s, b, sid, now);
      keepAsked(s, now, sid);
    }),
    pricesIn: (sid, prices) => write((c, s, raw, b, now) => W.pricesIn(c, s, raw, b, sid, prices, now)),
    notFound: (sid, id) => write((c, s, raw, b, now) => W.notFound(c, s, raw, b, sid, id, now)),
    pricesSame: (sid) => write((c, s, raw, b, now) => W.pricesSame(c, s, raw, b, sid, now)),
    pricesChecked: (_sid, checks) => write((c, s, raw, _b, now) => W.pricesChecked(c, s, raw, checks, now)),

    list: (id, form) => write((c, s, raw, b, now) => W.list(c, s, raw, b, id, form, now)),
    setPhoto: (id, photo) => write((c, s, raw, _b, now) => W.setPhoto(c, s, raw, id, photo, now)),
    drop: (id, reason) => write((c, s, raw, b, now) => W.drop(c, s, raw, b, id, reason, now)),

    capture: (h) => write(async (c, s, raw, b, now) => {
      const shop = (h.shop || '').trim(), sid = shop ? await X.addSupplier(c, s, raw, shop, '', '') : null;
      return W.capture(c, s, raw, b, h, now, sid);
    }),
    priceFor: (x, shop) => write(async (c, s, raw, _b, now) => W.priceFor(c, s, raw, x, await X.addSupplier(c, s, raw, shop, '', ''), now)),
    sendToSales: (pid, customerId, client) => write((c, s) => X.sendToSales(c, s, pid, customerId, client)),

    missSame: (norms, pid) => write((c, s, raw) => X.missSame(c, s, raw, norms, pid)),
    missAskFor: (label, norms) => write((c, s, raw, b, now) => X.missAskFor(c, s, raw, b, label, norms, now)),
    missNotOurs: (norms) => write((c, s) => X.missNotOurs(c, s, norms)),

    merge: (keep, fold) => write((c, s) => X.merge(c, s, keep, fold)),
    keepApart: (a, b2) => write((c, s, raw) => X.keepApart(c, s, raw, a, b2)),
    sameItem: (keep, other, fixId) => write((c, s, raw) => X.sameItem(c, s, raw, keep, other, fixId)),
    differentItems: (a, b2, fixId) => write((c, s, raw) => X.differentItems(c, s, raw, a, b2, fixId)),
    applyFix: (id) => write((c, s, raw) => X.applyFix(c, s, raw, id)),
    moveAisle: (pid, aisle) => write((c, s, raw) => X.moveAisle(c, s, raw, pid, aisle)),

    decidePrice: (ids, yes) => write((c) => A.decide(c, ids, yes)),
    listOffer: (id, form) => write((c, s, raw, b, now) => A.listOffer(c, s, raw, b, id, form, now)),
    appLink: (sid) => write((c, s, _raw, b) => A.appLink(c, s, b, sid)),
    linksOpen: A.linksOpen,

    addSupplier: (name, phone, place) => write((c, s, raw) => X.addSupplier(c, s, raw, name, phone, place)),
    editSupplier: (id, patch) => write((c, s) => X.editSupplier(c, s, id, patch)),
    setPerDay: (n) => write((c, s) => X.setPerDay(c, s, n)),
  };
  return src;
}
