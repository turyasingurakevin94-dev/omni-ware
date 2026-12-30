/*
 * One supplier (Suppliers.dc.html phone 2): the navy hero with Back, their mark and name, Call and WhatsApp,
 * and three figures (Prices · Due today · Asks); then Their asks (the one supplier-asks row), Confirm today's
 * prices, and Supplier prices by aisle (a tile opens its prices), each folding. Due today and Asks open what they count;
 * an ask opens at its stage, a price due opens their prices to confirm (Kevin, 30 Dec 2026). The navy dock: "1 new ask · 2 prices" and
 * the white Ask on WhatsApp (Ask with a bell, for one in their own app: AppCard.tsx says who is), which opens WhatsApp with their one message (2 taps: the button, then send).
 * Once asked, the dock says "Asked · 09:12" and Ask again opens 30 minutes after.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { intlPhone, waLink } from '../../../core/buyer/rules.ts';
import { ageDays, dueFor } from '../../../core/sourcing/prices.ts';
import { takesAsks } from '../../../core/sourcing/said.ts';
import { stageOf, waitingOn, WORD } from '../../../core/sourcing/rules.ts';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import type { Ask } from '../../../core/sourcing/types.ts';
import { Fold } from '../parts/FoldHead.tsx';
import { nav } from '../shell/nav.ts';
import { books, now } from '../shell/store.ts';
import { askThem, askState, clearAsk } from './ask.ts';
import { AppCard } from './AppCard.tsx';
import { SupTile, TheirAskRow } from './parts.tsx';
import { AGAIN_MS, aisleTiles, aisleWord, hm, inMessage, messageWords, theirAsks } from './rules.ts';
import './one.css';

export function One(p: { params: Record<string, unknown> }): JSX.Element {
  const b = books.value, id = String(p.params.id || '');
  const s = b ? b.suppliers.find((x) => x.id === id) : null;
  const [open, setOpen] = useState<string | null>(null);
  if (!b || !s) {
    return (
      <main class="ow-s-one">
        <header class="ow-s-one-hero"><div class="ow-s-one-top"><BackButton /><span class="ow-s-one-name"><h1>{b ? 'Not on the list' : 'Getting the supplier'}</h1></span></div></header>
      </main>
    );
  }
  const t = now.value;
  const asks = theirAsks(b, t, s.id), due = dueFor(b, t, s.id), tiles = aisleTiles(b, s.id);
  const count = b.prices.filter((r) => r.supplierId === s.id).length;
  // An ask opens where it is on the move; a price due opens their prices to confirm.
  const toAsk = (a: Ask) => nav.push('today/stage', { stage: stageOf(a), ask: a.id });
  const confirm = () => nav.push('decide/price', { supplier: s.id, due: 1 });
  const shown = open ? tiles.find((x) => x.aisle === open) : null;

  return (
    <main class="ow-s-one">
      <header class="ow-s-one-hero">
        <div class="ow-s-one-top">
          <BackButton />
          <SupTile name={s.name} size={40} />
          <span class="ow-s-one-name"><h1>{s.name}</h1></span>
          <span class="ow-s-one-calls">
            <a class="ow-s-one-round" href={`tel:+${intlPhone(s.phone)}`} aria-label={`Call ${s.name}`}><Icon name="phone" size={20} stroke={2} /></a>
            <a class="ow-s-one-round" href={waLink(s.phone)} target="_blank" rel="noopener" aria-label={`WhatsApp ${s.name}`}><Icon name="whatsapp" size={20} stroke={2} /></a>
          </span>
        </div>
        <div class="ow-s-one-stats">
          <div><span>Prices</span><b class="mono">{count}</b></div><i />
          <Stat word="Due today" n={due.length} on={confirm} label="confirm their prices" /><i />
          <Stat word="Asks" n={asks.length} on={() => toAsk(asks[0].ask)} label="open the first" />
        </div>
      </header>

      <div class="ow-s-one-body">
        <AppCard key={s.id} b={b} s={s} now={t} />
        {asks.length > 0 && (
          <Fold title="Their asks" n={asks.length}>
            {asks.map((r) => <TheirAskRow key={r.ask.id} r={r} now={t} on={() => toAsk(r.ask)} />)}
          </Fold>
        )}
        {due.length > 0 && (
          <Fold title="Confirm today’s prices" n={due.length}>
            <div class="ow-s-one-due">
              {due.map((r) => {
                const d = ageDays(r, t);
                return (
                  <button key={r.id} type="button" class="ow-s-one-due-r" aria-label={`${r.item}, ${fig(r.cost)}: confirm it`} onClick={confirm}>
                    <span class="n">{r.item}</span>
                    {d != null && <span class="mono d">{`${d} d`}</span>}
                    <span class="mono c">{fig(r.cost)}</span>
                    <Icon name="chevron-right" size={16} stroke={2} />
                  </button>
                );
              })}
            </div>
          </Fold>
        )}
        <Fold title="Supplier prices" n={count}>
        {tiles.length > 0 ? (
          <div class="ow-s-one-tiles">
            {tiles.map((x) => (
              <button key={x.aisle} type="button" class={cx('ow-s-one-tile', open === x.aisle && 'on')} aria-expanded={open === x.aisle}
                aria-label={`${x.aisle}: ${x.rows.length} prices`} onClick={() => setOpen(open === x.aisle ? null : x.aisle)}>
                <b class="mono">{x.rows.length}</b><span>{`${aisleWord(x.aisle)} ›`}</span>
              </button>
            ))}
          </div>
        ) : <div class="ow-s-one-none">No prices yet</div>}
        {shown && (
          <div class="ow-s-one-due" aria-label={`${shown.aisle} prices`}>
            {shown.rows.map((r) => {
              const d = ageDays(r, t);
              return (
                <span key={r.id} class="ow-s-one-due-r">
                  <span class="n">{r.item}</span>
                  <span class="mono d">{d == null ? '—' : d === 0 ? 'Today' : `${d} d`}</span>
                  <span class="mono c">{fig(r.cost)}</span>
                </span>
              );
            })}
          </div>
        )}
        </Fold>
      </div>
      <AskDock sid={s.id} />
    </main>
  );
}

/** A hero figure that opens what it counts; nothing to count, nothing to tap. */
function Stat(p: { word: string; n: number; on: () => void; label: string }): JSX.Element {
  return p.n
    ? <button type="button" aria-label={`${p.word}: ${p.n}, ${p.label}`} onClick={p.on}><span>{p.word}</span><b class="mono">{p.n}</b></button>
    : <div><span>{p.word}</span><b class="mono">0</b></div>;
}

