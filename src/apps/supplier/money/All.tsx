/*
 * Paid to you · All (canvas Small 3): what they were paid by month, the newest first, drawn from zero. A month opens to
 * its payments, this month open at first; each opens its own page. A month the phone has no payments of only says its total.
 */
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { money } from '../../../core/money.ts';
import { monthName, monthOf } from '../../../core/time.ts';
import { cx } from '../../../ui/util.tsx';
import { Round } from '../parts/bits.tsx';
import { Mark } from '../parts/glyph.tsx';
import { Band, EmptyCard } from '../parts/say.tsx';
import { nav } from '../shell/nav.ts';
import { day, online, readError } from '../shell/store.ts';
import { PaidRow } from './bits.tsx';
import { paidMonths, type PaidMonth } from './rules.ts';
import './money.css';

/** The month that is open; null: this month; '' none. Kept while a payment is looked at. */
const at = signal<string | null>(null);
export function openAll(): void { at.value = null; nav.push('money/all'); }

export function AllPaid(): JSX.Element {
  const d = day.value, l = d ? paidMonths(d) : [], top = Math.max(1, ...l.map((m) => m.amount)), open = at.value ?? (d ? monthOf(d.today) : '');
  return (
    <main class="ow-u-money-all">
      <header><Round icon="close" label="Close" onClick={() => nav.back()} /><h1>Paid to you</h1></header>
      {!online.value ? <Band tone="warn" icon="offline" title="No signal" sub={d ? 'Shown from this phone' : undefined} /> : readError.value && <Band tone="bad" icon="warning" title="Did not load" sub={d ? 'The last one is shown' : undefined} />}
      {!d && <><Bone /><Bone /></>}
      {d && (l.some((m) => m.amount > 0) ? l.map((m) => <Month key={m.month} m={m} top={top} open={open === m.month && m.paid.length > 0} />) : <EmptyCard icon="coins" title="Nothing paid yet" />)}
    </main>
  );
}
const Bone = (): JSX.Element => <section class="ow-u-money-month" aria-hidden="true"><div class="bone"><i /><i /></div></section>;

function Month(p: { m: PaidMonth; top: number; open: boolean }): JSX.Element {
  const m = p.m, can = m.paid.length > 0;
  const head = <><b>{monthName(`${m.month}-01`)}</b><span class="bar" aria-hidden="true"><i style={{ width: `${Math.round((m.amount / p.top) * 100)}%` }} /></span><span class="mono">{money(m.amount)}</span></>;
  return (
    <section class={cx('ow-u-money-month', p.open && 'open')}>
      {can ? <button type="button" class="m" aria-expanded={p.open} onClick={() => { at.value = p.open ? '' : m.month; }}>{head}<Mark name={p.open ? 'chevron-up' : 'chevron-down'} size={18} stroke={2.2} /></button> : <div class="m">{head}<span class="none" /></div>}
      {p.open && m.paid.map((x) => <PaidRow key={x.id} p={x} />)}
      {p.open && m.rest > 0 && <p class="rest"><span>Not shown</span><span class="mono">{money(m.rest)}</span></p>}
    </section>
  );
}
