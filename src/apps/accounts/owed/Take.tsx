/*
 * Take payment (Owed p3). It opens on the oldest bill and the way they last paid, so the shortest is one slide. A
 * bill is a tap (one tick; the last row is all of them), another amount is the pencil, typed with the phone's own keyboard, and goes on the
 * oldest bill first. Mobile needs the transaction ID, used once (a bank slip may have none); money over is
 * a Deposit or Change given, as on the +. The slide books it with one key: refused,
 * everything stays and it says Try again; no signal, it is kept on this phone and sent once.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { alreadyIn, lastWay, refUsed } from '../../../core/accounts/book.ts';
import { ageTone, ageWord, billName, needsRef, overOf, owerOf, takePlan } from '../../../core/accounts/owed.ts';
import type { TakeIn } from '../../../core/accounts/source.ts';
import { ACCOUNTS, ACCOUNT_WORD, type Account } from '../../../core/accounts/types.ts';
import { HOLD_DAYS } from '../../../core/money.ts';
import { firstWord } from '../../../core/names.ts';
import type { UGX } from '../../../core/types.ts';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { type SlideProps } from '../../../ui/Slide.tsx';
import { MoneySlide } from '../parts/moneySlide.tsx';
import { TypeOver } from '../../../ui/TypeOver.tsx';
import { toast } from '../../../ui/toast.tsx';
import { cx } from '../../../ui/util.tsx';
import { ACCOUNT_ICON, Mark, Told } from '../parts/glyph.tsx';
import { Say } from '../parts/say.tsx';
import { backTo, nav } from '../shell/nav.ts';
import { books, now, slideNow } from '../shell/store.ts';
import { Big, hint, Nothing, Raised, WasNow, Who } from './kit.tsx';
import { sellerOf } from './rules.ts';
import './take.css';

const ALL = 'all';

function Choice(p: { name: string; age?: number; hold: number; left: UGX; on: boolean; onTap: () => void }): JSX.Element {
  return (
    <button type="button" role="radio" aria-checked={p.on} class={cx('ow-a-owed-pick', p.on && 'on')} onClick={p.onTap}>
      <i>{p.on && <Icon name="check" size={16} stroke={3} />}</i>
      <span class="ow-a-owed-t"><b>{p.name}</b>{p.age != null && <small class={cx('ax-age', ageTone(p.age, p.hold))}>{ageWord(p.age)}</small>}</span>
      {p.on ? <WasNow was={p.left} now={0} /> : <b class="ow-a-owed-v mono">{fig(p.left)}</b>}
    </button>
  );
}

export function Take(p: { params: Record<string, unknown> }): JSX.Element {
  const b = books.value, id = String(p.params.customer || ''), c = b && b.customers.find((x) => x.id === id), asked = p.params.bill;
  const [pick, setPick] = useState<number | typeof ALL | null>(asked == null || asked === '' ? null : Number(asked));
  /** Digits typed; null: the bills say how much. */
  const [typed, setTyped] = useState<string | null>(null);
  const [way, setWay] = useState<Account | null>(null), [ref, setRef] = useState(''), [how, setHow] = useState<'change' | 'deposit' | null>(null);
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState<string | null>(null);
  if (!b || !c) return <Raised onBack={nav.back} back={backTo.value} head={null}>{null}</Raised>;

  const hold = b.settings.holdDays || HOLD_DAYS, w = owerOf(b, c, now.value);
  if (!busy && !(w.owes > 0 && w.bills.length)) return <Raised onBack={nav.back} back={backTo.value} head={<Who c={c} age={0} hold={hold} sub="Take payment" onClose={nav.back} />}><Nothing title="All paid" /></Raised>;

  const account = way || lastWay(b, id), all = pick === ALL, bill = all ? null : w.bills.find((x) => x.id === pick) || w.bills[0];
  const amount = typed != null ? Number(typed || 0) : bill ? bill.left : w.bills.reduce((s, x) => s + x.left, 0);
  const picks = typed != null || !bill ? null : [bill.id], plan = takePlan(w, amount, picks), pays = plan.before - plan.after;
  const used = account === 'cash' ? null : refUsed(b, account, ref), needsId = needsRef(account) && !ref.trim();
  const over = overOf(w.owes, plan.over, how), lands = amount - (over.how === 'change' ? plan.over : 0);
  const seller = sellerOf(b, id, plan.bills.filter((x) => x.pays > 0 && x.bill.orderId != null).map((x) => x.bill.orderId as number));
  const change = <A extends unknown[]>(f: (...a: A) => void) => (...a: A) => { if (busy) return; setFailed(null); f(...a); };

  const send = async () => {
    const said = `${fig(lands)} · ${ACCOUNT_WORD[account]}`, take: TakeIn = { customerId: id, orderId: null, amount, account, ref: account === 'cash' ? '' : ref.trim(), picks, over: over.how };
    setBusy(true); setFailed(null);
    try {
      const r = await slideNow('take:' + id, 'takePayment', take);
      if (r.kept) toast.show(`${fig(amount)} · kept on this phone`, { kind: 'warn' });
      else toast.show(`Paid · ${said}`, { sub: seller ? `${seller} · Paid` : `${firstWord(c.name)} owes ${fig(plan.after)}` });
      nav.back();
    } catch (e) { setBusy(false); setFailed(String((e as Error).message || 'Nothing moved')); }
  };
  const block = !amount ? 'Type the amount' : over.ask && !over.how ? 'Deposit or change?' : used ? 'Another transaction ID' : needsId ? 'Type the ID first' : null;
  const slide: SlideProps = { label: block || (failed ? 'Try again' : `Take ${fig(amount)}`), state: busy ? 'sending' : block ? 'blocked' : 'ready', onCommit: send, onHint: hint, sendWord: 'Sending' };
  const left = plan.before > 0 ? Math.round((plan.after / plan.before) * 100) : 0;

  return (
    <Raised onBack={nav.back} back={backTo.value}
      head={(
        <>
          <Who c={c} age={w.age} hold={hold} sub="Take payment" onClose={nav.back} />
          <div class="ow-a-owed-sum"><Big v={amount} size={38} />
            <button type="button" class="ow-a-owed-round" aria-label={typed == null ? 'Type another amount' : 'Pick a bill'} onClick={change(() => setTyped(typed == null ? '' : null))}><Icon name={typed == null ? 'pen' : 'receipt'} size={20} /></button>
          </div>
        </>
      )}
      foot={(
        <>
          {failed && !busy && <Say bad title="Not saved" sub={failed === 'Not saved' ? `${fig(amount)} · ${ACCOUNT_WORD[account]} is kept here` : failed} />}
          {seller && !block && <Told who={seller} words="Paid" navy />}
          <MoneySlide {...slide} />
        </>
      )}>
      {typed == null ? (
        <div role="radiogroup" aria-label="Which bill" class="ow-a-owed-rows">
          {w.bills.map((x) => <Choice key={x.id} name={billName(x)} age={x.age} hold={hold} left={x.left} on={x === bill} onTap={change(() => setPick(x.id))} />)}
          {w.bills.length > 1 && <Choice name={`All ${w.bills.length}`} hold={hold} left={w.owes} on={all} onTap={change(() => setPick(ALL))} />}
        </div>
      ) : (
        <div class="ow-a-owed-field on ow-typeon"><span><small>Amount</small><b class="mono big" aria-live="polite">{fig(amount)}<i aria-hidden="true" class="ow-type-caret" /></b></span><TypeOver label="Amount" value={typed} auto disabled={busy} onChange={change(setTyped)} /></div>
      )}
      {typed == null ? (
        <div class="ow-a-owed-card ow-a-owed-after">
          <span><small>Owes</small><WasNow was={plan.before} now={plan.after} big /></span>
          <span aria-hidden="true" class="ow-a-owed-after-b"><i style={{ flexGrow: plan.after }} /><i class="pays" style={{ flexGrow: pays }} /></span>
          <span><small>{`Left ${left}%`}</small><small class="good">{`Pays ${100 - left}%`}</small></span>
        </div>
      ) : <div class="ow-a-owed-owes"><small>Owes</small>{pays > 0 ? <WasNow was={plan.before} now={plan.after} /> : <b class="mono">{fig(plan.before)}</b>}</div>}
      {over.ask && (
        <div role="radiogroup" aria-label={`${fig(plan.over)} over`} class="ow-a-owed-ways two">
          <button type="button" role="radio" aria-checked={how === 'deposit'} onClick={change(() => setHow('deposit'))}><small class="mono">{fig(plan.over)}</small>Deposit</button>
          <button type="button" role="radio" aria-checked={how === 'change'} onClick={change(() => setHow('change'))}><small class="mono">{fig(plan.over)}</small>Change given</button>
        </div>
      )}
      <div role="radiogroup" aria-label="How they paid" class="ow-a-owed-ways">
        {ACCOUNTS.map((a) => <button key={a} type="button" role="radio" aria-checked={a === account} onClick={change(() => setWay(a))}><Mark name={ACCOUNT_ICON[a]} size={18} />{ACCOUNT_WORD[a]}</button>)}
      </div>
      {account !== 'cash' && (
        <label class={cx('ow-a-owed-field', used && 'bad')}>
          <span><small>Transaction ID</small><input class="mono" value={ref} maxLength={40} autocomplete="off" autocapitalize="characters" spellcheck={false} inputMode={account === 'momo' ? 'numeric' : 'text'}
            onInput={(e) => { const v = (e.target as HTMLInputElement).value; change(() => setRef(v))(); }} /></span>
          {used ? <span class="ow-a-owed-used">{alreadyIn(used)}</span> : !!ref.trim() && <span aria-hidden="true" class="ow-a-owed-tick"><Icon name="check" size={15} stroke={3} /></span>}
        </label>
      )}
    </Raised>
  );
}
