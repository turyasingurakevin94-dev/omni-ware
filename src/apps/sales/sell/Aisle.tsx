/*
 * sell/aisle · an aisle open, as the Agent app's Find (agent.html renderFind; Kevin, 1 Jan 2027): the aisle and its
 * kinds as chips, how many, two cards a row (ShelfCard.tsx), and the order so far at the foot with Done.
 * It opens on the whole aisle, most sold first; a kind narrows it, tapped again it is the whole aisle.
 * Opened with { aisle, group? }, or a shelf: { group: 'usual' | 'new' | 'most' }.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { aisleItems, timesSold } from '../../../core/aisles.ts';
import type { Books, Item } from '../../../core/types.ts';
import { counted, plural } from '../../../core/names.ts';
import { avatarStyle } from '../../../ui/Avatar.tsx';
import { AisleIcon, Duo, Icon, phAgain, phFlame, phSearch, phSparkle } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { nav } from '../shell/nav.ts';
import { books, now } from '../shell/store.ts';
import type { ScreenProps } from '../shell/types.ts';
import { isNew } from './AislesSheet.tsx';
import { itemKey, whose } from './insights.ts';
import { add, cur, setQty, sums } from './model.ts';
import { openAisles } from './sheets.tsx';
import { ShelfCard, type Card } from './ShelfCard.tsx';
import { LastOrder } from './Start.tsx';
import './aisle.css';

/**
 * An item's kind: the plural word in its name ("Wire nails 4"" → Nails), else its first word ("Wheelbarrow,
 * heavy duty" → Wheelbarrow). Only letters count (no comma, size or number), a word in -ss is not a plural
 * ("Padlock brass"), and an acronym keeps its capitals (PVC, PPR).
 */
export function kindOf(name: string): string {
  const w = name.split(' · ')[0].split(/\s+/).map((x) => x.replace(/[^A-Za-z-]/g, '').replace(/^-+|-+$/g, '')).filter((x) => /[A-Za-z]{2,}/.test(x));
  const k = w.find((x) => /^[a-z]{4,}s$/i.test(x) && !/ss$/i.test(x)) || w[0] || name.trim();
  return isAcronym(k) ? k : k.charAt(0).toUpperCase() + k.slice(1).toLowerCase();
}
/** An aisle of no more cards than this is one screen: its kinds would be a chip for each card, so none are drawn. */
export const SMALL = 4;
/** The cards shown at a time, as the Agent app's findLimit. */
const PAGE = 40;
const isAcronym = (k: string) => /^[A-Z]{2,4}$/.test(k);
/** The kind in a sentence ("12 nails · most sold first", "3 PVC"). */
const kindWord = (k: string) => (isAcronym(k) ? k : k.toLowerCase());

/** Cards: an item and its other sizes of sale under one name, most sold first. */
function cardsOf(b: Books, items: Item[]): Card[] {
  const sold = timesSold(b);
  const by = new Map<string, Item[]>();
  items.forEach((it) => { const k = it.name.split(' · ')[0]; by.set(k, [...(by.get(k) || []), it]); });
  return [...by].map(([name, its]) => {
    const list = its.slice().sort((x, y) => (sold.get(y.id) || 0) - (sold.get(x.id) || 0));
    return { name, items: list, sold: list.reduce((s, i) => s + (sold.get(i.id) || 0), 0) };
  }).sort((x, y) => y.sold - x.sold || x.name.localeCompare(y.name));
}

