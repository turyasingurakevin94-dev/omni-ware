/*
 * Today's answers, one row a decision (docs/canvas/manager/Decided.dc.html): who or what it is about, the answer's word,
 * a few words more, the figure, the time. `doneOf` in supabase/rows.ts makes them from the log; `rowOf` draws a line of
 * either the log or the sample shop, whose lines hold only a word and a line under it ("#0555 · 46,000").
 */
import { actKey, kindOf, leadOf } from '../decided.ts';
import { whole } from '../money.ts';
import { firstWord, orderNo } from '../names.ts';
import type { Row } from '../supabase/client.ts';
import { counted } from '../names.ts';
import type { Done, ManagerBooks } from './types.ts';

const str = (v: unknown): string => (v == null ? '' : String(v));
const figure = (s: string): number | null => (/^[\d,]+$/.test(s) ? Number(s.replace(/,/g, '')) : null);

/** The names the log only points at; '' when not known. */
export interface Names { customer: (id: string) => string; order: (id: number) => string }

/** Who it is for, out of the log's sentence, when the books no longer hold the order or customer. */
const named = (what: string): string => ((/ for ([^·,:]+)/.exec(what) || / on ([^·,:#]+)$/.exec(what) || /^[^:·]+: ([^·,:]+)$/.exec(what) || [])[1] || '').trim();

/** The lines of the log, newest first, as decisions. `at` reads a row's time. */
export function answersOf(log: Row[], n: Names, at: (r: Row) => number): Done[] {
  const acts = new Map<string, Row[]>();
  log.forEach((l) => acts.set(actKey(l), [...(acts.get(actKey(l)) || []), l]));
  return [...acts.values()].map((ls) => one(ls, n, at)).sort((x, y) => y.at - x.at);
}

function one(ls: Row[], n: Names, at: (r: Row) => number): Done {
  const l = leadOf(ls), ref: Row = l.ref || {}, what = str(l.what), after: Row = l.after || {}, auto = l.role === 'auto' || !l.by;
  const [kind, said] = kindOf(l), id = Number(ref.table === 'saved_quotes' ? ref.id : ref.order ?? ref.quote_id) || null;
  const asker = ls.map((x) => /(?:accepted|declined) (.+?)['’]s ask/i.exec(str(x.what))).find(Boolean);
  const out: Done = {
    at: at(l), word: said, sub: asker ? `${firstWord(asker[1])} asked` : '', told: [], auto, kind, order: id,
    name: (ref.table === 'customers' && n.customer(str(ref.id))) || (id ? n.order(id) : '') || named(what) || what, fig: l.amount == null ? null : Math.abs(whole(l.amount)) || null,
  };
  const part = (re: RegExp): string => ((re.exec(what) || [])[1] || '').trim();
  switch (kind) {
    case 1: out.sub = out.sub || part(/^(?:Approved|Kept) (.+) at [\d,]+ for /) || part(/^(.+?): cost /); break;
    case 2: out.name = part(/^Markup changed on ([^:]+)/) || out.name; out.sub = part(/: (.+→.+)$/); break;
    case 3: out.name = 'The shop'; out.sub = part(/: (.+→.+)$/); break;
    case 4: out.word = 'Credit limit'; out.fig = after.credit_limit == null ? null : whole(after.credit_limit); out.sub = out.fig ? (after.terms_days ? counted(Number(after.terms_days), 'day') : '') : 'cash only'; break;
    case 9: case 11: if (/^declined/i.test(what)) out.fig = null; break;
    case 12: out.sub = /full/i.test(what) ? 'billed in full' : 'billed what went'; break;
    case 13:
      if (auto) out.word = /^not billed/i.test(what) ? 'Can’t bill itself' : 'Billed itself';
      if (auto && !n.order(id || 0)) out.name = part(/^Not billed #\d+: ([^—]+)/) || out.name;
      break;
    case 16: { // "Count taken: Aisle R · Hand tools · Hacksaw frame 12 in 0 → 10, …"
      const place = what.replace(/^Count taken: /, '').split(' · ').filter((x) => !x.includes('→')).slice(0, 2).join(' · ');
      out.name = place || out.name; out.sub = Array.isArray(l.after) ? counted(l.after.length, 'item') : ''; break;
    }
    case 17: out.name = 'Buying trip'; out.sub = (/(\d+) line/.exec(what) || [])[1] ? `${counted(Number((/(\d+) line/.exec(what) as string[])[1]), 'line')} not the same` : ''; out.fig = null; break;
    case 19: out.sub = ''; if (auto) { out.word = 'Goal ended'; out.name = part(/^Target ended ([^:]+)/) || out.name; out.fig = null; } break;
    case 20: out.sub = part(/ (from .+ to .+)$/).replace(/^from (.+) to (.+)$/, '$1 → $2'); if (/^nudged/i.test(what)) out.name = part(/^Nudged (\S+)/) || out.name; break;
  }
  return out;
}

export interface AnswerRow { icon: string; no: string; name: string; word: string; more: string; fig: number | null; at: number; auto: boolean }
const ICON: Record<number, string> = { 1: 'tag', 2: 'tag', 3: 'tag', 4: 'bank', 5: 'clock', 6: 'bank', 7: 'bank', 8: 'person', 9: 'void', 10: 'void', 11: 'return', 12: 'box', 13: 'receipt', 15: 'damaged', 16: 'count', 17: 'truck', 18: 'shelf', 19: 'flag', 20: 'send' };

/** A line as the page draws it. The sample shop's: its order's customer is the name, a bare figure goes to the right. */
export function rowOf(d: Done, b: Pick<ManagerBooks, 'orders' | 'team'>): AnswerRow {
  if (d.name != null) return { icon: ICON[d.kind || 0] || 'check', no: d.order ? orderNo(d.order) : '', name: d.name, word: d.word, more: d.sub, fig: d.fig ?? null, at: d.at, auto: d.auto };
  const parts = d.sub.split(' · ').filter(Boolean), no = /^#\d{4}$/.test(parts[0] || '') ? parts.shift() as string : '';
  const fig = parts.map(figure).find((x) => x != null) ?? null, rest = parts.filter((x) => figure(x) == null);
  const o = no ? b.orders.find((x) => orderNo(x.id) === no) : null, by = d.told[0] && !d.auto ? b.team.find((x) => x.id === d.told[0]) : null;
  const name = (o && o.customerName) || (no ? 'Order' : rest.shift()) || d.word;
  return { icon: d.auto ? 'receipt' : 'check', no, name, word: name === d.word ? '' : d.word, more: rest.join(' · ') || (by ? `${firstWord(by.name)} asked` : ''), fig, at: d.at, auto: d.auto };
}
