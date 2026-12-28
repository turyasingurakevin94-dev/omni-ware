/*
 * Sourcing's tidy writes, as sourcing.html makes them (docs/spec/04-screens-sourcing-data.md §3c–3e):
 * searches that found nothing, clean-up (merge, items, the Buyer's fix, aisles), suppliers, prices a day.
 */
import { dataError } from '../../datasource.ts';
import type { Session } from '../../types.ts';
import { isMissing, type Row, type Sb } from '../../supabase/client.ts';
import { sellsLike } from '../match.ts';
import type { SourcingBooks } from '../types.ts';
import type { Raw } from './rows.ts';
import { entityId, logIt, ok } from './write.ts';

const iso = (t: number) => new Date(t).toISOString();
const dup = (e: unknown) => /duplicate|unique/i.test(String((e as { message?: string } | null)?.message || e));

/** A name taught, once (a duplicate is no error: it is taught already). */
async function teach(sb: Sb, s: Session, word: string, productId: string): Promise<void> {
  const r: Row = await sb.from('item_names').insert({ shop_id: s.shopId, word: word.slice(0, 60), product_id: productId }).then((x: Row) => x, (e: unknown) => ({ error: e }));
  if (r.error && !dup(r.error)) await ok(Promise.resolve(r));
}

/** Same (sourcing.html:3615 teach): every spelling searched becomes a name of the item (item_names, product.edit). */
export async function missSame(sb: Sb, s: Session, raw: Raw, norms: string[], productId: string): Promise<void> {
  const p = raw.products.find((x) => String(x.id) === productId);
  if (!p) throw dataError('missing', 'No such item');
  for (const w of [...new Set(norms)]) await teach(sb, s, w, productId);
  await logIt(sb, s, 'product.edit', `“${norms[0]}”${norms.length > 1 ? ` and ${norms.length - 1} more spelling${norms.length > 2 ? 's' : ''}` : ''} now find ${p.name} in search`, { ref: { table: 'products', id: productId }, after: { names: norms } });
}

/**
 * Ask for it (handover D2): a new ask whose requests are the searchers, so they hear at Found and Listed.
 * Sales searchers as 'sourcing.ask' requests with their login (request.listed reaches `by`); agents as
 * 'agent'; the website as 'web'. Before, "Hunt it" made an ask with Moses alone on it (sourcing.html:3507).
 */
export async function missAskFor(sb: Sb, s: Session, raw: Raw, b: SourcingBooks, label: string, norms: string[], now: number): Promise<string> {
  const ms = raw.misses.filter((m) => norms.includes(String(m.norm || String(m.words || '').toLowerCase())));
  const seen = new Set<string>();
  const requests = ms.flatMap((m) => {
    const src = String(m.source || 'sales'), k = src + ':' + (m.by_user || m.agent_id || '');
    if (seen.has(k)) return [];
    seen.add(k);
    const base = { at: m.at, customerName: m.client_name || '', qty: null, note: 'Found nothing · ' + label };
    return [src === 'web' ? { ...base, source: 'web' } : src === 'agent' ? { ...base, source: 'agent', agentId: m.agent_id } : { ...base, source: 'sourcing.ask', by: m.by_user }];
  });
  const id = 'SRC-' + now.toString(36).toUpperCase() + Math.random().toString(36).slice(2, 4).toUpperCase();
  const cands = sellsLike(label, b).map((sid) => ({ id: 'C' + sid, at: iso(now), role: 'supplier', supplierId: sid, tiers: [] }));
  await ok(sb.from('sourcing_leads').insert({ id, shop_id: s.shopId, name: label.trim(), notes: null, status: 'asked', created_at: iso(now), stage_entered_at: now, requests: requests.length ? requests : [{ at: iso(now), source: 'sourcing', by: s.userId }], candidates: cands }));
  return id;
}

/** Not ours (sourcing.html:3652 setAside): the words set aside until 10 more people search them. */
export async function missNotOurs(sb: Sb, s: Session, norms: string[]): Promise<void> {
  await ok(sb.from('search_mutes').insert({ shop_id: s.shopId, words: norms, by_user: s.userId }));
  await logIt(sb, s, 'sourcing.lead', `Set aside “${norms[0]}”: not something we stock`, { after: { muted: norms } });
}

