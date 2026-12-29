/*
 * Today (boards Today p1 09:30 · p3 13:10 · p4 17:30; Clean p1–p4; Prices p2). One screen; the books decide
 * what it shows, and one part of it is open at a time (`section`):
 *
 *   needs     Needs you (Client waits → asks to send → searches that found nothing → decisions), three rows
 *             then "+ N more"; nothing left: "Nothing waits on you" with what was done today
 *   clean     Today scrolled to Clean-up (merge · same item · the Buyer's fix · aisle) and its Done list
 *   waiting   Waiting on others: suppliers asked, with the pills to enter their answer
 *   done      Done today
 *
 * Every part that is not open is one line "Waiting on others  3 ›" (two to a line where they fit).
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { cleanUp, doneToday, needsYou, tiles, waitingOn, WORD } from '../../../core/sourcing/rules.ts';
import type { MoveStage, SourcingBooks } from '../../../core/sourcing/types.ts';
import { Icon } from '../../../ui/icons.tsx';
import type { Params } from '../shell/nav.ts';
import { nav } from '../shell/nav.ts';
import { books, kept, now, online } from '../shell/store.ts';
import type { CleanMove } from '../../../core/sourcing/moves.ts';
import { moves } from '../shell/daylog.ts';
import { CleanDoneCard, DoneCard } from './Done.tsx';
import { Hero, MoveTiles, PricesLine } from './Hero.tsx';
import { Fold, Head } from './Row.tsx';
import { CleanView, NeedView, WaitView } from './Rows.tsx';
import { asksWord, isSection, openSection, type Section } from './rules.ts';
import './today.css';

/** Needs-you rows drawn before "+ N more". */
const SHOWN = 3;
const TITLE: Record<Section, string> = { needs: WORD.needsYou, clean: WORD.cleanUp, waiting: WORD.waiting, done: 'Done today' };

/** The day's lists (a one-tap move waiting its 10 s is already made in the books shown: shell/store.ts tap). */
export function lists(b: SourcingBooks, n: number) {
  return { needs: needsYou(b, n), clean: cleanUp(b), waiting: waitingOn(b, n), done: doneToday(b, n) };
}

/** The folded parts in a row: two to a line, Done today always on its own. */
function Folds(p: { list: { s: Section; n: number }[]; go: (s: Section) => void }): JSX.Element {
  const out: JSX.Element[] = [];
  for (let i = 0; i < p.list.length; i++) {
    const a = p.list[i], b = p.list[i + 1];
    if (b && a.s !== 'done' && b.s !== 'done') {
      out.push(<div key={a.s} class="ow-s-today-folds"><Fold title={TITLE[a.s]} n={a.n} on={() => p.go(a.s)} /><Fold title={TITLE[b.s]} n={b.n} on={() => p.go(b.s)} /></div>);
      i++;
    } else out.push(<Fold key={a.s} wide title={TITLE[a.s]} n={a.n} on={() => p.go(a.s)} />);
  }
  return <>{out}</>;
}

