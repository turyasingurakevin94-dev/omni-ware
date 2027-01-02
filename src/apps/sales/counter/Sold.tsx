/*
 * KC14 / KC15 · Sold: paid in full, how, and its transaction ID. It stays until tapped: Receipt, New sale, Back to Today.
 */
import type { JSX } from 'preact';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { EndOfFlow } from '../../../ui/Moment.tsx';
import { orderTotal } from '../../../core/money.ts';
import { orderNo } from '../../../core/names.ts';
import type { Method, Order } from '../../../core/types.ts';
import { nav } from '../shell/nav.ts';
import { books } from '../shell/store.ts';
import type { ScreenProps } from '../shell/types.ts';
import { reset, sold } from './state.ts';
import './sold.css';

const WORD: Record<Method, string> = { cash: 'cash', momo: 'mobile', bank: 'bank' };
/** What the Sold and Receipt screens need of a sale: the order, how it was paid, what they gave, the ID. */
export function saleOf(id: number): { o: Order; method: Method; ref: string } | null {
  const b = books.value, fresh = sold.value && sold.value.order.id === id ? sold.value : null;
  const o = (b && b.orders.find((x) => x.id === id && x.invoiced)) || (fresh ? fresh.order : null);
  if (!o) return null;
  const pay = b ? b.payments.find((p) => p.orderId === id) : undefined;
  const method = o.payments.length ? o.payments[0].method : pay ? pay.method : 'cash';
  return { o, method, ref: fresh ? fresh.ref : pay ? pay.ref : '' };
}

export function Sold(p: ScreenProps): JSX.Element {
  const id = Number(p.params.id), s = saleOf(id);
  const again = () => { reset(); nav.replace('counter'); };
  if (!s) return <main class="kc-sold" aria-busy="true" />;
  const total = orderTotal(s.o);
  const name = s.o.client.name || 'Walk-in', c = books.value && s.o.customerId ? books.value.customers.find((x) => x.id === s.o.customerId) : null;
  return (
    <main class="kc-sold">
      <div class="kc-sold-x"><button type="button" aria-label="Close" onClick={again}><Icon name="close" size={16} stroke={2.2} /></button></div>
      <div class="kc-sold-c">
        <span class="kc-pop" aria-hidden="true"><Icon name="check" size={42} stroke={2.8} /></span>
        <h1>Sold</h1>
        <span class="kc-who-pill">
          <Avatar initials={c ? c.initials : 'WI'} tint={c ? c.tint : 't4'} size={30} />
          <span class="n">{name}</span>
          <span class="mono">{`${orderNo(id)} · ${fig(total)} · ${WORD[s.method]}`}</span>
        </span>
      </div>
      <div class="kc-card paid">
        <div class="kc-card-h"><span class="kc-meth">{s.method === 'cash' ? 'Cash' : s.method === 'momo' ? 'Mobile' : 'Bank'}</span><span class="kc-paid"><Icon name="check" size={12} stroke={3.2} />Paid</span></div>
        <span class="mono kc-big">{fig(total)}</span>
        {!!s.ref && (
          <div class="kc-id">
            <span aria-hidden="true"><Icon name={s.method === 'bank' ? 'bank' : 'mobile'} size={18} stroke={2} /></span>
            <span><span>Transaction ID</span><span class="mono">{s.ref}</span></span>
          </div>
        )}
      </div>
      <EndOfFlow on={() => { reset(); nav.home(); }} moves={[
        { label: 'Receipt', icon: 'receipt', on: () => nav.push('counter/receipt', { id }) },
        { label: 'New sale', icon: 'plus', stroke: 2.4, on: again },
      ]} />
    </main>
  );
}
