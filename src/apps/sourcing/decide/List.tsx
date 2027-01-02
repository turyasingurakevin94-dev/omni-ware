/*
 * The List sheet (route `decide/list`, { ask, hold } or { offer }; boards Decide p2 = Pipeline p3): the name, aisle and photo
 * already filled in, the cost from each supplier against a rival shop's price, a markup idea for Ruth, and the
 * dock: When sold · Keep stock, the cost, and the one slide "List it" (the markup line above it names Ruth).
 *
 * The aisle (Kevin, 30 Dec 2026): one line, never a wall of buttons. With none picked the line is open: type a
 * few letters and the aisles that match sit in one row that slides sideways. The slide waits for an aisle.
 *
 * An item a supplier offers in their app ({ offer }, board supplier-shop-side Sourcing p2) opens the same sheet, filled in
 * with its name and their price; listed, their offer is answered yes.
 *
 * Moses never sets a selling price (docs/decision-rights.md: the Manager prices it). The slide is sent now
 * and never kept on the phone; it opens Listed (decide/end kind listed).
 *
 * States (Decide board): no price yet → "Price first"; no name → "Name it to list"; no aisle → "Pick an aisle"; sending → "Listing…";
 * no signal → "List it needs signal"; refused → amber "Not listed · 11:42" and the slide says Try again.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { orderNo, unitA } from '../../../core/names.ts';
import { closestItem } from '../../../core/sourcing/match.ts';
import { offerAsk } from '../../../core/sourcing/said.ts';
import { clients, pricesIn } from '../../../core/sourcing/rules.ts';
import { oneWord, sameUnit } from '../../../core/sourcing/packing.ts';
import { sizeCosts } from '../../../core/sourcing/sizes.ts';
import type { Ask, Step } from '../../../core/sourcing/types.ts';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { Slide } from '../../../ui/Slide.tsx';
import type { Params } from '../../../ui/stack.ts';
import { toast } from '../../../ui/toast.tsx';
import { cx } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { openPhoto, Thumb } from '../parts/Photo.tsx';
import { act, books, now, online, slideNow } from '../shell/store.ts';
import { Missing } from './Ask.tsx';
import { focusFirst, Head, Sheet } from './parts.tsx';
import { dayShort, hm, initialsOf, managerName, qtyWord, unitOne } from './rules.ts';

type Hold = 'client' | 'stock';

export function ListSheet(p: { params: Params }): JSX.Element | null {
  const b = books.value;
  const offer = b && p.params.offer ? b.said.find((x) => x.id === p.params.offer && x.kind === 'new') || null : null;
  const a = b ? (p.params.offer ? offer && offerAsk(b, offer) : b.asks.find((x) => x.id === p.params.ask)) : null;
  const [name, setName] = useState<string | null>(null);
  const [aisle, setAisle] = useState<string | null>(null);
  const [field, setField] = useState<'name' | 'aisle' | 'idea' | null>(null);
  const [find, setFind] = useState('');
  const [hold, setHold] = useState<Hold | null>(null);
  const [idea, setIdea] = useState<number | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<number | null>(null);
  const [shot, setShot] = useState<string | null | undefined>(undefined), [saving, setSaving] = useState(false);
  if (!b || !a || a.status === 'listed' || a.dropped) return <Missing what={p.params.offer ? 'That offer' : 'That ask'} />;
  const t = now.value;
  const nm = name ?? a.name;
  const ai = aisle ?? (a.aisle || closestItem(b, a.name)?.aisle || '');
  const h: Hold = hold ?? ((p.params.hold as Hold) || a.hold || (clients(a).length ? 'client' : 'stock'));
  const id = idea === undefined ? a.idea : idea;
  const priced = pricesIn(a), best = priced[0] || null;
  const ruth = managerName(b);
  const one = unitOne(best ? (best.unit !== 'pc' ? best.unit : a.unit) : a.unit);
  const sales = a.askers.find((x) => x.orderId != null);
  const from = offer && b.suppliers.find((s) => s.id === offer.supplierId);
  const sub = from ? `${from.name} offers` : [a.name, sales && sales.orderId != null ? orderNo(sales.orderId) : qtyWord(a)].filter(Boolean).join(' · ');
  const aisles = [...new Set([...(b.aisles || []), ...b.items.map((x) => x.aisle)].filter(Boolean))].sort();

  // The photo is kept as soon as it is chosen; what he sees is it, or the one the ask has.
  const photo = shot === undefined ? a.image : shot;
  const keep = async (x: Blob | null) => {
    const was = shot;
    setShot(x ? URL.createObjectURL(x) : null); setSaving(true);
    try { await act('setPhoto', a.id, x); } catch (e) {
      setShot(was);
      // A refusal has its own toast (store.ts act).
      if ((e as { kind?: string }).kind !== 'refused') toast.show('Photo not saved', { kind: 'error', sub: String((e as Error).message || e) });
    }
    setSaving(false);
  };

  const list = async () => {
    setBusy(true); setErr(null);
    try {
      const form = { name: nm.trim(), aisle: ai, hold: h, idea: id ?? null };
      if (offer) await slideNow('listOffer', offer.id, form); else await slideNow('list', a.id, form);
      nav.replace('decide/end', { kind: 'listed', id: a.id });
    } catch (e) {
      setBusy(false);
      if (!online.value) toast.show('List it needs signal', { kind: 'warn' });
      else { setErr(t); toast.show('Not listed', { kind: 'error', sub: String((e as Error).message || e) }); }
    }
  };

  const max = Math.max(...priced.map((q) => q.price as number), rivalBar(a) || 0, 1);
  const picking = field === 'aisle' || (!ai && field == null && aisles.length > 0);
  const f = find.trim().toLowerCase();
  // The aisle its name speaks of comes first: a paint roller, Painting (LINEUP So-15). The same four letters are enough.
  const stems = (x: string) => x.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 4).map((w) => w.slice(0, 4)), said = new Set(stems(a.name));
  const speaks = (x: string) => stems(x).some((w) => said.has(w)), near = [...aisles.filter(speaks), ...aisles.filter((x) => !speaks(x))];
  const shown = f ? [...aisles.filter((x) => x.toLowerCase().startsWith(f)), ...aisles.filter((x) => !x.toLowerCase().startsWith(f) && x.toLowerCase().includes(f))] : near;
  const lock = !best ? { icon: 'lock' as const, label: 'Price first' } : !nm.trim() ? { icon: 'lock' as const, label: 'Name it to list' }
    : !ai && aisles.length ? { icon: 'lock' as const, label: 'Pick an aisle' } : undefined;

  return (
    <Sheet tall label="List it" tile={{ icon: 'box' }} title="List it" sub={sub}
      foot={(
        <ListDock hold={h} onHold={setHold} cost={best ? best.price as number : null} unit={one} from={!!a.sizes && a.sizes.length > 1}>
          <Slide label={err ? 'Try again' : 'List it'} onCommit={list} lock={lock}
            state={busy || saving ? 'sending' : !online.value ? 'offline' : 'ready'} sendWord={saving ? 'Saving the photo…' : 'Listing…'} offlineLabel="List it needs signal"
            onHint={() => toast.show('Slide the red button across', { kind: 'warn' })} />
        </ListDock>
      )}>
      {err != null && <div class="ow-s-decide-err" role="alert"><Icon name="warning" size={16} stroke={2.2} /><b>{`Not listed · ${hm(err)}`}</b></div>}
      <div class="ow-s-decide-fields">
        <FieldRow icon="pen" k="Name" v={nm} empty={!nm.trim()} on={() => setField(field === 'name' ? null : 'name')} />
        {field === 'name' && <input class="ow-s-decide-in" aria-label="Name" value={nm} ref={focusFirst} onInput={(e) => setName((e.target as HTMLInputElement).value)} />}
        {picking ? (
          <label class="ow-s-decide-field">
            <span class="i"><Icon name="pin" size={18} stroke={2} /></span>
            <span class="t"><span>Aisle</span>
              <input class="ow-s-decide-find" aria-label="Find an aisle" placeholder={ai || 'Type the aisle'} value={find} ref={field === 'aisle' ? focusFirst : undefined}
                onInput={(e) => setFind((e.target as HTMLInputElement).value)} /></span>
          </label>
        ) : <FieldRow icon="pin" k="Aisle" v={ai || 'Pick an aisle'} empty={!ai} on={() => { setFind(''); setField('aisle'); }} />}
        {picking && (
          <div class="ow-s-decide-chips" role="radiogroup" aria-label="Aisle">
            {shown.map((x) => <button key={x} type="button" role="radio" aria-checked={x === ai} class={cx(x === ai && 'on')} onClick={() => { setAisle(x); setFind(''); setField(null); }}>{x}</button>)}
            {!shown.length && <span class="none">No aisle like that</span>}
          </div>
        )}
        {/* An offer's own photo is the supplier's: it goes on the list with the item. */}
        {offer && a.image && <div class="ow-s-decide-field last"><span class="i"><Icon name="camera" size={18} stroke={2} /></span><span class="t"><span>Photo</span><b>Added</b></span><Thumb src={a.image} /></div>}
        {!offer && (
          <button type="button" class={cx('ow-s-decide-field', 'last', !photo && 'empty')} aria-label={photo ? 'Photo: added, change it' : 'Photo: take or pick one'}
            onClick={() => openPhoto({ item: nm || a.name, now: photo, onUse: (x) => { void keep(x); } })}>
            <span class="i"><Icon name="camera" size={18} stroke={2} /></span>
            <span class="t"><span>Photo</span><b>{saving ? 'Saving…' : photo ? 'Added' : 'Take or pick one'}</b></span>
            <Thumb src={photo} /><Icon name="chevron-right" size={18} stroke={2} style={{ color: '#9AA1AE' }} />
          </button>
        )}
      </div>
      {a.sizes && a.sizes.length
        ? <><Head title="Cost of each size" count={a.sizes.length} /><SizeCosts a={a} b={b} /></>
        : <><Head title="Cost" count={`a ${one}`} /><CostCard a={a} max={max} now={t} b={b} /></>}
      <div class="ow-s-decide-idea">
        <span>{`A markup idea for ${ruth}`}</span>
        {field === 'idea'
          ? <label class="ow-s-decide-ideain"><input class="mono" inputMode="numeric" ref={focusFirst} aria-label={`Markup idea for ${ruth}, percent`} value={id ?? ''}
              onInput={(e) => { const v = Number((e.target as HTMLInputElement).value.replace(/\D/g, '')); setIdea(v ? Math.min(v, 300) : null); }} onBlur={() => setField(null)} /><span>%</span></label>
          : <button type="button" class="ow-s-decide-ghost" onClick={() => setField('idea')}><Icon name={id ? 'pen' : 'plus'} size={16} stroke={2.2} />{id ? `My idea · ${id}%` : 'My idea'}</button>}
      </div>
    </Sheet>
  );
}

