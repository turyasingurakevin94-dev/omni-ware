/*
 * The kinds of money the red + books (the Plus board, 15 kinds): the word on the tile, the write it makes
 * (book_money's p_kind) and the category it keeps in the books. A kind the old app names otherwise keeps the old
 * category, so the owner's report still adds the same rows together (spec §5.10).
 */
import type { BookKind } from './source.ts';
import type { Account } from './types.ts';

export type KindId =
  | 'customer' | 'loan' | 'assetSold' | 'otherIn' | 'ownerIn'
  | 'fuel' | 'transport' | 'casual' | 'airtime' | 'power' | 'asset' | 'ownerOut' | 'otherOut'
  | 'bankCash' | 'mobileToBank' | 'bankToCash';

export interface Kind {
  id: KindId;
  group: 'in' | 'out' | 'move';
  word: string;
  /** Null: a payment on a bill (takePayment), not book_money. */
  book: BookKind | null;
  category: string;
  from?: Account;
  to?: Account;
  /** Behind More, or inside Other. */
  folded?: boolean;
}

export const KINDS: Kind[] = [
  { id: 'customer', group: 'in', word: 'Customer', book: null, category: 'Customer Payment' },
  { id: 'loan', group: 'in', word: 'Loan', book: 'loan_in', category: 'Loan Received' },
  { id: 'assetSold', group: 'in', word: 'Asset sold', book: 'asset_sold', category: 'Asset Sale' },
  { id: 'otherIn', group: 'in', word: 'Other', book: 'income', category: 'Other Income' },
  { id: 'ownerIn', group: 'in', word: 'Owner puts in', book: 'owner_in', category: 'Owner Investment', folded: true },
  { id: 'fuel', group: 'out', word: 'Fuel', book: 'cost', category: 'Fuel' },
  { id: 'transport', group: 'out', word: 'Transport', book: 'cost', category: 'Transport' },
  { id: 'casual', group: 'out', word: 'Casual', book: 'cost', category: 'Casual Labour' },
  { id: 'airtime', group: 'out', word: 'Airtime', book: 'cost', category: 'Airtime', folded: true },
  { id: 'power', group: 'out', word: 'Power, water', book: 'cost', category: 'Utilities', folded: true },
  { id: 'asset', group: 'out', word: 'Asset', book: 'asset_bought', category: 'Equipment purchase', folded: true },
  { id: 'ownerOut', group: 'out', word: 'Owner', book: 'owner_out', category: 'Capital Withdrawal', folded: true },
  { id: 'otherOut', group: 'out', word: 'Other cost', book: 'cost', category: 'Other Expense', folded: true },
  { id: 'bankCash', group: 'move', word: 'Bank the cash', book: 'move', category: 'Account Transfer', from: 'cash', to: 'bank' },
  { id: 'mobileToBank', group: 'move', word: 'Mobile to Bank', book: 'move', category: 'Account Transfer', from: 'momo', to: 'bank' },
  { id: 'bankToCash', group: 'move', word: 'Bank to Cash', book: 'move', category: 'Account Transfer', from: 'bank', to: 'cash' },
];

export const kindOf = (id: string): Kind | undefined => KINDS.find((k) => k.id === id);
/** The tile of a cost's category; one the + does not name is "Other". */
export const kindOfCategory = (category: string): Kind => KINDS.find((k) => k.book === 'cost' && k.category === category) || (kindOf('otherOut') as Kind);
/** What an asset loses in a year (straight line): "19,000 a year, to 2031". */
export const yearly = (cost: number, years: number): number => (years > 0 ? Math.round(cost / years) : 0);
