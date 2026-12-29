/*
 * A supplier says a bill is not right (docs/canvas/supplier-shop-side, Accounts 2 and 3). It opens on what the bill
 * says; "We owe" follows what is changed. One button: Leave it, then Correct to 72. Each has its 10 s Undo on the
 * page it goes back to.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { dueDay } from '../../../core/accounts/pay.ts';
import { fixedBill, fixKind, whyWord, type FixKind, type Typed } from '../../../core/accounts/question.ts';
import type { AccountsBooks, BillLine, SupplierBill, SupplierQuestion } from '../../../core/accounts/types.ts';
import { firstWord, plural } from '../../../core/names.ts';
import { addDays, dayLabel, dayOf, whenShort } from '../../../core/time.ts';
import { Button } from '../../../ui/Button.tsx';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { Mark, Told } from '../parts/glyph.tsx';
import { Keys } from '../parts/plus.tsx';
import { nav } from '../shell/nav.ts';
import { now, tap, waitingFor } from '../shell/store.ts';
import { closeThen, Foot, SupplierHead } from './parts.tsx';
import { countOf } from './rules.ts';
import './notright.css';

interface StepProps { value: string; under: string; less: string; more: string; onLess?: () => void; onMore: () => void; /** The figure is typed: a tap on it opens the keys. */ type?: () => void; hot?: boolean; label?: string }
/** − the figure +, as drawn: 52 px each. */
function Step(p: StepProps): JSX.Element {
  const mid = <><b class="mono">{p.value}</b><small>{p.under}</small></>;
  return (
    <div class="ow-a-bills-step">
      <button type="button" class="b" aria-label={p.less} disabled={!p.onLess} onClick={p.onLess}><Mark name="minus" size={22} stroke={2.4} /></button>
      {p.type ? <button type="button" class={cx('v', p.hot && 'hot')} aria-label={p.label} aria-pressed={!!p.hot} onClick={p.type}>{mid}</button> : <span class="v day" aria-live="polite">{mid}</span>}
      <button type="button" class="b" aria-label={p.more} onClick={p.onMore}><Mark name="plus" size={22} stroke={2.4} /></button>
    </div>
  );
}

function LineCard(p: { l: BillLine; kind: FixKind; v: number; hot: boolean; onHot: () => void; put: (v: number) => void }): JSX.Element {
  const { l, v } = p, was = p.kind === 'qty' ? l.qty : l.price || 0, moved = v !== was;
  if (p.kind === 'price') {
    return (
      <div class="ow-a-bills-fix"><span class="h"><b>{l.name}</b><small class="mono">× {countOf(l)}</small></span>
        <button type="button" class={cx('ow-a-bills-each', p.hot && 'hot')} aria-label={`Price each, ${l.name}`} aria-pressed={p.hot} onClick={p.onHot}><b class="mono">{fig(v)}</b><small>{moved ? <>was <span class="mono">{fig(was)}</span></> : 'each, on the bill'}</small></button></div>
    );
  }
  return (
    <div class="ow-a-bills-fix"><span class="h"><b>{l.name}</b><small class="mono">× {fig(l.price || 0)}</small></span>
      <Step value={v.toLocaleString('en-US')} under={moved ? `was ${was.toLocaleString('en-US')}` : `${l.unit ? plural(v, l.unit) : ''} on the bill`.trim()} less={`One less, ${l.name}`} more={`One more, ${l.name}`}
        onLess={v > 0 ? () => p.put(Math.max(0, v - 1)) : undefined} onMore={() => p.put(v + 1)} type={p.onHot} hot={p.hot} label={`How many, ${l.name}`} /></div>
  );
}

/** "72", "39,000", "Tue 27 Oct"; two lines changed: what the bill comes to. */
function toWord(kind: FixKind, x: SupplierBill, typed: Typed, due: string | null, total: number): string {
  if (kind === 'due') return due ? dayLabel(due) : '';
  const on = x.lines.map((l, i) => ({ v: typed[i], was: l[kind] })).filter((y) => y.v != null && y.v !== y.was);
  return on.length === 1 ? fig(on[0].v) : fig(total);
}

