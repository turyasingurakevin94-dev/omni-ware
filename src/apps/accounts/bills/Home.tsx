/*
 * Bills (Bills p1, 09:40; p4, after paying, 10:20): everything to pay by the end of the month, what is due by today
 * ticked already with one slide under it, then what was paid, and what falls due later in two folds.
 */
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { dueStrip, toPay } from '../../../core/accounts/pay.ts';
import { ACCOUNT_WORD, type AccountsBooks } from '../../../core/accounts/types.ts';
import { thisMonth, wageMonth } from '../../../core/accounts/wages.ts';
import { firstWord } from '../../../core/names.ts';
import { clock, dayLabel, dayOf } from '../../../core/time.ts';
import { fig } from '../../../ui/Money.tsx';
import { ACCOUNT_ICON, Mark, Told, type MarkName } from '../parts/glyph.tsx';
import { AccountLine } from '../parts/hand.tsx';
import { DueStrip } from '../parts/owe.tsx';
import { quietPlus } from '../shell/App.tsx';
import { Loading } from '../shell/Gate.tsx';
import { isSheet, nav } from '../shell/nav.ts';
import { books, kept, now } from '../shell/store.ts';
import { Clear, NewBill, Rows } from './parts.tsx';
import { clearPay, FailedPay, KeptPay, PayDock, PayRow } from './pay.tsx';
import { dayNo, daySpan, lastPaid, onPhone, shortDay, type Paid } from './rules.ts';

function Half(p: { icon: MarkName; title: string; when: string; value: number; on: () => void }): JSX.Element {
  return (
    <button type="button" class="ow-a-bills-half" onClick={p.on}>
      <span><span><Mark name={p.icon} size={16} /><b>{p.title}</b>{p.when && <small class="mono">{p.when}</small>}</span><strong class="mono">{fig(p.value)}</strong></span>
      <Mark name="chevron-right" size={18} />
    </button>
  );
}

function PaidCard(p: { paid: Paid }): JSX.Element {
  const x = p.paid;
  return (
    <section class="ow-a-bills-card" aria-label={`Paid ${fig(x.total)}`}>
      <div class="ow-a-bills-paid"><b>Paid</b><span class="mono">{clock(x.at)}</span><strong class="mono">{fig(x.total)}</strong></div>
      {x.rows.map((r) => (
        <div key={r.key} class="ow-a-bills-done">
          <i><Mark name="check" size={16} stroke={3} /></i>
          <span class="ow-a-bills-lt"><b>{r.name}</b><small class="mono">{r.what}</small></span>
          <span class="ow-a-bills-lv"><b class="mono">{fig(r.amount)}</b>
            {r.hears === 'push' ? <Told who={firstWord(r.name)} words="Bonus paid" done /> : r.hears === 'app' ? <Told who="Their app" words="Paid" eye done />
              : <small class="ow-a-bills-acct"><Mark name={ACCOUNT_ICON[r.account]} size={14} />{ACCOUNT_WORD[r.account]}</small>}
          </span>
        </div>
      ))}
      <div class="ow-a-bills-then">{x.accounts.map((a) => <AccountLine key={a.account} account={a.account} was={a.was} now={a.now} paper />)}</div>
    </section>
  );
}

function Page(p: { b: AccountsBooks }): JSX.Element {
  const { b } = p, today = dayOf(now.value), t = toPay(b, today), paid = lastPaid(b, today);
  const open = t.due.filter((x) => !onPhone(kept.value, x)), wm = wageMonth(b, thisMonth(today), 0);
  const slide = open.length > 0;
  useEffect(() => { quietPlus.value = slide; return () => { quietPlus.value = false; }; }, [slide]);
  useEffect(() => { if (!isSheet.peek()) clearPay(); }, []);
  const next = t.next && <>Next · {dayLabel(t.next.day)} · <span class="mono">{fig(t.next.total)}</span></>;
  return (
    <main class={'ow-a-bills' + (slide ? ' dock' : '')}>
      <header class="ow-a-bills-hero">
        <h1>Bills</h1>
        <div class="ow-a-bills-sum"><span class="ow-a-bills-over">To pay by {shortDay(t.until)}</span><strong class="mono">{fig(t.total)}</strong></div>
        <DueStrip cuts={dueStrip(t)} inHand={t.inHand} short={t.short} />
      </header>
      <div class={'ow-a-bills-body' + (t.due.length ? '' : ' calm')}>
        {t.due.length > 0 && (
          <>
            <div class="ow-a-bills-h"><h2>Due today</h2><NewBill /></div>
            <FailedPay />
            <Rows>{t.due.map((x) => <PayRow key={x.key} item={x} />)}</Rows>
          </>
        )}
        <KeptPay shown={open.length < t.due.length} />
        {paid && <PaidCard paid={paid} />}
        {!t.due.length && !paid && <Clear icon="check" title="Nothing to pay today" sub={t.next ? `Next: ${dayLabel(t.next.day)} · ${fig(t.next.total)}` : undefined} />}
        {!t.due.length && <div class="ow-a-bills-h next"><span>{paid && next}</span><NewBill /></div>}
        <div class="ow-a-bills-halves">
          {t.later.length > 0 && <Half icon="calendar" title={`Later · ${t.later.length}`} when={daySpan(t.later)} value={t.later.reduce((s, x) => s + x.amount, 0)} on={() => nav.push('bills/later')} />}
          <Half icon="customers" title="Wages" when={wm.due ? (wm.paid ? 'Paid' : dayNo(wm.due)) : ''} value={wm.paid ? wm.total : wm.left} on={() => nav.push('bills/wages')} />
        </div>
      </div>
      {slide && <PayDock b={b} items={open} />}
    </main>
  );
}

export function Bills(): JSX.Element {
  const b = books.value;
  return b ? <Page b={b} /> : <Loading />;
}
