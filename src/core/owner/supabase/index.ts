/*
 * The Owner app's real books: OwnerSource over Supabase (docs/spec/04-screens-owner-data.md). Reads in read.ts, rows
 * shaped in rows.ts and log.ts, writes in write.ts. The client, the session and the errors are the shared core's.
 */
import { dataError, isDataError } from '../../datasource.ts';
import { client, isNetwork, signOutHere, type Sb } from '../../supabase/client.ts';
import { pushOn as pushOnShared } from '../../supabase/push.ts';
import type { Session } from '../../types.ts';
import type { OwnerSource } from '../source.ts';
import { namesOf, readCopy, readLog, readOwner, readOwnerSession, type OwnerRaw } from './read.ts';
import { booksOf } from './rows.ts';
import * as W from './write.ts';

export const OWNER_AUTH_KEY = 'ow-owner-auth';

/** What the database says in its own language (a broken id, a rule of a table), not a sentence one of our functions raised. */
const RAW = /^(?:08|2[0-7](?!023$)|28|3|4(?!2501$)|5[34678]|F0|HV|P0(?!00[12]$)|XX|PGRST)/, RAW_WORDS = /row-level security|permission denied for|schema cache/i;
function classify(e: unknown): never {
  if (isDataError(e)) throw e.kind !== 'offline' && (RAW.test(e.code || '') || RAW_WORDS.test(e.message)) ? dataError('refused', 'The books did not take it', e.code) : e;
  if (isNetwork(e)) throw dataError('offline', 'No signal');
  throw dataError('refused', String((e as Error)?.message || e));
}

export function ownerSupabase(): OwnerSource {
  let session: Session | null = null, raw: OwnerRaw | null = null;
  const sb = (): Sb => {
    const c = client(OWNER_AUTH_KEY);
    if (!c) throw dataError('offline', 'No signal');
    return c.sb;
  };
  const me = (): Session => { if (!session) throw dataError('signed-out', 'Sign in again'); return session; };
  const ctx = (): W.Ctx => ({ sb: sb(), s: me() });
  const tried = async <T>(fn: () => Promise<T>): Promise<T> => { try { return await fn(); } catch (e) { return classify(e); } };
  const copies = (): string => 'ow-owner-backups:' + (session ? session.shopId : ''); // owner.html's own list, so its last copy still shows
  const kept = (): number[] => { try { const l = JSON.parse(localStorage.getItem(copies()) || '[]'); return Array.isArray(l) ? l.map(Number).filter(Boolean) : []; } catch (_e) { return []; } };

  const src: OwnerSource = {
    kind: 'supabase',
    now: () => Date.now(),
    online: () => typeof navigator === 'undefined' || navigator.onLine !== false,
    async session() { session = await tried(() => readOwnerSession(sb())); return session; },
    async signIn(email, password) {
      const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw isNetwork(error) ? dataError('offline', 'No signal') : dataError('refused', String(error.message || error));
      const s = await src.session();
      if (!s) throw dataError('signed-out', 'Sign in again');
      return s;
    },
    async signOut() { session = null; raw = null; await signOutHere(sb(), OWNER_AUTH_KEY); },
    books: () => tried(async () => { raw = await readOwner(sb(), me(), Date.now()); return booksOf(raw); }),
    log: (from, to) => tried(async () => (await readLog(sb(), me().shopId, from, to, async () => namesOf((raw || await readOwner(sb(), me(), Date.now())).base))).log),
    say: (s) => tried(() => W.say(ctx(), s)),
    deleteCheck: (kind, id) => tried(() => W.deleteCheck(ctx(), kind, id)),
    deleteForGood: (kind, id, name, key) => tried(() => W.deleteForGood(ctx(), kind, id, name, key)),
    link: (id) => tried(() => W.link(ctx(), id)),
    copy: () => tried(() => readCopy(sb(), me(), Date.now())),
    lastCopy: () => kept().pop() || null,
    copied(at) { try { localStorage.setItem(copies(), JSON.stringify([...kept(), at].slice(-30))); } catch (_e) { /* private mode */ } },
    async pushOn() { const r = await pushOnShared(sb(), me()); return { on: !!r.on }; },
  };
  return src;
}
