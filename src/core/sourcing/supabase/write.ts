/*
 * Sourcing's writes on an ask and on the price list, as sourcing.html makes them
 * (docs/spec/04-screens-sourcing-data.md §3). Clean-up, searches and suppliers are in tidy.ts.
 *
 * Every lead write re-reads the lead first and keeps the requests the server has (sourcing.html:1396
 * saveLead + 1390 mergeRequests: Sales may have added one meanwhile), then writes the stage the
 * books now show (rules.ts stageOf → bookStatus).
 */
import { dataError } from '../../datasource.ts';
import { dayOf } from '../../time.ts';
import type { Session } from '../../types.ts';
import type { Row, Sb } from '../../supabase/client.ts';
import { sameAsk } from '../match.ts';
import { dueFor } from '../prices.ts';
import { bookStatus, stageOf } from '../rules.ts';
import type { Heard, ListForm, PriceCheck, PriceIn } from '../source.ts';
import type { SourcingBooks } from '../types.ts';
import { readFail, readLead } from './read.ts';
import { askOf, tiersOf, type Raw } from './rows.ts';

/** A write's answer, or its refusal in words (no signal, refused, missing). */
export async function ok<T = Row>(q: PromiseLike<Row>): Promise<T> {
  let r: Row;
  try { r = await q; } catch (e) { return readFail(e); }
  if (r && r.error) readFail(r.error);
  return (r ? r.data : null) as T;
}

/** The owner's log (0123), sourcing.html:1440 logDecision: never blocks the work it describes. */
export async function logIt(sb: Sb, s: Session, task: string, what: string, o: { amount?: number | null; ref?: Row | null; before?: Row | null; after?: Row | null } = {}): Promise<void> {
  try {
    await sb.from('decision_log').insert({ shop_id: s.shopId, by: s.userId, by_name: s.name, role: s.role, task, what, amount: o.amount ?? null, ref: o.ref || null, before: o.before || null, after: o.after || null });
  } catch (_e) { /* the work stands; the log line is lost (sourcing.html said so in a toast) */ }
}

/** The server's id allocators (0032 / 0034), sourcing.html:1364 issueRowId, 1372 issueEntityId. */
export async function rowId(sb: Sb, s: Session, kind: string, floor: number): Promise<number> {
  const d = await ok<Row>(sb.rpc('next_row_id_blocks', { p_shop_id: s.shopId, p_kinds: [kind], p_count: 1, p_floors: { [kind]: floor } }));
  if (!d || d[kind] == null) throw dataError('refused', 'No id came back for ' + kind);
  return Number(d[kind]);
}
export async function entityId(sb: Sb, s: Session, kind: string, prefix: string, taken: Row[]): Promise<string> {
  const rx = new RegExp('^' + prefix + '(\\d+)$');
  let floor = 0;
  taken.forEach((r) => { const m = rx.exec(String(r.id || '')); if (m) floor = Math.max(floor, Number(m[1])); });
  let id = String(await ok(sb.rpc('next_entity_id', { p_shop_id: s.shopId, p_kind: kind, p_prefix: prefix, p_pad: 3, p_floor: floor })));
  const ids = new Set(taken.map((r) => String(r.id)));
  let n = Number((rx.exec(id) || [])[1]) || floor + 1;
  while (ids.has(id)) { n++; id = prefix + String(n).padStart(3, '0'); }
  return id;
}

const reqKey = (r: Row) => [r.at || '', r.source || '', r.customerId || '', r.orderId || ''].join('|');
/** sourcing.html:1390 mergeRequests: the server's list is the base; this phone's entries replace their match or join it. */
function mergeRequests(server: Row[], local: Row[]): Row[] {
  const out = (server || []).slice(), at = new Map(out.map((r, i) => [reqKey(r), i]));
  (local || []).forEach((r) => { const i = at.get(reqKey(r)); if (i == null) { at.set(reqKey(r), out.length); out.push(r); } else out[i] = r; });
  return out;
}

