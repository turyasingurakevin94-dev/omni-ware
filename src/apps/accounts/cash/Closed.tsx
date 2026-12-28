/*
 * A closed day. Right after the close (Cash p3): what was counted, the sums on a tap, and the picture of who owes for
 * Sales. From the days strip (`again`): the same day locked, with the one slide that opens it again.
 */
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { owers } from '../../../core/accounts/owed.ts';
import { ACCOUNTS, ACCOUNT_WORD, type AccountsBooks } from '../../../core/accounts/types.ts';
import { firstWord } from '../../../core/names.ts';
import { dayLabel, dayOf } from '../../../core/time.ts';
import type { Day } from '../../../core/types.ts';
import { FaceStack } from '../../../ui/Avatar.tsx';
import { useDockHeight } from '../../../ui/Dock.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { fig } from '../../../ui/Money.tsx';
import { Notice } from '../../../ui/Notice.tsx';
import { Slide } from '../../../ui/Slide.tsx';
import { cx } from '../../../ui/util.tsx';
import { GapChip } from '../parts/count.tsx';
import { ACCOUNT_ICON, Mark, Tile, Told } from '../parts/glyph.tsx';
import { Loading } from '../shell/Gate.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, now, online, retry, slideNow, waitingFor } from '../shell/store.ts';
import { ClosedCard, DayHero, hint, ownerName, Pill, SayCard, whyNot } from './parts.tsx';
import { byMoney, oweLine, owePicture, oweText } from './picture.ts';
import { closedDay, pad, proof, type ClosedDay } from './rules.ts';
import './closed.css';

/** The days whose picture has gone, while the app is open. */
const sentOn = signal<Record<Day, boolean>>({});

export function Closed(p: { params: Params }): JSX.Element {
  const b = books.value;
  if (!b) return <Loading />;
  const day = p.params.day ? String(p.params.day) : dayOf(now.value), c = closedDay(b, day);
  if (p.params.again) return <Again b={b} day={day} c={c} />;
  if (c) return <Done b={b} c={c} />;
  // Only a closed day has a picture.
  return (
    <main class="ow-a-cash">
      <DayHero b={b} day={day} chip={<span class="ax-chip warn"><Mark name="clock" size={13} />Not closed</span>} />
      <div class="ow-a-cash-body"><SayCard icon="camera" tone="plain" title="No picture yet" sub="Not closed" act={<Pill on={() => nav.replace('cash/close', { day })}>Count</Pill>} /></div>
    </main>
  );
}

function Sums(p: { b: AccountsBooks; c: ClosedDay }): JSX.Element {
  const [open, setOpen] = useState(false), s = proof(p.b, p.c);
  return (
    <section class="ow-a-cash-card ow-a-cash-sums">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}><b>The sums</b><span class="mono">{fig(s.opening)} → {fig(p.c.total)}</span><Mark name={open ? 'chevron-down' : 'chevron-right'} size={16} /></button>
      {open && (
        <table>
          <thead><tr><td />{ACCOUNTS.map((a) => <th key={a} scope="col"><span><Mark name={ACCOUNT_ICON[a]} size={14} />{ACCOUNT_WORD[a]}</span></th>)}</tr></thead>
          <tbody>{s.rows.map((r, i) => <tr key={r.word}><th scope="row">{r.word}</th>{ACCOUNTS.map((a) => <td key={a} class={cx('mono', r.v[a] === 0 ? 'none' : r.word === 'In' || r.word === 'Other in' ? 'in' : (r.word === 'Short' || r.word === 'Over') && 'gap')}>{r.v[a] === 0 ? '–' : fig(r.v[a], false, i > 0)}</td>)}</tr>)}</tbody>
          <tfoot><tr><th scope="row">Counted</th>{ACCOUNTS.map((a) => <td key={a} class="mono">{fig(p.c.counted[a])}</td>)}</tr></tfoot>
        </table>
      )}
    </section>
  );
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

