/*
 * Old books (route `money/opening` { customer }, Added2 p3, AD04, D-27): the figure from the fresh
 * start and since when; what they owe with it against the limit (the old books hatched); their bills,
 * the old books "new". The slide "Opening balance · 290,000" goes at once and in the owner's log;
 * no signal: it waits (a slide never queues). Done: the Old books card empties ("0 left").
 * Before they trade (0148: only then may it open; Added3 "Old books · Nansana"): the old books' figure ·
 * Another amount (typed, "since 1 Oct · owes 0 → 150,000") · Another day (the day strip).
 */
import type { JSX } from 'preact';
import { isOffline } from '../../../core/outbox.ts';
import { useState } from 'preact/hooks';
import { dayLabel, dayOf } from '../../../core/time.ts';
import { money, short } from '../../../core/money.ts';
import { oldestDays, noDate } from '../../../core/manager/credit.ts';
import { mayOpen } from '../../../core/manager/jobs.ts';
import { afterOpening } from '../../../core/manager/money.ts';
import { JOB } from '../../../core/manager/words.ts';
import { TypeOver } from '../../../ui/TypeOver.tsx';
import { addDays, weekday } from '../../../core/time.ts';
import { cx } from '../../../ui/util.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { SectionHead } from '../../../ui/SectionHead.tsx';
import type { Params } from '../../../ui/stack.ts';
import { toast } from '../../../ui/toast.tsx';
import { nav, top } from '../shell/nav.ts';
import { books, now, online, slideNow } from '../shell/store.ts';
import { booksDone } from './Customer.tsx';
import { MoneyDock, MoneySheet } from './parts.tsx';
import './sheets.css';
import './jobs.css';

const dm = (day: string) => dayLabel(day).split(' ').slice(1).join(' ');

