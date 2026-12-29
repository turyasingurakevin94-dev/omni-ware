/*
 * Not right, once (why.py): one white card with its reasons already on it. A tap on a reason says it to the one person
 * who can fix it, named on the card, with the same 10 s of Undo. Today and Money both use it.
 *
 *   <NotRight about="bill" id="2207" reasons={billWhy(bill)} question={bill.question} />
 *
 * It draws its own states: default · pressed · sending · with them already · "Try again" · "Undo" with no signal.
 */
import type { JSX } from 'preact';
import { notRight, questionTo, type Reason } from '../../../core/supplier/rules.ts';
import type { About, Question } from '../../../core/supplier/types.ts';
import { cx } from '../../../ui/util.tsx';
import { again, day, say, saidOn, undo } from '../shell/store.ts';
import { Pill } from './bits.tsx';
import { Mark, type MarkName } from './glyph.tsx';
import { Gets, NotSent, WithWho } from './say.tsx';
import './parts.css';

const PIC: Record<Reason['icon'], MarkName> = { scale: 'scale', coins: 'coins', tag: 'tag', calendar: 'calendar', box: 'box', bank: 'bank' };

export function NotRight(p: { about: About; id: string; reasons: Reason[]; question?: Question }): JSX.Element | null {
  const d = day.value;
  if (!d) return null;
  const s = saidOn(`not:${p.about}:${p.id}`), who = questionTo(d, p.about, p.id), open = p.question && !p.question.answer;
  const picked = s && s.say.kind === 'question' ? s.say.why : null, live = !!s && s.state !== 'held', state = s ? s.state : open ? 'off' : '';
  return (
    <>
      {state === 'refused' && <NotSent said={s} />}
      <section class="su-card su-not">
        <div class={cx('h', live && 'tall')}>
          <Mark name="warning" size={19} /><h2>Not right?</h2>
          {state === 'refused' && s ? (s.code ? null : <Pill icon="retry" onClick={() => { void again(s.key); }}>Try again</Pill>) : state === 'kept' && s ? <Pill icon="revert" line onClick={() => { undo(s.key); }}>Undo</Pill>
            : state === 'sending' ? <span class="busy">Sending</span> : state === 'off' || state === 'held' ? <WithWho who={[who]} /> : <Gets who={[who]} />}
        </div>
        <div class="why">
          {p.reasons.map((r) => {
            const on = live && r.why === picked;
            return (
              <button type="button" key={r.why} class={cx(on && 'on', !!state && !on && 'dim', r.word.length > 7 && p.reasons.length > 3 && 'long')} disabled={!!state && !(state === 'refused' && s && s.code)}
                onClick={() => { say({ kind: 'question', about: p.about, id: p.id, why: r.why }, notRight(r)); }}>
                <Mark name={on && state === 'sending' ? 'spin' : on && state === 'kept' ? 'clock' : PIC[r.icon]} size={19} />{r.word}
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}