function BackButton(): JSX.Element {
  return <button type="button" class="ow-s-one-round" aria-label="Back" onClick={() => nav.back()}><Icon name="back" size={20} stroke={2} /></button>;
}

/** The dock: their one message, or what they owe since the ask (Ask again after 30 minutes). */
function AskDock(p: { sid: string }): JSX.Element | null {
  const b = books.value;
  if (!b) return null;
  const t = now.value, m = inMessage(b, t, p.sid);
  const w = waitingOn(b, t).find((x) => x.supplierId === p.sid) || null;
  const st = askState(p.sid, w ? w.askedAt : null);
  const fresh = m.asks.length + m.prices.length > 0;
  if (!fresh && !w && !st) return null;
  const again = !fresh && w ? w.asks.map((a) => a.id) : [];
  const go = () => { clearAsk(p.sid); askThem(b, t, p.sid, { again }); };
  const inApp = takesAsks(b, p.sid), way = <Icon name={inApp ? 'bell' : 'whatsapp'} size={20} stroke={2} />;
  const opens = w ? w.askedAt + AGAIN_MS : 0;

  let words: JSX.Element | string = fresh ? messageWords(m) : w ? `Asked · ${hm(w.askedAt)}` : '';
  let btn: JSX.Element;
  if (st && st.state === 'sending') {
    words = 'Sending…';
    btn = <button type="button" class="ow-s-one-ask" aria-busy="true" aria-label="Sending"><i class="spin" aria-hidden="true" /></button>;
  } else if (st && st.state === 'asked') {
    words = `Asked · ${hm(st.at)}`;
    btn = <button type="button" class="ow-s-one-ask" disabled aria-disabled="true"><Icon name="check" size={20} stroke={2.4} />Asked</button>;
  } else if (st && st.state === 'kept') {
    words = <span class="amber">Not sent yet · Kept on this phone</span>;
    btn = <button type="button" class="ow-s-one-ask" disabled aria-disabled="true"><Icon name="offline" size={20} stroke={2} />Goes when back online</button>;
  } else if (st && st.state === 'error') {
    words = <span class="amber">{st.why}</span>;
    btn = <button type="button" class="ow-s-one-ask"  aria-label={inApp ? 'Try again: ask in their app' : 'Try again: open WhatsApp'} onClick={go}><Icon name="retry" size={20} stroke={2} />Try again</button>;
  } else if (fresh) {
    btn = <button type="button" class="ow-s-one-ask" onClick={go}>{way}{inApp ? WORD.ask : WORD.askOnWhatsApp}</button>;
  } else {
    const ready = t >= opens;
    btn = ready
      ? <button type="button" class="ow-s-one-ask" onClick={go}>{way}Ask again</button>
      : <button type="button" class="ow-s-one-ask off" disabled aria-disabled="true">{`Ask again · ${hm(opens)}`}</button>;
  }
  return (
    <div class="ow-s-one-dock">
      <span class="w">{words}</span>
      {btn}
    </div>
  );
}
