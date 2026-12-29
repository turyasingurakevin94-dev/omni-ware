/*
 * "Opens when it is back": what waits for signal runs again when the phone says it is back, when the app is looked at
 * again, and every 15 seconds in between (a phone in a yard does not always say).
 */
import { useEffect, useRef } from 'preact/hooks';

export function useWhenBack(waiting: boolean, run: () => void): void {
  const fn = useRef(run);
  fn.current = run;
  useEffect(() => {
    if (!waiting) return undefined;
    const go = () => { if (document.visibilityState === 'visible') fn.current(); }, every = setInterval(go, 15000);
    window.addEventListener('online', go);
    document.addEventListener('visibilitychange', go);
    return () => { clearInterval(every); window.removeEventListener('online', go); document.removeEventListener('visibilitychange', go); };
  }, [waiting]);
}
