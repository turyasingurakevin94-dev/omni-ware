/*
 * Writing to the books, the writes sales.html makes, each with its line:
 * the same tables, RPCs and edge functions. Never a new backend path
 * without its migration: an order is placed through place_order (0180, spec
 * 05 Q3) and a cancel is asked through ask_cancel (0181). On a database
 * without them the write says so ('missing') and nothing is sent.
 */
import { dataError, isDataError, type CounterPay, type CounterResult, type OrderDraft, type PayArgs, type PayResult } from '../datasource.ts';
import { invoiceNo } from '../names.ts';
import { askLines, linePayload, orderPayload } from '../orders.ts';
import type { BillAsk, ChatNote, Customer, Day, Line, Message, Order, PayPromise, PaymentAsk, Session, SourcingAsk, Stage, UGX } from '../types.ts';
import { isMissing, isNetwork, type Row, type Sb } from './client.ts';
import { askOf, billAskOf, cancelAskOf, customerOf, messageOf, paymentAskOf, promiseOf } from './rows.ts';
import { cleanSize, kindOf, withSizes } from '../sourcing/sizes.ts';

/** A failed call, classified (sales.html isNetworkError, rpcMissing; the server's five-letter codes). */
function fail(e: unknown): never {
  const x = e as { message?: string; code?: string } | null;
  if (isNetwork(e)) throw dataError('offline', 'No signal');
  if (isMissing(e)) throw dataError('missing', String(x?.message || e), String(x?.code || ''));
  const m = String(x?.message || e);
  throw dataError('refused', m.replace(/^[A-Z0-9]{5}: /, ''), (m.match(/^([A-Z0-9]{5}):/) || [])[1] || String(x?.code || ''));
}

export async function ok<T = Row>(p: Promise<{ data: T; error: unknown }>): Promise<T> {
  let r: { data: T; error: unknown };
  try { r = await p; } catch (e) { return fail(e); }
  if (r.error) fail(r.error);
  return r.data;
}

/** sales.html:4031 issueRowId: a row id from the server's block (next_row_id_blocks, 0138). */
export async function rowId(sb: Sb, s: Session, kind: string, floor: number): Promise<number> {
  const data = await ok<Row>(sb.rpc('next_row_id_blocks', { p_shop_id: s.shopId, p_kinds: [kind], p_count: 1, p_floors: { [kind]: floor } }));
  const v = data && data[kind];
  if (v == null) throw dataError('refused', 'No id came back for ' + kind);
  return Number(v);
}

/**
 * sales.html:3966 ordPatch: an order changes by the keys that change, merged on the server (ow_patch_order, 0165).
 * The Buyer also drops keys and moves the stage in the same write (buyer.html:2447 changeOrder: p_drop, p_status);
 * they are sent only when given. The row comes back as the database kept it (the Checking gate may hold a move).
 */
export async function patchOrder(sb: Sb, s: Session, id: number, patch: Row, name: string | null = null, phone: string | null = null,
  more: { drop?: string[] | null; status?: string | null } = {}): Promise<Row | null> {
  const args: Row = { p_shop_id: s.shopId, p_id: id, p_patch: patch, p_client_name: name, p_client_phone: phone };
  if (more.drop && more.drop.length) args.p_drop = more.drop;
  if (more.status) args.p_status = more.status;
  return ok<Row | null>(sb.rpc('ow_patch_order', args));
}

/**
 * place_order (0180): numbered and placed in one write on the server, as sales.html:8718 slide:place
 * inserted it, and every guard on saved_quotes still judges it. The draft's key places it once. The
 * server keeps from the payload only what Sales decides; it writes the number, the date, the times,
 * who took it, nothing paid and the shop's Credit charge pct itself.
 */
export async function placeOrder(sb: Sb, s: Session, d: OrderDraft, stage: Stage, now: number): Promise<number> {
  const payload = orderPayload(d, stage, s.userId, now);
  const row = { client_name: d.client.name || 'Walk-in', client_phone: d.client.phone || null, status: stage === 'packing' ? 'preparing' : 'draft', payload };
  const r = await ok<Row>(sb.rpc('place_order', { p_shop_id: s.shopId, p_row: row, p_key: d.key || null }));
  if (!r || !r.ok || r.id == null) throw dataError('refused', 'The order did not go through');
  return Number(r.id);
}

