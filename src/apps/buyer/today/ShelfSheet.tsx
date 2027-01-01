/*
 * The Store's "We need more", answered (spec 04-screens-buyer-data.md W21a; LINEUP F1-1). Built from the Not found
 * sheet's parts: the item and who asks, the cheapest supplier on the list, how many, and two ways out.
 *
 *   Buy 20 · next trip   act('shelfBuy'): a shelf buy on the next trip, the Store is told "20 on the next trip"
 *   Not now              act('shelfNo'):  the Store is told "Not now"
 *
 * Nobody lists it: only "Not now" (a new item is Sourcing's, through Sales, as for any order).
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { BuyerBooks, ShelfAsk } from '../../../core/buyer/types.ts';
import { firstWord, unitsOf } from '../../../core/names.ts';
import { Button } from '../../../ui/Button.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { Stepper } from '../../../ui/Stepper.tsx';
import { sheet } from '../../../ui/sheet.tsx';
import { toast } from '../../../ui/toast.tsx';
import { KEPT, KEPT_TOAST } from '../orders/parts.tsx';
import { act, books } from '../shell/store.ts';
import '../orders/sheets.css';
import './shelf.css';

/** "Jeff: we're out" / "Jeff: running low". */
export const askWords = (a: ShelfAsk): string => `${firstWord(a.by) || 'The Store'}: ${a.out ? 'we’re out' : 'running low'}`;

function ShelfSheet(p: { id: string }): JSX.Element {
  const b: BuyerBooks | null = books.value, a = b && (b.shelfAsks || []).find((x) => x.id === p.id);
  const [qty, setQty] = useState(a ? a.qty : 1), [busy, setBusy] = useState<'buy' | 'no' | null>(null);
  if (!b || !a) return <div class="ow-b-orders-nfs"><span class="ow-grab" aria-hidden="true" /><span class="ow-b-orders-gone">This ask has been answered</span></div>;
  const sup = a.best && b.suppliers.find((s) => s.id === a.best!.supplierId), who = firstWord(a.by) || 'The Store';
  const go = async (what: 'buy' | 'no') => {
    setBusy(what);
    try {
      const r = what === 'buy' ? await act('shelfBuy', a.id, qty) : await act('shelfNo', a.id);
      sheet.close();
      if (r.kept) toast.show(KEPT, KEPT_TOAST);
      else toast.show(what === 'buy' ? `On the next trip · ${who} is told` : `Not now · ${who} is told`);
    } catch (e) { toast.show('Not saved', { kind: 'error', sub: what === 'buy' ? 'Buy for the shelf' : 'Not now', retry: () => { void go(what); } }); void e; } finally { setBusy(null); }
  };
  return (
    <div class="ow-b-orders-nfs">
      <span class="ow-grab" aria-hidden="true" />
      <div class="b">
        <div class="h">
          <span aria-hidden="true" class="x warn"><Icon name="rack" size={22} stroke={2.2} /></span>
          <span class="t">
            <span class="n">{a.name}</span>
            <span class="mono q">{`${askWords(a)} · about ${a.qty} ${unitsOf(a.qty, a.unit)}`}</span>
          </span>
        </div>
        {a.best && sup ? (
          <div class="ow-b-orders-way best">
            <div class="r">
              <span aria-hidden="true" class="tile"><Icon name="store" size={20} stroke={2} /></span>
              <span class="t">
                <span class="n">{sup.name}</span>
                <span class="p"><span class="mono">{fig(a.best.each)}</span><span class="age">{`a ${unitsOf(1, a.unit) || 'piece'} · on the list`}</span></span>
              </span>
            </div>
            <div class="ow-b-shelf-qty">
              <span>For the shelf</span>
              <Stepper value={qty} min={1} unit={unitsOf(qty, a.unit)} what={a.name} onChange={setQty} />
            </div>
            <div class="ow-b-shelf-sum"><span>Cash on the trip</span><b class="mono">{fig(qty * a.best.each)}</b></div>
          </div>
        ) : (
          <div class="ow-b-orders-noalt">
            <span aria-hidden="true" class="tile"><Icon name="search" size={18} stroke={2} /></span>
            <span class="t"><b>Nobody on the price list sells it</b><span>{`Tell ${who} not now`}</span></span>
          </div>
        )}
      </div>
      <div class="ow-b-shelf-foot">
        {a.best && sup && <Button icon="cart" state={busy === 'buy' ? 'sending' : busy ? 'disabled' : 'idle'} onClick={() => { void go('buy'); }}>{`Buy ${qty} · next trip`}</Button>}
        <Button kind={a.best && sup ? 'white' : 'navy'} state={busy === 'no' ? 'sending' : busy ? 'disabled' : 'idle'} onClick={() => { void go('no'); }}>Not now</Button>
      </div>
    </div>
  );
}

export function openShelfAsk(id: string): void {
  sheet.open(() => <ShelfSheet id={id} />, { label: 'The Store needs more', top: 84 });
}
