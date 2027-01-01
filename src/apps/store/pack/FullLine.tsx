/*
 * One line to pack, the whole screen its photo (canvas "Packing page, 5 full-screen designs", design 1, Kevin
 * 1 Jan 2027; spec 04-screens-store §4.2): the photo from edge to edge, how many items are left at the top, then
 * how many, what, whose and the aisle big over navy, then Short and Packed. An item with no photo (or one that
 * will not load) shows its aisle's letter on the aisle's colour. Short comes up over the photo: the count is typed.
 * The Back arrow looks at what is packed already: what was said of it, Change, Carry on.
 */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { firstWord, orderNo, unitsOf } from '../../../core/names.ts';
import { customerFace, personFace, whoIs } from '../../../core/store/faces.ts';
import { aisleOf, cameShort, dropped, linesLeft, photoFit, shortName, unitWord, whereOf } from '../../../core/store/pack.ts';
import type { YardBooks, YardLine, YardOrder } from '../../../core/store/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { AISLE, Duo, Icon, aisleKey } from '../../../ui/icons.tsx';
import { cx } from '../../../ui/util.tsx';
import { notDone } from '../shell/store.ts';
import type { Busy } from './Pack.tsx';
import { TopNotice } from './parts.tsx';
import './fullline.css';

export interface FullLineProps {
  b: YardBooks;
  o: YardOrder;
  l: YardLine;
  /** Lines packed on this phone and not sent yet: not left to pack. */
  keptIdx: number[];
  busy: Busy;
  /** Packed with no signal, the last one: it finishes by itself. */
  kept: boolean;
  /** Short is open at this count; null: the line. */
  short: number | null;
  onPacked: () => void;
  onShort: () => void;
  onN: (n: number) => void;
  onSendShort: () => void;
  /** Looking back at a packed line: how many were packed, and whether it can still change; null: the line being packed. */
  was: { got: number; change: boolean } | null;
  /** To the line packed before; null: there is none. */
  onBack: (() => void) | null;
  onCarry: () => void;
  retry: (() => void) | null;
  onClose: () => void;
}

function Photo(p: { b: YardBooks; l: YardLine }): JSX.Element {
  const it = p.b.items.find((x) => x.key === p.l.key), src = (it && it.image) || null, a = aisleOf(p.b, p.l), c = AISLE[aisleKey(a ? a.name : p.l.name)];
  const [bad, setBad] = useState(false), [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => { setBad(false); setSize(null); }, [src]);
  if (!src || bad) {
    return (
      <div class="fl-pic none" style={{ background: c.soft, color: c.ink }}>
        {a ? <><b class="mono">{a.letter}</b><span>{`${a.name} aisle`}</span></> : <><Duo i={c.i} size={120} color={c.ink} /><span>No aisle yet</span></>}
        <small>no photo yet</small>
      </div>
    );
  }
  const fit = size ? photoFit(size.w, size.h) : null;
  return (
    <div role="img" aria-label={p.l.name} class="fl-pic">
      <img class="back" src={src} alt="" aria-hidden="true" />
      <img class={cx('front', !fit && 'wait')} src={src} alt="" style={fit ? { width: `${fit.w}%`, height: `${fit.h}%`, left: `${(100 - fit.w) / 2}%`, top: `${(100 - fit.h) / 2}%` } : undefined}
        onLoad={(e) => { const i = e.currentTarget as HTMLImageElement; setSize({ w: i.naturalWidth, h: i.naturalHeight }); }} onError={() => setBad(true)} />
    </div>
  );
}

function Spin(p: { word: string }): JSX.Element { return <><span aria-hidden="true" class="fl-spin" />{p.word}</>; }

