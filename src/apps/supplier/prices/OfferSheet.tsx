/*
 * Offer an item (Kevin, 1 Jan 2027: "a really intuitive page … variable pricing, a picture, name it. Just what's
 * necessary"; canvas board OfferItem). Three things, in the order a trader thinks: show it, name it, price it.
 *
 *   the photo     one tap: the phone's own choice of camera or gallery. It may be left out.
 *   the name      on the phone's keyboard
 *   the price     one row, and what it is for once it is typed; "+ Cheaper for more" adds "From 10 · 140,000" under it
 *                 (0223); "+ Sizes or colours" opens the rows an answer to Sourcing has (src/ui/SizeRows.tsx), a
 *                 price for each
 *
 * An offer not answered yet opens here again ({ ref }, 0224; Kevin: "the supplier cannot change anything in case he wants
 * to"): filled in, its slide says Change, and Take it back lets it go (both with the 10 s Undo every answer has).
 *
 * The photo goes as soon as it is chosen, so the offer itself is only words and is kept with no signal like any answer.
 * One that did not go says so on itself, with Try again; the offer can go without it.
 */
import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { offerAgain, offerRef } from '../../../core/supplier/offer.ts';
import { hears, offerGo } from '../../../core/supplier/rules.ts';
import type { OfferSay, Say } from '../../../core/supplier/types.ts';
import { smallPhoto } from '../../../ui/camera.ts';
import { Icon } from '../../../ui/icons.tsx';
import { rowsNeed, SizeRows, sizesSeen, type SizeRow } from '../../../ui/SizeRows.tsx';
import { Pill, Round } from '../parts/bits.tsx';
import { Foot } from '../parts/foot.tsx';
import { NotSent } from '../parts/say.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { day, sendPhoto } from '../shell/store.ts';
import { Gone } from './bits.tsx';
import { priceSay, rowsOf, saidAs, UNITS } from './priced.ts';
import { asIs, lastSaid, send } from './said.ts';

/** see: what is drawn. url: its link, once the shop has it. */
interface Shot { see: string; url: string; blob: Blob | null; state: 'going' | 'kept' | 'not' }

function Photo(p: { shot: Shot | null; on: (f: File) => void; again: () => void }): JSX.Element {
  const s = p.shot, input = (
    <input type="file" accept="image/*" aria-label={s ? 'Change the photo' : 'Add a photo'} onChange={(e) => { const el = e.currentTarget, f = el.files && el.files[0]; if (f) p.on(f); el.value = ''; }} />
  );
  if (!s) return <label class="ow-u-prices-photo empty"><i><Icon name="camera" size={26} stroke={2} /></i>Add a photo{input}</label>;
  return (
    <div class="ow-u-prices-photo">
      <img src={s.see} alt="The photo" />
      {s.state === 'not'
        ? <button type="button" class="chip bad" onClick={p.again}><Icon name="warning" size={18} stroke={2.2} />Not saved · Try again</button>
        : <label class="chip" aria-busy={s.state === 'going'}><Icon name="camera" size={18} stroke={2} />{s.state === 'going' ? 'Saving…' : 'Change'}{input}</label>}
    </div>
  );
}

