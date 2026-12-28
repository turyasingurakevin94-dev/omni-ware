/*
 * A carton for the shelf? (R2Answers B-3): on the trip plan, a line whose supplier sells only whole cartons far
 * bigger than the order (rules.cartonOf). One bar: the order's part solid, the shelf part hatched.
 *
 *   ask       Ask Ruth (one tap) · Asking… · Not asked + Try again · offline: Asks when back (it waits on this phone)
 *   waiting   Waiting · Ruth · Asked · 11:20; under it "Ruth sees: A carton for the shelf?"
 *   ok        Shelf part OK · Ruth: the bar solid, "Joins the stop +298,500" (the stop's total has it)
 *   no        Order only · Ruth: the shelf part empty, "199 stay unbought", "Buy 1 box for #0553"
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { unitOr } from '../../../core/buyer/rules.ts';
import type { BLine, BOrder, BuyerBooks, Carton } from '../../../core/buyer/types.ts';
import { firstWord, orderNo, unitsOf } from '../../../core/names.ts';
import { whenShort } from '../../../core/time.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { Notice } from '../../../ui/Notice.tsx';
import { cx } from '../../../ui/util.tsx';
import { act, kept, now } from '../shell/store.ts';
import { byRole, supplierOf } from './model.ts';
import './carton.css';

export interface CartonProps { b: BuyerBooks; order: BOrder; line: BLine & { carton: Carton } }

export function CartonCard(p: CartonProps): JSX.Element {
  const c = p.line.carton, ruth = byRole(p.b, 'manager'), rn = firstWord(ruth?.name || 'Ruth');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const waits = kept.value.some((k) => k.kind === 'askCarton' && Array.isArray(k.args) && Number(k.args[0]) === p.order.id && String(k.args[1]) === p.line.key);
  const ask = async () => {
    setBusy(true); setErr(false);
    try { await act('askCarton', p.order.id, p.line.key); } catch (_e) { setErr(true); } finally { setBusy(false); }
  };
  const at = (ms: number | null) => (ms != null ? whenShort(ms, now.value) : '');
  const no = c.state === 'no', ok = c.state === 'ok';
  const head = ok ? <><b class="good">Shelf part OK</b>{` · ${rn}`}</> : no ? <><b>Order only</b>{` · ${rn}`}</> : <><b class="ask">A carton for the shelf?</b>{` · ${rn} decides`}</>;
  const unit = unitOr(p.line.unit), sup = supplierOf(p.b, p.line.supplierId || '');
  return (
    <div class="ow-b-ctn-wrap">
      {waits && <Notice kind="offline"><b>Offline · saved</b><span class="ow-b-ctn-n mono">1 to send</span></Notice>}
      {err && !waits && (
        <div class="ow-b-ctn-err" role="alert"><Icon name="warning" size={18} stroke={2} /><b>Not asked</b>
          <button type="button" onClick={() => { void ask(); }}><Icon name="retry" size={14} stroke={2.4} />Try again</button></div>
      )}
      <div class={cx('ow-b-ctn', c.state)} aria-label={`${p.line.name}: ${ok ? 'Shelf part OK' : no ? 'Order only' : 'A carton for the shelf?'}`}>
        <div class="ow-b-ctn-head">
          {ruth && <Avatar initials={ruth.initials} tint={ruth.tint} size={24} />}
          <span>{head}</span>
          {(ok || no) && c.answeredAt != null && <span class="mono">{at(c.answeredAt)}</span>}
        </div>
        <div class="ow-b-ctn-row"><b>{p.line.name}</b><span>{`only ${c.packUnit}s of ${c.per}`}</span></div>
        <span class={cx('ow-b-ctn-bar', c.state)} aria-hidden="true"><i style={{ flex: Math.max(1, p.line.qty) }} /><i style={{ flex: Math.max(1, c.shelf) }} /></span>
        <div class="ow-b-ctn-row two">
          <span><b>{`${p.line.qty} for ${orderNo(p.order.id)}`}</b><span class="mono">{fig(p.line.qty * p.line.cost)}</span></span>
          <span class="end"><b class={cx(no && 'dim')}>{no ? `${c.shelf} stay unbought` : `${c.shelf} for the shelf`}</b>
            <span class="mono">{[fig(Math.round(c.shelf * c.rate)), c.months != null ? `~${c.months} months` : ''].filter(Boolean).join(' · ')}</span></span>
        </div>
        {c.state === 'ask' && (waits
          ? <button type="button" class="ow-b-ctn-btn off" disabled><Icon name="clock" size={18} stroke={2} />Asks when back</button>
          : <button type="button" class="ow-b-ctn-btn" disabled={busy} aria-busy={busy || undefined} onClick={() => { void ask(); }}>
              {busy ? <><span class="ow-spin" aria-hidden="true" />Asking…</> : <><Icon name="send" size={18} stroke={2} />{`Ask ${rn}`}</>}
            </button>)}
        {c.state === 'waiting' && (
          <div class="ow-b-ctn-band warn" role="status"><Icon name="clock" size={16} stroke={2} /><b>{`Waiting · ${rn}`}</b><span class="mono">{c.askedAt != null ? `Asked · ${at(c.askedAt)}` : 'Asked'}</span></div>
        )}
        {ok && <div class="ow-b-ctn-band good" role="status"><Icon name="check" size={16} stroke={2.4} /><b>Joins the stop</b><span class="mono">{fig(Math.round(c.shelf * c.rate), false, true)}</span></div>}
        {no && (
          <>
            <div class="ow-b-ctn-band plain"><Icon name="layers" size={16} stroke={2} /><b>{`Buy ${p.line.qty} ${unitsOf(p.line.qty, unit)} for ${orderNo(p.order.id)}`}</b><span class="mono">{fig(p.line.qty * p.line.cost)}</span></div>
            <span class="mono ow-b-ctn-note">{`if ${sup?.place || 'they'} sells only ${c.packUnit}s: Not found → another supplier`}</span>
          </>
        )}
      </div>
      {c.state === 'waiting' && <span class="ow-b-ctn-sees"><Icon name="bell" size={14} stroke={2} />{`${rn} sees: `}<b>A carton for the shelf?</b></span>}
    </div>
  );
}
