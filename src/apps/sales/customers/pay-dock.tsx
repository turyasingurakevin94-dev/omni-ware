/*
 * Take payment's dock: the one slide. It waits, with a lock and the reason, until the payment can be recorded (CU33).
 */
import type { JSX } from 'preact';
import { Slide } from '../../../ui/Slide.tsx';
import { toast } from '../../../ui/toast.tsx';
import { money } from '../../../core/money.ts';

export function PayDock(p: { record: number; /** Why the slide waits; null when it can go. */ words: string | null; sending: boolean; onCommit: () => Promise<void> }): JSX.Element {
  return (
    <div class="cu-dock">
      {p.words ? <Slide label="" onCommit={() => undefined} lock={{ icon: 'lock', label: p.words, quiet: true, onTap: () => toast.show(p.words as string, { kind: 'warn' }) }} />
        : <Slide label={`Slide to record ${money(p.record)}`} state={p.sending ? 'sending' : 'ready'} onCommit={p.onCommit}
          onHint={() => toast.show('Slide the red button across', { kind: 'warn' })} />}
    </div>
  );
}
