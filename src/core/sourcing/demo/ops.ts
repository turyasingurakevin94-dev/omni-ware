/*
 * What each Sourcing write does to the sample shop, as the server would (pure: the books and the
 * time in, the books changed in place). The demo source (index.ts) runs these after a short wait;
 * the sample day (seed.ts) runs the same ones at the day's times, so the day and the app agree.
 */
import { sizeAt, sizePrice, withSizes, type SizeSeen } from '../sizes.ts';
import type { RivalPrice } from '../packing.ts';
import { dataError } from '../../datasource.ts';
import { initials } from '../../names.ts';
import { dayOf } from '../../time.ts';
import { sameAsk, sellsLike } from '../match.ts';
import { dueFor } from '../prices.ts';
import { asksFor, bookStatus, stageOf } from '../rules.ts';
import type { Heard, ListForm, PriceCheck, PriceIn, SeenFor } from '../source.ts';
import type { Ask, Asker, PriceRow, Quote, SourcingBooks } from '../types.ts';

export type B = SourcingBooks;

export function askOf(b: B, id: string): Ask {
  const a = b.asks.find((x) => x.id === id);
  if (!a) throw dataError('missing', 'That ask has gone');
  return a;
}

const settle = (a: Ask, t: number): void => {
  const s = bookStatus(stageOf(a));
  if (a.status !== 'listed' && s !== a.status) { a.status = s; a.stageAt = t; }
};

function quoteOf(a: Ask, sid: string): Quote {
  let q = a.quotes.find((x) => x.supplierId === sid);
  if (!q) { q = { supplierId: sid, askedAt: null, price: null, unit: a.unit || 'pc', packUnit: '', packQty: 0, answeredAt: null, no: false }; a.quotes.push(q); }
  return q;
}

export function ask(b: B, t: number, sid: string, askIds: string[]): void {
  if (!b.suppliers.some((s) => s.id === sid)) throw dataError('missing', 'No such supplier');
  (askIds.length ? askIds : asksFor(b, t, sid)).forEach((id) => {
    const a = askOf(b, id), q = quoteOf(a, sid);
    q.askedAt = t;
    settle(a, t);
  });
  if (dueFor(b, t, sid).length) b.pricesAsked[sid] = t;
}

export function pricesIn(b: B, t: number, sid: string, prices: PriceIn[]): void {
  prices.forEach((p) => {
    if (!(p.price > 0)) throw dataError('refused', 'Type their price first', 'noprice');
    const a = askOf(b, p.askId), q = quoteOf(a, sid), sized = (p.sizes || []).filter((x) => x.size.trim() && x.per);
    if (sized.length) { a.sizes = withSizes(a.sizes || [], sized.map((x) => x.size)); sizedQuote(a, q, sized, t); }
    else Object.assign(q, { askedAt: q.askedAt ?? t, price: p.price, unit: p.unit, packUnit: p.packUnit || '', packQty: p.packQty || 0, answeredAt: t, no: false });
    settle(a, t);
  });
}

/** A supplier's price for each size given, in that size's place; the quote's own price is the lowest of them. */
function sizedQuote(a: Ask, q: Quote, priced: SizeSeen[], t: number): void {
  const had = q.sizes || [], all = a.sizes as string[];
  q.sizes = all.map((_s, i) => had[i] || null);
  priced.forEach((x) => { const y = x.per as RivalPrice; (q.sizes as NonNullable<Quote['sizes']>)[sizeAt(all, x.size)] = { price: y.price, unit: y.unit, packUnit: y.packUnit, packQty: y.packQty }; });
  const low = (q.sizes.filter(Boolean) as { price: number; unit: string; packUnit: string; packQty: number }[]).sort((x, y) => x.price - y.price)[0];
  Object.assign(q, { askedAt: q.askedAt ?? t, price: low.price, unit: low.unit, packUnit: low.packUnit, packQty: low.packQty, answeredAt: t, no: false });
}

