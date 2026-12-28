/* An agent brings their orders' cash (job 18): the same count, on `today/trip` with `agent`. Less than owed pays the oldest first. */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { handOn } from '../../../core/accounts/hand.ts';
import { agentCash } from '../../../core/accounts/needs.ts';
import type { AccountsBooks } from '../../../core/accounts/types.ts';
import { orderOwes } from '../../../core/money.ts';
import { orderNo } from '../../../core/names.ts';
import { dayOf, whenShort } from '../../../core/time.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { fig } from '../../../ui/Money.tsx';
import { ThenNow } from '../parts/hand.tsx';
import { Told } from '../parts/glyph.tsx';
import { now, retry, slideNow, waitingFor } from '../shell/store.ts';
import { CountDock } from './CountDock.tsx';
import { NotSent, Say } from '../parts/say.tsx';
import { Frame, None, useSlide, Went } from './parts.tsx';
import { firstOf } from './rules.ts';

export function AgentCount(p: { b: AccountsBooks; id: string }): JSX.Element {
  const { b, id } = p, a = b.agents.find((x) => x.id === id) || null, x = agentCash(b).find((y) => y.agentId === id), name = firstOf(a, 'The agent');
  const [typed, setTyped] = useState<string | null>(null), s = useSlide<{ was: number; now: number; counted: number; words: string }>();
  const cash = handOn(b, dayOf(now.value)).split.cash, kept = waitingFor('settleAgent', (k) => k[0] === id);
  const lead = a ? <Avatar initials={a.initials} tint={a.tint} size={44} /> : null;
  if (s.done) {
    const d = s.done;
    return <Frame title={`${name} brought cash`} lead={lead}><Went title={d.words} sub={`${fig(d.counted)} cash · ${whenShort(now.value, now.value)}`} /><div class="ow-a-today-pair"><ThenNow account="cash" was={d.was} now={d.now} good /></div><Told who={name} words={d.words} done /></Frame>;
  }
  if (!x) return <Frame title="Cash at the counter" lead={lead}><None icon="wallet" title={`Nothing from ${name}`} /></Frame>;
  const counted = typed != null ? Number(typed) || 0 : x.amount, over = counted - x.amount, words = x.orderIds.length === 1 ? `Paid · ${orderNo(x.orderIds[0])}` : 'Paid';
  const frame = { title: `${name} brings cash`, sub: `At the counter · ${whenShort(x.at, now.value)}`, lead };
  if (kept && kept.state !== 'refused') {
    return <Frame {...frame}><Say title="Not sent yet" sub="Kept on this phone" /><div class="ow-a-today-card keptrow">{lead}<span class="ow-a-today-t"><b>{frame.title}</b><small class="mono">{`${fig(Number((kept.args as unknown[])[3]))} · Counted`}</small></span><NotSent /></div></Frame>;
  }
  const bad = s.err || (kept ? kept.reason : null);
  const commit = () => (kept ? retry(kept.id) : s.run(() => slideNow('agent:' + id, 'settleAgent', id, x.orderIds, 'cash', counted), { was: cash, now: cash + counted, counted, words }));
  return (
    <Frame {...frame} dock={(
      <CountDock label="Cash brought" expected={x.amount} typed={typed} onType={setTyped} err={bad ? { title: 'Not counted. Nothing booked', sub: bad } : null} onCommit={commit}
        stop={over > 0 ? `Give back ${fig(over)}` : counted === 0 ? 'Count the cash' : null} told={<Told who={name} words={words} navy />} />
    )}>
      <div class="ow-a-today-card trip">
        {x.orderIds.map((o) => { const q = b.orders.find((y) => y.id === o); return q ? <div key={o} class="stop"><span><b>{q.client.name}</b><small class="mono">{orderNo(o)}</small></span><strong class="mono">{fig(orderOwes(q))}</strong></div> : null; })}
        {x.orderIds.length > 1 && <div class="paid"><b>Owes</b><strong class="mono">{fig(x.amount)}</strong></div>}
      </div>
      {typed !== '' && <div class="ow-a-today-pair"><ThenNow account="cash" was={cash} now={cash + counted} /></div>}
    </Frame>
  );
}
