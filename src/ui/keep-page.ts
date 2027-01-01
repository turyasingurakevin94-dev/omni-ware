/*
 * The web page kept on the phone, so an app opens with no signal (app-sw.js; spec 06 Q14). Not in the phone app, which
 * carries its page, nor in the sample day.
 */
import { inPhoneApp } from '../native/start.ts';

export function keepPage(): void {
  if (/[?&]demo(&|=|$)/.test(location.search) || inPhoneApp() || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('app-sw.js', { scope: location.pathname }).catch(() => undefined);
}
