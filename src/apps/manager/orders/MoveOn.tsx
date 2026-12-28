/*
 * Move it on yourself (Added3 p3, D-31), on one order (`orders/order`): who holds it ("Ssali drives it ·
 * On the road · not marked delivered"), Yourself with the stage hop, "Bills itself 24 h after delivery"
 * before Delivered, and one navy "Move it on · Delivered"; "Brian sees: Delivered". A tap, held 10 s
 * with Undo (`moveOn`). The Checking gate waits on a supplier: the button is off with its reason
 * ("Waits on Ndeeba's yes"). The gate keeps it anyway (the race): "Kept in Checking", Nudge Denis · Close.
 */
import type { JSX } from 'preact';
import { isDataError } from '../../../core/datasource.ts';
import { gateWaits, holder, movable, nextStage, notMarked } from '../../../core/manager/jobs.ts';
import type { ManagerBooks, MOrder } from '../../../core/manager/types.ts';
import { hm, JOB, STAGE } from '../../../core/manager/words.ts';
import { firstWord, orderNo } from '../../../core/names.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { nav } from '../shell/nav.ts';
import { H2, Spinner, Told } from './Bits.tsx';
import { Strip } from './Strip.tsx';
import { useInPlace } from './useAnswer.ts';
import './moveon.css';

function Hop(p: { from: string; to: string }): JSX.Element {
  return <span class="mg-mv-hop">{p.from}<Icon name="chevron-right" size={13} stroke={2.4} /><b>{p.to}</b></span>;
}

export function MoveOn(p: { o: MOrder; b: ManagerBooks }): JSX.Element | null {
  const { o, b } = p;
  const spot = useInPlace(true);
  const to = nextStage(o);
  if (!to || (!movable(b, o) && spot.st === 'idle')) return null;
  const seller = b.team.find((x) => x.id === o.sellerId) || null;
  const who = holder(b, o), gate = gateWaits(o), me = b.me;
  const done = `${orderNo(o.id)} · ${STAGE[to]}`;
  const kept = spot.st === 'error' && isDataError(spot.why) && spot.why.code === 'MG-GATE';
  if (kept) {
    const buyer = o.holderId ? b.team.find((x) => x.id === o.holderId) || null : null;
    const w = gate || { supplier: (o.lines.find((l) => l.supplierId && l.supplierId !== '__stock__') || { supplierName: '' }).supplierName.split(' ')[0] || '', askedAt: o.stageAt };
    return (
      <div class="mg-mv kept" role="alert">
        <div class="h"><b>{JOB.keptInChecking}</b><span class="mono">{orderNo(o.id)}</span></div>
        <Hop from={STAGE[o.stage]} to={STAGE[to]} />
        <div class="why"><span class="x"><Icon name="close" size={14} stroke={2.6} /></span>
          <span class="t"><b>{w.supplier ? JOB.yes(w.supplier) : JOB.keptInChecking}</b><span class="mono">{`asked ${hm(w.askedAt)} · no reply`}</span></span></div>
        <div class="acts">
          {buyer && <button type="button" class="mg-orders-btn navy h44 grow" onClick={() => nav.push('team/nudge', { staff: buyer.id, order: o.id })}><Icon name="send" size={16} stroke={2} />{`Nudge ${firstWord(buyer.name)}`}</button>}
          <button type="button" class="mg-orders-btn out h44" onClick={() => spot.reset()}>Close</button>
        </div>
      </div>
    );
  }
  if (gate && spot.st === 'idle') {
    return (
      <div class="mg-mv off">
        <div class="me"><Avatar initials={me.initials} tint={me.tint} size={32} />
          <span class="t"><b>{`${JOB.yourself} · `}<span class="mono">{orderNo(o.id)}</span></b><Hop from={STAGE[o.stage]} to={STAGE[to]} /></span></div>
        <button type="button" class="mg-mv-go off" disabled aria-disabled="true"><Icon name="lock" size={14} stroke={2} />{JOB.waitsOnYes(gate.supplier)}</button>
      </div>
    );
  }
  const go = () => spot.go(`${done} · ${seller ? `${firstWord(seller.name)} sees it` : ''}`.replace(/ · $/, ''), 'moveOn', [o.id, o.stage]);
  return (
    <>
      <H2 dot title={JOB.moveOn} count={1} />
      <div class="mg-mv">
        {who && (
          <>
            <div class="who"><span class="i"><Icon name={o.stage === 'pending_delivery' ? 'truck' : o.stage === 'preparing' ? 'basket' : 'cart'} size={18} stroke={2} /></span>
              <span class="t"><b>{who.text}</b><span class="mono">{o.stage === 'pending_delivery' ? notMarked(o, to) : STAGE[o.stage]}</span></span></div>
            <i class="sep" />
          </>
        )}
        <div class="me"><Avatar initials={me.initials} tint={me.tint} size={36} />
          <span class="t"><b>{JOB.yourself}</b><Hop from={STAGE[o.stage]} to={STAGE[to]} /></span></div>
        {to === 'completed' && <span class="note"><Icon name="spark" size={13} stroke={2.2} />{JOB.billsItself}</span>}
        {spot.st === 'idle' ? (
          <button type="button" class="mg-mv-go" aria-label={`${JOB.moveOn}: ${orderNo(o.id)} ${STAGE[to].toLowerCase()}.${seller ? ` ${firstWord(seller.name)} sees it` : ''}`} onClick={go}>
            <Icon name="chevron-right" size={17} stroke={2.4} />{`${JOB.moveOn} · ${STAGE[to]}`}
          </button>
        ) : spot.st === 'sending'
          ? <button type="button" class="mg-mv-go" disabled aria-busy="true"><Spinner />{JOB.moving}</button>
          : <Strip spot={spot} what={`${orderNo(o.id)} · ${JOB.moveOn}`} />}
      </div>
      {seller && <Told card face={seller} who={`${firstWord(seller.name)} sees`} word={STAGE[to]} />}
    </>
  );
}

/**
 * The other orders in Checking that are yours to move on (Added3 p3's dashed row "#0554 · Checking ·
 * Waits on Ndeeba's yes"), under the order you moved: a tap opens the order, where Move it on is.
 */
export function CheckingRows(p: { o: MOrder; b: ManagerBooks }): JSX.Element | null {
  const { o, b } = p;
  const rows = b.orders.filter((x) => x.id !== o.id && x.stage === 'draft' && movable(b, x));
  if (!rows.length) return null;
  return (
    <>
      {rows.map((x) => {
        const g = gateWaits(x);
        return (
          <button key={x.id} type="button" class="mg-mv-row" aria-label={`${orderNo(x.id)}, ${STAGE[x.stage]}: ${g ? JOB.waitsOnYes(g.supplier) : JOB.moveOn}`}
            onClick={() => nav.push('orders/order', { id: x.id })}>
            <span class="mono">{`${orderNo(x.id)} · ${STAGE[x.stage]}`}</span>
            {g ? <span class="mg-mv-pill off"><Icon name="lock" size={14} stroke={2} />{JOB.waitsOnYes(g.supplier)}</span>
              : <span class="mg-mv-pill"><Icon name="chevron-right" size={15} stroke={2.2} />{JOB.moveOn}</span>}
          </button>
        );
      })}
    </>
  );
}
