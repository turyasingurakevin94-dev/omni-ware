/*
 * The rows the five kept jobs read (Added3), from reads the app already makes: the items with a
 * cost and their own markup (R8 products, R9 prices, R11 lots, through the shared price book), and
 * the buying trips not out yet (R15 collection_trips), one per round (0147 ow_trip_round).
 */
import { markupRule } from '../../price.ts';
import { itemsOf } from '../../supabase/rows.ts';
import type { MItem, MTrip } from '../types.ts';
import { ms } from './lines.ts';
import { markupOf, type Ctx } from './rows.ts';

/**
 * One row per product with a known cost (its first priced variant), with its own wholesale markup: a percent
 * (`markup`), an amount (`fixed`: most of the live shop's, "+20,000 a Ctn"), or neither.
 */
export function itemsOfBooks(x: Ctx): MItem[] {
  const seen = new Set<string>(), out: MItem[] = [];
  itemsOf(x.pb, new Map()).forEach((it) => {
    if (seen.has(it.id) || !it.cost) return;
    seen.add(it.id);
    const p = x.pb.products.get(it.id);
    const rule = p ? markupRule(p, it.variantIdx, 'wholesale', {}) : null;
    out.push({
      id: it.id, name: p ? p.name : it.name, unit: it.unit, cost: it.cost, markup: markupOf(x.pb, it.id, it.variantIdx), one: it.price,
      fixed: rule && rule.type === 'fixed' ? { amount: rule.value, per: it.packQty, unit: it.packUnit || it.unit } : null,
    });
  });
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

const round = (id: string): string => { const m = /^(TRIP-[A-Za-z0-9]+)-[0-9]+$/.exec(id); return m ? m[1] : id; };

/** The rounds given to someone (or nobody) and not out yet: every stop open or assigned. */
export function tripsOfBooks(x: Ctx): MTrip[] {
  const by = new Map<string, typeof x.raw.trips>();
  x.raw.trips.filter((t) => !t.voided && t.status !== 'confirmed').forEach((t) => { const k = round(String(t.id)); by.set(k, [...(by.get(k) || []), t]); });
  const out: MTrip[] = [];
  by.forEach((rows, id) => {
    if (!rows.every((t) => t.status === 'open' || t.status === 'assigned')) return;
    const who = rows.map((t) => String(t.assigned_worker_id || '')).find((w) => w && w !== '__supplier__') || null;
    if (rows.some((t) => t.assigned_worker_id === '__supplier__')) return;
    const orderIds: number[] = [];
    rows.forEach((t) => (Array.isArray(t.lines) ? t.lines : []).forEach((l: { orderId?: unknown }) => { const n = Number(l && l.orderId); if (n > 0 && !orderIds.includes(n)) orderIds.push(n); }));
    out.push({
      id, ids: rows.map((t) => String(t.id)).sort(), runnerId: who, at: Math.min(...rows.map((t) => ms(t.assigned_at) || ms(t.created_at) || 0)),
      suppliers: rows.map((t) => x.supplier(t.supplier_id)).filter(Boolean), orderIds: orderIds.sort((a, b) => a - b),
    });
  });
  return out;
}
