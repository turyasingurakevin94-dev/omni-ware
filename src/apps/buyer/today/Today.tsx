/*
 * Today (board docs/canvas/buyer/Today.dc.html). One screen; the books decide what it shows:
 *
 *   a count       Needs you, first: "Musa counted less" · 10 ≠ 9, Why? opens Tell Ruth why (until it is sent)
 *   said          next: Not right, Short and New price from the suppliers' app (Said.tsx)
 *   to ask        Needs you: one row per supplier, every order together, the navy Ask pill
 *   asks out      Replies due: "Yes · same" on the row; late (30 min) → "Ask again"
 *   trip ready    every supplier asked and one said yes: Next move, the trip card (the red + starts it);
 *                 Found's tile waits on Denis (tripReady; while one is still to ask, the ask comes first)
 *   all clear     Nothing waits on you (after the hand-in: what the Store counts in), Waiting on others
 *   no signal     the hero says Offline; the band under it counts the taps kept on the phone
 *
 * Where the work came from (the seller's dot and #0550 on every row) and what Sales gets back
 * ("Grace sees  Found · 09:25") are on the screen.
 */
import type { JSX } from 'preact';
import { UNIT, answeredRows, askGroups, checking, jobs, lineRefs, replyRows, toExplain } from '../../../core/buyer/rules.ts';
import { priceJobs, shortOf } from '../../../core/buyer/said.ts';
import { counted } from '../../../core/names.ts';
import { whenShort } from '../../../core/time.ts';
import type { BuyerBooks } from '../../../core/buyer/types.ts';
import { Icon } from '../../../ui/icons.tsx';
import { Notice } from '../../../ui/Notice.tsx';
import { Tap, cx } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { books, flush, kept, now, online } from '../shell/store.ts';
import { AllClear, NextTrip, WaitingOn, RunningTrip } from './Cards.tsx';
import { Head } from './Head.tsx';
import { AskRow, Chip, DiffersRow, NeedsGroupRow, needsRows, NeedsSupplierRow, NotFoundRow, ReplyRow, Sees, ShelfAskRow } from './Rows.tsx';
import { PriceRow, QuestionRow, ShortRow } from './Said.tsx';
import { calm, sellersOf, tripReady, waitingOn, tripRunning } from './rules.ts';
import { MoveTiles } from './Tiles.tsx';
import './today.css';

/** Replies due rows drawn on Today; the rest are behind "N ›" (Replies). */
const REPLY_ROWS = 1;

function Sec(p: { title: string; dot?: 'on' | 'off'; meta?: string; go?: { n: number; on: () => void; label: string } }): JSX.Element {
  return (
    <div class={cx('ow-b-today-sec', p.dot && 'dot')}>
      {p.dot && <i aria-hidden="true" class={cx('ow-b-today-sec-dot', p.dot === 'off' && 'off')} />}
      <h2>{p.title}</h2>
      {p.go ? <Tap on={p.go.on} label={p.go.label} class="mono ow-b-today-sec-go">{`${p.go.n} ›`}</Tap>
        : p.meta != null && <span class="mono">{p.meta}</span>}
    </div>
  );
}

/**
 * "Grace · Faith see  Found · 09:25  Asked · 09:05": the newest answer and the oldest ask Sales sees,
 * named for the sellers whose orders they are about (an order still to ask is not named: nothing went yet).
 */
function SalesSees(p: { b: BuyerBooks; now: number }): JSX.Element | null {
  const { b, now: n } = p, reps = replyRows(b, n);
  const found = answeredRows(b, n).find((g) => g.state === 'found');
  const who = sellersOf(b, [...new Set([...(found ? [found] : []), ...reps].flatMap((g) => g.orders))]);
  const asked = reps.reduce<number | null>((m, g) => (g.askedAt != null && (m == null || g.askedAt < m) ? g.askedAt : m), null);
  if (!who.length || (!found && asked == null)) return null;
  return (
    <Sees who={who}>
      {found && found.answeredAt != null && <Chip tone="good">Found · <span class="mono">{whenShort(found.answeredAt, n)}</span></Chip>}
      {asked != null && <Chip tone="warn">Asked · <span class="mono">{whenShort(asked, n)}</span></Chip>}
    </Sees>
  );
}