export function OpeningSheet(p: { params: Params }): JSX.Element | null {
  const b = books.value;
  const [error, setError] = useState(false);
  const [way, setWay] = useState<'books' | 'amount' | 'day'>('books');
  const [typed, setTyped] = useState('');
  const [day, setDay] = useState<string | null>(null);
  if (!b) return null;
  const c = b.customers.find((x) => x.id === p.params.customer);
  if (!c || !c.oldBooks) return null;
  const today = dayOf(now.value), own = mayOpen(c);
  // Another amount or day: only before they trade (0148); else the old books' figure as it is.
  const ob = { amount: own && typed ? Number(typed) : c.oldBooks.amount, since: own && day ? day : c.oldBooks.since };
  const aft = afterOpening(c, ob.amount);
  const firstBill = c.bills.find((x) => x.orderId !== 0 && x.left > 0);
  const me = top.value.key;
  const go = async () => {
    setError(false);
    try {
      await slideNow('opening', c.id, ob.amount, ob.since);
      booksDone.value = [...booksDone.value, c.id];
      if (top.peek().key === me) nav.back();
      toast.show(`Opening balance · ${money(ob.amount)}`, { sub: `${c.name} owes ${money(aft.owes)}` });
    } catch (e) { if (!isOffline(e)) setError(true); /* no signal: the slide locks, it waits */ }
  };
  return (
    <MoneySheet label="Old books" top={136}
      head={<div class="mg-mo-sh"><span class="mg-mo-sh-i"><Icon name="note" size={20} stroke={2} /></span><span class="mg-mo-sh-t"><b>Old books</b><span>{`${c.name} · since ${dm(ob.since)}`}</span></span></div>}
      dock={<MoneyDock log error={error ? 'Not sent · Try again' : null}
        slide={{ label: `Opening balance · ${money(ob.amount)}`, sending: 'Sending…', on: go, offline: !online.value }} />}>
      {own && (
        <div class="mg-ob-chips" role="group" aria-label="Which figure">
          <button type="button" class="mono" aria-pressed={way === 'books' && !typed && !day} onClick={() => { setWay('books'); setTyped(''); setDay(null); }}>{money(c.oldBooks.amount)}</button>
          <button type="button" aria-pressed={way === 'amount'} onClick={() => setWay('amount')}>{JOB.anotherAmount}</button>
          <button type="button" aria-pressed={way === 'day'} onClick={() => setWay('day')}><Icon name="calendar" size={14} stroke={2} />{JOB.anotherDay}</button>
        </div>
      )}
      {own && way === 'amount' && (
        <>
          <div class="mg-ob-type ow-typeon" aria-live="polite"><b class="mono">{money(ob.amount)}<i aria-hidden="true" class="ow-type-caret" /></b>
            <span><span>{`since ${dm(ob.since)}`}</span><span>{`owes ${money(Math.max(0, c.owes))} → ${money(aft.owes)}`}</span></span>
            <TypeOver label="Opening balance" value={typed} onChange={setTyped} max={10} auto /></div>
        </>
      )}
      {own && way === 'day' && (
        <div class="mg-mo-days" role="group" aria-label="Owed since">
          {[6, 5, 4, 3, 2, 1, 0].map((k) => addDays(today, -k)).map((d) => (
            <button type="button" key={d} class={cx('mg-mo-day', d === ob.since && 'on')} aria-pressed={d === ob.since} aria-label={`Owed since ${dayLabel(d)}`} onClick={() => setDay(d)}>
              <span>{weekday(d)}</span><b class="mono">{Number(d.slice(8))}</b></button>
          ))}
        </div>
      )}
      {way !== 'amount' && (
        <>
          {/* What the slide saves: the amount typed and the day picked, the old books' own figure struck beside it when they differ. */}
          <div class="mg-mo-card mg-mo-obfig">
            <span class="n"><span>{ob.amount === c.oldBooks.amount && ob.since === c.oldBooks.since ? 'Old books' : 'Opening balance'}</span>
              <span>{ob.amount === c.oldBooks.amount && ob.since === c.oldBooks.since ? 'from the fresh start · ' : <>old books <s>{money(c.oldBooks.amount)}</s> · since </>}<b class="mono">{dm(ob.since)}</b></span></span>
            <b class="mono f">{money(ob.amount)}</b>
          </div>
          <div class="mg-mo-card mg-mo-obbar">
            <div class="h"><span>Owes</span><span class="mono"><s>{money(Math.max(0, c.owes))}</s>{` → ${money(aft.owes)}`}</span></div>
            <div class="bar">
              <div><i class="old" style={{ width: `${(ob.amount / aft.scale) * 100}%` }} /><i style={{ width: `${(Math.max(0, c.owes) / aft.scale) * 100}%` }} /></div>
              {c.limit && <i class="line" style={{ left: `${(c.limit / aft.scale) * 100}%` }} />}
            </div>
            {c.limit && aft.left != null && (
              <div class="k"><span>limit <b class="mono">{short(c.limit)}</b></span>
                <span class="warn"><b class="mono">{money(Math.abs(aft.left))}</b>{aft.left >= 0 ? ' left' : ' over'}</span></div>
            )}
          </div>
          <SectionHead title="Bills" meta="2" />
          <div class="mg-mo-list">
            <div class="mg-mo-obrow"><i class="old" /><span class="n"><b>Old books</b><span class="mono">{`since ${dm(ob.since)}`}</span></span><b class="mono f">{money(ob.amount)}</b><span class="mg-mo-chip warn">new</span></div>
            <div class="mg-mo-obrow"><i /><span class="n"><b>{c.orders === 1 ? '1 order' : `${c.orders} orders`}</b>
              <span class="mono">{firstBill && !noDate(c) ? `${dm(firstBill.day)} → ${dm(today)} · oldest ${oldestDays(c, today)} d` : ''}</span></span><b class="mono f">{money(Math.max(0, c.owes))}</b></div>
          </div>
        </>
      )}
    </MoneySheet>
  );
}
