/*
 * Later, opened: what falls due after today, under its day. A tick pays it now (the rent alone), with the same slide;
 * nothing is ticked by itself. Wages have their own page.
 */
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { toPay, type PayItem } from '../../../core/accounts/pay.ts';
import { dayLabel, dayOf } from '../../../core/time.ts';
import { fig } from '../../../ui/Money.tsx';
import { nav } from '../shell/nav.ts';
import { books, kept, now } from '../shell/store.ts';
import { Clear, RouteSheet } from './parts.tsx';
import { clearPay, FailedPay, KeptPay, PayDock, PayRow } from './pay.tsx';
import { onPhone } from './rules.ts';

export function Later(): JSX.Element | null {
  const b = books.value, items = b ? toPay(b, dayOf(now.value)).later : [];
  useEffect(() => { clearPay(items); return () => clearPay(items); }, []);
  if (!b) return null;
  const open = items.filter((x) => !onPhone(kept.value, x)), days = new Map<string, PayItem[]>();
  items.forEach((x) => { const d = x.due ? dayLabel(x.due) : 'No due day'; days.set(d, [...(days.get(d) || []), x]); });
  return (
    <RouteSheet title={`Later · ${items.length}`} sub={fig(items.reduce((s, x) => s + x.amount, 0))} foot={open.length > 0 && <PayDock b={b} items={open} inSheet onPaid={() => nav.back()} />}>
      <FailedPay />
      <KeptPay shown={open.length < items.length} />
      {!items.length && <Clear icon="check" title="Nothing later this month" />}
      {items.length > 0 && <div class="ow-a-bills-card">{[...days].map(([d, xs]) => <section key={d}><h3 class="ow-a-bills-day">{d}</h3>{xs.map((x) => <PayRow key={x.key} item={x} />)}</section>)}</div>}
    </RouteSheet>
  );
}
