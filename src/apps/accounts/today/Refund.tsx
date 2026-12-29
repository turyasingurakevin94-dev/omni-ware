/* Give refund (Today, 15:05; states 2): Cash is picked when it is there; booked when the cash leaves the drawer. */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { handOn } from '../../../core/accounts/hand.ts';
import { ACCOUNT_WORD, type Account, type AccountsBooks, type Refund } from '../../../core/accounts/types.ts';
import { firstWord, orderNo } from '../../../core/names.ts';
import { dayOf, whenShort } from '../../../core/time.ts';
import { fig } from '../../../ui/Money.tsx';
import { MethodPicker } from '../../../ui/PayMethod.tsx';
import { MoneySlide } from '../parts/moneySlide.tsx';
import { Tile, Told } from '../parts/glyph.tsx';
import { ThenNow } from '../parts/hand.tsx';
import type { Params } from '../shell/nav.ts';
import { books, now, retry, slideNow, waitingFor } from '../shell/store.ts';
import { NotSent, Say } from '../parts/say.tsx';
import { Frame, None, useSlide, Went } from './parts.tsx';
import { customerOf, refundTold } from './rules.ts';

export function RefundSheet(p: { params: Params }): JSX.Element | null {
  const b = books.value;
  if (!b) return null;
  const r = b.refunds.find((x) => x.id === p.params.id);
  return r ? <Give b={b} r={r} /> : <Frame title="Refund"><None icon="undo" title="No refund waits" /></Frame>;
}

function Give(p: { b: AccountsBooks; r: Refund }): JSX.Element {
  const { b, r } = p, c = customerOf(b, r.customerId), h = handOn(b, dayOf(now.value)), s = useSlide<{ acc: Account; was: number }>();
  const [acc, setAcc] = useState<Account | null>(h.split.cash >= r.amount ? 'cash' : null);
  const kept = waitingFor('giveRefund', (a) => a[0] === r.id), told = refundTold(b, r.orderId), no = r.orderId == null ? '' : orderNo(r.orderId);
  const name = c ? c.name : 'Walk-in', why = r.why === 'credit note' ? `Credit note ${no}` : `${no} ${r.why}`.trim();
  const frame = { title: name, sub: why, lead: <Tile letters={c ? c.initials : '–'} tone="warn" size={44} /> };
  if (s.done || r.paidAt != null) {
    const d = s.done, paid = d ? d.acc : r.account || 'cash';
    return (
      <Frame {...frame}>
        <Went title="Refund given" sub={`${fig(r.amount)} ${ACCOUNT_WORD[paid].toLowerCase()} · ${whenShort(r.paidAt ?? now.value, now.value)}`} />
        {d && <div class="ow-a-today-pair"><ThenNow account={d.acc} was={d.was} now={d.was - r.amount} /></div>}
        <Told who={told} words="Refund given" done />
      </Frame>
    );
  }
  if (kept && kept.state !== 'refused') {
    return (
      <Frame {...frame}>
        <Say title="Not sent yet" sub="Kept on this phone" />
        <div class="ow-a-today-card keptrow"><Tile what="undo" tone="warn" /><span class="ow-a-today-t"><b>{`Refund · ${firstWord(name)}`}</b><small class="mono">{fig(r.amount)}</small></span><NotSent /></div>
      </Frame>
    );
  }
  const err = s.err || (kept ? kept.reason : null), low = acc != null && h.split[acc] < r.amount;
  const commit = () => (kept ? retry(kept.id) : acc ? s.run(() => slideNow('refund:' + r.id, 'giveRefund', r.id, acc), { acc, was: h.split[acc] }) : undefined);
  const stop = !acc ? 'Cash or Mobile?' : low ? `Only ${fig(h.split[acc])} in ${ACCOUNT_WORD[acc]}` : null;
  return (
    <Frame {...frame} dock={(
      <>
        {err && <Say bad title={`Not given. ${ACCOUNT_WORD[acc || 'cash']} did not change`} sub={err} />}
        <div class="ow-a-today-over"><span><small>Refund</small><b>{`${firstWord(name)}${no ? ` · ${no}` : ''}`}</b></span><strong class="mono white">{fig(r.amount)}</strong></div>
        <MethodPicker navy value={(acc || '') as Account} onChange={setAcc} />
        {!stop && !err && <Told who={told} words="Refund given" navy />}
        {stop ? <MoneySlide key="stop" label={stop} state="blocked" onCommit={() => undefined} /> : <MoneySlide key="go" label={err ? 'Try again' : 'Give refund'} sendWord="Sending" onCommit={commit} />}
      </>
    )}>
      {acc && !low && <div class="ow-a-today-pair"><ThenNow account={acc} was={h.split[acc]} now={h.split[acc] - r.amount} /></div>}
    </Frame>
  );
}
