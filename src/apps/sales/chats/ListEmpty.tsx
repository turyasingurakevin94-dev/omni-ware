/*
 * CH06 · no chats yet: one calm card, and Send the shop's number (the phone's share sheet, else WhatsApp
 * with the number written) only when the shop has one connected.
 * CH07 · loading: the real layout as shimmer, "Reading the chats".
 */
import type { JSX } from 'preact';
import { FilterChip } from '../../../ui/Pill.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Calm } from '../../../ui/Calm.tsx';
import { Shim } from '../../../ui/Skeleton.tsx';
import { toast } from '../../../ui/toast.tsx';
import { books } from '../shell/store.ts';

async function shareNumber(shop: string, phone: string): Promise<void> {
  const text = `${shop}: write to us on WhatsApp at ${phone}`;
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
  } catch (_e) { return; /* they closed the share sheet */ }
  // Beside the app, never in its place (sales.html:7503 window.open(…, '_blank')).
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  toast.show('Opening WhatsApp');
}

export function Empty(p: { connected: boolean }): JSX.Element {
  const b = books.value, phone = b ? b.settings.shopPhone : '';
  return (
    <main class="ch-main pad">
      {p.connected
        ? <Calm icon="whatsapp" title="No chats yet" sub="Customers write, you answer here" />
        : <Calm icon="whatsapp" title="WhatsApp is not connected" sub="Chats come here once the shop’s number is connected" />}
      {p.connected && phone && <Button icon="share" onClick={() => { void shareNumber(b ? b.shop.name : '', phone); }}>Send the shop’s number</Button>}
    </main>
  );
}

const sk = (w: number | string, h: number, round?: boolean) => <Shim w={w} h={h} round={round} />;

/** CH07: the chips work while the chats load; the one picked shows once they are here (CH01–CH04). */
export function Loading(p: { filter: string; onFilter: (k: 'mine' | 'waiting' | 'new' | 'team') => void }): JSX.Element {
  return (
    <main class="ch-main">
      <div role="group" aria-label="Show" class="ch-chips">
        <FilterChip snug on={p.filter === 'mine'} onClick={() => p.onFilter('mine')}>Mine</FilterChip>
        <FilterChip snug on={p.filter === 'waiting'} dot={p.filter === 'waiting' ? 'var(--amber-on-navy)' : 'var(--warn)'} onClick={() => p.onFilter('waiting')}>Waiting</FilterChip>
        <FilterChip snug on={p.filter === 'new'} onClick={() => p.onFilter('new')}>New</FilterChip>
        <FilterChip snug on={p.filter === 'team'} onClick={() => p.onFilter('team')}>Team</FilterChip>
      </div>
      <div class="ch-list">
        <div class="ch-gh" style={{ justifyContent: 'space-between' }}><h2 style={{ flex: 'none' }}>Your chats</h2><span role="status" class="ch-reading"><span aria-hidden="true" />Reading the chats</span></div>
        <div class="ow-group">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} class="ch-sk">{sk(44, 44, true)}<span>{sk('62%', 11)}{sk('84%', 9)}</span><span>{sk(34, 9)}<Shim w={20} h={18} r={999} /></span></div>
          ))}
        </div>
      </div>
    </main>
  );
}
