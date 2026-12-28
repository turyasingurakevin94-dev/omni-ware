/*
 * The + sheet's own rules (Plus board), pure: what a kind opens on, who hears a payment, the loan as it was last
 * taken. Everything else it shows comes from src/core/accounts/.
 */
import { KINDS, kindOf, type Kind, type KindId } from '../../../core/accounts/kinds.ts';
import type { Account, AccountsBooks } from '../../../core/accounts/types.ts';
import { firstWord } from '../../../core/names.ts';
import type { UGX } from '../../../core/types.ts';

/** The kinds that stay on the first sheet; the rest open their own. */
export const OUT_FIRST: Kind[] = KINDS.filter((k) => k.group === 'out' && !k.folded);
export const OUT_ALL: Kind[] = KINDS.filter((k) => k.group === 'out');
export const IN_TILES: Kind[] = KINDS.filter((k) => k.group === 'in' && !k.folded);
export const MOVES: Kind[] = KINDS.filter((k) => k.group === 'move');

/** The kind a route asks for, when it is one the first sheet books itself. */
export function startKind(id: unknown): KindId | null {
  const k = kindOf(String(id ?? ''));
  return k && (k.id === 'otherIn' || k.id === 'ownerIn' || (k.group === 'out' && k.id !== 'asset')) ? k.id : null;
}

/** The note a cost of this category had last time ("Ssali’s truck"), and the account it left. */
export function lastOf(b: Pick<AccountsBooks, 'lines'>, k: Kind): { note: string; account: Account } | null {
  if (k.book !== 'cost') return null;
  const l = b.lines.filter((x) => x.kind === 'cost' && x.category === k.category).sort((x, y) => y.at - x.at || y.id - x.id)[0];
  return l ? { note: l.note, account: l.account } : null;
}

/** Who hears "Paid" (0196 ow_taker): who took the bill's order, else the customer's latest order. '' when it is Esther. */
export function takerOf(b: Pick<AccountsBooks, 'orders' | 'members' | 'me'>, customerId: string, orderId: number | null): string {
  const of = (id: number | null) => (id == null ? null : (b.orders.find((o) => o.id === id) || { placedBy: null }).placedBy);
  const latest = b.orders.filter((o) => o.customerId === customerId && o.placedBy).sort((x, y) => y.id - x.id)[0];
  const id = of(orderId) || (latest ? latest.placedBy : null);
  const m = id && id !== b.me.id ? b.members.find((x) => x.id === id) : null;
  return m ? firstWord(m.name) : '';
}

export interface LoanTermsIn { lender: string; months: number; rate: number }
/** A new loan opens on the last one's lender and terms. */
export function lastLoan(b: Pick<AccountsBooks, 'loans'>): LoanTermsIn | null {
  const l = [...b.loans].sort((x, y) => (x.startedOn < y.startedOn ? 1 : -1))[0];
  return l ? { lender: l.lender, months: l.months, rate: l.ratePct } : null;
}

/** More than a customer's bills: a deposit when they owe nothing, else Esther says which. */
export function overOf(owes: UGX, over: UGX, picked: 'change' | 'deposit' | null): { ask: boolean; how: 'change' | 'deposit' | null } {
  if (over <= 0) return { ask: false, how: null };
  return owes <= 0 ? { ask: false, how: 'deposit' } : { ask: true, how: picked };
}
