/*
 * Team & rules' shared rows (team_parts.py number, team, face, switch, pick, inp, goes).
 *
 *   <NumberRow icon="percent" name="Shop’s markup" value="25%" by={ruth} on={…} />     by: who set it last
 *   <PickNumber icon="tag" name="Prices a day" now="6" next="8" opts={…} onPick={…}>the bell line</PickNumber>   opened in its place
 *   <TeamCard word="Sales" people={…} />
 *   <Switch label="Void" on busy onChange={…} />
 *   <Goes goes={['Its price']} stays={['Past orders keep its name']} />               the two halves of every permanent thing
 *   <Field icon="person" label="Name" value={…} onInput={…} />
 */
import type { ComponentChildren, JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { Person } from '../../../core/owner/types.ts';
import { cx } from '../../../ui/util.tsx';
import { nav } from '../shell/nav.ts';
import { Card, WasNow } from './bits.tsx';
import { Face, Mark, Tile, type MarkName } from './glyph.tsx';
import './rule.css';

/** `by` null: nobody has, or the log does not say; the face is left out. */
export function NumberRow(p: { icon: MarkName; name: string; value: string; by: Person | null; on: () => void }): JSX.Element {
  return <button type="button" class="own-number" aria-label={`${p.name}, ${p.value}${p.by ? `, set by ${p.by.first}` : ''}`} onClick={p.on}><Tile icon={p.icon} size={34} /><b>{p.name}</b><span class="mono">{p.value}</span>{p.by ? <Face who={p.by} size={24} /> : <i />}<Mark name="chev" size={15} /></button>;
}
export function PickNumber<T extends string | number>(p: { icon: MarkName; name: string; now: string; next?: string | null; opts: { id: T; word: string }[]; on: T; off?: boolean; onPick: (id: T) => void; children?: ComponentChildren }): JSX.Element {
  return (
    <Card class="own-pick">
      <div><Tile icon={p.icon} size={34} /><b>{p.name}</b>{p.next ? <WasNow was={p.now} now={p.next} size={16} /> : <span class="mono">{p.now}</span>}</div>
      <div role="radiogroup" aria-label={p.name}>{p.opts.map((o) => <button type="button" class="mono" key={o.id} role="radio" aria-checked={o.id === p.on} disabled={p.off} onClick={() => p.onPick(o.id)}>{o.word}</button>)}</div>
      {p.children}
    </Card>
  );
}
/** More than a row of faces wraps, six a row; past two rows the rest wait behind "+10", so the numbers stay near. */
const ROW = 6, FACES = 2 * ROW;
export function TeamCard(p: { word: string; people: Person[] }): JSX.Element {
  const [all, setAll] = useState(false), many = p.people.length > ROW, shown = all || p.people.length <= FACES ? p.people : p.people.slice(0, FACES - 1), rest = p.people.length - shown.length;
  return <div class={cx('own-team', many && 'many')} style={{ flex: `${p.people.length} 1 0` }}><span>{p.word}</span><div>{shown.map((x) => <button type="button" key={x.id} class={x.off ? 'off' : undefined} aria-label={x.off ? `${x.name}, off today` : x.name} onClick={() => nav.push('team/person', { id: x.id })}><Face who={x} size={40} /><b>{x.first}</b></button>)}{rest > 0 && <button type="button" class="rest" aria-label={`${rest} more in ${p.word}`} onClick={() => setAll(true)}><i class="mono">{`+${rest}`}</i><b>More</b></button>}</div></div>;
}
export function Switch(p: { label: string; on: boolean; off?: boolean; busy?: boolean; onChange: (on: boolean) => void }): JSX.Element {
  return <button type="button" class="own-switch" role="switch" aria-checked={p.on} aria-label={p.label} aria-busy={p.busy || undefined} disabled={p.off || p.busy} onClick={() => p.onChange(!p.on)}><span><i>{p.busy && <Mark name="spin" size={14} stroke={2.6} />}</i></span></button>;
}
export function Goes(p: { goes: string[]; stays: string[] }): JSX.Element {
  return <div class="own-goes"><div><span><Mark name="minus" size={13} stroke={2.8} />Goes</span>{p.goes.map((x) => <b key={x}>{x}</b>)}</div><div><span><Mark name="check" size={13} stroke={2.8} />Stays</span>{p.stays.map((x) => <b key={x}>{x}</b>)}</div></div>;
}
export function Field(p: { icon: MarkName; label: string; value: string; type?: 'text' | 'tel'; inputMode?: 'text' | 'tel' | 'numeric'; bad?: boolean; onInput: (v: string) => void; children?: ComponentChildren }): JSX.Element {
  return <label class={cx('own-field', p.bad && 'bad')}><Mark name={p.icon} size={20} /><span><small>{p.label}</small><input type={p.type || 'text'} inputMode={p.inputMode} class={p.inputMode && p.inputMode !== 'text' ? 'mono' : undefined} value={p.value} onInput={(e) => p.onInput((e.target as HTMLInputElement).value)} /></span>{p.children}</label>;
}