/** sales.html:9281 payRpc: the transaction ID rides only when typed; before 0155 the write goes again without it. */
/**
 * A money write with what a newer database also takes: the transaction ID (p_ref, 0155) and this slide's key
 * (p_key, 0197: sent again, it is booked once). A database without them takes the write as it always did.
 */
async function rpcWithRef(sb: Sb, fn: string, args: Row, ref: string, key?: string): Promise<Row> {
  const more: Row = {};
  if (ref) more.p_ref = ref;
  if (key) more.p_key = key;
  if (!ref && !key) return ok<Row>(sb.rpc(fn, args));
  const r = await sb.rpc(fn, { ...args, ...more }).then((x: Row) => x, (e: unknown) => ({ data: null, error: e }));
  if (r.error && /p_ref|p_key|PGRST202|Could not find the function|does not exist/i.test(String(r.error.message || '') + ' ' + String(r.error.code || ''))) return ok<Row>(sb.rpc(fn, args));
  if (r.error) fail(r.error);
  return r.data;
}

/**
 * A statement went out: the one record of it, written by the function Accounts uses (mark_sent, 0197; the
 * whole-project review, step 9). Sales used to send and leave no record. The key makes a re-send count once.
 */
export async function statementSent(sb: Sb, s: Session, customerId: string, key: string): Promise<void> {
  await rpcWithRef(sb, 'mark_sent', { p_shop_id: s.shopId, p_kind: 'statement', p_id: customerId }, '', key);
}

/** sales.html:11023 ctSell: the whole counter sale is one write (counter_sale, 0136/0155). */
export async function counterSale(sb: Sb, s: Session, d: OrderDraft, pay: CounterPay, now: number): Promise<{ id: number; invoice: string; paid: UGX; change: UGX; waiting: 'price' | null }> {
  const payload = orderPayload(d, 'checking', s.userId, now);
  const row = { client_name: d.client.name || 'Walk-in', client_phone: d.client.phone || null, payload: { client: payload.client, items: payload.items, charges: payload.charges, credit: payload.credit, customerId: d.customerId } };
  const ref = pay.method === 'cash' ? '' : String(pay.ref || '').trim().slice(0, 40), quote = pay.quote != null ? Number(pay.quote) : null;
  const r = await rpcWithRef(sb, 'counter_sale', { p_shop_id: s.shopId, p_quote_id: quote, p_row: quote != null ? null : row, p_method: pay.method, p_given: 0 }, ref, pay.key);
  if (!r || !r.ok) throw dataError('refused', 'the sale did not go through');
  return { id: Number(r.id), invoice: r.invoice || invoiceNo(Number(r.id)), paid: Number(r.pay) || 0, change: Number(r.change) || 0, waiting: r.waiting === 'price' ? 'price' : null };
}

/**
 * sales.html:11136 countershop: new lines on your counter sale that waits, through ow_patch_order. A line the
 * Manager answered is kept as the server holds it (her priceReview) while its price is the one she answered.
 */
export async function counterLines(sb: Sb, s: Session, orderId: number, lines: Line[], now: number): Promise<void> {
  const cur = await ok<Row>(sb.from('saved_quotes').select('payload').eq('shop_id', s.shopId).eq('id', orderId).maybeSingle());
  if (!cur) throw dataError('refused', 'That sale is not on the server');
  const was: Row[] = (cur.payload && Array.isArray(cur.payload.items)) ? cur.payload.items : [];
  const iso = new Date(now).toISOString();
  const items = lines.map((l, i) => {
    const old = was.find((it) => String(it.productId) === l.itemId && (it.variantIdx ?? null) === l.variantIdx);
    if (old && old.priceReview && Number(old.priceReview.price) === l.price) return { ...old, lineId: i + 1, qty: l.qty };
    return linePayload({ ...l, lineId: i + 1 }, s.userId, iso);
  });
  await patchOrder(sb, s, orderId, { items });
}

export type CounterOut = Omit<CounterResult, 'order'>;

