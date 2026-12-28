/*
 * Drop (route `decide/drop`, { ask }; Today p3's Drop pill, the Pipeline board's "Tile cutter 600 mm · Drop"):
 * why, three reasons with one pre-picked, and the slide "Drop · Not found". Every client who asked is told
 * (a bell); Moses's own find tells nobody. Sent now, never kept; it opens Not found (decide/end kind dropped).
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { firstWord } from '../../../core/names.ts';
import { clients, pricesIn } from '../../../core/sourcing/rules.ts';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { Slide } from '../../../ui/Slide.tsx';
import type { Params } from '../../../ui/stack.ts';
import { toast } from '../../../ui/toast.tsx';
import { cx } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { books, now, online, slideNow } from '../shell/store.ts';
import { Missing } from './Ask.tsx';
import { FromChip, Sees } from '../parts/marks.tsx';
import { Head, Sheet } from './parts.tsx';
import { DROP_REASONS, dropReason, hm } from './rules.ts';

export function DropSheet(p: { params: Params }): JSX.Element | null {
  const b = books.value;
  const a = b ? b.asks.find((x) => x.id === p.params.ask) : null;
  const [why, setWhy] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<number | null>(null);
  if (!b || !a || a.status === 'listed' || a.dropped) return <Missing what="That ask" />;
  const reason = why ?? dropReason(a);
  const best = pricesIn(a)[0] || null;
  const sup = best ? b.suppliers.find((s) => s.id === best.supplierId) : null;
  const cl = clients(a);

  const drop = async () => {
    setBusy(true); setErr(null);
    try {
      await slideNow('drop', a.id, reason);
      nav.replace('decide/end', { kind: 'dropped', id: a.id });
    } catch (e) {
      setBusy(false);
      if (!online.value) toast.show('Drop needs signal', { kind: 'warn' });
      else { setErr(now.value); toast.show('Not dropped', { kind: 'error', sub: String((e as Error).message || e) }); }
    }
  };

  return (
    <Sheet label={`Drop ${a.name}`} tile={{ icon: 'close' }} title={a.name} sub={[sup && best ? `${sup.name.split(' ')[0]} ${fig(best.price as number)}` : 'No price', `${cl.length} ${cl.length === 1 ? 'client' : 'clients'}`].join(' · ')}
      foot={(
        <div class="ow-s-decide-navy">
          <span class="ow-s-decide-why"><b>Why drop it?</b>{sup && best && <span class="mono">{`${sup.name.split(' ')[0]} ${fig(best.price as number)}`}</span>}</span>
          <div role="radiogroup" aria-label="Why drop it?" class="ow-s-decide-reasons">
            {DROP_REASONS.map((r) => (
              <button key={r} type="button" role="radio" aria-checked={r === reason} class={cx(r === reason && 'on')} onClick={() => setWhy(r)}>
                <span aria-hidden="true" class="o">{r === reason && <Icon name="check" size={14} stroke={2.6} />}</span>{r}
              </button>
            ))}
          </div>
          <Slide label={err ? 'Try again' : 'Drop · Not found'} onCommit={drop} state={busy ? 'sending' : !online.value ? 'offline' : 'ready'} offlineLabel="Drop needs signal"
            onHint={() => toast.show('Slide the red button across', { kind: 'warn' })} />
        </div>
      )}>
      {err != null && <div class="ow-s-decide-err" role="alert"><Icon name="warning" size={16} stroke={2.2} /><b>{`Not dropped · ${hm(err)}`}</b></div>}
      <Head title="Who is told" count={cl.length} />
      {cl.length
        ? <div class="ow-s-decide-card">{cl.map((x, i) => <span key={i} class="ow-s-decide-told"><FromChip x={x} />{(x.kind === 'sales' || x.kind === 'buyer' || x.kind === 'agent') && <Sees bell who={firstWord(x.name)} word="Not found" tone="ink" />}</span>)}</div>
        : <div class="ow-s-decide-empty quiet"><span><Icon name="check" size={18} stroke={2.4} /></span>Nobody asked for it · nobody is told</div>}
    </Sheet>
  );
}
