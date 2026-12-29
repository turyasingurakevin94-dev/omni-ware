/*
 * The ask opened on one line (phone 4 and its states): the line opens where it stands, the figure is typed in the dock,
 * the old one struck beside it. A quick figure is one tap. No second screen; the slide sends the whole answer.
 */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { money } from '../../../core/money.ts';
import { answerSay, answerTotal, askGo, hears, minsSince, quickFewer, quickUp, wordOf, type Draft } from '../../../core/supplier/rules.ts';
import type { AskLine } from '../../../core/supplier/types.ts';
import type { Params } from '../../../ui/stack.ts';
import { AskHead, askSub, askTitle } from '../parts/ask.tsx';
import { Round } from '../parts/bits.tsx';
import { Foot, Pad, type as typed } from '../parts/foot.tsx';
import { Editor } from '../parts/line.tsx';
import { NothingWaits, NotSent } from '../parts/say.tsx';
import { nav } from '../shell/nav.ts';
import { day, draftsOf, now, saidOn, say, setDraft } from '../shell/store.ts';
import { setLine, useTrying } from './AskOnToday.tsx';
import { AskLineRow, type Box } from './bits.tsx';
import { shownDrafts, typeCount } from './rules.ts';
import './today.css';

export function AskSheet(p: { params: Params }): JSX.Element {
  const q = p.params, d = day.value, ask = d ? d.ask : null, s = saidOn('ask'), trying = useTrying(s);
  const [open, setOpen] = useState<string | null>(q.item ? String(q.item) : null);
  const [focus, setFocus] = useState<Box | ''>(q.at === 'qty' || (q.have != null && q.price == null) ? 'qty' : 'price');
  // fresh: the next digit starts the figure again. blank: the count is rubbed out; the ask keeps what was asked till it is typed.
  const [fresh, setFresh] = useState(q.price == null && q.have == null), [blank, setBlank] = useState(false);
  const x = ask ? shownDrafts(ask, s, draftsOf(ask)) : {}, l = ask ? ask.lines.find((y) => y.item.id === open) || null : null, at = l ? x[l.item.id] : null;
  const box = useRef<HTMLDivElement>(null), here = useRef({ ask, x }), tried = useRef(false);
  here.current = { ask, x };

  /** A price rubbed out and left: the line stands at the old one again. */
  const settle = () => { const { ask: a, x: y } = here.current; if (a) a.lines.forEach((z) => { const v = y[z.item.id]; if (v && v.price == null) setDraft(a, z.item.id, { ...v, price: z.price }); }); };
  useEffect(() => {
    // What is already typed when it opens.
    if (ask && l && at && (q.price != null || q.have != null)) setDraft(ask, l.item.id, { ...at, price: q.price == null ? at.price : Number(q.price), have: q.have == null ? at.have : Math.min(l.qty, Number(q.have)) });
    return settle;
  }, []);
  // The open line clear of the pad.
  useEffect(() => { if (box.current) box.current.scrollIntoView({ block: 'nearest' }); }, [open, focus]);
  // Try again went, or is kept here: the tab says so.
  const gone = !s || s.state === 'kept';
  useEffect(() => { if (trying) tried.current = true; else if (tried.current) { tried.current = false; if (gone) nav.back(); } }, [trying, gone]);

  if (!d || !ask) return <main><div class="su-body ow-u-today-ask"><div><Round icon="close" label="Close" onClick={() => nav.back()} /></div>{d && <NothingWaits />}</div></main>;

  const stuck = trying || (!!s && s.state === 'refused' && !s.code), a = answerSay(ask, x);
  const go = blank ? { words: 'Type how many', ok: false } : askGo(ask, x);
  const put = (z: AskLine, v: Partial<Draft>) => setLine(ask, x, z.item.id, { ...x[z.item.id], ...v });
  const look = (id: string, on: Box | '') => { settle(); setBlank(false); setFresh(true); setFocus(on); setOpen(id); };
  const key = (k: string) => {
    if (!l || !at) return;
    const start = fresh && k !== 'del';
    if (focus === 'price') {
      const t = typed(start ? '' : String(at.price ?? ''), k);
      put(l, { price: t ? Number(t) : null });
    } else {
      const n = Number(typeCount(start || blank ? '' : String(at.have), k, l.qty));
      setBlank(!n);
      put(l, { have: n || l.qty });
    }
    setFresh(false);
  };
  const pick = (v: Partial<Draft>) => { if (l) put(l, v); setBlank(false); setFresh(true); };
  const quick = !l || !at ? [] : focus === 'price' ? quickUp(l.price).map((y) => ({ word: y.word, on: at.price === y.value, pick: () => pick({ price: y.value }) }))
    : quickFewer(l.qty).map((y) => ({ word: y.word, on: !blank && at.have === y.value, pick: () => pick({ have: y.value }) }));
  return (
    <main>
      <div class="su-body ow-u-today-ask">
        <AskHead who={ask.by} title={askTitle(ask.by, ask.again)} sub={askSub(ask.by, ask.lines.length, 'item')} mins={ask.answered ? undefined : minsSince(ask.at, now.value)} onClose={() => nav.back()} />
        {s && s.state === 'refused' && <NotSent said={s} />}
        {ask.lines.map((z) => {
          const v = x[z.item.id], id = z.item.id, none = z === l && blank;
          if (z !== l) return <div key={id} class="su-card ow-u-today-line"><AskLineRow l={z} d={v} h={58} onOpen={(on) => look(id, on)} onPick={(out) => put(z, { out })} /></div>;
          return (
            <div key={id} ref={box} class="ow-u-today-open">
              <Editor item={z.item} word={none ? 'Short' : wordOf(z, v)} focus={stuck ? '' : focus} onFocus={(k) => look(id, k === focus ? '' : (k as Box))} onPick={(out) => { setBlank(false); setFresh(true); put(z, { out }); }}
                fields={[{ key: 'qty', label: 'How many', value: none ? '' : String(v.have), unit: z.item.unit, was: none || v.have < z.qty ? String(z.qty) : undefined },
                  { key: 'price', label: 'Price', value: v.price ? money(v.price) : '', was: v.price !== z.price ? money(z.price) : undefined }]} />
            </div>
          );
        })}
      </div>
      <Foot dock go={go} who={hears(d, a)} total={go.ok || trying ? answerTotal(ask, x) : null} said={s} onSend={() => { say(a, go.words); nav.back(); }}>
        {l && at && !at.out && focus && !stuck && <Pad onKey={key} quick={quick} />}
      </Foot>
    </main>
  );
}
