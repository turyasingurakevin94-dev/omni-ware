/*
 * Today's rows, one per kind of the core's lists (core/sourcing/rules.ts), drawn with the one Row:
 *
 *   CardNeed      on an item's card: the supplier to ask · nobody sells it · its decision (DecideRow)
 *   NeedView      off the cards: a supplier's prices to ask for, a search that found nothing (Same / Ask for it),
 *                 a supplier's new price, an item they offer (Said.tsx)
 *   DecideRow     the Decide card: who asked, the bell of List it, each supplier's bar, Per client / Stock it
 *   WaitView      Waiting on others: "Asked · 09:12", what was asked, Price · All same + Some changed · No reply
 *   CleanView     Clean-up: Merge (the slide sheet) · Same item · Apply · Move to {aisle} (10 s Undo)
 *
 * The body of a row opens its detail by id (BUILD.md "Today opens the others by id").
 */
import type { JSX } from 'preact';
import { firstWord, initials } from '../../../core/names.ts';
import { clients, leadAsker, stageOf, WORD, type CleanRow, type NeedRow, type WaitRow } from '../../../core/sourcing/rules.ts';
import type { Ask, SourcingBooks } from '../../../core/sourcing/types.ts';
import { whenShort } from '../../../core/time.ts';
import { cx } from '../../../ui/util.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { nav } from '../shell/nav.ts';
import { askSupplier, held, onRow } from './actions.ts';
import { EyeLine, FromChip, Sees } from '../parts/marks.tsx';
import { Lead, Mono, Pill, Row, type PillDef } from './Row.tsx';
import { askWords, priceLine, quoteBars } from './rules.ts';
import { act, now } from '../shell/store.ts';
import { OfferRow, SaidRow, StillRow } from './Said.tsx';
import { how } from '../suppliers/ask.ts';

const supName = (b: SourcingBooks, id: string): string => b.suppliers.find((s) => s.id === id)?.name || 'A supplier';
const memberName = (b: SourcingBooks, id: string | null): string => (id && (b.team.find((m) => m.id === id) || b.agents.find((a) => a.id === id))?.name) || '';
const supLead = (b: SourcingBooks, id: string): JSX.Element => <Lead text={initials(supName(b, id))} />;

/** The bell of List it: the asker is pushed "Listed" (request.listed). */
function listedBell(a: Ask): JSX.Element | null {
  const x = a.askers.find((y) => y.kind === 'sales' || y.kind === 'agent' || y.kind === 'buyer');
  return x ? <Sees bell who={firstWord(x.name)} word={WORD.listed} /> : null;
}

/** A supplier to ask for the item whose card this is: the card has named the item and who wants it, so the row is the supplier. */
export function CardAsk(p: { b: SourcingBooks; a: Ask; sid: string | null; k: string; ids: string[] }): JSX.Element {
  const { b, a, sid } = p, x = a.clientWaits ? a.askers.find((y) => y.kind === 'buyer') || leadAsker(a) : leadAsker(a);
  const n = sid ? b.prices.filter((q) => q.supplierId === sid).length : 0;
  const eye = x && x.kind !== 'me' ? <EyeLine x={x} stage="looking" /> : null;
  return (
    <Row k={p.k} lead={sid ? supLead(b, sid) : <Lead icon="asked" />} title={sid ? supName(b, sid) : 'Nobody sells it yet'}
      label={`${a.name}, ${a.clientWaits ? 'client waits, ' : ''}${sid ? 'ask ' + supName(b, sid) : 'pick a supplier'}`}
      on={() => nav.push('decide/ask', sid ? { supplier: sid } : { ask: a.id })} onLabel={sid ? `${supName(b, sid)}: read the message` : `${a.name}: who to ask`}
      sub={sid ? <Mono>{`${n} price${n === 1 ? '' : 's'}`}</Mono> : <Mono>pick who to ask</Mono>}
      lines={a.clientWaits || eye ? [<>{a.clientWaits && <span class="ow-s-today-warnchip">{WORD.clientWaits}</span>}{eye}</>] : []}
      pills={[{ word: WORD.ask, label: sid ? `Ask ${supName(b, sid)} for ${a.name} ${how(b, sid)}` : `Ask for ${a.name}: pick a supplier`,
        on: () => (sid ? askSupplier(p.k, sid, p.ids) : nav.push('decide/ask', { ask: a.id })) }]} />
  );
}

