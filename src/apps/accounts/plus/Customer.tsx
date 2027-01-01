/*
 * A customer pays, from the + (Plus p2): who owes, the oldest bill first. A tap on one takes their oldest bill and
 * opens its bills; another bill or another amount is one more tap. Mobile asks its transaction ID, used once.
 * Find looks through every customer: one who owes nothing leaves a Deposit.
 */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { lastWay, refUsed } from '../../../core/accounts/book.ts';
import { handOn } from '../../../core/accounts/hand.ts';
import { ageTone, billName, needsRef, overOf, owedTotal, owerOf, owers, takePlan, type Ower } from '../../../core/accounts/owed.ts';
import type { Account, AccountsBooks } from '../../../core/accounts/types.ts';
import { money } from '../../../core/money.ts';
import type { OpenBill } from '../../../core/owing.ts';
import { dayOf } from '../../../core/time.ts';
import { fig } from '../../../ui/Money.tsx';
import { Search } from '../../../ui/Search.tsx';
import { cx } from '../../../ui/util.tsx';
import { Mark, Tile, Told } from '../parts/glyph.tsx';
import { AgeRing, AgeWord } from '../parts/owe.tsx';
import { AccountPicker, DockTotal } from '../parts/plus.tsx';
import type { Params } from '../shell/nav.ts';
import { books, now } from '../shell/store.ts';
import { takerOf } from './rules.ts';
import { Commit, Flow, KindHead, Seg, Sheet, useSend } from './Sheet.tsx';
import { pad } from '../parts/when.ts';

/** What is being paid: one bill, or an amount typed (it goes on the oldest first). */
interface Pick { customer: string; bill: number | null }
/** Their oldest bill that nobody is checking; when all are, the oldest. */
const oldest = (w: Ower): number | null => { const x = w.bills.find((y) => !y.checked) || w.bills[0]; return x ? x.id : null; };

function Payer(p: { w: Ower; hold: number; pick: Pick | null; onPick: (x: Pick) => void }): JSX.Element {
  const { w } = p, on = !!p.pick && p.pick.customer === w.c.id, choose = (bill: number | null) => p.onPick({ customer: w.c.id, bill });
  // The dock grows as they are picked: theirs stays in sight above it.
  const row = useRef<HTMLDivElement>(null), bill = on && p.pick ? p.pick.bill : undefined;
  useEffect(() => { if (on) requestAnimationFrame(() => { if (row.current) row.current.scrollIntoView({ block: 'nearest' }); }); }, [on, bill]);
  const chip = (x: OpenBill) => (
    <button key={x.id} type="button" aria-pressed={!!p.pick && p.pick.bill === x.id} class={cx('ow-a-plus-bill', ageTone(x.age, p.hold))} onClick={() => choose(x.id)}>
      <b class="mono">{money(x.left)}</b><small>{billName(x)}</small>
    </button>
  );
  return (
    <div ref={row} class="ow-a-plus-payer">
      <button type="button" aria-expanded={on} class="ow-a-plus-who" onClick={() => { if (!on) choose(oldest(w)); }}>
        <AgeRing letters={w.c.initials} age={w.age} hold={p.hold} />
        <span><b>{w.c.name}</b>{w.owes > 0 ? <AgeWord age={w.age} hold={p.hold} /> : <small>Owes nothing</small>}</span>
        <strong class="mono">{money(w.owes)}</strong>
      </button>
      {on && w.bills.length > 0 && (
        <div class="ow-a-plus-bills">
          <div style={{ gridTemplateColumns: `repeat(${Math.min(2, w.bills.length)}, minmax(0, 1fr))` }}>{w.bills.map(chip)}</div>
          <button type="button" aria-label={`${w.c.name}, another amount`} aria-pressed={!!p.pick && p.pick.bill == null} class="ow-a-plus-other" onClick={() => choose(null)}><Mark name="pen" size={18} /></button>
        </div>
      )}
    </div>
  );
}

