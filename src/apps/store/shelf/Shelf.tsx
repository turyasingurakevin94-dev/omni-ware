/*
 * shelf { q?, show?, aisle? } · the wall (canvas "The Shelf, rethought", rows 1 and 4; Kevin, 1 Jan 2027).
 *
 *   All           what goes out most, then each aisle's first four; an aisle opens over it (aisle)
 *   Running out   out, then low, each with Need more (show: out)
 *   To count      ten to count, what the Manager asked again, the next in line (show: count)
 *   the field     finds in place: items, then orders (q)
 *
 * What is typed and how far it was scrolled stay in the route's params, so Back from an item lands where it was.
 */
import type { JSX } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { counted, firstWord } from '../../../core/names.ts';
import { dayLabel } from '../../../core/time.ts';
import { recountAsked, recountOf, ROUND } from '../../../core/store/counts.ts';
import { aisleItems, letterOf, noAisle, runningOut, weekOuts } from '../../../core/store/shelf.ts';
import type { ShelfItem, YardBooks } from '../../../core/store/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { AISLE, aisleKey, Duo, Icon, phFlame, phGrid, phSearch } from '../../../ui/icons.tsx';
import { LightSheet, sheet } from '../../../ui/sheet.tsx';
import { cx, Tap } from '../../../ui/util.tsx';
import { nav, top, type Params } from '../shell/nav.ts';
import { books, now } from '../shell/store.ts';
import { managerName } from '../shell/who.ts';
import { draftOf, groups } from './counting.ts';
import { Glyph } from './glyphs.tsx';
import { NoSignal, whenSaid } from './parts.tsx';
import { Found } from './Search.tsx';
import { Letter, Need, openItem, Row, Tile, Wall } from './tiles.tsx';
import './shelf.css';

type Show = 'all' | 'out' | 'count';

const Sec = (p: { title: string; n?: number; lead?: JSX.Element; end?: JSX.Element }): JSX.Element => (
  <div class="sw-sec">{p.lead}<h2>{p.title}</h2>{p.end || (p.n != null && <span class="mono">{p.n.toLocaleString('en-US')}</span>)}</div>
);

function Aisles(p: { b: YardBooks; here: string | null }): JSX.Element {
  const b = p.b, none = noAisle(b).length;
  const go = (aisle: string) => { sheet.close(); if (p.here === null) nav.push('shelf', { aisle }); else nav.replace('shelf', { aisle }); };
  return (
    <LightSheet title="Aisles" onClose={sheet.close} ground>
      <div class="sw-aisles">
        {[...b.aisles, ...(none ? [''] : [])].map((a) => {
          const c = AISLE[aisleKey(a)], n = a ? b.items.filter((x) => x.category === a).length : none;
          return (
            <Tap key={a} on={() => go(a)} class="sw-aisle" label={`${a ? `Aisle ${letterOf(b, a)}, ${a}` : 'No aisle yet'}, ${counted(n, 'item')}`}>
              <span><Letter aisle={a} letter={letterOf(b, a)} size={32} /><Duo i={c.i} size={24} color={c.ink} /></span>
              <span><span>{a || 'No aisle yet'}</span><span class="mono">{n}</span></span>
            </Tap>
          );
        })}
      </div>
    </LightSheet>
  );
}

const More = (p: { word: string; on: () => void; down?: boolean }): JSX.Element => <button type="button" class="sw-more" onClick={p.on}>{p.word}<Icon name={p.down ? 'chevron-down' : 'chevron-right'} size={16} stroke={2.3} /></button>;
type Ctx = { b: YardBooks; at: number; out: Map<string, number> };

/** Whole rows of two: a tile alone in its row looks like something is missing. */
const pairs = (l: ShelfItem[]): ShelfItem[] => (l.length > 1 && l.length % 2 ? l.slice(0, -1) : l);

function All(p: Ctx): JSX.Element {
  const { b, at, out } = p, tile = (it: ShelfItem) => <Tile key={it.key} b={b} it={it} at={at} on={() => openItem(it.key)} />;
  const most = useMemo(() => pairs(b.items.filter((x) => (out.get(x.key) || 0) > 0).sort((x, y) => (out.get(y.key) || 0) - (out.get(x.key) || 0)).slice(0, 4)), [b, out]);
  const aisles = useMemo(() => [...b.aisles, ''].map((a) => ({ a, items: aisleItems(b, a || null, out) })).filter((x) => x.items.length), [b, out]);
  return (
    <>
      {most.length > 0 && <><Sec title="Goes out most" end={<span class="sw-flame"><Duo i={phFlame} size={18} /></span>} /><Wall>{most.map(tile)}</Wall></>}
      {aisles.map(({ a, items }) => (
        <section key={a} class="sw-in">
          <Sec title={a || 'No aisle yet'} n={items.length} lead={<Letter aisle={a} letter={letterOf(b, a)} />} />
          <Wall>{items.slice(0, 4).map(tile)}</Wall>
          {items.length > 4 && <More word={`All ${items.length} in ${a || 'no aisle yet'}`} on={() => { top.peek().params.y = Math.round(window.scrollY); nav.push('shelf', { aisle: a }); }} />}
        </section>
      ))}
    </>
  );
}

