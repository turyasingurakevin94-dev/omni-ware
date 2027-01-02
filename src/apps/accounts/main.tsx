/*
 * The Accounts app (docs/spec/04-screens-accounts-data.md, the canvas "Accounts — Agent language",
 * docs/canvas/accounts-agent/, built to BUILD.md there). Built by tools/build-app.js into accounts.html at
 * the root (switched 2026-12-28; the old page is old/accounts.html). ?demo opens the sample day
 * (src/core/accounts/demo, &state=0940|1442|1645|1805 …); &push=<kind>&id=… taps a push.
 */
import '../../ui/doubletap.ts';
import '../../ui/autofocus.ts';
import { render } from 'preact';
import { startLink } from '../../native/link.ts';
import { mountFirstPassword } from '../../ui/FirstPassword.tsx';
import { ACCOUNTS_AUTH_KEY } from '../../core/accounts/supabase/index.ts';
import '../../ui/tokens.css';
import '../sales/app.css';
import './shell/shell.css';
import './shell/narrow.css';
import { accountsSupabase } from '../../core/accounts/supabase.ts';
import { libReady } from '../../core/supabase/client.ts';
import { keepPage } from '../../ui/keep-page.ts';
import { watchKeyboard } from '../../ui/keyboard.ts';
import { App } from './shell/App.tsx';
import './shell/screens.ts';
import { demoPush, startNative } from './shell/native.ts';
import { phase, start } from './shell/store.ts';

render(<App />, document.getElementById('app') as HTMLElement);

// An email link opened the app: the person chooses a password before anything else (src/ui/FirstPassword.tsx).

mountFirstPassword(ACCOUNTS_AUTH_KEY, 'Accounts');
// The hire link, opened in the phone app: signed in (src/native/link.ts).
startLink(ACCOUNTS_AUTH_KEY);
// Inside the phone app: Back, the bars, the live update and the pushes (shell/native.ts). Nothing in a browser.
startNative();
watchKeyboard();
keepPage();
void start(async () => { await libReady(); return accountsSupabase(); }).then(() => { if (phase.value === 'ready') demoPush(); });
