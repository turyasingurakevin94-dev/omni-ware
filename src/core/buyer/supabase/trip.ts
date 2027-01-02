/*
 * The buying trip's writes, as buyer.html makes them (docs/spec/04-screens-buyer-data.md
 * §3 W12–W19, §4c). One collection_trips row per stop; a round is the stops
 * sharing an id stem (TRIP-<base36>-n, §7 #4: the server's ow_trip_round does
 * the same). The round always goes with the Buyer as its runner and on the
 * cash Accounts handed over: sending it to someone else, a supplier delivery
 * and the Buyer's own money are not in the designed pages.
 *
 * "Done here" and what was paid stay on the phone until the hand-in, as in
 * buyer.html (keep.ts); the hand-in writes them to collection_trips.pay (0151).
 */
import { phoneOrderId, RESTOCK } from './shelf.ts';
import { dataError } from '../../datasource.ts';
import type { Session, UGX } from '../../types.ts';
import type { Row, Sb } from '../../supabase/client.ts';
import { selectAll } from '../../supabase/read.ts';
import { ok } from '../../supabase/write.ts';
import { paidShares } from '../rules.ts';
import type { StopCount } from '../source.ts';
import { gotOf, offNow, priceRowOf, roundOrder, runsToGo, soldPerMonth, stem, tripPlanFor, type Run } from './buy.ts';
import { setOff, setOn, setStopPay } from './keep.ts';
import { buyable, quoteOf } from './order.ts';
import { readFail, readRow } from './read.ts';
import { liveRound, myStaffOf, pendingCashAsk, type Raw } from './rows.ts';
import { passOn, withdraw } from './write.ts';

const firstWord = (n: unknown): string => String(n || '').trim().split(/\s+/)[0] || '';
const shortName = (raw: Raw, sid: string): string => firstWord((raw.suppliers.find((x) => String(x.id) === String(sid)) || {}).name);
const namesOf = (raw: Raw, sids: string[]): string => {
  const n = sids.map((x) => shortName(raw, x));
  return n.length > 2 ? n.slice(0, 2).join(', ') + ' +' + (n.length - 2) : n.join(' and ');
};
const runsOf = (raw: Raw, trips: Row[] = raw.trips): Run[] => {
  const qs = raw.quotes.map(quoteOf);
  return roundOrder(runsToGo(qs.filter(buyable(raw.cancelAsked)), trips, raw.prices.map(priceRowOf), raw.restock, raw.now, soldPerMonth(qs, raw.now)), raw.suppliers);
};
/** The runner's staff row, or refused in plain words. Asked before the cash as well as at the first stop: a Buyer is never out with money he cannot record. */
const runner = (raw: Raw): Row => {
  const me = myStaffOf(raw);
  if (!me) throw dataError('refused', 'You are not on the team yet: the owner adds you', 'nostaff');
  return me;
};
const roundCash = (raw: Raw, rid: string): Row | null => raw.handoffs.filter((h) => h.kind === 'trip_cash' && h.status !== 'withdrawn' && String((h.payload || {}).round || '') === rid).slice(-1)[0] || null;

