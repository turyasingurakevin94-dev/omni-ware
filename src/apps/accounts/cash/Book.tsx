/*
 * The Cash book tab (Cash p1, 16:45): the week, what is in hand and where, the day by the hour, and its lines newest
 * first. A tile keeps one account's lines; a payment opens in place to be put right. From 18:00 the tab opens on the count.
 */
import type { JSX } from 'preact';
import { useLayoutEffect, useState } from 'preact/hooks';
import { bookRows, rowsSum } from '../../../core/accounts/book.ts';
import { allIn, backNow, dayMoney, handOn, heldBy, hours, isClosed, linesOn, openingOf, notClosed, sumOf } from '../../../core/accounts/hand.ts';
import { ACCOUNTS, type Account, type AccountsBooks } from '../../../core/accounts/types.ts';
import { firstWord } from '../../../core/names.ts';
import { dayLabel, dayOf } from '../../../core/time.ts';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { HourBars } from '../parts/book.tsx';
import { Mark } from '../parts/glyph.tsx';
import { AccountTiles, WithBuyer } from '../parts/hand.tsx';
import { Loading } from '../shell/Gate.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, now, online } from '../shell/store.ts';
import { Line } from './Line.tsx';
import { Pill, pickDay, SayCard, Strip } from './parts.tsx';
import { COUNT_FROM, hourOf, newShop } from './rules.ts';

/** How many lines show before "Earlier" (round 4: three). */
const SHOW = 3;

export function Book(p: { params: Params }): JSX.Element {
  const b = books.value;
  return b ? <Day b={b} params={p.params} /> : <Loading />;
}

function Day(p: { b: AccountsBooks; params: Params }): JSX.Element {
  const { b, params } = p, t = now.value, today = dayOf(t), day = params.day ? String(params.day) : today;
  const asked = params.day || params.account || params.line, closed = isClosed(b, day), first = newShop(b);
  const goCount = !asked && hourOf(t) >= COUNT_FROM && !closed && !first;
  // The book stays under the count, named by its day, so Back lands on it and does not open the count again.
  useLayoutEffect(() => { if (goCount) { nav.replace('cash', { day: today }); nav.push('cash/close', { day: today }); } }, []);

  const [account, setAccount] = useState<Account | null>(ACCOUNTS.find((a) => a === params.account) || null);
  const rows = bookRows(b, day, account), at = params.line ? rows.findIndex((r) => r.lines.some((l) => String(l.id) === String(params.line))) : -1;
  const [open, setOpen] = useState<string | null>(at >= 0 ? rows[at].key : null);
  const [all, setAll] = useState(at >= SHOW);
  const hand = handOn(b, day), m = dayMoney(b, day), rest = rows.length > SHOW + 1 && !all ? rows.slice(SHOW) : [], sum = rowsSum(rest);
  const mine = account ? { lines: linesOn(b, day).filter((l) => l.account === account) } : b;
  const inOf = account ? allIn(m)[account] : sumOf(allIn(m)), outOf = account ? m.out[account] : sumOf(m.out);
  return (
    <main class="ow-a-cash">
      <header class="ow-a-cash-hero">
        <div class="ow-a-cash-hello">
          <span><h1>Cash book</h1><small>{dayLabel(day)}<i class={cx(!online.value && 'off')}>{online.value ? 'Live' : 'No signal'}</i></small></span>
          <button type="button" class="ow-a-cash-me" aria-label={`${firstWord(b.me.name)}, your page`} onClick={() => nav.push('today/you')}><span>{b.me.initials}</span></button>
        </div>
        <Strip b={b} day={day} onPick={(d) => { if (d !== day || closed) pickDay(b, d, 'book'); }} />
        <div class="ow-a-cash-hand">
          <span><small>In hand</small><b class="mono"><i>UGX</i>{fig(hand.total)}</b></span>
          {closed ? <Pill ghost icon="check" on={() => nav.push('cash/closed', { day })}>Closed</Pill> : !first && (day === today || notClosed(b, today).includes(day)) && <Pill ghost icon="scale" on={() => nav.push('cash/close', { day })}>Count</Pill>}
        </div>
        <AccountTiles v={hand.split} on={account} onPick={(a) => { setAccount(a); setOpen(null); }} />
        {heldBy(hand.trips).map((x) => <WithBuyer key={x.who} held={x} members={b.members} today={today} onTap={backNow(x.open) ? () => nav.push('today/trip', { trip: x.open.id }) : undefined} />)}
      </header>
      <div class="ow-a-cash-body">
        {first && <SayCard icon="calendar" tone="blue" title="Opening balance" sub={dayLabel(today)} on={() => nav.push('cash/opening')} />}
        {!first && !rows.length && <SayCard icon="book" title={account ? 'No lines here' : day === today ? 'No money yet today' : 'No money that day'} sub={`Opening ${fig(account ? openingOf(b, day)[account] : sumOf(m.opening))}`} />}
        {rows.length > 0 && (
          <>
            <section class="ow-a-cash-card ow-a-cash-chart">
              <div class="ow-a-cash-keyrow"><span><i class="in" />In<b class="mono">{fig(inOf)}</b></span><span><i class="out" />Out<b class="mono">{fig(outOf)}</b></span></div>
              <HourBars hours={hours(mine, day)} />
            </section>
            <section class="ow-a-cash-card ow-a-cash-rows" aria-label="Lines">
              {(rest.length ? rows.slice(0, SHOW) : rows).map((r) => <Line key={r.key} b={b} row={r} split={hand.split} fixed={closed} open={open === r.key} onOpen={(o) => setOpen(o ? r.key : null)} />)}
              {rest.length > 0 && (
                <button type="button" class="ow-a-cash-earlier" onClick={() => setAll(true)}>
                  <b>Earlier</b><small class="mono">{rest.length}</small><span class="mono">{[sum.in > 0 && fig(sum.in, false, true), sum.out > 0 && fig(0 - sum.out)].filter(Boolean).join(' ')}</span><Mark name="chevron-right" size={16} />
                </button>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
