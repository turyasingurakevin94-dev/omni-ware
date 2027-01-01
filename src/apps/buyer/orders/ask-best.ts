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

/** Null when the supplier has no WhatsApp and no app: the call sheet is open instead. */
export async function askBest(b: BuyerBooks, orderId: number, l: BLine, alt: Alt): Promise<{ kept: boolean; to: Supplier } | null> {
  const to = alt.supplier, price = alt.price ? alt.price.price : 0;
  // The one Ask's rule (shell/ask.ts): WhatsApp opens inside the tap, before the writes; no WhatsApp: the call sheet after.
  if (to.whatsapp && !to.inApp) openWhatsApp(to.phone, askMessage(to, [{ ...l, cost: price, unit: sizesOf(b, l).unit }], shopName()));
  const r1 = await act('otherSupplier', orderId, l.key, to.id, price);
  if (!to.whatsapp && !to.inApp && !r1.kept) { sheet.close(); await askSupplier(books.value || b, to.id); return null; }
  const r = r1.kept ? r1 : await act('ask', to.id, to.inApp ? 'app' : 'whatsapp');
  return { kept: r.kept, to };
}
