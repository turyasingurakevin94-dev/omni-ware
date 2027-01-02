/*
 * Tell Ruth why (R2Answers B-4): the Store's check-in of a stop differs from what the Buyer said came. Per line
 * you ≠ Musa, the three reasons (the first picked: it names the supplier and the yard's count), Send to Ruth:
 * one hand-off (yard_note); the sheet closes and the trip shows Sent · Ruth decides. Sending… on the button, the
 * reasons dimmed; with no signal it waits on this phone: "Offline · saved", Sends when back; refused: a toast, Try again.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { YARD_WHY, yardWords } from '../../../core/buyer/rules.ts';
import type { BuyerBooks, Stop, StopCheck, YardWhy } from '../../../core/buyer/types.ts';
import { firstWord } from '../../../core/names.ts';
import { hm } from '../orders/rules.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { Notice } from '../../../ui/Notice.tsx';
import { LightSheet, sheet } from '../../../ui/sheet.tsx';
import { toast } from '../../../ui/toast.tsx';
import { cx } from '../../../ui/util.tsx';
import { firstArg, useLands } from '../../../ui/lands.ts';
import { act, kept } from '../shell/store.ts';
import { Steps } from './Check.tsx';
import { byRole, memberOf, supplierOf } from './model.ts';
import './check.css';

type Stage = 'pick' | 'sending' | 'kept';

export function openYardNote(b: BuyerBooks, stop: Stop & { check: StopCheck }, backAt: number | null): void {
  const ruth = byRole(b, 'manager');
  sheet.open(() => <YardNote b={b} stop={stop} backAt={backAt} />, { label: `Tell ${firstWord(ruth?.name || 'Ruth')} why` });
}

function YardNote(p: { b: BuyerBooks; stop: Stop & { check: StopCheck }; backAt: number | null }): JSX.Element {
  const c = p.stop.check, sup = supplierOf(p.b, p.stop.supplierId);
  const musa = memberOf(p.b, c.by) || byRole(p.b, 'store'), ruth = byRole(p.b, 'manager'), me = p.b.me;
  const mn = firstWord(musa?.name || 'The Store'), rn = firstWord(ruth?.name || 'Ruth'), sn = firstWord(sup?.name || 'They');
  const [why, setWhy] = useState<YardWhy>('gave');
  const [stage, setStage] = useState<Stage>('pick');
  const send = async () => {
    setStage('sending');
    try {
      const r = await act('yardNote', c.tripId, why);
      if (r.kept) { setStage('kept'); return; }
      // The board: the sheet closes, the trip shows Sent · Ruth decides (no toast over it).
      sheet.close();
    } catch (e) {
      setStage('pick');
      toast.show('Not sent', { kind: 'error', sub: String((e as Error).message || e), retry: () => { void send(); } });
    }
  };
  useLands(stage === 'kept', kept.value, (k) => k.kind === 'yardNote' && firstArg(k) === c.tripId, (no) => {
    if (no == null) sheet.close(); else { setStage('pick'); toast.show('Not sent', { kind: 'error', sub: no }); }
  });
  const n = c.lines.length, busy = stage !== 'pick';
  const foot = stage === 'kept'
    ? <button type="button" class="ow-b-yn-send off" disabled><Icon name="clock" size={18} stroke={2} />Sends when back</button>
    : <button type="button" class="ow-b-yn-send" disabled={busy} aria-busy={stage === 'sending' || undefined} onClick={() => { void send(); }}>
        {stage === 'sending' ? <><span class="ow-spin" aria-hidden="true" />Sending…</> : <><Icon name="send" size={18} stroke={2} />{`Send to ${rn}`}</>}
      </button>;
  return (
    <LightSheet class="ow-b-yn" title={`Tell ${rn} why`} eyebrow={`Check-in · ${n} ${n === 1 ? 'differs' : 'differ'}`} onClose={() => sheet.close()} foot={foot}
      lead={musa ? <Avatar initials={musa.initials} tint={musa.tint} size={40} /> : undefined}>
      <span class="mono ow-b-yn-sub">{[`${sup?.name || 'The'} trip`, p.backAt != null ? `back ${hm(p.backAt)}` : ''].filter(Boolean).join(' · ')}</span>
      {stage === 'kept' && <Notice kind="offline"><b>Offline · saved</b><span class="ow-b-yn-n mono">sends when back</span></Notice>}
      {c.lines.map((l) => (
        <div key={l.orderId + l.key} class="ow-b-yn-line">
          <div class="ow-b-yn-lh"><b>{l.name}</b><span class="mono">{`${Math.abs(l.you - l.yard)} × ${fig(l.cost)}`}</span></div>
          <div class="ow-b-yn-vs" role="img" aria-label={`You said ${l.you}, ${mn} counted ${l.yard}`}>
            <span class="you"><span>{me && <Avatar initials={me.initials} tint="me" size={20} />}YOU</span><b class="mono">{l.you}</b></span>
            <i aria-hidden="true">≠</i>
            <span class="yard"><span>{musa && <Avatar initials={musa.initials} tint={musa.tint} size={20} />}{mn.toUpperCase()}</span><b class="mono">{l.yard}</b></span>
          </div>
        </div>
      ))}
      <div role="radiogroup" aria-label="Why" class="ow-b-yn-why">
        {YARD_WHY.map((k) => (
          <button key={k} type="button" role="radio" aria-checked={why === k} disabled={busy} class={cx('ow-b-yn-r', why === k && 'on')} onClick={() => setWhy(k)}>
            <i aria-hidden="true" />{yardWords(k, sn, c.lines[0] ? c.lines[0].yard : null)}
          </button>
        ))}
      </div>
      <Steps b={p.b} states={['done', 'now', 'next']} />
    </LightSheet>
  );
}
