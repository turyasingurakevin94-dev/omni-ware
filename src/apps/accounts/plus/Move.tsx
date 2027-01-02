/*
 * Money between our own accounts (Plus p3): both accounts before and after, and what moves between them. Bank the cash opens on what to take (Q8); a digit typed starts it afresh.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { toBank } from '../../../core/accounts/count.ts';
import { handOn } from '../../../core/accounts/hand.ts';
import { KINDS } from '../../../core/accounts/kinds.ts';
import { ACCOUNTS, ACCOUNT_WORD, type Account, type AccountsBooks } from '../../../core/accounts/types.ts';
import { money } from '../../../core/money.ts';
import { dayOf } from '../../../core/time.ts';
import type { UGX } from '../../../core/types.ts';
import { ACCOUNT_ICON, Mark, Tile } from '../parts/glyph.tsx';
import { DockTotal } from '../parts/plus.tsx';
import type { Params } from '../shell/nav.ts';
import { books, now } from '../shell/store.ts';
import { PhotoPick } from '../parts/photo.tsx';
import { Commit, Flow, KindHead, Sheet, useSend } from './Sheet.tsx';

function AccountCard(p: { account: Account; was: UGX; now: UGX }): JSX.Element {
  return (
    <div class="ow-a-plus-card ow-a-plus-acc">
      <div><Tile what={ACCOUNT_ICON[p.account]} /><span><b>{ACCOUNT_WORD[p.account]}</b>{p.was !== p.now && <s class="mono">{money(p.was)}</s>}</span><strong class="mono">{money(p.now)}</strong></div>
    </div>
  );
}

function View(p: { b: AccountsBooks; from: Account; to: Account }): JSX.Element {
  const { from, to } = p, hand = handOn(p.b, dayOf(now.value)), split = hand.split;
  const kind = KINDS.find((k) => k.from === from && k.to === to), word = kind ? kind.word : `${ACCOUNT_WORD[from]} to ${ACCOUNT_WORD[to]}`;
  const banking = from === 'cash' && to === 'bank', [open] = useState<UGX>(() => (banking ? toBank(split.cash) : 0));
  /** Null: still the amount suggested. */
  const [typed, setTyped] = useState<string | null>(null);
  const amount = typed == null ? open : Number(typed) || 0, [photo, setPhoto] = useState(''), send = useSend('plus:move', JSON.stringify([from, to, amount, photo])), low = amount > split[from];
  const after = { ...split, [from]: split[from] - amount, [to]: split[to] + amount };
  const lock = !amount ? 'Type the amount' : low ? `${ACCOUNT_WORD[from]} has only ${money(split[from])}` : null;

  return (
    <Sheet label={word} failed={send.failed} zero={!amount} class="move" head={<KindHead name={word} sub="Move" icon="move" tone="blue" />} dock={(
      <>
        <DockTotal {...(to === 'bank' && !low ? { lead: <PhotoPick word="Slip photo" value={photo} onChange={setPhoto} /> } : { name: word })} value={amount} type={{ label: 'Amount', value: typed || '', onChange: setTyped }} sub={to === 'bank' && !low ? undefined : amount && !low ? <Flow was={money(split[to])} now={money(after[to])} /> : <span class="mono ow-a-plus-flow">{ACCOUNT_WORD[from]} {money(split[from])}</span>} />
        <Commit send={send} lock={lock} label={word} go={() => send.go('book', ['move', amount, from, to, photo ? { photo } : {}], `${word} · ${money(amount)}`)} />
      </>
    )}>
      {banking && !amount && toBank(split.cash) === 0
        ? <div class="ow-a-plus-card ow-a-plus-none"><Tile what="bank" tone="good" size={44} /><span><b>Cash is banked</b><small class="mono">{money(split.cash)} in Cash</small></span></div>
        : (
          <>
            <AccountCard account={from} was={split[from]} now={low ? split[from] : after[from]} />
            <div class="ow-a-plus-drop"><span><Mark name="arrow-down" size={16} stroke={2.4} /><b class="mono">{money(amount)}</b></span></div>
            <AccountCard account={to} was={split[to]} now={low ? split[to] : after[to]} />
          </>
        )}
    </Sheet>
  );
}

const isAccount = (v: unknown): v is Account => ACCOUNTS.some((a) => a === v);
export function Move(p: { params: Params }): JSX.Element | null {
  const from = isAccount(p.params.from) ? p.params.from : 'cash', to = isAccount(p.params.to) && p.params.to !== from ? p.params.to : from === 'bank' ? 'cash' : 'bank';
  return books.value && <View b={books.value} from={from} to={to} />;
}
