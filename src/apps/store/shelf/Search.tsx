/*
 * What the Shelf's field finds (canvas "The Shelf, rethought": typing, nothing by that name; rules: core/store/find.ts).
 * The best match wide, the other items 30 at a time, then the orders. Nothing found: the nearest names on our shelf,
 * and "It is here, not on the list": a photo of it to Sourcing.
 */
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { firstWord, unitsOf } from '../../../core/names.ts';
import { closestTo, findShelf, nearWord, PAGE } from '../../../core/store/find.ts';
import { lookOf, onShelf } from '../../../core/store/shelf.ts';
import type { YardBooks } from '../../../core/store/types.ts';
import { stageOf } from '../../../core/store/yard.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { cameraPhoto } from '../../../ui/camera.ts';
import { Icon } from '../../../ui/icons.tsx';
import { toast } from '../../../ui/toast.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { act, me } from '../shell/store.ts';
import { openOrder, OrderRow } from './rows.tsx';
import { Big, openItem, Row, Tile, Wall } from './tiles.tsx';

interface FoundProps { b: YardBooks; at: number; out: Map<string, number>; q: string; onQ: (q: string) => void }

export function Found(p: FoundProps): JSX.Element {
  const { b, at, q } = p, [more, setMore] = useState(1);
  useEffect(() => setMore(1), [q]);
  // Equal matches: what is on the shelf and goes out most first.
  const f = findShelf(b, q, (it) => (onShelf(b, it.key) > 0 ? 0 : 1e6) - (p.out.get(it.key) || 0));
  // An order off the board (invoiced a day ago, never the yard's) is not the yard's to open.
  const orders = f.orders.filter((o) => stageOf(o, b, me.value, at) !== 'gone'), n = f.items.length;
  if (!n && !orders.length) return <Nothing {...p} />;
  return (
    <>
      <div class="sw-n"><b class="mono">{n || orders.length}</b> {n ? 'found' : orders.length === 1 ? 'order' : 'orders'}</div>
      {n > 0 && <Big b={b} it={f.items[0]} at={at} on={() => openItem(f.items[0].key)} />}
      {f.items.slice(1, PAGE * more).map((it) => <Row key={it.key} b={b} it={it} at={at} on={() => openItem(it.key)} />)}
      {n > PAGE * more && <button type="button" class="sw-more" onClick={() => setMore(more + 1)}>{`Show ${Math.min(PAGE, n - PAGE * more)} more`}<Icon name="chevron-down" size={16} stroke={2.3} /></button>}
      {orders.length > 0 && (
        <>
          {n > 0 && <div class="sw-sec"><h2>Orders</h2><span class="mono">{orders.length}</span></div>}
          <div class="sh-list">
            {orders.map((o) => {
              const l = o.lines.find((x) => f.items.some((it) => it.key === x.key));
              return <OrderRow key={o.id} b={b} o={o} what={l ? `${l.qty} ${unitsOf(l.qty, l.unit)}` : ''} me={me.value} now={at} on={() => openOrder(b, o, me.value, at, (id, pp) => nav.push(id, pp as Params))} />;
            })}
          </div>
        </>
      )}
    </>
  );
}

function Nothing(p: FoundProps): JSX.Element {
  const { b, at } = p, q = p.q.trim(), word = nearWord(b, q), moses = b.people.find((x) => x.role === 'sourcing'), mn = moses ? firstWord(moses.name) : 'Sourcing';
  const close = word ? closestTo(b, word, (it) => (lookOf(b, it, at) ? 0 : 1), 4) : [];
  const tell = () => {
    void cameraPhoto().then((photo) => {
      void act('notOnList', { tripId: '', supplierId: null, key: null, productId: null, variantIdx: null, name: q, qty: 1, unit: 'pc', why: 'In the yard, not on our list', newItem: true, photo })
        .then(() => toast.show(`Sent to ${mn}`)).catch(() => undefined);
    });
  };
  return (
    <>
      <div class="sw-nothing"><h2>{`Nothing called “${q}”`}</h2>{close.length > 0 && <span>Is it one of these?</span>}</div>
      {close.length > 0 && <Wall>{close.map((it) => <Tile key={it.key} b={b} it={it} at={at} on={() => openItem(it.key)} />)}</Wall>}
      <button type="button" class="sw-here" onClick={tell}>
        <span aria-hidden="true"><Icon name="camera" size={22} stroke={2} /></span>
        <span><span>It is here, not on the list</span><span>{`Take a photo · ${mn} adds it`}</span></span>
        {moses && <Avatar initials={moses.initials} tint={moses.tint} size={32} font={12} />}
      </button>
    </>
  );
}