/** W12 buyer.html:3861 cashask (and 4481 tcashask for a round already out with no cash ask). */
export async function askCash(sb: Sb, s: Session, raw: Raw): Promise<void> {
  const live = liveRound(raw);
  if (live) {
    const rid = stem(live[0].id);
    if (roundCash(raw, rid)) throw dataError('refused', 'The cash for this trip is already asked', 'asked');
    const sids = live.map((x) => String(x.supplier_id));
    const v = Math.round(live.filter((x) => !x.voided && x.status === 'collecting').reduce((a, x) => a + tripPlanFor(x), 0));
    await passOn(sb, s, 'trip_cash', 'accounts', 'round:' + crypto.randomUUID().slice(0, 8), { supplierId: sids[0], supplierIds: sids, supplier: namesOf(raw, sids), stops: live.length, amount: v, for: s.name, roundOf: live[0].id, round: rid, v: 2 });
    return;
  }
  runner(raw);
  const all = runsOf(raw), off = offNow(all, raw.keep, raw.now), runs = all.filter((r) => !off.includes(r.supplierId));
  if (!runs.length) throw dataError('refused', 'Put a stop back to send', 'nostops');
  const old = pendingCashAsk(raw, null);
  if (old && old.status === 'done') throw dataError('refused', 'The cash is handed over', 'given');
  const sids = runs.map((r) => r.supplierId), amount = Math.round(runs.reduce((t, r) => t + r.total, 0));
  // The same ask, still open: it went, and only its answer was lost. Sent again it was taken back and asked anew, three pushes for one (LINEUP Bu-34).
  const was = (old && old.payload) || {};
  if (old && Number(was.amount) === amount && Array.isArray(was.supplierIds) && was.supplierIds.length === sids.length && sids.every((x) => was.supplierIds.includes(x))) return;
  // A changed sum replaces the open ask, so Accounts never sees two.
  if (old) await withdraw(sb, s, old.id);
  await passOn(sb, s, 'trip_cash', 'accounts', 'round:' + crypto.randomUUID().slice(0, 8), {
    supplierId: sids[0], supplierIds: sids, supplier: namesOf(raw, sids), stops: runs.length, amount, for: s.name, v: 2,
  });
}

/** Accounts' first name, as the refusal says it ("Esther has given it"). */
const accountsName = (raw: Raw): string => firstWord((raw.members.find((m) => m.role === 'accounts') || {}).display_name) || 'Accounts';

/**
 * BUY-14 · take back the cash ask Accounts has not given: this buyer's own open trip_cash ask goes to
 * withdrawn (0125's RLS and guard let whoever passed it on withdraw it). The update matches only an ask still
 * open, so an ask Esther has given is never taken back: no row changed, refused.
 */
export async function takeBackCash(sb: Sb, s: Session, raw: Raw): Promise<void> {
  const ask = pendingCashAsk(raw, null);
  const given = () => dataError('refused', `${accountsName(raw)} has given it`, 'given');
  if (!ask || ask.status !== 'open' || String(ask.created_by || '') !== s.userId) throw given();
  const rows = await ok(sb.from('buyer_handoffs').update({ status: 'withdrawn' })
    .eq('shop_id', s.shopId).eq('id', ask.id).eq('kind', 'trip_cash').eq('created_by', s.userId).eq('status', 'open').select('id'));
  if (!Array.isArray(rows) || rows.length === 0) throw given();
}

/** W17a buyer.html:4449 dropStop: the stop is called off; the cash it carried moves to a stop that stays. */
async function dropStop(sb: Sb, s: Session, x: Row, note: string, keep: Row | null): Promise<void> {
  const cash = x.cash_given != null ? Number(x.cash_given) : null;
  if (keep && cash != null && cash > 0) {
    const k = (await readRow(sb, s, 'collection_trips', keep.id)) || keep;
    await ok(sb.from('collection_trips').update({ cash_given: (Number(k.cash_given) || 0) + cash }).eq('shop_id', s.shopId).eq('id', k.id));
  }
  await ok(sb.from('collection_trips').update({ voided: true, note, ...(keep && cash != null ? { cash_given: 0 } : {}) }).eq('shop_id', s.shopId).eq('id', x.id));
  // Its shelf buys wait for the next trip (W17a).
  await ok(sb.from('restock_buys').update({ status: 'planned', trip_id: null }).eq('shop_id', s.shopId).eq('trip_id', x.id).eq('status', 'on_trip').is('for_line', null));
  setStopPay(s.userId, String(x.id), null);
}

/**
 * The planned trip's stops on or off. Before the cash ask, kept on the phone (buyer.html planSel). Changing
 * the stops while the ask waits withdraws it (the sum changed: ask again). On the road, a stop off is W17a.
 */