/** How many are here: typed, or one at a time. All of them is not a short: the button is Packed again. */
function Short(p: FullLineProps & { n: number }): JSX.Element {
  const { b, o, l, n } = p, q = l.qty, t = whoIs(b, o.takenBy), ruth = b.people.find((x) => x.role === 'manager'), sending = p.busy === 'sending';
  const [typed, setTyped] = useState(String(n));
  useEffect(() => { if ((Number(typed) || 0) !== n) setTyped(String(n)); }, [n]);
  const set = (x: number) => p.onN(Math.max(0, Math.min(q, x))), all = n >= q;
  return (
    <section class="fl-short" aria-label="Pack short">
      <div class="fl-ask"><h2>{`How many ${unitWord(l.unit)} are here?`}</h2><span>{`${l.name} · the order asks `}<span class="fl-nb"><b class="mono">{q}</b>{` ${unitsOf(q, l.unit)}`}</span></span></div>
      <div class="fl-count" role="group" aria-label={`How many ${unitWord(l.unit)}`}>
        <button type="button" aria-label="One less" disabled={sending || n <= 0} onClick={() => set(n - 1)}><Icon name="minus" size={26} stroke={2.6} /></button>
        <input class="mono" type="text" inputMode="decimal" enterKeyHint="done" autoComplete="off" maxLength={7} aria-label="How many are here" value={typed} disabled={sending}
          onFocus={(e) => (e.target as HTMLInputElement).select()}
          onInput={(e) => { const v = (e.target as HTMLInputElement).value.replace(',', '.').replace(/[^\d.]/g, ''); setTyped(v); set(Number(v) || 0); }}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} onBlur={() => setTyped(String(n))} />
        <button type="button" aria-label="One more" disabled={sending || all} onClick={() => set(n + 1)}><Icon name="plus" size={26} stroke={2.6} /></button>
      </div>
      <div class="fl-who">
        {all ? <b class="good">All here</b> : <b class="warn"><span class="mono">{+(q - n).toFixed(3)}</span>{' short'}</b>}
        {!all && <span>{ruth && <Avatar {...personFace(ruth)} size={28} />}{`${ruth ? firstWord(ruth.name) : 'Manager'} decides${t ? ` · ${firstWord(t.name)} is told` : ''}`}</span>}
      </div>
      {p.busy === 'failed' && p.retry ? <button type="button" class="fl-btn red" onClick={p.retry}><Icon name="retry" size={22} stroke={2.4} />Try again</button>
        : all ? <PackedButton {...p} />
          : <button type="button" class="fl-btn amber" disabled={sending} aria-busy={sending} onClick={p.onSendShort}>
            {sending ? <Spin word="Sending" /> : <span>Pack short · <span class="mono">{n}</span> of <span class="mono">{q}</span>{` ${unitsOf(q, l.unit)}`}</span>}
          </button>}
    </section>
  );
}

function PackedButton(p: FullLineProps): JSX.Element {
  const sending = p.busy === 'sending';
  return (
    <button type="button" class={cx('fl-btn red', sending && 'sending')} disabled={sending} aria-busy={sending} onClick={p.onPacked}>
      {sending ? <Spin word="Sending" /> : <><Icon name="check" size={22} stroke={2.8} /><span>Packed · <span class="mono">{p.l.qty}</span>{` ${unitsOf(p.l.qty, p.l.unit)}`}</span></>}
    </button>
  );
}

/** A tap this soon after the screen changed was meant for the one before it. */
const SETTLE = 800;

/**
 * Packed, Short and Pack short sit where the last button was, so a second tap would answer a line nobody has seen:
 * an act is taken only once its line (or its count) has been on screen for SETTLE ms.
 */
function useSeen(what: string): (act: () => void) => () => void {
  const shown = useRef({ what: '', at: 0 });
  if (shown.current.what !== what) shown.current = { what, at: Date.now() };
  return (act) => () => { if (Date.now() - shown.current.at >= SETTLE) act(); };
}

