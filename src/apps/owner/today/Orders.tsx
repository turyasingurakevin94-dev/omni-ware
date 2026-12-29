/*
 * Orders (Today.png phone 6): how many in each stage, each open order's time against its stage's limit and who has it, and
 * what was delivered today. Look only: a stuck one has its Call on Today.
 */
import type { JSX } from 'preact';
import { firstWord, orderNo, STAGE_WORD } from '../../../core/names.ts';
import { deliveredToday, ordersSay, span } from '../../../core/owner/rules.ts';
import { cx } from '../../../ui/util.tsx';
import { Bar, Card, Rows, Sec } from '../parts/bits.tsx';
import { Face, Mark } from '../parts/glyph.tsx';
import { SheetTop } from '../parts/hero.tsx';
import { Empty, ShopBands } from '../parts/say.tsx';
import { asOf, books, now } from '../shell/store.ts';
import { stamp } from './Money.tsx';
import { columns, moving } from './rules.ts';
import { STAGE_ICON } from './Today.tsx';
import './today.css';

export function Orders(): JSX.Element {
  const b = books.value;
  if (!b) return <main class="ow-u-today-sheet"><SheetTop title="Orders" /><div class="own-page"><ShopBands /></div></main>;
  const t = asOf.value ?? now.value, says = ordersSay(b, t), list = moving(b, t), done = deliveredToday(b, t);
  return (
    <main class="ow-u-today-sheet">
      <SheetTop title="Orders" sub={stamp()}>
        <div class={cx('ow-u-today-word', says.tone)}><i><Mark name="truck" size={26} stroke={2.2} /></i><p><b>{says.word}</b><small>{says.stuck || !says.open ? says.sub : `${says.sub} · none late`}</small></p></div>
        <div class="ow-u-today-cols">{columns(b, t).map((c) => <div key={c.stage} class={c.stage}><b class="mono" style={{ height: `${c.h}px` }}><Mark name={STAGE_ICON[c.stage as keyof typeof STAGE_ICON]} size={15} stroke={2.2} />{c.n}</b><small>{c.word}</small></div>)}</div>
      </SheetTop>
      <div class="own-page">
        <ShopBands />
        {list.length ? <Sec title="Open orders" right={list.length} /> : <Empty icon="truck" title="No open orders" />}
        {list.length > 0 && <Rows>{list.map(({ o, mins, limit, who }) => {
          const late = limit > 0 && mins > limit;
          return (
            <div key={o.id} class={cx('ow-u-today-order', late && 'late')}><Face who={who} /><div>
              <p><b class="mono">{orderNo(o.id)}</b><b>{firstWord(o.customer)}</b><small class="mono">{limit ? `${span(mins)} of ${span(limit)}` : span(mins)}</small></p>
              <p><span><Mark name={STAGE_ICON[o.stage]} size={13} stroke={2.2} />{STAGE_WORD[o.stage]}</span><Bar h={6} parts={late ? [[limit / mins, 'dash'], [1 - limit / mins, 'amber']] : [[limit ? mins / limit : 0, 'navy']]} /></p>
            </div></div>
          );
        })}</Rows>}
        {done.length > 0 && <Card class="ow-u-today-done"><b>Delivered today</b><div>{done.map((o) => <span key={o.id}><Mark name="check" size={15} stroke={2.8} /><b class="mono">{orderNo(o.id)}</b>{firstWord(o.customer)}</span>)}</div></Card>}
      </div>
    </main>
  );
}
