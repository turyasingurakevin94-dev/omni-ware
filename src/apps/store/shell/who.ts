/*
 * Who the yard's words name (GLOSSARY: a person is named by their display name, never a name typed into the
 * app). The Manager by first name, read from the team; "Manager" when the books name none.
 */
import { firstWord } from '../../../core/names.ts';
import { books } from './store.ts';

export const NO_MANAGER = 'Manager';

/** The Manager's first name as the team has it. */
export function managerName(): string {
  const b = books.value, m = b ? b.people.find((p) => p.role === 'manager') : null;
  return m && m.name ? firstWord(m.name) : NO_MANAGER;
}

/** The Buyer's first name as the team has it; "the Buyer" when the books name none. */
export function buyerName(): string {
  const b = books.value, m = b ? b.people.find((p) => p.role === 'buyer') : null;
  return m && m.name ? firstWord(m.name) : 'the Buyer';
}
