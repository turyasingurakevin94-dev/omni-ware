/* A loan that comes in (Plus, "Loan opens"): the last lender and terms, the amount, the slide. The pen changes them. */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { handOn } from '../../../core/accounts/hand.ts';
import type { Account, AccountsBooks } from '../../../core/accounts/types.ts';
import { money } from '../../../core/money.ts';
import { dayOf } from '../../../core/time.ts';
import { fig } from '../../../ui/Money.tsx';
import { Mark, Tile } from '../parts/glyph.tsx';
import { AccountPicker, DockTotal } from '../parts/plus.tsx';
import { books, now } from '../shell/store.ts';
import { lastLoan } from './rules.ts';
import { Commit, KindHead, Sheet, useSend } from './Sheet.tsx';

const num = (v: string): number => Number(v.replace(/[^\d.]/g, '')) || 0;

function View(p: { b: AccountsBooks }): JSX.Element {
  const split = handOn(p.b, dayOf(now.value)).split, [last] = useState(() => lastLoan(p.b));
  const [lender, setLender] = useState(last ? last.lender : ''), [months, setMonths] = useState(String(last ? last.months : 12)), [rate, setRate] = useState(last ? String(last.rate) : '');
  const [edit, setEdit] = useState(!last), [typed, setTyped] = useState(''), [account, setAccount] = useState<Account>('bank');
  const who = lender.trim(), m = Math.round(num(months)), r = num(rate), amount = Number(typed) || 0, send = useSend('plus:loan', JSON.stringify([who, m, r, amount, account]));
  const lock = !who ? 'Who lent it?' : !m ? 'How many months?' : !amount ? 'Type the amount' : null;
  return (
    <Sheet label="Loan" failed={send.failed} zero={!amount} class="loan" head={<KindHead name="Loan" sub="In" icon="coins" tone="good" />} dock={(
      <>
        <DockTotal name="Loan" value={amount ? fig(amount, false, true) : 0} tone={amount ? 'mint' : undefined} type={{ label: 'Amount', value: typed, onChange: setTyped }} />
        <AccountPicker value={account} onChange={setAccount} was={split} after={amount ? (a) => split[a] + amount : undefined} />
        <Commit send={send} lock={lock} label={`Take ${money(amount)}`} go={() => send.go('book', ['loan_in', amount, account, null, { category: 'Loan Received', lender: who, months: m, rate: r }], `Loan · ${money(amount)}`)} />
      </>
    )}>
      {edit
        ? (
          <>
            <label class="ow-a-plus-field"><small>Lender</small><input value={lender} maxLength={80} placeholder="Who lent it?" onInput={(e) => setLender((e.target as HTMLInputElement).value)} /></label>
            <div class="ow-a-plus-two">
              <label class="ow-a-plus-field"><small>Months</small><input class="mono" inputMode="numeric" maxLength={3} value={months} onInput={(e) => setMonths((e.target as HTMLInputElement).value)} /></label>
              <label class="ow-a-plus-field"><small>% a year</small><input class="mono" inputMode="decimal" maxLength={5} placeholder="0" value={rate} onInput={(e) => setRate((e.target as HTMLInputElement).value)} /></label>
            </div>
          </>
        )
        : (
          <div class="ow-a-plus-card ow-a-plus-lender">
            <Tile what="bank" /><span><b>{who}</b><small class="mono">{m} months · {r}% a year</small></span>
            <button type="button" aria-label="Change the loan" class="ow-a-plus-round tile" onClick={() => setEdit(true)}><Mark name="pen" size={20} /></button>
          </div>
        )}
    </Sheet>
  );
}

export const Loan = (): JSX.Element | null => books.value && <View b={books.value} />;