export function AisleScreen(p: ScreenProps): JSX.Element | null {
  const b = books.value, x = cur.value, aisle = String(p.params.aisle || ''), shelf = String(p.params.group || '');
  const shelfMode = !aisle && !!shelf;
  const all = b ? (shelfMode ? b.items : aisleItems(b, aisle)) : [];
  // Its kinds, most sold first, then the biggest.
  const kinds = [...new Set(all.map((i) => kindOf(i.name)))].map((k) => { const cs = cardsOf(b as Books, all.filter((i) => kindOf(i.name) === k)); return { k, n: cs.length, sold: cs.reduce((t, c) => t + c.sold, 0) }; })
    .sort((m, n) => n.sold - m.sold || n.n - m.n);
  const small = kinds.reduce((t, k) => t + k.n, 0) <= SMALL || kinds.length < 2;
  const [picked, setKind] = useState(shelfMode ? '' : String(p.params.group || '')), kind = small || !kinds.some((k) => k.k === picked) ? '' : picked;
  const [q, setQ] = useState(''), [limit, setLimit] = useState(PAGE);
  if (!b || !x) return null;
  const c = x.customerId ? b.customers.find((y) => y.id === x.customerId) || null : null;
  let pool = shelfMode
    ? shelf === 'usual' && c ? b.items.filter((i) => c.usual.some((u) => u.itemId === i.id)) : shelf === 'new' ? b.items.filter((i) => isNew(i.listedAt, now.value)) : b.items
    : all.filter((i) => !kind || kindOf(i.name) === kind);
  if (q.trim()) pool = all.filter((i) => i.name.toLowerCase().includes(q.trim().toLowerCase()));
  const cards = cardsOf(b, pool).slice(0, shelf === 'most' ? 20 : undefined), shown = cards.slice(0, limit);
  const s = sums.value, n = x.lines.length, word = q.trim() ? 'found' : cards.length === 1 ? 'item' : kind ? kindWord(kind) : shelfMode ? 'items' : `in ${aisle}`;
  // A shelf from Browse the shop (SL33): its own name and icon, as on its chip in SL11.
  const shelfName = shelf === 'usual' && c ? `${whose(c.name)} usual` : shelf === 'new' ? 'New' : 'Most sold';
  const shelfIcon = shelf === 'usual' ? phAgain : shelf === 'new' ? phSparkle : phFlame;
  const inOrder = new Map(x.lines.map((l) => [itemKey(l), l]));
  return (
    <div class="sl-aisle">
      <div class="sl-aisle-top">
        <div class="sl-aisle-r">
          <button type="button" class="sl-aisle-back" aria-label={`Back to ${c ? whose(c.name) : 'the'} order`} onClick={() => nav.back()}><Icon name="back" size={20} stroke={2} /></button>
          <label class="sl-aisle-q"><Duo i={phSearch} size={20} color="#1C2233" /><input type="search" placeholder={`Search ${aisle || 'the shop'}`} aria-label={`Search ${aisle || 'the shop'}`} value={q} onInput={(e) => { setQ((e.target as HTMLInputElement).value); setLimit(PAGE); }} />
            {q && <button type="button" aria-label="Clear search" onClick={() => setQ('')}><Icon name="close" size={16} stroke={2.2} /></button>}</label>
        </div>
        <div role="group" aria-label="Show" class="sl-aisle-k">
          <button type="button" class="sl-aisle-a" aria-label={`Aisle: ${shelfMode ? shelfName : aisle}. Change aisle`} onClick={() => openAisles()}><span aria-hidden="true">{shelfMode ? <Duo i={shelfIcon} size={18} color="#FFFFFF" /> : <AisleIcon aisle={aisle} size={18} color="#FFFFFF" />}</span>{shelfMode ? shelfName : aisle}<Icon name="chevron-down" size={16} stroke={2.2} /></button>
          {!shelfMode && !small && !q.trim() && <><i aria-hidden="true" />{kinds.map((k) => <button key={k.k} type="button" aria-pressed={kind === k.k} class={kind === k.k ? 'on' : ''} onClick={() => { setKind(kind === k.k ? '' : k.k); setLimit(PAGE); }}>{k.k}</button>)}</>}
        </div>
      </div>
      <main class="sl-aisle-m">
        <div class="sl-aisle-c"><b class="mono">{cards.length}</b>{` ${word}`}</div>
        <div class="sl-aisle-g">
          {shown.map((cd) => {
            const l = cd.items.map((i) => inOrder.get(itemKey(i))).find(Boolean) || null;
            const u = shelf === 'usual' && c ? c.usual.find((y) => cd.items.some((i) => itemKey(i) === itemKey(y))) : null;
            return <ShelfCard key={cd.name} card={cd} line={l} usual={u && c ? { qty: u.qty, who: whose(c.name) } : undefined} onAdd={(it, k, by) => add(it, k, by)} onQty={(id, v) => setQty(id, v)} />;
          })}
        </div>
        {shelf === 'usual' && c && <LastOrder b={b} c={c} />}
        {cards.length > limit && <button type="button" class="sl-aisle-more" onClick={() => setLimit(limit + PAGE)}>Show <span class="mono">{Math.min(PAGE, cards.length - limit)}</span> more</button>}
      </main>
      <div aria-hidden="true" class="sl-aisle-fade" />
      <button type="button" class="sl-aisle-bar" aria-label={`Done: ${counted(n, 'item')}, ${fig(s ? s.total : 0)}. Back to the order`} onClick={() => nav.back()}>
        {c ? <span aria-hidden="true" class="ow-av" style={avatarStyle({ initials: c.initials, tint: c.tint, size: 44, font: 13 })}>{c.initials}</span>
          : <span aria-hidden="true" class="ow-av sl-aisle-bk"><Icon name="basket" size={20} stroke={1.9} /></span>}
        <span class="sl-aisle-t"><span class="mono">{fig(s ? s.total : 0)}</span><span class={'mono' + (s && s.coming > 0 ? ' coming' : '')}>{counted(n, 'item')}{s && s.coming > 0 && ` · ${s.coming} price${s.coming === 1 ? '' : 's'} coming`}</span></span>
        <span class="sl-aisle-done">Done<Icon name="chevron-right" size={16} stroke={2.2} /></span>
      </button>
    </div>
  );
}