function FieldRow(p: { icon: IconName; k: string; v: string; empty?: boolean; on: () => void }): JSX.Element {
  return (
    <button type="button" class={cx('ow-s-decide-field', p.empty && 'empty')} onClick={p.on} aria-label={`${p.k}: ${p.v}`}>
      <span class="i"><Icon name={p.icon} size={18} stroke={2} /></span>
      <span class="t"><span>{p.k}</span><b>{p.v}</b></span>
      <Icon name="chevron-right" size={18} stroke={2} style={{ color: '#9AA1AE' }} />
    </button>
  );
}

/** The rival's price when it is for the same unit as the costs beside it: a kilo and a piece share no scale. */
const rivalBar = (a: Ask): number | null => { const q = pricesIn(a)[0]; return a.rival != null && (!q || sameUnit(a.rivalUnit || '', q.unit)) ? a.rival : null; };

/** Cheaper for many, under the cost it lowers: "from 10 · 140,000". */
const Steps = (p: { of?: Step[] | null }): JSX.Element => <>{(p.of || []).map((m) => <span key={m.qty} class="mono many">{`from ${m.qty} · ${fig(m.price)}`}</span>)}</>;

/** Each size with its lowest cost and who gives it: what each one will cost us once listed. */
function SizeCosts(p: { a: Ask; b: NonNullable<typeof books.value> }): JSX.Element {
  return (
    <div class="ow-s-decide-cost">
      {sizeCosts(p.a).map((x) => {
        const sup = x.best && p.b.suppliers.find((s) => s.id === x.best?.supplierId);
        return (
          <div key={x.size} class="r">
            <span class="h"><b>{x.size}</b><span class="mono d">{x.best ? (sup ? sup.name : 'A supplier') : ''}</span>
              <span class="mono v">{x.best ? `${fig(x.best.price)} a ${oneWord(x.best.unit)}` : 'No price'}</span></span>
            <Steps of={x.best && x.best.more} />
          </div>
        );
      })}
    </div>
  );
}