/** sales.html:9221 slide:pay and 9254 payOrderSlide: one write, receive_payment (0140, 0165, 0169). */
export async function receivePayment(sb: Sb, s: Session, a: PayArgs): Promise<PayResult & { rows: Row[] }> {
  const ref = a.method === 'cash' ? '' : String(a.ref || '').trim().slice(0, 40);
  const args: Row = { p_shop_id: s.shopId, p_customer_id: a.orderId != null ? null : a.customerId, p_amount: Math.round(a.amount), p_method: a.method, p_picks: a.picks, p_order_id: a.orderId };
  // 0165: p_over is sent only when there is something to say, so a database before 0165 still takes the payment (sales.html:3600).
  if (a.over) args.p_over = a.over;
  const d = (await rpcWithRef(sb, 'receive_payment', args, ref, a.key)) || {};
  return { payments: [], amount: Number(d.amount) || 0, before: Number(d.before) || 0, after: Number(d.after) || 0, deposit: Number(d.deposit) || 0, change: 0, rows: d.cashRows || [] };
}

/** sales.html:6104 ordMarkTold: priceToldAt on each line whose changed price they have not been told. */
export async function markPriceTold(sb: Sb, s: Session, orderId: number, now: number): Promise<void> {
  const cur = await ok<Row>(sb.from('saved_quotes').select('payload').eq('shop_id', s.shopId).eq('id', orderId).maybeSingle());
  if (!cur) throw dataError('refused', 'That order is not on the server');
  const at = new Date(now).toISOString();
  const items = ((cur.payload || {}).items || []).map((it: Row) => {
    // The Manager's new price, else the one the shop's markup set (0198).
    const r = it.priceReview && it.priceReview.state ? it.priceReview : it.shopPriced ? { state: 'changed', at: it.shopPriced.at } : null;
    return r && r.state === 'changed' && !(Date.parse(it.priceToldAt || '') >= Date.parse(String(r.at)) || Number(it.priceToldAt) >= Number(r.at)) ? { ...it, priceToldAt: at } : it;
  });
  await patchOrder(sb, s, orderId, { items });
}

/** sales.html:5820 ordphsave: the order's phone, as the server holds the client now. */
export async function setClientPhone(sb: Sb, s: Session, orderId: number, phone: string): Promise<void> {
  const cur = await ok<Row>(sb.from('saved_quotes').select('payload').eq('shop_id', s.shopId).eq('id', orderId).maybeSingle());
  const client = { ...((cur && cur.payload && cur.payload.client) || {}), phone };
  await patchOrder(sb, s, orderId, { client }, null, phone);
}

/** sales.html:9290 payOrderFor: a walk-in's order on a customer's account (their id and name on it). */
export async function assignOrder(sb: Sb, s: Session, orderId: number, c: { id: string; name: string; phone: string; phone2: string }): Promise<void> {
  const client = { name: c.name, phone: c.phone || c.phone2 || '' };
  await patchOrder(sb, s, orderId, { customerId: c.id, client }, client.name, client.phone || '');
}

/** sales.html:6283: an ask to the Manager about a bill (invoice_asks, 0123). */
/**
 * store_return_ask, one return with its own id (0242). A database that does not know the id yet is asked the old way, so the
 * apps and the migration may go live in either order.
 */
export async function returnAsk(sb: Sb, args: Row, id: string | undefined): Promise<{ data: Row; error: any }> {
  const call = (a: Row): Promise<{ data: Row; error: any }> => Promise.resolve(sb.rpc('store_return_ask', a)).then((x: any) => x, (e: unknown) => ({ data: null as unknown as Row, error: e }));
  const r = await call(id ? { ...args, p_id: id } : args);
  return id && r.error && isMissing(r.error) ? call(args) : r;
}

async function addOnce(sb: Sb, table: string, id: string | undefined, row: Row): Promise<Row> {
  return ok<Row>(sb.from(table).insert(id ? { id, ...row } : row).select().maybeSingle())
    .catch((e: unknown) => { if (id && isDataError(e) && e.code === '23505') return { ...row, id, created_at: new Date().toISOString() } as Row; throw e; });
}

