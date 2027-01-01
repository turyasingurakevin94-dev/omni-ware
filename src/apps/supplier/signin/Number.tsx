/*
 * "Your phone" (docs/canvas/supplier-agent/tools/small.py, number): +256 and nine figures, typed with the phone's own keyboard.
 * The ninth moves on to the PIN; there the box stands quiet above the dots, and a tap changes it.
 */
import type { JSX } from 'preact';
import { TypeOver } from '../../../ui/TypeOver.tsx';
import { cx } from '../../../ui/util.tsx';
import { Mark } from '../parts/glyph.tsx';
import { numberShown } from './rules.ts';
import './signin.css';

export function NumberBox(p: { figures: string; shown: boolean; tone?: '' | 'bad' | 'quiet'; here?: boolean; onChange?: () => void; onType?: (digits: string) => void }): JSX.Element {
  const c = cx('ow-u-signin-number', p.tone), inside = <><Mark name="mobile" size={22} stroke={2} /><span class="mono">+256</span><span class="mono"><b>{numberShown(p.figures, p.shown)}</b>{p.here && <i aria-hidden="true" />}</span></>;
  return p.onChange ? <button type="button" class={c} aria-label="Change your phone number" onClick={p.onChange}>{inside}<Mark name="edit" size={18} stroke={2.4} class="edit" /></button> : p.onType ? <div class={cx(c, 'ow-typeon')}>{inside}<TypeOver label={`Your phone number after +256, ${p.figures.length} of 9 typed`} value={p.figures} code max={15} auto onChange={p.onType} /></div>
      : <div class={c} role="img" aria-label={`${p.figures.length} of 9 typed`}>{inside}</div>;
}