/** Each supplier's cost a unit, the best first, against a rival shop's price: bars on one scale. */
function CostCard(p: { a: Ask; max: number; now: number; b: NonNullable<typeof books.value> }): JSX.Element {
  const priced = pricesIn(p.a);
  const waiting = p.a.quotes.filter((q) => q.askedAt != null && q.price == null && !q.no);
  const sup = (id: string) => p.b.suppliers.find((s) => s.id === id)?.name || 'A supplier';
  return (
    <div class="ow-s-decide-cost">
      {priced.map((q, i) => (
        <div key={q.supplierId} class="r">
          <span class="h"><span aria-hidden="true" class="s">{initialsOf(sup(q.supplierId))}</span><b>{sup(q.supplierId)}</b>
            {i === 0 && priced.length > 1 && <span class="best">Best</span>}
            <span class="mono d">{q.answeredAt ? dayShort(q.answeredAt, p.now) : ''}</span><span class="mono v">{fig(q.price as number)}</span></span>
          <Steps of={q.more} />
        </div>
      ))}
      {waiting.map((q) => (
        <div key={q.supplierId} class="r">
          <span class="h"><span aria-hidden="true" class="s">{initialsOf(sup(q.supplierId))}</span><b class="soft">{sup(q.supplierId)}</b><span class="mono nr">No reply</span></span>
        </div>
      ))}
      {p.a.rival != null && (
        <div class="r">
          <span class="h"><span aria-hidden="true" class="s"><Icon name="store" size={14} stroke={2} /></span><b>A rival shop sells at</b><span class="mono v">{fig(p.a.rival)}{p.a.rivalUnit ? ` a ${oneWord(p.a.rivalUnit)}` : ''}</span></span>
        </div>
      )}
    </div>
  );
}

