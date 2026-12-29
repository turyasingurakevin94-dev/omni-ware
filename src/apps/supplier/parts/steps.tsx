/*
 * What happens next, shown (parts.py steps, money_line, steps_done). A step that happened is ticked; the one going on
 * keeps its picture, lit; being with someone is a solid ring; what is to come is a dashed outline.
 *
 *   <Steps done={2} now={1} times={['09:17', '11:45']} dark />           Yes → Coming → Ready → Collected → Checked in
 *   <Steps done={1} now={1} chain={[['Sent', 'send'], ['With Moses', <Face … />], ['Price saved', 'check']]} />
 *   <Chain><Steps … /><MoneyLine … /></Chain>                            its white card, the words close to the edges
 *   <MoneyLine words="Denis pays cash" when="when collected" />
 *   <StepsDone first={['Yes', '09:17']} last={['Checked in', '14:55']} />   the whole track folded to one line
 */
import type { ComponentChildren, JSX } from 'preact';
import type { Pickup } from '../../../core/supplier/types.ts';
import { hm } from '../../../core/supplier/rules.ts';
import { cx } from '../../../ui/util.tsx';
import { Mark, type MarkName } from './glyph.tsx';
import './steps.css';

export type Step = [word: string, picture: MarkName | JSX.Element];
export const PICKUP: Step[] = [['Yes', 'hand'], ['Coming', 'truck'], ['Ready', 'box'], ['Collected', 'out'], ['Checked in', 'shop']];
/** The pickup's own times, in order; how many are done. */
export function pickupTimes(p: Pickup): string[] {
  const s = p.steps, all = [s.yes, s.coming, s.ready, s.collected, s.checkedIn], n = all.indexOf(undefined);
  return all.slice(0, n < 0 ? 5 : n).map((x) => hm(x as string));
}

export function Steps(p: { done: number; now?: number | null; times?: string[]; dark?: boolean; chain?: Step[] }): JSX.Element {
  const ch = p.chain || PICKUP, last = ch.length - 1, times = p.times || [];
  // Each place is halfway between even circles and even gaps between the words: the words never crowd, the circles look even.
  const wd = ch.map(([w]) => Math.max(36, w.length * 5.7)), sum = (n: number) => wd.slice(0, n).reduce((a, b) => a + b, 0), a = wd[0] / 2 + 8, z = wd[last] / 2 + 8, tot = sum(ch.length) + 16;
  const px = (i: number) => ((a - ((a + z) * i) / last) + (8 + sum(i) + wd[i] / 2 - (tot * i) / last)) / 2, at = (i: number) => `calc(${(100 * i) / last}% + ${px(i).toFixed(1)}px)`;
  return (
    <ol class={cx('su-steps', p.dark && 'dark', times.some(Boolean) && 'timed')}>
      {ch.map(([w, pic], i) => {
        const held = i === p.now && w.startsWith('With '), done = i < p.done && !held, on = done && i === p.now;
        const lit = done || held, tick = done && !(on && i < last);
        return (
          <li key={w} aria-current={held || on ? 'step' : undefined}>
            {i > 0 && <i class={lit ? 'lit' : undefined} style={{ left: `calc(${at(i - 1)} + 23px)`, width: `calc(${100 / last}% + ${(px(i) - px(i - 1) - 46).toFixed(1)}px)` }} />}
            <span class={cx('at', held ? 'held' : on ? 'on' : done && 'done')} style={{ left: at(i) }}>
              <span class="dot">{tick ? <Mark name="check" size={18} stroke={2.4} /> : typeof pic === 'string' ? <Mark name={pic} size={18} stroke={2.4} /> : pic}</span>
              <b>{w}</b>{times[i] && <small class="mono">{times[i]}</small>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
export const Chain = (p: { children: ComponentChildren }): JSX.Element => <section class="su-card su-chain">{p.children}</section>;
export function MoneyLine(p: { words: string; when: string; dark?: boolean }): JSX.Element {
  return <div class={cx('su-moneyline', p.dark && 'dark')}><Mark name="cash" size={20} stroke={2.2} /><b>{p.words}</b><span>{p.when}</span></div>;
}
export function StepsDone(p: { first: [string, string]; last: [string, string]; count?: number }): JSX.Element {
  return (
    <div class="su-stepsdone">
      <div aria-hidden="true">{Array.from({ length: p.count || 5 }, (_x, i) => [i > 0 && <i key={`l${i}`} />, <span key={i}><Mark name="check" size={14} stroke={3} /></span>])}</div>
      <p>{[p.first, p.last].map(([w, t]) => <span key={w}><b>{w}</b><small class="mono">{t}</small></span>)}</p>
    </div>
  );
}
