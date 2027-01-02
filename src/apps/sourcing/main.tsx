/*
 * The Sourcing app (docs/spec/04-screens-sourcing-data.md, the canvas "Sourcing — Agent language",
 * docs/canvas/sourcing-agent/, built to BUILD.md there). Built by tools/build-app.js into
 * sourcing.html at the root (switched 2026-12-28; the old page is old/sourcing.html). ?demo opens the
 * sample day (src/core/sourcing/demo, &state=0930|1310|1730 …); &push=<kind>&id=… taps a push.
 */
import '../../ui/doubletap.ts';
import '../../ui/autofocus.ts';
import { render } from 'preact';
import { startLink } from '../../native/link.ts';
import { mountFirstPassword } from '../../ui/FirstPassword.tsx';
import { SOURCING_AUTH_KEY } from '../../core/sourcing/supabase/index.ts';
import '../../ui/tokens.css';
import '../sales/app.css';
import './shell/shell.css';
import { sourcingSupabase } from '../../core/sourcing/supabase.ts';
import { libReady } from '../../core/supabase/client.ts';
import { keepPage } from '../../ui/keep-page.ts';
import { watchKeyboard } from '../../ui/keyboard.ts';
import { App } from './shell/App.tsx';
import './shell/screens.ts';
import { demoPush, startNative } from './shell/native.ts';
import { phase, start } from './shell/store.ts';

render(<App />, document.getElementById('app') as HTMLElement);

// An email link opened the app: the person chooses a password before anything else (src/ui/FirstPassword.tsx).

mountFirstPassword(SOURCING_AUTH_KEY, 'Sourcing');
// The hire link, opened in the phone app: signed in (src/native/link.ts).
startLink(SOURCING_AUTH_KEY);
// Inside the phone app: Back, the bars, the live update and the pushes (shell/native.ts). Nothing in a browser.
startNative();
watchKeyboard();
keepPage();
void start(async () => { await libReady(); return sourcingSupabase(); }).then(() => { if (phase.value === 'ready') demoPush(); });
