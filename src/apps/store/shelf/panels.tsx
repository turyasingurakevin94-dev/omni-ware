/*
 * What comes up over an item's photo (canvas "The Shelf, rethought", row 2): Count, Report, Need more, What moved.
 * Each asks one thing and says who decides; the page under it keeps what was typed until it is sent (Item.tsx).
 *
 *   <Panel title="How many are here?" sub="Iron sheet G28">…</Panel>
 *   <Step label="bundles of 20" unit="bundles" value={20} onChange={…} />   − a typed number +
 *   <Levels it={it} values={v} onChange={…} />                              one Step per unit you can see
 */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { firstWord, unitsOf } from '../../../core/names.ts';
import { personFace } from '../../../core/store/faces.ts';
import { inLineUnit, levelsOf } from '../../../core/store/counts.ts';
import { REASONS, reportMax, type Why } from '../../../core/store/report.ts';
import { restockUnit } from '../../../core/store/restock.ts';
import { moved, onShelf } from '../../../core/store/shelf.ts';
import type { ShelfItem, YardBooks, YardPerson } from '../../../core/store/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { cameraPhoto } from '../../../ui/camera.ts';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import { cx } from '../../../ui/util.tsx';
import { buyerName, managerName } from '../shell/who.ts';
import { Glyph } from './glyphs.tsx';
import { minus, movedWords, unitWord } from './parts.tsx';

export function Panel(p: { title: string; sub: string; children: ComponentChildren }): JSX.Element {
  return <section class="fl-short" aria-label={p.title}><div class="fl-ask"><h2>{p.title}</h2><span>{p.sub}</span></div>{p.children}</section>;
}

/** Nothing typed is a dash, never a 0: a 0 is a count ("none here"). */
export function Step(p: { label: string; unit: string; value: number | null; min?: number; max?: number; onChange: (n: number | null) => void }): JSX.Element {
  const [typed, setTyped] = useState(p.value == null ? '' : String(p.value)), lo = p.min || 0, hi = p.max ?? 1e6;
  useEffect(() => { if (p.value == null ? typed !== '' : Number(typed) !== p.value || typed === '') setTyped(p.value == null ? '' : String(p.value)); }, [p.value]);
  const set = (n: number) => p.onChange(Math.max(lo, Math.min(hi, +n.toFixed(2))));
  return (
    <div class="fl-count" role="group" aria-label={p.label}>
      <button type="button" aria-label={`Fewer ${p.label}`} disabled={(p.value || 0) <= lo} onClick={() => set((p.value || 0) - 1)}><Icon name="minus" size={24} stroke={2.6} /></button>
      <label class="si-n">
        <input class="mono" type="text" inputMode="decimal" enterKeyHint="done" autoComplete="off" maxLength={7} placeholder="–" aria-label={`How many ${p.label}`} value={typed}
          onFocus={(e) => (e.target as HTMLInputElement).select()}
          onInput={(e) => { const v = (e.target as HTMLInputElement).value.replace(',', '.').replace(/[^\d.]/g, ''); setTyped(v); if (v === '') p.onChange(null); else set(Number(v) || 0); }}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} onBlur={() => setTyped(p.value == null ? '' : String(p.value))} />
        <span>{p.unit}</span>
      </label>
      <button type="button" aria-label={`More ${p.label}`} disabled={(p.value || 0) >= hi} onClick={() => set((p.value || 0) + 1)}><Icon name="plus" size={24} stroke={2.6} /></button>
    </div>
  );
}

export type Values = (number | null)[];
/** Cartons and loose kilos, bundles and pieces: what is there, in the units you can see. */
export function Levels(p: { it: ShelfItem; values: Values; onChange: (v: Values) => void }): JSX.Element {
  const L = levelsOf(p.it);
  return <>{L.map((l, i) => <Step key={i} label={l.per > 1 ? `${unitWord(l.unit, 2)} of ${l.per}` : L.length > 1 ? `loose ${unitWord(l.unit, 2)}` : unitWord(l.unit, 2)} unit={unitWord(l.unit, 2)} value={p.values[i] ?? null} onChange={(n) => p.onChange(L.map((_, j) => (j === i ? n : p.values[j] ?? null)))} />)}</>;
}
export const countedAny = (v: Values): boolean => v.some((x) => x != null);
export const totalOf = (it: ShelfItem, v: Values): number => inLineUnit(levelsOf(it), v);
export const inWords = (it: ShelfItem, n: number): string => `${n.toLocaleString('en-US')} ${unitsOf(n, it.unit)}`;

export function Who(p: { who: YardPerson | undefined; text: string; lead?: string }): JSX.Element {
  return <div class="fl-who"><b class="good">{p.lead || ''}</b><span>{p.who && <Avatar {...personFace(p.who)} size={28} />}{p.text}</span></div>;
}

