/*
 * The Buyer's order and list writes, each as buyer.html makes it
 * (docs/spec/04-screens-buyer-data.md §3; the W numbers are the spec's).
 * Every order write is changeOrder: re-read the row, change the fresh copy,
 * send only ORDER_KEYS through ow_patch_order (0165) with p_drop and p_status.
 * The pushes are the server's (triggers on saved_quotes, buyer_handoffs, prices).
 */
import { bookOrderId } from './shelf.ts';
import { dataError, isDataError } from '../../datasource.ts';
import type { Session, UGX } from '../../types.ts';
import type { Row, Sb } from '../../supabase/client.ts';
import { ok, patchOrder, rowId } from '../../supabase/write.ts';
import { yardWords } from '../rules.ts';
import type { AskWay, YardWhy } from '../types.ts';
import type { PriceAnswer, StopCount } from '../source.ts';
import { dayOf } from '../../time.ts';
import { priceRowOf } from './buy.ts';
import { readRow } from './read.ts';
import { checkOf, cheapestFor, itemName, type Raw } from './rows.ts';
import { gotOf } from './buy.ts';
import { canSplit, foldShort, newPriceOf, saidStanding, settleSaid } from './short.ts';
import { buyable, confirmState, costsOverSell, dropLine, hasSaid, heardAt, leaveDraft, markAsked, patchOf, quoteOf, setConfirm, supplierGroups, supplierTerms, type Ctx, type Q } from './order.ts';

export interface Changed { q: Q; moved: boolean; held: Row | null }

/** buyer.html:2435 changeOrder. fn returns false: nothing is sent (the order changed under us), and null comes back. */
export async function changeOrder(sb: Sb, s: Session, id: number, fn: (q: Q) => boolean | void): Promise<Changed | null> {
  const row = await readRow(sb, s, 'saved_quotes', id);
  if (!row) throw dataError('refused', 'That order is no longer on the books', 'P0002');
  const q = quoteOf(row), before = q.status;
  if (fn(q) === false) return null;
  const was: Row = row.payload || {}, p = patchOf(q, was, before);
  const back = await patchOrder(sb, s, Number(id), p.patch, null, null, { drop: p.drop, status: p.status });
  const fresh = quoteOf(back || { ...row, ...(p.status ? { status: p.status } : {}), payload: { ...was, ...p.patch } });
  // The Checking gate (0174) may keep a move: the order comes back still in Checking, with gateHeldMove.
  return { q: fresh, moved: fresh.status !== before, held: q.status !== before && fresh.status === before && fresh.gateHeldMove ? fresh.gateHeldMove : null };
}

const ctx = (s: Session, raw: Raw, now: number): Ctx => ({ uid: s.userId, now, agents: raw.agents });
const lineAt = (q: Q, key: string): number => (q.items || []).findIndex((x: Row) => x && String(x.lineId) === String(key));
const supplierName = (raw: Raw, sid: string): string => String((raw.suppliers.find((x) => String(x.id) === String(sid)) || {}).name || '');
const HOW: Record<AskWay, string> = { app: 'app', whatsapp: 'wa', call: 'call', visit: 'person' };

/** Draft orders with lines of this supplier whose answer reads `k` (buyer.html:1407 answerOf; 5978 stageOf). */
function ordersAt(raw: Raw, sid: string, k: 'toask' | 'asked' | 'notfound'): number[] {
  return raw.quotes.map(quoteOf).filter((q) => q.status === 'draft' && !q.voided && !q.cancelledAt && buyable(raw.cancelAsked)(q) && supplierGroups(q).some((g) => String(g.supplierId) === String(sid)))
    .filter((q) => {
      const c = confirmState(q, sid);
      // A new price they said in their app waits for "Take it", not for an answer.
      return k === 'asked' ? c.state === 'pending' && !!c.askedAt && !hasSaid((q.supplierConfirms || {})[String(sid)]) : k === 'notfound' ? c.state === 'problem' : c.state === 'stale' || (c.state === 'pending' && !c.askedAt);
    })
    .map((q) => Number(q.id));
}

