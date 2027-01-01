/*
 * All decided (route `decide/done`; docs/canvas/manager/Decided.dc.html): the navy head with the tick, how many answers
 * today and the last one's time; Today's answers, one row a decision (core/manager/answers.ts), what the app did by
 * itself in grey; and Back to Today, the one end button of every flow.
 */
import type { ComponentChildren, JSX } from 'preact';
import { rowOf, type AnswerRow } from '../../../core/manager/answers.ts';
import { hm as clock } from '../../../core/manager/words.ts';
import { money } from '../../../core/money.ts';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import { nav } from '../shell/nav.ts';
import { books } from '../shell/store.ts';
import './done.css';

/** `strip`: the last answer's Undo strip, while it waits its 10 s (Decide shows All decided under it). */
export function Done(p: { strip?: ComponentChildren; params?: unknown }): JSX.Element | null {
  const b = books.value;
  if (!b) return null;
  const rows = b.done.map((d) => rowOf(d, b)), own = rows.filter((r) => !r.auto);
  return (
    <div class="mg-d mg-done" role="dialog" aria-label="All decided">
      <header class="mg-done-head">
        <span class="mg-done-tick"><Icon name="check" size={28} stroke={2.6} /></span>
        <span><h1>All decided</h1>
          {own.length > 0 ? <span class="s"><b class="mono">{own.length}</b>{` ${own.length === 1 ? 'answer' : 'answers'} today · last `}<span class="mono">{clock(Math.max(...own.map((r) => r.at)))}</span></span>
            : <span class="s">Nothing waits on you</span>}
        </span>
      </header>
      <div class="mg-d-body">
        {p.strip}
        {rows.length > 0 ? <><h2 class="mg-done-h">Today's answers</h2><ul class="mg-done-list">{rows.map((r, i) => <Line key={i} r={r} />)}</ul></>
          : !p.strip && <div class="mg-done-none"><span><Icon name="check" size={28} stroke={2.4} /></span>No answers yet today</div>}
      </div>
      <footer class="mg-done-foot"><button type="button" class="mg-done-back" onClick={() => nav.home()}>Back to Today</button></footer>
    </div>
  );
}

function Line(p: { r: AnswerRow }): JSX.Element {
  const r = p.r;
  return (
    <li class={'mg-done-li' + (r.auto ? ' auto' : '')}>
      <span class="ic"><Icon name={r.icon as IconName} size={18} stroke={2} /></span>
      <span class="w">
        <b>{r.no && <span class="mono">{r.no}</span>}{r.name}</b>
        <span>{r.word && <b>{r.word}</b>}{r.word && r.more ? ` · ${r.more}` : r.more}</span>
      </span>
      <span class="e mono">{r.fig != null && <b>{money(r.fig)}</b>}<span>{clock(r.at)}</span></span>
    </li>
  );
}
