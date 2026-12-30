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
import type { Heard, ListForm, PriceCheck, PriceIn, SeenFor } from '../source.ts';
import type { SourcingBooks } from '../types.ts';
import { readFail, readLead } from './read.ts';
import { askOf, sizesOf, tiersOf, type Raw } from './rows.ts';
import { cleanSize, kindOf, sizeAt, withSizes, type SizeSeen } from '../sizes.ts';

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
  await ok(sb.from('sourcing_leads').update({ requests: l.requests, candidates: l.candidates || [], ...(JSON.stringify(l.variant_attrs || []) !== JSON.stringify(cur.variant_attrs || []) ? { variant_attrs: l.variant_attrs } : {}), status: l.status, stage_entered_at: l.stage_entered_at, name: l.name, product_id: l.product_id ?? null, graduated_at: l.graduated_at ?? null, voided: !!l.voided, dropped_reason: l.dropped_reason ?? null, dropped_at: l.dropped_at ?? null, assigned_staff_id: l.assigned_staff_id ?? null }).eq('shop_id', s.shopId).eq('id', id));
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

/** A photo to the shop's product-images folder (0074), its public link: as a photo from Sales goes. */
async function uploadPhoto(sb: Sb, s: Session, photo: Blob, now: number): Promise<string> {
  const ext = /png/.test(photo.type) ? 'png' : /webp/.test(photo.type) ? 'webp' : 'jpg';
  const name = (typeof crypto !== 'undefined' && crypto.randomUUID && crypto.randomUUID()) || String(now), path = `${s.shopId}/${name}.${ext}`;
  await ok(sb.storage.from('product-images').upload(path, photo, { contentType: photo.type || 'image/jpeg' }));
  return String(sb.storage.from('product-images').getPublicUrl(path).data.publicUrl);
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

const TWO_KINDS = 'It comes in two kinds of size: add this one on the console';
/** The sizes seen put on the lead: new ones after those it has (a price is kept by its size's place). */
function addSizes(l: Row, seen: SizeSeen[]): void {
  if (!seen.length) return;
  const attrs: Row[] = Array.isArray(l.variant_attrs) ? l.variant_attrs : [], names = seen.map((x) => cleanSize(x.size));
  if (attrs.length > 1) { if (names.some((n) => sizeAt(sizesOf(l), n) < 0)) throw dataError('refused', TWO_KINDS, 'twokinds'); return; }
  const had = sizesOf(l), all = withSizes(had, names);
  l.variant_attrs = [{ name: attrs[0] ? attrs[0].name : kindOf(all), values: all }];
}
/** A supplier's price for each size seen, in that size's place, with its own packing. */
function quotedSizes(l: Row, c: Row, seen: SizeSeen[], now: number): void {
  const all = sizesOf(l), over: unknown[] = Array.isArray(c.variantOverrides) ? c.variantOverrides.slice() : [], packs: unknown[] = Array.isArray(c.packOverrides) ? c.packOverrides.slice() : [];
  const priced = seen.filter((x) => x.per);
  priced.forEach((x) => {
    const i = sizeAt(all, x.size), p = x.per as NonNullable<SizeSeen['per']>;
    over[i] = [{ minQty: p.forPack && p.packQty ? p.packQty : 1, price: Math.round(p.price) }];
    packs[i] = { unit: p.unit, packUnit: p.packUnit, packQty: p.packQty, piecesPerUnit: null };
  });
  if (!priced.length) return;
  const f = priced[0].per as NonNullable<SizeSeen['per']>;
  // No shared price (`tiers`): the console would lend it to the sizes nobody priced.
  Object.assign(c, { variantOverrides: Array.from({ length: all.length }, (_x, i) => over[i] || null), packOverrides: Array.from({ length: all.length }, (_x, i) => packs[i] || null), tiers: [], unit: f.unit, packUnit: f.packUnit, packQty: f.packQty, quotedAt: iso(now), askedAt: c.askedAt || iso(now), validDays: Number(c.validDays) || 7 });
  delete c.noStock; delete c.cantAt;
}

function quoted(c: Row, p: PriceIn, now: number): void {
  Object.assign(c, { unit: p.unit, packUnit: p.packUnit || '', packQty: p.packQty || 0, piecesPerUnit: null, tiers: [{ minQty: p.forPack && p.packQty ? p.packQty : 1, price: Math.round(p.price) }], quotedAt: iso(now), askedAt: c.askedAt || iso(now), validDays: Number(c.validDays) || 7 });
  delete c.noStock; delete c.cantAt;
}

/** Their price (sourcing.html:7818 Quote save): the unit, the pack, the price for one unit, quoted now, valid 7 days. */
export async function pricesIn(sb: Sb, s: Session, raw: Raw, b: SourcingBooks, sid: string, prices: PriceIn[], now: number): Promise<void> {
  const sup = raw.suppliers.find((x) => String(x.id) === sid);
  for (const p of prices) {
    const sized = (p.sizes || []).filter((x) => cleanSize(x.size) && x.per);
    if (!sized.length && !(p.price > 0)) throw dataError('refused', 'Type their price first', 'noprice');
    await changeLead(sb, s, raw, b, p.askId, now, (l) => {
      const c = candidate(l, sid, sup, now);
      // Size by size: each in its own place with its own packing; a size they gave none for stays empty.
      if (sized.length) { addSizes(l, sized); quotedSizes(l, c, sized, now); } else quoted(c, p, now);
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

/** The sizes crossed, as the product form crosses them: [{ Size: '5M' }, { Size: '7.5M' }]. */
const combosOf = (attrs: Row[]): Record<string, string>[] => (attrs.length ? attrs.reduce<Record<string, string>[]>((all, a) => all.flatMap((c) => a.values.map((v: string) => ({ ...c, [a.name]: String(v).trim() }))), [{}]) : []);
const hasFigure = (t: unknown): boolean => Array.isArray(t) && t.some((x: Row) => x && Number(x.price) > 0);

/** An item on the list (markups 0: it sells at the shop's default until Ruth sets its own), then a price row per supplier with a price. */
export async function putOnList(sb: Sb, s: Session, raw: Raw, x: { pid: string; name: string; aisle: string; notes?: string | null; image?: string | null; attrs?: Row[] }, cands: Row[], now: number): Promise<string> {
  let pid = x.pid;
  const attrs = (x.attrs || []).filter((a) => a && a.name && Array.isArray(a.values) && a.values.length), sizes = sizesOf({ variant_attrs: attrs });
  if (pid && sizes.length) throw dataError('refused', 'It is on the list already: add its sizes on the console', 'onlist');
  if (!pid) {
    pid = await entityId(sb, s, 'product', 'P', raw.products);
    await ok(sb.from('products').insert({
      shop_id: s.shopId, id: pid, name: x.name, type: sizes.length ? 'variable' : 'simple', category: x.aisle || null, subcategory: null, notes: x.notes || null, short_description: null, image: x.image || null,
      wholesale_markup_type: 'percent', wholesale_markup_value: 0, retail_markup_type: 'percent', retail_markup_value: 0, stock_wholesale_markup_type: 'percent', stock_wholesale_markup_value: 0,
      stock_retail_markup_type: 'percent', stock_retail_markup_value: 0, agent_discount_wholesale_pct: null, agent_discount_retail_pct: null, variant_attributes: attrs, variants: combosOf(attrs).map((combo) => ({ sku: Object.values(combo).join('-').toUpperCase().replace(/\s+/g, ''), combo, image: null, wholesaleMarkupType: 'percent', wholesaleMarkupValue: 0, retailMarkupType: 'percent', retailMarkupValue: 0 })),
    }));
  }
  let floor = Math.max(0, ...raw.prices.map((p) => Number(p.id) || 0));
  // A row for each supplier, and for each size they priced (index.html graduateSourcingLead).
  const rows = cands.flatMap((c) => {
    if (!sizes.length) return [{ c, vi: null as number | null, from: c.tiers as Row[], pack: c }];
    const own: unknown[] = Array.isArray(c.variantOverrides) ? c.variantOverrides : [], any = own.some((t) => Array.isArray(t) && t.length);
    return sizes.map((_s, i) => ({ c, vi: i as number | null, from: (Array.isArray(own[i]) ? own[i] : any ? [] : c.tiers || []) as Row[], pack: ((Array.isArray(c.packOverrides) && c.packOverrides[i]) || c) as Row })).filter((r) => r.from.some((t) => Number(t.price) > 0));
  });
  for (const { c, vi, from, pack } of rows) {
    const tiers = from.map((t: Row) => ({ minQty: Math.max(1, Number(t.minQty) || 1), price: Number(t.price) || 0 })).filter((t: Row) => t.price > 0);
    const had = raw.prices.find((p) => String(p.product_id) === pid && (vi == null ? p.variant_idx == null : String(p.variant_idx) === String(vi)) && String(p.supplier_id) === String(c.supplierId));
    const id = had ? had.id : (floor = await rowId(sb, s, 'row:price', floor));
    const d = derive(tiers, Number(pack.packQty) || 0);
    await ok(sb.from('prices').upsert({ id, shop_id: s.shopId, product_id: pid, variant_idx: vi == null ? null : String(vi), supplier_id: c.supplierId, wholesale: d.wholesale, retail: d.retail, date: dayOf(now), unit: String(pack.unit || c.unit || 'pc'), pack_unit: String(pack.packUnit || ''), pack_qty: Number(pack.packQty) || 0, pieces_per_unit: null, price_source: 'manual', out_of_stock: false, supplier_sku: null, out_of_stock_since: null, tiers }, { onConflict: 'id' }));
  }
  return pid;
}

/**
 * A price seen for an item on the list (Kevin, 30 Dec 2026: a listed item must be able to take another supplier).
 * The supplier's known price for that size moves as a checked price does (a rise tells Ruth, 0194); a new one is a
 * new row. A size the item did not have is added last, so no other size's place moves (prices and stock keep theirs).
 */
export async function priceFor(sb: Sb, s: Session, raw: Raw, x: SeenFor, sid: string, now: number): Promise<void> {
  const p = raw.products.find((y) => String(y.id) === x.productId);
  if (!p) throw dataError('missing', 'No such item');
  if (!(x.per && x.per.price > 0)) throw dataError('refused', 'Type their price first', 'noprice');
  const variants: Row[] = Array.isArray(p.variants) ? p.variants : [], attrs: Row[] = Array.isArray(p.variant_attributes) ? p.variant_attributes : [];
  let vi = x.vi, n = variants.length;
  const size = cleanSize(x.newSize || '');
  if (size) {
    if (!variants.length || attrs.length !== 1) throw dataError('refused', 'Add this size on the console', 'twokinds');
    const name = String(attrs[0].name), at = variants.findIndex((v) => v && v.combo && sizeAt([String(v.combo[name] ?? '')], size) === 0);
    if (at >= 0) vi = at;
    else {
      const more = { sku: size.toUpperCase().replace(/\s+/g, ''), combo: { [name]: size }, image: null, wholesaleMarkupType: 'percent', wholesaleMarkupValue: 0, retailMarkupType: 'percent', retailMarkupValue: 0 };
      await ok(sb.from('products').update({ variant_attributes: [{ ...attrs[0], values: [...(Array.isArray(attrs[0].values) ? attrs[0].values : []), size] }], variants: [...variants, more] }).eq('shop_id', s.shopId).eq('id', p.id));
      await logIt(sb, s, 'product.edit', `Edited “${p.name}”: size ${size} added`, { ref: { table: 'products', id: p.id }, after: { size } });
      vi = variants.length; n += 1;
    }
  }
  if (variants.length ? vi == null || vi < 0 || vi >= n : vi != null) throw dataError('refused', variants.length ? 'Which size?' : 'This item has one kind', 'nosize');
  const per = x.per, tiers = [{ minQty: per.forPack && per.packQty ? per.packQty : 1, price: Math.round(per.price) }];
  const pack = { unit: per.unit, pack_unit: per.packUnit || '', pack_qty: per.packQty || 0 };
  const same = (r: Row) => String(r.product_id) === String(p.id) && String(r.supplier_id) === sid && (vi == null ? r.variant_idx == null || r.variant_idx === '' : String(r.variant_idx) === String(vi));
  const had = raw.prices.find(same);
  if (had) {
    const before = tiersOf(had);
    await ok(sb.from('prices').update({ ...figures({ ...had, ...pack }, tiers), ...pack, date: dayOf(now), price_source: 'confirmed', last_asked_at: null, out_of_stock: false, out_of_stock_since: null, confirmed_by: s.userId, confirmed_via: 'sourcing' }).eq('shop_id', s.shopId).eq('id', had.id));
    if (before[0] && before[0].price !== tiers[0].price) {
      const sup = raw.suppliers.find((y) => String(y.id) === sid);
      await logIt(sb, s, 'price.confirm', `${p.name} at ${sup ? sup.name : sid}: ${before[0].price.toLocaleString('en-US')} → ${tiers[0].price.toLocaleString('en-US')}`,
        { amount: tiers[0].price, ref: { table: 'prices', id: had.id }, before: { tiers: before, date: had.date, priceSource: had.price_source }, after: { tiers, how: 'seen' } });
    }
    return;
  }
  const id = await rowId(sb, s, 'row:price', Math.max(0, ...raw.prices.map((r) => Number(r.id) || 0)));
  const d = derive(tiers, pack.pack_qty);
  await ok(sb.from('prices').upsert({ id, shop_id: s.shopId, product_id: p.id, variant_idx: vi == null ? null : String(vi), supplier_id: sid, wholesale: d.wholesale, retail: d.retail, date: dayOf(now), ...pack, pieces_per_unit: null, price_source: 'manual', out_of_stock: false, supplier_sku: null, out_of_stock_since: null, tiers }, { onConflict: 'id' }));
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
  const cands: Row[] = (cur.candidates || []).filter((c: Row) => !c.kind && !c.noStock && c.supplierId && (hasFigure(c.tiers) || (Array.isArray(c.variantOverrides) && c.variantOverrides.some(hasFigure))));
  if (!cands.length) throw dataError('refused', 'No supplier has a price yet', 'noprice');
  const pid = await putOnList(sb, s, raw, { pid: cur.product_id ? String(cur.product_id) : '', name, aisle: f.aisle, notes: cur.notes, image: cur.image, attrs: cur.variant_attrs || [] }, cands, now);
  await changeLead(sb, s, raw, b, askId, now, (l) => { Object.assign(l, asListed(l, name, pid, f, s, now)); });
  const cost = Math.min(...cands.flatMap((c) => [c.tiers, ...(c.variantOverrides || [])]).filter(hasFigure).map((t: Row[]) => Number(t[0].price) || Infinity));
  await logIt(sb, s, 'product.edit', `Listed “${name}” from ${cands.length} supplier${cands.length === 1 ? '' : 's'} — sells at the shop's default; the Manager sets its own markup`,
    { amount: Number.isFinite(cost) ? cost : null, ref: { table: 'products', id: pid }, after: { leadId: askId, suppliers: cands.map((c) => c.supplierId), hold: f.hold, idea: f.idea } });
}

/** The ask's photo (sourcing_leads.image, 0074): list() gives it to the item. */
export async function setPhoto(sb: Sb, s: Session, raw: Raw, askId: string, photo: Blob | null, now: number): Promise<void> {
  const image = photo ? await uploadPhoto(sb, s, photo, now) : null, id = await leadOf(sb, s, raw, askId, now);
  await ok(sb.from('sourcing_leads').update({ image }).eq('shop_id', s.shopId).eq('id', id));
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
  const req: Row = { at: iso(now), source: h.how === 'spotted' ? 'spotted' : 'sourcing', customerId: h.customerId, customerName: h.client || '', phone: '', variant: h.sizes && h.sizes.length === 1 ? cleanSize(h.sizes[0].size) : '', qty: h.qty, unit: h.unit, orderId: null, conversationId: null, note: '', by: s.userId, ...(h.shop ? { shop: h.shop } : {}) };
  const open = b.asks.filter((a) => !a.dropped && a.status !== 'listed');
  const same = h.join === undefined ? sameAsk(open, words) : open.find((a) => a.id === h.join) || null;
  const seen = (h.sizes || []).filter((x) => cleanSize(x.size));
  const seenAt = (l: Row): void => {
    addSizes(l, seen);
    if (!sid) seen.filter((x) => x.per).forEach((x) => { const p = x.per as NonNullable<SizeSeen['per']>; l.candidates = [...(l.candidates || []), { kind: 'rival', price: p.price, at: iso(now), size: cleanSize(x.size), unit: p.unit, packUnit: p.packUnit, packQty: p.packQty, forPack: p.forPack, said: p.said }]; });
    if (!sid) { if (h.rival) l.candidates = [...(l.candidates || []), { kind: 'rival', price: h.rival, at: iso(now), ...(h.rivalPer ? { unit: h.rivalPer.unit, packUnit: h.rivalPer.packUnit, packQty: h.rivalPer.packQty, forPack: h.rivalPer.forPack, said: h.rivalPer.said } : {}) }]; return; }
    const c = candidate(l, sid, raw.suppliers.find((x) => String(x.id) === sid) || { name: h.shop }, now), p = h.rivalPer;
    if (seen.length) quotedSizes(l, c, seen, now);
    else if (p) quoted(c, { askId: '', price: p.price, unit: p.unit, packUnit: p.packUnit, packQty: p.packQty, forPack: p.forPack }, now);
  };
  const cands: Row[] = h.suppliers.filter((x) => x !== sid).map((sid) => ({ id: 'C' + sid, at: iso(now), role: 'supplier', supplierId: sid, tiers: [] }));
  // The photo first: with no signal it stops here, and the whole ask is kept and goes once.
  const image = h.photo ? await uploadPhoto(sb, s, h.photo, now) : null;
  if (same) {
    const to = await leadOf(sb, s, raw, same.id, now);
    await changeLead(sb, s, raw, b, to, now, (l) => { l.requests = [...(l.requests || []), req]; seenAt(l); });
    // An ask with a photo keeps its own.
    if (image && !same.image) await ok(sb.from('sourcing_leads').update({ image }).eq('shop_id', s.shopId).eq('id', to));
    return to;
  }
  const id = newLeadId(now), fresh: Row = { candidates: cands };
  seenAt(fresh);
  // One supplier, asked and priced (stageOf): it is Priced from the start.
  await ok(sb.from('sourcing_leads').insert({ id, shop_id: s.shopId, name: words, notes: null, status: sid && (h.rivalPer || seen.some((x) => x.per)) ? 'priced' : 'asked', created_at: iso(now), stage_entered_at: now, requests: [req], candidates: fresh.candidates, ...(image ? { image } : {}), ...(fresh.variant_attrs ? { variant_attrs: fresh.variant_attrs } : {}) }));
  return id;
}