/**
 * W1 buyer.html:6063 sentyes: every order with this supplier still To ask is marked asked, one by one.
 * The designed board also asks again: an order already Asked (late) gets a new askedAt, and one they said
 * No to goes back to pending first (W5a) and is asked anew. buyer.html's chase (W1c) stamps nothing: the
 * new app's re-ask does (asked of Kevin, spec §7 #7).
 */
export async function ask(sb: Sb, s: Session, raw: Raw, sid: string, way: AskWay, now: number): Promise<void> {
  const c = ctx(s, raw, now);
  const ids = [...ordersAt(raw, sid, 'toask'), ...ordersAt(raw, sid, 'asked'), ...ordersAt(raw, sid, 'notfound')];
  for (const id of ids) {
    await changeOrder(sb, s, id, (q) => {
      if (q.status !== 'draft') return false;
      // A no, or a yes to other lines than these: asked anew, or the line reads To ask for good.
      if (['problem', 'stale'].includes(confirmState(q, sid).state) && !hasSaid(q.supplierConfirms[String(sid)])) setConfirm(q, sid, 'pending', '', {}, c);
      markAsked(q, sid, HOW[way] || 'wa', now);
      return true;
    });
  }
}

/** The Undo window: only an answer this recent is taken back. */
const UNDO_WINDOW_MS = 2 * 60 * 1000;

/**
 * The board's Undo (buyer.html W5a, 1115: setOrderSupplierConfirm 'pending' keeps askedAt, clears the rest;
 * buyer.html:2531 holds a yes 6 s on the phone instead). A price this answer changed goes back to the one
 * before (priceWas). buyer.html has no way to move an order back from Buying to Checking (answerNow refuses
 * an order past draft; the stage move back is the Manager's): when the answer already moved an order, nothing
 * is written and it is refused as missing.
 */
export async function undoAnswer(sb: Sb, s: Session, raw: Raw, sid: string, now: number): Promise<void> {
  const recent = (q: Q) => { const r: Row = (q.supplierConfirms || {})[String(sid)] || {}; return (r.state === 'confirmed' || r.state === 'problem') && r.at && now - Number(r.at) < UNDO_WINDOW_MS; };
  const qs = raw.quotes.map(quoteOf).filter((q) => !q.voided && !q.cancelledAt && supplierGroups(q).some((g) => String(g.supplierId) === String(sid)) && recent(q));
  if (qs.some((q) => q.status !== 'draft')) throw dataError('missing', 'The order has moved to Buying: buyer.html has no way to take it back to Checking');
  const c = ctx(s, raw, now);
  for (const q0 of qs) {
    await changeOrder(sb, s, Number(q0.id), (q) => {
      if (q.status !== 'draft' || !recent(q)) return false;
      const at = Number(q.supplierConfirms[String(sid)].at);
      (q.items || []).forEach((it: Row) => {
        if (!it || String(it.supplierId) !== String(sid) || it.priceWas == null || !it.repricedAt || Math.abs(Number(it.repricedAt) - at) > 5000) return;
        it.price = Number(it.priceWas);
        delete it.priceWas; delete it.repricedAt; delete it.repricedBy;
        if (!(it.price > 0)) { delete it.packUnit; delete it.packQty; }
        if (it.priceNote === 'nomargin' && it.priceReview == null) { delete it.priceNote; delete it.priceReview; }
      });
      setConfirm(q, sid, 'pending', '', {}, c);
      return true;
    });
  }
}

/** W2 / W5 buyer.html:2548 answerNow: confirmed or problem on every order that waits on them. W9 rides inside. */
export async function answer(sb: Sb, s: Session, raw: Raw, sid: string, state: 'confirmed' | 'problem', now: number): Promise<void> {
  for (const id of ordersAt(raw, sid, 'asked')) {
    await changeOrder(sb, s, id, (q) => {
      if (q.status !== 'draft') return false;
      // No price yet (noprice.ts): there is nothing for a yes to be the same as.
      if (state === 'confirmed' && (q.items || []).some((it: Row) => it && String(it.supplierId) === String(sid) && !(Number(it.price) > 0))) throw dataError('refused', 'Type their price first', 'noprice');
      setConfirm(q, sid, state, '', {}, ctx(s, raw, now));
      return true;
    });
  }
}

interface Listed { pid: unknown; vi: unknown; each: number; qty: number; size?: PriceAnswer['size'] }

