/*
 * The Needs-you rows (Today p1, p2; states 1). Two shapes: `Job` (a face, who sent it, before → after, who hears, the
 * pill beside it) and `Ask` (a figure at the right, its evidence and its pill under it).
 */
import type { ComponentChildren, JSX } from 'preact';
import { useState } from 'preact/hooks';
import { handOn } from '../../../core/accounts/hand.ts';
import { agentCash, toSend, tripBack, type Need } from '../../../core/accounts/needs.ts';
import { billFrom } from '../../../core/accounts/pay.ts';
import { billName } from '../../../core/accounts/owed.ts';
import type { AccountsBooks } from '../../../core/accounts/types.ts';
import { firstWord, orderNo } from '../../../core/names.ts';
import type { Kept } from '../../../core/outbox.ts';
import { askedAmount, billAsked, fixKind, openQuestion, whyWord } from '../../../core/accounts/question.ts';
import { dayLabel, dayOf, whenShort } from '../../../core/time.ts';
import type { Tint } from '../../../core/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { fig } from '../../../ui/Money.tsx';
import { Mark, Tile, Told } from '../parts/glyph.tsx';
import { nav } from '../shell/nav.ts';
import { discard, retry, tap } from '../shell/store.ts';
import { go, keptFor, sendNow } from './actions.ts';
import { NotSent } from '../parts/say.tsx';
import { CallPill, Pill } from './parts.tsx';
import { byRole, customerOf, firstOf, jobOf, memberOf, refundTold, sellerOf } from './rules.ts';

export interface RowProps { b: AccountsBooks; n: Need; now: number }
type P = { initials: string; tint: Tint } | null;
const Face = (p: { who: P; or?: string }): JSX.Element => (p.who ? <Avatar initials={p.who.initials} tint={p.who.tint} size={40} font={14} /> : <Tile letters={p.or || '–'} />);

interface JobProps {
  lead: JSX.Element;
  title: ComponentChildren;
  amount?: number;
  /** Whose, then before → after. */
  by?: string;
  change: ComponentChildren;
  told?: JSX.Element | null;
  acts: ComponentChildren;
  kept: Kept | null;
  foot?: JSX.Element | null;
}

/** The row, and what its write is doing: kept here (Undo), on its way, or refused (Try again). */
function JobRow(p: JobProps): JSX.Element {
  const k = p.kept, no = k && k.state === 'refused', waits = k && k.state === 'kept', busy = k && k.state === 'sending';
  const by = p.by ? `${p.by} · ` : '';
  return (
    <section class="ow-a-today-card">
      <div class="ow-a-today-job">
        {no ? <Tile what="warning" tone="bad" /> : waits ? <Tile what="offline" tone="warn" /> : p.lead}
        <div class="ow-a-today-t">
          <span class="t"><b>{p.title}</b>{p.amount ? <strong class="mono">{fig(p.amount)}</strong> : null}</span>
          <span class="c">{by}{no ? <b class="bad">Not saved</b> : p.change}</span>
          {no ? <span class="c"><b>Nothing changed</b></span> : waits ? <NotSent /> : busy ? <span class="c">Sending</span> : p.told}
        </div>
        {no ? <Pill tight on={() => { void retry(k.id); }}>Try again</Pill> : waits ? <Pill tone="line" icon="revert" tight on={() => { void discard(k.id); }}>Undo</Pill> : busy ? <Pill busy /> : <div class="ow-a-today-acts">{p.acts}</div>}
      </div>
      {!k && p.foot}
    </section>
  );
}

/** 'match' and 'ask': a payment being checked. */
export function CheckRow(p: RowProps): JSX.Element {
  const { b, n, now } = p, [picked, setPicked] = useState<number | null>(null);
  const j = jobOf(b, n, now, picked), who = firstOf(j.by), pick = j.picks.length > 0 && picked == null, { act, no } = j;
  return (
    <JobRow lead={<Face who={j.by} or={j.letters} />} title={j.name} amount={j.amount} by={who} kept={keptFor(b, n)}
      change={pick ? 'Which bill?' : <>{j.struck ? <s>{j.was}</s> : j.was}{j.to && <>{' → '}<b>{j.to}</b></>}</>}
      told={who && !pick && act && !('go' in act) ? <Told who={who} words={j.hears} /> : null}
      acts={pick ? <Pill tight off>Matches</Pill> : <>{act && <Pill tight on={() => go(act)}>{act.word}</Pill>}{no && <Pill tone="soft" tight on={() => go(no)}>{no.word}</Pill>}</>}
      foot={j.picks.length ? (
        <div class="ow-a-today-picks" role="group" aria-label="Which bill?">
          {j.picks.map((x) => <button key={x.id} type="button" aria-pressed={picked === x.id} onClick={() => setPicked(picked === x.id ? null : x.id)}><b>{billName(x)}</b><span class="mono">{fig(x.left)}</span></button>)}
        </div>
      ) : null} />
  );
}

