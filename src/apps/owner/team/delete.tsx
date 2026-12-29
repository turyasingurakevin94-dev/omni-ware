/*
 * Delete for good (Team 8): find it, see what goes and what stays, slide. What stands in the way is said before the slide.
 * There is no Undo, and it is never kept to send later: with no signal the slide says "Needs signal".
 */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { isDataError } from '../../../core/datasource.ts';
import { firstWord, initials } from '../../../core/names.ts';
import { personOf } from '../../../core/owner/rules.ts';
import type { DeleteCheck, DeleteKind, OwnerBooks } from '../../../core/owner/types.ts';
import { useDockHeight } from '../../../ui/Dock.tsx';
import { Slide, type LockIcon } from '../../../ui/Slide.tsx';
import { toast } from '../../../ui/toast.tsx';
import { Card, CallPill, Pill, Rows, Round, Segment, Wide } from '../parts/bits.tsx';
import { Face, Mark, Tile, type MarkName } from '../parts/glyph.tsx';
import { Field, Goes } from '../parts/rule.tsx';
import { Band, Empty, Tell } from '../parts/say.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, deleteCheck, deleteForGood, online, session } from '../shell/store.ts';
import { Ok, why } from './bits.tsx';
import { KIND_WORD, refusal, search, thingsOf, type Thing } from './rules.ts';

const ICON: Record<DeleteKind, MarkName> = { product: 'box', customer: 'person', supplier: 'shop' };
const KINDS: DeleteKind[] = ['product', 'customer', 'supplier'];
const isKind = (k: unknown): k is DeleteKind => KINDS.includes(k as DeleteKind);

function Pick(p: { b: OwnerBooks; kind: DeleteKind; q: string; onKind: (k: DeleteKind) => void; onQ: (q: string) => void; onPick: (x: Thing) => void }): JSX.Element {
  const found = search(thingsOf(p.b, p.kind), p.q), typed = p.q.trim().length > 1;
  return (
    <>
      <Segment label="What" items={KINDS.map((id) => ({ id, word: KIND_WORD[id] }))} on={p.kind} onPick={p.onKind} />
      <Field icon="search" label={`${KIND_WORD[p.kind]}’s name`} value={p.q} onInput={p.onQ} />
      {found.length > 0 ? <Rows class="found">{found.map((x) => <button type="button" key={x.id} onClick={() => p.onPick(x)}><Tile icon={ICON[p.kind]} size={34} /><span><b>{x.name}</b>{x.sub && <small>{x.sub}</small>}</span><Mark name="chev" size={16} /></button>)}</Rows>
        : typed ? <Empty icon="search" title="Not found" sub={p.q.trim()} /> : <Empty icon="search" title="Pick one to delete" sub="item, customer or supplier" />}
    </>
  );
}

export function DeleteForGood(p: { params: Params }): JSX.Element | null {
  const b = books.value, given = isKind(p.params.kind) ? p.params.kind : null;
  const [kind, setKind] = useState<DeleteKind>(given || 'product'), [q, setQ] = useState(''), [gone, setGone] = useState<DeleteCheck | null>(null);
  const [one, setOne] = useState<Thing | null>(() => (b && given && thingsOf(b, given).find((x) => x.id === p.params.id)) || null);
  if (!b) return null;
  const seen = (c: DeleteCheck) => c.sees.map((s) => personOf(b, s.id)?.first || firstWord(s.name));
  const close = () => { if (one && !given && !gone) setOne(null); else nav.back(); };
  return (
    <main class={one ? 'ow-u-team-delete one' : 'ow-u-team-delete'}>
      <div class="sheet">
        <span aria-hidden="true" class="grab" />
        <header class="ow-u-team-title"><h1>Delete for good</h1><Round icon="close" label={one && !given && !gone ? 'Back to the list' : 'Close'} onClick={close} /></header>
        {gone ? <><Ok icon="check" title={`${gone.name} deleted`}><Tell tells={{ who: seen(gone), words: 'Not on the list', how: 'eye' }} done two /></Ok><footer><Wide onClick={() => nav.back()}>Done</Wide></footer></>
          : one ? <One key={one.id} b={b} kind={kind} one={one} seen={seen} onGone={setGone} />
          : <Pick b={b} kind={kind} q={q} onKind={setKind} onQ={setQ} onPick={setOne} />}
      </div>
    </main>
  );
}