/** Change one lead on the copy the server holds now, settle its stage, write it back. */
async function changeLead(sb: Sb, s: Session, raw: Raw, b: SourcingBooks, id: string, now: number, fn: (l: Row) => void): Promise<Row> {
  const cur = await readLead(sb, s, id);
  if (!cur) throw dataError('missing', 'That ask has gone');
  const l: Row = structuredClone(cur);
  fn(l);
  l.requests = mergeRequests(cur.requests || [], l.requests || []);
  const a = askOf(raw, l, b);
  if (a && l.status !== 'listed' && !l.voided) {
    const to = bookStatus(stageOf(a));
    if (to !== l.status) { l.status = to; l.stage_entered_at = now; }
  }
  await ok(sb.from('sourcing_leads').update({ requests: l.requests, candidates: l.candidates || [], status: l.status, stage_entered_at: l.stage_entered_at, name: l.name, product_id: l.product_id ?? null, graduated_at: l.graduated_at ?? null, voided: !!l.voided, dropped_reason: l.dropped_reason ?? null, dropped_at: l.dropped_at ?? null, assigned_staff_id: l.assigned_staff_id ?? null }).eq('shop_id', s.shopId).eq('id', id));
  return l;
}

/** sourcing.html:1643 candidateFor: the supplier on the lead, added when not there yet. */
function candidate(l: Row, sid: string, sup: Row | undefined, now: number): Row {
  l.candidates = Array.isArray(l.candidates) ? l.candidates : [];
  let c = l.candidates.find((x: Row) => !x.kind && String(x.supplierId) === sid);
  if (!c) {
    c = { id: 'C' + now.toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase(), at: new Date(now).toISOString(), role: 'supplier', supplierId: sid, supplierName: sup ? sup.name : '', phone: sup ? sup.phone || '' : '', where: sup ? sup.location || '' : '', note: '', unit: '', tiers: [], skus: [], packQty: 0, packUnit: '', supplierSku: '', leadTimeDays: null, packOverrides: [], piecesPerUnit: null, variantOverrides: [] };
    l.candidates.push(c);
  }
  return c;
}

const iso = (t: number) => new Date(t).toISOString();
const newLeadId = (now: number) => 'SRC-' + now.toString(36).toUpperCase() + Math.random().toString(36).slice(2, 4).toUpperCase();

/** An agent's ask Moses starts: it becomes a lead, and the agent's row is done (sourcing.html:1726 setAgentRequest, 3486). */
async function leadForAgent(sb: Sb, s: Session, raw: Raw, arId: string, now: number): Promise<string> {
  const r = raw.agentAsks.find((x) => String(x.id) === arId);
  if (!r) throw dataError('missing', 'That ask has gone');
  const id = newLeadId(now);
  const req = { at: iso(now), source: 'agent_request', agentId: r.agent_id, agentRequestId: r.id, customerName: r.client_name || '', qty: r.qty ?? null, by: s.userId };
  await ok(sb.from('sourcing_leads').insert({ id, shop_id: s.shopId, name: String(r.words || '').trim(), notes: null, status: 'asked', created_at: iso(now), stage_entered_at: now, requests: [req], candidates: [] }));
  await ok(sb.from('agent_requests').update({ status: 'done', resolved_at: iso(now), resolved_by: s.userId }).eq('shop_id', s.shopId).eq('id', r.id));
  return id;
}

/** The lead an ask is written on: an agent's ask nobody has started becomes one first. */
const leadOf = (sb: Sb, s: Session, raw: Raw, id: string, now: number): Promise<string> => (id.startsWith('agent:') ? leadForAgent(sb, s, raw, id.slice(6), now) : Promise.resolve(id));

/** The one message went: each ask in it marked asked of this supplier (sourcing.html:3032); their due prices asked (on the phone). */
export async function ask(sb: Sb, s: Session, raw: Raw, b: SourcingBooks, sid: string, askIds: string[], now: number): Promise<void> {
  const sup = raw.suppliers.find((x) => String(x.id) === sid);
  if (!sup) throw dataError('missing', 'No such supplier');
  for (const askId of askIds) {
    const id = await leadOf(sb, s, raw, askId, now);
    await changeLead(sb, s, raw, b, id, now, (l) => {
      const c = candidate(l, sid, sup, now);
      c.askedAt = iso(now);
    });
  }
}

function quoted(c: Row, p: PriceIn, now: number): void {
  Object.assign(c, { unit: p.unit, packUnit: p.packUnit || '', packQty: p.packQty || 0, piecesPerUnit: null, tiers: [{ minQty: p.forPack && p.packQty ? p.packQty : 1, price: Math.round(p.price) }], quotedAt: iso(now), askedAt: c.askedAt || iso(now), validDays: Number(c.validDays) || 7 });
  delete c.noStock; delete c.cantAt;
}

