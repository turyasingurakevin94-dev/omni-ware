/*
 * Who to ask (route `decide/ask`, { ask } with no supplier): an ask nobody here sells or sells like, or that every
 * supplier asked said no to. Those who sell like it come first, then the rest; a tap opens that supplier's one
 * message with this ask in it. Nobody left to ask: a new supplier, or Drop.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { sellsLike } from '../../../core/sourcing/match.ts';
import { firstWord } from '../../../core/names.ts';
import type { Ask, SourcingBooks, Supplier } from '../../../core/sourcing/types.ts';
import { Search } from '../../../ui/Search.tsx';
import { nav } from '../shell/nav.ts';
import { Pick, Tile } from '../capture/parts.tsx';
import { likeWhy } from '../capture/rules.ts';
import { Foot, Head, Sheet } from './parts.tsx';
import { oneWord } from '../../../core/sourcing/packing.ts';
import { pricesIn } from '../../../core/sourcing/rules.ts';
import { fig } from '../../../ui/Money.tsx';
import { initialsOf, qtyWord } from './rules.ts';

/** Suppliers listed at once; past it, the search finds the rest. */
const SHOWN = 8;

export function PickSupplier(p: { b: SourcingBooks; a: Ask; add?: boolean }): JSX.Element {
  const { b, a } = p;
  const best = pricesIn(a)[0];
  const [q, setQ] = useState('');
  const asked = a.quotes.filter((x) => x.askedAt != null || x.price != null || x.no);
  const left = b.suppliers.filter((s) => !asked.some((x) => x.supplierId === s.id));
  const like = [...new Set([...a.like, ...sellsLike(a.name, b)])];
  const rank = (s: Supplier) => { const i = like.indexOf(s.id); return i < 0 ? like.length : i; };
  const list = left.filter((s) => s.name.toLowerCase().includes(q.trim().toLowerCase())).sort((x, y) => rank(x) - rank(y) || x.name.localeCompare(y.name)).slice(0, SHOWN);
  const said = asked.filter((x) => x.no).map((x) => firstWord(b.suppliers.find((s) => s.id === x.supplierId)?.name || ''));
  return (
    <Sheet label={`Who to ask for ${a.name}`} tile={{ icon: 'search' }} title={a.name} sub={p.add && best ? `${b.suppliers.find((s) => s.id === best.supplierId)?.name || 'A supplier'} · ${fig(best.price as number)} a ${oneWord(best.unit)}` : [qtyWord(a), said.length ? `Not found · ${said.join(', ')}` : 'Nobody asked yet'].filter(Boolean).join(' · ')}
      foot={(
        <Foot words={left.length ? (p.add ? 'Tap a supplier' : 'Tap who to ask') : 'Every supplier asked'}>
          {!p.add && <button type="button" class="ow-s-capture-glass ow-s-decide-dropit" aria-label={`Drop ${a.name}: opens the slide`} onClick={() => nav.replace('decide/drop', { ask: a.id })}>Drop</button>}
        </Foot>
      )}>
      <Head title={p.add ? 'Who else has it?' : 'Who to ask'} count={q.trim() ? list.length : left.length} />
      {left.length > SHOWN && <Search class="ow-s-capture-search" placeholder="supplier’s name" label="Find a supplier" value={q} onInput={setQ} />}
      {list.map((s) => (
        <Pick key={s.id} lead={<Tile letters={initialsOf(s.name)} />} title={s.name} sub={likeWhy(b, s.id, a.name)} label={`Ask ${s.name}`}
          on={() => nav.replace(p.add ? 'decide/price' : 'decide/ask', p.add ? { supplier: s.id, ask: a.id, add: 1 } : { supplier: s.id, ask: a.id })} />
      ))}
      <Pick dashed lead={<Tile icon="plus" />} title="New supplier" label="New supplier" on={() => nav.push('suppliers/new', q.trim() ? { words: q.trim() } : {})} />
    </Sheet>
  );
}
