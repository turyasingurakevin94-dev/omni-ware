/*
 * shelf/count { aisle? } · ten items to count, one at a time, like packing (canvas "The Shelf, rethought", row 3; Kevin,
 * 1 Jan 2027). Blind: no figure of the books anywhere. The longest not counted come first (counts.ts toCountIn).
 *
 *   one item      its photo, a number per unit you can see, Can't find, Counted; the arrow goes back one
 *   look over     all ten with what was counted, a tap changes one; Send to the Manager
 *   sent          Undo for 10 s, Count 10 more, Back to Today
 *
 * Kept on this phone for the day until it is sent. An item a colleague counted meanwhile is left out: two counts of
 * one item waiting together would move the shelf twice.
 */
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { aisleLetter, countLine, levelsOf, ROUND, tenName, waitingWith } from '../../../core/store/counts.ts';
import { onShelf } from '../../../core/store/shelf.ts';
import type { ShelfItem, YardBooks } from '../../../core/store/types.ts';
import { Icon } from '../../../ui/icons.tsx';
import { toast } from '../../../ui/toast.tsx';
import { cx } from '../../../ui/util.tsx';
import { ItemPhoto, useSeen } from '../shell/full.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, now } from '../shell/store.ts';
import { managerName } from '../shell/who.ts';
import { draftOf, groups, keepDraft, markSent, unmarkSent, type Got } from './counting.ts';
import { Drawn } from './glyphs.tsx';
import { leave } from './Item.tsx';
import { Undo } from './parts.tsx';
import { countedAny, inWords, Levels, Panel, totalOf, White, Who, type Values } from './panels.tsx';
import { useSend } from './send.ts';
import { Letter, Pic } from './tiles.tsx';
import './item.css';

const isNum = (g: Got | undefined): g is Values => Array.isArray(g) && countedAny(g);