export function Today(): JSX.Element {
  const b = books.value, n = now.value, off = !online.value, k = kept.value.length;
  if (!b) return <main class="ow-b-today-wait-main" aria-busy="true" />;

  // Short in their app: they have part of it (its own row, first); the rest of the Not found lines are a plain no.
  const no = lineRefs(b).filter((r) => r.state === 'notfound');
  const short = no.filter((r) => (shortOf(b, r.line)?.have || 0) > 0), nf = no.filter((r) => !short.includes(r));
  // X-2: a line nobody sells yet is the Buyer's to pick; "Every supplier asked" only when none is left (BUY-2).
  const alone = lineRefs(b).filter((r) => r.state === 'nosupplier'), needs = needsRows(b, alone, n);
  const asks = askGroups(b, n), reps = replyRows(b, n);
  const ready = tripReady(b, n), quiet = calm(b, n);
  const waits = quiet ? waitingOn(b, n) : [];
  const late = reps.some((g) => g.late);
  const nJobs = jobs(b, n) - alone.length + needs.length; // as many jobs as rows

  return (
    <>
      <Head b={b} now={n} offline={off} waiting={kept.value.length} />
      {(off || k > 0) && (
        <Notice kind="offline" action={k > 0 && !off ? { label: 'Try again', on: () => { void flush(); } } : undefined}>
          {off ? 'No signal' : ''}{off && k > 0 ? ' · ' : ''}
          {k > 0 && <><b class="mono">{k}</b>{` ${k === 1 ? 'tap waits' : 'taps wait'} to send`}</>}
        </Notice>
      )}
      <main class="ow-b-today-main">
        <Sec title="On the move" meta={quiet && waits.length ? `${waits.length} waiting` : checking(b).length ? counted(checking(b).length, UNIT.checking) : undefined} />
        <MoveTiles b={b} now={n} />

        {quiet ? (
          <>
            <AllClear b={b} />
            {waits.length > 0 && <WaitingOn list={waits} />}
          </>
        ) : (
          <>
            {nJobs > 0 ? (
              <>
                <Sec title="Needs you" dot="on" meta={counted(nJobs, UNIT.needs)} />
                {toExplain(b).map((x) => <DiffersRow key={`df-${x.stop.check.tripId}`} b={b} x={x} />)}
                {(b.questions || []).map((q) => <QuestionRow key={`q-${q.id}`} b={b} q={q} />)}
                {short.map((r) => <ShortRow key={`s-${r.order.id}-${r.line.key}`} b={b} r={r} />)}
                {priceJobs(b).map((j) => <PriceRow key={j.key} b={b} j={j} />)}
                {nf.map((r) => <NotFoundRow key={`${r.order.id}-${r.line.key}`} b={b} r={r} />)}
                {needs.map((l) => (l.length > 1 ? <NeedsGroupRow key={`ng-${l[0].order.id}-${l[0].line.key}`} b={b} l={l} /> : <NeedsSupplierRow key={`ns-${l[0].order.id}-${l[0].line.key}`} b={b} r={l[0]} />))}
                {asks.map((g) => <AskRow key={g.supplier.id} b={b} g={g} />)}
                {(b.shelfAsks || []).map((a) => <ShelfAskRow key={`sh-${a.id}`} a={a} />)}
              </>
            ) : !ready && !tripRunning(b) && (
              <>
                <Sec title="Needs you" dot="off" meta={counted(0, UNIT.needs)} />
                <div class="ow-b-today-none"><Icon name="check" size={18} stroke={2.4} />Every supplier asked</div>
              </>
            )}
            {ready && <NextTrip b={b} />}
            <RunningTrip b={b} />
            {reps.length > 0 && (
              <>
                <Sec title="Replies due" dot={late ? 'on' : undefined}
                  go={{ n: reps.length, on: () => nav.push('replies'), label: `Replies due: ${reps.length}. Open Replies.` }} />
                {reps.slice(0, REPLY_ROWS).map((g) => <ReplyRow key={g.supplier.id} b={b} g={g} />)}
              </>
            )}
            {!ready && <SalesSees b={b} now={n} />}
          </>
        )}
      </main>
    </>
  );
}
