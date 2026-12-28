/*
 * What the Owed area's screens share: the raised page with its navy head (Owed p2, p3, p4), the customer's head row,
 * the navy foot, the struck figure and its new one, and the cards of writes still on this phone.
 *
 *   <Raised onBack={nav.back} back="Back to Owed" head={…} foot={…}>…</Raised>
 *   <Who c={c} age={38} hold={21} sub="Take payment" onClose={nav.back} call />
 *   <KeptCards customerId={c.id} />
 */
import type { ComponentChildren, JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { intlPhone } from '../../../core/buyer/rules.ts';
import type { AskBillIn, TakeIn } from '../../../core/accounts/source.ts';
import { ACCOUNT_WORD, type AccountsBooks } from '../../../core/accounts/types.ts';
import { orderNo } from '../../../core/names.ts';
import type { Customer, UGX } from '../../../core/types.ts';
import { useDockHeight } from '../../../ui/Dock.tsx';
import { FullSheet } from '../../../ui/FullSheet.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { toast } from '../../../ui/toast.tsx';
import { cx } from '../../../ui/util.tsx';
import { Tile } from '../parts/glyph.tsx';
import { AgeRing } from '../parts/owe.tsx';
import { kept, retry } from '../shell/store.ts';
import './sheets.css';

export function Raised(p: { onBack: () => void; back: string; head: ComponentChildren; flush?: boolean; foot?: ComponentChildren; children: ComponentChildren }): JSX.Element {
  const foot = useRef<HTMLDivElement>(null);
  useDockHeight(foot, true);
  return (
    <main class="ow-a-owed-up">
      <FullSheet onBack={p.onBack} backLabel={p.back} pad="12px 16px 20px" gap={10}
        head={<div class={cx('ow-a-owed-head', p.flush && 'flush')}><span aria-hidden="true" class="ow-a-owed-grab" />{p.head}</div>}
        foot={<><div aria-hidden="true" class="ow-a-owed-gap" /><div ref={foot}>{p.foot && <div class="ow-dock inline ow-a-owed-foot">{p.foot}</div>}</div></>}>
        {p.children}
      </FullSheet>
    </main>
  );
}

export function Who(p: { c: Customer; age: number; hold: number; sub: string; call?: boolean; onClose: () => void }): JSX.Element {
  return (
    <div class="ow-a-owed-who">
      <AgeRing letters={p.c.initials} age={p.age} hold={p.hold} size={46} navy />
      <span class="ow-a-owed-who-t"><h1>{p.c.name}</h1>{p.sub && <small>{p.sub}</small>}</span>
      {p.call && p.c.phone && <a class="ow-a-owed-round" href={`tel:+${intlPhone(p.c.phone)}`} aria-label={`Call ${p.c.name}`}><Icon name="phone" size={20} /></a>}
      <button type="button" class="ow-a-owed-round" aria-label="Close" onClick={p.onClose}><Icon name="close" size={20} /></button>
    </div>
  );
}

export const Big = (p: { v: UGX; size: number }): JSX.Element => (
  <span class="ow-a-owed-big mono"><small style={{ fontSize: `${Math.round(p.size * 0.42)}px` }}>UGX</small><b style={{ fontSize: `${p.v >= 1e8 ? p.size - 6 : p.size}px` }}>{fig(p.v)}</b></span>
);

/** 2,310,000 struck → 1,450,000. */
export const WasNow = (p: { was: UGX; now: UGX; big?: boolean }): JSX.Element => (
  <span class={cx('ow-a-owed-was mono', p.big && 'big')}><s>{fig(p.was)}</s><i aria-hidden="true">→</i><b>{fig(p.now)}</b></span>
);

/** One choice of a few: the picked one on white. */
export function Seg<T extends string | number>(p: { label: string; items: { v: T; word: string }[]; value: T | null; onChange: (v: T) => void; off?: boolean }): JSX.Element {
  return (
    <div class="ow-a-owed-seg-w">
      <span>{p.label}</span>
      <div role="group" aria-label={p.label} class="ow-a-owed-seg">
        {p.items.map((x) => <button key={x.v} type="button" disabled={p.off} aria-pressed={x.v === p.value} onClick={() => p.onChange(x.v)}>{x.word}</button>)}
      </div>
    </div>
  );
}

export const NotSent = (): JSX.Element => <span class="ax-chip warn"><Icon name="offline" size={13} />Not sent yet</span>;
export const TryAgain = (p: { on: () => void }): JSX.Element => <button type="button" class="ow-a-owed-pill" onClick={p.on}><Icon name="retry" size={16} />Try again</button>;

/** An answer of Ruth's, or a write that waits: a tile, two lines, what is on the right. */
export function Line(p: { lead: ComponentChildren; title: string; sub?: ComponentChildren; bad?: boolean; right?: ComponentChildren }): JSX.Element {
  return <div class="ow-a-owed-card ow-a-owed-line">{p.lead}<span class="ow-a-owed-t"><b>{p.title}</b>{p.sub && <small class={p.bad ? 'bad' : ''}>{p.sub}</small>}</span>{p.right}</div>;
}

/** Payments and asks to Ruth about this customer that are still on this phone, or that the books refused. */
export function KeptCards(p: { b: AccountsBooks; customerId: string }): JSX.Element {
  const rows = kept.value.map((k) => {
    const a = (Array.isArray(k.args) ? k.args : [k.args]) as unknown[];
    if (k.kind === 'takePayment') { const t = a[0] as TakeIn; return t.customerId === p.customerId ? { k, title: 'Paid', what: `${fig(t.amount)} · ${ACCOUNT_WORD[t.account]}` } : null; }
    if (k.kind === 'askBill') {
      const t = a[0] as AskBillIn, o = p.b.orders.find((x) => x.id === t.orderId);
      return o && o.customerId === p.customerId ? { k, title: t.kind === 'void' ? 'Void asked' : 'Return asked', what: orderNo(t.orderId) } : null;
    }
    return k.kind === 'askLimit' && a[0] === p.customerId ? { k, title: 'Credit asked', what: `${fig(a[1] as number)} · ${a[2]} days` } : null;
  }).filter((x) => x != null);
  return (
    <>
      {rows.map(({ k, title, what }) => (k.state === 'refused'
        ? <Line key={k.id} lead={<Tile what="warning" tone="bad" />} title={title} bad sub={`Not sent · ${what}`} right={<TryAgain on={() => { void retry(k.id); }} />} />
        : <Line key={k.id} lead={<Tile what="offline" tone="warn" />} title={title} sub={what} right={<span class="ax-chip warn">Not sent yet</span>} />))}
    </>
  );
}

export const hint = (): void => toast.show('Slide the red button across', { kind: 'warn' });

/** Nothing here: a tick in its tile (a search that found nobody: the lens) and the words. */
export const Nothing = (p: { title: string; sub?: string; none?: boolean }): JSX.Element => (
  <div class="ow-a-owed-card ow-a-owed-none"><Tile what={p.none ? 'search' : 'check'} tone={p.none ? 'plain' : 'good'} size={44} /><span class="ow-a-owed-t"><b>{p.title}</b>{p.sub && <small class="mono">{p.sub}</small>}</span></div>
);
