/*
 * shelf/item { key, act? } · one item, the whole screen its photo (canvas "The Shelf, rethought", row 2; Kevin, 1 Jan
 * 2027): how many, what, where, the last thing that moved it, and three acts: Count · Report · Need more. Each comes up
 * over the photo and its answer is said here, with Undo for 10 s (send.ts). `act` opens one at once.
 *
 *   due for a count      "Count it", never the figure (blind, spec §4.5); Count now leads
 *   none on the shelf    no Report (no loss off an empty shelf, DATA-03); Need more leads, unless it is asked already
 *   waiting              a count of it alone is counted again and replaces the one waiting (DATA-01); one inside ten
 *                        others waits for the Manager's answer, or the shelf would move twice
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { firstWord, unitsOf } from '../../../core/names.ts';
import { clock } from '../../../core/time.ts';
import { countLine, spotName, spotPlace, waitingFor, waitingWith } from '../../../core/store/counts.ts';
import { asPieces, canReport, lossOf, reportMax } from '../../../core/store/report.ts';
import { restockGuess, restockOf, restockUnit, restockWhen, shortFor } from '../../../core/store/restock.ts';
import { dueNow, letterOf, lookOf, onShelf, weekOut } from '../../../core/store/shelf.ts';
import type { ShelfItem, YardBooks } from '../../../core/store/types.ts';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import { cx } from '../../../ui/util.tsx';
import { AisleBadge, ItemPhoto } from '../shell/full.tsx';
import { backTo, nav, stack, type Params } from '../shell/nav.ts';
import { books, now } from '../shell/store.ts';
import { buyerName, managerName } from '../shell/who.ts';
import { foundDone, foundFor } from './found.ts';
import { Drawn } from './glyphs.tsx';
import { Undo } from './parts.tsx';
import { CountPanel, MorePanel, MovedPanel, ReportPanel, totalOf, type MoreDraft, type ReportDraft, type Values } from './panels.tsx';
import { asked, faceOf, lastOf, newsOf, subOf } from './say.ts';
import { useSend } from './send.ts';
import { PillOf } from './tiles.tsx';
import './item.css';

type Act = 'count' | 'report' | 'more' | 'moved';
const ACTS: Act[] = ['count', 'report', 'more', 'moved'];
/** News closed on this visit. */
const closed = new Set<string>();

export const leave = (): void => { if (stack.peek().length > 1) nav.back(); else nav.tab('shelf'); };

function Note(p: { tone: 'info' | 'good' | 'warn' | 'bad'; icon: IconName; title: string; sub?: string; children?: JSX.Element | null }): JSX.Element {
  return <div role={p.tone === 'bad' ? 'alert' : 'status'} class={cx('si-note', p.tone)}><Icon name={p.icon} size={20} stroke={2.2} /><span><b>{p.title}</b>{p.sub && <small>{p.sub}</small>}</span>{p.children}</div>;
}