function Ten(p: { b: YardBooks; aisle: string | null }): JSX.Element {
  const { b, aisle } = p, letter = aisleLetter(b, aisle), word = aisle || 'No aisle yet';
  const [d, setD] = useState(() => {
    const k = draftOf(aisle), fresh = (groups(b, now.peek()).find((g) => g.aisle === aisle)?.items || []).slice(0, ROUND).map((x) => x.key);
    const kept = k ? k.keys.filter((x) => b.items.some((i) => i.key === x) && !waitingWith(b, x)) : [];
    return kept.length ? { keys: kept, got: k!.got } : { keys: fresh, got: {} as Record<string, Got> };
  });
  const items = d.keys.map((k) => b.items.find((x) => x.key === k)).filter((x): x is ShelfItem => !!x), done = (k: string) => d.got[k] === 'missing' || isNum(d.got[k]);
  const first = items.findIndex((x) => !done(x.key));
  const [i, setI] = useState(first < 0 ? items.length : first), [v, setV] = useState<Values>([]), [lost, setLost] = useState(false), [fixing, setFixing] = useState(false), s = useSend();
  const it = i < items.length ? items[i] : null, seen = useSeen(it ? `${it.key}:${lost}` : 'over');
  useEffect(() => { const g = it ? d.got[it.key] : undefined; setV(Array.isArray(g) ? g : []); setLost(false); }, [i]);
  useEffect(() => { keepDraft(aisle, s.phase === 'sent' || s.phase === 'kept' ? null : d); }, [d, s.phase]);
  const n = { counted: items.filter((x) => isNum(d.got[x.key])).length, missing: items.filter((x) => d.got[x.key] === 'missing').length };
  const left = items.length - n.counted - n.missing, sum = [n.counted ? `${n.counted} counted` : '', n.missing ? `${n.missing} not found` : ''].filter(Boolean).join(', ');

  const say = (g: Got) => {
    const got = { ...d.got, [(it as ShelfItem).key]: g };
    setD({ ...d, got });
    const next = fixing ? -1 : items.findIndex((x, j) => j > i && !(got[x.key] === 'missing' || isNum(got[x.key]))), any = items.findIndex((x) => !(got[x.key] === 'missing' || isNum(got[x.key])));
    setFixing(false);
    setI(next >= 0 ? next : any >= 0 ? any : items.length);
  };
  const close = () => { if (n.counted + n.missing && s.phase === 'idle') toast.show('Kept for later', { sub: `${word} · on this phone` }); leave(); };
  const send = () => {
    const go = items.filter((x) => !waitingWith(b, x.key)), lines = go.filter((x) => isNum(d.got[x.key])).map((x) => countLine(x, totalOf(x, d.got[x.key] as Values), onShelf(b, x.key)));
    const missing = go.filter((x) => d.got[x.key] === 'missing').map((x) => ({ key: x.key, productId: x.productId, variantIdx: x.variantIdx, name: x.name }));
    markSent(d.keys);
    s.go(`Count in ${word}`, 'sendCount', [{ aisle: tenName(letter, word, items[0]), lines, missing }]);
  };
  // Taken back with Undo or not saved: they are to count again.
  useEffect(() => { if (s.phase === 'idle' || s.phase === 'failed' || s.phase === 'clash') unmarkSent(d.keys); }, [s.phase]);

  if (s.phase === 'held' || s.phase === 'sent' || s.phase === 'kept') {
    const kept = s.phase === 'kept';
    return (
      <main class="fl rd-end" data-route="shelf/count">
        <div class="rd-end-h">{s.phase === 'held' ? <Undo class="rd-undo" icon /> : <span />}<button type="button" class="fl-x" aria-label="Close" onClick={() => nav.home()}><Icon name="close" size={16} stroke={2.3} /></button></div>
        <div class="rd-end-t"><span aria-hidden="true" class={cx(kept && 'kept')}><Icon name={kept ? 'offline' : 'check'} size={52} stroke={kept ? 2 : 2.8} /></span><h1>{sum}</h1></div>
        <div class="rd-steps">
          {([[kept ? 'offline' : 'send', kept ? 'Not sent yet' : `${managerName()} checks them`, kept ? 'kept on this phone · goes by itself' : 'now · takes it, or asks again', true], ['shelf', 'The shelf takes your count', 'you are told either way', false]] as const).map(([ic, t, sub, on]) => (
            <div key={t} class={cx(on && 'on', kept && 'kept')}><span aria-hidden="true"><Icon name={ic} size={20} stroke={2} /></span><span><b>{t}</b><span>{sub}</span></span></div>
          ))}
        </div>
        <div class="rd-end-b"><NextTen b={b} aisle={aisle} /><button type="button" class="fl-btn white" onClick={() => nav.home()}>Back to Today</button></div>
      </main>
    );
  }
  if (!items.length) {
    return <main class="fl rd-end" data-route="shelf/count"><div class="rd-end-h"><span /><button type="button" class="fl-x" aria-label="Close" onClick={leave}><Icon name="close" size={16} stroke={2.3} /></button></div><div class="rd-end-t"><span aria-hidden="true"><Icon name="check" size={52} stroke={2.8} /></span><h1>{`${word} is counted`}</h1></div><div class="rd-end-b"><NextTen b={b} aisle={aisle} /><button type="button" class="fl-btn white" onClick={() => nav.home()}>Back to Today</button></div></main>;
  }
  if (!it) {
    return (
      <main class="fl rd-over" data-route="shelf/count">
        <div class="rd-sheet">
          <header><Letter aisle={aisle} letter={letter || null} size={48} /><span><h1>{word}</h1><span>{sum}</span></span><button type="button" aria-label="Close" onClick={close}><Icon name="close" size={16} stroke={2.3} /></button></header>
          <div class="rd-list">
            {(s.phase === 'failed' || s.phase === 'clash') && <div role="alert" class="si-note bad"><Icon name="warning" size={20} stroke={2.2} /><span><b>{s.phase === 'clash' ? 'Someone else just counted these' : 'That did not save'}</b><small>{s.phase === 'clash' ? 'look at the shelf again' : `kept on this phone · tell Kevin${s.code ? ` · ${s.code}` : ''}`}</small></span></div>}
            <div>{items.map((x, j) => (
              <button key={x.key} type="button" aria-label={`Change ${x.name}`} onClick={() => { s.reset(); setFixing(true); setI(j); }}>
                <Pic it={x} size={26} class="s44" /><span class="sw-name">{x.name}</span>
                {isNum(d.got[x.key]) ? <Counted it={x} v={d.got[x.key] as Values} /> : <span class="sw-pill low">{d.got[x.key] === 'missing' ? 'Not found' : 'Not counted'}</span>}
                <Icon name="pen" size={16} stroke={2} />
              </button>
            ))}</div>
          </div>
          <footer>{n.counted ? s.phase === 'failed' ? <White label="Try again" icon="retry" on={() => { markSent(d.keys); s.retry(); }} /> : <White label={`Send to ${managerName()}`} on={seen(send)} /> : <White label="Count at least one" icon="tally" off on={() => undefined} />}</footer>
        </div>
      </main>
    );
  }
  const any = countedAny(v), L = levelsOf(it);
  return (
    <main class={cx('fl si rd', lost && 'up')} data-route="shelf/count">
      <ItemPhoto key={it.key} name={it.name} aisle={it.category} letter={letter} image={it.image} drawn={<Drawn it={it} size={190} />} />
      <div aria-hidden="true" class="fl-fade" />
      <header class="fl-head">
        <span class="fl-nav">
          <button type="button" class="fl-x" aria-label="Close" onClick={close}><Icon name="close" size={20} stroke={2.2} /></button>
          {(i > 0 || fixing) && <button type="button" class="fl-x" aria-label={fixing ? 'Back to the list' : 'Back to the item before'} onClick={() => { if (fixing) { setFixing(false); setI(items.length); } else setI(i - 1); }}><Icon name="back" size={20} stroke={2.4} /></button>}
        </span>
        <span class="fl-left"><b class="mono">{left}</b>left to count</span>
      </header>
      {lost ? (
        <Panel title="Not here?" sub={`${it.name}${letter ? ` · aisle ${letter}` : ''}`}>
          <Who who={b.people.find((x) => x.role === 'manager')} text={`${managerName()} sees “not found”. The shelf stays as it is until then.`} />
          <div class="rd-dock"><button type="button" class="fl-btn glass" onClick={() => setLost(false)}>Found it</button><White label="Not found" icon="close" on={seen(() => say('missing'))} /></div>
        </Panel>
      ) : (
        <div class="fl-foot">
          <div class="rd-name"><span><h1>{it.name}</h1><span>How many are here?</span></span><Letter aisle={it.category} letter={letter || null} size={52} /></div>
          <Levels key={it.key} it={it} values={v} onChange={setV} />
          <div class="rd-dock">
            <button type="button" class="fl-btn glass" onClick={() => setLost(true)}>Can’t find</button>
            <button type="button" class={cx('fl-btn', any ? 'red' : 'off')} disabled={!any} onClick={seen(() => say(v))}>{any && <Icon name="check" size={22} stroke={2.8} />}<span>{any && L.length > 1 ? `Counted · ${inWords(it, totalOf(it, v))}` : 'Counted'}</span></button>
          </div>
        </div>
      )}
    </main>
  );
}