/** The List sheet's dock: how we hold it, the cost a unit, the slide (P15's dock, with When sold · Keep stock). */
function ListDock(p: { hold: Hold; onHold: (h: Hold) => void; cost: number | null; unit: string; from?: boolean; children: JSX.Element }): JSX.Element {
  const seg = (h: Hold, word: string, icon: IconName) => (
    <button type="button" role="radio" aria-checked={p.hold === h} class={cx('ow-s-decide-hold', p.hold === h && 'on')} onClick={() => p.onHold(h)}>
      <span><Icon name={icon} size={16} stroke={2} />{word}</span>
    </button>
  );
  return (
    <div class="ow-s-decide-navy dock">
      <div class="ow-s-decide-dtop">
        <div role="radiogroup" aria-label="When we buy it" class="ow-s-decide-holds">{seg('client', 'When sold', 'person')}{seg('stock', 'Keep stock', 'box')}</div>
        <span class="ow-s-decide-dsum">
          {p.cost != null ? <span class="mono">{fig(p.cost)}</span> : <span class="ow-s-decide-none" aria-label="No price yet"><i /><i /><i /><b>—</b></span>}
          <span>{p.from ? 'lowest cost' : `cost a ${unitA(p.unit)}`}</span>
        </span>
      </div>
      {p.children}
    </div>
  );
}
