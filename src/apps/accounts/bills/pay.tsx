/*
 * The Pay slide (Bills p1, and Later opened): what is ticked, each from its own account, all or none in one write.
 * The ticks, a changed account and a slide that did not go outlive the page: opening a sheet draws it again.
 */
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { handOn } from '../../../core/accounts/hand.ts';
import { payPlan, type PayItem } from '../../../core/accounts/pay.ts';
import type { PayLine } from '../../../core/accounts/source.ts';
import { ACCOUNT_WORD, type Account, type AccountsBooks } from '../../../core/accounts/types.ts';
import { dayOf } from '../../../core/time.ts';
import { fig } from '../../../ui/Money.tsx';
import { Slide } from '../../../ui/Slide.tsx';
import { toast } from '../../../ui/toast.tsx';
import { AccountLine, AccountTiles } from '../parts/hand.tsx';
import { BillRow } from '../parts/owe.tsx';
import { nav } from '../shell/nav.ts';
import { discard, kept, now, slideNow } from '../shell/store.ts';
import { Banner, Foot } from './parts.tsx';
import { bankFirst, onPhone } from './rules.ts';

/** Bills whose tick was changed by hand, by the day it was done: on the next day the due ones are ticked again. */
const flipped = signal<{ day: string; keys: string[] }>({ day: '', keys: [] });
const accounts = signal<Record<string, Account>>({});
const picking = signal<string | null>(null);
const sending = signal<string[]>([]);
export const failed = signal<string | null>(null);

const flips = (): string[] => (flipped.value.day === dayOf(now.value) ? flipped.value.keys : []);
/** Due today or before: ticked already. Later: only by hand. */
export const ticked = (x: PayItem): boolean => (x.days != null && x.days <= 0) !== flips().includes(x.key);
export const accountOf = (x: PayItem): Account => accounts.value[x.key] || x.account;

function flip(x: PayItem): void {
  const f = flips();
  flipped.value = { day: dayOf(now.value), keys: f.includes(x.key) ? f.filter((k) => k !== x.key) : [...f, x.key] };
  failed.value = null;
}
/** A page opened afresh: no error or open account left from before. */
export function clearPay(items: PayItem[] = []): void {
  failed.value = null; picking.value = null;
  if (items.length) flipped.value = { day: flipped.value.day, keys: flips().filter((k) => !items.some((x) => x.key === k)) };
}

/** A bill with its tick; while it goes, or waits on this phone, its account gives way to "Sending" or "Not sent yet". */
export function PayRow(p: { item: PayItem; name?: string }): JSX.Element {
  const x = p.item, wait = onPhone(kept.value, x), going = sending.value.includes(x.key), still = wait || going;
  return (
    <div class={'ow-a-bills-row' + (going ? ' going' : wait ? ' wait' : '')}>
      <BillRow item={x} on={still || ticked(x)} account={accountOf(x)} onTick={() => { if (!still) flip(x); }}
        onOpen={x.supplierId ? () => nav.push('bills/supplier', { id: x.supplierId }) : undefined}
        onAccount={still ? undefined : () => { picking.value = picking.value === x.key ? null : x.key; failed.value = null; }} />
      {still && <span class="ow-a-bills-note">{going ? 'Sending' : 'Not sent yet'}</span>}
    </div>
  );
}

/** Kept with no signal: Undo takes the last one back before it goes. */
export function KeptPay(p: { /** Its bills are on this page, marked: no need to say how much. */ shown?: boolean }): JSX.Element | null {
  const k = kept.value.filter((x) => x.kind === 'payBills' && x.state !== 'refused').pop();
  const total = k ? ((k.args as [PayLine[]])[0]).reduce((s, l) => s + l.amount, 0) : 0;
  return k ? <Banner tone="warn" title="No signal" sub={p.shown ? 'Kept on this phone' : `${fig(total)} · Kept on this phone`} undo={() => { void discard(k.id); }} /> : null;
}
export const FailedPay = (): JSX.Element | null => (failed.value ? <Banner tone="bad" title="Not paid. Nothing moved." sub={failed.value} /> : null);

export function PayDock(p: { b: AccountsBooks; items: PayItem[]; inSheet?: boolean; onPaid?: () => void }): JSX.Element {
  const on = p.items.filter(ticked), plan = payPlan(on, accounts.value), have = handOn(p.b, dayOf(now.value)).split;
  const used = bankFirst([...new Set((on.length ? on : p.items).map(accountOf))]), low = used.find((a) => plan.out[a] > have[a]);
  const pick = p.items.find((x) => x.key === picking.value);
  const pay = async () => {
    failed.value = null; picking.value = null; sending.value = on.map((x) => x.key);
    try {
      await slideNow('pay', 'payBills', plan.lines);
      const gone = on.map((x) => x.key);
      flipped.value = { ...flipped.value, keys: flipped.value.keys.filter((k) => !gone.includes(k)) };
      accounts.value = Object.fromEntries(Object.entries(accounts.value).filter(([k]) => !gone.includes(k)));
      if (p.onPaid) p.onPaid();
    } catch (e) {
      failed.value = String((e as Error).message || e);
      const l = document.querySelector('.ow-a-bills-sheet');
      if (p.inSheet && l) l.scrollTop = 0; else window.scrollTo(0, 0);
    } finally { sending.value = []; }
  };
  return (
    <Foot inSheet={p.inSheet} bar={!p.inSheet}>
      {pick ? (
        <div class="ow-a-bills-from">
          <span>{pick.name} · {fig(pick.amount)} from</span>
          <AccountTiles v={have} on={accountOf(pick)} onPick={(a) => { if (a) accounts.value = { ...accounts.value, [pick.key]: a }; picking.value = null; }} />
        </div>
      ) : <div class="ow-a-bills-accts">{used.map((a) => <AccountLine key={a} account={a} was={have[a]} now={have[a] - plan.out[a]} />)}</div>}
      <Slide label={failed.value ? 'Try again' : `Pay ${fig(plan.total)}`} state={sending.value.length ? 'sending' : 'ready'} onCommit={pay}
        lock={!on.length ? { icon: 'lock', label: 'Tick a bill' } : low ? { icon: 'lock', label: `${ACCOUNT_WORD[low]} short · ${fig(plan.out[low] - have[low])}`, amber: true } : undefined}
        onHint={() => toast.show('Slide the red button across', { kind: 'warn' })} />
    </Foot>
  );
}
