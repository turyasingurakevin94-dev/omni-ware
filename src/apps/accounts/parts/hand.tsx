/*
 * What is in hand, split (Today p1–p4, Cash p1): one bar, a tile for each account, and shop cash with the Buyer as a
 * place of its own, dashed and amber, never "Cash". The figures are core/accounts/hand.ts handOn.
 *
 *   <InHand hand={handOn(b, today)} members={b.members} today={today} onTrip={(id) => nav.push('today/trip', { trip: id })} />
 *   <AccountTiles v={hand.split} on={account} onPick={setAccount} />     Cash p1: a tap keeps that account's lines
 *   <WithBuyer trip={t} members={b.members} today={today} />                      the row alone
 *   <ThenNow account="cash" was={886000} now={1068000} />                before, struck → after (Today p3)
 *   <AccountLine account="bank" was={…} now={…} />                       the same on one line, in the Pay dock (Bills p1)
 */
import type { ComponentChildren, JSX } from 'preact';
import type { Hand } from '../../../core/accounts/hand.ts';
import { ACCOUNTS, ACCOUNT_WORD, type Account, type Split, type TripCash } from '../../../core/accounts/types.ts';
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

/** Whose trip, since when, how much. A trip not known by name is "the Buyer". */
export function WithBuyer(p: { trip: TripCash; members: People; today: Day; onTap?: () => void }): JSX.Element {
  const m = p.members.find((x) => x.id === p.trip.who), at = p.trip.givenAt ?? p.trip.askedAt;
  const body = (
    <>
      {m && <Avatar initials={m.initials} tint={m.tint} size={28} font={12} />}
      <b>With {m ? firstWord(m.name) : 'the Buyer'}</b>
      <span class="mono ax-with-at">{dayOf(at) === p.today ? pad(at) : dayLabel(dayOf(at))}</span>
      <span class="mono ax-with-v">{fig(p.trip.given)}</span>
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
      {p.hand.trips.filter((t) => t.given > 0).map((t) => <WithBuyer key={t.id} trip={t} members={p.members} today={p.today} onTap={p.onTrip && (() => (p.onTrip as (id: string) => void)(t.id))} />)}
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
