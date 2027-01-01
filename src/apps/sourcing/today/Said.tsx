/*
 * What a supplier said in their own app (board docs/canvas/supplier-shop-side/ Sourcing p1, p2), drawn with the one Row:
 *
 *   SaidRow    Needs you: a new price, was → new, "2 others same" · Save · Keep old
 *   StillRow   Needs you: "no change" from the old supplier page · All same (one pill, so it sits beside the words, like Ask)
 *   OfferRow   Clean-up: an item they offer · List (the List sheet, filled in) · No
 *
 * Save, Keep old and No wait their 10 s with Undo on this phone (shell/store.ts tap): the server cannot take an
 * answer back, for the supplier is told at once. A row's states come from what this phone holds: Waiting to send
 * (no signal), Saving (on its way), off while another answer goes, or why the server said no.
 */
import type { JSX } from 'preact';
import { firstWord, initials } from '../../../core/names.ts';
import { WORD } from '../../../core/sourcing/rules.ts';
import { oneWord } from '../../../core/sourcing/packing.ts';
import { sameToday } from '../../../core/sourcing/said.ts';
import type { Said, SourcingBooks } from '../../../core/sourcing/types.ts';
import { whenShort } from '../../../core/time.ts';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { drawable, Thumb } from '../parts/Photo.tsx';
import { nav } from '../shell/nav.ts';
import { discard, kept, now, tap } from '../shell/store.ts';
import { Lead, Mono, Row, type PillDef } from './Row.tsx';

const nameOf = (b: SourcingBooks, id: string): string => b.suppliers.find((s) => s.id === id)?.name || 'A supplier';

/** This phone's answer to it that has not gone, and whether another answer is on its way. */
function sent(id: string): { waits: boolean; going: boolean; no: string; other: boolean; drop: () => void } {
  const mine = kept.value.filter((k) => k.kind === 'decidePrice'), k = mine.find((x) => (x.args as [string[]])[0].includes(id));
  return {
    waits: !!k && k.state === 'kept', going: !!k && k.state === 'sending', no: k && k.state === 'refused' ? k.reason : '',
    other: mine.some((x) => x !== k && x.state === 'sending'), drop: () => { if (k) void discard(k.id); },
  };
}
const answer = (label: string, ids: string[], yes: boolean, st: ReturnType<typeof sent>) => () => { st.drop(); tap(label, 'decidePrice', [ids, yes]); };

/** The phone they said it on: "Namanve · 09:23". */
export const AppLine = (p: { text: string; at?: string }): JSX.Element => (
  <span class="ow-s-today-app"><Icon name="mobile" size={14} stroke={2} />{p.text}{p.at && <>{' · '}<span class="mono">{p.at}</span></>}</span>
);
const foot = (st: ReturnType<typeof sent>): (JSX.Element | null)[] => [
  st.no ? <span class="ow-s-today-refused" role="alert">{st.no}</span> : null, st.waits ? <span class="ow-s-today-wait">{WORD.waitingToSend}</span> : null,
];