export async function askBill(sb: Sb, s: Session, o: Order, a: { kind: 'void' | 'credit'; amount: UGX; reason: string; note: string; lines?: { idx: number; qty: number }[]; id?: string }): Promise<BillAsk> {
  /*
   * A return with its lines goes through the Store's function (store_return_ask, 0164; the whole-project review,
   * step 9, Kevin 29 Dec 2026: one database job). The database prices each line from the order itself and refuses
   * more than a line has left to come back; the app's own figure is only what the screen shows until the next read.
   * A database without the function, a void, and a credit with no lines keep the row as before.
   */
  if (a.kind === 'credit' && a.lines && a.lines.length) {
    const args = { p_shop: s.shopId, p_order: o.id, p_lines: a.lines.map((l) => ({ idx: l.idx, qty: l.qty })), p_reason: a.reason || null, p_note: a.note.trim() || null };
    const r = await returnAsk(sb, args, a.id);
    const gone = r.error && /PGRST202|Could not find the function|function .* does not exist/i.test(String(r.error.message || '') + ' ' + String(r.error.code || ''));
    if (r.error && !gone) fail(r.error);
    if (!r.error) {
      const d: Row = r.data || {};
      return billAskOf({ id: d.id || 'local-' + Date.now(), shop_id: s.shopId, quote_id: o.id, customer_id: o.customerId, kind: 'credit', lines: askLines(o, a.lines), amount: Math.round(a.amount),
        reason: a.reason || null, note: a.note.trim() || null, asked_by: s.userId, asked_by_name: d.asked_by_name || s.name, asked_role: s.role, status: 'sent', created_at: d.created_at || new Date().toISOString() });
    }
  }
  const row = {
    shop_id: s.shopId, quote_id: o.id, customer_id: o.customerId, kind: a.kind, lines: a.kind === 'void' ? [] : askLines(o, a.lines), amount: Math.round(a.amount),
    reason: a.kind === 'void' && !a.reason ? 'Raised twice' : a.reason || null, note: a.note.trim() || null,
    asked_by: s.userId, asked_by_name: s.name, asked_role: s.role, status: 'sent',
  };
  const r = await addOnce(sb, 'invoice_asks', a.id, row);
  return billAskOf(r || { ...row, id: 'local-' + Date.now(), created_at: new Date().toISOString() });
}

export async function withdrawBillAsk(sb: Sb, id: string): Promise<void> {
  await ok(sb.rpc('withdraw_invoice_ask', { p_id: id }));
}

/** ask_cancel (0181): ask the Manager to cancel your own order before its invoice; asked again, the same ask comes back. */
export async function askCancel(sb: Sb, s: Session, o: Order, why: string, note?: string): Promise<BillAsk> {
  const r = await ok<Row>(sb.rpc('ask_cancel', { p_shop_id: s.shopId, p_order: o.id, p_why: why, p_note: note && note.trim() ? note.trim() : null }));
  if (!r || !r.ok || !r.id) throw dataError('refused', 'The ask did not go through');
  return cancelAskOf({ id: r.id, quote_id: o.id, customer_id: o.customerId, why, amount: r.amount, status: r.status || 'sent', asked_by: s.userId, created_at: r.at });
}

/** withdraw_cancel_ask (0181): the asker takes it back while it waits; again is no harm. */
export async function withdrawCancelAsk(sb: Sb, id: string): Promise<void> {
  await ok(sb.rpc('withdraw_cancel_ask', { p_id: id }));
}

/** sales.html:7213: a promise to pay (payment_promises, 0089; promise.record 0121). */
export async function recordPromise(sb: Sb, s: Session, a: { customerId: string; on: Day; amount: UGX | null }, maxId: number, today: Day): Promise<PayPromise> {
  // The same promise, made today already: sent again after a lost answer, not a second one.
  const same = await ok<Row[]>(sb.from('payment_promises').select('*').eq('shop_id', s.shopId).eq('customer_id', a.customerId).eq('promised_on', a.on).eq('made_on', today).limit(5));
  const had = (same || []).find((x) => (x.amount == null ? null : Number(x.amount)) === a.amount);
  if (had) return promiseOf(had);
  const id = await rowId(sb, s, 'row:payment_promise', maxId);
  const row = { shop_id: s.shopId, id, customer_id: a.customerId, promised_on: a.on, made_on: today, amount: a.amount, note: '' };
  await ok(sb.from('payment_promises').insert(row));
  return promiseOf(row);
}

