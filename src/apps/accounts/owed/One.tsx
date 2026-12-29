/*
 * One customer (Owed p2): what they owe and since when, their bills, and the four things to do about it. The day is
 * the button (a promise), Send opens WhatsApp with the statement, a bill opens in place and the reason is the button
 * (void, return), and the foot holds Take payment and Ask Ruth. What Ruth answered today is on top.
 *
 * While money of theirs is being checked the balance is not right yet: no promise and no statement until it is.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { waLink } from '../../../core/buyer/rules.ts';
import { daysLate, lastPaid, owerOf, promisesOf, type Ower } from '../../../core/accounts/owed.ts';
import type { AccountsBooks } from '../../../core/accounts/types.ts';
import { HOLD_DAYS } from '../../../core/money.ts';
import { dayLabel, dayOf, weekday } from '../../../core/time.ts';
import type { Customer, Day } from '../../../core/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { SectionHead } from '../../../ui/SectionHead.tsx';
import { cx } from '../../../ui/util.tsx';
import { Tile, Told } from '../parts/glyph.tsx';
import { backTo, nav } from '../shell/nav.ts';
import { books, discard, now, retry, tap, waitingFor } from '../shell/store.ts';
import { BillCard } from './BillCard.tsx';
import { Big, KeptCards, Line, Nothing, Raised, TryAgain, Who } from './kit.tsx';
import { NotSent } from '../parts/say.tsx';
import { statementText } from '../../../core/statement.ts';
import { answersOf, managerOf, nextDays, sellerOf, shortDay, track } from './rules.ts';
import './one.css';
import { pad } from '../parts/when.ts';

/** A cell for each day since the oldest bill, a white line where the hold ends. */
function Track(p: { first: Day; age: number; hold: number }): JSX.Element {
  const t = track(p.age, p.hold), late = p.age > p.hold;
  return (
    <div class="ow-a-owed-track" role="img" aria-label={`Oldest bill ${shortDay(p.first)}, ${p.age} days`}>
      <div>{t.cells.map((c, i) => [i === t.holdAt && <u key="hold" />, <i key={i} class={c} />])}{t.holdAt >= t.cells.length && <u />}</div>
      <p>
        {t.showFirst && <span>{shortDay(p.first)}</span>}
        <span class={cx('hold', !late && 'end')} style={late ? { left: `${Math.max(8, Math.min(92, t.hold))}%` } : undefined}>{`${p.hold} days`}</span>
        {late ? t.showToday && <span class="now end">today</span> : t.showToday && <span class="now mid" style={{ left: `${Math.max(6, t.today)}%` }}>today</span>}
      </p>
    </div>
  );
}

function Stats(p: { b: AccountsBooks; c: Customer; today: Day }): JSX.Element {
  const last = lastPaid(p.c), ps = promisesOf(p.b, p.c, p.today), done = ps.filter((x) => x.state !== 'open').slice(-4), kept = ps.filter((x) => x.state === 'kept').length, open = ps.filter((x) => x.state === 'open').pop();
  return (
    <div class="ow-a-owed-stats">
      <span><small>Last paid</small><b class="mono mint">{last ? fig(last.amount) : '–'}</b></span>
      <span><small>Paid on</small><b class="mono">{last ? dayLabel(last.day) : '–'}</b></span>
      <span><small>Promises</small><b class="p">{done.map((x) => <i key={x.p.id} class={x.state} />)}{done.length ? `${kept} kept` : open ? dayLabel(open.p.on).split(' ').slice(0, 2).join(' ') : '–'}</b></span>
    </div>
  );
}

function PromiseDays(p: { b: AccountsBooks; w: Ower; today: Day; manager: string }): JSX.Element {
  const { w, today } = p, id = w.c.id, waits = waitingFor('promise', (a) => a[0] === id), refused = waits && waits.state === 'refused';
  const made = promisesOf(p.b, w.c, today).filter((x) => x.state === 'open').map((x) => x.p).sort((x, y) => y.id - x.id)[0];
  const on = waits ? String((waits.args as unknown[])[1]) : made ? made.on : '', off = w.checking > 0;
  const pick = (d: Day) => {
    if (waits && !refused) return;
    if (refused && d === on) { void retry(waits.id); return; }
    if (d === on) return;
    if (refused) void discard(waits.id);
    tap('Promise recorded', 'promise', [id, d, null]);
  };
  return (
    <section class="ow-a-owed-card ow-a-owed-prom">
      <div class="ow-a-owed-prom-h"><h2>Promise</h2>
        {off ? <span class="ax-chip warn">Being checked</span> : refused ? <b class="bad">Not saved</b> : waits ? <NotSent /> : <Told who={p.manager} words="Promise recorded" done={!!made && made.madeOn === today} />}
      </div>
      <div class="ow-a-owed-days">
        {nextDays(today).map((d) => (
          <button key={d} type="button" disabled={off} aria-pressed={d === on} aria-label={`Promised ${dayLabel(d)}`} class={cx(d === on && (refused ? 'refused' : waits ? 'waits' : 'on'))} onClick={() => pick(d)}>
            <span>{weekday(d)}</span><b class="mono">{Number(d.slice(8))}</b>
          </button>
        ))}
      </div>
    </section>
  );
}

