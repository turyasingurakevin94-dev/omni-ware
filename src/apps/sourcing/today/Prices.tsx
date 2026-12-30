/*
 * Today's prices (board Prices p1 "Today’s prices · 2 of 6"): a sheet route (shell/routes.ts), so the shell draws Today under it.
 * Its parts fold (Done starts shut); `row` (a push) is brought into view:
 *
 *   New price          what suppliers sent, to Save or keep old (Said.tsx)
 *   To ask             suppliers with prices due today not asked yet: Ask (WhatsApp, one message with their asks)
 *   Waiting on others  suppliers asked for prices: All same (10 s Undo) · Some changed, or Price for a new ask
 *   Done               suppliers whose prices were confirmed today, how many
 *
 * Nothing left to ask or wait on: "Every price confirmed  6 of 6".
 */
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { checkWord, lastCheck } from '../../../core/sourcing/moves.ts';
import { share } from '../../../core/sourcing/prices.ts';
import { whenShort } from '../../../core/time.ts';
import { moves } from '../shell/daylog.ts';
import { needsYou, waitingOn, WORD } from '../../../core/sourcing/rules.ts';
import { Icon } from '../../../ui/icons.tsx';
import { LightSheet } from '../../../ui/sheet.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, now } from '../shell/store.ts';
import { Head, Lead, Mono, Row } from './Row.tsx';
import { NeedView, WaitView } from './Rows.tsx';
import { AppLine } from './Said.tsx';
import { Fold } from '../parts/FoldHead.tsx';
import { doneSuppliers, showRow } from './rules.ts';
import './prices.css';

function Sheet(): JSX.Element | null {
  const b = books.value, n = now.value;
  if (!b) return null;
  const s = share(b, n);
  const toAsk = needsYou(b, n).filter((r) => r.kind === 'ask' && r.prices.length > 0);
  const said = needsYou(b, n).filter((r) => r.kind === 'said' || r.kind === 'still');
  const waits = waitingOn(b, n).filter((r) => r.prices.length > 0);
  const done = doneSuppliers(b, n);
  const sup = (id: string) => b.suppliers.find((x) => x.id === id)?.name || 'A supplier';
  return (
    <LightSheet ground title={WORD.todaysPrices} onClose={() => nav.back()} pad="0 16px 16px" gap={8}
      lead={<span class="ow-s-prices-tile" aria-hidden="true"><Icon name="tag" size={20} stroke={2} /></span>}
      sub={<span class="mono ow-s-prices-n">{s.perDay ? `${s.done} of ${s.perDay}` : 'None due'}</span>}>
      {said.length > 0 && <><Head title={WORD.newPrice} n={said.length} />{said.map((r) => <NeedView key={r.key} b={b} r={r} />)}</>}
      {toAsk.length > 0 && <Fold title="To ask" n={toAsk.length}>{toAsk.map((r) => <NeedView key={r.key} b={b} r={r} />)}</Fold>}
      {waits.length > 0 && <Fold title={WORD.waiting} n={waits.length}>{waits.map((r) => <WaitView key={r.key} b={b} r={r} />)}</Fold>}
      {!said.length && !toAsk.length && !waits.length && (
        <div class="ow-s-today-none"><span class="ok" aria-hidden="true"><Icon name="check" size={18} stroke={2.4} /></span>
          <span class="ow-s-prices-every">{s.perDay ? 'Every price confirmed' : 'No price is due today'}</span>{s.perDay > 0 && <span class="mono ow-s-prices-of">{`${s.done} of ${s.perDay}`}</span>}</div>
      )}
      {done.length > 0 && (
        <Fold title="Done" n={done.length} shut={toAsk.length + waits.length + said.length > 0}>
          {done.map((d) => {
            // This phone's check keeps its time ("All same · 09:15"); one made elsewhere names its items.
            const theirs = d.rows.every((r) => r.bySupplier), k = d.rows.length;
            const m = theirs ? null : lastCheck(moves.value, d.supplierId);
            return (
              <Row key={d.supplierId} k={'pdone:' + d.supplierId} lead={<Lead icon="check" tone="good" />} title={sup(d.supplierId)}
                label={`${sup(d.supplierId)}: ${d.rows.length} prices confirmed today${m ? ` at ${whenShort(m.at, n)}` : ''}`}
                aside={<span class="mono ow-s-prices-count">{d.rows.length}</span>}
                lines={theirs ? [<AppLine text={WORD.inTheirApp} />] : []}
                sub={<Mono>{theirs ? `${WORD.allSame} · ${k} price${k === 1 ? '' : 's'}` : m ? `${checkWord(m)} · ${whenShort(m.at, n)}` : d.rows.map((r) => r.item).join(' · ')}</Mono>} />
            );
          })}
        </Fold>
      )}
    </LightSheet>
  );
}

export function TodaysPrices(p: { params: Params }): JSX.Element {
  useEffect(() => showRow(p.params.row), [p.params.row, !!books.value]);
  return (
    <div class="ow-sheet-layer">
      <div class="ow-scrim" onClick={() => nav.back()} />
      <div class="ow-sheet ow-s-prices-sheet" role="dialog" aria-modal="true" aria-label={WORD.todaysPrices}><Sheet /></div>
    </div>
  );
}
