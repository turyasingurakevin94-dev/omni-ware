/* The pickup's slide: how many are ready, who hears, the cash before and now. In the dock of its page, and on Today when it did not go. */
import type { ComponentChildren, JSX } from 'preact';
import type { SaidNow } from '../../../core/supplier/hold.ts';
import { hears, readyGo, readySay, readyTotal, type ReadyDraft } from '../../../core/supplier/rules.ts';
import type { Pickup, SupplierDay } from '../../../core/supplier/types.ts';
import { Foot } from '../parts/foot.tsx';
import { say } from '../shell/store.ts';

export function PickupFoot(p: { d: SupplierDay; k: Pickup; ready: ReadyDraft; said: SaidNow | null; dock?: boolean; blank?: boolean; sent?: () => void; children?: ComponentChildren }): JSX.Element {
  const s = readySay(p.k, p.ready), t = readyTotal(p.k, p.ready), go = p.blank ? { words: 'Type how many', ok: false } : readyGo(p.k, p.ready), none = p.blank || t.total === 0;
  return <Foot dock={p.dock} go={go} who={hears(p.d, s)} total={none ? null : t.total} was={none ? null : t.was} said={p.said} onSend={() => { say(s, go.words); if (p.sent) p.sent(); }}>{p.children}</Foot>;
}
