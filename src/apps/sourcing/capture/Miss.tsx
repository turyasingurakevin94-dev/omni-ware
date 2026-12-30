/*
 * Found nothing (route `capture/miss`, `key`: a MissGroup.key; Capture board p3 rawl plug 6, p4 pvc glue):
 * the searches that found nothing, as a sheet over Today. The week's searches by who made them, what they
 * typed, then either the closest item we sell (Same: the words become its name) or the new ask it would be
 * (Ask for it: the searchers become its askers, handover D2), and who sells like it. Not ours sets the words
 * aside until 10 more search them. Each is one tap with a 10 s Undo, on Today (the sheet closes first).
 */
import type { JSX } from 'preact';
import { clock, dayOf, weekday } from '../../../core/time.ts';
import { counted } from '../../../core/names.ts';
import { closestItem, missGroups, sellsLike, type MissGroup } from '../../../core/sourcing/match.ts';
import { seesWord, WORD } from '../../../core/sourcing/rules.ts';
import type { SourcingBooks } from '../../../core/sourcing/types.ts';
import { Icon } from '../../../ui/icons.tsx';
import type { Params } from '../../../ui/stack.ts';
import { nav } from '../shell/nav.ts';
import { books, now, tap } from '../shell/store.ts';
import { backThen } from '../parts/back.ts';
import { Fold } from '../parts/FoldHead.tsx';
import { Face, FromChip, Sees } from '../parts/marks.tsx';
import { CaptureSheet, Dock, Head, ItemTile, Pick, Tile } from './parts.tsx';
import { askName, likeWhy, missAskers, missWho, weekBars, type Bar } from './rules.ts';
import './capture.css';

const FRESH_MS = 3600000;
const COL = { sales: '#16203C', agent: '#95530C', web: '#8C8474' } as const;

function Week(p: { g: MissGroup; now: number }): JSX.Element {
  const bars = weekBars(p.g, p.now), most = Math.max(1, ...bars.map((x) => x.sales + x.agent + x.web));
  const unit = Math.min(20, Math.floor(48 / most));
  const sum = (k: keyof typeof COL) => bars.reduce((s, x) => s + x[k], 0);
  const legend = ([['sales', 'Sales'], ['agent', 'Agent'], ['web', 'Website']] as const).filter(([k]) => sum(k) > 0);
  // "last 17:36": a search in the past hour (Capture p4), not one from earlier in the day (p3, 08:30 at 09:33).
  const lastToday = dayOf(p.g.last) === dayOf(p.now) && p.now - p.g.last <= FRESH_MS;
  const bar = (x: Bar) => (
    <div class="ow-s-capture-day" key={x.day}>
      <div class="ow-s-capture-stack">
        {x.sales + x.agent + x.web > 0 && (
          <span>{(['sales', 'agent', 'web'] as const).map((k) => x[k] > 0 && <i key={k} style={{ height: `${x[k] * unit}px`, background: COL[k] }} />)}</span>
        )}
      </div>
      <span class={x.today ? 'today' : undefined}>{x.day}</span>
    </div>
  );
  return (
    <div class="ow-s-capture-card ow-s-capture-week" aria-label={`${p.g.n7} searches this week`}>
      <span class="ow-s-capture-week-n">
        <b class="mono">{p.g.n7}</b><span>searches this week</span>
        {lastToday && <span class="mono last">{`last ${clock(p.g.last).padStart(5, '0')}`}</span>}
      </span>
      <div class="ow-s-capture-bars">{bars.map(bar)}</div>
      <div class="ow-s-capture-legend">
        {legend.map(([k, w]) => <span key={k}><i style={{ background: COL[k] }} />{w} <b class="mono">{sum(k)}</b></span>)}
      </div>
    </div>
  );
}

function Typed(p: { b: SourcingBooks; g: MissGroup }): JSX.Element {
  const list = p.g.misses.slice().sort((x, y) => x.at - y.at);
  return (
    <div class="ow-s-capture-card ow-s-capture-typed">
      {list.map((m) => {
        const w = missWho(p.b, m);
        return (
          <div key={m.id}>
            <Face face={{ initials: w.initials, tint: w.tint, web: w.kind === 'web' }} size={26} />
            <span class="t mono">{`“${m.words}”`}</span>
            <span class="w">{`${w.word} · ${weekday(m.at)}`}</span>
          </div>
        );
      })}
    </div>
  );
}

