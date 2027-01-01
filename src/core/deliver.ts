/*
 * Where an order goes, read one way by every app. Sales keeps the place, the day, the phone and who receives it in one
 * string ("Lineup Road · today afternoon · 0700 000 001 · Okello", the name last and only when said); an older order holds the address alone. The yard read the whole
 * string as the place, so its heads ran off the screen (LINEUP St-32).
 */
export const DELIVER_SEP = ' · ';
const DAY = /^(today|tomorrow)\b/i;

export function readDeliver(s: string | null | undefined): { place: string; when: string | null; phone: string | null; who: string | null } {
  const parts = String(s || '').split(DELIVER_SEP);
  if (parts.length < 2 || !DAY.test(parts[1])) return { place: String(s || ''), when: null, phone: null, who: null };
  return { place: parts[0], when: parts[1] || null, phone: parts[2] || null, who: parts[3] || null };
}

/** The same string, written. A · typed in a field would read as the next part, so it goes in as a comma. */
export function writeDeliver(place: string, when: string, phone: string, who = ''): string {
  const own = (s: string): string => s.replace(/\s*·\s*/g, ', ').trim();
  return [own(place), when, own(phone), ...(own(who) ? [own(who)] : [])].join(DELIVER_SEP);
}