export function notFound(b: B, t: number, sid: string, askId: string): void {
  const a = askOf(b, askId), q = quoteOf(a, sid);
  q.no = true; q.answeredAt = t; q.askedAt = q.askedAt ?? t;
  settle(a, t);
}

function confirm(b: B, t: number, r: PriceRow, price: number | null): void {
  if (price != null) r.cost = price;
  r.day = dayOf(t); r.source = 'confirmed';
  r.confirmedBy = { by: b.me.id, name: b.me.name, phone: false };
}

export function pricesSame(b: B, t: number, sid: string): void {
  dueFor(b, t, sid).forEach((r) => confirm(b, t, r, null));
}

export function pricesChecked(b: B, t: number, sid: string, checks: PriceCheck[]): void {
  const due = dueFor(b, t, sid);
  checks.forEach((c) => {
    const r = due.find((x) => x.id === c.priceId);
    if (!r) throw dataError('refused', 'That price was confirmed already', 'done');
    if (c.price != null && !(c.price > 0)) throw dataError('refused', 'Type their price first', 'noprice');
    confirm(b, t, r, c.price);
  });
}

export function list(b: B, t: number, id: string, f: ListForm): void {
  const a = askOf(b, id);
  if (!f.name.trim()) throw dataError('refused', 'Name it to list', 'noname');
  const priced = a.quotes.filter((q) => q.price && !q.no);
  if (!priced.length) throw dataError('refused', 'No supplier has a price yet', 'noprice');
  let pid = a.productId;
  if (!pid) { pid = 'p-' + f.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'); b.items.push({ id: pid, name: f.name.trim(), aisle: f.aisle, stock: 0 }); }
  const slots: (number | null)[] = a.sizes && a.sizes.length ? a.sizes.map((_s, i) => i) : [null];
  priced.forEach((q, i) => slots.forEach((vi) => {
    const x = vi == null ? { price: q.price as number, unit: q.unit } : sizePrice(q, vi);
    if (x) b.prices.push({ id: `pr-${pid}-${i}${vi == null ? '' : '-' + vi}`, productId: pid as string, item: f.name.trim() + (vi == null ? '' : ` · ${(a.sizes as string[])[vi]}`), supplierId: q.supplierId, cost: x.price, unit: x.unit, day: dayOf(t), source: 'manual', inDemand: false });
  }));
  Object.assign(a, { name: f.name.trim(), productId: pid, status: 'listed', listedAt: t, stageAt: t, hold: f.hold, idea: f.idea, aisle: f.aisle });
}

export function drop(b: B, t: number, id: string, reason: string): void {
  const a = askOf(b, id);
  if (a.status === 'listed') throw dataError('refused', 'It is listed already', 'listed');
  a.dropped = { at: t, reason: reason.trim() || 'No supplier has it' };
}

const me = (b: B, t: number, client: string | null, customerId: string | null, qty: number | null): Asker =>
  ({ kind: 'me', by: b.me.id, name: b.me.name, initials: b.me.initials, tint: b.me.tint, client, customerId, orderId: null, qty, at: t });

function newAsk(b: B, t: number, name: string, qty: number | null, unit: string, askers: Asker[], like: string[]): Ask {
  const a: Ask = {
    id: 'SRC-' + t.toString(36).toUpperCase() + (b.asks.length || ''), name: name.trim(), qty, unit, status: 'asked', createdAt: t, stageAt: t, listedAt: null, dropped: null,
    productId: null, image: null, askers, quotes: [], like, clientWaits: null, rival: null, seen: false, hold: null, idea: null, aisle: null, agentAsk: null,
  };
  b.asks.push(a);
  return a;
}

/** A photo as a link this page can draw. */
const photoUrl = (p: Blob): string => (typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(p) : 'demo:photo');

export function setPhoto(b: B, askId: string, photo: Blob | null): void {
  const a = b.asks.find((x) => x.id === askId);
  if (!a) throw dataError('missing', 'That ask has gone');
  a.image = photo ? photoUrl(photo) : null;
}

export function capture(b: B, t: number, h: Heard): string {
  if (!h.words.trim()) throw dataError('refused', 'Say what they asked for', 'nowords');
  const open = b.asks.filter((a) => !a.dropped && a.status !== 'listed');
  const same = h.join === undefined ? sameAsk(open, h.words) : open.find((a) => a.id === h.join) || null;
  const who = me(b, t, h.how === 'client' ? h.client : null, h.customerId, h.qty);
  const sid = (h.shop || '').trim() ? addSupplier(b, h.shop as string, '', '') : null, per = h.rivalPer;
  const seenAt = (a: Ask): void => {
    if (h.photo && !a.image) a.image = photoUrl(h.photo);
    if (h.shop) a.seenShop = h.shop;
    const seen = h.sizes || [];
    if (seen.length) {
      a.sizes = withSizes(a.sizes || [], seen.map((x) => x.size));
      const pr = seen.filter((x) => x.per).sort((x, y) => (x.per as RivalPrice).price - (y.per as RivalPrice).price), low = pr[0] && pr[0].per;
      if (!low) { if (sid) quoteOf(a, sid); return; }
      if (!sid) { a.rival = low.price; a.rivalUnit = low.unit; return; }
      sizedQuote(a, quoteOf(a, sid), pr, t);
      settle(a, t);
      return;
    }
    if (!sid) { if (h.rival) { a.rival = h.rival; a.rivalUnit = per ? per.unit : ''; } return; }
    const q = quoteOf(a, sid);
    if (per) pricesIn(b, t, sid, [{ askId: a.id, price: per.price, unit: per.unit, packUnit: per.packUnit, packQty: per.packQty, forPack: per.forPack }]);
    else a.like = [sid, ...a.like.filter((x) => x !== sid)], q.no = false;
  };
  if (same) { same.askers.push(who); seenAt(same); return same.id; }
  const a = newAsk(b, t, h.words, h.qty, h.unit, [who], h.suppliers.length ? h.suppliers : sellsLike(h.words, b));
  a.seen = h.how === 'spotted';
  seenAt(a);
  return a.id;
}

/** That shop's price for an item on the list: their known price moves, a new one is added; a new size goes last. */
export function priceFor(b: B, t: number, x: SeenFor, shop: string): void {
  const it = b.items.find((p) => p.id === x.productId);
  if (!it) throw dataError('missing', 'No such item');
  if (!(x.per && x.per.price > 0)) throw dataError('refused', 'Type their price first', 'noprice');
  const sid = addSupplier(b, shop, '', '');
  let vi = x.vi;
  if (x.newSize && x.newSize.trim()) {
    if (!it.sizes || !it.sizes.length) throw dataError('refused', 'Add this size on the console', 'twokinds');
    const at = sizeAt(it.sizes, x.newSize);
    if (at >= 0) vi = at; else { it.sizes = [...it.sizes, x.newSize.trim()]; vi = it.sizes.length - 1; }
  }
  if (it.sizes && it.sizes.length ? vi == null : vi != null) throw dataError('refused', 'Which size?', 'nosize');
  const had = b.prices.find((r) => r.productId === it.id && r.supplierId === sid && (r.vi ?? null) === vi);
  const row = { cost: x.per.price, unit: x.per.unit, packUnit: x.per.packUnit, packQty: x.per.packQty, day: dayOf(t) };
  if (had) Object.assign(had, row, { source: 'confirmed' });
  else b.prices.push({ id: `pr-${it.id}-${sid}-${vi ?? 'x'}`, productId: it.id, item: it.name + (vi != null && it.sizes ? ` · ${it.sizes[vi]}` : ''), supplierId: sid, vi, ...row, source: 'manual', inDemand: false });
}

export function missSame(b: B, norms: string[], productId: string): void {
  if (!b.items.some((p) => p.id === productId)) throw dataError('missing', 'No such item');
  norms.forEach((word) => { if (!b.names.some((n) => n.word === word)) b.names.push({ word, productId }); });
}

export function missAskFor(b: B, t: number, label: string, norms: string[]): string {
  const askers: Asker[] = [];
  b.misses.filter((m) => norms.includes(m.norm)).forEach((m) => {
    const kind = m.source === 'web' ? 'website' : m.source === 'agent' ? 'agent' : 'sales';
    if (askers.some((x) => x.kind === kind && x.by === m.by)) return;
    const p = kind === 'agent' ? b.agents.find((x) => x.id === m.by) : b.team.find((x) => x.id === m.by);
    const name = kind === 'website' ? 'The website' : p ? p.name : 'Sales';
    askers.push({ kind, by: kind === 'website' ? null : m.by, name, initials: p ? p.initials : initials(name), tint: p ? p.tint : 'n', client: m.client, customerId: null, orderId: null, qty: null, at: m.at });
  });
  return newAsk(b, t, label, null, '', askers, sellsLike(label, b)).id;
}

export function missNotOurs(b: B, t: number, norms: string[]): void {
  b.mutes.push({ words: norms, at: t });
}

export function merge(b: B, keep: string, fold: string): void {
  if (keep === fold || !b.suppliers.some((s) => s.id === keep) || !b.suppliers.some((s) => s.id === fold)) throw dataError('refused', 'Pick two suppliers', 'pair');
  b.prices.forEach((r) => { if (r.supplierId === fold) r.supplierId = keep; });
  b.asks.forEach((a) => a.quotes.forEach((q) => { if (q.supplierId === fold) q.supplierId = keep; }));
  b.suppliers = b.suppliers.filter((s) => s.id !== fold);
  if (b.pricesAsked[fold]) delete b.pricesAsked[fold];
}

const pair = (x: string, y: string): [string, string] => (x < y ? [x, y] : [y, x]);
const closeFix = (b: B, fixId: string | null): void => { if (fixId) b.fixes = b.fixes.filter((f) => f.id !== fixId); };

export function sameItem(b: B, keep: string, other: string, fixId: string | null): void {
  const o = b.items.find((p) => p.id === other);
  if (!o || !b.items.some((p) => p.id === keep)) throw dataError('missing', 'No such item');
  const [a, c] = pair(keep, other);
  b.twins.push({ a, b: c, verdict: 'same' });
  const word = o.name.trim().toLowerCase().slice(0, 60);
  if (!b.names.some((n) => n.word === word)) b.names.push({ word, productId: keep });
  closeFix(b, fixId);
}

export function differentItems(b: B, x: string, y: string, fixId: string | null): void {
  const [a, c] = pair(x, y);
  b.twins.push({ a, b: c, verdict: 'different' });
  closeFix(b, fixId);
}

export function applyFix(b: B, fixId: string): void {
  const f = b.fixes.find((x) => x.id === fixId);
  if (!f) throw dataError('refused', 'Applied already', 'done');
  const s = b.suppliers.find((x) => x.id === f.supplierId);
  if (!s) throw dataError('missing', 'No such supplier');
  f.fixes.forEach((x) => { if (x.field === 'phone') s.phone = x.now; if (x.field === 'name') s.name = x.now; if (x.field === 'place') s.place = x.now; });
  closeFix(b, fixId);
}

export function moveAisle(b: B, productId: string, aisle: string): void {
  const p = b.items.find((x) => x.id === productId);
  if (!p) throw dataError('missing', 'No such item');
  p.aisle = aisle;
}

export function addSupplier(b: B, name: string, phone: string, place: string): string {
  const n = name.trim();
  if (!n) throw dataError('refused', 'Type their name', 'noname');
  const had = b.suppliers.find((s) => s.name.trim().toLowerCase() === n.toLowerCase());
  if (had) return had.id;
  const id = 'S' + String(b.suppliers.length + 1).padStart(3, '0');
  b.suppliers.push({ id, name: n, phone, place, whatsapp: !!phone });
  return id;
}

export function editSupplier(b: B, id: string, patch: { name?: string; phone?: string; place?: string }): void {
  const s = b.suppliers.find((x) => x.id === id);
  if (!s) throw dataError('missing', 'No such supplier');
  Object.assign(s, Object.fromEntries(Object.entries(patch).filter(([, v]) => v != null)));
}
