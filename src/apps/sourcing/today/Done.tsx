/*
 * What finished (board Today p4 "Nothing waits on you", Clean p2–p4 "Done"): one card, a row per thing done,
 * newest first, with who was told (bell) or what their app shows (eye).
 *
 *   DoneCard     the day's asks: Listed · Not found · Found · handed to Denis (core doneToday)
 *   CleanDoneCard  Clean-up's Done: what Moses tidied today, from the day's log (core moves.ts, shell/daylog.ts)
 */
import type { ComponentChildren, JSX } from 'preact';
import { firstWord } from '../../../core/names.ts';
import { doneToday, WORD } from '../../../core/sourcing/rules.ts';
import type { SourcingBooks } from '../../../core/sourcing/types.ts';
import { whenShort } from '../../../core/time.ts';
import { Icon } from '../../../ui/icons.tsx';
import { cx } from '../../../ui/util.tsx';
import type { CleanMove } from '../../../core/sourcing/moves.ts';
import { Sees } from '../parts/marks.tsx';
import { Mono } from './Row.tsx';

function Line(p: { ok: boolean; name: string; right: string; children?: ComponentChildren }): JSX.Element {
  return (
    <div class="ow-s-today-done-row">
      <span class={cx('ic', p.ok && 'ok')} aria-hidden="true"><Icon name={p.ok ? 'check' : 'close'} size={14} stroke={2.4} /></span>
      <span class="name">{p.name}</span>
      <span class="mono at">{p.right}</span>
      {p.children && <span class="more">{p.children}</span>}
    </div>
  );
}

/** `head`: "Nothing waits on you" (the all-clear card) or none (Done today, opened). */
export function DoneCard(p: { b: SourcingBooks; now: number; head?: string }): JSX.Element {
  const { b, now } = p;
  const ruth = b.team.find((m) => m.role === 'manager');
  const list = doneToday(b, now);
  return (
    <div class="ow-s-today-done" role="list" aria-label={p.head || 'Done today'}>
      {p.head && (
        <span class="ow-s-today-done-h">
          <span class="ok" aria-hidden="true"><Icon name="check" size={14} stroke={2.4} /></span>
          <span>{p.head}</span>
        </span>
      )}
      {list.map(({ ask: a, stage, at }, i) => {
        const asker = a.askers.find((x) => x.kind === 'sales' || x.kind === 'agent' || x.kind === 'buyer');
        const t = whenShort(at, now);
        return (
          <div key={a.id} role="listitem">
            {(i > 0 || p.head) && <i class="ow-s-today-done-sep" aria-hidden="true" />}
            {stage === 'dropped' ? (
              <Line ok={false} name={a.name} right={`${WORD.dropped} · ${t}`}><Mono>{a.dropped ? a.dropped.reason : ''}</Mono></Line>
            ) : stage === 'handed' ? (
              <Line ok name={a.name} right={`${WORD.found} · ${t}`}>
                {asker && <Mono>{`Handed to ${firstWord(asker.name)}`}</Mono>}
                {asker && <Sees bell who={firstWord(asker.name)} word={WORD.found} />}
              </Line>
            ) : (
              <Line ok name={a.name} right={`${WORD.listed} · ${t}`}>
                {asker && <Sees bell who={firstWord(asker.name)} word={WORD.listed} />}
                {ruth && a.idea != null && <Sees bell who={firstWord(ruth.name)} word="Your markup idea" />}
              </Line>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function CleanDoneCard(p: { list: CleanMove[]; now: number }): JSX.Element {
  return (
    <div class="ow-s-today-done" role="list" aria-label="Clean-up done">
      {p.list.map((x, i) => (
        <div key={x.key} role="listitem">
          {i > 0 && <i class="ow-s-today-done-sep" aria-hidden="true" />}
          <Line ok name={x.title} right={whenShort(x.at, p.now)}>
            {x.sub && <Mono>{x.sub}</Mono>}
            {x.eye && <Sees who={x.eye.who} word={x.eye.word} />}
          </Line>
        </div>
      ))}
    </div>
  );
}