export function White(p: { label: string; icon?: IconName; off?: boolean; on: () => void }): JSX.Element {
  return <button type="button" class={cx('fl-btn', p.off ? 'off' : 'white')} disabled={p.off} onClick={p.on}><Icon name={p.icon || 'send'} size={20} stroke={2.2} />{p.label}</button>;
}

const role = (b: YardBooks, r: string): YardPerson | undefined => b.people.find((x) => x.role === r);

export function CountPanel(p: { b: YardBooks; it: ShelfItem; values: Values; sub: string; again: boolean; onChange: (v: Values) => void; onSend: () => void }): JSX.Element {
  const any = countedAny(p.values), many = levelsOf(p.it).length > 1;
  return (
    <Panel title="How many are here?" sub={p.sub}>
      <Levels it={p.it} values={p.values} onChange={p.onChange} />
      <Who who={role(p.b, 'manager')} text={`${managerName()} checks it`} lead={any && many ? inWords(p.it, totalOf(p.it, p.values)) : ''} />
      <White label={p.again ? 'Send this one instead' : `Send to ${managerName()}`} off={!any} on={p.onSend} />
    </Panel>
  );
}

export interface ReportDraft { why: Why; n: number; photo: Blob | null }
export function ReportPanel(p: { b: YardBooks; it: ShelfItem; v: ReportDraft; onChange: (v: ReportDraft) => void; onSend: () => void }): JSX.Element {
  const { it, v } = p;
  return (
    <Panel title="What happened?" sub={it.name}>
      <div role="group" aria-label="What happened" class="si-why">
        {REASONS.map((r) => <button key={r.why} type="button" aria-pressed={v.why === r.why} class={cx(v.why === r.why && 'on')} onClick={() => p.onChange({ ...v, why: r.why })}><Glyph g={r.why} size={34} stroke={1.6} />{r.word}</button>)}
      </div>
      <Step label={unitWord(it.unit, 2)} unit={unitWord(it.unit, 2)} value={v.n} min={1} max={reportMax(onShelf(p.b, it.key))} onChange={(n) => p.onChange({ ...v, n: n || 1 })} />
      <button type="button" class={cx('si-snap', v.photo && 'on')} onClick={() => void cameraPhoto().then((photo) => p.onChange({ ...v, photo }))}><Icon name={v.photo ? 'check' : 'camera'} size={22} stroke={v.photo ? 2.6 : 2} />{v.photo ? 'Photo taken · take it again' : 'Take a photo'}</button>
      <Who who={role(p.b, 'manager')} text={`${managerName()} decides`} />
      <White label={`Send to ${managerName()}`} on={p.onSend} />
    </Panel>
  );
}

export interface MoreDraft { when: 'out' | 'low'; n: number }
export function MorePanel(p: { b: YardBooks; it: ShelfItem; v: MoreDraft; onChange: (v: MoreDraft) => void; onSend: () => void }): JSX.Element {
  const { v } = p, unit = unitWord(restockUnit(p.it), 2);
  return (
    <Panel title={`Ask ${buyerName()} for more`} sub={p.it.name}>
      <div role="group" aria-label="How soon" class="si-when">
        {([['out', 'We are out'], ['low', 'Running low']] as const).map(([k, w]) => <button key={k} type="button" aria-pressed={v.when === k} class={cx(v.when === k && 'on')} onClick={() => p.onChange({ ...v, when: k })}>{w}</button>)}
      </div>
      <Step label={unit} unit={unit} value={v.n} min={1} onChange={(n) => p.onChange({ ...v, n: n || 1 })} />
      <Who who={role(p.b, 'buyer')} text={`${buyerName()} decides how many`} />
      <White label={`Send to ${buyerName()}`} on={p.onSend} />
    </Panel>
  );
}

/** Four weeks of what moved it. */
export function MovedPanel(p: { b: YardBooks; it: ShelfItem; at: number }): JSX.Element {
  const rows = moved(p.b, p.it.key, p.at);
  return (
    <Panel title="What moved" sub={`${p.it.name} · last 4 weeks`}>
      <ul class="si-moved">
        {rows.length ? rows.map((r, i) => {
          const [t, s] = movedWords(r, p.at, firstWord(managerName()));
          return <li key={i}><b class={cx('mono', r.delta != null && r.delta > 0 && 'up', r.delta != null && r.delta < 0 && (r.kind === 'count' || r.kind === 'writeoff') && 'down')}>{r.kind === 'ask' ? '' : r.delta == null ? <Icon name="check" size={18} stroke={2.6} /> : minus(r.delta)}</b><span><span>{t}</span><span>{s}</span></span></li>;
        }) : <li><span><span>Nothing moved</span><span>in the last 4 weeks</span></span></li>}
      </ul>
    </Panel>
  );
}