export function FullLine(given: FullLineProps): JSX.Element {
  const seen = useSeen(`${given.o.id}:${given.l.idx}:${given.short != null}`);
  const p = { ...given, onPacked: seen(given.onPacked), onShort: seen(given.onShort), onSendShort: seen(given.onSendShort) };
  const { b, o, l } = p, a = aisleOf(b, l), came = cameShort(l), left = linesLeft(o, p.keptIdx), n = notDone.value, gone = dropped(o);
  const was = p.was, big = was ? was.got : l.qty, missing = was ? +(l.qty - was.got).toFixed(3) : 0;
  const failed = p.busy === 'failed', hasPhoto = !!b.items.find((x) => x.key === l.key)?.image;
  return (
    <main class="fl" data-route="pack/order">
      <Photo key={l.key} b={b} l={l} />
      <div aria-hidden="true" class="fl-fade" />
      <header class="fl-head">
        <span class="fl-nav">
          <button type="button" class="fl-x" aria-label={p.short != null ? 'Back to the line' : 'Close'} onClick={p.onClose}><Icon name={p.short != null ? 'back' : 'close'} size={20} stroke={2.2} /></button>
          {p.short == null && p.onBack && <button type="button" class="fl-x" aria-label="Back to the item before" disabled={p.busy === 'sending'} onClick={p.onBack}><Icon name="back" size={20} stroke={2.4} /></button>}
        </span>
        <span class="fl-left"><b class="mono">{left}</b>{left === 0 ? 'left' : 'left to pack'}</span>
      </header>
      <div class="fl-say">
        {failed ? (
          <p role="alert" class="fl-bad"><Icon name="warning" size={20} stroke={2.2} /><span><b>That did not save</b><small>kept on this phone{n && n.code && <>{' · tell Kevin · '}<span class="mono">{n.code}</span></>}</small></span></p>
        ) : <TopNotice waitingWord="not sent yet" />}
      </div>
      {p.short != null ? <Short {...p} n={p.short} /> : (
        <div class="fl-foot">
          {was && (missing > 0 ? <span role="status" class="fl-was short">Short · <span class="mono">{missing}</span> missing</span>
            : <span role="status" class="fl-was"><Icon name="check" size={18} stroke={2.8} />Packed</span>)}
          <div class="fl-fig">
            <span class="fl-q"><b class={cx('mono', String(big).length > 3 && 'long')}>{big}</b><span>{missing > 0 ? <>of <span class="mono">{l.qty}</span></> : unitsOf(l.qty, l.unit)}</span></span>
            {hasPhoto && a && <span role="img" aria-label={`Aisle ${a.letter}, ${a.name}`} class="fl-aisle" style={{ background: AISLE[aisleKey(a.name)].soft, color: AISLE[aisleKey(a.name)].ink }}><b class="mono">{a.letter}</b><span>{a.name}</span></span>}
          </div>
          <h1>{l.name}</h1>
          <span class="fl-for">{`${customerFace(o, b).name} · `}<span class="mono">{orderNo(o.id)}</span>{whereOf(o, b).pickup ? ' · they collect' : ' · we deliver'}</span>
          {!was && came != null && <span class="fl-few"><Icon name="came-in" size={16} stroke={2.2} />{`${came} of ${l.qty} came`}</span>}
          {!was && gone.length > 0 && <span class="fl-gone">{gone.map((x) => shortName(x.name)).join(', ')} dropped · nothing to pack</span>}
          <div class="fl-dock">
            {was ? <>
              {was.change && <button type="button" class="fl-btn glass" onClick={p.onShort}>Change</button>}
              <button type="button" class="fl-btn white" onClick={p.onCarry}>Carry on<Icon name="chevron-right" size={20} stroke={2.6} /></button>
            </> : p.kept ? <button type="button" class="fl-btn off" aria-disabled="true">Packed · finishes when signal is back</button>
              : came != null && !failed ? <button type="button" class="fl-btn amber" onClick={p.onShort}><Icon name="minus" size={20} stroke={2.6} /><span>Pack short · <span class="mono">{came}</span> of <span class="mono">{l.qty}</span>{` ${unitsOf(l.qty, l.unit)}`}</span></button>
                : <>
                  <button type="button" class="fl-btn glass" disabled={p.busy === 'sending'} onClick={p.onShort}>Short</button>
                  {failed && p.retry ? <button type="button" class="fl-btn red" onClick={p.retry}><Icon name="retry" size={22} stroke={2.4} />Try again</button> : <PackedButton {...p} />}
                </>}
          </div>
        </div>
      )}
    </main>
  );
}
