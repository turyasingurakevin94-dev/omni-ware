/*
 * The Manager app (docs/spec/04-screens-manager.md, the canvas "Manager — Agent language",
 * docs/canvas/manager/). Built by tools/build-app.js into manager.html at the root (switched
 * 2026-12-28, docs/rebuild.md; the old page is old/manager.html); ?demo opens the sample day
 * (src/core/manager/demo).
 */
import '../../ui/autofocus.ts';
import '../../ui/doubletap.ts';
import { render } from 'preact';
import { startLink } from '../../native/link.ts';
import { mountFirstPassword } from '../../ui/FirstPassword.tsx';
import { MANAGER_AUTH_KEY } from '../../core/manager/supabase/index.ts';
import '../../ui/tokens.css';
import '../sales/app.css';
import './shell/manager.css';
import { keepPage } from '../../ui/keep-page.ts';
import { watchKeyboard } from '../../ui/keyboard.ts';
import { App } from './shell/App.tsx';
import './shell/screens.ts';
import { start } from './shell/store.ts';
import { startNative } from './shell/native.ts';
import { beforeStart } from './shell/decide.ts';
import { libReady } from '../../core/supabase/client.ts';
import { managerSupabase } from '../../core/manager/supabase.ts';

render(<App />, document.getElementById('app') as HTMLElement);

// An email link opened the app: the person chooses a password before anything else (src/ui/FirstPassword.tsx).

mountFirstPassword(MANAGER_AUTH_KEY, 'Manager');
// The hire link, opened in the phone app: signed in (src/native/link.ts).
startLink(MANAGER_AUTH_KEY);
// Inside the phone app: Back, the bars, the live update and the pushes (shell/native.ts). Nothing in a browser.
startNative();
watchKeyboard();
keepPage();
// In the phone app, the sign-in the phone renewed while answering from a push is taken over first (shell/decide.ts).
void start(async () => { await libReady(); const s = managerSupabase(); await beforeStart(s); return s; });