/** Each new price on its line (priceWas once, repricedAt/By; over the selling price the Manager decides). True: a price changed. */
function putPrices(q: Q, sid: string, prices: PriceAnswer[], uid: string, now: number, listed: Listed[]): boolean {
  let changed = false;
  prices.forEach((p) => {
    const it: Row | undefined = (q.items || [])[lineAt(q, p.key)];
    if (!it || String(it.supplierId) !== String(sid) || Math.round(Number(it.price) || 0) === Math.round(p.cost)) return;
    if (it.priceWas == null) it.priceWas = Number(it.price) || 0;
    it.price = p.cost; it.repricedAt = now; it.repricedBy = uid;
    if (p.size) { if (!it.unit) it.unit = p.size.unit; it.packUnit = p.size.packUnit; it.packQty = p.size.packQty; }
    if (costsOverSell(it)) { it.priceNote = 'nomargin'; it.priceReview = null; }
    listed.push({ pid: it.productId, vi: it.variantIdx, each: p.cost, qty: Number(it.qty) || 0, size: p.size });
    changed = true;
  });
  return changed;
}

/**
 * "Take it" on a new price they said in their app: the price on each line as answerPrice puts it, and the supplier
 * confirmed once none is left to take. Every order still says that price or none is written: "Look again".
 */
export async function takePrice(sb: Sb, s: Session, raw: Raw, sid: string, prices: PriceAnswer[], now: number): Promise<void> {
  const c = ctx(s, raw, now), listed: Listed[] = [], who = supplierName(raw, sid).split(' ')[0] || 'They';
  const again = () => dataError('refused', `${who} changed it. Look again`, 'changed');
  for (const id of [...new Set(prices.map((p) => p.orderId))]) {
    const mine = prices.filter((p) => p.orderId === id);
    let taken = false;
    const r = await changeOrder(sb, s, id, (q) => {
      const standing = saidStanding(q);
      const line = (p: PriceAnswer): Row | undefined => { const it = (q.items || [])[lineAt(q, p.key)]; return it && String(it.supplierId) === String(sid) ? it : undefined; };
      // Taken already (a retry whose answer was lost on the way): done, never "Look again".
      taken = mine.every((p) => { const it = line(p); return !!it && !!it.repricedAt && Math.round(Number(it.price) || 0) === Math.round(p.cost); });
      if (taken) return false;
      const good = mine.every((p) => { const it = line(p); return !!it && newPriceOf(q, it) === Math.round(p.cost); });
      if (q.status !== 'draft' || !standing[String(sid)] || !good) return false;
      putPrices(q, sid, mine, s.userId, now, listed);
      settleSaid(q, standing, c);
      return true;
    });
    if (!r && !taken) throw again();
  }
  await toList(sb, s, raw, sid, listed, now);
}

/**
 * W4 buyer.html:2894 pgo: each new price on its line (priceWas once, repricedAt/By; over the selling price →
 * priceNote 'nomargin', the Manager decides), then their yes "said it on the phone". Orders of theirs with no new
 * price get a plain yes (W2). Then buyer_confirm_price on their list row, as pgo does; a list that cannot be
 * updated does not undo the answer (buyer.html says so in a toast).
 */
export async function answerPrice(sb: Sb, s: Session, raw: Raw, sid: string, prices: PriceAnswer[], now: number): Promise<void> {
  const c = ctx(s, raw, now), listed: Listed[] = [];
  for (const id of ordersAt(raw, sid, 'asked')) {
    const mine = prices.filter((p) => p.orderId === id);
    await changeOrder(sb, s, id, (q) => {
      if (q.status !== 'draft') return false;
      const changed = putPrices(q, sid, mine, s.userId, now, listed);
      setConfirm(q, sid, 'confirmed', changed ? 'said it on the phone' : '', changed ? { via: 'phone' } : {}, c);
      return true;
    });
  }
  await toList(sb, s, raw, sid, listed, now);
}

/** How many list rows a price answer could not write since this was last asked (BUY-5: said, never silent). */
let listMissed = 0;
export function takeListMissed(): number { const n = listMissed; listMissed = 0; return n; }

