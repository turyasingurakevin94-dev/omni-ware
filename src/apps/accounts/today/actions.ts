/*
 * Today's moves on the store: a pill's tap (Undo 10 s), a send (WhatsApp opens inside the tap), and the write of a
 * row still on this phone.
 */
import type { Need, ToSend } from '../../../core/accounts/needs.ts';
import type { AccountsBooks } from '../../../core/accounts/types.ts';
import { waLink } from '../../../core/buyer/rules.ts';
import type { Kept } from '../../../core/outbox.ts';
import { dayOf } from '../../../core/time.ts';
import { toast } from '../../../ui/toast.tsx';
import { nav } from '../shell/nav.ts';
import { tap, waitingFor } from '../shell/store.ts';
import { customerOf, firstOf, sendText, type Move } from './rules.ts';

export function go(m: Move): void {
  if ('go' in m) { if (m.go === 'cash') { nav.tab('cash'); nav.replace('cash', m.params); } else nav.push(m.go, m.params); return; }
  tap(m.done, m.kind, m.args);
}

const x0 = (a: unknown[]) => (a[0] || {}) as Record<string, unknown>;

/** The write of this row that has not gone yet, or that the server refused. */
export function keptFor(b: AccountsBooks, n: Need): Kept | null {
  const is = (id: string) => (a: unknown[]) => a[0] === id;
  switch (n.kind) {
    case 'match': case 'ask': {
      const ask = b.paymentAsks.find((a) => a.id === n.id), pay = ask ? ask.paymentId : Number(n.id.replace('line:', ''));
      return waitingFor('correct', (a) => (!!ask && x0(a).askId === ask.id) || (pay != null && x0(a).paymentId === pay))
        || waitingFor('keepAsk', is(n.id)) || waitingFor('settleOver', (a) => a[2] === n.id);
    }
    case 'cashAsk': return waitingFor('giveCash', is(n.id));
    case 'cashBack': return waitingFor('countTrip', is(n.id));
    case 'refund': return waitingFor('giveRefund', is(n.id));
    case 'agentCash': return waitingFor('settleAgent', is(n.id));
    case 'supplier': return waitingFor('correctBill', (a) => String(x0(a).questionId) === n.id) || waitingFor('keepQuestion', (a) => String(a[0]) === n.id);
    case 'send': return waitingFor('billSent', (a) => `${a[0]}:${a[1]}` === n.id);
    default: return null;
  }
}

/** Send: WhatsApp opens now, inside the tap; then it is kept as sent, with Undo. */
export function sendNow(b: AccountsBooks, s: ToSend, now: number): void {
  const c = customerOf(b, s.customerId);
  try { window.open(waLink(c ? c.phone : '', sendText(b, s, dayOf(now))), '_blank', 'noopener'); } catch (_e) { toast.show('WhatsApp did not open', { kind: 'error' }); return; }
  tap(`${s.kind === 'bill' ? 'Bill' : 'Statement'} sent · ${firstOf(c)}`, 'billSent', [s.kind, s.id]);
}
