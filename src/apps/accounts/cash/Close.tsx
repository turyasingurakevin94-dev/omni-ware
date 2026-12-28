/*
 * The close (Cash p2 today, a sheet of paper; p4 a day left open, under its own hero). Type the cash, Same, Same,
 * slide: the slide books the gap and closes the day. What was typed is kept until the day is closed, whatever happens.
 */
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { countOf, type CountRow, type Typed } from '../../../core/accounts/count.ts';
import { handOn, isClosed } from '../../../core/accounts/hand.ts';
import { ACCOUNT_WORD, type Account, type AccountsBooks, type Split } from '../../../core/accounts/types.ts';
import { dayLabel, dayOf } from '../../../core/time.ts';
import type { Day } from '../../../core/types.ts';
import { Dock, useDockHeight } from '../../../ui/Dock.tsx';
import { FullSheet } from '../../../ui/FullSheet.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import type { SlideProps } from '../../../ui/Slide.tsx';
import { cx } from '../../../ui/util.tsx';
import { CountCard, SameRow } from '../parts/count.tsx';
import { Mark, Told } from '../parts/glyph.tsx';
import { Keys } from '../parts/plus.tsx';
import { Say } from '../parts/say.tsx';
import { Loading } from '../shell/Gate.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, now, retry, slideNow, waitingFor } from '../shell/store.ts';
import { ClosedCard, DayHero, hint, ownerName, SayCard, whyNot } from './parts.tsx';
import { pad } from '../parts/when.ts';
import { behindWord, closedBefore, closedDay, fallOf, type FallBar } from './rules.ts';
import './close.css';

/** The counts typed, by day: they outlive the page, a failed slide and a wrong Back. */
const typedOn = signal<Record<Day, Typed>>({});

export function Close(p: { params: Params }): JSX.Element {
  const b = books.value;
  if (!b) return <Loading />;
  const day = p.params.day ? String(p.params.day) : dayOf(now.value);
  return <Counting key={day} b={b} day={day} />;
}

/** The drawer's day as a fall: opening, in, out, to the bank, the book. */
function Fall(p: { bars: FallBar[] }): JSX.Element {
  const top = Math.max(1, ...p.bars.map((x) => Math.max(x.from, x.to))), pct = (v: number) => (Math.max(0, v) / top) * 100;
  return (
    <section class="ow-a-cash-card ow-a-cash-fall">
      <h2>Cash today</h2>
      <div>
        {p.bars.map((x) => (
          <span key={x.word} class={x.tone}><small>{x.word}</small><i aria-hidden="true"><b style={{ left: `${Math.min(98.5, pct(Math.min(x.from, x.to)))}%`, width: `${Math.max(1.5, pct(Math.abs(x.to - x.from)))}%` }} /></i>
            <em class="mono">{fig(x.value, false, x.tone === 'in')}</em></span>
        ))}
      </div>
    </section>
  );
}

