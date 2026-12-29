/*
 * Money (Today.png phone 5): in hand and where it is, the last close, how the day came to it, what is owed and what is to
 * pay. Look only, but for the call: Accounts runs the money. Reports stay on the desk; this is Today's one link to it.
 */
import type { ComponentChildren, JSX } from 'preact';
import { handOn } from '../../../core/accounts/hand.ts';
import type { Account } from '../../../core/accounts/types.ts';
import { money } from '../../../core/money.ts';
import { hm, worthALook } from '../../../core/owner/rules.ts';
import { dayLabel, dayOf } from '../../../core/time.ts';
import { Bar, CallPill, Card, Chip, Why } from '../parts/bits.tsx';
import { Face, Mark, type MarkName } from '../parts/glyph.tsx';
import { Big, SheetTop } from '../parts/hero.tsx';
import { OpenDayCard } from '../parts/row.tsx';
import { ShopBands } from '../parts/say.tsx';
import { asOf, books, now } from '../shell/store.ts';
import { closeSays, flows, owedSays, paySays } from './rules.ts';
import './today.css';

const DESK = 'https://omni-ware.vercel.app/';
const PLACES = [['cash', 'Cash', 'white'], ['momo', 'Mobile', 'mobile'], ['bank', 'Bank', 'bank']] as const satisfies readonly (readonly [Account, string, string])[];
/** "Sat 17 Oct · 19:05": when the figures were read, which with no signal is not now. */
export const stamp = (): string => { const t = asOf.value ?? now.value; return `${dayLabel(t)} · ${hm(t)}`; };

function Share(p: { icon: MarkName; word: string; total: number; parts: Parameters<typeof Bar>[0]['parts']; children?: ComponentChildren }): JSX.Element {
  return <Card class="ow-u-today-share"><div><Mark name={p.icon} size={16} /><b>{p.word}</b><em class="mono">{money(p.total)}</em></div><Bar parts={p.parts} />{p.children}</Card>;
}

export function Money(): JSX.Element {
  const b = books.value;
  if (!b) return <main class="ow-u-today-sheet"><SheetTop title="Money" /><div class="own-page"><ShopBands /></div></main>;
  const t = asOf.value ?? now.value, hand = handOn(b.money, dayOf(t)), open = worthALook(b, t).find((x) => x.kind === 'day'), c = closeSays(b, t), owed = owedSays(b, t), pay = paySays(b, t);
  const part = (n: number, of: number) => (of > 0 ? n / of : 0), old = owed.oldest;
  return (
    <main class="ow-u-today-sheet">
      <SheetTop title="Money" sub={stamp()}>
        <div><span class="own-eyebrow">In hand</span><Big n={hand.total} /></div>
        <Bar dark parts={PLACES.map(([a, , fill]) => [part(hand.book[a], hand.total), fill])} />
        <div class="ow-u-today-places">{PLACES.map(([a, word]) => <span key={a}><small><i class={a} />{word}</small><b class="mono">{money(hand.book[a])}</b></span>)}</div>
      </SheetTop>
      <div class="own-page">
        <ShopBands />
        {open && open.kind === 'day' && <OpenDayCard look={open} />}
        {c && !open && <Card><div class="ow-u-today-close"><Face who={c.who} size={40} /><span><b>{c.title}</b>{c.off ? <Why>{c.word}</Why> : <Chip tone="good" icon="check">{c.word}</Chip>}</span>{c.off && <CallPill who={c.who} />}</div></Card>}
        <Card class="ow-u-today-flows">
          {flows(b, t).map((f) => <div key={f.word} class={f.tone}><span>{f.word}</span><i><u style={{ left: `${Math.min(97, f.from * 100)}%`, width: `${f.amount ? Math.max(3, f.width * 100) : 0}%` }} /></i><b class="mono">{f.tone === 'start' || !f.amount ? money(f.amount) : `${f.amount > 0 ? '+' : '−'}${money(Math.abs(f.amount))}`}</b></div>)}
        </Card>
        <Share icon="people" word="Owed to us" total={owed.total} parts={old ? [[part(old.owes, owed.total), old.late ? 'amber' : 'dash'], [1 - part(old.owes, owed.total), 'navy']] : []}>
          {old && <p class={old.late ? 'late' : undefined}><b>{`${old.name} ${money(old.owes)}`}</b><b>{old.age}</b></p>}
        </Share>
        <Share icon="bill" word="To pay" total={pay.total} parts={pay.total ? [[part(pay.week, pay.total), 'navy'], [1 - part(pay.week, pay.total), 'dash']] : []}>
          {pay.total > 0 && <p><span>{pay.by}</span><b class="mono">{money(pay.week)}</b></p>}
        </Share>
        <a class="ow-u-today-desk" href={DESK} target="_blank" rel="noopener"><Mark name="desk" size={19} />Reports on the desk</a>
      </div>
    </main>
  );
}