export function OfferSheet(p: { params: Params }): JSX.Element {
  const d = day.value, first = p.params.name == null ? '' : String(p.params.name), turn = useRef(0);
  const id = p.params.ref == null ? null : Number(p.params.ref), sent = d && id ? d.waiting.find((w) => offerRef(w) === id) : undefined;
  const was = id || first ? lastSaid('offer', (x) => (id ? x.ref === id : x.name === first)) : null;
  // It opens where they left it: what did not go, else the offer as it waits.
  const [before] = useState<OfferSay | null>(() => (was && was.state === 'refused' && !was.say.out ? was.say : sent ? offerAgain(sent) : null)), ref = before ? before.ref : undefined;
  const [name, setName] = useState(before ? before.name : first), [rows, setRows] = useState<SizeRow[]>(() => rowsOf(before, [], null)), [active, setActive] = useState(0);
  const [sized, setSized] = useState(!!(before && before.sizes && before.sizes.length));
  const [shot, setShot] = useState<Shot | null>(before && before.photo ? { see: before.photo, url: before.photo, blob: null, state: 'kept' } : null);
  const look = JSON.stringify([name.trim(), rows.map((r) => [r.size.trim(), r.price, r.packing, (r.more || []).filter((m) => m.from || m.price)]), shot ? shot.url || shot.see : '']), [start] = useState(look);
  if (!d || (id && !before)) return <Gone />;

  const keep = async (blob: Blob, see: string) => {
    const mine = ++turn.current, set = (x: Partial<Shot>) => { if (mine === turn.current) setShot({ see, url: '', blob, state: 'going', ...x }); };
    set({});
    try { set({ url: await sendPhoto(blob), state: 'kept' }); } catch (_e) { set({ state: 'not' }); }
  };
  const pick = async (f: File) => { const b = await smallPhoto(f); void keep(b, URL.createObjectURL(b)); };

  const seen = sizesSeen(rows, UNITS).filter((x) => Number(x.price) > 0), price = priceSay(seen, []), low = seen.slice().sort((x, y) => (x.per ? x.per.price : 0) - (y.per ? y.per.price : 0))[0];
  const many = seen.length === 1 ? (seen[0].more || []).filter((m) => m.from && m.price).map((m) => ({ from: Number(m.from), price: Number(m.price) })) : [];
  const s: OfferSay = { kind: 'offer', ...(ref ? { ref } : {}), name: name.trim(), ...(price || { price: 0 }), ...(shot && shot.url ? { photo: shot.url } : {}), ...(price && low.per ? { typed: { price: low.per.said, unit: low.per.forPack ? low.per.packUnit : low.per.unit, ...(many.length ? { more: many } : {}) } } : {}) };
  const ready = offerGo(name, seen.length, rowsNeed(seen), price ? saidAs(seen) : '', !!ref), same = !!ref && look === start && !(was && was.state === 'refused');
  const go = ready.ok && shot && shot.state === 'going' ? { words: 'Saving the photo', ok: false } : ready.ok && same ? { words: 'Nothing changed', ok: false } : ready;
  const no = asIs(was, s as Say);
  return (
    <main>
      <header class="su-hero ow-u-prices-top"><div class="su-hello"><Round dark icon="close" label="Close" onClick={() => nav.back()} /><div><h1 class="small">{ref ? 'Your offer' : 'Offer an item'}</h1></div></div></header>
      <div class="su-body ow-u-prices-sheet sized offer">
        {no && <NotSent said={no} />}
        <Photo shot={shot} on={(f) => { void pick(f); }} again={() => { if (shot && shot.blob) void keep(shot.blob, shot.see); }} />
        <input class="ow-u-prices-name" type="text" value={name} maxLength={80} autoComplete="off" autoCapitalize="sentences" enterKeyHint="next" placeholder="What is it?" aria-label="What is it?" onInput={(e) => setName(e.currentTarget.value)} />
        <SizeRows rows={rows} active={active} units={UNITS} worked cheaper plain={!sized} on={(r, i) => { setRows(r); setActive(i); }} />
        {!sized && seen.length > 0 && <button type="button" class="ow-u-prices-more" onClick={() => setSized(true)}>+ Sizes or colours</button>}
        {ref && <Pill soft icon="revert" class="ow-u-prices-back" onClick={() => { send({ kind: 'offer', ref, name: before ? before.name : name.trim(), price: 0, out: true }, 'Taken back', was); nav.back(); }}>Take it back</Pill>}
      </div>
      <Foot dock go={go} who={hears(d, s)} said={no} onSend={() => { send(s, go.words, was); nav.back(); }} />
    </main>
  );
}
