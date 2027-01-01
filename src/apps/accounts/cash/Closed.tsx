/*
 * A closed day (Cash p3, p4's own): one page, however it is reached. Params: `just`, right after the close (the big
 * total and the X); `again`, she came to open it, so the slide is out already.
 * The middle is canvas "Accounts app: a closed day, three looks", 2 · Three tiles (Kevin, 1 Jan 2027: "build two").
 */
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { gapWord } from '../../../core/accounts/count.ts';
import { owers } from '../../../core/accounts/owed.ts';
import { ACCOUNTS, ACCOUNT_WORD, type Account, type AccountsBooks } from '../../../core/accounts/types.ts';
import { firstWord } from '../../../core/names.ts';
import { dayLabel, dayOf } from '../../../core/time.ts';
import type { Day } from '../../../core/types.ts';
import { Avatar, FaceStack } from '../../../ui/Avatar.tsx';
import { useDockHeight } from '../../../ui/Dock.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { Slide } from '../../../ui/Slide.tsx';
import { cx } from '../../../ui/util.tsx';
import { ACCOUNT_ICON, Mark, Tile, Told } from '../parts/glyph.tsx';
import { Loading } from '../shell/Gate.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, now, online, retry, slideNow, waitingFor } from '../shell/store.ts';
import { closedWord, DayHero, hint, ownerName, whyNot } from './parts.tsx';
import { byMoney, oweLine, owePicture, oweText } from './picture.ts';
import { Say } from '../parts/say.tsx';
import { pad } from '../parts/when.ts';
import { closedDay, outAtCount, proof, type ClosedDay } from './rules.ts';
import './closed.css';

/** The days whose picture has gone, while the app is open. */
const sentOn = signal<Record<Day, boolean>>({});

export function Closed(p: { params: Params }): JSX.Element {
  const b = books.value;
  if (!b) return <Loading />;
  const today = dayOf(now.value), day = p.params.day ? String(p.params.day) : today, c = closedDay(b, day);
  if (!c) return <ToCount day={day} />;
  return day === today ? <Today key={day} b={b} c={c} just={!!p.params.just} again={!!p.params.again} /> : <Shut key={day} b={b} c={c} pic={null} />;
}
/** Not closed (or opened again just now): its count. */
function ToCount(p: { day: Day }): JSX.Element {
  useEffect(() => { nav.replace('cash/close', { day: p.day }); }, []);
  return <Loading />;
}

/** What came in and went out of each account, down to what was counted. */
function Sums(p: { b: AccountsBooks; c: ClosedDay }): JSX.Element {
  const s = proof(p.b, p.c), box = useRef<HTMLElement>(null);
  useEffect(() => { if (box.current) box.current.scrollIntoView({ block: 'nearest' }); }, []);
  return (
    <section ref={box} class="ow-a-cash-card ow-a-cash-sums" aria-label="The sums">
      <table>
        <thead><tr><td />{ACCOUNTS.map((a) => <th key={a} scope="col"><span><Mark name={ACCOUNT_ICON[a]} size={14} />{ACCOUNT_WORD[a]}</span></th>)}</tr></thead>
        <tbody>{s.rows.map((r, i) => <tr key={r.word}><th scope="row">{r.word}</th>{ACCOUNTS.map((a) => <td key={a} class={cx('mono', r.v[a] === 0 ? 'none' : r.word === 'In' || r.word === 'Other in' ? 'in' : (r.word === 'Short' || r.word === 'Over') && 'gap')}>{r.v[a] === 0 ? '–' : fig(r.v[a], false, i > 0)}</td>)}</tr>)}</tbody>
        <tfoot><tr><th scope="row">Counted</th>{ACCOUNTS.map((a) => <td key={a} class="mono">{fig(p.c.counted[a])}</td>)}</tr></tfoot>
      </table>
    </section>
  );
}

/** One account's count; the three are one size, by the longest (`most`). "Agrees" is said once, over them; only one that is apart says so here. */
function Counted(p: { a: Account; v: number; gap: number; most: number }): JSX.Element {
  return <div class={cx('ow-a-cash-tile', p.a, p.gap !== 0 && 'apart')}><i aria-hidden="true"><Mark name={ACCOUNT_ICON[p.a]} size={20} /></i><small>{ACCOUNT_WORD[p.a]}</small><b class={cx('mono', p.v === 0 && 'none', p.most > 9 ? 'xs' : p.most > 8 && 's')}>{fig(p.v)}</b>{p.gap !== 0 && <em>{gapWord(p.gap)}</em>}</div>;
}

