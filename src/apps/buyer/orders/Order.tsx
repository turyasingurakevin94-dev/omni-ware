/*
 * 'orders/order' (id) · One order (docs/canvas/buyer/Orders.dc.html phone 2;
 * Buyer round 1 boards R1CostPrice and R1WhoSees): a full sheet with the
 * client, where it came from in Sales, what the client pays and what it costs
 * us (BUY-02: two figures, labelled; the Buyer never changes Client pays);
 * then each line with its supplier, its state word and what the salesperson
 * sees of it ("{Seller} sees: {word}", BUY-04); the Ruth fold under a line
 * whose new cost is over the selling price, the Price coming fold under a line
 * with no selling price (BUY-08); an order on hold says so first (BUY-05). A
 * Not found line opens the Not found sheet. Ruth's answer to a cancel (B-5, R2Answers): Cancelled · Ruth
 * (each line Stopped, "Not on To ask", "Not on the trip"), or Kept · Ruth (back at its stage).
 */
import type { JSX } from 'preact';
import { firstWord, initials, orderNo, unitsOf } from '../../../core/names.ts';
import type { Member } from '../../../core/types.ts';
import { FullSheet, TitleHead } from '../../../ui/FullSheet.tsx';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { Notice } from '../../../ui/Notice.tsx';
import { barW } from '../../../ui/util.tsx';
import type { LineState } from '../../../core/buyer/types.ts';
import { seesWord } from '../replies/rules.ts';
import type { Params } from '../shell/nav.ts';
import { nav, stack } from '../shell/nav.ts';

/** Back names the screen under this one (BUY-12): "Back to Replies" when opened from Replies. */
const BACK: Record<string, string> = { today: 'Today', orders: 'Checking', replies: 'Replies', trip: 'the trip', suppliers: 'Suppliers' };
const backTo = (): string => { const s = stack.value, under = s.length > 1 ? s[s.length - 2].id.split('/')[0] : 'orders'; return `Back to ${BACK[under] || 'Checking'}`; };
import { books, flush, kept, now, online } from '../shell/store.ts';
import { openNotFound } from './NotFound.tsx';
import { FromChip, Initials, Pause, Sees, SeesCard, StateWord, Strip } from './parts.tsx';
import { answerOf, byRole, hm, HOLD_INK, holdOf, INK, lineSees, orderView, PILL, priceComing, type CancelAnswer, type LineView } from './rules.ts';

const TILE: Partial<Record<LineState, IconName>> = {
  found: 'check', in: 'check', notfound: 'close', priceup: 'warning', asked: 'clock', toask: 'send', nosupplier: 'search', newprice: 'tag',
  clientwaits: 'hourglass', removed: 'trash', ontrip: 'truck', short: 'warning',
};

/** "2 prices coming". */
const comingWord = (n: number): string => `${n} ${n === 1 ? 'price' : 'prices'} coming`;

function LineRow(p: { x: LineView; onNotFound: () => void; stopped?: boolean }): JSX.Element {
  const { x } = p, l = x.line, [bg, ink] = PILL[p.stopped ? 'removed' : x.state];
  // BUY-13: the old cost is a grey "was" word, never struck.
  const was = l.priceWas != null && l.priceWas !== l.cost ? ` · was ${fig(l.priceWas)}` : '';
  const body = (
    <>
      <span aria-hidden="true" class="tile" style={{ background: bg, color: ink }}><Icon name={p.stopped ? 'close' : TILE[x.state] || 'clock'} size={20} stroke={2.2} /></span>
      <span class="t">
        <span class="n">{l.name}</span>
        <span class="mono q">{l.cost > 0 ? <>{`${l.qty} ${unitsOf(l.qty, l.unit)} × ${fig(l.cost)}${was}`}<br />{`= ${fig(x.total)}${p.stopped ? ' · Cancelled' : ''}`}</> : `${l.qty} ${unitsOf(l.qty, l.unit)} · no cost yet${p.stopped ? ' · Cancelled' : ''}`}</span>
        {x.supplier && <span class="s">{x.supplier.name}</span>}
      </span>
      {p.stopped ? <StateWord state="removed" word="Stopped" /> : <StateWord state={x.state} at={x.state === 'removed' ? null : x.at} />}
    </>
  );
  return !p.stopped && (x.state === 'notfound' || x.state === 'nosupplier')
    ? <button type="button" class="ow-b-orders-line tap" aria-label={`${l.name}: ${x.state === 'notfound' ? 'not found' : 'needs a supplier'}. Choose what to do`} onClick={p.onNotFound}>{body}</button>
    : <div class="ow-b-orders-line">{body}</div>;
}

/** Ruth decides: the new cost over the selling price, as a picture (was · sells · cost). */
function RuthFold(p: { x: LineView; who: { name: string; initials: string } }): JSX.Element {
  const l = p.x.line, was = l.priceWas ?? l.cost;
  const scale = Math.max(was, l.sell, l.cost) / 0.9;
  const pct = (v: number) => (v / scale) * 100;
  return (
    <div class="ow-b-orders-ruthfold">
      <div class="h">
        <span aria-hidden="true" class="av">{p.who.initials}</span>
        <span class="t"><span>{`${firstWord(p.who.name)} decides`}</span><span>{l.name}</span></span>
        <span class="bell" title={`${firstWord(p.who.name)} sees it`} aria-label={`${firstWord(p.who.name)} sees it`}><Icon name="bell" size={16} stroke={2} /></span>
      </div>
      <div class="pic" role="img" aria-label={`Cost ${fig(l.cost)} is above the selling price ${fig(l.sell)}`}>
        <div class="bar">
          <span class="was" style={{ width: barW(pct(was)) }} />
          <span class="cost" style={{ width: barW(pct(l.cost)) }} />
          <span class="sell" style={{ left: barW(pct(l.sell)) }} />
        </div>
        <div class="k">
          <span>was <span class="mono">{fig(was)}</span></span>
          <span>sells <span class="mono">{fig(l.sell)}</span></span>
          <span class="bad">cost <span class="mono">{fig(l.cost)}</span></span>
        </div>
      </div>
    </div>
  );
}