function Done(p: { b: AccountsBooks; c: ClosedDay }): JSX.Element {
  const { b, c } = p, pic = usePicture(b, c.day), foot = useRef<HTMLDivElement>(null);
  useDockHeight(foot, true);
  const sales = b.members.filter((m) => m.role === 'sales'), names = sales.slice(0, 3).map((m) => firstWord(m.name)).join(', '), most = Math.max(1, ...pic.ws.map((w) => w.owes)), off = !online.value;
  return (
    <main class="ow-a-cash docked">
      <header class="ow-a-cash-hero ow-a-cash-done">
        <div class="ow-a-cash-strip">
          <span aria-hidden="true" class="ow-a-cash-badge"><Icon name="check" size={28} stroke={2.8} /></span>
          <span class="ow-a-cash-say"><h1>Closed</h1><small class="mono">{dayLabel(c.day)} · {pad(c.at)}</small></span>
          <button type="button" class="ow-a-cash-round" aria-label="Close" onClick={nav.back}><Icon name="close" size={20} stroke={2} /></button>
        </div>
        <span class="ow-a-cash-total"><small>Counted</small><b class="mono"><i>UGX</i>{fig(c.total)}</b></span>
        <Told who={ownerName(b)} words="in the log" eye navy done />
      </header>
      <div class="ow-a-cash-body">
        <section class="ow-a-cash-card ow-a-cash-accts">
          {ACCOUNTS.map((a) => <div key={a}><Tile what={ACCOUNT_ICON[a]} /><span><small>{ACCOUNT_WORD[a]}</small><b class="mono">{fig(c.counted[a])}</b></span><GapChip gap={c.gap[a]} /></div>)}
        </section>
        <Sums b={b} c={c} />
        <section class="ow-a-cash-card ow-a-cash-pics">
          {sales.length > 0 && <FaceStack faces={sales} size={28} ground="#FFFFFF" />}
          <span class="ow-a-cash-say"><b>{names || 'Sales'}</b><small class="mono">{pic.line}</small></span>
          {pic.sent ? <span class="ax-chip good"><Mark name="check" size={13} />Sent</span> : pic.drawing ? <span class="ow-spin" aria-label="Drawing" />
            : <span aria-hidden="true" class="ow-a-cash-thumb"><i />{byMoney(pic.ws).slice(0, 5).map((w) => <b key={w.c.id} style={{ width: `${Math.max(3, Math.round((w.owes / most) * 38))}px` }} />)}</span>}
        </section>
      </div>
      <div ref={foot} class="ow-dockwrap">
        {off && !pic.sent ? <Notice kind="offline" under><b>Not sent yet</b> · Kept on this phone</Notice> : pic.failed && <Notice kind="failed" under><b>Not sent</b> · WhatsApp did not open</Notice>}
        <div class="ow-dock tight">
          {pic.sent ? <button type="button" class="ow-a-cash-white" onClick={nav.home}>Back to Today</button>
            : off ? <button type="button" class="ow-a-cash-white off" disabled><Mark name="offline" size={18} />Waiting for signal</button>
              : pic.drawing ? <button type="button" class="ow-a-cash-white off" disabled><Mark name="whatsapp" size={18} />Drawing the picture</button>
                : pic.busy ? <button type="button" class="ow-a-cash-white busy" disabled><span class="ow-spin" />Sending</button>
                  : <button type="button" class="ow-a-cash-white" onClick={() => { void pic.send(); }}><Mark name={pic.failed ? 'retry' : 'whatsapp'} size={18} />{pic.failed ? 'Try again' : 'Send who owes'}</button>}
        </div>
      </div>
    </main>
  );
}

/** The day locked, and the slide that opens it again. Then it reads Not closed, on its count. */
function Again(p: { b: AccountsBooks; day: Day; c: ClosedDay | null }): JSX.Element {
  const { b, day, c } = p, foot = useRef<HTMLDivElement>(null), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  useDockHeight(foot, true);
  useEffect(() => { if (!c) nav.replace('cash/close', { day }); }, [!c]);
  const kept = waitingFor('openDay', (a) => a[0] === day), waits = !!kept && kept.state !== 'refused', failed = error || (kept && kept.state === 'refused' ? kept.reason : null);
  const open = async () => {
    setBusy(true); setError(null);
    try { if (kept) await retry(kept.id); else await slideNow('open:' + day, 'openDay', day); } catch (e) { setError(whyNot(e, 'No answer · nothing changed')); } finally { setBusy(false); }
  };
  if (!c) return <Loading />;
  return (
    <main class="ow-a-cash docked">
      <DayHero b={b} day={day} chip={<span class="ax-chip good"><Mark name="check" size={13} />Closed</span>} />
      <div class="ow-a-cash-body">
        <ClosedCard c={c} on={() => { nav.tab('cash'); nav.replace('cash', { day }); }} />
        <section class="ow-a-cash-card ow-a-cash-ticks">
          {ACCOUNTS.map((a) => <div key={a}><Tile what={ACCOUNT_ICON[a]} size={32} /><b>{ACCOUNT_WORD[a]}</b><span class="mono">{fig(c.counted[a])}</span>{c.gap[a] ? <GapChip gap={c.gap[a]} /> : <Mark name="check" size={16} stroke={2.6} />}</div>)}
        </section>
      </div>
      <div ref={foot} class="ow-dockwrap">
        {waits && kept ? <Notice kind="offline" under><b>Not sent yet</b> · Kept on this phone · <span class="mono">{pad(kept.at)}</span></Notice> : failed && <Notice kind="failed" under><b>Not opened</b> · {failed}</Notice>}
        <div class="ow-dock tight">
          <Slide label={failed ? 'Try again' : `Open ${dayLabel(day)} again`} onCommit={open} onHint={hint} state={busy ? 'sending' : 'ready'} sendWord="Sending" lock={waits ? { icon: 'offline', label: 'Waiting for signal' } : undefined} />
        </div>
      </div>
    </main>
  );
}