function Counting(p: { b: AccountsBooks; day: Day }): JSX.Element {
  const { b, day } = p, today = dayOf(now.value), isToday = day === today, closed = isClosed(b, day);
  const typed = typedOn.value[day] || {}, c = countOf(b, day, typed), hand = handOn(b, day);
  const kept = waitingFor('closeDay', (a) => a[0] === day), waits = !!kept && kept.state !== 'refused';
  /** The account being typed, and its digits. The cash is first: the page opens on it. */
  const [on, setOn] = useState<Account | null>(typed.cash == null && !kept ? 'cash' : null), [digits, setDigits] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);

  // The sheet's own dock tells its height too: the toast sits on it.
  const foot = useRef<HTMLDivElement>(null);
  useDockHeight(foot, isToday && !closed);

  // Closed while this page was up (its own slide, or one kept for signal that has now gone): the closed page takes its place.
  const wasOpen = useRef(!closed);
  useEffect(() => {
    if (!closed) { wasOpen.current = true; return; }
    if (!wasOpen.current) return;
    const { [day]: _gone, ...rest } = typedOn.peek();
    typedOn.value = rest;
    nav.replace('cash/closed', { day });
  }, [closed]);

  const put = (a: Account, v: number | null) => { typedOn.value = { ...typedOn.peek(), [day]: { ...(typedOn.peek()[day] || {}), [a]: v } }; setError(null); };
  const type = (a: Account) => {
    if (waits || busy) return;
    if (on === a) { setOn(null); return; }
    setOn(a); setDigits(typed[a] == null ? '' : String(typed[a]));
  };
  const same = (r: CountRow) => { if (waits || busy) return; put(r.account, r.book); setOn(on === 'cash' && typed.cash == null ? 'cash' : null); };
  const [cash, ...others] = c.rows, missing = c.rows.find((r) => r.count == null);
  const failed = error != null || (!!kept && kept.state === 'refused');
  const close = async () => {
    setBusy(true); setError(null); setOn(null);
    try {
      if (kept && kept.state === 'refused') await retry(kept.id);
      else await slideNow('close:' + day, 'closeDay', day, Object.fromEntries(c.rows.map((r) => [r.account, r.count])) as Split);
    } catch (e) { setError(whyNot(e, 'No answer · counts kept')); } finally { setBusy(false); }
  };

  if (closed && !wasOpen.current) {
    const last = closedDay(b, day);
    return <main class="ow-a-cash"><DayHero b={b} day={day} chip={<span class="ax-chip good"><Mark name="check" size={13} />Closed</span>} /><div class="ow-a-cash-body"><SayCard icon="check" title={`${dayLabel(day)} is closed`} sub={last ? `Closed ${pad(last.at)}` : ''} on={() => nav.replace('cash/closed', { day })} /></div></main>;
  }

  const slide: SlideProps = {
    label: failed ? 'Try again' : `Close · ${c.word}`, onCommit: close, onHint: hint, state: busy ? 'sending' : 'ready', sendWord: 'Sending',
    lock: waits ? { icon: 'offline', label: 'Waiting for signal' }
      : missing ? { icon: 'lock', label: missing.account === 'cash' ? 'Count the cash' : `Count ${ACCOUNT_WORD[missing.account]}`, onTap: () => { if (on !== missing.account) type(missing.account); } } : undefined,
  };
  const notice = waits && kept ? <Say title="Not sent yet" sub="Kept on this phone" at={pad(kept.at)} />
    : failed ? <Say bad title="Not closed" sub={error || (kept && kept.reason) || undefined} /> : null;
  const told = c.ready && <Told who={ownerName(b)} words={`in the log: Closed · ${c.word}`} eye navy />;
  const dock = (inline: boolean) => (
    <Dock words="Counted" total={c.total} sub={c.ready ? undefined : { text: `${c.done} of ${c.rows.length}`, tone: 'amber' }} tight inline={inline} slide={slide}>{notice}{told}</Dock>
  );
  const counts = (
    <div class={cx('ow-a-cash-counts', cash.count != null && 'counted')}>
      <CountCard row={cash} on={on === 'cash'} onTap={() => type('cash')} out={c.out} trips={hand.trips} members={b.members} behind={behindWord(b, day, cash.gap)} />
      {on != null && on !== 'cash' && <CountCard row={c.rows.find((r) => r.account === on) as CountRow} on onTap={() => type(on)} />}
      <section class="ow-a-cash-card ow-a-cash-sames">
        {others.filter((r) => r.account !== on).map((r) => <SameRow key={r.account} row={r} onSame={() => same(r)} onType={() => type(r.account)} />)}
      </section>
      {on != null && <Keys paper value={digits} onChange={(v) => { setDigits(v); put(on, v === '' ? null : Number(v)); }} />}
    </div>
  );

  if (isToday) {
    return (
      <div class="ow-a-cash-close">
        <FullSheet onBack={nav.back} backLabel="Back" pad="12px 16px 16px" gap={12}
          head={(
            <div class="ow-a-cash-sheeth"><span aria-hidden="true" class="ow-grab" />
              <div><button type="button" class="ow-x-tile" aria-label="Close" onClick={nav.back}><Icon name="close" size={20} stroke={2} /></button><span><h1>Close the day</h1><small class="mono">{dayLabel(day)} · {pad(now.value)}</small></span></div>
            </div>
          )}
          foot={<div ref={foot}>{dock(true)}</div>}>
          {counts}
          {on == null && <Fall bars={fallOf(b, day)} />}
        </FullSheet>
      </div>
    );
  }
  const before = closedBefore(b, day);
  return (
    <main class="ow-a-cash ow-a-cash-close docked">
      <DayHero b={b} day={day} chip={<span class="ax-chip warn"><Mark name="clock" size={13} />Not closed</span>} />
      <div class="ow-a-cash-body">
        {counts}
        {on == null && before && <ClosedCard c={before} on={() => nav.push('cash/closed', { day: before.day, again: true })} />}
      </div>
      {dock(false)}
    </main>
  );
}
