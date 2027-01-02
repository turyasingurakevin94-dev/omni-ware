/*
 * The Buyer app (docs/spec/04-screens-buyer.md, the canvas "Buyer — Agent
 * language"). Built by tools/build-app.js into next/buyer.html. ?demo opens
 * the sample shop (src/core/buyer/demo); &push=<kind>&id=<n> taps a push.
 */
import '../../ui/doubletap.ts';
import '../../ui/autofocus.ts';
import { render } from 'preact';
import { startLink } from '../../native/link.ts';
import { mountFirstPassword } from '../../ui/FirstPassword.tsx';
import { BUYER_AUTH_KEY } from '../../core/buyer/supabase/index.ts';
import '../../ui/tokens.css';
import '../sales/app.css';
import { keepPage } from '../../ui/keep-page.ts';
import { watchKeyboard } from '../../ui/keyboard.ts';
import { App } from './shell/App.tsx';
import './shell/screens.ts';
import { demoPush, startNative } from './shell/native.ts';
import { start } from './shell/store.ts';

render(<App />, document.getElementById('app') as HTMLElement);

// An email link opened the app: the person chooses a password before anything else (src/ui/FirstPassword.tsx).

mountFirstPassword(BUYER_AUTH_KEY, 'Buyer');
// The hire link, opened in the phone app: signed in (src/native/link.ts).
startLink(BUYER_AUTH_KEY);
// Inside the phone app: Back, the bars, the live update and the pushes (shell/native.ts). Nothing in a browser.
startNative();
watchKeyboard();
keepPage();
void start();
demoPush();