/** Their price (sourcing.html:7818 Quote save): the unit, the pack, the price for one unit, quoted now, valid 7 days. */
export async function pricesIn(sb: Sb, s: Session, raw: Raw, b: SourcingBooks, sid: string, prices: PriceIn[], now: number): Promise<void> {
  const sup = raw.suppliers.find((x) => String(x.id) === sid);
  for (const p of prices) {
    if (!(p.price > 0)) throw dataError('refused', 'Type their price first', 'noprice');
    await changeLead(sb, s, raw, b, p.askId, now, (l) => {
      const c = candidate(l, sid, sup, now);
      quoted(c, p, now);
    });
  }
}

export async function notFound(sb: Sb, s: Session, raw: Raw, b: SourcingBooks, sid: string, askId: string, now: number): Promise<void> {
  const sup = raw.suppliers.find((x) => String(x.id) === sid);
  await changeLead(sb, s, raw, b, askId, now, (l) => { const c = candidate(l, sid, sup, now); c.noStock = true; c.askedAt = c.askedAt || iso(now); });
}

/** sourcing.html:1310 deriveWholesaleRetail: the retail tier under the pack, the wholesale at or over it. */
function derive(tiers: { minQty: number; price: number }[], packQty: number): { wholesale: number | null; retail: number | null } {
  const sorted = tiers.slice().sort((a, b) => a.minQty - b.minQty);
  const retail = sorted.find((t) => packQty === 0 || t.minQty < packQty), wholesale = packQty > 0 ? sorted.find((t) => t.minQty >= packQty) : undefined;
  return { wholesale: wholesale ? wholesale.price : null, retail: retail ? retail.price : null };
}

/**
 * What a new figure writes. It stays on the side of the list the row keeps its price on: 0128 and 0138 cost a line
 * by side, and a wholesale-only row turned to retail sold at the other markup (the private shop test, 28 Dec 2026).
 */
function figures(r: Row, tiers: { minQty: number; price: number }[]): Row {
  const d = derive(tiers, Number(r.pack_qty) || 0), whole = num0(r.wholesale), ret = num0(r.retail);
  if (whole != null && ret == null && d.wholesale == null) return { tiers: Array.isArray(r.tiers) && r.tiers.length ? tiers : [], wholesale: tiers[0].price, retail: null };
  return { tiers, wholesale: d.wholesale, retail: d.retail };
}
const num0 = (v: unknown): number | null => (v == null || v === '' ? null : Number(v));

/**
 * Today's share: still right (only its day moves: a check changes no figure), or the new figure (sourcing.html:1742 confirmPrice, price.confirm). The row is
 * dated today, 'confirmed', with who confirmed it on the row (0125 confirmed_by, confirmed_via), so a check needs no
 * log line to say who. Only a moved figure writes an owner's-log line (handover D8; sourcing.html logged
 * every check). Price up pushes Ruth "Cost up" (0194).
 */
async function confirm(sb: Sb, s: Session, raw: Raw, priceId: string, price: number | null, now: number): Promise<void> {
  const r = raw.prices.find((x) => String(x.id) === priceId);
  if (!r) throw dataError('missing', 'That price has gone');
  const before = tiersOf(r);
  // A new figure keeps the quantity it is for: a carton price typed again stays a carton price.
  const tiers = price == null ? before : [{ minQty: before[0] ? before[0].minQty : 1, price: Math.round(price) }, ...before.slice(1)];
  if (!tiers.length || !(tiers[0].price > 0)) throw dataError('refused', 'A price needs a figure', 'noprice');
  await ok(sb.from('prices').update({ ...(price == null ? {} : figures(r, tiers)), date: dayOf(now), price_source: 'confirmed', last_asked_at: null, confirmed_by: s.userId, confirmed_via: 'sourcing' }).eq('shop_id', s.shopId).eq('id', r.id));
  if (price != null && before[0] && before[0].price !== tiers[0].price) {
    const sup = raw.suppliers.find((x) => String(x.id) === String(r.supplier_id)), p = raw.products.find((x) => String(x.id) === String(r.product_id));
    await logIt(sb, s, 'price.confirm', `${p ? p.name : r.product_id} at ${sup ? sup.name : r.supplier_id}: ${before[0].price.toLocaleString('en-US')} → ${tiers[0].price.toLocaleString('en-US')}`,
      { amount: tiers[0].price, ref: { table: 'prices', id: r.id }, before: { tiers: before, date: r.date, priceSource: r.price_source }, after: { tiers, how: 'whatsapp' } });
  }
}

