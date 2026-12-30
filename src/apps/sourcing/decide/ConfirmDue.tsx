/*
 * A supplier's old prices to confirm, on their own popup (canvas "Confirm today's prices", Kevin, 30 Dec 2026):
 * typing the price of an ask, the sheet keeps one line for them; a tap opens the popup, each price Same or New
 * price, one Save. Nothing is confirmed that he did not open and save.
 *
 *   <ConfirmLine rows={due} done={n} on={…} />      "Confirm today's prices   Y12 · Y10   2 ›", then "✓ Confirmed"
 *   openConfirm({ s, rows, onDone })                the popup
 */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { firstWord } from '../../../core/names.ts';
import { ageDays, moved } from '../../../core/sourcing/prices.ts';
import type { PriceRow, Supplier } from '../../../core/sourcing/types.ts';
import { Button } from '../../../ui/Button.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { LightSheet, sheet } from '../../../ui/sheet.tsx';
import { cx } from '../../../ui/util.tsx';
import { act, now } from '../shell/store.ts';
import { Seg } from './parts.tsx';

export const num = (s: string): number => Number(s.replace(/\D/g, '')) || 0;
const digits = (s: string): string => { const n = num(s); return n ? fig(n) : ''; };

/** A figure field: digits only, written with commas, focused when it opens. */
export function FigInput(p: { focus?: boolean; label: string; value: string; on: (v: string) => void }): JSX.Element {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (p.focus && ref.current) ref.current.focus(); }, []);
  return <input ref={ref} class="mono" inputMode="numeric" aria-label={p.label} placeholder="—" value={digits(p.value)} onInput={(e) => p.on((e.target as HTMLInputElement).value)} />;
}

/** A moved figure: "Price up +500". */
export function Moved(p: { was: number; n: number }): JSX.Element | null {
  const m = p.n ? moved(p.was, p.n) : null;
  return m && <span class={cx('ow-s-decide-move', m)}><Icon name={m === 'up' ? 'arrow-up' : 'arrow-down'} size={16} stroke={2.2} /><b>{m === 'up' ? 'Price up' : 'Price down'}</b><span class="mono">{`${m === 'up' ? '+' : '−'}${fig(Math.abs(p.n - p.was))}`}</span></span>;
}

export function ConfirmLine(p: { rows: PriceRow[]; done: number; on: () => void }): JSX.Element {
  const inner = (
    <>
      <b class="t">Confirm today’s prices</b>
      {p.done ? <span class="ok"><Icon name="check" size={18} stroke={2.4} />Confirmed</span>
        : <><span class="mono w">{p.rows.map((r) => firstWord(r.item)).join(' · ')}</span><b class="mono">{p.rows.length}</b><Icon name="chevron-right" size={18} stroke={2} /></>}
    </>
  );
  return p.done ? <div class="ow-s-decide-confirm" role="status">{inner}</div>
    : <button type="button" class="ow-s-decide-confirm" aria-label={`Confirm today’s prices: ${p.rows.length}`} onClick={p.on}>{inner}</button>;
}

function Popup(p: { s: Supplier; rows: PriceRow[]; onDone: (n: number) => void }): JSX.Element {
  const [typed, setTyped] = useState<Record<string, string | null>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  // null: the same; a text: a new price, saved once it has a figure.
  const at = (id: string): string | null => typed[id] ?? null;
  const missing = p.rows.some((r) => at(r.id) != null && !num(at(r.id) as string));
  const save = async () => {
    setBusy(true); setErr('');
    try {
      await act('pricesChecked', p.s.id, p.rows.map((r) => ({ priceId: r.id, price: at(r.id) != null ? num(at(r.id) as string) : null })));
      p.onDone(p.rows.length);
      sheet.close();
    } catch (e) { setBusy(false); setErr(String((e as Error).message || e)); }
  };
  return (
    <LightSheet ground title="Confirm today’s prices" titleSize={18} sub={<span class="ow-s-decide-popsub">{`${p.s.name} · ${p.rows.length} old prices`}</span>} onClose={() => sheet.close()} pad="8px 16px 20px" gap={8}
      foot={<Button kind="navy" icon="check" stroke={2.4} state={busy ? 'sending' : missing ? 'disabled' : 'idle'} onClick={() => { void save(); }}>{busy ? 'Sending…' : missing ? 'Type the price' : 'Save'}</Button>}>
      {err && <div class="ow-s-decide-err" role="alert"><Icon name="warning" size={16} stroke={2.2} /><b>Not saved</b><span>{err}</span></div>}
      {p.rows.map((r) => {
        const v = at(r.id), age = ageDays(r, now.value);
        return (
          <div key={r.id} class="ow-s-decide-duec tall">
            <div class="h">
              <span class="t"><b>{r.item}</b><span class="mono">{`${fig(r.cost)} · ${age == null ? 'never' : age + ' d'}`}</span></span>
              <Seg label={r.item} small value={v == null ? 'same' : 'new'} items={[{ id: 'same', word: 'Same' }, { id: 'new', word: 'New price' }]} on={(x) => setTyped({ ...typed, [r.id]: x === 'new' ? v ?? '' : null })} />
            </div>
            {v != null && (
              <label class={cx('ow-s-decide-fig', 'sm', !num(v) && 'empty')}>
                <FigInput focus label={`New price for ${r.item}`} value={v} on={(x) => setTyped({ ...typed, [r.id]: x })} />
                <span>{`UGX a ${r.unit === 'pc' ? 'piece' : r.unit}`}</span>
              </label>
            )}
            {v != null && <Moved was={r.cost} n={num(v)} />}
          </div>
        );
      })}
    </LightSheet>
  );
}

export function openConfirm(o: { s: Supplier; rows: PriceRow[]; onDone: (n: number) => void }): void {
  sheet.open(() => <Popup {...o} />, { label: 'Confirm today’s prices' });
}