/** sales.html:11218: an ask to Accounts to correct a payment (payment_asks, 0130); amount is the payment as recorded. */
export async function askPaymentFix(sb: Sb, s: Session, a: { paymentId: number; what: string; want: Row; note: string; amount: UGX; customerId: string | null; orderId: number | null; id?: string }): Promise<PaymentAsk> {
  const row = {
    shop_id: s.shopId, cash_txn_id: a.paymentId, customer_id: a.customerId, quote_id: a.orderId, amount: Math.round(a.amount), what: a.what, want: a.want,
    note: a.note || null, asked_by: s.userId, asked_by_name: s.name, asked_role: s.role, status: 'sent',
  };
  const r = await addOnce(sb, 'payment_asks', a.id, row);
  return paymentAskOf(r || { ...row, id: 'local-' + Date.now(), created_at: new Date().toISOString() });
}

export async function withdrawPaymentAsk(sb: Sb, id: string): Promise<void> {
  await ok(sb.rpc('withdraw_payment_ask', { p_id: id }));
}

/** sales.html:7690: a customer id from next_entity_id ('C', 3), then one insert. */
export async function addCustomer(sb: Sb, s: Session, a: { name: string; phone: string; place: string }, floor: number): Promise<Customer> {
  const id = String(await ok(sb.rpc('next_entity_id', { p_shop_id: s.shopId, p_kind: 'customer', p_prefix: 'C', p_pad: 3, p_floor: floor })));
  const row: Row = { id, shop_id: s.shopId, name: a.name, phone: a.phone, location: a.place, notes: '', debt: 0 };
  const r = await sb.from('customers').insert(row).then((x: Row) => x, (e: unknown) => ({ error: e }));
  if (r.error) fail(r.error);
  return customerOf(row, []);
}

/** sales.html:10618 srcWrite: one lead per item; asked again adds a request to it, as the server has it now. */
export async function askSourcing(sb: Sb, s: Session, a: { name: string; qty: number; customerId: string | null; chatId: number | null; photo?: Blob | null; sizes?: string[]; unit?: string; id?: string }, existingId: string | null, now: number): Promise<SourcingAsk> {
  // The sizes they want go on the ask itself, as Sourcing's own asks keep them (variant_attrs; sourcing/sizes.ts): new ones after those it has.
  const sizes = (a.sizes || []).map(cleanSize).filter(Boolean);
  const attrsWith = (cur: Row | null): Row[] | null => {
    const had: Row[] = cur && Array.isArray(cur.variant_attrs) ? cur.variant_attrs : [];
    if (!sizes.length || had.length > 1) return null;
    const all = withSizes(had[0] && Array.isArray(had[0].values) ? had[0].values.map(String) : [], sizes);
    return [{ name: had[0] ? had[0].name : kindOf(all), values: all }];
  };
  const ask = { at: new Date(now).toISOString(), source: 'sourcing.ask', customerId: a.customerId, customerName: '', phone: '', variant: sizes.length === 1 ? sizes[0] : '', ...(sizes.length ? { sizes } : {}), ...(a.unit && a.unit.trim() ? { unit: a.unit.trim() } : {}), qty: a.qty || 1, orderId: null, conversationId: a.chatId, note: '', by: s.userId, salesName: s.name, ...(a.id ? { key: a.id } : {}) };
  const image = a.photo ? await uploadLeadPhoto(sb, s, a.photo, now) : null;
  if (existingId) {
    const cur = await ok<Row>(sb.from('sourcing_leads').select('*').eq('shop_id', s.shopId).eq('id', existingId).maybeSingle());
    // Sent again after a lost answer: this ask is on it already, never counted twice (LINEUP E1-4).
    if (cur && a.id && (cur.requests || []).some((x: Row) => x && x.key === a.id)) return askOf(cur);
    const requests = ((cur && cur.requests) || []).concat([ask]), patch: Row = { requests };
    if (image && !(cur && cur.image)) patch.image = image;
    const attrs = attrsWith(cur);
    if (attrs) patch.variant_attrs = attrs;
    await ok(sb.from('sourcing_leads').update(patch).eq('shop_id', s.shopId).eq('id', existingId));
    return askOf({ ...(cur || {}), ...patch });
  }
  const row: Row = { id: 'SRC-' + (a.id ? a.id.replace(/-/g, '').slice(0, 12) : now.toString(36)).toUpperCase(), shop_id: s.shopId, name: a.name, notes: '', status: 'asked', created_at: new Date(now).toISOString(), stage_entered_at: now, requests: [ask], candidates: [] };
  if (image) row.image = image;
  const attrs = attrsWith(null);
  if (attrs) row.variant_attrs = attrs;
  await ok(sb.from('sourcing_leads').insert(row)).catch((e: unknown) => { if (!(a.id && isDataError(e) && e.code === '23505')) throw e; });
  return askOf(row);
}

