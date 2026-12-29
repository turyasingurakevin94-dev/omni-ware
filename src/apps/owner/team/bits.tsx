/*
 * Parts only Team & rules draws (team_parts.py foot_edit, inp, role, switch's note; team.py ok, saverow, ever).
 *
 *   <Own icon="coins" />                       the canvas's icons no shared set has; <OwnTile icon="coins" />
 *   <Ok icon="cloud" title="Copy saved">…</Ok>  done, in green, in the place it was done
 *   <EditLine label="Words at the foot" value={…} scope="set:receiptFooter" onSave={…} />   typed where it stands, its Save beside it
 *   <Answer scope="set:categories" />          kept or refused, while the line that said it is closed
 *   <RoleTiles on={role} onPick={…} />
 *   <CopyRow />  <CopyRow big />               Save a copy
 */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { hm } from '../../../core/owner/rules.ts';
import { HIRE_ROLES, ROLE_WORD } from '../../../core/owner/tasks.ts';
import type { HireRole } from '../../../core/owner/types.ts';
import { isDataError } from '../../../core/datasource.ts';
import type { Ms } from '../../../core/types.ts';
import { cx } from '../../../ui/util.tsx';
import { Card, Pill } from '../parts/bits.tsx';
import { Mark, Tile, type MarkName } from '../parts/glyph.tsx';
import { Band, SaidBar } from '../parts/say.tsx';
import { again, lastCopy, now, online, saidOn, saveCopy } from '../shell/store.ts';
import { copyWord } from './rules.ts';
import './team.css';
import './team2.css';

const G = {
  coins: '<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v5c0 1.7 2.7 3 6 3s6-1.3 6-3V7"/><path d="M15 11c3.3 0 6 1.3 6 3s-2.7 3-6 3-6-1.3-6-3"/><path d="M9 15v3c0 1.7 2.7 3 6 3s6-1.3 6-3v-4"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z"/><path d="M4 21a2 2 0 0 0 2 0h14"/><path d="M9 8h7"/>',
} as const;
export const Own = (p: { icon: keyof typeof G; size?: number }): JSX.Element => <svg width={p.size || 20} height={p.size || 20} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="own-ic" dangerouslySetInnerHTML={{ __html: G[p.icon] }} />;
export const why = (e: unknown): string => (isDataError(e) ? e.message : String((e as Error)?.message || e));

export const Ok = (p: { icon: MarkName; title: string; children?: ComponentChildren }): JSX.Element => <Card class="ow-u-team-ok"><div role="status"><Tile icon={p.icon} tone="good" size={38} /><span><b>{p.title}</b>{p.children}</span></div></Card>;

/** One line typed where it stands (`still`: it waits to be tapped). It keeps what was typed when it was not saved. `bad`: why it can't be saved yet. */
export function EditLine(p: { label: string; value: string; scope: string; mode?: 'text' | 'tel'; blank?: boolean; still?: boolean; bad?: (v: string) => string | null; onSave: (v: string) => void }): JSX.Element {
  const [v, setV] = useState(p.value), ref = useRef<HTMLInputElement>(null), x = saidOn(p.scope), busy = !!x && x.state === 'sending', no = !!x && x.state === 'refused';
  useEffect(() => { const el = ref.current; if (el && !p.still) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, []);
  const bad = p.bad ? p.bad(v) : null, off = bad != null || v.trim() === p.value.trim() || (!p.blank && !v.trim());
  const save = () => { if (busy || (off && !no)) return; if (no && x && v === typed.current) void again(x.key); else { typed.current = v; p.onSave(v.trim()); } };
  const typed = useRef('');
  return (
    <div class="ow-u-team-editing">
      <form class={cx('ow-u-team-edit', no && 'bad')} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <input ref={ref} aria-label={p.label} placeholder={p.label} inputMode={p.mode} maxLength={300} value={v} disabled={busy} onInput={(e) => setV((e.target as HTMLInputElement).value)} />
        <Pill tone="navy" busy={busy} off={off && !no} label={busy ? 'Saving' : undefined} onClick={save}>{busy ? null : no ? 'Try again' : 'Save'}</Pill>
      </form>
      {(no || bad) && <small role="alert">{no && x ? `Not saved · ${x.why}` : bad}</small>}
    </div>
  );
}
/** Kept on this phone, or refused with nobody typing: with its Undo, or Try again. */
export function Answer(p: { scope: string; title: string; editing?: boolean }): JSX.Element | null {
  const x = saidOn(p.scope);
  return x && (x.state === 'kept' || (x.state === 'refused' && !p.editing)) ? <SaidBar said={x} title={p.title} /> : null;
}

const ROLE_ICON: Record<HireRole, MarkName | 'book'> = { sales: 'message', store: 'box', worker: 'box', buyer: 'wallet', delivery: 'truck', manager: 'check', accounts: 'book', sourcing: 'search' };
export function RoleTiles(p: { on: HireRole | null; onPick: (r: HireRole) => void }): JSX.Element {
  const tile = (r: HireRole) => { const i = ROLE_ICON[r]; return <button type="button" key={r} role="radio" aria-checked={r === p.on} onClick={() => p.onPick(r)}>{i === 'book' ? <Own icon="book" /> : <Mark name={i} size={20} />}{ROLE_WORD[r]}</button>; };
  return <div class="ow-u-team-roles" role="radiogroup" aria-label="Role"><div>{HIRE_ROLES.slice(0, 4).map(tile)}</div><div>{HIRE_ROLES.slice(4).map(tile)}</div></div>;
}

/** Every table in one file, handed to the phone to keep. With no signal there is nothing to read it from. */
export function CopyRow(p: { big?: boolean; children?: ComponentChildren }): JSX.Element {
  const [st, setSt] = useState<'ready' | 'busy' | 'bad'>('ready'), [note, setNote] = useState(''), [at, setAt] = useState<Ms | null>(null);
  const last = lastCopy.value, word = last ? copyWord(last, now.value, hm) : null, alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const save = async () => {
    setSt('busy'); setNote('');
    try {
      const r = await saveCopy();
      if (!alive.current) return;
      if (r.missed.length) { setNote(`${r.missed.length} ${r.missed.length === 1 ? 'list is' : 'lists are'} not in it`); setSt('bad'); return; }
      if (r.saved) setAt(lastCopy.value);
      setSt('ready');
    } catch (e) { if (alive.current) { setNote(why(e)); setSt('bad'); } }
  };
  if (st === 'bad') return <Band tone="bad" title="Copy not saved" sub={word ? `The ${word} copy is safe` : note}><Pill tone="navy" onClick={() => { void save(); }}>Try again</Pill></Band>;
  const busy = st === 'busy', saved = at != null && at === last;
  return (
    <Card class={cx('ow-u-team-copy', p.big && 'big')}>
      <div>
        <Tile icon="cloud" tone={last ? 'good' : 'warn'} size={p.big ? 44 : 38} />
        <span><b>{saved ? 'Copy saved' : 'Save a copy'}</b>{busy ? <small>Saving</small> : !word ? <small class="none">No copy yet</small> : <small class="mono" role={saved ? 'status' : undefined}>{saved ? `Just now, ${word}` : `Last ${word}`}</small>}</span>
        {saved ? <Pill off icon="check">Saved</Pill> : <Pill tone={p.big ? 'navy' : 'line'} icon="came-in" busy={busy} off={!online.value} label={busy ? 'Saving' : 'Save a copy'} onClick={() => { void save(); }}>{busy ? null : 'Save'}</Pill>}
      </div>
      {p.children}
    </Card>
  );
}
