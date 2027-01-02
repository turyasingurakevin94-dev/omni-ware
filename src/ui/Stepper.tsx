/*
 * P12b · The stepper (LANGUAGE.md §3 P12b): a #F7F5F2 track, 44 tall;
 * fewer and more are 44 × 44 buttons; the number in mono with its unit; tapped, it is typed.
 * It really counts: it calls onChange with the new number, never below min.
 *
 *   <Stepper value={qty} unit="pc" onChange={setQty} />
 *   <Stepper value={2} unit="of 3" min={1} max={3} onChange={…} />     a return: how many come back
 *   <Stepper value={1} unit="tin" bin onChange={…} />                    at 1 the fewer is a bin, "Take it off" (the counter)
 */
import { unitsOf } from '../core/names.ts';
import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { Icon } from './icons.tsx';
import './stepper.css';

export interface StepperProps {
  value: number;
  unit: string;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** "Fewer"/"More" by default; the item's name makes them say what they change. */
  what?: string;
  /** At 1, fewer is a bin, "Take it off" (KC03, KC10): it calls onChange(0). */
  bin?: boolean;
}

export function Stepper(p: StepperProps): JSX.Element {
  const min = p.min ?? 0, max = p.max ?? Infinity, step = p.step || 1;
  const set = (n: number) => p.onChange(Math.max(min, Math.min(max, n)));
  const last = p.bin && p.value <= 1;
  // A wholesale count is typed, not tapped 60 times: the number opens as a field; nothing typed leaves it as it was (LINEUP Sa-10).
  // Each digit counts at once, so the total under it is never the old one (Sa-37); emptied, it goes back to what it was.
  const [typed, setTyped] = useState<string | null>(null), was = useRef(p.value);
  const type = (v: string) => { setTyped(v); set(Number(v) > 0 ? Number(v) : was.current); };
  return (
    <div class="ow-stepper" role="group" aria-label={p.what ? `How many ${p.what}` : 'How many'}>
      <button type="button" aria-label={last ? 'Take it off' : p.what ? `Fewer ${p.what}` : 'Fewer'} disabled={!last && p.value <= min} onClick={() => (last ? p.onChange(0) : set(p.value - step))}>
        {last ? <Icon name="trash" size={18} stroke={2} /> : <Icon name="minus" size={18} stroke={2.2} />}
      </button>
      {typed == null
        ? <button type="button" class="mono n" aria-label={`${p.value}${p.unit ? ' ' + unitsOf(p.value, p.unit) : ''}. Tap to type how many`} onClick={() => { was.current = p.value; setTyped(''); }}>{p.value}<span class="ow-word">{unitsOf(p.value, p.unit || '')}</span></button>
        : <input class="mono n" type="text" inputMode="numeric" enterKeyHint="done" autoComplete="off" maxLength={5} placeholder={String(p.value)} aria-label={p.what ? `How many ${p.what}` : 'How many'}
          value={typed} ref={(el) => { if (el && document.activeElement !== el && typed === '') el.focus(); }}
          onInput={(e) => type((e.target as HTMLInputElement).value.replace(/\D/g, ''))}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
          onBlur={() => setTyped(null)} />}
      <button type="button" aria-label={p.what ? `More ${p.what}` : 'More'} disabled={p.value >= max} onClick={() => set(p.value + step)}><Icon name="plus" size={18} stroke={2.2} /></button>
    </div>
  );
}