function OneAisle(p: Ctx & { aisle: string }): JSX.Element {
  const { b, aisle } = p, items = useMemo(() => aisleItems(b, aisle || null, p.out), [b, aisle, p.out]), [page, setPage] = useState(Number(top.peek().params.page) || 1);
  const moses = b.people.find((x) => x.role === 'sourcing');
  return (
    <>
      <div class="sw-ahead">
        <Letter aisle={aisle} letter={letterOf(b, aisle)} size={44} />
        <span><h2>{aisle || 'No aisle yet'}</h2><span>{counted(items.length, 'item')} · {aisle ? 'goes out most first' : `${moses ? firstWord(moses.name) : 'Sourcing'} gives each an aisle`}</span></span>
        <button type="button" aria-label="Back to every aisle" onClick={() => nav.back()}><Icon name="close" size={16} stroke={2.3} /></button>
      </div>
      <Wall>{items.slice(0, 30 * page).map((it) => <Tile key={it.key} b={b} it={it} at={p.at} on={() => openItem(it.key)} />)}</Wall>
      {items.length > 30 * page && <More down word={`Show ${Math.min(30, items.length - 30 * page)} more`} on={() => { setPage(page + 1); top.peek().params.page = page + 1; }} />}
    </>
  );
}

function RunningOut(p: Ctx): JSX.Element {
  const { b, at } = p, r = useMemo(() => runningOut(b, at), [b, at]);
  const need = (it: ShelfItem) => <Need key={it.key} b={b} it={it} at={at} on={() => openItem(it.key)} onMore={() => openItem(it.key, 'more')} />;
  if (!r.out.length && !r.low.length) return <Calm title="Nothing is running out" sub="What gets low shows here by itself." />;
  return <>{r.out.length > 0 && <><Sec title="Out" n={r.out.length} />{r.out.map(need)}</>}{r.low.length > 0 && <><Sec title="Low" n={r.low.length} />{r.low.map(need)}</>}</>;
}

const Calm = (p: { title: string; sub: string }): JSX.Element => <div class="sw-calm"><span aria-hidden="true"><Icon name="check" size={34} stroke={2.6} /></span><h2>{p.title}</h2><p>{p.sub}</p></div>;

function ToCount(p: Ctx): JSX.Element {
  const { b, at } = p, g = groups(b, at), first = g[0], ruth = b.people.find((x) => x.role === 'manager');
  if (!first) return <Calm title="Everything is counted" sub="An item is due again 21 days after its count." />;
  const again = g.flatMap((x) => x.items).filter((it) => recountAsked(it, b.counts)), n = Math.min(ROUND, first.items.length), d = draftOf(first.aisle);
  const done = d ? Object.keys(d.got).length : 0, name = first.aisle || 'No aisle yet';
  return (
    <>
      <section class="sw-go">
        <div><Letter aisle={first.aisle} letter={first.letter || null} size={56} /><span><h2>{`Count ${done ? d!.keys.length : n} in ${name}`}</h2><span>{done ? `${done} done · kept on this phone` : first.since == null ? 'never counted' : `not counted since ${dayLabel(first.since)}`}</span></span></div>
        <button type="button" onClick={() => nav.push('shelf/count', { aisle: first.aisle || '' })}>{done ? 'Carry on counting' : 'Start counting'}<Icon name="chevron-right" size={18} stroke={2.4} /></button>
      </section>
      {again.length > 0 && (
        <>
          <Sec title={`${managerName()} asked again`} n={again.length} lead={ruth && <Avatar initials={ruth.initials} tint={ruth.tint} size={28} font={11} />} />
          {again.map((it) => { const c = recountOf(b, it.key); return <Row key={it.key} b={b} it={it} at={at} on={() => openItem(it.key, 'count')} sub={c ? `counted ${whenSaid(c.createdAt, at)}` : undefined} end={<span class="sw-count">Count</span>} />; })}
        </>
      )}
      <Sec title="Next in line" n={first.items.length} lead={<Letter aisle={first.aisle} letter={first.letter || null} />} />
      <Wall>{first.items.filter((it) => !again.includes(it)).slice(0, ROUND).map((it) => <Tile key={it.key} b={b} it={it} at={at} on={() => openItem(it.key)} />)}</Wall>
      {g.length > 1 && (
        <>
          <Sec title="Other aisles" n={g.length - 1} />
          {g.slice(1).map((x) => (
            <Tap key={x.aisle || '-'} on={() => nav.push('shelf/count', { aisle: x.aisle || '' })} class="sw-row" label={`Count in ${x.aisle || 'No aisle yet'}`}>
              <Letter aisle={x.aisle} letter={x.letter || null} size={44} />
              <span class="sw-row-t"><span class="sw-name">{x.aisle || 'No aisle yet'}</span><span class="sw-sub">{`${x.items.length} to count · ${x.since == null ? 'never counted' : `since ${dayLabel(x.since)}`}`}</span></span>
              <span class="sw-count">Count</span>
            </Tap>
          ))}
        </>
      )}
    </>
  );
}

