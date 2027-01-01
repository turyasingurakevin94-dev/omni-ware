/*
 * The close, one sheet for today and for a day left open (canvas "Accounts app: a closed day, three looks", A · Close the
 * day; Kevin, 1 Jan 2027: "build a"). The figure being counted is the big one. Type the cash, Same, Same, slide: the
 * slide books the gap and closes the day. What was typed is kept until the day is closed, whatever happens.
 */
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { countOf, gapWord, type CountRow, type Typed } from '../../../core/accounts/count.ts';
import { handOn, heldBy, isClosed } from '../../../core/accounts/hand.ts';
import { ACCOUNT_WORD, type Account, type AccountsBooks, type Split } from '../../../core/accounts/types.ts';
import { firstWord } from '../../../core/names.ts';
import { dayLabel, dayOf } from '../../../core/time.ts';
import type { Day } from '../../../core/types.ts';
import { useDockHeight } from '../../../ui/Dock.tsx';
import { FullSheet } from '../../../ui/FullSheet.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { Slide, type SlideProps } from '../../../ui/Slide.tsx';
import { TypeOver } from '../../../ui/TypeOver.tsx';
import { cx } from '../../../ui/util.tsx';
import { AskTile, CountTiles, StillOut } from '../parts/count.tsx';
import { Say } from '../parts/say.tsx';
import { Loading } from '../shell/Gate.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, now, retry, slideNow, waitingFor } from '../shell/store.ts';
import { hint, whyNot } from './parts.tsx';
import { pad } from '../parts/when.ts';
import { behindWord, fallOf, type FallBar } from './rules.ts';
import './close.css';

/** The counts typed, by day: they outlive the page, a failed slide and a wrong Back. */
const typedOn = signal<Record<Day, Typed>>({});

export function Close(p: { params: Params }): JSX.Element {
  const b = books.value;
  if (!b) return <Loading />;
  const day = p.params.day ? String(p.params.day) : dayOf(now.value);
  return <Counting key={day} b={b} day={day} />;
}

/** How the drawer came to what the book says: shown only when the count is apart from it. */
function Fall(p: { bars: FallBar[]; behind: string }): JSX.Element {
  return (
    <section class="ow-a-cash-card ow-a-cash-fall">
      <h2>The cash today</h2>
      {p.bars.map((x, i) => <div key={x.word} class={x.tone}><span>{x.tone === 'book' ? 'Should be' : x.word}</span><b class="mono">{fig(x.value, false, i > 0 && x.tone !== 'book')}</b></div>)}
      <div class="behind"><span>Behind the gap</span><b>{p.behind}</b></div>
    </section>
  );
}