/** Bills and statements, one queue: the next to go is on the card, the ones after it are faces. */
export function SendRow(p: { b: AccountsBooks; now: number }): JSX.Element | null {
  const { b, now } = p, all = toSend(b, now), s = all[0];
  if (!s) return null;
  const c = customerOf(b, s.customerId), bill = s.kind === 'bill', ruth = byRole(b, 'manager');
  const seller = firstOf(bill ? memberOf(b, b.orders.find((o) => o.id === s.orderId)?.placedBy) : sellerOf(b, s.customerId));
  const rest = all.slice(1, 4).map((x) => customerOf(b, x.customerId)?.initials || '–');
  return (
    <JobRow lead={bill && ruth ? <Face who={ruth} /> : <Tile what="send" tone="blue" />} by={bill ? firstOf(ruth) : undefined}
      title={<>{'To send · '}<span class="mono">{all.length}</span>{rest.length > 0 && <span class="ow-a-today-next" aria-hidden="true">{rest.map((x, i) => <i key={i}>{x}</i>)}</span>}</>}
      change={<>{`${bill ? 'Bill' : 'Statement'}, ${c ? firstWord(c.name) : 'Walk-in'} `}<b class="mono">{fig(s.amount)}</b></>}
      told={seller ? <Told who={seller} words={bill ? 'Bill sent' : 'Statement sent'} eye={!bill} /> : null}
      kept={keptFor(b, { kind: 'send', id: `${s.kind}:${s.id}`, at: s.at, amount: s.amount, customerId: s.customerId, by: null })}
      acts={<Pill label={`Send ${c ? c.name : ''}`} on={() => sendNow(b, s, now)}>Send</Pill>} />
  );
}

interface AskProps { lead: JSX.Element; title: string; sub: string; amount?: number; picture?: JSX.Element; told?: JSX.Element | null; act: JSX.Element; kept?: Kept | null; open?: () => void }
function AskRow(p: AskProps): JSX.Element {
  const k = p.kept || null;
  const head = <>{p.lead}<span class="ow-a-today-t"><b>{p.title}</b><small class="mono">{p.sub}</small></span>{p.amount != null && <strong class="mono">{fig(p.amount)}</strong>}</>;
  return (
    <section class="ow-a-today-card ask">
      {p.open && !k ? <button type="button" class="ow-a-today-line" aria-label={`Open ${p.title}`} onClick={p.open}>{head}</button> : <div class="ow-a-today-line">{head}</div>}
      {p.picture}
      <div class="ow-a-today-foot">
        {!k ? <>{p.told}<span class="sp" />{p.act}</>
          : k.state === 'refused' ? <><span class="ow-a-today-no">Not saved</span><span class="sp" /><Pill on={() => { void retry(k.id); }}>Try again</Pill></>
            : <>{k.state === 'sending' ? <span class="ow-a-today-no wait">Sending</span> : <NotSent />}</>}
      </div>
    </section>
  );
}

const Split2 = (p: { a: number; b: number }): JSX.Element => <span aria-hidden="true" class="ow-a-today-bar">{p.a > 0 && <i style={{ flexGrow: p.a }} />}{p.b > 0 && <i class="on" style={{ flexGrow: p.b }} />}</span>;

/** A supplier's "Not right" (docs/canvas/supplier-shop-side): Correct opens the bill; what can't be put right here is left, or they are called. */
function SupplierRow(p: RowProps): JSX.Element | null {
  const { b, n, now } = p, q = openQuestion(b, n.id), s = q && b.suppliers.find((x) => x.id === q.supplierId);
  if (!q) return null;
  const x = billAsked(b, q), name = s ? firstWord(s.name) : 'A supplier', can = fixKind(b, q) != null, order = x && x.orderId;
  return (
    <JobRow lead={<Avatar initials={s ? s.initials : '?'} tint="n" size={40} font={14} />} title={name} amount={askedAmount(b, q)} kept={keptFor(b, n)} change={<>{`${q.label} · `}<b>{whyWord(q)}</b></>}
      told={<>{order != null && <span class="c">Follows order <b class="mono">{orderNo(order)}</b></span>}<span class="ax-told"><Mark name="mobile" size={13} />{'Their app · '}<span class="mono">{whenShort(q.at, now)}</span></span></>}
      acts={<>
        {can ? <Pill tight label={`Correct ${name}, ${q.label}`} on={() => nav.push('bills/supplier', { id: q.supplierId, question: q.id })}>Correct</Pill> : <CallPill name={s ? s.name : name} phone={s ? s.phone : ''} />}
        <Pill tone="soft" tight label={`Leave it, ${name}, ${q.label}`} on={() => tap('Kept as it was', 'keepQuestion', [q.id])}>Leave it</Pill>
      </>} />
  );
}