export async function setStopOff(sb: Sb, s: Session, raw: Raw, sid: string, off: boolean): Promise<void> {
  const live = liveRound(raw);
  if (live) {
    if (!off) throw dataError('refused', 'Its lines go back to the plan for the next trip', 'off');
    const x = live.find((t) => !t.voided && t.status === 'collecting' && String(t.supplier_id) === String(sid));
    if (!x) throw dataError('refused', 'That stop is not on the trip');
    const open = (t: Row) => t.id !== x.id && !t.voided && t.status === 'collecting' && !(raw.keep.pay[t.id] || {}).done;
    await dropStop(sb, s, x, 'Off the trip', live.find(open) || live.find((t) => t.id !== x.id && !t.voided) || null);
    return;
  }
  const ask = pendingCashAsk(raw, null);
  if (ask && ask.status === 'done') throw dataError('refused', 'The cash is handed over for these stops', 'given');
  const next = off ? [...raw.keep.off, sid] : raw.keep.off.filter((x) => x !== String(sid));
  const on = off ? (raw.keep.on || []).filter((x) => x !== String(sid)) : [...(raw.keep.on || []), String(sid)];
  if (off && !runsOf(raw).some((r) => !offNow(runsOf(raw), { off: next, on }, raw.now).includes(r.supplierId))) throw dataError('refused', 'A trip needs one stop at least', 'nostops');
  if (ask) await withdraw(sb, s, ask.id);
  setOff(s.userId, s.shopId, next);
  setOn(s.userId, s.shopId, on);
}

/** W13 buyer.html:3938 slide:trip, the Buyer as runner on Accounts' cash: one trip per stop, in round order. */
async function startRound(sb: Sb, s: Session, raw: Raw, now: number): Promise<Row[]> {
  let trips: Row[];
  try { trips = await selectAll(sb, s.shopId, 'collection_trips'); } catch (e) { return readFail(e); }
  const fresh: Raw = { ...raw, trips };
  // Written already: by "off on the trip", or by another phone of his.
  const out = liveRound(fresh);
  if (out) return out;
  const ask = pendingCashAsk(fresh, null);
  if (!ask) throw dataError('refused', 'Ask Accounts for the cash first', 'nocash');
  if (ask.status !== 'done') throw dataError('refused', 'Waiting for Accounts to hand over the cash', 'nocash');
  const me = runner(raw);
  const sids = ((ask.payload || {}).supplierIds || []).map(String);
  const runs = runsOf(fresh, trips).filter((r) => sids.includes(r.supplierId));
  if (!runs.length) throw dataError('refused', 'Somebody is already on the way for those stops', 'taken');
  const stamp = now.toString(36).toUpperCase(), given = Number((ask.payload || {}).amount) || 0;
  let left = given;
  const rows = runs.map((run, i) => {
    const at = new Date(now + i).toISOString();
    const cash = i === runs.length - 1 ? Math.max(0, left) : Math.min(run.total, Math.max(0, left));
    left -= cash;
    return {
      id: 'TRIP-' + stamp + (runs.length > 1 ? '-' + (i + 1) : ''), shop_id: s.shopId, supplier_id: run.supplierId, status: 'collecting', assigned_worker_id: me.id,
      created_at: at, assigned_at: at, accepted_at: at, collected_at: null, confirmed_at: null, note: null, voided: false, cash_given: cash,
      lines: run.lines.map((l) => ({
        orderId: l.q.id, lineId: l.it.lineId, productId: l.it.productId, variantIdx: l.it.variantIdx == null ? null : l.it.variantIdx,
        productName: l.it.productName || 'Item', unit: l.it.unit || '', packUnit: l.it.packUnit || '', packQty: Number(l.it.packQty) || 0, qtyIn: l.it.qtyIn || '',
        clientName: (l.q.client && l.q.client.name) || 'Unnamed client', qty: l.qty, expectedPrice: l.unitCost, gotQty: null, gotPrice: null,
      })),
    };
  });
  // Every stop in one write: a round is never half on the books when the signal drops.
  await ok(sb.from('collection_trips').insert(rows));
  // A carton's shelf part Ruth let go rides inside its order line: its restock row goes on this trip (buyer.html:5947).
  for (let i = 0; i < runs.length; i++) {
    for (const l of runs[i].lines) {
      if (l.carton && l.carton.state === 'ok' && l.carton.askId) {
        await ok(sb.from('restock_buys').update({ status: 'on_trip', trip_id: rows[i].id }).eq('shop_id', s.shopId).eq('id', l.carton.askId).eq('status', 'planned'));
      }
      // A shelf buy rides as its own line (shelf.ts): its row goes on this trip, as the books expect (W21).
      if (l.q.id === RESTOCK) {
        await ok(sb.from('restock_buys').update({ status: 'on_trip', trip_id: rows[i].id }).eq('shop_id', s.shopId).eq('id', l.it.lineId).eq('status', 'planned'));
      }
    }
  }
  // The cash belongs to this round from now on (0151).
  await ok(sb.from('buyer_handoffs').update({ payload: { ...(ask.payload || {}), round: stem(rows[0].id), v: 2 } }).eq('shop_id', s.shopId).eq('id', ask.id));
  setOff(s.userId, s.shopId, []);
  return rows;
}

