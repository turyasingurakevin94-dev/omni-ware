/* Why the PIN did not open it, in the board's words (Today, states 2 · error); and the number as it is typed. */
import { phoneOk } from '../../../core/names.ts';

export function pinWords(code: string, left: number | null, says: string): string {
  if (code === 'wrong') return left == null ? 'Wrong PIN' : `Wrong PIN · ${left} ${left === 1 ? 'try' : 'tries'} left`;
  return code === 'old' ? 'This PIN is old' : code === 'locked' ? 'PIN locked' : says || 'It did not open';
}

/** The figures after +256. The 0 people start with is not one of them, nor is the 256 of a number pasted whole. */
export const numberTyped = (v: string): string => (v.length > 9 ? v.replace(/^(00)?256/, '') : v).replace(/^0+/, '').slice(0, 9);
/** The whole number once nine are typed and it is a phone's (core/names.ts phoneOk); '' when it is not. */
export const wholeNumber = (v: string): string => (phoneOk('+256' + v) ? '+256' + v : '');
/** "7•• •••", and the last two once it is whole, as every screen hides it (core maskPhone). */
export function numberShown(v: string, shown: boolean): string {
  const t = [...v].map((c, i) => (shown || !i || (v.length === 9 && i > 6) ? c : '•')).join('');
  return (t.match(/.{1,3}/g) || []).join(' ');
}
