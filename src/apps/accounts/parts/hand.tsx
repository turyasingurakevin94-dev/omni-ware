/*
 * What is in hand, split (Today p1–p4, Cash p1): one bar, a tile for each account, and shop cash with the Buyer as a
 * place of its own, dashed and amber, never "Cash". The figures are core/accounts/hand.ts handOn.
 *
 *   <InHand hand={handOn(b, today)} members={b.members} today={today} onTrip={(id) => nav.push('today/trip', { trip: id })} />
 *   <AccountTiles v={hand.split} on={account} onPick={setAccount} />     Cash p1: a tap keeps that account's lines
 *   <WithBuyer held={heldBy(hand.trips)[0]} members={b.members} today={today} />                      the row alone
 *   <ThenNow account="cash" was={886000} now={1068000} />                before, struck → after (Today p3)
 *   <AccountLine account="bank" was={…} now={…} />                       the same on one line, in the Pay dock (Bills p1)
 */
import type { ComponentChildren, JSX } from 'preact';
import { heldBy, type Hand, type Held } from '../../../core/accounts/hand.ts';
import { ACCOUNTS, ACCOUNT_WORD, type Account, type Split } from '../../../core/accounts/types.ts';
import { firstWord } from '../../../core/names.ts';
import { dayLabel, dayOf } from '../../../core/time.ts';
import type { Day, Member } from '../../../core/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { ACCOUNT_ICON, Mark } from './glyph.tsx';
import { pad } from './when.ts';

export type People = Pick<Member, 'id' | 'name' | 'initials' | 'tint'>[];

/** The bar: Cash, with the Buyer, Mobile, Bank. Parts under nothing draw nothing. */
export function HandBar(p: { split: Split; out: number }): JSX.Element {
  const parts: [string, number][] = [['cash', p.split.cash], ['out', p.out], ['momo', p.split.momo], ['bank', p.split.bank]];
  return <span aria-hidden="true" class="ax-handbar">{parts.filter(([, v]) => v > 0).map(([k, v]) => <i key={k} class={k} style={{ flexGrow: v }} />)}</span>;
}

/** Who has shop cash, since when (or on how many trips), how much: one row a person. Not known by name is "the Buyer". */
export function WithBuyer(p: { held: Held; members: People; today: Day; onTap?: () => void }): JSX.Element {
  const m = p.members.find((x) => x.id === p.held.who), n = p.held.trips.length, at = p.held.open.givenAt ?? p.held.open.askedAt;
  const body = (
    <>
      {m && <Avatar initials={m.initials} tint={m.tint} size={28} font={12} />}
      <b>With {m ? firstWord(m.name) : 'the Buyer'}</b>
      <span class="mono ax-with-at">{n > 1 ? `${n} trips` : dayOf(at) === p.today ? pad(at) : dayLabel(dayOf(at))}</span>
      <span class="mono ax-with-v">{fig(p.held.given)}</span>
    </>
  );
  return p.onTap ? <button type="button" class="ax-with" onClick={p.onTap}>{body}</button> : <div class="ax-with">{body}</div>;
}

export function InHand(p: { hand: Hand; members: People; today: Day; onTrip?: (id: string) => void }): JSX.Element {
  return (
    <div class="ax-hand">
      <HandBar split={p.hand.split} out={p.hand.out} />
      <div class="ax-hand-t">
        {ACCOUNTS.map((a) => <div key={a} class="ax-hand-a"><span><i class={a} />{ACCOUNT_WORD[a]}</span><b class="mono">{fig(p.hand.split[a])}</b></div>)}
      </div>
      {heldBy(p.hand.trips).map((h) => <WithBuyer key={h.who} held={h} members={p.members} today={p.today} onTap={p.onTrip && (() => (p.onTrip as (id: string) => void)(h.open.id))} />)}
    </div>
  );
}

export function AccountTiles(p: { v: Split; on?: Account | null; onPick: (a: Account | null) => void }): JSX.Element {
  return (
    <div class="ax-accts">
      {ACCOUNTS.map((a) => (
        <button key={a} type="button" aria-pressed={p.on === a} class={cx('ax-acct', p.on === a && 'on')} onClick={() => p.onPick(p.on === a ? null : a)}>
          <span><Mark name={ACCOUNT_ICON[a]} size={15} />{ACCOUNT_WORD[a]}</span><b class="mono">{fig(p.v[a])}</b>
        </button>
      ))}
    </div>
  );
}

/** An account, or a person holding cash (label and lead), before and after. */
export function ThenNow(p: { account?: Account; label?: string; lead?: ComponentChildren; was: number; now: number; good?: boolean }): JSX.Element {
  return (
    <div class="ax-then">
      <span class="ax-then-l">{p.lead ?? (p.account && <Mark name={ACCOUNT_ICON[p.account]} size={15} />)}{p.label ?? (p.account && ACCOUNT_WORD[p.account])}</span>
      <s class="mono">{fig(p.was)}</s><b class={cx('mono', p.good && 'good')}>{fig(p.now)}</b>
    </div>
  );
}

export function AccountLine(p: { account: Account; was: number; now: number; paper?: boolean }): JSX.Element {
  return (
    <div class={cx('ax-line', p.paper && 'paper')}>
      <Mark name={ACCOUNT_ICON[p.account]} size={17} /><b>{ACCOUNT_WORD[p.account]}</b>
      {p.was !== p.now && <><s class="mono">{fig(p.was)}</s><Mark name="arrow-right" size={13} /></>}
      <span class="mono">{fig(p.now)}</span>
    </div>
  );
}