/** A Needs-you row inside its item's card on a stage page. */
export function CardNeed(p: { b: SourcingBooks; r: NeedRow; a: Ask }): JSX.Element | null {
  const { b, r, a } = p;
  if (r.kind === 'waits') return <CardAsk b={b} a={a} sid={r.supplierId} k={r.key} ids={[a.id]} />;
  if (r.kind === 'ask') return <CardAsk b={b} a={a} sid={r.supplierId} k={r.key} ids={r.asks.map((x) => x.id)} />;
  if (r.kind === 'decide') return <DecideRow b={b} ask={a} drop={r.drop} k={r.key} />;
  if (r.kind !== 'nobody') return null;
  const no = a.quotes.filter((q) => q.no);
  return (
    <Row k={r.key} lead={<Lead icon="asked" />} title={no.length ? 'Not found yet' : 'Nobody sells it yet'}
      sub={<Mono>{no.length ? `${no.map((q) => firstWord(supName(b, q.supplierId))).join(', ')} ${no.length === 1 ? 'does' : 'do'} not have it` : 'pick who to ask'}</Mono>}
      on={() => nav.push('decide/ask', { ask: a.id })} onLabel={`${a.name}: who to ask`}
      pills={[{ word: WORD.ask, label: `Ask for ${a.name}: pick a supplier`, on: () => nav.push('decide/ask', { ask: a.id }) }]} />
  );
}

/** Needs you off the item cards: a supplier's prices to ask for (Today's prices), what they sent, a search that found nothing (Clean-up). */
export function NeedView(p: { b: SourcingBooks; r: NeedRow }): JSX.Element | null {
  const { b, r } = p;
  if (r.kind === 'ask') {
    const asks = r.asks;
    const lead = asks.length === 1 ? leadAsker(asks[0]) : null;
    const what = asks.length ? `${asks.map((a) => a.name).join(', ')}${r.prices.length ? ` and ${r.prices.length} price${r.prices.length === 1 ? '' : 's'}` : ''}` : `${r.prices.length} price${r.prices.length === 1 ? '' : 's'}`;
    return (
      <Row k={r.key} lead={supLead(b, r.supplierId)} title={supName(b, r.supplierId)}
        on={() => nav.push('decide/ask', { supplier: r.supplierId })} onLabel={`${supName(b, r.supplierId)}: read the message`}
        sub={<Mono>{askWords(r, now.value)}</Mono>}
        lines={asks.length ? [<>{lead && lead.kind !== 'me' && <FromChip x={lead} />}{lead && <EyeLine x={lead} stage="looking" />}</>] : []}
        pills={[{ word: WORD.ask, label: asks.length ? `Ask ${supName(b, r.supplierId)} for ${what} ${how(b, r.supplierId)}` : `Ask ${supName(b, r.supplierId)} to confirm ${what} ${how(b, r.supplierId)}`,
          on: () => askSupplier(r.key, r.supplierId, asks.map((a) => a.id)) }]} />
    );
  }
  if (r.kind === 'miss') {
    const g = r.group, c = r.closest;
    return (
      <Row k={r.key} lead={<Lead icon="search" />} title={g.label} label={`${g.label}, ${WORD.foundNothing}, ${g.misses.length} times`}
        on={() => nav.push('capture/miss', { key: g.key })} onLabel={`${g.label}: who searched`}
        sub={<Mono>{c ? `= ${c.name}? · ${g.misses.length}×` : `${WORD.foundNothing} · ${g.misses.length}×`}</Mono>}
        pills={[c ? { word: WORD.same, soft: true, label: `Same as ${c.name}, undo 10 seconds`, on: () => held(r.key, `${WORD.same} · ${c.name}`, 'missSame', [g.norms, c.id]) }
          : { word: WORD.askFor, soft: true, label: `Ask for ${g.label}`, on: () => { void onRow(r.key, async () => { await act('missAskFor', g.label, g.norms); return { kept: false }; }, () => undefined); } }]} />
    );
  }
  if (r.kind === 'said') return <SaidRow b={b} x={r.said} k={r.key} />;
  if (r.kind === 'still') return <StillRow b={b} sid={r.supplierId} said={r.said} k={r.key} />;
  return null;
}