/** The prices they said, on their list rows. A list that cannot be updated does not undo the answer. */
async function toList(sb: Sb, s: Session, raw: Raw, sid: string, listed: Listed[], now: number): Promise<void> {
  const rows = raw.prices.map(priceRowOf);
  let floor = Math.max(0, ...raw.prices.map((p) => Number(p.id) || 0));
  const first = new Set<string>();
  for (const l of listed) {
    const vi = l.vi == null || l.vi === '' ? null : Number(l.vi);
    const row = rows.find((r) => r.productId === l.pid && r.variantIdx === vi && String(r.supplierId) === String(sid));
    if (l.size) {
      // The size's first price: its own row on the list (price.confirm may write it, 0136), on the side it is bought on.
      const k = `${l.pid}|${vi}`;
      if (first.has(k)) continue;
      first.add(k);
      const whole = l.size.packQty > 1 && l.qty >= l.size.packQty;
      const vals = { wholesale: whole ? l.each : null, retail: whole ? null : l.each, date: dayOf(now), unit: l.size.unit, pack_unit: l.size.packUnit, pack_qty: l.size.packQty, price_source: 'confirmed', out_of_stock: false, confirmed_by: s.userId, confirmed_via: 'phone' };
      try {
        if (row) await ok(sb.from('prices').update(vals).eq('shop_id', s.shopId).eq('id', row.id));
        else { floor = await rowId(sb, s, 'row:price', floor); await ok(sb.from('prices').insert({ id: floor, shop_id: s.shopId, product_id: l.pid, variant_idx: vi, supplier_id: sid, tiers: [], ...vals })); }
      } catch (_e) { listMissed++; /* the answer stands; the list can be put right in Sourcing, and the Buyer is told */ }
      continue;
    }
    if (row) await sb.rpc('buyer_confirm_price', { p_shop_id: s.shopId, p_price_id: row.id, p_wholesale: l.each, p_qty: l.qty || null }).then((r: { error?: unknown } | null) => { if (r && r.error) listMissed++; }, () => { listMissed++; });
  }
}

/** W6 buyer.html:2681 pdo (another supplier): the line moves to them at their price, kept by hand (pickKept). */
export async function otherSupplier(sb: Sb, s: Session, raw: Raw, id: number, key: string, sid: string, cost: UGX, now: number): Promise<void> {
  const r = await changeOrder(sb, s, id, (q) => {
    const it: Row | undefined = q.status === 'draft' ? (q.items || [])[lineAt(q, key)] : undefined;
    if (!it || String(it.supplierId) === String(sid)) return false;
    const standing = saidStanding(q);
    delete standing[String(sid)];   // the line is new to them: asked, never taken as said
    // outOf stays on the line for Undo (putBack); with a supplier on it nothing reads it.
    it.supplierId = sid; it.supplierName = supplierName(raw, sid); it.price = cost; it.pickKept = String(sid);
    delete it.clientWaits; delete it.shelfAuto;
    settleSaid(q, standing, ctx(s, raw, now));
    leaveDraft(q, raw.agents, now);
    return true;
  });
  if (!r) throw dataError('refused', 'That line has already changed');
}

/** Undo "Buy 20" (the toast's): the line is again what its first supplier did not have (items[].outOf). */
export async function putBack(sb: Sb, s: Session, raw: Raw, id: number, key: string, now: number): Promise<void> {
  const r = await changeOrder(sb, s, id, (q) => {
    const it: Row | undefined = q.status === 'draft' ? (q.items || [])[lineAt(q, key)] : undefined;
    if (!it || !it.outOf || !it.supplierId) return false;
    const standing = saidStanding(q);
    it.supplierId = ''; delete it.supplierName; delete it.pickKept;
    settleSaid(q, standing, ctx(s, raw, now));
    return true;
  });
  if (!r) throw dataError('refused', 'That line has already changed');
}

/**
 * W8a buyer.html:5202 nonewait (via Sourcing): the client waits; 0139 turns it into a Sourcing request.
 * buyer.html offers it only on a line nobody sells; the 0139 trigger needs no supplier on the line, so a
 * Not found line's supplier is taken off in the same write (spec §7: asked of Kevin).
 */
