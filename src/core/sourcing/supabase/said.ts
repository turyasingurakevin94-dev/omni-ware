/*
 * The supplier's own app in the books (0132, 0199): who is in it, and what they said that waits on Moses.
 * Pure, like rows.ts. The figure a proposal says is the server's rule (0199 ow_sup_said): what they changed,
 * else the price for one, else its first line.
 */
import type { Row } from '../../supabase/client.ts';
import type { Item, Said, SourcingBooks, SupplierApp } from '../types.ts';
import { quoteOf, sizesOf, tiersOf, type Raw } from './rows.ts';

const ms = (v: unknown): number | null => { const t = Date.parse(String(v || '')); return Number.isFinite(t) ? t : null; };
const fig = (v: unknown): number | null => { const n = Math.round(Number(v)); return v != null && v !== '' && n > 0 ? n : null; };

export function appsOf(rows: Row[] | null): SourcingBooks['apps'] {
  if (!rows) return null;
  return Object.fromEntries(rows.map((r): [string, SupplierApp] => [String(r.supplier_id), {
    stopped: r.status === 'suspended', pushes: r.pushes === true, joinedAt: ms(r.joined_at), invitedUntil: ms(r.invited_until), pinAskedAt: ms(r.pin_requested_at),
  }]));
}

/** What an offer says beside its name (0220), in the shapes a lead keeps: `quote` is a candidate, `attrs` its variant_attrs. */
function offerOf(pay: Row, sid: string, at: number): Said['offer'] {
  const photo = pay.photo ? String(pay.photo) : null, sizes = sizesOf({ variant_attrs: pay.attrs });
  const quote = pay.quote ? quoteOf({ ...pay.quote, supplierId: sid }, sizes.length) : null, typed = pay.typed ? fig(pay.typed.price) : null;
  if (!quote) return null;
  const more = (pay.typed && Array.isArray(pay.typed.more) ? pay.typed.more : []).map((m: Row) => ({ from: Number(m.from) || 0, price: fig(m.price) || 0 })).filter((m: { from: number; price: number }) => m.from > 1 && m.price > 0);
  return { photo, sizes, quote: { ...quote, answeredAt: at }, typed: typed ? { price: typed, unit: String(pay.typed.unit || ''), ...(more.length ? { more } : {}) } : null };
}

export function saidOf(raw: Raw, items: Item[]): Said[] {
  return raw.proposals.filter((x) => x.status === 'pending' && ['price', 'add', 'still', 'new'].includes(x.kind)).map((x): Said => {
    const pay = x.payload || {}, sid = String(x.supplier_id);
    const row = x.price_id != null ? raw.prices.find((p) => String(p.id) === String(x.price_id))
      : x.kind === 'add' ? raw.prices.find((p) => String(p.product_id) === String(x.product_id) && p.variant_idx == null && String(p.supplier_id) === sid) : undefined;
    const pid = String(x.product_id ?? row?.product_id ?? ''), item = items.find((p) => p.id === pid), product = raw.products.find((p) => String(p.id) === pid);
    const had = row ? tiersOf(row) : [], base = had[0] ? had[0].minQty : 1;
    const lines = (Array.isArray(pay.lines) ? pay.lines : []).map((l: Row) => ({ qty: Math.max(1, Math.floor(Number(l.qty) || 1)), price: fig(l.price) || 0 })).filter((l: { price: number }) => l.price > 0)
      .sort((a: { qty: number }, b: { qty: number }) => a.qty - b.qty) as { qty: number; price: number }[];
    const from = Number(pay.said && pay.said.from) > 1 ? Number(pay.said.from) : null;
    const price = fig(pay.said && pay.said.price) ?? fig(pay.unitPrice) ?? (lines[0] ? lines[0].price : null);
    const at = (q: number) => had.find((t) => t.minQty === q)?.price ?? null;
    return {
      id: String(x.id), supplierId: sid, kind: x.kind, priceId: row ? String(row.id) : null,
      item: x.kind === 'new' ? String(pay.name || 'An item') : (item ? item.name : 'An item') + (row && row.variant_idx != null && row.variant_idx !== '' ? ` · ${Number(row.variant_idx) + 1}` : ''),
      unit: String((row && row.unit) || 'pc'), was: x.kind === 'new' ? null : from != null ? at(from) : had[0] ? had[0].price : null,
      price: x.kind === 'still' ? (had[0] ? had[0].price : null) : price, from,
      // Only what Yes would change besides the figure itself.
      steps: x.kind === 'price' || x.kind === 'add' ? lines.filter((l) => l.qty > base && l.qty !== from && at(l.qty) !== l.price) : [],
      sizes: x.kind === 'add' && !!product && product.type === 'variable' && Array.isArray(product.variants) && product.variants.length > 0,
      ...(x.kind === 'new' ? { offer: offerOf(pay, sid, ms(x.created_at) || raw.now) } : {}),
      at: ms(x.created_at) || raw.now,
    };
  }).sort((a, b) => a.at - b.at);
}
