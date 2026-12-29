/*
 * The Accounts app's real books: AccountsSource over Supabase (docs/spec/04-screens-accounts-data.md). Reads in
 * read.ts, rows shaped in rows.ts, trips.ts and paying.ts, writes in write.ts. The client, the session and the
 * errors are the shared core's (src/core/supabase).
 */
import { dataError, isDataError } from '../../datasource.ts';
import { client, signOutHere, isNetwork, type Sb } from '../../supabase/client.ts';
import { pushOn as pushOnShared } from '../../supabase/push.ts';
import type { Session } from '../../types.ts';
import { moveWord } from '../ops/bills.ts';
import type { AccountsSource } from '../source.ts';
import type { AccountsBooks } from '../types.ts';
import { readAccountsSession, readRaw, type Raw } from './read.ts';
import * as Q from './questions.ts';
import { booksOf } from './rows.ts';
import * as W from './write.ts';

/** Accounts keeps its own sign-in, as every role app does. */
export const ACCOUNTS_AUTH_KEY = 'ow-accounts-auth';

function classify(e: unknown): never {
  if (isDataError(e)) throw e;
  if (isNetwork(e)) throw dataError('offline', 'No signal');
  throw dataError('refused', String((e as Error)?.message || e));
}

export function accountsSupabase(): AccountsSource {
  let session: Session | null = null;
  let last: { raw: Raw; books: AccountsBooks } | null = null;

  const sb = (): Sb => {
    const c = client(ACCOUNTS_AUTH_KEY);
    if (!c) throw dataError('offline', 'No signal');
    return c.sb;
  };
  const me = (): Session => {
    if (!session) throw dataError('signed-out', 'Sign in again');
    return session;
  };
  // Moves with every write: a read begun before one ended is not what the next write may start from (ACC-002).
  let turn = 0, reading: { turn: number; got: Promise<{ raw: Raw; books: AccountsBooks }> } | null = null;
  const read = () => {
    if (reading && reading.turn === turn) return reading.got;
    const at = turn;
    const got = (async () => {
      const raw = await readRaw(sb(), me(), Date.now()), r = { raw, books: booksOf(raw, moveWord) };
      if (at === turn) last = r;
      return r;
    })();
    const mine = { turn: at, got };
    reading = mine;
    const over = () => { if (reading === mine) reading = null; };
    got.then(over, over);
    return got;
  };
  /** A write starts from the books as last read; they are read again after it, even when it failed half way. */
  const write = async <T>(fn: (c: W.Ctx) => Promise<T>): Promise<T> => {
    try {
      const l = last || await read();
      return await fn({ sb: sb(), s: me(), raw: l.raw, b: l.books, now: Date.now() });
    } catch (e) { return classify(e); } finally { turn += 1; last = null; }
  };

  const src: AccountsSource = {
    kind: 'supabase',
    now: () => Date.now(),
    online: () => typeof navigator === 'undefined' || navigator.onLine !== false,

    async session() {
      try { session = await readAccountsSession(sb()); } catch (e) { classify(e); }
      return session;
    },
    async signIn(email, password) {
      const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw isNetwork(error) ? dataError('offline', 'No signal') : dataError('refused', String(error.message || error));
      const s = await src.session();
      if (!s) throw dataError('signed-out', 'Sign in again');
      return s;
    },
    async signOut() { session = null; last = null; turn += 1; await signOutHere(sb(), ACCOUNTS_AUTH_KEY); },
    async books() { return (await read()).books; },
    async pushOn() { const r = await pushOnShared(sb(), me()); return { on: !!r.on }; },

    takePayment: (a, key) => write((c) => W.takePayment(c, a, key)),
    correct: (a, key) => write((c) => W.correct(c, a, key)),
    keepAsk: (id, why, key) => write((c) => W.keepAsk(c, id, why, key)),
    settleOver: (id, how, ask, key) => write((c) => W.settleOver(c, id, how, ask, key)),
    billSent: (kind, id, key) => write((c) => W.billSent(c, kind, id, key)),
    giveRefund: (id, account, key) => write((c) => W.giveRefund(c, id, account, key)),
    giveCash: (id, amount, account, key) => write((c) => W.giveCash(c, id, amount, account, key)),
    countTrip: (id, counted, payBack, key) => write((c) => W.countTrip(c, id, counted, payBack, key)),
    recordBill: (bill, key) => write((c) => W.recordBill(c, bill, key)),
    payBills: (lines, key) => write((c) => W.payBills(c, lines, key)),
    settleAgent: (id, orders, account, counted, key) => write((c) => W.settleAgent(c, id, orders, account, counted, key)),
    book: (kind, amount, account, to, row, key) => write((c) => W.book(c, kind, amount, account, to, row, key)),
    keepPhoto: (file) => write((c) => W.keepPhoto(c, file)),
    dayOff: (id, day, pay, key) => write((c) => W.dayOff(c, id, day, pay, key)),
    closeDay: (day, counts, key) => write((c) => W.closeDay(c, day, counts, key)),
    openDay: (day, key) => write((c) => W.openDay(c, day, key)),
    openingBalance: (day, counts, key) => write((c) => W.openingBalance(c, day, counts, key)),
    askLimit: (id, amount, days, why) => write((c) => W.askLimit(c, id, amount, days, why)),
    askBill: (a) => write((c) => W.askBill(c, a)),
    correctBill: (a, key) => write((c) => Q.correctBill(c, a, key)),
    keepQuestion: (id) => write((c) => Q.keepQuestion(c, id)),
    promise: (id, on, amount) => write((c) => W.promise(c, id, on, amount)),
  };
  return src;
}
