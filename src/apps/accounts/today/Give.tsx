/*
 * The Buyer asks for cash, opened from its row or its push (11:30): the sum asked and Cash are picked, so it is one
 * tap; another amount or account is here. Not spent, so a tap with Undo and not a slide: it goes to "With Denis".
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { handOn, heldBy } from '../../../core/accounts/hand.ts';
import { ACCOUNTS, ACCOUNT_WORD, type Account, type AccountsBooks, type TripCash } from '../../../core/accounts/types.ts';
import { dayOf, whenShort } from '../../../core/time.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Button } from '../../../ui/Button.tsx';
import { fig } from '../../../ui/Money.tsx';
import { CountField } from '../parts/count.tsx';
import { Told } from '../parts/glyph.tsx';
import { ThenNow } from '../parts/hand.tsx';
import { AccountPicker } from '../parts/plus.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, now, retry, tap, waitingFor } from '../shell/store.ts';
import { Say } from '../parts/say.tsx';
import { Frame, None, Pill } from './parts.tsx';
import { byRole, firstOf, memberOf } from './rules.ts';

export function GiveSheet(p: { params: Params }): JSX.Element | null {
  const b = books.value;
  if (!b) return null;
  const t = b.trips.find((x) => x.id === p.params.trip && x.givenAt == null && !x.withdrawn);
  return t ? <Give b={b} t={t} /> : <Frame title="Give cash"><None icon="wallet" title={`${firstOf(byRole(b, 'buyer'), 'The Buyer')} asks for no cash`} /></Frame>;
}

function Give(p: { b: AccountsBooks; t: TripCash }): JSX.Element {
  const { b, t } = p, h = handOn(b, dayOf(now.value)), who = memberOf(b, t.who), name = firstOf(who, 'The Buyer');
  /** What this person already has out, not everyone's (ACC-003). */
  const has = heldBy(h.trips).find((x) => x.who === t.who)?.given || 0;
  const [typed, setTyped] = useState<string | null>(null);
  const [acc, setAcc] = useState<Account>(h.split.cash >= t.asked ? 'cash' : ACCOUNTS.find((a) => h.split[a] >= t.asked) || 'cash');
  const amount = typed != null ? Number(typed) || 0 : t.asked, have = h.split[acc], low = amount > have, kept = waitingFor('giveCash', (a) => a[0] === t.id);
  const lead = (size: number) => (who ? <Avatar initials={who.initials} tint={who.tint} size={size} font={size < 30 ? 12 : undefined} /> : null);
  const frame = { title: `${name} asks for cash`, sub: `Trip · asked ${whenShort(t.askedAt, now.value)}`, lead: lead(44) };
  if (kept) {
    return kept.state === 'refused'
      ? <Frame {...frame} dock={<Button kind="white" onClick={() => { void retry(kept.id); }}>Try again</Button>}><Say bad title="Not given. Cash did not change" sub={kept.reason} /></Frame>
      : <Frame {...frame}><Say title="Not sent yet" sub="Kept on this phone" /></Frame>;
  }
  // Back on Today first: a tap keeps its Undo only on the screen it was made on (shell/store.ts).
  const give = () => { nav.home(); tap(`Gave · ${fig(amount)}`, 'giveCash', [t.id, amount, acc]); };
  return (
    <Frame {...frame} dock={(
      <>
        <CountField label="Give" value={amount} hot={typed != null} type={typed != null ? { label: 'Cash to give', value: typed, onChange: setTyped, auto: true } : undefined}>
          {typed == null ? <Pill tone="ghost" icon="pen" on={() => setTyped('')}>Differs</Pill> : <span class="ow-a-today-gap type">{`Asked ${fig(t.asked)}`}</span>}
        </CountField>
        <AccountPicker value={acc} onChange={setAcc} was={h.split} after={amount ? (a) => h.split[a] - amount : undefined} />
        <Told who={name} words={amount ? `Gave ${fig(amount)}` : 'Gave'} navy />
        <Button kind="white" state={!amount || low ? 'disabled' : 'idle'} onClick={give}>{!amount ? 'Type it' : low ? `Only ${fig(have)} in ${ACCOUNT_WORD[acc]}` : 'Give cash'}</Button>
      </>
    )}>
      {!low && amount > 0 && <div class="ow-a-today-pair"><ThenNow account={acc} was={have} now={have - amount} /><ThenNow label={`With ${name}`} lead={lead(24)} was={has} now={has + amount} /></div>}
    </Frame>
  );
}