export async function pricesSame(sb: Sb, s: Session, raw: Raw, b: SourcingBooks, sid: string, now: number): Promise<void> {
  for (const r of dueFor(b, now, sid)) await confirm(sb, s, raw, r.id, null, now);
}
export async function pricesChecked(sb: Sb, s: Session, raw: Raw, checks: PriceCheck[], now: number): Promise<void> {
  for (const c of checks) await confirm(sb, s, raw, c.priceId, c.price, now);
}

/** An item on the list (markups 0: it sells at the shop's default until Ruth sets its own), then a price row per supplier with a price. */
export async function putOnList(sb: Sb, s: Session, raw: Raw, x: { pid: string; name: string; aisle: string; notes?: string | null; image?: string | null }, cands: Row[], now: number): Promise<string> {
  let pid = x.pid;
  if (!pid) {
    pid = await entityId(sb, s, 'product', 'P', raw.products);
    await ok(sb.from('products').insert({
      shop_id: s.shopId, id: pid, name: x.name, type: 'simple', category: x.aisle || null, subcategory: null, notes: x.notes || null, short_description: null, image: x.image || null,
      wholesale_markup_type: 'percent', wholesale_markup_value: 0, retail_markup_type: 'percent', retail_markup_value: 0, stock_wholesale_markup_type: 'percent', stock_wholesale_markup_value: 0,
      stock_retail_markup_type: 'percent', stock_retail_markup_value: 0, agent_discount_wholesale_pct: null, agent_discount_retail_pct: null, variant_attributes: [], variants: [],
    }));
  }
  let floor = Math.max(0, ...raw.prices.map((p) => Number(p.id) || 0));
  for (const c of cands) {
    const tiers = c.tiers.map((t: Row) => ({ minQty: Math.max(1, Number(t.minQty) || 1), price: Number(t.price) || 0 })).filter((t: Row) => t.price > 0);
    const had = raw.prices.find((p) => String(p.product_id) === pid && p.variant_idx == null && String(p.supplier_id) === String(c.supplierId));
    const id = had ? had.id : (floor = await rowId(sb, s, 'row:price', floor));
    const d = derive(tiers, Number(c.packQty) || 0);
    await ok(sb.from('prices').upsert({ id, shop_id: s.shopId, product_id: pid, variant_idx: null, supplier_id: c.supplierId, wholesale: d.wholesale, retail: d.retail, date: dayOf(now), unit: String(c.unit || 'pc'), pack_unit: String(c.packUnit || ''), pack_qty: Number(c.packQty) || 0, pieces_per_unit: null, price_source: 'manual', out_of_stock: false, supplier_sku: null, out_of_stock_since: null, tiers }, { onConflict: 'id' }));
  }
  return pid;
}

/** What makes a lead Listed: its item, when, how it is held, its aisle and Moses's markup idea. */
export function asListed(l: Row, name: string, pid: string, f: ListForm, s: Session, now: number): Row {
  const cands: Row[] = Array.isArray(l.candidates) ? l.candidates : [], had = cands.find((c) => c.kind === 'meta');
  const meta: Row = { ...(had || { kind: 'meta' }), hold: { kind: f.hold === 'stock' ? 'stock' : 'special', at: iso(now) }, aisle: f.aisle };
  if (f.idea != null) meta.markupSuggestion = { pct: f.idea, kind: 'wholesale', by: s.userId };
  return { name, product_id: pid, graduated_at: iso(now), status: 'listed', stage_entered_at: now, candidates: had ? cands.map((c) => (c === had ? meta : c)) : [...cands, meta] };
}

/**
 * List it (sourcing.html:1663 listLead, the console's graduateSourcingLead): the product first (markups 0:
 * it sells at the shop's default until Ruth sets its own), then a price row per supplier with a price, then
 * the lead Listed. Ruth's "New item to price" push is 0194's.
 */