/** + Supplier: one more supplier for an ask not listed yet, to ask or with their price in hand (board "+ Supplier"). */
export function AddSupplier(p: { a: Ask }): JSX.Element {
  return (
    <button type="button" class="ow-s-today-add" aria-label={`Add a supplier for ${p.a.name}`} onClick={(e) => { e.stopPropagation(); nav.push('decide/ask', { ask: p.a.id, add: 1 }); }}>
      <Icon name="plus" size={16} stroke={2.2} />Supplier
    </button>
  );
}

/** The Decide rows, inside the item's card (its name and who asked are the card's head): a line per supplier, Per client (navy) and Stock it; with 0 clients, Drop, and List it once it has a price (first, when it was seen at a shop). */
export function DecideRow(p: { b: SourcingBooks; ask: Ask; drop: boolean; k: string }): JSX.Element {
  const { b, ask: a } = p;
  const bars = quoteBars(a);
  // Seen at a shop and priced, nobody has to ask for it: listing it is what it was seen for (Kevin, 30 Dec 2026).
  const listIt = { word: WORD.list, label: `List ${a.name}: opens the List sheet`, on: () => nav.push('decide/list', { ask: a.id, hold: 'stock' }) };
  const dropIt = { word: WORD.drop, label: `Drop ${a.name}: opens the slide`, on: () => nav.push('decide/drop', { ask: a.id }) };
  const best = bars[0], hasPrice = !!best && best.price != null;
  // No bars (Kevin, 30 Dec 2026): each supplier a line, the cheapest of several tagged Best.
  const compare = bars.filter((q) => q.price != null).length > 1;
  if (p.drop && !hasPrice) {
    return <Row k={p.k} lead={<Lead icon="tag" />} title={WORD.noReply} label={`${a.name}, ${stageOf(a)}, nobody asked`} sub={<Mono>{`${clients(a).length} clients`}</Mono>} pills={[dropIt]} />;
  }
  return (
    <div class="ow-s-today-decide" aria-label={`${a.name}, ${a.askers.map((x) => 'from ' + firstWord(x.name)).join(', ')}`}>
      <div class="ow-s-today-decide-top">
        <Lead icon="scales" tone="decide" />
        <div class="ow-s-today-decide-t">
          {!p.drop && listedBell(a) && <span class="ow-s-today-decide-chips">{listedBell(a)}</span>}
          <span class="ow-s-today-bars">
            {/* Each supplier a line that ends in a pen: a tap types or changes that supplier's price and packing for this item
                (board "A pen on each supplier line"; Kevin, 30 Dec 2026: "just add an edit icon on the card"). */}
            {bars.map((q) => (
              <button key={q.supplierId} type="button" class={cx('ow-s-today-bar none tap', q.price == null && 'todo', q.no && 'no')}
                aria-label={`${q.price == null ? 'Type' : 'Change'} ${supName(b, q.supplierId)}’s price for ${a.name}`}
                onClick={() => nav.push('decide/price', { supplier: q.supplierId, ask: a.id })}>
                <span class="n">{supName(b, q.supplierId)}</span>
                {q.best && compare && <b class="tag">Best</b>}
                <span class={cx('mono v', q.best && 'best')}>{q.word}</span>
                <span class="pen" aria-hidden="true"><Icon name="pen" size={13} stroke={2.2} /></span>
              </button>
            ))}
          </span>
        </div>
      </div>
      <div class="ow-s-today-decide-pills">
        <AddSupplier a={a} />
        {p.drop ? (a.seen ? <><Pill {...listIt} /><Pill {...dropIt} outline /></> : <><Pill {...dropIt} /><Pill {...listIt} outline /></>) : <>
        <Pill word={WORD.client} label="Per client: open the List sheet" on={() => nav.push('decide/list', { ask: a.id, hold: 'client' })} />
        <Pill word={WORD.stock} label="Stock it: open the List sheet" outline on={() => nav.push('decide/list', { ask: a.id, hold: 'stock' })} /></>}
      </div>
    </div>
  );
}