/** Merge (sourcing.html:9456): merge_suppliers (0145) moves prices, asks and orders and writes the log line itself. */
export async function merge(sb: Sb, s: Session, keep: string, fold: string): Promise<void> {
  if (keep === fold) throw dataError('refused', 'Pick two suppliers', 'pair');
  await ok(sb.rpc('merge_suppliers', { p_shop_id: s.shopId, p_keep: keep, p_fold: fold }));
}

/** Different suppliers (sourcing.html:9465 apart): a supplier.edit line; the pair is not shown again. */
export async function keepApart(sb: Sb, s: Session, raw: Raw, a: string, b: string): Promise<void> {
  const name = (id: string) => (raw.suppliers.find((x) => String(x.id) === id) || { name: id }).name;
  const r: Row = await sb.from('decision_log').insert({ shop_id: s.shopId, by: s.userId, by_name: s.name, role: s.role, task: 'supplier.edit', what: `Kept apart: ${name(a)} and ${name(b)} are two suppliers`, ref: { table: 'suppliers', ids: [a, b] }, after: { keptApart: [a, b] } });
  if (r && r.error) await ok(Promise.resolve(r));
}

async function closeFix(sb: Sb, s: Session, fixId: string | null): Promise<void> {
  if (!fixId) return;
  // sourcing.html:1338 closeFix: a refused update (the task switched off) is no error, just no row.
  const rows = await ok<Row[]>(sb.from('buyer_handoffs').update({ status: 'done' }).eq('shop_id', s.shopId).eq('id', fixId).select('id'));
  if (Array.isArray(rows) && !rows.length) throw dataError('refused', 'That needs the owner to switch it on for you', 'task');
}

/** sourcing.html:3736 itJudge: the verdict once (a < b), the other name taught as a name of the one kept; the flag closed. */
async function judge(sb: Sb, s: Session, raw: Raw, x: string, y: string, verdict: 'same' | 'different', keep: string | null, fixId: string | null): Promise<void> {
  const [a, b] = x < y ? [x, y] : [y, x];
  await ok(sb.from('item_twins').insert({ shop_id: s.shopId, a, b, verdict, keep, handoff_id: fixId, by_user: s.userId }));
  const pa = raw.products.find((p) => String(p.id) === x), pb = raw.products.find((p) => String(p.id) === y);
  if (verdict === 'same' && keep) { const other = keep === x ? pb : pa; if (other) await teach(sb, s, String(other.name).trim().toLowerCase(), keep); }
  if (fixId) await closeFix(sb, s, fixId).catch(() => undefined);
  const n = (p: Row | undefined, id: string) => (p ? p.name : id);
  await logIt(sb, s, 'product.edit', verdict === 'same' ? `“${n(keep === x ? pb : pa, '')}” and “${n(keep === x ? pa : pb, '')}” are one item` : `“${n(pa, x)}” and “${n(pb, y)}” are different items`,
    { ref: { table: 'products', id: keep || a }, after: { twins: [a, b], verdict, keep } });
}
export const sameItem = (sb: Sb, s: Session, raw: Raw, keep: string, other: string, fixId: string | null) => judge(sb, s, raw, keep, other, 'same', keep, fixId);
export const differentItems = (sb: Sb, s: Session, raw: Raw, x: string, y: string, fixId: string | null) => judge(sb, s, raw, x, y, 'different', null, fixId);

