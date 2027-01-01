/*
 * An item on the Shelf's wall (canvas "The Shelf, rethought", row 1): its picture, how many big under it, its name.
 *
 *   <Tile b={b} it={it} at={at} />     two to a row
 *   <Big … />                          the best match of a search, its picture wide
 *   <Row … />                          the other matches
 *   <Need … />                         Running out: the figure, who wants it, Need more
 *   <Letter a="C" />                   an aisle's letter on its colour
 */
import type { ComponentChildren, JSX } from 'preact';
import { useState } from 'preact/hooks';
import { unitsOf } from '../../../core/names.ts';
import { letterOf, lookOf, onShelf } from '../../../core/store/shelf.ts';
import type { ShelfItem, YardBooks } from '../../../core/store/types.ts';
import { AISLE, aisleKey, Icon } from '../../../ui/icons.tsx';
import { cx, Tap } from '../../../ui/util.tsx';
import { nav, top } from '../shell/nav.ts';
import { buyerName } from '../shell/who.ts';
import { Drawn } from './glyphs.tsx';
import { asked, faceOf, wantedBy, weekWords, type ItemFace } from './say.ts';

/** To an item, keeping where the wall was. */
export function openItem(key: string, act?: string): void {
  top.peek().params.y = Math.round(window.scrollY);
  nav.push('shelf/item', act ? { key, act } : { key });
}

export function Letter(p: { aisle: string | null; letter: string | null; size?: number; on?: boolean }): JSX.Element {
  const c = AISLE[aisleKey(p.aisle || '')], z = p.size || 26;
  return <span role="img" aria-label={p.letter ? `Aisle ${p.letter}` : 'No aisle yet'} class={cx('sw-letter mono', p.on && 'on')} style={{ width: `${z}px`, height: `${z}px`, borderRadius: `${Math.round(z * 0.32)}px`, fontSize: `${Math.round(z * 0.58)}px`, color: c.ink, background: p.on ? undefined : c.soft }}>{p.letter || '?'}</span>;
}

/** The picture in its box: the photo (loaded only when it comes near the screen), else the thing drawn on its aisle's colour. */
export function Pic(p: { it: ShelfItem; size: number; class?: string }): JSX.Element {
  const [bad, setBad] = useState(false), c = AISLE[aisleKey(p.it.category || '')];
  if (p.it.image && !bad) return <span class={cx('sw-pic', p.class)}><img src={p.it.image} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} /></span>;
  return <span aria-hidden="true" class={cx('sw-pic', p.class)} style={{ background: `linear-gradient(145deg, ${c.soft} 0%, #FFFFFF 150%)`, color: c.ink }}><Drawn it={p.it} size={p.size} /></span>;
}

export const PillOf = (p: { pill: ItemFace['pill']; class?: string }): JSX.Element | null => (p.pill ? <span class={cx('sw-pill', p.pill.tone, p.class)}>{p.pill.text}</span> : null);

function Fig(p: { f: ItemFace; it: ShelfItem }): JSX.Element {
  if (p.f.n == null) return <span class="sw-word">{p.f.word}</span>;
  return <span class="sw-fig"><b class={cx('mono', p.f.n <= 0 && 'none')}>{p.f.n.toLocaleString('en-US')}</b><span>{unitsOf(p.f.n, p.it.unit)}</span></span>;
}

const said = (it: ShelfItem, f: ItemFace): string => `${it.name}: ${f.n == null ? f.word : `${f.n} ${unitsOf(f.n, it.unit)}`}${f.pill ? `, ${f.pill.text}` : ''}`;
export interface ItemProps { b: YardBooks; it: ShelfItem; at: number; on: () => void }

export function Tile(p: ItemProps): JSX.Element {
  const f = faceOf(p.b, p.it, p.at);
  return (
    <Tap on={p.on} class="sw-tile" label={said(p.it, f)}>
      <Pic it={p.it} size={72} />
      <span class="sw-tile-l"><Letter aisle={p.it.category} letter={letterOf(p.b, p.it.category)} on /></span>
      <PillOf pill={f.pill} class="at" />
      <span class="sw-tile-t"><Fig f={f} it={p.it} /><span class="sw-name">{p.it.name}</span></span>
    </Tap>
  );
}

export const Wall = (p: { children: ComponentChildren }): JSX.Element => <div class="sw-wall">{p.children}</div>;

export function Big(p: ItemProps): JSX.Element {
  const f = faceOf(p.b, p.it, p.at);
  return (
    <Tap on={p.on} class={cx('sw-big', !p.it.image && 'drawn')} label={said(p.it, f)}>
      <Pic it={p.it} size={120} />
      <span aria-hidden="true" class="sw-big-f" />
      <PillOf pill={f.pill} class="at" />
      <span class="sw-big-t"><span><Fig f={f} it={p.it} /><span class="sw-name">{p.it.name}</span></span><Letter aisle={p.it.category} letter={letterOf(p.b, p.it.category)} size={48} /></span>
    </Tap>
  );
}

export function Row(p: ItemProps & { sub?: string; end?: ComponentChildren }): JSX.Element {
  const f = faceOf(p.b, p.it, p.at);
  return (
    <Tap on={p.on} class="sw-row" label={said(p.it, f)}>
      <Pic it={p.it} size={32} class="s54" />
      <span class="sw-row-t"><span class="sw-name">{p.it.name}</span><span class="sw-sub"><Letter aisle={p.it.category} letter={letterOf(p.b, p.it.category)} size={20} />{p.sub || p.it.category || 'No aisle yet'}</span></span>
      {p.end || <Fig f={f} it={p.it} />}
    </Tap>
  );
}

/** Running out: how many, who wants it, and the ask (or that it is asked already). */
export function Need(p: ItemProps & { onMore: () => void }): JSX.Element {
  const { b, it, at } = p, n = onShelf(b, it.key), a = asked(b, it), low = lookOf(b, it, at) === 'low', buyer = b.people.find((x) => x.role === 'buyer');
  return (
    <div class="sw-need">
      <Tap on={p.on} class="sw-need-p" label={it.name}><Pic it={it} size={56} /></Tap>
      <div class="sw-need-t">
        <span class="sw-need-h"><span class="sw-fig"><b class={cx('mono', low ? 'low' : 'none')}>{n.toLocaleString('en-US')}</b><span>{unitsOf(n, it.unit)}</span></span><Letter aisle={it.category} letter={letterOf(b, it.category)} /></span>
        <span class="sw-name">{it.name}</span>
        <span class="sw-sub">{wantedBy(b, it) || weekWords(b, it, at)}</span>
        {a ? <span class="sw-asked">{buyer && <i>{buyer.initials}</i>}{a.text}</span>
          : <button type="button" class="sw-ask" aria-label={`Ask ${buyerName()} for more ${it.name}`} onClick={p.onMore}><Icon name="plus" size={15} stroke={2.6} />Need more</button>}
      </div>
    </div>
  );
}
