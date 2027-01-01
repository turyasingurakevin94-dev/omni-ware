/*
 * The Owner app (docs/spec/04-screens-owner-data.md; the canvas docs/canvas/owner-agent/, BUILD.md there). Built by
 * tools/build-app.js into owner.html at the root (switched 2026-12-29; the old page is old/owner.html). ?demo opens the sample day
 * (src/core/owner/demo, &state=0802|0940|1905|empty, &offline=1, &refuse=1); &push=owner.digest taps the summary.
 */
import '../../ui/autofocus.ts';
import '../../ui/doubletap.ts';
import { render } from 'preact';
import { mountFirstPassword } from '../../ui/FirstPassword.tsx';
import { OWNER_AUTH_KEY } from '../../core/owner/supabase/index.ts';
import '../../ui/tokens.css';
import '../sales/app.css';
import './shell/shell.css';
import { ownerSupabase } from '../../core/owner/supabase/index.ts';
import { libReady } from '../../core/supabase/client.ts';
import { keepPage } from '../../ui/keep-page.ts';
import { watchKeyboard } from '../../ui/keyboard.ts';
import { App } from './shell/App.tsx';
import { demoPush, startNative } from './shell/native.ts';
import './shell/screens.ts';
import { phase, start } from './shell/store.ts';

render(<App />, document.getElementById('app') as HTMLElement);

// An email link opened the app: the person chooses a password before anything else (src/ui/FirstPassword.tsx).

mountFirstPassword(OWNER_AUTH_KEY, 'Owner');
// In the phone app: Back, the bars, the live update and the push (shell/native.ts). Nothing in a browser.
startNative();
watchKeyboard();
keepPage();
void start(async () => { await libReady(); return ownerSupabase(); }).then(() => { if (phase.value === 'ready') demoPush(); });