export function SaidRow(p: { b: SourcingBooks; x: Said; k: string }): JSX.Element {
  const { b, x } = p, st = sent(x.id), who = nameOf(b, x.supplierId), t = whenShort(x.at, now.value).padStart(5, '0');
  const same = x.kind === 'price' ? sameToday(b, x) : 0, price = fig(x.price || 0);
  const no = x.was == null ? WORD.no : WORD.keepOld;
  const pills: PillDef[] = [
    ...(x.sizes || !x.price ? [] : [{ word: WORD.save, busy: WORD.saving, off: st.other, label: `${WORD.save} ${x.item} at ${price} from ${who}, undo 10 seconds`, on: answer(`${price} saved`, [x.id], true, st) }]),
    { word: no, soft: true, off: st.other || st.going, label: `${no}: ${x.item} from ${who}, undo 10 seconds`, on: answer(x.was == null ? 'Not taken' : 'Old price kept', [x.id], false, st) },
  ];
  return (
    <Row k={p.k} under lead={<Lead text={initials(who)} />} title={x.item} sending={st.going} pills={st.waits ? [] : pills}
      label={`${x.item}: ${who} says ${price}${x.was != null ? `, was ${fig(x.was)}` : ''}${x.from ? `, from ${x.from}` : ''}`}
      sub={<span class="mono ow-s-today-fig">{x.was != null && <><s>{fig(x.was)}</s>{'→'}</>}<b>{price}</b>{x.from != null && <i>{`from ${x.from}`}</i>}</span>}
      lines={[
        ...(x.steps.length ? [<Mono strong>{x.steps.map((s) => `from ${s.qty} · ${fig(s.price)}`).join('   ')}</Mono>] : []),
        <><AppLine text={firstWord(who)} at={t} />{same > 0 && <span class="ow-s-today-same">{`${same} other${same === 1 ? '' : 's'} same ✓`}</span>}</>,
        ...(x.sizes ? [<span class="ow-s-today-refused">It comes in sizes: add it on the price list</span>] : []), ...foot(st),
      ].filter((l): l is JSX.Element => !!l)} />
  );
}

export function StillRow(p: { b: SourcingBooks; sid: string; said: Said[]; k: string }): JSX.Element {
  const who = nameOf(p.b, p.sid), ids = p.said.map((x) => x.id), st = sent(ids[0]), n = ids.length;
  return (
    <Row k={p.k} lead={<Lead text={initials(who)} />} title={who} sending={st.going} sub={<Mono>{`${n} price${n === 1 ? '' : 's'}, no change`}</Mono>}
      lines={[<AppLine text={WORD.inTheirApp} at={whenShort(p.said[n - 1].at, now.value).padStart(5, '0')} />, ...foot(st)].filter((l): l is JSX.Element => !!l)}
      pills={st.waits ? [] : [{ word: WORD.allSame, busy: WORD.saving, off: st.other, label: `${WORD.allSame}: ${who}, ${n} prices, undo 10 seconds`, on: answer(`${WORD.allSame} · ${who}`, ids, true, st) }]} />
  );
}

export function OfferRow(p: { b: SourcingBooks; x: Said; k: string }): JSX.Element {
  const { x } = p, st = sent(x.id), who = nameOf(p.b, x.supplierId), o = x.offer;
  return (
    <Row k={p.k} under lead={o && drawable(o.photo) ? <Thumb src={o.photo} /> : <Lead icon="tag" />} title={x.item} label={`${who} offers ${x.item} at ${fig(x.price || 0)}`}
      sub={o && o.sizes.length
        ? <span class="ow-s-today-sizes">{o.sizes.map((size, i) => { const q = (o.quote.sizes || [])[i]; return <span key={size}><b>{size}</b>{q && <span class="mono">{`${fig(q.price)} a ${oneWord(q.unit)}`}</span>}{q && (q.more || []).map((m) => <i key={m.qty} class="mono">{`from ${m.qty} · ${fig(m.price)}`}</i>)}</span>; })}</span>
        : <span class="mono ow-s-today-fig"><b>{fig(o && o.typed ? o.typed.price : x.price || 0)}</b>{o && o.typed && o.typed.unit && <i>{`a ${oneWord(o.typed.unit)}`}</i>}{o && o.typed && (o.typed.more || []).map((m) => <i key={m.from} class="many">{`from ${m.from} · ${fig(m.price)}`}</i>)}</span>}
      lines={[<AppLine text={`${firstWord(who)} offers`} />, ...foot(st)].filter((l): l is JSX.Element => !!l)}
      pills={st.waits ? [] : [
        { word: WORD.listOne, off: st.other || st.going, label: `List ${x.item}: opens the List sheet`, on: () => { st.drop(); nav.push('decide/list', { offer: x.id }); } },
        { word: WORD.no, soft: true, off: st.other || st.going, label: `No: ${x.item} is not listed, undo 10 seconds`, on: answer(`Not listed · ${x.item}`, [x.id], false, st) },
      ]} />
  );
}