const Counted = (p: { it: ShelfItem; v: Values }): JSX.Element => { const [n, ...u] = inWords(p.it, totalOf(p.it, p.v)).split(' '); return <span class="sw-fig"><b class="mono">{n}</b><span>{u.join(' ')}</span></span>; };

/** The next ten: the same aisle while it has some, else the aisle waiting longest. */
function NextTen(p: { b: YardBooks; aisle: string | null }): JSX.Element | null {
  const g = groups(p.b, now.value), x = g.find((y) => y.aisle === p.aisle) || g[0];
  if (!x) return null;
  return <button type="button" class="fl-btn glass" onClick={() => nav.replace('shelf/count', { aisle: x.aisle || '' })}>{`Count ${Math.min(ROUND, x.items.length)} more${x.aisle === p.aisle ? '' : ` in ${x.aisle || 'no aisle yet'}`}`}</button>;
}

export function Round(p: { params: Params }): JSX.Element {
  const b = books.value;
  if (!b) return <main class="fl rd-end" aria-busy="true" />;
  const want = p.params.aisle, name = want == null ? undefined : String(want);
  // A push may name the count ("Aisle C · Fasteners · from Black bolts"), not the aisle alone.
  const aisle = name === '' ? null : name != null ? b.aisles.find((a) => a === name || name.toLowerCase().includes(`· ${a.toLowerCase()}`)) ?? null : groups(b, now.peek())[0]?.aisle ?? null;
  return <Ten key={`${aisle}`} b={b} aisle={aisle} />;
}
