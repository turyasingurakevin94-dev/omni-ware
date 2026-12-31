/*
 * The ask sheet (route `decide/ask`, { supplier, ask? }; { ask } alone: PickSupplier.tsx picks who first; board Today p2, Suppliers p2's dock): one supplier, the one
 * message. Their asks (the new ones in the message, then theirs on the move), the prices to confirm today, the
 * message itself (Edit to change it), and one button: Ask on WhatsApp.
 *
 * WhatsApp opens inside the tap, before anything waits; then the sheet closes and the ask is booked as a tap
 * with a 10 s Undo ("Asked · 09:12"): the app cannot see WhatsApp, so back from it = sent.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { counted, firstWord } from '../../../core/names.ts';
import { ageDays, dueFor, message } from '../../../core/sourcing/prices.ts';
import { leadAsker, stageOf, STAGE_WORD, WORD } from '../../../core/sourcing/rules.ts';
import { takesAsks } from '../../../core/sourcing/said.ts';
import { Button } from '../../../ui/Button.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import type { Params } from '../../../ui/stack.ts';
import { nav } from '../shell/nav.ts';
import { books, now, session } from '../shell/store.ts';
import { askThem, how } from '../suppliers/ask.ts';
import { AskRow } from '../parts/AskRow.tsx';
import { backThen } from '../parts/back.ts';
import { EyeLine, FromChip } from '../parts/marks.tsx';
import { AskOrHave, Foot, Head, Sheet } from './parts.tsx';
import { PickSupplier } from './PickSupplier.tsx';
import { dayShort, hm, initialsOf, qtyWord, theirAsks } from './rules.ts';

export function AskSheet(p: { params: Params }): JSX.Element | null {
  const b = books.value, t = now.value;
  const s = b ? b.suppliers.find((x) => x.id === p.params.supplier) : null;
  const [edit, setEdit] = useState<string | null>(null);
  const about = b && p.params.ask ? b.asks.find((x) => x.id === p.params.ask && !x.dropped && x.status !== 'listed') || null : null;
  if (b && about && !p.params.supplier) return <PickSupplier b={b} a={about} add={!!p.params.add} />;
  if (!b || !s) return <Missing what="That supplier" />;
  const rows = theirAsks(b, t, s.id, about ? about.id : null);
  const fresh = rows.filter((r) => r.isNew).map((r) => r.ask);
  const prices = b.pricesAsked[s.id] ? [] : dueFor(b, t, s.id);
  const text = edit ?? message(s, fresh, prices, b.me.name, session.value?.shopName || '');
  const inApp = takesAsks(b, s.id);
  const nothing = !fresh.length && !prices.length;
  const one = about || (fresh.length === 1 ? fresh[0] : null);
  // No phone and not in the app: there is nobody for WhatsApp to open on.
  const canAsk = inApp || !!s.phone.trim();
  const words = nothing ? 'Every supplier asked' : [fresh.length ? counted(fresh.length, 'new ask') : '', prices.length ? counted(prices.length, 'price') : ''].filter(Boolean).join(' · ');

  // The one Ask (suppliers/ask.ts): WhatsApp inside the tap, then booked with its Undo once the sheet has gone.
  const send = () => { askThem(b, t, s.id, { text, ids: fresh.map((a) => a.id), then: backThen }); };

  return (
    <Sheet label={`${s.name}, one message`} tile={initialsOf(s.name)} title={s.name} sub={`${s.phone} · ${inApp ? 'In the app' : s.whatsapp ? 'WhatsApp' : 'call'}`}
      extra={<a class="ow-x-tile ow-s-decide-call" href={`tel:${s.phone.replace(/\s/g, '')}`} aria-label={`Call ${s.name}`}><Icon name="phone" size={18} stroke={2} /></a>}
      foot={(
        <Foot words={words}>
          {!canAsk && one
            // Line-up So-6: no phone is not a dead end. They were asked face to face: type what they said (the price sheet that exists).
            ? <Button kind="white" icon="pen" class="ow-s-decide-pill" onClick={() => nav.replace('decide/price', { supplier: s.id, ask: one.id, add: 1 })} label={`${s.name} has no phone: type their price`}>Type their price</Button>
            : <Button kind="white" icon={inApp ? 'bell' : 'bubble'} class="ow-s-decide-pill" state={nothing || !canAsk ? 'disabled' : 'idle'} onClick={send} label={canAsk ? `Ask ${s.name} ${how(b, s.id)}` : `${s.name} has no phone yet`}>{!canAsk ? 'No phone yet' : inApp ? WORD.ask : WORD.askOnWhatsApp}</Button>}
        </Foot>
      )}>
      {about && p.params.add && <AskOrHave value="ask" supplier={s.id} ask={about.id} canAsk={canAsk} />}
      {rows.length > 0 && <Head title="Their asks" count={rows.length} />}
      {rows.map(({ ask, isNew, quote }) => {
        const x = leadAsker(ask), stage = stageOf(ask);
        const line = isNew ? undefined
          : quote && quote.price != null ? `${STAGE_WORD[stage]} · ${fig(quote.price)} · ${dayShort(quote.answeredAt || t, t)}`
            : quote && quote.askedAt != null ? `Asked · ${hm(quote.askedAt)}` : STAGE_WORD[stage];
        return (
          <AskRow key={ask.id} icon={isNew ? 'search' : 'tag'} name={ask.name} right={<span class="mono q">{qtyWord(ask)}</span>} line={line} isNew={isNew}
            marks={x && x.kind !== 'me' && <><FromChip x={x} /><EyeLine x={x} stage={isNew ? 'looking' : stage} /></>} />
        );
      })}
      {prices.length > 0 && <Head title="Confirm today’s prices" count={prices.length} />}
      {prices.length > 0 && (
        <div class="ow-s-decide-due">
          {prices.map((r) => {
            const age = ageDays(r, t);
            return <span key={r.id}><span class="n">{r.item}</span><span class="mono a">{age == null ? 'never' : `${age} d`}</span><span class="mono v">{fig(r.cost)}</span></span>;
          })}
        </div>
      )}
      {nothing && <div class="ow-s-decide-empty"><span><Icon name="check" size={18} stroke={2.4} /></span>Every supplier asked</div>}
      {/* In their app they see the asks themselves: there is no message to read. */}
      {!nothing && !inApp && (
        <>
          <Head title="Message" right={edit == null
            ? <button type="button" class="ow-s-decide-edit" aria-label="Edit the message" onClick={() => setEdit(text)}><Icon name="pen" size={14} stroke={2} />Edit</button>
            : <button type="button" class="ow-s-decide-edit" aria-label="Write the message again" onClick={() => setEdit(null)}><Icon name="undo" size={14} stroke={2} />Reset</button>} />
          {edit == null
            ? <Bubble text={text} names={fresh.map((a) => a.name)} />
            : <textarea class="ow-s-decide-msg" aria-label={`The message to ${firstWord(s.name)}`} value={edit} rows={7} onInput={(e) => setEdit((e.target as HTMLTextAreaElement).value)} />}
        </>
      )}
    </Sheet>
  );
}

/** The message as WhatsApp will show it: the item names bold. */
function Bubble(p: { text: string; names: string[] }): JSX.Element {
  return (
    <div class="ow-s-decide-bubble">
      {p.text.split('\n').map((l, i) => {
        const n = p.names.find((x) => l.includes(x));
        const parts = n ? l.split(n) : [l];
        return <span key={i}>{n ? <>{parts[0]}<b>{n}</b>{parts.slice(1).join(n)}</> : l}</span>;
      })}
    </div>
  );
}

/** A sheet opened for something that is no longer there (a push from earlier, a reload). */
export function Missing(p: { what: string }): JSX.Element {
  return (
    <Sheet label="Gone" tile={{ icon: 'check' }} title="Nothing to do" sub={`${p.what} is done or gone`} foot={<Foot><Button kind="white" class="ow-s-decide-pill" onClick={() => nav.back()}>Back</Button></Foot>}>
      <div class="ow-s-decide-empty"><span><Icon name="check" size={18} stroke={2.4} /></span>{`${p.what} is done or gone`}</div>
    </Sheet>
  );
}
