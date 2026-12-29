/* Everything one person decided on a day (Log 2): what it was about, what stands out, then the rest. */
import type { JSX } from 'preact';
import { actsBy, asUsual, byKind, decided, looks, personOf } from '../../../core/owner/rules.ts';
import { kindGroup } from '../../../core/owner/tasks.ts';
import { firstWord, initials, tintFor } from '../../../core/names.ts';
import { dayLabel, dayOf } from '../../../core/time.ts';
import { CallPill, More, Rows, Sec } from '../parts/bits.tsx';
import { Face } from '../parts/glyph.tsx';
import { Strip } from '../parts/hero.tsx';
import { Thin } from '../parts/row.tsx';
import { Empty, ShopBands } from '../parts/say.tsx';
import { Counts } from '../parts/strip.tsx';
import type { Params } from '../shell/nav.ts';
import { books, dayActs, now } from '../shell/store.ts';
import { DaysBand, Looking, useDays, useKept } from './bits.tsx';

const SHOWN = 5;

export function PersonLog(p: { params: Params }): JSX.Element | null {
  const b = books.value, day = String(p.params.day || dayOf(now.value)), id = String(p.params.who ?? ''), read = useDays(day, day);
  const kind = useKept<string | null>(p.params, 'kind', p.params.kind ? String(p.params.kind) : null), all = useKept(p.params, 'all', false);
  if (!b) return null;
  const mine = actsBy(b, dayActs(day) || [], id), who = id ? personOf(b, id) : null, full = who ? who.first : id ? (mine[0] ? firstWord(mine[0].who.name) : 'Someone') : 'By itself';
  const n = decided(mine).length, kinds = byKind(decided(mine)), on = kinds.some((k) => k.word === kind.value) ? kind.value : null, acts = on ? mine.filter((a) => kindGroup(a.kind) === on) : mine;
  const out = [...looks(acts)].sort((x, y) => y.at - x.at), rest = [...asUsual(acts)].sort((x, y) => y.at - x.at), shown = all.value ? rest : rest.slice(0, SHOWN);
  return (
    <main class="ow-u-log ow-u-log-person">
      <Strip back title={`${full} · ${n}`} sub={dayLabel(day)} lead={<Face who={who || (id ? { initials: initials(full), tint: tintFor(full) } : null)} size={44} />} right={<CallPill who={who && who.id !== b.me ? who : null} />} />
      {read.why ? <DaysBand read={read} /> : <ShopBands />}
      {read.wait && <Looking />}
      {kinds.length > 0 && <Counts label="What it was about" items={[{ id: null, word: 'All', n }, ...kinds.map((k) => ({ id: k.word, word: k.word, n: k.n }))]} on={on} onPick={(k) => { kind.value = k; all.value = false; }} />}
      {out.length > 0 && <><Sec title="Worth a look" right={out.length} /><Rows>{out.map((a) => <Thin key={a.id} act={a} lead="why" />)}</Rows></>}
      {rest.length > 0 && <><Sec title="As usual" right={rest.length} /><Rows>{shown.map((a) => <Thin key={a.id} act={a} />)}<More n={rest.length - shown.length} on={() => { all.value = true; }} /></Rows></>}
      {!mine.length && !read.wait && !read.why && <Empty icon="log" title="Nothing decided" sub={dayLabel(day)} />}
    </main>
  );
}
