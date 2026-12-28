/*
 * Merge (route `decide/merge`, { keep, fold }; board Clean p1): two suppliers that may be one. Pick which name
 * to keep (the busier one is picked), see why they look like one (the same phone), then slide "Merge into
 * Kiseka Steel": every price, ask and order of the other moves to it (merge_suppliers). Different keeps both
 * and never shows them together again (a tap with a 10 s Undo). The slide goes now, never kept on the phone.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { counted } from '../../../core/names.ts';
import { supplierPairs } from '../../../core/sourcing/match.ts';
import { onTheMove } from '../../../core/sourcing/rules.ts';
import { Button } from '../../../ui/Button.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { Slide } from '../../../ui/Slide.tsx';
import type { Params } from '../../../ui/stack.ts';
import { toast } from '../../../ui/toast.tsx';
import { cx } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { books, online, slideNow, tap } from '../shell/store.ts';
import { Missing } from './Ask.tsx';
import { backThen } from '../parts/back.ts';
import { Sheet } from './parts.tsx';
import { initialsOf } from './rules.ts';

export function MergeSheet(p: { params: Params }): JSX.Element | null {
  const b = books.value;
  const [pick, setPick] = useState<string | null>(String(p.params.keep || '') || null);
  const [busy, setBusy] = useState(false);
  const one = b ? b.suppliers.find((s) => s.id === p.params.keep) : null, two = b ? b.suppliers.find((s) => s.id === p.params.fold) : null;
  if (!b || !one || !two) return <Missing what="That pair" />;
  const kept = pick === two.id ? two : pick === one.id ? one : null, other = kept === one ? two : one;
  const count = (id: string) => b.prices.filter((r) => r.supplierId === id).length;
  // An item both sell keeps one price (0145 merge_suppliers), so it counts once.
  const total = new Set(b.prices.filter((r) => r.supplierId === one.id || r.supplierId === two.id).map((r) => `${r.productId}|${r.item}`)).size;
  const asks = onTheMove(b).filter(({ ask }) => ask.quotes.some((q) => q.supplierId === one.id || q.supplierId === two.id)).length;
  const pair = supplierPairs(b).find((x) => (x.keep.id === one.id && x.fold.id === two.id) || (x.keep.id === two.id && x.fold.id === one.id));
  const samePhone = !!pair && pair.why.includes('same phone');

  const merge = async () => {
    if (!kept) return;
    setBusy(true);
    try {
      await slideNow('merge', kept.id, other.id);
      nav.back();
      toast.show(`Merged · ${kept.name}`, { sub: `${counted(total, 'price')} · ${counted(asks, 'ask')}` });
    } catch (e) {
      setBusy(false);
      if (!online.value) toast.show('Merge needs signal', { kind: 'warn' });
      else toast.show('Not merged', { kind: 'error', sub: String((e as Error).message || e) });
    }
  };

  const card = (s: typeof one) => (
    <button type="button" aria-pressed={pick === s.id} aria-label={`${s.name}, ${counted(count(s.id), 'price')}${pick === s.id ? ', kept' : ''}`}
      class={cx('ow-s-decide-twin', pick === s.id && 'on')} onClick={() => setPick(s.id)}>
      {pick === s.id && <span aria-hidden="true" class="k"><Icon name="check" size={13} stroke={2.8} /></span>}
      <span aria-hidden="true" class="s">{initialsOf(s.name)}</span>
      <b>{s.name}</b>
      <span class="mono n">{count(s.id)}</span>
      <span class="w">prices</span>
    </button>
  );

  return (
    <Sheet label="Two suppliers that may be one" tile={{ icon: 'link' }} title={kept ? kept.name : one.name} sub={`and ${(kept ? other : two).name}`}
      foot={(
        <div class="ow-s-decide-navy">
          <span class="ow-s-decide-words split"><span>{`${kept ? kept.name : 'Pick one'} · ${counted(asks, 'ask')}`}</span><span class="mono mint">{kept ? `${total} prices` : '— prices'}</span></span>
          <Slide label={kept ? `Merge into ${kept.name}` : 'Pick which to keep'} onCommit={merge} lock={kept ? undefined : { icon: 'lock', label: 'Pick which to keep' }}
            state={busy ? 'sending' : !online.value ? 'offline' : 'ready'} offlineLabel="Merge needs signal"
            onHint={() => toast.show('Slide the red button across', { kind: 'warn' })} />
        </div>
      )}>
      <div class="ow-s-decide-twins">{card(one)}{card(two)}<span aria-hidden="true" class="eq mono">=</span></div>
      <div class="ow-s-decide-card">
        {samePhone
          ? <span class="ow-s-decide-phone"><Icon name="phone" size={16} stroke={2} /><span class="mono">{one.phone}</span><span class="g">same phone on both</span></span>
          : <>{[one, two].map((s) => <span key={s.id} class="ow-s-decide-phone"><Icon name="phone" size={16} stroke={2} /><span class="mono">{s.phone}</span><span class="w">{s.name}</span></span>)}</>}
      </div>
      <div class="ow-s-decide-diff">
        <Button kind="ghost" h={48} class="ow-s-decide-outline" label={`Different: keep ${one.name} and ${two.name} both`}
          onClick={() => backThen(() => tap(`Different · ${two.name}`, 'keepApart', [one.id, two.id]))}>Different</Button>
      </div>
    </Sheet>
  );
}
