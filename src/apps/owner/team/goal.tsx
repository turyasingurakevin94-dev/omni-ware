/*
 * The shop's goal for a month (Team 5; the Agent's own Goal): the figure on its dial, three usual ones, what it takes a day,
 * and how this month's was shared. The figure is typed on a keypad, or the knob dragged. It goes at once: the button is the
 * question.
 */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { TINTS } from '../../../core/names.ts';
import { scopeOf } from '../../../core/owner/ops.ts';
import { goalOf, shares, takesADay } from '../../../core/owner/rules.ts';
import type { OwnerBooks, Say } from '../../../core/owner/types.ts';
import { holdersOf, tells } from '../../../core/owner/words.ts';
import { dayOf, monthName, monthOf } from '../../../core/time.ts';
import type { UGX } from '../../../core/types.ts';
import { Keypad } from '../../../ui/Keypad.tsx';
import { Card, Wide } from '../parts/bits.tsx';
import { Face, Mark } from '../parts/glyph.tsx';
import { SheetTop } from '../parts/hero.tsx';
import { SaidBar, Tell } from '../parts/say.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, now, saidOn, say, useClaim, wentOn } from '../shell/store.ts';
import { digitsOf } from './pay.tsx';
import { dialTop, goalMonth, goalPicks, mil } from './rules.ts';

