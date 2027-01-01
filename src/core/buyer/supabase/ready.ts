/*
 * What a supplier says is ready for a stop (collection_trips.ready: {at, lines: [{itemId, qty}]}, 0199), put beside
 * the trip lines it is about. itemId is the server's ow_sup_id: the product, with '::' and its size when it has one;
 * a second price of the same item on the trip is id@price (ow_sup_trip_lines); an item with no product is 'x' and a
 * hash of its name, matched here only when the stop has one such item.
 */
import { phoneOrderId } from './shelf.ts';
import type { Row } from '../../supabase/client.ts';
import type { ReadyItem, Stop } from '../types.ts';

const text = (v: unknown): string => (v == null ? '' : String(v));

export function readyOf(t: Row): NonNullable<Stop['ready']> | null {
  const at = Date.parse(text(t.ready && t.ready.at));
  const said: Row[] = t.ready && Array.isArray(t.ready.lines) ? t.ready.lines : [];
  if (!at || !said.length) return null;
  const by = new Map<string, { id: string; ep: number; item: ReadyItem }>();
  (Array.isArray(t.lines) ? t.lines : []).forEach((l: Row) => {
    const pid = text(l.productId), vi = text(l.variantIdx), ep = Math.round(Number(l.expectedPrice) || 0);
    const id = pid ? (vi === '' ? pid : `${pid}::${vi}`) : `x ${text(l.productName)}`;
    const k = `${id}@${ep}`, g = by.get(k) || { id, ep, item: { have: 0, asked: 0, lines: [] } };
    g.item.asked += Number(l.qty) || 0;
    if (phoneOrderId(l.orderId) != null) g.item.lines.push({ orderId: phoneOrderId(l.orderId) as number, key: text(l.lineId) });
    by.set(k, g);
  });
  const loose = said.filter((r) => /^x[0-9a-f]{10}(@\d+)?$/.test(text(r.itemId))), bare = [...by.values()].filter((g) => g.id.startsWith('x '));
  const seen = new Set<string>(), items: ReadyItem[] = [];
  by.forEach((g) => {
    const key = seen.has(g.id) ? `${g.id}@${g.ep}` : g.id;
    seen.add(g.id);
    const r = g.id.startsWith('x ') ? (loose.length === 1 && bare.length === 1 ? loose[0] : null) : said.find((x) => text(x.itemId) === key);
    if (r && g.item.lines.length) items.push({ ...g.item, have: Math.max(0, Math.min(g.item.asked, Number(r.qty) || 0)) });
  });
  return items.length ? { at, items } : null;
}
