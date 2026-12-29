/*
 * What an order adds to a month's Sales invoiced, and whose goal covers a day, off the books' own rows. The Manager's
 * team and the Owner's ring read the same figure here; it was src/core/manager/supabase/rows.ts until both needed it
 * (29 Dec 2026). `q` is the order as quoteOf spreads it (src/core/manager/supabase/lines.ts).
 */
import { whole } from '../money.ts';
import { dayOf } from '../time.ts';
import type { Day, UGX } from '../types.ts';
import type { Row } from './client.ts';
import { ms } from './rows.ts';

const num = (v: unknown): number => Number(v) || 0;

/** The open sales goal covering a day: a person's (their login), or the shop's own (who ''). The newest wins. */
export function goalRow(targets: Row[], who: string, today: Day): Row | null {
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  return targets.filter((r) => {
    const b: Row = r.body || {};
    return r.status === 'open' && String(b.who || '') === who && (b.metric || 'sales') === 'sales' && num(b.aim) > 0 && ISO.test(String(b.from || '')) && ISO.test(String(b.to || '')) && b.from <= today && today <= b.to;
  }).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))[0] || null;
}

/** Kevin, 24 Dec 2026: Sales invoiced is net of credit notes. This order's notes raised since `month` (payload.creditNotes, 0122). */
const notedSince = (q: Row, month: Day): UGX => (Array.isArray(q.creditNotes) ? q.creditNotes : [])
  .filter((n: Row) => !q.qa && String(n.date || '').slice(0, 10) >= month).reduce((s: number, n: Row) => s + whole(n.amount), 0);
/** Invoiced since `month` (not voided, not a test). */
const billedSince = (q: Row, month: Day): boolean => !!q.invoiced && !q.voided && !q.qa && dayOf(ms(q.invoicedTs) || ms(q.invoicedAt) || ms(q.date) || 0) >= month;
/** What an order adds to the month's Sales invoiced: its bill (as Sales totals it) if billed this month, less its credit notes this month. */
export const soldSince = (q: Row, total: () => UGX, month: Day): UGX => (billedSince(q, month) ? total() : 0) - (q.voided ? 0 : notedSince(q, month));
