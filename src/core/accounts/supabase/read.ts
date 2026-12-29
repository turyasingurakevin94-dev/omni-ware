/*
 * Reading the books as accounts.html does (docs/spec/04-screens-accounts-data.md §2; accounts.html:1480 loadAll):
 * the same tables, the same paged read (src/core/supabase/read.ts selectAll). A table this database never got reads
 * as empty; `refunds` null says migration 0197 is not in yet.
 */
import { dataError } from '../../datasource.ts';
import { isMissing, isNetwork, type Row, type Sb } from '../../supabase/client.ts';
import { readSession, selectAll } from '../../supabase/read.ts';
import { addDays, dayOf } from '../../time.ts';
import type { Ms, Session } from '../../types.ts';

/** accounts.html:2305: Accounts, the owner, admins and the manager. */
export const ACCOUNTS_ROLES = ['accounts', 'owner', 'admin', 'manager'];
export const readAccountsSession = (sb: Sb): Promise<Session | null> => readSession(sb, ACCOUNTS_ROLES, 'the Accounts app');

/** The rows as they came; rows.ts makes the app's shapes of them. */
export interface Raw {
  now: Ms; session: Session; presets: Row;
  customers: Row[]; debtLog: Row[]; products: Row[]; prices: Row[]; quotes: Row[]; suppliers: Row[]; staff: Row[]; members: Row[];
  txns: Row[]; days: Row[]; bills: Row[]; statements: Row[]; promises: Row[]; dues: Row[]; loans: Row[]; assets: Row[]; rents: Row[];
  trips: Row[]; handoffs: Row[]; storeAsks: Row[]; agents: Row[]; claims: Row[]; billAsks: Row[]; payAsks: Row[]; limitAsks: Row[];
  /** refunds_due; null: the table is not there (before 0197). */
  refunds: Row[] | null;
  /** supplier_questions of Accounts' (0199): open, or answered today. Not there: none. */
  questions?: Row[];
}

const DAY_MS = 86400000;
/**
 * A table that is not there yet, or one this login may not read, is empty: that is how the books stand. Anything
 * else (no signal, a time-out, the server's own failure) is a read that failed: the last books stay and the
 * screen says so. Bills or wages are never shown as "none" because a read went wrong (review step 10).
 */
export const notThere = (e: unknown): boolean => {
  const x = e as { code?: string; message?: string } | null;
  return isMissing(e) || (!!x && (x.code === '42501' || x.code === '42P01' || x.code === 'PGRST205' || /permission denied/i.test(String(x.message || ''))));
};
const orNone = (p: Promise<Row[]>): Promise<Row[]> => p.catch((e) => { if (!isNetwork(e) && notThere(e)) return []; throw e; });
const rows = (q: PromiseLike<Row>): Promise<Row[]> => orNone(Promise.resolve(q).then((r: Row) => { if (r.error) throw r.error; return r.data || []; }));

export async function readRaw(sb: Sb, s: Session, now: Ms): Promise<Raw> {
  const id = s.shopId, ago = (days: number) => new Date(now - days * DAY_MS).toISOString(), today = dayOf(now);
  const all = (table: string, key?: string, filter?: (q: Sb) => Sb) => selectAll(sb, id, table, key, filter);
  const since = (table: string, days: number) => rows(sb.from(table).select('*').eq('shop_id', id).gte('created_at', ago(days)));
  try {
    const [customers, debtLog, products, prices, quotes, suppliers, staff, txns, days, bills, statements, promises, settings, members] = await Promise.all([
      all('customers'), all('customer_debt_log'), all('products'), all('prices'), all('saved_quotes'), all('suppliers'), orNone(all('staff')),
      // Far enough back for any open day's opening (accounts.html:1487).
      all('cash_txns', 'id', (q) => q.gte('date', addDays(today, -150))),
      orNone(all('cash_days', 'date')), orNone(all('purchase_invoices')), orNone(all('statements_sent')), orNone(all('payment_promises')),
      rows(sb.from('app_settings').select('presets').eq('shop_id', id).limit(1)),
      rows(sb.from('shop_members').select('user_id, role, display_name').eq('shop_id', id)),
    ]);
    const [dues, loans, assets, rents, trips, agents, claims, billAsks, payAsks, handoffs, storeAsks, limitAsks, refunds, questions] = await Promise.all([
      orNone(all('dues')), orNone(all('loans')), orNone(all('fixed_assets')), orNone(all('rent_agreements')),
      orNone(all('collection_trips', 'id', (q) => q.gte('created_at', ago(60)))), orNone(all('agents')),
      rows(sb.from('agent_commission_claims').select('*').eq('shop_id', id)),
      since('invoice_asks', 120), since('payment_asks', 60),
      // Open hand-offs, and the trip cash given in the last 30 days (accounts.html:1446).
      rows(sb.from('buyer_handoffs').select('*').eq('shop_id', id).eq('for_role', 'accounts').or(`status.eq.open,and(kind.eq.trip_cash,status.eq.done,done_at.gte.${ago(30)})`)),
      rows(sb.from('store_asks').select('*').eq('shop_id', id).eq('kind', 'extra').eq('status', 'accepted').gte('created_at', ago(30))),
      since('customer_asks', 60),
      all('refunds_due').catch((e): null => { if (!isNetwork(e) && notThere(e)) return null; throw e; }),
      rows(sb.from('supplier_questions').select('*').eq('shop_id', id).eq('task', 'bill.record').or(`status.eq.open,answered_at.gte.${new Date(`${today}T00:00:00+03:00`).toISOString()}`)),
    ]);
    return {
      now, session: s, presets: (settings[0] && settings[0].presets) || {}, customers, debtLog, products, prices, quotes, suppliers, staff, members, txns, days, bills, statements, promises,
      dues, loans, assets, rents, trips, handoffs, storeAsks, agents, claims, billAsks, payAsks, limitAsks, refunds, questions,
    };
  } catch (e) {
    if (isNetwork(e)) throw dataError('offline', 'No signal');
    const x = e as { message?: string; code?: string } | null;
    throw dataError('refused', String((x && x.message) || e), String((x && x.code) || ''));
  }
}
