/*
 * Rows → the Sourcing app's shapes (docs/spec/04-screens-sourcing-data.md §1–2), as sourcing.html
 * maps them (930–1000 rowTo…). Pure: tests can feed rows in.
 */
import { initials, tintFor } from '../../names.ts';
import { dayOf } from '../../time.ts';
import type { Member } from '../../types.ts';
import type { Row } from '../../supabase/client.ts';
import { sellsLike } from '../match.ts';
import { appsOf, saidOf } from './said.ts';
import type { Ask, Asker, Client, Fix, Item, Miss, PriceRow, Quote, SourcingBooks, Supplier } from '../types.ts';

/** Everything readRaw brings back, unshaped. */
export interface Raw {
  me: Member;
  team: Member[];
  leads: Row[]; agentAsks: Row[]; suppliers: Row[]; products: Row[]; prices: Row[]; quotes: Row[]; stock: Row[];
  customers: Row[]; agents: Row[]; presets: Row; log: Row[]; apartLog: Row[]; handoffs: Row[];
  /** suppliers_in_app's rows, or null while the server has no such function (before 0199). */
  apps: Row[] | null;
  proposals: Row[];
  misses: Row[]; mutes: Row[]; names: Row[]; twins: Row[];
  pricesAsked: Record<string, number>;
  now: number;
}

