/*
 * Orders (route `orders`, Orders p1): the navy head "Orders 10" with the five stage columns (the count,
 * the salespeople's dots, the badge of how many wait on you), "1 stuck · 5 wait on you · 8,810,000 on
 * the move"; the chips All · Stuck · {Ruth} decides; the stuck orders first with their answers on the
 * row; then the rest by stage. A column, or a stage tile on Today, shows that stage alone (`stage`), lit; the same
 * column again, or All, shows them all. Delivered opens To bill, where delivered orders wait.
 */
import type { JSX } from 'preact';
import { buyer, columns, headLine, listed } from '../../../core/manager/orders.ts';
import { stuck as stuckOf } from '../../../core/manager/watch.ts';
import type { MOrder, Stage } from '../../../core/manager/types.ts';
import { STAGE, STAGES } from '../../../core/manager/words.ts';
import { money } from '../../../core/money.ts';
import { firstWord, TINTS } from '../../../core/names.ts';
import { restockPlan } from '../../../core/manager/decide-stock.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { PageHead } from '../../../ui/PageHead.tsx';
import { ChipRow, FilterChip } from '../../../ui/Pill.tsx';
import type { Params } from '../../../ui/stack.ts';
import { nav } from '../shell/nav.ts';
import { books, now, waiting } from '../shell/store.ts';
import { Empty, H2, StageCols, tintBg } from './Bits.tsx';
import { OrderCard } from './OrderCard.tsx';
import './orders.css';

export type Filter = 'all' | 'stuck' | 'ruth' | 'stock';

export function Orders(p: { params: Params }): JSX.Element | null {
  const b = books.value;
  if (!b) return null;
  const q = waiting.value, t = now.value;
  const f = (['all', 'stuck', 'ruth', 'stock'].includes(p.params.filter as string) ? p.params.filter : 'all') as Filter;
  const all = listed(b), st = stuckOf(b, t).map((x) => x.o), line = headLine(b, q, t);
  const waits = (o: MOrder) => q.some((a) => a.orderId === o.id);
  const only = STAGES.find((s) => s !== 'completed' && s === p.params.stage) || null;
  const shown = only ? [...st, ...all.filter((o) => !st.includes(o))].filter((o) => o.stage === only) : f === 'stuck' ? st : f === 'ruth' ? all.filter(waits) : f === 'stock' ? [] : all;
  const plan = restockPlan(b.restock), by = buyer(b), lines = b.restock.length;
  const top = shown.filter((o) => st.includes(o));
  const rest = shown.filter((o) => !st.includes(o));
  const seller = (o: MOrder) => tintBg(b.team.find((x) => x.id === o.sellerId));
  const go = (s: Stage) => {
    if (s === 'completed') { nav.push('orders/bill', {}); return; }
    nav.replace('orders', s === only ? {} : { stage: s });
  };
  const setF = (x: Filter) => nav.replace('orders', x === 'all' ? {} : { filter: x });
  return (
    <main class="mg-orders">
      <PageHead title="Orders" count={line.count}>
        <StageCols cols={columns(b, q)} tint={seller} lit={only ? [only] : undefined} on={go} />
        <div class="mg-orders-line">
          <button type="button" class="w" disabled={!line.stuck} onClick={() => nav.push('orders/stuck', {})}>{`${line.stuck} stuck`}</button>
          <span>{`${line.waits} wait on you`}</span>
          <span><span class="mono">{money(line.moving)}</span> on the move</span>
        </div>
      </PageHead>
      <div class="mg-orders-body">
        <ChipRow label="Show">
          <FilterChip on={f === 'all' && !only} count={all.length} onClick={() => setF('all')}>All</FilterChip>
          <FilterChip on={f === 'stuck'} dot="#8E2A22" count={st.length} onClick={() => setF('stuck')}>Stuck</FilterChip>
          <FilterChip on={f === 'ruth'} count={all.filter(waits).length} onClick={() => setF('ruth')}>You decide</FilterChip>
          {lines > 0 && <FilterChip on={f === 'stock'} dot={by ? TINTS[by.tint].fg : undefined} count={lines} onClick={() => setF('stock')}>{by ? `${firstWord(by.name)}'s list` : 'Restock list'}</FilterChip>}
        </ChipRow>
        {f === 'stock' && lines > 0 && (
          <button type="button" class="mg-orders-stockrow" onClick={() => nav.push('orders/stock', {})}>
            {by && <Avatar initials={by.initials} tint={by.tint} size={32} />}
            <span class="mid">
              <b>{by ? `${firstWord(by.name)}'s restock list` : 'Restock list'}</b>
              <span class="mono s">{[`this trip · ${lines} ${lines === 1 ? 'line' : 'lines'} · ${money(plan.total)}`, plan.held.length ? `${plan.held.length} not yet` : ''].filter(Boolean).join(' · ')}</span>
            </span>
            <Icon name="chevron-right" size={18} stroke={2.2} />
          </button>
        )}
        {only && <H2 title={STAGE[only]} count={shown.length} />}
        {only && !shown.length && <div class="mg-orders-nostage" role="status">{`No orders in ${STAGE[only]}`}</div>}
        {!shown.length && !only && f !== 'stock' && <Empty />}
        {only ? shown.map((o) => <OrderCard key={o.id} o={o} b={b} q={q} now={t} stuck={st.includes(o)} />) : top.map((o) => <OrderCard key={o.id} o={o} b={b} q={q} now={t} stuck />)}
        {!only && STAGES.map((s) => {
          const os = rest.filter((o) => o.stage === s);
          if (!os.length) return null;
          return (
            <section key={s} class="mg-orders-group">
              <H2 title={STAGE[s]} count={os.length} />
              {os.map((o) => <OrderCard key={o.id} o={o} b={b} q={q} now={t} />)}
            </section>
          );
        })}
      </div>
    </main>
  );
}
