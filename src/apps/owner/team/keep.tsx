/* Delete or restore (Team 7): a copy, one thing gone for good, and the two that run on the desk, said and nothing to tap. */
import type { JSX } from 'preact';
import { hm } from '../../../core/owner/rules.ts';

import { Chip, Round } from '../parts/bits.tsx';
import { Mark, Tile, type MarkName } from '../parts/glyph.tsx';
import { Goes } from '../parts/rule.tsx';
import { ShopBands } from '../parts/say.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { lastCopy, now } from '../shell/store.ts';
import { CopyRow } from './bits.tsx';
import { copyWord } from './rules.ts';

const IN: [string, MarkName][] = [['Orders', 'bill'], ['Money', 'cash'], ['People', 'people'], ['Items', 'box']];

function Ever(p: { icon: MarkName; title: string; goes: string; stays: string; on?: () => void }): JSX.Element {
  const inside = <><div><Tile icon={p.icon} size={38} /><b>{p.title}</b>{p.on ? <Mark name="chev" size={16} /> : <Chip icon="desk">On the desk</Chip>}</div><Goes goes={[p.goes]} stays={[p.stays]} /></>;
  return p.on ? <button type="button" class="ever" onClick={p.on}>{inside}</button> : <div class="ever desk">{inside}</div>;
}
export function KeepPage(_p: { params: Params }): JSX.Element {
  const last = lastCopy.value;
  return (
    <main class="ow-u-team-keep">
      <div class="head"><Round icon="back" label="Back" onClick={() => nav.back()} /><h1>Delete or restore</h1></div>
      <ShopBands />
      <CopyRow big><div class="in">{IN.map(([w, i]) => <span key={w}><Mark name={i} size={18} />{w}</span>)}</div></CopyRow>
      <Ever icon="trash" title="Delete for good" goes="One customer, supplier or item" stays="Its past orders" on={() => nav.push('team/delete')} />
      {last != null && <Ever icon="restore" title="Restore a copy" goes={`All since ${copyWord(last, now.value, hm)}`} stays="Today, saved first" />}
      <Ever icon="shop" title="Clear all data" goes="The whole shop" stays="A copy, saved first" />
    </main>
  );
}