/**
 * Off on the trip (docs/spec/04-screens-buyer-data.md §6b): the round is written as he goes, not at the first stop
 * done, so each supplier sees "coming" and can say Ready. A round on the books already is left as it is.
 */
export async function setOffNow(sb: Sb, s: Session, raw: Raw, now: number): Promise<void> {
  if (!liveRound(raw)) await startRound(sb, s, raw, now);
}

/**
 * W15 + W17 buyer.html:4013 flushTrip, 4433 markStopDone: what came is written to the stop's lines, then the stop
 * is done on this phone with what was paid. Each line's price paid (gotPrice) is its share of that payment
 * (rules.paidShares, the rule the Hand in screen shows), so got × gotPrice adds up to what was really paid
 * and the order's cost in the books is the screen's. The first stop starts the round (W13).
 * The designed page takes no receipt photo: the stop is kept as "no receipt" (spec §7).
 */
export async function stopDone(sb: Sb, s: Session, raw: Raw, sid: string, counts: StopCount[], paid: UGX, now: number): Promise<void> {
  const round = liveRound(raw) || await startRound(sb, s, raw, now);
  const x = round.find((t) => !t.voided && t.status === 'collecting' && String(t.supplier_id) === String(sid));
  if (!x) throw dataError('refused', 'That stop is not on the trip');
  const row = await readRow(sb, s, 'collection_trips', x.id);
  if (!row || row.voided || row.status !== 'collecting') throw dataError('refused', 'That stop has already changed');
  const lines: Row[] = (Array.isArray(row.lines) ? row.lines : []).map((l: Row) => {
    const c = counts.find((k) => k.orderId === phoneOrderId(l.orderId) && String(k.key) === String(l.lineId));
    if (!c || !(Number(c.got) >= 0)) return { ...l };
    return { ...l, gotQty: Number(c.got), gotPrice: l.expectedPrice == null ? null : Number(l.expectedPrice) };
  });
  await ok(sb.from('collection_trips').update({ lines }).eq('shop_id', s.shopId).eq('id', x.id));
  // buyer.html:4419 stopReadyWhy.
  const open = lines.filter((l) => gotOf(l) == null).length;
  if (open) throw dataError('refused', `Say what came back for ${open} more line${open === 1 ? '' : 's'} first: 0 is an answer`, 'unanswered');
  const none = lines.length > 0 && lines.every((l) => gotOf(l) === 0);
  if (!none) {
    const h = roundCash(raw, stem(x.id)) || (liveRound(raw) ? null : pendingCashAsk(raw, null));
    if (!h || h.status !== 'done') throw dataError('refused', 'No cash from Accounts yet', 'nocash');
    if (!(paid > 0)) throw dataError('refused', 'Enter what you paid first', 'nopay');
    // A carton's shelf part Ruth let go is paid here too (its restock row is on this trip): it is in the plan,
    // and it takes its own share of the payment, so the order line's price paid is the order's own (B-3).
    const extra = shelfOf(raw, x.id, lines);
    const plan = tripPlanFor({ lines }) + extra.reduce((t, v) => t + v, 0);
    if (plan > 0 && Math.abs(paid - plan) > plan * 0.3) throw dataError('refused', `Check the amount paid: ${Math.round(Math.abs(paid - plan) / plan * 100)}% off the plan`, 'odd');
    const priced = pricedLines(lines, paid, extra);
    if (priced.some((l, i) => l.gotPrice !== lines[i].gotPrice)) await ok(sb.from('collection_trips').update({ lines: priced }).eq('shop_id', s.shopId).eq('id', x.id));
  }
  setStopPay(s.userId, String(x.id), { amount: none ? 0 : Math.round(paid), noReceipt: true, done: new Date(now).toISOString(), skip: false });
}