export async function clientWaits(sb: Sb, s: Session, raw: Raw, id: number, key: string, now: number): Promise<void> {
  const r = await changeOrder(sb, s, id, (q) => {
    const it: Row | undefined = q.status === 'draft' ? (q.items || [])[lineAt(q, key)] : undefined;
    if (!it) return false;
    const standing = saidStanding(q);
    delete it.outOf;
    if (it.supplierId) { it.supplierId = ''; delete it.supplierName; delete it.pickKept; }
    it.clientWaits = { at: now, by: s.userId, via: 'sourcing' };
    settleSaid(q, standing, ctx(s, raw, now));
    leaveDraft(q, raw.agents, now);
    return true;
  });
  if (!r) throw dataError('refused', 'That line has already changed');
}

/** W8 buyer.html:2668 / 5183: off the bill with its reason (needs 2+ lines); line.dropped and a Sourcing request are the server's. */
export async function removeLine(sb: Sb, s: Session, raw: Raw, id: number, key: string, reason: string, now: number): Promise<void> {
  let only = false;
  const r = await changeOrder(sb, s, id, (q) => {
    const idx = q.status === 'draft' ? lineAt(q, key) : -1;
    if (idx < 0) return false;
    if (q.items.length < 2) { only = true; return false; }
    const standing = saidStanding(q);
    dropLine(q, idx, reason || 'Nobody has it', s.userId, now);
    settleSaid(q, standing, ctx(s, raw, now));
    leaveDraft(q, raw.agents, now);
    return true;
  });
  if (!r) throw dataError('refused', only ? 'It is the only line: the order would be empty' : 'That line has already changed');
}

/** W7 buyer.html:5391 swapgo: another item in its place, then an item_switch hand-off to Sales (pushed by 0134). */
export async function switchItem(sb: Sb, s: Session, raw: Raw, id: number, key: string, to: { name: string; productId: string | null; supplierId: string; cost: UGX; why?: string }, now: number): Promise<void> {
  const why = to.why || 'Client wants it';   // buyer.html:5320 SWAP_WHY: the chip tapped, the first by default
  let from = { name: '', price: 0 };
  const row = to.productId ? raw.prices.map(priceRowOf).find((r) => String(r.productId) === String(to.productId) && String(r.supplierId) === String(to.supplierId)) : null;
  const r = await changeOrder(sb, s, id, (q) => {
    const it: Row | undefined = q.status === 'draft' ? (q.items || [])[lineAt(q, key)] : undefined;
    if (!it) return false;
    const standing = saidStanding(q);
    delete standing[String(to.supplierId)];
    from = { name: itemName(raw.products, it.productId, it.variantIdx, String(it.productName || 'Item')), price: Number(it.price) || 0 };
    it.productId = to.productId; it.variantIdx = row ? row.variantIdx : null; it.productName = to.name;
    if (row) { if (row.unit) it.unit = row.unit; it.packUnit = row.packUnit || ''; it.packQty = Number(row.packQty) || 0; }
    it.supplierId = to.supplierId; it.supplierName = supplierName(raw, to.supplierId); it.price = Math.round(to.cost);
    delete it.priceReview; delete it.clientWaits; delete it.outOf;
    it.switchedFrom = { name: from.name, price: from.price, at: now, why, by: s.userId };
    settleSaid(q, standing, ctx(s, raw, now));
    return true;
  });
  if (!r) throw dataError('refused', 'That line has already changed');
  await passOn(sb, s, 'item_switch', 'sales', String(id), {
    orderId: id, client: String((r.q.client && r.q.client.name) || 'Unnamed client'), lineId: key, from: from.name, to: to.name, why,
    priceWas: from.price, priceNow: Math.round(to.cost), supplierId: to.supplierId,
  });
}

/** buyer.html:5426 passOn: a buyer_handoffs row (0125); its push is the server's. */
export async function passOn(sb: Sb, s: Session, kind: string, forRole: string, ref: string | null, payload: Row): Promise<Row> {
  const row = { id: crypto.randomUUID(), shop_id: s.shopId, kind, for_role: forRole, ref, payload, created_by: s.userId };
  await ok(sb.from('buyer_handoffs').insert(row));
  return row;
}
/** W24 buyer.html:5432 closeHandoff. */
export async function withdraw(sb: Sb, s: Session, id: string): Promise<void> {
  await ok(sb.from('buyer_handoffs').update({ status: 'withdrawn' }).eq('shop_id', s.shopId).eq('id', id));
}

