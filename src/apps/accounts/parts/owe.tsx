/*
 * What is owed, both ways: a customer's ring that fills to the hold day (Owed, Plus p2, Today), and what the shop
 * pays (Bills p1): the due strip and a bill's row with its tick.
 *
 *   <AgeRing letters="KS" age={33} />              tones from core/accounts/owed.ts ageTone; navy: on a navy ground
 *   <DueStrip cuts={dueStrip(p)} inHand={p.inHand} short={p.short} today={today} />
 *   <BillRow item={x} on={ticked} account={account} onTick={…} onOpen={…} onAccount={…} />
 */
import type { JSX } from 'preact';
import { ageTone, ageWord } from '../../../core/accounts/owed.ts';
import type { DueCut, PayItem } from '../../../core/accounts/pay.ts';
import { ACCOUNT_WORD, type Account } from '../../../core/accounts/types.ts';
import { HOLD_DAYS } from '../../../core/money.ts';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { ACCOUNT_ICON, Mark } from './glyph.tsx';

export function AgeRing(p: { letters: string; age: number; /** The shop's own hold (settings.holdDays). */ hold?: number; size?: number; navy?: boolean }): JSX.Element {
  const hold = p.hold || HOLD_DAYS, s = p.size || 44, r = s / 2 - 1.75, round = 2 * Math.PI * r, c = s / 2;
  return (
    <span aria-hidden="true" class={cx('ax-ring', p.navy ? 'navy' : ageTone(p.age, hold))} style={{ width: `${s}px`, height: `${s}px` }}>
      <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} fill="none" stroke-width="3"><circle class="t" cx={c} cy={c} r={r} />
        {p.age >= 0 && <circle class="f" cx={c} cy={c} r={r} stroke-linecap="round" stroke-dasharray={`${(Math.min(1, Math.max(0, p.age) / hold) * round).toFixed(1)} ${round.toFixed(1)}`} transform={`rotate(-90 ${c} ${c})`} />}</svg>
      <i style={{ width: `${s - 10}px`, height: `${s - 10}px` }}>{p.letters}</i>
    </span>
  );
}
export const AgeWord = (p: { age: number; hold?: number }): JSX.Element => <span class={cx('ax-age', ageTone(p.age, p.hold || HOLD_DAYS))}>{ageWord(p.age)}</span>;

/** One bar of everything to pay, cut by due day: white is covered by what is in hand, amber is short. */
export function DueStrip(p: { cuts: DueCut[]; inHand: number; short: number }): JSX.Element {
  const total = p.cuts.reduce((s, c) => s + c.amount, 0) || 1;
  // A label only where it has room: today always; days too close together share one, "19–20".
  const names: { from: string; to: string; x: number }[] = [];
  let at = 0, wait = '';
  p.cuts.forEach((c) => {
    const mid = at + (c.amount / total) * 50; at += (c.amount / total) * 100;
    const word = c.days === 0 ? 'Today' : c.day ? String(Number(c.day.slice(8))) : 'No date', x = c.days === 0 ? 0 : Math.max(5, Math.min(92, mid)), last = names[names.length - 1];
    if (last && last.x === 0 && x < 16) wait = wait || word;
    else if (last && last.x > 0 && x - last.x < (last.from === last.to ? 9 : 12)) last.to = word;
    else { names.push({ from: wait || word, to: word, x: wait ? Math.max(x, 19) : x }); wait = ''; }
  });
  return (
    <div class="ax-due">
      <span aria-hidden="true" class="ax-due-b">{p.cuts.map((c) => <i key={c.days} style={{ flexGrow: c.amount }} class={c.days === 0 ? 'now' : ''}><b style={{ width: `${c.amount ? (c.covered / c.amount) * 100 : 0}%` }} /></i>)}</span>
      <span aria-hidden="true" class="ax-due-n">{names.map((n, i) => <small key={i} class={n.x === 0 ? 'now' : 'mid'} style={{ left: `${n.x}%` }}>{n.from === n.to ? n.to : `${n.from}–${n.to}`}</small>)}</span>
      <span class="ax-due-s"><span>In hand</span><b class="mono">{fig(p.inHand)}</b>{p.short > 0 && <em><b class="mono">{fig(p.short)}</b> short</em>}</span>
    </div>
  );
}

/** A tick puts it in the slide; the name opens the supplier; the account opens the three. Each at least 44 px. */
export function BillRow(p: { item: PayItem; on: boolean; account: Account; onTick: () => void; onOpen?: () => void; onAccount?: () => void }): JSX.Element {
  const x = p.item, late = x.days != null && x.days < 0 ? -x.days : 0;
  const name = <><b>{x.name}</b><small><span class="mono">{x.what}</span>{late > 0 && <em> · {late} {late === 1 ? 'day' : 'days'} late</em>}</small></>;
  const amount = <><b class="mono">{fig(x.amount)}</b><small><Mark name={ACCOUNT_ICON[p.account]} size={14} />{ACCOUNT_WORD[p.account]}</small></>;
  return (
    <div class="ax-bill">
      <button type="button" role="checkbox" aria-checked={p.on} aria-label={`${x.name}, ${fig(x.amount)}`} class={cx('ax-tick', p.on && 'on')} onClick={p.onTick}><span><Mark name="check" size={17} stroke={3} /></span></button>
      {p.onOpen ? <button type="button" class="ax-bill-t" onClick={p.onOpen}>{name}</button> : <span class="ax-bill-t">{name}</span>}
      {p.onAccount ? <button type="button" class="ax-bill-v" aria-label={`From ${ACCOUNT_WORD[p.account]}, change`} onClick={p.onAccount}>{amount}</button> : <span class="ax-bill-v">{amount}</span>}
    </div>
  );
}
