/*
 * Ask Ruth for a limit (Owed p4): what they would owe with the order that waits, beside the limit now and the one
 * asked, all to one scale. The middle limit and their days are picked already, and a reason unless they are late (then it is
 * Esther's to say, ACC-015); the button is the ask,
 * with Undo. Asked once: until Ruth answers, the page shows what was asked and the button waits.
 */
import { useWaits } from '../../../core/fresh.ts';
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { daysLate, LIMIT_DAYS, limitPlan, owerOf, type LimitPlan } from '../../../core/accounts/owed.ts';
import { HOLD_DAYS } from '../../../core/money.ts';
import { orderNo } from '../../../core/names.ts';
import type { UGX } from '../../../core/types.ts';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Told } from '../parts/glyph.tsx';
import { backTo, nav } from '../shell/nav.ts';
import { books, now, tap, waitingFor } from '../shell/store.ts';
import { Big, KeptCards, Raised, Seg, Who } from './kit.tsx';
import { managerOf } from './rules.ts';
import './limit.css';

const WHY = ['Pays every 2 weeks', 'Big order'];
const TALL = 156;

/** Would owe, the limit now, the limit asked: three columns to one scale; none so low its figure is cut. */
function Columns(p: { plan: LimitPlan; asked: UGX | null }): JSX.Element {
  const { owes, order, would, limit } = p.plan, top = Math.max(would, limit, p.asked || 0, 1);
  const h = (v: UGX, least: number) => `${Math.max(least, Math.round((v / top) * TALL))}px`;
  const room = (l: UGX) => (l >= would ? `${fig(l - would)} left` : `${fig(would - l)} over`);
  return (
    <div class="ow-a-owed-cols">
      <span><em class="w">{order ? `With ${orderNo(order.id)}` : 'Owes'}</em>
        <span class="would">{order && order.amount > 0 && <span class="more" style={{ height: h(order.amount, 28) }}><b class="mono">{fig(order.amount)}</b></span>}
          <span class="owes" style={{ height: h(owes, 44) }}>{order && <small>Owes</small>}<b class="mono">{fig(owes)}</b></span></span></span>
      <span><em>Limit now</em><span class="col" style={{ height: h(limit, 54) }}><b class="mono">{fig(limit)}</b><small class={limit < would ? 'amber' : ''}>{room(limit)}</small></span></span>
      <span><em class="m">Asked</em>{p.asked != null && <span class="col asked" style={{ height: h(p.asked, 54) }}><b class="mono">{fig(p.asked)}</b><small>{room(p.asked)}</small></span>}</span>
    </div>
  );
}

export function Limit(p: { params: Record<string, unknown> }): JSX.Element {
  const b = books.value, id = String(p.params.customer || ''), c = b && b.customers.find((x) => x.id === id);
  const [limit, setLimit] = useState<UGX | null | undefined>(undefined), [days, setDays] = useState<number | null>(null), [why, setWhy] = useState<string | null>(null);
  // While the ask waits this page reads again sooner, so the answer shows here by itself.
  useWaits(!!b && b.limitAsks.some((a) => a.customerId === id && a.status === 'sent'));
  if (!b || !c) return <Raised onBack={nav.back} back={backTo.value} head={null}>{null}</Raised>;
  const plan = limitPlan(b, c, now.value), hold = b.settings.holdDays || HOLD_DAYS, manager = managerOf(b), who = owerOf(b, c, now.value), usual = daysLate(who, hold) > 0 ? null : WHY[0];
  const sent = b.limitAsks.find((a) => a.customerId === id && a.status === 'sent'), waits = waitingFor('askLimit', (a) => a[0] === id), w = waits && (waits.args as [string, number, number, string]);
  const off = !!sent || !!waits, asked = sent ? sent.amount : w ? w[1] : limit === undefined ? plan.picked : limit;
  const term = sent ? sent.days : w ? w[2] : days || (LIMIT_DAYS.includes(c.termsDays || 0) ? (c.termsDays as number) : 14), reason = sent ? sent.why : w ? w[3] : why || usual;
  const choices = asked != null && !plan.choices.includes(asked) ? [asked, ...plan.choices.filter((x) => x !== asked)].slice(0, 3).sort((x, y) => x - y) : plan.choices;
  return (
    <Raised flush onBack={nav.back} back={backTo.value}
      head={(
        <>
          <Who c={c} age={who.age} hold={hold} sub={`Ask ${manager}`} onClose={nav.back} />
          <div class="ow-a-owed-over"><small>{plan.order ? 'Would owe' : 'Owes'}</small><Big v={plan.would} size={34} /></div>
          <Columns plan={plan} asked={asked} />
        </>
      )}
      foot={(
        <>
          <Told who={manager} words="Credit asked" navy done={!!sent} />
          {off ? <button type="button" disabled class="ow-a-owed-wait"><Icon name={sent ? 'check' : 'offline'} size={18} />{sent ? 'Credit asked' : 'Not sent yet'}</button>
            : asked == null || asked === plan.limit ? <button type="button" disabled class="ow-a-owed-wait">{asked == null ? 'Pick a limit' : 'That is the limit now'}</button>
              : !reason ? <button type="button" disabled class="ow-a-owed-wait">Pick why</button>
              : <Button kind="white" class="ow-a-owed-ask" onClick={() => tap('Credit asked', 'askLimit', [id, asked, term, reason])}>{`Ask ${manager} · ${fig(asked)} · ${term} days`}</Button>}
        </>
      )}>
      {waits && <KeptCards b={b} customerId={id} />}
      <Seg label="Limit" off={off} items={choices.map((v) => ({ v, word: fig(v) }))} value={asked} onChange={(v) => setLimit(v === asked ? null : v)} />
      <Seg label="Days to pay" off={off} items={LIMIT_DAYS.map((v) => ({ v, word: `${v} days` }))} value={term} onChange={setDays} />
      <Seg label="Why" off={off} items={WHY.map((v) => ({ v, word: v }))} value={reason} onChange={setWhy} />
    </Raised>
  );
}