function Loading(): JSX.Element {
  const c = <div class="sw-skc"><span class="sw-sk" /><span><span class="sw-sk a" /><span class="sw-sk b" /><span class="sw-sk c" /></span></div>;
  return <><div class="sw-skh"><span class="sw-sk" /><span role="status">Getting the shelf</span></div><Wall>{c}{c}{c}{c}</Wall></>;
}

const ghost = (g: string): JSX.Element => <span class="sw-ghost"><span><Glyph g={g} size={56} stroke={1.3} /></span><span /><span /></span>;
const Empty = (): JSX.Element => (
  <>
    <div aria-hidden="true" class="sw-wall">{ghost('sheet')}{ghost('tin')}</div>
    <div class="sw-none"><h2>The shelf is empty</h2><p>Goods you check in show here by themselves.</p></div>
    <button type="button" class="sw-in-b" onClick={() => nav.push('in')}><Icon name="came-in" size={20} stroke={2} />Check in goods</button>
  </>
);

export function Shelf(p: { params: Params }): JSX.Element {
  const b = books.value, at = now.value, aisle = p.params.aisle != null ? String(p.params.aisle) : null;
  const [q, setQ] = useState(String(p.params.q || '')), [show, setShow] = useState<Show>(p.params.show === 'out' || p.params.show === 'count' ? p.params.show : 'all');
  const field = useRef<HTMLInputElement>(null), out = useMemo(() => (b ? weekOuts(b, at) : new Map<string, number>()), [b]);
  // Back from an item: as far down as it was.
  useLayoutEffect(() => { const y = Number(p.params.y) || 0; if (y && b) requestAnimationFrame(() => window.scrollTo(0, y)); }, [!!b]);
  const type = (v: string) => { setQ(v); top.peek().params.q = v; };
  const pick = (s: Show) => { setShow(s); const t = top.peek().params; t.show = s === 'all' ? undefined : s; t.y = 0; window.scrollTo(0, 0); };
  const low = useMemo(() => { if (!b) return 0; const r = runningOut(b, at); return r.out.length + r.low.length; }, [b]);
  const due = b ? groups(b, at).reduce((n, g) => n + g.items.length, 0) : 0, typed = q.trim().length > 0, ctx = b ? { b, at, out } : null;
  return (
    <>
      <header class="sw-head">
        <div>
          <h1>Shelf<span class="mono">{b ? b.items.length.toLocaleString('en-US') : '…'}</span></h1>
          {(!b || b.items.length > 0) && <button type="button" class="sw-grid" aria-label="Pick an aisle" disabled={!b} onClick={() => b && sheet.open(() => <Aisles b={b} here={aisle} />, { label: 'Aisles' })}><Duo i={phGrid} size={22} /></button>}
        </div>
        <label class={cx('sw-find', typed && 'on')}>
          <Duo i={phSearch} size={19} />
          <input ref={field} type="text" inputMode="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellcheck={false} value={q} placeholder="What are you looking for?" aria-label="Find an item or an order"
            onInput={(e) => type((e.target as HTMLInputElement).value)} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
          {q && <button type="button" aria-label="Clear" onClick={() => { type(''); if (field.current) field.current.focus(); }}><Icon name="close" size={16} stroke={2.4} /></button>}
        </label>
      </header>
      <main class="sw-main" data-route="shelf" aria-busy={!b}>
        <NoSignal />
        {!ctx ? <Loading /> : !ctx.b.items.length ? <Empty /> : typed ? <Found {...ctx} q={q} onQ={type} /> : aisle != null ? <OneAisle key={aisle} {...ctx} aisle={aisle} /> : (
          <>
            <div role="group" aria-label="Show" class="sw-chips">
              {([['all', 'All', 0], ['out', 'Running out', low], ['count', 'To count', due]] as [Show, string, number][]).map(([k, w, n]) => (
                <button key={k} type="button" aria-pressed={show === k} class={cx(k, show === k && 'on')} onClick={() => pick(k)}>{w}{n > 0 && <b class="mono">{n.toLocaleString('en-US')}</b>}</button>
              ))}
            </div>
            {show === 'out' ? <RunningOut {...ctx} /> : show === 'count' ? <ToCount {...ctx} /> : <All {...ctx} />}
          </>
        )}
      </main>
    </>
  );
}