function View(p: { b: AccountsBooks; params: Params }): JSX.Element {
  const { b } = p, t = now.value, list = owers(b, t), split = handOn(b, dayOf(t)).split, hold = b.settings.holdDays;
  const weigh = (id: string): Ower | null => { const c = b.customers.find((x) => x.id === id); return c ? list.find((w) => w.c.id === id) || owerOf(b, c, t) : null; };
  const [pick, setPick] = useState<Pick | null>(() => {
    const w = p.params.customer ? weigh(String(p.params.customer)) : null, asked = Number(p.params.bill);
    return w ? { customer: w.c.id, bill: p.params.bill != null && w.bills.some((x) => x.id === asked) ? asked : oldest(w) } : null;
  });
  const [way, setWay] = useState<Account | null>(null), [typed, setTyped] = useState(''), [ref, setRef] = useState(''), [how, setHow] = useState<'change' | 'deposit' | null>(null);
  const [find, setFind] = useState<string | null>(null);

  const w = pick ? weigh(pick.customer) : null, bill = w && pick ? w.bills.find((x) => x.id === pick.bill) || null : null;
  const account = way || (w ? lastWay(b, w.c.id) : 'cash'), amount = bill ? bill.left : w ? Number(typed) || 0 : 0;
  const plan = w ? takePlan(w, amount, bill ? [bill.id] : null) : null, over = overOf(w ? w.owes : 0, plan ? plan.over : 0, how), lands = amount - (over.how === 'change' && plan ? plan.over : 0);
  const id = account === 'momo' ? ref.trim() : '', used = id ? refUsed(b, account, id) : null;
  const send = useSend('plus:take', JSON.stringify([pick, amount, account, id, over.how]));
  const lock = !w ? 'Who paid?' : !amount ? 'Type the amount' : used ? 'Another transaction ID' : over.ask && !over.how ? 'Deposit or change?' : needsRef(account) && !id ? 'Type the ID first' : null;
  const taker = w ? takerOf(b, w.c.id, bill ? bill.orderId : null) : '';
  const choose = (x: Pick) => { if (!pick || pick.customer !== x.customer) { setWay(null); setRef(''); } setTyped(''); setHow(null); setPick(x); };
  const q = (find || '').trim().toLowerCase(), digits = q.replace(/\D/g, '');
  const found = find == null ? list : b.customers.filter((c) => !c.qa && (!q || c.name.toLowerCase().includes(q) || (digits.length > 2 && c.phone.replace(/\D/g, '').includes(digits)))).map((c) => weigh(c.id) as Ower);
  // One found by name who is not in the list of who owes stays on it once picked.
  const rows = find == null && w && !list.some((x) => x.c.id === w.c.id) ? [w, ...list] : found;
  const go = () => send.go('takePayment', [{ customerId: (w as Ower).c.id, orderId: null, amount, account, ref: id, picks: bill ? [bill.id] : null, over: over.how }], `Paid · ${money(lands)}`);

  return (
    <Sheet label="Customer pays" zero={!amount} class="cust"
      failed={used ? { title: 'Already in', sub: `${used.who}, ${pad(used.at)}` } : send.failed}
      head={find == null
        ? <KindHead name="Customer" sub={list.length ? `${list.length} owe ${money(owedTotal(list))}` : 'In'} mono={list.length > 0} icon="customers" tone="good" right={<button type="button" aria-label="Find another customer" class="ow-a-plus-round" onClick={() => setFind('')}><Mark name="search" size={20} /></button>} />
        : <div class="ow-a-plus-head"><button type="button" aria-label="Back to who owes" class="ow-a-plus-round" onClick={() => setFind(null)}><Mark name="back" size={20} /></button><Search placeholder="Name or phone" label="Find a customer" value={find} onInput={setFind} autoFocus class="ow-a-plus-find" /></div>}
      dock={(
        <>
          <DockTotal name={w ? w.c.name : 'Customer'} value={amount ? fig(amount, false, true) : 0} tone={amount ? 'mint' : undefined} type={w && !bill ? { label: 'Amount', value: typed, auto: true, onChange: (v) => { setTyped(v); setHow(null); } } : undefined}
            sub={w && plan ? w.owes > 0 ? !amount ? <span class="mono ow-a-plus-flow">Owes {money(plan.before)}</span> : <Flow was={money(plan.before)} now={money(plan.after)} /> : 'Deposit' : undefined} />
          {over.ask && <Seg navy label="What is over" value={how} onChange={setHow} items={[{ id: 'deposit' as const, word: 'Deposit' }, { id: 'change' as const, word: 'Change given' }]} />}
          <AccountPicker value={account} onChange={setWay} was={split} after={amount ? (a) => split[a] + lands : undefined} />
          {w && account === 'momo' && (
            <label class={cx('ow-a-plus-id', used && 'bad')}><span>Transaction ID</span><input class="mono" inputMode="numeric" autoComplete="off" maxLength={40} value={ref} onInput={(e) => setRef((e.target as HTMLInputElement).value)} /></label>
          )}
          {w && taker && <Told who={taker} words="Paid" navy />}
          <Commit send={send} lock={lock} label={`Take ${money(lands)}`} go={go} />
        </>
      )}>
      {rows.length > 0 && <div class="ow-a-plus-card ow-a-plus-rows">{rows.map((x) => <Payer key={x.c.id} w={x} hold={hold} pick={pick} onPick={(y) => { choose(y); setFind(null); }} />)}</div>}
      {rows.length === 0 && find == null && (
        <div class="ow-a-plus-card ow-a-plus-none"><Tile what="customers" tone="good" size={44} /><span><b>Nobody owes us</b></span><button type="button" class="ow-a-plus-line" onClick={() => setFind('')}><Mark name="search" size={16} />Find</button></div>
      )}
      {rows.length === 0 && find != null && <div class="ow-a-plus-card ow-a-plus-none"><Tile what="search" size={44} /><span><b>No customer by that name</b></span></div>}
    </Sheet>
  );
}

export function Customer(p: { params: Params }): JSX.Element | null {
  return books.value && <View b={books.value} params={p.params} />;
}
