/*
 * The red + (route `capture`, `words?`; Capture board p1 "What did you hear?", p2 "What did you see?" and
 * row 2's states): what Moses heard on the phone or saw at a rival shop, as one sheet over Today.
 * It asks one thing first, "What happened?" (a client asked, or seen at a shop); the next screen never repeats
 * the answer, its back arrow returns to the choice with everything typed kept (Kevin, 30 Dec 2026).
 *
 *   We sell it        an item we sell has every word: Send to Sales (the client's own salesperson is pushed,
 *                     "Kato wants Wall plug 6 mm"; Sourcing never sells, BRIEF round 2 §6)
 *   On the move       an open ask of the same words: Ask for it (the client joins that ask)
 *   We don't sell it  a new ask, with who sells like it and a rival's price: Start the ask (its Ask waits on Today)
 *
 * Send to Sales is one tap with a 10 s Undo (tap): the sheet closes and the toast "Sent to Grace · Kato" holds it.
 * Start the ask and Ask for it are one button (act): Sending… on it, the refusal in an amber line with Try again,
 * kept on the phone with no signal, and the end inside the sheet with one Back to Today.
 */
import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { counted, firstWord, orderNo } from '../../../core/names.ts';
import { sellsLike } from '../../../core/sourcing/match.ts';
import { oneWord, perOf, rivalShops, shopWord, unitList, unitWord } from '../../../core/sourcing/packing.ts';
import { clients, stageOf, STAGE_WORD, WORD } from '../../../core/sourcing/rules.ts';
import type { Heard } from '../../../core/sourcing/source.ts';
import type { Ask, Item, SourcingBooks } from '../../../core/sourcing/types.ts';
import { clock, dayLabel, weekday } from '../../../core/time.ts';
import { Button } from '../../../ui/Button.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { hasSpeech, ListenSheet } from '../../../ui/Listen.tsx';
import { fig } from '../../../ui/Money.tsx';
import { Search } from '../../../ui/Search.tsx';
import { sheet } from '../../../ui/sheet.tsx';
import type { Params } from '../../../ui/stack.ts';
import { nav } from '../shell/nav.ts';
import { act, books, now, tap } from '../shell/store.ts';
import { backThen } from '../parts/back.ts';
import { FromChip, Sees } from '../parts/marks.tsx';
import { CaptureSheet, Dock, Head, ItemTile, Pick, Tile } from './parts.tsx';
import { NO_PACKING, PriceFor } from './PriceFor.tsx';
import { askName, likeWhy, openAskFor, soldAsYouType } from './rules.ts';
import './capture.css';

type How = 'client' | 'spotted';
type Phase = { k: 'idle' } | { k: 'sending' } | { k: 'error'; why: string } | { k: 'done'; kept: boolean; joined: Ask | null; name: string; chosen: string[] };

/** Clients listed at once; past it, a search finds the rest. */
const SHOWN = 8;

