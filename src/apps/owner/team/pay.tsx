/*
 * A month's pay, typed: the figure with its commas as it grows (team_parts.py inp).
 *   <PayInput was={600000} value={digits} onInput={setDigits}><Pill …>Save</Pill></PayInput>   600,000 struck, then what is typed
 */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { Mark } from '../parts/glyph.tsx';
import { Own } from './bits.tsx';

/** 999,999,999 at most: the server refuses more. */
const MOST = 9;
export const digitsOf = (s: string): string => s.replace(/\D/g, '').replace(/^0+/, '').slice(0, MOST);
export function FigureInput(p: { label: string; value: string; focus?: boolean; onInput: (digits: string) => void }): JSX.Element {
  const ref = useRef<HTMLInputElement>(null), shown = p.value ? money(Number(p.value)) : '';
  useEffect(() => { if (p.focus && ref.current) ref.current.focus({ preventScroll: false }); }, []);
  return (
    <input ref={ref} class="mono" aria-label={p.label} inputMode="numeric" placeholder="0" value={shown}
      onInput={(e) => {
        const el = e.target as HTMLInputElement, after = el.value.slice(el.selectionStart ?? el.value.length).replace(/\D/g, '').length, v = digitsOf(el.value), next = v ? money(Number(v)) : '';
        // The caret stays after the same digit when a comma comes or goes.
        el.value = next;
        let i = next.length;
        for (let n = after; n > 0 && i > 0; i--) if (/\d/.test(next[i - 1])) n--;
        el.setSelectionRange(i, i);
        p.onInput(v);
      }} />
  );
}
export const PayInput = (p: { was: number | null; value: string; focus?: boolean; onInput: (digits: string) => void; children?: ComponentChildren }): JSX.Element => (
  <label class="own-field"><Own icon="coins" /><span><small>Pay a month</small><span class="ow-u-team-typed">{!!p.was && <><s class="mono">{money(p.was)}</s><Mark name="arrow" size={13} stroke={2.4} /></>}<FigureInput label="Pay a month" value={p.value} focus={p.focus} onInput={p.onInput} /></span></span>{p.children}</label>
);
