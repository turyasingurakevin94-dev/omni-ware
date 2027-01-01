/*
 * The pieces of a blind count (SH10–SH19, SH25): the strip that says it is blind and goes to Ruth only, a card
 * per unit you can see (closed cartons · loose, open carton), and what Ruth gets. Each card
 * is typed with the phone's own keyboard.
 *
 *   <BlindRow ruth={ruth} />
 *   <Levels levels={L} values={v} active={i} onPick={setI} onType={put} off={sending} it={it} />
 *   <Seen levels={L} values={v} unit="ctn" />            "You see 17 ctn + 0 kg › Ruth gets 17 ctn"
 */
import { managerName } from '../shell/who.ts';
import { unitsOf, firstWord } from '../../../core/names.ts';
import type { JSX } from 'preact';
import { inLineUnit, type Level } from '../../../core/store/counts.ts';
import type { ShelfItem, YardPerson } from '../../../core/store/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon } from '../../../ui/icons.tsx';
import { TypeOver } from '../../../ui/TypeOver.tsx';
import { cx } from '../../../ui/util.tsx';
import { Glyph } from './glyphs.tsx';
import { unitWord } from './parts.tsx';
import './count.css';

export function BlindRow(p: { ruth: YardPerson }): JSX.Element {
  return (
    <div class="sh-blind">
      <span aria-hidden="true"><Icon name="blind" size={19} stroke={2} /></span>
      <span><span>Blind count</span><span>no figures shown</span></span>
      <span class="sh-blind-r"><Avatar initials={p.ruth.initials} tint={p.ruth.tint} size={24} font={11} />{`to ${firstWord(p.ruth.name)} only`}</span>
    </div>
  );
}

/** "Closed cartons · 25 kg each", "Loose, open carton · weigh or guess", "Bundles of 20", "Loose pieces". */
function levelWords(it: ShelfItem, L: Level[], i: number): [string, string] {
  const l = L[i], last = i === L.length - 1;
  if (L.length === 1) return [`${unitWord(l.unit, 2)[0].toUpperCase()}${unitWord(l.unit, 2).slice(1)}`, 'count what you see'];
  if (l.per > 1) return [`${unitWord(l.unit, 2)[0].toUpperCase()}${unitWord(l.unit, 2).slice(1)} of ${l.per}`, 'whole, closed'];
  if (!last) return [`Closed ${unitWord(l.unit === 'ctn' ? 'ctn' : l.unit, 2)}`, it.loose ? `${it.loose.per} ${unitsOf(it.loose.per, it.loose.unit)} each` : 'whole'];
  return it.loose ? [`Loose, open ${unitWord(L[0].unit)}`, 'weigh or guess'] : [`Loose ${unitWord(l.unit, 2)}`, 'count them'];
}

export function Levels(p: { it: ShelfItem; levels: Level[]; values: (number | null)[]; active: number; onPick: (i: number) => void; onType: (i: number, v: number | null) => void; off: boolean }): JSX.Element {
  return (
    <div class={cx('sh-levels', p.levels.length === 1 && 'one')}>
      {p.levels.map((l, i) => {
        const [t, s] = levelWords(p.it, p.levels, i), on = i === p.active;
        // Once a count has begun, a level not touched counts as none (0), not unknown.
        const v = p.values[i] ?? (p.values.some((x) => x != null) ? 0 : null);
        return (
          <div key={i} class={cx('sh-level ow-typeon', on && 'on')}>
            <span class="sh-level-h"><span aria-hidden="true" class="sh-level-i"><Glyph g="carton" size={20} stroke={1.8} /></span><span>{t}</span></span>
            <span class="sh-level-v">{v == null ? <span class="dash" /> : <span class="mono">{v}</span>}<i aria-hidden="true" class="ow-type-caret" /><span>{l.unit}</span></span>
            <span class="sh-level-s">{s}</span>
            <TypeOver label={`${t}: ${v == null ? 'not counted' : `${v} ${unitsOf(v, l.unit)}`}`} value={p.values[i] == null ? '' : String(p.values[i])} max={5} disabled={p.off} onFocus={() => p.onPick(i)} onChange={(d) => p.onType(i, d ? Number(d) : null)} />
          </div>
        );
      })}
    </div>
  );
}

/** What you see, and what Ruth gets in the books' unit. Nothing counted: "You counted nothing yet". */
export function Seen(p: { levels: Level[]; values: (number | null)[]; unit: string }): JSX.Element {
  if (p.values.every((v) => v == null)) return <div class="sh-seen none"><Icon name="tally" size={15} stroke={2} /><span>You counted nothing yet</span></div>;
  const you = p.levels.map((l, i) => `${p.values[i] || 0} ${unitsOf(p.values[i] || 0, l.unit)}`).join(' + ');
  return (
    <div class="sh-seen">
      <span>You see</span><b class="mono">{you}</b><span aria-hidden="true" class="sh-seen-a"><Icon name="chevron-right" size={14} stroke={2.2} /></span>
      <span>{`${managerName()} gets`}</span><b class="mono">{`${inLineUnit(p.levels, p.values)} ${unitsOf(inLineUnit(p.levels, p.values), p.unit)}`}</b>
    </div>
  );
}