export function Today(p: { params: Params }): JSX.Element {
  const b = books.value, n = now.value;
  const [more, setMore] = useState(typeof p.params.row === 'string');
  const top = useRef<HTMLHeadingElement>(null);
  const asked = isSection(p.params.section) ? p.params.section : null;
  useEffect(() => {
    // Clean-up opened from elsewhere: Today scrolled so On the move sits at the top (board Clean).
    if (asked === 'clean' && top.current) top.current.scrollIntoView({ block: 'start' });
    // A push names its row (shell/pushes.ts): it is brought into view.
    const row = typeof p.params.row === 'string' ? [...document.querySelectorAll<HTMLElement>('[data-row]')].find((x) => x.dataset.row === p.params.row) : null;
    if (row) row.scrollIntoView({ block: 'center' });
  }, [asked, p.params.row, !!b]);
  if (!b) return <main class="ow-s-today-main" aria-busy="true" />;

  const L = lists(b, n);
  const counts: Record<Section, number> = { needs: L.needs.length, clean: L.clean.length, waiting: L.waiting.length, done: L.done.length };
  const open: Section = asked && (counts[asked] || asked === 'clean' || asked === 'done') ? asked : openSection(counts);
  const go = (s: Section) => nav.replace('today', { section: s });
  const clear = !counts.needs;

  const parts: JSX.Element[] = [];
  let folds: { s: Section; n: number }[] = [];
  const flush = () => { if (folds.length) { parts.push(<Folds key={'f' + parts.length} list={folds} go={go} />); folds = []; } };
  (['needs', 'clean', 'waiting', 'done'] as Section[]).forEach((s) => {
    // Nothing waits on Moses: the all-clear card holds what was done today.
    if (s === 'needs' && clear && open !== 'clean') { flush(); parts.push(<DoneCard key="clear" b={b} now={n} head={WORD.nothingWaits} />); return; }
    if (s === 'done' && clear && open !== 'clean') return;
    // Clean-up open (board Clean): its own Done list says what was done; no Done today fold under it.
    if (s === 'done' && open === 'clean') return;
    if (s !== open) { if (counts[s]) folds.push({ s, n: counts[s] }); return; }
    flush();
    parts.push(<Open key={s} s={s} b={b} n={n} L={L} more={more} setMore={setMore} />);
  });
  flush();

  return (
    <>
      <Hero b={b} now={n} offline={!online.value} waiting={kept.value.filter((k) => k.state !== 'refused').length} />
      <main class="ow-s-today-main">
        <PricesLine b={b} now={n} />
        <h2 class="ow-s-today-head" ref={top}><span>{WORD.onMove}</span><b class="mono">{asksWord(moving(b, n))}</b></h2>
        <MoveTiles b={b} now={n} go={(s: MoveStage) => nav.push('today/stage', { stage: s })} />
        {parts}
      </main>
    </>
  );
}

/** Every ask on the move: the four tiles together. */
const moving = (b: SourcingBooks, n: number): number => tiles(b, n).reduce((c, t) => c + t.count, 0);

function Open(p: { s: Section; b: SourcingBooks; n: number; L: ReturnType<typeof lists>; more: boolean; setMore: (v: boolean) => void }): JSX.Element {
  const { s, b, n, L } = p;
  if (s === 'needs') {
    const rows = p.more ? L.needs : L.needs.slice(0, SHOWN);
    const rest = L.needs.length - rows.length;
    return (
      <>
        <Head title={WORD.needsYou} dot n={L.needs.length} />
        {rows.map((r) => <NeedView key={r.key} b={b} r={r} />)}
        {rest > 0 && (
          <button type="button" class="ow-s-today-more" aria-label="Show the rest of Needs you" onClick={() => p.setMore(true)}>
            {'+ '}<span class="mono">{rest}</span>{' more ›'}
          </button>
        )}
      </>
    );
  }
  if (s === 'clean') {
    const log = moves.value.filter((x): x is CleanMove => x.kind === 'clean');
    return (
      <>
        <Head title={WORD.cleanUp} n={L.clean.length} id="ow-s-today-clean" />
        {L.clean.length ? L.clean.map((r) => <CleanView key={r.key} b={b} r={r} />)
          : <div class="ow-s-today-none"><span class="ok" aria-hidden="true"><Icon name="check" size={18} stroke={2.4} /></span>Nothing to clean</div>}
        {log.length > 0 && <><Head title="Done" n={log.length} /><CleanDoneCard list={log} now={n} /></>}
      </>
    );
  }
  if (s === 'waiting') {
    return (
      <>
        <Head title={WORD.waiting} n={L.waiting.length} />
        {L.waiting.length ? L.waiting.map((r) => <WaitView key={r.key} b={b} r={r} />)
          : <div class="ow-s-today-none"><span class="ok" aria-hidden="true"><Icon name="check" size={18} stroke={2.4} /></span>Every supplier asked</div>}
      </>
    );
  }
  return (
    <>
      <Head title="Done today" n={L.done.length} />
      <DoneCard b={b} now={n} />
    </>
  );
}
