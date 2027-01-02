/*
 * S02 · How they paid (LANGUAGE.md §5.2 S02): the amount, the method, and the
 * transaction ID of a Mobile or Bank payment.
 *
 *   <AmountField who="Kato pays now" value={420000} options={[{ word: 'All', amount: 420000, on: … }]} onOther={…} chosen={0} />
 *   <MethodPicker value="cash" onChange={setMethod} />          on light (Take payment)
 *   <MethodPicker navy value="cash" onChange={setMethod} />     inside the dock (a counter sale)
 *   <RefField value={ref} ok={ref.length >= 6} onInput={setRef} onPaste={paste} />                  Mobile and Bank
 */
import type { JSX, RefObject } from 'preact';
import type { Method } from '../core/types.ts';
import { Icon, type IconName } from './icons.tsx';
import { money } from '../core/money.ts';
import { fig } from './Money.tsx';
import { cx, type Fig } from './util.tsx';
import './paymethod.css';

const METHODS: [Method, string, IconName][] = [['cash', 'Cash', 'cash'], ['momo', 'Mobile', 'mobile'], ['bank', 'Bank', 'bank']];

/** Cash · Mobile · Bank, a radio group: on light, the chosen one navy; on navy (the dock), white. */
export function MethodPicker(p: { value: Method; onChange: (m: Method) => void; navy?: boolean; dim?: boolean }): JSX.Element {
  return (
    <div role="radiogroup" aria-label="How they paid" class={cx('ow-methods', p.navy && 'navy', p.dim && 'ow-dim')}>
      {METHODS.map(([m, word, icon]) => (
        <button key={m} type="button" role="radio" aria-checked={p.value === m} class={cx('ow-method', p.value === m && 'on')} onClick={() => p.onChange(m)}>
          <Icon name={icon} size={18} />{word}
        </button>
      ))}
    </div>
  );
}

export interface AmountFieldProps {
  /** "Kato pays now". */
  who: string;
  value: Fig;
  /** The quick amounts ("All 420,000"). */
  options: { word: string; amount: Fig; on: () => void }[];
  /** Which option is chosen; null: Other. */
  chosen: number | null;
  onOther: () => void;
}

/** The amount as a big mono field, with "All 420,000 / Other" under it. */
export function AmountField(p: AmountFieldProps): JSX.Element {
  return (
    <div class="ow-amount">
      <span class="ow-amount-k">{p.who}</span>
      <span class="ow-amount-v mono" aria-live="polite">{fig(p.value)}</span>
      <div class="ow-amount-opts">
        {p.options.map((o, i) => (
          <button key={i} type="button" class="ow-amount-o" aria-pressed={p.chosen === i} onClick={o.on}>
            <span class={cx(p.chosen === i && 'on')}>{o.word}<b class="mono">{fig(o.amount)}</b></span>
          </button>
        ))}
        <button type="button" class="ow-amount-o" aria-pressed={p.chosen == null} onClick={p.onOther}><span class={cx(p.chosen == null && 'on')}>Other</span></button>
      </div>
    </div>
  );
}


/** The missing money as the notes still to come (KC07: one dashed 2,000); under 1,000 counts as a 1,000. */

/** The transaction ID (Mobile, Bank): amber until it is in, mint with a tick once it is; Paste reads their SMS (KC08, KC09). */
export function RefField(p: { value: string; ok: boolean; onInput: (v: string) => void; onPaste?: () => void }): JSX.Element {
  return (
    <label class={cx('ow-ref', p.ok && 'ok')}>
      <span class="ow-ref-t">
        <span>Transaction ID</span>
        <input type="text" inputmode="numeric" aria-label="Transaction ID" placeholder="Type the ID" value={p.value} autocomplete="off" spellcheck={false}
          onInput={(e) => p.onInput((e.target as HTMLInputElement).value)} />
      </span>
      {p.ok ? <span aria-hidden="true" class="ow-ref-ok"><Icon name="check" size={14} stroke={3.2} /></span>
        : p.onPaste && <button type="button" class="ow-ref-paste" aria-label="Paste the ID" onClick={(e) => { e.preventDefault(); (p.onPaste as () => void)(); }}><span>Paste</span></button>}
    </label>
  );
}

/** The amount as a field you type in (CU15, CU30–CU36): 56 tall, a 2 px ink outline, "UGX" small before the figure in mono 26/600, written with commas as it is typed. */
/** The whole shillings in what was typed: "420,000" → 420000. */
export function digits(s: string): number {
  const d = String(s || '').replace(/\D/g, '');
  return d ? Math.min(Number(d), 999999999) : 0;
}

export function AmountInput(p: { value: number; label: string; onInput: (v: number) => void; inputRef?: RefObject<HTMLInputElement> }): JSX.Element {
  return (
    <label class="ow-amt-in">
      <span>UGX</span>
      <input ref={p.inputRef} type="text" inputMode="numeric" class="mono" aria-label={p.label} value={p.value ? money(p.value) : ''}
        onInput={(e) => { const el = e.target as HTMLInputElement, v = digits(el.value); el.value = v ? money(v) : ''; p.onInput(v); }} />
    </label>
  );
}