const S = 252, R = S / 2 - 24, C = S / 2, FROM = 150, SPAN = 240, H = Math.round(C + R * 0.5 + 14);
interface Dot { word: string; value: UGX; tone: string }
/** What this month set and made stands outside the ring; the goal being set is the arc and its knob. */
function Dial(p: { goal: UGX; top: UGX; dots: Dot[]; month: string; typing: boolean; onType: () => void; onDrag: (v: UGX) => void }): JSX.Element {
  const { top } = p, svg = useRef<SVGSVGElement>(null), held = useRef(false), step = top / 150, clamp = (v: number) => Math.max(0, Math.min(top, v));
  const pt = (v: number, r: number) => { const a = ((FROM + (SPAN * clamp(v)) / top) * Math.PI) / 180; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
  const arc = (v: number, tone: string) => { const [x1, y1] = pt(0, R), [x2, y2] = pt(v, R); return <path d={`M${x1.toFixed(1)} ${y1.toFixed(1)}A${R} ${R} 0 ${(v / top) * SPAN > 180 ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`} stroke={tone} stroke-width="18" stroke-linecap="round" />; };
  const drag = (e: PointerEvent) => {
    const el = svg.current;
    if (!held.current || !el) return;
    const r = el.getBoundingClientRect(), a = (Math.atan2(e.clientY - r.top - C, e.clientX - r.left - C) * 180) / Math.PI, turn = (a - FROM + 720) % 360;
    p.onDrag(Math.max(step, Math.round(((turn > 300 ? 0 : Math.min(SPAN, turn)) / SPAN) * top / step) * step));
  };
  const [hx, hy] = pt(p.goal, R);
  const labels = p.dots.map((d) => { const [x, y] = pt(d.value, R + 21), right = x > C; return { ...d, x, y, right, top: y - 18 }; });
  // Two on one side, close together: the upper one steps up, the lower one down.
  if (labels.length === 2 && labels[0].right === labels[1].right && Math.abs(labels[0].y - labels[1].y) < 38) { const [u, l] = labels[0].y <= labels[1].y ? labels : [labels[1], labels[0]], mid = (u.y + l.y) / 2; u.top = mid - 40; l.top = mid; }
  return (
    <div class="dial">
      <svg ref={svg} width={S} height={H} viewBox={`0 0 ${S} ${H}`} fill="none">
        {arc(top, 'rgba(255,255,255,.1)')}{p.goal > 0 && arc(Math.min(p.goal, top), '#5FA98A')}
        {labels.map((d) => <circle key={d.word} cx={d.x} cy={d.y} r="4.5" fill={d.tone} />)}
        <g class="knob" role="slider" tabIndex={0} aria-label={`Goal for ${p.month}`} aria-valuemin={0} aria-valuemax={top} aria-valuenow={p.goal} aria-valuetext={money(p.goal)}
          onPointerDown={(e) => { held.current = true; (e.currentTarget as Element).setPointerCapture(e.pointerId); }} onPointerMove={drag} onPointerUp={() => { held.current = false; }} onPointerCancel={() => { held.current = false; }}
          onKeyDown={(e) => { const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0; if (d) { e.preventDefault(); p.onDrag(Math.max(step, clamp(p.goal + d * step))); } }}>
          <circle cx={hx} cy={hy} r="24" fill="transparent" /><circle cx={hx} cy={hy} r="13" fill="var(--navy)" stroke="#fff" stroke-width="3" />
          <path d={`M${hx - 2} ${hy - 4}l-3 4 3 4M${hx + 2} ${hy - 4}l3 4-3 4`} stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </g>
      </svg>
      {labels.map((d) => <span key={d.word} class={d.right ? 'dot' : 'dot l'} style={{ top: `${Math.round(d.top)}px`, [d.right ? 'left' : 'right']: `${Math.min(S - 22, Math.round((d.right ? d.x : S - d.x) + 11))}px` }}>{d.word}<b class="mono" style={{ color: d.tone }}>{mil(d.value)}</b></span>)}
      <div class="fig"><button type="button" class="mono" aria-expanded={p.typing} aria-label={`${money(p.goal)}. Type it`} onClick={p.onType}>{money(p.goal)}</button><small>{p.month}</small></div>
    </div>
  );
}
const TakesRow = (p: { word: string; n: UGX; most: UGX; tone: string }): JSX.Element => <p><span>{p.word}</span><i><i style={{ width: `${p.most ? (p.n / p.most) * 100 : 0}%`, background: p.tone }} /></i><b class="mono">{money(p.n)}</b></p>;

/** How this month's goal was shared among the sellers; what nobody has is the counter's. */
function Shared(p: { b: OwnerBooks; month: string; goal: UGX }): JSX.Element | null {
  const s = shares(p.b), l = s.people.filter((x) => x.goal && x.person), by = holdersOf(p.b, 'goal.set')[0], whole = Math.max(p.goal, l.reduce((n, x) => n + (x.goal || 0), 0));
  if (!l.length) return null;
  return (
    <Card class="shared">
      <div><b>{by ? `${p.month}, shared by ${by.first}` : p.month}</b>{by && <Face who={by} size={26} />}</div>
      <span aria-hidden="true">{l.map((x) => <i key={x.person?.id} style={{ width: `${((x.goal || 0) / whole) * 100}%`, background: x.person ? TINTS[x.person.tint].fg : undefined }} />)}{s.counter.goal > 0 && <i class="rest" />}</span>
      <div class="who">{l.map((x) => <span key={x.person?.id}><Face who={x.person} size={24} /><b class="mono">{mil(x.goal || 0)}</b></span>)}{s.counter.goal > 0 && <span><Mark name="shop" size={18} /><b class="mono">{mil(s.counter.goal)}</b></span>}</div>
    </Card>
  );
}

export function Goal(p: { params: Params }): JSX.Element | null {
  const b = books.value;
  return b ? <GoalPage b={b} params={p.params} /> : null;
}
function GoalPage(p: { b: OwnerBooks; params: Params }): JSX.Element {
  const { b } = p, today = monthOf(dayOf(now.value));
  // The month stays the one the page opened on: setting it must not turn the page to the next.
  const [month] = useState(() => (p.params.month ? `${String(p.params.month).slice(0, 7)}-01` : goalMonth(b, now.value)));
  const next = monthOf(month) !== today, last = next ? goalOf(b) : null, [had] = useState(() => goalOf(b, monthOf(month))), [own] = useState(() => b.numbers.goals[monthOf(month)] || null), picks = goalPicks(last || had);
  const [v, setV] = useState<UGX>(had || (last ? picks[1].value : 0)), [typing, setTyping] = useState(!had && !last), [top, setTop] = useState(() => dialTop(last, picks[2].value, had, b.sales.sold));
  const [tapped, setTapped] = useState(false), name = monthName(month), old = monthName(today + '-01'), s: Say = { do: 'setGoal', month, amount: v }, scope = scopeOf(s), x = saidOn(scope), went = wentOn(scope);
  useClaim(x && x.state === 'refused' ? scope : null);
  useEffect(() => { if (tapped && (went || (x && x.state === 'kept'))) nav.back(); }, [tapped, !!went, x?.state]);
  const set = (n: UGX) => { setV(n); if (n > top) setTop(dialTop(last, n, b.sales.sold)); };
  const t = takesADay(b, month, v, now.value), most = Math.max(t.need, t.soFar), busy = tapped && !(x && x.state === 'refused'), short = old.slice(0, 3);
  return (
    <main class="ow-u-team-goal">
      <SheetTop title={`Goal for ${name}`}>
        <Dial goal={v} top={top} month={name} typing={typing} onType={() => setTyping(!typing)} onDrag={(n) => { setTyping(false); setV(n); }}
          dots={[...(last ? [{ word: `${short} goal`, value: last, tone: 'var(--amber-on-navy)' }] : []), { word: `${short} so far`, value: b.sales.sold, tone: 'var(--mint)' }]} />
        <div class="picks" role="radiogroup" aria-label="Goal">{picks.map((x_) => <button type="button" key={x_.value} role="radio" aria-checked={x_.value === v} onClick={() => { setTyping(false); set(x_.value); }}><small>{x_.word}</small><b class="mono">{mil(x_.value)}</b></button>)}</div>
      </SheetTop>
      <div class="body">
        {typing ? <Keypad value={v ? String(v) : ''} onChange={(d) => set(Number(digitsOf(d)))} /> : <>
          <Card class="takes"><div><b>What it takes a day</b>{t.more !== 0 && <span class={t.more > 0 ? 'up' : undefined}><b class="mono">{money(Math.abs(t.more))}</b>{t.more > 0 ? 'more' : 'less'}</span>}</div><TakesRow word={name} n={t.need} most={most} tone="var(--navy)" /><TakesRow word={`${short} so far`} n={t.soFar} most={most} tone="var(--good)" /></Card>
          {last && <Shared b={b} month={old} goal={last} />}
        </>}
      </div>
      <footer>
        {x && x.state === 'refused' && <SaidBar said={x} />}
        <Tell tells={tells(b, s)} />
        <Wide off={!v || v === own} busy={busy} onClick={() => { setTapped(true); say(s, 'Set'); }}>{busy ? 'Setting' : !v ? 'Type a goal' : v === own ? 'Set already' : `Set ${money(v)} for ${name}`}</Wide>
      </footer>
    </main>
  );
}