function One(p: { b: YardBooks; it: ShelfItem; act: Act | null }): JSX.Element {
  const { b, it } = p, at = now.value, shelf = onShelf(b, it.key), f = faceOf(b, it, at), found = foundFor(it.key), letter = letterOf(b, it.category);
  const short = shortFor(b, it.key, shelf), due = dueNow(b, it, at), alone = waitingFor(b, spotPlace(it)), inTen = !alone && !!waitingWith(b, it.key);
  const canCount = !inTen, canLose = canReport(shelf);
  const [act, setAct] = useState<Act | null>(p.act === 'count' && !canCount ? null : p.act === 'report' && !canLose ? null : p.act);
  const [values, setValues] = useState<Values>([]), [rep, setRep] = useState<ReportDraft>({ why: found ? found.why : 'damaged', n: Math.max(1, Math.min(reportMax(shelf), found ? found.qty : 1)), photo: null });
  const [more, setMore] = useState<MoreDraft>({ when: restockWhen(short, shelf), n: restockGuess(weekOut(b, it.key, at), shelf) });
  const [told, setTold] = useState(''), [, draw] = useState(0), s = useSend();
  const open = (a: Act) => { if (s.phase !== 'idle') s.reset(); setAct(a); };
  const sending = s.phase === 'held' || s.phase === 'kept' || s.phase === 'sent', panel = act && !sending ? act : null;

  const sendCount = () => {
    const c = { aisle: spotName(it), lines: [countLine(it, totalOf(it, values), shelf)], missing: [] }, label = `Count of ${it.name}`;
    setTold(`Count sent to ${managerName()}`);
    if (alone) s.go(label, 'replaceCount', [alone.id, c]); else s.go(label, 'sendCount', [c]);
  };
  const sendReport = () => { setTold(`${rep.n} ${rep.why} · sent to ${managerName()}`); s.go(`Report of ${it.name}`, 'reportLoss', [lossOf(it, asPieces(rep.n, 1), rep.why, rep.photo, found ? found.note : '')]); };
  const sendMore = () => { setTold(`${buyerName()} is told`); s.go('Need more', 'restock', [restockOf(it, more.n, more.when, short)]); };
  const again = act === 'count' ? sendCount : act === 'report' ? sendReport : sendMore;
  const done = () => { if (act === 'report') foundDone(it.key); s.reset(); setAct(null); setValues([]); };

  const note = (): JSX.Element | null => {
    if (s.phase === 'held') return <Note tone="info" icon="check" title={told}><Undo /></Note>;
    if (s.phase === 'sent') return <Note tone="info" icon="check" title={told}><button type="button" class="x" aria-label="Close" onClick={done}><Icon name="close" size={16} stroke={2.4} /></button></Note>;
    if (s.phase === 'kept') return <Note tone="warn" icon="offline" title="Not sent yet" sub="kept on this phone · goes by itself">{s.mine ? <button type="button" onClick={s.remove}>Remove</button> : null}</Note>;
    if (s.phase === 'failed') return <Note tone="bad" icon="warning" title="That did not save" sub={`kept on this phone · tell Kevin${s.code ? ` · ${s.code}` : ''}`}><button type="button" onClick={s.retry}>Try again</button></Note>;
    if (s.phase === 'clash') return <Note tone="warn" icon="undo" title={`${alone ? firstWord(alone.countedByName) : 'Someone else'} just counted this`} sub={alone ? `${clock(alone.createdAt)} · with ${managerName()}` : undefined}>{act === 'count' && alone ? <button type="button" onClick={again}>Send mine</button> : null}</Note>;
    if (panel) return null;
    const n = newsOf(b, it, at);
    if (n && !closed.has(n.id)) return <Note tone={n.kind === 'kept' || n.kind === 'more' ? 'info' : 'good'} icon="check" title={n.text}><button type="button" class="x" aria-label="Close" onClick={() => { closed.add(n.id); draw((x) => x + 1); }}><Icon name="close" size={16} stroke={2.4} /></button></Note>;
    if (found && canLose) return <Note tone="warn" icon="warning" title={`${found.qty} ${found.note || found.why}`} sub={`found ${clock(found.at)} · not reported`}><button type="button" onClick={() => open('report')}>Report</button></Note>;
    return null;
  };
  // What was just sent is said before the books have read it back.
  const sub = s.phase === 'kept' ? 'goes when the signal is back' : sending && act === 'count' ? `${managerName()} is checking your count` : sending && act === 'report' ? `${rep.n} ${rep.why} · ${managerName()} decides` : sending && act === 'more' ? `${buyerName()} is asked · about ${more.n} ${unitsOf(more.n, restockUnit(it))}` : subOf(b, it, at);
  const last = lastOf(b, it, at), want = (shelf <= 0 || lookOf(b, it, at) === 'short') && !asked(b, it) && f.pill?.text !== 'On its way' && f.pill?.text !== 'Coming today' && !(sending && act === 'more');
  const B = { count: ['Count', 'tally'], report: ['Problem', 'warning'], more: ['Need more', 'plus'] } as const;
  const lead: 'count' | 'more' | null = sending ? null : due && canCount ? 'count' : want ? 'more' : null;
  const acts = (['count', 'report', 'more'] as const).filter((a) => (a === 'count' ? canCount && !(sending && act === 'count') : a === 'report' ? canLose && !(sending && act === 'report') : !asked(b, it) && !(sending && act === 'more')));
  const quiet = lead ? [acts.find((a) => a !== lead && (lead === 'more' ? a === 'count' : a === 'report')) || acts.find((a) => a !== lead)].filter((a): a is 'count' | 'report' | 'more' => !!a) : acts;
  return (
    <main class={cx('fl si', panel && 'up', panel)} data-route="shelf/item">
      <ItemPhoto name={it.name} aisle={it.category} letter={letter} image={it.image} drawn={<Drawn it={it} size={190} />} />
      <div aria-hidden="true" class="fl-fade" />
      <header class="fl-head"><button type="button" class="fl-x" aria-label={panel ? 'Back to the item' : backTo.value} onClick={() => (panel ? (s.reset(), setAct(null)) : leave())}><Icon name="back" size={20} stroke={2.3} /></button></header>
      <div class="fl-say">{note()}</div>
      {panel === 'count' ? <CountPanel b={b} it={it} values={values} again={!!alone} onChange={setValues} onSend={sendCount} sub={alone ? `The ${clock(alone.createdAt)} count is with ${managerName()}: this one replaces it` : it.name} />
        : panel === 'report' ? <ReportPanel b={b} it={it} v={rep} onChange={setRep} onSend={sendReport} />
          : panel === 'more' ? <MorePanel b={b} it={it} v={more} onChange={setMore} onSend={sendMore} />
            : panel === 'moved' ? <MovedPanel b={b} it={it} at={at} />
              : (
                <div class="fl-foot">
                  <PillOf pill={s.phase === 'kept' ? null : sending && act !== 'more' ? { tone: 'info', text: `With ${managerName()}` } : f.pill} class="big" />
                  <div class="fl-fig">
                    {f.n == null || (sending && act === 'count' && due) ? <span class="si-word">{sending && act === 'count' ? 'Counted' : f.word}</span>
                      : <span class="fl-q"><b class={cx('mono', String(f.n).length > 3 && 'long', f.n <= 0 && 'none')}>{f.n.toLocaleString('en-US')}</b><span>{unitsOf(f.n, it.unit)}</span></span>}
                    {letter && it.category && <AisleBadge letter={letter} name={it.category} />}
                  </div>
                  <h1>{it.name}</h1>
                  <span class="fl-for">{sub}</span>
                  {last && <button type="button" class="si-last" onClick={() => open('moved')}><Icon name="clock" size={18} stroke={2} /><span>{last}</span><Icon name="chevron-right" size={16} stroke={2.2} /></button>}
                  <div class={cx('si-acts', lead ? 'lead' : acts.length < 3 && 'few')}>
                    {quiet.map((a) => <button key={a} type="button" onClick={() => open(a)}>{!lead && <Icon name={B[a][1]} size={acts.length < 3 ? 20 : 22} stroke={2} />}{B[a][0]}</button>)}
                    {lead && <button type="button" class="go" onClick={() => open(lead)}><Icon name={B[lead][1]} size={20} stroke={2.4} />{lead === 'count' ? 'Count now' : 'Need more'}</button>}
                  </div>
                </div>
              )}
    </main>
  );
}

export function Item(p: { params: Params }): JSX.Element {
  const b = books.value, it = b ? b.items.find((x) => x.key === String(p.params.key)) : null, act = ACTS.find((a) => a === p.params.act) || null;
  if (b && it) return <One key={it.key} b={b} it={it} act={act} />;
  return (
    <main class="fl si" aria-busy={!b}>
      <header class="fl-head"><button type="button" class="fl-x" aria-label={backTo.value} onClick={leave}><Icon name="back" size={20} stroke={2.3} /></button></header>
      {b && <div class="si-gone"><h1>That item is not on the list any more</h1></div>}
    </main>
  );
}

