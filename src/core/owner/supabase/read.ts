/*
 * Reading the shop for the owner (spec §5): Accounts' own books (its readRaw, whole), and beside them the log, the
 * tasks, the switches, the goals and mobile payments. A table that is not there reads as empty.
 */
import { chosenShop } from '../../shop-choice.ts';
import { dataError } from '../../datasource.ts';
import type { Raw } from '../../accounts/supabase/read.ts';
import { readRaw } from '../../accounts/supabase/read.ts';
import { notThere } from '../../accounts/supabase/write.ts';
import { isNetwork, type Row, type Sb } from '../../supabase/client.ts';
import { readSession, selectAll } from '../../supabase/read.ts';
import { ok } from '../../supabase/write.ts';
import { addDays, at, dayOf } from '../../time.ts';
import type { Day, Ms, Session } from '../../types.ts';
import type { Copy } from '../source.ts';
import type { Log } from '../types.ts';
import { daysFrom, groupLines, logOf, type NameBook } from './log.ts';

/** The owner and admins only (§5). */
export const OWNER_ROLES = ['owner', 'admin'];
/** The shop this phone chose, when the owner's sign-in opens more than one (line-up Ow-1; core/shop-choice.ts). */
export const readOwnerSession = (sb: Sb): Promise<Session | null> => readSession(sb, OWNER_ROLES, 'the Owner app', chosenShop());

export interface OwnerRaw { base: Raw; log: Log; ready: boolean; tasks: Row[]; off: Row[]; targets: Row[]; mobile: Row[]; settings: Row[] }

const rows = async (q: PromiseLike<Row>): Promise<Row[]> => {
  let r: Row;
  try { r = await q; } catch (e) { r = { error: e }; }
  if (r.error) { if (isNetwork(r.error)) throw dataError('offline', 'No signal'); return []; }
  return r.data || [];
};

export function namesOf(r: Raw): NameBook {
  const of = (l: Row[]) => new Map(l.map((x) => [String(x.id), String(x.name || '')]));
  return {
    customers: of(r.customers), products: of(r.products), suppliers: of(r.suppliers), login: new Map(r.staff.filter((s) => s.user_id).map((s) => [String(s.user_id), String(s.name || '')])),
    orders: new Map(r.quotes.map((q) => [String(q.id), { client: String(q.client_name || ''), customer: q.payload && q.payload.customerId ? String(q.payload.customerId) : null }])),
  };
}

/** The log of some days: 0203's own, else the lines grouped here (§8). */
export async function readLog(sb: Sb, shopId: string, from: Day, to: Day, names: () => Promise<NameBook>): Promise<{ log: Log; ready: boolean }> {
  let r: Row;
  try { r = await sb.rpc('owner_log_days', { p_shop_id: shopId, p_from: from, p_to: to }); } catch (e) { r = { error: e }; }
  if (!r.error) return { log: logOf(r.data || {}), ready: true };
  if (isNetwork(r.error)) throw dataError('offline', 'No signal');
  if (!notThere(r.error)) throw dataError('refused', String(r.error.message || r.error), String(r.error.code || ''));
  const lines: Row[] = [];
  for (;;) {
    const page = await ok<Row[]>(sb.from('decision_log').select('*').eq('shop_id', shopId).gte('at', new Date(at(from)).toISOString()).lt('at', new Date(at(addDays(to, 1))).toISOString()).order('at', { ascending: false }).order('id').range(lines.length, lines.length + 999));
    lines.push(...(page || []));
    if (!page || page.length < 1000) break;
  }
  return { log: daysFrom(groupLines(lines, await names()), from, to), ready: false };
}

export async function readOwner(sb: Sb, s: Session, now: Ms): Promise<OwnerRaw> {
  const id = s.shopId, today = dayOf(now), base = readRaw(sb, s, now);
  // One failing must not leave the other unhandled: both are waited for below.
  base.catch(() => undefined);
  const [l, tasks, off, targets, mobile, settings] = await Promise.all([
    readLog(sb, id, addDays(today, -6), today, async () => namesOf(await base)),
    rows(sb.from('role_tasks').select('role, task')),
    rows(sb.from('shop_task_off').select('role, task').eq('shop_id', id)),
    rows(sb.from('manager_notes').select('*').eq('shop_id', id).eq('kind', 'target').eq('status', 'open').limit(200)),
    // Only those with keys; the keys themselves are never read.
    rows(sb.from('shop_payment_providers').select('provider, environment, enabled').eq('shop_id', id).neq('credentials', '{}')),
    // Who set each number last.
    rows(sb.from('decision_log').select('by, at, task, ref').eq('shop_id', id).in('task', ['markup.set', 'credit.set', 'price.confirm', 'policy.set', 'goal.set']).order('at', { ascending: false }).limit(300)),
  ]);
  return { base: await base, log: l.log, ready: l.ready, tasks, off, targets, mobile, settings };
}

/** The tables of "Save a copy", as the desk's Restore reads them (owner.html BACKUP_TABLES). */
const COPY: [string, string][] = [
  ['customers', 'id'], ['customer_debt_log', 'id'], ['suppliers', 'id'], ['products', 'id'], ['prices', 'id'], ['stock', 'key'], ['stock_lots', 'id'], ['stock_log', 'id'], ['saved_quotes', 'id'], ['cash_txns', 'id'],
  ['cash_days', 'date'], ['purchase_invoices', 'id'], ['staff', 'id'], ['dues', 'id'], ['loans', 'id'], ['fixed_assets', 'id'], ['rent_agreements', 'id'], ['agents', 'id'], ['collection_trips', 'id'],
  ['payment_promises', 'id'], ['statements_sent', 'id'], ['manager_notes', 'id'], ['decision_log', 'at'],
];
export async function readCopy(sb: Sb, s: Session, now: Ms): Promise<Copy> {
  const tables: Row = {}, missed: string[] = [];
  for (const [t, key] of COPY) {
    try { tables[t] = await selectAll(sb, s.shopId, t, key); } catch (e) {
      if (isNetwork(e)) throw dataError('offline', 'No signal');
      tables[t] = { error: String((e as Error).message || e) }; missed.push(t);
    }
  }
  const st = await rows(sb.from('app_settings').select('presets').eq('shop_id', s.shopId).limit(1));
  tables.app_settings = st[0] || null;
  return { file: `omni-ware-backup-${dayOf(now)}.json`, text: JSON.stringify({ shop: s.shopName, shopId: s.shopId, at: new Date(now).toISOString(), kind: 'tables', tables }, null, 1), missed };
}