/** Per trip line, the shelf part of its carton paid at this stop: the restock row Ruth let go, on this trip (0151). */
export function shelfOf(raw: Raw, tripId: unknown, lines: Row[]): UGX[] {
  const rows = (raw.restock || []).filter((r: Row) => r.for_line && String(r.trip_id) === String(tripId) && (r.status === 'on_trip' || r.status === 'collected'));
  return lines.map((l) => {
    if (!((gotOf(l) ?? 0) > 0)) return 0;
    const r = rows.find((x: Row) => String(x.for_line) === `${l.orderId}:${l.lineId}`);
    return r ? Math.round((Number(r.qty) || 0) * (Number(r.price) || 0)) : 0;
  });
}

/**
 * The stop's lines with each line's price paid: its share of the payment over what came (rules.paidShares).
 * `extra`: per line, a carton's shelf part paid with it (shelfOf), which takes its own share and never the line's.
 */
export function pricedLines(lines: Row[], paid: UGX, extra: UGX[] = []): Row[] {
  const came = lines.map((l) => (gotOf(l) ?? 0) * (Number(l.expectedPrice) || 0));
  const shares = paidShares(paid, [...came, ...lines.map((_l, i) => extra[i] || 0)]);
  return lines.map((l, i) => {
    const g = gotOf(l);
    return g && g > 0 ? { ...l, gotPrice: shares[i] / g } : l;
  });
}

/**
 * Undo a stop just done (TripOn.dc.html, Success "Undo 5"). Done-here lives on this phone until the
 * hand-in (keep.ts), so undo clears it there; what came stays on the lines as a draft. Once the stop is
 * handed in (collected) there is nothing to undo here.
 */
export async function undoStop(sb: Sb, s: Session, raw: Raw, sid: string): Promise<void> {
  const round = liveRound(raw) || [];
  const x = round.find((t) => !t.voided && String(t.supplier_id) === String(sid));
  if (!x) throw dataError('refused', 'That stop is not on the trip');
  const row = await readRow(sb, s, 'collection_trips', x.id);
  if (!row || row.voided || row.status !== 'collecting') throw dataError('refused', 'Already handed in');
  setStopPay(s.userId, String(x.id), { done: null, amount: null });
}

/**
 * W18 buyer.html:4496 slide:handin: the stops done go in together (one collected_at); stops not reached are
 * off the round first, so the one push counts only what came back; then W19 each stop's prices to the list.
 * Not written here (pages not designed): receipts to Accounts (W20), own money (W18a), restock lines (W21).
 */