/** Apply (flow.md Job 4): the Buyer's was → now written on the supplier, the hand-off done. Before, Moses retyped it. */
export async function applyFix(sb: Sb, s: Session, raw: Raw, fixId: string): Promise<void> {
  const h = raw.handoffs.find((x) => String(x.id) === fixId);
  if (!h) throw dataError('refused', 'Applied already', 'done');
  const sid = String((h.payload && h.payload.supplierId) || h.ref || '');
  const sup = raw.suppliers.find((x) => String(x.id) === sid);
  if (!sup) throw dataError('missing', 'No such supplier');
  const patch: Row = {};
  (h.payload.fixes || []).forEach((f: Row) => { if (f.field === 'phone') patch.phone = f.now; if (f.field === 'name') patch.name = f.now; if (f.field === 'place' || f.field === 'location') patch.location = f.now; });
  if (Object.keys(patch).length) await ok(sb.from('suppliers').update(patch).eq('shop_id', s.shopId).eq('id', sid));
  await closeFix(sb, s, fixId);
  await logIt(sb, s, 'supplier.edit', `${sup.name}: applied the Buyer's fix (${Object.keys(patch).join(', ') || 'nothing to change'})`, { ref: { table: 'suppliers', id: sid }, before: { phone: sup.phone, name: sup.name, location: sup.location }, after: patch });
}

/** Move to {aisle} (sourcing.html:1949 saveProductDetails, product.edit: never its markup). */
export async function moveAisle(sb: Sb, s: Session, raw: Raw, productId: string, aisle: string): Promise<void> {
  const p = raw.products.find((x) => String(x.id) === productId);
  if (!p) throw dataError('missing', 'No such item');
  await ok(sb.from('products').update({ category: aisle.trim() || null }).eq('shop_id', s.shopId).eq('id', productId));
  await logIt(sb, s, 'product.edit', `Edited “${p.name}”: aisle`, { ref: { table: 'products', id: productId }, before: { category: p.category }, after: { category: aisle } });
}

/** A new supplier (sourcing.html:1416 newSupplier): one of the same name is the one; else an S-id and the row. */
export async function addSupplier(sb: Sb, s: Session, raw: Raw, name: string, phone: string, place: string): Promise<string> {
  const n = name.trim();
  if (!n) throw dataError('refused', 'Type their name', 'noname');
  const had = raw.suppliers.find((x) => String(x.name || '').trim().toLowerCase().replace(/\s+/g, ' ') === n.toLowerCase().replace(/\s+/g, ' '));
  if (had) return String(had.id);
  const id = await entityId(sb, s, 'supplier', 'S', raw.suppliers);
  await ok(sb.from('suppliers').insert({ shop_id: s.shopId, id, name: n, phone: phone || null, phone2: null, location: place || null, shop_no: null, notes: null }));
  return id;
}

export async function editSupplier(sb: Sb, s: Session, id: string, patch: { name?: string; phone?: string; place?: string }): Promise<void> {
  const row: Row = {};
  if (patch.name != null) { if (!patch.name.trim()) throw dataError('refused', 'Type their name', 'noname'); row.name = patch.name.trim(); }
  if (patch.phone != null) row.phone = patch.phone.trim() || null;
  if (patch.place != null) row.location = patch.place.trim() || null;
  if (Object.keys(row).length) await ok(sb.from('suppliers').update(row).eq('shop_id', s.shopId).eq('id', id));
}

/** Prices a day (sourcing.html:7259): set_prices_per_day (0145) writes the owner's-log line itself. */
export async function setPerDay(sb: Sb, s: Session, n: number): Promise<void> {
  if (!(n >= 1)) throw dataError('refused', 'At least 1 a day', 'range');
  await ok(sb.rpc('set_prices_per_day', { p_shop_id: s.shopId, p_per_day: Math.round(n) }));
}

/**
 * Send to Sales (handover D1): 0194's send_to_sales pushes the client's own salesperson "{client} wants {item}"
 * (else Sales on duty). Before 0194 is in, the function is missing: refused as 'needs-0194'.
 */
export async function sendToSales(sb: Sb, s: Session, productId: string, customerId: string | null, client: string | null): Promise<void> {
  const r: Row = await Promise.resolve(sb.rpc('send_to_sales', { p_shop: s.shopId, p_product_id: productId, p_variant_idx: null, p_customer_id: customerId, p_customer_name: client }))
    .then((x: Row) => x, (e: unknown) => ({ error: e }));
  if (r && r.error && isMissing(r.error)) {
    throw dataError('refused', 'Send to Sales comes with the next update (0194)', 'needs-0194');
  }
  await ok(Promise.resolve(r));
}
