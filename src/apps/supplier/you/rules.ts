/* Who does what at the shop, pure: one row a person, so one who holds two jobs is there once with both; so is "The shop", what the server
 * says for a job nobody holds (0199 ow_sup_who). */
import type { SupplierDay, Who } from '../../../core/supplier/types.ts';

type Does = ['hand' | 'truck' | 'tag' | 'coins', string];
const DOES: Record<keyof SupplierDay['team'], Does[]> = { Buyer: [['hand', 'Asks'], ['truck', 'Collects']], Sourcing: [['tag', 'Prices']], Accounts: [['coins', 'Pays']] };

export interface Person { who: Who; jobs: string; does: Does[] }
export function peopleOf(team: SupplierDay['team']): Person[] {
  const out: Person[] = [];
  for (const job of ['Buyer', 'Sourcing', 'Accounts'] as const) {
    const who = team[job], had = out.find((x) => x.who.name === who.name);
    if (had) { had.does = [...had.does, ...DOES[job]]; had.jobs += ` · ${job}`; } else out.push({ who, jobs: job, does: DOES[job] });
  }
  return out;
}
