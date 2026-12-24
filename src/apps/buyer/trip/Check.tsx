/*
 * The Store's check-in of a stop that differs, on the handed-in trip (R2Answers, B-2 and B-4):
 *
 *   differs   amber: "Musa’s check-in differs" · when; per line "you ≠ the yard"; Tell Ruth why
 *   sent      the line, then "Sent · Ruth decides" · when, and the three steps (Ruth's now)
 *   taken     mint: "Ruth took Musa’s check-in" · when; the line at cost, one square a piece (the shelf has the
 *             yard's count, the one short hollow), and the three steps done
 *
 * The steps: Musa counted → You say why → Ruth decides (rules.checkStep).
 */
import type { JSX } from 'preact';
import { checkStep } from '../../../core/buyer/rules.ts';
import type { BuyerBooks, CheckLine, Stop, StopCheck } from '../../../core/buyer/types.ts';
import { firstWord, possessive } from '../../../core/names.ts';
import { whenShort } from '../../../core/time.ts';
import type { Member } from '../../../core/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { fig } from '../../../ui/Money.tsx';
import { cx } from '../../../ui/util.tsx';
import { byRole, memberOf, supplierOf } from './model.ts';
import './check.css';

/** Pieces drawn one square each up to this many; more, one bar. */
const SQUARES = 24;

export interface CheckProps { b: BuyerBooks; stop: Stop & { check: StopCheck }; now: number; onWhy?: () => void }

export function CheckCard(p: CheckProps): JSX.Element {
  const c = p.stop.check, step = checkStep(c);
  const musa = memberOf(p.b, c.by) || byRole(p.b, 'store'), ruth = byRole(p.b, 'manager');
  const mn = firstWord(musa?.name || 'The Store'), rn = firstWord(ruth?.name || 'Ruth');
  const place = supplierOf(p.b, p.stop.supplierId)?.place || '';
  const at = (ms: number | null) => (ms != null ? whenShort(ms, p.now) : '');
  return (
    <div class={cx('ow-b-ck', step)} aria-label={step === 'taken' ? `${rn} took ${possessive(mn)} check-in` : `${possessive(mn)} check-in differs`}>
      {step === 'differs' && <Band who={musa} tone="warn" word={`${possessive(mn)} check-in differs`} at={at(c.at)} />}
      {step === 'taken' && <Band who={ruth} tone="good" word={`${rn} took ${possessive(mn)} check-in`} at={at(c.taken)} />}
      {c.lines.map((l) => (step === 'taken' ? <Taken key={l.orderId + l.key} l={l} place={place} />
        : step === 'sent' ? <Sent key={l.orderId + l.key} l={l} who={musa} /> : <Differs key={l.orderId + l.key} l={l} place={place} />))}
      {step === 'sent' && <Band who={ruth} tone="ask" word={`Sent · ${rn} decides`} at={at(c.note ? c.note.at : null)} />}
      {step !== 'differs' && <Steps b={p.b} states={['done', c.note ? 'done' : 'next', step === 'taken' ? 'done' : 'now']} />}
      {step === 'differs' && p.onWhy && <button type="button" class="ow-b-ck-why" onClick={p.onWhy}>{`Tell ${rn} why`}</button>}
    </div>
  );
}

function Band(p: { who: Member | undefined; tone: 'warn' | 'good' | 'ask'; word: string; at: string }): JSX.Element {
  return (
    <div class={cx('ow-b-ck-band', p.tone)} role="status">
      {p.who && <Avatar initials={p.who.initials} tint={p.who.tint} size={24} />}
      <b>{p.word}</b>
      {p.at && <span class="mono">{p.at}</span>}
    </div>
  );
}

const ne = (l: CheckLine) => <span class="mono ow-b-ck-ne" aria-label={`you ${l.you}, the yard ${l.yard}`}>{`${l.you} ≠ ${l.yard}`}</span>;

function Differs(p: { l: CheckLine; place: string }): JSX.Element {
  return <div class="ow-b-ck-line"><span><b>{p.l.name}</b>{p.place && ` · ${p.place}`}</span>{ne(p.l)}</div>;
}

function Sent(p: { l: CheckLine; who: Member | undefined }): JSX.Element {
  return <div class="ow-b-ck-line">{p.who && <Avatar initials={p.who.initials} tint={p.who.tint} size={24} />}<span><b>{p.l.name}</b></span>{ne(p.l)}</div>;
}

function Taken(p: { l: CheckLine; place: string }): JSX.Element {
  const { you, yard } = p.l, n = Math.max(you, yard), diff = (yard - you) * p.l.cost;
  return (
    <div class="ow-b-ck-taken">
      <div class="ow-b-ck-line"><span><b>{p.l.name}</b>{p.place && ` · ${p.place}`}</span><span class={cx('mono ow-b-ck-cost', diff < 0 && 'down')}>{`${fig(diff, false, true)} at cost`}</span></div>
      {n <= SQUARES ? (
        <span class="ow-b-ck-sq" aria-hidden="true">{Array.from({ length: n }, (_x, i) => <i key={i} class={cx(i < yard && 'on')} />)}</span>
      ) : (
        <span class="ow-b-ck-bar" aria-hidden="true"><i style={{ width: `${(yard / n) * 100}%` }} /></span>
      )}
      <span class="ow-b-ck-foot"><b>{`the shelf has ${yard}`}</b><span>{`you said ${you}`}</span></span>
    </div>
  );
}

/** Musa counted → You say why → Ruth decides: done mint, the one now ringed (amber for Ruth, navy for you), the rest dim. */
export type StepState = 'done' | 'now' | 'next';
export function Steps(p: { b: BuyerBooks; states: [StepState, StepState, StepState] }): JSX.Element {
  const musa = byRole(p.b, 'store'), ruth = byRole(p.b, 'manager'), me = p.b.me;
  const mn = firstWord(musa?.name || 'The Store'), rn = firstWord(ruth?.name || 'Ruth');
  const node = (m: Member | undefined, word: string, state: StepState, tint?: 'me') => (
    <span class={cx('ow-b-ck-node', state)}>
      {m ? <Avatar initials={m.initials} tint={tint || m.tint} size={30} /> : <i />}
      <span>{word}</span>
    </span>
  );
  const [a, y, r] = p.states;
  return (
    <div class="ow-b-ck-steps" role="img" aria-label={`${mn} counted, then you say why, then ${rn} decides`}>
      {node(musa, `${mn} counted`, a)}
      <i class={cx('ow-b-ck-rail', y !== 'next' && 'done')} />
      {node(me, 'You say why', y, 'me')}
      <i class={cx('ow-b-ck-rail', r !== 'next' && 'done')} />
      {node(ruth, `${rn} decides`, r)}
    </div>
  );
}