export function MissSheet(p: { params: Params }): JSX.Element | null {
  const b = books.value, t = now.value;
  if (!b) return null;
  const g = missGroups(b, t).find((x) => x.key === String(p.params.key || ''));
  const close = () => nav.back();
  if (!g) {
    return (
      <>
        <CaptureSheet label="Found nothing" lead={<Tile icon="found" />} title="Found nothing" sub="nothing waits here" onClose={close}
          dock={<Dock words={WORD.nothingWaits}><button type="button" class="ow-s-capture-white" onClick={() => nav.home()}>{WORD.back}</button></Dock>}>
          <Pick lead={<Tile icon="check" tone="good" />} title="Done already" sub="these searches are answered" />
        </CaptureSheet>
      </>
    );
  }
  const item = g.taught ? null : closestItem(b, g.key);
  const name = askName(g.label), askers = missAskers(b, g), like = item ? [] : sellsLike(g.label, b);
  const notOurs = () => backThen(() => tap(`${WORD.notOurs} · ${g.label}`, 'missNotOurs', [g.norms]));
  const same = () => item && backThen(() => tap(`${WORD.same} · ${item.name}`, 'missSame', [g.norms, item.id]));
  const askFor = () => backThen(() => tap(`${WORD.asked} · ${name} · ${counted(askers.length, 'asker')}`, 'missAskFor', [name, g.norms]));

  const dock = (
    <Dock words={item ? `${g.label} = ${item.name}?` : `${name} · ${counted(askers.length, 'asker')}`}>
      <button type="button" class="ow-s-capture-glass" aria-label={`${WORD.notOurs}, undo 10 seconds`} onClick={notOurs}>{WORD.notOurs}</button>
      {item
        ? <button type="button" class="ow-s-capture-white" aria-label={`${WORD.same} as ${item.name}, undo 10 seconds`} onClick={same}><Icon name="check" size={20} stroke={2.4} />{WORD.same}</button>
        : <button type="button" class="ow-s-capture-white" aria-label={`${WORD.askFor}: a new ask with ${counted(askers.length, 'asker')}`} onClick={askFor}><Icon name="plus" size={20} stroke={2} />{WORD.askFor}</button>}
    </Dock>
  );
  const first = askers.find((x) => x.kind !== 'web');
  // What the first searcher's app shows once asked (an eye line: no push, Main.dc.html).
  const sees = first ? seesWord({ kind: first.kind === 'agent' ? 'agent' : 'sales', by: null, name: first.name, initials: first.initials, tint: first.tint, client: null, customerId: null, orderId: null, qty: null, at: 0 }, 'asked') : null;
  return (
    <>
      <CaptureSheet label={`${g.label}, found nothing ${g.misses.length} times`} lead={<Tile icon="search" />} title={g.label}
        sub={`${WORD.foundNothing} · ${g.misses.length}×`} onClose={close} dock={dock}>
        <Week g={g} now={t} />
        {item ? (
          <>
            <Fold title="What they typed" n={g.misses.length} shut><Typed b={b} g={g} /></Fold>
            <Fold title="Closest we sell" n={1}>
            <Pick lead={<ItemTile item={item} />} title={`${item.name}?`}
              sub={`${item.aisle || 'No aisle'} · ${item.stock} on the shelf`} label={`Closest: ${item.name}`} />
            </Fold>
          </>
        ) : (
          <>
            <Pick lead={<Tile icon="found" />} title="Nothing close" sub="we sell no item like it" label="Nothing close" />
            <Head title="The new ask" n={1} />
            <Pick lead={<Tile icon="bubble" />} title={name} sub={`${counted(askers.length, 'asker')} · ${g.misses.length} ${g.misses.length === 1 ? 'search' : 'searches'}`}
              label={`${name}, ${counted(askers.length, 'asker')}`}
              foot={<>
                {askers.map((x) => <FromChip key={x.key} words={x.kind === 'web' ? 'From the website' : `From ${x.word}`} mono={`${x.n}×`} face={{ initials: x.initials, tint: x.tint, web: x.kind === 'web' }} />)}
                {sees && <Sees who={sees.slice(0, sees.lastIndexOf(' · '))} word={sees.slice(sees.lastIndexOf(' · ') + 3)} />}
              </>} />
            <Head title="Who sells like it" n={like.length} />
            {like.length
              ? like.map((sid) => {
                const s = b.suppliers.find((x) => x.id === sid);
                return s && <Pick key={sid} lead={<Tile letters={s.name.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase()} />} title={s.name} sub={likeWhy(b, sid, g.label)} label={`${s.name} sells like it`} />;
              })
              : <Pick dashed lead={<Tile icon="search" />} title="Nobody yet" aside={<span class="ow-s-capture-aside mono">pick one on Today</span>} />}
          </>
        )}
      </CaptureSheet>
    </>
  );
}
