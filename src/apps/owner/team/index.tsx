/*
 * Team & rules (Team.png phones 1 to 8). `team` is started from the shared parts, to show them in use. Builder C: finish it
 * (each number opened in its row with PickNumber, Save a copy, Set-up, Delete or restore), then the other ids of the area.
 */
import type { JSX } from 'preact';
import { goalOf, personOf, staffOf, teamCards, wages } from '../../../core/owner/rules.ts';
import type { NumberKey, OwnerBooks } from '../../../core/owner/types.ts';
import { days, hour, markupWord } from '../../../core/owner/words.ts';
import { money } from '../../../core/money.ts';
import type { ScreenDef } from '../../../ui/stack.ts';
import { Pill, Rows, Sec } from '../parts/bits.tsx';
import type { MarkName } from '../parts/glyph.tsx';
import { NumberRow, TeamCard } from '../parts/rule.tsx';
import { ShopBands } from '../parts/say.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books } from '../shell/store.ts';
import './team.css';

const numbers = (b: OwnerBooks): { key: NumberKey; icon: MarkName; name: string; value: string }[] => {
  const n = b.numbers, goal = goalOf(b);
  return [
    { key: 'goal', icon: 'target', name: 'Shop’s goal', value: goal ? money(goal) : 'None' }, { key: 'prices', icon: 'tag', name: 'Prices a day', value: String(n.prices) },
    { key: 'markup', icon: 'percent', name: 'Shop’s markup', value: markupWord(n.markup) }, { key: 'hold', icon: 'lock', name: 'Hold credit after', value: n.hold.on ? days(n.hold.days) : 'Off' },
    { key: 'summary', icon: 'moon', name: 'Evening summary', value: hour(n.summary) },
  ];
};

function Team(_p: { params: Params }): JSX.Element | null {
  const b = books.value;
  if (!b) return null;
  const cards = teamCards({ people: staffOf(b) });
  return (
    <main class="ow-u-team">
      <header><h1>Team & rules</h1><Pill tone="navy" icon="plus" onClick={() => nav.push('team/hire')}>Hire</Pill></header>
      <ShopBands />
      <p><b>{`${staffOf(b).length} people`}</b><span><span class="mono">{money(wages(b))}</span> a month</span></p>
      {[cards.slice(0, 4), cards.slice(4)].map((r, i) => r.length > 0 && <div class="cards" key={i}>{r.map((c) => <TeamCard key={c.word} {...c} />)}</div>)}
      <Sec title="Numbers" right="Set by" />
      <Rows>{numbers(b).map((n) => <NumberRow key={n.key} icon={n.icon} name={n.name} value={n.value} by={personOf(b, b.numbers.setBy[n.key])} on={() => (n.key === 'goal' ? nav.push('team/goal') : nav.replace('team', { open: n.key }))} />)}</Rows>
    </main>
  );
}

export const screens: Record<string, ScreenDef> = { team: { view: Team } };