const letters = (name: string): string => name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export function CaptureView(p: { params: Params }): JSX.Element | null {
  const b = books.value, t = now.value;
  const [how, setHow] = useState<How>(p.params.how === 'spotted' ? 'spotted' : 'client');
  // Opened with words or the answer already known (a search that found nothing): straight to the item.
  const [choosing, setChoosing] = useState(!p.params.how && !p.params.words);
  const [words, setWords] = useState(String(p.params.words || ''));
  const [clientId, setClientId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [who, setWho] = useState('');
  const [itemId, setItemId] = useState<string | null>(null);
  const [fresh, setFresh] = useState(false);
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [rival, setRival] = useState('');
  const [shop, setShop] = useState('');
  const [packing, setPacking] = useState(NO_PACKING);
  const [phase, setPhase] = useState<Phase>({ k: 'idle' });
  const field = useRef<HTMLDivElement>(null);
  if (!b) return null;

  const typed = words.trim();
  const sold = fresh ? [] : soldAsYouType(b, typed);
  const allSold = soldAsYouType(b, typed);
  const item: Item | null = sold.length ? sold.find((x) => x.id === itemId) || sold[0] : null;
  const join: Ask | null = !fresh && !item ? openAskFor(b, typed) : null;
  const name = askName(typed);
  const like = typed && !item && !join ? sellsLike(name, b) : [];
  const chosen = like.filter((sid, i) => (sid in picked ? picked[sid] : i === 0));
  const client = clientId ? b.clients.find((c) => c.id === clientId) || null : null;
  const seller = client && client.sellerId ? b.team.find((m) => m.id === client.sellerId) || null : null;
  // A new ask needs a word: one or two letters are still being typed.
  const kind: 'none' | 'item' | 'join' | 'new' = !typed ? 'none' : item ? 'item' : join ? 'join' : typed.replace(/[^a-z0-9]/gi, '').length < 3 ? 'none' : 'new';
  const saw = how === 'spotted';
  const close = () => nav.back();
  // A price seen is kept only once it says what it is for: a piece, a kilo, a carton of 24.
  const units = unitList(b.units), shops = saw ? rivalShops(b.asks) : [];
  const priced = saw && kind === 'new' && Number(rival) > 0;
  const per = priced ? perOf(Number(rival), unitWord(packing.what, units), Number(packing.count), unitWord(packing.inside, units)) : null;
  const asksPacking = priced && !per ? (packing.what.trim() ? `1 ${oneWord(packing.what)} of what?` : 'Price for 1 what?') : null;

  const edit = (v: string) => { setWords(v); setFresh(false); setItemId(null); if (phase.k === 'error') setPhase({ k: 'idle' }); };
  const listen = () => {
    if (!hasSpeech()) { const el = field.current && field.current.querySelector('input'); if (el) el.focus(); return; }
    sheet.open(() => <ListenSheet act="Use it" onDone={(w) => { sheet.close(); edit(w); }} />, { label: 'Say it' });
  };

  // One tap with Undo (Capture row 2 "Sent to Grace · Kato  Undo"): the sheet closes, the 10 s runs on the page under it.
  const sendToSales = (): void => {
    if (!item) return;
    const label = `Sent to ${seller ? firstWord(seller.name) : 'Sales'}${client ? ` · ${firstWord(client.name)}` : ''}`;
    backThen(() => tap(label, 'sendToSales', [item.id, client ? client.id : null, client ? client.name : null]));
  };
  const start = async (): Promise<void> => {
    const h: Heard = {
      words: join ? join.name : name, qty: null, unit: per && per.unit !== 'Pcs' ? per.unit : '', how, customerId: client ? client.id : null, client: client ? client.name : null,
      rival: per ? per.price : null, rivalPer: per, shop: saw ? shopWord(shop, shops) : '', suppliers: join ? [] : chosen, join: join ? join.id : null,
    };
    setPhase({ k: 'sending' });
    try {
      const r = await act('capture', h);
      setPhase({ k: 'done', kept: r.kept, joined: join, name, chosen });
    } catch (e) {
      setPhase({ k: 'error', why: String((e as Error).message || e) });
    }
  };

  const title = saw ? 'What did you see?' : 'What did you hear?';
  const sub = saw ? `${dayLabel(t)} · a rival shop` : `On the phone · ${clock(t).padStart(5, '0')}`;
  const lead = <Tile navy icon="plus" />;

  if (phase.k === 'done') return <Done b={b} title={title} sub={sub} lead={lead} kept={phase.kept} join={phase.joined} name={phase.name} chosen={phase.chosen} n={client ? 1 : 0} />;

  if (choosing) {
    const choose = (h: How) => () => {
      setHow(h); setPicking(false); setChoosing(false);
      if (!typed) setTimeout(() => { const el = field.current && field.current.querySelector('input'); if (el) el.focus(); }, 0);
    };
    return (
      <CaptureSheet label="What happened" lead={lead} title="What happened?" sub={`${dayLabel(t)} · ${clock(t).padStart(5, '0')}`} onClose={close} dock={<div class="ow-s-capture-end" />}>
        <Pick lead={<Tile icon="person" />} title="A client asked" sub="on the phone or at the shop" on={choose('client')} label="A client asked" />
        <Pick lead={<Tile icon="eye" />} title="Seen at a shop" sub="a rival shop sells it" on={choose('spotted')} label="Seen at a shop" />
      </CaptureSheet>
    );
  }

  const sending = phase.k === 'sending';
  const back = (
    <button type="button" class="ow-x-tile" aria-label="Back to what happened" disabled={sending}
      onClick={() => { if (phase.k === 'error') setPhase({ k: 'idle' }); setChoosing(true); }}><Icon name="back" size={20} stroke={2} /></button>
  );
  const dockWords = kind === 'none' ? 'Nothing typed yet' : kind === 'item' ? '1 item · Sales takes it from here'
    : kind === 'join' ? `${(join as Ask).name} · ${STAGE_WORD[stageOf(join as Ask)]}` : [name, per && per.forPack ? `${fig(per.price)} a ${oneWord(per.unit)}` : '', like.length ? counted(chosen.length, 'supplier') : ''].filter(Boolean).join(' · ');
  const move = kind === 'none' ? { label: saw ? 'Type what you saw' : 'Type what you heard', icon: null, on: () => undefined }
    : asksPacking ? { label: asksPacking, icon: null, on: () => undefined }
    : kind === 'item' ? { label: phase.k === 'error' ? WORD.retry : WORD.sendToSales, icon: 'arrow-right' as const, on: sendToSales }
    : { label: phase.k === 'error' ? WORD.retry : kind === 'join' ? WORD.askFor : WORD.startAsk, icon: 'plus' as const, on: start };
  const dock = (
    <Dock words={dockWords}>
      <Button kind="white" class="ow-s-capture-btn" icon={phase.k === 'error' || !move.icon ? undefined : move.icon}
        state={kind === 'none' || asksPacking ? 'disabled' : sending ? 'sending' : 'idle'} onClick={move.on}
        label={kind === 'item' && seller && client ? `${WORD.sendToSales}: ${firstWord(seller.name)} sells it to ${firstWord(client.name)}` : undefined}>
        {move.label}
      </Button>
    </Dock>
  );

  return (
    <CaptureSheet label={title.replace('?', '')} lead={back} title={title} sub={sub} onClose={close} dock={dock}>
      <div class="ow-s-capture-find" ref={field}>
        <Search class="ow-s-capture-search" placeholder={saw ? 'what you saw' : 'what they asked for'} label={saw ? 'What you saw' : 'What they asked for'}
          value={words} onInput={edit} onMic={listen} micAlways autoFocus={!words} />
      </div>
      {!saw && (
        <Pick lead={<Tile icon="person" />} title={client ? client.name : 'Which client?'} on={() => setPicking(!picking)}
          sub={client ? <>{seller ? `${firstWord(seller.name)}’s client` : 'a client'}{client.orderId != null && <>{' · '}<span class="mono">{orderNo(client.orderId)}</span></>}</> : 'tap to pick · or nobody yet'} label={client ? `${client.name}: change the client` : 'Pick the client'} />
      )}
      {!saw && picking && (
        <div class="ow-s-capture-list" role="listbox" aria-label="Which client">
          {b.clients.length > SHOWN && <Search class="ow-s-capture-search" placeholder="client’s name" label="Find the client" value={who} onInput={setWho} />}
          {[...b.clients.filter((c) => c.name.toLowerCase().includes(who.trim().toLowerCase())).slice(0, SHOWN), null].map((c) => (
            <button type="button" role="option" aria-selected={(c ? c.id : null) === clientId} key={c ? c.id : 'none'}
              onClick={() => { setClientId(c ? c.id : null); setPicking(false); setWho(''); }}>
              {c ? c.name : 'Nobody yet'}{(c ? c.id : null) === clientId && <Icon name="check" size={16} stroke={2.4} />}
            </button>
          ))}
        </div>
      )}
      {phase.k === 'error' && (
        <div class="ow-s-capture-err" role="alert"><Icon name="warning" size={18} stroke={2} />
          <span><b>{kind === 'item' ? 'Not sent · nothing went to Sales' : 'Not sent · the ask is still here'}</b>{phase.why && <span>{phase.why}</span>}</span>
        </div>
      )}
      {kind === 'item' && (
        <>
          <Head title="We sell it" n={sold.length} />
          {sold.map((x) => (
            <Pick key={x.id} lead={<ItemTile item={x} />} title={x.name} selected={x.id === (item as Item).id}
              sub={`${x.aisle ? `${x.aisle} · ` : ''}${x.stock} on the shelf`} on={() => setItemId(x.id)} label={`${x.name}, ${x.stock} on the shelf`}
              foot={x.id === (item as Item).id && client && seller
                ? <Sees bell who={firstWord(seller.name)} word={`${firstWord(client.name)} wants ${x.name}`} />
                : undefined} />
          ))}
          <Pick dashed lead={<Icon name="plus" size={18} stroke={2} />} title="Not this · a new ask" on={() => setFresh(true)}
            aside={<span class="ow-s-capture-aside mono">{`“${typed}”`}</span>} />
        </>
      )}
      {kind === 'join' && join && (
        <>
          <Head title={WORD.onMove} n={1} />
          <Pick lead={<Tile icon="search" tone="warn" />} title={join.name} selected label={`${join.name}, ${STAGE_WORD[stageOf(join)]}`}
            sub={`${STAGE_WORD[stageOf(join)]} · ${counted(clients(join).length, 'client')}`}
            foot={join.askers.slice(0, 2).map((x, i) => <FromChip key={i} x={x} />)} />
          <Pick dashed lead={<Icon name="plus" size={18} stroke={2} />} title="Not this · a new ask" on={() => setFresh(true)}
            aside={<span class="ow-s-capture-aside mono">{`“${typed}”`}</span>} />
        </>
      )}
      {kind === 'new' && (
        <>
          <Head title={allSold.length ? 'A new ask' : 'We don’t sell it'} n={1} />
          <Pick lead={<Tile icon="tag" />} title={name} sub={saw ? 'seen at a rival shop' : `New · ${allSold.length ? 'not one we sell' : 'we don’t sell it'}`}
            selected={fresh || undefined} on={fresh ? () => setFresh(false) : undefined} />
          {saw && (
            <label class="ow-s-capture-price">
              <Icon name="store" size={20} stroke={2} />
              <input list="ow-s-shops" autoComplete="off" maxLength={60} placeholder="Which shop? · optional" aria-label="Which shop, optional" value={shop}
                onInput={(e) => setShop((e.target as HTMLInputElement).value)} />
              <datalist id="ow-s-shops">{shops.map((n) => <option key={n} value={n} />)}</datalist>
            </label>
          )}
          {saw && (
            <label class="ow-s-capture-price">
              <Icon name="tag" size={20} stroke={2} />
              <input inputMode="numeric" placeholder="Their price · optional" aria-label="Their price, optional" value={rival ? fig(Number(rival)) : ''}
                onInput={(e) => setRival((e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 10))} />
              <span class="mono">UGX</span>
            </label>
          )}
          {priced && <PriceFor units={units} value={packing} on={setPacking} />}
          {like.length > 0 && <Head title="Who sells like it" n={like.length} />}
          {like.map((sid) => {
            const s = b.suppliers.find((x) => x.id === sid);
            if (!s) return null;
            const on = chosen.includes(sid);
            return <Pick key={sid} lead={<Tile letters={letters(s.name)} />} title={s.name} sub={likeWhy(b, sid, name)} selected={on}
              on={() => setPicked({ ...picked, [sid]: !on })} label={`${s.name}${on ? ', selected' : ''}`} />;
          })}
        </>
      )}
    </CaptureSheet>
  );
}

/** The end, inside the sheet (row 2 Success · Offline): the ask, what comes next on Today, one Back to Today. */
function Done(p: { b: SourcingBooks; title: string; sub: string; lead: JSX.Element; kept: boolean; join: Ask | null; name: string; chosen: string[]; n: number }): JSX.Element {
  const t = now.value, nm = p.join ? p.join.name : p.name;
  const first = p.chosen.length ? p.b.suppliers.find((s) => s.id === p.chosen[0]) : null;
  const ask = p.b.asks.find((a) => a.name.toLowerCase() === nm.toLowerCase() && !a.dropped);
  const stage = ask ? STAGE_WORD[stageOf(ask)] : WORD.asked;
  const nClients = ask ? clients(ask).length : p.n;
  const foot = <div class="ow-s-capture-end"><Button kind="navy" onClick={() => nav.home()}>{WORD.back}</Button></div>;
  return (
    <CaptureSheet label={p.title.replace('?', '')} lead={p.lead} title={p.title} sub={p.sub} onClose={() => nav.back()} dock={foot}>
      {p.kept ? (
        <>
          <div class="ow-s-capture-err" role="status"><Icon name="offline" size={18} stroke={2} /><span><b>{WORD.kept}</b></span></div>
          <Pick lead={<Tile icon="clock" />} title={nm} sub="sends when back" />
        </>
      ) : (
        <>
          <Pick lead={<Tile icon="check" tone="good" />} title={nm} label={`${nm} ${stage.toLowerCase()}`}
            sub={`${stage} · ${weekday(t)} ${clock(t).padStart(5, '0')} · ${counted(nClients, 'client')}`} />
          <span class="ow-s-capture-next">Next on Today · <b>{p.join ? `${nm} · ${stage}` : first ? `${WORD.ask} ${first.name}` : 'pick a supplier'}</b></span>
        </>
      )}
    </CaptureSheet>
  );
}
