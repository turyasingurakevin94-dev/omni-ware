/**
 * Goods bought for the shelf, with no order behind them (decision-rights `buy.restock`; spec
 * 04-screens-buyer-data.md W21, W21a; LINEUP F1-1).
 *
 * The books hold them as `restock_buys` rows; on a trip their line carries orderId 'restock' and lineId = the
 * row's id, which is what `receive_trip` (0136) puts on the shelf. The phone reads the rows still to buy as one
 * order with no customer, "Shelf", so every trip screen shows a shelf line as it shows any line: there is one
 * trip, one cash ask, one hand-in, one check-in. Nothing here writes; the order is never in saved_quotes.
 */
import type { Row } from '../../supabase/client.ts';

/** The order id of a shelf line in the books (collection_trips.lines[].orderId). */
export const RESTOCK = 'restock';
/** The same on the phone: no order has number 0. */
export const SHELF_ORDER = 0;
export const SHELF_NAME = 'Shelf';

/** A trip line's order id as the phone reads it: a number, 0 for the shelf, null when it is neither. */
export function phoneOrderId(v: unknown): number | null {
  if (v === RESTOCK) return SHELF_ORDER;
  return v == null || v === '' || !isFinite(Number(v)) ? null : Number(v);
}
/** …and as the books hold it. */
export const bookOrderId = (v: unknown): unknown => (v === SHELF_ORDER || v === String(SHELF_ORDER) ? RESTOCK : v);

/** A shelf buy still to make or on the road: planned or on a trip, and not a carton's shelf part (for_line, 0151). */
export const toBuy = (r: Row): boolean => !r.for_line && (r.status === 'planned' || r.status === 'on_trip');

/**
 * The shelf's order, as a saved_quotes row would read (none when nothing is to buy). The Buyer chose the supplier
 * and took the list's price when he added it, so each supplier stands as asked and found on exactly these terms.
 */
export function shelfQuoteRow(restock: Row[], products: Row[]): Row | null {
  const rows = (restock || []).filter(toBuy).filter((r) => r.supplier_id && Number(r.qty) > 0)
    .sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')));
  if (!rows.length) return null;
  const items = rows.map((r) => ({
    lineId: String(r.id), productId: r.product_id, variantIdx: r.variant_idx == null ? null : Number(r.variant_idx),
    productName: String((products.find((p) => String(p.id) === String(r.product_id)) || {}).name || 'Item'), unit: String(r.unit || ''),
    qty: Number(r.qty), price: Math.round(Number(r.price) || 0), supplierId: String(r.supplier_id),
  }));
  const confirms: Record<string, Row> = {};
  items.forEach((it) => {
    const mine = items.filter((x) => x.supplierId === it.supplierId);
    const at = Date.parse(String(rows.find((r) => String(r.id) === it.lineId)?.created_at || '')) || null;
    confirms[it.supplierId] = {
      state: 'confirmed', at, askedAt: at, by: 'buyer', note: '',
      terms: mine.map((x) => [x.productId, x.variantIdx == null ? '' : x.variantIdx, x.qty, x.price].join(':')).join('|'),
    };
  });
  return {
    id: RESTOCK, status: 'awaiting_goods', client_name: SHELF_NAME, client_phone: '', voided: false, invoiced: false, amount_paid: 0,
    payload: { createdAt: rows[0].created_at || null, items, supplierConfirms: confirms, shelf: true },
  };
}