export function NotRight(p: { b: AccountsBooks; q: SupplierQuestion }): JSX.Element | null {
  const { b, q } = p, x = b.bills.find((y) => y.id === q.ref), kind = fixKind(b, q) || 'qty', today = dayOf(now.value);
  const [typed, setTyped] = useState<Typed>({}), [day, setDay] = useState<string | null>(null), [keys, setKeys] = useState('');
  const [hot, setHot] = useState<number | null>(kind === 'price' && x && x.lines.length === 1 ? 0 : null);
  if (!x) return null;
  const s = b.suppliers.find((y) => y.id === q.supplierId), who = s ? firstWord(s.name) : 'The supplier';
  const f = fixedBill(b, x, kind, typed, day), wasDue = dueDay(b, x), from = f.due || today, step = (n: number) => setDay(addDays(from, n));
  const low = !(f.total > 0) || f.total < x.paid, moved = f.total !== x.total, kept = waitingFor('correctBill', (a) => (a[0] as { questionId?: number } | undefined)?.questionId === q.id) || waitingFor('keepQuestion', (a) => a[0] === q.id);
  const put = (i: number, v: number) => setTyped({ ...typed, [i]: v });
  const heat = (i: number) => { setKeys(''); setHot(hot === i ? null : i); };
  const type = (v: string) => { if (hot == null) return; setKeys(v); const next = { ...typed }; if (v === '') delete next[hot]; else next[hot] = Number(v); setTyped(next); };
  const leave = () => closeThen(() => tap('Kept as it was', 'keepQuestion', [q.id]));
  const correct = () => closeThen(() => tap(`Corrected · ${x.number ? `Bill ${x.number}` : 'Bill'}`, 'correctBill', [{ billId: x.id, ...f.fix, questionId: q.id }]));
  return (
    <main class="ow-a-bills-one dock">
      <button type="button" class="ow-a-bills-strip" tabIndex={-1} aria-hidden="true" onClick={() => nav.back()} />
      <div class="ow-a-bills-paperpage">
        <span class="grab" aria-hidden="true" />
        <SupplierHead s={s} call />
        <div class="ow-a-bills-h2 plain"><h2>{q.label || `Bill ${x.number}`}</h2><span class="mono">{dayLabel(x.day)}</span></div>
        <div class="ow-a-bills-wrong"><Mark name="scale" size={20} /><b>Not right: {whyWord(q).toLowerCase()}</b><span class="mono">{whenShort(q.at, now.value)}</span></div>
        {kind === 'due' ? (
          <div class="ow-a-bills-fix"><span class="h"><b>Pay day</b>{s && s.termsDays != null && <small class="mono">{s.termsDays} days to pay</small>}</span>
            <Step value={f.due ? dayLabel(f.due) : 'No day'} under={day && day !== wasDue ? (wasDue ? `was ${dayLabel(wasDue)}` : 'was no day') : 'on the bill'} less="A day earlier" more="A day later" onLess={from > x.day ? () => step(-1) : undefined} onMore={() => step(1)} />
            <div class="ow-a-bills-due"><div role="group" aria-label="Days to pay">{[7, 14, 21, 30].map((n) => { const d = addDays(x.day, n); return <button key={n} type="button" aria-pressed={f.due === d} class={f.due === d ? 'on' : ''} onClick={() => setDay(d)}>{n} days</button>; })}</div></div></div>
        ) : x.lines.map((l, i) => <LineCard key={i} l={l} kind={kind} v={typed[i] ?? (kind === 'qty' ? l.qty : l.price || 0)} hot={hot === i} onHot={() => heat(i)} put={(v) => { setKeys(''); put(i, v); }} />)}
        <div class="ow-a-bills-fix owe"><b>We owe</b><span>{moved && <s class="mono">{fig(x.total - x.paid)}</s>}<strong class="mono">{fig(Math.max(0, f.total - x.paid))}</strong></span></div>
      </div>
      <Foot>
        <Told who={who} words={f.changed ? 'Corrected' : 'Kept as it was'} navy />
        {hot != null && kind !== 'due' && <Keys value={keys} onChange={type} max={kind === 'qty' ? 6 : 9} />}
        {kept ? <Button kind="white" state={kept.state === 'sending' ? 'sending' : 'disabled'}>Not sent yet</Button>
          : !f.changed ? <Button kind="white" onClick={leave}>Leave it</Button>
            : low ? <Button kind="white" state="disabled">{f.total < x.paid ? `${fig(x.paid)} is paid already` : 'Nothing left on it'}</Button>
              : <Button kind="white" onClick={correct}>{`Correct to ${toWord(kind, x, typed, f.due, f.total)}`}</Button>}
      </Foot>
    </main>
  );
}
