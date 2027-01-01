/*
 * Done today (canvas "Done today (Store app)"; spec 04-screens-store §4.6): the last three on Today with See
 * all, and all of it on today/done, the kinds counted on the navy head, then Afternoon and Morning. One order
 * is one row, its customer first; packed and delivered the same day are two times on that row. Each row ends
 * with who sees it now (TD09).
 */
import type { JSX } from 'preact';
import { counted, orderNo } from '../../../core/names.ts';
import { customerFace, personFace, whoIs } from '../../../core/store/faces.ts';
import { doneKinds, doneRows, doneToday, type Done, type DoneKind, type DoneRowOf } from '../../../core/store/jobs.ts';
import type { YardBooks } from '../../../core/store/types.ts';
import { isPickup } from '../../../core/store/yard.ts';
import { at, clock, dayOf } from '../../../core/time.ts';
import { IconTile } from '../../../ui/ActRow.tsx';
import { FaceStack, type Face } from '../../../ui/Avatar.tsx';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import { PageHead } from '../../../ui/PageHead.tsx';
import { Tap } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { books, now } from '../shell/store.ts';
import { managerName } from '../shell/who.ts';
import { itemWord } from './cards.tsx';
import { uniqFaces } from './parts.tsx';
import './today.css';

/** How many Today keeps; the rest are on today/done. */
const LAST = 3;

const KIND: Record<DoneKind, { icon: IconName; word: string }> = {
  'checked-in': { icon: 'tray-in', word: 'Checked in' }, packed: { icon: 'orders', word: 'Packed' }, loaded: { icon: 'trolley', word: 'Loaded' },
  delivered: { icon: 'truck', word: 'Delivered' }, 'handed-over': { icon: 'gate', word: 'Delivered' }, counted: { icon: 'count', word: 'Counted' },
  reported: { icon: 'warning', word: 'Reported' }, returned: { icon: 'return', word: 'Returns' },
};

function DoneRow(p: { d: DoneRowOf; b: YardBooks }): JSX.Element {
  const { d, b } = p, o = d.orders[0];
  const sellers = uniqFaces(d.orders.map((x) => whoIs(b, x.takenBy)).filter(Boolean).map((x) => personFace(x) as Face));
  const ruth = b.people.find((x) => x.role === 'manager'), runner = d.trips ? whoIs(b, d.trips[0].runnerId) : null;
  let title = '', sub: JSX.Element | string = clock(d.at), faces: Face[] = ruth ? [personFace(ruth) as Face] : [], word = KIND[d.kind].word;
  switch (d.kind) {
    case 'packed': case 'handed-over': case 'delivered':
      title = customerFace(o, b).name; faces = sellers;
      sub = d.packedAt == null ? `${orderNo(o.id)} · ${clock(d.at)}`
        : <span class="st-done-t">{orderNo(o.id)}<span role="img" aria-label="packed" class="st-done-t"><Icon name="orders" size={12} stroke={2.2} /></span>{`${clock(d.packedAt)}→${clock(d.at)}`}</span>;
      if (d.kind === 'packed' && isPickup(o, b.customers)) word = 'Ready to collect';
      break;
    case 'checked-in': title = d.trips && d.trips[0].runnerId === '__supplier__' ? `Checked in · ${d.trips[0].supplierName}` : 'Checked in · trip'; sub = `${clock(d.at)} · ${counted(d.lines || 0, 'line')}`; faces = runner ? [personFace(runner) as Face] : []; break;
    case 'loaded': title = d.name ? `Loaded · ${d.name}` : 'Loaded'; sub = `${clock(d.at)} · ${counted(d.orders.length, 'order')}`; faces = sellers; word = 'On the road'; break;
    case 'counted': title = `Counted · ${itemWord(d.name || '').replace(/ G\d+$/, '')}`; word = d.status === 'sent' ? `${managerName()} looks` : 'Accepted'; break;
    case 'reported': title = `Reported · ${itemWord(d.name || '')}`; word = d.status === 'sent' ? `${managerName()} looks` : `${managerName()} decided`; break;
    case 'returned': title = `Return · ${o ? orderNo(o.id) : ''}`; word = d.status === 'sent' ? `${managerName()} decides` : `${managerName()} decided`; break;
  }
  return (
    <div class="st-done">
      <IconTile tone="good" icon={KIND[d.kind].icon} size={38} iconSize={18} />
      <span class="st-need-t"><span>{title}</span><span class="mono">{sub}</span></span>
      <span class={faces.length ? 'st-sees' : 'st-sees bare'}>{faces.length > 0 && <FaceStack faces={faces} max={2} ground="#F1EEE8" />}{word}</span>
    </div>
  );
}

/** On Today: the last three, and See all when there are more. */
export function DoneCard(p: { done: Done[]; b: YardBooks }): JSX.Element {
  const rows = doneRows(p.done);
  return (
    <div class="st-donecard">
      {rows.slice(0, LAST).map((d, i) => <DoneRow key={i} d={d} b={p.b} />)}
      {rows.length > LAST && (
        <Tap on={() => nav.push('today/done')} label={`See all ${p.done.length} done today`} class="st-done-all">
          <span>See all <span class="mono">{p.done.length}</span></span><Icon name="chevron-right" size={18} stroke={2.2} />
        </Tap>
      )}
    </div>
  );
}

/** today/done: all of it. */
export function DoneToday(): JSX.Element {
  const b = books.value, n = now.value;
  if (!b) return <main class="st-ph" />;
  const done = doneToday(b, n), rows = doneRows(done), kinds = doneKinds(done), noon = at(dayOf(n), '12:00');
  const parts = [{ title: 'Afternoon', rows: rows.filter((d) => d.at >= noon) }, { title: 'Morning', rows: rows.filter((d) => d.at < noon) }].filter((x) => x.rows.length);
  return (
    <>
      <PageHead title="Done today" count={String(done.length)} onBack={() => nav.back()}>
        {kinds.length > 0 && (
          <div class="st-dk" style={{ gridTemplateColumns: `repeat(${kinds.length <= 4 ? kinds.length : kinds.length === 7 ? 4 : 3}, minmax(0, 1fr))` }}>
            {kinds.map((k) => <span key={k.kind}><span><Icon name={KIND[k.kind].icon} size={16} stroke={1.9} /><b class="mono">{k.n}</b></span><span>{KIND[k.kind].word}</span></span>)}
          </div>
        )}
      </PageHead>
      <main class="st-donepage">
        {parts.map((x) => (
          <section key={x.title} aria-label={x.title} class="st-donepart">
            <h2>{x.title}</h2>
            <div class="st-donecard">{x.rows.map((d, i) => <DoneRow key={i} d={d} b={b} />)}</div>
          </section>
        ))}
        {!parts.length && <div class="ow-subhead"><span>Nothing done yet</span></div>}
      </main>
    </>
  );
}
