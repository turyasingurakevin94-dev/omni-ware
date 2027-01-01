/*
 * The + as it opens (Plus p1): every kind at the top, the last cost's kind and account already picked, its
 * note offered beside the pen (a tap takes it; it is never filled in by itself, ACC-008), the amount (typed with the phone's own keyboard) and the slide under the thumb. More turns the page into every Out kind; the dock does not move.
 * Customer, Loan, Asset sold, Asset and the moves go to their own face (the other files here).
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { lastCost } from '../../../core/accounts/book.ts';
import { dayMoney, handOn, sumOf } from '../../../core/accounts/hand.ts';
import { kindOf, kindOfCategory, type Kind, type KindId } from '../../../core/accounts/kinds.ts';
import { ACCOUNT_WORD, type Account, type AccountsBooks } from '../../../core/accounts/types.ts';
import { money } from '../../../core/money.ts';
import { dayLabel, dayOf } from '../../../core/time.ts';
import { fig } from '../../../ui/Money.tsx';
import { SectionHead } from '../../../ui/SectionHead.tsx';
import { cx } from '../../../ui/util.tsx';
import { Mark, Tile } from '../parts/glyph.tsx';
import { AccountPicker, DockTotal, KindTile } from '../parts/plus.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, now } from '../shell/store.ts';
import { IN_TILES, lastOf, MOVES, OUT_ALL, OUT_FIRST, startKind } from './rules.ts';
import { CloseX, Commit, Seg, Sheet, useSend } from './Sheet.tsx';

function openKind(k: Kind): void {
  if (k.group === 'move') { nav.replace('plus/move', { from: k.from, to: k.to }); return; }
  const own: Partial<Record<KindId, string>> = { customer: 'plus/customer', loan: 'plus/loan', assetSold: 'plus/sold', asset: 'plus/asset' };
  nav.replace(own[k.id] as string);
}
const stays = (k: Kind): boolean => startKind(k.id) != null;

/** More or Less: the same tile, on the quiet ground. */
function FoldTile(p: { word: string; up?: boolean; onTap: () => void }): JSX.Element {
  return <button type="button" aria-expanded={!!p.up} class={cx('ax-kind ow-a-plus-fold', p.up && 'tall')} onClick={p.onTap}><span class="ax-kind-i"><Mark name={p.up ? 'chevron-up' : 'chevron-down'} size={16} /></span><span>{p.word}</span></button>;
}

function Note(p: { value: string; onChange: (v: string) => void; onDone: () => void }): JSX.Element {
  return <input class="ow-a-plus-note-in" aria-label="Note" placeholder="Note" maxLength={120} value={p.value} autoFocus onInput={(e) => p.onChange((e.target as HTMLInputElement).value)} onBlur={p.onDone} onKeyDown={(e) => { if (e.key === 'Enter') p.onDone(); }} />;
}