export async function handIn(sb: Sb, s: Session, raw: Raw, now: number): Promise<void> {
  const round = liveRound(raw);
  if (!round) throw dataError('refused', 'No trip on the road', 'notrip');
  const stops = round.filter((t) => !t.voided && t.status === 'collecting');
  const going = stops.filter((t) => (raw.keep.pay[t.id] || {}).done), left = stops.filter((t) => !going.includes(t));
  if (!going.length) throw dataError('refused', 'Say Done at a stop first', 'nodone');
  const ready: Row[] = [];
  for (const x of going) {
    const r = await readRow(sb, s, 'collection_trips', x.id);
    if (r && !r.voided && r.status === 'collecting') ready.push(r);
  }
  if (!ready.length) throw dataError('refused', 'That trip has already been handed in', 'done');
  for (const x of left) await dropStop(sb, s, x, 'Left for a later trip', ready[ready.length - 1]);
  const at = new Date(now).toISOString();
  for (const t of ready) {
    const lines = (t.lines || []).map((l: Row) => { const g = gotOf(l); return g != null && g < Number(l.qty) && l.gotPrice != null && Number(l.gotPrice) === Number(l.expectedPrice) ? { ...l, gotPrice: null } : l; });
    const P = raw.keep.pay[t.id] || {}, none = lines.length > 0 && lines.every((l: Row) => gotOf(l) === 0);
    const pay = { own: false, amount: none ? 0 : Math.round(Number(P.amount) || 0), receipt: 'none', at };
    await ok(sb.from('collection_trips').update({ status: 'collected', collected_at: at, lines, pay }).eq('shop_id', s.shopId).eq('id', t.id));
  }
  // The cartons' shelf parts came with their lines (buyer.html:5952 restockCollected).
  for (const t of ready) {
    for (const r of raw.restock.filter((x) => x.for_line && x.status === 'on_trip' && String(x.trip_id) === String(t.id))) {
      await ok(sb.from('restock_buys').update({ status: 'collected' }).eq('shop_id', s.shopId).eq('id', r.id));
    }
  }
  for (const t of ready) {
    await sb.rpc('trip_prices_to_list', { p_shop_id: s.shopId, p_trip_id: t.id }).then(() => undefined, () => undefined);
    setStopPay(s.userId, String(t.id), null);
  }
}

/**
 * B-3 buyer.html:3570 cartonask: ask Ruth for a carton's shelf part — the restock_buys row 0151 reads (held,
 * for_line = order:line, the shelf part at the carton's rate); its trigger pushes carton.ask to the Manager.
 * Once: a line already asked is refused.
 */
export async function askCarton(sb: Sb, s: Session, raw: Raw, orderId: number, lineId: string): Promise<void> {
  const hit = runsOf(raw).flatMap((r) => r.lines.map((l) => ({ r, l }))).find(({ l }) => Number(l.q.id) === Number(orderId) && String(l.it.lineId) === String(lineId));
  const c = hit && hit.l.carton;
  if (!hit || !c) throw dataError('refused', 'That line has changed');
  if (c.state !== 'ask') throw dataError('refused', 'Asked already', 'asked');
  const it = hit.l.it;
  // Asked a moment ago and the answer was lost: the same ask, not a second carton.
  const had = await ok<Row[]>(sb.from('restock_buys').select('id').eq('shop_id', s.shopId).eq('for_line', `${orderId}:${lineId}`).in('status', ['held', 'planned', 'on_trip']).limit(1));
  if (had && had.length) return;
  await ok(sb.from('restock_buys').insert({
    id: crypto.randomUUID(), shop_id: s.shopId, product_id: it.productId, variant_idx: it.variantIdx == null ? null : it.variantIdx,
    qty: c.shelf, unit: String(it.unit || ''), supplier_id: hit.r.supplierId, price: Math.round(c.rate), status: 'held',
    for_line: `${orderId}:${lineId}`, created_by: s.userId,
  }));
}
