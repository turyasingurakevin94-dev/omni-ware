/*
 * Today's rows (board Today): one row per supplier, its one next step on the row.
 *
 *   <AskRow g={…} />      Needs you: the navy Ask pill. WhatsApp: one tap writes the message, opens
 *                         WhatsApp and marks every line Asked. No WhatsApp: the Ask sheet (call, then the answer).
 *   <NeedsGroupRow l={…} />  several items nobody sells yet, one best supplier: one Ask for all
 *   <ReplyRow g={…} />    Replies due: "Yes · same" (they have it all at the same price); late (30 min) → "Ask again".
 *   <FromChip …/>         where the work came from in Sales: the seller's dot and #0550
 *   <Sees …/>             what Sales gets back: "Grace sees  Found · 09:25"
 *
 * States: pressed (the pill darkens, 95%), sending (a ring in the pill), error (a red edge,
 * the refused reason and Try again). A write kept on the phone (no signal) is not an error:
 * the offline band says it waits to send.
 */
import { askWords, openShelfAsk } from './ShelfSheet.tsx';
import type { ShelfAsk } from '../../../core/buyer/types.ts';
import type { ComponentChildren, JSX } from 'preact';
import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import type { LineRef, SupplierGroup } from '../../../core/buyer/rules.ts';
import type { BOrder, BuyerBooks, Supplier } from '../../../core/buyer/types.ts';
import { orderNo, unitsOf } from '../../../core/names.ts';
import { TINTS } from '../../../core/names.ts';
import type { Member } from '../../../core/types.ts';
import { IconTile } from '../../../ui/ActRow.tsx';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import { toast } from '../../../ui/toast.tsx';
import { cx } from '../../../ui/util.tsx';
import { act, now } from '../shell/store.ts';
import { whenShort } from '../../../core/time.ts';
import { openNotFound } from '../orders/NotFound.tsx';
import { askAll } from '../orders/ask-best.ts';
import { nextSupplier, overSell } from '../orders/rules.ts';
import { fig } from '../../../ui/Money.tsx';
import { openYardNote } from '../trip/YardNote.tsx';
import { askKept, askSupplier } from '../shell/ask.ts';
import { KEPT, KEPT_TOAST, Waiting } from '../orders/parts.tsx';
import { outBy } from '../../../core/buyer/said.ts';
import { TheirApp } from './SaidParts.tsx';
import { firstName, sellersOf, seeWord } from './rules.ts';

