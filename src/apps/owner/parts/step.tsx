/*
 * One decision, opened (log_parts.py sides, track, earns, thread, pick_tiles; kit.py stepdock).
 *
 *   <Sides was="25%" now="20%" back={false} />                    back: it has been put back, the new side is green
 *   <PriceTrack cost={34000} was={42500} now={40800} />           to scale; what was taken off is hatched
 *   <Earns was={8500} now={6800} />
 *   <PickTiles items={…} on={22} onPick={…} />
 *   <Thread steps={[{ who, at, word, sub, right, good }]} />
 *   <StepDock title="Goes back to" value="25% · 42,500" tells={…} go="Put back" onGo={…} said={saidOn(…)}><Pill tone="ghost" …>Another value</Pill></StepDock>
 *   <Paper>…</Paper>                                               a sheet on paper: the dark page over it, the grabber
 */
import type { ComponentChildren, JSX } from 'preact';
import { useRef } from 'preact/hooks';
import type { SaidNow } from '../../../core/owner/hold.ts';
import type { Person } from '../../../core/owner/types.ts';
import type { Tells } from '../../../core/owner/words.ts';
import { money } from '../../../core/money.ts';
import { hm } from '../../../core/owner/rules.ts';
import type { Ms, UGX } from '../../../core/types.ts';
import { useDockHeight } from '../../../ui/Dock.tsx';
import { cx } from '../../../ui/util.tsx';
import { WasNow } from './bits.tsx';
import { Face, Mark, type MarkName } from './glyph.tsx';
import { SaidBar, Tell } from './say.tsx';
import './step.css';

export const Paper = (p: { children: ComponentChildren }): JSX.Element => <main class="own-paper"><div><span aria-hidden="true" class="grab" />{p.children}</div></main>;

export function Sides(p: { was: string; now: string; back?: boolean }): JSX.Element {
  const size = (v: string) => ({ fontSize: v.length < 7 ? '26px' : '20px' });
  return <div class={cx('own-sides', p.back && 'back')}><div><span>Was</span><s class="mono" style={size(p.was)}>{p.was}</s></div><i aria-hidden="true"><Mark name="arrow" size={17} stroke={2.4} /></i><div><span>Now</span><b class="mono" style={size(p.now)}>{p.now}</b></div></div>;
}

/** What it costs, then what one earns. `pick`: a new value being tried in place of `now`. */
export function PriceTrack(p: { cost: UGX; was: UGX; now: UGX; pick?: UGX; back?: boolean }): JSX.Element {
  const cur = p.pick ?? p.now, lo = p.cost * 0.882, hi = Math.max(p.cost * 1.3235, Math.max(p.was, cur) * 1.04);
  const x = (v: number) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100)), a = x(p.cost), b = x(cur), o = x(p.was), edge = (v: number) => `clamp(28px, ${v}%, calc(100% - 28px))`;
  return (
    <div class={cx('own-track', p.back && 'back')} role="img" aria-label={`Costs ${money(p.cost)}, sells at ${money(cur)}, was ${money(p.was)}`}>
      <span class="cost" style={{ width: `${a}%` }} /><span class="rest" style={{ left: `${a}%` }} /><span class="earn" style={{ left: `${a}%`, width: `${Math.max(0, b - a)}%` }} />
      {o > b && <span class="lost" style={{ left: `${b}%`, width: `${o - b}%` }} />}
      <i style={{ left: `${a}%` }} /><i class="now" style={{ left: `${b}%` }} />{o !== b && <i class="was" style={{ left: `${o}%` }} />}
      <small class="c" style={{ left: `clamp(44px, ${Math.min(a, b - 36)}%, 100%)` }}>Cost <span class="mono">{money(p.cost)}</span></small><small class="n mono" style={{ left: edge(b) }}>{money(cur)}</small>{o !== b && <small class="w mono" style={{ left: edge(o) }}>{money(p.was)}</small>}
    </div>
  );
}
/** `one`: "A bag", "One". */
export const Earns = (p: { one?: string; was: UGX; now: UGX; back?: boolean }): JSX.Element => <div class={cx('own-earns', p.back && 'back')}><span>{`${p.one || 'One'} earns`}</span><WasNow was={money(p.was)} now={money(p.now)} size={15} /></div>;

export interface PickItem { value: number; big: string; small?: string; tag?: string }
export function PickTiles(p: { label: string; items: PickItem[]; on: number | null; onPick: (v: number) => void }): JSX.Element {
  return <div class="own-picks" role="radiogroup" aria-label={p.label}>{p.items.map((x) => <button type="button" key={x.value} role="radio" aria-checked={x.value === p.on} onClick={() => p.onPick(x.value)}><b class="mono">{x.big}</b>{x.small && <small class="mono">{x.small}</small>}{x.tag && <em>{x.tag}</em>}</button>)}</div>;
}

/** `who`: their face; null: the shop's own run. */
export interface StepItem { who: Pick<Person, 'initials' | 'tint'> | null; at: Ms; word: string; sub?: ComponentChildren; right?: ComponentChildren; good?: boolean }
export const Thread = (p: { steps: StepItem[] }): JSX.Element => <ol class="own-thread">{p.steps.map((s, i) => <li key={i} class={s.good ? 'good' : undefined}><Face who={s.who} size={36} /><div><b>{s.word}<time class="mono">{hm(s.at)}</time></b>{s.sub && <span>{s.sub}</span>}</div>{s.right && <em class="mono">{s.right}</em>}</li>)}</ol>;

/**
 * The navy dock of an opened decision: what it goes back to, who hears it in their words, one white tap (it has Undo, so
 * it is never a slide). While something said on it is not with the server, its bar stands here instead.
 */
export function StepDock(p: { title: string; value: string; tells?: Tells | null; go: ComponentChildren; icon?: MarkName; href?: string; off?: boolean; onGo?: () => void; said?: SaidNow | null; children?: ComponentChildren }): JSX.Element {
  const ref = useRef<HTMLDivElement>(null), x = p.said;
  useDockHeight(ref, true);
  if (x && x.state !== 'refused') return <div ref={ref} class="own-dock bar"><SaidBar said={x} /></div>;
  const inside = <>{p.icon && <Mark name={p.icon} size={18} />}{p.go}</>;
  return (
    <div ref={ref} class="own-dock">
      {x && <SaidBar said={x} />}
      <div class="top"><div><span>{p.title}</span><b class={/^[−-]?\d/.test(p.value) ? 'mono' : undefined}>{p.value}</b></div>{p.children}</div>
      {p.tells && <Tell tells={p.tells} onNavy two={p.tells.who.length > 1} />}
      {!x && (p.href ? <a class="own-white" href={p.href}>{inside}</a> : <button type="button" class="own-white" disabled={p.off} onClick={p.onGo}>{inside}</button>)}
    </div>
  );
}
