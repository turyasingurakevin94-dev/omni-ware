/*
 * The answered suppliers, folded to one line ("Answered ●●●● 4 ›", board Replies phone 1) and opened in place
 * (board docs/canvas/supplier-shop-side, Buyer phone 4): a card per supplier with each item and what they said to
 * it (Short · 40 of 60, 24,000 → 27,000, Out, Yes), then one card for all who said "Yes · same" to everything.
 * A card opens its order, or Orders when it holds several (core/buyer/said.ts answeredCards).
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { answeredCards, type SaidCard, type SaidItem } from '../../../core/buyer/said.ts';
import type { BuyerBooks } from '../../../core/buyer/types.ts';
import { firstWord } from '../../../core/names.ts';
import { whenShort } from '../../../core/time.ts';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { nav } from '../shell/nav.ts';
import { now } from '../shell/store.ts';
import { TheirApp } from '../today/SaidParts.tsx';

type Word = { tone: 'good' | 'warn' | 'bad'; text: string };

function wordsOf(i: SaidItem): Word[] {
  if (i.have <= 0) return [{ tone: 'bad', text: 'Out' }];
  const out: Word[] = [];
  if (i.have < i.asked) out.push({ tone: 'warn', text: `Short · ${i.have} of ${i.asked}` });
  if (i.now != null) out.push({ tone: 'warn', text: `${fig(i.was || 0)} → ${fig(i.now)}` });
  return out.length ? out : [{ tone: 'good', text: 'Yes' }];
}

const DOT: Record<Word['tone'], string> = { warn: '#95530C', bad: '#8E2A22', good: '#0F6B43' };
const worst = (c: SaidCard): Word['tone'] => { const t = c.items.flatMap(wordsOf).map((w) => w.tone); return t.includes('bad') ? 'bad' : t.includes('warn') ? 'warn' : 'good'; };

export function Answered(p: { b: BuyerBooks }): JSX.Element | null {
  const [open, setOpen] = useState(false);
  const cards = answeredCards(p.b);
  if (!cards.length) return null;
  if (!open) {
    return (
      <button type="button" class="ow-b-replies-answered" aria-expanded="false" aria-label={`Answered, ${cards.length}`} onClick={() => setOpen(true)}>
        <span class="t">Answered</span>
        <span class="ow-b-replies-dots" aria-hidden="true">{cards.map((c) => <span key={c.supplier.id} style={{ background: DOT[worst(c)] }} />)}</span>
        <span class="mono">{cards.length}</span>
        <Icon name="chevron-right" size={18} stroke={2} />
      </button>
    );
  }
  const same = cards.filter((c) => c.same), rest = cards.filter((c) => !c.same);
  const go = (cs: SaidCard[]) => { const ids = [...new Set(cs.flatMap((c) => c.orders.map((o) => o.id)))]; if (ids.length === 1) nav.push('orders/order', { id: ids[0] }); else nav.push('orders'); };
  return (
    <section class="ow-b-replies-ans">
      <div class="ow-b-replies-anshead">
        <b>Answered</b>
        <button type="button" class="mono" aria-expanded="true" onClick={() => setOpen(false)}>{`${cards.length} · hide ⌃`}</button>
      </div>
      {rest.map((c) => (
        <button key={c.supplier.id} type="button" class="ow-b-replies-said" onClick={() => go([c])}>
          <span class="r"><b>{c.supplier.name}</b>{c.app ? <TheirApp word="Their app" at={c.at} /> : c.at != null && <span class="mono at">{whenShort(c.at, now.value)}</span>}</span>
          {c.items.map((i) => (
            <span key={i.key} class="r"><span class="n">{i.name}</span><span class="w">{wordsOf(i).map((w) => <span key={w.text} class={'ow-b-replies-anschip t-' + w.tone}>{w.text}</span>)}</span></span>
          ))}
        </button>
      ))}
      {same.length > 0 && (
        <button type="button" class="ow-b-replies-said" onClick={() => go(same)}>
          <span class="r"><b>{same.length === 1 ? same[0].supplier.name : same.map((c) => firstWord(c.supplier.name)).join(' · ')}</b><span class="ow-b-replies-anschip t-good">Yes · same</span></span>
        </button>
      )}
    </section>
  );
}
