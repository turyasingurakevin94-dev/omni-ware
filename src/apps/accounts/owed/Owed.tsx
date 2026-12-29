/*
 * Who owes (Owed p1): all that is owed by the age of each customer's oldest bill, then everyone, the oldest first.
 * The name opens the customer; Take on the row opens Take payment on their oldest bill (Owed · Take · slide).
 * Under the figure a row says one more thing at most, the one to act on: being checked, else their promise, else
 * their limit (the review asked for a calmer Lubowa); the Promised filter puts the promise first.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { bands, filterOwers, owedTotal, owers, type OwedFilter, type Ower } from '../../../core/accounts/owed.ts';
import { HOLD_DAYS } from '../../../core/money.ts';
import { dayLabel } from '../../../core/time.ts';
import type { UGX } from '../../../core/types.ts';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { Search } from '../../../ui/Search.tsx';
import { cx } from '../../../ui/util.tsx';
import { AgeRing, AgeWord } from '../parts/owe.tsx';
import { nav } from '../shell/nav.ts';
import { books, now, waitingFor } from '../shell/store.ts';
import type { TakeIn } from '../../../core/accounts/source.ts';
import { Big, Nothing } from './kit.tsx';
import { NotSent } from '../parts/say.tsx';
import './owed.css';

const FILTERS: { id: OwedFilter; word: string; none: string }[] = [{ id: 'all', word: 'All', none: 'Nobody owes' }, { id: 'late', word: 'Late', none: 'Nobody is late' }, { id: 'promised', word: 'Promised', none: 'No promises' }];

/** The money by oldest bill, a tick at the hold, one figure under each band. */
function AgeBar(p: { ws: Ower[]; total: UGX; hold: number }): JSX.Element {
  const bs = bands(p.ws, p.hold), at = ((bs[0].amount + bs[1].amount) / p.total) * 100;
  // "No date" is a fifth figure: the empty bands give it their room, and five full ones are said short.
  const extra = bs.length > 4, say = extra ? bs.filter((x) => x.amount > 0) : bs, brief = say.length > 4;
  return (
    <div class="ow-a-owed-age">
      <div class="ow-a-owed-age-b">
        {at > 42 && <small>By oldest bill</small>}
        <b style={{ left: `${Math.max(8, Math.min(92, at))}%` }}>{`${p.hold} days`}</b>
        <span aria-hidden="true">{bs.map((x) => x.amount > 0 && <i key={x.tone} class={x.tone} style={{ flexGrow: x.amount }} />)}</span>
        <u aria-hidden="true" style={{ left: `${at}%` }} />
      </div>
      <div class="ow-a-owed-age-n">{say.map((x) => <span key={x.tone}><small><i class={x.tone} />{x.word}</small><b class="mono">{fig(x.amount, brief || x.amount >= 1e8)}</b></span>)}</div>
    </div>
  );
}

function Under(p: { w: Ower; promised: boolean }): JSX.Element | null {
  const { w } = p;
  const promise = w.promise && <span class="ow-a-owed-day"><Icon name="calendar" size={12} stroke={2.2} />{dayLabel(w.promise.on).split(' ').slice(0, 2).join(' ')}</span>;
  if (promise && p.promised) return <span class="ow-a-owed-u" aria-label="Promised">{promise}</span>;
  if (w.checking > 0) {
    return (
      <span class="ow-a-owed-u check"><span aria-hidden="true" class="ow-a-owed-hatch"><i style={{ width: `${Math.min(100, (w.checking / w.owes) * 100)}%` }} /></span>
        <span><b class="mono">{fig(w.checking)}</b> being checked</span></span>
    );
  }
  if (promise) return <span class="ow-a-owed-u" aria-label="Promised">{promise}</span>;
  if (w.limitPct == null) return null;
  return <span class={cx('ow-a-owed-u', w.limitPct > 100 && 'check')}><span aria-hidden="true" class="ow-a-owed-lim"><i style={{ width: `${Math.min(100, w.limitPct)}%` }} /></span>{`${w.limitPct}% of limit`}</span>;
}

function Row(p: { w: Ower; hold: number; promised: boolean }): JSX.Element {
  const { w } = p, waits = waitingFor('takePayment', (a) => (a[0] as TakeIn).customerId === w.c.id);
  return (
    <div class="ow-a-owed-row">
      <button type="button" class="ow-a-owed-row-t" onClick={() => nav.push('owed/one', { customer: w.c.id })}>
        <AgeRing letters={w.c.initials} age={w.age} hold={p.hold} />
        <span class="ow-a-owed-row-w"><b>{w.c.name}</b><span class="ow-a-owed-row-s"><span class="mono">{fig(w.owes)}</span><AgeWord age={w.age} hold={p.hold} /></span><Under w={w} promised={p.promised} /></span>
      </button>
      {waits && waits.state !== 'refused' ? <NotSent />
        : <button type="button" class="ow-a-owed-pill" aria-label={`Take payment, ${w.c.name}`} onClick={() => nav.push('owed/take', { customer: w.c.id })}>Take</button>}
    </div>
  );
}

export function Owed(p: { params: Record<string, unknown> }): JSX.Element {
  const b = books.value, [find, setFind] = useState<string | null>(null);
  const f = FILTERS.find((x) => x.id === p.params.filter) || FILTERS[0];
  if (!b) return <main class="ow-a-owed"><header class="ow-a-owed-hero"><div class="ow-a-owed-top"><h1>Owed</h1></div></header></main>;
  const all = owers(b, now.value), total = owedTotal(all), hold = b.settings.holdDays || HOLD_DAYS, q = (find || '').trim().toLowerCase();
  const rows = filterOwers(all, f.id).filter((w) => !q || w.c.name.toLowerCase().includes(q));
  return (
    <main class="ow-a-owed">
      <header class="ow-a-owed-hero">
        <div class="ow-a-owed-top">
          {find == null
            ? <><h1>Owed <span class="mono">{all.length}</span></h1><button type="button" class="ow-a-owed-round" aria-label="Find a customer" onClick={() => { setFind(''); requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.ow-a-owed-find input')?.focus()); }}><Icon name="search" size={20} /></button></>
            : <><Search tone="navy" class="ow-a-owed-find" placeholder="Name" label="Find a customer" value={find} onInput={setFind} autoFocus /><button type="button" class="ow-a-owed-round" aria-label="Close the search" onClick={() => setFind(null)}><Icon name="close" size={20} /></button></>}
        </div>
        <Big v={total} size={36} />
        {total > 0 && <AgeBar ws={all} total={total} hold={hold} />}
      </header>
      <div class="ow-a-owed-body">
        {all.length > 0 && (
          <div role="group" aria-label="Show" class="ow-a-owed-chips">
            {FILTERS.map((x) => <button key={x.id} type="button" aria-pressed={x === f} onClick={() => nav.replace('owed', x.id === 'all' ? {} : { filter: x.id })}>{x.word} <span class="mono">{filterOwers(all, x.id).length}</span></button>)}
          </div>
        )}
        {rows.length > 0
          ? <div class="ow-a-owed-rows">{rows.map((w) => <Row key={w.c.id} w={w} hold={hold} promised={f.id === 'promised'} />)}</div>
          : <Nothing title={q ? 'Nobody by that name' : f.none} none={!!q} />}
      </div>
    </main>
  );
}