function Statement(p: { b: AccountsBooks; w: Ower; today: Day }): JSX.Element {
  const { b, w, today } = p, id = w.c.id, waits = waitingFor('billSent', (a) => a[0] === 'statement' && a[1] === id);
  const sent = b.sent.filter((s) => s.kind === 'statement' && s.id === id && dayOf(s.at) === today).sort((x, y) => y.at - x.at)[0];
  const send = () => {
    // Inside the tap, before anything waits, or the phone blocks it.
    window.open(waLink(w.c.phone, statementText(b, w.c, today)), '_blank', 'noopener');
    tap('Statement sent', 'billSent', ['statement', id]);
  };
  const sub = w.undated ? 'Up to today' : `${shortDay(w.bills[0].day)} to today`;
  const s = waits && waits.state === 'refused' ? { lead: <Tile what="warning" tone="bad" size={36} />, sub: 'Not sent', tone: 'bad', right: <TryAgain on={() => { void retry(waits.id); }} /> }
    : waits ? { lead: <Tile what="receipt" size={36} />, sub, tone: '', right: <NotSent /> }
      : sent ? { lead: <Tile what="check" tone="good" size={36} />, sub: 'Statement sent', tone: 'good', right: <span class="ax-chip good"><Icon name="check" size={13} stroke={2.6} />{`Sent ${pad(sent.at)}`}</span> }
        : { lead: <Tile what="receipt" size={36} />, sub, tone: '', right: <button type="button" class="ow-a-owed-pill" disabled={w.checking > 0} onClick={send}><Icon name="send" size={16} />Send</button> };
  return <section class="ow-a-owed-card ow-a-owed-stmt">{s.lead}<span class="ow-a-owed-t"><b>Statement</b><small class={s.tone}>{s.sub}</small></span>{s.right}</section>;
}

export function One(p: { params: Record<string, unknown> }): JSX.Element {
  const b = books.value, id = String(p.params.customer || ''), c = b && b.customers.find((x) => x.id === id);
  const [open, setOpen] = useState<number | null>(p.params.bill == null || p.params.bill === '' ? null : Number(p.params.bill));
  if (!b || !c) return <Raised onBack={nav.back} back={backTo.value} head={<div class="ow-a-owed-who"><span class="ow-a-owed-who-t"><h1>{b ? 'Not on the list' : 'Getting the customer'}</h1></span><button type="button" class="ow-a-owed-round" aria-label="Close" onClick={nav.back}><Icon name="close" size={20} /></button></div>}>{null}</Raised>;
  const t = now.value, today = dayOf(t), hold = b.settings.holdDays || HOLD_DAYS, w = owerOf(b, c, t), late = daysLate(w, hold), manager = managerOf(b), seller = sellerOf(b, c.id);
  const ruth = b.members.find((m) => m.role === 'manager');
  const owes = w.owes > 0 && w.bills.length > 0, asked = b.limitAsks.some((a) => a.customerId === id && a.status === 'sent');
  return (
    <Raised onBack={nav.back} back={backTo.value}
      head={(
        <>
          <Who c={c} age={w.age} hold={hold} sub={seller ? `${seller} sells here` : ''} call onClose={nav.back} />
          <div class="ow-a-owed-sum"><Big v={w.owes} size={32} />{late > 0 && <span class="ow-a-owed-late">{`${late} ${late === 1 ? 'day' : 'days'} late`}</span>}{w.undated && <span class="ow-a-owed-late none">No date</span>}</div>
          {owes && !w.undated && <Track first={w.bills[0].day} age={w.age} hold={hold} />}
          <Stats b={b} c={c} today={today} />
        </>
      )}
      foot={(
        <div class="ow-a-owed-two">
          {owes && <Button kind="white" icon="tray-in" onClick={() => nav.push('owed/take', { customer: id, bill: open })}>Take payment</Button>}
          <button type="button" class={cx('ow-a-owed-ghost', !owes && 'wide')} onClick={() => nav.push('owed/limit', { customer: id })}>{asked ? 'Credit asked' : `Ask ${manager}`}</button>
        </div>
      )}>
      <KeptCards b={b} customerId={id} />
      {answersOf(b, c, t).map((a) => (
        <Line key={a.key} lead={<Avatar initials={ruth ? ruth.initials : 'M'} tint={ruth ? ruth.tint : 'n'} size={40} />} title={a.title}
          sub={a.was != null && a.now != null ? <span class="mono">{`${fig(a.was)} → ${fig(a.now)}`}</span> : a.sub} right={<Tile what={a.icon} tone={a.good ? 'good' : 'plain'} size={36} />} />
      ))}
      {owes ? (
        <>
          <SectionHead title="Bills" meta={String(w.bills.length)} />
          <div class="ow-a-owed-rows">{w.bills.map((x) => <BillCard key={x.id} b={b} bill={x} hold={hold} manager={manager} open={open === x.id} onOpen={() => setOpen(open === x.id ? null : x.id)} />)}</div>
          <PromiseDays b={b} w={w} today={today} manager={manager} />
          <Statement b={b} w={w} today={today} />
        </>
      ) : <Nothing title="All paid" sub="no bills · no promise" />}
    </Raised>
  );
}