/** The board's eye ("… sees"): not in src/ui/icons.tsx yet. */
export function Eye(): JSX.Element {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/** The seller's 12 px dot: their tint with their ink as a ring. */
export function Dot(p: { m: Member | undefined }): JSX.Element {
  const t = TINTS[p.m ? p.m.tint : 't4'] || TINTS.t4;
  return <i aria-hidden="true" class="ow-b-today-dot" style={{ background: t.bg, boxShadow: `inset 0 0 0 2px ${t.fg}` }} />;
}

export function FromChip(p: { b: BuyerBooks; o: BOrder; name?: boolean; navy?: boolean }): JSX.Element {
  const m = p.b.team.find((x) => x.id === p.o.sellerId), who = m ? firstName(m) : 'Sales';
  return (
    <span class={cx('ow-b-today-from', p.navy && 'navy')} aria-label={`From ${who}, order ${orderNo(p.o.id).slice(1)}`}>
      <Dot m={m} />{p.name && `${who} · `}<span class="mono">{orderNo(p.o.id)}</span>
    </span>
  );
}

export type ChipTone = 'good' | 'warn' | 'bad' | 'neutral';
export function Chip(p: { tone: ChipTone; children: ComponentChildren; icon?: IconName }): JSX.Element {
  return <span class={'ow-b-today-chip ' + p.tone}>{p.icon && <Icon name={p.icon} size={12} stroke={2.2} />}{p.children}</span>;
}

/** "Grace sees" and what Sales sees, as chips. */
export function Sees(p: { who: Member[]; children: ComponentChildren; class?: string; tail?: ComponentChildren }): JSX.Element | null {
  if (!p.who.length) return null;
  return <div class={cx('ow-b-today-sees', p.class)}><Eye />{`${seeWord(p.who)}: `}{p.children}{p.tail}</div>;
}

type RowState = 'idle' | 'sending' | 'error';

/** The row whose write is on its way: every other row's pill waits for it. */
export const rowSending = signal<object | null>(null);

/** One write from a row: sending, then a toast, or the refused reason on the row. */
export function useWrite(): [RowState, string, (run: () => Promise<{ kept: boolean } | null>, ok: string, sub?: string) => void] {
  const [st, setSt] = useState<RowState>('idle');
  const [why, setWhy] = useState('');
  // null: nothing was written here (the Ask sheet opened instead), so nothing to say.
  const go = (run: () => Promise<{ kept: boolean } | null>, ok: string, sub?: string) => {
    const me = {};
    rowSending.value = me;
    setSt('sending');
    run().finally(() => { if (rowSending.value === me) rowSending.value = null; }).then((r) => {
      setSt('idle');
      if (!r) return;
      toast.show(r.kept ? KEPT : ok, r.kept ? KEPT_TOAST : { sub });
    }).catch((e: unknown) => { setWhy(String((e as Error).message || e)); setSt('error'); });
  };
  return [st, why, go];
}

const Spin = () => <span aria-hidden="true" class="ow-spin ow-b-today-spin" />;

/** The navy pill on the row (`quiet`: the grey one under it). */
export function Pill(p: { quiet?: boolean; st: RowState; word: ComponentChildren; sending?: string; label: string; on: () => void; icon?: IconName }): JSX.Element {
  const busy = p.st === 'sending';
  return (
    <button type="button" class={cx('ow-b-today-pill', p.quiet && 'quiet', busy && 'busy')} disabled={!busy && !!rowSending.value} aria-label={busy ? p.sending || 'Sending…' : p.st === 'error' ? `Try again: ${p.label}` : p.label}
      aria-busy={busy || undefined} onClick={busy ? undefined : p.on}>
      {busy ? <><span aria-hidden="true" class="ow-b-today-ghost">{p.icon && <Icon name={p.icon} size={14} stroke={2.4} />}{p.word}</span><Spin /></> : p.st === 'error' ? <><Icon name="undo" size={14} stroke={2.4} />Try again</>
        : <>{p.icon && <Icon name={p.icon} size={14} stroke={2.4} />}{p.word}</>}
    </button>
  );
}

/** The row's sub-line (board Today: "Timber 2×4 · 50" for one line; "3 lines · 2 orders" for several orders). */
function linesWord(g: SupplierGroup): string {
  if (g.lines.length === 1) { const l = g.lines[0].line; return `${l.name} · ${l.qty}`; }
  const n = g.lines.length, o = g.orders.length;
  return o > 1 ? `${n} lines · ${o} orders` : `${n} lines`;
}

export function AskRow(p: { b: BuyerBooks; g: SupplierGroup }): JSX.Element {
  const { g } = p, s = g.supplier;
  const [st, why, go] = useWrite();
  const ask = () => go(() => askSupplier(p.b, s.id), `Asked ${s.name}`);
  const waiting = askKept(s.id);
  return (
    <div class={cx('ow-b-today-row', st === 'error' && 'error')}>
      <IconTile tone={st === 'error' ? 'bad' : 'warn'} icon={st === 'error' ? 'warning' : 'message'} />
      <div class="ow-b-today-row-t">
        <span class="ow-b-today-row-name">{s.name}</span>
        {st === 'error' ? <span class="mono ow-b-today-row-why">{`Not saved · ${why}`}</span> : (
          <span class="ow-b-today-row-sub">
            {g.orders.length === 1 && <FromChip b={p.b} o={g.orders[0]} />}
            <span class="mono">{linesWord(g)}</span>
          </span>
        )}
        {st !== 'error' && s.inApp && <TheirApp word="In the app" />}
      </div>
      {/* An ask kept on this phone (no signal): it sends when back; the row waits (board offline: "the mark waits"). */}
      {waiting ? <Waiting /> : (
        <Pill st={st} word="Ask" sending={s.whatsapp && !s.inApp ? 'WhatsApp' : undefined} on={ask}
          label={`Ask ${s.name}${s.inApp ? ' in their app' : s.whatsapp ? ' on WhatsApp' : ''}, ${g.lines.length} line${g.lines.length === 1 ? '' : 's'}`} />
      )}
    </div>
  );
}

export function ReplyRow(p: { b: BuyerBooks; g: SupplierGroup }): JSX.Element {
  const { g } = p, s = g.supplier, who = sellersOf(p.b, g.orders);
  const [st, why, go] = useWrite();
  const yes = () => go(() => act('answerYes', s.id), `${s.name} · Found`, who.length ? `${seeWord(who)} it` : undefined);
  const again = () => go(() => askSupplier(p.b, s.id), `Asked ${s.name} again`);
  return (
    <div class={cx('ow-b-today-row', 'reply', st === 'error' && 'error')}>
      <IconTile tone={st === 'error' ? 'bad' : g.late ? 'warn' : 'neutral'} icon={st === 'error' ? 'warning' : 'clock'} />
      <div class="ow-b-today-row-t">
        <span class="ow-b-today-row-name">{s.name}</span>
        {st === 'error' ? <span class="mono ow-b-today-row-why">{`Not saved · ${why}`}</span> : (
          <>
            {g.askedAt != null && <span class={cx('mono ow-b-today-row-at', g.late && 'late')}>{`Asked · ${whenShort(g.askedAt, now.value)}`}</span>}
            <span class="ow-b-today-row-sub">{g.orders.slice(0, 3).map((o) => <FromChip key={o.id} b={p.b} o={o} />)}</span>
          </>
        )}
      </div>
      {g.late
        ? <Pill st={st} word="Ask again" on={again} label={`Ask ${s.name} again`} />
        : <Pill st={st} word="Yes · same" icon="check" on={yes} label={`${s.name} said yes, same price`} />}
    </div>
  );
}

/** Needs you (board Additions2, phone I): a line a supplier said no to; the pill opens the Not found sheet. */
/** The cheapest on our list for a line, when one tap may ask them: they have a price, and it is not over what the client pays. */
export function bestFor(b: BuyerBooks, l: LineRef['line'], at: number): { supplier: Supplier; price: number } | null {
  const alt = nextSupplier(b, l, at);
  return alt && alt.price && !overSell(l, alt.price.price) ? { supplier: alt.supplier, price: alt.price.price } : null;
}
/** Lines with one best supplier are one row and one Ask (Kevin, 1 Jan 2027: five items, five taps); any other line stands alone. */
export function needsRows(b: BuyerBooks, l: LineRef[], at: number): LineRef[][] {
  const by = new Map<string, LineRef[]>();
  l.forEach((r) => { const best = bestFor(b, r.line, at), key = best ? best.supplier.id : `${r.order.id}|${r.line.key}`; by.set(key, [...(by.get(key) || []), r]); });
  return [...by.values()];
}
/** Several items, one supplier: Ask asks for all of them. The words open them; each opens its other ways. */
export function NeedsGroupRow(p: { b: BuyerBooks; l: LineRef[] }): JSX.Element {
  const { b, l } = p, at = now.value, to = (bestFor(b, l[0].line, at) as { supplier: Supplier }).supplier, [st, why, go] = useWrite(), [open, setOpen] = useState(false);
  const orders = [...new Map(l.map((r) => [r.order.id, r.order])).values()], price = (r: LineRef) => (bestFor(b, r.line, at) || { price: 0 }).price;
  const ask = () => go(() => askAll(b, to, l.map((r) => ({ orderId: r.order.id, line: r.line, price: price(r) }))), `Asked ${to.name}`, `${l.length} items`);
  return (
    <>
      <div class={cx('ow-b-today-row nf', st === 'error' && 'error')}>
        <IconTile tone="warn" icon="search" />
        <button type="button" class="ow-b-today-row-t ow-b-today-row-open" aria-expanded={open} aria-label={`${to.name}, ${l.length} items: see them`} onClick={() => setOpen(!open)}>
          <span class="ow-b-today-row-name">{to.name}</span>
          <span class="mono ow-b-today-row-at">{`${l.length} items · ${orders.length === 1 ? `${orderNo(orders[0].id)} · ${orders[0].client}` : `${orders.length} orders`}`}</span>
          {st === 'error' ? <span class="mono ow-b-today-row-why">{`Not saved · ${why}`}</span> : <span class="ow-b-today-row-best"><span class="mono">{fig(l.reduce((t, r) => t + r.line.qty * price(r), 0))}</span> in all <Icon name={open ? 'chevron-up' : 'chevron-down'} size={13} stroke={2.6} /></span>}
        </button>
        <Pill st={st} word="Ask" sending={to.whatsapp && !to.inApp ? 'WhatsApp' : undefined} on={ask} label={`Ask ${to.name}, ${l.length} lines`} />
      </div>
      {open && <div class="ow-b-today-several">{l.map((r) => <button type="button" key={`${r.order.id}-${r.line.key}`} aria-label={`${r.line.name} for order ${orderNo(r.order.id).slice(1)}: other ways`} onClick={() => openNotFound(r.order.id, r.line.key)}><span>{r.line.name}</span><span class="mono">{`${r.line.qty} × ${fig(price(r))}`}</span><Icon name="chevron-right" size={15} stroke={2.2} /></button>)}</div>}
      <Sees who={sellersOf(b, orders)}><b class="ow-b-today-nf-w">Needs a supplier</b></Sees>
    </>
  );
}
/**
 * X-2 (board NeedsSupplier): a line with nothing on the shelf and no supplier. The cheapest on our list is named
 * with their price and one tap asks them (LINEUP Bu-9); the words open the sheet with the other ways. No supplier,
 * no price, or dearer than the client pays: the button opens the sheet.
 */
export function NeedsSupplierRow(p: { b: BuyerBooks; r: LineRef }): JSX.Element {
  const { order, line } = p.r, seller = p.b.team.find((m) => m.id === order.sellerId);
  const best = bestFor(p.b, line, now.value);
  const [st, why, go] = useWrite(), open = () => openNotFound(order.id, line.key);
  const ask = () => { if (best) go(() => askAll(p.b, best.supplier, [{ orderId: order.id, line, price: best.price }]), `Asked ${best.supplier.name}`); };
  const name = `${line.name} for order ${orderNo(order.id).slice(1)}`;
  return (
    <>
      <div class={cx('ow-b-today-row nf', st === 'error' && 'error')}>
        <IconTile tone="warn" icon="search" />
        <button type="button" class="ow-b-today-row-t ow-b-today-row-open" aria-label={`${name}: other ways`} onClick={open}>
          <span class="ow-b-today-row-name">{line.name}</span>
          <span class="mono ow-b-today-row-at">{`${line.qty} ${unitsOf(line.qty, line.unit)} · ${orderNo(order.id)} · ${order.client}`}</span>
          {st === 'error' ? <span class="mono ow-b-today-row-why">{`Not saved · ${why}`}</span>
            : best && <span class="ow-b-today-row-best">{best.supplier.name} <span class="mono">{fig(best.price)}</span></span>}
        </button>
        {best ? <Pill st={st} word="Ask" sending={best.supplier.whatsapp && !best.supplier.inApp ? 'WhatsApp' : undefined} on={ask} label={`Ask ${best.supplier.name}, ${name}`} />
          : <button type="button" class="ow-b-today-pill" aria-label={`${name} needs a supplier: pick one`} onClick={open}>Pick ›</button>}
      </div>
      {seller && <div class="ow-b-today-sees"><Icon name="bell" size={14} stroke={2} />{`${firstName(seller)} sees: `}<b class="ow-b-today-nf-w">Needs a supplier</b></div>}
    </>
  );
}

/** Needs you: the Store asks for more of an item (W21a). One tap opens the answer: Buy · next trip, or Not now. */
export function ShelfAskRow(p: { a: ShelfAsk }): JSX.Element {
  const a = p.a;
  return (
    <div class="ow-b-today-row nf">
      <IconTile tone="warn" icon="rack" />
      <div class="ow-b-today-row-t">
        <span class="ow-b-today-row-name">{a.name}</span>
        <span class="mono ow-b-today-row-at">{`${askWords(a)} · about ${a.qty} ${unitsOf(a.qty, a.unit)}`}</span>
      </div>
      <button type="button" class="ow-b-today-pill" aria-label={`${a.name}: the Store needs more. Answer`} onClick={() => openShelfAsk(a.id)}>Buy ›</button>
    </div>
  );
}

/** Needs you, first (canvas "Store count and Manager Today", BuyerNew, Kevin 29 Dec 2026): the Store counted a stop otherwise; Why? opens Tell Ruth why. */
export function DiffersRow(p: { b: BuyerBooks; x: NonNullable<BuyerBooks['differs']>[number] }): JSX.Element {
  const { stop, backAt } = p.x, l = stop.check.lines, one = l[0];
  const by = p.b.team.find((m) => m.id === stop.check.by) || p.b.team.find((m) => m.role === 'store'), who = by ? firstName(by) : 'The Store';
  const less = l.every((x) => x.yard < x.you), more = l.every((x) => x.yard > x.you);
  const title = less ? `${who} counted less` : more ? `${who} counted more` : `${who}’s count differs`;
  const sup = p.b.suppliers.find((s) => s.id === stop.supplierId);
  return (
    <div class="ow-b-today-row nf">
      <IconTile tone="warn" icon="differs" />
      <div class="ow-b-today-row-t">
        <span class="ow-b-today-row-name">{title}</span>
        <span class="mono ow-b-today-row-at" aria-label={l.length === 1 ? `${one.name}: you ${one.you}, ${who} ${one.yard}` : undefined}>
          {l.length === 1 ? `${one.name} · ${one.you} ≠ ${one.yard}` : `${sup ? sup.name : 'The trip'} · ${l.length} items`}</span>
      </div>
      <button type="button" class="ow-b-today-pill" aria-label={`${title}: tell why`} onClick={() => openYardNote(p.b, stop, backAt)}>Why?</button>
    </div>
  );
}

export function NotFoundRow(p: { b: BuyerBooks; r: LineRef }): JSX.Element {
  const { order, line } = p.r, sup = p.b.suppliers.find((s) => s.id === (line.supplierId || outBy(line)));
  const seller = p.b.team.find((m) => m.id === order.sellerId), who = sup ? sup.name.split(' ')[0] : 'They';
  return (
    <>
      <div class="ow-b-today-row nf">
        <IconTile tone="bad" icon="close" />
        <div class="ow-b-today-row-t">
          <span class="ow-b-today-row-name">{line.name}</span>
          <span class="mono ow-b-today-row-at">{`${who} said no · ${orderNo(order.id)}`}</span>
        </div>
        <button type="button" class="ow-b-today-pill" aria-label={`${line.name} not found for order ${orderNo(order.id).slice(1)}: choose what next`}
          onClick={() => openNotFound(order.id, line.key)}>Not found ›</button>
      </div>
      {seller && <div class="ow-b-today-sees"><Icon name="bell" size={14} stroke={2} />{`${firstName(seller)} sees: `}<b class="ow-b-today-nf-w">Not found</b></div>}
    </>
  );
}
