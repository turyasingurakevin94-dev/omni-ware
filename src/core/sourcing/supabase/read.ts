/*
 * Reading the books the way sourcing.html does (docs/spec/04-screens-sourcing-data.md §1; sourcing.html:953
 * loadAll): the same tables, the same paged read (src/core/supabase/read.ts selectAll), read whole.
 * Not read, because no drawn page needs it: follow_ups (Sourcing tells only the clients it captured
 * itself, GOAL Q1 — later), rival_prices, product_links, agent_feed_pins.
 *
 * Phone-only (§0a): which suppliers were asked for their prices today (GOAL Q8), under
 * ow-sourcing-asked:<uid>:<shop>:<day>.
 */
import { dataError } from '../../datasource.ts';
import { dayOf } from '../../time.ts';
import type { Member, Session } from '../../types.ts';
import { isNetwork, type Row, type Sb } from '../../supabase/client.ts';
import { readSession, selectAll } from '../../supabase/read.ts';
import { membersOf } from '../../supabase/rows.ts';
import type { Raw } from './rows.ts';

/** sourcing.html:2210: a Sourcing login opens it; the owner and admins may too. */
export const SOURCING_ROLES = ['sourcing', 'owner', 'admin'];
const DAY_MS = 86400000;

export const readSourcingSession = (sb: Sb): Promise<Session | null> => readSession(sb, SOURCING_ROLES, 'the Sourcing app');

export function readFail(e: unknown): never {
  if (isNetwork(e)) throw dataError('offline', 'No signal');
  const x = e as { message?: string; code?: string } | null;
  throw dataError('refused', String((x && x.message) || e), String((x && x.code) || ''));
}

const quiet = (p: Promise<Row[]>): Promise<Row[]> => p.then((x) => x, () => []);
const rows = (q: PromiseLike<Row>): Promise<Row[]> => Promise.resolve(q).then((r: Row) => (r && !r.error && r.data) || [], () => []);

/* ---- the prices asked today, kept on this phone ---- */
const askedKey = (s: Session, now: number) => `ow-sourcing-asked:${s.userId}:${s.shopId}:${dayOf(now)}`;
export function pricesAsked(s: Session, now: number): Record<string, number> {
  try { const v = JSON.parse(localStorage.getItem(askedKey(s, now)) || 'null'); return v && typeof v === 'object' ? v : {}; } catch (_e) { return {}; }
}
export function keepAsked(s: Session, now: number, supplierId: string): void {
  try { const v = pricesAsked(s, now); v[supplierId] = now; localStorage.setItem(askedKey(s, now), JSON.stringify(v)); } catch (_e) { /* not kept */ }
}

/** sourcing.html:953 loadAll, less what no drawn page reads. */
export async function readRaw(sb: Sb, s: Session, now: number): Promise<Raw> {
  const id = s.shopId, since31 = new Date(now - 31 * DAY_MS).toISOString();
  try {
    const [leads, suppliers, products, prices, quotes, customers, staff, agents, agentAsks, stock, settings, log, apartLog, handoffs, misses, mutes, names, twins, members, apps, proposals] = await Promise.all([
      selectAll(sb, id, 'sourcing_leads'), selectAll(sb, id, 'suppliers'), selectAll(sb, id, 'products'), selectAll(sb, id, 'prices'), selectAll(sb, id, 'saved_quotes'),
      quiet(selectAll(sb, id, 'customers')), quiet(selectAll(sb, id, 'staff')), quiet(selectAll(sb, id, 'agents')),
      quiet(selectAll(sb, id, 'agent_requests', 'id', (q) => q.eq('kind', 'stock'))), quiet(selectAll(sb, id, 'stock', 'key')),
      rows(sb.from('app_settings').select('presets').eq('shop_id', id).limit(1)),
      // Who confirmed today's prices (the share's "who"), from the owner's log.
      rows(sb.from('decision_log').select('*').eq('shop_id', id).eq('task', 'price.confirm').gte('at', new Date(now - DAY_MS).toISOString()).order('at', { ascending: false }).limit(500)),
      // "Different" suppliers, kept for good (sourcing.html:965).
      rows(sb.from('decision_log').select('*').eq('shop_id', id).eq('task', 'supplier.edit').order('at', { ascending: false }).limit(2000)),
      quiet(selectAll(sb, id, 'buyer_handoffs', 'id', (q) => q.eq('kind', 'sourcing_fix').eq('status', 'open'))),
      quiet(selectAll(sb, id, 'search_misses', 'id', (q) => q.gte('at', since31))), quiet(selectAll(sb, id, 'search_mutes')),
      quiet(selectAll(sb, id, 'item_names')), quiet(selectAll(sb, id, 'item_twins')),
      rows(sb.from('shop_members').select('user_id, role, display_name').eq('shop_id', id)),
      // Who is in the supplier app, and what they said (0199). No such function: null, and the app is as it was.
      Promise.resolve(sb.rpc('suppliers_in_app', { p_shop_id: id })).then((r: Row) => (r && !r.error && Array.isArray(r.data) ? r.data as Row[] : null), () => null),
      quiet(selectAll(sb, id, 'supplier_proposals', 'id', (q) => q.eq('status', 'pending'))),
    ]);
    const team: Member[] = membersOf(members, staff, [], s.userId);
    const me = team.find((m) => m.id === s.userId) || { id: s.userId, name: s.name, initials: s.name.slice(0, 2).toUpperCase(), role: s.role, tint: 'me', presence: 'on', presenceSince: null, inChat: null, typingIn: null };
    return {
      me, team, leads, agentAsks, suppliers, products, prices, quotes, stock, customers, agents,
      presets: (settings[0] && settings[0].presets) || {}, log, apartLog: apartLog.filter((x) => x.after && Array.isArray(x.after.keptApart)),
      handoffs, misses, mutes, names, twins, apps, proposals, pricesAsked: pricesAsked(s, now), now,
    };
  } catch (e) { return readFail(e); }
}

/** One lead as the server has it now (sourcing.html:1396 saveLead re-reads its requests first). */
export async function readLead(sb: Sb, s: Session, id: string): Promise<Row | null> {
  let r: Row;
  try { r = await sb.from('sourcing_leads').select('*').eq('shop_id', s.shopId).eq('id', id).maybeSingle(); } catch (e) { return readFail(e); }
  if (r.error) readFail(r.error);
  return r.data || null;
}