/** Everything that opens its own page, or a sheet to count or give. */
export function NeedRow(p: RowProps): JSX.Element | null {
  const { b, n, now } = p, kept = keptFor(b, n), who = memberOf(b, n.by), name = firstOf(who, 'The Buyer');
  switch (n.kind) {
    case 'match': case 'ask': return <CheckRow {...p} />;
    case 'supplier': return <SupplierRow {...p} />;
    case 'day':
      return <JobRow lead={<Tile what="book" tone="warn" />} title={dayLabel(n.id)} change={<b class="warn">Not closed</b>} kept={null} acts={<Pill on={() => nav.push('cash/close', { day: n.id })}>Count</Pill>} />;
    case 'cashAsk': {
      const have = handOn(b, dayOf(now)).split.cash, enough = have >= n.amount, open = () => nav.push('today/give', { trip: n.id });
      return (
        <AskRow lead={<Face who={who} />} title={`${name} asks for cash`} sub={`Cash ${fig(have)}`} amount={n.amount} kept={kept} open={open}
          picture={<Split2 a={Math.max(0, have - n.amount)} b={n.amount} />} told={<Told who={name} words="Gave" />}
          act={<Pill on={() => (enough ? tap(`Gave · ${fig(n.amount)}`, 'giveCash', [n.id, n.amount, 'cash']) : open())}>Give cash</Pill>} />
      );
    }
    case 'cashBack': {
      const t = b.trips.find((x) => x.id === n.id);
      if (!t) return null;
      const x = tripBack(t);
      // Line-up Ac-4: cash given and no stop paid from it yet is still with the Buyer; "is back" was not true.
      const unused = !t.stops.length;
      return (
        <AskRow lead={<Face who={who} />} title={x.over ? `${name} paid over` : unused ? `With ${name}` : `${name} is back`} sub={x.paid ? `${fig(t.given)} − ${fig(x.paid)}` : unused ? 'Trip not started' : 'Not used'} amount={x.over || x.back} kept={kept}
          picture={<Split2 a={Math.min(x.paid, t.given)} b={x.over || x.back} />} told={<Told who={name} words={x.over ? `Paid back ${fig(x.over)}` : 'Counted'} />}
          act={<Pill on={() => nav.push('today/trip', { trip: t.id })}>{unused ? 'Take back' : x.over ? 'Pay back' : 'Count'}</Pill>} />
      );
    }
    case 'refund': {
      const r = b.refunds.find((x) => x.id === n.id), ruth = firstOf(byRole(b, 'manager'), 'Voided'), c = customerOf(b, n.customerId);
      if (!r) return null;
      const no = r.orderId == null ? '' : ` ${orderNo(r.orderId)}`;
      return (
        <AskRow lead={<Tile what="undo" tone="warn" />} title={`Refund · ${c ? firstWord(c.name) : 'Walk-in'}`} sub={r.why === 'credit note' ? `Credit note${no}` : `${ruth} ${r.why}${no}`} amount={r.amount} kept={kept}
          told={<Told who={refundTold(b, r.orderId)} words="Refund given" />} act={<Pill on={() => nav.push('today/refund', { id: r.id })}>Give refund</Pill>} />
      );
    }
    case 'agentCash': {
      const a = b.agents.find((x) => x.id === n.id), x = agentCash(b).find((y) => y.agentId === n.id), nm = firstOf(a || null, 'The agent');
      if (!x) return null;
      return (
        <AskRow lead={<Face who={a || null} />} title={`${nm} brings cash`} sub={x.orderIds.map(orderNo).join(' · ')} amount={x.amount} kept={kept}
          told={<Told who={nm} words={x.orderIds.length === 1 ? `Paid · ${orderNo(x.orderIds[0])}` : 'Paid'} />} act={<Pill on={() => nav.push('today/trip', { agent: n.id })}>Count</Pill>} />
      );
    }
    case 'record': {
      const d = b.deliveries.find((x) => x.id === n.id), s = d && b.suppliers.find((x) => x.id === d.supplierId), l = d && d.lines[0];
      if (!d || !s) return null;
      const buyer = firstOf(byRole(b, 'buyer')), total = billFrom(b, d.id, dayOf(now))?.total, paper = d.lines.length === 1 && !d.lines[0].productId && !l?.unit;
      return (
        <JobRow lead={<Face who={who} or={s.initials} />} title={d.owesUs ? `Supplier ${firstWord(s.name)} owes us` : `${firstWord(s.name)} · bill`} amount={total || undefined} kept={null}
          change={<><b>{!l ? '' : paper ? l.name : `${l.name} · ${l.qty} ${l.unit}${l.unit && l.qty !== 1 ? 's' : ''}${d.lines.length > 1 ? ` + ${d.lines.length - 1}` : ''}`}</b>{` · ${dayLabel(dayOf(d.at))}`}</>}
          told={buyer ? <Told who={buyer} words="Bill recorded" /> : null}
          acts={<Pill on={() => nav.push('bills/supplier', { id: s.id, delivery: d.id })}>{d.owesUs ? 'Take it off' : 'Record'}</Pill>} />
      );
    }
    default: return null;
  }
}

/** "To pay today", late in amber: Bills holds it, so it is not counted. */
export function PayRow(p: { total: number; late: number }): JSX.Element {
  return (
    <button type="button" class="ow-a-today-card fold pay" onClick={() => nav.tab('bills')}>
      <span class="ow-a-today-t"><b>To pay today</b>{p.late > 0 && <small class="mono warn">{`Late ${fig(p.late)}`}</small>}</span><strong class="mono">{fig(p.total)}</strong><Mark name="chevron-right" size={16} />
    </button>
  );
}
