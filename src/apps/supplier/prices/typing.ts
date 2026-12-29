/*
 * A price typed on the pad. The figure already there is replaced by the first digit, or rubbed out one at a time.
 *
 *   const t = useTyping(params.price != null);
 *   onKey={(k) => set(t.press(price, k))}     t.fresh(): another box was tapped
 */
import { useRef } from 'preact/hooks';
import { type } from '../parts/foot.tsx';

export function useTyping(typed: boolean): { press: (v: number | null, key: string) => number | null; fresh: () => void } {
  const first = useRef(!typed);
  return {
    press(v, key) {
      const from = first.current && key !== 'del' ? '' : String(v || '');
      if (first.current && key === '000') return v;
      first.current = false;
      return Number(type(from, key)) || null;
    },
    fresh() { first.current = true; },
  };
}
export const numParam = (v: unknown): number | null => (v == null || v === '' || !Number(v) ? null : Number(v));
