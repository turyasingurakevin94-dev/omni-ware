/*
 * A customer's bill (Owed p2), and opened in place: ask Ruth to void it (entered twice) or for a return. The reason
 * is the button, with Undo; asked once until Ruth answers. The opening balance is no order, so it does not open.
 */
import { rowId } from '../../../core/key.ts';
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { billName } from '../../../core/accounts/owed.ts';
import type { AskBillIn } from '../../../core/accounts/source.ts';
import type { AccountsBooks } from '../../../core/accounts/types.ts';
import { orderNo } from '../../../core/names.ts';
import type { OpenBill } from '../../../core/owing.ts';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { Tile, Told } from '../parts/glyph.tsx';
import { AgeWord } from '../parts/owe.tsx';
import { tap, waitingFor } from '../shell/store.ts';
import { partPaid, RETURN_WHY, returnAsk, VOID_WHY, voidAsk } from './rules.ts';

export function BillCard(p: { b: AccountsBooks; bill: OpenBill; hold: number; manager: string; open: boolean; onOpen: () => void }): JSX.Element {
  const { bill: x } = p, o = x.order, part = p.open && o ? partPaid(o) : null;
  const box = useRef<HTMLDivElement>(null);
  // Opened near the foot, its reasons come up into view.
  useEffect(() => { if (p.open && box.current) box.current.scrollIntoView({ block: 'nearest' }); }, [p.open]);
  const ask = p.b.billAsks.find((a) => a.orderId === x.orderId && a.status === 'sent' && a.kind !== 'cancel');
  const waits = waitingFor('askBill', (a) => (a[0] as AskBillIn).orderId === x.orderId);
  const kind = ask ? ask.kind : waits ? (waits.args as [AskBillIn])[0].kind : null, word = kind === 'void' ? 'Void asked' : 'Return asked';
  const send = (a: AskBillIn, label: string) => tap(`${label} · ${orderNo(a.orderId)}`, 'askBill', [{ ...a, id: rowId() }]);
  const face = (
    <>
      <Tile what="receipt" size={36} />
      <span class="ow-a-owed-t"><b>{billName(x)}</b>
        {kind ? <small class="warn">{word}</small> : part ? <small>{`${fig(part.paid)} of ${fig(part.total)} paid`}</small> : <AgeWord age={x.age} hold={p.hold} />}
      </span>
      <b class="ow-a-owed-v mono">{fig(x.left)}</b>
    </>
  );
  if (!o) return <div class="ow-a-owed-bill"><div class="ow-a-owed-bill-h">{face}</div></div>;
  const why = (w: string, go: () => void) => <button key={w} type="button" class="ow-a-owed-soft" onClick={go}>{w}</button>;
  return (
    <div ref={box} class={cx('ow-a-owed-bill', p.open && 'open')}>
      <button type="button" class="ow-a-owed-bill-h" aria-expanded={p.open} onClick={p.onOpen}>{face}<Icon name={p.open ? 'chevron-up' : 'chevron-down'} size={18} /></button>
      {p.open && (
        <>
          {/* One question, its four answers; asked, only who has it now (LINEUP Ac-17). */}
          <Told who={p.manager} words={kind ? word : 'What is wrong?'} done={!!kind} />
          {!kind && <div class="ow-a-owed-why two">{why(VOID_WHY, () => send(voidAsk(o), 'Void asked'))}{RETURN_WHY.map((w) => why(w, () => send(returnAsk(o, w), 'Return asked')))}</div>}
        </>
      )}
    </div>
  );
}
