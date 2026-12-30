/*
 * Clean-up (canvas "Sourcing app · all pages", Clean-up · from your page): the tidying no client waits on, on its
 * own page opened from You (Kevin, 30 Dec 2026: it need not be on every page). Searches that found nothing, an
 * item a supplier offers, two suppliers or items that may be one, the Buyer's fix, an item in the wrong aisle:
 * one line each, one button each with a 10 s Undo (Merge keeps its slide). Under them, what was tidied today.
 *
 * `row` brings that row into view (a push names it, shell/pushes.ts).
 */
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import type { CleanMove } from '../../../core/sourcing/moves.ts';
import { cleanUp, needsYou, WORD } from '../../../core/sourcing/rules.ts';
import type { SourcingBooks } from '../../../core/sourcing/types.ts';
import { Calm } from '../../../ui/Calm.tsx';
import { moves } from '../shell/daylog.ts';
import type { Params } from '../shell/nav.ts';
import { books, now } from '../shell/store.ts';
import { CleanDoneCard } from './Done.tsx';
import { Head } from './Row.tsx';
import { CleanView, NeedView } from './Rows.tsx';
import { showRow } from './rules.ts';
import { Top } from './Stage.tsx';
import './stage.css';

/** The searches that found nothing, then Clean-up's own rows. */
export function toTidy(b: SourcingBooks, n: number) {
  return { misses: needsYou(b, n).filter((r) => r.kind === 'miss'), clean: cleanUp(b) };
}
export const tidyCount = (b: SourcingBooks, n: number): number => { const t = toTidy(b, n); return t.misses.length + t.clean.length; };

export function Clean(p: { params: Params }): JSX.Element {
  const b = books.value, n = now.value;
  useEffect(() => showRow(p.params.row), [p.params.row, !!b]);
  if (!b) return <main class="ow-s-stage-main" aria-busy="true" />;
  const t = toTidy(b, n), count = t.misses.length + t.clean.length;
  const log = moves.value.filter((x): x is CleanMove => x.kind === 'clean');
  return (
    <>
      <Top title={WORD.cleanUp} sub={`${count} to tidy`} back="Back" />
      <main class="ow-s-stage-main tidy">
        {t.misses.map((r) => <NeedView key={r.key} b={b} r={r} />)}
        {t.clean.map((r) => <CleanView key={r.key} b={b} r={r} />)}
        {!count && <Calm title="Nothing to clean" />}
        {log.length > 0 && <><Head title="Done" n={log.length} /><CleanDoneCard list={log} now={n} /></>}
      </main>
    </>
  );
}
