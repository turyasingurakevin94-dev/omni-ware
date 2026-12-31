/*
 * Invoice now (spec 04-screens-manager row 8: "Invoice now only on the order"; line-up Ma-12). A delivered
 * order that would bill itself in 24 h can be billed at once by the Manager, who decides invoicing
 * (decision-rights). One button under the order's lines; the database function is the only writer.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { Icon } from '../../../ui/icons.tsx';
import { toast } from '../../../ui/toast.tsx';
import { act } from '../shell/store.ts';

export function BillNow(p: { id: number; amount: number }): JSX.Element {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (busy) return;
    setBusy(true);
    try { const r = await act('invoiceNow', p.id); toast.show(r.kept ? 'Kept on this phone' : 'Invoiced', r.kept ? { kind: 'warn', sub: 'Sends when online' } : { sub: money(p.amount) }); } catch (_e) { /* the bar says it */ } finally { setBusy(false); }
  };
  return (
    <button type="button" class="mg-orders-btn navy h44" style={{ width: '100%', flex: 'none', marginTop: '4px' }} disabled={busy} aria-busy={busy || undefined} onClick={() => { void go(); }}>
      {busy ? <span aria-hidden="true" class="ow-spin" /> : <Icon name="receipt" size={16} stroke={2} />}{`Invoice now · ${money(p.amount)}`}
    </button>
  );
}
