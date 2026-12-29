/*
 * What a supplier says in their app, put on the order line by line (docs/spec/04-screens-buyer-data.md §6b).
 *
 *   foldShort(q, a, c)     "short": what they have stays theirs, the rest of each line waits for the Buyer; a new
 *                          price waits for his "Take it" (supplierConfirms[sid].said), else the supplier is confirmed
 *   settleSaid(q, c)       the last new price taken, or its line gone elsewhere: the supplier is confirmed
 *   newPriceOf(q, it)      the price said for a line and not taken yet
 *
 * The rest is a line of its own, so the terms, the Checking gate and the trip hold only what the supplier has. Its
 * lineId is the next number free, worked out from the order alone: two phones folding one answer write the same order.
 */
import type { Row } from '../../supabase/client.ts';
import { hasSaid, setConfirm, supplierGroups, supplierTerms, type Ctx, type Q } from './order.ts';

const num = (v: unknown): number => Number(v) || 0;
/** Counts keep three places at most, so 2.4 − 1.1 is 1.3 on every phone. */
const less = (a: number, b: number): number => Math.round((a - b) * 1000) / 1000;
const nextId = (q: Q): number => (q.items || []).reduce((m: number, it: Row) => Math.max(m, Number.isInteger(Number(it.lineId)) ? Number(it.lineId) : 0), 0) + 1;

/**
 * Whether this order's lines may be split. Not an agent's: the shop's yes to an agent is to the exact lines
 * (shopConfirmedTerms). Not a line with no typed price that is not "Price coming": the shop's price for it goes by
 * the quantity, so two parts could cost the client another sum than one.
 */
export function canSplit(q: Q, sid: string): boolean {
  if (q.originAgentId) return false;
  return (q.items || []).filter((it: Row) => it && String(it.supplierId) === sid)
    .every((it: Row) => it.priceAsk || it.givenAway || num(it.sellPrice) > 0);
}

/** The part they do not have: the line as sold, with nobody to buy it from. */
function restOf(it: Row, qty: number, lineId: unknown, outOf: Row): Row {
  const r: Row = { ...it, lineId, qty, supplierId: '', outOf };
  delete r.supplierName; delete r.pickKept; delete r.repricedAt; delete r.repricedBy;
  // The Manager's answer and the shop's own price stay with the line they were given on; the sum the client pays is the same.
  delete r.priceReview; delete r.priceNote; delete r.shopPriced; delete r.priceToldAt;
  // A cost over the selling price is that supplier's, never the next one's (and no line may start under its cost, 0171).
  if (num(r.sellPrice) > 0 && num(r.price) > num(r.sellPrice)) { r.price = num(r.priceWas) > 0 && num(r.priceWas) <= num(r.sellPrice) ? num(r.priceWas) : 0; }
  delete r.priceWas;
  return wholePacks(r);
}

/** "3 cartons" only while the count is whole cartons. */
function wholePacks(it: Row): Row {
  if (it.qtyIn === 'pack' && num(it.packQty) > 0 && num(it.qty) % num(it.packQty) !== 0) it.qtyIn = 'unit';
  return it;
}

export interface Said { sid: string; at: number; note: string; changes: Row[] }

/** False: nothing they said is on this order. */
export function foldShort(q: Q, a: Said, c: Ctx): boolean {
  const mine = (q.items || []).filter((it: Row) => it && String(it.supplierId) === a.sid);
  const saidOf = (it: Row) => a.changes.find((x) => x && String(x.lineId) === String(it.lineId));
  if (!mine.some(saidOf)) return false;
  let id = nextId(q);
  const said: Row[] = [], items: Row[] = [], rest: Row[] = [];
  (q.items || []).forEach((it: Row) => {
    const s = it && String(it.supplierId) === a.sid ? saidOf(it) : null;
    if (!s) { items.push(it); return; }
    const asked = num(it.qty), have = Math.max(0, Math.min(asked, num(s.have)));
    const outOf = { supplierId: a.sid, at: a.at, have, asked };
    if (have <= 0) { items.push(restOf(it, asked, it.lineId, outOf)); return; }
    if (num(s.price) > 0 && Math.round(num(s.price)) !== Math.round(num(it.price))) said.push({ lineId: it.lineId, price: Math.round(num(s.price)) });
    if (have >= asked) { items.push(it); return; }
    // The price they said yes to holds for fewer too: the trip buys at it, not at the list's price for the smaller count.
    items.push(wholePacks({ ...it, qty: have, repricedAt: it.repricedAt || a.at }));
    rest.push(restOf(it, less(asked, have), id, outOf));
    id += 1;
  });
  // At the end: every line already on the order keeps its place.
  q.items = [...items, ...rest];
  if (!supplierGroups(q).some((g) => String(g.supplierId) === a.sid)) {
    setConfirm(q, a.sid, 'problem', a.note, { by: 'supplier', at: a.at }, c);
  } else if (said.length) {
    const prev: Row = (q.supplierConfirms || {})[a.sid] || {};
    q.supplierConfirms = { ...(q.supplierConfirms || {}), [a.sid]: {
      state: 'pending', at: a.at, askedAt: prev.askedAt || a.at, ...(prev.askedHow ? { askedHow: prev.askedHow } : {}), terms: supplierTerms(q, a.sid), note: a.note, by: 'supplier', said,
    } };
  } else setConfirm(q, a.sid, 'confirmed', a.note, { by: 'supplier', at: a.at }, c);
  return true;
}

/** The price they said for this line and the Buyer has not taken yet. */
export function newPriceOf(q: Q, it: Row): number | null {
  const rec: Row = (q.supplierConfirms || {})[String(it.supplierId || '')] || {};
  const s = hasSaid(rec) ? rec.said.find((x: Row) => String(x.lineId) === String(it.lineId)) : null;
  return s && Math.round(num(s.price)) !== Math.round(num(it.price)) ? Math.round(num(s.price)) : null;
}

/**
 * After a line of theirs changed hands or took its price. `before`: each supplier's terms before the change, so only
 * an answer that still stood is carried on. No new price left: they are confirmed on what is theirs now.
 */
export function settleSaid(q: Q, before: Record<string, boolean>, c: Ctx): void {
  Object.keys(before).filter((sid) => before[sid]).forEach((sid) => {
    const rec: Row = q.supplierConfirms[sid];
    const left = rec.said.filter((x: Row) => (q.items || []).some((it: Row) => it && String(it.supplierId) === sid && String(it.lineId) === String(x.lineId) && newPriceOf(q, it) != null));
    if (left.length) { rec.said = left; rec.terms = supplierTerms(q, sid); return; }
    delete rec.said;
    if (supplierGroups(q).some((g) => String(g.supplierId) === sid)) setConfirm(q, sid, 'confirmed', rec.note || '', { by: 'supplier', at: rec.at, ...(rec.askedHow ? { askedHow: rec.askedHow } : {}) }, c);
  });
}

/** Which suppliers' new prices stand on this order, as it is before a change (settleSaid). */
export function saidStanding(q: Q): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  Object.keys(q.supplierConfirms || {}).forEach((sid) => { const r = q.supplierConfirms[sid]; if (hasSaid(r) && r.terms === supplierTerms(q, sid)) out[sid] = true; });
  return out;
}