/** W22 buyer.html:3419 commitConfirm: the price they said, on their list row (null = still the price). */
export async function confirmPrice(sb: Sb, s: Session, raw: Raw, sid: string, productId: string | null, item: string, price: UGX): Promise<void> {
  // A price of 0 is a slip, never a price (the database only refuses below 0).
  if (!(price > 0)) throw dataError('refused', 'Type their price first', 'noprice');
  const theirs = raw.prices.map(priceRowOf).filter((r) => String(r.supplierId) === String(sid) && (productId == null || String(r.productId) === String(productId)));
  const row = theirs.find((r) => itemName(raw.products, r.productId, r.variantIdx, '') === item) || (productId != null ? theirs[0] : null);
  if (!row) throw dataError('refused', 'Not on their price list: Sourcing adds it', 'noprice');
  const now = row.wholesale != null ? row.wholesale : row.retail;
  const qty = row.wholesale != null && row.packQty > 0 ? row.packQty : 1;
  await ok(sb.rpc('buyer_confirm_price', { p_shop_id: s.shopId, p_price_id: row.id, p_wholesale: Math.round(price) === Math.round(Number(now) || 0) ? null : Math.round(price), p_qty: qty }));
}

/** W23a buyer.html:6089 savephone: kept on this phone, and a sourcing_fix to Sourcing (supplier.edit is theirs). */
export async function suggestPhone(sb: Sb, s: Session, raw: Raw, sid: string, phone: string): Promise<void> {
  const v = String(phone || '').trim();
  if (v.replace(/\D/g, '').length < 9) throw dataError('refused', 'That number looks short', 'short');
  try {
    const k = 'ow-buyer-phones:' + s.shopId, ph = JSON.parse(localStorage.getItem(k) || '{}') || {};
    ph[String(sid)] = v; localStorage.setItem(k, JSON.stringify(ph));
  } catch (_e) { /* not kept on the phone */ }
  await passOn(sb, s, 'sourcing_fix', 'sourcing', sid, { supplierId: sid, supplier: supplierName(raw, sid), how: 'phone', fixes: [{ tab: 'sup', item: 'The supplier', field: 'phone', label: 'PHONE', was: '', now: v }] });
}

/**
 * W3 buyer.html:2473 readAppAnswers: a supplier-app answer is folded into its order when the order is still in
 * Checking, the supplier still has lines on it, nothing newer was recorded and the terms match. Twice is harmless.
 * "Short" is worked line by line (short.ts foldShort); an order that cannot be split is a plain no with their words, as before.
 */
export async function foldAnswers(sb: Sb, s: Session, raw: Raw, answers: Row[], now: number): Promise<number> {
  const SAID: Row = { confirmed: 'Said have all', short: 'Said some short', none: 'Said none' };
  let n = 0;
  for (const a of answers) {
    const sid = String(a.supplier_id), at = Date.parse(a.at);
    const fits = (q: Q | null) => !!q && !q.voided && q.status === 'draft' && supplierGroups(q).some((g) => String(g.supplierId) === sid)
      && !(heardAt((q.supplierConfirms || {})[sid]) >= at) && a.terms === supplierTerms(q, sid);
    const local = raw.quotes.find((x) => String(x.id) === String(a.order_id));
    if (!fits(local ? quoteOf(local) : null)) continue;
    const note = SAID[a.state] ? SAID[a.state] + (a.note ? `: “${a.note}”` : '') : (a.note || '');
    try {
      const r = await changeOrder(sb, s, Number(a.order_id), (q) => {
        const c = ctx(s, raw, now);
        if (!fits(q)) return false;
        if (a.state === 'short' && Array.isArray(a.changes) && canSplit(q, sid) && foldShort(q, { sid, at, note, changes: a.changes }, c)) return true;
        setConfirm(q, sid, a.state === 'confirmed' ? 'confirmed' : 'problem', note, { by: 'supplier', at, short: a.state === 'short' ? a.changes : null }, c);
        return true;
      });
      if (r) n++;
    } catch (_e) { /* the next read tries again */ }
  }
  return n;
}

/** "Leave it": it stays as it was, and the supplier is told (0199 answer_supplier_question; answered already is fine). */
export async function leaveQuestion(sb: Sb, id: number): Promise<void> {
  await ok(sb.rpc('answer_supplier_question', { p_id: id, p_corrected: false }));
}