export async function list(sb: Sb, s: Session, raw: Raw, b: SourcingBooks, askId: string, f: ListForm, now: number): Promise<void> {
  const name = f.name.trim();
  if (!name) throw dataError('refused', 'Name it to list', 'noname');
  const cur = await readLead(sb, s, askId);
  if (!cur) throw dataError('missing', 'That ask has gone');
  const cands: Row[] = (cur.candidates || []).filter((c: Row) => !c.kind && !c.noStock && c.supplierId && Array.isArray(c.tiers) && c.tiers.some((t: Row) => Number(t.price) > 0));
  if (!cands.length) throw dataError('refused', 'No supplier has a price yet', 'noprice');
  const pid = await putOnList(sb, s, raw, { pid: cur.product_id ? String(cur.product_id) : '', name, aisle: f.aisle, notes: cur.notes, image: cur.image }, cands, now);
  await changeLead(sb, s, raw, b, askId, now, (l) => { Object.assign(l, asListed(l, name, pid, f, s, now)); });
  const cost = Math.min(...cands.map((c) => Number(c.tiers[0].price) || Infinity));
  await logIt(sb, s, 'product.edit', `Listed “${name}” from ${cands.length} supplier${cands.length === 1 ? '' : 's'} — sells at the shop's default; the Manager sets its own markup`,
    { amount: Number.isFinite(cost) ? cost : null, ref: { table: 'products', id: pid }, after: { leadId: askId, suppliers: cands.map((c) => c.supplierId), hold: f.hold, idea: f.idea } });
}

/** Drop (sourcing.html:1624 dropLead): Not found · {reason}. A listed ask cannot be dropped. */
export async function drop(sb: Sb, s: Session, raw: Raw, b: SourcingBooks, askId: string, reason: string, now: number): Promise<void> {
  const why = reason.trim() || 'No supplier has it', id = await leadOf(sb, s, raw, askId, now);
  await changeLead(sb, s, raw, b, id, now, (l) => {
    if (l.status === 'listed') throw dataError('refused', 'It is listed already', 'listed');
    Object.assign(l, { voided: true, dropped_reason: why, dropped_at: iso(now) });
  });
  await logIt(sb, s, 'sourcing.lead', `Dropped “${(b.asks.find((a) => a.id === askId) || { name: askId }).name}” — ${why}`, { ref: { table: 'sourcing_leads', id } });
}

/** What Moses heard (sourcing.html:1536 captureAsk): joins an open ask of the same words, else a new one. `sid`: the shop he saw it at; the price he saw is their quote. */
export async function capture(sb: Sb, s: Session, raw: Raw, b: SourcingBooks, h: Heard, now: number, sid: string | null = null): Promise<string> {
  const words = h.words.trim();
  if (!words) throw dataError('refused', 'Say what they asked for', 'nowords');
  const req: Row = { at: iso(now), source: h.how === 'spotted' ? 'spotted' : 'sourcing', customerId: h.customerId, customerName: h.client || '', phone: '', variant: '', qty: h.qty, unit: h.unit, orderId: null, conversationId: null, note: '', by: s.userId, ...(h.shop ? { shop: h.shop } : {}) };
  const open = b.asks.filter((a) => !a.dropped && a.status !== 'listed');
  const same = h.join === undefined ? sameAsk(open, words) : open.find((a) => a.id === h.join) || null;
  const seenAt = (l: Row): void => {
    if (!sid) { if (h.rival) l.candidates = [...(l.candidates || []), { kind: 'rival', price: h.rival, at: iso(now), ...(h.rivalPer ? { unit: h.rivalPer.unit, packUnit: h.rivalPer.packUnit, packQty: h.rivalPer.packQty, forPack: h.rivalPer.forPack, said: h.rivalPer.said } : {}) }]; return; }
    const c = candidate(l, sid, raw.suppliers.find((x) => String(x.id) === sid) || { name: h.shop }, now), p = h.rivalPer;
    if (p) quoted(c, { askId: '', price: p.price, unit: p.unit, packUnit: p.packUnit, packQty: p.packQty, forPack: p.forPack }, now);
  };
  const cands: Row[] = h.suppliers.filter((x) => x !== sid).map((sid) => ({ id: 'C' + sid, at: iso(now), role: 'supplier', supplierId: sid, tiers: [] }));
  if (same) {
    const to = await leadOf(sb, s, raw, same.id, now);
    await changeLead(sb, s, raw, b, to, now, (l) => { l.requests = [...(l.requests || []), req]; seenAt(l); });
    return to;
  }
  const id = newLeadId(now), fresh: Row = { candidates: cands };
  seenAt(fresh);
  // One supplier, asked and priced (stageOf): it is Priced from the start.
  await ok(sb.from('sourcing_leads').insert({ id, shop_id: s.shopId, name: words, notes: null, status: sid && h.rivalPer ? 'priced' : 'asked', created_at: iso(now), stage_entered_at: now, requests: [req], candidates: fresh.candidates }));
  return id;
}