const ms = (v: unknown): number => { const t = typeof v === 'number' ? v : Date.parse(String(v || '')); return Number.isFinite(t) ? t : 0; };
const num = (v: unknown): number | null => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
/** sourcing.html:931 cleanName: a name saved with escaped quotes (4\" for 4") is shown as written. */
const clean = (n: unknown): string => String(n || '').replace(/\\(["'])/g, '$1');

/** sourcing.html:1316 priceRowTiers: the ladder, or retail then the pack's wholesale. */
export function tiersOf(r: Row): { minQty: number; price: number }[] {
  if (Array.isArray(r.tiers) && r.tiers.length) return r.tiers.map((t: Row) => ({ minQty: Number(t.minQty) || 1, price: Number(t.price) || 0 })).filter((t: { price: number }) => t.price > 0).sort((a: { minQty: number }, b: { minQty: number }) => a.minQty - b.minQty);
  const out: { minQty: number; price: number }[] = [];
  const retail = num(r.retail), wholesale = num(r.wholesale), pack = Number(r.pack_qty) || 0;
  if (retail != null) out.push({ minQty: 1, price: retail });
  if (wholesale != null && pack > 0) out.push({ minQty: pack, price: wholesale });
  else if (wholesale != null && retail == null) out.push({ minQty: 1, price: wholesale });
  return out;
}

/** sourcing.html:1101 candidateTiers: a candidate's ladder, or its one quoted price. */
function candPrice(c: Row): number | null {
  if (Array.isArray(c.tiers) && c.tiers.length) { const t = c.tiers.map((x: Row) => Number(x.price) || 0).filter((p: number) => p > 0); return t.length ? t[0] : null; }
  const p = Number(c.quotedPrice) || 0;
  return p > 0 ? p : null;
}

/** The sizes a lead comes in: its one list, or none (two lists crossed are the console's to work on: shown as their crossings). */
export function sizesOf(l: Row): string[] {
  const attrs = (Array.isArray(l.variant_attrs) ? l.variant_attrs : []).map((a: Row) => (Array.isArray(a && a.values) ? a.values.map((v: unknown) => String(v).trim()).filter(Boolean) : [])).filter((v: string[]) => v.length);
  return attrs.reduce((all: string[], vals: string[]) => (all.length ? all.flatMap((x) => vals.map((v) => `${x} / ${v}`)) : vals), []);
}
/** What a supplier charges for each size, by place. */
/** The tiers after the first: cheaper from that many on. */
const stepsOf = (tiers: unknown): { more?: { qty: number; price: number }[] } => {
  const t = (Array.isArray(tiers) ? tiers : []).map((x: Row) => ({ qty: Number(x && x.minQty) || 1, price: Number(x && x.price) || 0 })).filter((x) => x.price > 0).slice(1);
  return t.length ? { more: t } : {};
};
function sizeQuotes(c: Row, n: number): NonNullable<Quote['sizes']> {
  return Array.from({ length: n }, (_x, i) => {
    const t = Array.isArray(c.variantOverrides) && Array.isArray(c.variantOverrides[i]) ? c.variantOverrides[i].map((x: Row) => Number(x && x.price) || 0).filter((p: number) => p > 0) : [];
    const pk = (Array.isArray(c.packOverrides) && c.packOverrides[i]) || c;
    return t.length ? { price: t[0], unit: String(pk.unit || c.unit || 'pc'), packUnit: String(pk.packUnit || ''), packQty: Number(pk.packQty) || 0, ...stepsOf(c.variantOverrides[i]) } : null;
  });
}

const stockKey = (pid: string, vi: unknown): string => (vi == null || vi === '' ? pid : `${pid}::${vi}`);

/**
 * sourcing.html:1283 demandKeys: an item someone buys, quotes or holds — on an order in 90 days, or on
 * the shelf. Only these come due in today's share.
 */
function demand(raw: Raw): Set<string> {
  const since = raw.now - 90 * 86400000, set = new Set<string>();
  raw.quotes.forEach((q) => {
    if (q.voided) return;
    const p = q.payload || {}, t = ms(p.savedAt || p.createdAt || q.date);
    if (t && t < since) return;
    (Array.isArray(p.items) ? p.items : []).forEach((it: Row) => { if (it && it.productId) set.add(stockKey(String(it.productId), it.variantIdx)); });
  });
  raw.stock.forEach((s) => { if (Number(s.qty) > 0) set.add(String(s.key)); });
  return set;
}

function agentFace(raw: Raw, id: string) {
  const a = raw.agents.find((x) => String(x.id) === id);
  const name = a ? String(a.name || 'An agent') : 'An agent';
  return { name, initials: initials(name), tint: tintFor(name) };
}

/**
 * One request → its asker (sourcing.html:1219 SOURCE_KIND, 1070 reqIsClient). A request Sales sent
 * is the salesperson's (or the Buyer's: requests[].by is a buyer login, handover §3b); a 'dropped'
 * one is the Buyer's, a client-waits line when its note says so (0139:321), else a line removed at Checking.
 */
function askerOf(raw: Raw, r: Row): Asker {
  const src = String(r.source || 'sourcing').toLowerCase(), at = ms(r.at);
  const base = { client: r.customerName ? String(r.customerName) : null, customerId: r.customerId != null ? String(r.customerId) : null, orderId: num(r.orderId), qty: num(r.qty), at };
  const member = (id: unknown) => raw.team.find((m) => m.id === String(id || ''));
  if (src === 'agent' || src === 'agent_request') {
    const id = String(r.agentId || r.agent_id || ''), f = agentFace(raw, id);
    return { kind: 'agent', by: id || null, ...f, ...base };
  }
  if (src === 'web' || src === 'website') return { kind: 'website', by: null, name: 'The website', initials: 'WB', tint: 'n', ...base };
  if (['whatsapp', 'wa', 'chat', 'assistant', 'quote'].includes(src)) return { kind: 'chat', by: null, name: 'A chat', initials: 'CH', tint: 'n', ...base };
  const by = src === 'dropped' ? r.droppedBy || r.by : r.by;
  const m = member(by);
  const kind: Asker['kind'] = src === 'sourcing' || src === 'spotted' ? 'me' : m && m.role === 'buyer' ? 'buyer' : src === 'dropped' ? 'buyer' : 'sales';
  const name = m ? m.name : String(r.salesName || (kind === 'buyer' ? 'The Buyer' : 'Sales'));
  return { kind, by: by ? String(by) : null, name, initials: m ? m.initials : initials(name), tint: m ? m.tint : tintFor(name), ...base, ...(src === 'dropped' && !waitsNote(r) ? { removed: true } : {}) };
}

/** 0139:321: the request a client-waits line makes says "The client waits for it". */
const waitsNote = (r: Row): boolean => /client waits/i.test(String(r.note || ''));

export function quoteOf(c: Row, n: number): Quote | null {
  if (!c.supplierId) return null;   // a supplier typed by name only (not on file): shown nowhere until listed
  const sizes = n ? sizeQuotes(c, n) : [], low = sizes.filter((x): x is NonNullable<typeof x> => !!x).sort((x, y) => x.price - y.price)[0];
  return {
    supplierId: String(c.supplierId), askedAt: ms(c.askedAt) || null, price: low ? low.price : candPrice(c), unit: String((low || c).unit || 'pc'),
    packUnit: String((low || c).packUnit || ''), packQty: Number((low || c).packQty) || 0, answeredAt: ms(c.quotedAt) || null, no: !!c.noStock, ...(low ? { sizes } : stepsOf(c.tiers)),
  };
}

/** sourcing_leads → Ask (sourcing.html:942 rowToLead). A lead joined into another ("Joined …") is not shown. */
export function askOf(raw: Raw, l: Row, b: SourcingBooks): Ask | null {
  if (l.voided && /^Joined /.test(String(l.dropped_reason || ''))) return null;
  // A request that came from an order since cancelled or voided asks for nothing: nobody hunts for an order
  // that is off (LINEUP So-9). A lead left with no request at all was only ever that order's, and is not shown.
  const off = (r: Row): boolean => r.orderId != null && raw.quotes.some((q: Row) => Number(q.id) === Number(r.orderId) && (q.status === 'cancelled' || q.voided));
  const asked: Row[] = Array.isArray(l.requests) ? l.requests.filter((r: Row) => r && !r.withdrawn) : [];
  const requests: Row[] = asked.filter((r) => !off(r));
  if (asked.length > 0 && requests.length === 0 && !l.voided && l.status !== 'listed') return null;
  const cands: Row[] = Array.isArray(l.candidates) ? l.candidates : [];
  const meta = cands.find((c) => c && c.kind === 'meta') || {};
  const rivals = cands.filter((c) => c && c.kind === 'rival' && Number(c.price) > 0).sort((x, y) => Number(x.price) - Number(y.price));
  const waits = requests.find((r) => String(r.source) === 'dropped' && waitsNote(r));
  const status = ['asked', 'looking', 'sourced', 'priced', 'listed'].includes(l.status) ? l.status : 'asked';
  const product = l.product_id ? raw.products.find((p) => String(p.id) === String(l.product_id)) : null;
  const name = clean(l.name), sizes = sizesOf(l);
  return {
    id: String(l.id), name, qty: requests.reduce((s, r) => s + (Number(r.qty) || 0), 0) || null, unit: String((requests[0] && requests[0].unit) || ''),
    status, createdAt: ms(l.created_at), stageAt: num(l.stage_entered_at) || ms(l.created_at), listedAt: ms(l.graduated_at) || null,
    dropped: l.voided ? { at: ms(l.dropped_at), reason: String(l.dropped_reason || '') } : null,
    productId: l.product_id ? String(l.product_id) : null, image: l.image ? String(l.image) : null,
    askers: requests.map((r) => askerOf(raw, r)), sizes, quotes: cands.filter((c) => c && !c.kind).map((c) => quoteOf(c, sizes.length)).filter((q): q is Quote => !!q),
    like: sellsLike(name, b, meta.aisle ? String(meta.aisle) : null),
    clientWaits: waits ? { by: waits.droppedBy ? String(waits.droppedBy) : null, orderId: num(waits.orderId), client: waits.customerName ? String(waits.customerName) : null, at: ms(waits.at) } : null,
    rival: rivals.length ? Number(rivals[0].price) : null, rivalUnit: rivals.length ? String(rivals[0].unit || '') : '',
    seenShop: String(requests.map((r) => r.shop).filter(Boolean).pop() || ''), seen: requests.length > 0 && requests.every((r) => String(r.source) === 'spotted'),
    hold: meta.hold && meta.hold.kind === 'stock' ? 'stock' : meta.hold ? 'client' : null,
    idea: meta.markupSuggestion && Number(meta.markupSuggestion.pct) > 0 ? Number(meta.markupSuggestion.pct) : null,
    aisle: meta.aisle ? String(meta.aisle) : product && product.category ? String(product.category) : null,
    agentAsk: (requests.find((r) => r.agentRequestId) || {}).agentRequestId || null,
  };
}

/** An agent's stock ask nobody has started (agent_requests kind 'stock', status 'open'): an Ask at Asked. */
export function agentAskOf(raw: Raw, r: Row, b: SourcingBooks): Ask {
  const id = String(r.agent_id || ''), f = agentFace(raw, id), at = ms(r.created_at), words = String(r.words || '');
  return {
    id: 'agent:' + String(r.id), name: words, qty: num(r.qty), unit: '', status: 'asked', createdAt: at, stageAt: at, listedAt: null, dropped: null, productId: null, image: null,
    askers: [{ kind: 'agent', by: id || null, ...f, client: r.client_name ? String(r.client_name) : null, customerId: null, orderId: null, qty: num(r.qty), at }],
    quotes: [], like: sellsLike(words, b), clientWaits: null, rival: null, seen: false, hold: null, idea: null, aisle: null, agentAsk: String(r.id),
  };
}

/** Who confirmed a row today, from the row itself (0125 confirmed_by, confirmed_via 'phone' is the Buyer's call). */
function confirmer(raw: Raw, by: string, via: string): { by: string; name: string; phone: boolean } {
  const m = raw.team.find((x) => x.id === by);
  return { by, name: m ? m.name : '', phone: via === 'phone' };
}

/** A listed item's size as the shop calls it ("7.5M"), else its number. */
function sizeName(raw: Raw, pid: string, vi: number): string {
  const p = raw.products.find((x) => String(x.id) === pid), v = p && Array.isArray(p.variants) ? p.variants[vi] : null;
  return (v && v.combo ? Object.values(v.combo).map(String).filter(Boolean).join(' / ') : '') || String(vi + 1);
}

/** The books, shaped. Asks last: who sells like it reads the items and prices. */
export function booksOf(raw: Raw): SourcingBooks {
  const keys = demand(raw), today = dayOf(raw.now);
  const stockOf = (pid: string) => raw.stock.filter((s) => String(s.key) === pid || String(s.key).startsWith(pid + '::')).reduce((n, s) => n + (Number(s.qty) || 0), 0);
  const items: Item[] = raw.products.map((p) => {
    const vs: Row[] = Array.isArray(p.variants) ? p.variants : [];
    return { id: String(p.id), name: clean(p.name), aisle: String(p.category || ''), stock: stockOf(String(p.id)),
      ...(vs.length ? { sizes: vs.map((_v, i) => sizeName(raw, String(p.id), i)), oneList: Array.isArray(p.variant_attributes) && p.variant_attributes.length === 1 } : {}) };
  });
  const byId = new Map(items.map((p) => [p.id, p]));
  const suppliers: Supplier[] = raw.suppliers.map((s) => ({ id: String(s.id), name: clean(s.name), phone: String(s.phone || ''), place: String(s.location || ''), whatsapp: !!String(s.phone || '').trim() }));
  const confirms = raw.log.filter((x) => x.task === 'price.confirm' && x.ref && dayOf(ms(x.at)) === today);
  const prices: PriceRow[] = raw.prices.map((r) => {
    const pid = String(r.product_id), p = byId.get(pid), t = tiersOf(r), line = confirms.find((x) => String(x.ref.id) === String(r.id));
    const vi = r.variant_idx == null || r.variant_idx === '' ? null : Number(r.variant_idx);
    return {
      id: String(r.id), productId: pid, item: p ? p.name + (vi != null ? ` · ${sizeName(raw, pid, vi)}` : '') : pid, supplierId: String(r.supplier_id), cost: t.length ? t[0].price : 0,
      unit: String(r.unit || 'pc'), vi, packUnit: String(r.pack_unit || ''), packQty: Number(r.pack_qty) || 0, day: r.date ? String(r.date).slice(0, 10) : null, source: String(r.price_source || ''), inDemand: keys.has(stockKey(pid, r.variant_idx)),
      bySupplier: String(r.date || '').slice(0, 10) === today && r.confirmed_via === 'supplier' && !r.confirmed_by,
      confirmedBy: line ? { by: line.by ? String(line.by) : null, name: String(line.by_name || ''), phone: !!(line.after && line.after.how === 'phone') || line.role === 'buyer' }
        : r.confirmed_by && String(r.date || '').slice(0, 10) === today ? confirmer(raw, String(r.confirmed_by), String(r.confirmed_via || '')) : null,
    };
  });
  const sellerOf = new Map<string, string>(), orderOf = new Map<string, number>();
  raw.quotes.slice().sort((a, b) => ms(a.date) - ms(b.date)).forEach((q) => {
    const c = (q.payload || {}).customerId;
    if (c && q.user_id) sellerOf.set(String(c), String(q.user_id));
    const n = num(q.id);
    if (c && n != null) orderOf.set(String(c), n);
  });
  const clients: Client[] = raw.customers.map((c) => ({ id: String(c.id), name: String(c.name || ''), sellerId: sellerOf.get(String(c.id)) || null, orderId: orderOf.get(String(c.id)) ?? null }));
  const misses: Miss[] = raw.misses.map((m) => ({
    id: String(m.id), words: String(m.words || ''), norm: String(m.norm || String(m.words || '').toLowerCase()),
    source: (['sales', 'agent', 'web', 'console'].includes(m.source) ? m.source : 'sales') as Miss['source'],
    by: m.source === 'agent' ? (m.agent_id ? String(m.agent_id) : null) : m.by_user ? String(m.by_user) : null, client: m.client_name ? String(m.client_name) : null, at: ms(m.at),
  }));
  const fixes: Fix[] = raw.handoffs.map((h) => ({
    id: String(h.id), supplierId: String((h.payload && h.payload.supplierId) || h.ref || ''), by: h.created_by ? String(h.created_by) : null, at: ms(h.created_at),
    fixes: (Array.isArray(h.payload && h.payload.fixes) ? h.payload.fixes : []).map((f: Row) => ({
      field: String(f.field || ''), was: String(f.was ?? f.from ?? ''), now: String(f.now ?? f.to ?? f.value ?? ''),
      ...(f.productId ? { productId: String(f.productId) } : {}), ...(f.otherId ? { otherId: String(f.otherId) } : {}), ...(f.note ? { note: String(f.note) } : {}),
    })),
  }));
  const review = (raw.presets && raw.presets.priceReview) || {};
  const perDay = Number(review.perDay) > 0 ? Number(review.perDay) : Number(review.targetPerPeriod) > 0 ? Math.max(1, Math.ceil(Number(review.targetPerPeriod) / 26)) : 6;
  const b: SourcingBooks = {
    me: raw.me, team: raw.team,
    agents: raw.agents.map((a) => ({ id: String(a.id), name: String(a.name || ''), initials: initials(String(a.name || '')), tint: tintFor(String(a.name || '')) })),
    asks: [], suppliers, prices, items, clients, misses,
    mutes: raw.mutes.map((m) => ({ words: Array.isArray(m.words) ? m.words.map(String) : [], at: ms(m.at) })),
    names: raw.names.map((n) => ({ word: String(n.word || '').toLowerCase(), productId: String(n.product_id) })),
    twins: raw.twins.map((x) => ({ a: String(x.a), b: String(x.b), verdict: x.verdict === 'same' ? 'same' : 'different' })),
    keptApart: raw.apartLog.map((x) => (x.after && Array.isArray(x.after.keptApart) ? x.after.keptApart.map(String) : [])).filter((x: string[]) => x.length === 2) as [string, string][],
    fixes, perDay, staleDays: Number(review.staleDays) > 0 ? Number(review.staleDays) : 30, units: raw.presets && Array.isArray(raw.presets.units) ? raw.presets.units.map(String) : [],
    aisles: raw.presets && Array.isArray(raw.presets.categories) ? raw.presets.categories.map((c: Row | string) => String(typeof c === 'string' ? c : (c && c.name) || '')).filter(Boolean) : [], pricesAsked: raw.pricesAsked,
    apps: appsOf(raw.apps), said: raw.apps ? saidOf(raw, items) : [], savedAt: raw.now,
  };
  b.asks = [
    ...raw.leads.map((l) => askOf(raw, l, b)).filter((a): a is Ask => !!a),
    ...raw.agentAsks.filter((r) => String(r.status || 'open') === 'open').map((r) => agentAskOf(raw, r, b)),
  ];
  return b;
}
