/*
 * What suppliers said in their app, as jobs on Today (board docs/canvas/supplier-shop-side, Buyer; the words and
 * figures are core/buyer/said.ts):
 *
 *   <ShortRow r={…} />    "40 of 60 · Namanve · 09:17", Find 20 → the Not found sheet for the 20 (orders/NotFound.tsx)
 *   <PriceRow j={…} />    "24,000 → 27,000", Take it → act('takePrice'); the name opens the Not found sheet instead
 *   <QuestionRow q={…} /> "Not right: how many?", Correct (the count, one button) or Leave it; past correcting: why, Call, Leave it
 *
 * States: pressed, sending ("Saving"), held while another row sends, refused (the reason, Try again), kept on the
 * phone ("Waiting to send", no pill).
 */
import type { ComponentChildren, JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { LineRef } from '../../../core/buyer/rules.ts';
import { outBy, questionWord, shortOf, type PriceJob } from '../../../core/buyer/said.ts';
import type { BuyerBooks, Question } from '../../../core/buyer/types.ts';
import { firstWord, orderNo } from '../../../core/names.ts';
import type { Kept } from '../../../core/outbox.ts';
import { IconTile } from '../../../ui/ActRow.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { sheet } from '../../../ui/sheet.tsx';
import { Stepper } from '../../../ui/Stepper.tsx';
import { toast } from '../../../ui/toast.tsx';
import { cx } from '../../../ui/util.tsx';
import { openNotFound } from '../orders/NotFound.tsx';
import { KEPT, KEPT_TOAST } from '../orders/parts.tsx';
import { byRole, overSell, priceComing } from '../orders/rules.ts';
import { act, books, discard, kept } from '../shell/store.ts';
import { FromChip, NotFoundRow, Pill, rowSending, useWrite } from './Rows.tsx';
import { OfBar, TheirApp, WasNow } from './SaidParts.tsx';

/** A write of one of these kinds kept on this phone for this row, or refused after waiting. */
function keptOf(kinds: string[], mine: (args: unknown[]) => boolean): Kept | null {
  return kept.value.find((k) => kinds.includes(k.kind) && Array.isArray(k.args) && mine(k.args)) || null;
}

const Wait = () => <span class="ow-b-said-kept">Waiting to send</span>;

/** The row: its picture, the name, two lines of what they said, and what to do. A refused write says why in their place. */
function Row(p: { icon: 'scales' | 'tag'; tone: 'warn' | 'bad'; name: string; why?: string | null; act?: ComponentChildren; children: ComponentChildren  }): JSX.Element {
  return (
    <div class={cx('ow-b-today-row', p.why && 'error')}>
      <IconTile tone={p.why ? 'bad' : p.tone} icon={p.why ? 'warning' : p.icon} />
      <div class="ow-b-today-row-t">
        <span class="ow-b-today-row-name">{p.name}</span>
        {p.why ? <span class="ow-b-today-row-why" role="alert">{`Not saved · ${p.why}`}</span> : p.children}
      </div>
      {p.act}
    </div>
  );
}

/** They have part of it: the rest is his to find. Out of all of it: the Not found row. */
export function ShortRow(p: { b: BuyerBooks; r: LineRef }): JSX.Element {
  const { order, line } = p.r, sid = outBy(line), of = sid ? shortOf(p.b, line) : null;
  const sup = p.b.suppliers.find((s) => s.id === sid);
  if (!of || of.have <= 0 || !sup) return <NotFoundRow b={p.b} r={p.r} />;
  const waits = keptOf(['otherSupplier', 'clientWaits', 'removeLine', 'switchItem'], (a) => a[0] === order.id && a[1] === line.key);
  return (
    <Row icon="scales" tone="warn" name={line.name}
      act={!(waits && waits.state !== 'refused') && (
        <button type="button" class="ow-b-today-pill" disabled={!!rowSending.value} onClick={() => openNotFound(order.id, line.key)}
          aria-label={`Find ${line.qty} more ${line.name} for order ${orderNo(order.id).slice(1)}: ${firstWord(sup.name)} has ${of.have} of ${of.asked}`}>{`Find ${line.qty}`}</button>
      )}>
      <OfBar have={of.have} asked={of.asked} tone="warn" />
      <TheirApp word={firstWord(sup.name)} at={line.outOf ? line.outOf.at : null} />
      {waits && waits.state !== 'refused' && <Wait />}
    </Row>
  );
}

export function PriceRow(p: { b: BuyerBooks; j: PriceJob }): JSX.Element {
  const ruth = byRole(p.b, 'manager'), over = p.j.refs.some((r) => !priceComing(r.line) && overSell(r.line, p.j.now));
  const { j } = p, who = firstWord(j.supplier.name), [st, why, go] = useWrite();
  const k = keptOf(['takePrice'], (a) => a[0] === j.supplier.id && JSON.stringify(a[1]) === JSON.stringify(j.prices));
  const refused = k && k.state === 'refused' ? k : null;
  const take = () => go(async () => { if (refused) await discard(refused.id); return act('takePrice', j.supplier.id, j.prices); }, `Took it · ${j.name}`, over ? `${ruth ? firstWord(ruth.name) : 'The Manager'} decides` : undefined);
  const first = j.refs[0], waits = !!k && !refused;
  return (
    <Row icon="tag" tone="warn" name={j.name} why={st === 'error' ? why : refused ? refused.reason || 'Try again' : null}
      act={!waits && (
        <Pill st={refused && st === 'idle' ? 'error' : st} word="Take it" sending="Saving" on={take} label={`Take ${who}'s new price for ${j.name}`} />
      )}>
      <button type="button" class="ow-b-said-other" onClick={() => openNotFound(first.order.id, first.line.key)} aria-label={`${j.name}: find another supplier`}>
        <WasNow was={j.was} now={j.now} /><Icon name="chevron-right" size={14} stroke={2.2} />
      </button>
      <TheirApp word={who} at={j.at} />
      {waits && <Wait />}
    </Row>
  );
}

/** Why the count cannot be put right from here any more. */
const SHUT: Record<NonNullable<Question['shut']>, string> = { counted: 'The Store counted it in', money: 'Call to settle it', road: 'Hand it in first' };

export function QuestionRow(p: { b: BuyerBooks; q: Question }): JSX.Element | null {
  const { q } = p, sup = p.b.suppliers.find((s) => s.id === q.supplierId), [st, why, go] = useWrite();
  const name = sup ? sup.name : 'Supplier', items = [...new Set(q.lines.map((l) => l.name))], got = q.lines.reduce((t, l) => t + l.got, 0);
  const k = keptOf(['leaveQuestion', 'correctPickup'], (a) => a[0] === q.id), refused = k && k.state === 'refused' ? k : null, waits = !!k && !refused;
  const leave = () => go(async () => { if (refused) await discard(refused.id); return act('leaveQuestion', q.id); }, 'Left as it was', `${firstWord(name)} sees: Kept as it was`);
  const busy = st === 'sending', err = st === 'error' || (!!refused && !busy);
  return (
    <Row icon="scales" tone="bad" name={name} why={st === 'error' ? why : refused ? refused.reason || 'Try again' : null}
      act={!waits && (
        <span class="ow-b-said-acts">
          {!q.shut && q.lines.length > 0
            ? <button type="button" class="ow-b-today-pill" disabled={!!rowSending.value} onClick={async () => { if (refused) await discard(refused.id); openCorrect(q.id); }} aria-label={`Correct what you took from ${name}`}>Correct</button>
            : sup && sup.phone && <a class="ow-b-today-pill" href={`tel:${sup.phone.replace(/\s/g, '')}`} aria-label={`Call ${name}`}><Icon name="phone" size={14} stroke={2.4} />Call</a>}
          <Pill quiet st={err ? 'idle' : st} word="Leave it" sending="Saving" on={leave} label={`Leave it as it was: ${name}`} />
        </span>
      )}>
      <span class="ow-b-said-q">{`Not right: ${questionWord(q)}`}</span>
      {q.shut !== 'money' && q.lines.length > 0 && <span class="mono ow-b-said-took">{items.length === 1 ? `You took ${got} · ${items[0]}` : `You took ${q.lines.length} lines`}</span>}
      {q.shut && <span class="ow-b-said-why">{SHUT[q.shut]}</span>}
      <TheirApp word="Their app" at={q.at} />
      {waits && <Wait />}
    </Row>
  );
}

function CorrectSheet(p: { b: BuyerBooks; q: Question }): JSX.Element {
  const { q, b } = p, sup = b.suppliers.find((s) => s.id === q.supplierId), id = (l: Question['lines'][0]) => `${l.orderId}|${l.key}`;
  const [n, setN] = useState<Record<string, number>>(() => Object.fromEntries(q.lines.map((l) => [id(l), l.got])));
  const [busy, setBusy] = useState(false);
  // One key per count: a retry of the same count is the same write, a new count is a new one.
  const key = useRef({ of: '', key: '' });
  const total = q.lines.reduce((t, l) => t + n[id(l)], 0), same = q.lines.every((l) => n[id(l)] === l.got), one = new Set(q.lines.map((l) => l.name)).size === 1;
  const save = async (): Promise<void> => {
    const of = JSON.stringify(n);
    if (key.current.of !== of) key.current = { of, key: crypto.randomUUID ? crypto.randomUUID() : `${q.id}-${of}-${Math.random()}` };
    setBusy(true);
    try {
      const r = await act('correctPickup', q.id, q.tripId, q.lines.map((l) => ({ orderId: l.orderId, key: l.key, got: n[id(l)] })), key.current.key);
      sheet.close();
      toast.show(r.kept ? KEPT : one ? `Corrected to ${total}` : 'Corrected', r.kept ? KEPT_TOAST : { sub: `${firstWord(sup ? sup.name : 'They')} sees it` });
    } catch (e) {
      toast.show('Not saved', { kind: 'error', sub: String((e as Error).message || e), retry: () => { void save(); } });
    } finally { setBusy(false); }
  };
  return (
    <div class="ow-b-orders-nfs">
      <span class="ow-grab" aria-hidden="true" />
      <div class="ow-b-said-fix">
        <div class="h">
          <IconTile tone="bad" icon="scales" size={44} iconSize={22} />
          <span class="t"><b>{sup ? sup.name : 'Supplier'}</b><span class="ow-b-said-q">{`Not right: ${questionWord(q)}`}</span></span>
          <TheirApp word="" at={q.at} />
        </div>
        {q.lines.map((l) => {
          const o = b.orders.find((x) => x.id === l.orderId);
          return (
            <div key={id(l)} class="l">
              <span class="t">{l.name}{o && <FromChip b={b} o={o} name />}</span>
              <Stepper value={n[id(l)]} unit={`of ${l.qty}`} max={l.qty} what={`${l.name} for ${orderNo(l.orderId)}`} onChange={(v) => { if (!busy) setN({ ...n, [id(l)]: v }); }} />
            </div>
          );
        })}
        <Button state={busy ? 'sending' : same ? 'disabled' : 'idle'} onClick={() => { void save(); }}>{one ? `Correct to ${total}` : 'Correct'}</Button>
      </div>
    </div>
  );
}

/** The count he typed at the stop, line by line, with one button. The question as it is now: gone if answered. */
export function openCorrect(id: number): void {
  const b = books.value, q = b && (b.questions || []).find((x) => x.id === id);
  if (b && q) sheet.open(() => <CorrectSheet b={b} q={q} />, { label: 'Correct what you took' });
}
