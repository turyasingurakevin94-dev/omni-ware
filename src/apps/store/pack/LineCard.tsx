/*
 * The pack sheet's other body: every line answered and the order to finish (kept with no signal, PK11). The line itself is the whole screen: FullLine.tsx.
 */
import type { JSX } from 'preact';
import { orderNo } from '../../../core/names.ts';
import { whoIs, personFace } from '../../../core/store/faces.ts';
import { aisleOf, dropped, whereOf } from '../../../core/store/pack.ts';
import type { YardBooks, YardLine, YardOrder } from '../../../core/store/types.ts';
import { Avatar } from '../../../ui/Avatar.tsx';
import { AISLE, Duo, Icon, aisleKey } from '../../../ui/icons.tsx';
import { TopNotice, WhereCard } from './parts.tsx';

/** The aisle's letter, big, on its colour (52 px). */
export function AisleTile(p: { b: YardBooks; l: YardLine }): JSX.Element {
  const a = aisleOf(p.b, p.l), c = AISLE[aisleKey(a ? a.name : p.l.name)];
  return (
    <span role="img" aria-label={a ? `Aisle ${a.letter}, ${a.name}` : 'No aisle yet'} class="pk-aisle" style={{ background: c.soft, color: c.ink }}>
      <span class="mono">{a ? a.letter : '·'}</span><span>{a ? a.name : 'No aisle'}</span>
    </span>
  );
}

function Dropped(p: { b: YardBooks; o: YardOrder; taker: string }): JSX.Element {
  const t = whoIs(p.b, p.o.takenBy);
  return (
    <>
      {dropped(p.o).map((l) => (
        <div key={l.idx} class="pk-card pk-drop">
          <span aria-hidden="true" class="pk-drop-i" style={{ background: `linear-gradient(145deg, ${AISLE[aisleKey(aisleOf(p.b, l)?.name || l.name)].soft} 0%, #FFFFFF 150%)` }}>
            <Duo i={AISLE[aisleKey(aisleOf(p.b, l)?.name || l.name)].i} size={18} color={AISLE[aisleKey(aisleOf(p.b, l)?.name || l.name)].ink} />
          </span>
          <span class="pk-drop-t"><s>{`${l.name.split(' · ')[0]} · `}<span class="mono">{l.qty}</span>{` ${l.unit}`}</s><span>not found · nothing to pack</span></span>
          {t && <span class="pk-drop-w"><Avatar {...personFace(t)} size={20} />{`${p.taker} knows`}</span>}
        </div>
      ))}
    </>
  );
}

/** The dock with no signal: kept on this phone, "Back online to finish" (PK11). */
function KeptDock(): JSX.Element {
  return (
    <div class="pk-dock col">
      <span class="pk-kept"><Icon name="clock" size={14} stroke={2.2} />Kept on this phone · it sends by itself</span>
      <button type="button" class="pk-btn off" aria-disabled="true"><Icon name="offline" size={18} stroke={2.2} />Back online to finish</button>
    </div>
  );
}

/** Every line answered, the order not finished (a finish undone, refused or lost): Finish is the one action. */
export function FinishView(p: { b: YardBooks; o: YardOrder; kept: boolean; taker: string; onFinish: () => void }): JSX.Element {
  const { b, o } = p;
  return (
    <>
      <TopNotice waitingWord="not sent yet" />
      <WhereCard where={whereOf(o, b)} name={o.client.name} /><Dropped b={b} o={o} taker={p.taker} />
      {p.kept ? <KeptDock /> : (
        <div class="pk-dock one">
          <button type="button" class="pk-btn red" onClick={p.onFinish}><Icon name="check" size={18} stroke={2.6} />{`Finish ${orderNo(o.id)}`}</button>
        </div>
      )}
    </>
  );
}
