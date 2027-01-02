/*
 * D-18 Return asked (DecideOrders p3): the reason quote; each line coming back with a stepper and
 * its credit (5 × 11,250 = −56,250); on a bill on credit, the credit charge on them too (Kevin, 24 Dec
 * 2026: Credit charge 2% −4,250, so 216,750 in all); Back on the shelf · Off what they owe, and Change (back or
 * damaged; cash back only when money was paid on it); what the customer owes before and after.
 * Slide Credit note raised · 56,250 (creditNote) · Kept as sold (a tap).
 */
import { unitA } from '../../../../core/names.ts';
import { money } from '../../../../core/money.ts';
import { CREDIT_CHARGE } from '../../../../core/money.ts';
import { firstIn, returnMoney, returnSplit } from '../../../../core/manager/decide-orders.ts';
import { AFTER_WORDS } from '../../../../core/manager/words.ts';
import type { ReturnAsk } from '../../../../core/manager/types.ts';
import { ANSWER } from '../../../../core/manager/words.ts';
import { Stepper } from '../../../../ui/Stepper.tsx';
import type { Kind } from '../kit.ts';
import { OwesBar } from './after.tsx';
import { Photo } from './Photo.tsx';

export const kind: Kind<ReturnAsk> = (c) => {
  const o = c.b.orders.find((x) => x.id === c.a.orderId)!;
  const cust = c.b.customers.find((x) => x.id === o.customerId) || null;
  const qtys = c.a.lines.map((l) => c.pick<number>(`qty:${l.idx}:${l.qty}`, l.qty));
  const lines = c.a.lines.map((l, i) => ({ idx: l.idx, qty: qtys[i][0] }));
  const [back, setBack] = c.pick<boolean>(`back:${!!c.a.damaged}`, !c.a.damaged);
  const [cashPicked, setCash] = c.pick<boolean>('cash', false);
  // A walk-in has no account to keep a deposit on: what they paid goes back in cash, or it would be lost to them (LINEUP G8-1).
  const cashBack = cust ? cashPicked : o.paid > 0;
  const { charge, amount } = returnSplit(o, lines);
  const owes = cust ? cust.owes : 0;
  // Delivered and not billed yet: the bill is made first, in the same yes, so what is left of it is owed (LINEUP Ma-27).
  const m = returnMoney(owes + (o.invoiced ? 0 : Math.max(0, o.total - o.paid)), amount, o, cashBack);
  // More credit than they owe: the rest is kept as a deposit, never "owes −47,700" (LINEUP E-4-2; the push says the same).
  const kept = Math.max(0, -m.owesAfter);
  // Each question is its own pair: where the goods go, and where the money goes. One "Change" walked all four unseen (G8-2).
  const pair = (label: string, on: boolean, yes: string, no: string, set: (v: boolean) => void) => (
    <div class="mg-segs" role="radiogroup" aria-label={label}>
      <button type="button" role="radio" aria-checked={on} onClick={() => set(true)}>{yes}</button>
      <button type="button" role="radio" aria-checked={!on} onClick={() => set(false)}>{no}</button>
    </div>
  );
  const label = `${ANSWER.creditNote} · ${money(amount)}`;
  const acc = firstIn(c.b, 'accounts');
  // A note that only names the goods ("Garden hose ×1") says what the card under it says.
  const said = (c.a.note || '').split(/,\s*/).filter((x) => x && !/ ×\s*\d+$/.test(x)).join(', ');
  return {
    evidence: (
      <>
        {(c.a.reason || said) && <div class="mg-quote">{[c.a.reason, said].filter(Boolean).join(' · ')}</div>}
        {c.a.photo && <Photo wide path={c.a.photo} says="The yard's photo of what came back" />}
        <div class="mg-card">
          {c.a.lines.map((l, i) => {
            const ln = o.lines[l.idx], [q, setQ] = qtys[i];
            return (
              <div key={l.idx} class="mg-af-line-wrap">
                <div class="mg-card-h"><b class="mg-af-name">{ln.name}</b><span class="mg-mono mg-soft">{`${money(ln.price || 0)} a ${unitA(ln.unit)}`}</span></div>
                <div class="mg-af-step">
                  <Stepper value={q} unit="" min={1} max={ln.qty} what={ln.name} onChange={setQ} />
                  <span class="mg-af-credit">
                    <span class="mg-mono mg-soft">{`${q} × ${money(ln.price || 0)}`}</span>
                    <b>{`−${money(Math.round(q * (ln.price || 0)))}`}</b>
                  </span>
                </div>
              </div>
            );
          })}
          {charge > 0 && (
            <div class="mg-af-row">
              <span>{`${CREDIT_CHARGE} ${o.creditPct}%`}</span>
              <span class="mg-mono">{`−${money(charge)}`}</span>
            </div>
          )}
          {pair('The goods', back, AFTER_WORDS.backOnShelf, AFTER_WORDS.damaged, setBack)}
          {cust && m.over > 0 && pair('The money', !cashBack, m.owesAfter < 0 || cashBack ? `${ANSWER.deposit} ${money(m.over)}` : AFTER_WORDS.offOwes, `${AFTER_WORDS.cashBack} ${money(m.over)}`, (v) => setCash(!v))}
          {!cust && m.cash > 0 && <div class="mg-af-row"><span>{acc ? `${AFTER_WORDS.cashBack} · ${acc.name.split(' ')[0]} gives it` : AFTER_WORDS.cashBack}</span><b class="mg-mono">{money(m.cash)}</b></div>}
        </div>
        {cust && <OwesBar who={`${cust.name} owes`} was={Math.max(0, owes)} now={Math.max(0, m.owesAfter)} under={kept > 0 ? `Deposit held · ${money(kept)}` : undefined} />}
      </>
    ),
    dock: {
      told: [c.asker ? c.asker.id : o.sellerId || '', acc ? acc.id : ''],
      word: ANSWER.creditNote,
      primary: { slide: { label, on: () => c.slide(label, 'creditNote', [c.a.askId, o.id, lines.map((l) => ({ ...l, back })), cashBack]) } },
      secondary: { label: ANSWER.keptSold, on: () => c.tap(ANSWER.keptSold, 'keepSold', [c.a.askId]) },
    },
  };
};
