/*
 * The pieces of Take payment: the big amount, what they gave and what goes back, the reference field, the bills it
 * pays, the receipt switch, and who owes the rest of a walk-in's order.
 */
import { billNo } from '../../../core/owing.ts';
import type { ComponentChildren, JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { Duo, Icon, phSearch, phWhatsapp } from '../../../ui/icons.tsx';
import { digits } from '../../../ui/PayMethod.tsx';
import { cx } from '../../../ui/util.tsx';
import { money } from '../../../core/money.ts';
import { counted, TINTS } from '../../../core/names.ts';
import type { Tint } from '../../../core/types.ts';

/**
 * The one big figure: what they pay now, typed where it stands, and in one line what it does to what they owe.
 * "All" comes back when the figure is not all of it.
 */
export function PayHero(p: { who: string; value: number; line: string; tone: 'good' | 'warn' | 'quiet'; all: number | null; onAll: () => void; onInput: (v: number) => void }): JSX.Element {
  const t = p.value ? money(p.value) : '', el = useRef<HTMLInputElement>(null);
  return (
    <div class="cu-hero">
      <label class="cu-hero-v">
        <span>UGX</span>
        <input ref={el} type="text" inputMode="numeric" class={cx('mono', t.length > 9 && 'long')} style={{ width: `${Math.max(1, t.length)}ch` }} aria-label={`Amount ${p.who} pays now`} placeholder="0" value={t}
          onFocus={(e) => (e.target as HTMLInputElement).select()}
          onInput={(e) => { const x = e.target as HTMLInputElement, v = digits(x.value); x.value = v ? money(v) : ''; p.onInput(v); }} />
        <span aria-hidden="true" class="cu-hero-pen"><Icon name="pen" size={16} stroke={2.2} /></span>
      </label>
      <div class="cu-hero-l">
        <span aria-live="polite" class={p.tone}>{p.tone === 'good' && <Icon name="check" size={14} stroke={3} />}{p.line}</span>
        {p.all != null && <button type="button" onClick={p.onAll}><span>All <b class="mono">{money(p.all)}</b></span></button>}
      </div>
    </div>
  );
}

/** They gave: the exact money or the next notes, then the change, large, or the deposit they keep with the shop. */
export function GaveCard(p: { given: number | 'exact'; notes: number[]; onGiven: (v: number | 'exact') => void; children?: ComponentChildren }): JSX.Element {
  return (
    <div class="cu-card">
      <span class="cu-card-k">They gave</span>
      <div role="radiogroup" aria-label="They gave" class="cu-notes">
        <button type="button" role="radio" aria-checked={p.given === 'exact'} onClick={() => p.onGiven('exact')}>Exact</button>
        {p.notes.map((n) => <button key={n} type="button" role="radio" aria-checked={p.given === n} class="mono" onClick={() => p.onGiven(n)}>{money(n)}</button>)}
      </div>
      {p.children}
    </div>
  );
}

/** What is over: change to give, or a deposit when they say keep it (customers only). */
export function OverRow(p: { amount: number; how: 'change' | 'deposit'; onHow: ((h: 'change' | 'deposit') => void) | null }): JSX.Element {
  const on = p.onHow;
  return (
    <div class="cu-back">
      <span class="cu-back-t"><span>{p.how === 'deposit' ? 'Their next bill uses it' : 'Give back'}</span><b class="mono">{money(p.amount)}</b></span>
      {on && (
        <div role="radiogroup" aria-label={`The ${money(p.amount)} over`} class="cu-back-o">
          <button type="button" role="radio" aria-checked={p.how === 'change'} onClick={() => on('change')}>Give change</button>
          <button type="button" role="radio" aria-checked={p.how === 'deposit'} onClick={() => on('deposit')}>Deposit</button>
        </div>
      )}
    </div>
  );
}

/** The receipt on their WhatsApp, on or off. */
export function ReceiptRow(p: { on: boolean; label: string; toggle: () => void }): JSX.Element {
  return (
    <button type="button" role="switch" aria-checked={p.on} aria-label={p.label} class="cu-rc" onClick={p.toggle}>
      <Duo i={phWhatsapp} size={22} color="#0F6B43" /><span>Send the receipt</span><span aria-hidden="true" class="cu-rc-s"><span /></span>
    </button>
  );
}

/** The transaction ID (Mobile: needed, Q6) or the bank reference (if there is one). */
export function RefField(p: { label: string; value: string; placeholder: string; warn: string | null; onInput: (v: string) => void }): JSX.Element {
  return (
    <div class="cu-ref-w">
      <label class={cx('cu-ref', p.warn && 'warn')}>
        <span>{p.label}</span>
        <input type="text" autocomplete="off" class="mono" aria-label={p.label} placeholder={p.placeholder} value={p.value} onInput={(e) => p.onInput((e.target as HTMLInputElement).value)} />
      </label>
      {p.warn && <span class="cu-ref-warn"><Icon name="warning" size={14} stroke={2.2} />{p.warn}</span>}
    </div>
  );
}

export interface PaysRow { id: number; day: string; age: number; undated: boolean; left: number; applied: number; on: boolean; /** A live order held for the money, not a bill (SL30's #0551). */ order?: boolean }

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dm = (day: string) => { const d = new Date(day + 'T00:00:00Z'); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };

/** Which bills it pays, when there is more than one: a tick each; only a bill it does not clear says what stays. */
export function PaysCard(p: { rows: PaysRow[]; onToggle: (id: number) => void }): JSX.Element {
  return (
    <div class="cu-card cu-pays">
      <span class="cu-card-k">What it pays</span>
      {p.rows.map((r) => {
        const hit = r.on && r.applied > 0, rest = r.left - r.applied;
        return (
          <button key={r.id} type="button" role="checkbox" aria-checked={r.on} aria-label={`${billNo(r.id)}, ${money(r.left)}`} class={cx('cu-pay-row', !hit && 'off')} onClick={() => p.onToggle(r.id)}>
            <span aria-hidden="true" class={cx('cu-tick', r.on && 'on')}>{r.on && <Icon name="check" size={13} stroke={3.2} />}</span>
            <span class="cu-pay-t"><b>{billNo(r.id)}</b><span>{r.order ? 'not billed yet' : r.undated ? 'no date' : r.age > 0 ? `${dm(r.day)} · ${counted(r.age, 'day')}` : 'today'}</span></span>
            <span class="cu-pay-v"><b class="mono">{money(r.left)}</b>{r.on && rest > 0 && <span>{hit ? <><span class="mono">{money(rest)}</span> left</> : 'not this time'}</span>}</span>
          </button>
        );
      })}
    </div>
  );
}

export interface WhoOpt { id: string; initials: string; tint: Tint; name: string; sub: string; owes: number }

/** "6,000 left · who owes it?": the likely ones, the chosen one's share with its credit charge, and where it leaves them. */
export function WhoCard(p: { left: number; opts: WhoOpt[]; chosen: string | null; onPick: (id: string) => void; onFind: () => void; share: number; credit: { owes: number; limit: number | null; label: string } | null }): JSX.Element {
  return (
    <div class="cu-who-card">
      <span class="cu-who-h"><span><b class="mono">{money(p.left)}</b> left · who owes it?</span>
        <button type="button" aria-label="Find someone else" onClick={p.onFind}><Duo i={phSearch} size={18} color="#5F6980" /></button></span>
      <div role="radiogroup" aria-label="Who owes the rest" class="cu-who-list">
        {p.opts.map((o) => {
          const t = TINTS[o.tint], on = p.chosen === o.id, cr = p.credit;
          return [
            <button key={o.id} type="button" role="radio" aria-checked={on} onClick={() => p.onPick(o.id)}>
              <span aria-hidden="true" class="cu-who-av" style={{ background: t.bg, color: t.fg }}>{o.initials}</span>
              <span class="cu-who-t"><span>{o.name}</span><span>{o.sub}</span></span>
              {on && <span class="mono cu-who-amt">{money(p.share)}</span>}
              <span aria-hidden="true" class={cx('cu-choice-dot', on && 'on')}>{on && <Icon name="check" size={13} stroke={3.2} />}</span>
            </button>,
            // What the chosen one would owe, under their own row.
            on && cr && cr.limit ? (
              <span key={`${o.id}-credit`} role="img" aria-label={cr.label} class="cu-who-credit">
                <span aria-hidden="true"><span style={{ flex: Math.round(cr.owes / 1000) }} /><span style={{ flex: Math.max(1, Math.round(p.share / 1000)) }} /><span style={{ flex: Math.max(0, Math.round((cr.limit - cr.owes - p.share) / 1000)) }} /></span>
                <span>{'then owes '}<b class="mono">{money(cr.owes + p.share)}</b>{` of ${cr.limit >= 1e6 ? `${cr.limit / 1e6}M` : money(cr.limit)}`}</span>
              </span>
            ) : null,
          ];
        })}
      </div>
    </div>
  );
}