/** Waiting on others (`ask`: inside that item's card, where only the supplier and when is said; Kevin, 30 Dec 2026: the rest "is only noise"): what Moses asked a supplier, and the pills to enter their WhatsApp answer when it comes. */
export function WaitView(p: { b: SourcingBooks; r: WaitRow; ask?: string }): JSX.Element {
  const { b, r } = p;
  const name = supName(b, r.supplierId);
  const asked = `${WORD.asked} · ${whenShort(r.askedAt, now.value)}${r.pills ? '' : ` · ${WORD.noReply}`}`;
  const lines = [
    // What this supplier still owes: a new ask to them (another's price does not answer it), or it is listed.
    ...r.asks.map((a) => `${a.name} · ${stageOf(a) === 'listed' && a.listedAt ? `${WORD.listed} · ${whenShort(a.listedAt, now.value)}` : WORD.newAsk}`),
    ...(r.prices.length ? [priceLine(r.prices)] : []),
  ];
  const pills: PillDef[] = r.pills === 'price'
    ? [{ word: WORD.price, label: `Price: type what ${name} said`, on: () => nav.push('decide/price', p.ask ? { supplier: r.supplierId, ask: p.ask } : { supplier: r.supplierId }) }]
    : r.pills === 'prices'
      ? [{ word: WORD.allSame, label: `All same: ${name}'s ${r.prices.length} prices are still right, undo 10 seconds`, on: () => held(r.key, `${WORD.allSame} · ${name}`, 'pricesSame', [r.supplierId]) },
        { word: WORD.someChanged, label: `Some changed: type ${name}'s new prices`, outline: true, on: () => nav.push('decide/price', { supplier: r.supplierId }) }]
      : [];
  return (
    <Row k={r.key} lead={supLead(b, r.supplierId)} title={name} label={`${name}, asked at ${whenShort(r.askedAt, now.value)}`}
      on={() => nav.push('suppliers/one', { id: r.supplierId })} onLabel={`${name}: their page`}
      sub={<Mono>{asked}</Mono>} pills={pills}
      lines={!p.ask && lines.length ? [<span class="ow-s-today-lines">{lines.map((l) => <Mono key={l}>{l}</Mono>)}</span>] : []} />
  );
}

export function CleanView(p: { b: SourcingBooks; r: CleanRow }): JSX.Element {
  const { b, r } = p;
  if (r.kind === 'offer') return <OfferRow b={b} x={r.said} k={r.key} />;
  if (r.kind === 'merge') {
    const { keep, fold } = r.pair;
    return (
      <Row k={r.key} lead={<Lead icon="merge" />} title={keep.name} sub={<Mono>{`= ${fold.name}?`}</Mono>}
        pills={[{ word: WORD.merge, soft: true, label: `Merge ${fold.name} into ${keep.name}: opens the slide`, on: () => nav.push('decide/merge', { keep: keep.id, fold: fold.id }) }]} />
    );
  }
  if (r.kind === 'same') {
    const { a, b: other } = r.pair;
    return (
      <Row k={r.key} lead={<Lead icon="same-item" />} title={other.name} sub={<Mono>{`= ${a.name}?`}</Mono>}
        pills={[{ word: WORD.same, soft: true, label: `Same item: keep ${a.name}, undo 10 seconds`,
          on: () => held(r.key, WORD.sameItem, 'sameItem', [a.id, other.id, r.pair.fixId]) }]} />
    );
  }
  if (r.kind === 'fix') {
    const f = r.fix, x = f.fixes.find((y) => y.field !== 'same') || f.fixes[0], who = firstWord(memberName(b, f.by));
    return (
      <Row k={r.key} lead={<Lead icon={x.field === 'phone' ? 'phone' : 'pen'} />} title={`${supName(b, f.supplierId)} · ${x.field}`}
        sub={<Mono>{`→ ${x.now}${who ? ` · ${who}` : ''}`}</Mono>}
        pills={[{ word: WORD.apply, soft: true, label: `Apply ${who ? who + '’s' : 'the'} fix, ${x.was || 'nothing'} to ${x.now}, undo 10 seconds`,
          on: () => held(r.key, 'Applied', 'applyFix', [f.id]) }]} />
    );
  }
  const it = r.item;
  return (
    <Row k={r.key} lead={<Lead icon="move-aisle" />} title={it.name} sub={<Mono>{`${it.aisle || 'no aisle'} → ${r.to}`}</Mono>}
      pills={[{ word: 'Move', soft: true, label: `Move to ${r.to}: ${r.n} of ${r.total} like it are there, undo 10 seconds`,
        on: () => held(r.key, `Moved to ${r.to}`, 'moveAisle', [it.id, r.to]) }]} />
  );
}
