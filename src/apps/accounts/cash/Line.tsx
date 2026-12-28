/*
 * A line of the book, put right (Cash p1, "Correct a line"): it opens in place on the account it is in; another
 * account shows both, before and after; Correct is a tap with Undo for 10 s, and whoever took the money is told.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { BookRowView } from '../../../core/accounts/book.ts';
import type { CorrectIn } from '../../../core/accounts/source.ts';
import { ACCOUNTS, ACCOUNT_WORD, type Account, type AccountsBooks, type Split } from '../../../core/accounts/types.ts';
import { firstWord } from '../../../core/names.ts';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { BookRow } from '../parts/book.tsx';
import { ACCOUNT_ICON, Mark, Told } from '../parts/glyph.tsx';
import { NotSent, useHere } from '../parts/say.tsx';
import { held, retry, tap, waitingFor } from '../shell/store.ts';
import { Pill } from './parts.tsx';
import { paymentOf } from './rules.ts';

function WasNow(p: { was: Split; from: Account; to: Account; amount: number }): JSX.Element {
  const line = (a: Account, v: number) => <span key={a}><i>{ACCOUNT_WORD[a]}</i><s class="mono">{fig(p.was[a])}</s><b class="mono">{fig(p.was[a] + v)}</b></span>;
  return <span class="ow-a-cash-wasnow">{line(p.from, 0 - p.amount)}{line(p.to, p.amount)}</span>;
}

/** `split`: what each account holds, as the hero says. `fixed`: the day is closed, so nothing in it changes. */
export function Line(p: { b: AccountsBooks; row: BookRowView; split: Split; open: boolean; onOpen: (open: boolean) => void; fixed?: boolean }): JSX.Element {
  const { b, row } = p, l = p.fixed ? null : paymentOf(row);
  const [to, setTo] = useState<Account | null>(null);
  /** What was asked of this line, until it is undone: the account it should be in now. */
  const [sent, setSent] = useState<Account | null>(null);
  const [why, setWhy] = useState(''), here = useHere();
  if (!l) return <div class="ow-a-cash-line"><BookRow row={row} members={b.members} me={b.me.id} /></div>;

  const kept = waitingFor('correct', (a) => (a[0] as CorrectIn).paymentId === l.id), keptTo = kept ? (kept.args as [CorrectIn])[0].account || null : null;
  const done = sent != null && l.account === sent;
  // Asked, not waiting its 10 s, not kept for signal, and still where it was: the books said no.
  const refused = (kept && kept.state === 'refused') || (sent != null && !done && !kept && !held.value);
  const waits = !!kept && kept.state !== 'refused', pick = (waits || refused ? keptTo || sent : to) || l.account, same = pick === l.account;
  const by = l.by && l.by !== b.me.id ? b.members.find((m) => m.id === l.by) : null;
  const open = !done && (p.open || waits || !!refused);
  const correct = () => {
    if (refused && kept) { void retry(kept.id); return; }
    setSent(pick);
    p.onOpen(false);
    tap(`Corrected · ${ACCOUNT_WORD[pick]}`, 'correct', [{ paymentId: l.id, orderId: l.orderId, account: pick } satisfies CorrectIn], () => { setSent(null); setTo(null); }, (w) => { setWhy(w); return here.current; });
  };
  return (
    <div class={cx('ow-a-cash-line', open && 'open')}>
      <BookRow row={row} members={b.members} me={b.me.id} open={open || undefined} onTap={() => { setSent(null); setTo(null); p.onOpen(done || !p.open); }} />
      {done && by && <Told who={firstWord(by.name)} words="Corrected" done />}
      {open && (
        <>
          <div role="radiogroup" aria-label="The account it is in" class="ow-a-cash-seg">
            {ACCOUNTS.map((a) => <button key={a} type="button" role="radio" aria-checked={a === pick} disabled={waits} class={cx(a === pick && 'on')} onClick={() => { setSent(null); setTo(a); }}><Mark name={ACCOUNT_ICON[a]} size={17} />{ACCOUNT_WORD[a]}</button>)}
          </div>
          <div class="ow-a-cash-fix">
            {refused ? <span class="ow-a-cash-no"><b>Not corrected</b><small class="mono">{(kept && kept.reason) || why || `Still in ${ACCOUNT_WORD[l.account]}`}</small></span>
              : same ? <span class="ax-chip ow-a-cash-in"><Mark name={ACCOUNT_ICON[l.account]} size={13} />In {ACCOUNT_WORD[l.account]}</span>
                : <WasNow was={p.split} from={l.account} to={pick} amount={l.amount} />}
            {waits ? <NotSent />
              : <Pill off={same} icon={refused ? 'retry' : undefined} on={correct}>{refused ? 'Try again' : 'Correct'}</Pill>}
          </div>
        </>
      )}
    </div>
  );
}