/** sales.html:10603 srcUploadPhoto: a lead's photo to the shop's product-images folder (0074), its public link. */
async function uploadLeadPhoto(sb: Sb, s: Session, file: Blob, now: number): Promise<string> {
  const ext = /png/.test(file.type) ? 'png' : /webp/.test(file.type) ? 'webp' : 'jpg';
  const name = (typeof crypto !== 'undefined' && crypto.randomUUID && crypto.randomUUID()) || String(now);
  const path = `${s.shopId}/${name}.${ext}`;
  await ok(sb.storage.from('product-images').upload(path, file, { contentType: file.type || 'image/jpeg' }));
  return String(sb.storage.from('product-images').getPublicUrl(path).data.publicUrl);
}

/** sales.html:8160: a search that found nothing (log_search_miss, 0146). Never waits, never fails out loud. */
export function logSearchMiss(sb: Sb, s: Session, words: string, client: string | null): void {
  try { Promise.resolve(sb.rpc('log_search_miss', { p_shop_id: s.shopId, p_words: words, p_source: 'sales', p_order_id: null, p_client: client })).catch(() => {}); } catch (_e) { /* fire and forget */ }
}

/** sales.html:4300 waErr: the edge function's own reason. */
async function waReason(error: Row): Promise<string> {
  let m = String(error.message || error);
  try { const b = await error.context.json(); if (b && b.error) m = b.error; } catch (_e) { /* the plain message */ }
  return m;
}

/** sales.html:4301 waSendText and 4325 waSendReplyTemplate: wa-send, which refuses a shut 24-hour window. */
export async function waSend(sb: Sb, s: Session, chatId: number, text: string, template: boolean, now: number): Promise<Message> {
  let res: Row;
  try {
    res = await sb.functions.invoke('wa-send', { body: template ? { shopId: s.shopId, action: 'send-reply-template', conversationId: chatId, text, name: s.name } : { shopId: s.shopId, action: 'send', conversationId: chatId, text } });
  } catch (e) { return fail(e); }
  if (res.error) {
    const why = await waReason(res.error);
    if (isNetwork(why) || /Failed to send a request/i.test(why)) throw dataError('offline', 'No signal');
    throw dataError(/Unknown action/i.test(why) ? 'missing' : 'refused', why);
  }
  if (template && !(res.data && res.data.sent)) throw dataError('refused', 'the send was refused');
  return messageOf({ id: 'sent-' + now, conversation_id: chatId, sent_at: new Date(now).toISOString(), direction: 'out', msg_type: template ? 'template' : 'text', body: text, sent_by: s.userId, status: 'sent' });
}

/** wa-send's own actions (send-image, send-catalog, media): its reason classified as waSend does. */
async function waInvoke(sb: Sb, body: Row): Promise<Row> {
  let res: Row;
  try { res = await sb.functions.invoke('wa-send', { body }); } catch (e) { return fail(e); }
  if (res.error) {
    const why = await waReason(res.error);
    if (isNetwork(why) || /Failed to send a request/i.test(why)) throw dataError('offline', 'No signal');
    throw dataError(/Unknown action/i.test(why) ? 'missing' : 'refused', why);
  }
  return res.data || {};
}

