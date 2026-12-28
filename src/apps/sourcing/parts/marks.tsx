/*
 * The marks every Sourcing row of an ask carries (agent-design-language.md §9; BRIEF round 7): one part, one place.
 *
 *   <FromChip x={asker} />                         "From Grace · #0550", the face first (the order number in mono)
 *   <FromChip words="From Grace" mono="2×" face={{ initials, tint }} />   a grouped asker (Capture p3: "2×")
 *   <Face face={{ initials, tint, web }} size={26} />                      two letters on their tint, or the globe
 *   <Sees who="Peter’s app" word="Looking" />      the eye line: what another app only shows (no push)
 *   <Sees bell who="Grace" word="Found" />          the bell line: a real push (Main.dc.html)
 *   <EyeLine x={asker} stage={stage} />            the eye line from the core's seesWord (null when nobody sees it)
 *   STAGE_MARK                                     the On the move stage's icon
 */
import type { JSX } from 'preact';
import { fromWord, seesWord, STAGE_WORD } from '../../../core/sourcing/rules.ts';
import type { Asker, MoveStage, Stage, Tint } from '../../../core/sourcing/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { Icon, type IconName } from '../../../ui/icons.tsx';
import { cx } from '../../../ui/util.tsx';
import './marks.css';

export const STAGE_MARK: Record<MoveStage, IconName> = { asked: 'asked', looking: 'search', found: 'check', priced: 'tag' };

export interface FaceOf { initials: string; tint: Tint; web?: boolean }

/** A face: the person's avatar, or the website's globe on the neutral tile. */
export function Face(p: { face: FaceOf; size: number }): JSX.Element {
  if (!p.face.web) return <Avatar initials={p.face.initials} tint={p.face.tint} size={p.size} class="ow-s-face" />;
  const s = `${p.size}px`;
  return <span aria-hidden="true" class="ow-av ow-s-face web" style={{ width: s, height: s }}><Icon name="globe" size={Math.round(p.size * 0.6)} stroke={2} /></span>;
}

const faceOf = (x: Asker): FaceOf => ({ initials: x.initials, tint: x.tint, web: x.kind === 'website' });

/** Splits "From Grace · #0550" so the order number (or "2×") is drawn in mono. */
function split(w: string): [string, string | undefined] {
  const m = /^(.*) · (#\d+|\d+×)$/.exec(w);
  return m ? [m[1], m[2]] : [w, undefined];
}

export type FromChipProps =
  | { x: Asker; word?: string; onNavy?: boolean }
  | { words: string; mono?: string; face: FaceOf; onNavy?: boolean };

/** Who asked: the face, then "From Grace · #0550". */
export function FromChip(p: FromChipProps): JSX.Element {
  const [words, mono] = 'x' in p ? split(p.word || fromWord(p.x)) : [p.words, p.mono];
  const face = 'x' in p ? faceOf(p.x) : p.face;
  return (
    <span class={cx('ow-s-from', p.onNavy && 'navy')} aria-label={mono ? `${words}, ${mono}` : words}>
      <Face face={face} size={20} />{words}{mono && <>{' · '}<span class="mono">{mono}</span></>}
    </span>
  );
}

export type SeesTone = 'good' | 'warn' | 'ink' | 'mint';

/** The eye line (another app only shows it) or, with `bell`, a real push: "Peter’s app · Looking", "Grace · Found". */
export function Sees(p: { bell?: boolean; who: string; word: string; tone?: SeesTone; wrap?: boolean; label?: string }): JSX.Element {
  const label = p.label || (p.bell ? `Push to ${p.who}: ${p.word}` : `${p.who} shows ${p.word}, no push`);
  return (
    <span role="note" aria-label={label} class={cx('ow-s-sees', p.wrap && 'wrap')}>
      <Icon name={p.bell ? 'bell' : 'eye'} size={13} stroke={2} />{`${p.who} · `}<b class={p.tone && p.tone !== 'good' ? p.tone : undefined}>{p.word}</b>
    </span>
  );
}

/** The eye line of an asker at a stage (core seesWord): the word amber while it says Asked, else green. */
export function EyeLine(p: { x: Asker; stage: Stage }): JSX.Element | null {
  const w = seesWord(p.x, p.stage);
  if (!w) return null;
  const i = w.lastIndexOf(' · ');
  return <Sees who={w.slice(0, i)} word={w.slice(i + 3)} tone={w.slice(i + 3) === STAGE_WORD.asked ? 'warn' : 'good'} />;
}