/** "Correct to 58": the count and the answer in one write (0202). `once` keeps a retry from booking twice. */
export async function correctPickup(sb: Sb, s: Session, id: number, tripId: string, lines: StopCount[], once: string): Promise<void> {
  await ok(sb.rpc('correct_pickup', { p_shop_id: s.shopId, p_trip_id: tripId, p_question: id, p_key: once,
    p_lines: lines.map((l) => ({ orderId: bookOrderId(l.orderId), lineId: /^\d{1,15}$/.test(l.key) ? Number(l.key) : l.key, got: l.got })) }));
}

/**
 * B-4 buyer.html:4615 yardsend: the Store's check-in of a stop differs, the Buyer says why — one yard_note to the
 * Manager (0151 pushes trip.yard_note). The lines are the ones the yard counted otherwise (rows.checkOf). Once.
 */
export async function yardNote(sb: Sb, s: Session, raw: Raw, tripId: string, why: YardWhy): Promise<void> {
  const t = raw.trips.find((x) => String(x.id) === String(tripId));
  if (!t) throw dataError('refused', 'That trip is no longer on the books', 'P0002');
  const c = checkOf(t, raw);
  if (!c || !c.lines.length) throw dataError('refused', 'The check-in matches', 'matches');
  if (c.note) throw dataError('refused', 'Sent already', 'sent');
  const sup = String(supplierName(raw, String(t.supplier_id)) || '').trim().split(/\s+/)[0] || 'They';
  const keys = new Set(c.lines.map((l) => `${l.orderId}:${l.key}`));
  const lines = (Array.isArray(t.lines) ? t.lines : []).filter((l: Row) => keys.has(`${l.orderId}:${l.lineId}`))
    .map((l: Row) => ({ lineId: l.lineId, orderId: l.orderId, productId: l.productId, name: l.productName, you: gotOf(l), yard: Number(l.yardQty) }));
  await passOn(sb, s, 'yard_note', 'manager', String(t.id), { tripId: String(t.id), supplierId: t.supplier_id, why, words: yardWords(why, sup, c.lines[0].yard), lines });
}

/**
 * W21a: the Store's "We need more", answered. Yes: a shelf buy planned at the cheapest list price for that many
 * (it rides on the next trip as the shelf's own line, shelf.ts), then the ask is accepted and the asker told.
 */
export async function shelfBuy(sb: Sb, s: Session, raw: Raw, askId: string, qty: number): Promise<void> {
  const a = (raw.storeAsks || []).find((x) => String(x.id) === String(askId));
  // The buy carries the ask's own id, so one ask is one buy: sent again after a lost answer it finds itself (LINEUP E1-4).
  if (!a) {
    if (await ok<Row>(sb.from('restock_buys').select('id').eq('shop_id', s.shopId).eq('id', askId).maybeSingle())) return;
    throw dataError('refused', 'That ask has been answered');
  }
  const p: Row = a.payload || {}, n = Math.round(Number(qty));
  if (!(n > 0)) throw dataError('refused', 'Say how many');
  const vi = p.variantIdx == null || p.variantIdx === '' ? null : Number(p.variantIdx);
  const best = cheapestFor(raw.prices.map(priceRowOf), p.productId, vi, n);
  if (!best) throw dataError('refused', 'Nobody on the list sells it');
  await ok(sb.from('restock_buys').insert({
    id: askId, shop_id: s.shopId, product_id: p.productId, variant_idx: vi, qty: n, unit: best.unit || String(p.unit || ''),
    supplier_id: best.supplierId, price: best.each, status: 'planned', created_by: s.userId,
  })).catch((e: unknown) => { if (!(isDataError(e) && e.code === '23505')) throw e; });
  await ok(sb.rpc('answer_store_ask', { p_id: askId, p_status: 'accepted', p_note: `${n} on the next trip` }));
}

/** W21a: "Not now". The asker is told; nothing is bought. */
export async function shelfNo(sb: Sb, _s: Session, askId: string): Promise<void> {
  await ok(sb.rpc('answer_store_ask', { p_id: askId, p_status: 'declined', p_note: 'Not now' }));
}

