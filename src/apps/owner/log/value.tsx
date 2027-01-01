/* Another value (Log 4): what it makes on the scale, eight values to tap, or one typed. Set goes back to the decision, with Undo. */
import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { timeOf, valueFor } from '../../../core/owner/rules.ts';
import { doneWord, isLimit, tells } from '../../../core/owner/words.ts';
import { useDockHeight } from '../../../ui/Dock.tsx';
import { TypeOver } from '../../../ui/TypeOver.tsx';
import { Card, Pill } from '../parts/bits.tsx';
import { Face, Mark } from '../parts/glyph.tsx';
import { Strip } from '../parts/hero.tsx';
import { Empty, Tell } from '../parts/say.tsx';
import { Paper, PickTiles } from '../parts/step.tsx';
import { nav, type Params } from '../shell/nav.ts';
import { books, saidOn, say } from '../shell/store.ts';
import { PriceCard, UseCard } from './act.tsx';
import { useKept } from './bits.tsx';
import { choiceOf, limitUse, priced, priceWith, whoOf } from './rules.ts';

export function Value(p: { params: Params }): JSX.Element | null {
  const b = books.value, id = String(p.params.id), a = b && b.log.acts.find((x) => x.id === id), dock = useRef<HTMLDivElement>(null);
  const at = Number(p.params.value), pick = useKept<number | null>(p.params, 'pick', p.params.value != null && Number.isFinite(at) ? at : null), typed = useKept<string | null>(p.params, 'typed', null);
  useDockHeight(dock, true);
  if (!b) return null;
  const said = a && saidOn('act:' + id), c = a && !a.answered && !(said && said.state !== 'refused') ? choiceOf(b, a) : null;
  if (!a || !c) return <Paper><Strip back title={a ? a.title : 'Another value'} /><Empty icon="check" title={a && a.answered ? `Already ${a.answered.now}` : 'Nothing to set'} /></Paper>;
  const who = whoOf(b, a), typing = typed.value != null, n = typing ? (typed.value ? Number(typed.value) : null) : pick.value, bad = n == null ? null : c.bad(n), same = n === c.now, ok = n != null && !bad && !same;
  // The value it had is a put back: everything as it was, the days too.
  const value = n == null || n === c.was ? null : valueFor(a, n), x = priced(b, a), use = isLimit(a.kind) ? limitUse(b, a, n || c.now) : null;
  const tried = x && n != null && !bad ? priceWith(x.cost, valueFor(a, n)) : null;
  const set = () => { say({ do: 'stepIn', actId: a.id, value }, doneWord(a, value)); nav.back(); };
  return (
    <Paper>
      <div class="ow-u-log-act">
        <Strip back title={a.title || a.word} sub={`${who.name} · ${a.word} ${timeOf(a)}`} lead={<Face who={who.face} size={44} />} />
        {x && x.now != null && <Card><PriceCard x={x} was={x.was} now={tried ?? x.now} from={tried == null ? x.was : x.now} /></Card>}
        {use && <Card><UseCard u={use} /></Card>}
        <div class="ow-u-log-per"><h2>{c.head}</h2>{c.per && <span>{c.per}</span>}</div>
        <PickTiles label={c.head} on={n} items={c.picks.map((t) => (t.value === n && !t.tag ? { ...t, tag: 'New' } : t))} onPick={(v) => { typed.value = null; pick.value = v; }} />
        <div ref={dock} class="own-dock">
          <div class="top"><div class={typing ? 'ow-typeon typed' : undefined}><span>{c.head.includes(' ') ? c.head : `New ${c.head.toLowerCase()}`}</span><b class={n != null && c.show(n) === 'Cash only' ? undefined : 'mono'}>{n == null ? '—' : c.show(n)}{typing && <i aria-hidden="true" class="ow-type-caret" />}</b>{typing && <TypeOver label={c.head} value={typed.value || ''} decimal={c.key === '.'} max={c.max} auto onChange={(v) => { typed.value = v; }} />}</div>{!typing && <Pill tone="ghost" icon="edit" onClick={() => { typed.value = ''; }}>Type it</Pill>}</div>
          {ok && <TellNow id={a.id} value={value} />}
          <button type="button" class="own-white" disabled={!ok} onClick={set}>{ok && <Mark name="check" size={18} />}{n == null ? (typing ? 'Type a value' : 'Pick a value') : bad || (same ? 'Same as now' : `Set ${c.button(n)}`)}</button>
        </div>
      </div>
    </Paper>
  );
}
function TellNow(p: { id: string; value: ReturnType<typeof valueFor> }): JSX.Element | null {
  const b = books.value;
  if (!b) return null;
  const t = tells(b, { do: 'stepIn', actId: p.id, value: p.value });
  return <Tell tells={t} onNavy two={t.who.length > 1} />;
}