function Counting(p: { b: AccountsBooks; day: Day }): JSX.Element {
  const { b, day } = p, today = dayOf(now.value), isToday = day === today, closed = isClosed(b, day);
  const typed = typedOn.value[day] || {}, c = countOf(b, day, typed), hand = handOn(b, day);
  const kept = waitingFor('closeDay', (a) => a[0] === day), waits = !!kept && kept.state !== 'refused';
  /** The account being typed, and its digits: the cash first. null: all counted, or sent. */
  const [on, setOn] = useState<Account | null>(c.ready || kept ? null : 'cash'), [digits, setDigits] = useState(typed.cash == null ? '' : String(typed.cash));
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);

  // The sheet's own dock tells its height too: the toast sits on it.
  const foot = useRef<HTMLDivElement>(null);
  useDockHeight(foot, !closed);

  // Closed while this page was up (its own slide, or one kept for signal that has now gone): the closed page takes its place.
  const wasOpen = useRef(!closed);
  useEffect(() => {
    if (!closed) { wasOpen.current = true; return; }
    if (!wasOpen.current) { nav.replace('cash/closed', { day }); return; }
    const { [day]: _gone, ...rest } = typedOn.peek();
    typedOn.value = rest;
    nav.replace('cash/closed', { day, just: true });
  }, [closed]);

  const put = (a: Account, v: number | null) => { typedOn.value = { ...typedOn.peek(), [day]: { ...(typedOn.peek()[day] || {}), [a]: v } }; setError(null); };
  const go = (a: Account | null) => { setOn(a); const v = a && typedOn.peek()[day]?.[a]; setDigits(v == null ? '' : String(v)); };
  const type = (a: Account) => { if (!waits && !busy) go(a); };
  /** Same: the next thing is the cash while it is not counted; the last answer brings the whole count. */
  const same = (r: CountRow) => {
    if (waits || busy) return;
    put(r.account, r.book);
    const t = typedOn.peek()[day];
    if (c.rows.every((x) => t[x.account] != null)) go(null); else if (t.cash == null || on === r.account) go('cash');
  };
  const missing = c.rows.find((r) => r.count == null), row = c.rows.find((r) => r.account === on) || null;
  const failed = error != null || (!!kept && kept.state === 'refused');
  const close = async () => {
    setBusy(true); setError(null); setOn(null);
    try {
      if (kept && kept.state === 'refused') await retry(kept.id);
      else await slideNow('close:' + day, 'closeDay', day, Object.fromEntries(c.rows.map((r) => [r.account, r.count])) as Split);
    } catch (e) { setError(whyNot(e, 'No answer · counts kept')); } finally { setBusy(false); }
  };

  if (closed) return <Loading />;

  const slide: SlideProps = {
    label: failed ? 'Try again' : c.word === 'Agrees' ? 'Close, it agrees' : `Close, ${c.word}`, onCommit: close, onHint: hint, state: busy ? 'sending' : 'ready', sendWord: 'Sending',
    lock: waits ? { icon: 'offline', label: 'Waiting for signal' }
      : missing ? { icon: 'lock', label: missing.account === 'cash' ? 'Count the cash' : `Is ${ACCOUNT_WORD[missing.account]} the same?`, onTap: () => { if (on !== missing.account) type(missing.account); } } : undefined,
  };
  const notice = waits && kept ? <Say title="Not sent yet" sub="Kept on this phone" at={pad(kept.at)} />
    : failed ? <Say bad title="Not closed" sub={error || (kept && kept.reason) || undefined} /> : null;
  const gap = row ? row.gap : c.rows.some((r) => r.gap !== 0) ? 1 : 0, known = row ? row.count != null : true, cash = c.rows[0];
  return (
    <div class="ow-a-cash-close">
      <FullSheet onBack={nav.back} backLabel="Back" pad="14px 16px 16px" gap={12}
        head={(
          <header class="ow-a-cash-counth">
            <span aria-hidden="true" class="ow-shead-grab" />
            <div class="t"><span><h1>{isToday ? 'Close the day' : `Close ${dayLabel(day)}`}</h1><small>{isToday ? `${dayLabel(day)}, ${pad(now.value)}` : 'Not closed yet'}</small></span><button type="button" aria-label="Close" onClick={nav.back}><Icon name="close" size={20} stroke={2} /></button></div>
            <div class="n">
              <small>{row ? `${ACCOUNT_WORD[row.account]} counted` : 'Counted'}</small>
              <span class={cx('c', known && (gap ? 'apart' : 'ok'))} aria-live="polite">{row && !known ? <>Book <b class="mono">{fig(row.book)}</b></> : row ? gapWord(row.gap) : c.word}</span>
              <b class={cx('mono', row && 'ow-typeon', row && !known && 'none')}><i>UGX</i>{fig(row ? row.count || 0 : c.total)}{row && <><span aria-hidden="true" class="ow-type-caret" /><TypeOver key={row.account} auto label={`${ACCOUNT_WORD[row.account]} counted`} value={digits} onChange={(v) => { setDigits(v); put(row.account, v === '' ? null : Number(v)); }} /></>}</b>
            </div>
          </header>
        )}
        foot={<div ref={foot} class="ow-dock inline tight ow-a-cash-countf">{notice}<Slide {...slide} /></div>}>
        {row ? (
          <div class="ax-pair2">{c.rows.filter((r) => r !== row).map((r) => <AskTile key={r.account} row={r} onSame={() => same(r)} onType={() => type(r.account)} />)}</div>
        ) : (
          <>
            <CountTiles rows={c.rows} onTap={type} />
            {heldBy(hand.trips).map((t) => { const m = b.members.find((x) => x.id === t.who) || null; return <StillOut key={t.who} word={`With ${m ? firstWord(m.name) : 'the Buyer'}`} given={t.given} m={m} />; })}
            {cash.gap !== 0 && <Fall bars={fallOf(b, day)} behind={behindWord(b, day, cash.gap)} />}
          </>
        )}
      </FullSheet>
    </div>
  );
}
