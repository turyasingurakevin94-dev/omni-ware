/*
 * Today (Today p1 09:40 · p2 14:42 · p4 16:45). In hand on the hero, then what needs Esther by who is waiting, each
 * answered on its row. Nothing waits: the day's money stepped from Opened to In hand, and what she did.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { dayMoney } from '../../../core/accounts/hand.ts';
import { doneToday, needsYou } from '../../../core/accounts/needs.ts';
import { toPay } from '../../../core/accounts/pay.ts';
import type { AccountsBooks } from '../../../core/accounts/types.ts';
import { dayOf } from '../../../core/time.ts';
import { fig } from '../../../ui/Money.tsx';
import { SectionHead } from '../../../ui/SectionHead.tsx';
import { Mark } from '../parts/glyph.tsx';
import { books, kept, now, online, readError, refresh } from '../shell/store.ts';
import { DoneRow, openDone } from './Done.tsx';
import { Hero } from './Hero.tsx';
import { Say } from '../parts/say.tsx';
import { Pill } from './parts.tsx';
import { NeedRow, PayRow, SendRow } from './Rows.tsx';
import { steps } from './rules.ts';
import './today.css';

/** Rows drawn before "+ N more"; what was done, before "N more". */
const SHOWN = 6, DONE = 5;

export function Today(): JSX.Element {
  const b = books.value, t = now.value, [more, setMore] = useState(false);
  if (!b) {
    return <main class="ow-a-today" aria-busy={!readError.value}>{readError.value && <><Say bad title="The books did not open" sub={readError.value} /><Pill on={() => { void refresh(); }}>Try again</Pill></>}</main>;
  }
  const needs = needsYou(b, t), rows = needs.filter((n) => n.kind !== 'send'), sends = needs.length > rows.length;
  const done = doneToday(b, t), pay = toPay(b, dayOf(t)), shown = more ? rows : rows.slice(0, SHOWN), rest = rows.length - shown.length;
  return (
    <>
      <Hero b={b} now={t} offline={!online.value} waiting={kept.value.filter((k) => k.state !== 'refused').length} moves={needs.length > 0} />
      <main class="ow-a-today">
        {needs.length > 0 ? (
          <>
            <SectionHead title="Needs you" dot count={needs.length} />
            {shown.map((n) => <NeedRow key={`${n.kind}:${n.id}`} b={b} n={n} now={t} />)}
            {rest > 0 && <button type="button" class="ow-a-today-card fold" onClick={() => setMore(true)}><b>{'+ '}<span class="mono">{rest}</span> more</b><Mark name="chevron-down" size={16} /></button>}
            {sends && <SendRow b={b} now={t} />}
            {pay.dueTotal > 0 && <PayRow total={pay.dueTotal} late={pay.late} />}
            {done.length > 0 && <button type="button" class="ow-a-today-card fold" onClick={openDone}><b>Done today</b><span class="mono n">{done.length}</span><Mark name="chevron-right" size={16} /></button>}
          </>
        ) : (
          <>
            <div class="ow-a-today-card clear"><i><Mark name="check" size={24} stroke={2.6} /></i><b>Nothing waits</b>{pay.dueTotal === 0 && <span class="mono">0 to pay today</span>}</div>
            {pay.dueTotal > 0 && <PayRow total={pay.dueTotal} late={pay.late} />}
            <Steps b={b} t={t} />
            {done.length > 0 && (
              <>
                <SectionHead title="Done today" meta={String(done.length)} />
                <div class="ow-a-today-card list">
                  {done.slice(0, DONE).map((d, i) => <DoneRow key={i} d={d} now={t} />)}
                  {done.length > DONE && <button type="button" class="ow-a-today-more" onClick={openDone}><span>{`${done.length - DONE} more`}</span><Mark name="chevron-right" size={18} /></button>}
                </div>
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}

/** Opened + in − out, stepped: the last bar ends where the hero's In hand is. */
function Steps(p: { b: AccountsBooks; t: number }): JSX.Element | null {
  const s = steps(dayMoney(p.b, dayOf(p.t))), at = (v: number) => `${Math.max(0, (v / s.top) * 100)}%`;
  if (!(s.top > 0)) return null;
  return (
    <div class="ow-a-today-card steps">
      {s.rows.map((r) => (
        <div key={r.word} class={r.tone}><span>{r.word}</span><i aria-hidden="true">{r.size > 0 && <u style={{ left: at(r.from), width: at(r.size) }} />}</i><b class="mono">{fig(r.v, false, r.tone !== 'opened')}</b></div>
      ))}
    </div>
  );
}