type Nav2 = Navigator & { canShare?: (d: { files: File[] }) => boolean; share?: (d: { files?: File[]; text?: string; title?: string }) => Promise<void> };

/** Who gets it, what it says, and how it went. The picture is drawn before the tap, so WhatsApp opens inside it. */
function usePicture(b: AccountsBooks, day: Day) {
  const ws = owers(b, now.value), [file, setFile] = useState<File | null>(null), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  const line = oweLine(ws), at = now.value;
  useEffect(() => {
    let gone = false;
    owePicture(b.shop.name, ws, b.settings.holdDays, at).then((x) => { if (!gone) setFile(new File([x], `Who-owes-${day}.png`, { type: 'image/png' })); }).catch(() => { if (!gone) setFailed(true); });
    return () => { gone = true; };
  }, [line, day]);
  const send = async () => {
    const nv = navigator as Nav2, text = oweText(b.shop.name, ws, at);
    setFailed(false);
    if (nv.share) {
      const files = file && nv.canShare && nv.canShare({ files: [file] }) ? [file] : null;
      setBusy(true);
      try { await nv.share(files ? { files, title: 'Who owes', text: line } : { title: 'Who owes', text }); sentOn.value = { ...sentOn.peek(), [day]: true }; }
      catch (e) { if ((e as Error).name !== 'AbortError') setFailed(true); /* closed without sending: the button stays */ } finally { setBusy(false); }
      return;
    }
    if (window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')) sentOn.value = { ...sentOn.peek(), [day]: true };
    else setFailed(true);
  };
  return { ws, line, drawing: !file && !failed, busy, failed, sent: !!sentOn.value[day], send };
}

type Pic = ReturnType<typeof usePicture>;
const Today = (p: { b: AccountsBooks; c: ClosedDay; just: boolean; again: boolean }): JSX.Element => <Shut {...p} pic={usePicture(p.b, p.c.day)} />;

/**
 * One closed day, however it was reached (ACC-012): what was counted, the cash that was out with the Buyer, the sums.
 * Today's sends who owes, and "Open again" puts the slide in the button's place; an earlier day has the slide alone.
 */
function Shut(p: { b: AccountsBooks; c: ClosedDay; pic: Pic | null; just?: boolean; again?: boolean }): JSX.Element {
  const { b, c, pic } = p, foot = useRef<HTMLDivElement>(null), [asked, setAsked] = useState(!!p.again), [sums, setSums] = useState(false);
  useDockHeight(foot, true);
  const kept = waitingFor('openDay', (a) => a[0] === c.day), opening = asked || !!kept;
  const sales = b.members.filter((m) => m.role === 'sales'), names = sales.slice(0, 3).map((m) => firstWord(m.name)).join(', ');
  const out = outAtCount(b, c.day);
  return (
    <main class="ow-a-cash docked">
      {p.just ? (
        <header class="ow-a-cash-hero ow-a-cash-done">
          <div class="ow-a-cash-strip">
            <span aria-hidden="true" class="ow-a-cash-badge"><Icon name="check" size={28} stroke={2.8} /></span>
            <span class="ow-a-cash-say"><h1>Closed</h1><small class="mono">{dayLabel(c.day)} · {pad(c.at)}</small></span>
            <button type="button" class="ow-a-cash-round" aria-label="Close" onClick={nav.back}><Icon name="close" size={20} stroke={2} /></button>
          </div>
          <span class="ow-a-cash-total"><small>Counted</small><b class="mono"><i>UGX</i>{fig(c.total)}</b></span>
          <Told who={ownerName(b)} words="in the log" eye navy done />
        </header>
      ) : <DayHero b={b} day={c.day} chip={<span class="ax-chip good"><Mark name="check" size={13} />Closed <span class="mono">{pad(c.at)}</span></span>} />}
      <div class="ow-a-cash-body">
        {!p.just && (
          <div class="ow-a-cash-head"><small>Counted</small><span class={cx('ax-chip', c.apart > 0 ? 'warn' : 'good')}><Mark name={c.apart > 0 ? 'scale' : 'check'} size={13} />{closedWord(c)}</span><b class="mono"><i>UGX</i>{fig(c.total)}</b></div>
        )}
        <div class="ow-a-cash-tiles">{ACCOUNTS.map((a) => <Counted key={a} a={a} v={c.counted[a]} gap={c.gap[a]} most={Math.max(...ACCOUNTS.map((x) => fig(c.counted[x]).length))} />)}</div>
        {out.map((x) => <div key={x.word} class="ow-a-cash-out">{x.m ? <Avatar initials={x.m.initials} tint={x.m.tint} size={40} font={14} /> : <Tile what="person" tone="warn" />}<span><b>{x.word}</b><small>not counted</small></span><b class="mono">{fig(x.given)}</b></div>)}
        {/* Line-up G6-4, G6-3: the button always says what it does; a finished day's main action is Back, never the undo. */}
        <div class="ow-a-cash-card ow-a-cash-acts">
          <button type="button" onClick={() => { nav.tab('cash'); nav.replace('cash', { day: c.day }); }}><Mark name="book" size={22} />Cash book</button>
          <button type="button" aria-expanded={sums} onClick={() => setSums(!sums)}><Mark name="sums" size={22} />The sums</button>
          {!kept && <button type="button" aria-expanded={asked} onClick={() => setAsked(!asked)}><Mark name={asked ? 'lock' : 'unlock'} size={22} />{asked ? 'Keep closed' : 'Open again'}</button>}
        </div>
        {sums && <Sums b={b} c={c} />}
        {pic && (
          <section class="ow-a-cash-card ow-a-cash-pics">
            {sales.length > 0 && <FaceStack faces={sales} size={32} ground="#FFFFFF" />}
            <span class="ow-a-cash-say"><b>{names || 'Sales'}</b><small class="mono">{pic.line}</small></span>
            <Thumb pic={pic} />
          </section>
        )}
      </div>
      <div ref={foot} class="ow-dockwrap"><div class="ow-dock tight">{opening ? <OpenAgain day={c.day} /> : pic ? <SendDock pic={pic} /> : <button type="button" class="ow-a-cash-white" onClick={nav.home}>Back to Today</button>}</div></div>
    </main>
  );
}

function Thumb(p: { pic: Pic }): JSX.Element {
  const { pic } = p, most = Math.max(1, ...pic.ws.map((w) => w.owes));
  if (pic.sent) return <span class="ax-chip good"><Mark name="check" size={13} />Sent</span>;
  if (pic.drawing) return <span class="ow-spin" aria-label="Drawing" />;
  return <span aria-hidden="true" class="ow-a-cash-thumb"><i />{byMoney(pic.ws).slice(0, 5).map((w) => <b key={w.c.id} style={{ width: `${Math.max(3, Math.round((w.owes / most) * 38))}px` }} />)}</span>;
}

function SendDock(p: { pic: Pic }): JSX.Element {
  const { pic } = p, off = !online.value;
  return (
    <>
      {off && !pic.sent && pic.ws.length > 0 ? <Say title="Not sent yet" sub="Kept on this phone" /> : pic.failed && <Say bad title="Not sent" sub="WhatsApp did not open" />}
      {pic.sent || !pic.ws.length ? <button type="button" class="ow-a-cash-white" onClick={nav.home}>Back to Today</button>
        : off ? <button type="button" class="ow-a-cash-white off" disabled><Mark name="offline" size={18} />Waiting for signal</button>
          : pic.drawing ? <button type="button" class="ow-a-cash-white off" disabled><Mark name="whatsapp" size={18} />Drawing the picture</button>
            : pic.busy ? <button type="button" class="ow-a-cash-white busy" disabled><span class="ow-spin" />Sending</button>
              : <button type="button" class="ow-a-cash-white" onClick={() => { void pic.send(); }}><Mark name={pic.failed ? 'retry' : 'whatsapp'} size={18} />{pic.failed ? 'Try again' : 'Send who owes'}</button>}
    </>
  );
}

/** The one slide that opens the day again. Then it reads Not closed, on its count. */
function OpenAgain(p: { day: Day }): JSX.Element {
  const { day } = p, [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const kept = waitingFor('openDay', (a) => a[0] === day), waits = !!kept && kept.state !== 'refused', failed = error || (kept && kept.state === 'refused' ? kept.reason : null);
  const open = async () => {
    setBusy(true); setError(null);
    try { if (kept) await retry(kept.id); else await slideNow('open:' + day, 'openDay', day); } catch (e) { setError(whyNot(e, 'No answer · nothing changed')); } finally { setBusy(false); }
  };
  return (
    <>
      {waits && kept ? <Say title="Not sent yet" sub="Kept on this phone" at={pad(kept.at)} /> : failed && <Say bad title="Not opened" sub={failed} />}
      <Slide label={failed ? 'Try again' : `Open ${dayLabel(day)} again`} onCommit={open} onHint={hint} state={busy ? 'sending' : 'ready'} sendWord="Sending" lock={waits ? { icon: 'offline', label: 'Waiting for signal' } : undefined} />
    </>
  );
}
