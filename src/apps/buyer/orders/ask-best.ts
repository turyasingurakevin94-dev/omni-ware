/*
 * One supplier for one line, and the ask that goes with it: the Not found sheet's Switch or Ask, and Today's
 * one-tap Ask for a line nobody sells yet (LINEUP Bu-9). The other supplier is written, then they are asked.
 */
import { sizesOf } from '../../../core/buyer/noprice.ts';
import { askMessage } from '../../../core/buyer/rules.ts';
import type { BLine, BuyerBooks, Supplier } from '../../../core/buyer/types.ts';
import { sheet } from '../../../ui/sheet.tsx';
import { askSupplier, openWhatsApp, shopName } from '../shell/ask.ts';
import { act, books } from '../shell/store.ts';
import type { Alt } from './rules.ts';

export interface Pick { orderId: number; line: BLine; price: number }
/** One ask for everything they are to sell us. Null when the supplier has no WhatsApp and no app: the call sheet is open instead. */
export async function askAll(b: BuyerBooks, to: Supplier, picks: Pick[]): Promise<{ kept: boolean; to: Supplier } | null> {
  // The one Ask's rule (shell/ask.ts): WhatsApp opens inside the tap, before the writes; no WhatsApp: the call sheet after.
  if (to.whatsapp && !to.inApp) openWhatsApp(to.phone, askMessage(to, picks.map(({ line: l, price }) => ({ ...l, cost: price, unit: sizesOf(b, l).unit })), shopName()));
  let waits = false;
  for (const p of picks) waits = (await act('otherSupplier', p.orderId, p.line.key, to.id, p.price)).kept || waits;
  if (!to.whatsapp && !to.inApp && !waits) { sheet.close(); await askSupplier(books.value || b, to.id); return null; }
  return { kept: waits || (await act('ask', to.id, to.inApp ? 'app' : 'whatsapp')).kept, to };
}
export const askBest = (b: BuyerBooks, orderId: number, l: BLine, alt: Alt): Promise<{ kept: boolean; to: Supplier } | null> => askAll(b, alt.supplier, [{ orderId, line: l, price: alt.price ? alt.price.price : 0 }]);