/** sales.html:4146 waUploadBlob and 4152 waSendImage: the picture to the shop's image bucket, then wa-send posts its link. */
export async function waSendImage(sb: Sb, s: Session, chatId: number, file: Blob | string, caption: string, now: number): Promise<Message> {
  let link = typeof file === 'string' ? file : '';
  if (typeof file !== 'string') {
    const ext = (file.type || '').includes('jpeg') ? 'jpg' : 'png';
    const name = (typeof crypto !== 'undefined' && crypto.randomUUID && crypto.randomUUID()) || String(now);
    const path = `${s.shopId}/receipts/${name}.${ext}`;
    await ok(sb.storage.from('product-images').upload(path, file, { contentType: file.type || 'image/png' }));
    link = String(sb.storage.from('product-images').getPublicUrl(path).data.publicUrl);
  }
  const d = await waInvoke(sb, { shopId: s.shopId, action: 'send-image', conversationId: chatId, link, caption: caption || '' });
  if (!d.sent) throw dataError('refused', 'the send was refused');
  return { ...messageOf({ id: 'sent-' + now, conversation_id: chatId, sent_at: new Date(now).toISOString(), direction: 'out', msg_type: 'image', body: caption || '', sent_by: s.userId, status: 'sent' }), media: link };
}

/** sales.html:4171 waSendCatalog: the shop's WhatsApp catalogue, as a card they can browse and cart from. */
export async function waSendCatalog(sb: Sb, s: Session, chatId: number, now: number): Promise<Message> {
  const d = await waInvoke(sb, { shopId: s.shopId, action: 'send-catalog', conversationId: chatId });
  if (!d.sent) throw dataError('refused', 'the send was refused');
  return messageOf({ id: 'sent-' + now, conversation_id: chatId, sent_at: new Date(now).toISOString(), direction: 'out', msg_type: 'interactive', body: '', sent_by: s.userId, status: 'sent' });
}

/** sales.html:5917 ordPhotoSrc: the delivery photo is private (0111), so it opens through a signed link that lasts an hour. */
export async function deliveryPhoto(sb: Sb, path: string): Promise<string> {
  const r = await sb.storage.from('delivery-photos').createSignedUrl(path, 3600);
  const u = r.data && r.data.signedUrl;
  if (r.error || !u) throw dataError('refused', 'the photo did not load');
  return u;
}

/** sales.html:4180 waMedia: a customer's picture, voice note or document, kept in the shop's bucket by wa-send. */
export async function waMedia(sb: Sb, s: Session, messageId: string): Promise<{ link: string; mime: string }> {
  const d = await waInvoke(sb, { shopId: s.shopId, action: 'media', messageId });
  if (!d.link) throw dataError('refused', 'no file came back');
  return { link: String(d.link), mime: String(d.mime || '') };
}

/** sales.html:10407: a team note, never sent (wa_notes, 0170); each person @named gets a push (wa_notes_push). */
export async function addNote(sb: Sb, s: Session, chatId: number, body: string, mentions: string[], now: number): Promise<ChatNote> {
  await ok(sb.from('wa_notes').insert({ shop_id: s.shopId, conversation_id: chatId, body, by_user: s.userId, by_name: s.name, mentions }));
  return { id: 'n' + now, chatId, at: now, by: s.userId, body };
}

/** sales.html:9959 take_conversation (chat.take); 10436 hand_conversation (your own customer). */
export async function takeChat(sb: Sb, chatId: number): Promise<void> {
  await ok(sb.rpc('take_conversation', { p_conv: chatId }));
}
export async function giveChat(sb: Sb, chatId: number, to: string, note: string): Promise<void> {
  await ok(sb.rpc('hand_conversation', { p_conv: chatId, p_to: to, p_note: note.trim() || null }));
}

/** sales.html:4192 waMarkRead: the one column of a chat the browser may write. */
export async function markRead(sb: Sb, chatId: number, now: number): Promise<void> {
  await ok(sb.from('wa_conversations').update({ last_read_at: new Date(now).toISOString() }).eq('id', chatId));
}

/** sales.html:9866 chTouch: touch_presence, fire and forget. */
export function touch(sb: Sb, s: Session, chatId: number | null, typing: boolean): void {
  try { Promise.resolve(sb.rpc('touch_presence', { p_shop_id: s.shopId, p_conv: chatId, p_typing: typing })).catch(() => {}); } catch (_e) { /* fire and forget */ }
}

/** sales.html:10452 chat_served (0170). */
export async function served(sb: Sb, s: Session, chatId: number): Promise<{ by: string; name: string; messages: number }[]> {
  const rows = await ok<Row[]>(sb.rpc('chat_served', { p_shop_id: s.shopId, p_conv: chatId }));
  return (rows || []).map((r) => ({ by: String(r.user_id), name: String(r.name || ''), messages: Number(r.messages) || 0 }));
}