function View(p: { b: AccountsBooks; params: Params }): JSX.Element {
  const { b } = p, day = dayOf(now.value), split = handOn(b, day).split;
  const [id, setId] = useState<KindId | null>(() => { const asked = startKind(p.params.kind), last = lastCost(b); return asked || (last ? kindOfCategory(last.category).id : null); });
  const [more, setMore] = useState(!!p.params.more);
  const [typed, setTyped] = useState('');
  const [picked, setPicked] = useState<Account | null>(null);
  const [notes, setNotes] = useState<Partial<Record<KindId, string>>>({});
  const [editing, setEditing] = useState(false);

  const k = id ? kindOf(id) as Kind : null, out = !!k && k.group === 'out', was = k ? lastOf(b, k) : null;
  const noted = !!k && (out || k.id === 'otherIn'), note = k && noted ? notes[k.id] ?? '' : '', offer = was && was.note && !note ? was.note : '', account = picked || (was ? was.account : out ? 'cash' : 'bank'), amount = Number(typed) || 0;
  const send = useSend('plus', JSON.stringify([id, amount, account, note]));
  const lock = !k ? 'Pick a kind' : !amount ? 'Type the amount' : out && amount > split[account] ? `${ACCOUNT_WORD[account]} has only ${money(split[account])}` : null;
  const pick = (x: Kind) => { setEditing(false); if (stays(x)) setId(x.id); else openKind(x); };
  const word = k ? k.word : '', seg = !!k && k.group === 'in';
  const go = () => send.go('book', [(k as Kind).book, amount, account, null, { category: (k as Kind).category, ...(note.trim() ? { note: note.trim() } : {}) }], `${word} · ${money(amount)}`);
  /** A kind from behind More stands in the last tile's place, ticked, once the page is folded again: More always shows (ACC-009). */
  const folded = k && out && k.folded ? k : null;

  const set = (v: string) => k && setNotes({ ...notes, [k.id]: v });
  const noteLine = !noted ? undefined : editing ? <Note value={note} onChange={set} onDone={() => setEditing(false)} /> : (
    <span class="ow-a-plus-notes">
      <button type="button" class="ow-a-plus-note" aria-label={`Note: ${note || 'none'}, change`} onClick={() => setEditing(true)}><Mark name="pen" size={13} /><span>{note || 'Note'}</span></button>
      {offer && <button type="button" class="ow-a-plus-note offer" aria-label={`Use the last note: ${offer}`} onClick={() => set(offer)}><span>{offer}</span></button>}
    </span>
  );
  const type = { label: 'Amount', value: typed, onChange: setTyped };
  return (
    <Sheet label="Money in, out or moved" failed={send.failed} zero={!amount} class="kinds" dock={(
      <>
        {k && out
          ? <DockTotal name={editing ? undefined : word} value={amount ? -amount : 0} sub={noteLine} type={type} />
          : <DockTotal name={editing ? undefined : k ? 'Other' : 'Pick a kind'} value={amount ? fig(amount, false, true) : 0} tone={amount ? 'mint' : undefined} sub={noteLine} type={k ? type : undefined} />}
        {seg && <Seg<KindId> navy label="Whose money" value={id} onChange={setId} items={[{ id: 'otherIn', word: 'Other' }, { id: 'ownerIn', word: 'Owner puts in', icon: 'person' }]} />}
        {k && <AccountPicker value={account} onChange={setPicked} was={split} after={amount ? (a) => split[a] + (out ? -amount : amount) : undefined} />}
        <Commit send={send} lock={lock} label={`${out ? 'Pay' : 'Take'} ${money(amount)}`} go={go} />
      </>
    )}>
      <span class="ow-a-plus-x"><CloseX /></span>
      {more
        ? <section><SectionHead title="Out" /><div class="ow-a-plus-3">{OUT_ALL.map((x) => <KindTile key={x.id} kind={x} tall on={x.id === id} onTap={() => pick(x)} />)}<FoldTile word="Less" up onTap={() => setMore(false)} /></div></section>
        : (
          <>
            <section><SectionHead title="In" /><div class="ow-a-plus-4">{IN_TILES.map((x) => <KindTile key={x.id} kind={x} on={x.id === id || (x.id === 'otherIn' && id === 'ownerIn')} onTap={() => pick(x)} />)}</div></section>
            <section><SectionHead title="Out" /><div class="ow-a-plus-4">
              {(folded ? [...OUT_FIRST.slice(0, -1), folded] : OUT_FIRST).map((x) => <KindTile key={x.id} kind={x} on={x.id === id} onTap={() => pick(x)} />)}
              <FoldTile word="More" onTap={() => setMore(true)} />
            </div></section>
            <section><SectionHead title="Move" /><div class="ow-a-plus-3">{MOVES.map((x) => <KindTile key={x.id} kind={x} onTap={() => pick(x)} />)}</div></section>
          </>
        )}
      {!k && sumOf(dayMoney(b, day).out) === 0 && <div class="ow-a-plus-card ow-a-plus-none"><Tile what="arrow-up" tone="good" size={44} /><span><b>Nothing out today</b><small class="mono">{dayLabel(day)}</small></span></div>}
    </Sheet>
  );
}

export function Money(p: { params: Params }): JSX.Element | null {
  return books.value && <View b={books.value} params={p.params} />;
}