function One(p: { b: OwnerBooks; kind: DeleteKind; one: Thing; seen: (c: DeleteCheck) => string[]; onGone: (c: DeleteCheck) => void }): JSX.Element {
  const { b, kind, one } = p, [c, setC] = useState<DeleteCheck | null>(null), [bad, setBad] = useState(''), [failed, setFailed] = useState(''), [busy, setBusy] = useState(false), dock = useRef<HTMLDivElement>(null), on = online.value;
  const look = () => { setBad(''); deleteCheck(kind, one.id).then(setC).catch((e) => { if (!(isDataError(e) && e.kind === 'offline')) setBad(why(e)); }); };
  // Looked at when it opens, and when signal is back.
  useEffect(() => { if (on && !c) look(); }, [on]);
  useDockHeight(dock, true);
  const no = c && refusal(b, c), name = c ? c.name : one.name, mine = session.value?.role === 'owner';
  const lock = ((): { icon: LockIcon; label: string } | undefined => {
    if (!on) return { icon: 'offline', label: 'Needs signal' };
    if (no) return { icon: 'lock', label: no.lock };
    if (!mine) return { icon: 'lock', label: 'Only the owner deletes' };
    return c ? undefined : bad ? { icon: 'lock', label: 'Not looked at yet' } : { icon: 'hourglass', label: 'Looking' };
  })();
  const go = async () => {
    if (!c || busy) return;
    setBusy(true); setFailed('');
    try { await deleteForGood(kind, one.id, c.name); p.onGone(c); } catch (e) {
      setBusy(false); setFailed(why(e));
      // Something may have come to stand in the way since: look again, so the slide says it.
      if (online.value) look();
    }
  };
  return (
    <>
      <div class="named">{kind === 'product' ? <Tile icon="box" size={52} /> : <span class={no ? 'own-tile warn' : 'own-tile'} aria-hidden="true">{initials(name)}</span>}<span><small>{KIND_WORD[kind]}{kind !== 'product' && one.sub ? ` · ${one.sub}` : ''}</small><b>{name}</b></span></div>
      {no ? <Card class="stops">{no.bad.map((x) => <p key={x.words}><b>{x.words}</b>{x.sub && <span class={/^\d/.test(x.sub) ? 'mono' : 'words'}>{x.sub}</span>}</p>)}</Card>
        : c && <><Goes goes={c.goes} stays={c.stays.length ? c.stays : ['Everything else']} />{c.checks.length > 0 && <Card class="checks">{c.checks.map((x, i) => <div key={x.words}><Tile icon={i === 0 && kind === 'product' ? 'aisle' : i === 0 ? 'cash' : 'bill'} tone="good" size={38} /><span><b>{x.words}</b>{x.sub && <small>{x.sub}</small>}</span><Mark name="check" size={20} stroke={2.8} /></div>)}</Card>}</>}
      {bad && <Band tone="bad" title="Couldn’t look" sub={bad}><Pill tone="navy" onClick={look}>Try again</Pill></Band>}
      {failed && <Band tone="bad" title="Not deleted" sub={failed} />}
      <div ref={dock} class="own-dock">
        {no && no.call ? <div class="collect"><Face who={no.call} size={36} ring="navy" /><b>{no.does}</b><CallPill who={no.call} /></div>
          : lock || failed ? <div class="collect"><b class="n">{name}</b><small>{KIND_WORD[kind]}</small></div>
          : <div class="ever"><Mark name="lock" size={16} />Can’t be put back</div>}
        {c && !no && !lock && <Tell tells={{ who: p.seen(c), words: 'Not on the list', how: 'eye' }} onNavy />}
        <Slide label={failed ? 'Try again' : `Delete ${name}`} lock={busy ? undefined : lock} state={busy ? 'sending' : 'ready'} sendWord="Deleting" onCommit={go} onHint={() => toast.show('Slide the red button across', { kind: 'warn' })} />
      </div>
    </>
  );
}