/** Price coming (BUY-08): with no cost yet the shop's markup may price it (0198); with one, it is the Manager's to price. */
function ComingFold(p: { who: Member | null; cost: number }): JSX.Element {
  const name = p.who ? firstWord(p.who.name) : 'The Manager';
  return (
    <div class="ow-b-orders-coming">
      {p.who && p.cost > 0 && <span aria-hidden="true" class="av">{p.who.initials}</span>}
      <span>{p.cost > 0 ? `Price coming · ${name} prices it` : 'Price coming'}</span>
    </div>
  );
}

/** Ruth's answer to the cancel (B-5): Cancelled · Ruth (rose) or Kept · Ruth (mint), and when. */
function Said(p: { a: CancelAnswer; who: Member | null; now: number }): JSX.Element {
  return (
    <div class={'ow-b-orders-said ' + (p.a.word === 'Cancelled' ? 'bad' : 'good')} role="status">
      {p.who && <span aria-hidden="true" class="av">{p.who.initials}</span>}
      <span class="t">{`${p.a.word} · ${p.who ? firstWord(p.who.name) : 'the Manager'}`}</span>
      <span class="mono">{hm(p.a.at)}</span>
    </div>
  );
}

export function OrderScreen({ params }: { params: Params }): JSX.Element {
  const b = books.value, id = Number(params.id);
  const o = b ? b.orders.find((x) => x.id === id) : null;
  if (!b || !o) {
    return (
      <FullSheet onBack={() => nav.back()} backLabel="Back" head={<TitleHead small title={b ? 'Not found' : '…'} onClose={() => nav.back()} />}>
        <span class="ow-b-orders-gone">{b ? `${orderNo(id)} is not in Checking any more` : ''}</span>
      </FullSheet>
    );
  }
  const v = orderView(o, b, now.value);
  const ruth = byRole(b, 'manager'), ruthName = ruth ? firstWord(ruth.name) : 'the Manager';
  const seller = v.seller ? firstWord(v.seller.name) : 'Sales';
  const hold = holdOf(o), said = answerOf(o), stopped = !!o.cancelled;
  const sees = seesWord(b, o);
  const off = !online.value || kept.value.length > 0;
  const head = (
    <TitleHead small class="ow-b-orders-ohead" lead={<Initials name={o.client} ini={initials(o.client)} size={44} />}
      title={o.client} sub={<FromChip who={v.seller} no={o.id} navy />} onClose={() => nav.back()}>
      <div class={stopped ? 'fig stopped' : 'fig'}>
        <span class="pays">
          <span class="cap">{stopped ? 'Client pays · Cancelled' : 'Client pays'}</span>
          {v.pays > 0 || !v.coming ? <span><span class="mono big">{fig(v.pays)}</span><span class="mono ugx">UGX</span></span> : null}
          {v.coming > 0 && <span class="coming">{v.pays > 0 ? `+ ${comingWord(v.coming)}` : comingWord(v.coming)}</span>}
        </span>
        <span class="cost"><span class="cap">Cost</span><span class="mono">{fig(v.cost)}</span></span>
      </div>
      <Strip navy gap={4} states={v.live.map((x) => (stopped ? 'removed' : x.state))} />
    </TitleHead>
  );
  return (
    <FullSheet onBack={() => nav.back()} backLabel={backTo()} head={head} pad="14px 16px 24px" gap={8}>
      {off && <Notice kind="offline" action={kept.value.length ? { label: 'Try again', on: () => { void flush(); } } : undefined}>Offline · it sends when back</Notice>}
      <div class="ow-b-orders-lh"><span>Lines</span><span class="mono">{v.live.length}</span></div>
      {hold && (
        <div class="ow-b-orders-holdbar" role="status">
          {ruth && <span aria-hidden="true" class="av">{ruth.initials}</span>}
          <span class="t">{`${hold.word} · ${hold.why} · ${ruthName} decides`}</span>
          <span aria-hidden="true" class="ic"><Pause size={16} /></span>
        </div>
      )}
      {said && <Said a={said} who={(said.by ? b.team.find((m) => m.id === said.by) : null) || ruth} now={now.value} />}
      {v.lines.map((x) => (
        <div key={x.line.key} class={'ow-b-orders-lwrap' + (x.state === 'removed' ? ' off' : '')}>
          <LineRow x={x} stopped={stopped && x.state !== 'removed'} onNotFound={() => openNotFound(o.id, x.line.key)} />
          {!stopped && x.state === 'priceup' && ruth && <RuthFold x={x} who={ruth} />}
          {!stopped && x.state !== 'removed' && priceComing(x.line) && <ComingFold who={ruth} cost={x.line.cost} />}
          <div class="ow-b-orders-lfoot">
            <Sees who={seller} ink={stopped ? 'var(--bad)' : hold ? HOLD_INK : INK[x.state]}>{lineSees(o, x.state)}</Sees>
          </div>
        </div>
      ))}
      {stopped
        ? <div class="ow-b-orders-off"><span><Icon name="message" size={16} stroke={2} />Not on To ask</span><span><Icon name="truck" size={16} stroke={2} />Not on the trip</span></div>
        : <SeesCard who={v.seller} word={sees.word} />}
    </FullSheet>
  );
}
